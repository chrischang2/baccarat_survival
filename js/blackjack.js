/* ================================================================
   BACCARAT SURVIVAL — Blackjack Table
   Rules: 4-deck shoe, dealer stands on 17, hits on 16.
   Blackjack pays 3:2. Insurance 2:1. Pair side-bet 11:1.
   Split & double-down available. Min $5, Max $10,000.
   ================================================================ */

const BJ_LIMITS = { min: 5, max: 10000 };
const BJ_PAIR_LIMITS = { min: 1, max: 500 };

// ===== Blackjack Hand State =====

let BJ = null; // Blackjack round state

function freshBJState() {
  return {
    shoe: [],
    cutCardThreshold: 0,
    cutCardReached: false,
    needsNewShoe: false,
    handsPlayed: 0
  };
}

function createBJShoe() {
  const shoe = [];
  for (let d = 0; d < 4; d++) {
    for (const s of SUITS) {
      for (const v of VALUES) {
        shoe.push({ value: v, suit: s });
      }
    }
  }
  // Fisher-Yates shuffle
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
}

function initBJShoe() {
  if (!G.bjTable) G.bjTable = freshBJState();
  const t = G.bjTable;
  t.shoe = createBJShoe(); // 4-deck shoe
  // Burn first card only
  if (t.shoe.length > 0) t.shoe.shift();
  t.cutCardThreshold = randomInt(30, 52);
  t.cutCardReached = false;
  t.needsNewShoe = false;
  // Simulate a random number of prior hands (0–24)
  bjSimulatePriorHands(t);
}

function bjSimulatePriorHands(t) {
  const count = randomInt(0, 24);
  for (let i = 0; i < count; i++) {
    if (t.shoe.length < 10) break;
    if (t.cutCardReached) break;
    // Deal a quick simulated hand: 2 player + 2 dealer + possible hits
    const pCards = [t.shoe.shift(), t.shoe.shift()];
    const dCards = [t.shoe.shift(), t.shoe.shift()];
    if (!pCards[0] || !pCards[1] || !dCards[0] || !dCards[1]) break;
    let pVal = bjHandValue(pCards);
    let dVal = bjHandValue(dCards);
    // Skip further draws if either is natural
    if (pVal < 21 && dVal < 21) {
      // Simulate basic player hits (hit on < 12)
      while (pVal < 12 && t.shoe.length > 0) {
        pCards.push(t.shoe.shift());
        pVal = bjHandValue(pCards);
      }
      // Simulate dealer draws (hit on < 17)
      if (pVal <= 21) {
        while (dVal < 17 && t.shoe.length > 0) {
          dCards.push(t.shoe.shift());
          dVal = bjHandValue(dCards);
        }
      }
    }
    t.handsPlayed++;
    if (t.shoe.length <= t.cutCardThreshold) {
      t.cutCardReached = true;
    }
  }
}

function bjDealCard() {
  const t = G.bjTable;
  if (t.shoe.length === 0) return null;
  const card = t.shoe.shift();
  if (t.shoe.length <= t.cutCardThreshold) {
    t.cutCardReached = true;
  }
  return card;
}

// ===== Blackjack Card Values =====

function bjCardValue(card) {
  if (['J', 'Q', 'K'].includes(card.value)) return 10;
  if (card.value === '10') return 10;
  if (card.value === 'A') return 11; // soft, adjusted in handValue
  return parseInt(card.value);
}

function bjHandValue(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    const v = bjCardValue(c);
    total += v;
    if (c.value === 'A') aces++;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

function bjIsSoft(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    const v = bjCardValue(c);
    total += v;
    if (c.value === 'A') aces++;
  }
  while (total > 21 && aces > 1) {
    total -= 10;
    aces--;
  }
  // If there's still an ace counting as 11 and total <= 21
  return aces > 0 && total <= 21;
}

function bjIsBlackjack(cards) {
  return cards.length === 2 && bjHandValue(cards) === 21;
}

function bjIsBust(cards) {
  return bjHandValue(cards) > 21;
}

function bjIsPair(cards) {
  return cards.length >= 2 && cards[0].value === cards[1].value;
}

// ===== Blackjack Round State =====

