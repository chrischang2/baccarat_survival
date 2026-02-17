/* ================================================================
   BACCARAT SURVIVAL — Scoreboard (Bead Road + Big Road)
   ================================================================ */

const ROAD_ROWS = 6;

// ===== Big Road Position Calculation =====

function computeBigRoadPositions(history) {
  const positions = [];
  const grid = {};
  let prevSide = null;
  let lastCol = 0, lastRow = 0;
  let streakStartCol = 0;
  let inTail = false;

  for (const result of history) {
    const side = result.winner;
    if (side === 'T') {
      if (positions.length > 0) {
        positions[positions.length - 1].ties = (positions[positions.length - 1].ties || 0) + 1;
      }
      continue;
    }

    let col, row;

    if (prevSide === null || side !== prevSide) {
      // New streak
      inTail = false;
      col = (prevSide === null) ? 0 : streakStartCol + 1;
      row = 0;
      while (grid[`${col},${row}`]) col++;
      streakStartCol = col;
    } else {
      // Continue streak
      if (inTail) {
        col = lastCol + 1;
        row = lastRow;
        while (grid[`${col},${row}`]) col++;
      } else {
        row = lastRow + 1;
        col = lastCol;
        if (row >= ROAD_ROWS || grid[`${col},${row}`]) {
          inTail = true;
          row = lastRow;
          col = lastCol + 1;
          while (grid[`${col},${row}`]) col++;
        }
      }
    }

    const pos = { col, row, side, ties: 0 };
    positions.push(pos);
    grid[`${col},${row}`] = true;
    lastCol = col;
    lastRow = row;
    prevSide = side;
  }

  return positions;
}

// ===== Render Scoreboard =====

function renderScoreboard(table) {
  renderBeadRoad(table.history);
  renderBigRoad(table.history);
  renderScoreboardStats(table);
}

function renderBeadRoad(history) {
  const container = document.getElementById('bead-road');
  container.innerHTML = '';
  const numCols = Math.ceil(history.length / ROAD_ROWS) || 1;

  for (let c = 0; c < numCols; c++) {
    const colDiv = document.createElement('div');
    colDiv.className = 'road-column';
    for (let r = 0; r < ROAD_ROWS; r++) {
      const idx = c * ROAD_ROWS + r;
      const cell = document.createElement('div');
      cell.className = 'road-cell';
      if (idx < history.length) {
        const res = history[idx];
        const bead = document.createElement('div');
        bead.className = 'bead ' + (res.winner === 'B' ? 'b-banker' : res.winner === 'P' ? 'b-player' : 'b-tie');
        bead.textContent = res.winner;
        cell.appendChild(bead);
        if (res.bankerPair) {
          const dot = document.createElement('div');
          dot.className = 'bead-pair-dot bp-dot';
          cell.appendChild(dot);
        }
        if (res.playerPair) {
          const dot = document.createElement('div');
          dot.className = 'bead-pair-dot pp-dot';
          cell.appendChild(dot);
        }
      }
      colDiv.appendChild(cell);
    }
    container.appendChild(colDiv);
  }
  // Auto-scroll to right
  const rc = document.getElementById('bead-road-container');
  rc.scrollLeft = rc.scrollWidth;
}

function renderBigRoad(history) {
  const container = document.getElementById('big-road');
  container.innerHTML = '';
  const positions = computeBigRoadPositions(history);
  if (positions.length === 0) {
    // Empty grid
    const colDiv = document.createElement('div');
    colDiv.className = 'road-column';
    for (let r = 0; r < ROAD_ROWS; r++) {
      const cell = document.createElement('div');
      cell.className = 'road-cell';
      colDiv.appendChild(cell);
    }
    container.appendChild(colDiv);
    return;
  }

  const maxCol = positions.reduce((m, p) => Math.max(m, p.col), 0);

  // Build grid columns
  for (let c = 0; c <= maxCol; c++) {
    const colDiv = document.createElement('div');
    colDiv.className = 'road-column';
    for (let r = 0; r < ROAD_ROWS; r++) {
      const cell = document.createElement('div');
      cell.className = 'road-cell';
      // Find entry at this position
      const entry = positions.find(p => p.col === c && p.row === r);
      if (entry) {
        const circle = document.createElement('div');
        circle.className = 'big-road-circle ' + (entry.side === 'B' ? 'br-banker' : 'br-player');
        cell.appendChild(circle);
        if (entry.ties > 0) {
          for (let t = 0; t < entry.ties; t++) {
            const tieLine = document.createElement('div');
            tieLine.className = 'tie-line';
            tieLine.style.top = (t * 2) + 'px';
            cell.appendChild(tieLine);
          }
        }
      }
      colDiv.appendChild(cell);
    }
    container.appendChild(colDiv);
  }

  const rc = document.getElementById('big-road-container');
  rc.scrollLeft = rc.scrollWidth;
}

function renderScoreboardStats(table) {
  const el = document.getElementById('scoreboard-stats');
  let pWins = 0, bWins = 0, ties = 0;
  for (const r of table.history) {
    if (r.winner === 'P') pWins++;
    else if (r.winner === 'B') bWins++;
    else ties++;
  }
  el.innerHTML = `
    <span>Hand <strong>${table.handCount}</strong></span>
    <span>Cards: <strong>${table.shoe.length}</strong></span>
    <span class="stat-p">P: ${pWins}</span>
    <span class="stat-b">B: ${bWins}</span>
    <span class="stat-t">T: ${ties}</span>
  `;
}
