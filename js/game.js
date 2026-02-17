/* ================================================================
   BACCARAT SURVIVAL — Game State, Deal Flow & Lifecycle
   ================================================================ */

// ===== Constants =====

const LIMITS = {
  commission: {
    player:     { min: 50, max: 5000 },
    banker:     { min: 50, max: 5000 },
    tie:        { min: 5,  max: 625  },
    playerPair: { min: 5,  max: 25   },
    bankerPair: { min: 5,  max: 25   }
  },
  nonCommission: {
    player:     { min: 25, max: 5000 },
    banker:     { min: 25, max: 5000 },
    tie:        { min: 5,  max: 625  },
    playerPair: { min: 5,  max: 25   },
    bankerPair: { min: 5,  max: 25   }
  }
};

const BET_KEYS = ['player', 'banker', 'tie', 'playerPair', 'bankerPair'];
const ZONE_MAP = { player: 'player', banker: 'banker', tie: 'tie', playerPair: 'ppair', bankerPair: 'bpair' };

// ===== Game State =====

let G = null; // Main game state, initialized on start

function freshGameState() {
  return {
    balance: 200,
    balanceHistory: [200],
    currentTable: null,
    tables: {
      commission:    createTableState(),
      nonCommission: createTableState()
    },
    stats: {
      handsPlayed: 0,
      handsSkipped: 0,
      shoesPlayed: 0,
      peakBalance: 200,
      playerWins: 0,
      bankerWins: 0,
      ties: 0,
      biggestWin: 0,
      biggestLoss: 0,
      tablesUsed: new Set()
    },
    lastBet: null,
    currentBets: { player: 0, banker: 0, tie: 0, playerPair: 0, bankerPair: 0 },
    selectedChip: 25,
    phase: 'idle', // idle, betting, dealing, result
    muted: false,
    gameOver: false,
    balanceChartInstance: null
  };
}

function createTableState() {
  return {
    shoe: [],
    cutCardThreshold: 0,
    cutCardReached: false,
    needsNewShoe: false,
    history: [],       // Array of result objects
    handCount: 0,
    initialized: false
  };
}

// ===== Deal Flow =====