function createBJRound(mainBet, pairBet) {
  return {
    mainBet,
    pairBet: pairBet || 0,
    insuranceBet: 0,
    dealerCards: [],
    hands: [{ cards: [], bet: mainBet, doubled: false, from_split: false, stood: false, result: null }],
    activeHandIndex: 0,
    phase: 'dealing', // dealing, player-turn, insurance-offer, dealer-turn, settle
    dealerHoleRevealed: false
  };
}

// ===== Blackjack UI Rendering =====

function bjRenderAll() {
  if (!BJ) return;

  // Dealer cards
  const dealerArea = document.getElementById('bj-dealer-cards');
  dealerArea.innerHTML = '';
  BJ.dealerCards.forEach((card, i) => {
    const isHole = (i === 1 && !BJ.dealerHoleRevealed);
    dealerArea.innerHTML += bjCardSlotHTML(card, isHole, `bj-d-${i}`);
  });

  // Dealer total
  const dtEl = document.getElementById('bj-dealer-total');
  if (BJ.dealerHoleRevealed) {
    const dt = bjHandValue(BJ.dealerCards);
    dtEl.textContent = dt;
    if (bjIsBlackjack(BJ.dealerCards)) dtEl.textContent = 'BJ';
  } else if (BJ.dealerCards.length > 0) {
    dtEl.textContent = bjCardValue(BJ.dealerCards[0]);
  } else {
    dtEl.textContent = '';
  }

  // Player hands
  const playerArea = document.getElementById('bj-player-hands');
  playerArea.innerHTML = '';
  BJ.hands.forEach((hand, hi) => {
    const isActive = (hi === BJ.activeHandIndex && BJ.phase === 'player-turn');
    const handDiv = document.createElement('div');
    handDiv.className = 'bj-hand' + (isActive ? ' bj-hand-active' : '') + (BJ.hands.length > 1 ? ' bj-hand-split' : '');

    let cardsHTML = '';
    hand.cards.forEach((card, ci) => {
      cardsHTML += bjCardSlotHTML(card, false, `bj-p${hi}-${ci}`);
    });

    const hv = bjHandValue(hand.cards);
    const hvText = bjIsBlackjack(hand.cards) ? 'BJ' : (bjIsBust(hand.cards) ? 'BUST' : hv);
    const betLabel = hand.doubled ? `$${hand.bet} (doubled)` : `$${hand.bet}`;
    const resultLabel = hand.result ? ` — ${hand.result}` : '';

    handDiv.innerHTML = `
      <div class="bj-hand-cards">${cardsHTML}</div>
      <div class="bj-hand-info">
        <span class="bj-hand-total ${bjIsBust(hand.cards) ? 'bust' : ''} ${bjIsBlackjack(hand.cards) ? 'natural' : ''}">${hvText}</span>
        <span class="bj-hand-bet">${betLabel}${resultLabel}</span>
      </div>
    `;
    playerArea.appendChild(handDiv);
  });

  // Pair bet indicator
  const pairEl = document.getElementById('bj-pair-status');
  if (BJ.pairBet > 0) {
    const isPair = BJ.hands[0].cards.length >= 2 && bjIsPair(BJ.hands[0].cards);
    if (BJ.phase === 'dealing') {
      pairEl.textContent = `Pair Bet: $${BJ.pairBet}`;
    } else {
      pairEl.textContent = isPair
        ? `Pair! +$${(BJ.pairBet * 11).toFixed(2)}`
        : `Pair Bet: -$${BJ.pairBet}`;
      pairEl.className = 'bj-pair-status ' + (isPair ? 'pair-win' : 'pair-lose');
    }
  } else {
    pairEl.textContent = '';
  }

  // Insurance indicator
  const insEl = document.getElementById('bj-insurance-status');
  if (BJ.insuranceBet > 0) {
    insEl.textContent = `Insurance: $${BJ.insuranceBet}`;
  } else {
    insEl.textContent = '';
  }

  bjUpdateActions();
}

