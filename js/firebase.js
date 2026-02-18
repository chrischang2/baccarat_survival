/* ================================================================
   BACCARAT SURVIVAL — Firebase Leaderboard
   ================================================================ */

// ===== Firebase Initialization =====

let firebaseApp = null;
let firebaseDB = null;
try {
  firebaseApp = firebase.initializeApp(FIREBASE_CONFIG);
  firebaseDB = firebase.database();
} catch (e) {
  console.warn('Firebase init failed:', e);
}

// ===== Score Submission =====

async function submitScore() {
  if (!firebaseDB) {
    document.getElementById('submit-status').textContent = 'Leaderboard unavailable (Firebase not connected)';
    return;
  }

  const nameInput = document.getElementById('player-name-input');
  const name = nameInput.value.trim();
  if (name.length < 3 || name.length > 15 || !/^[a-zA-Z0-9 ]+$/.test(name)) {
    document.getElementById('submit-status').textContent = 'Name must be 3-15 alphanumeric characters';
    return;
  }

  const btn = document.getElementById('submit-score-btn');
  btn.disabled = true;
  document.getElementById('submit-status').textContent = 'Submitting...';

  try {
    const entry = {
      name,
      score: Math.round(G.balance * 100) / 100,
      handsPlayed: G.stats.handsPlayed,
      peakBalance: Math.round(G.stats.peakBalance * 100) / 100,
      timestamp: Date.now()
    };

    // Add timeout to prevent hanging forever on permission errors
    const pushPromise = firebaseDB.ref('baccarat_scores').push(entry);
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('timeout')), 8000)
    );
    await Promise.race([pushPromise, timeoutPromise]);

    document.getElementById('submit-status').textContent = 'Score submitted!';

    // Refresh leaderboard
    await renderGameOverLeaderboard(name);
  } catch (e) {
    console.error('Submit error:', e);
    let msg = 'Error submitting score. ';
    if (e.message === 'timeout') {
      msg += 'Request timed out — check your internet connection.';
    } else if (e.code === 'PERMISSION_DENIED' || (e.message && e.message.includes('Permission denied'))) {
      msg += 'Database permission denied — check Firebase Realtime Database rules.';
    } else {
      msg += 'Please try again.';
    }
    document.getElementById('submit-status').textContent = msg;
    btn.disabled = false;
  }
}

// ===== Fetch Top Scores =====

async function getTopScores() {
  if (!firebaseDB) return [];
  try {
    const fetchPromise = firebaseDB.ref('baccarat_scores')
      .orderByChild('score')
      .limitToLast(10)
      .once('value');
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('timeout')), 8000)
    );
    const snap = await Promise.race([fetchPromise, timeoutPromise]);
    const scores = [];
    snap.forEach(child => {
      scores.push({ key: child.key, ...child.val() });
    });
    return scores.sort((a, b) => b.score - a.score);
  } catch (e) {
    console.error('Fetch scores error:', e);
    return [];
  }
}

// ===== Render Leaderboard =====

function renderLeaderboardTable(containerId, scores, highlightName) {
  const container = document.getElementById(containerId);
  if (scores.length === 0) {
    container.innerHTML = '<h3>Leaderboard</h3><p style="text-align:center;color:#888;">No scores yet. Be the first!</p>';
    return;
  }
  let html = '<h3>Leaderboard</h3><table class="leaderboard-table"><thead><tr><th>#</th><th>Name</th><th>Score</th><th>Hands</th><th>Peak</th><th>Date</th></tr></thead><tbody>';
  scores.forEach((s, i) => {
    const rank = i + 1;
    const rankClass = rank <= 3 ? `rank-${rank}` : '';
    const highlight = highlightName && s.name === highlightName ? ' highlight-row' : '';
    const date = new Date(s.timestamp).toLocaleDateString();
    html += `<tr class="${rankClass}${highlight}"><td>${rank}</td><td>${escHtml(s.name)}</td><td>$${s.score.toFixed(2)}</td><td>${s.handsPlayed}</td><td>$${s.peakBalance.toFixed(2)}</td><td>${date}</td></tr>`;
  });
  html += '</tbody></table>';
  container.innerHTML = html;
}

async function renderGameOverLeaderboard(highlightName) {
  const scores = await getTopScores();
  renderLeaderboardTable('gameover-leaderboard', scores, highlightName);
}

async function showHighScores() {
  showScreen('screen-highscores');
  const container = document.getElementById('highscores-leaderboard');
  container.innerHTML = '<h3>Leaderboard</h3><p style="text-align:center;color:#888;">Loading...</p>';
  const scores = await getTopScores();
  renderLeaderboardTable('highscores-leaderboard', scores);
}

// ===== Utilities =====

function escHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function validateNameInput() {
  const name = document.getElementById('player-name-input').value.trim();
  const valid = name.length >= 3 && name.length <= 15 && /^[a-zA-Z0-9 ]+$/.test(name);
  document.getElementById('submit-score-btn').disabled = !valid;
}
