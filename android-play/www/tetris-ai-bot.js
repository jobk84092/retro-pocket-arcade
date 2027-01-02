/* Offline reachable-placement Tetris planner and paced controller. */
(function () {
  'use strict';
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
  const SPEED_PRESETS = Object.freeze({
    zen: Object.freeze({label:'Zen',stepMs:135,dropMode:'soft',softDropMs:42,thinkDelayMs:180}),
    arcade: Object.freeze({label:'Arcade',stepMs:55,dropMode:'hard',softDropMs:22,thinkDelayMs:65}),
    turbo: Object.freeze({label:'Turbo',stepMs:16,dropMode:'hard',softDropMs:8,thinkDelayMs:15})
  });
  const spawn = type => ({type,rotation:0,x:type==='O'?4:3,y:type==='I'?-1:0});
  function fits(board,type,r,x,y) {
    for (const c of rotations[type][r]) {
      const xx=x+c.x, yy=y+c.y;
      if(xx<0||xx>=10||yy>=20||yy< -4||(yy>=0&&(board[yy]&(1<<xx)))) return false;
    }
    return true;
  }
  // BFS includes descent and both SRS directions: slides, tucks and kicked
  // rotations have a concrete executable path, rather than a guessed x/r pair.
  function placements(board,p,paths) {
    if(!p||!rotations[p.type]||!fits(board,p.type,p.rotation,p.x,p.y)) return [];
    const type=p.type, shapes=rotations[type], kicks=type==='I'?I_KICKS:JLSTZ;
    const queue=[], seen=new Uint8Array(1600), drops=new Uint8Array(1600), landed=new Set(), result=[];
    if(!paths) { let top=board.findIndex(v=>v); if(top<0) top=20; p={...p,y:Math.max(p.y,top-4)}; }
    function add(x,y,r,parent,action) {
      const key=((y+4)*16+x+3)*4+r;
      if(key<0||key>=seen.length||seen[key]||!fits(board,type,r,x,y)) return;
      seen[key]=1; queue.push({x,y,r,parent,action});
    }
    add(p.x,p.y,p.rotation,-1,null);
    for(let i=0;i<queue.length;i++) {
      const q=queue[i]; let y=q.y;
      while(fits(board,type,q.r,q.x,y+1)) y++;
      const dropKey=((y+4)*16+q.x+3)*4+q.r;
      if(!drops[dropKey]) {
      drops[dropKey]=1;
      const cells=shapes[q.r].map(c=>({x:c.x+q.x,y:c.y+y}));
      const key=cells.map(c=>c.y*10+c.x).sort((a,b)=>a-b).join(',');
      if(!landed.has(key)&&cells.every(c=>c.y>=0)) {
        landed.add(key);
        const actions=[];
        if(paths) { let j=i; while(queue[j].parent>=0) { actions.push(queue[j].action); j=queue[j].parent; } actions.reverse(); }
        result.push({type,rotation:q.r,x:q.x,y,cells,actions});
      }
      }
      add(q.x-1,q.y,q.r,i,'left'); add(q.x+1,q.y,q.r,i,'right');
      if(type!=='O') for(const dir of [1,-1]) {
        const r=(q.r+dir+4)%4;
        for(const [dx,dy] of kicks[String(q.r)+r]) {
          if(fits(board,type,r,q.x+dx,q.y+dy)) { add(q.x+dx,q.y+dy,r,i,dir===1?'rotCW':'rotCCW'); break; }
        }
      }
      add(q.x,q.y+1,q.r,i,'softDrop');
    }
    return result;
  }
  function evaluate(board,p) {
    const b=board.slice(); for(const c of p.cells) b[c.y]|=1<<c.x;
    let clears=0;
    for(let y=19;y>=0;y--) if(b[y]===1023) { b.splice(y,1); clears++; }
    while(b.length<20) b.unshift(0);
    const heights=[]; let aggregate=0,holes=0,covered=0,max=0,bump=0,wells=0;
    for(let x=0;x<10;x++) {
      let height=0,blocks=0;
      for(let y=0;y<20;y++) {
        if(b[y]&(1<<x)) { if(!height) height=20-y; blocks++; }
        else if(height) { holes++; covered+=blocks; }
      }
      heights.push(height); aggregate+=height; max=Math.max(max,height);
      if(x) bump+=Math.abs(height-heights[x-1]);
    }
    for(let x=0;x<10;x++) {
      const d=Math.max(0,Math.min(x?heights[x-1]:20,x<9?heights[x+1]:20)-heights[x]);
      // A single edge well is useful for an I; deep internal wells are costly.
      wells+=(x===0||x===9)?Math.max(0,d-4)*1.5:d*(d+1)/2;
    }
    const score=clears*9+(clears===4?24:0)-aggregate*.52-holes*8-covered*.65-bump*.38-wells*.35-Math.pow(Math.max(0,max-12),2)*2;
    return {board:b,clears,score};
  }
  function createBot(options) {
    options=options||{};
    let speed='arcade',lookahead=2,useHold=true,plan=null,index=0,elapsed=0,waiting=true,boardKey=null,expected=null,search=null,searchKey=null;
    function reset() { plan=null;index=0;elapsed=0;waiting=true;boardKey=null;expected=null;search=null;searchKey=null; }
    function setSpeed(v) { if(!SPEED_PRESETS[v]) throw new RangeError('Unknown speed'); speed=v; }
    function setLookahead(v) { if(v!==1&&v!==2) throw new RangeError('Lookahead must be 1 or 2'); lookahead=v;reset(); }
    function* searchMove(s) {
      if(!s||s.status!=='playing'||!s.active) return null;
      const board=s.board.map(row=>row.reduce((mask,v,x)=>mask|(v?1<<x:0),0));
      const branches=[{p:s.active,hold:false,next:s.next&&s.next[0]}];
      if(useHold&&s.canHold&&(s.hold||(s.next&&s.next[0]))) branches.push({p:spawn(s.hold||s.next[0]),hold:true,next:s.next&&s.next[s.hold?0:1]});
      let best=null,count=0;
      for(const branch of branches) {
        for(const p of placements(board,branch.p,true)) {
          count++; const e=evaluate(board,p); let score=e.score;
          if(lookahead===2&&branch.next) {
            let future=-10000;
            for(const n of placements(e.board,spawn(branch.next),false)) { count++; const v=evaluate(e.board,n).score; if(v>future) future=v; }
            score=e.clears*9+(e.clears===4?24:0)+.25*e.score+.85*future;
          }
          yield null;
          score-=p.actions.length*.001+(branch.hold?.015:0);
          if(!best||score>best.score) best={useHold:branch.hold,targetType:p.type,targetRotation:p.rotation,targetX:p.x,targetY:p.y,targetCells:p.cells,actions:(branch.hold?['hold']:[]).concat(p.actions,'hardDrop'),score,expectedClears:e.clears};
        }
      }
      if(best) best.evaluatedCount=count;
      return best;
    }
    function planMove(s) { const work=searchMove(s); let item; do { item=work.next(); } while(!item.done); return item.value; }
    function signature(s) { return s.board.map(r=>r.map(v=>v||'.').join('')).join('|')+';'+s.next.join(',')+';'+s.hold+';'+s.canHold; }
    function step(game,dtMs) {
      let s=game.getSnapshot();
      if(s.status!=='playing') return {acted:false,action:null,events:[],plan:null};
      const key=signature(s), a=s.active;
      if(plan&&(key!==boardKey||!a||a.type!==expected.type||a.rotation!==expected.rotation||a.x!==expected.x||a.y<expected.y)) reset();
      if(!plan) {
        // Spread exhaustive two-ply work across frames; the synchronous public
        // planMove is also available for tests and callers without a frame loop.
        const sk=key+';'+a.type+';'+a.rotation+';'+a.x;
        if(!search||searchKey!==sk) { search=searchMove(s);searchKey=sk; }
        const now=()=>typeof performance!=='undefined'?performance.now():Date.now();
        const deadline=now()+3;
        let item;
        do { item=search.next(); } while(!item.done&&now()<deadline);
        if(!item.done) return {acted:false,action:null,events:[],plan:null};
        plan=item.value;search=null;index=0;waiting=true;elapsed=0;boardKey=key;expected=a&&{...a};
      }
      if(!plan) { const r=game.hardDrop();reset();return {acted:true,action:'hardDrop',events:r.events||[],plan:null}; }
      elapsed+=Number.isFinite(dtMs)?Math.max(0,dtMs):0;
      const preset=SPEED_PRESETS[speed];
      let action=plan.actions[index];
      // Zen descends visibly, then uses hardDrop to lock at the floor.
      if(action==='hardDrop'&&preset.dropMode==='soft'&&s.ghostCells.some((c,i)=>c.y!==a.cells[i].y)) action='softDrop';
      const delay=waiting?preset.thinkDelayMs:action==='softDrop'?preset.softDropMs:preset.stepMs;
      if(elapsed<delay) return {acted:false,action:null,events:[],plan};
      elapsed=0;waiting=false;
      let result;
      if(action==='hold') result=game.hold();
      else if(action==='left'||action==='right') result=game.move(action==='left'?-1:1);
      else if(action==='rotCW'||action==='rotCCW') result=game.rotate(action==='rotCW'?1:-1);
      else if(action==='softDrop') result=game.softDrop();
      else result=game.hardDrop();
      const events=result&&result.events||[];
      if(result===false) {
        // Gravity can invalidate a formerly reachable tuck. A safe lock makes
        // forward progress even if an adapter persistently rejects a move.
        const fallback=game.hardDrop(); reset();
        return {acted:true,action:'hardDrop',events:fallback.events||[],plan:null};
      }
      if(action==='hardDrop') reset();
      else {
        if(action===plan.actions[index]) index++;
        s=game.getSnapshot();boardKey=signature(s);expected=s.active&&{...s.active};
      }
      return {acted:true,action,events,plan};
    }
    if(options.speed!==undefined) setSpeed(options.speed);
    if(options.lookahead!==undefined) setLookahead(options.lookahead);
    if(options.useHold!==undefined) useHold=!!options.useHold;
    return {setSpeed,setLookahead,setUseHold(v){useHold=!!v;reset();},getConfig:()=>({speed,lookahead,useHold}),reset,planMove,step,getCurrentPlan:()=>plan};
  }
  const api=Object.freeze({SPEED_PRESETS,createBot});
  if(typeof window!=='undefined') window.TetrisAIBot=api;
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
}());
