/* ================================================================
   BACCARAT SURVIVAL — Roulette Table (American, 0 & 00)
   Numbers pay 35:1. Min $1, Max $250.
   All inside bets: straight, split, street, corner, six-line, basket.
   ================================================================ */

const RL_LIMITS = { min: 1, max: 250 };
const RL_RED = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];

let rlBetMode = 'straight';

// ===== Number Helpers =====

function rlDisplay(n) { return n === 37 ? '00' : String(n); }

function rlColor(n) {
  if (n === 0 || n === 37) return 'green';
  return RL_RED.includes(n) ? 'red' : 'black';
}

function rlGridRow(n) { return 2 - ((n - 1) % 3); }
function rlGridCol(n) { return Math.floor((n - 1) / 3); }
function rlStreetBase(n) { return n - ((n - 1) % 3); }
function rlStreetNums(n) { const b = rlStreetBase(n); return [b, b + 1, b + 2]; }

// All 22 valid corner positions (each is [a,b,c,d] sorted)
function rlAllCorners() {
  const out = [];
  for (let r = 0; r <= 1; r++)
    for (let c = 0; c <= 10; c++) {
      const tl = c * 3 + (3 - r);
      out.push([tl - 1, tl, tl + 2, tl + 3].sort((a, b) => a - b));
    }
  return out;
}

function rlCornersFor(n) { return rlAllCorners().filter(c => c.includes(n)); }

// ===== Bet Key & Payout =====

function rlBetKey(type, nums) {
  if (!nums || nums.length === 0) return type;
  return type + '_' + nums.slice().sort((a, b) => a - b).join('_');
}

function rlBetNums(key) {
  const parts = key.split('_');
  const type = parts[0];
  const nums = parts.slice(1).map(Number);

  switch (type) {
    case 's': return nums;
    case 'sp': return nums;
    case 'st': { const b = nums[0]; return [b, b + 1, b + 2]; }
    case 'co': return nums;
    case 'sl': { const b = nums[0]; return [b, b + 1, b + 2, b + 3, b + 4, b + 5]; }
    case 'basket': return [0, 37, 1, 2, 3];
    case 'col1': return [1,4,7,10,13,16,19,22,25,28,31,34];
    case 'col2': return [2,5,8,11,14,17,20,23,26,29,32,35];
    case 'col3': return [3,6,9,12,15,18,21,24,27,30,33,36];
    case 'doz1': return Array.from({length: 12}, (_, i) => i + 1);
    case 'doz2': return Array.from({length: 12}, (_, i) => i + 13);
    case 'doz3': return Array.from({length: 12}, (_, i) => i + 25);
    case 'red': return RL_RED.slice();
    case 'black': return [2,4,6,8,10,11,13,15,17,20,22,24,26,28,29,31,33,35];
    case 'odd': return [1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31,33,35];
    case 'even': return [2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,34,36];
    case 'low': return Array.from({length: 18}, (_, i) => i + 1);
    case 'high': return Array.from({length: 18}, (_, i) => i + 19);
    default: return [];
  }
}

function rlBetPayout(key) {
  const type = key.split('_')[0];
  switch (type) {
    case 's': return 35;
    case 'sp': return 17;
    case 'st': return 11;
    case 'co': return 8;
    case 'sl': return 5;
    case 'basket': return 6;
    case 'col1': case 'col2': case 'col3':
    case 'doz1': case 'doz2': case 'doz3': return 2;
    default: return 1;
  }
}

// ===== Build Board =====

