/* ══════════════════════════════════════════════════════════════
   DiskSimOS — script.js
   Algorithms: FCFS · SSTF · SCAN · C-SCAN · LOOK · C-LOOK
   ══════════════════════════════════════════════════════════════ */

'use strict';

/* ── CONSTANTS ─────────────────────────────────────────────── */
const ALGO_COLORS = {
  FCFS:  '#4da6ff',
  SSTF:  '#b96bff',
  SCAN:  '#00ffe1',
  CSCAN: '#ff4da6',
  LOOK:  '#39ff14',
  CLOOK: '#ffe94d',
};

const SPEED_MAP = { slow: 900, medium: 500, fast: 200 };

/* ── STATE ─────────────────────────────────────────────────── */
let state = {
  queue: [],
  head: 0,
  maxTrack: 199,
  direction: 'low', // 'low' = towards 0, 'high' = towards max
  results: {},      // { FCFS: { sequence, seekTime }, ... }
  activeAlgo: 'FCFS',
  animFrame: null,
  stepIndex: 0,
  animating: false,
  speed: 'medium',
};

/* ── DOM REFS ──────────────────────────────────────────────── */
const $ = id => document.getElementById(id);
const queueInput   = $('disk-queue');
const queueSizeEl  = $('queue-size');
const headPosEl    = $('head-pos');
const maxTrackEl   = $('max-track');
const simulateBtn  = $('simulate-btn');
const randomBtn    = $('random-btn');
const resetBtn     = $('reset-btn');
// speed control removed
const vizPanel     = $('viz-panel');
const comparePanel = $('compare-panel');
const compareBody  = $('compare-body');
const infoAlgo     = $('info-algo');
const infoHead     = $('info-head');
const infoSeek     = $('info-seek');
const seqSteps     = $('seq-steps');
const canvas       = $('disk-canvas');
const ctx          = canvas.getContext('2d');
const dirLow       = $('dir-low');
const dirHigh      = $('dir-high');
const viewSimulator = $('view-simulator');
const canvasWrapper = $('canvas-wrapper');

/* ── VIEW SWITCHING ────────────────────────────────────────── */
document.getElementById('main-nav').addEventListener('click', e => {
  const btn = e.target.closest('.nav-tab');
  if (!btn) return;
  
  /* update nav state */
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  
  /* always show simulator view (About removed) */
  if (viewSimulator) viewSimulator.style.display = 'flex';
});

/* ── DIRECTION TOGGLE ─────────────────────────────────────── */
dirLow.addEventListener('click', () => {
  state.direction = 'low';
  dirLow.classList.add('active');
  dirHigh.classList.remove('active');
});
dirHigh.addEventListener('click', () => {
  state.direction = 'high';
  dirHigh.classList.add('active');
  dirLow.classList.remove('active');
});

/* ── SPEED ─────────────────────────────────────────────────── */
// Speed control removed; keep default speed in state (medium)

/* ── RANDOM INPUT ──────────────────────────────────────────── */
randomBtn.addEventListener('click', () => {
  const size = Math.floor(Math.random() * 8) + 5;
  const max  = Math.floor(Math.random() * 100) + 100;
  const reqs = Array.from({ length: size }, () => Math.floor(Math.random() * (max + 1)));
  const head = Math.floor(Math.random() * (max + 1));
  queueSizeEl.value  = size;
  queueInput.value   = reqs.join(', ');
  headPosEl.value    = head;
  maxTrackEl.value   = max;
});

/* ── RESET ─────────────────────────────────────────────────── */
resetBtn.addEventListener('click', () => {
  cancelAnim();
  vizPanel.style.display    = 'none';
  comparePanel.style.display = 'none';
  state.results = {};
  clearCanvas();
});

/* ── SIMULATE ──────────────────────────────────────────────── */
simulateBtn.addEventListener('click', () => {
  const raw = queueInput.value.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));
  if (!raw.length) { alert('Please enter a valid disk request sequence.'); return; }

  const head     = parseInt(headPosEl.value);
  const maxTrack = parseInt(maxTrackEl.value);
  if (isNaN(head) || isNaN(maxTrack) || head < 0 || maxTrack < 1) {
    alert('Please enter valid head position and max track values.');
    return;
  }

  state.queue    = raw;
  state.head     = head;
  state.maxTrack = maxTrack;
  // keep existing state.speed (default 'medium' or programmatic)

  /* run all algorithms */
  state.results = {
    FCFS:  fcfs(raw, head),
    SSTF:  sstf(raw, head),
    SCAN:  scan(raw, head, maxTrack, state.direction),
    CSCAN: cscan(raw, head, maxTrack, state.direction),
    LOOK:  look(raw, head, state.direction),
    CLOOK: clook(raw, head, state.direction),
  };

  buildCompareTable();

  vizPanel.style.display    = 'block';
  comparePanel.style.display = 'block';

  /* activate first tab */
  const firstTab = document.querySelector('.tab');
  activateTab(firstTab, 'FCFS');
});

