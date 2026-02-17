/* ================================================================
   BACCARAT SURVIVAL — Card & Shoe Mechanics + Drawing Rules
   ================================================================ */

const SUITS = ['♠', '♥', '♦', '♣'];
const VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

// ===== Shoe Creation & Shuffling =====

function createShoe() {
  const shoe = [];
  for (let d = 0; d < 8; d++) {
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

// ===== Card Values =====

function cardGameValue(card) {
  if (['10', 'J', 'Q', 'K'].includes(card.value)) return 0;
  if (card.value === 'A') return 1;
  return parseInt(card.value);
}

function cardBurnValue(card) {
  if (['10', 'J', 'Q', 'K'].includes(card.value)) return 10;
  if (card.value === 'A') return 1;
  return parseInt(card.value);
}

function handTotal(cards) {
  return cards.reduce((s, c) => s + cardGameValue(c), 0) % 10;
}

// ===== Burn Procedure =====

function performBurn(shoe) {
  if (shoe.length === 0) return 0;
  const first = shoe.shift();
  const burnCount = cardBurnValue(first);
  const burned = Math.min(burnCount, shoe.length);
  shoe.splice(0, burned);
  return 1 + burned;
}

// ===== Shoe Initialization =====

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function initializeShoe(table) {
  table.shoe = createShoe();
  performBurn(table.shoe);
  table.cutCardThreshold = randomInt(15, 20);
  table.cutCardReached = false;
  table.needsNewShoe = false;
  table.history = [];
  table.handCount = 0;
}

function dealCardFromShoe(table) {
  if (table.shoe.length === 0) return null;
  const card = table.shoe.shift();
  if (table.shoe.length <= table.cutCardThreshold) {
    table.cutCardReached = true;
  }
  return card;
}

// ===== Punto Banco Drawing Rules =====

function shouldPlayerDraw(total) {
  return total <= 5;
}

function shouldBankerDraw(bankerTotal, playerThirdCard) {
  if (playerThirdCard === null) {
    // Player stood — Banker draws on 0-5, stands on 6-7
    return bankerTotal <= 5;
  }
  const p3 = cardGameValue(playerThirdCard);
  switch (bankerTotal) {
    case 0: case 1: case 2: return true;
    case 3: return p3 !== 8;
    case 4: return [2, 3, 4, 5, 6, 7].includes(p3);
    case 5: return [4, 5, 6, 7].includes(p3);
    case 6: return [6, 7].includes(p3);
    case 7: return false;
    default: return false;
  }
}

// ===== Simulate a Complete Hand from Shoe =====

function playHandFromShoe(table) {
  const pCards = [];
  const bCards = [];

  pCards.push(dealCardFromShoe(table));
  bCards.push(dealCardFromShoe(table));
  pCards.push(dealCardFromShoe(table));
  bCards.push(dealCardFromShoe(table));

  if (!pCards[0] || !bCards[0] || !pCards[1] || !bCards[1]) return null;

  let pTotal = handTotal(pCards);
  let bTotal = handTotal(bCards);
  let playerThirdCard = null;

  // Check naturals
  if (pTotal < 8 && bTotal < 8) {
    if (shouldPlayerDraw(pTotal)) {
      playerThirdCard = dealCardFromShoe(table);
      if (playerThirdCard) pCards.push(playerThirdCard);
      pTotal = handTotal(pCards);
    }
    if (shouldBankerDraw(bTotal, playerThirdCard)) {
      const bThird = dealCardFromShoe(table);
      if (bThird) bCards.push(bThird);
      bTotal = handTotal(bCards);
    }
  }

  const playerPair = pCards[0].value === pCards[1].value;
  const bankerPair = bCards[0].value === bCards[1].value;
  let winner;
  if (pTotal > bTotal) winner = 'P';
  else if (bTotal > pTotal) winner = 'B';
  else winner = 'T';

  const result = {
    winner,
    playerTotal: pTotal,
    bankerTotal: bTotal,
    playerPair,
    bankerPair,
    playerCards: pCards,
    bankerCards: bCards,
    isNatural: (pCards.length === 2 && pTotal >= 8) || (bCards.length === 2 && bTotal >= 8)
  };

  table.history.push(result);
  table.handCount++;
  return result;
}

// ===== Simulate Pre-Play Hands =====

function simulateHands(table) {
  const count = randomInt(5, 40);
  for (let i = 0; i < count; i++) {
    if (table.shoe.length < 6) break;
    if (table.cutCardReached) break;
    playHandFromShoe(table);
  }
}

// ===== Payout Calculation =====

function calculatePayout(bets, result, isCommission) {
  let net = 0;

  // Player bet
  if (result.winner === 'P') {
    net += bets.player;
  } else if (result.winner === 'B') {
    net -= bets.player;
  }
  // Tie: player/banker main bets push

  // Banker bet
  if (result.winner === 'B') {
    if (isCommission) {
      net += bets.banker * 0.95;
    } else {
      net += (result.bankerTotal === 6) ? bets.banker * 0.5 : bets.banker;
    }
  } else if (result.winner === 'P') {
    net -= bets.banker;
  }

  // Tie bet
  if (result.winner === 'T') {
    net += bets.tie * 8;
  } else {
    net -= bets.tie;
  }

  // Player Pair
  net += result.playerPair ? bets.playerPair * 11 : -bets.playerPair;

  // Banker Pair
  net += result.bankerPair ? bets.bankerPair * 11 : -bets.bankerPair;

  return net;
}