function bjCardSlotHTML(card, faceDown, id) {
  if (faceDown) {
    return `<div class="bj-card-slot" id="${id}">
      <div class="bj-playing-card">
        <div class="card-face card-back" style="transform:none;position:relative"></div>
      </div>
    </div>`;
  }
  const isRed = card.suit === '♥' || card.suit === '♦';
  const colorClass = isRed ? 'card-red' : 'card-black';
  const display = card.value;
  return `<div class="bj-card-slot" id="${id}">
    <div class="bj-playing-card">
      <div class="card-face card-front" style="position:relative;transform:none">
        <div class="card-value-top ${colorClass}">${display}<br>${card.suit}</div>
        <div class="card-suit-center ${colorClass}">${card.suit}</div>
        <div class="card-value-bottom ${colorClass}">${display}<br>${card.suit}</div>
      </div>
    </div>
  </div>`;
}

// ===== Blackjack Action Buttons =====

function bjUpdateActions() {
  if (!BJ) {
    document.getElementById('bj-actions').style.display = 'none';
    return;
  }

  const actionsEl = document.getElementById('bj-actions');
  const hand = BJ.hands[BJ.activeHandIndex];

  if (BJ.phase === 'insurance-offer') {
    actionsEl.style.display = 'flex';
    actionsEl.innerHTML = `
      <span class="bj-prompt">Dealer shows Ace — Insurance? (costs $${(BJ.mainBet / 2).toFixed(2)})</span>
      <button class="action-btn deal" id="bj-btn-insurance-yes">Yes</button>
      <button class="action-btn clear" id="bj-btn-insurance-no">No</button>
    `;
    document.getElementById('bj-btn-insurance-yes').onclick = bjTakeInsurance;
    document.getElementById('bj-btn-insurance-no').onclick = bjDeclineInsurance;
    return;
  }

  if (BJ.phase !== 'player-turn' || !hand) {
    actionsEl.style.display = 'none';
    return;
  }

  actionsEl.style.display = 'flex';
  const canSplit = hand.cards.length === 2 && hand.cards[0].value === hand.cards[1].value
    && BJ.hands.length < 4 && G.balance >= hand.bet;
  const canDouble = hand.cards.length === 2 && G.balance >= hand.bet && !hand.from_split;
  // Allow double after split only if 2 cards
  const canDoubleAfterSplit = hand.cards.length === 2 && G.balance >= hand.bet && hand.from_split;

  let btns = `
    <button class="action-btn deal" id="bj-btn-hit">Hit</button>
    <button class="action-btn clear" id="bj-btn-stand">Stand</button>
  `;
  if (canDouble || canDoubleAfterSplit) {
    btns += `<button class="action-btn repeat" id="bj-btn-double">Double</button>`;
  }
  if (canSplit) {
    btns += `<button class="action-btn skip" id="bj-btn-split">Split</button>`;
  }
  actionsEl.innerHTML = btns;

  document.getElementById('bj-btn-hit').onclick = bjHit;
  document.getElementById('bj-btn-stand').onclick = bjStand;
  const dblBtn = document.getElementById('bj-btn-double');
  if (dblBtn) dblBtn.onclick = bjDouble;
  const splitBtn = document.getElementById('bj-btn-split');
  if (splitBtn) splitBtn.onclick = bjSplit;
}

// ===== Blackjack Deal Flow =====