function rlBuildBoard() {
  const container = document.getElementById('rl-board');
  if (!container) return;

  let html = '';

  // Bet mode selector
  html += '<div class="rl-modes">';
  const modes = [
    ['straight', 'Straight 35:1'],
    ['split', 'Split 17:1'],
    ['street', 'Street 11:1'],
    ['corner', 'Corner 8:1'],
    ['sixline', 'Six Line 5:1'],
    ['basket', '0/00/1/2/3 6:1']
  ];
  for (const [m, label] of modes) {
    html += `<button class="rl-mode-btn${m === rlBetMode ? ' active' : ''}" data-rlmode="${m}">${label}</button>`;
  }
  html += '</div>';

  // Board layout row: zeros | numbers | columns
  html += '<div class="rl-board-layout">';

  // Zero column
  html += '<div class="rl-zero-col">';
  html += '<div class="rl-cell rl-green" data-rlnum="0">0</div>';
  html += '<div class="rl-cell rl-green" data-rlnum="37">00</div>';
  html += '</div>';

  // Number grid 3 rows × 12 cols
  html += '<div class="rl-num-grid">';
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 12; col++) {
      const n = col * 3 + (3 - row);
      html += `<div class="rl-cell rl-${rlColor(n)}" data-rlnum="${n}">${n}</div>`;
    }
  }
  html += '</div>';

  // Column bets
  html += '<div class="rl-col-bets">';
  html += '<div class="rl-outside" data-rlbet="col3">2:1</div>';
  html += '<div class="rl-outside" data-rlbet="col2">2:1</div>';
  html += '<div class="rl-outside" data-rlbet="col1">2:1</div>';
  html += '</div>';

  html += '</div>'; // end board-layout

  // Dozens
  html += '<div class="rl-dozens-row">';
  html += '<div class="rl-outside rl-dozen" data-rlbet="doz1">1st 12</div>';
  html += '<div class="rl-outside rl-dozen" data-rlbet="doz2">2nd 12</div>';
  html += '<div class="rl-outside rl-dozen" data-rlbet="doz3">3rd 12</div>';
  html += '</div>';

  // Even money
  html += '<div class="rl-evens-row">';
  html += '<div class="rl-outside" data-rlbet="low">1–18</div>';
  html += '<div class="rl-outside" data-rlbet="even">EVEN</div>';
  html += '<div class="rl-outside rl-red-bg" data-rlbet="red">RED ◆</div>';
  html += '<div class="rl-outside rl-black-bg" data-rlbet="black">BLACK ◆</div>';
  html += '<div class="rl-outside" data-rlbet="odd">ODD</div>';
  html += '<div class="rl-outside" data-rlbet="high">19–36</div>';
  html += '</div>';

  container.innerHTML = html;

  // Attach click handlers
  container.querySelectorAll('.rl-cell').forEach(cell => {
    cell.addEventListener('click', () => rlClickNumber(parseInt(cell.dataset.rlnum)));
  });
  container.querySelectorAll('.rl-outside').forEach(zone => {
    zone.addEventListener('click', () => rlClickOutside(zone.dataset.rlbet));
  });
  container.querySelectorAll('.rl-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      rlBetMode = btn.dataset.rlmode;
      container.querySelectorAll('.rl-mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
}

// ===== Placing Bets =====

function rlClickNumber(n) {
  if (!G || G.phase !== 'betting') return;

  let key;
  switch (rlBetMode) {
    case 'straight':
      key = rlBetKey('s', [n]);
      break;

    case 'split':
      if (n === 0 || n === 37) { showToast('No splits on zeros'); return; }
      if (n + 3 <= 36) key = rlBetKey('sp', [n, n + 3]);
      else if (n % 3 !== 0) key = rlBetKey('sp', [n, n + 1]);
      else if (n - 3 >= 1) key = rlBetKey('sp', [n - 3, n]);
      else { showToast('No valid split from here'); return; }
      break;

    case 'street':
      if (n === 0 || n === 37) { showToast('No streets on zeros'); return; }
      key = rlBetKey('st', [rlStreetBase(n)]);
      break;

    case 'corner': {
      if (n === 0 || n === 37) { showToast('No corners on zeros'); return; }
      const corners = rlCornersFor(n);
      if (corners.length === 0) { showToast('No valid corner here'); return; }
      key = rlBetKey('co', corners[0]);
      break;
    }

    case 'sixline': {
      if (n === 0 || n === 37) { showToast('No six-line on zeros'); return; }
      const base = rlStreetBase(n);
      if (base + 5 > 36) {
        if (base - 3 >= 1) key = rlBetKey('sl', [base - 3]);
        else { showToast('No valid six-line here'); return; }
      } else {
        key = rlBetKey('sl', [base]);
      }
      break;
    }

    case 'basket':
      key = 'basket';
      break;

    default:
      key = rlBetKey('s', [n]);
  }

  rlAddChip(key);
}

function rlClickOutside(betId) {
  if (!G || G.phase !== 'betting') return;
  rlAddChip(betId);
}

function rlAddChip(key) {
  const chip = G.rlSelectedChip || 1;
  const current = G.rlBets[key] || 0;
  let newAmt = current + chip;
  if (newAmt > RL_LIMITS.max) newAmt = RL_LIMITS.max;

  const totalOther = Object.entries(G.rlBets).reduce((s, [k, v]) => k === key ? s : s + v, 0);
  if (totalOther + newAmt > G.balance) {
    newAmt = Math.round((G.balance - totalOther) * 100) / 100;
  }
  if (newAmt < RL_LIMITS.min) newAmt = RL_LIMITS.min;
  if (totalOther + newAmt > G.balance) { showToast('Not enough balance'); return; }

  G.rlBets[key] = newAmt;
  playSound('chipClick');
  rlUpdateBetDisplay();

  const nums = rlBetNums(key);
  const payout = rlBetPayout(key);
  showToast(`$${newAmt} on [${nums.map(rlDisplay).join(',')}] ${payout}:1`, 2000);
}

// ===== Bet Display =====

function rlUpdateBetDisplay() {
  if (!G) return;

  // Clear highlights and badges
  document.querySelectorAll('#rl-board .rl-cell, #rl-board .rl-outside').forEach(el => {
    el.classList.remove('rl-has-bet');
    const badge = el.querySelector('.rl-bet-badge');
    if (badge) badge.remove();
  });

  for (const [key, amt] of Object.entries(G.rlBets)) {
    if (amt <= 0) continue;
    const nums = rlBetNums(key);

    // Outside bets — badge on the zone
    const outsideEl = document.querySelector(`[data-rlbet="${key}"]`);
    if (outsideEl) {
      outsideEl.classList.add('rl-has-bet');
      rlAddBadge(outsideEl, amt);
      continue;
    }

    // Inside bets — highlight covered numbers, badge on first
    let badgePlaced = false;
    for (const n of nums) {
      const cell = document.querySelector(`#rl-board [data-rlnum="${n}"]`);
      if (cell) {
        cell.classList.add('rl-has-bet');
        if (!badgePlaced) { rlAddBadge(cell, amt); badgePlaced = true; }
      }
    }
  }

  rlUpdateSpinButton();
}

function rlAddBadge(el, amt) {
  let badge = el.querySelector('.rl-bet-badge');
  if (!badge) {
    badge = document.createElement('div');
    badge.className = 'rl-bet-badge';
    el.appendChild(badge);
  }
  badge.textContent = '$' + amt;
}

function rlUpdateSpinButton() {
  const btn = document.getElementById('rl-btn-spin');
  if (!btn || !G) return;
  const total = Object.values(G.rlBets).reduce((s, v) => s + v, 0);
  btn.disabled = total === 0 || total > G.balance;
}

function rlSetBettingEnabled(enabled) {
  ['rl-btn-spin', 'rl-btn-clear', 'rl-btn-repeat', 'rl-btn-cashout', 'rl-btn-back-tables'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = !enabled;
  });
  document.querySelectorAll('#rl-chip-row .chip-btn').forEach(b => b.disabled = !enabled);
  document.querySelectorAll('#rl-board .rl-cell, #rl-board .rl-outside, #rl-board .rl-mode-btn').forEach(el => {
    el.style.pointerEvents = enabled ? '' : 'none';
  });
  if (enabled) rlUpdateSpinButton();
}

