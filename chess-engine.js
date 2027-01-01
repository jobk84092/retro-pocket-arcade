/* Offline chess rules, tapered PeSTO evaluation, and bounded alpha-beta search. */
(function () {
'use strict';
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FILES = 'abcdefgh', TYPES = 'pnbrqk';
const VALUE = {p:100,n:320,b:330,r:500,q:900,k:0};
const MG_VALUE=[82,337,365,477,1025,0], EG_VALUE=[94,281,297,512,936,0], PHASE=[0,1,1,2,4,0];
// PeSTO tables, a8 through h1; black uses a vertically reflected index.
const MG=[
[0,0,0,0,0,0,0,0,98,134,61,95,68,126,34,-11,-6,7,26,31,65,56,25,-20,-14,13,6,21,23,12,17,-23,-27,-2,-5,12,17,6,10,-25,-26,-4,-4,-10,3,3,33,-12,-35,-1,-20,-23,-15,24,38,-22,0,0,0,0,0,0,0,0],
[-167,-89,-34,-49,61,-97,-15,-107,-73,-41,72,36,23,62,7,-17,-47,60,37,65,84,129,73,44,-9,17,19,53,37,69,18,22,-13,4,16,13,28,19,21,-8,-23,-9,12,10,19,17,25,-16,-29,-53,-12,-3,-1,18,-14,-19,-105,-21,-58,-33,-17,-28,-19,-23],
[-29,4,-82,-37,-25,-42,7,-8,-26,16,-18,-13,30,59,18,-47,-16,37,43,40,35,50,37,-2,-4,5,19,50,37,37,7,-2,-6,13,13,26,34,12,10,4,0,15,15,15,14,27,18,10,4,15,16,0,7,21,33,1,-33,-3,-14,-21,-13,-12,-39,-21],
[32,42,32,51,63,9,31,43,27,32,58,62,80,67,26,44,-5,19,26,36,17,45,61,16,-24,-11,7,26,24,35,-8,-20,-36,-26,-12,-1,9,-7,6,-23,-45,-25,-16,-17,3,0,-5,-33,-44,-16,-20,-9,-1,11,-6,-71,-19,-13,1,17,16,7,-37,-26],
[-28,0,29,12,59,44,43,45,-24,-39,-5,1,-16,57,28,54,-13,-17,7,8,29,56,47,57,-27,-27,-16,-16,-1,17,-2,1,-9,-26,-9,-10,-2,-4,3,-3,-14,2,-11,-2,-5,2,14,5,-35,-8,11,2,8,15,-3,1,-1,-18,-9,10,-15,-25,-31,-50],
[-65,23,16,-15,-56,-34,2,13,29,-1,-20,-7,-8,-4,-38,-29,-9,24,2,-16,-20,6,22,-22,-17,-20,-12,-27,-30,-25,-14,-36,-49,-1,-27,-39,-46,-44,-33,-51,-14,-14,-22,-46,-44,-30,-15,-27,1,7,-8,-64,-43,-16,9,8,-15,36,12,-54,8,-28,24,14]
];
const EG=[
[0,0,0,0,0,0,0,0,178,173,158,134,147,132,165,187,94,100,85,67,56,53,82,84,32,24,13,5,-2,4,17,17,13,9,-3,-7,-7,-8,3,-1,4,7,-6,1,0,-5,-1,-8,13,8,8,10,13,0,2,-7,0,0,0,0,0,0,0,0],
[-58,-38,-13,-28,-31,-27,-63,-99,-25,-8,-25,-2,-9,-25,-24,-52,-24,-20,10,9,-1,-9,-19,-41,-17,3,22,22,22,11,8,-18,-18,-6,16,25,16,17,4,-18,-23,-3,-1,15,10,-3,-20,-22,-42,-20,-10,-5,-2,-20,-23,-44,-29,-51,-23,-15,-22,-18,-50,-64],
[-14,-21,-11,-8,-7,-9,-17,-24,-8,-4,7,-12,-3,-13,-4,-14,2,-8,0,-1,-2,6,0,4,-3,9,12,9,14,10,3,2,-6,3,13,19,7,10,-3,-9,-12,-3,8,10,13,3,-7,-15,-14,-18,-7,-1,4,-9,-15,-27,-23,-9,-23,-5,-9,-16,-5,-17],
[13,10,18,15,12,12,8,5,11,13,13,11,-3,3,8,3,7,7,7,5,4,-3,-5,-3,4,3,13,1,2,1,-1,2,3,5,8,4,-5,-6,-8,-11,-4,0,-5,-1,-7,-12,-8,-16,-6,-6,0,2,-9,-9,-11,-3,-9,2,3,-1,-5,-13,4,-20],
[-9,22,22,27,27,19,10,20,-17,20,32,41,58,25,30,0,-20,6,9,49,47,35,19,9,3,22,24,45,57,40,57,36,-18,28,19,47,31,34,39,23,-16,-27,15,6,9,17,10,5,-22,-23,-30,-16,-16,-23,-36,-32,-33,-28,-22,-43,-5,-32,-20,-41],
[-74,-35,-18,-18,-11,15,4,-17,-12,17,14,17,17,38,23,11,10,17,23,15,20,45,44,13,-8,22,24,27,26,33,26,3,-18,-4,21,24,27,23,9,-11,-19,-3,11,21,23,16,7,-9,-27,-11,4,13,14,4,-5,-17,-53,-34,-21,-11,-28,-14,-24,-43]
];
const DIR={n:[-33,-31,-18,-14,14,18,31,33],b:[-17,-15,15,17],r:[-16,-1,1,16],q:[-17,-16,-15,-1,1,15,16,17],k:[-17,-16,-15,-1,1,15,16,17]};
const opposite=c=>c==='w'?'b':'w';
const color=p=>p===p.toUpperCase()?'w':'b';
const square=i=>FILES[i&7]+(8-(i>>4));
const index=s=>typeof s==='string'&&/^[a-h][1-8]$/.test(s)?(8-Number(s[1]))*16+FILES.indexOf(s[0]):-1;
const piece=p=>p?{type:p.toLowerCase(),color:color(p)}:null;
const cleanSan=s=>s.replace(/[!?+#]+$/g,'').replace(/0/g,'O');
const moveId=m=>m?m.from+':'+m.to+':'+(m.promotion||''):'';
class Position {
 constructor(fen=START_FEN){
  this.b=Array(128).fill(null); this.side='w'; this.castle='';this.ep=-1;this.half=0;this.full=1;this.stack=[];this.played=[];this.keys=[];
  const f=String(fen).trim().split(/\s+/), ranks=(f[0]||'').split('/');
  if(f.length!==6||ranks.length!==8||!/[wb]/.test(f[1])||!/^([KQkq]+|-)$/.test(f[2])||!(f[3]==='-'||/^[a-h][36]$/.test(f[3]))||!/^\d+$/.test(f[4])||! /^[1-9]\d*$/.test(f[5]))throw new Error('Invalid FEN');
  let kings={w:0,b:0};
  ranks.forEach((r,row)=>{let col=0;for(const c of r){if(/[1-8]/.test(c))col+=+c;else if(/[pnbrqkPNBRQK]/.test(c)&&col<8){this.b[row*16+col++]=c;if(c.toLowerCase()==='k')kings[color(c)]++;}else throw new Error('Invalid FEN board');}if(col!==8)throw new Error('Invalid FEN rank');});
  if(kings.w!==1||kings.b!==1||! /^[wb]$/.test(f[1])||new Set(f[2]).size!==f[2].length)throw new Error('Invalid FEN kings or side');
  this.side=f[1];this.castle=f[2]==='-'?'':f[2];this.ep=f[3]==='-'?-1:index(f[3]);this.half=+f[4];this.full=+f[5];this.keys=[this._key()];
 }
 clone(){const p=Object.create(Position.prototype);p.b=this.b.slice();p.side=this.side;p.castle=this.castle;p.ep=this.ep;p.half=this.half;p.full=this.full;p.stack=this.stack.map(s=>({...s,changes:s.changes.map(x=>x.slice())}));p.played=this.played.map(m=>({...m}));p.keys=this.keys.slice();return p;}
 fen(){let ranks=[];for(let r=0;r<8;r++){let s='',empty=0;for(let f=0;f<8;f++){const p=this.b[r*16+f];if(!p)empty++;else{if(empty)s+=empty;empty=0;s+=p;}}if(empty)s+=empty;ranks.push(s);}return ranks.join('/')+' '+this.side+' '+(this.castle||'-')+' '+(this.ep<0?'-':square(this.ep))+' '+this.half+' '+this.full;}
 turn(){return this.side;}
 board(){return Array.from({length:8},(_,r)=>Array.from({length:8},(_,f)=>piece(this.b[r*16+f])));}
 get(s){let i=index(s);return i<0?null:piece(this.b[i]);}
 _king(c){const k=c==='w'?'K':'k';return this.b.indexOf(k);}
 _attacked(s,by){
  const pawn=by==='w'?'P':'p', back=by==='w'?16:-16;
  for(const d of [-1,1]){const t=s+back+d;if(!(t&0x88)&&this.b[t]===pawn)return true;}
  for(const d of DIR.n){let t=s+d;if(!(t&0x88)&&this.b[t]&&(color(this.b[t])===by)&&this.b[t].toLowerCase()==='n')return true;}
  for(const d of DIR.q){let t=s+d,dist=1;while(!(t&0x88)){const p=this.b[t];if(p){if(color(p)===by){const k=p.toLowerCase();if(k==='q'||(dist===1&&k==='k')||(DIR.b.includes(d)?k==='b':k==='r'))return true;}break;}t+=d;dist++;}}
  return false;
 }
 inCheck(){return this._attacked(this._king(this.side),opposite(this.side));}
 _pseudo(){let list=[];const us=this.side,them=opposite(us);const add=(a,t,flags='',promotion)=>{let captured=this.b[t];if(captured&&captured.toLowerCase()==='k')return;list.push({from:a,to:t,piece:this.b[a].toLowerCase(),color:us,captured:flags.includes('e')?'p':captured?captured.toLowerCase():undefined,promotion,flags:flags||'n'});};
  for(let a=0;a<128;a++){if(a&0x88){a+=7;continue;}const p=this.b[a];if(!p||color(p)!==us)continue;const type=p.toLowerCase();
   if(type==='p'){const d=us==='w'?-16:16,prom=us==='w'?0:7,start=us==='w'?6:1;let t=a+d;
    const pawnMove=(t,flags)=>{if((t>>4)===prom)for(const pr of ['q','r','b','n'])add(a,t,flags+'p',pr);else add(a,t,flags);};
    if(!(t&0x88)&&!this.b[t]){pawnMove(t,'');if((a>>4)===start&&!this.b[t+d])add(a,t+d,'b');}
    for(const delta of [-1,1]){t=a+d+delta;if(t&0x88)continue;if(this.b[t]&&color(this.b[t])===them)pawnMove(t,'c');else if(t===this.ep&&!this.b[t]&&this.b[t-d]===(us==='w'?'p':'P'))add(a,t,'ce');}
   }else{for(const d of DIR[type]){let t=a+d;while(!(t&0x88)){if(this.b[t]){if(color(this.b[t])===them)add(a,t,'c');break;}add(a,t);if(type==='k'||type==='n')break;t+=d;}}
    if(type==='k'){const home=us==='w'?116:4, rook=us==='w'?'R':'r';if(a===home&&!this._attacked(a,them)){
      if(this.castle.includes(us==='w'?'K':'k')&&this.b[a+3]===rook&&!this.b[a+1]&&!this.b[a+2]&&!this._attacked(a+1,them)&&!this._attacked(a+2,them))add(a,a+2,'k');
      if(this.castle.includes(us==='w'?'Q':'q')&&this.b[a-4]===rook&&!this.b[a-1]&&!this.b[a-2]&&!this.b[a-3]&&!this._attacked(a-1,them)&&!this._attacked(a-2,them))add(a,a-2,'q');
    }}
   }
  }return list;
 }
 _make(m){const s={side:this.side,castle:this.castle,ep:this.ep,half:this.half,full:this.full,changes:[]};const put=(i,p)=>{s.changes.push([i,this.b[i]]);this.b[i]=p;};const p=this.b[m.from];put(m.from,null);put(m.to,m.promotion?(m.color==='w'?m.promotion.toUpperCase():m.promotion):p);
  if(m.flags.includes('e'))put(m.to+(m.color==='w'?16:-16),null);
  if(m.flags==='k'){put(m.from+3,null);put(m.from+1,m.color==='w'?'R':'r');}if(m.flags==='q'){put(m.from-4,null);put(m.from-1,m.color==='w'?'R':'r');}
  if(m.piece==='k')this.castle=this.castle.replace(m.color==='w'?/[KQ]/g:/[kq]/g,'');
  const rights={0:'q',7:'k',112:'Q',119:'K'};for(const i of [m.from,m.to])if(rights[i])this.castle=this.castle.replace(rights[i],'');
  this.ep=m.piece==='p'&&Math.abs(m.to-m.from)===32?(m.from+m.to)/2:-1;this.half=m.piece==='p'||m.captured?0:this.half+1;if(this.side==='b')this.full++;this.side=opposite(this.side);return s;
 }
 _unmake(s){for(let i=s.changes.length-1;i>=0;i--){const [a,p]=s.changes[i];this.b[a]=p;}this.side=s.side;this.castle=s.castle;this.ep=s.ep;this.half=s.half;this.full=s.full;}
 _legal(){const us=this.side;return this._pseudo().filter(m=>{const s=this._make(m);const ok=!this._attacked(this._king(us),this.side);this._unmake(s);return ok;});}
 _san(m,legal){let san;if(m.flags==='k')san='O-O';else if(m.flags==='q')san='O-O-O';else{san=m.piece==='p'?'':m.piece.toUpperCase();if(m.piece!=='p'){const other=legal.filter(x=>x!==m&&x.piece===m.piece&&x.to===m.to);if(other.length){if(!other.some(x=>(x.from&7)===(m.from&7)))san+=square(m.from)[0];else if(!other.some(x=>(x.from>>4)===(m.from>>4)))san+=square(m.from)[1];else san+=square(m.from);}}else if(m.captured)san+=square(m.from)[0];if(m.captured)san+='x';san+=square(m.to);if(m.promotion)san+='='+m.promotion.toUpperCase();}
  const s=this._make(m);if(this.inCheck())san+=this._legal().length?'+':'#';this._unmake(s);return san;
 }
 _public(m,san){return {...m,from:square(m.from),to:square(m.to),san};}
 legalMoves(from){const legal=this._legal();return legal.filter(m=>from===undefined||m.from===index(from)).map(m=>this._public(m,this._san(m,legal)));}
 _resolve(input,legal){if(typeof input==='string'){const san=cleanSan(input.trim());return legal.find(m=>cleanSan(this._san(m,legal))===san)||null;}if(input&&typeof input==='object'&&(input.promotion===undefined||typeof input.promotion==='string'))return legal.find(m=>m.from===index(input.from)&&m.to===index(input.to)&&(m.promotion||'')===(input.promotion||'').toLowerCase())||null;return null;}
 move(input){const legal=this._legal(),m=this._resolve(input,legal);if(!m)return null;const san=this._san(m,legal),s=this._make(m);const out={...this._public(m,san),fenAfter:this.fen(),inCheck:this.inCheck(),isCheckmate:false};out.isCheckmate=out.inCheck&&!this._legal().length;this.stack.push(s);this.played.push(out);this.keys.push(this._key());return {...out};}
 undo(){if(!this.stack.length)return null;this._unmake(this.stack.pop());this.keys.pop();return {...this.played.pop()};}
 history(){return this.played.map(m=>({...m}));}
 _key(){// FIDE repetition counts en passant only when a legal capture exists.
  const f=this.fen().split(' ');if(this.ep>=0&&!this._legal().some(m=>m.flags.includes('e')))f[3]='-';return f.slice(0,4).join(' ');
 }
 _insufficient(){let minors=[];for(let a=0;a<128;a++){if(a&0x88){a+=7;continue;}const p=this.b[a];if(!p||p.toLowerCase()==='k')continue;const t=p.toLowerCase();if(t==='p'||t==='r'||t==='q')return false;minors.push({t,s:((a>>4)+(a&7))%2});}return minors.length<=1||minors.every(p=>p.t==='b'&&p.s===minors[0].s);}
 _ruleDraw(){return this.half>=100||this._insufficient()||this.keys.filter(k=>k===this.keys[this.keys.length-1]).length>=3;}
 isCheckmate(){return this.inCheck()&&!this._legal().length;}
 isStalemate(){return !this.inCheck()&&!this._legal().length;}
 isDraw(){return !this.isCheckmate()&&(this._ruleDraw()||this.isStalemate());}
 isGameOver(){return this._ruleDraw()||!this._legal().length;}
 materialBalance(){// Conventional teaching values, independent of tapered search values.
  const standard={p:1,n:3,b:3,r:5,q:9,k:0};let white=0,black=0;for(const p of this.b)if(p){if(color(p)==='w')white+=standard[p.toLowerCase()];else black+=standard[p.toLowerCase()];}
  return {white,black,diff:white-black,capturedByWhite:this.played.filter(m=>m.color==='w'&&m.captured).map(m=>m.captured),capturedByBlack:this.played.filter(m=>m.color==='b'&&m.captured).map(m=>m.captured)};
 }
}
function evaluatePosition(pos){
 const p=typeof pos==='string'?new Position(pos):pos;let mg=0,eg=0,pmg=0,peg=0,phase=0,activity=0,center=0,safety=0,pawns=0;const pawnFiles={w:Array(8).fill(0),b:Array(8).fill(0)},pawnSquares={w:[],b:[]},attacks={w:new Int16Array(128),b:new Int16Array(128)};let bishops={w:0,b:0};
 for(let a=0;a<128;a++){if(a&0x88){a+=7;continue;}const pc=p.b[a];if(!pc)continue;const c=color(pc),sign=c==='w'?1:-1,t=pc.toLowerCase(),ti=TYPES.indexOf(t),sq=(a>>4)*8+(a&7),ps=c==='w'?sq:sq^56;phase+=PHASE[ti];mg+=sign*MG_VALUE[ti];eg+=sign*EG_VALUE[ti];pmg+=sign*MG[ti][ps];peg+=sign*EG[ti][ps];
  if(t==='p'){pawnFiles[c][a&7]++;pawnSquares[c].push(a);for(const d of [-1,1]){const target=a+(c==='w'?-16:16)+d;if(!(target&0x88))attacks[c][target]++;}}
  else{if(t==='b')bishops[c]++;let mobility=0;for(const d of DIR[t]){let to=a+d;while(!(to&0x88)){attacks[c][to]++;if(!p.b[to]||color(p.b[to])!==c)mobility++;if(p.b[to]||t==='n'||t==='k')break;to+=d;}}if(t!=='k')activity+=sign*mobility*({n:4,b:4,r:2,q:1}[t]);}
 }
 phase=Math.min(24,phase);const material=Math.round((mg*phase+eg*(24-phase))/24);activity+=Math.round((pmg*phase+peg*(24-phase))/24);if(bishops.w>=2)activity+=28;if(bishops.b>=2)activity-=28;
 for(const c of ['w','b']){const sign=c==='w'?1:-1,enemy=opposite(c),files=pawnFiles[c];for(const a of pawnSquares[c]){const f=a&7,r=a>>4,advance=c==='w'?6-r:r-1;if(!files[f-1]&&!files[f+1])pawns-=sign*13;if(files[f]>1)pawns-=sign*11*(files[f]-1)/files[f];const passed=!pawnSquares[enemy].some(b=>Math.abs((b&7)-f)<=1&&(c==='w'?(b>>4)<r:(b>>4)>r));if(passed)pawns+=sign*(10+advance*advance*6)*(1-phase/48);}
  const king=p._king(c);if(king>=0){let danger=0,shield=0;for(const d of [0,...DIR.k]){const a=king+d;if(!(a&0x88))danger+=attacks[enemy][a]*(d===0?7:3);}for(const d of [-1,0,1]){const a=king+(c==='w'?-16:16)+d;if(!(a&0x88)&&p.b[a]===(c==='w'?'P':'p'))shield+=9;}safety+=sign*Math.round((shield-danger)*phase/24);}
 }
 for(let r=2;r<=5;r++)for(let f=2;f<=5;f++){const a=r*16+f,weight=(r===3||r===4)&&(f===3||f===4)?5:2;center+=weight*(attacks.w[a]-attacks.b[a]);if(p.b[a])center+=color(p.b[a])==='w'?weight:-weight;}
 const breakdown={material,pieceActivity:Math.round(activity),centerControl:center,kingSafety:safety,pawnStructure:Math.round(pawns)};let cp=Object.values(breakdown).reduce((a,b)=>a+b,0);if(p._insufficient())cp=0;const lead=cp>=0?'White':'Black';let terms=Object.entries(breakdown).filter(([,v])=>cp>=0?v>15:v< -15).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,2).map(([k])=>({material:'material',pieceActivity:'piece activity',centerControl:'center control',kingSafety:'king safety',pawnStructure:'pawn structure'}[k]));return {cp,pawnScore:cp/100,breakdown,summary:Math.abs(cp)<20?'The position is balanced.':lead+' leads in '+(terms.join(' and ')||'overall position')+'.'};
}
function replayMoves(sanList,startFen){const frames=[];let pos;try{pos=new Position(startFen);}catch(e){return {ok:false,error:e.message,errorIndex:0,frames};}const frame=(ply,move)=>({ply,move,fen:pos.fen(),inCheck:pos.inCheck(),isCheckmate:pos.isCheckmate(),material:pos.materialBalance(),evalCp:evaluatePosition(pos).cp});frames.push(frame(0,null));if(!Array.isArray(sanList))return {ok:false,error:'Expected a SAN move array',errorIndex:0,frames};for(let i=0;i<sanList.length;i++){if(typeof sanList[i]!=='string')return {ok:false,error:'Expected SAN string at ply '+(i+1),errorIndex:i,frames};const move=pos.move(sanList[i]);if(!move)return {ok:false,error:'Illegal SAN "'+sanList[i]+'" at ply '+(i+1),errorIndex:i,frames};frames.push(frame(i+1,move));}return {ok:true,frames};}
const MATE=100000;
function searchBestMove(position,options={}){
 const p=position.clone(),maxDepth=Math.max(1,Math.floor(options.maxDepth||5)),budget=Math.max(1,options.budgetMs===undefined?280:options.budgetMs),deadline=Date.now()+budget;let nodes=0,doneDepth=0;const tt=new Map(),killers=[],path=p.keys.slice(),TIMEOUT={};let root=p._legal(),best=root[0]||null,bestScore=0,bestLine=best?[best]:[];
 const relative=()=>evaluatePosition(p).cp*(p.side==='w'?1:-1);
 const key=()=>p.fen().split(' ').slice(0,4).join(' ');
 const check=()=>{nodes++;if((nodes&63)===0&&Date.now()>=deadline)throw TIMEOUT;};
 function sorted(moves,hash,ply){const ks=killers[ply]||[];const val=m=>(moveId(m)===hash?10000000:0)+(m.captured?100000+10*VALUE[m.captured]-VALUE[m.piece]:0)+(m.promotion?80000+VALUE[m.promotion]:0)+(ks.includes(moveId(m))?50000:0);return moves.sort((a,b)=>val(b)-val(a));}
 function draw(){return p.half>=100||p._insufficient()||path.filter(k=>k===path[path.length-1]).length>=3;}
 function push(m){const s=p._make(m);path.push(p._key());return s;}
 function pop(s){path.pop();p._unmake(s);}
 function quiesce(alpha,beta,ply,qdepth){check();const inCheck=p.inCheck(),moves=p._legal();if(!moves.length)return inCheck?-MATE+ply:0;if(draw())return 0;const stand=relative();if(!inCheck){if(stand>=beta)return stand;if(stand>alpha)alpha=stand;}if(qdepth>=10)return inCheck?stand-50:alpha;
  const candidates=inCheck?moves:moves.filter(m=>m.captured||m.promotion);for(const m of sorted(candidates,'',ply)){const s=push(m);let score;try{score=-quiesce(-beta,-alpha,ply+1,qdepth+1);}finally{pop(s);}if(score>=beta)return score;if(score>alpha)alpha=score;}return alpha;
 }
 function negamax(depth,alpha,beta,ply){check();if(depth<=0)return {score:quiesce(alpha,beta,ply,0),line:[]};const moves=p._legal();if(!moves.length)return {score:p.inCheck()?-MATE+ply:0,line:[]};if(draw())return {score:0,line:[]};// Only reversible history can affect future repetitions. Sorting its multiset
  // permits safe transpositions while retaining the repetition context.
  const k=key()+' '+p.half+' '+path.slice(-p.half-1).sort().join('|'),entry=tt.get(k),original=alpha;
  if(entry&&entry.depth>=depth){const score=entry.score>MATE-1000?entry.score-ply:entry.score< -MATE+1000?entry.score+ply:entry.score;if(entry.flag==='exact'||entry.flag==='lower'&&score>=beta||entry.flag==='upper'&&score<=alpha)return {score,line:entry.line};}
  let scoreBest=-Infinity,line=[];for(const m of sorted(moves,entry&&entry.best,ply)){const s=push(m);let result;try{result=negamax(depth-1,-beta,-alpha,ply+1);}finally{pop(s);}const score=-result.score;if(score>scoreBest){scoreBest=score;line=[m,...result.line];}if(score>alpha)alpha=score;if(alpha>=beta){if(!m.captured){killers[ply]=[moveId(m),...((killers[ply]||[]).filter(x=>x!==moveId(m)))].slice(0,2);}break;}}
  const stored=scoreBest>MATE-1000?scoreBest+ply:scoreBest< -MATE+1000?scoreBest-ply:scoreBest;if(tt.size<75000)tt.set(k,{depth,score:stored,flag:scoreBest<=original?'upper':scoreBest>=beta?'lower':'exact',best:moveId(line[0]),line});return {score:scoreBest,line};
 }
 if(!root.length)return {move:null,san:null,scoreCp:p.inCheck()?(p.side==='w'?-MATE:MATE):0,depth:0,nodes:0,pv:[]};
 bestScore=relative();if(p._ruleDraw())return {move:null,san:null,scoreCp:0,depth:0,nodes:0,pv:[]};
 for(let depth=1;depth<=maxDepth;depth++){try{let alpha=-Infinity,score=-Infinity,line=[];root=sorted(root,moveId(best),0);for(const m of root){if(Date.now()>=deadline)throw TIMEOUT;const s=push(m);let result;try{result=negamax(depth-1,-Infinity,-alpha,1);}finally{pop(s);}const v=-result.score;if(v>score){score=v;line=[m,...result.line];}if(v>alpha)alpha=v;}best=line[0];bestScore=score;bestLine=line;doneDepth=depth;if(score>MATE-1000)break;}catch(e){if(e!==TIMEOUT)throw e;break;}if(Date.now()>=deadline)break;}
 const san=p._san(best,root),move=p._public(best,san),pv=[],q=p.clone();for(const raw of bestLine.slice(0,6)){const legal=q._legal(),m=legal.find(x=>moveId(x)===moveId(raw));if(!m)break;pv.push(q._san(m,legal));q._make(m);}return {move,san,scoreCp:Math.round(bestScore*(p.side==='w'?1:-1)),depth:doneDepth,nodes,pv};
}
function analyzeCandidate(pos,input,masterSan,options={}){
 const p=pos.clone(),side=p.turn(),user=p.move(input),master=masterSan?pos.clone().move(masterSan):null;
 if(!user)return {legal:false,userMove:null,isMasterMove:false,verdict:'blunder',cpLoss:0,evalAfterCp:evaluatePosition(pos).cp,bestSan:'',bestPv:[],masterSan:master?master.san:null,explanation:'That move is illegal. Check the moving piece, king safety, and promotion choice.'};
 const best=searchBestMove(pos,options),same=best.move&&user.from===best.move.from&&user.to===best.move.to&&user.promotion===best.move.promotion,isMaster=!!master&&user.from===master.from&&user.to===master.to&&user.promotion===master.promotion;
 let after;if(p.isCheckmate())after=side==='w'?MATE-1:-MATE+1;else if(p.isDraw())after=0;else if(same)after=best.scoreCp;else after=searchBestMove(p,{...options,maxDepth:Math.max(1,(options.maxDepth||5)-1)}).scoreCp;
 const loss=Math.max(0,Math.round((best.scoreCp-after)*(side==='w'?1:-1)));let verdict=isMaster?'master':loss<=15?'strong':loss<=60?'good':loss<=120?'inaccurate':loss<=240?'mistake':'blunder';if(!isMaster&&same&&user.captured&&VALUE[user.piece]>VALUE[user.captured]+200&&loss<=15)verdict='brilliant';
 const explanation=isMaster?'You found the master move. '+evaluatePosition(p).summary:verdict==='blunder'?(Math.abs(after)>MATE-1000?'This allows a forced mate. Look for checks and threats against your king.':'This loses a large advantage or material. Check for hanging pieces and forcing replies; consider '+best.san+'.'):loss<=60?'A sound move. '+evaluatePosition(p).summary:'This concedes about '+(loss/100).toFixed(2)+' pawns compared with '+best.san+'. Look for forcing moves and improve piece safety.';
 return {legal:true,userMove:user,isMasterMove:isMaster,verdict,cpLoss:loss,evalAfterCp:after,bestSan:best.san,bestPv:best.pv,masterSan:master?master.san:null,explanation};
}
const ChessEngine={START_FEN,createPosition:fen=>new Position(fen),replayMoves,evaluatePosition,searchBestMove,analyzeCandidate};
if(typeof window!=='undefined')window.ChessEngine=ChessEngine;
if(typeof module!=='undefined'&&module.exports)module.exports=ChessEngine;
})();
