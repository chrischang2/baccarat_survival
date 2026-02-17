/* ================================================================
   BACCARAT SURVIVAL — UI Updates, Card Rendering & Event Handlers
   ================================================================ */

// ===== Screen Management =====

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ===== Balance & Top Bar =====

function updateBalanceDisplay(val) {
  document.getElementById('balance-display').textContent = '$' + val.toFixed(2);
}

function updateTopBar() {
  if (!G) return;
  updateBalanceDisplay(G.balance);
  const table = getCurrentTable();
  if (table) {
    document.getElementById('hand-info').textContent =
      `Hand ${table.handCount} | ${table.shoe.length} cards`;
  }
  const tc = G.currentTable;
  document.getElementById('table-label').textContent =
    tc === 'commission' ? 'Commission' : 'Non-Commission';
  document.getElementById('btn-switch-table').textContent =
    tc === 'commission' ? 'Switch to Non-Commission' : 'Switch to Commission';

  // Banker payout label
  document.getElementById('banker-payout-label').textContent =
    tc === 'commission' ? 'Pays 0.95:1' : 'Pays 1:1 (0.5:1 on 6)';
}

// ===== Bet Limits & Display =====

function updateBetLimits() {
  if (!G || !G.currentTable) return;
  const l = LIMITS[G.currentTable];
  document.getElementById('lim-player').textContent = `$${l.player.min}–$${l.player.max}`;
  document.getElementById('lim-banker').textContent = `$${l.banker.min}–$${l.banker.max}`;
  document.getElementById('lim-tie').textContent = `$${l.tie.min}–$${l.tie.max}`;
  document.getElementById('lim-ppair').textContent = `$${l.playerPair.min}–$${l.playerPair.max}`;
  document.getElementById('lim-bpair').textContent = `$${l.bankerPair.min}–$${l.bankerPair.max}`;
}

function updateBetDisplay() {
  for (const key of BET_KEYS) {
    const zoneId = ZONE_MAP[key];
    const amt = G.currentBets[key];
    document.getElementById('amt-' + zoneId).textContent = amt > 0 ? '$' + amt : '';
    const zone = document.getElementById('zone-' + zoneId);
    zone.classList.toggle('has-bet', amt > 0);
  }
  updateDealButton();
}

function updateDealButton() {
  const btn = document.getElementById('btn-deal');
  btn.disabled = !validateBets();
}

// ===== Bet Validation =====

function validateBets() {
  if (!G || G.phase !== 'betting') return false;
  const bets = G.currentBets;
  const limits = LIMITS[G.currentTable];
  const total = BET_KEYS.reduce((s, k) => s + bets[k], 0);
  if (total === 0) return false;
  if (total > G.balance) return false;
  for (const key of BET_KEYS) {
    if (bets[key] > 0) {
      if (bets[key] < limits[key].min || bets[key] > limits[key].max) return false;
    }
  }
  return true;
}

function hasBets() {
  return BET_KEYS.some(k => G.currentBets[k] > 0);
}

// ===== Bet Actions =====

function clearBets() {
  for (const k of BET_KEYS) G.currentBets[k] = 0;
  updateBetDisplay();
}

function setChipSelection(val) {
  G.selectedChip = val;
  document.querySelectorAll('.chip-btn').forEach(b => {
    b.classList.toggle('selected', parseInt(b.dataset.chip) === val);
  });
}

function addBetToZone(betKey) {
  if (G.phase !== 'betting') return;
  const limits = LIMITS[G.currentTable];
  const lim = limits[betKey];
  const current = G.currentBets[betKey];
  let toAdd = G.selectedChip;
  let newAmt = current + toAdd;

  if (newAmt > lim.max) {
    newAmt = lim.max;
  }

  // Check total doesn't exceed balance
  const otherBets = BET_KEYS.reduce((s, k) => s + (k === betKey ? 0 : G.currentBets[k]), 0);
  if (otherBets + newAmt > G.balance) {
    newAmt = Math.floor(G.balance - otherBets);
  }
  if (newAmt < 0) newAmt = 0;

  G.currentBets[betKey] = newAmt;
  playSound('chipClick');
  updateBetDisplay();
}