/* ── TAB SWITCHING ─────────────────────────────────────────── */
document.getElementById('algo-tabs').addEventListener('click', e => {
  const btn = e.target.closest('.tab');
  if (!btn) return;
  activateTab(btn, btn.dataset.algo);
});

function activateTab(btn, algo) {
  cancelAnim();
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.remove('active');
    t.style.removeProperty('--tab-color');
  });
  btn.classList.add('active');
  btn.style.setProperty('--tab-color', ALGO_COLORS[algo]);
  state.activeAlgo = algo;
  startViz(algo);
}

/* ════════════════════════════════════════════════════════════
   ALGORITHMS
   ═══════════════════════════════════════════════════════════ */

/* ── FCFS ──────────────────────────────────────────────────── */
function fcfs(queue, head) {
  const sequence = [head, ...queue];
  const seekTime = totalSeek(sequence);
  return { sequence, seekTime };
}

/* ── SSTF ──────────────────────────────────────────────────── */
function sstf(queue, head) {
  const remaining = [...queue];
  const sequence  = [head];
  let current = head;

  while (remaining.length) {
    let minDist = Infinity, minIdx = 0;
    remaining.forEach((req, i) => {
      const d = Math.abs(req - current);
      if (d < minDist) { minDist = d; minIdx = i; }
    });
    current = remaining[minIdx];
    sequence.push(current);
    remaining.splice(minIdx, 1);
  }
  return { sequence, seekTime: totalSeek(sequence) };
}

/* ── SCAN ──────────────────────────────────────────────────── */
function scan(queue, head, maxTrack, direction) {
  const sorted     = [...queue].sort((a, b) => a - b);
  const sequence   = [head];
  const left       = sorted.filter(r => r < head);
  const right      = sorted.filter(r => r >= head);

  if (direction === 'low') {
    [...left].reverse().forEach(r => sequence.push(r));
    sequence.push(0);
    right.forEach(r => sequence.push(r));
  } else {
    right.forEach(r => sequence.push(r));
    sequence.push(maxTrack);
    [...left].reverse().forEach(r => sequence.push(r));
  }
  return { sequence, seekTime: totalSeek(sequence) };
}

/* ── C-SCAN ────────────────────────────────────────────────── */
function cscan(queue, head, maxTrack, direction) {
  const sorted   = [...queue].sort((a, b) => a - b);
  const sequence = [head];
  const left     = sorted.filter(r => r < head);
  const right    = sorted.filter(r => r >= head);

  if (direction === 'high') {
    right.forEach(r => sequence.push(r));
    sequence.push(maxTrack);
    sequence.push(0);
    left.forEach(r => sequence.push(r));
  } else {
    [...left].reverse().forEach(r => sequence.push(r));
    sequence.push(0);
    sequence.push(maxTrack);
    [...right].reverse().forEach(r => sequence.push(r));
  }
  return { sequence, seekTime: totalSeek(sequence) };
}

/* ── LOOK ──────────────────────────────────────────────────── */
function look(queue, head, direction) {
  const sorted   = [...queue].sort((a, b) => a - b);
  const sequence = [head];
  const left     = sorted.filter(r => r < head);
  const right    = sorted.filter(r => r >= head);

  if (direction === 'low') {
    [...left].reverse().forEach(r => sequence.push(r));
    right.forEach(r => sequence.push(r));
  } else {
    right.forEach(r => sequence.push(r));
    [...left].reverse().forEach(r => sequence.push(r));
  }
  return { sequence, seekTime: totalSeek(sequence) };
}

/* ── C-LOOK ────────────────────────────────────────────────── */
function clook(queue, head, direction) {
  const sorted   = [...queue].sort((a, b) => a - b);
  const sequence = [head];
  const left     = sorted.filter(r => r < head);
  const right    = sorted.filter(r => r >= head);

  if (direction === 'high') {
    right.forEach(r => sequence.push(r));
    left.forEach(r => sequence.push(r));
  } else {
    [...left].reverse().forEach(r => sequence.push(r));
    [...right].reverse().forEach(r => sequence.push(r));
  }
  return { sequence, seekTime: totalSeek(sequence) };
}