async function bjStartRound() {
  const mainBet = G.bjBets.main;
  const pairBet = G.bjBets.pair;

  if (mainBet < BJ_LIMITS.min || mainBet > BJ_LIMITS.max) {
    showToast(`Bet must be $${BJ_LIMITS.min}–$${BJ_LIMITS.max}`);
    return;
  }
  if (pairBet > 0 && (pairBet < BJ_PAIR_LIMITS.min || pairBet > BJ_PAIR_LIMITS.max)) {
    showToast(`Pair bet must be $${BJ_PAIR_LIMITS.min}–$${BJ_PAIR_LIMITS.max}`);
    return;
  }

  const totalBet = mainBet + pairBet;
  if (totalBet > G.balance) {
    showToast('Not enough balance');
    return;
  }

  // Check shoe
  const t = G.bjTable;
  if (t.needsNewShoe || t.shoe.length < 20) {
    playSound('shuffle');
    showToast('Shuffling new shoe...');
    await delay(800);
    initBJShoe();
  }

  // Deduct bet
  G.balance -= totalBet;
  G.balance = Math.round(G.balance * 100) / 100;
  updateBalanceDisplay(G.balance);
  updateGoalDisplay();

  // Save last bet
  G.bjLastBet = { main: mainBet, pair: pairBet };

  BJ = createBJRound(mainBet, pairBet);
  G.phase = 'dealing';
  bjSetBettingEnabled(false);

  // Deal: player, dealer, player, dealer(hole)
  BJ.hands[0].cards.push(bjDealCard());
  bjRenderAll();
  playSound('cardFlip');
  await delay(300);

  BJ.dealerCards.push(bjDealCard());
  bjRenderAll();
  playSound('cardFlip');
  await delay(300);

  BJ.hands[0].cards.push(bjDealCard());
  bjRenderAll();
  playSound('cardFlip');
  await delay(300);

  BJ.dealerCards.push(bjDealCard()); // hole card
  bjRenderAll();
  playSound('cardFlip');
  await delay(400);

  // Settle pair bet immediately
  if (BJ.pairBet > 0) {
    if (bjIsPair(BJ.hands[0].cards)) {
      const pairWin = BJ.pairBet * 11;
      G.balance += BJ.pairBet + pairWin; // return bet + winnings
      G.balance = Math.round(G.balance * 100) / 100;
    }
    // else pair bet lost (already deducted)
    bjRenderAll();
  }

  // Check dealer ace for insurance
  if (BJ.dealerCards[0].value === 'A') {
    BJ.phase = 'insurance-offer';
    bjRenderAll();
    return; // Wait for insurance decision
  }

  // Check dealer blackjack (10-value up card)
  if (bjCardValue(BJ.dealerCards[0]) === 10 && bjIsBlackjack(BJ.dealerCards)) {
    BJ.dealerHoleRevealed = true;
    bjRenderAll();
    await delay(800);
    await bjSettleAll();
    return;
  }

  // Check player blackjack
  if (bjIsBlackjack(BJ.hands[0].cards)) {
    BJ.dealerHoleRevealed = true;
    bjRenderAll();
    await delay(800);
    await bjSettleAll();
    return;
  }

  BJ.phase = 'player-turn';
  bjRenderAll();
}

// ===== Insurance =====

async function bjTakeInsurance() {
  const insCost = Math.round(BJ.mainBet / 2 * 100) / 100;
  if (insCost > G.balance) {
    showToast('Not enough for insurance');
    bjDeclineInsurance();
    return;
  }
  G.balance -= insCost;
  G.balance = Math.round(G.balance * 100) / 100;
  BJ.insuranceBet = insCost;
  updateBalanceDisplay(G.balance);
  await bjAfterInsuranceDecision();
}

async function bjDeclineInsurance() {
  await bjAfterInsuranceDecision();
}

async function bjAfterInsuranceDecision() {
  // Check if dealer has blackjack
  if (bjIsBlackjack(BJ.dealerCards)) {
    BJ.dealerHoleRevealed = true;
    bjRenderAll();
    await delay(600);

    // Insurance pays 2:1
    if (BJ.insuranceBet > 0) {
      G.balance += BJ.insuranceBet * 3; // return bet + 2x
      G.balance = Math.round(G.balance * 100) / 100;
      showToast('Dealer Blackjack! Insurance pays 2:1');
    } else {
      showToast('Dealer Blackjack!');
    }
    await delay(400);
    await bjSettleAll();
    return;
  }

  // No dealer blackjack — insurance lost
  if (BJ.insuranceBet > 0) {
    showToast('No dealer blackjack — insurance lost');
    BJ.insuranceBet = 0; // already deducted
  }

  // Check player blackjack
  if (bjIsBlackjack(BJ.hands[0].cards)) {
    BJ.dealerHoleRevealed = true;
    bjRenderAll();
    await delay(800);
    await bjSettleAll();
    return;
  }

  BJ.phase = 'player-turn';
  bjRenderAll();
}

// ===== Player Actions =====