function updateRepeatButton() {
  const btn = document.getElementById('btn-repeat');
  if (!G.lastBet) { btn.disabled = true; return; }
  const total = BET_KEYS.reduce((s, k) => s + (G.lastBet[k] || 0), 0);
  btn.disabled = total === 0 || total > G.balance;
}

function repeatLastBet() {
  if (!G.lastBet) return;
  const total = BET_KEYS.reduce((s, k) => s + (G.lastBet[k] || 0), 0);
  if (total > G.balance) return;
  for (const k of BET_KEYS) G.currentBets[k] = G.lastBet[k] || 0;
  playSound('chipClick');
  updateBetDisplay();
}

// ===== Card Rendering =====

function getCardHTML(card) {
  const isRed = card.suit === '♥' || card.suit === '♦';
  const colorClass = isRed ? 'card-red' : 'card-black';
  const display = card.value === '10' ? '10' : card.value;
  return `
    <div class="card-face card-front">
      <div class="card-value-top ${colorClass}">${display}<br>${card.suit}</div>
      <div class="card-suit-center ${colorClass}">${card.suit}</div>
      <div class="card-value-bottom ${colorClass}">${display}<br>${card.suit}</div>
    </div>
    <div class="card-face card-back"></div>
  `;
}

function setCardData(side, index, card) {
  const prefix = side === 'player' ? 'p' : 'b';
  const slot = document.getElementById(`${prefix}-card-${index}`);
  const pc = slot.querySelector('.playing-card');
  const inner = pc.querySelector('.card-inner');
  inner.innerHTML = getCardHTML(card);
  pc.classList.add('visible');
  pc.classList.remove('flipped');
}

function flipCard(side, index) {
  const prefix = side === 'player' ? 'p' : 'b';
  const slot = document.getElementById(`${prefix}-card-${index}`);
  slot.querySelector('.playing-card').classList.add('flipped');
}

function clearCards() {
  for (let i = 0; i < 3; i++) {
    for (const prefix of ['p', 'b']) {
      const slot = document.getElementById(`${prefix}-card-${i}`);
      const pc = slot.querySelector('.playing-card');
      pc.classList.remove('visible', 'flipped');
      pc.querySelector('.card-inner').innerHTML =
        '<div class="card-face card-front"></div><div class="card-face card-back"></div>';
    }
  }
  document.getElementById('player-total').textContent = '';
  document.getElementById('player-total').classList.remove('natural');
  document.getElementById('banker-total').textContent = '';
  document.getElementById('banker-total').classList.remove('natural');
  document.getElementById('result-text').textContent = '';
  document.getElementById('result-text').classList.remove('visible');
  document.getElementById('result-payout').textContent = '';
  document.getElementById('result-payout').classList.remove('visible', 'win', 'lose', 'push');
  // Clear bet zone highlights
  document.querySelectorAll('.bet-zone').forEach(z => {
    z.classList.remove('win-highlight', 'lose-highlight');
  });
}

function showTotal(side, total, isNatural) {
  const el = document.getElementById(side === 'player' ? 'player-total' : 'banker-total');
  el.textContent = total;
  if (isNatural) el.classList.add('natural');
}

// ===== Utility =====

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }
function getCurrentTable() { return G ? G.tables[G.currentTable] : null; }

// ===== Toast =====

function showToast(msg, dur) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('visible');
  clearTimeout(t._timeout);
  t._timeout = setTimeout(() => t.classList.remove('visible'), dur || 3000);
}

// ===== Balance Animation =====

