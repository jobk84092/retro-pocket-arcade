/* Offline Tetris engine. Coordinates increase rightward and downward. */
(function () {
  'use strict';
  const COLS = 10, ROWS = 20, LOCK_MS = 500, RESET_CAP = 15;
  const COLORS = { I: '#00f0f0', O: '#f0f000', T: '#a000f0', S: '#00f000', Z: '#f00000', J: '#3b82f6', L: '#f97316' };
  const SHAPES = {
    I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1],[0,0,0]],
    S: [[0,1,1],[1,1,0],[0,0,0]],
    Z: [[1,1,0],[0,1,1],[0,0,0]],
    J: [[1,0,0],[1,1,1],[0,0,0]],
    L: [[0,0,1],[1,1,1],[0,0,0]]
  };
  // Official SRS offsets, with the published upward y-axis inverted here.
  const JLSTZ = {
    '01': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
    '10': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
    '12': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
    '21': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
    '23': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
    '32': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
    '30': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
    '03': [[0,0],[1,0],[1,-1],[0,2],[1,2]]
  };
  const I_KICKS = {
    '01': [[0,0],[-2,0],[1,0],[-2,1],[1,-2]],
    '10': [[0,0],[2,0],[-1,0],[2,-1],[-1,2]],
    '12': [[0,0],[-1,0],[2,0],[-1,-2],[2,1]],
    '21': [[0,0],[1,0],[-2,0],[1,2],[-2,-1]],
    '23': [[0,0],[2,0],[-1,0],[2,-1],[-1,2]],
    '32': [[0,0],[-2,0],[1,0],[-2,1],[1,-2]],
    '30': [[0,0],[1,0],[-2,0],[1,2],[-2,-1]],
    '03': [[0,0],[-1,0],[2,0],[-1,-2],[2,1]]
  };
  const TYPES = Object.keys(SHAPES);
  const rotations = {};
  TYPES.forEach(type => {
    let matrix = SHAPES[type];
    rotations[type] = [];
    for (let r = 0; r < 4; r++) {
      const cells = [];
      matrix.forEach((row,y) => row.forEach((v,x) => { if (v) cells.push({x,y}); }));
      rotations[type].push(cells);
      matrix = matrix[0].map((_,x) => matrix.map(row => row[x]).reverse());
    }
  });
  // Public preview constants cannot alter the precomputed collision geometry.
  Object.values(SHAPES).forEach(m => { m.forEach(Object.freeze); Object.freeze(m); });
  Object.freeze(SHAPES); Object.freeze(COLORS);

  function createGame(options) {
    options = options || {};
    const rng = options.rng || Math.random;
    const storageKey = options.storageKey === undefined ? 'facade_tetris_highscore' : options.storageKey;
    let highScore = 0;
    try {
      const value = Number(localStorage.getItem(storageKey));
      if (Number.isFinite(value) && value >= 0) highScore = Math.floor(value);
    } catch (_) { /* file://, private browsing, and Node can deny storage. */ }
    let s;
    function reset(status) {
      s = { board: Array.from({length:ROWS}, () => Array(COLS).fill(null)),
        active:null, hold:null, canHold:true, queue:[], score:0, lines:0,
        level:1, combo:-1, status, lastClearedRows:[], clearId:0,
        gravity:0, lock:0, resets:0, touched:false };
      fillQueue();
      if (status === 'playing') spawn([]);
    }
    function fillQueue() {
      while (s.queue.length < 4) {
        const bag = TYPES.slice();
        for (let i = 6; i > 0; i--) {
          const n = Number(rng());
          const j = Math.floor(Math.max(0, Math.min(1 - Number.EPSILON, Number.isFinite(n) ? n : 0)) * (i + 1));
          [bag[i],bag[j]] = [bag[j],bag[i]];
        }
        s.queue.push(...bag);
      }
    }
    function cells(piece) {
      return rotations[piece.type][piece.rotation].map(c => ({x:c.x+piece.x,y:c.y+piece.y}));
    }
    function fits(piece) {
      return cells(piece).every(c => c.x >= 0 && c.x < COLS && c.y < ROWS && (c.y < 0 || !s.board[c.y][c.x]));
    }
    function grounded() { return s.active && !fits({...s.active,y:s.active.y+1}); }
    function addScore(points) {
      s.score += points;
      if (s.score > highScore) {
        highScore = s.score;
        try { localStorage.setItem(storageKey, String(highScore)); } catch (_) { /* Optional persistence. */ }
      }
    }
    function gameOver(events) {
      s.status = 'gameover'; s.active = null; events.push('gameOver');
    }
    function spawn(events, type) {
      if (!type) { type = s.queue.shift(); fillQueue(); }
      s.active = {type,rotation:0,x:type === 'O' ? 4 : 3,y:type === 'I' ? -1 : 0};
      s.gravity = 0; s.lock = 0; s.resets = 0; s.touched = false;
      if (!fits(s.active)) gameOver(events);
      else if (grounded()) s.touched = true;
    }
    function landing() {
      const p = {...s.active};
      while (fits({...p,y:p.y+1})) p.y++;
      return p;
    }
    function lock(events) {
      events.push('lock');
      const blocks = cells(s.active);
      if (blocks.some(c => c.y < 0)) { gameOver(events); return 0; }
      blocks.forEach(c => { s.board[c.y][c.x] = s.active.type; });
      const rows = [];
      s.board.forEach((row,y) => { if (row.every(Boolean)) rows.push(y); });
      if (rows.length) {
        s.board = s.board.filter((_,y) => !rows.includes(y));
        while (s.board.length < ROWS) s.board.unshift(Array(COLS).fill(null));
        s.combo++;
        addScore(([0,100,300,500,800][rows.length] + 50*Math.max(0,s.combo))*s.level);
        s.lines += rows.length;
        s.lastClearedRows = rows;
        s.clearId++;
        events.push('clear');
        if (rows.length === 4) events.push('tetris');
        const nextLevel = 1 + Math.floor(s.lines/10);
        if (nextLevel !== s.level) { s.level = nextLevel; events.push('levelUp'); }
      } else s.combo = -1;
      s.canHold = true;
      spawn(events);
      return rows.length;
    }
    function adjusted() {
      // Once a piece has touched down, at most 15 successful player moves
      // may reset its timer, including moves that lift it off a ledge.
      if (s.touched && s.resets < RESET_CAP) { s.lock = 0; s.resets++; }
      if (grounded()) s.touched = true;
    }
    const api = {
      start() { if (s.status === 'ready' || s.status === 'gameover') reset('playing'); },
      restart() { reset('playing'); },
      togglePause() { this.setPaused(s.status === 'playing'); },
      setPaused(paused) {
        if (s.status === 'playing' || s.status === 'paused') s.status = paused ? 'paused' : 'playing';
      },
      move(dx) {
        if (s.status !== 'playing' || (dx !== -1 && dx !== 1)) return false;
        const p = {...s.active,x:s.active.x+dx};
        if (!fits(p)) return false;
        s.active = p; adjusted(); return true;
      },
      rotate(dir) {
        if (s.status !== 'playing' || (dir !== -1 && dir !== 1)) return false;
        const rotation = (s.active.rotation+dir+4)%4;
        const kicks = s.active.type === 'O' ? [[0,0]] : (s.active.type === 'I' ? I_KICKS : JLSTZ)[String(s.active.rotation)+rotation];
        for (const [dx,dy] of kicks) {
          const p = {...s.active,rotation,x:s.active.x+dx,y:s.active.y+dy};
          if (fits(p)) { s.active = p; adjusted(); return true; }
        }
        return false;
      },
      softDrop() {
        if (s.status !== 'playing') return false;
        const p = {...s.active,y:s.active.y+1};
        if (!fits(p)) return false;
        s.active = p; addScore(1); s.gravity = 0;
        if (grounded()) s.touched = true;
        return true;
      },
      hardDrop() {
        if (s.status !== 'playing') return {dropped:0,clearedLines:0,events:[]};
        const p = landing(), dropped = p.y-s.active.y, events = [];
        s.active = p; addScore(2*dropped);
        const clearedLines = lock(events);
        return {dropped,clearedLines,events};
      },
      hold() {
        if (s.status !== 'playing' || !s.canHold) return false;
        const previous = s.hold;
        s.hold = s.active.type;
        spawn([], previous);
        s.canHold = false;
        return true;
      },
      tick(dtMs) {
        const events = [];
        if (s.status !== 'playing' || !Number.isFinite(dtMs) || dtMs <= 0) return events;
        let remaining = dtMs;
        // Process time at gravity/lock boundaries so one long frame behaves
        // like many short frames, including the first touchdown's lock delay.
        while (remaining > 0 && s.status === 'playing') {
          const interval = Math.max(50, 1000*Math.pow(0.8,s.level-1));
          const onFloor = grounded();
          if (onFloor) s.touched = true;
          const untilGravity = Math.max(0,interval-s.gravity);
          const untilLock = onFloor ? Math.max(0,LOCK_MS-s.lock) : Infinity;
          const step = Math.min(remaining,untilGravity,untilLock);
          s.gravity += step;
          if (onFloor) s.lock += step;
          remaining -= step;
          if (onFloor && s.lock >= LOCK_MS) { lock(events); continue; }
          if (s.gravity >= interval) {
            s.gravity = 0;
            if (!onFloor) { s.active.y++; if (grounded()) s.touched = true; }
          }
        }
        return events;
      },
      getSnapshot() {
        return {board:s.board.map(row => row.slice()),
          active:s.active ? {...s.active,cells:cells(s.active)} : null,
          ghostCells:s.active ? cells(landing()) : [], hold:s.hold,canHold:s.canHold,
          next:s.queue.slice(0,3),score:s.score,highScore,level:s.level,lines:s.lines,
          combo:s.combo,status:s.status,lastClearedRows:s.lastClearedRows.slice(),clearId:s.clearId};
      }
    };
    reset('ready');
    return api;
  }
  const TetrisEngine = Object.freeze({COLS,ROWS,COLORS,SHAPES,createGame});
  if (typeof window !== 'undefined') window.TetrisEngine = TetrisEngine;
  if (typeof module !== 'undefined' && module.exports) module.exports = TetrisEngine;
}());
