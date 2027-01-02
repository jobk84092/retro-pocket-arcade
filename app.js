(function () {
  'use strict';

  const Engine = window.TetrisEngine;
  if (!Engine) {
    throw new Error('TetrisEngine is not loaded. Ensure ./engine.js loads before ./app.js.');
  }

  const COLS = Engine.COLS;
  const ROWS = Engine.ROWS;
  const COLORS = Engine.COLORS;
  const SHAPES = Engine.SHAPES;

  const MUTE_KEY = 'facade_tetris_muted';
  const DAS_MS = 140;
  const ARR_MS = 40;
  const SOFT_DROP_MS = 50;
  const CLEAR_FLASH_MS = 280;
  const DROP_TRAIL_MS = 170;

  // Color helpers cached for crisp beveled neon blocks
  const paletteCache = {};
  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function shade(rgb, factor) {
    const r = Math.max(0, Math.min(255, Math.round(rgb.r * factor)));
    const g = Math.max(0, Math.min(255, Math.round(rgb.g * factor)));
    const b = Math.max(0, Math.min(255, Math.round(rgb.b * factor)));
    return `rgb(${r}, ${g}, ${b})`;
  }
  function tint(rgb, amount) {
    const r = Math.max(0, Math.min(255, Math.round(rgb.r + (255 - rgb.r) * amount)));
    const g = Math.max(0, Math.min(255, Math.round(rgb.g + (255 - rgb.g) * amount)));
    const b = Math.max(0, Math.min(255, Math.round(rgb.b + (255 - rgb.b) * amount)));
    return `rgb(${r}, ${g}, ${b})`;
  }
  function getBlockPalette(type) {
    if (paletteCache[type]) return paletteCache[type];
    const base = COLORS[type] || '#94a3b8';
    const rgb = hexToRgb(base);
    paletteCache[type] = {
      base,
      rgb,
      light: tint(rgb, 0.48),
      mid: base,
      dark: shade(rgb, 0.46),
      inner: tint(rgb, 0.16),
      glow: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.55)`,
      ghostFill: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.11)`,
      ghostStroke: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.62)`
    };
    return paletteCache[type];
  }

  // Tight bounding boxes of SHAPES for centered Hold/Next previews
  const shapeBounds = {};
  Object.keys(SHAPES).forEach(function (type) {
    const matrix = SHAPES[type];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const cells = [];
    for (let y = 0; y < matrix.length; y++) {
      for (let x = 0; x < matrix[y].length; x++) {
        if (matrix[y][x]) {
          cells.push({ x, y });
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    shapeBounds[type] = {
      cells,
      minX,
      minY,
      w: maxX - minX + 1,
      h: maxY - minY + 1
    };
  });

  // Procedural Web Audio API sound effects (zero external assets)
  function createSoundFX() {
    let ctx = null;
    let master = null;
    let noiseBuffer = null;
    let lastSoftDropSound = 0;
    let muted = false;

    try {
      muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch (_) {
      muted = false;
    }

    function ensureContext() {
      if (muted) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        try {
          ctx = new AudioCtx();
          master = ctx.createGain();
          master.gain.value = 0.28;
          master.connect(ctx.destination);
          // Reusable short noise burst buffer for hard-drop impact
          const sampleRate = ctx.sampleRate || 44100;
          const length = Math.floor(sampleRate * 0.14);
          noiseBuffer = ctx.createBuffer(1, length, sampleRate);
          const data = noiseBuffer.getChannelData(0);
          for (let i = 0; i < length; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / length);
          }
        } catch (_) {
          ctx = null;
          master = null;
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function tone(freqStart, freqEnd, duration, type, volume, delay) {
      const audio = ensureContext();
      if (!audio || !master) return;
      const now = audio.currentTime + (delay || 0);
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume || 0.2, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + duration + 0.015);
    }

    function noise(duration, volume, filterFreq) {
      const audio = ensureContext();
      if (!audio || !master || !noiseBuffer) return;
      const now = audio.currentTime;
      const src = audio.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq || 600, now);
      const gain = audio.createGain();
      gain.gain.setValueAtTime(volume || 0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(now);
      src.stop(now + duration + 0.01);
    }

    return {
      unlock() {
        ensureContext();
      },
      isMuted() {
        return muted;
      },
      setMuted(next) {
        muted = Boolean(next);
        try {
          localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
        } catch (_) { /* optional */ }
        if (!muted) ensureContext();
      },
      toggleMute() {
        this.setMuted(!muted);
        if (!muted) tone(520, 660, 0.06, 'sine', 0.14);
        return muted;
      },
      move() {
        tone(210, 240, 0.032, 'triangle', 0.11);
      },
      rotate() {
        tone(340, 540, 0.055, 'triangle', 0.16);
      },
      softDrop() {
        const now = performance.now();
        if (now - lastSoftDropSound < 45) return;
        lastSoftDropSound = now;
        tone(150, 120, 0.025, 'sine', 0.07);
      },
      hardDrop() {
        tone(180, 58, 0.12, 'sawtooth', 0.2);
        tone(120, 48, 0.14, 'triangle', 0.28);
        noise(0.11, 0.22, 520);
      },
      lock() {
        tone(165, 110, 0.05, 'triangle', 0.14);
      },
      hold() {
        tone(330, 330, 0.045, 'sine', 0.14, 0);
        tone(495, 495, 0.065, 'triangle', 0.15, 0.04);
      },
      lineClear(count) {
        const base = [392, 494, 587, 784];
        const steps = Math.max(1, Math.min(3, count));
        for (let i = 0; i < steps + 1; i++) {
          tone(base[i], base[i] * 1.02, 0.12, 'triangle', 0.22, i * 0.055);
        }
      },
      tetris() {
        const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        fanfare.forEach(function (freq, idx) {
          tone(freq, freq * 1.01, idx === fanfare.length - 1 ? 0.34 : 0.13, 'square', 0.11, idx * 0.065);
          tone(freq * 0.5, freq * 0.5, idx === fanfare.length - 1 ? 0.34 : 0.13, 'triangle', 0.18, idx * 0.065);
        });
      },
      levelUp() {
        const notes = [440, 554.37, 659.25, 880];
        notes.forEach(function (freq, idx) {
          tone(freq, freq * 1.03, 0.12, 'triangle', 0.2, 0.09 + idx * 0.06);
        });
      },
      gameOver() {
        const notes = [392, 349.23, 311.13, 261.63];
        notes.forEach(function (freq, idx) {
          tone(freq, freq * 0.94, idx === 3 ? 0.38 : 0.16, 'sawtooth', 0.12, idx * 0.13);
          tone(freq * 0.5, freq * 0.48, idx === 3 ? 0.38 : 0.16, 'triangle', 0.14, idx * 0.13);
        });
      },
      pause(paused) {
        if (paused) {
          tone(440, 320, 0.08, 'triangle', 0.13);
        } else {
          tone(320, 480, 0.08, 'triangle', 0.13);
        }
      }
    };
  }

  // DOM references
  const dom = {
    boardFrame: document.getElementById('boardFrame'),
    boardCanvas: document.getElementById('boardCanvas'),
    holdCanvas: document.getElementById('holdCanvas'),
    holdWrap: document.getElementById('holdWrap'),
    nextCanvas: document.getElementById('nextCanvas'),
    statusPill: document.getElementById('statusPill'),
    statusText: document.getElementById('statusText'),
    scoreVal: document.getElementById('scoreVal'),
    highScoreVal: document.getElementById('highScoreVal'),
    levelVal: document.getElementById('levelVal'),
    linesVal: document.getElementById('linesVal'),
    comboVal: document.getElementById('comboVal'),
    comboBox: document.getElementById('comboBox'),
    levelBar: document.getElementById('levelBar'),
    overlay: document.getElementById('overlay'),
    overlayKicker: document.getElementById('overlayKicker'),
    overlayTitle: document.getElementById('overlayTitle'),
    overlaySub: document.getElementById('overlaySub'),
    overlayStats: document.getElementById('overlayStats'),
    newBestBadge: document.getElementById('newBestBadge'),
    finalScore: document.getElementById('finalScore'),
    finalBest: document.getElementById('finalBest'),
    finalLevel: document.getElementById('finalLevel'),
    finalLines: document.getElementById('finalLines'),
    overlayPrimaryBtn: document.getElementById('overlayPrimaryBtn'),
    overlaySecondaryBtn: document.getElementById('overlaySecondaryBtn'),
    overlayHint: document.getElementById('overlayHint'),
    pauseBtn: document.getElementById('pauseBtn'),
    pauseGlyph: document.getElementById('pauseGlyph'),
    pauseLabel: document.getElementById('pauseLabel'),
    restartBtn: document.getElementById('restartBtn'),
    muteBtn: document.getElementById('muteBtn'),
    muteGlyph: document.getElementById('muteGlyph'),
    muteLabel: document.getElementById('muteLabel'),
    sidePauseBtn: document.getElementById('sidePauseBtn'),
    sidePauseLabel: document.getElementById('sidePauseLabel'),
    sideRestartBtn: document.getElementById('sideRestartBtn'),
    sideMuteBtn: document.getElementById('sideMuteBtn'),
    sideMuteLabel: document.getElementById('sideMuteLabel')
  };

  const boardCtx = dom.boardCanvas.getContext('2d');
  const holdCtx = dom.holdCanvas.getContext('2d');
  const nextCtx = dom.nextCanvas.getContext('2d');

  const game = Engine.createGame();
  const sfx = createSoundFX();

  // Visual / runtime state
  let boardWidth = 300;
  let boardHeight = 600;
  let holdWidth = 140;
  let holdHeight = 80;
  let nextWidth = 140;
  let nextHeight = 220;
  let dpr = 1;

  let lastFrameTime = 0;
  let lastClearId = 0;
  let lastStatus = 'ready';
  let runStartHighScore = game.getSnapshot().highScore;
  let prevHoldKey = '';
  let prevNextKey = '';

  const effects = {
    flashRows: [],
    flashTimer: 0,
    particles: [],
    trails: [],
    popups: []
  };

  // Input auto-repeat state (DAS / ARR)
  const input = {
    moveStack: [],     // ordered held directions: -1 or 1
    activeDir: 0,
    dasTimer: 0,
    arrTimer: 0,
    softDropHeld: false,
    softDropTimer: 0
  };

  // Canvas DPI sizing
  function fitCanvas(canvas, ctx) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(width * pixelRatio);
    const targetH = Math.round(height * pixelRatio);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    return { width, height, pixelRatio };
  }

  function resizeAll() {
    const b = fitCanvas(dom.boardCanvas, boardCtx);
    boardWidth = b.width;
    boardHeight = b.height;
    dpr = b.pixelRatio;

    const h = fitCanvas(dom.holdCanvas, holdCtx);
    holdWidth = h.width;
    holdHeight = h.height;

    const n = fitCanvas(dom.nextCanvas, nextCtx);
    nextWidth = n.width;
    nextHeight = n.height;

    // Force preview redraw on resize
    prevHoldKey = '';
    prevNextKey = '';
    const snap = game.getSnapshot();
    renderHold(snap);
    renderNext(snap);
  }

  function triggerBoardBump() {
    dom.boardFrame.classList.remove('shake');
    void dom.boardFrame.offsetWidth;
    dom.boardFrame.classList.add('shake');
  }

  function addPopup(text, color, row) {
    effects.popups.push({
      text,
      color,
      yRatio: Math.max(0.18, Math.min(0.84, (row !== undefined ? row : 8) / ROWS)),
      age: 0,
      life: 950
    });
  }

  function spawnRowParticles(rows, boardSnapshot) {
    const cellW = boardWidth / COLS;
    const cellH = boardHeight / ROWS;
    rows.forEach(function (rowIdx) {
      const y = (rowIdx + 0.5) * cellH;
      for (let c = 0; c < COLS; c++) {
        const type = boardSnapshot[rowIdx] && boardSnapshot[rowIdx][c];
        const color = type ? COLORS[type] : '#00f0f0';
        for (let k = 0; k < 2; k++) {
          const angle = (Math.random() - 0.5) * Math.PI * 1.4;
          const speed = 45 + Math.random() * 145;
          effects.particles.push({
            x: (c + Math.random()) * cellW,
            y: y + (Math.random() - 0.5) * cellH * 0.6,
            vx: Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1) * 0.55,
            vy: -40 - Math.random() * 90,
            size: 2.5 + Math.random() * 3.5,
            color: Math.random() < 0.3 ? '#ffffff' : color,
            age: 0,
            life: 360 + Math.random() * 260
          });
        }
      }
    });
  }

  function addDropTrail(cells, targetCells, type) {
    const cellW = boardWidth / COLS;
    const cellH = boardHeight / ROWS;
    const rgb = getBlockPalette(type).rgb;
    const minX = Math.min.apply(null, cells.map(function (c) { return c.x; }));
    const maxX = Math.max.apply(null, cells.map(function (c) { return c.x; }));
    const startY = Math.min.apply(null, cells.map(function (c) { return c.y; }));
    const endY = Math.max.apply(null, targetCells.map(function (c) { return c.y; }));
    effects.trails.push({
      x: minX * cellW,
      w: (maxX - minX + 1) * cellW,
      y1: Math.max(0, startY * cellH),
      y2: Math.min(boardHeight, (endY + 1) * cellH),
      color: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, `,
      age: 0,
      life: DROP_TRAIL_MS
    });
  }

  // Handle engine events & line-clear visual FX
  function processEvents(events, prevBoard, snap) {
    if (!events || !events.length) return;

    const hasTetris = events.indexOf('tetris') !== -1;
    const hasClear = events.indexOf('clear') !== -1;
    const hasLevelUp = events.indexOf('levelUp') !== -1;
    const hasLock = events.indexOf('lock') !== -1;
    const hasGameOver = events.indexOf('gameOver') !== -1;

    if (snap.clearId !== lastClearId) {
      lastClearId = snap.clearId;
      effects.flashRows = snap.lastClearedRows.slice();
      effects.flashTimer = CLEAR_FLASH_MS;
      if (prevBoard) spawnRowParticles(effects.flashRows, prevBoard);
      const midRow = effects.flashRows.reduce(function (a, b) { return a + b; }, 0) / (effects.flashRows.length || 1);
      if (hasTetris) {
        addPopup('QUAD CLEAR!', '#00f0f0', midRow);
      } else if (effects.flashRows.length === 3) {
        addPopup('TRIPLE', '#c084fc', midRow);
      } else if (effects.flashRows.length === 2) {
        addPopup('DOUBLE', '#60a5fa', midRow);
      } else {
        addPopup('CLEAR', '#e2e8f0', midRow);
      }
      if (snap.combo >= 1) {
        addPopup('COMBO \u00d7' + snap.combo, '#fde047', midRow - 1.6);
      }
      triggerBoardBump();
    }

    if (hasTetris) {
      sfx.tetris();
    } else if (hasClear) {
      sfx.lineClear(snap.lastClearedRows.length || 1);
    } else if (hasLock) {
      sfx.lock();
    }

    if (hasLevelUp) {
      sfx.levelUp();
      addPopup('LEVEL ' + snap.level + '!', '#34d399', 5);
    }

    if (hasGameOver) {
      sfx.gameOver();
    }
  }

  // Drawing helpers
  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawBlock(ctx, x, y, size, type, glow) {
    const p = getBlockPalette(type);
    const pad = Math.max(1, size * 0.055);
    const bx = x + pad;
    const by = y + pad;
    const bs = size - pad * 2;
    const r = Math.max(2, bs * 0.16);

    ctx.save();
    if (glow) {
      ctx.shadowColor = p.glow;
      ctx.shadowBlur = Math.max(6, size * 0.38);
    }

    // Main block body
    drawRoundedRect(ctx, bx, by, bs, bs, r);
    const grad = ctx.createLinearGradient(bx, by, bx + bs, by + bs);
    grad.addColorStop(0, p.light);
    grad.addColorStop(0.28, p.mid);
    grad.addColorStop(1, p.dark);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    // Crisp outer rim
    drawRoundedRect(ctx, bx + 0.5, by + 0.5, bs - 1, bs - 1, r);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Top-left bevel highlight
    const bevel = Math.max(2, bs * 0.15);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.moveTo(bx + r * 0.6, by + 1);
    ctx.lineTo(bx + bs - r * 0.6, by + 1);
    ctx.lineTo(bx + bs - bevel, by + bevel);
    ctx.lineTo(bx + bevel, by + bevel);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(bx + 1, by + r * 0.6);
    ctx.lineTo(bx + bevel, by + bevel);
    ctx.lineTo(bx + bevel, by + bs - bevel);
    ctx.lineTo(bx + 1, by + bs - r * 0.6);
    ctx.closePath();
    ctx.fill();

    // Bottom-right bevel shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.moveTo(bx + bevel, by + bs - bevel);
    ctx.lineTo(bx + bs - bevel, by + bs - bevel);
    ctx.lineTo(bx + bs - r * 0.6, by + bs - 1);
    ctx.lineTo(bx + r * 0.6, by + bs - 1);
    ctx.closePath();
    ctx.fill();

    // Glossy inner core
    const innerPad = Math.max(3, bs * 0.24);
    if (bs - innerPad * 2 > 4) {
      drawRoundedRect(ctx, bx + innerPad, by + innerPad, bs - innerPad * 2, bs - innerPad * 2, Math.max(1.5, r * 0.45));
      ctx.fillStyle = p.inner;
      ctx.globalAlpha = 0.36;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawGhostBlock(ctx, x, y, size, type) {
    const p = getBlockPalette(type);
    const pad = Math.max(1.5, size * 0.08);
    const bx = x + pad;
    const by = y + pad;
    const bs = size - pad * 2;
    const r = Math.max(2, bs * 0.16);

    ctx.save();
    drawRoundedRect(ctx, bx, by, bs, bs, r);
    ctx.fillStyle = p.ghostFill;
    ctx.fill();
    ctx.strokeStyle = p.ghostStroke;
    ctx.lineWidth = Math.max(1.25, size * 0.055);
    ctx.stroke();
    ctx.restore();
  }

  function renderBoard(snap) {
    const w = boardWidth;
    const h = boardHeight;
    const cellW = w / COLS;
    const cellH = h / ROWS;
    const cellSize = Math.min(cellW, cellH);

    // Subtle deep radial backdrop
    const bg = boardCtx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070c1c');
    bg.addColorStop(0.55, '#050814');
    bg.addColorStop(1, '#04060f');
    boardCtx.fillStyle = bg;
    boardCtx.fillRect(0, 0, w, h);

    // Active piece alignment lane tint
    if (snap.active && snap.status === 'playing') {
      const xs = snap.active.cells.map(function (c) { return c.x; });
      const minX = Math.max(0, Math.min.apply(null, xs));
      const maxX = Math.min(COLS - 1, Math.max.apply(null, xs));
      const p = getBlockPalette(snap.active.type);
      boardCtx.fillStyle = `rgba(${p.rgb.r}, ${p.rgb.g}, ${p.rgb.b}, 0.032)`;
      boardCtx.fillRect(minX * cellW, 0, (maxX - minX + 1) * cellW, h);
    }

    // Subtle grid lines
    boardCtx.strokeStyle = 'rgba(130, 165, 255, 0.075)';
    boardCtx.lineWidth = 1;
    boardCtx.beginPath();
    for (let c = 1; c < COLS; c++) {
      const gx = Math.round(c * cellW) + 0.5;
      boardCtx.moveTo(gx, 0);
      boardCtx.lineTo(gx, h);
    }
    for (let r = 1; r < ROWS; r++) {
      const gy = Math.round(r * cellH) + 0.5;
      boardCtx.moveTo(0, gy);
      boardCtx.lineTo(w, gy);
    }
    boardCtx.stroke();

    // Hard-drop beam trails
    for (let i = 0; i < effects.trails.length; i++) {
      const t = effects.trails[i];
      const alpha = (1 - t.age / t.life) * 0.28;
      const grad = boardCtx.createLinearGradient(0, t.y1, 0, t.y2);
      grad.addColorStop(0, t.color + '0)');
      grad.addColorStop(1, t.color + alpha.toFixed(3) + ')');
      boardCtx.fillStyle = grad;
      boardCtx.fillRect(t.x, t.y1, t.w, Math.max(0, t.y2 - t.y1));
    }

    // Locked board cells
    for (let r = 0; r < ROWS; r++) {
      const row = snap.board[r];
      for (let c = 0; c < COLS; c++) {
        const cell = row[c];
        if (cell) {
          drawBlock(boardCtx, c * cellW, r * cellH, cellSize, cell, false);
        }
      }
    }

    // Ghost piece
    if (snap.active && snap.ghostCells && snap.ghostCells.length) {
      for (let i = 0; i < snap.ghostCells.length; i++) {
        const gc = snap.ghostCells[i];
        if (gc.y >= 0 && gc.y < ROWS) {
          drawGhostBlock(boardCtx, gc.x * cellW, gc.y * cellH, cellSize, snap.active.type);
        }
      }
    }

    // Active falling piece (glowing)
    if (snap.active && snap.active.cells) {
      for (let i = 0; i < snap.active.cells.length; i++) {
        const ac = snap.active.cells[i];
        if (ac.y >= 0 && ac.y < ROWS) {
          drawBlock(boardCtx, ac.x * cellW, ac.y * cellH, cellSize, snap.active.type, true);
        }
      }
    }

    // Line-clear flash bar
    if (effects.flashTimer > 0 && effects.flashRows.length) {
      const progress = 1 - effects.flashTimer / CLEAR_FLASH_MS;
      const flashAlpha = Math.sin(Math.min(1, progress) * Math.PI);
      const barAlpha = (1 - progress) * 0.92;
      effects.flashRows.forEach(function (rowIdx) {
        const ry = rowIdx * cellH;
        boardCtx.save();
        boardCtx.fillStyle = `rgba(255, 255, 255, ${barAlpha.toFixed(3)})`;
        boardCtx.shadowColor = '#00f0f0';
        boardCtx.shadowBlur = 18;
        boardCtx.fillRect(0, ry, w, cellH);
        // Inner cyan energy sweep
        const hStrip = Math.max(2, cellH * (1 - progress * 0.65));
        boardCtx.fillStyle = `rgba(0, 240, 240, ${(flashAlpha * 0.7).toFixed(3)})`;
        boardCtx.fillRect(0, ry + (cellH - hStrip) / 2, w, hStrip);
        boardCtx.restore();
      });
    }

    // Particles
    for (let i = 0; i < effects.particles.length; i++) {
      const pt = effects.particles[i];
      const alpha = Math.max(0, 1 - pt.age / pt.life);
      boardCtx.globalAlpha = alpha;
      boardCtx.fillStyle = pt.color;
      boardCtx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    boardCtx.globalAlpha = 1;

    // Floating event callouts
    for (let i = 0; i < effects.popups.length; i++) {
      const pop = effects.popups[i];
      const t = pop.age / pop.life;
      const alpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      const y = pop.yRatio * h - t * 38;
      boardCtx.save();
      boardCtx.globalAlpha = alpha;
      boardCtx.font = `900 ${Math.max(14, Math.round(cellSize * 0.72))}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
      boardCtx.textAlign = 'center';
      boardCtx.textBaseline = 'middle';
      boardCtx.lineWidth = 4;
      boardCtx.strokeStyle = 'rgba(4, 7, 16, 0.88)';
      boardCtx.strokeText(pop.text, w / 2, y);
      boardCtx.fillStyle = pop.color;
      boardCtx.shadowColor = pop.color;
      boardCtx.shadowBlur = 14;
      boardCtx.fillText(pop.text, w / 2, y);
      boardCtx.restore();
    }
  }

  function drawPieceCentered(ctx, type, cx, cy, maxW, maxH, dim) {
    const info = shapeBounds[type];
    if (!info) return;
    const cell = Math.max(8, Math.floor(Math.min(maxW / Math.max(3, info.w), maxH / Math.max(2, info.h))));
    const drawW = info.w * cell;
    const drawH = info.h * cell;
    const ox = Math.round(cx - drawW / 2);
    const oy = Math.round(cy - drawH / 2);
    ctx.save();
    if (dim) ctx.globalAlpha = 0.55;
    info.cells.forEach(function (c) {
      drawBlock(ctx, ox + (c.x - info.minX) * cell, oy + (c.y - info.minY) * cell, cell, type, !dim);
    });
    ctx.restore();
  }

  function renderHold(snap) {
    const key = (snap.hold || '-') + ':' + (snap.canHold ? '1' : '0');
    if (key === prevHoldKey) return;
    prevHoldKey = key;

    holdCtx.clearRect(0, 0, holdWidth, holdHeight);
    dom.holdWrap.classList.toggle('locked', Boolean(snap.hold && !snap.canHold));

    if (snap.hold) {
      drawPieceCentered(
        holdCtx,
        snap.hold,
        holdWidth / 2,
        holdHeight / 2,
        holdWidth * 0.72,
        holdHeight * 0.72,
        !snap.canHold
      );
    } else {
      holdCtx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      holdCtx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      holdCtx.textAlign = 'center';
      holdCtx.textBaseline = 'middle';
      holdCtx.fillText('EMPTY', holdWidth / 2, holdHeight / 2);
    }
  }

  function renderNext(snap) {
    const list = snap.next || [];
    const key = list.join(',');
    if (key === prevNextKey) return;
    prevNextKey = key;

    nextCtx.clearRect(0, 0, nextWidth, nextHeight);
    const count = Math.min(3, list.length);
    if (!count) return;

    const slotH = nextHeight / 3;
    for (let i = 0; i < count; i++) {
      const cy = slotH * (i + 0.5);
      // Soft divider line between slots
      if (i > 0) {
        nextCtx.strokeStyle = 'rgba(116, 160, 255, 0.1)';
        nextCtx.lineWidth = 1;
        nextCtx.beginPath();
        nextCtx.moveTo(nextWidth * 0.16, slotH * i);
        nextCtx.lineTo(nextWidth * 0.84, slotH * i);
        nextCtx.stroke();
      }
      const scale = i === 0 ? 0.74 : 0.62;
      drawPieceCentered(
        nextCtx,
        list[i],
        nextWidth / 2,
        cy,
        nextWidth * scale,
        slotH * scale,
        false
      );
    }
  }

  function updateHUD(snap) {
    dom.scoreVal.textContent = snap.score.toLocaleString();
    dom.highScoreVal.textContent = snap.highScore.toLocaleString();
    dom.levelVal.textContent = String(snap.level);
    dom.linesVal.textContent = String(snap.lines);

    const activeCombo = snap.combo >= 1;
    dom.comboVal.textContent = activeCombo ? snap.combo + '\u00d7' : '\u2014';
    dom.comboBox.classList.toggle('active', activeCombo);

    const pct = ((snap.lines % 10) / 10) * 100;
    dom.levelBar.style.width = pct + '%';

    dom.statusPill.dataset.state = snap.status;
    if (snap.status === 'ready') dom.statusText.textContent = 'READY';
    else if (snap.status === 'playing') dom.statusText.textContent = 'LIVE';
    else if (snap.status === 'paused') dom.statusText.textContent = 'PAUSED';
    else dom.statusText.textContent = 'GAME OVER';

    const paused = snap.status === 'paused';
    dom.pauseLabel.textContent = paused ? 'Resume' : 'Pause';
    dom.pauseGlyph.innerHTML = paused ? '&#9654;' : '&#10074;&#10074;';
    dom.sidePauseLabel.textContent = paused ? 'Resume' : 'Pause';

    renderHold(snap);
    renderNext(snap);

    if (snap.status !== lastStatus) {
      updateOverlay(snap);
      lastStatus = snap.status;
    }
  }

  function updateOverlay(snap) {
    const ov = dom.overlay;
    ov.dataset.mode = snap.status;

    if (snap.status === 'playing') {
      ov.classList.add('hidden');
      return;
    }

    ov.classList.remove('hidden');

    if (snap.status === 'ready') {
      dom.overlayKicker.textContent = 'NEON ARCADE';
      dom.overlayTitle.textContent = 'BLOCK STACK';
      dom.overlaySub.textContent = snap.highScore > 0
        ? 'High score to beat: ' + snap.highScore.toLocaleString()
        : 'Stack clean, clear four, chase the high score.';
      dom.newBestBadge.hidden = true;
      dom.overlayStats.hidden = true;
      dom.overlayPrimaryBtn.textContent = 'START GAME';
      dom.overlaySecondaryBtn.hidden = true;
      dom.overlayHint.innerHTML = 'Press <kbd>Enter</kbd> or <kbd>Space</kbd>';
    } else if (snap.status === 'paused') {
      dom.overlayKicker.textContent = 'GAME PAUSED';
      dom.overlayTitle.textContent = 'PAUSED';
      dom.overlaySub.textContent = 'Take a breather. Ready when you are.';
      dom.newBestBadge.hidden = true;
      dom.overlayStats.hidden = true;
      dom.overlayPrimaryBtn.textContent = 'RESUME';
      dom.overlaySecondaryBtn.hidden = false;
      dom.overlaySecondaryBtn.textContent = 'RESTART';
      dom.overlayHint.innerHTML = 'Press <kbd>P</kbd>, <kbd>Esc</kbd>, or <kbd>Enter</kbd>';
    } else if (snap.status === 'gameover') {
      const beatBest = snap.score > 0 && snap.score > runStartHighScore;
      dom.overlayKicker.textContent = 'RUN COMPLETE';
      dom.overlayTitle.textContent = 'GAME OVER';
      dom.overlaySub.textContent = beatBest
        ? 'You shattered the previous record!'
        : 'Solid run. Drop back in and push higher.';
      dom.newBestBadge.hidden = !beatBest;
      dom.overlayStats.hidden = false;
      dom.finalScore.textContent = snap.score.toLocaleString();
      dom.finalBest.textContent = snap.highScore.toLocaleString();
      dom.finalLevel.textContent = String(snap.level);
      dom.finalLines.textContent = String(snap.lines);
      dom.overlayPrimaryBtn.textContent = 'PLAY AGAIN';
      dom.overlaySecondaryBtn.hidden = true;
      dom.overlayHint.innerHTML = 'Press <kbd>Enter</kbd> or <kbd>R</kbd>';
    }
  }

  function syncMuteUI() {
    const muted = sfx.isMuted();
    dom.muteBtn.setAttribute('aria-pressed', String(muted));
    dom.sideMuteBtn.setAttribute('aria-pressed', String(muted));
    dom.muteGlyph.innerHTML = muted ? '&#10005;' : '&#9835;';
    dom.muteLabel.textContent = muted ? 'Muted' : 'Sound';
    dom.sideMuteLabel.textContent = muted ? 'Muted' : 'Mute';
  }

  function clearHeldInputs() {
    input.moveStack = [];
    input.activeDir = 0;
    input.dasTimer = 0;
    input.arrTimer = 0;
    input.softDropHeld = false;
    input.softDropTimer = 0;
  }

  function clearEffects() {
    effects.flashRows = [];
    effects.flashTimer = 0;
    effects.particles = [];
    effects.trails = [];
    effects.popups = [];
  }

  // Player actions
  function startOrRestart(forceRestart) {
    sfx.unlock();
    const before = game.getSnapshot();
    runStartHighScore = before.highScore;
    if (forceRestart || before.status === 'playing' || before.status === 'paused') {
      game.restart();
    } else {
      game.start();
    }
    clearHeldInputs();
    clearEffects();
    const after = game.getSnapshot();
    lastClearId = after.clearId;
    lastFrameTime = performance.now();
    updateHUD(after);
    sfx.pause(false);
  }

  function togglePause() {
    sfx.unlock();
    const snap = game.getSnapshot();
    if (snap.status !== 'playing' && snap.status !== 'paused') return;
    game.togglePause();
    const after = game.getSnapshot();
    if (after.status === 'paused') clearHeldInputs();
    lastFrameTime = performance.now();
    updateHUD(after);
    sfx.pause(after.status === 'paused');
  }

  function doMove(dir) {
    if (game.move(dir)) {
      sfx.move();
      return true;
    }
    return false;
  }

  function doRotate(dir) {
    if (game.rotate(dir)) {
      sfx.rotate();
      return true;
    }
    return false;
  }

  function doSoftDrop() {
    if (game.softDrop()) {
      sfx.softDrop();
      updateHUD(game.getSnapshot());
      return true;
    }
    return false;
  }

  function doHardDrop() {
    const before = game.getSnapshot();
    if (before.status !== 'playing') return;
    const prevBoard = before.board;
    const activeCells = before.active ? before.active.cells : null;
    const ghostCells = before.ghostCells;
    const activeType = before.active ? before.active.type : null;

    const result = game.hardDrop();
    if (activeCells && ghostCells && activeType && result.dropped > 0) {
      addDropTrail(activeCells, ghostCells, activeType);
    }
    sfx.hardDrop();
    triggerBoardBump();
    const after = game.getSnapshot();
    processEvents(result.events, prevBoard, after);
    updateHUD(after);
  }

  function doHold() {
    const before = game.getSnapshot();
    if (before.status !== 'playing') return;
    if (game.hold()) {
      sfx.hold();
      const after = game.getSnapshot();
      if (after.status === 'gameover') sfx.gameOver();
      updateHUD(after);
    }
  }

  // Horizontal DAS/ARR press/release helpers
  function pressMoveDir(dir) {
    const status = game.getSnapshot().status;
    if (status !== 'playing') return;
    input.moveStack = input.moveStack.filter(function (d) { return d !== dir; });
    input.moveStack.push(dir);
    input.activeDir = dir;
    input.dasTimer = 0;
    input.arrTimer = 0;
    doMove(dir);
  }

  function releaseMoveDir(dir) {
    input.moveStack = input.moveStack.filter(function (d) { return d !== dir; });
    const nextDir = input.moveStack.length ? input.moveStack[input.moveStack.length - 1] : 0;
    if (nextDir !== input.activeDir) {
      input.activeDir = nextDir;
      input.dasTimer = 0;
      input.arrTimer = 0;
    }
  }

  function updateAutoRepeat(dtMs) {
    if (input.activeDir !== 0) {
      input.dasTimer += dtMs;
      if (input.dasTimer >= DAS_MS) {
        input.arrTimer += dtMs;
        while (input.arrTimer >= ARR_MS) {
          input.arrTimer -= ARR_MS;
          if (!game.move(input.activeDir)) break;
          sfx.move();
        }
      }
    }

    if (input.softDropHeld) {
      input.softDropTimer += dtMs;
      while (input.softDropTimer >= SOFT_DROP_MS) {
        input.softDropTimer -= SOFT_DROP_MS;
        if (!game.softDrop()) break;
        sfx.softDrop();
      }
    }
  }

  function updateEffects(dtMs) {
    if (effects.flashTimer > 0) {
      effects.flashTimer = Math.max(0, effects.flashTimer - dtMs);
      if (effects.flashTimer === 0) effects.flashRows = [];
    }

    const dtSec = dtMs / 1000;
    for (let i = effects.particles.length - 1; i >= 0; i--) {
      const pt = effects.particles[i];
      pt.age += dtMs;
      if (pt.age >= pt.life) {
        effects.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dtSec;
      pt.y += pt.vy * dtSec;
      pt.vy += 320 * dtSec;
    }

    for (let i = effects.trails.length - 1; i >= 0; i--) {
      effects.trails[i].age += dtMs;
      if (effects.trails[i].age >= effects.trails[i].life) {
        effects.trails.splice(i, 1);
      }
    }

    for (let i = effects.popups.length - 1; i >= 0; i--) {
      effects.popups[i].age += dtMs;
      if (effects.popups[i].age >= effects.popups[i].life) {
        effects.popups.splice(i, 1);
      }
    }
  }

  // Main animation loop
  function frame(now) {
    if (!lastFrameTime) lastFrameTime = now;
    const dtMs = Math.min(100, Math.max(0, now - lastFrameTime));
    lastFrameTime = now;

    const before = game.getSnapshot();
    if (before.status === 'playing') {
      updateAutoRepeat(dtMs);
      const events = game.tick(dtMs);
      const after = game.getSnapshot();
      processEvents(events, before.board, after);
      updateHUD(after);
      updateEffects(dtMs);
      renderBoard(after);
    } else {
      updateEffects(dtMs);
      renderBoard(before);
    }

    requestAnimationFrame(frame);
  }

  // Keyboard handling
  function onKeyDown(e) {
    const code = e.code;
    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    sfx.unlock();
    const status = game.getSnapshot().status;

    if (code === 'KeyM' && !e.repeat) {
      sfx.toggleMute();
      syncMuteUI();
      return;
    }

    if (code === 'KeyR' && !e.repeat) {
      startOrRestart(true);
      return;
    }

    if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
      togglePause();
      return;
    }

    if (code === 'Enter' && !e.repeat) {
      if (status === 'ready' || status === 'gameover') {
        startOrRestart(false);
      } else if (status === 'paused') {
        togglePause();
      }
      return;
    }

    if (code === 'Space' && !e.repeat) {
      if (status === 'ready' || status === 'gameover') {
        startOrRestart(false);
        return;
      }
      if (status === 'playing') {
        doHardDrop();
      }
      return;
    }

    if (status !== 'playing') return;

    if ((code === 'ArrowLeft' || code === 'KeyA') && !e.repeat) {
      pressMoveDir(-1);
    } else if ((code === 'ArrowRight' || code === 'KeyD') && !e.repeat) {
      pressMoveDir(1);
    } else if ((code === 'ArrowUp' || code === 'KeyX') && !e.repeat) {
      doRotate(1);
    } else if (code === 'KeyZ' && !e.repeat) {
      doRotate(-1);
    } else if ((code === 'ArrowDown' || code === 'KeyS') && !e.repeat) {
      input.softDropHeld = true;
      input.softDropTimer = 0;
      doSoftDrop();
    } else if ((code === 'KeyC' || code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
      doHold();
    }
  }

  function onKeyUp(e) {
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') {
      releaseMoveDir(-1);
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      releaseMoveDir(1);
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      input.softDropHeld = false;
      input.softDropTimer = 0;
    }
  }

  // Blur clicked buttons so Space/Enter never accidentally re-triggers them
  function bindButton(btn, handler) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      handler();
      btn.blur();
    });
  }

  bindButton(dom.overlayPrimaryBtn, function () {
    const status = game.getSnapshot().status;
    if (status === 'paused') togglePause();
    else startOrRestart(false);
  });
  bindButton(dom.overlaySecondaryBtn, function () {
    startOrRestart(true);
  });
  bindButton(dom.pauseBtn, togglePause);
  bindButton(dom.sidePauseBtn, togglePause);
  bindButton(dom.restartBtn, function () { startOrRestart(true); });
  bindButton(dom.sideRestartBtn, function () { startOrRestart(true); });
  bindButton(dom.muteBtn, function () { sfx.toggleMute(); syncMuteUI(); });
  bindButton(dom.sideMuteBtn, function () { sfx.toggleMute(); syncMuteUI(); });

  // Touch / Pointer controls
  document.querySelectorAll('.touch-btn').forEach(function (btn) {
    const action = btn.dataset.action;

    function release() {
      btn.classList.remove('pressed');
      if (action === 'left') releaseMoveDir(-1);
      else if (action === 'right') releaseMoveDir(1);
      else if (action === 'softDrop') {
        input.softDropHeld = false;
        input.softDropTimer = 0;
      }
    }

    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      sfx.unlock();
      if (game.getSnapshot().status !== 'playing') return;
      btn.classList.add('pressed');
      if (action === 'left') pressMoveDir(-1);
      else if (action === 'right') pressMoveDir(1);
      else if (action === 'softDrop') {
        input.softDropHeld = true;
        input.softDropTimer = 0;
        doSoftDrop();
      } else if (action === 'rotateCW') doRotate(1);
      else if (action === 'rotateCCW') doRotate(-1);
      else if (action === 'hardDrop') doHardDrop();
      else if (action === 'hold') doHold();
    });

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

  // Pause gently when tab loses visibility or window blurs
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && game.getSnapshot().status === 'playing') {
      togglePause();
    } else {
      lastFrameTime = performance.now();
    }
  });

  window.addEventListener('blur', clearHeldInputs);
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', resizeAll);

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(resizeAll);
    ro.observe(dom.boardFrame);
  }

  // PWA install prompt & offline Service Worker registration (http/https only)
  const installBtn = document.getElementById('installBtn');
  let deferredInstallPrompt = null;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installBtn) installBtn.hidden = false;
  });

  window.addEventListener('appinstalled', function () {
    deferredInstallPrompt = null;
    if (installBtn) installBtn.hidden = true;
  });

  if (installBtn) {
    installBtn.addEventListener('click', function () {
      installBtn.blur();
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.finally(function () {
        deferredInstallPrompt = null;
        installBtn.hidden = true;
      });
    });
  }

  if (
    'serviceWorker' in navigator &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:')
  ) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  // Initial setup
  syncMuteUI();
  resizeAll();
  const initialSnap = game.getSnapshot();
  lastClearId = initialSnap.clearId;
  lastStatus = initialSnap.status;
  updateHUD(initialSnap);
  updateOverlay(initialSnap);
  renderBoard(initialSnap);
  requestAnimationFrame(frame);
}());