async function bjHit() {
  const hand = BJ.hands[BJ.activeHandIndex];
  hand.cards.push(bjDealCard());
  playSound('cardFlip');
  bjRenderAll();

  if (bjIsBust(hand.cards) || bjHandValue(hand.cards) === 21) {
    await delay(400);
    await bjAdvanceHand();
  }
}

async function bjStand() {
  BJ.hands[BJ.activeHandIndex].stood = true;
  await bjAdvanceHand();
}

async function bjDouble() {
  const hand = BJ.hands[BJ.activeHandIndex];
  const extraBet = hand.bet;
  if (extraBet > G.balance) {
    showToast('Not enough balance to double');
    return;
  }
  G.balance -= extraBet;
  G.balance = Math.round(G.balance * 100) / 100;
  hand.bet += extraBet;
  hand.doubled = true;
  updateBalanceDisplay(G.balance);

  hand.cards.push(bjDealCard());
  playSound('cardFlip');
  bjRenderAll();
  await delay(400);
  await bjAdvanceHand();
}

async function bjSplit() {
  const hand = BJ.hands[BJ.activeHandIndex];
  const splitBet = hand.bet;
  if (splitBet > G.balance) {
    showToast('Not enough balance to split');
    return;
  }
  G.balance -= splitBet;
  G.balance = Math.round(G.balance * 100) / 100;
  updateBalanceDisplay(G.balance);

  const card2 = hand.cards.pop();
  // Deal one card to each new hand
  hand.cards.push(bjDealCard());
  hand.from_split = true;
  playSound('cardFlip');

  const newHand = {
    cards: [card2, bjDealCard()],
    bet: splitBet,
    doubled: false,
    from_split: true,
    stood: false,
    result: null
  };
  BJ.hands.splice(BJ.activeHandIndex + 1, 0, newHand);
  playSound('cardFlip');
  bjRenderAll();
  await delay(300);

  // If first hand is 21, auto-stand and advance
  if (bjHandValue(hand.cards) === 21) {
    await delay(300);
    await bjAdvanceHand();
  }
}

async function bjAdvanceHand() {
  BJ.activeHandIndex++;
  if (BJ.activeHandIndex < BJ.hands.length) {
    const nextHand = BJ.hands[BJ.activeHandIndex];
    // If next hand is already 21 or bust, advance again
    if (bjHandValue(nextHand.cards) === 21 || bjIsBust(nextHand.cards)) {
      bjRenderAll();
      await delay(400);
      await bjAdvanceHand();
      return;
    }
    BJ.phase = 'player-turn';
    bjRenderAll();
  } else {
    // All hands done — dealer turn
    await bjDealerTurn();
  }
}

// ===== Dealer Turn =====

async function bjDealerTurn() {
  BJ.phase = 'dealer-turn';
  BJ.dealerHoleRevealed = true;
  bjRenderAll();
  await delay(600);

  // Check if all player hands busted
  const allBust = BJ.hands.every(h => bjIsBust(h.cards));
  if (allBust) {
    await bjSettleAll();
    return;
  }

  // Dealer draws: hit on 16 and below, stand on 17+
  while (bjHandValue(BJ.dealerCards) < 17) {
    BJ.dealerCards.push(bjDealCard());
    playSound('cardFlip');
    bjRenderAll();
    await delay(500);
  }

  await delay(400);
  await bjSettleAll();
}

// ===== Settlement =====

