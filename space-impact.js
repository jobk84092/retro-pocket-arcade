/* Nokia 3310 / 1100 Space Impact — 100% offline engine + renderer + controls */
(function (globalScope) {
  'use strict';

  var CONSTANTS = {
    WIDTH: 120,
    HEIGHT: 68,
    HUD_HEIGHT: 9,
    PLAY_TOP: 9,
    PLAY_BOTTOM: 67,
    PLAYER_W: 11,
    PLAYER_H: 7,
    PLAYER_SPEED: 46, // virtual px/sec
    PLAYER_FIRE_COOLDOWN: 195, // ms
    RAPID_FIRE_COOLDOWN: 125, // ms
    MISSILE_COOLDOWN: 350, // ms
    INVULN_MS: 1800,
    RAPID_DURATION_MS: 9000,
    STAGE_DURATION_MS: 19000,
    STAGE_CLEAR_MS: 2200,
    BOSS_DEATH_MS: 1700,
    MAX_LIVES: 5,
    START_LIVES: 3,
    START_MISSILES: 3,
    MAX_MISSILES: 12,
    MISSILE_DAMAGE: 10,
    MISSILE_BLAST_RADIUS: 18,
    HIGH_SCORE_KEY: 'space_impact_high_score_v1',
    THEME_KEY: 'space_impact_theme_v1',
    MUTE_KEY: 'space_impact_mute_v1',
    AUTOFIRE_KEY: 'space_impact_autofire_v1'
  };

  var STAGE_DEFS = [
    { id: 1, name: 'DEEP SPACE', terrain: false, bossName: 'EYE DREADNOUGHT', bossHp: 28, bgRate: 18 },
    { id: 2, name: 'ASTEROID CAVE', terrain: true, bossName: 'CAVE LEVIATHAN', bossHp: 38, bgRate: 24 },
    { id: 3, name: 'ALIEN ARMADA', terrain: false, bossName: 'ARMADA CORE', bossHp: 50, bgRate: 28 }
  ];

  // Safe localStorage helpers
  function resolveStorage(customStorage) {
    if (customStorage && typeof customStorage.getItem === 'function' && typeof customStorage.setItem === 'function') {
      return customStorage;
    }
    try {
      if (typeof globalScope !== 'undefined' && globalScope.localStorage) {
        return globalScope.localStorage;
      }
    } catch (_e) {
      return null;
    }
    return null;
  }

  function safeGetStorage(storage, key, fallback) {
    if (!storage) return fallback;
    try {
      var val = storage.getItem(key);
      return val === null || val === undefined ? fallback : val;
    } catch (_e) {
      return fallback;
    }
  }

  function safeSetStorage(storage, key, value) {
    if (!storage) return false;
    try {
      storage.setItem(key, String(value));
      return true;
    } catch (_e) {
      return false;
    }
  }

  function clamp(v, min, max) {
    if (v < min) return min;
    if (v > max) return max;
    return v;
  }

  function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function createEngine(options) {
    var opts = options || {};
    var rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    var storage = resolveStorage(opts.storage);
    var onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : function () {};

    var savedHigh = parseInt(safeGetStorage(storage, CONSTANTS.HIGH_SCORE_KEY, '0'), 10);
    if (!Number.isFinite(savedHigh) || savedHigh < 0) savedHigh = 0;

    var state = {
      mode: 'title', // title | playing | paused | stage_clear | gameover
      time: 0,
      stage: 1,
      stageElapsed: 0,
      score: 0,
      highScore: savedHigh,
      autoFire: Boolean(opts.autoFire),
      scrollX: 0,
      shakeTimer: 0,
      flashTimer: 0,
      bannerText: '',
      stageClearTimer: 0,
      nextId: 1,
      spawnCooldown: 800,
      powerupTimer: 9500,
      waveIndex: 0,
      terrainCols: [], // array of { top, bot } sampled every 4px
      stars: [],
      player: null,
      bullets: [],
      enemyBullets: [],
      enemies: [],
      powerups: [],
      particles: [],
      popups: [],
      boss: null,
      bossWarningTimer: 0,
      input: {
        up: false,
        down: false,
        left: false,
        right: false,
        fire: false,
        missile: false,
        targetX: null,
        targetY: null
      }
    };

    var missilePressedLast = false;

    function emit(name, payload) {
      onEvent({ type: name, data: payload || null });
    }

    function getStageDef(stageNum) {
      var idx = ((stageNum - 1) % STAGE_DEFS.length + STAGE_DEFS.length) % STAGE_DEFS.length;
      return STAGE_DEFS[idx];
    }

    function getLoopCount(stageNum) {
      return Math.floor((stageNum - 1) / STAGE_DEFS.length) + 1;
    }

    function allocId() {
      var id = state.nextId;
      state.nextId += 1;
      return id;
    }

    function saveHighScore() {
      if (state.score > state.highScore) {
        state.highScore = state.score;
        safeSetStorage(storage, CONSTANTS.HIGH_SCORE_KEY, state.highScore);
      }
    }

    function addScore(points) {
      var amt = Math.max(0, Math.round(points));
      state.score += amt;
      saveHighScore();
      return amt;
    }

    function initStars() {
      state.stars = [];
      for (var i = 0; i < 24; i++) {
        state.stars.push({
          x: rng() * CONSTANTS.WIDTH,
          y: CONSTANTS.PLAY_TOP + 1 + rng() * (CONSTANTS.PLAY_BOTTOM - CONSTANTS.PLAY_TOP - 2),
          speed: i < 12 ? 12 + rng() * 10 : 24 + rng() * 18,
          bright: i >= 16
        });
      }
    }

    function makeTerrainCol(index, prev) {
      var phase = index * 0.27;
      var waveTop = 10 + Math.sin(phase) * 3.5 + Math.cos(phase * 0.53) * 2.5;
      var waveBot = 67 - (2 + Math.cos(phase * 0.85) * 3.5 + Math.sin(phase * 0.41) * 2.5);
      // Keep generous playable tunnel (>= 34px)
      var top = clamp(Math.round(waveTop + (rng() - 0.5) * 2), 9, 20);
      var bot = clamp(Math.round(waveBot + (rng() - 0.5) * 2), 54, 67);
      if (prev) {
        top = clamp(top, prev.top - 2, prev.top + 2);
        bot = clamp(bot, prev.bot - 2, prev.bot + 2);
      }
      if (bot - top < 34) {
        top = Math.max(9, top - 3);
        bot = Math.min(67, bot + 3);
      }
      return { top: top, bot: bot };
    }

    function initTerrain(stageNum) {
      state.terrainCols = [];
      if (!getStageDef(stageNum).terrain) return;
      var count = Math.ceil(CONSTANTS.WIDTH / 4) + 2;
      var prev = null;
      for (var i = 0; i < count; i++) {
        var col = makeTerrainCol(i, prev);
        state.terrainCols.push(col);
        prev = col;
      }
    }

    function getTerrainBoundsAt(x) {
      var def = getStageDef(state.stage);
      if (!def.terrain || state.terrainCols.length === 0) {
        return { top: CONSTANTS.PLAY_TOP, bot: CONSTANTS.PLAY_BOTTOM + 1 };
      }
      var offset = ((state.scrollX % 4) + 4) % 4;
      var colIdx = Math.floor((x + offset) / 4);
      colIdx = clamp(colIdx, 0, state.terrainCols.length - 1);
      var col = state.terrainCols[colIdx];
      return { top: col.top, bot: col.bot };
    }

    function resetPlayer(keepStats) {
      var lives = keepStats && state.player ? state.player.lives : CONSTANTS.START_LIVES;
      var missiles = keepStats && state.player ? state.player.missiles : CONSTANTS.START_MISSILES;
      var shield = keepStats && state.player ? state.player.shield : false;
      state.player = {
        x: 6,
        y: 34,
        w: CONSTANTS.PLAYER_W,
        h: CONSTANTS.PLAYER_H,
        lives: lives,
        missiles: missiles,
        shield: shield,
        invulnTimer: keepStats ? 700 : 0,
        rapidTimer: 0,
        fireCooldown: 0,
        missileCooldown: 0,
        thrusterPhase: 0
      };
    }

    function clearEntities() {
      state.bullets = [];
      state.enemyBullets = [];
      state.enemies = [];
      state.powerups = [];
      state.particles = [];
      state.popups = [];
      state.boss = null;
      state.bossWarningTimer = 0;
    }

    function setupStage(stageNum, keepStats) {
      state.stage = stageNum;
      state.stageElapsed = 0;
      state.spawnCooldown = 650;
      state.powerupTimer = 7500;
      state.waveIndex = 0;
      clearEntities();
      resetPlayer(keepStats);
      initTerrain(stageNum);
      if (state.stars.length === 0) initStars();
    }

    function start() {
      state.score = 0;
      state.scrollX = 0;
      state.shakeTimer = 0;
      state.flashTimer = 0;
      state.stageClearTimer = 0;
      state.bannerText = '';
      missilePressedLast = false;
      initStars();
      setupStage(1, false);
      state.mode = 'playing';
      emit('start', { stage: 1 });
    }

    function restart() {
      start();
    }

    function togglePause() {
      if (state.mode === 'playing') {
        state.mode = 'paused';
        emit('pause', { paused: true });
      } else if (state.mode === 'paused') {
        state.mode = 'playing';
        emit('pause', { paused: false });
      }
      return state.mode === 'paused';
    }

    function setPaused(paused) {
      if (paused && state.mode === 'playing') {
        state.mode = 'paused';
        emit('pause', { paused: true });
      } else if (!paused && state.mode === 'paused') {
        state.mode = 'playing';
        emit('pause', { paused: false });
      }
    }

    function setAutoFire(enabled) {
      state.autoFire = Boolean(enabled);
      return state.autoFire;
    }

    function toggleAutoFire() {
      state.autoFire = !state.autoFire;
      return state.autoFire;
    }

    function setInput(partial) {
      if (!partial) return;
      var keys = ['up', 'down', 'left', 'right', 'fire', 'missile', 'targetX', 'targetY'];
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (Object.prototype.hasOwnProperty.call(partial, k)) {
          state.input[k] = partial[k];
        }
      }
    }

    function spawnExplosion(cx, cy, count, radius) {
      var n = count || 8;
      var r = radius || 22;
      for (var i = 0; i < n; i++) {
        var angle = (Math.PI * 2 * i) / n + (rng() - 0.5) * 0.5;
        var spd = r * (0.45 + rng() * 0.75);
        state.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          life: 240 + rng() * 240,
          maxLife: 480,
          size: rng() > 0.65 ? 2 : 1,
          kind: 'spark'
        });
      }
      state.particles.push({
        x: cx,
        y: cy,
        vx: 0,
        vy: 0,
        life: 200,
        maxLife: 200,
        size: 1,
        maxRadius: radius > 30 ? 11 : 6,
        kind: 'ring'
      });
    }

    function spawnPopup(x, y, text) {
      state.popups.push({
        x: clamp(Math.round(x), 2, CONSTANTS.WIDTH - 22),
        y: clamp(Math.round(y), CONSTANTS.PLAY_TOP + 6, CONSTANTS.PLAY_BOTTOM - 2),
        text: String(text),
        life: 700
      });
    }

    function spawnPowerup(x, y, forcedKind) {
      var kind = forcedKind;
      if (!kind) {
        var roll = rng();
        if (state.player && state.player.lives < 2 && roll < 0.42) {
          kind = 'heart';
        } else if (roll < 0.24) {
          kind = 'heart';
        } else if (roll < 0.55) {
          kind = 'missile';
        } else if (roll < 0.80) {
          kind = 'rapid';
        } else {
          kind = 'shield';
        }
      }
      var safeY = clamp(y, CONSTANTS.PLAY_TOP + 4, CONSTANTS.PLAY_BOTTOM - 9);
      state.powerups.push({
        id: allocId(),
        kind: kind,
        x: x,
        y: safeY,
        baseY: safeY,
        w: 7,
        h: 7,
        phase: rng() * Math.PI * 2,
        vx: -14
      });
    }

    function spawnEnemy(type, y, extra) {
      var loop = getLoopCount(state.stage);
      var hpScale = loop > 1 ? 1 + (loop - 1) * 0.5 : 1;
      var e = {
        id: allocId(),
        type: type,
        x: CONSTANTS.WIDTH + 2,
        y: clamp(y, CONSTANTS.PLAY_TOP + 2, CONSTANTS.PLAY_BOTTOM - 10),
        baseY: clamp(y, CONSTANTS.PLAY_TOP + 2, CONSTANTS.PLAY_BOTTOM - 10),
        w: 7,
        h: 5,
        hp: 1,
        maxHp: 1,
        vx: -28,
        vy: 0,
        amp: 0,
        freq: 0,
        phase: rng() * Math.PI * 2,
        fireTimer: 1200 + rng() * 900,
        score: 100,
        hitFlash: 0,
        dropChance: 0.14
      };

      if (type === 'drone') {
        e.w = 7; e.h = 5;
        e.hp = Math.ceil(1 * hpScale);
        e.vx = -(28 + (loop - 1) * 5);
        e.score = 100;
        e.dropChance = 0.10;
      } else if (type === 'swooper') {
        e.w = 7; e.h = 6;
        e.hp = Math.ceil(1 * hpScale);
        e.vx = -(25 + (loop - 1) * 4);
        e.amp = 9 + rng() * 6;
        e.freq = 3.2 + rng() * 1.1;
        e.score = 150;
        e.dropChance = 0.14;
      } else if (type === 'shooter') {
        e.w = 8; e.h = 7;
        e.hp = Math.ceil(2 * hpScale);
        e.vx = -(19 + (loop - 1) * 3);
        e.fireTimer = 950 + rng() * 650;
        e.score = 250;
        e.dropChance = 0.22;
      } else if (type === 'cruiser') {
        e.w = 12; e.h = 9;
        e.hp = Math.ceil(5 * hpScale);
        e.vx = -(13 + (loop - 1) * 2);
        e.fireTimer = 1150 + rng() * 500;
        e.score = 500;
        e.dropChance = 0.60;
      } else if (type === 'asteroid') {
        e.w = 8; e.h = 7;
        e.hp = Math.ceil(2 * hpScale);
        e.vx = -(20 + rng() * 10 + (loop - 1) * 3);
        e.score = 120;
        e.dropChance = 0.18;
      }

      if (extra) {
        for (var k in extra) {
          if (Object.prototype.hasOwnProperty.call(extra, k)) {
            e[k] = extra[k];
          }
        }
      }
      e.maxHp = e.hp;
      e.baseY = e.y;
      state.enemies.push(e);
      return e;
    }

    function spawnBoss() {
      if (state.boss) return state.boss;
      var def = getStageDef(state.stage);
      var loop = getLoopCount(state.stage);
      var hp = Math.round(def.bossHp * (1 + (loop - 1) * 0.45));
      var boundsTop = def.terrain ? 15 : CONSTANTS.PLAY_TOP + 3;
      var boundsBot = def.terrain ? 58 : CONSTANTS.PLAY_BOTTOM - 2;
      state.boss = {
        id: allocId(),
        kind: def.id,
        name: def.bossName,
        x: CONSTANTS.WIDTH + 4,
        targetX: 93,
        y: 26,
        w: 22,
        h: 19,
        hp: hp,
        maxHp: hp,
        vy: 15 + (loop - 1) * 3,
        boundsTop: boundsTop,
        boundsBot: boundsBot,
        phase: 0,
        attackTimer: 1600,
        attackStep: 0,
        hitFlash: 0,
        beamTelegraph: 0,
        beamTimer: 0,
        beamY: 36,
        dying: false,
        deathTimer: 0,
        burstCooldown: 0
      };
      state.bossWarningTimer = 1500;
      emit('boss_warn', { stage: state.stage, name: def.bossName });
      return state.boss;
    }

    function fireLaser() {
      var p = state.player;
      if (!p || state.mode !== 'playing') return false;
      if (p.fireCooldown > 0) return false;
      var isRapid = p.rapidTimer > 0;
      p.fireCooldown = isRapid ? CONSTANTS.RAPID_FIRE_COOLDOWN : CONSTANTS.PLAYER_FIRE_COOLDOWN;
      if (isRapid) {
        state.bullets.push({
          id: allocId(),
          kind: 'laser',
          x: p.x + p.w - 1,
          y: p.y + 1,
          w: 5,
          h: 1,
          vx: 108,
          vy: 0,
          damage: 1
        });
        state.bullets.push({
          id: allocId(),
          kind: 'laser',
          x: p.x + p.w - 1,
          y: p.y + p.h - 2,
          w: 5,
          h: 1,
          vx: 108,
          vy: 0,
          damage: 1
        });
      } else {
        state.bullets.push({
          id: allocId(),
          kind: 'laser',
          x: p.x + p.w,
          y: p.y + Math.floor(p.h / 2),
          w: 5,
          h: 1,
          vx: 104,
          vy: 0,
          damage: 1
        });
      }
      emit('laser', { rapid: isRapid });
      return true;
    }

    function fireMissile() {
      var p = state.player;
      if (!p || state.mode !== 'playing') return false;
      if (p.missiles <= 0 || p.missileCooldown > 0) return false;
      p.missiles -= 1;
      p.missileCooldown = CONSTANTS.MISSILE_COOLDOWN;
      state.bullets.push({
        id: allocId(),
        kind: 'missile',
        x: p.x + p.w,
        y: p.y + Math.floor(p.h / 2) - 2,
        w: 8,
        h: 4,
        vx: 76,
        vy: 0,
        damage: CONSTANTS.MISSILE_DAMAGE,
        pierced: {}
      });
      emit('missile', { remaining: p.missiles });
      return true;
    }

    function detonateMissile(mx, my) {
      var r = CONSTANTS.MISSILE_BLAST_RADIUS;
      spawnExplosion(mx, my, 16, 36);
      state.shakeTimer = Math.max(state.shakeTimer, 220);
      state.flashTimer = Math.max(state.flashTimer, 70);
      emit('explosion', { big: true });

      // Clear nearby enemy bullets
      var keptBullets = [];
      for (var i = 0; i < state.enemyBullets.length; i++) {
        var eb = state.enemyBullets[i];
        var dx = eb.x - mx;
        var dy = eb.y - my;
        if (dx * dx + dy * dy > r * r) {
          keptBullets.push(eb);
        }
      }
      state.enemyBullets = keptBullets;

      // Splash damage to nearby enemies
      for (var j = state.enemies.length - 1; j >= 0; j--) {
        var e = state.enemies[j];
        var ecx = e.x + e.w * 0.5;
        var ecy = e.y + e.h * 0.5;
        var edx = ecx - mx;
        var edy = ecy - my;
        if (edx * edx + edy * edy <= (r + 4) * (r + 4)) {
          damageEnemy(j, 4);
        }
      }
    }

    function damageEnemy(index, dmg) {
      var e = state.enemies[index];
      if (!e) return false;
      e.hp -= dmg;
      e.hitFlash = 90;
      if (e.hp <= 0) {
        var cx = e.x + e.w * 0.5;
        var cy = e.y + e.h * 0.5;
        addScore(e.score);
        spawnExplosion(cx, cy, e.type === 'cruiser' ? 12 : 7, e.type === 'cruiser' ? 30 : 20);
        if (e.score >= 250) {
          spawnPopup(e.x, e.y, '+' + e.score);
        }
        if (rng() < e.dropChance) {
          spawnPowerup(cx - 3, cy - 3);
        }
        state.enemies.splice(index, 1);
        emit('enemy_pop', { type: e.type });
        return true;
      }
      emit('enemy_hit', { type: e.type });
      return false;
    }

    function damageBoss(dmg) {
      var b = state.boss;
      if (!b || b.dying) return false;
      b.hp -= dmg;
      b.hitFlash = 85;
      emit('boss_hit', { hp: Math.max(0, b.hp) });
      if (b.hp <= 0) {
        b.hp = 0;
        b.dying = true;
        b.deathTimer = CONSTANTS.BOSS_DEATH_MS;
        b.burstCooldown = 0;
        b.beamTelegraph = 0;
        b.beamTimer = 0;
        state.enemyBullets = [];
        state.shakeTimer = Math.max(state.shakeTimer, 500);
        spawnExplosion(b.x + b.w * 0.5, b.y + b.h * 0.5, 18, 38);
        emit('boss_die', { stage: state.stage });
        return true;
      }
      return false;
    }

    function applyPowerup(kind) {
      var p = state.player;
      if (!p) return;
      emit('powerup', { kind: kind });
      if (kind === 'heart') {
        if (p.lives < CONSTANTS.MAX_LIVES) {
          p.lives += 1;
          spawnPopup(p.x, p.y - 3, '1UP!');
        } else {
          addScore(500);
          spawnPopup(p.x, p.y - 3, '+500');
        }
      } else if (kind === 'missile') {
        var added = Math.min(CONSTANTS.MAX_MISSILES - p.missiles, 3);
        p.missiles = Math.min(CONSTANTS.MAX_MISSILES, p.missiles + 3);
        spawnPopup(p.x, p.y - 3, added > 0 ? '+3M' : '+300');
        if (added === 0) addScore(300);
      } else if (kind === 'rapid') {
        p.rapidTimer = CONSTANTS.RAPID_DURATION_MS;
        spawnPopup(p.x, p.y - 3, 'TWIN!');
      } else if (kind === 'shield') {
        p.shield = true;
        spawnPopup(p.x, p.y - 3, 'SHLD');
      }
    }

    function hurtPlayer(reason) {
      var p = state.player;
      if (!p || state.mode !== 'playing' || p.invulnTimer > 0) return false;
      if (p.shield) {
        p.shield = false;
        p.invulnTimer = 1100;
        spawnExplosion(p.x + p.w * 0.5, p.y + p.h * 0.5, 10, 26);
        state.shakeTimer = Math.max(state.shakeTimer, 180);
        emit('shield_break', { reason: reason || 'hit' });
        return false;
      }
      p.lives -= 1;
      p.invulnTimer = CONSTANTS.INVULN_MS;
      state.shakeTimer = Math.max(state.shakeTimer, 280);
      state.flashTimer = Math.max(state.flashTimer, 110);
      spawnExplosion(p.x + p.w * 0.5, p.y + p.h * 0.5, 12, 28);
      if (p.lives <= 0) {
        p.lives = 0;
        saveHighScore();
        state.mode = 'gameover';
        emit('gameover', { score: state.score, highScore: state.highScore });
      } else {
        emit('hurt', { lives: p.lives, reason: reason || 'hit' });
      }
      return true;
    }

    function spawnWave() {
      var def = getStageDef(state.stage);
      var loop = getLoopCount(state.stage);
      var idx = state.waveIndex;
      state.waveIndex += 1;

      if (def.id === 1) {
        // Stage 1: Deep Space — approachable mix of drones, swoopers, shooters, occasional cruiser
        var pattern = idx % 5;
        if (pattern === 0) {
          var baseY = 16 + rng() * 34;
          for (var i = 0; i < 3; i++) {
            spawnEnemy('drone', baseY + (i - 1) * 7, { x: CONSTANTS.WIDTH + 4 + i * 11 });
          }
        } else if (pattern === 1) {
          var sy = 24 + rng() * 20;
          for (var j = 0; j < 3; j++) {
            spawnEnemy('swooper', sy, { x: CONSTANTS.WIDTH + 4 + j * 13, phase: j * 0.9 });
          }
        } else if (pattern === 2) {
          spawnEnemy('shooter', 18 + rng() * 14);
          spawnEnemy('shooter', 40 + rng() * 14, { x: CONSTANTS.WIDTH + 12 });
        } else if (pattern === 3) {
          spawnEnemy('drone', 18, { x: CONSTANTS.WIDTH + 4 });
          spawnEnemy('drone', 35, { x: CONSTANTS.WIDTH + 10 });
          spawnEnemy('drone', 52, { x: CONSTANTS.WIDTH + 4 });
          spawnEnemy('shooter', 35, { x: CONSTANTS.WIDTH + 22 });
        } else {
          spawnEnemy('cruiser', 22 + rng() * 24);
        }
        state.spawnCooldown = Math.max(1050, 2100 - (loop - 1) * 200);
      } else if (def.id === 2) {
        // Stage 2: Asteroid Cavern
        var p2 = idx % 5;
        if (p2 === 0 || p2 === 2) {
          spawnEnemy('asteroid', 20 + rng() * 26);
          spawnEnemy('asteroid', 22 + rng() * 24, { x: CONSTANTS.WIDTH + 14 });
        } else if (p2 === 1) {
          var cy = 30 + rng() * 10;
          for (var k = 0; k < 3; k++) {
            spawnEnemy('swooper', cy, { x: CONSTANTS.WIDTH + 4 + k * 12, amp: 7, phase: k * 1.1 });
          }
        } else if (p2 === 3) {
          spawnEnemy('shooter', 24 + rng() * 18);
          spawnEnemy('asteroid', 36 + (rng() > 0.5 ? -10 : 10), { x: CONSTANTS.WIDTH + 10 });
        } else {
          spawnEnemy('cruiser', 30);
        }
        state.spawnCooldown = Math.max(980, 1950 - (loop - 1) * 180);
      } else {
        // Stage 3: Alien Armada
        var p3 = idx % 5;
        if (p3 === 0) {
          spawnEnemy('cruiser', 20);
          spawnEnemy('shooter', 46, { x: CONSTANTS.WIDTH + 10 });
        } else if (p3 === 1) {
          for (var m = 0; m < 4; m++) {
            spawnEnemy('swooper', 24 + (m % 2) * 18, { x: CONSTANTS.WIDTH + 4 + m * 10, phase: m * 0.8 });
          }
        } else if (p3 === 2) {
          spawnEnemy('shooter', 16);
          spawnEnemy('shooter', 35, { x: CONSTANTS.WIDTH + 10 });
          spawnEnemy('shooter', 52, { x: CONSTANTS.WIDTH + 20 });
        } else if (p3 === 3) {
          spawnEnemy('cruiser', 32);
          spawnEnemy('drone', 17, { x: CONSTANTS.WIDTH + 12 });
          spawnEnemy('drone', 52, { x: CONSTANTS.WIDTH + 12 });
        } else {
          for (var n = 0; n < 4; n++) {
            spawnEnemy('drone', 15 + n * 12, { x: CONSTANTS.WIDTH + 4 + n * 6 });
          }
        }
        state.spawnCooldown = Math.max(920, 1800 - (loop - 1) * 180);
      }
    }

    function updateStars(dtSec, speedMult) {
      for (var i = 0; i < state.stars.length; i++) {
        var s = state.stars[i];
        s.x -= s.speed * speedMult * dtSec;
        if (s.x < 0) {
          s.x += CONSTANTS.WIDTH;
          s.y = CONSTANTS.PLAY_TOP + 1 + rng() * (CONSTANTS.PLAY_BOTTOM - CONSTANTS.PLAY_TOP - 2);
        }
      }
    }

    function updateTerrain(dtSec) {
      var def = getStageDef(state.stage);
      if (!def.terrain || state.terrainCols.length === 0) return;
      var prevScroll = Math.floor(state.scrollX / 4);
      state.scrollX += def.bgRate * dtSec;
      var newScroll = Math.floor(state.scrollX / 4);
      var diff = newScroll - prevScroll;
      for (var i = 0; i < diff; i++) {
        state.terrainCols.shift();
        var prev = state.terrainCols[state.terrainCols.length - 1];
        state.terrainCols.push(makeTerrainCol(newScroll + i + state.terrainCols.length, prev));
      }
    }

    function updateBoss(dtMs, dtSec) {
      var b = state.boss;
      if (!b) return;
      if (state.bossWarningTimer > 0) {
        state.bossWarningTimer = Math.max(0, state.bossWarningTimer - dtMs);
      }
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dtMs);

      if (b.dying) {
        b.deathTimer -= dtMs;
        b.burstCooldown -= dtMs;
        if (b.burstCooldown <= 0) {
          b.burstCooldown = 190;
          var bx = b.x + rng() * b.w;
          var by = b.y + rng() * b.h;
          spawnExplosion(bx, by, 10, 30);
          emit('explosion', { big: false });
        }
        if (b.deathTimer <= 0) {
          var bonus = 1500 * state.stage;
          addScore(bonus);
          spawnExplosion(b.x + b.w * 0.5, b.y + b.h * 0.5, 22, 42);
          state.boss = null;
          state.bannerText = 'STAGE ' + state.stage + ' CLEAR';
          state.stageClearTimer = CONSTANTS.STAGE_CLEAR_MS;
          state.mode = 'stage_clear';
          if (state.player) {
            state.player.missiles = Math.min(CONSTANTS.MAX_MISSILES, state.player.missiles + 1);
          }
          emit('stage_clear', { stage: state.stage, bonus: bonus });
        }
        return;
      }

      // Enter from right
      if (b.x > b.targetX) {
        b.x = Math.max(b.targetX, b.x - 24 * dtSec);
      } else {
        b.phase += dtSec;
        b.y += b.vy * dtSec;
        if (b.y < b.boundsTop) {
          b.y = b.boundsTop;
          b.vy = Math.abs(b.vy);
        } else if (b.y + b.h > b.boundsBot) {
          b.y = b.boundsBot - b.h;
          b.vy = -Math.abs(b.vy);
        }
      }

      // Telegraphing & sweeping beam (Boss 2 & 3)
      if (b.beamTelegraph > 0) {
        b.beamTelegraph -= dtMs;
        b.beamY = b.y + Math.floor(b.h * 0.5);
        if (b.beamTelegraph <= 0) {
          b.beamTimer = 620;
          state.shakeTimer = Math.max(state.shakeTimer, 160);
          emit('explosion', { big: false });
        }
        return;
      }

      if (b.beamTimer > 0) {
        b.beamTimer -= dtMs;
        b.beamY = b.y + Math.floor(b.h * 0.5);
        // Beam collision with player
        if (state.player && aabb(0, b.beamY - 1, b.x, 3, state.player.x, state.player.y, state.player.w, state.player.h)) {
          hurtPlayer('beam');
        }
        return;
      }

      if (b.x > b.targetX + 2) return;

      var loop = getLoopCount(state.stage);
      b.attackTimer -= dtMs;
      if (b.attackTimer <= 0) {
        var cx = b.x;
        var cy = b.y + Math.floor(b.h * 0.5);
        var step = b.attackStep % 3;
        b.attackStep += 1;

        if (b.kind === 1) {
          // Stage 1 Boss: spread fan + aimed twin shot
          if (step === 0 || step === 1) {
            var angles = step === 0 ? [-0.28, 0, 0.28] : [-0.42, -0.14, 0.14, 0.42];
            for (var i = 0; i < angles.length; i++) {
              state.enemyBullets.push({
                id: allocId(),
                x: cx - 2,
                y: cy,
                w: 3,
                h: 2,
                vx: -Math.cos(angles[i]) * 42,
                vy: Math.sin(angles[i]) * 42
              });
            }
          } else {
            var p = state.player;
            var dx = p ? (p.x + p.w * 0.5 - cx) : -60;
            var dy = p ? (p.y + p.h * 0.5 - cy) : 0;
            var len = Math.hypot(dx, dy) || 1;
            state.enemyBullets.push({
              id: allocId(), x: cx - 2, y: cy - 3, w: 3, h: 2,
              vx: (dx / len) * 52, vy: (dy / len) * 52
            });
            state.enemyBullets.push({
              id: allocId(), x: cx - 2, y: cy + 3, w: 3, h: 2,
              vx: (dx / len) * 52, vy: (dy / len) * 52
            });
          }
          b.attackTimer = Math.max(820, 1450 - (loop - 1) * 140);
        } else if (b.kind === 2) {
          // Stage 2 Boss: twin orbs + telegraphed beam
          if (step === 0) {
            var offsets = [-6, 0, 6];
            for (var j = 0; j < offsets.length; j++) {
              state.enemyBullets.push({
                id: allocId(), x: cx - 2, y: cy + offsets[j], w: 4, h: 2,
                vx: -48, vy: 0
              });
            }
            b.attackTimer = Math.max(800, 1300 - (loop - 1) * 120);
          } else if (step === 1) {
            b.beamTelegraph = 680;
            b.beamY = cy;
            b.attackTimer = Math.max(950, 1450 - (loop - 1) * 120);
          } else {
            var fan = [-0.35, 0, 0.35];
            for (var f = 0; f < fan.length; f++) {
              state.enemyBullets.push({
                id: allocId(), x: cx - 2, y: cy, w: 3, h: 2,
                vx: -Math.cos(fan[f]) * 46, vy: Math.sin(fan[f]) * 46
              });
            }
            b.attackTimer = Math.max(800, 1250 - (loop - 1) * 120);
          }
        } else {
          // Stage 3 Boss: 5-way fan, minion drones, sweeping laser
          if (step === 0) {
            var fan5 = [-0.46, -0.23, 0, 0.23, 0.46];
            for (var q = 0; q < fan5.length; q++) {
              state.enemyBullets.push({
                id: allocId(), x: cx - 2, y: cy, w: 3, h: 2,
                vx: -Math.cos(fan5[q]) * 46, vy: Math.sin(fan5[q]) * 46
              });
            }
            b.attackTimer = Math.max(760, 1250 - (loop - 1) * 120);
          } else if (step === 1) {
            if (state.enemies.length < 3) {
              spawnEnemy('swooper', clamp(cy - 10, 16, 48), { x: cx - 6, amp: 8 });
              spawnEnemy('swooper', clamp(cy + 10, 16, 48), { x: cx - 6, amp: 8, phase: Math.PI });
            }
            b.attackTimer = Math.max(780, 1200 - (loop - 1) * 120);
          } else {
            b.beamTelegraph = 620;
            b.beamY = cy;
            b.attackTimer = Math.max(900, 1400 - (loop - 1) * 120);
          }
        }
      }
    }

    function updateParticles(dtMs, dtSec) {
      for (var i = state.particles.length - 1; i >= 0; i--) {
        var pt = state.particles[i];
        pt.life -= dtMs;
        if (pt.life <= 0) {
          state.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dtSec;
        pt.y += pt.vy * dtSec;
      }
      for (var j = state.popups.length - 1; j >= 0; j--) {
        var pop = state.popups[j];
        pop.life -= dtMs;
        pop.y -= 9 * dtSec;
        if (pop.life <= 0) {
          state.popups.splice(j, 1);
        }
      }
    }

    function step(rawDtMs) {
      var dtMs = clamp(Number(rawDtMs) || 0, 0, 100);
      if (dtMs <= 0) return;
      if (state.mode === 'paused') return;
      var dtSec = dtMs / 1000;
      state.time += dtMs;

      if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dtMs);
      if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - dtMs);

      if (state.mode === 'title') {
        updateStars(dtSec, 0.7);
        updateParticles(dtMs, dtSec);
        return;
      }

      if (state.mode === 'gameover') {
        updateStars(dtSec, 0.3);
        updateParticles(dtMs, dtSec);
        return;
      }

      if (state.mode === 'stage_clear') {
        updateStars(dtSec, 1.8);
        updateParticles(dtMs, dtSec);
        state.stageClearTimer -= dtMs;
        if (state.stageClearTimer <= 0) {
          setupStage(state.stage + 1, true);
          state.mode = 'playing';
        }
        return;
      }

      // Playing state
      var def = getStageDef(state.stage);
      var p = state.player;
      updateStars(dtSec, 1 + (state.stage - 1) * 0.12);
      if (def.terrain) {
        updateTerrain(dtSec);
      } else {
        state.scrollX += def.bgRate * dtSec;
      }

      // Player timers
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dtMs);
      if (p.rapidTimer > 0) p.rapidTimer = Math.max(0, p.rapidTimer - dtMs);
      if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dtMs);
      if (p.missileCooldown > 0) p.missileCooldown = Math.max(0, p.missileCooldown - dtMs);
      p.thrusterPhase += dtMs;

      // Player movement (directional keys/dpad OR smooth pointer drag target)
      var mx = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
      var my = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);

      if (mx !== 0 || my !== 0) {
        var mag = Math.hypot(mx, my) || 1;
        p.x += (mx / mag) * CONSTANTS.PLAYER_SPEED * dtSec;
        p.y += (my / mag) * CONSTANTS.PLAYER_SPEED * dtSec;
      } else if (state.input.targetX !== null && state.input.targetY !== null) {
        var tdx = state.input.targetX - (p.x + p.w * 0.5);
        var tdy = state.input.targetY - (p.y + p.h * 0.5);
        var dist = Math.hypot(tdx, tdy);
        if (dist > 0.5) {
          var maxMove = CONSTANTS.PLAYER_SPEED * 1.45 * dtSec;
          var move = Math.min(dist, maxMove);
          p.x += (tdx / dist) * move;
          p.y += (tdy / dist) * move;
        }
      }

      // Clamp player within playfield bounds
      p.x = clamp(p.x, 1, CONSTANTS.WIDTH - p.w - 1);
      p.y = clamp(p.y, CONSTANTS.PLAY_TOP + 1, CONSTANTS.PLAY_BOTTOM - p.h + 1);

      // Terrain collision in Stage 2
      if (def.terrain) {
        var tb = getTerrainBoundsAt(p.x + p.w * 0.5);
        if (p.y < tb.top) {
          hurtPlayer('terrain');
          p.y = tb.top + 1;
        } else if (p.y + p.h > tb.bot) {
          hurtPlayer('terrain');
          p.y = Math.max(tb.top + 1, tb.bot - p.h - 1);
        }
      }

      // Weapons
      if (state.input.fire || state.autoFire) {
        fireLaser();
      }
      if (state.input.missile && !missilePressedLast) {
        fireMissile();
      }
      missilePressedLast = Boolean(state.input.missile);

      // Stage progression & wave spawning
      state.stageElapsed += dtMs;
      if (!state.boss) {
        if (state.stageElapsed >= CONSTANTS.STAGE_DURATION_MS) {
          spawnBoss();
        } else {
          state.spawnCooldown -= dtMs;
          if (state.spawnCooldown <= 0) {
            spawnWave();
          }
        }
      }

      // Periodic power-up capsule guarantee so gameplay stays juicy
      state.powerupTimer -= dtMs;
      if (state.powerupTimer <= 0) {
        state.powerupTimer = state.boss ? 11000 : 8800;
        var py = def.terrain ? 24 + rng() * 20 : 16 + rng() * 38;
        spawnPowerup(CONSTANTS.WIDTH + 2, py);
      }

      // Update player bullets
      for (var bi = state.bullets.length - 1; bi >= 0; bi--) {
        var b = state.bullets[bi];
        b.x += b.vx * dtSec;
        b.y += b.vy * dtSec;
        if (b.x > CONSTANTS.WIDTH + 8) {
          state.bullets.splice(bi, 1);
          continue;
        }

        var consumed = false;

        // Hit enemies
        for (var ei = state.enemies.length - 1; ei >= 0; ei--) {
          var en = state.enemies[ei];
          if (aabb(b.x, b.y, b.w, b.h, en.x, en.y, en.w, en.h)) {
            if (b.kind === 'missile') {
              if (!b.pierced[en.id]) {
                b.pierced[en.id] = true;
                var killedHeavy = en.type === 'cruiser';
                damageEnemy(ei, b.damage);
                if (killedHeavy) {
                  detonateMissile(b.x + b.w * 0.5, b.y + b.h * 0.5);
                  consumed = true;
                  break;
                } else {
                  detonateMissile(b.x + b.w * 0.5, b.y + b.h * 0.5);
                  consumed = true;
                  break;
                }
              }
            } else {
              damageEnemy(ei, b.damage);
              consumed = true;
              break;
            }
          }
        }

        // Hit boss
        if (!consumed && state.boss && !state.boss.dying) {
          var bs = state.boss;
          if (aabb(b.x, b.y, b.w, b.h, bs.x, bs.y, bs.w, bs.h)) {
            if (b.kind === 'missile') {
              damageBoss(b.damage);
              detonateMissile(b.x + b.w * 0.5, b.y + b.h * 0.5);
            } else {
              damageBoss(b.damage);
              spawnExplosion(b.x + b.w, b.y, 3, 14);
            }
            consumed = true;
          }
        }

        if (consumed) {
          state.bullets.splice(bi, 1);
        }
      }

      // Update enemies
      for (var i = state.enemies.length - 1; i >= 0; i--) {
        var e = state.enemies[i];
        e.x += e.vx * dtSec;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dtMs);

        if (e.type === 'swooper') {
          e.phase += e.freq * dtSec;
          e.y = clamp(e.baseY + Math.sin(e.phase) * e.amp, CONSTANTS.PLAY_TOP + 2, CONSTANTS.PLAY_BOTTOM - e.h);
        }

        if (e.type === 'shooter' || e.type === 'cruiser') {
          e.fireTimer -= dtMs;
          if (e.fireTimer <= 0 && e.x < CONSTANTS.WIDTH - 4 && e.x > 16) {
            if (e.type === 'shooter') {
              var dx = p.x + p.w * 0.5 - e.x;
              var dy = p.y + p.h * 0.5 - (e.y + e.h * 0.5);
              var len = Math.hypot(dx, dy) || 1;
              state.enemyBullets.push({
                id: allocId(),
                x: e.x - 2,
                y: e.y + Math.floor(e.h * 0.5),
                w: 3,
                h: 2,
                vx: (dx / len) * 44,
                vy: (dy / len) * 44
              });
              e.fireTimer = 1750 + rng() * 550;
            } else {
              state.enemyBullets.push({
                id: allocId(), x: e.x - 2, y: e.y + 1, w: 3, h: 2, vx: -46, vy: 0
              });
              state.enemyBullets.push({
                id: allocId(), x: e.x - 2, y: e.y + e.h - 3, w: 3, h: 2, vx: -46, vy: 0
              });
              e.fireTimer = 1550 + rng() * 450;
            }
          }
        }

        if (e.x + e.w < -2) {
          state.enemies.splice(i, 1);
          continue;
        }

        // Player collision
        if (aabb(p.x + 1, p.y + 1, p.w - 2, p.h - 2, e.x, e.y, e.w, e.h)) {
          hurtPlayer('enemy');
          damageEnemy(i, 3);
        }
      }

      // Update boss
      if (state.boss) {
        updateBoss(dtMs, dtSec);
        if (state.boss && !state.boss.dying &&
            aabb(p.x + 1, p.y + 1, p.w - 2, p.h - 2, state.boss.x, state.boss.y, state.boss.w, state.boss.h)) {
          hurtPlayer('boss');
        }
      }

      // Update enemy bullets
      for (var ebi = state.enemyBullets.length - 1; ebi >= 0; ebi--) {
        var eb = state.enemyBullets[ebi];
        eb.x += eb.vx * dtSec;
        eb.y += eb.vy * dtSec;
        if (eb.x < -6 || eb.x > CONSTANTS.WIDTH + 6 || eb.y < CONSTANTS.PLAY_TOP || eb.y > CONSTANTS.PLAY_BOTTOM + 4) {
          state.enemyBullets.splice(ebi, 1);
          continue;
        }
        if (aabb(p.x + 1, p.y + 1, p.w - 2, p.h - 2, eb.x, eb.y, eb.w, eb.h)) {
          state.enemyBullets.splice(ebi, 1);
          hurtPlayer('bullet');
        }
      }

      // Update power-ups
      for (var pi = state.powerups.length - 1; pi >= 0; pi--) {
        var pw = state.powerups[pi];
        pw.x += pw.vx * dtSec;
        pw.phase += 4.2 * dtSec;
        pw.y = clamp(pw.baseY + Math.sin(pw.phase) * 3.5, CONSTANTS.PLAY_TOP + 2, CONSTANTS.PLAY_BOTTOM - pw.h - 1);
        if (pw.x + pw.w < -2) {
          state.powerups.splice(pi, 1);
          continue;
        }
        if (aabb(p.x, p.y, p.w, p.h, pw.x, pw.y, pw.w, pw.h)) {
          applyPowerup(pw.kind);
          state.powerups.splice(pi, 1);
        }
      }

      updateParticles(dtMs, dtSec);
    }

    function getSnapshot() {
      return state;
    }

    // Initialize default title starfield & preview ship
    initStars();
    resetPlayer(false);

    return {
      CONSTANTS: CONSTANTS,
      start: start,
      restart: restart,
      step: step,
      setInput: setInput,
      togglePause: togglePause,
      setPaused: setPaused,
      setAutoFire: setAutoFire,
      toggleAutoFire: toggleAutoFire,
      fireLaser: fireLaser,
      fireMissile: fireMissile,
      spawnEnemy: spawnEnemy,
      spawnPowerup: spawnPowerup,
      spawnBoss: spawnBoss,
      hurtPlayer: hurtPlayer,
      getStageDef: getStageDef,
      getTerrainBoundsAt: getTerrainBoundsAt,
      getState: getSnapshot
    };
  }

  var api = {
    CONSTANTS: CONSTANTS,
    STAGE_DEFS: STAGE_DEFS,
    createEngine: createEngine,
    safeGetStorage: safeGetStorage,
    safeSetStorage: safeSetStorage
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof globalScope !== 'undefined') {
    globalScope.SpaceImpactEngine = api;
  }

  // Stop here when running under Node.js tests
  if (typeof document === 'undefined') return;

  // =========================================================================
  // Browser-only: Bitmap sprites, LCD renderer, Nokia piezo SFX, Controls
  // =========================================================================

  var PALETTES = {
    olive: { label: 'OLIVE LCD', bg: '#9bbc0f', grid: '#8bac0f', mid: '#306230', ink: '#0f380f' },
    ice:   { label: 'ICE BLUE',  bg: '#b8e3e8', grid: '#a2d4da', mid: '#2e6773', ink: '#0a252b' },
    amber: { label: 'AMBER LED', bg: '#e0a83e', grid: '#cc942d', mid: '#613d08', ink: '#241400' }
  };
  var THEME_ORDER = ['olive', 'ice', 'amber'];

  // '#' = ink, '+' = midtone, 'o' = bg cutout
  var SPRITES = {
    player: [
      '###........',
      '.###.......',
      '..######...',
      '.##########',
      '..######...',
      '.###.......',
      '###........'
    ],
    drone: [
      '..###..',
      '.#o#o#.',
      '#######',
      '.#.#.#.',
      '..#.#..'
    ],
    swooper: [
      '...###.',
      '.##o###',
      '####o##',
      '.#####.',
      '..#.#..',
      '...#...'
    ],
    shooter: [
      '...####.',
      '.#######',
      '##o#o###',
      '########',
      '##o#o###',
      '.#######',
      '...####.'
    ],
    cruiser: [
      '...########.',
      '.##########.',
      '##oo####oo##',
      '############',
      '##+######+##',
      '############',
      '##oo####oo##',
      '.##########.',
      '...########.'
    ],
    asteroid: [
      '..####..',
      '.##+##.#',
      '##+#####',
      '####++##',
      '##+####.',
      '.##+##..',
      '..###...'
    ],
    heartFull: [
      '.#.#.',
      '#####',
      '#####',
      '.###.',
      '..#..'
    ],
    heartEmpty: [
      '.#.#.',
      '#o#o#',
      '#ooo#',
      '.#o#.',
      '..#..'
    ],
    missileIcon: [
      '####.',
      '#ooo#',
      '.#.#.',
      '#ooo#',
      '####.'
    ],
    missileHud: [
      '.#..',
      '####',
      '.#.#',
      '####',
      '.#..'
    ],
    missileProj: [
      '######..',
      '##ooo###',
      '##ooo###',
      '######..'
    ],
    boss1: [
      '......##########......',
      '....##############....',
      '..####+++####+++####..',
      '.###+############+###.',
      '###+####oooooo####+###',
      '###+##oo######oo##+###',
      '#####o###oooo###o#####',
      '####o###o####o###o####',
      '####o###o#oo#o###o####',
      '####o###o####o###o####',
      '####o###o#oo#o###o####',
      '####o###o####o###o####',
      '#####o###oooo###o#####',
      '###+##oo######oo##+###',
      '###+####oooooo####+###',
      '.###+############+###.',
      '..####+++####+++####..',
      '....##############....',
      '......##########......'
    ],
    boss2: [
      '....################..',
      '..##################..',
      '.###++++++##########..',
      '###++###++###oo#####..',
      '##++#ooo#++##oo#####..',
      '####oo#oo######++#####',
      '#####ooo######++######',
      '###++++++####++#######',
      '.########oo##++#######',
      '..o#o#o##oo##++#######',
      '.########oo##++#######',
      '###++++++####++#######',
      '#####ooo######++######',
      '####oo#oo######++#####',
      '##++#ooo#++##oo#####..',
      '###++###++###oo#####..',
      '.###++++++##########..',
      '..##################..',
      '....################..'
    ],
    boss3: [
      '........##########....',
      '....################..',
      '..####++########++##..',
      '.###oo####++++####oo#.',
      '####oo##+######+##oo##',
      '#######+###oo###+#####',
      '###++++###o##o###+++##',
      '##+++++##o####o##+++##',
      '##+####+#o#oo#o#+###+#',
      '##+oooo+#o#oo#o#+ooo+#',
      '##+####+#o#oo#o#+###+#',
      '##+++++##o####o##+++##',
      '###++++###o##o###+++##',
      '#######+###oo###+#####',
      '####oo##+######+##oo##',
      '.###oo####++++####oo#.',
      '..####++########++##..',
      '....################..',
      '........##########....'
    ]
  };

  // Crisp 3x5 bitmap font for Nokia LCD text
  var FONT_3X5 = {
    '0': ['###', '#.#', '#.#', '#.#', '###'],
    '1': ['.#.', '##.', '.#.', '.#.', '###'],
    '2': ['###', '..#', '###', '#..', '###'],
    '3': ['###', '..#', '###', '..#', '###'],
    '4': ['#.#', '#.#', '###', '..#', '..#'],
    '5': ['###', '#..', '###', '..#', '###'],
    '6': ['###', '#..', '###', '#.#', '###'],
    '7': ['###', '..#', '..#', '.#.', '.#.'],
    '8': ['###', '#.#', '###', '#.#', '###'],
    '9': ['###', '#.#', '###', '..#', '###'],
    'A': ['.#.', '#.#', '###', '#.#', '#.#'],
    'B': ['##.', '#.#', '##.', '#.#', '##.'],
    'C': ['###', '#..', '#..', '#..', '###'],
    'D': ['##.', '#.#', '#.#', '#.#', '##.'],
    'E': ['###', '#..', '##.', '#..', '###'],
    'F': ['###', '#..', '##.', '#..', '#..'],
    'G': ['###', '#..', '#.#', '#.#', '###'],
    'H': ['#.#', '#.#', '###', '#.#', '#.#'],
    'I': ['###', '.#.', '.#.', '.#.', '###'],
    'J': ['..#', '..#', '..#', '#.#', '###'],
    'K': ['#.#', '#.#', '##.', '#.#', '#.#'],
    'L': ['#..', '#..', '#..', '#..', '###'],
    'M': ['#.#', '###', '###', '#.#', '#.#'],
    'N': ['#.#', '###', '###', '###', '#.#'],
    'O': ['###', '#.#', '#.#', '#.#', '###'],
    'P': ['###', '#.#', '###', '#..', '#..'],
    'Q': ['###', '#.#', '#.#', '###', '..#'],
    'R': ['##.', '#.#', '##.', '#.#', '#.#'],
    'S': ['###', '#..', '###', '..#', '###'],
    'T': ['###', '.#.', '.#.', '.#.', '.#.'],
    'U': ['#.#', '#.#', '#.#', '#.#', '###'],
    'V': ['#.#', '#.#', '#.#', '#.#', '.#.'],
    'W': ['#.#', '#.#', '###', '###', '#.#'],
    'X': ['#.#', '#.#', '.#.', '#.#', '#.#'],
    'Y': ['#.#', '#.#', '.#.', '.#.', '.#.'],
    'Z': ['###', '..#', '.#.', '#..', '###'],
    '+': ['...', '.#.', '###', '.#.', '...'],
    '-': ['...', '...', '###', '...', '...'],
    '!': ['.#.', '.#.', '.#.', '...', '.#.'],
    ':': ['...', '.#.', '...', '.#.', '...'],
    '.': ['...', '...', '...', '...', '.#.'],
    ' ': ['...', '...', '...', '...', '...']
  };

  function createAudio() {
    var ctx = null;
    var muted = false;

    function ensure() {
      if (muted) return null;
      if (!ctx) {
        var AC = globalScope.AudioContext || globalScope.webkitAudioContext;
        if (!AC) return null;
        try {
          ctx = new AC();
        } catch (_e) {
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (_e) {}
      }
      return ctx;
    }

    function tone(freqStart, freqEnd, durationMs, gainVal, delayMs, wave) {
      var ac = ensure();
      if (!ac) return;
      var now = ac.currentTime + (delayMs || 0) / 1000;
      var dur = durationMs / 1000;
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = wave || 'square';
      osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
      }
      gain.gain.setValueAtTime(gainVal || 0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }

    function play(eventName, data) {
      if (muted) return;
      switch (eventName) {
        case 'laser':
          tone(data && data.rapid ? 1280 : 1040, 320, 48, 0.032, 0, 'square');
          break;
        case 'missile':
          tone(420, 120, 160, 0.06, 0, 'sawtooth');
          tone(860, 260, 110, 0.04, 25, 'square');
          break;
        case 'enemy_hit':
          tone(520, 260, 35, 0.03, 0, 'square');
          break;
        case 'enemy_pop':
          tone(320, 88, 95, 0.055, 0, 'square');
          tone(180, 62, 75, 0.045, 35, 'sawtooth');
          break;
        case 'explosion':
          tone(180, 46, data && data.big ? 280 : 150, data && data.big ? 0.08 : 0.055, 0, 'sawtooth');
          tone(110, 42, data && data.big ? 240 : 120, 0.06, 30, 'square');
          break;
        case 'boss_warn':
          tone(380, 380, 110, 0.05, 0, 'square');
          tone(285, 285, 110, 0.05, 150, 'square');
          tone(380, 380, 140, 0.05, 300, 'square');
          break;
        case 'boss_hit':
          tone(260, 190, 40, 0.04, 0, 'square');
          break;
        case 'boss_die':
          tone(440, 110, 220, 0.07, 0, 'sawtooth');
          tone(330, 82, 240, 0.065, 180, 'square');
          tone(220, 55, 320, 0.07, 360, 'sawtooth');
          break;
        case 'powerup':
          tone(660, 660, 60, 0.045, 0, 'square');
          tone(880, 880, 65, 0.045, 60, 'square');
          tone(1174, 1174, 95, 0.05, 120, 'square');
          break;
        case 'shield_break':
          tone(720, 180, 150, 0.06, 0, 'square');
          break;
        case 'hurt':
          tone(190, 70, 220, 0.075, 0, 'sawtooth');
          tone(140, 58, 180, 0.06, 40, 'square');
          break;
        case 'stage_clear':
          tone(523, 523, 85, 0.05, 0, 'square');
          tone(659, 659, 85, 0.05, 95, 'square');
          tone(784, 784, 85, 0.05, 190, 'square');
          tone(1046, 1046, 200, 0.055, 290, 'square');
          break;
        case 'gameover':
          tone(392, 370, 160, 0.055, 0, 'square');
          tone(330, 310, 160, 0.055, 180, 'square');
          tone(262, 160, 360, 0.06, 360, 'square');
          break;
        case 'start':
          tone(523, 523, 55, 0.045, 0, 'square');
          tone(784, 784, 90, 0.05, 65, 'square');
          break;
        case 'pause':
          tone(587, 440, 55, 0.035, 0, 'square');
          break;
      }
    }

    return {
      unlock: ensure,
      play: play,
      isMuted: function () { return muted; },
      setMuted: function (m) { muted = Boolean(m); return muted; }
    };
  }

  // Bootstrap UI
  var canvas = document.getElementById('game-canvas');
  var ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;

  var lcdScreen = document.getElementById('lcd-screen');
  var lcdStatus = document.getElementById('lcd-status');
  var btnTheme = document.getElementById('btn-theme');
  var btnMute = document.getElementById('btn-mute');
  var btnAutofire = document.getElementById('btn-autofire');
  var btnPause = document.getElementById('btn-pause');
  var btnRestart = document.getElementById('btn-restart');
  var btnFire = document.getElementById('btn-fire');
  var btnMissile = document.getElementById('btn-missile');
  var ammoBadge = document.getElementById('ammo-badge');
  var dpad = document.getElementById('dpad');
  var dpadBtns = {
    up: dpad.querySelector('[data-dir="up"]'),
    down: dpad.querySelector('[data-dir="down"]'),
    left: dpad.querySelector('[data-dir="left"]'),
    right: dpad.querySelector('[data-dir="right"]')
  };
  var liveStatus = document.getElementById('live-status');

  var storage = resolveStorage();
  var isTouchDevice = false;
  try {
    isTouchDevice = ('ontouchstart' in window) ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  } catch (_e) {
    isTouchDevice = false;
  }

  var savedTheme = safeGetStorage(storage, CONSTANTS.THEME_KEY, 'olive');
  if (!PALETTES[savedTheme]) savedTheme = 'olive';
  var currentTheme = savedTheme;

  var savedMute = safeGetStorage(storage, CONSTANTS.MUTE_KEY, '0') === '1';
  var savedAuto = safeGetStorage(storage, CONSTANTS.AUTOFIRE_KEY, '');
  var initialAutoFire = savedAuto === '' ? isTouchDevice : savedAuto === '1';

  var audio = createAudio();
  audio.setMuted(savedMute);

  var engine = createEngine({
    storage: storage,
    autoFire: initialAutoFire,
    onEvent: function (evt) {
      audio.play(evt.type, evt.data);
      if (evt.type === 'gameover') {
        announce('Game over. Score ' + evt.data.score);
      } else if (evt.type === 'stage_clear') {
        announce('Stage ' + evt.data.stage + ' clear');
      } else if (evt.type === 'boss_warn') {
        announce('Boss incoming: ' + evt.data.name);
      }
    }
  });

  function announce(msg) {
    if (liveStatus) liveStatus.textContent = msg;
  }

  function applyTheme(name) {
    if (!PALETTES[name]) name = 'olive';
    currentTheme = name;
    document.body.setAttribute('data-theme', name);
    if (lcdStatus) lcdStatus.textContent = PALETTES[name].label;
    safeSetStorage(storage, CONSTANTS.THEME_KEY, name);
  }

  function syncButtons() {
    var st = engine.getState();
    btnMute.classList.toggle('is-muted', audio.isMuted());
    btnMute.textContent = audio.isMuted() ? 'OFF' : 'SFX';
    btnAutofire.classList.toggle('is-active', st.autoFire);
    btnAutofire.setAttribute('aria-pressed', st.autoFire ? 'true' : 'false');
    btnPause.textContent = st.mode === 'paused' ? 'PLAY' : 'PAUSE';
    var ammo = st.player ? st.player.missiles : 0;
    ammoBadge.textContent = String(ammo);
    btnMissile.classList.toggle('is-empty', ammo <= 0);
  }

  applyTheme(currentTheme);
  syncButtons();

  // Drawing helpers
  function drawSprite(sprite, x, y, ink, mid, bg, invertFlash) {
    var rx = Math.round(x);
    var ry = Math.round(y);
    for (var row = 0; row < sprite.length; row++) {
      var line = sprite[row];
      for (var col = 0; col < line.length; col++) {
        var ch = line[col];
        if (ch === '.') continue;
        if (invertFlash) {
          ctx.fillStyle = ch === 'o' ? ink : bg;
        } else if (ch === '#') {
          ctx.fillStyle = ink;
        } else if (ch === '+') {
          ctx.fillStyle = mid;
        } else {
          ctx.fillStyle = bg;
        }
        ctx.fillRect(rx + col, ry + row, 1, 1);
      }
    }
  }

  function drawText(text, x, y, color, scale) {
    var s = scale || 1;
    var str = String(text).toUpperCase();
    var cursorX = Math.round(x);
    var baseY = Math.round(y);
    ctx.fillStyle = color;
    for (var i = 0; i < str.length; i++) {
      var glyph = FONT_3X5[str[i]] || FONT_3X5[' '];
      for (var r = 0; r < 5; r++) {
        var row = glyph[r];
        for (var c = 0; c < 3; c++) {
          if (row[c] === '#') {
            ctx.fillRect(cursorX + c * s, baseY + r * s, s, s);
          }
        }
      }
      cursorX += 4 * s;
    }
  }

  function textWidth(text, scale) {
    var s = scale || 1;
    var len = String(text).length;
    if (len === 0) return 0;
    return (len * 4 - 1) * s;
  }

  function drawTextCentered(text, y, color, scale) {
    var w = textWidth(text, scale);
    drawText(text, Math.floor((CONSTANTS.WIDTH - w) / 2), y, color, scale);
  }

  function pad5(num) {
    var s = String(Math.max(0, Math.floor(num)));
    while (s.length < 5) s = '0' + s;
    return s.length > 5 ? s.slice(-5) : s;
  }

  function render() {
    var st = engine.getState();
    var pal = PALETTES[currentTheme] || PALETTES.olive;
    var bg = pal.bg;
    var grid = pal.grid;
    var mid = pal.mid;
    var ink = pal.ink;

    // Slight LCD flash on big detonation or hurt
    var flashOn = st.flashTimer > 0 && (Math.floor(st.time / 35) % 2 === 0);
    if (flashOn) {
      var tmp = bg;
      bg = ink;
      ink = tmp;
    }

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CONSTANTS.WIDTH, CONSTANTS.HEIGHT);

    // Subtle pixel shake offset
    var sx = 0;
    var sy = 0;
    if (st.shakeTimer > 0) {
      sx = Math.round((Math.sin(st.time * 0.9) * 1.4));
      sy = Math.round((Math.cos(st.time * 1.3) * 1.2));
    }

    ctx.save();
    ctx.translate(sx, sy);

    // Starfield
    for (var si = 0; si < st.stars.length; si++) {
      var star = st.stars[si];
      ctx.fillStyle = star.bright ? mid : grid;
      ctx.fillRect(Math.round(star.x), Math.round(star.y), star.bright ? 2 : 1, 1);
    }

    // Stage 2 asteroid cavern scrolling terrain
    var stageDef = engine.getStageDef(st.stage);
    if (stageDef.terrain && st.terrainCols.length > 0 && st.mode !== 'title') {
      var offset = ((st.scrollX % 4) + 4) % 4;
      for (var ci = 0; ci < st.terrainCols.length; ci++) {
        var col = st.terrainCols[ci];
        var tx = Math.round(ci * 4 - offset);
        // Ceiling
        ctx.fillStyle = ink;
        ctx.fillRect(tx, CONSTANTS.PLAY_TOP, 4, col.top - CONSTANTS.PLAY_TOP);
        ctx.fillStyle = mid;
        if (col.top - CONSTANTS.PLAY_TOP > 2) {
          ctx.fillRect(tx + 1, CONSTANTS.PLAY_TOP + 1, 2, col.top - CONSTANTS.PLAY_TOP - 2);
        }
        // Floor
        ctx.fillStyle = ink;
        ctx.fillRect(tx, col.bot, 4, CONSTANTS.HEIGHT - col.bot);
        ctx.fillStyle = mid;
        if (CONSTANTS.HEIGHT - col.bot > 2) {
          ctx.fillRect(tx + 1, col.bot + 1, 2, CONSTANTS.HEIGHT - col.bot - 2);
        }
      }
    }

    // Power-ups (blinking glowing capsules)
    for (var pi = 0; pi < st.powerups.length; pi++) {
      var pw = st.powerups[pi];
      var px = Math.round(pw.x);
      var py = Math.round(pw.y);
      var glow = Math.floor(st.time / 120) % 2 === 0;
      ctx.fillStyle = glow ? ink : mid;
      ctx.fillRect(px, py, pw.w, pw.h);
      ctx.fillStyle = bg;
      ctx.fillRect(px + 1, py + 1, pw.w - 2, pw.h - 2);
      var glyph = pw.kind === 'heart' ? 'H' : (pw.kind === 'missile' ? 'M' : (pw.kind === 'rapid' ? 'T' : 'S'));
      drawText(glyph, px + 2, py + 1, ink, 1);
    }

    // Player ship
    var p = st.player;
    if (p && st.mode !== 'gameover') {
      var blinkSkip = p.invulnTimer > 0 && Math.floor(st.time / 70) % 2 === 0;
      if (!blinkSkip) {
        drawSprite(SPRITES.player, p.x, p.y, ink, mid, bg, false);
        // Animated thruster flame
        var flameLen = Math.floor(st.time / 65) % 2 === 0 ? 3 : 2;
        ctx.fillStyle = mid;
        ctx.fillRect(Math.round(p.x) - flameLen, Math.round(p.y) + 3, flameLen, 1);
        if (p.shield) {
          var sx0 = Math.round(p.x) - 2;
          var sy0 = Math.round(p.y) - 1;
          ctx.fillStyle = (Math.floor(st.time / 90) % 2 === 0) ? ink : mid;
          ctx.fillRect(sx0 + 1, sy0, p.w + 1, 1);
          ctx.fillRect(sx0 + 1, sy0 + p.h + 1, p.w + 1, 1);
          ctx.fillRect(sx0 + p.w + 2, sy0 + 1, 1, p.h);
          ctx.fillRect(sx0, sy0 + 2, 1, p.h - 2);
        }
      }
    }

    // Player bullets & missiles
    for (var bi = 0; bi < st.bullets.length; bi++) {
      var b = st.bullets[bi];
      if (b.kind === 'missile') {
        drawSprite(SPRITES.missileProj, b.x, b.y, ink, mid, bg, false);
        // Trail
        ctx.fillStyle = mid;
        ctx.fillRect(Math.round(b.x) - (Math.floor(st.time / 50) % 2 === 0 ? 3 : 2), Math.round(b.y) + 1, 2, 2);
      } else {
        ctx.fillStyle = ink;
        ctx.fillRect(Math.round(b.x), Math.round(b.y), b.w, b.h);
      }
    }

    // Enemies
    for (var ei = 0; ei < st.enemies.length; ei++) {
      var en = st.enemies[ei];
      var spr = SPRITES[en.type] || SPRITES.drone;
      drawSprite(spr, en.x, en.y, ink, mid, bg, en.hitFlash > 0);
    }

    // Boss
    if (st.boss) {
      var bs = st.boss;
      // Telegraph warning line before beam
      if (bs.beamTelegraph > 0 && Math.floor(st.time / 55) % 2 === 0) {
        ctx.fillStyle = mid;
        for (var lx = 0; lx < Math.round(bs.x); lx += 4) {
          ctx.fillRect(lx, Math.round(bs.beamY), 2, 1);
        }
      }
      // Active sweeping laser beam
      if (bs.beamTimer > 0) {
        ctx.fillStyle = ink;
        ctx.fillRect(0, Math.round(bs.beamY) - 1, Math.round(bs.x), 3);
        ctx.fillStyle = Math.floor(st.time / 40) % 2 === 0 ? bg : mid;
        ctx.fillRect(0, Math.round(bs.beamY), Math.round(bs.x), 1);
      }
      var bSpr = bs.kind === 2 ? SPRITES.boss2 : (bs.kind === 3 ? SPRITES.boss3 : SPRITES.boss1);
      drawSprite(bSpr, bs.x, bs.y, ink, mid, bg, bs.hitFlash > 0);
    }

    // Enemy bullets
    for (var ebi = 0; ebi < st.enemyBullets.length; ebi++) {
      var eb = st.enemyBullets[ebi];
      ctx.fillStyle = ink;
      ctx.fillRect(Math.round(eb.x), Math.round(eb.y), eb.w, eb.h);
      ctx.fillStyle = bg;
      ctx.fillRect(Math.round(eb.x) + 1, Math.round(eb.y), 1, 1);
    }

    // Particles & explosion rings
    for (var ti = 0; ti < st.particles.length; ti++) {
      var pt = st.particles[ti];
      if (pt.kind === 'ring') {
        var frac = 1 - pt.life / pt.maxLife;
        var rad = Math.max(1, Math.round(frac * (pt.maxRadius || 6)));
        ctx.fillStyle = mid;
        for (var a = 0; a < 12; a++) {
          var ang = (Math.PI * 2 * a) / 12;
          ctx.fillRect(Math.round(pt.x + Math.cos(ang) * rad), Math.round(pt.y + Math.sin(ang) * rad), 1, 1);
        }
      } else {
        ctx.fillStyle = pt.life > pt.maxLife * 0.45 ? ink : mid;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      }
    }

    // Floating score popups
    for (var oi = 0; oi < st.popups.length; oi++) {
      var pop = st.popups[oi];
      drawText(pop.text, pop.x, pop.y, ink, 1);
    }

    ctx.restore();

    // =========================================================================
    // Crisp Nokia Top HUD Strip (y = 0..8)
    // =========================================================================
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CONSTANTS.WIDTH, CONSTANTS.HUD_HEIGHT);
    ctx.fillStyle = ink;
    ctx.fillRect(0, CONSTANTS.HUD_HEIGHT - 1, CONSTANTS.WIDTH, 1);

    // Lives (pixel hearts) on the left
    var lives = p ? p.lives : CONSTANTS.START_LIVES;
    var heartsToDraw = Math.max(3, Math.min(CONSTANTS.MAX_LIVES, lives));
    for (var hi = 0; hi < heartsToDraw; hi++) {
      var hSpr = hi < lives ? SPRITES.heartFull : SPRITES.heartEmpty;
      drawSprite(hSpr, 2 + hi * 6, 2, ink, mid, bg, false);
    }

    // Special missile icon + count (center-left)
    var mX = 33;
    drawSprite(SPRITES.missileHud, mX, 2, ink, mid, bg, false);
    drawText(String(p ? p.missiles : 0), mX + 5, 2, ink, 1);

    // Boss HP bar OR Stage wave progress bar (center)
    if (st.boss) {
      var barX = 49;
      var barW = 36;
      ctx.fillStyle = ink;
      ctx.fillRect(barX, 2, barW, 5);
      ctx.fillStyle = bg;
      ctx.fillRect(barX + 1, 3, barW - 2, 3);
      var hpFrac = st.boss.maxHp > 0 ? clamp(st.boss.hp / st.boss.maxHp, 0, 1) : 0;
      ctx.fillStyle = ink;
      ctx.fillRect(barX + 1, 3, Math.round((barW - 2) * hpFrac), 3);
    } else if (st.mode === 'playing') {
      var progX = 50;
      var progW = 32;
      ctx.fillStyle = mid;
      ctx.fillRect(progX, 4, progW, 1);
      var prog = clamp(st.stageElapsed / CONSTANTS.STAGE_DURATION_MS, 0, 1);
      ctx.fillStyle = ink;
      ctx.fillRect(progX, 3, Math.max(1, Math.round(progW * prog)), 3);
      // Twin laser active bar indicator
      if (p && p.rapidTimer > 0) {
        drawText('2X', 82 - 1, 2, ink, 1);
      }
    }

    // Stage indicator + 5-digit score on the right
    drawText('L' + st.stage, 89, 2, ink, 1);
    drawText(pad5(st.score), 99, 2, ink, 1);

    // =========================================================================
    // Mode overlays inside the LCD
    // =========================================================================
    if (st.mode === 'title') {
      drawTextCentered('SPACE', 17, ink, 2);
      drawTextCentered('IMPACT', 29, ink, 2);
      drawSprite(SPRITES.player, 18, 26, ink, mid, bg, false);
      drawSprite(SPRITES.swooper, 94, 24, ink, mid, bg, false);
      drawSprite(SPRITES.drone, 98, 35, ink, mid, bg, false);
      if (Math.floor(st.time / 480) % 2 === 0) {
        drawTextCentered('PRESS FIRE', 45, ink, 1);
      }
      drawTextCentered('HI ' + pad5(st.highScore), 55, mid, 1);
    } else if (st.mode === 'paused') {
      ctx.fillStyle = bg;
      ctx.fillRect(28, 22, 64, 25);
      ctx.fillStyle = ink;
      ctx.fillRect(29, 23, 62, 23);
      ctx.fillStyle = bg;
      ctx.fillRect(30, 24, 60, 21);
      drawTextCentered('PAUSED', 29, ink, 1);
      drawTextCentered('P TO PLAY', 38, mid, 1);
    } else if (st.mode === 'stage_clear') {
      ctx.fillStyle = bg;
      ctx.fillRect(14, 22, 92, 25);
      ctx.fillStyle = ink;
      ctx.fillRect(15, 23, 90, 23);
      ctx.fillStyle = bg;
      ctx.fillRect(16, 24, 88, 21);
      drawTextCentered('STAGE ' + st.stage + ' CLEAR', 28, ink, 1);
      drawTextCentered('BONUS +' + (1500 * st.stage), 37, mid, 1);
    } else if (st.mode === 'gameover') {
      ctx.fillStyle = bg;
      ctx.fillRect(18, 17, 84, 36);
      ctx.fillStyle = ink;
      ctx.fillRect(19, 18, 82, 34);
      ctx.fillStyle = bg;
      ctx.fillRect(20, 19, 80, 32);
      drawTextCentered('GAME OVER', 22, ink, 1);
      drawTextCentered('SC ' + pad5(st.score), 31, ink, 1);
      drawTextCentered('HI ' + pad5(st.highScore), 38, mid, 1);
      if (Math.floor(st.time / 480) % 2 === 0) {
        drawTextCentered('FIRE TO RETRY', 45, ink, 1);
      }
    } else if (st.bossWarningTimer > 0 && Math.floor(st.time / 120) % 2 === 0) {
      drawTextCentered('WARNING BOSS', 12, ink, 1);
    }
  }

  // =========================================================================
  // Input Handling: Keyboard + Tactile D-Pad + Action Buttons + Direct Drag
  // =========================================================================
  var keyState = { up: false, down: false, left: false, right: false, fire: false, missile: false };
  var dpadState = { up: false, down: false, left: false, right: false };
  var touchFireHeld = false;
  var touchMissileHeld = false;

  function pushInput() {
    engine.setInput({
      up: keyState.up || dpadState.up,
      down: keyState.down || dpadState.down,
      left: keyState.left || dpadState.left,
      right: keyState.right || dpadState.right,
      fire: keyState.fire || touchFireHeld,
      missile: keyState.missile || touchMissileHeld
    });
    dpadBtns.up.classList.toggle('is-active', dpadState.up);
    dpadBtns.down.classList.toggle('is-active', dpadState.down);
    dpadBtns.left.classList.toggle('is-active', dpadState.left);
    dpadBtns.right.classList.toggle('is-active', dpadState.right);
    btnFire.classList.toggle('is-active', touchFireHeld || keyState.fire);
    btnMissile.classList.toggle('is-active', touchMissileHeld || keyState.missile);
  }

  function handlePrimaryStartOrAction() {
    audio.unlock();
    var mode = engine.getState().mode;
    if (mode === 'title' || mode === 'gameover') {
      engine.start();
      syncButtons();
      return true;
    }
    return false;
  }

  function cycleTheme() {
    audio.unlock();
    var idx = THEME_ORDER.indexOf(currentTheme);
    applyTheme(THEME_ORDER[(idx + 1) % THEME_ORDER.length]);
  }

  function toggleMute() {
    audio.setMuted(!audio.isMuted());
    safeSetStorage(storage, CONSTANTS.MUTE_KEY, audio.isMuted() ? '1' : '0');
    if (!audio.isMuted()) audio.unlock();
    syncButtons();
  }

  function toggleAuto() {
    audio.unlock();
    var on = engine.toggleAutoFire();
    safeSetStorage(storage, CONSTANTS.AUTOFIRE_KEY, on ? '1' : '0');
    syncButtons();
  }

  // Keyboard
  window.addEventListener('keydown', function (e) {
    var code = e.code;
    if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Space') {
      e.preventDefault();
    }
    audio.unlock();

    if (code === 'KeyP' || code === 'Escape') {
      engine.togglePause();
      syncButtons();
      return;
    }
    if (code === 'KeyR') {
      engine.restart();
      syncButtons();
      return;
    }
    if (code === 'KeyM') {
      toggleMute();
      return;
    }
    if (code === 'KeyF') {
      toggleAuto();
      return;
    }
    if (code === 'KeyT') {
      cycleTheme();
      return;
    }

    if (code === 'Space' || code === 'KeyZ' || code === 'KeyJ') {
      if (handlePrimaryStartOrAction()) return;
      keyState.fire = true;
    } else if (code === 'KeyX' || code === 'KeyK' || code === 'ShiftLeft' || code === 'ShiftRight') {
      if (handlePrimaryStartOrAction()) return;
      keyState.missile = true;
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      keyState.up = true;
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      keyState.down = true;
    } else if (code === 'ArrowLeft' || code === 'KeyA') {
      keyState.left = true;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      keyState.right = true;
    } else if (code === 'Enter') {
      handlePrimaryStartOrAction();
      return;
    }
    pushInput();
  }, { passive: false });

  window.addEventListener('keyup', function (e) {
    var code = e.code;
    if (code === 'Space' || code === 'KeyZ' || code === 'KeyJ') keyState.fire = false;
    else if (code === 'KeyX' || code === 'KeyK' || code === 'ShiftLeft' || code === 'ShiftRight') keyState.missile = false;
    else if (code === 'ArrowUp' || code === 'KeyW') keyState.up = false;
    else if (code === 'ArrowDown' || code === 'KeyS') keyState.down = false;
    else if (code === 'ArrowLeft' || code === 'KeyA') keyState.left = false;
    else if (code === 'ArrowRight' || code === 'KeyD') keyState.right = false;
    pushInput();
  });

  window.addEventListener('blur', function () {
    keyState.up = keyState.down = keyState.left = keyState.right = false;
    keyState.fire = keyState.missile = false;
    dpadState.up = dpadState.down = dpadState.left = dpadState.right = false;
    touchFireHeld = false;
    touchMissileHeld = false;
    engine.setInput({ targetX: null, targetY: null });
    pushInput();
  });

  // Top & softkey buttons
  btnTheme.addEventListener('click', cycleTheme);
  btnMute.addEventListener('click', toggleMute);
  btnAutofire.addEventListener('click', toggleAuto);
  btnPause.addEventListener('click', function () {
    audio.unlock();
    engine.togglePause();
    syncButtons();
  });
  btnRestart.addEventListener('click', function () {
    audio.unlock();
    engine.restart();
    syncButtons();
  });

  // Tactile D-pad with smooth 8-way sliding
  var dpadPointerId = null;
  function updateDpadFromEvent(e) {
    var rect = dpad.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var dx = e.clientX - cx;
    var dy = e.clientY - cy;
    var dist = Math.hypot(dx, dy);
    var dead = rect.width * 0.10;
    if (dist < dead) {
      dpadState.up = dpadState.down = dpadState.left = dpadState.right = false;
    } else {
      var ang = Math.atan2(dy, dx); // -PI..PI
      dpadState.right = ang > -Math.PI * 0.375 && ang < Math.PI * 0.375;
      dpadState.left = ang > Math.PI * 0.625 || ang < -Math.PI * 0.625;
      dpadState.down = ang > Math.PI * 0.125 && ang < Math.PI * 0.875;
      dpadState.up = ang < -Math.PI * 0.125 && ang > -Math.PI * 0.875;
    }
    pushInput();
  }

  function clearDpad() {
    dpadState.up = dpadState.down = dpadState.left = dpadState.right = false;
    dpadPointerId = null;
    pushInput();
  }

  dpad.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    audio.unlock();
    dpadPointerId = e.pointerId;
    try { dpad.setPointerCapture(e.pointerId); } catch (_e) {}
    updateDpadFromEvent(e);
  });
  dpad.addEventListener('pointermove', function (e) {
    if (e.pointerId !== dpadPointerId) return;
    e.preventDefault();
    updateDpadFromEvent(e);
  });
  dpad.addEventListener('pointerup', function (e) {
    if (e.pointerId !== dpadPointerId) return;
    clearDpad();
  });
  dpad.addEventListener('pointercancel', clearDpad);

  // Action buttons
  btnFire.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    audio.unlock();
    try { btnFire.setPointerCapture(e.pointerId); } catch (_e) {}
    if (handlePrimaryStartOrAction()) return;
    touchFireHeld = true;
    pushInput();
  });
  function releaseFire() {
    touchFireHeld = false;
    pushInput();
  }
  btnFire.addEventListener('pointerup', releaseFire);
  btnFire.addEventListener('pointercancel', releaseFire);

  btnMissile.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    audio.unlock();
    try { btnMissile.setPointerCapture(e.pointerId); } catch (_e) {}
    if (handlePrimaryStartOrAction()) return;
    touchMissileHeld = true;
    pushInput();
  });
  function releaseMissile() {
    touchMissileHeld = false;
    pushInput();
  }
  btnMissile.addEventListener('pointerup', releaseMissile);
  btnMissile.addEventListener('pointercancel', releaseMissile);

  // Direct finger-drag steering on LCD canvas (with slight offset so thumb doesn't cover the ship)
  var canvasPointerId = null;
  function updateCanvasTarget(e) {
    var rect = lcdScreen.getBoundingClientRect();
    var normX = (e.clientX - rect.left) / rect.width;
    var normY = (e.clientY - rect.top) / rect.height;
    // Offset slightly right on touch so thumb stays clear of the starfighter nose
    var offsetX = e.pointerType === 'touch' ? 14 : 0;
    var offsetY = e.pointerType === 'touch' ? -4 : 0;
    engine.setInput({
      targetX: normX * CONSTANTS.WIDTH + offsetX,
      targetY: normY * CONSTANTS.HEIGHT + offsetY
    });
  }

  lcdScreen.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    audio.unlock();
    if (handlePrimaryStartOrAction()) return;
    canvasPointerId = e.pointerId;
    try { lcdScreen.setPointerCapture(e.pointerId); } catch (_e) {}
    updateCanvasTarget(e);
  });
  lcdScreen.addEventListener('pointermove', function (e) {
    if (e.pointerId !== canvasPointerId) return;
    e.preventDefault();
    updateCanvasTarget(e);
  });
  function releaseCanvas(e) {
    if (e.pointerId !== canvasPointerId) return;
    canvasPointerId = null;
    engine.setInput({ targetX: null, targetY: null });
  }
  lcdScreen.addEventListener('pointerup', releaseCanvas);
  lcdScreen.addEventListener('pointercancel', releaseCanvas);

  // Main animation loop (fixed-step friendly with clamped dt)
  var lastTs = performance.now();
  var lastHudAmmo = -1;
  var lastHudMode = '';
  function frame(ts) {
    var dt = ts - lastTs;
    lastTs = ts;
    if (dt > 60) dt = 60;
    engine.step(dt);
    render();
    var st = engine.getState();
    var ammo = st.player ? st.player.missiles : 0;
    if (ammo !== lastHudAmmo || st.mode !== lastHudMode) {
      lastHudAmmo = ammo;
      lastHudMode = st.mode;
      syncButtons();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})(typeof window !== 'undefined' ? window : globalThis);