function animateBalance(from, to, duration) {
  duration = duration || 600;
  const start = performance.now();
  const diff = to - from;
  function step(ts) {
    const p = Math.min((ts - start) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic
    updateBalanceDisplay(from + diff * eased);
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ===== Controls Enable/Disable =====

function setControlsEnabled(enabled) {
  const controls = ['btn-deal', 'btn-clear', 'btn-repeat', 'btn-skip', 'btn-cashout', 'btn-switch-table'];
  controls.forEach(id => {
    document.getElementById(id).disabled = !enabled;
  });
  document.querySelectorAll('.chip-btn').forEach(b => b.disabled = !enabled);
  document.querySelectorAll('.bet-zone').forEach(z => {
    z.classList.toggle('disabled', !enabled);
  });
  if (enabled) updateDealButton();
}

// ===== Event Handlers =====

function setupEventHandlers() {
  // Menu
  document.getElementById('btn-play').addEventListener('click', startNewGame);
  document.getElementById('btn-highscores').addEventListener('click', showHighScores);
  document.getElementById('btn-credits').addEventListener('click', () => showScreen('screen-credits'));

  // Table select
  document.getElementById('opt-commission').addEventListener('click', () => selectTable('commission'));
  document.getElementById('opt-non-commission').addEventListener('click', () => selectTable('nonCommission'));
  document.getElementById('opt-commission').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') selectTable('commission'); });
  document.getElementById('opt-non-commission').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') selectTable('nonCommission'); });

  // Back buttons
  document.getElementById('btn-back-menu').addEventListener('click', () => showScreen('screen-menu'));
  document.getElementById('btn-back-menu-go').addEventListener('click', () => { G = null; showScreen('screen-menu'); });
  document.getElementById('btn-back-menu-hs').addEventListener('click', () => showScreen('screen-menu'));
  document.getElementById('btn-back-menu-cr').addEventListener('click', () => showScreen('screen-menu'));

  // Top bar
  document.getElementById('btn-switch-table').addEventListener('click', switchTable);
  document.getElementById('btn-cashout').addEventListener('click', showCashOutModal);
  document.getElementById('btn-mute').addEventListener('click', () => {
    if (!G) return;
    G.muted = !G.muted;
    document.getElementById('btn-mute').textContent = G.muted ? '🔇' : '🔊';
  });

  // Cash out modal
  document.getElementById('btn-cashout-cancel').addEventListener('click', hideCashOutModal);
  document.getElementById('btn-cashout-confirm').addEventListener('click', confirmCashOut);

  // Chips
  document.querySelectorAll('.chip-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setChipSelection(parseInt(btn.dataset.chip));
    });
  });

  // Custom bet
  document.getElementById('btn-custom-set').addEventListener('click', () => {
    const val = parseInt(document.getElementById('custom-bet-input').value);
    if (val > 0) setChipSelection(val);
  });
  document.getElementById('custom-bet-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const val = parseInt(document.getElementById('custom-bet-input').value);
      if (val > 0) setChipSelection(val);
    }
  });

  // Bet zones
  document.querySelectorAll('.bet-zone').forEach(zone => {
    const betKey = zone.dataset.bet;
    zone.addEventListener('click', () => addBetToZone(betKey));
    zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') addBetToZone(betKey); });
  });

  // Action buttons
  document.getElementById('btn-clear').addEventListener('click', () => { clearBets(); playSound('chipClick'); });
  document.getElementById('btn-repeat').addEventListener('click', repeatLastBet);
  document.getElementById('btn-skip').addEventListener('click', () => dealHand(true));
  document.getElementById('btn-deal').addEventListener('click', () => dealHand(false));

  // Score submission
  document.getElementById('player-name-input').addEventListener('input', validateNameInput);
  document.getElementById('submit-score-btn').addEventListener('click', submitScore);

  // Scoreboard toggle (mobile)
  document.getElementById('scoreboard-toggle').addEventListener('click', () => {
    const panel = document.getElementById('scoreboard-panel');
    const toggle = document.getElementById('scoreboard-toggle');
    const isOpen = panel.classList.toggle('open');
    toggle.textContent = isOpen ? '▼ Scoreboard' : '▲ Scoreboard';
  });

  // Keyboard shortcut: Escape to close modals
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      hideCashOutModal();
    }
  });
}

// ===== Initialize =====

function init() {
  setupEventHandlers();
  showScreen('screen-menu');
}

// Start when DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