async function bjSettleAll() {
  BJ.phase = 'settle';
  const dealerVal = bjHandValue(BJ.dealerCards);
  const dealerBJ = bjIsBlackjack(BJ.dealerCards);
  const dealerBust = bjIsBust(BJ.dealerCards);
  let totalNet = 0;

  for (const hand of BJ.hands) {
    const pVal = bjHandValue(hand.cards);
    const pBJ = bjIsBlackjack(hand.cards) && !hand.from_split;
    const pBust = bjIsBust(hand.cards);

    if (pBust) {
      hand.result = 'Lose';
      totalNet -= hand.bet; // bet already deducted from balance
    } else if (pBJ && dealerBJ) {
      // Push on both blackjack
      hand.result = 'Push';
      G.balance += hand.bet;
      totalNet += 0;
    } else if (pBJ) {
      // Player blackjack pays 3:2
      const winnings = hand.bet * 1.5;
      G.balance += hand.bet + winnings;
      totalNet += winnings;
      hand.result = 'Blackjack!';
    } else if (dealerBJ) {
      hand.result = 'Lose';
      totalNet -= hand.bet;
    } else if (dealerBust) {
      G.balance += hand.bet * 2;
      totalNet += hand.bet;
      hand.result = 'Win!';
    } else if (pVal > dealerVal) {
      G.balance += hand.bet * 2;
      totalNet += hand.bet;
      hand.result = 'Win!';
    } else if (pVal === dealerVal) {
      G.balance += hand.bet; // push — return bet
      hand.result = 'Push';
    } else {
      hand.result = 'Dealer Wins';
      totalNet -= hand.bet;
    }
  }

  G.balance = Math.round(G.balance * 100) / 100;
  if (G.balance > G.stats.peakBalance) G.stats.peakBalance = G.balance;

  // Calculate actual net (total change from main + pair + insurance)
  const totalWagered = BJ.mainBet + BJ.pairBet + BJ.insuranceBet;
  const actualNet = G.balance - (G.balance - totalNet); // simplified
  // We'll track the bet net for stats
  if (totalNet > 0) {
    if (totalNet > G.stats.biggestWin) G.stats.biggestWin = totalNet;
  } else if (totalNet < 0) {
    if (totalNet < G.stats.biggestLoss) G.stats.biggestLoss = totalNet;
  }

  G.stats.handsPlayed++;
  G.bjTable.handsPlayed++;
  G.stats.tablesUsed.add('blackjack');
  G.balanceHistory.push(G.balance);

  bjRenderAll();
  updateBalanceDisplay(G.balance);
  updateGoalDisplay();

  // Show result text
  const resultEl = document.getElementById('bj-result-text');
  if (totalNet > 0) {
    resultEl.textContent = `+$${totalNet.toFixed(2)}`;
    resultEl.className = 'bj-result-text win';
    playSound('win');
  } else if (totalNet < 0) {
    resultEl.textContent = `Net: -$${Math.abs(totalNet).toFixed(2)}`;
    resultEl.className = 'bj-result-text lose';
    playSound('lose');
  } else {
    resultEl.textContent = 'Push';
    resultEl.className = 'bj-result-text push';
  }

  // Check cut card
  if (G.bjTable.cutCardReached && !G.bjTable.needsNewShoe) {
    G.bjTable.needsNewShoe = true;
    await delay(600);
    showToast('Cut card reached — new shoe next hand');
  }

  // Check game over
  const minBet = getMinimumBet();
  if (G.balance < minBet) {
    await delay(1500);
    if (G.balance <= 0) G.balance = 0;
    updateBalanceDisplay(G.balance);
    playSound('bust');
    if (G.balance > 0) showToast('Balance too low to place any bet');
    await delay(1000);
    showGameOverScreen(true);
    return;
  }

  // Check goal
  if (!G.goalReached && G.balance >= GOAL_AMOUNT) {
    G.goalReached = true;
    await delay(800);
    showGoalReachedModal();
    return;
  }

  await delay(2000);
  bjEndRound();
}

function bjEndRound() {
  BJ = null;
  G.phase = 'betting';
  document.getElementById('bj-result-text').textContent = '';
  document.getElementById('bj-result-text').className = 'bj-result-text';
  document.getElementById('bj-dealer-cards').innerHTML = '';
  document.getElementById('bj-dealer-total').textContent = '';
  document.getElementById('bj-player-hands').innerHTML = '';
  document.getElementById('bj-pair-status').textContent = '';
  document.getElementById('bj-pair-status').className = 'bj-pair-status';
  document.getElementById('bj-insurance-status').textContent = '';
  document.getElementById('bj-actions').style.display = 'none';
  bjSetBettingEnabled(true);
  bjUpdateBetDisplay();
  const repBtn = document.getElementById('bj-btn-repeat');
  if (repBtn) repBtn.disabled = !G.bjLastBet;
}

// ===== Blackjack Betting UI (zone-click, same pattern as baccarat) =====

