/* Tetris Screensaver — Self-Playing AI App Controller
   Wires TetrisEngine, TetrisAIBot, and TetrisScreensaverFX offline. */
(function () {
  'use strict';

  const Engine = window.TetrisEngine;
  const AIBot = window.TetrisAIBot;
  const FX = window.TetrisScreensaverFX;

  if (!Engine || !AIBot || !FX) {
    console.error('Tetris AI Screensaver requires engine.js, tetris-ai-bot.js, and tetris-ai-fx.js.');
    return;
  }

  const IDLE_HIDE_MS = 2500;
  const MANUAL_HANDBACK_MS = 12000;
  const MANUAL_WARN_MS = 7000;
  const AUTO_RESTART_MS = 3000;
  const PREFS_KEY = 'facade_tetris_ai_prefs';
  const HIGHSCORE_KEY = 'facade_tetris_ai_highscore';

  const THEME_ORDER = Array.isArray(FX.THEME_ORDER) && FX.THEME_ORDER.length
    ? FX.THEME_ORDER.slice()
    : ['neon', 'amber', 'emerald', 'vapor'];

  const SPEED_ORDER = ['zen', 'arcade', 'turbo'];

  const ACTION_GLYPHS = {
    hold: 'H',
    rotCW: '\u21BB',
    rotCCW: '\u21BA',
    left: '\u2190',
    right: '\u2192',
    softDrop: '\u2193',
    hardDrop: '\u21E9'
  };

  const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  const $ = (id) => document.getElementById(id);

  const dom = {
    bgCanvas: $('bgCanvas'),
    boardCanvas: $('boardCanvas'),
    holdCanvas: $('holdCanvas'),
    nextCanvas: $('nextCanvas'),
    boardFrame: $('boardFrame'),
    topbar: $('topbar'),
    controlDock: $('controlDock'),
    clockOverlay: $('clockOverlay'),
    clockHour: $('clockHour'),
    clockMinute: $('clockMinute'),
    clockDate: $('clockDate'),
    whisperHud: $('whisperHud'),
    whisperScore: $('whisperScore'),
    whisperLevel: $('whisperLevel'),
    whisperRun: $('whisperRun'),
    statusPill: $('statusPill'),
    statusText: $('statusText'),
    statusSub: $('statusSub'),
    themeChip: $('themeChip'),
    themeChipLabel: $('themeChipLabel'),
    scoreVal: $('scoreVal'),
    bestVal: $('bestVal'),
    levelVal: $('levelVal'),
    linesVal: $('linesVal'),
    comboRow: $('comboRow'),
    comboVal: $('comboVal'),
    levelBar: $('levelBar'),
    runTag: $('runTag'),
    runsVal: $('runsVal'),
    totalLinesVal: $('totalLinesVal'),
    totalTetrisesVal: $('totalTetrisesVal'),
    aiStateTag: $('aiStateTag'),
    aiEvaluatedVal: $('aiEvaluatedVal'),
    aiScoreVal: $('aiScoreVal'),
    aiTargetVal: $('aiTargetVal'),
    aiDepthVal: $('aiDepthVal'),
    aiMeterBar: $('aiMeterBar'),
    aiQueueText: $('aiQueueText'),
    mScoreVal: $('mScoreVal'),
    mLevelVal: $('mLevelVal'),
    mLinesVal: $('mLinesVal'),
    mRunVal: $('mRunVal'),
    mAiVal: $('mAiVal'),
    gameoverOverlay: $('gameoverOverlay'),
    gameoverKicker: $('gameoverKicker'),
    newBestPill: $('newBestPill'),
    summaryScore: $('summaryScore'),
    summaryLines: $('summaryLines'),
    summaryLevel: $('summaryLevel'),
    summaryTetrises: $('summaryTetrises'),
    summaryTotalLines: $('summaryTotalLines'),
    summaryTotalTetrises: $('summaryTotalTetrises'),
    countdownText: $('countdownText'),
    countdownBar: $('countdownBar'),
    playNowBtn: $('playNowBtn'),
    gameoverManualBtn: $('gameoverManualBtn'),
    pauseOverlay: $('pauseOverlay'),
    pauseSub: $('pauseSub'),
    resumeBtn: $('resumeBtn'),
    pauseRestartBtn: $('pauseRestartBtn'),
    manualBanner: $('manualBanner'),
    manualCountdown: $('manualCountdown'),
    modeToggleBtn: $('modeToggleBtn'),
    modeToggleLabel: $('modeToggleLabel'),
    speedZenBtn: $('speedZenBtn'),
    speedArcadeBtn: $('speedArcadeBtn'),
    speedTurboBtn: $('speedTurboBtn'),
    themeBtn: $('themeBtn'),
    themeSwatch: $('themeSwatch'),
    themeBtnLabel: $('themeBtnLabel'),
    autoThemeBtn: $('autoThemeBtn'),
    targetToggleBtn: $('targetToggleBtn'),
    clockToggleBtn: $('clockToggleBtn'),
    soundToggleBtn: $('soundToggleBtn'),
    soundBtnLabel: $('soundBtnLabel'),
    pauseBtn: $('pauseBtn'),
    pauseBtnLabel: $('pauseBtnLabel'),
    restartBtn: $('restartBtn'),
    fullscreenBtn: $('fullscreenBtn'),
    fullscreenBtnLabel: $('fullscreenBtnLabel'),
    touchControls: $('touchControls')
  };

  const bgCtx = dom.bgCanvas ? dom.bgCanvas.getContext('2d') : null;
  const boardCtx = dom.boardCanvas ? dom.boardCanvas.getContext('2d') : null;
  const holdCtx = dom.holdCanvas ? dom.holdCanvas.getContext('2d') : null;
  const nextCtx = dom.nextCanvas ? dom.nextCanvas.getContext('2d') : null;

  // Preferences with safe offline storage fallback
  function loadPrefs() {
    const defaults = {
      theme: THEME_ORDER[0],
      speed: 'arcade',
      autoTheme: false,
      showTarget: true,
      showClock: true
    };
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        theme: THEME_ORDER.includes(parsed.theme) ? parsed.theme : defaults.theme,
        speed: SPEED_ORDER.includes(parsed.speed) ? parsed.speed : defaults.speed,
        autoTheme: Boolean(parsed.autoTheme),
        showTarget: parsed.showTarget !== false,
        showClock: parsed.showClock !== false
      };
    } catch (_) {
      return defaults;
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        theme: state.theme,
        speed: state.speed,
        autoTheme: state.autoTheme,
        showTarget: state.showTarget,
        showClock: state.showClock
      }));
    } catch (_) { /* file:// or private browsing may deny storage. */ }
  }

  const prefs = loadPrefs();

  // Initialize core modules
  const game = Engine.createGame({ storageKey: HIGHSCORE_KEY });
  const bot = AIBot.createBot({ speed: prefs.speed, lookahead: 2, useHold: true });
  const backdrop = FX.createBackdrop(dom.bgCanvas);
  const boardFX = FX.createBoardFX();
  const audio = FX.createAmbientAudio({ muted: true });

  // Ensure muted by default for screensaver politeness
  if (typeof audio.setMuted === 'function') {
    audio.setMuted(true);
  }

  const state = {
    mode: 'ai',          // 'ai' | 'manual'
    speed: prefs.speed,  // 'zen' | 'arcade' | 'turbo'
    theme: prefs.theme,
    autoTheme: prefs.autoTheme,
    showTarget: prefs.showTarget,
    showClock: prefs.showClock,
    isFullscreen: false,
    pointerIdleMs: 0,
    manualIdleMs: 0,
    gameoverTimerMs: 0,
    inGameoverCountdown: false,
    runs: 1,
    completedLines: 0,
    completedTetrises: 0,
    runTetrises: 0,
    runStartBest: game.getSnapshot().highScore || 0,
    bestScore: game.getSnapshot().highScore || 0,
    newBestThisRun: false,
    newBestAnnounced: false,
    cellSize: 28,
    boardLayout: { cellSize: 28, cols: Engine.COLS, rows: Engine.ROWS, offsetX: 0, offsetY: 0 },
    lastHudKey: '',
    lastClockMinute: '',
    elapsedMs: 0,
    lastFrameMs: 0,
    lastPlanScore: null,
    lastEvaluated: 0
  };

  function getTheme() {
    return (FX.THEMES && FX.THEMES[state.theme]) || FX.THEMES[THEME_ORDER[0]];
  }

  function applyTheme(themeId) {
    if (!FX.THEMES || !FX.THEMES[themeId]) return;
    state.theme = themeId;
    const t = FX.THEMES[themeId];
    document.body.dataset.theme = themeId;

    const root = document.documentElement.style;
    root.setProperty('--bg-top', t.bgTop);
    root.setProperty('--bg-mid', t.bgMid);
    root.setProperty('--bg-bottom', t.bgBottom);
    root.setProperty('--board-bg', t.boardBg);
    root.setProperty('--grid-line', t.gridLine);
    root.setProperty('--border-glow', t.borderGlow);
    root.setProperty('--accent', t.accent);
    root.setProperty('--accent-soft', t.accentSoft);
    root.setProperty('--text-main', t.textMain);
    root.setProperty('--text-muted', t.textMuted);
    if (Array.isArray(t.ambientOrbs)) {
      root.setProperty('--orb-1', t.ambientOrbs[0] || t.accentSoft);
      root.setProperty('--orb-2', t.ambientOrbs[1] || t.accentSoft);
      root.setProperty('--orb-3', t.ambientOrbs[2] || t.accentSoft);
    }

    backdrop.setTheme(themeId);
    boardFX.setTheme(themeId);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', t.bgBottom);

    dom.themeBtnLabel.textContent = t.name;
    dom.themeChipLabel.textContent = t.name.toUpperCase();
    dom.themeSwatch.style.background = t.accent;
    dom.themeSwatch.style.boxShadow = '0 0 10px ' + t.accent;
    savePrefs();
  }

  function cycleTheme() {
    const idx = THEME_ORDER.indexOf(state.theme);
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    applyTheme(next);
    backdrop.pulse(0.35);
    wakeControls();
  }

  function setSpeed(speedName) {
    if (!SPEED_ORDER.includes(speedName)) return;
    state.speed = speedName;
    bot.setSpeed(speedName);
    dom.speedZenBtn.classList.toggle('is-active', speedName === 'zen');
    dom.speedArcadeBtn.classList.toggle('is-active', speedName === 'arcade');
    dom.speedTurboBtn.classList.toggle('is-active', speedName === 'turbo');
    savePrefs();
    updateStatusUI(game.getSnapshot());
  }

  function setMode(nextMode, options) {
    options = options || {};
    if (nextMode !== 'ai' && nextMode !== 'manual') return;
    const changed = state.mode !== nextMode;
    state.mode = nextMode;
    state.manualIdleMs = 0;
    document.body.dataset.mode = nextMode;

    if (nextMode === 'ai') {
      bot.reset();
      if (options.announce && changed) {
        boardFX.addCallout(options.announce, getTheme().accent);
      }
      dom.modeToggleLabel.textContent = 'AI Auto';
      dom.modeToggleBtn.dataset.mode = 'ai';
      dom.modeToggleBtn.setAttribute('aria-pressed', 'true');
      dom.modeToggleBtn.title = 'Take over manually (A)';
      dom.manualBanner.hidden = true;
    } else {
      bot.reset();
      state.pointerIdleMs = 0;
      document.body.classList.remove('screensaver-idle');
      if (options.announce && changed) {
        boardFX.addCallout(options.announce, '#fbbf24');
      }
      dom.modeToggleLabel.textContent = 'Manual';
      dom.modeToggleBtn.dataset.mode = 'manual';
      dom.modeToggleBtn.setAttribute('aria-pressed', 'false');
      dom.modeToggleBtn.title = 'Resume AI Auto-Play (A)';
      dom.manualBanner.hidden = game.getSnapshot().status !== 'playing';
    }
    updateStatusUI(game.getSnapshot());
    if (window.innerWidth <= 920) handleResize();
  }

  function toggleMode() {
    wakeControls();
    if (state.mode === 'ai') {
      setMode('manual', { announce: 'MANUAL MODE' });
    } else {
      setMode('ai', { announce: 'AI RESUMED' });
    }
  }

  function wakeControls() {
    state.pointerIdleMs = 0;
    document.body.classList.remove('screensaver-idle');
  }

  function syncFullscreenState() {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    state.isFullscreen = Boolean(fsEl);
    dom.fullscreenBtnLabel.textContent = state.isFullscreen ? 'Exit Full' : 'Fullscreen';
    dom.fullscreenBtn.setAttribute('aria-pressed', String(state.isFullscreen));
    dom.fullscreenBtn.classList.toggle('is-active', state.isFullscreen);
    handleResize();
  }

  function toggleFullscreen() {
    const el = document.documentElement;
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    try {
      if (!fsEl) {
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (typeof req === 'function') {
          const result = req.call(el);
          if (result && typeof result.catch === 'function') {
            result.catch(() => fallbackToggleFullscreen());
          }
          return;
        }
        fallbackToggleFullscreen();
      } else {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (typeof exit === 'function') {
          const result = exit.call(document);
          if (result && typeof result.catch === 'function') {
            result.catch(() => fallbackToggleFullscreen());
          }
          return;
        }
        fallbackToggleFullscreen();
      }
    } catch (_) {
      fallbackToggleFullscreen();
    }
  }

  function fallbackToggleFullscreen() {
    state.isFullscreen = !state.isFullscreen;
    document.body.classList.toggle('pseudo-fullscreen', state.isFullscreen);
    dom.fullscreenBtnLabel.textContent = state.isFullscreen ? 'Exit Full' : 'Fullscreen';
    dom.fullscreenBtn.setAttribute('aria-pressed', String(state.isFullscreen));
    dom.fullscreenBtn.classList.toggle('is-active', state.isFullscreen);
    if (state.isFullscreen) {
      state.pointerIdleMs = IDLE_HIDE_MS;
      document.body.classList.add('screensaver-idle');
    } else {
      wakeControls();
    }
    handleResize();
  }

  function startNewRun(options) {
    options = options || {};
    if (options.cycleThemeOnRestart && state.autoTheme) {
      const idx = THEME_ORDER.indexOf(state.theme);
      applyTheme(THEME_ORDER[(idx + 1) % THEME_ORDER.length]);
    }
    if (options.incrementRun) {
      state.runs += 1;
    }
    state.inGameoverCountdown = false;
    state.gameoverTimerMs = 0;
    state.runTetrises = 0;
    state.newBestThisRun = false;
    state.newBestAnnounced = false;
    state.runStartBest = Math.max(state.bestScore, game.getSnapshot().highScore || 0);
    state.manualIdleMs = 0;

    dom.gameoverOverlay.hidden = true;
    dom.pauseOverlay.hidden = true;
    boardFX.clear();
    bot.reset();
    game.restart();
    backdrop.pulse(0.5);

    if (state.mode === 'manual') {
      dom.manualBanner.hidden = false;
    }
    updateStatusUI(game.getSnapshot());
    updateHud(game.getSnapshot(), bot.getCurrentPlan(), true);
  }

  function togglePause() {
    const snap = game.getSnapshot();
    if (snap.status === 'gameover') {
      startNewRun({ incrementRun: true, cycleThemeOnRestart: true });
      return;
    }
    wakeControls();
    game.togglePause();
    const after = game.getSnapshot();
    dom.pauseOverlay.hidden = after.status !== 'paused';
    dom.pauseBtnLabel.textContent = after.status === 'paused' ? 'Resume' : 'Pause';
    dom.manualBanner.hidden = !(state.mode === 'manual' && after.status === 'playing');
    updateStatusUI(after);
  }

  // Sizing & HiDPI Canvas Management
  function getDpr() {
    return Math.min(window.devicePixelRatio || 1, 2.5);
  }

  function sizeMiniCanvas(canvas, ctx) {
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const dpr = getDpr();
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function handleResize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dpr = getDpr();

    // Full-viewport backdrop canvas
    dom.bgCanvas.width = Math.max(1, Math.round(vw * dpr));
    dom.bgCanvas.height = Math.max(1, Math.round(vh * dpr));
    if (bgCtx) bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    backdrop.resize(vw, vh, dpr);

    // Compute generous, crisp board dimensions fitting viewport cleanly
    const isNarrow = vw <= 920;
    const chromeVertical = isNarrow ? (state.mode === 'manual' ? 205 : 178) : 162;
    const chromeHorizontal = isNarrow ? 34 : 500;
    const availH = Math.max(260, vh - chromeVertical);
    const availW = Math.max(160, vw - chromeHorizontal);

    const maxCell = Math.min(Math.floor(availH / Engine.ROWS), Math.floor(availW / Engine.COLS), 42);
    const cellSize = Math.max(14, maxCell);
    const boardW = cellSize * Engine.COLS;
    const boardH = cellSize * Engine.ROWS;

    dom.boardCanvas.style.width = boardW + 'px';
    dom.boardCanvas.style.height = boardH + 'px';
    dom.boardCanvas.width = Math.round(boardW * dpr);
    dom.boardCanvas.height = Math.round(boardH * dpr);
    if (boardCtx) boardCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    state.cellSize = cellSize;
    state.boardLayout = {
      cellSize,
      cols: Engine.COLS,
      rows: Engine.ROWS,
      offsetX: 0,
      offsetY: 0
    };

    sizeMiniCanvas(dom.holdCanvas, holdCtx);
    sizeMiniCanvas(dom.nextCanvas, nextCtx);
  }

  // Event Reaction Pipeline (used for both AI & Manual)
  function handleEngineEvents(events, action, prevSnap, postSnap) {
    const t = getTheme();

    if (action === 'left' || action === 'right') {
      if (typeof audio.playMove === 'function') audio.playMove();
    } else if (action === 'rotCW' || action === 'rotCCW') {
      if (typeof audio.playRotate === 'function') audio.playRotate();
    } else if (action === 'hardDrop') {
      if (prevSnap && prevSnap.active && prevSnap.ghostCells && prevSnap.ghostCells.length) {
        boardFX.addDropTrail(prevSnap.ghostCells, prevSnap.active.type, prevSnap.active.y);
      }
      if (typeof audio.playDrop === 'function') audio.playDrop(true);
    } else if (action === 'softDrop') {
      if (typeof audio.playDrop === 'function') audio.playDrop(false);
    }

    if (!events || !events.length) {
      checkNewBest(postSnap);
      return;
    }

    if (events.includes('clear')) {
      const rows = postSnap.lastClearedRows || [];
      const isTetris = events.includes('tetris') || rows.length === 4;
      if (isTetris) state.runTetrises += 1;
      boardFX.addLineClear(rows, isTetris, postSnap.combo);
      backdrop.pulse(isTetris ? 1.0 : Math.min(0.8, 0.35 + rows.length * 0.14));
      if (typeof audio.playClear === 'function') {
        audio.playClear(rows.length || 1, postSnap.combo);
      }
      if (isTetris && dom.boardFrame) {
        dom.boardFrame.classList.remove('is-tetris');
        void dom.boardFrame.offsetWidth;
        dom.boardFrame.classList.add('is-tetris');
      }
    }

    if (events.includes('levelUp')) {
      boardFX.addCallout('LEVEL ' + postSnap.level, t.accent);
      backdrop.pulse(0.6);
      if (typeof audio.playLevelUp === 'function') audio.playLevelUp();
    }

    checkNewBest(postSnap);

    if (events.includes('gameOver')) {
      enterGameOver(postSnap);
    }
  }

  function checkNewBest(snap) {
    if (!snap) return;
    if (snap.score > state.bestScore) {
      state.bestScore = snap.score;
      state.newBestThisRun = true;
      if (!state.newBestAnnounced && state.runStartBest > 0) {
        state.newBestAnnounced = true;
        boardFX.addCallout('NEW RECORD', '#fde047');
        backdrop.pulse(0.75);
      }
    }
  }

  function enterGameOver(snap) {
    state.completedLines += snap.lines;
    state.completedTetrises += state.runTetrises;
    state.inGameoverCountdown = true;
    state.gameoverTimerMs = AUTO_RESTART_MS;
    bot.reset();
    if (typeof audio.playGameOver === 'function') audio.playGameOver();
    dom.manualBanner.hidden = true;

    dom.gameoverKicker.textContent = 'RUN #' + state.runs + ' COMPLETE';
    dom.newBestPill.hidden = !state.newBestThisRun;
    dom.summaryScore.textContent = formatNum(snap.score);
    dom.summaryLines.textContent = formatNum(snap.lines);
    dom.summaryLevel.textContent = String(snap.level);
    dom.summaryTetrises.textContent = String(state.runTetrises);
    dom.summaryTotalLines.textContent = formatNum(state.completedLines);
    dom.summaryTotalTetrises.textContent = formatNum(state.completedTetrises);
    dom.countdownText.textContent = 'Next run in 3\u2026';
    dom.countdownBar.style.width = '100%';
    dom.gameoverOverlay.hidden = false;

    updateStatusUI(snap);
    updateHud(snap, null, true);
  }

  // Manual Gameplay Input Dispatcher
  function executeManualAction(action) {
    const snapBefore = game.getSnapshot();
    if (snapBefore.status !== 'playing') return;

    if (state.mode !== 'manual') {
      setMode('manual', { announce: 'MANUAL MODE' });
    }
    state.manualIdleMs = 0;

    let ok = false;
    let events = [];
    if (action === 'left') ok = game.move(-1);
    else if (action === 'right') ok = game.move(1);
    else if (action === 'rotCW') ok = game.rotate(1);
    else if (action === 'rotCCW') ok = game.rotate(-1);
    else if (action === 'softDrop') ok = game.softDrop();
    else if (action === 'hold') ok = game.hold();
    else if (action === 'hardDrop') {
      const res = game.hardDrop();
      ok = true;
      events = res.events || [];
    }

    if (ok) {
      const snapAfter = game.getSnapshot();
      handleEngineEvents(events, action, snapBefore, snapAfter);
    }
  }

  // Color Utilities (fast cached tinting for glossy blocks)
  const shadeCache = new Map();
  function shadeHex(hex, amount) {
    const key = hex + '|' + amount;
    const cached = shadeCache.get(key);
    if (cached) return cached;
    if (typeof hex !== 'string' || hex[0] !== '#' || (hex.length !== 7 && hex.length !== 4)) {
      return hex;
    }
    let r, g, b;
    if (hex.length === 4) {
      r = parseInt(hex[1] + hex[1], 16);
      g = parseInt(hex[2] + hex[2], 16);
      b = parseInt(hex[3] + hex[3], 16);
    } else {
      r = parseInt(hex.slice(1, 3), 16);
      g = parseInt(hex.slice(3, 5), 16);
      b = parseInt(hex.slice(5, 7), 16);
    }
    const mix = amount >= 0 ? 255 : 0;
    const t = Math.min(1, Math.abs(amount));
    const nr = Math.round(r + (mix - r) * t);
    const ng = Math.round(g + (mix - g) * t);
    const nb = Math.round(b + (mix - b) * t);
    const out = 'rgb(' + nr + ',' + ng + ',' + nb + ')';
    shadeCache.set(key, out);
    return out;
  }

  function hexToRgba(hex, alpha) {
    if (typeof hex !== 'string' || hex[0] !== '#') return hex;
    const full = hex.length === 4
      ? '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]
      : hex;
    const r = parseInt(full.slice(1, 3), 16);
    const g = parseInt(full.slice(3, 5), 16);
    const b = parseInt(full.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function getPieceColor(type) {
    const t = getTheme();
    if (t && t.pieceColors && t.pieceColors[type]) return t.pieceColors[type];
    return Engine.COLORS[type] || '#00f0f0';
  }

  function drawGlossyBlock(ctx, x, y, size, color, options) {
    options = options || {};
    const gap = Math.max(1, size * 0.055);
    const bx = x + gap;
    const by = y + gap;
    const bw = size - gap * 2;
    const bh = size - gap * 2;
    const radius = Math.max(2, size * 0.16);

    ctx.save();
    if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
    if (options.glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = options.glow;
    }

    // Main diagonal gradient body
    const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    grad.addColorStop(0, shadeHex(color, 0.34));
    grad.addColorStop(0.45, color);
    grad.addColorStop(1, shadeHex(color, -0.36));
    roundedRectPath(ctx, bx, by, bw, bh, radius);
    ctx.fillStyle = grad;
    ctx.fill();

    // Clear shadow before crisp inner facets
    ctx.shadowBlur = 0;

    // Top specular glass highlight
    const hlH = Math.max(2, bh * 0.34);
    const hlGrad = ctx.createLinearGradient(bx, by, bx, by + hlH);
    hlGrad.addColorStop(0, 'rgba(255,255,255,0.46)');
    hlGrad.addColorStop(1, 'rgba(255,255,255,0.03)');
    roundedRectPath(ctx, bx + 1, by + 1, bw - 2, hlH, Math.max(1.5, radius - 1));
    ctx.fillStyle = hlGrad;
    ctx.fill();

    // Recessed luminous inner pane
    const inset = Math.max(2, size * 0.21);
    if (bw - inset * 2 > 3) {
      roundedRectPath(ctx, bx + inset, by + inset, bw - inset * 2, bh - inset * 2, Math.max(1, radius * 0.55));
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Outer hairline bevel
    roundedRectPath(ctx, bx + 0.5, by + 0.5, bw - 1, bh - 1, radius);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 0.75;
    ctx.stroke();

    ctx.restore();
  }

  // Main Board Renderer
  function renderBoard(snap, plan) {
    if (!boardCtx) return;
    const ctx = boardCtx;
    const t = getTheme();
    const cs = state.cellSize;
    const cols = Engine.COLS;
    const rows = Engine.ROWS;
    const w = cols * cs;
    const h = rows * cs;

    // Deep board background with soft internal vertical gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, shadeHex(t.boardBg, 0.04));
    bgGrad.addColorStop(1, shadeHex(t.boardBg, -0.25));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle column guide under active piece for soothing visual tracking
    if (snap.active && snap.status === 'playing') {
      let minX = cols, maxX = -1;
      for (let i = 0; i < snap.active.cells.length; i++) {
        const cx = snap.active.cells[i].x;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
      }
      if (maxX >= minX) {
        ctx.fillStyle = hexToRgba(t.accent, 0.032);
        ctx.fillRect(minX * cs, 0, (maxX - minX + 1) * cs, h);
      }
    }

    // Delicate grid lines
    ctx.strokeStyle = t.gridLine || 'rgba(120, 175, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < cols; c++) {
      const gx = c * cs + 0.5;
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
    }
    for (let r = 1; r < rows; r++) {
      const gy = r * cs + 0.5;
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
    }
    ctx.stroke();

    // Danger line subtle shimmer near top rows
    const occupiedHigh = snap.board[2].some(Boolean) || snap.board[3].some(Boolean);
    if (occupiedHigh) {
      const dangerAlpha = 0.14 + 0.12 * Math.sin(state.elapsedMs * 0.008);
      ctx.strokeStyle = 'rgba(248, 113, 113,' + dangerAlpha.toFixed(3) + ')';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 1.5);
      ctx.lineTo(w, 1.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Locked blocks
    for (let r = 0; r < rows; r++) {
      const row = snap.board[r];
      for (let c = 0; c < cols; c++) {
        const type = row[c];
        if (type) {
          drawGlossyBlock(ctx, c * cs, r * cs, cs, getPieceColor(type), { glow: cs * 0.22 });
        }
      }
    }

    // AI Target ghost indicator (shows planned landing cells)
    if (
      state.showTarget &&
      state.mode === 'ai' &&
      snap.status === 'playing' &&
      plan &&
      Array.isArray(plan.targetCells) &&
      plan.targetCells.length
    ) {
      const isPlannedTetris = plan.expectedClears >= 4;
      const targetColor = isPlannedTetris ? '#fde047' : t.accent;
      const pulse = 0.55 + 0.35 * Math.sin(state.elapsedMs * 0.0075);

      ctx.save();
      ctx.shadowColor = targetColor;
      ctx.shadowBlur = isPlannedTetris ? cs * 0.55 : cs * 0.3;
      for (let i = 0; i < plan.targetCells.length; i++) {
        const cell = plan.targetCells[i];
        if (cell.y < 0 || cell.y >= rows || cell.x < 0 || cell.x >= cols) continue;
        const pad = Math.max(1.5, cs * 0.09);
        const rx = cell.x * cs + pad;
        const ry = cell.y * cs + pad;
        const rw = cs - pad * 2;
        const rh = cs - pad * 2;

        roundedRectPath(ctx, rx, ry, rw, rh, Math.max(2, cs * 0.14));
        ctx.fillStyle = hexToRgba(targetColor, (isPlannedTetris ? 0.18 : 0.1) * pulse);
        ctx.fill();

        ctx.setLineDash([Math.max(3, cs * 0.18), Math.max(2, cs * 0.12)]);
        ctx.strokeStyle = hexToRgba(targetColor, (isPlannedTetris ? 0.92 : 0.68) * pulse);
        ctx.lineWidth = isPlannedTetris ? 1.8 : 1.3;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // Standard Ghost Piece (straight down landing shadow)
    if (snap.active && snap.ghostCells && snap.ghostCells.length) {
      const ghostColor = getPieceColor(snap.active.type);
      ctx.save();
      for (let i = 0; i < snap.ghostCells.length; i++) {
        const cell = snap.ghostCells[i];
        if (cell.y < 0 || cell.y >= rows) continue;
        const pad = Math.max(1.5, cs * 0.08);
        roundedRectPath(ctx, cell.x * cs + pad, cell.y * cs + pad, cs - pad * 2, cs - pad * 2, Math.max(2, cs * 0.14));
        ctx.fillStyle = hexToRgba(ghostColor, 0.08);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(ghostColor, 0.34);
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Active falling piece
    if (snap.active && snap.active.cells) {
      const color = getPieceColor(snap.active.type);
      for (let i = 0; i < snap.active.cells.length; i++) {
        const cell = snap.active.cells[i];
        if (cell.y < 0) continue;
        drawGlossyBlock(ctx, cell.x * cs, cell.y * cs, cs, color, { glow: cs * 0.44 });
      }
    }

    // Board FX overlay (drop trails, line-clear flashes, particles, floating callouts)
    boardFX.render(ctx, state.boardLayout);

    // Subtle top sheen vignette inside the glass well
    const innerShade = ctx.createLinearGradient(0, 0, 0, cs * 1.4);
    innerShade.addColorStop(0, 'rgba(255,255,255,0.05)');
    innerShade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = innerShade;
    ctx.fillRect(0, 0, w, cs * 1.4);
  }

  function drawMiniPiece(ctx, type, centerX, centerY, cellSize, alpha) {
    if (!type || !Engine.SHAPES[type]) return;
    const matrix = Engine.SHAPES[type];
    const coords = [];
    let minX = 99, maxX = -1, minY = 99, maxY = -1;
    for (let y = 0; y < matrix.length; y++) {
      for (let x = 0; x < matrix[y].length; x++) {
        if (matrix[y][x]) {
          coords.push({ x, y });
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const pw = (maxX - minX + 1) * cellSize;
    const ph = (maxY - minY + 1) * cellSize;
    const ox = centerX - pw / 2 - minX * cellSize;
    const oy = centerY - ph / 2 - minY * cellSize;
    const color = getPieceColor(type);

    for (let i = 0; i < coords.length; i++) {
      drawGlossyBlock(ctx, ox + coords[i].x * cellSize, oy + coords[i].y * cellSize, cellSize, color, {
        glow: cellSize * 0.25,
        alpha: alpha === undefined ? 1 : alpha
      });
    }
  }

  function renderHold(snap) {
    if (!holdCtx || !dom.holdCanvas) return;
    const rect = dom.holdCanvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    holdCtx.clearRect(0, 0, w, h);
    if (!snap.hold) return;
    const cs = Math.min(20, Math.floor(Math.min(w / 5.2, h / 3.4)));
    drawMiniPiece(holdCtx, snap.hold, w / 2, h / 2, cs, snap.canHold ? 1 : 0.36);
  }

  function renderNext(snap) {
    if (!nextCtx || !dom.nextCanvas) return;
    const rect = dom.nextCanvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    nextCtx.clearRect(0, 0, w, h);
    const list = snap.next || [];
    const slotH = h / 3;
    const cs = Math.min(18, Math.floor(Math.min(w / 5.2, slotH / 3.1)));
    for (let i = 0; i < list.length && i < 3; i++) {
      drawMiniPiece(nextCtx, list[i], w / 2, slotH * i + slotH / 2, i === 0 ? cs : cs * 0.9, i === 0 ? 1 : 0.85 - i * 0.14);
    }
  }

  function formatNum(n) {
    return Number(n || 0).toLocaleString('en-US');
  }

  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const key = hh + ':' + mm;
    if (key === state.lastClockMinute) return;
    state.lastClockMinute = key;
    dom.clockHour.textContent = hh;
    dom.clockMinute.textContent = mm;
    const dayName = WEEKDAYS[now.getDay()];
    const dayNum = String(now.getDate()).padStart(2, '0');
    const mon = MONTHS[now.getMonth()];
    dom.clockDate.textContent = dayName + ' ' + dayNum + ' ' + mon;
  }

  function updateStatusUI(snap) {
    document.body.dataset.status = snap.status;
    const speedLabel = state.speed.toUpperCase();
    let pillState = state.mode;
    let text = '';
    let sub = '';

    if (snap.status === 'paused') {
      pillState = 'paused';
      text = 'PAUSED';
    } else if (snap.status === 'gameover') {
      pillState = 'gameover';
      text = 'RUN COMPLETE';
      sub = Math.max(1, Math.ceil(state.gameoverTimerMs / 1000)) + 'S';
    } else if (state.mode === 'manual') {
      pillState = 'manual';
      text = 'MANUAL CONTROL';
      sub = 'A \u2192 AI';
    } else {
      pillState = 'ai';
      text = 'AI AUTO \u00B7 ' + speedLabel;
    }

    dom.statusPill.dataset.state = pillState;
    dom.statusText.textContent = text;
    dom.statusSub.textContent = sub;

    dom.aiStateTag.dataset.state = snap.status === 'paused' ? 'paused' : (state.mode === 'manual' ? 'manual' : 'ai');
    dom.aiStateTag.textContent = snap.status === 'paused' ? 'PAUSED' : (state.mode === 'manual' ? 'STANDBY' : 'ACTIVE');
  }

  function updateHud(snap, plan, force) {
    const evalCount = plan && typeof plan.evaluatedCount === 'number' ? plan.evaluatedCount : state.lastEvaluated;
    const evalScore = plan && typeof plan.score === 'number' ? plan.score : state.lastPlanScore;
    if (plan && typeof plan.evaluatedCount === 'number') state.lastEvaluated = plan.evaluatedCount;
    if (plan && typeof plan.score === 'number') state.lastPlanScore = plan.score;

    const totalLinesNow = state.completedLines + snap.lines;
    const totalTetrisesNow = state.completedTetrises + state.runTetrises;
    const key = [
      snap.score, state.bestScore, snap.level, snap.lines, snap.combo,
      state.runs, totalLinesNow, totalTetrisesNow, evalCount,
      evalScore !== null ? evalScore.toFixed(1) : '',
      plan ? plan.expectedClears : '',
      plan && plan.useHold ? 1 : 0,
      plan && Array.isArray(plan.actions) ? plan.actions.length : 0,
      state.mode, snap.status
    ].join('|');

    if (!force && key === state.lastHudKey) return;
    state.lastHudKey = key;

    const scoreStr = formatNum(snap.score);
    dom.scoreVal.textContent = scoreStr;
    dom.bestVal.textContent = formatNum(state.bestScore);
    dom.levelVal.textContent = String(snap.level);
    dom.linesVal.textContent = formatNum(snap.lines);

    dom.whisperScore.textContent = scoreStr;
    dom.whisperLevel.textContent = String(snap.level);
    dom.whisperRun.textContent = '#' + state.runs;

    dom.mScoreVal.textContent = scoreStr;
    dom.mLevelVal.textContent = String(snap.level);
    dom.mLinesVal.textContent = formatNum(snap.lines);
    dom.mRunVal.textContent = '#' + state.runs;
    dom.mAiVal.textContent = String(evalCount || 0);

    const hasCombo = snap.combo >= 1;
    dom.comboVal.textContent = hasCombo ? ('x' + (snap.combo + 1)) : '\u2014';
    dom.comboRow.classList.toggle('is-hot', hasCombo);

    const levelProgress = (snap.lines % 10) * 10;
    dom.levelBar.style.width = levelProgress + '%';

    dom.runTag.textContent = '#' + state.runs;
    dom.runsVal.textContent = formatNum(state.runs);
    dom.totalLinesVal.textContent = formatNum(totalLinesNow);
    dom.totalTetrisesVal.textContent = formatNum(totalTetrisesNow);

    // AI Telemetry
    dom.aiEvaluatedVal.textContent = formatNum(evalCount || 0);
    if (evalScore !== null && Number.isFinite(evalScore)) {
      const sign = evalScore > 0 ? '+' : '';
      dom.aiScoreVal.textContent = sign + evalScore.toFixed(1);
    } else {
      dom.aiScoreVal.textContent = '\u2014';
    }

    if (plan) {
      const clears = plan.expectedClears || 0;
      dom.aiTargetVal.textContent = clears >= 4 ? 'TETRIS' : (clears > 0 ? clears + 'L' : (plan.useHold ? 'HOLD' : 'STACK'));
      const meterPct = Math.max(12, Math.min(100, (evalCount || 0) * 1.4));
      dom.aiMeterBar.style.width = meterPct + '%';

      if (state.mode === 'ai' && snap.status === 'playing' && Array.isArray(plan.actions)) {
        const glyphs = plan.actions.slice(0, 7).map((a) => ACTION_GLYPHS[a] || a).join(' ');
        dom.aiQueueText.textContent = glyphs || 'locking\u2026';
      } else if (state.mode === 'manual') {
        dom.aiQueueText.textContent = 'user in control';
      } else {
        dom.aiQueueText.textContent = 'standing by';
      }
    } else {
      dom.aiTargetVal.textContent = '\u2014';
      dom.aiMeterBar.style.width = '0%';
      dom.aiQueueText.textContent = state.mode === 'manual' ? 'user in control' : 'scanning board\u2026';
    }

    const cfg = typeof bot.getConfig === 'function' ? bot.getConfig() : { lookahead: 2 };
    dom.aiDepthVal.textContent = (cfg.lookahead || 2) + '-PLY';
  }

  // Main Animation Loop
  function frame(now) {
    if (!state.lastFrameMs) state.lastFrameMs = now;
    const rawDt = now - state.lastFrameMs;
    state.lastFrameMs = now;
    const dtMs = Math.max(0, Math.min(100, rawDt));
    state.elapsedMs += dtMs;

    updateClock();

    // Update ambient backdrop continuously (serene gentle drift even while paused)
    backdrop.update(dtMs * (game.getSnapshot().status === 'paused' ? 0.35 : 1));
    if (bgCtx) backdrop.render(bgCtx);

    const snapBefore = game.getSnapshot();

    // Update screensaver auto-hide idle timer
    const canAutoHide = (
      (state.mode === 'ai' && snapBefore.status === 'playing') ||
      (state.isFullscreen && snapBefore.status !== 'gameover')
    );
    if (canAutoHide) {
      state.pointerIdleMs += dtMs;
      if (state.pointerIdleMs >= IDLE_HIDE_MS) {
        document.body.classList.add('screensaver-idle');
      }
    } else if (snapBefore.status === 'gameover' || snapBefore.status === 'paused') {
      document.body.classList.remove('screensaver-idle');
    }

    // Active simulation
    if (snapBefore.status === 'playing') {
      if (state.mode === 'ai') {
        const result = bot.step(game, dtMs);
        const tickEvents = game.tick(dtMs);
        const allEvents = (result && Array.isArray(result.events) ? result.events : []).concat(tickEvents || []);
        const snapAfter = game.getSnapshot();
        handleEngineEvents(allEvents, result ? result.action : null, snapBefore, snapAfter);
      } else {
        // Manual mode: tick gravity + monitor 12s inactivity handback
        const tickEvents = game.tick(dtMs);
        const snapAfter = game.getSnapshot();
        if (tickEvents && tickEvents.length) {
          handleEngineEvents(tickEvents, null, snapBefore, snapAfter);
        }
        if (snapAfter.status === 'playing') {
          state.manualIdleMs += dtMs;
          if (state.manualIdleMs >= MANUAL_HANDBACK_MS) {
            setMode('ai', { announce: 'AI RESUMED' });
          } else if (state.manualIdleMs >= MANUAL_WARN_MS) {
            const left = Math.max(1, Math.ceil((MANUAL_HANDBACK_MS - state.manualIdleMs) / 1000));
            dom.manualCountdown.textContent = '\u00B7 AI in ' + left + 's';
          } else {
            dom.manualCountdown.textContent = '';
          }
        }
      }
    } else if (snapBefore.status === 'gameover' && state.inGameoverCountdown) {
      state.gameoverTimerMs = Math.max(0, state.gameoverTimerMs - dtMs);
      const sec = Math.max(1, Math.ceil(state.gameoverTimerMs / 1000));
      dom.countdownText.textContent = 'Next run in ' + sec + '\u2026';
      dom.countdownBar.style.width = ((state.gameoverTimerMs / AUTO_RESTART_MS) * 100).toFixed(2) + '%';
      dom.statusSub.textContent = sec + 'S';
      if (state.gameoverTimerMs <= 0) {
        startNewRun({ incrementRun: true, cycleThemeOnRestart: true });
      }
    }

    // Update & render foreground
    boardFX.update(dtMs);
    const snap = game.getSnapshot();
    const plan = bot.getCurrentPlan();
    renderBoard(snap, plan);
    renderHold(snap);
    renderNext(snap);
    updateHud(snap, plan, false);

    requestAnimationFrame(frame);
  }

  // Wire Controls & Events
  function bindEvents() {
    window.addEventListener('resize', handleResize);
    document.addEventListener('fullscreenchange', syncFullscreenState);
    document.addEventListener('webkitfullscreenchange', syncFullscreenState);

    // Wake controls immediately on pointer motion / tap
    const wakeHandler = () => wakeControls();
    window.addEventListener('pointermove', wakeHandler, { passive: true });
    window.addEventListener('pointerdown', wakeHandler, { passive: true });
    window.addEventListener('touchstart', wakeHandler, { passive: true });

    // Double-click board for Fullscreen Screensaver
    dom.boardFrame.addEventListener('dblclick', (e) => {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      toggleFullscreen();
    });

    // Mode toggle
    dom.modeToggleBtn.addEventListener('click', toggleMode);

    // Speed segmented buttons
    [dom.speedZenBtn, dom.speedArcadeBtn, dom.speedTurboBtn].forEach((btn) => {
      btn.addEventListener('click', () => {
        wakeControls();
        setSpeed(btn.dataset.speed);
      });
    });

    // Theme cycle
    dom.themeBtn.addEventListener('click', cycleTheme);

    // Auto-Theme toggle
    dom.autoThemeBtn.addEventListener('click', () => {
      wakeControls();
      state.autoTheme = !state.autoTheme;
      dom.autoThemeBtn.classList.toggle('is-active', state.autoTheme);
      dom.autoThemeBtn.setAttribute('aria-pressed', String(state.autoTheme));
      savePrefs();
    });

    // AI Target ghost toggle
    dom.targetToggleBtn.addEventListener('click', () => {
      wakeControls();
      state.showTarget = !state.showTarget;
      dom.targetToggleBtn.classList.toggle('is-active', state.showTarget);
      dom.targetToggleBtn.setAttribute('aria-pressed', String(state.showTarget));
      savePrefs();
    });

    // Clock toggle
    dom.clockToggleBtn.addEventListener('click', () => {
      wakeControls();
      state.showClock = !state.showClock;
      document.body.classList.toggle('clock-hidden', !state.showClock);
      dom.clockToggleBtn.classList.toggle('is-active', state.showClock);
      dom.clockToggleBtn.setAttribute('aria-pressed', String(state.showClock));
      savePrefs();
    });

    // Sound toggle (muted by default)
    const toggleSound = () => {
      wakeControls();
      if (typeof audio.unlock === 'function') audio.unlock();
      if (typeof audio.toggleMute === 'function') audio.toggleMute();
      const muted = typeof audio.isMuted === 'function' ? audio.isMuted() : true;
      dom.soundToggleBtn.classList.toggle('is-active', !muted);
      dom.soundToggleBtn.setAttribute('aria-pressed', String(!muted));
      dom.soundBtnLabel.textContent = muted ? 'Sound' : 'Sound On';
    };
    dom.soundToggleBtn.addEventListener('click', toggleSound);

    // Pause / Restart / Fullscreen
    dom.pauseBtn.addEventListener('click', togglePause);
    dom.resumeBtn.addEventListener('click', togglePause);
    dom.restartBtn.addEventListener('click', () => {
      wakeControls();
      startNewRun({ incrementRun: true, cycleThemeOnRestart: false });
    });
    dom.pauseRestartBtn.addEventListener('click', () => {
      wakeControls();
      startNewRun({ incrementRun: true, cycleThemeOnRestart: false });
    });
    dom.playNowBtn.addEventListener('click', () => {
      wakeControls();
      startNewRun({ incrementRun: true, cycleThemeOnRestart: true });
    });
    dom.gameoverManualBtn.addEventListener('click', () => {
      wakeControls();
      setMode('manual', { announce: 'MANUAL MODE' });
      startNewRun({ incrementRun: true, cycleThemeOnRestart: true });
    });
    dom.fullscreenBtn.addEventListener('click', toggleFullscreen);

    // Touch controls for mobile Manual play
    if (dom.touchControls) {
      dom.touchControls.addEventListener('pointerdown', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
        if (!btn) return;
        e.preventDefault();
        executeManualAction(btn.dataset.action);
      });
    }

    // Keyboard shortcuts & seamless Manual takeover
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const code = e.code;

      if (code === 'KeyF') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (code === 'KeyP') {
        e.preventDefault();
        togglePause();
        return;
      }
      if (code === 'KeyR') {
        e.preventDefault();
        wakeControls();
        startNewRun({ incrementRun: true, cycleThemeOnRestart: false });
        return;
      }
      if (code === 'KeyM') {
        e.preventDefault();
        toggleSound();
        return;
      }
      if (code === 'KeyA') {
        e.preventDefault();
        toggleMode();
        return;
      }
      if (code === 'KeyT') {
        e.preventDefault();
        cycleTheme();
        return;
      }

      // Gameplay keys jump straight into Manual takeover when playing!
      const keyActionMap = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        KeyD: 'right',
        ArrowDown: 'softDrop',
        KeyS: 'softDrop',
        ArrowUp: 'rotCW',
        KeyW: 'rotCW',
        KeyX: 'rotCW',
        KeyZ: 'rotCCW',
        Space: 'hardDrop',
        KeyC: 'hold',
        ShiftLeft: 'hold',
        ShiftRight: 'hold'
      };
      const action = keyActionMap[code];
      if (action) {
        e.preventDefault();
        executeManualAction(action);
      }
    });
  }

  // Boot UI from saved prefs and auto-start immediately in AI Auto-Play!
  function init() {
    applyTheme(state.theme);
    setSpeed(state.speed);

    dom.autoThemeBtn.classList.toggle('is-active', state.autoTheme);
    dom.autoThemeBtn.setAttribute('aria-pressed', String(state.autoTheme));

    dom.targetToggleBtn.classList.toggle('is-active', state.showTarget);
    dom.targetToggleBtn.setAttribute('aria-pressed', String(state.showTarget));

    document.body.classList.toggle('clock-hidden', !state.showClock);
    dom.clockToggleBtn.classList.toggle('is-active', state.showClock);
    dom.clockToggleBtn.setAttribute('aria-pressed', String(state.showClock));

    dom.soundToggleBtn.classList.remove('is-active');
    dom.soundToggleBtn.setAttribute('aria-pressed', 'false');
    dom.soundBtnLabel.textContent = 'Sound';

    setMode('ai');
    bindEvents();
    handleResize();
    updateClock();

    // Auto-start immediately in AI Auto-Play mode on load
    game.start();
    backdrop.pulse(0.6);
    updateStatusUI(game.getSnapshot());
    updateHud(game.getSnapshot(), null, true);

    requestAnimationFrame(frame);
  }

  init();
}());