function rlClearBets() {
  G.rlBets = {};
  rlUpdateBetDisplay();
}

function rlRepeatBets() {
  if (!G.rlLastBets) return;
  const total = Object.values(G.rlLastBets).reduce((s, v) => s + v, 0);
  if (total > G.balance) { showToast('Not enough balance to repeat'); return; }
  G.rlBets = { ...G.rlLastBets };
  playSound('chipClick');
  rlUpdateBetDisplay();
}

// ===== Spin =====

async function rlSpin() {
  const total = Object.values(G.rlBets).reduce((s, v) => s + v, 0);
  if (total === 0) { showToast('Place a bet first'); return; }
  if (total > G.balance) { showToast('Not enough balance'); return; }

  // Deduct
  G.balance -= total;
  G.balance = Math.round(G.balance * 100) / 100;
  updateBalanceDisplay(G.balance);
  updateGoalDisplay();

  G.rlLastBets = { ...G.rlBets };
  G.phase = 'dealing';
  rlSetBettingEnabled(false);

  const resultNumEl = document.getElementById('rl-result-num');
  const resultPayEl = document.getElementById('rl-result-payout');
  resultPayEl.textContent = '';
  resultPayEl.className = 'rl-result-payout';
  document.getElementById('rl-result').classList.add('spinning');

  // Flash random numbers
  const allNums = Array.from({length: 38}, (_, i) => i);
  const flashInterval = setInterval(() => {
    const n = allNums[Math.floor(Math.random() * 38)];
    resultNumEl.textContent = rlDisplay(n);
    resultNumEl.className = 'rl-result-num rl-' + rlColor(n);
  }, 80);

  // Random result: 0-37 (37 = 00)
  const result = Math.floor(Math.random() * 38);
  await delay(2500);
  clearInterval(flashInterval);

  // Show final
  resultNumEl.textContent = rlDisplay(result);
  resultNumEl.className = 'rl-result-num rl-' + rlColor(result) + ' rl-final';
  document.getElementById('rl-result').classList.remove('spinning');
  playSound('cardFlip');

  // Highlight winner
  document.querySelectorAll('#rl-board .rl-cell').forEach(c => c.classList.remove('rl-winner'));
  const winCell = document.querySelector(`#rl-board [data-rlnum="${result}"]`);
  if (winCell) winCell.classList.add('rl-winner');

  await delay(800);

  // Settle
  let totalWin = 0;
  for (const [key, amt] of Object.entries(G.rlBets)) {
    const nums = rlBetNums(key);
    if (nums.includes(result)) {
      totalWin += amt + (amt * rlBetPayout(key));
    }
  }

  G.balance += totalWin;
  G.balance = Math.round(G.balance * 100) / 100;

  const netProfit = totalWin - total;
  if (G.balance > G.stats.peakBalance) G.stats.peakBalance = G.balance;
  if (netProfit > 0 && netProfit > G.stats.biggestWin) G.stats.biggestWin = netProfit;
  if (netProfit < 0 && netProfit < G.stats.biggestLoss) G.stats.biggestLoss = netProfit;

  G.stats.handsPlayed++;
  G.stats.tablesUsed.add('roulette');
  G.balanceHistory.push(G.balance);

  updateBalanceDisplay(G.balance);
  updateGoalDisplay();

  if (totalWin > 0) {
    resultPayEl.textContent = `+$${netProfit.toFixed(2)}`;
    resultPayEl.className = 'rl-result-payout win';
    playSound('win');
  } else {
    resultPayEl.textContent = `-$${total.toFixed(2)}`;
    resultPayEl.className = 'rl-result-payout lose';
    playSound('lose');
  }

  // Check game over
  const globalMin = getMinimumBet();
  if (G.balance < globalMin) {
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
  rlEndRound();
}

function rlEndRound() {
  G.phase = 'betting';
  G.rlBets = {};
  document.getElementById('rl-result-payout').textContent = '';
  document.getElementById('rl-result-payout').className = 'rl-result-payout';
  document.querySelectorAll('#rl-board .rl-cell').forEach(c => c.classList.remove('rl-winner'));
  rlSetBettingEnabled(true);
  rlUpdateBetDisplay();
  const repBtn = document.getElementById('rl-btn-repeat');
  if (repBtn) repBtn.disabled = !G.rlLastBets;
}

// ===== Chip Selection =====

function rlSetChipSelection(val) {
  G.rlSelectedChip = val;
  document.querySelectorAll('#rl-chip-row .chip-btn').forEach(b => {
    b.classList.toggle('selected', parseFloat(b.dataset.rlchip) === val);
  });
}

// ===== Navigation =====

function selectRoulette() {
  G.currentTable = 'roulette';
  G.stats.tablesUsed.add('roulette');

  if (!G.rlBets) G.rlBets = {};
  if (!G.rlLastBets) G.rlLastBets = null;
  if (!G.rlSelectedChip) G.rlSelectedChip = 1;

  showScreen('screen-roulette');
  G.phase = 'betting';
  rlBuildBoard();
  updateBalanceDisplay(G.balance);
  updateGoalDisplay();
  rlSetBettingEnabled(true);
  rlUpdateBetDisplay();
  rlSetChipSelection(G.rlSelectedChip);
}

function rlBackToTables() {
  if (G.phase === 'dealing') return;
  G.phase = 'idle';
  showScreen('screen-table-select');
}