function bjSetBettingEnabled(enabled) {
  ['bj-btn-deal', 'bj-btn-clear', 'bj-btn-repeat', 'bj-btn-cashout', 'bj-btn-back-tables'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = !enabled;
  });
  document.querySelectorAll('#bj-chip-row .chip-btn').forEach(b => b.disabled = !enabled);
  document.querySelectorAll('#screen-blackjack .bet-zone').forEach(z => {
    z.classList.toggle('disabled', !enabled);
  });
  if (enabled) bjUpdateDealButton();
}

function bjUpdateDealButton() {
  const btn = document.getElementById('bj-btn-deal');
  if (!btn || !G) return;
  const m = G.bjBets.main;
  const p = G.bjBets.pair;
  const total = m + p;
  const valid = m >= BJ_LIMITS.min && m <= BJ_LIMITS.max
    && (p === 0 || (p >= BJ_PAIR_LIMITS.min && p <= BJ_PAIR_LIMITS.max))
    && total <= G.balance;
  btn.disabled = !valid;
}

function bjUpdateBetDisplay() {
  if (!G) return;
  const mainEl = document.getElementById('bj-amt-main');
  const pairEl = document.getElementById('bj-amt-pair');
  if (mainEl) mainEl.textContent = G.bjBets.main > 0 ? '$' + G.bjBets.main : '';
  if (pairEl) pairEl.textContent = G.bjBets.pair > 0 ? '$' + G.bjBets.pair : '';
  document.getElementById('bj-zone-main').classList.toggle('has-bet', G.bjBets.main > 0);
  document.getElementById('bj-zone-pair').classList.toggle('has-bet', G.bjBets.pair > 0);
  bjUpdateDealButton();
}

function bjAddBetToZone(zone) {
  if (!G || G.phase !== 'betting') return;
  const chip = G.bjSelectedChip || 5;
  const limits = zone === 'main' ? BJ_LIMITS : BJ_PAIR_LIMITS;
  let current = G.bjBets[zone] || 0;
  let newAmt = current + chip;

  if (newAmt > limits.max) newAmt = limits.max;

  const otherBet = zone === 'main' ? (G.bjBets.pair || 0) : (G.bjBets.main || 0);
  if (otherBet + newAmt > G.balance) {
    newAmt = Math.round((G.balance - otherBet) * 100) / 100;
  }
  if (newAmt < 0) newAmt = 0;

  G.bjBets[zone] = newAmt;
  playSound('chipClick');
  bjUpdateBetDisplay();
}

function bjSetChipSelection(val) {
  G.bjSelectedChip = val;
  document.querySelectorAll('#bj-chip-row .chip-btn').forEach(b => {
    b.classList.toggle('selected', parseFloat(b.dataset.bjchip) === val);
  });
}

function bjClearBets() {
  G.bjBets = { main: 0, pair: 0 };
  bjUpdateBetDisplay();
}

function bjRepeatBet() {
  if (!G.bjLastBet) return;
  const total = G.bjLastBet.main + G.bjLastBet.pair;
  if (total > G.balance) return;
  G.bjBets = { ...G.bjLastBet };
  playSound('chipClick');
  bjUpdateBetDisplay();
}

// ===== Navigate to/from Blackjack =====

function selectBlackjack() {
  G.currentTable = 'blackjack';
  G.stats.tablesUsed.add('blackjack');

  if (!G.bjTable) {
    G.bjTable = freshBJState();
    initBJShoe();
  }
  if (!G.bjBets) G.bjBets = { main: 0, pair: 0 };
  if (!G.bjLastBet) G.bjLastBet = null;
  if (!G.bjSelectedChip) G.bjSelectedChip = 5;

  showScreen('screen-blackjack');
  G.phase = 'betting';
  updateBalanceDisplay(G.balance);
  updateGoalDisplay();
  bjSetBettingEnabled(true);
  bjUpdateBetDisplay();
  bjSetChipSelection(G.bjSelectedChip);
  bjEndRound(); // Clean slate
}

function bjBackToTables() {
  if (G.phase === 'dealing' || (BJ && BJ.phase !== 'settle')) return;
  BJ = null;
  G.phase = 'idle';
  showScreen('screen-table-select');
}
