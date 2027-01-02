/* Ajua: an offline, dependency-free pit-and-seed game. */
(function (root) {
'use strict';
const copy = s => ({...s, pits:s.pits.slice()});
const own = (i,p) => p===0 ? i>=0&&i<6 : i>=7&&i<13;
const store = p => p===0?6:13;
function initial(mode='classic'){return {pits:Array.from({length:14},(_,i)=>i===6||i===13?0:4),turn:0,mode,over:false,winner:null,last:null};}
function legal(s){return s.over?[]:s.pits.map((n,i)=>n&&own(i,s.turn)?i:-1).filter(i=>i>=0);}
function apply(state,pit,trace=false){
 if(!Number.isInteger(pit)||!legal(state).includes(pit)) throw new RangeError('Choose a non-empty pit on your side.');
 const s=copy(state), p=s.turn, home=store(p), enemy=store(1-p), events=[];
 const emit=(kind,index)=>{if(trace)events.push({kind,index,pits:s.pits.slice()});};
 let hand=s.pits[pit], at=pit, capture=0, laps=0;s.pits[pit]=0;emit('pickup',pit);
 while(hand){at=(at+1)%14;if(at===enemy)continue;s.pits[at]++;hand--;emit('drop',at);
  if(!hand&&s.mode==='relay'&&at!==home&&s.pits[at]>1){hand=s.pits[at];s.pits[at]=0;laps++;emit('relay',at);}
 }
 if(at!==home&&own(at,p)&&s.pits[at]===1&&s.pits[12-at]>0){capture=s.pits[12-at]+1;s.pits[home]+=capture;s.pits[at]=0;s.pits[12-at]=0;emit('capture',at);}
 const free=at===home;s.turn=free?p:1-p;s.last=pit;
 if([0,1].some(player=>!s.pits.some((n,i)=>n&&own(i,player)))){for(let i=0;i<14;i++){if(i===6||i===13)continue;s.pits[store(i<6?0:1)]+=s.pits[i];s.pits[i]=0;}s.over=true;s.winner=s.pits[6]===s.pits[13]?null:s.pits[6]>s.pits[13]?0:1;emit('end',at);}
 return {state:s,events,free:free&&!s.over,capture,laps};
}
function createEngine(mode='classic',start){let s=start?copy(start):initial(mode),history=[];return {get state(){return copy(s);},legal:()=>legal(s),move(i){const r=apply(s,i,true);history.push(copy(s));s=r.state;return r;},undo(){if(!history.length)return false;s=history.pop();return true;},get historyLength(){return history.length;}};}
function chooseMove(s,difficulty='Club',budget=90){
 const moves=legal(s);if(!moves.length)return null;
 const player=s.turn,depth=({Casual:4,Club:5,Master:6})[difficulty]||5,now=()=>typeof performance!=='undefined'?performance.now():Date.now(),deadline=now()+budget;
 let nodes=0;
 function score(t){let v=(t.pits[store(player)]-t.pits[store(1-player)])*12;for(let i=0;i<14;i++)if(i!==6&&i!==13)v+=t.pits[i]*(own(i,player)?1:-1);if(t.over)v+=(t.winner===null?0:t.winner===player?10000:-10000);return v;}
 function ranked(t){return legal(t).map(i=>({i,r:apply(t,i)})).sort((a,b)=>(b.r.capture+Number(b.r.free)*3)-(a.r.capture+Number(a.r.free)*3));}
 function search(t,d,a,b){if((++nodes&31)===0&&now()>deadline)throw new Error('time');if(!d||t.over)return score(t);const max=t.turn===player;let v=max?-Infinity:Infinity;for(const {r} of ranked(t)){const q=search(r.state,d-1,a,b);v=max?Math.max(v,q):Math.min(v,q);if(max)a=Math.max(a,v);else b=Math.min(b,v);if(b<=a)break;}return v;}
 let best=ranked(s)[0].i;
 for(let d=1;d<=depth;d++){let candidate=best,value=-Infinity;try{for(const {i,r} of ranked(s)){const v=search(r.state,d-1,value,Infinity);if(v>value){value=v;candidate=i;}}best=candidate;}catch(_){break;}}
 return best;
}
function safeStorage(storage){return {read(){try{const x=JSON.parse(storage.getItem('ajua-record')||'{}');return {wins:Number.isSafeInteger(x.wins)&&x.wins>=0?x.wins:0,streak:Number.isSafeInteger(x.streak)&&x.streak>=0?x.streak:0};}catch(_){return {wins:0,streak:0};}},write(value){try{storage.setItem('ajua-record',JSON.stringify(value));return true;}catch(_){return false;}}};}
const API={initial,legal,apply,createEngine,chooseMove,safeStorage};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
if(root)root.AjuaEngine=API;
if(typeof document!=='undefined')bootstrap();
function bootstrap(){
 const $=id=>document.getElementById(id);if(!$('board'))return;
 let engine=createEngine(),busy=false,skip=false,fast=false,muted=false,audio=null,epoch=0,aiTimer=null,recorded=false,recordBeforeEnd=null;
 let local;try{local=window.localStorage;}catch(_){local=null;}const storage=safeStorage(local);let record=storage.read();
 function unlock(){try{if(!audio){const AC=window.AudioContext||window.webkitAudioContext;if(AC)audio=new AC();}if(audio&&audio.state==='suspended')audio.resume().catch(()=>{});}catch(_){} }
 document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('touchstart',unlock,{passive:true});
 function sound(kind){if(muted||!audio)return;try{const t=audio.currentTime;const notes=kind==='end'?[261.6,329.6,392]:kind==='capture'?[440,660,880]:kind==='free'?[523,784]:[330+Math.random()*160];notes.forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain();o.type=kind==='drop'?'triangle':'sine';o.frequency.setValueAtTime(f,t+i*.045);o.frequency.exponentialRampToValueAtTime(f*.65,t+i*.045+.1);g.gain.setValueAtTime(.0001,t+i*.045);g.gain.exponentialRampToValueAtTime(.09,t+i*.045+.005);g.gain.exponentialRampToValueAtTime(.0001,t+i*.045+.15);o.connect(g);g.connect(audio.destination);o.start(t+i*.045);o.stop(t+i*.045+.18);});}catch(_){} }
 function render(s=engine.state,drop=-1){
  const board=$('board');board.replaceChildren();const playable=!busy&&!s.over&&($('players').value==='two'||s.turn===0);
  for(let i=0;i<14;i++){const b=document.createElement('button');const isStore=i===6||i===13;b.className='pit'+(isStore?' store':'')+(playable&&own(i,s.turn)&&s.pits[i]?' playable':'')+(s.last===i?' last':'')+(i===drop?' dropping':'');
   if(i===13){b.style.gridColumn='1';}else if(i===6){b.style.gridColumn='8';}else{b.style.gridColumn=String(i<6?i+2:14-i);b.style.gridRow=i<6?'2':'1';}
   b.disabled=isStore||!playable||!own(i,s.turn)||!s.pits[i];b.setAttribute('aria-label',(isStore?'Store':`Pit ${i<6?i+1:i-6}`)+`, ${s.pits[i]} seeds`);
   for(let n=0;n<Math.min(s.pits[i],22);n++){const seed=document.createElement('i');seed.className='seed';const angle=n*2.39996+i;const radius=Math.sqrt((n+.4)/Math.min(s.pits[i],22))*31;seed.style.left=(40+Math.cos(angle)*radius)+'%';seed.style.top=(isStore?41:34)+Math.sin(angle)*radius+'%';seed.style.setProperty('--angle',`${n*77+i*31}deg`);b.append(seed);}
   const count=document.createElement('span');count.className='count';count.textContent=s.pits[i];b.append(count);b.addEventListener('click',()=>play(i));board.append(b);
  }
  document.querySelector('.north').classList.toggle('active',s.turn===1&&!s.over);document.querySelector('.south').classList.toggle('active',s.turn===0&&!s.over);
  $('northName').textContent=$('players').value==='ai'?'NORTH · AI':'NORTH · PLAYER 2';$('northStatus').textContent=s.over?'Finished':s.turn===1?'To sow':'Waiting';$('southStatus').textContent=s.over?'Finished':s.turn===0?'To sow':'Waiting';$('undo').disabled=!engine.historyLength||busy;$('record').textContent=`${record.wins} wins · ${record.streak} streak`;
 }
 function schedule(){clearTimeout(aiTimer);if(!engine.state.over&&engine.state.turn===1&&$('players').value==='ai'){const token=epoch;aiTimer=setTimeout(()=>{if(token!==epoch)return;$('status').textContent='North is thinking…';setTimeout(()=>{if(token===epoch)play(chooseMove(engine.state,$('difficulty').value));},20);},350);}}
 async function play(i){if(busy||!engine.legal().includes(i))return;const token=epoch;busy=true;skip=fast;const result=engine.move(i);render();$('status').textContent='Sowing… tap the board to hurry.';
  for(const e of result.events){if(token!==epoch)return;if(!skip){render({...result.state,pits:e.pits},e.index);if(e.kind==='drop')sound('drop');await new Promise(r=>setTimeout(r,95));}}
  if(token!==epoch)return;busy=false;render();const s=engine.state;
  if(s.over){sound('end');$('status').textContent=s.winner===null?`A beautiful draw · ${s.pits[6]} each`:`${s.winner===0?'South':'North'} wins · ${s.pits[6]} — ${s.pits[13]}`;if(!recorded&&$('players').value==='ai'){recordBeforeEnd={...record};recorded=true;if(s.winner===0){record.wins++;record.streak++;}else record.streak=0;storage.write(record);render();}}
  else{$('status').textContent=(result.capture?`${result.capture} seeds captured! `:'')+(result.free?'Free Turn! ':result.laps?`${result.laps} relay laps! `:'')+(s.turn===0?'South, choose a pit.':'North, choose a pit.');if(result.capture)sound('capture');else if(result.free)sound('free');schedule();}
 }
 $('board').addEventListener('pointerdown',()=>{if(busy)skip=true;});
 function reset(){epoch++;clearTimeout(aiTimer);busy=false;recorded=false;recordBeforeEnd=null;engine=createEngine($('variant').value);$('status').textContent='South begins. Choose a pit to sow.';render();}
 $('new').onclick=reset;$('variant').onchange=reset;$('players').onchange=reset;$('theme').onchange=()=>{document.body.dataset.theme=$('theme').value;};
 $('undo').onclick=()=>{epoch++;clearTimeout(aiTimer);if(recorded&&recordBeforeEnd){record={...recordBeforeEnd};storage.write(record);recordBeforeEnd=null;}if(engine.undo()&&$('players').value==='ai'){while(engine.state.turn===1&&engine.historyLength)engine.undo();}busy=false;recorded=false;$('status').textContent='Move taken back. Your seeds await.';render();schedule();};
 $('speed').onclick=()=>{fast=!fast;$('speed').textContent=fast?'Speed: Instant':'Speed: Gentle';};$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'Sound off':'Sound on';$('sound').setAttribute('aria-pressed',String(muted));};
 $('rules').onclick=()=>$('help').showModal();$('close').onclick=()=>$('help').close();render();
}
})(typeof window!=='undefined'?window:null);
