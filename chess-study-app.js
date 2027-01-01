/* Grandmaster Chess Study & Screensaver — 100% Offline Classic Script */
(function () {
  'use strict';

  var STORAGE_KEY = 'gm_chess_study_v1';
  var SPEEDS = { zen: 4500, study: 2600, blitz: 1100 };
  var SLIDE_MS = { zen: 420, study: 340, blitz: 180 };
  var RECAP_SECONDS = 5;
  var IDLE_HIDE_MS = 3000;
  var FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  var BD_KEYS = ['material', 'pieceActivity', 'centerControl', 'kingSafety', 'pawnStructure'];

  /* -------------------------------------------------------------------------
   * Crisp Custom Inline SVG Staunton Chess Pieces (zero external assets/xmlns)
   * ----------------------------------------------------------------------- */
  var PIECE_INNER = {
    wp: '<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#fffdf6" stroke="#1f1a15" stroke-width="1.65" stroke-linecap="round"/>',
    wr: '<g fill="#fffdf6" stroke="#1f1a15" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" stroke-linecap="butt"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none" stroke-linejoin="miter"/></g>',
    wn: '<g fill="none" fill-rule="evenodd" stroke="#1f1a15" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#fffdf6"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="#fffdf6"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill="#1f1a15"/><path d="M14.933 15.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="#1f1a15"/></g>',
    wb: '<g fill="none" fill-rule="evenodd" stroke="#1f1a15" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><g fill="#fffdf6" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke-linejoin="miter"/></g>',
    wq: '<g fill="#fffdf6" fill-rule="evenodd" stroke="#1f1a15" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM24.5 7.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/></g>',
    wk: '<g fill="none" fill-rule="evenodd" stroke="#1f1a15" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#fffdf6" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#fffdf6"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g>',

    bp: '<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#1e1b18" stroke="#110e0b" stroke-width="1.5" stroke-linecap="round"/><path d="M17.5 37h10" stroke="#e8dfd0" stroke-opacity="0.32" stroke-width="1.2" stroke-linecap="round"/>',
    br: '<g fill="#1e1b18" fill-rule="evenodd" stroke="#110e0b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z" stroke-linecap="butt"/><path d="M14 29.5v-13h17v13H14z" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z" stroke-linecap="butt"/><path d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" fill="none" stroke="#ece2d2" stroke-opacity="0.72" stroke-width="1.05" stroke-linejoin="miter"/></g>',
    bn: '<g fill="none" fill-rule="evenodd" stroke="#110e0b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#1e1b18"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="#1e1b18"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill="#ece2d2" stroke="#ece2d2"/><path d="M14.933 15.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="#ece2d2" stroke="#ece2d2"/><path d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z" fill="#ece2d2" fill-opacity="0.72" stroke="none"/></g>',
    bb: '<g fill="none" fill-rule="evenodd" stroke="#110e0b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g fill="#1e1b18" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke="#ece2d2" stroke-opacity="0.82" stroke-width="1.15" stroke-linejoin="miter"/></g>',
    bq: '<g fill="#1e1b18" fill-rule="evenodd" stroke="#110e0b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g stroke="none"><circle cx="6" cy="12" r="2.75" fill="#1e1b18"/><circle cx="14" cy="9" r="2.75" fill="#1e1b18"/><circle cx="22.5" cy="8" r="2.75" fill="#1e1b18"/><circle cx="31" cy="9" r="2.75" fill="#1e1b18"/><circle cx="39" cy="12" r="2.75" fill="#1e1b18"/></g><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/><path d="M11 38.5a35 35 1 0 0 23 0" fill="none" stroke-linecap="butt"/><path d="M11 29a35 35 1 0 1 23 0M12.5 31.5h20M11.5 34.5a35 35 1 0 0 22 0M10.5 37.5a35 35 1 0 0 24 0" fill="none" stroke="#ece2d2" stroke-opacity="0.72" stroke-width="1.05"/></g>',
    bk: '<g fill="none" fill-rule="evenodd" stroke="#110e0b" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#1e1b18" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#1e1b18"/><path d="M20 8h5" stroke-linejoin="miter"/><path d="M32 29.5s8.5-4 6.03-9.65C34.15 14 25 18 22.5 24.5l.01 2.1-.01-2.1C20 18 9.906 14 6.997 19.85c-2.497 5.65 4.853 9 4.853 9M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="#ece2d2" stroke-opacity="0.78" stroke-width="1.1"/></g>'
  };

  function pieceSvg(color, type) {
    var key = (color || 'w') + String(type || 'p').toLowerCase();
    var body = PIECE_INNER[key] || '';
    return '<svg viewBox="0 0 45 45" aria-hidden="true">' + body + '</svg>';
  }

  /* -------------------------------------------------------------------------
   * Safe localStorage helpers
   * ----------------------------------------------------------------------- */
  var DEFAULT_PREFS = {
    theme: 'walnut',
    speed: 'study',
    muted: true,
    quizMode: false,
    quizScore: 0,
    quizStreak: 0,
    quizBestStreak: 0,
    quizSolved: {}
  };

  function loadPrefs() {
    var out = Object.assign({}, DEFAULT_PREFS);
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (['walnut', 'emerald', 'slate', 'obsidian'].indexOf(parsed.theme) >= 0) out.theme = parsed.theme;
          if (SPEEDS[parsed.speed]) out.speed = parsed.speed;
          if (typeof parsed.muted === 'boolean') out.muted = parsed.muted;
          if (typeof parsed.quizMode === 'boolean') out.quizMode = parsed.quizMode;
          if (typeof parsed.quizScore === 'number' && isFinite(parsed.quizScore)) out.quizScore = parsed.quizScore;
          if (typeof parsed.quizStreak === 'number' && isFinite(parsed.quizStreak)) out.quizStreak = parsed.quizStreak;
          if (typeof parsed.quizBestStreak === 'number' && isFinite(parsed.quizBestStreak)) out.quizBestStreak = parsed.quizBestStreak;
          if (parsed.quizSolved && typeof parsed.quizSolved === 'object') out.quizSolved = parsed.quizSolved;
        }
      }
    } catch (_) { /* ignore storage errors under strict file:// */ }
    return out;
  }

  function savePrefs() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        theme: state.theme,
        speed: state.speed,
        muted: state.muted,
        quizMode: state.quizMode,
        quizScore: state.quizScore,
        quizStreak: state.quizStreak,
        quizBestStreak: state.quizBestStreak,
        quizSolved: state.quizSolved
      }));
    } catch (_) { /* ignore */ }
  }

  /* -------------------------------------------------------------------------
   * Procedural Web Audio Wooden Piece SFX (muted by default)
   * ----------------------------------------------------------------------- */
  var audioCtx = null;
  function getAudioCtx() {
    if (state.muted) return null;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function woodTap(ctx, offset, freqStart, freqEnd, gainPeak, duration, noiseGain) {
    var t = ctx.currentTime + (offset || 0);
    // Warm wooden body knock
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);

    // Filtered short noise clack
    if (noiseGain > 0) {
      var len = Math.floor(ctx.sampleRate * 0.032);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.24));
      }
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, t);
      filter.Q.setValueAtTime(1.8, t);
      var ng = ctx.createGain();
      ng.gain.setValueAtTime(noiseGain, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(ctx.destination);
      src.start(t);
    }
  }

  function chimeTone(ctx, offset, freq, gainPeak, duration) {
    var t = ctx.currentTime + (offset || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  var SoundFX = {
    move: function () {
      var ctx = getAudioCtx();
      if (!ctx) return;
      woodTap(ctx, 0, 260, 110, 0.14, 0.065, 0.09);
    },
    capture: function () {
      var ctx = getAudioCtx();
      if (!ctx) return;
      woodTap(ctx, 0, 195, 72, 0.21, 0.095, 0.15);
      woodTap(ctx, 0.03, 340, 130, 0.08, 0.05, 0.07);
    },
    castle: function () {
      var ctx = getAudioCtx();
      if (!ctx) return;
      woodTap(ctx, 0, 250, 105, 0.13, 0.065, 0.08);
      woodTap(ctx, 0.095, 290, 120, 0.14, 0.065, 0.08);
    },
    check: function () {
      var ctx = getAudioCtx();
      if (!ctx) return;
      woodTap(ctx, 0, 270, 110, 0.13, 0.06, 0.08);
      chimeTone(ctx, 0.025, 660, 0.065, 0.34);
    },
    mate: function () {
      var ctx = getAudioCtx();
      if (!ctx) return;
      woodTap(ctx, 0, 210, 78, 0.2, 0.09, 0.12);
      chimeTone(ctx, 0.04, 523.25, 0.08, 0.55);
      chimeTone(ctx, 0.12, 659.25, 0.07, 0.6);
      chimeTone(ctx, 0.22, 783.99, 0.075, 0.72);
    },
    solved: function () {
      var ctx = getAudioCtx();
      if (!ctx) return;
      chimeTone(ctx, 0, 587.33, 0.08, 0.32);
      chimeTone(ctx, 0.09, 880, 0.09, 0.5);
    },
    wrong: function () {
      var ctx = getAudioCtx();
      if (!ctx) return;
      woodTap(ctx, 0, 140, 62, 0.16, 0.11, 0.06);
    },
    forMove: function (mv) {
      if (!mv) return;
      if (mv.isCheckmate) return this.mate();
      if (mv.inCheck) return this.check();
      var flags = mv.flags || '';
      if (flags.indexOf('k') >= 0 || flags.indexOf('q') >= 0 || mv.san === 'O-O' || mv.san === 'O-O-O') return this.castle();
      if (mv.captured || flags.indexOf('c') >= 0 || flags.indexOf('e') >= 0) return this.capture();
      this.move();
    }
  };

  /* -------------------------------------------------------------------------
   * DOM Cache
   * ----------------------------------------------------------------------- */
  function $(id) { return document.getElementById(id); }

  var DOM = {
    body: document.body,
    clockOverlay: $('clockOverlay'),
    clockHour: $('clockHour'),
    clockMinute: $('clockMinute'),
    clockDate: $('clockDate'),
    toastBanner: $('toastBanner'),
    toastText: $('toastText'),
    errorOverlay: $('errorOverlay'),
    errorTitle: $('errorTitle'),
    errorMessage: $('errorMessage'),

    statusPill: $('statusPill'),
    statusText: $('statusText'),
    btnLibrary: $('btnLibrary'),
    libraryCountLabel: $('libraryCountLabel'),
    btnQuizToggle: $('btnQuizToggle'),
    quizToggleLabel: $('quizToggleLabel'),
    quizHudBadge: $('quizHudBadge'),
    quizHudScore: $('quizHudScore'),
    quizHudStreak: $('quizHudStreak'),
    themeSelect: $('themeSelect'),
    btnMute: $('btnMute'),
    muteIcon: $('muteIcon'),
    muteLabel: $('muteLabel'),
    btnScreensaver: $('btnScreensaver'),

    playerTopBar: $('playerTopBar'),
    playerTopColor: $('playerTopColor'),
    playerTopName: $('playerTopName'),
    playerTopCap: $('playerTopCap'),
    playerTopMaterial: $('playerTopMaterial'),
    playerBottomBar: $('playerBottomBar'),
    playerBottomColor: $('playerBottomColor'),
    playerBottomName: $('playerBottomName'),
    playerBottomCap: $('playerBottomCap'),
    playerBottomMaterial: $('playerBottomMaterial'),

    evalBar: $('evalBar'),
    evalFill: $('evalFill'),
    evalScore: $('evalScore'),
    boardFrame: $('boardFrame'),
    boardEl: $('boardEl'),
    squaresLayer: $('squaresLayer'),
    coordsLayer: $('coordsLayer'),
    piecesLayer: $('piecesLayer'),
    overlaySvg: $('overlaySvg'),

    promotionPopover: $('promotionPopover'),
    btnPromoCancel: $('btnPromoCancel'),

    recapOverlay: $('recapOverlay'),
    recapResult: $('recapResult'),
    recapReason: $('recapReason'),
    recapTitle: $('recapTitle'),
    recapSubtitle: $('recapSubtitle'),
    recapSummary: $('recapSummary'),
    recapProgressFill: $('recapProgressFill'),
    recapCountdownText: $('recapCountdownText'),
    btnRecapReplay: $('btnRecapReplay'),
    btnRecapStay: $('btnRecapStay'),
    btnRecapNext: $('btnRecapNext'),

    ssCapGame: $('ssCapGame'),
    ssCapMove: $('ssCapMove'),
    ssCapBadge: $('ssCapBadge'),
    ssCapText: $('ssCapText'),

    modeBanner: $('modeBanner'),
    gameKindBadge: $('gameKindBadge'),
    gameEco: $('gameEco'),
    gameResult: $('gameResult'),
    gameTitle: $('gameTitle'),
    gamePlayers: $('gamePlayers'),
    gameMetaLine: $('gameMetaLine'),
    gameOpening: $('gameOpening'),
    gameSummary: $('gameSummary'),
    gameMotifs: $('gameMotifs'),

    quizCard: $('quizCard'),
    quizStatusBadge: $('quizStatusBadge'),
    quizPrompt: $('quizPrompt'),
    quizHint1Box: $('quizHint1Box'),
    quizHint1Text: $('quizHint1Text'),
    quizHint2Box: $('quizHint2Box'),
    quizHint2Text: $('quizHint2Text'),
    quizFeedbackBox: $('quizFeedbackBox'),
    quizFeedbackVerdict: $('quizFeedbackVerdict'),
    quizFeedbackText: $('quizFeedbackText'),
    btnQuizHint1: $('btnQuizHint1'),
    btnQuizHint2: $('btnQuizHint2'),
    btnQuizReveal: $('btnQuizReveal'),
    btnQuizRetry: $('btnQuizRetry'),
    btnQuizContinue: $('btnQuizContinue'),

    sandboxCard: $('sandboxCard'),
    sandboxHeaderTitle: $('sandboxHeaderTitle'),
    sandboxVerdictBadge: $('sandboxVerdictBadge'),
    sandboxSwing: $('sandboxSwing'),
    sandboxEvalAfter: $('sandboxEvalAfter'),
    sandboxEngineState: $('sandboxEngineState'),
    sandboxExplanation: $('sandboxExplanation'),
    sandboxBestWrap: $('sandboxBestWrap'),
    sandboxBestSan: $('sandboxBestSan'),
    sandboxBestPv: $('sandboxBestPv'),
    btnSandboxUndo: $('btnSandboxUndo'),
    btnPlayVsEngine: $('btnPlayVsEngine'),
    btnReturnMaster: $('btnReturnMaster'),

    noteMoveLabel: $('noteMoveLabel'),
    noteBadge: $('noteBadge'),
    noteText: $('noteText'),
    noteMotifs: $('noteMotifs'),
    evalSummaryText: $('evalSummaryText'),

    moveListCount: $('moveListCount'),
    moveListScroll: $('moveListScroll'),
    moveListEl: $('moveListEl'),

    plyProgressFill: $('plyProgressFill'),
    btnFirst: $('btnFirst'),
    btnPrev: $('btnPrev'),
    btnPlayPause: $('btnPlayPause'),
    playPauseIcon: $('playPauseIcon'),
    btnNext: $('btnNext'),
    btnLast: $('btnLast'),
    btnFlip: $('btnFlip'),
    btnNextGame: $('btnNextGame'),
    btnRandomGame: $('btnRandomGame'),
    speedZen: $('speedZen'),
    speedStudy: $('speedStudy'),
    speedBlitz: $('speedBlitz'),
    plyCounter: $('plyCounter'),

    libraryDrawer: $('libraryDrawer'),
    libraryBackdrop: $('libraryBackdrop'),
    btnCloseLibrary: $('btnCloseLibrary'),
    libSearchInput: $('libSearchInput'),
    libCatAll: $('libCatAll'),
    libCatLegendary: $('libCatLegendary'),
    libCatPositional: $('libCatPositional'),
    libLegendSelect: $('libLegendSelect'),
    libMotifSelect: $('libMotifSelect'),
    libResultCount: $('libResultCount'),
    libList: $('libList')
  };

  /* -------------------------------------------------------------------------
   * Application State
   * ----------------------------------------------------------------------- */
  var prefs = loadPrefs();
  var Engine = window.ChessEngine;
  var Library = window.ChessLibrary;

  var state = {
    theme: prefs.theme,
    speed: prefs.speed,
    muted: prefs.muted,
    quizMode: prefs.quizMode,
    quizScore: prefs.quizScore,
    quizStreak: prefs.quizStreak,
    quizBestStreak: prefs.quizBestStreak,
    quizSolved: prefs.quizSolved,

    allItems: [],
    filteredItems: [],
    filter: { category: 'all', legend: '', motif: '', query: '' },

    currentItem: null,
    frames: [],
    currentPly: 0,
    flipped: false,
    playing: true,
    screensaver: false,
    idle: false,

    selectedSq: null,
    legalFromSelected: [],
    pendingPromo: null,

    // Sandbox
    sandboxActive: false,
    sandboxOriginPly: 0,
    sandboxPos: null,
    sandboxHistory: [], // [{ posBefore, move, masterSan, analysis }]
    sandboxAnalysis: null,
    sandboxArrows: [],
    vsEngineActive: false,
    engineThinking: false,
    analysisToken: 0,

    // Quiz
    activePuzzle: null, // puzzle object when paused at turning point
    quizHintsUsed: 0,
    quizResolvedForGame: {}, // keyed by puzzle.ply
    quizState: 'idle', // 'idle' | 'asking' | 'wrong' | 'solved' | 'revealed'
    quizHintSquares: [],
    quizArrows: [],

    // Timers
    playTimer: null,
    recapTimer: null,
    recapRemaining: 0,
    idleTimer: null,
    toastTimer: null
  };

  var squareEls = {};
  var pieceNodes = [];
  var nextPieceId = 1;
  var dragState = null;
  var moveBtnMap = {};

  /* -------------------------------------------------------------------------
   * Utility Helpers
   * ----------------------------------------------------------------------- */
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function sqToRC(sq) {
    if (!sq || sq.length < 2) return null;
    var c = FILES.indexOf(sq[0]);
    var r = 8 - parseInt(sq[1], 10);
    if (c < 0 || r < 0 || r > 7 || isNaN(r)) return null;
    return { r: r, c: c };
  }

  function rcToSq(r, c) {
    if (r < 0 || r > 7 || c < 0 || c > 7) return null;
    return FILES[c] + (8 - r);
  }

  function displayRC(r, c) {
    return state.flipped ? { r: 7 - r, c: 7 - c } : { r: r, c: c };
  }

  function normalizeSan(san) {
    return String(san || '').trim().replace(/[+#!?]+$/g, '').replace(/0/g, 'O');
  }

  function formatPawn(cp) {
    var val = (Number(cp) || 0) / 100;
    if (Math.abs(val) < 0.05) return '0.0';
    return (val > 0 ? '+' : '') + val.toFixed(1);
  }

  function formatEvalLabel(pos, cp) {
    if (pos && pos.isCheckmate && pos.isCheckmate()) {
      return pos.turn() === 'w' ? '-M' : '+M';
    }
    if (pos && pos.isStalemate && pos.isStalemate()) return '0.0';
    return formatPawn(cp);
  }

  function frameMoveObj(frame) {
    if (!frame || !frame.move) return null;
    return typeof frame.move === 'object' ? frame.move : null;
  }

  function frameMoveSan(frame) {
    if (!frame || !frame.move) return '';
    return typeof frame.move === 'string' ? frame.move : (frame.move.san || '');
  }

  function moveLabelForPly(ply, san) {
    if (ply <= 0) return 'Starting Position';
    var num = Math.ceil(ply / 2);
    var isWhite = (ply % 2 === 1);
    return num + (isWhite ? '. ' : '... ') + san;
  }

  function showToast(msg, ms) {
    DOM.toastText.textContent = msg;
    DOM.toastBanner.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      DOM.toastBanner.hidden = true;
    }, ms || 2200);
  }

  /* -------------------------------------------------------------------------
   * Clock
   * ----------------------------------------------------------------------- */
  function updateClock() {
    var d = new Date();
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    var months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    DOM.clockHour.textContent = hh;
    DOM.clockMinute.textContent = mm;
    DOM.clockDate.textContent = days[d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + ' ' + months[d.getMonth()];
  }

  /* -------------------------------------------------------------------------
   * Board Grid & Coordinates Setup
   * ----------------------------------------------------------------------- */
  function buildSquares() {
    var frag = document.createDocumentFragment();
    squareEls = {};
    for (var dr = 0; dr < 8; dr++) {
      for (var dc = 0; dc < 8; dc++) {
        var r = state.flipped ? 7 - dr : dr;
        var c = state.flipped ? 7 - dc : dc;
        var sq = rcToSq(r, c);
        var div = document.createElement('div');
        div.className = 'sq ' + (((r + c) % 2 === 0) ? 'light' : 'dark');
        div.dataset.sq = sq;
        div.setAttribute('role', 'gridcell');
        div.setAttribute('aria-label', sq);
        var mark = document.createElement('span');
        mark.className = 'legal-mark';
        div.appendChild(mark);
        squareEls[sq] = div;
        frag.appendChild(div);
      }
    }
    DOM.squaresLayer.innerHTML = '';
    DOM.squaresLayer.appendChild(frag);
    buildCoords();
  }

  function buildCoords() {
    var frag = document.createDocumentFragment();
    for (var i = 0; i < 8; i++) {
      var r = state.flipped ? 7 - i : i;
      var rankLbl = document.createElement('span');
      var isLightR = (r + (state.flipped ? 7 : 0)) % 2 === 0;
      rankLbl.className = 'coord coord-rank ' + (isLightR ? 'coord-light' : 'coord-dark');
      rankLbl.style.left = '0%';
      rankLbl.style.top = (i * 12.5) + '%';
      rankLbl.textContent = String(8 - r);
      frag.appendChild(rankLbl);

      var c = state.flipped ? 7 - i : i;
      var fileLbl = document.createElement('span');
      var isLightF = ((state.flipped ? 0 : 7) + c) % 2 === 0;
      fileLbl.className = 'coord coord-file ' + (isLightF ? 'coord-light' : 'coord-dark');
      fileLbl.style.left = ((i + 1) * 12.5) + '%';
      fileLbl.style.top = '100%';
      fileLbl.textContent = FILES[c];
      frag.appendChild(fileLbl);
    }
    DOM.coordsLayer.innerHTML = '';
    DOM.coordsLayer.appendChild(frag);
  }

  function setPieceTransform(node, r, c, instant) {
    var drc = displayRC(r, c);
    if (instant) node.el.classList.add('no-anim');
    else node.el.classList.remove('no-anim');
    node.el.style.transform = 'translate3d(' + (drc.c * 100) + '%, ' + (drc.r * 100) + '%, 0)';
    if (instant) {
      // Force reflow so subsequent transitions animate cleanly
      void node.el.offsetWidth;
      node.el.classList.remove('no-anim');
    }
  }

  function createPieceNode(color, type, r, c, instant) {
    var el = document.createElement('div');
    el.className = 'piece' + (instant ? ' no-anim' : '');
    el.innerHTML = pieceSvg(color, type);
    var node = { id: nextPieceId++, el: el, color: color, type: type, r: r, c: c, sq: rcToSq(r, c) };
    DOM.piecesLayer.appendChild(el);
    setPieceTransform(node, r, c, true);
    return node;
  }

  function retireNode(node) {
    node.el.classList.add('capturing');
    setTimeout(function () {
      if (node.el && node.el.parentNode) node.el.parentNode.removeChild(node.el);
    }, 220);
  }

  function syncPieces(pos, lastMove, opts) {
    var animate = !opts || opts.animate !== false;
    var hardReset = opts && opts.hardReset;
    var dur = (opts && opts.durationMs) || SLIDE_MS[state.speed] || 300;
    document.documentElement.style.setProperty('--slide-ms', dur + 'ms');

    var grid = pos.board();
    var targets = [];
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var cell = grid[r][c];
        if (cell) {
          targets.push({
            color: cell.color,
            type: String(cell.type).toLowerCase(),
            r: r,
            c: c,
            sq: rcToSq(r, c)
          });
        }
      }
    }

    if (hardReset || pieceNodes.length === 0) {
      DOM.piecesLayer.innerHTML = '';
      pieceNodes = targets.map(function (t) {
        return createPieceNode(t.color, t.type, t.r, t.c, true);
      });
      return;
    }

    var usedNode = {};
    var usedTarget = {};
    var assignments = [];

    // 1. Exact square/color/type matches
    for (var ti = 0; ti < targets.length; ti++) {
      var tg = targets[ti];
      for (var ni = 0; ni < pieceNodes.length; ni++) {
        if (usedNode[ni]) continue;
        var pn = pieceNodes[ni];
        if (pn.sq === tg.sq && pn.color === tg.color && pn.type === tg.type) {
          usedNode[ni] = true;
          usedTarget[ti] = true;
          assignments.push({ node: pn, target: tg });
          break;
        }
      }
    }

    // 2. Explicit lastMove tracking for exact slide (including promotion & castling)
    if (lastMove && lastMove.from && lastMove.to) {
      var moveToIdx = -1;
      for (var a = 0; a < targets.length; a++) {
        if (!usedTarget[a] && targets[a].sq === lastMove.to) { moveToIdx = a; break; }
      }
      var moveFromNodeIdx = -1;
      for (var b = 0; b < pieceNodes.length; b++) {
        if (!usedNode[b] && pieceNodes[b].sq === lastMove.from) { moveFromNodeIdx = b; break; }
      }
      if (moveToIdx >= 0 && moveFromNodeIdx >= 0) {
        usedNode[moveFromNodeIdx] = true;
        usedTarget[moveToIdx] = true;
        assignments.push({ node: pieceNodes[moveFromNodeIdx], target: targets[moveToIdx] });
      }
    }

    // 3. Nearest same-(color,type) pairing (castling rook, jumps, undo)
    for (var ti2 = 0; ti2 < targets.length; ti2++) {
      if (usedTarget[ti2]) continue;
      var tg2 = targets[ti2];
      var bestIdx = -1;
      var bestDist = 999;
      for (var ni2 = 0; ni2 < pieceNodes.length; ni2++) {
        if (usedNode[ni2]) continue;
        var pn2 = pieceNodes[ni2];
        if (pn2.color === tg2.color && pn2.type === tg2.type) {
          var dist = Math.abs(pn2.r - tg2.r) + Math.abs(pn2.c - tg2.c);
          if (dist < bestDist) { bestDist = dist; bestIdx = ni2; }
        }
      }
      if (bestIdx >= 0) {
        usedNode[bestIdx] = true;
        usedTarget[ti2] = true;
        assignments.push({ node: pieceNodes[bestIdx], target: tg2 });
      }
    }

    // Apply matched updates
    var nextList = [];
    for (var k = 0; k < assignments.length; k++) {
      var item = assignments[k];
      var nd = item.node;
      var tObj = item.target;
      if (nd.type !== tObj.type || nd.color !== tObj.color) {
        nd.type = tObj.type;
        nd.color = tObj.color;
        nd.el.innerHTML = pieceSvg(nd.color, nd.type);
      }
      nd.r = tObj.r;
      nd.c = tObj.c;
      nd.sq = tObj.sq;
      setPieceTransform(nd, nd.r, nd.c, !animate);
      nextList.push(nd);
    }

    // Retire removed/captured pieces
    for (var rIdx = 0; rIdx < pieceNodes.length; rIdx++) {
      if (!usedNode[rIdx]) retireNode(pieceNodes[rIdx]);
    }

    // Spawn any newly appearing pieces (e.g., after undo capture)
    for (var tIdx = 0; tIdx < targets.length; tIdx++) {
      if (!usedTarget[tIdx]) {
        var nt = targets[tIdx];
        nextList.push(createPieceNode(nt.color, nt.type, nt.r, nt.c, true));
      }
    }

    pieceNodes = nextList;
  }

  function findKingSquare(pos, color) {
    var g = pos.board();
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        if (g[r][c] && g[r][c].color === color && g[r][c].type === 'k') {
          return rcToSq(r, c);
        }
      }
    }
    return null;
  }

  /* -------------------------------------------------------------------------
   * Active Position & Note Lookup
   * ----------------------------------------------------------------------- */
  function getActivePosition() {
    if (state.sandboxActive && state.sandboxPos) return state.sandboxPos;
    var f = state.frames[state.currentPly];
    if (!f) return Engine.createPosition();
    return Engine.createPosition(f.fen);
  }

  function getActiveLastMove() {
    if (state.sandboxActive) {
      var last = state.sandboxHistory[state.sandboxHistory.length - 1];
      return last ? last.move : null;
    }
    return frameMoveObj(state.frames[state.currentPly]);
  }

  function getNoteForPly(ply) {
    if (!state.currentItem || !state.currentItem.notes || ply <= 0) return null;
    return state.currentItem.notes[String(ply)] || state.currentItem.notes[ply] || null;
  }

  function getPuzzleForNextPly(ply) {
    if (!state.currentItem || !Array.isArray(state.currentItem.puzzles)) return null;
    var targetPly = ply + 1;
    for (var i = 0; i < state.currentItem.puzzles.length; i++) {
      if (state.currentItem.puzzles[i].ply === targetPly) return state.currentItem.puzzles[i];
    }
    return null;
  }

  /* -------------------------------------------------------------------------
   * SVG Annotation Arrows
   * ----------------------------------------------------------------------- */
  function renderArrows(arrows) {
    if (!arrows || !arrows.length) {
      DOM.overlaySvg.innerHTML = '';
      return;
    }
    var palette = {
      green: '#22c55e',
      amber: '#f59e0b',
      blue: '#38bdf8'
    };
    var defs = '<defs>';
    var usedColors = {};
    var body = '';

    for (var i = 0; i < arrows.length; i++) {
      var a = arrows[i];
      var from = sqToRC(a.from);
      var to = sqToRC(a.to);
      if (!from || !to || (from.r === to.r && from.c === to.c)) continue;
      var cname = palette[a.color] ? a.color : 'green';
      var col = palette[cname];
      if (!usedColors[cname]) {
        usedColors[cname] = true;
        defs += '<marker id="arr-' + cname + '" markerWidth="34" markerHeight="34" refX="14" refY="17" markerUnits="userSpaceOnUse" orient="auto">' +
          '<polygon points="0 3, 30 17, 0 31" fill="' + col + '" fill-opacity="0.92"/></marker>';
      }
      var fd = displayRC(from.r, from.c);
      var td = displayRC(to.r, to.c);
      var x1 = fd.c * 100 + 50;
      var y1 = fd.r * 100 + 50;
      var x2 = td.c * 100 + 50;
      var y2 = td.r * 100 + 50;
      var dx = x2 - x1;
      var dy = y2 - y1;
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len < 1) continue;
      // Shorten start and end slightly so arrowheads rest cleanly on target squares
      var ux = dx / len;
      var uy = dy / len;
      var sx = x1 + ux * 18;
      var sy = y1 + uy * 18;
      var ex = x2 - ux * 20;
      var ey = y2 - uy * 20;
      body += '<line x1="' + sx.toFixed(1) + '" y1="' + sy.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) +
        '" stroke="' + col + '" stroke-width="14" stroke-linecap="round" stroke-opacity="0.78" marker-end="url(#arr-' + cname + ')"/>';
    }
    defs += '</defs>';
    DOM.overlaySvg.innerHTML = defs + body;
  }

  /* -------------------------------------------------------------------------
   * Render Everything
   * ----------------------------------------------------------------------- */
  function updateSquareHighlights(pos, lastMove, note) {
    var keys = Object.keys(squareEls);
    for (var i = 0; i < keys.length; i++) {
      var sq = keys[i];
      squareEls[sq].className = 'sq ' + (((sqToRC(sq).r + sqToRC(sq).c) % 2 === 0) ? 'light' : 'dark');
    }

    if (lastMove) {
      if (lastMove.from && squareEls[lastMove.from]) squareEls[lastMove.from].classList.add('last-move');
      if (lastMove.to && squareEls[lastMove.to]) squareEls[lastMove.to].classList.add('last-move');
    }

    if (pos.inCheck && pos.inCheck()) {
      var kSq = findKingSquare(pos, pos.turn());
      if (kSq && squareEls[kSq]) squareEls[kSq].classList.add('in-check');
    }

    // Coaching square highlights (hidden during active unresolved quiz!)
    var suppressCoach = (state.quizState === 'asking' || state.quizState === 'wrong');
    if (!state.sandboxActive && !suppressCoach && note && Array.isArray(note.highlights)) {
      for (var h = 0; h < note.highlights.length; h++) {
        var hsq = note.highlights[h];
        if (squareEls[hsq]) squareEls[hsq].classList.add('hl-amber');
      }
    }

    if (state.quizHintSquares && state.quizHintSquares.length) {
      for (var qh = 0; qh < state.quizHintSquares.length; qh++) {
        if (squareEls[state.quizHintSquares[qh]]) squareEls[state.quizHintSquares[qh]].classList.add('hl-hint');
      }
    }

    if (state.selectedSq && squareEls[state.selectedSq]) {
      squareEls[state.selectedSq].classList.add('selected');
    }

    for (var m = 0; m < state.legalFromSelected.length; m++) {
      var lm = state.legalFromSelected[m];
      var el = squareEls[lm.to];
      if (!el) continue;
      var hasCap = Boolean(lm.captured) || (lm.flags && lm.flags.indexOf('e') >= 0);
      el.classList.add(hasCap ? 'legal-capture' : 'legal-dot');
    }

    // Arrows
    if (state.sandboxActive) {
      renderArrows(state.sandboxArrows);
    } else if (state.quizState === 'solved' || state.quizState === 'revealed') {
      renderArrows(state.quizArrows);
    } else if (!suppressCoach && note && Array.isArray(note.arrows)) {
      renderArrows(note.arrows);
    } else {
      renderArrows([]);
    }
  }

  function renderCapturedStrip(container, pieceList, capturedColor) {
    if (!pieceList || !pieceList.length) {
      container.innerHTML = '';
      return;
    }
    var order = { q: 1, r: 2, b: 3, n: 4, p: 5 };
    var sorted = pieceList.slice().map(function (ch) { return String(ch).toLowerCase(); })
      .sort(function (a, b) { return (order[a] || 9) - (order[b] || 9); });
    container.innerHTML = sorted.map(function (t) { return pieceSvg(capturedColor, t); }).join('');
  }

  function updatePlayerBars(pos) {
    var item = state.currentItem;
    var whiteName = item ? item.white : 'White';
    var blackName = item ? item.black : 'Black';
    var mat = pos.materialBalance ? pos.materialBalance() : { white: 0, black: 0, diff: 0, capturedByWhite: [], capturedByBlack: [] };
    var turn = pos.turn ? pos.turn() : 'w';

    var topIsWhite = state.flipped;
    DOM.playerTopColor.className = 'player-swatch ' + (topIsWhite ? 'swatch-white' : 'swatch-black');
    DOM.playerBottomColor.className = 'player-swatch ' + (topIsWhite ? 'swatch-black' : 'swatch-white');

    DOM.playerTopName.textContent = topIsWhite ? whiteName : blackName;
    DOM.playerBottomName.textContent = topIsWhite ? blackName : whiteName;

    DOM.playerTopBar.classList.toggle('to-move', (topIsWhite ? 'w' : 'b') === turn);
    DOM.playerBottomBar.classList.toggle('to-move', (topIsWhite ? 'b' : 'w') === turn);

    if (topIsWhite) {
      renderCapturedStrip(DOM.playerTopCap, mat.capturedByWhite, 'b');
      renderCapturedStrip(DOM.playerBottomCap, mat.capturedByBlack, 'w');
      DOM.playerTopMaterial.textContent = mat.diff > 0 ? '+' + mat.diff : '';
      DOM.playerBottomMaterial.textContent = mat.diff < 0 ? '+' + Math.abs(mat.diff) : '';
    } else {
      renderCapturedStrip(DOM.playerTopCap, mat.capturedByBlack, 'w');
      renderCapturedStrip(DOM.playerBottomCap, mat.capturedByWhite, 'b');
      DOM.playerTopMaterial.textContent = mat.diff < 0 ? '+' + Math.abs(mat.diff) : '';
      DOM.playerBottomMaterial.textContent = mat.diff > 0 ? '+' + mat.diff : '';
    }
  }

  function updateEvalAndBreakdown(pos) {
    var ev = Engine.evaluatePosition ? Engine.evaluatePosition(pos) : { cp: 0, breakdown: {}, summary: '' };
    var cp = ev.cp || 0;
    var isMate = pos.isCheckmate && pos.isCheckmate();
    var whitePct = isMate ? (pos.turn() === 'w' ? 0 : 100) : Math.max(3, Math.min(97, 50 + 50 * Math.tanh(cp / 420)));

    DOM.evalFill.style.height = whitePct.toFixed(1) + '%';
    DOM.evalScore.textContent = formatEvalLabel(pos, cp);
    DOM.evalBar.classList.toggle('flipped', state.flipped);
    DOM.evalBar.classList.toggle('black-adv', whitePct < 48);

    DOM.evalSummaryText.textContent = ev.summary || (Math.abs(cp) < 40 ? 'Balanced' : (cp > 0 ? 'White better' : 'Black better'));

    var bd = ev.breakdown || {};
    for (var i = 0; i < BD_KEYS.length; i++) {
      var k = BD_KEYS[i];
      var v = Number(bd[k]) || 0;
      var valEl = $('bdVal_' + k);
      var posEl = $('bdBarPos_' + k);
      var negEl = $('bdBarNeg_' + k);
      if (valEl) valEl.textContent = formatPawn(v);
      var pct = Math.min(50, Math.abs(Math.tanh(v / 360)) * 50);
      if (posEl && negEl) {
        if (v >= 0) {
          posEl.style.width = pct.toFixed(1) + '%';
          negEl.style.width = '0%';
        } else {
          negEl.style.width = pct.toFixed(1) + '%';
          posEl.style.width = '0%';
        }
      }
    }
  }

  function badgeClass(badgeText) {
    var b = String(badgeText || '').toLowerCase();
    if (b.indexOf('mate') >= 0 || b.indexOf('#') >= 0) return 'badge-mate';
    if (b.indexOf('brilliant') >= 0 || b.indexOf('!!') >= 0 || b.indexOf('great') >= 0) return 'badge-brilliant';
    if (b.indexOf('mistake') >= 0 || b.indexOf('blunder') >= 0 || b.indexOf('?') >= 0) return 'badge-warn';
    return '';
  }

  function updateCommentary(pos, note) {
    var item = state.currentItem;
    var f = state.frames[state.currentPly];
    var san = frameMoveSan(f);
    var suppressCoach = (state.quizState === 'asking' || state.quizState === 'wrong');

    if (state.sandboxActive) {
      var last = state.sandboxHistory[state.sandboxHistory.length - 1];
      DOM.noteMoveLabel.textContent = last ? ('Sandbox: ' + last.move.san) : 'Sandbox Variation';
      DOM.noteBadge.hidden = true;
      DOM.noteText.textContent = 'Exploring your own branch away from the master game. Press Esc or "Return to Master Line" anytime.';
    } else if (suppressCoach) {
      DOM.noteMoveLabel.textContent = 'Move ' + (Math.floor(state.currentPly / 2) + 1) + (pos.turn() === 'w' ? ' · White' : ' · Black');
      DOM.noteBadge.textContent = 'Quiz';
      DOM.noteBadge.className = 'note-badge badge-warn';
      DOM.noteBadge.hidden = false;
      DOM.noteText.textContent = 'Make your move directly on the board to solve the turning point.';
    } else {
      DOM.noteMoveLabel.textContent = moveLabelForPly(state.currentPly, san);
      if (note && note.badge) {
        DOM.noteBadge.textContent = note.badge;
        DOM.noteBadge.className = 'note-badge ' + badgeClass(note.badge);
        DOM.noteBadge.hidden = false;
      } else {
        DOM.noteBadge.hidden = true;
      }
      if (note && note.text) {
        DOM.noteText.textContent = note.text;
      } else if (state.currentPly === 0 && item) {
        DOM.noteText.textContent = item.summary || 'Press Play or click any piece of the side to move to explore.';
      } else {
        var ev = Engine.evaluatePosition ? Engine.evaluatePosition(pos) : null;
        DOM.noteText.textContent = (ev && ev.summary) ? (ev.summary + '.') : 'Quiet developing move maintaining tension.';
      }
    }

    var motifs = (item && Array.isArray(item.motifs)) ? item.motifs : [];
    DOM.noteMotifs.innerHTML = motifs.map(function (m) {
      return '<span class="motif-tag">' + escapeHtml(m) + '</span>';
    }).join('');

    // Screensaver floating caption
    DOM.ssCapGame.textContent = item ? (item.title + ' (' + item.year + ')') : '';
    DOM.ssCapMove.textContent = DOM.noteMoveLabel.textContent;
    if (note && note.badge && !suppressCoach) {
      DOM.ssCapBadge.textContent = note.badge;
      DOM.ssCapBadge.hidden = false;
    } else {
      DOM.ssCapBadge.hidden = true;
    }
    DOM.ssCapText.textContent = DOM.noteText.textContent;
  }

  function updateMoveListActive() {
    var prev = DOM.moveListEl.querySelector('.move-btn.active');
    if (prev) prev.classList.remove('active');
    if (state.sandboxActive) return;
    var btn = moveBtnMap[state.currentPly];
    if (btn) {
      btn.classList.add('active');
      // Scroll inside move list container only (never jump the outer page)
      var sc = DOM.moveListScroll;
      var top = btn.offsetTop - sc.offsetTop;
      var bottom = top + btn.offsetHeight;
      if (top < sc.scrollTop + 12) sc.scrollTop = Math.max(0, top - 16);
      else if (bottom > sc.scrollTop + sc.clientHeight - 12) sc.scrollTop = bottom - sc.clientHeight + 18;
    }
  }

  function updateTransportUI() {
    var total = Math.max(0, state.frames.length - 1);
    DOM.plyCounter.textContent = state.sandboxActive ? ('Sandbox · ' + state.currentPly) : (state.currentPly + ' / ' + total);
    DOM.plyProgressFill.style.width = total > 0 ? ((state.currentPly / total) * 100).toFixed(1) + '%' : '0%';

    // Play/pause icon
    if (state.playing && !state.sandboxActive && state.quizState !== 'asking' && state.quizState !== 'wrong') {
      DOM.playPauseIcon.innerHTML = '<path d="M7 5h3.5v14H7V5zm6.5 0H17v14h-3.5V5z" fill="currentColor"/>';
      DOM.btnPlayPause.setAttribute('aria-label', 'Pause');
    } else {
      DOM.playPauseIcon.innerHTML = '<path d="M7 4.5l12 7.5-12 7.5V4.5z" fill="currentColor"/>';
      DOM.btnPlayPause.setAttribute('aria-label', 'Play');
    }

    // Status pill
    var pillState = 'paused';
    var pillText = 'PAUSED';
    if (state.sandboxActive) {
      pillState = 'sandbox';
      pillText = state.vsEngineActive ? 'VS ENGINE' : 'SANDBOX';
    } else if (state.quizState === 'asking' || state.quizState === 'wrong') {
      pillState = 'quiz';
      pillText = 'QUIZ PAUSE';
    } else if (state.playing) {
      pillState = 'playing';
      pillText = state.screensaver ? 'SCREENSAVER' : 'AUTOPLAY';
    }
    DOM.statusPill.dataset.state = pillState;
    DOM.statusText.textContent = pillText;

    // Mode banner & board frame accent
    DOM.boardFrame.classList.toggle('sandbox-active', state.sandboxActive);
    DOM.boardFrame.classList.toggle('quiz-active', state.quizState === 'asking' || state.quizState === 'wrong');
    if (state.sandboxActive) {
      DOM.modeBanner.textContent = state.vsEngineActive ? 'Playing vs Engine — Esc to return to Master Line' : 'Sandbox Variation — Esc to return to Master Line';
      DOM.modeBanner.className = 'mode-banner';
      DOM.modeBanner.hidden = false;
    } else if (state.quizState === 'asking' || state.quizState === 'wrong') {
      DOM.modeBanner.textContent = 'Quiz Turning Point — Make your move on the board';
      DOM.modeBanner.className = 'mode-banner quiz';
      DOM.modeBanner.hidden = false;
    } else {
      DOM.modeBanner.hidden = true;
    }

    // Speed buttons
    DOM.speedZen.classList.toggle('active', state.speed === 'zen');
    DOM.speedStudy.classList.toggle('active', state.speed === 'study');
    DOM.speedBlitz.classList.toggle('active', state.speed === 'blitz');
  }

  function updateQuizHud() {
    DOM.btnQuizToggle.setAttribute('aria-pressed', state.quizMode ? 'true' : 'false');
    DOM.quizToggleLabel.textContent = state.quizMode ? 'Quiz: ON' : 'Quiz: OFF';
    DOM.quizHudScore.textContent = String(state.quizScore);
    DOM.quizHudStreak.textContent = String(state.quizStreak);
    DOM.quizHudBadge.hidden = (!state.quizMode && state.quizScore === 0);
  }

  function renderFull(opts) {
    var pos = getActivePosition();
    var lastMove = getActiveLastMove();
    var note = getNoteForPly(state.currentPly);

    syncPieces(pos, lastMove, opts);
    updateSquareHighlights(pos, lastMove, note);
    updatePlayerBars(pos);
    updateEvalAndBreakdown(pos);
    updateCommentary(pos, note);
    updateMoveListActive();
    updateTransportUI();
  }

  /* -------------------------------------------------------------------------
   * Game Loading & Move List
   * ----------------------------------------------------------------------- */
  function buildMoveList(item) {
    moveBtnMap = {};
    var frag = document.createDocumentFragment();
    var puzzlePlies = {};
    if (item && Array.isArray(item.puzzles)) {
      item.puzzles.forEach(function (p) { puzzlePlies[p.ply] = true; });
    }
    var notes = (item && item.notes) || {};
    var totalPlies = state.frames.length - 1;
    DOM.moveListCount.textContent = totalPlies + (totalPlies === 1 ? ' ply' : ' plies');

    for (var p = 1; p <= totalPlies; p += 2) {
      var num = document.createElement('div');
      num.className = 'move-num';
      num.textContent = Math.ceil(p / 2) + '.';
      frag.appendChild(num);

      for (var side = 0; side < 2; side++) {
        var ply = p + side;
        if (ply > totalPlies) {
          frag.appendChild(document.createElement('div'));
          continue;
        }
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'move-btn';
        btn.dataset.ply = String(ply);
        btn.setAttribute('role', 'listitem');
        var san = frameMoveSan(state.frames[ply]);
        var marks = '';
        if (notes[String(ply)] || notes[ply]) marks += '•';
        if (puzzlePlies[ply]) marks += '★';
        btn.innerHTML = '<span>' + escapeHtml(san) + '</span>' + (marks ? '<span class="move-markers">' + marks + '</span>' : '');
        moveBtnMap[ply] = btn;
        frag.appendChild(btn);
      }
    }
    DOM.moveListEl.innerHTML = '';
    DOM.moveListEl.appendChild(frag);
  }

  function renderGameMeta(item) {
    var isPos = item.kind === 'positional';
    DOM.gameKindBadge.textContent = isPos ? 'POSITIONAL' : 'LEGENDARY';
    DOM.gameKindBadge.className = 'pill pill-kind' + (isPos ? ' positional' : '');
    DOM.gameEco.textContent = item.eco || '—';
    DOM.gameResult.textContent = item.result || '*';
    DOM.gameTitle.textContent = item.title || 'Untitled';
    DOM.gamePlayers.textContent = (item.white || 'White') + ' vs ' + (item.black || 'Black');
    DOM.gameMetaLine.textContent = [item.event, item.year].filter(Boolean).join(' · ');
    DOM.gameOpening.textContent = item.opening ? ('Opening: ' + item.opening) : '';
    DOM.gameSummary.textContent = item.summary || '';
    DOM.gameMotifs.innerHTML = (Array.isArray(item.motifs) ? item.motifs : []).map(function (m) {
      return '<span class="motif-tag">' + escapeHtml(m) + '</span>';
    }).join('');
  }

  function loadGame(item, opts) {
    if (!item) return;
    stopPlayTimer();
    cancelRecap();
    exitSandbox(true);
    clearSelection();
    closeQuizCard();

    state.currentItem = item;
    state.quizResolvedForGame = {};
    var replay = Engine.replayMoves(item.moves || [], item.startFen);
    if (!replay || !replay.ok || !Array.isArray(replay.frames)) {
      showToast('Warning: could not replay ' + item.title);
      state.frames = [{ ply: 0, move: null, fen: item.startFen || Engine.START_FEN }];
    } else {
      state.frames = replay.frames;
    }
    state.currentPly = 0;

    renderGameMeta(item);
    buildMoveList(item);
    renderFull({ animate: false, hardReset: true });
    updateLibraryActive();

    var shouldPlay = (!opts || opts.autoplay !== false);
    if (shouldPlay) {
      state.playing = true;
      updateTransportUI();
      if (!maybeTriggerQuizAtCurrentPly()) {
        scheduleNextPly(Math.min(1800, SPEEDS[state.speed]));
      }
    } else {
      state.playing = false;
      updateTransportUI();
    }
  }

  /* -------------------------------------------------------------------------
   * Playback & End-of-Game Recap
   * ----------------------------------------------------------------------- */
  function stopPlayTimer() {
    if (state.playTimer) {
      clearTimeout(state.playTimer);
      state.playTimer = null;
    }
  }

  function cancelRecap() {
    if (state.recapTimer) {
      clearInterval(state.recapTimer);
      state.recapTimer = null;
    }
    DOM.recapOverlay.hidden = true;
  }

  function scheduleNextPly(delayOverride) {
    stopPlayTimer();
    if (!state.playing || state.sandboxActive || state.quizState === 'asking' || state.quizState === 'wrong') return;
    var delay = delayOverride != null ? delayOverride : SPEEDS[state.speed];
    state.playTimer = setTimeout(function () {
      if (!state.playing || state.sandboxActive) return;
      if (state.currentPly < state.frames.length - 1) {
        stepForward(true);
      } else {
        startRecapCountdown();
      }
    }, delay);
  }

  function startRecapCountdown() {
    stopPlayTimer();
    var item = state.currentItem;
    if (!item) return;
    var lastPos = getActivePosition();
    var reason = (lastPos.isCheckmate && lastPos.isCheckmate()) ? 'Checkmate' :
      ((lastPos.isStalemate && lastPos.isStalemate()) ? 'Stalemate' :
        (item.kind === 'positional' ? 'Line Complete' : 'Final Position'));

    DOM.recapResult.textContent = item.result || '*';
    DOM.recapReason.textContent = reason;
    DOM.recapTitle.textContent = item.title;
    DOM.recapSubtitle.textContent = item.white + ' vs ' + item.black + ' (' + item.year + ')';
    DOM.recapSummary.textContent = item.summary || '';
    state.recapRemaining = RECAP_SECONDS;
    DOM.recapCountdownText.textContent = 'Next masterpiece in ' + state.recapRemaining + 's…';
    DOM.recapProgressFill.style.width = '100%';
    DOM.recapOverlay.hidden = false;

    clearInterval(state.recapTimer);
    state.recapTimer = setInterval(function () {
      state.recapRemaining -= 1;
      var pct = Math.max(0, (state.recapRemaining / RECAP_SECONDS) * 100);
      DOM.recapProgressFill.style.width = pct.toFixed(0) + '%';
      if (state.recapRemaining <= 0) {
        cancelRecap();
        nextGame(false);
      } else {
        DOM.recapCountdownText.textContent = 'Next masterpiece in ' + state.recapRemaining + 's…';
      }
    }, 1000);
  }

  function stepForward(fromAuto) {
    if (state.sandboxActive) exitSandbox(true);
    cancelRecap();
    clearSelection();
    if (state.currentPly >= state.frames.length - 1) {
      if (fromAuto) startRecapCountdown();
      return;
    }
    state.currentPly += 1;
    closeQuizCard();
    var mv = frameMoveObj(state.frames[state.currentPly]);
    renderFull({ animate: true });
    if (mv) SoundFX.forMove(mv);

    // Check if next move is a quiz turning point
    if (maybeTriggerQuizAtCurrentPly()) return;

    if (fromAuto) {
      if (state.currentPly >= state.frames.length - 1) {
        scheduleNextPly(Math.max(1800, SPEEDS[state.speed]));
      } else {
        scheduleNextPly();
      }
    }
  }

  function stepBackward() {
    if (state.sandboxActive) {
      undoSandboxMove();
      return;
    }
    cancelRecap();
    stopPlayTimer();
    clearSelection();
    closeQuizCard();
    if (state.currentPly <= 0) return;
    state.currentPly -= 1;
    state.playing = false;
    renderFull({ animate: true });
  }

  function jumpToPly(ply) {
    if (state.sandboxActive) exitSandbox(true);
    cancelRecap();
    clearSelection();
    closeQuizCard();
    var clamped = Math.max(0, Math.min(state.frames.length - 1, ply));
    var animate = Math.abs(clamped - state.currentPly) <= 2;
    state.currentPly = clamped;
    renderFull({ animate: animate });
    if (state.playing) {
      if (!maybeTriggerQuizAtCurrentPly()) scheduleNextPly();
    }
  }

  function togglePlayPause() {
    if (state.sandboxActive) {
      exitSandbox(false);
      return;
    }
    cancelRecap();
    if (state.quizState === 'asking' || state.quizState === 'wrong') {
      showToast('Solve the quiz, reveal move, or turn Quiz OFF to resume');
      return;
    }
    state.playing = !state.playing;
    if (state.playing) {
      if (state.currentPly >= state.frames.length - 1) {
        state.currentPly = 0;
        renderFull({ animate: false, hardReset: true });
      }
      if (!maybeTriggerQuizAtCurrentPly()) scheduleNextPly(SPEEDS[state.speed]);
    } else {
      stopPlayTimer();
    }
    updateTransportUI();
  }

  function setSpeed(speedKey) {
    if (!SPEEDS[speedKey]) return;
    state.speed = speedKey;
    savePrefs();
    updateTransportUI();
    if (state.playing && !state.sandboxActive && DOM.recapOverlay.hidden) {
      scheduleNextPly();
    }
  }

  function flipBoard() {
    state.flipped = !state.flipped;
    DOM.boardEl.dataset.flipped = state.flipped ? 'true' : 'false';
    buildSquares();
    renderFull({ animate: false, hardReset: true });
  }

  function activeQueue() {
    return state.filteredItems.length ? state.filteredItems : state.allItems;
  }

  function nextGame(isRandom) {
    var q = activeQueue();
    if (!q.length) return;
    var idx = q.indexOf(state.currentItem);
    var nextIdx;
    if (isRandom && q.length > 1) {
      do { nextIdx = Math.floor(Math.random() * q.length); } while (nextIdx === idx);
    } else {
      nextIdx = (idx + 1) % q.length;
    }
    loadGame(q[nextIdx], { autoplay: true });
  }

  /* -------------------------------------------------------------------------
   * Quiz Mode
   * ----------------------------------------------------------------------- */
  function closeQuizCard() {
    state.activePuzzle = null;
    state.quizState = 'idle';
    state.quizHintsUsed = 0;
    state.quizHintSquares = [];
    state.quizArrows = [];
    DOM.quizCard.hidden = true;
    DOM.quizHint1Box.hidden = true;
    DOM.quizHint2Box.hidden = true;
    DOM.quizFeedbackBox.hidden = true;
    DOM.btnQuizRetry.hidden = true;
    DOM.btnQuizContinue.hidden = true;
    DOM.btnQuizHint1.hidden = false;
    DOM.btnQuizHint2.hidden = false;
    DOM.btnQuizReveal.hidden = false;
  }

  function maybeTriggerQuizAtCurrentPly() {
    if (!state.quizMode || state.sandboxActive) return false;
    var p = getPuzzleForNextPly(state.currentPly);
    if (!p || state.quizResolvedForGame[p.ply]) return false;

    stopPlayTimer();
    state.playing = false;
    state.activePuzzle = p;
    state.quizState = 'asking';
    state.quizHintsUsed = 0;
    state.quizHintSquares = [];
    state.quizArrows = [];

    DOM.quizStatusBadge.textContent = 'Find the Move';
    DOM.quizPrompt.textContent = p.prompt || 'Find the master move in this critical position!';
    DOM.quizHint1Text.textContent = p.hintMotif || 'Look for the sharpest forcing idea.';
    DOM.quizHint2Text.textContent = p.hintPiece || 'Check which piece gains the most activity.';
    DOM.quizHint1Box.hidden = true;
    DOM.quizHint2Box.hidden = true;
    DOM.quizFeedbackBox.hidden = true;
    DOM.btnQuizHint1.hidden = false;
    DOM.btnQuizHint2.hidden = false;
    DOM.btnQuizReveal.hidden = false;
    DOM.btnQuizRetry.hidden = true;
    DOM.btnQuizContinue.hidden = true;
    DOM.quizCard.hidden = false;

    renderFull({ animate: false });
    return true;
  }

  function revealQuizHint1() {
    if (!state.activePuzzle) return;
    DOM.quizHint1Box.hidden = false;
    if (state.quizHintsUsed < 1) state.quizHintsUsed = 1;
  }

  function revealQuizHint2() {
    if (!state.activePuzzle) return;
    DOM.quizHint1Box.hidden = false;
    DOM.quizHint2Box.hidden = false;
    state.quizHintsUsed = 2;
    // Highlight the source square of the solution piece softly
    var pos = getActivePosition();
    var clone = pos.clone();
    var mv = clone.move(state.activePuzzle.solutionSan);
    if (mv && mv.from) {
      state.quizHintSquares = [mv.from];
      updateSquareHighlights(pos, getActiveLastMove(), null);
    }
  }

  function revealQuizSolution() {
    if (!state.activePuzzle) return;
    var p = state.activePuzzle;
    state.quizResolvedForGame[p.ply] = true;
    state.quizState = 'revealed';
    state.quizStreak = 0;
    savePrefs();
    updateQuizHud();

    // Advance onto the master move visually
    state.currentPly = Math.min(state.frames.length - 1, p.ply);
    var mv = frameMoveObj(state.frames[state.currentPly]);
    state.quizHintSquares = [];
    state.quizArrows = (mv && mv.from && mv.to) ? [{ from: mv.from, to: mv.to, color: 'green' }] : [];

    DOM.quizStatusBadge.textContent = 'Master Move';
    DOM.quizFeedbackBox.className = 'quiz-feedback';
    DOM.quizFeedbackVerdict.textContent = 'Solution: ' + p.solutionSan;
    DOM.quizFeedbackText.textContent = p.explanation || '';
    DOM.quizFeedbackBox.hidden = false;
    DOM.btnQuizHint1.hidden = true;
    DOM.btnQuizHint2.hidden = true;
    DOM.btnQuizReveal.hidden = true;
    DOM.btnQuizRetry.hidden = true;
    DOM.btnQuizContinue.hidden = false;

    renderFull({ animate: true });
    if (mv) SoundFX.forMove(mv);
  }

  function handleQuizAttempt(posBefore, moveInput) {
    var p = state.activePuzzle;
    var testPos = posBefore.clone();
    var executed = testPos.move(moveInput);
    if (!executed) return;

    var isCorrect = normalizeSan(executed.san) === normalizeSan(p.solutionSan);
    if (isCorrect) {
      var pts = Math.max(1, 3 - state.quizHintsUsed);
      state.quizScore += pts;
      state.quizStreak += 1;
      if (state.quizStreak > state.quizBestStreak) state.quizBestStreak = state.quizStreak;
      state.quizSolved[state.currentItem.id + ':' + p.ply] = true;
      state.quizResolvedForGame[p.ply] = true;
      state.quizState = 'solved';
      savePrefs();
      updateQuizHud();

      state.currentPly = Math.min(state.frames.length - 1, p.ply);
      state.quizHintSquares = [];
      state.quizArrows = [{ from: executed.from, to: executed.to, color: 'green' }];

      DOM.quizStatusBadge.textContent = 'Solved +' + pts;
      DOM.quizFeedbackBox.className = 'quiz-feedback';
      DOM.quizFeedbackVerdict.textContent = 'Correct! ' + p.solutionSan + ' (+' + pts + ' pts)';
      DOM.quizFeedbackText.textContent = p.explanation || '';
      DOM.quizFeedbackBox.hidden = false;
      DOM.btnQuizHint1.hidden = true;
      DOM.btnQuizHint2.hidden = true;
      DOM.btnQuizReveal.hidden = true;
      DOM.btnQuizRetry.hidden = true;
      DOM.btnQuizContinue.hidden = false;

      SoundFX.solved();
      renderFull({ animate: true });
      return;
    }

    // Wrong move — animate it briefly, show constructive engine feedback
    state.quizState = 'wrong';
    state.quizStreak = 0;
    savePrefs();
    updateQuizHud();

    SoundFX.wrong();
    syncPieces(testPos, executed, { animate: true });
    updateSquareHighlights(testPos, executed, null);
    renderArrows([{ from: executed.from, to: executed.to, color: 'amber' }]);

    DOM.quizStatusBadge.textContent = 'Not Quite';
    DOM.quizFeedbackBox.className = 'quiz-feedback wrong';
    DOM.quizFeedbackVerdict.textContent = executed.san + ' — checking engine feedback…';
    DOM.quizFeedbackText.textContent = 'Try finding the sharper master move.';
    DOM.quizFeedbackBox.hidden = false;
    DOM.btnQuizRetry.hidden = false;
    DOM.btnQuizContinue.hidden = true;

    var token = ++state.analysisToken;
    setTimeout(function () {
      if (token !== state.analysisToken || state.quizState !== 'wrong') return;
      var analysis = Engine.analyzeCandidate(posBefore, moveInput, p.solutionSan, { budgetMs: 180 });
      var swing = (analysis && typeof analysis.cpLoss === 'number') ? (' (loss ' + (analysis.cpLoss / 100).toFixed(2) + ')') : '';
      DOM.quizFeedbackVerdict.textContent = executed.san + ' — ' + formatVerdict(analysis && analysis.verdict) + swing;
      DOM.quizFeedbackText.textContent = (analysis && analysis.explanation) || 'Click Retry to restore the puzzle position and try another move.';
    }, 16);
  }

  function retryQuiz() {
    if (!state.activePuzzle) return;
    state.quizState = 'asking';
    DOM.quizStatusBadge.textContent = 'Find the Move';
    DOM.quizFeedbackBox.hidden = true;
    DOM.btnQuizRetry.hidden = true;
    renderFull({ animate: true });
  }

  function continueAfterQuiz() {
    closeQuizCard();
    state.playing = true;
    updateTransportUI();
    scheduleNextPly(SPEEDS[state.speed]);
  }

  /* -------------------------------------------------------------------------
   * Sandbox & Play-vs-Engine Mode
   * ----------------------------------------------------------------------- */
  function formatVerdict(v) {
    var map = {
      master: 'Master Move!',
      brilliant: 'Brilliant!',
      strong: 'Strong',
      good: 'Good',
      inaccurate: 'Inaccurate',
      mistake: 'Mistake',
      blunder: 'Blunder'
    };
    return map[String(v || '').toLowerCase()] || 'Played';
  }

  function verdictClass(v) {
    var s = String(v || '').toLowerCase();
    return ['master', 'brilliant', 'strong', 'good', 'inaccurate', 'mistake', 'blunder'].indexOf(s) >= 0 ? ('v-' + s) : '';
  }

  function renderSandboxCard(entry, thinking) {
    DOM.sandboxCard.hidden = false;
    DOM.sandboxEngineState.hidden = !state.vsEngineActive;
    DOM.btnPlayVsEngine.textContent = state.engineThinking ? 'Thinking…' : (state.vsEngineActive ? 'Stop Engine' : 'Play vs Engine');
    DOM.btnPlayVsEngine.classList.toggle('active-toggle', state.vsEngineActive);

    if (thinking) {
      DOM.sandboxHeaderTitle.textContent = 'ENGINE THINKING';
      DOM.sandboxVerdictBadge.textContent = 'Calculating…';
      DOM.sandboxVerdictBadge.className = 'verdict-badge';
      DOM.sandboxExplanation.textContent = 'Searching best reply…';
      return;
    }

    if (!entry) return;
    var analysis = entry.analysis;
    DOM.sandboxHeaderTitle.textContent = 'YOUR MOVE: ' + entry.move.san;
    if (!analysis) {
      DOM.sandboxVerdictBadge.textContent = 'Analyzing…';
      DOM.sandboxVerdictBadge.className = 'verdict-badge';
      DOM.sandboxSwing.textContent = '';
      DOM.sandboxEvalAfter.textContent = '';
      DOM.sandboxExplanation.textContent = 'Comparing with master line and engine best…';
      DOM.sandboxBestWrap.hidden = true;
      return;
    }

    var v = analysis.verdict || 'good';
    DOM.sandboxVerdictBadge.textContent = formatVerdict(v);
    DOM.sandboxVerdictBadge.className = 'verdict-badge ' + verdictClass(v);

    var loss = Number(analysis.cpLoss) || 0;
    DOM.sandboxSwing.textContent = loss <= 0 ? '0.00 loss' : ('-' + (loss / 100).toFixed(2) + ' pawns');
    DOM.sandboxEvalAfter.textContent = 'Eval ' + formatPawn(analysis.evalAfterCp || 0);
    DOM.sandboxExplanation.textContent = analysis.explanation || '';

    if (analysis.bestSan) {
      DOM.sandboxBestWrap.hidden = false;
      DOM.sandboxBestSan.textContent = analysis.bestSan + (analysis.masterSan && analysis.masterSan !== analysis.bestSan ? (' (Master: ' + analysis.masterSan + ')') : '');
      DOM.sandboxBestPv.textContent = Array.isArray(analysis.bestPv) && analysis.bestPv.length ? analysis.bestPv.join(' ') : '';
    } else {
      DOM.sandboxBestWrap.hidden = true;
    }
  }

  function applySandboxMove(moveInput, isEngineReply) {
    stopPlayTimer();
    cancelRecap();
    clearSelection();

    var posBefore = getActivePosition().clone();
    var masterSan = null;
    if (!state.sandboxActive) {
      var nextFrame = state.frames[state.currentPly + 1];
      masterSan = nextFrame ? frameMoveSan(nextFrame) : null;
      state.sandboxOriginPly = state.currentPly;
      state.sandboxActive = true;
      state.sandboxHistory = [];
      state.playing = false;
    }

    var posAfter = posBefore.clone();
    var executed = posAfter.move(moveInput);
    if (!executed) return false;

    var entry = {
      posBefore: posBefore,
      move: executed,
      masterSan: masterSan,
      analysis: null,
      isEngineReply: Boolean(isEngineReply)
    };
    state.sandboxHistory.push(entry);
    state.sandboxPos = posAfter;
    state.sandboxArrows = [{ from: executed.from, to: executed.to, color: isEngineReply ? 'blue' : 'green' }];

    SoundFX.forMove(executed);
    renderSandboxCard(entry, false);
    renderFull({ animate: true });

    if (isEngineReply) {
      entry.analysis = {
        verdict: 'strong',
        cpLoss: 0,
        evalAfterCp: (Engine.evaluatePosition ? Engine.evaluatePosition(posAfter).cp : 0),
        explanation: 'Engine played ' + executed.san + '. Make your reply on the board to continue!',
        bestSan: executed.san,
        bestPv: []
      };
      renderSandboxCard(entry, false);
      return true;
    }

    // Run candidate analysis asynchronously so board animates smoothly first
    var token = ++state.analysisToken;
    setTimeout(function () {
      if (token !== state.analysisToken || !state.sandboxActive) return;
      var result = Engine.analyzeCandidate(posBefore, moveInput, masterSan, { maxDepth: 4, budgetMs: 220 });
      entry.analysis = result;

      // Draw helpful best-move arrow if player missed a stronger move
      var arrows = [{
        from: executed.from,
        to: executed.to,
        color: (result && (result.verdict === 'mistake' || result.verdict === 'blunder' || result.verdict === 'inaccurate')) ? 'amber' : 'green'
      }];
      if (result && result.bestSan && normalizeSan(result.bestSan) !== normalizeSan(executed.san)) {
        var tmp = posBefore.clone();
        var bm = tmp.move(result.bestSan);
        if (bm && bm.from && bm.to) arrows.push({ from: bm.from, to: bm.to, color: 'blue' });
      }
      state.sandboxArrows = arrows;
      renderSandboxCard(entry, false);
      renderArrows(arrows);

      if (state.vsEngineActive && !posAfter.isGameOver()) {
        triggerEngineReply(token);
      }
    }, 16);

    return true;
  }

  function triggerEngineReply(expectedToken) {
    if (!state.sandboxActive || !state.sandboxPos || state.sandboxPos.isGameOver()) return;
    if (state.engineThinking) return;
    state.engineThinking = true;
    renderSandboxCard(state.sandboxHistory[state.sandboxHistory.length - 1], true);

    var token = expectedToken != null ? expectedToken : ++state.analysisToken;
    setTimeout(function () {
      state.engineThinking = false;
      if (token !== state.analysisToken || !state.sandboxActive || !state.sandboxPos) return;
      if (state.sandboxPos.isGameOver()) {
        renderSandboxCard(state.sandboxHistory[state.sandboxHistory.length - 1], false);
        return;
      }
      var res = Engine.searchBestMove(state.sandboxPos, { maxDepth: 5, budgetMs: 280 });
      if (res && (res.move || res.san)) {
        var mv = res.san || res.move;
        applySandboxMove(mv, true);
        var last = state.sandboxHistory[state.sandboxHistory.length - 1];
        if (last && last.analysis) {
          last.analysis.evalAfterCp = res.scoreCp;
          last.analysis.bestPv = res.pv || [];
          last.analysis.explanation = 'Engine replied ' + (res.san || last.move.san) + ' (depth ' + (res.depth || '?') + '). Your turn!';
          renderSandboxCard(last, false);
        }
      }
    }, 24);
  }

  function togglePlayVsEngine() {
    if (!state.sandboxActive) return;
    if (state.vsEngineActive) {
      state.vsEngineActive = false;
      state.engineThinking = false;
      state.analysisToken++;
      renderSandboxCard(state.sandboxHistory[state.sandboxHistory.length - 1], false);
      updateTransportUI();
      return;
    }
    state.vsEngineActive = true;
    updateTransportUI();
    triggerEngineReply();
  }

  function undoSandboxMove() {
    if (!state.sandboxActive) return;
    state.analysisToken++;
    state.engineThinking = false;
    state.sandboxHistory.pop();
    if (!state.sandboxHistory.length) {
      exitSandbox(false);
      return;
    }
    var prev = state.sandboxHistory[state.sandboxHistory.length - 1];
    state.sandboxPos = prev.posBefore.clone();
    state.sandboxPos.move({ from: prev.move.from, to: prev.move.to, promotion: prev.move.promotion });
    state.sandboxArrows = [{ from: prev.move.from, to: prev.move.to, color: 'green' }];
    renderSandboxCard(prev, false);
    renderFull({ animate: true });
  }

  function exitSandbox(silent) {
    state.analysisToken++;
    state.sandboxActive = false;
    state.vsEngineActive = false;
    state.engineThinking = false;
    state.sandboxPos = null;
    state.sandboxHistory = [];
    state.sandboxArrows = [];
    DOM.sandboxCard.hidden = true;
    if (!silent) {
      state.currentPly = Math.max(0, Math.min(state.frames.length - 1, state.sandboxOriginPly));
      clearSelection();
      renderFull({ animate: true });
      showToast('Returned to Master Line');
    }
  }

  /* -------------------------------------------------------------------------
   * Board Selection, Tap-to-Move & Smooth Drag-and-Drop
   * ----------------------------------------------------------------------- */
  function clearSelection() {
    state.selectedSq = null;
    state.legalFromSelected = [];
    state.pendingPromo = null;
    DOM.promotionPopover.hidden = true;
  }

  function selectSquare(sq) {
    var pos = getActivePosition();
    var piece = pos.get(sq);
    if (!piece || piece.color !== pos.turn()) {
      clearSelection();
      updateSquareHighlights(pos, getActiveLastMove(), getNoteForPly(state.currentPly));
      return false;
    }
    // Selecting a piece auto-pauses autonomous playback
    if (state.playing) {
      state.playing = false;
      stopPlayTimer();
      cancelRecap();
      updateTransportUI();
    }
    state.selectedSq = sq;
    state.legalFromSelected = pos.legalMoves(sq) || [];
    updateSquareHighlights(pos, getActiveLastMove(), getNoteForPly(state.currentPly));
    return true;
  }

  function openPromotionPicker(from, to, color) {
    state.pendingPromo = { from: from, to: to };
    var btns = DOM.promotionPopover.querySelectorAll('button[data-promo]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].innerHTML = pieceSvg(color, btns[i].dataset.promo);
    }
    DOM.promotionPopover.hidden = false;
  }

  function executeUserMove(from, to, promotion) {
    var pos = getActivePosition();
    var legal = (pos.legalMoves(from) || []).filter(function (m) {
      return m.to === to && (!promotion || m.promotion === promotion);
    });
    if (!legal.length) return false;

    // Need promotion choice?
    if (!promotion && legal.some(function (m) { return Boolean(m.promotion); })) {
      openPromotionPicker(from, to, pos.turn());
      return true;
    }

    var mvInput = { from: from, to: to };
    if (promotion) mvInput.promotion = promotion;
    clearSelection();

    if (state.quizState === 'asking' && state.activePuzzle) {
      handleQuizAttempt(pos, mvInput);
      return true;
    }
    if (state.quizState === 'wrong' && state.activePuzzle) {
      retryQuiz();
      handleQuizAttempt(getActivePosition(), mvInput);
      return true;
    }
    return applySandboxMove(mvInput, false);
  }

  function clientPointToSquare(clientX, clientY) {
    var rect = DOM.boardEl.getBoundingClientRect();
    var x = clientX - rect.left;
    var y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return null;
    var dc = Math.floor((x / rect.width) * 8);
    var dr = Math.floor((y / rect.height) * 8);
    var r = state.flipped ? 7 - dr : dr;
    var c = state.flipped ? 7 - dc : dc;
    return rcToSq(r, c);
  }

  function findNodeAtSq(sq) {
    for (var i = 0; i < pieceNodes.length; i++) {
      if (pieceNodes[i].sq === sq) return pieceNodes[i];
    }
    return null;
  }

  function onBoardPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (!DOM.promotionPopover.hidden || !DOM.recapOverlay.hidden) return;
    wakeFromIdle();

    var sq = clientPointToSquare(e.clientX, e.clientY);
    if (!sq) return;

    // If a piece is already selected and user taps a legal target square -> move!
    if (state.selectedSq && state.legalFromSelected.some(function (m) { return m.to === sq; })) {
      executeUserMove(state.selectedSq, sq);
      return;
    }

    var pos = getActivePosition();
    if (pos.isGameOver && pos.isGameOver()) return;

    var piece = pos.get(sq);
    if (piece && piece.color === pos.turn()) {
      var wasSame = (state.selectedSq === sq);
      selectSquare(sq);
      var node = findNodeAtSq(sq);
      if (node) {
        dragState = {
          node: node,
          fromSq: sq,
          startX: e.clientX,
          startY: e.clientY,
          dragging: false,
          wasSame: wasSame
        };
        if (DOM.boardEl.setPointerCapture) {
          try { DOM.boardEl.setPointerCapture(e.pointerId); } catch (_) {}
        }
      }
    } else if (state.selectedSq) {
      clearSelection();
      updateSquareHighlights(pos, getActiveLastMove(), getNoteForPly(state.currentPly));
    }
  }

  function onBoardPointerMove(e) {
    if (!dragState) return;
    var dx = e.clientX - dragState.startX;
    var dy = e.clientY - dragState.startY;
    if (!dragState.dragging && (dx * dx + dy * dy) > 64) {
      dragState.dragging = true;
      dragState.node.el.classList.add('dragging');
    }
    if (dragState.dragging) {
      var rect = DOM.boardEl.getBoundingClientRect();
      var cellW = rect.width / 8;
      var px = e.clientX - rect.left - cellW / 2;
      var py = e.clientY - rect.top - cellW / 2;
      dragState.node.el.style.transform = 'translate3d(' + px + 'px, ' + py + 'px, 0) scale(1.08)';
    }
  }

  function onBoardPointerUp(e) {
    if (!dragState) return;
    var ds = dragState;
    dragState = null;

    if (ds.dragging) {
      ds.node.el.classList.remove('dragging');
      var targetSq = clientPointToSquare(e.clientX, e.clientY);
      if (targetSq && targetSq !== ds.fromSq && state.legalFromSelected.some(function (m) { return m.to === targetSq; })) {
        executeUserMove(ds.fromSq, targetSq);
        return;
      }
      setPieceTransform(ds.node, ds.node.r, ds.node.c, false);
    } else if (ds.wasSame) {
      clearSelection();
      updateSquareHighlights(getActivePosition(), getActiveLastMove(), getNoteForPly(state.currentPly));
    }
  }

  /* -------------------------------------------------------------------------
   * Library Browser & Filters
   * ----------------------------------------------------------------------- */
  function populateFilterSelects() {
    var legends = (Library && Array.isArray(Library.LEGENDS)) ? Library.LEGENDS : [];
    var motifs = (Library && Array.isArray(Library.MOTIFS)) ? Library.MOTIFS : [];

    DOM.libLegendSelect.innerHTML = '<option value="">All Legends</option>' +
      legends.map(function (l) { return '<option value="' + escapeHtml(l) + '">' + escapeHtml(l) + '</option>'; }).join('');
    DOM.libMotifSelect.innerHTML = '<option value="">All Motifs</option>' +
      motifs.map(function (m) { return '<option value="' + escapeHtml(m) + '">' + escapeHtml(m) + '</option>'; }).join('');

    var allCount = state.allItems.length;
    var legCount = state.allItems.filter(function (i) { return i.kind === 'legendary'; }).length;
    var posCount = state.allItems.filter(function (i) { return i.kind === 'positional'; }).length;
    DOM.libraryCountLabel.textContent = 'Library (' + allCount + ')';
    DOM.libCatAll.textContent = 'All (' + allCount + ')';
    DOM.libCatLegendary.textContent = 'Legendary (' + legCount + ')';
    DOM.libCatPositional.textContent = 'Positional (' + posCount + ')';
  }

  function applyLibraryFilter() {
    var f = state.filter;
    var q = f.query.trim().toLowerCase();

    state.filteredItems = state.allItems.filter(function (item) {
      if (f.category !== 'all' && item.kind !== f.category) return false;
      if (f.legend && item.legend !== f.legend) return false;
      if (f.motif && (!Array.isArray(item.motifs) || item.motifs.indexOf(f.motif) < 0)) return false;
      if (q) {
        var hay = [
          item.title, item.white, item.black, item.year, item.event,
          item.eco, item.opening, item.legend, item.theme,
          (item.motifs || []).join(' ')
        ].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });

    DOM.libCatAll.classList.toggle('active', f.category === 'all');
    DOM.libCatLegendary.classList.toggle('active', f.category === 'legendary');
    DOM.libCatPositional.classList.toggle('active', f.category === 'positional');

    renderLibraryList();
  }

  function renderLibraryList() {
    DOM.libResultCount.textContent = state.filteredItems.length + ' of ' + state.allItems.length + ' items';
    if (!state.filteredItems.length) {
      DOM.libList.innerHTML = '<div class="lib-empty">No matching games or positional lines.</div>';
      return;
    }
    DOM.libList.innerHTML = state.filteredItems.map(function (item) {
      var isPos = item.kind === 'positional';
      var isActive = state.currentItem && state.currentItem.id === item.id;
      var pCount = Array.isArray(item.puzzles) ? item.puzzles.length : 0;
      return '<button type="button" class="lib-item' + (isActive ? ' active' : '') + '" data-id="' + escapeHtml(item.id) + '" role="listitem">' +
        '<div class="lib-item-top">' +
        '<span class="lib-item-title">' + escapeHtml(item.title) + '</span>' +
        '<span class="lib-item-kind' + (isPos ? ' pos' : '') + '">' + (isPos ? 'POS' : 'GM') + '</span>' +
        '</div>' +
        '<div class="lib-item-meta">' + escapeHtml(item.white) + ' vs ' + escapeHtml(item.black) + ' (' + escapeHtml(item.year) + ')</div>' +
        '<div class="lib-item-sub">' + escapeHtml(item.eco || '') + ' ' + escapeHtml(item.opening || item.theme || '') + (pCount ? (' · ★' + pCount) : '') + '</div>' +
        '</button>';
    }).join('');
  }

  function updateLibraryActive() {
    var items = DOM.libList.querySelectorAll('.lib-item');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('active', state.currentItem && items[i].dataset.id === state.currentItem.id);
    }
  }

  function openLibrary() {
    DOM.libraryDrawer.hidden = false;
    DOM.libSearchInput.focus();
  }

  function closeLibrary() {
    DOM.libraryDrawer.hidden = true;
  }

  /* -------------------------------------------------------------------------
   * Theme, Mute & Screensaver Auto-Hide
   * ----------------------------------------------------------------------- */
  function setTheme(theme) {
    if (['walnut', 'emerald', 'slate', 'obsidian'].indexOf(theme) < 0) return;
    state.theme = theme;
    DOM.body.dataset.theme = theme;
    DOM.themeSelect.value = theme;
    savePrefs();
  }

  function updateMuteUI() {
    DOM.btnMute.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
    DOM.muteLabel.textContent = state.muted ? 'Muted' : 'SFX On';
    DOM.muteIcon.innerHTML = state.muted
      ? '<path d="M11 5L6 9H3v6h3l5 4V5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
      : '<path d="M11 5L6 9H3v6h3l5 4V5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
  }

  function toggleMute() {
    state.muted = !state.muted;
    updateMuteUI();
    savePrefs();
    if (!state.muted) SoundFX.move();
    showToast(state.muted ? 'Wooden piece sound muted' : 'Wooden piece sound enabled');
  }

  function wakeFromIdle() {
    if (state.idle) {
      state.idle = false;
      DOM.body.dataset.idle = 'false';
    }
    clearTimeout(state.idleTimer);
    if (state.screensaver && DOM.libraryDrawer.hidden) {
      state.idleTimer = setTimeout(function () {
        if (state.screensaver && DOM.libraryDrawer.hidden) {
          state.idle = true;
          DOM.body.dataset.idle = 'true';
        }
      }, IDLE_HIDE_MS);
    }
  }

  function setScreensaverMode(active) {
    state.screensaver = Boolean(active);
    DOM.body.dataset.screensaver = state.screensaver ? 'true' : 'false';
    if (state.screensaver) {
      updateClock();
      if (state.sandboxActive) exitSandbox(true);
      if (DOM.libraryDrawer && !DOM.libraryDrawer.hidden) closeLibrary();
      var el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        try {
          var p = el.requestFullscreen();
          if (p && p.catch) p.catch(function () {});
        } catch (_) {}
      }
      wakeFromIdle();
      showToast('Screensaver mode — controls hide after 3s stillness');
    } else {
      clearTimeout(state.idleTimer);
      state.idle = false;
      DOM.body.dataset.idle = 'false';
      if (document.fullscreenElement && document.exitFullscreen) {
        try {
          var ep = document.exitFullscreen();
          if (ep && ep.catch) ep.catch(function () {});
        } catch (_) {}
      }
    }
    renderFull({ animate: false, hardReset: true });
  }

  /* -------------------------------------------------------------------------
   * Event Binding
   * ----------------------------------------------------------------------- */
  function bindEvents() {
    DOM.btnLibrary.addEventListener('click', openLibrary);
    DOM.btnCloseLibrary.addEventListener('click', closeLibrary);
    DOM.libraryBackdrop.addEventListener('click', closeLibrary);

    DOM.libCatAll.addEventListener('click', function () { state.filter.category = 'all'; applyLibraryFilter(); });
    DOM.libCatLegendary.addEventListener('click', function () { state.filter.category = 'legendary'; applyLibraryFilter(); });
    DOM.libCatPositional.addEventListener('click', function () { state.filter.category = 'positional'; applyLibraryFilter(); });
    DOM.libLegendSelect.addEventListener('change', function () { state.filter.legend = this.value; applyLibraryFilter(); });
    DOM.libMotifSelect.addEventListener('change', function () { state.filter.motif = this.value; applyLibraryFilter(); });
    DOM.libSearchInput.addEventListener('input', function () { state.filter.query = this.value; applyLibraryFilter(); });
    DOM.libList.addEventListener('click', function (e) {
      var btn = e.target.closest('.lib-item');
      if (!btn) return;
      var id = btn.dataset.id;
      var found = state.allItems.find(function (x) { return x.id === id; });
      if (found) {
        closeLibrary();
        loadGame(found, { autoplay: true });
      }
    });

    DOM.btnQuizToggle.addEventListener('click', function () {
      state.quizMode = !state.quizMode;
      savePrefs();
      updateQuizHud();
      if (state.quizMode) {
        showToast('Quiz Mode ON — auto-pauses at critical turning points');
        maybeTriggerQuizAtCurrentPly();
      } else {
        closeQuizCard();
        renderFull({ animate: false });
        showToast('Quiz Mode OFF');
      }
    });

    DOM.themeSelect.addEventListener('change', function () { setTheme(this.value); });
    DOM.btnMute.addEventListener('click', toggleMute);
    DOM.btnScreensaver.addEventListener('click', function () { setScreensaverMode(!state.screensaver); });

    DOM.btnFirst.addEventListener('click', function () { jumpToPly(0); });
    DOM.btnPrev.addEventListener('click', stepBackward);
    DOM.btnPlayPause.addEventListener('click', togglePlayPause);
    DOM.btnNext.addEventListener('click', function () {
      state.playing = false;
      stopPlayTimer();
      stepForward(false);
      updateTransportUI();
    });
    DOM.btnLast.addEventListener('click', function () {
      state.playing = false;
      stopPlayTimer();
      jumpToPly(state.frames.length - 1);
    });
    DOM.btnFlip.addEventListener('click', flipBoard);
    DOM.btnNextGame.addEventListener('click', function () { nextGame(false); });
    DOM.btnRandomGame.addEventListener('click', function () { nextGame(true); });

    DOM.speedZen.addEventListener('click', function () { setSpeed('zen'); });
    DOM.speedStudy.addEventListener('click', function () { setSpeed('study'); });
    DOM.speedBlitz.addEventListener('click', function () { setSpeed('blitz'); });

    DOM.moveListEl.addEventListener('click', function (e) {
      var btn = e.target.closest('.move-btn');
      if (!btn) return;
      var ply = parseInt(btn.dataset.ply, 10);
      if (!isNaN(ply)) jumpToPly(ply);
    });

    // Recap actions
    DOM.btnRecapReplay.addEventListener('click', function () {
      cancelRecap();
      loadGame(state.currentItem, { autoplay: true });
    });
    DOM.btnRecapStay.addEventListener('click', function () {
      cancelRecap();
      state.playing = false;
      updateTransportUI();
    });
    DOM.btnRecapNext.addEventListener('click', function () {
      cancelRecap();
      nextGame(false);
    });

    // Quiz actions
    DOM.btnQuizHint1.addEventListener('click', revealQuizHint1);
    DOM.btnQuizHint2.addEventListener('click', revealQuizHint2);
    DOM.btnQuizReveal.addEventListener('click', revealQuizSolution);
    DOM.btnQuizRetry.addEventListener('click', retryQuiz);
    DOM.btnQuizContinue.addEventListener('click', continueAfterQuiz);

    // Sandbox actions
    DOM.btnSandboxUndo.addEventListener('click', undoSandboxMove);
    DOM.btnPlayVsEngine.addEventListener('click', togglePlayVsEngine);
    DOM.btnReturnMaster.addEventListener('click', function () { exitSandbox(false); });

    // Promotion picker
    DOM.promotionPopover.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-promo]');
      if (!btn || !state.pendingPromo) return;
      executeUserMove(state.pendingPromo.from, state.pendingPromo.to, btn.dataset.promo);
    });
    DOM.btnPromoCancel.addEventListener('click', function () {
      clearSelection();
      updateSquareHighlights(getActivePosition(), getActiveLastMove(), getNoteForPly(state.currentPly));
    });

    // Board pointer events (mouse + Android touch)
    DOM.boardEl.addEventListener('pointerdown', onBoardPointerDown);
    DOM.boardEl.addEventListener('pointermove', onBoardPointerMove);
    window.addEventListener('pointerup', onBoardPointerUp);
    window.addEventListener('pointercancel', onBoardPointerUp);

    // Idle wake listeners for Screensaver
    ['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, wakeFromIdle, { passive: true });
    });

    document.addEventListener('fullscreenchange', function () {
      if (!document.fullscreenElement && state.screensaver) {
        state.screensaver = false;
        DOM.body.dataset.screensaver = 'false';
        state.idle = false;
        DOM.body.dataset.idle = 'false';
        clearTimeout(state.idleTimer);
        renderFull({ animate: false, hardReset: true });
      }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') closeLibrary();
        return;
      }
      if (e.key === 'Escape') {
        if (!DOM.libraryDrawer.hidden) { closeLibrary(); return; }
        if (!DOM.promotionPopover.hidden) { clearSelection(); return; }
        if (state.sandboxActive) { exitSandbox(false); return; }
        if (state.screensaver) { setScreensaverMode(false); return; }
      } else if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        state.playing = false;
        stopPlayTimer();
        stepForward(false);
        updateTransportUI();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepBackward();
      } else if (e.key === 'Home') {
        jumpToPly(0);
      } else if (e.key === 'End') {
        state.playing = false;
        stopPlayTimer();
        jumpToPly(state.frames.length - 1);
      } else if (e.key === 'v' || e.key === 'V') {
        flipBoard();
      } else if (e.key === 'n' || e.key === 'N') {
        nextGame(e.shiftKey);
      } else if (e.key === 'f' || e.key === 'F') {
        setScreensaverMode(!state.screensaver);
      } else if (e.key === 'l' || e.key === 'L') {
        if (DOM.libraryDrawer.hidden) openLibrary();
        else closeLibrary();
      } else if (e.key === 'q' || e.key === 'Q') {
        DOM.btnQuizToggle.click();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      }
    });
  }

  /* -------------------------------------------------------------------------
   * Bootstrap
   * ----------------------------------------------------------------------- */
  function pickInitialGame(items) {
    if (!items.length) return null;
    for (var i = 0; i < items.length; i++) {
      if (/opera game/i.test(items[i].title || '')) return items[i];
    }
    for (var j = 0; j < items.length; j++) {
      if (/game of the century/i.test(items[j].title || '')) return items[j];
    }
    return items[0];
  }

  function init() {
    if (!Engine || typeof Engine.createPosition !== 'function') {
      DOM.errorTitle.textContent = 'Chess Engine Missing';
      DOM.errorMessage.textContent = 'window.ChessEngine was not found. Make sure chess-engine.js is loaded before chess-study-app.js.';
      DOM.errorOverlay.hidden = false;
      return;
    }
    if (!Library || !Array.isArray(Library.ALL_ITEMS) || !Library.ALL_ITEMS.length) {
      DOM.errorTitle.textContent = 'Chess Library Missing';
      DOM.errorMessage.textContent = 'window.ChessLibrary was not found. Make sure chess-games.js is loaded before chess-study-app.js.';
      DOM.errorOverlay.hidden = false;
      return;
    }

    state.allItems = Library.ALL_ITEMS.slice();
    state.filteredItems = state.allItems.slice();

    setTheme(state.theme);
    updateMuteUI();
    updateQuizHud();
    updateClock();
    setInterval(updateClock, 15000);

    buildSquares();
    populateFilterSelects();
    applyLibraryFilter();
    bindEvents();

    var starter = pickInitialGame(state.allItems);
    loadGame(starter, { autoplay: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