async function dealHand(isSkip) {
  if (G.phase === 'dealing') return;

  const table = getCurrentTable();

  // If new shoe needed, prepare it first
  if (table.needsNewShoe) {
    playSound('shuffle');
    showToast('Shuffling new shoe...');
    await delay(800);
    initializeShoe(table);
    simulateHands(table);
    renderScoreboard(table);
    updateTopBar();
    G.stats.shoesPlayed++;
    showToast('New shoe ready — ' + table.history.length + ' simulated hands');
    await delay(600);
  }

  // Check if shoe has enough cards
  if (table.shoe.length < 6) {
    showToast('Not enough cards — shuffling new shoe...');
    playSound('shuffle');
    await delay(800);
    initializeShoe(table);
    simulateHands(table);
    renderScoreboard(table);
    updateTopBar();
    G.stats.shoesPlayed++;
  }

  G.phase = 'dealing';
  setControlsEnabled(false);

  // Save last bet before clearing (only if player actually bet)
  if (!isSkip && hasBets()) {
    G.lastBet = { ...G.currentBets };
  }

  clearCards();

  // Deal the hand from shoe
  const pCards = [];
  const bCards = [];

  // Card 1 - Player
  pCards.push(dealCardFromShoe(table));
  setCardData('player', 0, pCards[0]);
  await delay(150);
  flipCard('player', 0);
  playSound('cardFlip');
  await delay(400);

  // Card 1 - Banker
  bCards.push(dealCardFromShoe(table));
  setCardData('banker', 0, bCards[0]);
  await delay(150);
  flipCard('banker', 0);
  playSound('cardFlip');
  await delay(400);

  // Card 2 - Player
  pCards.push(dealCardFromShoe(table));
  setCardData('player', 1, pCards[1]);
  await delay(150);
  flipCard('player', 1);
  playSound('cardFlip');
  await delay(400);

  // Card 2 - Banker
  bCards.push(dealCardFromShoe(table));
  setCardData('banker', 1, bCards[1]);
  await delay(150);
  flipCard('banker', 1);
  playSound('cardFlip');
  await delay(400);

  let pTotal = handTotal(pCards);
  let bTotal = handTotal(bCards);

  showTotal('player', pTotal, pTotal >= 8);
  showTotal('banker', bTotal, bTotal >= 8);

  let playerThirdCard = null;

  if (pTotal >= 8 || bTotal >= 8) {
    // Natural — both stand, no third cards
  } else {
    // Player draw?
    if (shouldPlayerDraw(pTotal)) {
      playerThirdCard = dealCardFromShoe(table);
      pCards.push(playerThirdCard);
      setCardData('player', 2, playerThirdCard);
      await delay(150);
      flipCard('player', 2);
      playSound('cardFlip');
      await delay(400);
      pTotal = handTotal(pCards);
      showTotal('player', pTotal, false);
    }

    // Banker draw?
    if (shouldBankerDraw(bTotal, playerThirdCard)) {
      const bThird = dealCardFromShoe(table);
      bCards.push(bThird);
      setCardData('banker', 2, bThird);
      await delay(150);
      flipCard('banker', 2);
      playSound('cardFlip');
      await delay(400);
      bTotal = handTotal(bCards);
      showTotal('banker', bTotal, false);
    }
  }

  // Pause before result
  await delay(800);

  // Determine result
  let winner;
  if (pTotal > bTotal) winner = 'P';
  else if (bTotal > pTotal) winner = 'B';
  else winner = 'T';

  const playerPair = pCards[0].value === pCards[1].value;
  const bankerPair = bCards[0].value === bCards[1].value;
  const isNatural = (pCards.length === 2 && (pTotal >= 8)) || (bCards.length === 2 && (bTotal >= 8));

  const result = {
    winner, playerTotal: pTotal, bankerTotal: bTotal,
    playerPair, bankerPair, playerCards: pCards, bankerCards: bCards, isNatural
  };

  // Record on table
  table.history.push(result);
  table.handCount++;

  // Show result text
  showResultText(result);

  // Calculate payout
  const isCommission = G.currentTable === 'commission';
  const totalBet = BET_KEYS.reduce((s, k) => s + G.currentBets[k], 0);

  if (!isSkip && totalBet > 0) {
    const net = calculatePayout(G.currentBets, result, isCommission);
    const oldBal = G.balance;
    G.balance += net;
    if (G.balance < 0) G.balance = 0;
    G.balance = Math.round(G.balance * 100) / 100; // keep precision

    if (G.balance > G.stats.peakBalance) G.stats.peakBalance = G.balance;

    // Show payout text
    showPayoutText(net);

    // Highlight bet zones
    highlightBetZones(result, isCommission);

    // Play sound
    if (net > 0) playSound('win');
    else if (net < 0) playSound('lose');

    // Animate balance
    animateBalance(oldBal, G.balance);

    // Record stats
    G.balanceHistory.push(G.balance);
    G.stats.handsPlayed++;
    if (winner === 'P') G.stats.playerWins++;
    else if (winner === 'B') G.stats.bankerWins++;
    else G.stats.ties++;
    if (net > G.stats.biggestWin) G.stats.biggestWin = net;
    if (net < G.stats.biggestLoss) G.stats.biggestLoss = net;
    G.stats.tablesUsed.add(G.currentTable);
  } else {
    G.stats.handsSkipped++;
  }

  // Update scoreboard
  renderScoreboard(table);
  updateTopBar();

  // Check cut card
  if (table.cutCardReached && !table.needsNewShoe) {
    table.needsNewShoe = true;
    await delay(800);
    showToast('Cut card reached — new shoe next hand');
  }

  // Check game over
  if (G.balance <= 0 && !isSkip && totalBet > 0) {
    G.balance = 0;
    updateBalanceDisplay(0);
    playSound('bust');
    await delay(1500);
    showGameOverScreen(true);
    return;
  }

  await delay(1800);

  // Return to betting
  G.phase = 'betting';
  clearBets();
  clearCards();
  setControlsEnabled(true);
  updateRepeatButton();
  updateDealButton();
}