/* ── HELPER ────────────────────────────────────────────────── */
function totalSeek(seq) {
  let t = 0;
  for (let i = 1; i < seq.length; i++) t += Math.abs(seq[i] - seq[i - 1]);
  return t;
}

/* ════════════════════════════════════════════════════════════
   VISUALIZATION
   ═══════════════════════════════════════════════════════════ */

const PAD = { top: 40, bottom: 28, left: 50, right: 40 };
const ROW_H = 40; // vertical spacing between steps

function resizeCanvas(steps) {
  // Calculate width based on content - ensure proper spacing for all steps
  const minWidth = Math.max(1200, steps * 140 + PAD.left + PAD.right);
  const h = PAD.top + PAD.bottom + Math.max(steps * ROW_H, ROW_H * 2);
  canvas.width  = minWidth;
  canvas.height = h;
  // Ensure the DOM element reflects the canvas pixel size so the wrapper can scroll
  canvas.style.width = minWidth + 'px';
  canvas.style.height = h + 'px';
  canvas.style.display = 'block';
  // ensure wrapper allows scroll
  if (canvasWrapper) {
    canvasWrapper.style.overflow = 'auto';
  }
  return { w: minWidth, h };
}

function clearCanvas() {
  // If canvas hasn't been sized yet (initial state), set it up
  if (!canvas.width || canvas.width < 1000) {
    const w = 1200;
    const h = 240;
    canvas.width  = w;
    canvas.height = h;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    canvas.style.display = 'block';
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(255,255,255,.05)';
  ctx.font      = '13px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Run a simulation to see the visualization', canvas.width / 2, canvas.height / 2);
}

function track2X(track, w) {
  const usable = w - PAD.left - PAD.right;
  return PAD.left + (track / state.maxTrack) * usable;
}

function step2Y(step) {
  return PAD.top + step * ROW_H;
}

