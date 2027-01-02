/* Brick Racer 9999 — Authentic 9999-in-1 Pocket Handheld LCD Racing Game
 * 100% offline, zero dependencies, classic script (exports window.BrickRacerEngine + module.exports).
 */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'brick-racer-9999-v1';

  var COLS = 11;
  var ROWS = 20;
  var LANES = 3;
  var LANE_WIDTH = 3;
  var CAR_HEIGHT = 4;
  var PLAYER_ROW = 15; // occupies rows 15..18, row 19 is bottom margin
  var PREVIEW_SIZE = 4;
  var CARS_PER_LEVEL = 20;
  var MAX_LEVEL = 10;
  var MAX_SPEED = 10;
  var START_LIVES = 3;
  var CRASH_TICKS = 4;
  var INVULN_TICKS = 10;
  var MAX_AMMO = 3;
  var AMMO_REGEN_TICKS = 5;

  var MODES = {
    classic: {
      id: 'classic',
      shortLabel: 'A · CLASSIC RACE',
      chipLabel: 'A RACE',
      basePoints: 10,
      blastPoints: 0,
      twoCarChance: 0.42,
      minGapStart: 8,
      minGapEnd: 6,
      baseIntervalMs: 210,
      minIntervalMs: 78,
      blaster: false,
    },
    dodger: {
      id: 'dodger',
      shortLabel: 'B · TURBO DODGER',
      chipLabel: 'B DODGE',
      basePoints: 20,
      blastPoints: 0,
      twoCarChance: 0.68,
      minGapStart: 7,
      minGapEnd: 6,
      baseIntervalMs: 172,
      minIntervalMs: 64,
      blaster: false,
    },
    blaster: {
      id: 'blaster',
      shortLabel: 'C · ROAD BLASTER',
      chipLabel: 'C BLAST',
      basePoints: 10,
      blastPoints: 30,
      twoCarChance: 0.56,
      minGapStart: 8,
      minGapEnd: 6,
      baseIntervalMs: 196,
      minIntervalMs: 72,
      blaster: true,
    },
  };

  var MODE_ORDER = ['classic', 'dodger', 'blaster'];

  var SHELLS = [
    { id: 'yellow', label: '90S YELLOW', themeColor: '#d9a416' },
    { id: 'charcoal', label: 'CHARCOAL', themeColor: '#252930' },
    { id: 'grey', label: 'RETRO GREY', themeColor: '#a7a99f' },
    { id: 'navy', label: 'MIDNIGHT NAVY', themeColor: '#162b50' },
  ];

  // Classic 3x4 Formula car pointing UP
  var PLAYER_SPRITE = [
    [0, 1, 0],
    [1, 1, 1],
    [0, 1, 0],
    [1, 0, 1],
  ];

  // Classic 3x4 oncoming car pointing DOWN
  var RIVAL_SPRITE = [
    [1, 0, 1],
    [0, 1, 0],
    [1, 1, 1],
    [0, 1, 0],
  ];

  // Classic alternating blinking crash explosion
  var CRASH_FRAMES = [
    [
      [1, 0, 1],
      [0, 1, 0],
      [1, 0, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [1, 0, 1],
      [0, 1, 0],
      [1, 0, 1],
    ],
  ];

  function laneToCol(lane) {
    return 1 + lane * LANE_WIDTH;
  }

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function defaultPrefs() {
    return {
      shell: 'yellow',
      muted: false,
      mode: 'classic',
      highs: { classic: 0, dodger: 0, blaster: 0 },
    };
  }

  function sanitizePrefs(raw) {
    var base = defaultPrefs();
    if (!raw || typeof raw !== 'object') return base;
    for (var i = 0; i < SHELLS.length; i++) {
      if (SHELLS[i].id === raw.shell) {
        base.shell = raw.shell;
        break;
      }
    }
    if (typeof raw.muted === 'boolean') base.muted = raw.muted;
    if (raw.mode && Object.prototype.hasOwnProperty.call(MODES, raw.mode)) {
      base.mode = raw.mode;
    }
    if (raw.highs && typeof raw.highs === 'object') {
      for (var m = 0; m < MODE_ORDER.length; m++) {
        var key = MODE_ORDER[m];
        var v = Number(raw.highs[key]);
        if (Number.isFinite(v) && v >= 0) {
          base.highs[key] = Math.min(99999, Math.floor(v));
        }
      }
    }
    return base;
  }

  function readStorage(store, key) {
    if (!store || typeof store.getItem !== 'function') return null;
    try {
      var raw = store.getItem(key || STORAGE_KEY);
      if (!raw || typeof raw !== 'string') return null;
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function writeStorage(store, value, key) {
    if (!store || typeof store.setItem !== 'function') return false;
    try {
      store.setItem(key || STORAGE_KEY, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadPrefs(store) {
    return sanitizePrefs(readStorage(store, STORAGE_KEY));
  }

  function savePrefs(store, prefs) {
    return writeStorage(store, sanitizePrefs(prefs), STORAGE_KEY);
  }

  function getModeConfig(modeId) {
    return Object.prototype.hasOwnProperty.call(MODES, modeId) ? MODES[modeId] : MODES.classic;
  }

  function getMinGap(modeCfg, speed) {
    var t = (clamp(speed, 1, MAX_SPEED) - 1) / (MAX_SPEED - 1);
    return Math.round(modeCfg.minGapStart - t * (modeCfg.minGapStart - modeCfg.minGapEnd));
  }

  function getTickIntervalMs(state) {
    var cfg = getModeConfig(state.mode);
    var t = (clamp(state.speed, 1, MAX_SPEED) - 1) / (MAX_SPEED - 1);
    var base = cfg.baseIntervalMs - t * (cfg.baseIntervalMs - cfg.minIntervalMs);
    if (state.turbo && state.status === 'playing' && !state.crashTicks) {
      base = Math.max(34, base * 0.5);
    }
    return Math.round(base);
  }

  function createEmptyGrid(rows, cols) {
    var g = new Array(rows);
    for (var r = 0; r < rows; r++) {
      var row = new Array(cols);
      for (var c = 0; c < cols; c++) row[c] = 0;
      g[r] = row;
    }
    return g;
  }

  function stampSprite(grid, sprite, topRow, leftCol, value) {
    var v = value === undefined ? 1 : value;
    for (var sr = 0; sr < sprite.length; sr++) {
      var gr = topRow + sr;
      if (gr < 0 || gr >= ROWS) continue;
      var line = sprite[sr];
      for (var sc = 0; sc < line.length; sc++) {
        if (!line[sc]) continue;
        var gc = leftCol + sc;
        if (gc < 0 || gc >= COLS) continue;
        grid[gr][gc] = v;
      }
    }
  }

  function createGame(options) {
    var opts = options || {};
    var rng = typeof opts.random === 'function' ? opts.random : Math.random;
    var initialMode = opts.mode && Object.prototype.hasOwnProperty.call(MODES, opts.mode)
      ? opts.mode
      : 'classic';
    var startSpeed = clamp(Math.floor(opts.speed || 1), 1, MAX_SPEED);
    var initialHighs = {
      classic: 0,
      dodger: 0,
      blaster: 0,
    };
    if (opts.highs && typeof opts.highs === 'object') {
      for (var i = 0; i < MODE_ORDER.length; i++) {
        var mk = MODE_ORDER[i];
        var hv = Number(opts.highs[mk]);
        if (Number.isFinite(hv) && hv >= 0) initialHighs[mk] = Math.min(99999, Math.floor(hv));
      }
    }

    var state = {
      mode: initialMode,
      status: 'title', // 'title' | 'playing' | 'paused' | 'gameover'
      playerLane: 1,
      lives: START_LIVES,
      score: 0,
      highScores: initialHighs,
      baseSpeed: startSpeed,
      speed: startSpeed,
      level: 1,
      carsPassed: 0,
      carsBlasted: 0,
      scrollOffset: 0,
      turbo: false,
      crashTicks: 0,
      invulnTicks: 0,
      blinkPhase: 0,
      ammo: MAX_AMMO,
      maxAmmo: MAX_AMMO,
      ammoRegen: 0,
      fireCooldown: 0,
      rivals: [], // { lane, row, passed }
      bolts: [],  // { lane, row }
      pops: [],   // { lane, row, ticks }
      ticks: 0,
      lastOpenLane: 1,
      events: [],
      nextId: 1,
    };

    function emit(name) {
      state.events.push(name);
    }

    function drainEvents() {
      if (!state.events.length) return [];
      var out = state.events.slice();
      state.events.length = 0;
      return out;
    }

    function getHighScore() {
      return state.highScores[state.mode] || 0;
    }

    function addScore(points) {
      if (points <= 0) return;
      state.score = Math.min(99999, state.score + points);
      if (state.score > (state.highScores[state.mode] || 0)) {
        state.highScores[state.mode] = state.score;
      }
    }

    function updateProgression() {
      var targetLevel = clamp(1 + Math.floor(state.carsPassed / CARS_PER_LEVEL), 1, MAX_LEVEL);
      if (targetLevel > state.level) {
        state.level = targetLevel;
        state.speed = clamp(state.baseSpeed + (state.level - 1), 1, MAX_SPEED);
        emit('levelup');
      }
    }

    function setMode(modeId) {
      if (!Object.prototype.hasOwnProperty.call(MODES, modeId)) return false;
      state.mode = modeId;
      if (state.status === 'title' || state.status === 'gameover') {
        state.ammo = state.maxAmmo;
      }
      return true;
    }

    function resetFields(targetStatus) {
      state.status = targetStatus;
      state.playerLane = 1;
      state.lives = START_LIVES;
      state.score = 0;
      state.speed = state.baseSpeed;
      state.level = 1;
      state.carsPassed = 0;
      state.carsBlasted = 0;
      state.scrollOffset = 0;
      state.turbo = false;
      state.crashTicks = 0;
      state.invulnTicks = 0;
      state.blinkPhase = 0;
      state.ammo = state.maxAmmo;
      state.ammoRegen = 0;
      state.fireCooldown = 0;
      state.rivals = [];
      state.bolts = [];
      state.pops = [];
      state.ticks = 0;
      state.lastOpenLane = 1;
      state.events = [];
    }

    function start(modeId) {
      if (modeId && Object.prototype.hasOwnProperty.call(MODES, modeId)) {
        state.mode = modeId;
      }
      resetFields('playing');
      emit('start');
      return state;
    }

    function restart() {
      return start(state.mode);
    }

    function setPaused(paused) {
      if (paused) {
        if (state.status === 'playing') {
          state.status = 'paused';
          state.turbo = false;
          emit('pause');
          return true;
        }
        return false;
      }
      if (state.status === 'paused') {
        state.status = 'playing';
        emit('resume');
        return true;
      }
      return false;
    }

    function togglePause() {
      if (state.status === 'playing') return setPaused(true);
      if (state.status === 'paused') return setPaused(false);
      return false;
    }

    function steer(delta) {
      if (state.status !== 'playing' || state.crashTicks > 0) return false;
      var step = delta < 0 ? -1 : delta > 0 ? 1 : 0;
      if (!step) return false;
      var next = clamp(state.playerLane + step, 0, LANES - 1);
      if (next === state.playerLane) return false;
      state.playerLane = next;
      emit('steer');
      return true;
    }

    function setLane(lane) {
      if (state.status !== 'playing' || state.crashTicks > 0) return false;
      var next = clamp(Math.floor(lane), 0, LANES - 1);
      if (next === state.playerLane) return false;
      state.playerLane = next;
      emit('steer');
      return true;
    }

    function setTurbo(active) {
      if (state.status !== 'playing') {
        state.turbo = false;
        return false;
      }
      state.turbo = Boolean(active);
      return state.turbo;
    }

    function fire() {
      var cfg = getModeConfig(state.mode);
      if (!cfg.blaster) return false;
      if (state.status !== 'playing' || state.crashTicks > 0) return false;
      if (state.ammo <= 0 || state.fireCooldown > 0) return false;

      state.ammo -= 1;
      state.fireCooldown = 1;
      state.bolts.push({
        id: state.nextId++,
        lane: state.playerLane,
        row: PLAYER_ROW - 1,
      });
      emit('laser');
      return true;
    }

    function pickWaveLanes(cfg, topRow) {
      // Always guarantee at least 1 open lane (max 2 rivals per wave)
      // AND if spawning close behind a previous wave (within 2*CAR_HEIGHT - 1),
      // keep at least 1 lane open across BOTH waves so no 4-row band ever walls all 3 lanes!
      var speedFactor = (state.speed - 1) / (MAX_SPEED - 1);
      var twoChance = Math.min(0.82, cfg.twoCarChance + speedFactor * 0.16);
      var spawnTwo = rng() < twoChance;

      var openCandidates = [];
      if (topRow <= 2) {
        var blockedNear = [false, false, false];
        for (var i = 0; i < state.rivals.length; i++) {
          if (state.rivals[i].row <= 2) {
            blockedNear[state.rivals[i].lane] = true;
          }
        }
        for (var l = 0; l < LANES; l++) {
          if (!blockedNear[l]) openCandidates.push(l);
        }
      }
      if (!openCandidates.length) {
        openCandidates = [0, 1, 2];
      }

      var openIdx = Math.floor(rng() * openCandidates.length);
      if (openIdx < 0) openIdx = 0;
      if (openIdx >= openCandidates.length) openIdx = openCandidates.length - 1;
      var openLane = openCandidates[openIdx];
      state.lastOpenLane = openLane;

      var allowedLanes = [];
      for (var k = 0; k < LANES; k++) {
        if (k !== openLane) allowedLanes.push(k);
      }

      if (spawnTwo) {
        return allowedLanes;
      }

      // Single rival car (never occupies the guaranteed open lane)
      var pick = Math.floor(rng() * allowedLanes.length);
      if (pick < 0) pick = 0;
      if (pick >= allowedLanes.length) pick = allowedLanes.length - 1;
      return [allowedLanes[pick]];
    }

    function maybeSpawnWave() {
      var cfg = getModeConfig(state.mode);
      var minGap = getMinGap(cfg, state.speed);

      // Find topmost rival row
      var topRow = Infinity;
      for (var i = 0; i < state.rivals.length; i++) {
        if (state.rivals[i].row < topRow) topRow = state.rivals[i].row;
      }

      // Only spawn when road has enough vertical clearance from the previous wave
      if (topRow !== Infinity && topRow < minGap - CAR_HEIGHT) {
        return false;
      }

      var lanes = pickWaveLanes(cfg, topRow);
      for (var j = 0; j < lanes.length; j++) {
        state.rivals.push({
          id: state.nextId++,
          lane: lanes[j],
          row: -CAR_HEIGHT, // starts inside the 4x4 incoming warning zone!
          passed: false,
        });
      }
      return true;
    }

    function checkBoltHits() {
      var cfg = getModeConfig(state.mode);
      for (var bi = state.bolts.length - 1; bi >= 0; bi--) {
        var bolt = state.bolts[bi];
        var hitIdx = -1;
        for (var ri = 0; ri < state.rivals.length; ri++) {
          var rv = state.rivals[ri];
          if (rv.lane !== bolt.lane) continue;
          if (bolt.row >= rv.row && bolt.row <= rv.row + CAR_HEIGHT - 1) {
            hitIdx = ri;
            break;
          }
        }
        if (hitIdx !== -1) {
          var hit = state.rivals[hitIdx];
          state.pops.push({ lane: hit.lane, row: hit.row + 1, ticks: 2 });
          state.rivals.splice(hitIdx, 1);
          state.bolts.splice(bi, 1);
          var bonus = cfg.blastPoints * (state.turbo ? 2 : 1);
          addScore(bonus);
          state.carsPassed += 1;
          state.carsBlasted += 1;
          emit('blast');
          updateProgression();
        }
      }
    }

    function checkPlayerCollision() {
      if (state.invulnTicks > 0 || state.crashTicks > 0) return false;
      var pTop = PLAYER_ROW;
      var pBottom = PLAYER_ROW + CAR_HEIGHT - 1;
      for (var i = 0; i < state.rivals.length; i++) {
        var rv = state.rivals[i];
        if (rv.lane !== state.playerLane) continue;
        var rTop = rv.row;
        var rBottom = rv.row + CAR_HEIGHT - 1;
        if (rBottom >= pTop && rTop <= pBottom) {
          handleCrash();
          return true;
        }
      }
      return false;
    }

    function handleCrash() {
      state.lives = Math.max(0, state.lives - 1);
      state.turbo = false;
      state.crashTicks = CRASH_TICKS;
      state.invulnTicks = INVULN_TICKS;
      state.bolts.length = 0;
      // Clear rivals overlapping the player zone so respawn is never an unfair trap
      state.rivals = state.rivals.filter(function (rv) {
        return rv.row + CAR_HEIGHT - 1 < PLAYER_ROW - 1 || rv.row > PLAYER_ROW + CAR_HEIGHT;
      });
      if (state.lives <= 0) {
        state.status = 'gameover';
        emit('crash');
        emit('gameover');
      } else {
        emit('crash');
      }
    }

    function tick() {
      if (state.status !== 'playing') {
        if (state.status === 'title') {
          state.scrollOffset = (state.scrollOffset + 1) % 4;
          state.blinkPhase += 1;
          // Gentle demo lane drift on title screen
          if (state.blinkPhase % 16 === 0) {
            state.playerLane = (state.playerLane + 1) % LANES;
          }
        } else if (state.status === 'gameover' && state.crashTicks > 0) {
          state.blinkPhase += 1;
        }
        return state;
      }

      state.ticks += 1;
      state.blinkPhase += 1;

      // Update short blast pop markers
      for (var pi = state.pops.length - 1; pi >= 0; pi--) {
        state.pops[pi].ticks -= 1;
        if (state.pops[pi].ticks <= 0) state.pops.splice(pi, 1);
      }

      // Dramatic blinking explosion pause on non-fatal crash
      if (state.crashTicks > 0) {
        state.crashTicks -= 1;
        return state;
      }

      if (state.invulnTicks > 0) {
        state.invulnTicks -= 1;
      }

      if (state.fireCooldown > 0) {
        state.fireCooldown -= 1;
      }

      var cfg = getModeConfig(state.mode);
      if (cfg.blaster && state.ammo < state.maxAmmo) {
        state.ammoRegen += 1;
        if (state.ammoRegen >= AMMO_REGEN_TICKS) {
          state.ammoRegen = 0;
          state.ammo += 1;
        }
      }

      // Scroll road guardrails downward
      state.scrollOffset = (state.scrollOffset + 1) % 4;

      // Advance bolts upward in two sub-steps to prevent tunneling
      if (state.bolts.length) {
        for (var sub = 0; sub < 2; sub++) {
          for (var bi = state.bolts.length - 1; bi >= 0; bi--) {
            state.bolts[bi].row -= 1;
            if (state.bolts[bi].row < -1) {
              state.bolts.splice(bi, 1);
            }
          }
          checkBoltHits();
        }
      }

      // Advance oncoming rival cars downward
      var overtakes = 0;
      for (var ri = state.rivals.length - 1; ri >= 0; ri--) {
        var rv = state.rivals[ri];
        rv.row += 1;

        if (!rv.passed && rv.row > PLAYER_ROW + CAR_HEIGHT - 1) {
          rv.passed = true;
          overtakes += 1;
          state.carsPassed += 1;
          var pts = cfg.basePoints * (state.turbo ? 2 : 1);
          addScore(pts);
          if (cfg.blaster && state.ammo < state.maxAmmo) {
            state.ammoRegen += 2;
            if (state.ammoRegen >= AMMO_REGEN_TICKS) {
              state.ammoRegen -= AMMO_REGEN_TICKS;
              state.ammo += 1;
            }
          }
          updateProgression();
        }

        if (rv.row >= ROWS) {
          state.rivals.splice(ri, 1);
        }
      }

      if (overtakes > 0) {
        emit('overtake');
      }

      // Re-check bolts in case a rival stepped into a bolt
      if (state.bolts.length) {
        checkBoltHits();
      }

      // Spawn next guaranteed-passable wave
      maybeSpawnWave();

      // Check player collision
      checkPlayerCollision();

      return state;
    }

    function getCellGrid() {
      var grid = createEmptyGrid(ROWS, COLS);

      // Scrolling dashed roadside guardrails (3-on / 1-off)
      for (var r = 0; r < ROWS; r++) {
        var pattern = ((r - state.scrollOffset) % 4 + 4) % 4;
        if (pattern !== 0) {
          grid[r][0] = 1;
          grid[r][COLS - 1] = 1;
        }
      }

      // Oncoming rival cars
      for (var i = 0; i < state.rivals.length; i++) {
        var rv = state.rivals[i];
        stampSprite(grid, RIVAL_SPRITE, rv.row, laneToCol(rv.lane), 1);
      }

      // Mode C laser bolts
      for (var bi = 0; bi < state.bolts.length; bi++) {
        var bolt = state.bolts[bi];
        var bc = laneToCol(bolt.lane) + 1;
        if (bolt.row >= 0 && bolt.row < ROWS) {
          grid[bolt.row][bc] = 1;
        }
        if (bolt.row + 1 >= 0 && bolt.row + 1 < ROWS && bolt.row + 1 < PLAYER_ROW) {
          grid[bolt.row + 1][bc] = 1;
        }
      }

      // Blast pop sparks
      for (var pi = 0; pi < state.pops.length; pi++) {
        var pop = state.pops[pi];
        var pc = laneToCol(pop.lane);
        var frame = pop.ticks % 2 === 0 ? [
          [1, 0, 1],
          [0, 1, 0],
          [1, 0, 1],
        ] : [
          [0, 1, 0],
          [1, 0, 1],
          [0, 1, 0],
        ];
        stampSprite(grid, frame, pop.row, pc, 1);
      }

      // Player car / blinking crash explosion / invulnerability blink
      var pCol = laneToCol(state.playerLane);
      if (state.crashTicks > 0) {
        var expFrame = CRASH_FRAMES[state.blinkPhase % 2];
        stampSprite(grid, expFrame, PLAYER_ROW, pCol, 1);
      } else {
        var visible = state.invulnTicks <= 0 || state.blinkPhase % 2 === 0;
        if (visible) {
          stampSprite(grid, PLAYER_SPRITE, PLAYER_ROW, pCol, 1);
        }
      }

      return grid;
    }

    function getPreviewGrid() {
      // 4x4 incoming lane warning matrix:
      // cols 0, 1, 2 represent lanes 0, 1, 2; col 3 is a tiny scrolling speed bar!
      var p = createEmptyGrid(PREVIEW_SIZE, PREVIEW_SIZE);
      for (var i = 0; i < state.rivals.length; i++) {
        var rv = state.rivals[i];
        // Show rivals approaching the top edge (rows -6..1)
        if (rv.row >= -CAR_HEIGHT - 2 && rv.row <= 2) {
          var mappedRow = rv.row + CAR_HEIGHT;
          for (var d = 0; d < 2; d++) {
            var mr = mappedRow - d;
            if (mr >= 0 && mr < PREVIEW_SIZE) {
              p[mr][rv.lane] = 1;
            }
          }
        }
      }
      // Column 3 pulses with turbo / active lane tick indicator
      if (state.turbo && state.status === 'playing') {
        var lit = state.blinkPhase % 2 === 0 ? 1 : 0;
        for (var r = 0; r < PREVIEW_SIZE; r++) {
          p[r][3] = (r + lit) % 2;
        }
      } else {
        var marker = ((state.scrollOffset) % PREVIEW_SIZE + PREVIEW_SIZE) % PREVIEW_SIZE;
        p[marker][3] = 1;
      }
      return p;
    }

    return {
      state: state,
      start: start,
      restart: restart,
      setMode: setMode,
      setPaused: setPaused,
      togglePause: togglePause,
      steer: steer,
      setLane: setLane,
      setTurbo: setTurbo,
      fire: fire,
      tick: tick,
      drainEvents: drainEvents,
      getHighScore: getHighScore,
      getCellGrid: getCellGrid,
      getPreviewGrid: getPreviewGrid,
      getTickIntervalMs: function () { return getTickIntervalMs(state); },
    };
  }

  var engineApi = {
    STORAGE_KEY: STORAGE_KEY,
    COLS: COLS,
    ROWS: ROWS,
    LANES: LANES,
    LANE_WIDTH: LANE_WIDTH,
    CAR_HEIGHT: CAR_HEIGHT,
    PLAYER_ROW: PLAYER_ROW,
    PREVIEW_SIZE: PREVIEW_SIZE,
    CARS_PER_LEVEL: CARS_PER_LEVEL,
    MAX_LEVEL: MAX_LEVEL,
    MAX_SPEED: MAX_SPEED,
    START_LIVES: START_LIVES,
    MAX_AMMO: MAX_AMMO,
    MODES: MODES,
    MODE_ORDER: MODE_ORDER,
    SHELLS: SHELLS,
    PLAYER_SPRITE: PLAYER_SPRITE,
    RIVAL_SPRITE: RIVAL_SPRITE,
    laneToCol: laneToCol,
    readStorage: readStorage,
    writeStorage: writeStorage,
    loadPrefs: loadPrefs,
    savePrefs: savePrefs,
    getModeConfig: getModeConfig,
    getMinGap: getMinGap,
    getTickIntervalMs: getTickIntervalMs,
    createGame: createGame,
  };

  root.BrickRacerEngine = engineApi;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engineApi;
  }

  // Stop here in Node / headless test environments
  if (typeof document === 'undefined') return;

  /* =====================================================================
   * Browser UI, Authentic Segmented LCD Renderer & Piezo Buzzer Web Audio
   * ===================================================================== */

  var SEG_MAP = {
    '0': 'abcdef',
    '1': 'bc',
    '2': 'abged',
    '3': 'abgcd',
    '4': 'fgbc',
    '5': 'afgcd',
    '6': 'afgecd',
    '7': 'abc',
    '8': 'abcdefg',
    '9': 'abcdfg',
    '-': 'g',
    ' ': '',
  };

  function createPiezoAudio() {
    var ctx = null;
    var masterGain = null;
    var muted = false;
    var turboOsc = null;
    var turboGain = null;
    var turboLfo = null;
    var noiseBuffer = null;

    function ensureContext() {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        try {
          ctx = new AC();
          masterGain = ctx.createGain();
          masterGain.gain.value = muted ? 0 : 0.22;
          masterGain.connect(ctx.destination);
        } catch (_) {
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        try {
          var p = ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        } catch (_) {}
      }
      return ctx;
    }

    function getNoiseBuffer(ac) {
      if (noiseBuffer) return noiseBuffer;
      var len = Math.floor(ac.sampleRate * 0.25);
      var buf = ac.createBuffer(1, len, ac.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      noiseBuffer = buf;
      return buf;
    }

    function tone(freq, dur, delay, type, gainVal, slideTo) {
      if (muted) return;
      var ac = ensureContext();
      if (!ac || !masterGain) return;
      var t0 = ac.currentTime + (delay || 0);
      var osc = ac.createOscillator();
      var g = ac.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
      }
      var peak = gainVal === undefined ? 0.45 : gainVal;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    function noise(dur, delay, gainVal, filterHz) {
      if (muted) return;
      var ac = ensureContext();
      if (!ac || !masterGain) return;
      var t0 = ac.currentTime + (delay || 0);
      var src = ac.createBufferSource();
      src.buffer = getNoiseBuffer(ac);
      var filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz || 1400, t0);
      filter.frequency.exponentialRampToValueAtTime(220, t0 + dur);
      var g = ac.createGain();
      g.gain.setValueAtTime(gainVal || 0.5, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    }

    function stopTurboHum() {
      if (turboLfo) {
        try { turboLfo.stop(); } catch (_) {}
        try { turboLfo.disconnect(); } catch (_) {}
        turboLfo = null;
      }
      if (turboOsc) {
        try { turboOsc.stop(); } catch (_) {}
        try { turboOsc.disconnect(); } catch (_) {}
        turboOsc = null;
      }
      if (turboGain) {
        try { turboGain.disconnect(); } catch (_) {}
        turboGain = null;
      }
    }

    function setTurboHum(active) {
      if (!active || muted) {
        stopTurboHum();
        return;
      }
      var ac = ensureContext();
      if (!ac || !masterGain || turboOsc) return;
      try {
        turboOsc = ac.createOscillator();
        turboGain = ac.createGain();
        turboLfo = ac.createOscillator();
        var lfoGain = ac.createGain();

        turboOsc.type = 'sawtooth';
        turboOsc.frequency.value = 118;
        turboGain.gain.value = 0.085;

        turboLfo.type = 'square';
        turboLfo.frequency.value = 18;
        lfoGain.gain.value = 28;

        turboLfo.connect(lfoGain);
        lfoGain.connect(turboOsc.frequency);
        turboOsc.connect(turboGain);
        turboGain.connect(masterGain);

        turboLfo.start();
        turboOsc.start();
      } catch (_) {
        stopTurboHum();
      }
    }

    function play(sfx) {
      if (muted) return;
      switch (sfx) {
        case 'click':
          tone(1040, 0.03, 0, 'square', 0.22);
          break;
        case 'steer':
          tone(760, 0.032, 0, 'square', 0.26, 980);
          break;
        case 'overtake':
          tone(660, 0.045, 0, 'square', 0.22);
          tone(990, 0.055, 0.045, 'square', 0.24);
          break;
        case 'laser':
          tone(1520, 0.09, 0, 'square', 0.34, 300);
          break;
        case 'blast':
          noise(0.11, 0, 0.55, 1900);
          tone(220, 0.09, 0, 'sawtooth', 0.35, 75);
          break;
        case 'crash':
          stopTurboHum();
          noise(0.24, 0, 0.72, 1600);
          tone(190, 0.22, 0, 'sawtooth', 0.42, 48);
          tone(120, 0.18, 0.06, 'square', 0.3, 55);
          break;
        case 'start':
          tone(523, 0.07, 0.0, 'square', 0.32);
          tone(659, 0.07, 0.08, 'square', 0.32);
          tone(784, 0.07, 0.16, 'square', 0.34);
          tone(1047, 0.16, 0.24, 'square', 0.38);
          break;
        case 'levelup':
          tone(587, 0.06, 0.0, 'square', 0.32);
          tone(784, 0.06, 0.07, 'square', 0.34);
          tone(988, 0.06, 0.14, 'square', 0.36);
          tone(1175, 0.15, 0.21, 'square', 0.4);
          break;
        case 'pause':
          stopTurboHum();
          tone(520, 0.06, 0, 'square', 0.25);
          tone(392, 0.07, 0.07, 'square', 0.25);
          break;
        case 'resume':
          tone(392, 0.06, 0, 'square', 0.25);
          tone(520, 0.07, 0.07, 'square', 0.25);
          break;
        case 'gameover':
          stopTurboHum();
          tone(523, 0.11, 0.0, 'square', 0.35);
          tone(440, 0.11, 0.13, 'square', 0.34);
          tone(392, 0.12, 0.26, 'square', 0.34);
          tone(294, 0.28, 0.4, 'square', 0.36, 220);
          break;
        default:
          break;
      }
    }

    function setMuted(next) {
      muted = Boolean(next);
      if (masterGain && ctx) {
        masterGain.gain.setValueAtTime(muted ? 0 : 0.22, ctx.currentTime);
      }
      if (muted) stopTurboHum();
    }

    return {
      unlock: ensureContext,
      play: play,
      setMuted: setMuted,
      isMuted: function () { return muted; },
      setTurboHum: setTurboHum,
      stopTurboHum: stopTurboHum,
    };
  }

  function init() {
    var store;
    try { store = root.localStorage; } catch (_) { store = null; }
    var prefs = loadPrefs(store);
    var game = createGame({ mode: prefs.mode, highs: prefs.highs });
    var audio = createPiezoAudio();
    audio.setMuted(prefs.muted);

    // DOM refs
    var body = document.body;
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    var shellLabel = document.getElementById('shell-label');
    var modeIndicator = document.getElementById('mode-indicator');
    var powerLed = document.getElementById('power-led');

    var lcdCanvas = document.getElementById('lcd-canvas');
    var lcdCtx = lcdCanvas.getContext('2d');
    var previewCanvas = document.getElementById('preview-canvas');
    var previewCtx = previewCanvas.getContext('2d');
    var lcdTouchZone = document.getElementById('lcd-touch-zone');

    var overlay = document.getElementById('lcd-overlay');
    var ovKicker = document.getElementById('ov-kicker');
    var ovTitle = document.getElementById('ov-title');
    var ovSub = document.getElementById('ov-sub');
    var ovModeRow = document.getElementById('ov-mode-row');
    var ovStats = document.getElementById('ov-stats');
    var ovScore = document.getElementById('ov-score');
    var ovBest = document.getElementById('ov-best');
    var ovHint = document.getElementById('ov-hint');
    var btnStart = document.getElementById('btn-start');

    var segHi = document.getElementById('seg-hi');
    var segScore = document.getElementById('seg-score');
    var segSpeed = document.getElementById('seg-speed');
    var segLevel = document.getElementById('seg-level');
    var livesRow = document.getElementById('lives-row');
    var ammoRow = document.getElementById('ammo-row');
    var ammoPips = ammoRow ? Array.prototype.slice.call(ammoRow.querySelectorAll('.ammo-pip')) : [];

    var iconTurbo = document.getElementById('icon-turbo');
    var iconSound = document.getElementById('icon-sound');
    var iconPause = document.getElementById('icon-pause');

    var btnPause = document.getElementById('btn-pause');
    var btnSound = document.getElementById('btn-sound');
    var btnMode = document.getElementById('btn-mode');
    var btnReset = document.getElementById('btn-reset');
    var btnShell = document.getElementById('btn-shell');
    var btnLeft = document.getElementById('btn-left');
    var btnRight = document.getElementById('btn-right');
    var btnAction = document.getElementById('btn-action');
    var btnFire = document.getElementById('btn-fire');
    var actionLabel = document.getElementById('action-label');
    var actionSub = document.getElementById('action-sub');
    var legendFire = document.getElementById('legend-fire');

    // Build 7-segment DOM digits once (zero GC during 60fps loop!)
    function buildSegDisplay(el) {
      var count = Number(el.getAttribute('data-digits')) || 5;
      var digits = [];
      el.innerHTML = '';
      var segNames = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
      for (var i = 0; i < count; i++) {
        var box = document.createElement('span');
        box.className = 'seg-digit';
        var map = {};
        for (var s = 0; s < segNames.length; s++) {
          var seg = document.createElement('i');
          seg.className = 's-' + segNames[s];
          box.appendChild(seg);
          map[segNames[s]] = seg;
        }
        el.appendChild(box);
        digits.push(map);
      }
      return { el: el, count: count, digits: digits, last: '' };
    }

    function updateSegDisplay(disp, value, padChar) {
      var max = Math.pow(10, disp.count) - 1;
      var n = clamp(Math.floor(value || 0), 0, max);
      var str = String(n);
      while (str.length < disp.count) str = (padChar || '0') + str;
      if (str === disp.last) return;
      disp.last = str;
      for (var i = 0; i < disp.count; i++) {
        var mask = SEG_MAP[str.charAt(i)] || '';
        var map = disp.digits[i];
        var keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
        for (var k = 0; k < keys.length; k++) {
          var name = keys[k];
          var on = mask.indexOf(name) !== -1;
          map[name].classList.toggle('on', on);
        }
      }
    }

    var dHi = buildSegDisplay(segHi);
    var dScore = buildSegDisplay(segScore);
    var dSpeed = buildSegDisplay(segSpeed);
    var dLevel = buildSegDisplay(segLevel);

    // Build mini pixel life cars once
    var lifeCars = [];
    for (var lc = 0; lc < START_LIVES; lc++) {
      var car = document.createElement('div');
      car.className = 'life-car';
      for (var sr = 0; sr < PLAYER_SPRITE.length; sr++) {
        for (var sc = 0; sc < PLAYER_SPRITE[sr].length; sc++) {
          var px = document.createElement('span');
          if (PLAYER_SPRITE[sr][sc]) px.className = 'px';
          car.appendChild(px);
        }
      }
      livesRow.appendChild(car);
      lifeCars.push(car);
    }

    // Mode chip refs
    var modeChips = Array.prototype.slice.call(ovModeRow.querySelectorAll('.ov-chip'));

    // Cache DOM values so we only write on real change
    var cache = {
      lives: -1,
      ammo: -1,
      turbo: null,
      muted: null,
      paused: null,
      status: '',
      mode: '',
      shell: '',
      hi: -1,
      score: -1,
      speed: -1,
      level: -1,
    };

    function persistPrefs() {
      prefs.highs = {
        classic: game.state.highScores.classic || 0,
        dodger: game.state.highScores.dodger || 0,
        blaster: game.state.highScores.blaster || 0,
      };
      savePrefs(store, prefs);
    }

    function applyShell(shellId) {
      var found = SHELLS[0];
      for (var i = 0; i < SHELLS.length; i++) {
        if (SHELLS[i].id === shellId) {
          found = SHELLS[i];
          break;
        }
      }
      prefs.shell = found.id;
      body.setAttribute('data-shell', found.id);
      if (shellLabel) shellLabel.textContent = found.label;
      if (themeMeta) themeMeta.setAttribute('content', found.themeColor);
      cache.shell = found.id;
      persistPrefs();
    }

    function cycleShell() {
      var idx = 0;
      for (var i = 0; i < SHELLS.length; i++) {
        if (SHELLS[i].id === prefs.shell) {
          idx = i;
          break;
        }
      }
      var next = SHELLS[(idx + 1) % SHELLS.length];
      applyShell(next.id);
      audio.play('click');
    }

    function applyMode(modeId, announce) {
      if (!game.setMode(modeId)) return;
      prefs.mode = modeId;
      body.setAttribute('data-mode', modeId);
      var cfg = getModeConfig(modeId);
      if (modeIndicator) modeIndicator.textContent = cfg.shortLabel;

      for (var i = 0; i < modeChips.length; i++) {
        var chip = modeChips[i];
        chip.classList.toggle('is-active', chip.getAttribute('data-mode') === modeId);
      }

      // Ergonomic thumb button roles: star action on the big button!
      if (cfg.blaster) {
        actionLabel.textContent = 'FIRE';
        actionSub.textContent = 'TAP';
        btnAction.setAttribute('aria-label', 'Fire pixel bolt');
        btnFire.innerHTML = '<span class="aux-label">TRB</span>';
        btnFire.setAttribute('aria-label', 'Hold for turbo boost');
        if (legendFire) legendFire.textContent = 'SPACE/Z FIRE';
      } else {
        actionLabel.textContent = 'TURBO';
        actionSub.textContent = 'HOLD';
        btnAction.setAttribute('aria-label', 'Hold for turbo boost');
        if (legendFire) legendFire.textContent = 'UP/W/SPACE TURBO';
      }

      persistPrefs();
      if (announce) audio.play('click');
    }

    function cycleMode() {
      var idx = MODE_ORDER.indexOf(game.state.mode);
      var nextId = MODE_ORDER[(idx + 1) % MODE_ORDER.length];
      if (game.state.status === 'playing' || game.state.status === 'paused') {
        applyMode(nextId, false);
        startOrRestart();
      } else {
        applyMode(nextId, true);
        syncUI();
      }
    }

    function toggleMute() {
      prefs.muted = !prefs.muted;
      audio.setMuted(prefs.muted);
      persistPrefs();
      if (!prefs.muted) audio.play('click');
      syncUI();
    }

    function syncUI() {
      var s = game.state;
      var hi = game.getHighScore();

      updateSegDisplay(dHi, hi, '0');
      updateSegDisplay(dScore, s.score, '0');
      updateSegDisplay(dSpeed, s.speed, '0');
      updateSegDisplay(dLevel, s.level, '0');

      if (cache.hi !== hi) {
        cache.hi = hi;
        segHi.setAttribute('aria-label', 'High score ' + hi);
      }
      if (cache.score !== s.score) {
        cache.score = s.score;
        segScore.setAttribute('aria-label', 'Score ' + s.score);
      }
      if (cache.speed !== s.speed) {
        cache.speed = s.speed;
        segSpeed.setAttribute('aria-label', 'Speed ' + s.speed);
      }
      if (cache.level !== s.level) {
        cache.level = s.level;
        segLevel.setAttribute('aria-label', 'Level ' + s.level);
      }

      if (cache.lives !== s.lives) {
        cache.lives = s.lives;
        for (var i = 0; i < lifeCars.length; i++) {
          lifeCars[i].classList.toggle('is-lost', i >= s.lives);
        }
        livesRow.setAttribute('aria-label', s.lives + ' lives remaining');
      }

      if (cache.ammo !== s.ammo) {
        cache.ammo = s.ammo;
        for (var a = 0; a < ammoPips.length; a++) {
          ammoPips[a].classList.toggle('is-on', a < s.ammo);
        }
        ammoRow.setAttribute('aria-label', 'Blaster charge ' + s.ammo + ' of ' + s.maxAmmo);
      }

      var turboOn = s.turbo && s.status === 'playing' && !s.crashTicks;
      if (cache.turbo !== turboOn) {
        cache.turbo = turboOn;
        iconTurbo.classList.toggle('is-on', turboOn);
      }
      audio.setTurboHum(turboOn);

      var soundOn = !prefs.muted;
      if (cache.muted !== soundOn) {
        cache.muted = soundOn;
        iconSound.classList.toggle('is-on', soundOn);
        btnSound.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      }

      var isPaused = s.status === 'paused';
      if (cache.paused !== isPaused) {
        cache.paused = isPaused;
        iconPause.classList.toggle('is-on', isPaused);
      }

      powerLed.classList.toggle('is-on', s.status === 'playing');

      if (cache.status !== s.status || cache.mode !== s.mode) {
        cache.status = s.status;
        cache.mode = s.mode;
        if (s.status === 'playing') {
          overlay.classList.add('is-hidden');
        } else if (s.status === 'title') {
          overlay.classList.remove('is-hidden');
          ovKicker.textContent = 'POCKET 9999';
          ovTitle.textContent = 'BRICK RACER';
          ovSub.textContent = getModeConfig(s.mode).shortLabel;
          ovModeRow.hidden = false;
          ovStats.hidden = true;
          btnStart.textContent = 'PLAY';
          ovHint.textContent = 'TAP PLAY OR SPACE';
        } else if (s.status === 'paused') {
          overlay.classList.remove('is-hidden');
          ovKicker.textContent = 'LCD PAUSED';
          ovTitle.textContent = 'PAUSED';
          ovSub.textContent = 'PRESS S/P TO RESUME';
          ovModeRow.hidden = true;
          ovStats.hidden = true;
          btnStart.textContent = 'RESUME';
          ovHint.textContent = 'P / ESC / S/P';
        } else if (s.status === 'gameover') {
          overlay.classList.remove('is-hidden');
          ovKicker.textContent = 'CRASHED OUT';
          ovTitle.textContent = 'GAME OVER';
          ovSub.textContent = getModeConfig(s.mode).shortLabel;
          ovModeRow.hidden = false;
          ovStats.hidden = false;
          ovScore.textContent = pad5(s.score);
          ovBest.textContent = pad5(hi);
          btnStart.textContent = 'RACE AGAIN';
          ovHint.textContent = 'TAP OR PRESS R';
        }
      }
    }

    function pad5(n) {
      var str = String(clamp(Math.floor(n || 0), 0, 99999));
      while (str.length < 5) str = '0' + str;
      return str;
    }

    // DPR-capped segmented LCD renderer (locked <= 2x for silky iPhone 60fps!)
    var mainMetrics = { w: 220, h: 400, cell: 18, gap: 2, ox: 0, oy: 0 };
    var previewMetrics = { w: 64, h: 64, cell: 13, gap: 2, ox: 2, oy: 2 };

    function resizeCanvases() {
      var dpr = Math.min(root.devicePixelRatio || 1, 2);

      // Main 11x20 dot matrix canvas
      var mw = Math.max(120, Math.floor(lcdTouchZone.clientWidth));
      var mh = Math.max(200, Math.floor(lcdTouchZone.clientHeight));
      lcdCanvas.width = Math.round(mw * dpr);
      lcdCanvas.height = Math.round(mh * dpr);
      lcdCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var pad = 4;
      var cellSize = Math.floor(Math.min((mw - pad * 2) / COLS, (mh - pad * 2) / ROWS));
      if (cellSize < 6) cellSize = 6;
      var gap = cellSize >= 14 ? 2 : 1;
      var gridW = COLS * cellSize;
      var gridH = ROWS * cellSize;
      mainMetrics.w = mw;
      mainMetrics.h = mh;
      mainMetrics.cell = cellSize;
      mainMetrics.gap = gap;
      mainMetrics.ox = Math.floor((mw - gridW) / 2);
      mainMetrics.oy = Math.floor((mh - gridH) / 2);

      // 4x4 incoming lane warning mini-matrix
      var pw = Math.max(40, Math.floor(previewCanvas.clientWidth || 52));
      var ph = Math.max(40, Math.floor(previewCanvas.clientHeight || 52));
      previewCanvas.width = Math.round(pw * dpr);
      previewCanvas.height = Math.round(ph * dpr);
      previewCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var pCell = Math.floor(Math.min((pw - 4) / PREVIEW_SIZE, (ph - 4) / PREVIEW_SIZE));
      if (pCell < 6) pCell = 6;
      var pGap = pCell >= 10 ? 2 : 1;
      previewMetrics.w = pw;
      previewMetrics.h = ph;
      previewMetrics.cell = pCell;
      previewMetrics.gap = pGap;
      previewMetrics.ox = Math.floor((pw - PREVIEW_SIZE * pCell) / 2);
      previewMetrics.oy = Math.floor((ph - PREVIEW_SIZE * pCell) / 2);
    }

    function drawSegmentedMatrix(ctx, grid, rows, cols, m) {
      ctx.clearRect(0, 0, m.w, m.h);

      var cell = m.cell;
      var gap = m.gap;
      var box = cell - gap;
      var inset = Math.max(2, Math.floor(box * 0.2));
      var inner = Math.max(2, box - inset * 2);
      var strokeW = box >= 12 ? 1.5 : 1;
      var shadowOff = box >= 12 ? 1.4 : 0.8;

      // Subtle lane divider ticks at top/bottom background (barely visible LCD trace)
      if (cols === COLS) {
        ctx.fillStyle = 'rgba(17, 27, 18, 0.045)';
        ctx.fillRect(m.ox + laneToCol(1) * cell - Math.floor(gap / 2), m.oy, 1, rows * cell);
        ctx.fillRect(m.ox + laneToCol(2) * cell - Math.floor(gap / 2), m.oy, 1, rows * cell);
      }

      // Pass 1: Faint unlit ghost LCD segments in every cell
      ctx.strokeStyle = 'rgba(17, 27, 18, 0.085)';
      ctx.fillStyle = 'rgba(17, 27, 18, 0.065)';
      ctx.lineWidth = strokeW;
      for (var r = 0; r < rows; r++) {
        var y = m.oy + r * cell + Math.floor(gap / 2);
        for (var c = 0; c < cols; c++) {
          if (grid[r][c]) continue;
          var x = m.ox + c * cell + Math.floor(gap / 2);
          ctx.strokeRect(x + strokeW * 0.5, y + strokeW * 0.5, box - strokeW, box - strokeW);
          ctx.fillRect(x + inset, y + inset, inner, inner);
        }
      }

      // Pass 2: Subtle diagonal shadow behind lit pixels (authentic TN LCD glass depth!)
      ctx.fillStyle = 'rgba(17, 27, 18, 0.16)';
      for (var rs = 0; rs < rows; rs++) {
        var ys = m.oy + rs * cell + Math.floor(gap / 2) + shadowOff;
        for (var cs = 0; cs < cols; cs++) {
          if (!grid[rs][cs]) continue;
          var xs = m.ox + cs * cell + Math.floor(gap / 2) + shadowOff;
          ctx.fillRect(xs, ys, box, box);
        }
      }

      // Pass 3: Crisp double-framed lit pixel blocks
      ctx.strokeStyle = '#111b12';
      ctx.fillStyle = '#111b12';
      ctx.lineWidth = strokeW;
      for (var rl = 0; rl < rows; rl++) {
        var yl = m.oy + rl * cell + Math.floor(gap / 2);
        for (var cl = 0; cl < cols; cl++) {
          if (!grid[rl][cl]) continue;
          var xl = m.ox + cl * cell + Math.floor(gap / 2);
          ctx.strokeRect(xl + strokeW * 0.5, yl + strokeW * 0.5, box - strokeW, box - strokeW);
          ctx.fillRect(xl + inset, yl + inset, inner, inner);
        }
      }
    }

    function render() {
      drawSegmentedMatrix(lcdCtx, game.getCellGrid(), ROWS, COLS, mainMetrics);
      drawSegmentedMatrix(previewCtx, game.getPreviewGrid(), PREVIEW_SIZE, PREVIEW_SIZE, previewMetrics);
    }

    function handleEngineEvents() {
      var events = game.drainEvents();
      var scoreChanged = false;
      for (var i = 0; i < events.length; i++) {
        var ev = events[i];
        audio.play(ev);
        if (ev === 'gameover' || ev === 'levelup') scoreChanged = true;
      }
      if (scoreChanged || game.state.score >= game.getHighScore()) {
        persistPrefs();
      }
    }

    function startOrRestart() {
      audio.unlock();
      if (game.state.status === 'paused') {
        game.setPaused(false);
      } else {
        game.start(game.state.mode);
      }
      syncTurboState();
      handleEngineEvents();
      syncUI();
      render();
    }

    // Active hold inputs tracking
    var holds = {
      turboBtn: false,
      turboKey: false,
      auxTurbo: false,
    };

    function syncTurboState() {
      var active = holds.turboBtn || holds.turboKey || holds.auxTurbo;
      game.setTurbo(active);
    }

    function clearHolds() {
      holds.turboBtn = false;
      holds.turboKey = false;
      holds.auxTurbo = false;
      game.setTurbo(false);
      btnAction.classList.remove('is-pressed');
      btnFire.classList.remove('is-pressed');
      audio.stopTurboHum();
    }

    function triggerSteer(delta) {
      audio.unlock();
      if (game.state.status !== 'playing') return;
      if (game.steer(delta)) {
        handleEngineEvents();
        render();
      }
    }

    function triggerFire() {
      audio.unlock();
      if (game.state.status !== 'playing') return;
      if (game.fire()) {
        handleEngineEvents();
        syncUI();
        render();
      }
    }

    // Global audio unlock on first user interaction (iOS Safari!)
    function unlockOnce() {
      audio.unlock();
    }
    document.addEventListener('touchstart', unlockOnce, { passive: true, once: true });
    document.addEventListener('pointerdown', unlockOnce, { passive: true, once: true });

    // Prevent pinch/scroll bounce on buttons
    function bindPressButton(el, onDown, onUp) {
      var activeId = null;
      el.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        audio.unlock();
        if (activeId !== null) return;
        activeId = e.pointerId;
        el.classList.add('is-pressed');
        if (typeof el.setPointerCapture === 'function') {
          try { el.setPointerCapture(e.pointerId); } catch (_) {}
        }
        onDown();
      });
      function release(e) {
        if (activeId !== null && e.pointerId !== undefined && e.pointerId !== activeId) return;
        activeId = null;
        el.classList.remove('is-pressed');
        if (onUp) onUp();
      }
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
    }

    // Tactile steering buttons
    bindPressButton(btnLeft, function () { triggerSteer(-1); });
    bindPressButton(btnRight, function () { triggerSteer(1); });

    // Primary chunky right thumb button: TURBO in A/B, FIRE in C!
    bindPressButton(
      btnAction,
      function () {
        if (game.state.status === 'title' || game.state.status === 'gameover') {
          startOrRestart();
          return;
        }
        if (game.state.status === 'paused') {
          game.setPaused(false);
          handleEngineEvents();
          syncUI();
          return;
        }
        if (getModeConfig(game.state.mode).blaster) {
          triggerFire();
        } else {
          holds.turboBtn = true;
          syncTurboState();
          syncUI();
        }
      },
      function () {
        if (holds.turboBtn) {
          holds.turboBtn = false;
          syncTurboState();
          syncUI();
        }
      }
    );

    // Secondary pill button (visible in Mode C): hold for TURBO!
    bindPressButton(
      btnFire,
      function () {
        if (getModeConfig(game.state.mode).blaster) {
          holds.auxTurbo = true;
          syncTurboState();
          syncUI();
        } else {
          triggerFire();
        }
      },
      function () {
        if (holds.auxTurbo) {
          holds.auxTurbo = false;
          syncTurboState();
          syncUI();
        }
      }
    );

    // System rubber buttons
    btnStart.addEventListener('click', function (e) {
      e.preventDefault();
      startOrRestart();
    });

    btnPause.addEventListener('click', function (e) {
      e.preventDefault();
      audio.unlock();
      if (game.state.status === 'title' || game.state.status === 'gameover') {
        startOrRestart();
      } else {
        clearHolds();
        game.togglePause();
        handleEngineEvents();
        syncUI();
      }
    });

    btnSound.addEventListener('click', function (e) {
      e.preventDefault();
      audio.unlock();
      toggleMute();
    });

    btnMode.addEventListener('click', function (e) {
      e.preventDefault();
      audio.unlock();
      clearHolds();
      cycleMode();
    });

    btnReset.addEventListener('click', function (e) {
      e.preventDefault();
      audio.unlock();
      clearHolds();
      game.restart();
      handleEngineEvents();
      syncUI();
      render();
    });

    btnShell.addEventListener('click', function (e) {
      e.preventDefault();
      audio.unlock();
      cycleShell();
    });

    for (var mc = 0; mc < modeChips.length; mc++) {
      modeChips[mc].addEventListener('click', function (e) {
        e.preventDefault();
        audio.unlock();
        var nextMode = this.getAttribute('data-mode');
        applyMode(nextMode, true);
        syncUI();
        render();
      });
    }

    // Swipe left/right (plus optional tap side) on the LCD screen
    var swipeStartX = 0;
    var swipeStartY = 0;
    var swipeLastX = 0;
    var swipeActive = false;
    var swipeMoved = false;

    lcdTouchZone.addEventListener('pointerdown', function (e) {
      if (game.state.status !== 'playing') return;
      if (e.target.closest && e.target.closest('.lcd-overlay')) return;
      audio.unlock();
      swipeActive = true;
      swipeMoved = false;
      swipeStartX = e.clientX;
      swipeStartY = e.clientY;
      swipeLastX = e.clientX;
    });

    lcdTouchZone.addEventListener('pointermove', function (e) {
      if (!swipeActive || game.state.status !== 'playing') return;
      var dx = e.clientX - swipeLastX;
      var totalDy = Math.abs(e.clientY - swipeStartY);
      if (Math.abs(dx) >= 24 && Math.abs(dx) >= totalDy * 0.6) {
        triggerSteer(dx > 0 ? 1 : -1);
        swipeLastX = e.clientX;
        swipeMoved = true;
      }
    });

    function endSwipe(e) {
      if (!swipeActive) return;
      swipeActive = false;
      if (!swipeMoved && game.state.status === 'playing') {
        // Quick tap on left/right side of LCD shifts lane naturally
        var rect = lcdTouchZone.getBoundingClientRect();
        var relX = e.clientX - rect.left;
        if (Math.abs(e.clientX - swipeStartX) < 10 && Math.abs(e.clientY - swipeStartY) < 10) {
          var lane = Math.floor((relX / rect.width) * LANES);
          if (game.setLane(lane)) {
            handleEngineEvents();
            render();
          }
        }
      }
    }

    lcdTouchZone.addEventListener('pointerup', endSwipe);
    lcdTouchZone.addEventListener('pointercancel', function () { swipeActive = false; });

    // Keyboard controls
    var heldKeys = {};
    window.addEventListener('keydown', function (e) {
      var k = e.key;
      var code = e.code;
      var prevent = (
        k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown' ||
        k === ' ' || code === 'Space'
      );
      if (prevent) e.preventDefault();

      audio.unlock();

      if (k === 'm' || k === 'M') {
        if (!e.repeat) toggleMute();
        return;
      }
      if (k === 't' || k === 'T') {
        if (!e.repeat) cycleShell();
        return;
      }
      if (k === 'g' || k === 'G') {
        if (!e.repeat) { clearHolds(); cycleMode(); }
        return;
      }
      if (k === 'p' || k === 'P' || k === 'Escape') {
        if (!e.repeat) {
          if (game.state.status === 'playing' || game.state.status === 'paused') {
            clearHolds();
            game.togglePause();
            handleEngineEvents();
            syncUI();
          }
        }
        return;
      }
      if (k === 'r' || k === 'R') {
        if (!e.repeat) {
          clearHolds();
          game.restart();
          handleEngineEvents();
          syncUI();
          render();
        }
        return;
      }

      if (game.state.status === 'title' || game.state.status === 'gameover') {
        if (!e.repeat && (k === ' ' || code === 'Space' || k === 'Enter')) {
          startOrRestart();
        }
        return;
      }

      if (game.state.status !== 'playing') return;

      if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        if (!e.repeat) {
          btnLeft.classList.add('is-pressed');
          triggerSteer(-1);
        }
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        if (!e.repeat) {
          btnRight.classList.add('is-pressed');
          triggerSteer(1);
        }
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'Shift') {
        heldKeys[code || k] = true;
        holds.turboKey = true;
        syncTurboState();
        syncUI();
      } else if (k === ' ' || code === 'Space') {
        if (getModeConfig(game.state.mode).blaster) {
          if (!e.repeat) {
            btnAction.classList.add('is-pressed');
            triggerFire();
          }
        } else {
          heldKeys[code || k] = true;
          holds.turboKey = true;
          btnAction.classList.add('is-pressed');
          syncTurboState();
          syncUI();
        }
      } else if (k === 'z' || k === 'Z' || k === 'x' || k === 'X' || k === 'j' || k === 'J' || k === 'k' || k === 'K') {
        if (!e.repeat) triggerFire();
      }
    });

    window.addEventListener('keyup', function (e) {
      var k = e.key;
      var code = e.code;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        btnLeft.classList.remove('is-pressed');
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        btnRight.classList.remove('is-pressed');
      } else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'Shift') {
        delete heldKeys[code || k];
        holds.turboKey = Object.keys(heldKeys).length > 0;
        syncTurboState();
        syncUI();
      } else if (k === ' ' || code === 'Space') {
        delete heldKeys[code || k];
        btnAction.classList.remove('is-pressed');
        if (!getModeConfig(game.state.mode).blaster) {
          holds.turboKey = Object.keys(heldKeys).length > 0;
          syncTurboState();
          syncUI();
        }
      }
    });

    // Clean audio & hold state when switching apps / locking iPhone
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        clearHolds();
        if (game.state.status === 'playing') {
          game.setPaused(true);
          syncUI();
        }
      }
    });
    window.addEventListener('blur', function () {
      heldKeys = {};
      clearHolds();
    });
    window.addEventListener('resize', function () {
      resizeCanvases();
      render();
    });

    // Apply saved shell & mode before first paint
    applyShell(prefs.shell);
    applyMode(prefs.mode, false);
    resizeCanvases();
    syncUI();
    render();

    // Locked fixed-step accumulator driving 60fps smooth LCD updates
    var lastTime = performance.now ? performance.now() : Date.now();
    var accumulator = 0;

    function frame(now) {
      var ts = typeof now === 'number' ? now : Date.now();
      var dt = ts - lastTime;
      lastTime = ts;
      if (dt > 50) dt = 50;
      if (dt < 0) dt = 0;

      var stepMs = game.state.status === 'title' ? 160 : getTickIntervalMs(game.state);
      accumulator += dt;

      var stepped = false;
      var safety = 0;
      while (accumulator >= stepMs && safety < 4) {
        accumulator -= stepMs;
        game.tick();
        stepped = true;
        safety += 1;
        stepMs = game.state.status === 'title' ? 160 : getTickIntervalMs(game.state);
      }

      if (stepped) {
        handleEngineEvents();
        syncUI();
        render();
      } else if (game.state.crashTicks > 0 && game.state.status === 'gameover') {
        // Keep fatal crash explosion subtly blinking even after gameover
        var prevBlink = Math.floor((ts - dt) / 160);
        var curBlink = Math.floor(ts / 160);
        if (curBlink !== prevBlink) {
          game.state.blinkPhase += 1;
          render();
        }
      }

      root.requestAnimationFrame(frame);
    }

    root.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