// ===== Result Display =====

function showResultText(result) {
  const el = document.getElementById('result-text');
  let text = '';
  if (result.winner === 'P') {
    text = result.isNatural
      ? `Player Wins with Natural ${result.playerTotal}!`
      : `Player Wins — ${result.playerTotal} over ${result.bankerTotal}`;
  } else if (result.winner === 'B') {
    text = result.isNatural
      ? `Banker Wins with Natural ${result.bankerTotal}!`
      : `Banker Wins — ${result.bankerTotal} over ${result.playerTotal}`;
  } else {
    text = `Tie — ${result.playerTotal} all`;
  }
  el.textContent = text;
  el.classList.add('visible');
}

function showPayoutText(net) {
  const el = document.getElementById('result-payout');
  el.classList.remove('win', 'lose', 'push');
  if (net > 0) {
    el.textContent = `+$${net.toFixed(2)}`;
    el.classList.add('win');
  } else if (net < 0) {
    el.textContent = `-$${Math.abs(net).toFixed(2)}`;
    el.classList.add('lose');
  } else {
    el.textContent = 'Push';
    el.classList.add('push');
  }
  el.classList.add('visible');
}

function highlightBetZones(result, isCommission) {
  const bets = G.currentBets;
  // Player zone
  if (bets.player > 0) {
    const zone = document.getElementById('zone-player');
    zone.classList.add(result.winner === 'P' ? 'win-highlight' : result.winner === 'B' ? 'lose-highlight' : '');
  }
  // Banker zone
  if (bets.banker > 0) {
    const zone = document.getElementById('zone-banker');
    zone.classList.add(result.winner === 'B' ? 'win-highlight' : result.winner === 'P' ? 'lose-highlight' : '');
  }
  // Tie zone
  if (bets.tie > 0) {
    const zone = document.getElementById('zone-tie');
    zone.classList.add(result.winner === 'T' ? 'win-highlight' : 'lose-highlight');
  }
  // Player Pair zone
  if (bets.playerPair > 0) {
    const zone = document.getElementById('zone-ppair');
    zone.classList.add(result.playerPair ? 'win-highlight' : 'lose-highlight');
  }
  // Banker Pair zone
  if (bets.bankerPair > 0) {
    const zone = document.getElementById('zone-bpair');
    zone.classList.add(result.bankerPair ? 'win-highlight' : 'lose-highlight');
  }
}

// ===== Game Initialization =====

function startNewGame() {
  G = freshGameState();
  showScreen('screen-table-select');
}

function selectTable(tableKey) {
  G.currentTable = tableKey;
  G.stats.tablesUsed.add(tableKey);

  // Initialize both tables if not done
  for (const key of ['commission', 'nonCommission']) {
    if (!G.tables[key].initialized) {
      initializeShoe(G.tables[key]);
      simulateHands(G.tables[key]);
      G.tables[key].initialized = true;
      // If cut card reached during simulation, mark for new shoe
      if (G.tables[key].cutCardReached) {
        G.tables[key].needsNewShoe = true;
      }
    }
  }

  showScreen('screen-game');
  G.phase = 'betting';
  clearBets();
  clearCards();
  updateTopBar();
  updateBetLimits();
  renderScoreboard(getCurrentTable());
  setControlsEnabled(true);
  updateDealButton();
  updateRepeatButton();
}

function switchTable() {
  if (G.phase === 'dealing') return;
  const newTable = G.currentTable === 'commission' ? 'nonCommission' : 'commission';
  G.currentTable = newTable;
  G.stats.tablesUsed.add(newTable);
  G.phase = 'betting';
  clearBets();
  clearCards();
  updateTopBar();
  updateBetLimits();
  renderScoreboard(getCurrentTable());
  setControlsEnabled(true);
  updateDealButton();
  updateRepeatButton();
}

// ===== Cash Out =====

function showCashOutModal() {
  document.getElementById('cashout-message').textContent =
    `Cash out with $${G.balance.toFixed(2)}? This will end your game.`;
  document.getElementById('modal-cashout').classList.add('active');
}