/* ── DRAW FULL STATIC CHART ────────────────────────────────── */
function drawStaticChart(algo, visitedUpTo) {
  const result  = state.results[algo];
  const seq     = result.sequence;
  const color   = ALGO_COLORS[algo];
  const steps   = seq.length - 1; // number of moves
  const { w, h } = resizeCanvas(steps);

  clearCanvas();

  /* ── GRID SYSTEM ────────────────────────────────────────── */
  const gridCount = 10;
  ctx.strokeStyle = 'rgba(0,255,225,.08)';
  ctx.lineWidth   = 1;
  for (let i = 0; i <= gridCount; i++) {
    const x = track2X((state.maxTrack / gridCount) * i, w);
    ctx.beginPath();
    ctx.moveTo(x, PAD.top);
    ctx.lineTo(x, h - PAD.bottom);
    ctx.stroke();
  }

  /* ── TRACK AXIS AT TOP ──────────────────────────────────── */
  ctx.strokeStyle = 'rgba(255,255,255,.2)';
  ctx.lineWidth   = 2;
  ctx.beginPath();
  ctx.moveTo(PAD.left, PAD.top);
  ctx.lineTo(w - PAD.right, PAD.top);
  ctx.stroke();

  /* ── AXIS LABELS ────────────────────────────────────────── */
  ctx.fillStyle  = 'rgba(0,255,225,.6)';
  ctx.font       = 'bold 11px JetBrains Mono, monospace';
  ctx.textAlign  = 'center';
  for (let i = 0; i <= gridCount; i++) {
    const val = Math.round((state.maxTrack / gridCount) * i);
    const x   = track2X(val, w);
    ctx.fillText(val, x, PAD.top - 12);
  }

  /* ── DRAW PATH (VISITED PORTION) ────────────────────────── */
  for (let i = 0; i < Math.min(visitedUpTo, steps); i++) {
    const x1 = track2X(seq[i],   w);
    const y1 = step2Y(i);
    const x2 = track2X(seq[i+1], w);
    const y2 = step2Y(i + 1);

    /* thick glow background */
    ctx.strokeStyle = color + '4d';
    ctx.lineWidth   = 8;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    /* main line with gradient */
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, color + 'ee');
    grad.addColorStop(1, color + 'ff');

    ctx.strokeStyle = grad;
    ctx.lineWidth   = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    /* bright glow on top */
    ctx.strokeStyle = color + '88';
    ctx.lineWidth   = 5;
    ctx.globalAlpha = .4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* ── DRAW UNVISITED DASHED ──────────────────────────────── */
  ctx.setLineDash([5, 7]);
  ctx.lineWidth   = 2;
  ctx.strokeStyle = 'rgba(255,255,255,.15)';
  for (let i = Math.max(0, visitedUpTo - 1); i < steps; i++) {
    if (i < visitedUpTo - 1) continue;
    const x1 = track2X(seq[i],   w);
    const y1 = step2Y(i);
    const x2 = track2X(seq[i+1], w);
    const y2 = step2Y(i + 1);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  /* ── DRAW REQUEST DOTS ──────────────────────────────────── */
  for (let i = 0; i <= steps; i++) {
    const x       = track2X(seq[i], w);
    const y       = step2Y(i);
    const visited = i < visitedUpTo;
    const isHead  = i === 0;

    const dotSize = isHead ? 9 : 6;
    const innerSize = isHead ? 4.5 : 3;

    /* outer glow ring */
    if (visited) {
      ctx.beginPath();
      ctx.arc(x, y, dotSize + 4, 0, Math.PI * 2);
      ctx.fillStyle = color + '33';
      ctx.fill();
    }

    /* main dot with border */
    ctx.beginPath();
    ctx.arc(x, y, dotSize, 0, Math.PI * 2);
    ctx.fillStyle = visited ? color : 'rgba(255,255,255,.15)';
    ctx.fill();
    ctx.strokeStyle = visited ? color : 'rgba(255,255,255,.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    /* inner dot */
    ctx.beginPath();
    ctx.arc(x, y, innerSize, 0, Math.PI * 2);
    ctx.fillStyle = '#000';
    ctx.fill();

    /* step number label */
    ctx.fillStyle  = visited ? color : 'rgba(255,255,255,.35)';
    ctx.font       = '10px JetBrains Mono, monospace';
    ctx.textAlign  = 'center';
    ctx.fillText('Step ' + i, x, y + 22);

    /* track value label */
    ctx.fillStyle  = visited ? (color + 'cc') : 'rgba(255,255,255,.25)';
    ctx.font       = 'bold 11px JetBrains Mono, monospace';
    ctx.textAlign  = 'center';
    ctx.fillText(seq[i], x, y - 14);
  }

  /* ── CURRENT HEAD INDICATOR ────────────────────────────── */
  const headIdx = Math.max(0, visitedUpTo - 1);
  const hx      = track2X(seq[headIdx], w);
  const hy      = step2Y(headIdx);

  /* animated pulsing ring */
  const t    = performance.now() / 1000;
  const pulse = 1 + .3 * Math.sin(t * 4);
  ctx.beginPath();
  ctx.arc(hx, hy, 14 * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth   = 2;
  ctx.globalAlpha = .4;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.beginPath();
  ctx.arc(hx, hy, 11, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx, hy, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#000';
  ctx.fill();

  /* ── CURRENT HEAD POSITION LABEL ────────────────────────── */
  ctx.fillStyle = color;
  ctx.font = 'bold 12px JetBrains Mono, monospace';
  ctx.textAlign = 'right';
  ctx.fillText('HEAD: ' + seq[headIdx], w - PAD.right + 10, PAD.top - 12);
}

/* ── START ANIMATION ───────────────────────────────────────── */
function startViz(algo) {
  if (!state.results[algo]) return;
  const result = state.results[algo];
  const seq    = result.sequence;

  state.animating  = true;
  state.stepIndex  = 1;

  /* update info bar */
  infoAlgo.textContent = algo.replace('CSCAN','C-SCAN').replace('CLOOK','C-LOOK');
  infoHead.textContent = seq[0];
  infoSeek.textContent = '0';

  /* build sequence chips */
  buildSeqChips(algo);

  let lastTime = 0;
  const delay  = SPEED_MAP[state.speed];

  let cumulativeSeek = 0;
  let lastStep = 0; // track the last completed step for pulsing anim
  let rafId;

  function animate(now) {
    if (!state.animating) return;

    /* pulsing redraw between steps */
    drawStaticChart(algo, state.stepIndex);

    if (now - lastTime >= delay && state.stepIndex <= seq.length - 1) {
      const prev = seq[state.stepIndex - 1];
      const curr = seq[state.stepIndex];
      cumulativeSeek += Math.abs(curr - prev);

      /* mark chip visited */
      const chip = document.getElementById('chip-' + (state.stepIndex - 1));
      if (chip) chip.classList.add('visited');

      infoHead.textContent = curr;
      infoSeek.textContent = cumulativeSeek;

      lastTime = now;
      state.stepIndex++;
    }

    if (state.stepIndex > seq.length - 1) {
      /* mark final chip */
      const lastChip = document.getElementById('chip-' + (seq.length - 2));
      if (lastChip) lastChip.classList.add('visited');
      drawStaticChart(algo, seq.length);
      state.animating = false;
      return;
    }

    rafId = requestAnimationFrame(animate);
    state.animFrame = rafId;
  }

  state.animFrame = requestAnimationFrame(animate);
}

function cancelAnim() {
  state.animating = false;
  if (state.animFrame) { cancelAnimationFrame(state.animFrame); state.animFrame = null; }
}

/* ── SEQUENCE CHIPS ────────────────────────────────────────── */
function buildSeqChips(algo) {
  const seq   = state.results[algo].sequence;
  const color = ALGO_COLORS[algo];
  seqSteps.innerHTML = '';
  /* chips represent each move (index 1..end = destinations) */
  for (let i = 1; i < seq.length; i++) {
    const chip = document.createElement('span');
    chip.className  = 'seq-step';
    chip.id         = 'chip-' + (i - 1);
    chip.textContent = seq[i];
    chip.style.color = color;
    seqSteps.appendChild(chip);
  }
}

/* ── COMPARE TABLE ─────────────────────────────────────────── */
function buildCompareTable() {
  const rows = Object.entries(state.results)
    .map(([algo, r]) => ({ algo, seekTime: r.seekTime, sequence: r.sequence }))
    .sort((a, b) => a.seekTime - b.seekTime);

  compareBody.innerHTML = '';
  const minSeek = rows[0].seekTime;
  const maxSeek = rows[rows.length - 1].seekTime;

  rows.forEach((row, idx) => {
    const tr    = document.createElement('tr');
    const color = ALGO_COLORS[row.algo];
    const label = row.algo.replace('CSCAN','C-SCAN').replace('CLOOK','C-LOOK');
    const seq   = row.sequence.slice(1).join(' → ');

    let statusHTML = '';
    if (row.seekTime === minSeek) statusHTML = `<span class="tag-best">⭐ Best</span>`;
    else if (row.seekTime === maxSeek) statusHTML = `<span class="tag-worst">⚠ Worst</span>`;
    else statusHTML = `<span class="tag-mid">──</span>`;

    tr.innerHTML = `
      <td><span class="algo-badge" style="color:${color};border-color:${color};">${label}</span></td>
      <td><div class="seq-inline" title="${seq}">${seq}</div></td>
      <td><span class="seek-val" style="color:${color};">${row.seekTime}</span></td>
      <td>${statusHTML}</td>
    `;
    compareBody.appendChild(tr);
  });
}

/* ── CANVAS RESIZE ─────────────────────────────────────────── */
window.addEventListener('resize', () => {
  if (state.activeAlgo && state.results[state.activeAlgo]) {
    drawStaticChart(state.activeAlgo, state.stepIndex);
  }
});

/* ── CANVAS TOOLTIP HANDLER ────────────────────────────────── */
const tooltip = $('canvas-tooltip');
canvas.addEventListener('mousemove', (e) => {
  if (!state.results[state.activeAlgo]) {
    tooltip.style.display = 'none';
    return;
  }

  const rect = canvas.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;

  const result = state.results[state.activeAlgo];
  const seq = result.sequence;
  const steps = seq.length - 1;

  let found = false;
  for (let i = 0; i <= steps; i++) {
    const x = track2X(seq[i], canvas.width);
    const y = step2Y(i);
    const dist = Math.sqrt((mouseX - x) ** 2 + (mouseY - y) ** 2);

    if (dist < 12) {
      tooltip.style.display = 'block';
      tooltip.style.left = (e.clientX - rect.left + 10) + 'px';
      tooltip.style.top = (e.clientY - rect.top - 20) + 'px';
      tooltip.innerHTML = `Track: <strong>${seq[i]}</strong> | Step: <strong>${i}</strong>`;
      found = true;
      break;
    }
  }

  if (!found) tooltip.style.display = 'none';
});

canvas.addEventListener('mouseleave', () => {
  tooltip.style.display = 'none';
});



clearCanvas();