function hideCashOutModal() {
  document.getElementById('modal-cashout').classList.remove('active');
}

function confirmCashOut() {
  hideCashOutModal();
  playSound('cashout');
  setTimeout(() => showGameOverScreen(false), 500);
}

// ===== Game Over =====

function showGameOverScreen(busted) {
  G.gameOver = true;
  G.phase = 'idle';

  const title = document.getElementById('gameover-title');
  const subtitle = document.getElementById('gameover-subtitle');
  if (busted) {
    title.textContent = 'Game Over — Busted!';
    subtitle.textContent = 'Your balance reached $0.';
  } else {
    title.textContent = `Cashed Out: $${G.balance.toFixed(2)}`;
    subtitle.textContent = 'Well played!';
  }

  showScreen('screen-game-over');
  renderBalanceChart();
  renderSessionStats();
  renderGameOverLeaderboard();

  // Score submission
  const submitBtn = document.getElementById('submit-score-btn');
  submitBtn.disabled = false;
  document.getElementById('submit-status').textContent = '';
  document.getElementById('player-name-input').value = '';
  validateNameInput();
}

// ===== Balance Chart =====

function renderBalanceChart() {
  const ctx = document.getElementById('balance-chart').getContext('2d');

  if (G.balanceChartInstance) {
    G.balanceChartInstance.destroy();
  }

  const labels = G.balanceHistory.map((_, i) => i);
  G.balanceChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Balance',
        data: G.balanceHistory,
        borderColor: '#d4af37',
        backgroundColor: 'rgba(212, 175, 55, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.1,
        pointRadius: G.balanceHistory.length > 50 ? 0 : 3,
        pointBackgroundColor: '#d4af37'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        annotation: {}
      },
      scales: {
        x: {
          title: { display: true, text: 'Hand #', color: '#888' },
          ticks: { color: '#888' },
          grid: { color: 'rgba(255,255,255,0.05)' }
        },
        y: {
          title: { display: true, text: 'Balance ($)', color: '#888' },
          ticks: { color: '#888', callback: v => '$' + v },
          grid: { color: 'rgba(255,255,255,0.05)' },
          beginAtZero: true
        }
      }
    },
    plugins: [{
      id: 'startLine',
      beforeDraw(chart) {
        const yScale = chart.scales.y;
        const yPixel = yScale.getPixelForValue(200);
        const ctx2 = chart.ctx;
        ctx2.save();
        ctx2.setLineDash([6, 4]);
        ctx2.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx2.lineWidth = 1;
        ctx2.beginPath();
        ctx2.moveTo(chart.chartArea.left, yPixel);
        ctx2.lineTo(chart.chartArea.right, yPixel);
        ctx2.stroke();
        ctx2.restore();
      }
    }]
  });
}

// ===== Session Stats =====

function renderSessionStats() {
  const s = G.stats;
  const tablesStr = Array.from(s.tablesUsed).map(t =>
    t === 'commission' ? 'Commission' : 'Non-Commission'
  ).join(' & ') || 'None';

  const html = [
    { label: 'Hands Played', value: s.handsPlayed },
    { label: 'Hands Watched', value: s.handsSkipped },
    { label: 'Shoes Played', value: s.shoesPlayed },
    { label: 'Peak Balance', value: '$' + s.peakBalance.toFixed(2), gold: true },
    { label: 'Final Balance', value: '$' + G.balance.toFixed(2), gold: true },
    { label: 'Player Wins', value: s.playerWins },
    { label: 'Banker Wins', value: s.bankerWins },
    { label: 'Ties', value: s.ties },
    { label: 'Biggest Win', value: '+$' + s.biggestWin.toFixed(2) },
    { label: 'Biggest Loss', value: '-$' + Math.abs(s.biggestLoss).toFixed(2) },
    { label: 'Tables Played', value: tablesStr }
  ].map(item => `
    <div class="stat-card">
      <div class="stat-label">${item.label}</div>
      <div class="stat-value${item.gold ? ' gold' : ''}">${item.value}</div>
    </div>
  `).join('');

  document.getElementById('session-stats').innerHTML = html;
}
