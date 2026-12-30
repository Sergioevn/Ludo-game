(function(){
'use strict';
const $=id=>document.getElementById(id),screenEl=$('screen'),ctx=screenEl.getContext('2d');
const sprites={}, dirs={up:[0,-1],left:[-1,0],down:[0,1],right:[1,0]};
const files={town:'town.webp',gym:'gym.webp',arena:'arena.webp',team:'team7.png',ludo:'ludo.png',pik:'pik-fight.jpeg',whi:'whi-fight.png',amp:'amp-fight.png',act:'act.png'};

let scene='town',hero={x:0,y:2,dir:'up'},pal={x:0,y:3,dir:'up'},won=false,paused=false,ready=false,dialog=null,busy=false,moving=false,queue=[],held='',heldSince=0,frame=0,muted=true,audioCtx;
let hp,foe,choice,pp,turn,boost,fx='',resetAsk=false;
const team=[
 {id:'pik',name:'Pikachu',size:87,box:[9,97,157,137],moves:[['Tuonoshock','ELETTRO',30,18],['Att. rapido','NORMALE',30,14],['Codacciaio','ACCIAIO',15,22],['Agilità','PSICO',30,0]],first:'scaglia una scarica elettrica.',third:'colpisce con la coda d’acciaio.'},
 {id:'whi',name:'Whimsicott',size:92,box:[21,104,126,120],moves:[['Foglielama','ERBA',25,18],['Cotonscudo','ERBA',20,14],['Forza Lunare','FOLLETTO',15,22],['Ventoincoda','VOLANTE',15,0]],first:'lancia un vortice di foglie.',third:'concentra la luce della luna.'},
 {id:'amp',name:'Ampharos',size:98,box:[24,77,115,149],moves:[['Scarica','ELETTRO',15,18],['Schermoluce','PSICO',30,14],['Tuonopugno','ELETTRO',15,22],['Agilità','PSICO',30,0]],first:'libera una scarica dalla coda.',third:'sferra un pugno elettrico.'}
];
let active=0,member=team[0],moves=member.moves,teamOpen=false,cursor=0,partyStats=[];
function selectMember(i,remember=true){
 if(!team[i])return;
 if(scene==='battle'&&partyStats.length){
  partyStats[active]={hp,pp,boost};
  ({hp,pp,boost}=partyStats[i]);choice=0;armed=-1
 }
 active=i;member=team[i];moves=member.moves;
 $('tiny').src='art/'+member.id+'-front.png';
 if(remember)try{localStorage.setItem('posillipo.lead',String(i))}catch{}
}
function renderTeam(){
 for(let i=0;i<team.length;i++){
  const row=$('member'+i);
  row.setAttribute('aria-pressed',String(i===cursor));
  const points=scene==='battle'?(i===active?hp:partyStats[i].hp):72;
  row.disabled=!points;
  $('stat'+i).textContent=points+' / 72 PS';
 }
 $('choose').textContent=team[cursor].name+(scene==='battle'?' in campo':' con Ludo');
 $("tip").textContent=scene==="battle"&&!hp?"Scegli un compagno per continuare.":scene==='battle'?'Scegli chi mandare in campo.':'Scegli chi segue Ludo.';
}
function openTeam(){
 if(!ready||busy||moving||dialog||paused||(scene==='battle'&&phase!=='pick'&&!(phase==='enemyDone'&&!hp)))return;
 stopControls();teamOpen=true;cursor=active;
 if(scene==='battle'&&!hp)cursor=partyStats.findIndex((s,i)=>i!==active&&s.hp);
 if(cursor<0){teamOpen=false;return}
 $('team').hidden=false;renderTeam();beep(540,.06)
}
async function closeTeam(route){
 if(!teamOpen)return;
 if(!route&&scene==="battle"&&!hp){teamOpen=false;$("team").hidden=true;return}
 teamOpen=false;$('team').hidden=true;
 if(!route)return;
 selectMember(cursor);beep(610,.08,870);
 if(scene==='battle')describe();else{draw();hint()}
}
function teamCommand(k){
 if(k==='b'||k==='start')return closeTeam();
 if(k==='a')return closeTeam('current');
 if(dirs[k]){
  do{cursor=(cursor+(k==='down'||k==='right'?1:team.length-1))%team.length}while($('member'+cursor).disabled);
  renderTeam();beep(430,.04)
 }
}
$('squad').onclick=()=>teamOpen?closeTeam():openTeam();
$('cancelTeam').onclick=()=>closeTeam();
$('choose').onclick=()=>closeTeam('current');
for(let i=0;i<team.length;i++)$('member'+i).onclick=()=>{if(teamOpen&&!$('member'+i).disabled){cursor=i;renderTeam();beep(510,.04)}};

function say(name,line,next=false){delete $('caption').dataset.story;$('effect').textContent='';$('next').textContent='▼';$('caption').dataset.side='';$('who').textContent=name;$('line').textContent=line;$('next').hidden=!next}
function beep(hz,len=.08,end=hz){
 if(muted||!audioCtx)return;
 const t=audioCtx.currentTime,o=audioCtx.createOscillator(),v=audioCtx.createGain();o.type='square';o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(end,t+len);v.gain.setValueAtTime(.035,t);v.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(v);v.connect(audioCtx.destination);o.start();o.stop(t+len)
}
let guided=false; // camminata automatica: i tocchi non la interrompono
function stopControls(){guided=false;held='';queue=[];document.querySelectorAll('.held').forEach(e=>e.classList.remove('held'))}
function talk(name,lines,done){stopControls();dialog={name,lines:[...lines],done};draw();say(name,dialog.lines.shift(),true)}
function advance(){if(dialog.lines.length)return say(dialog.name,dialog.lines.shift(),true);const fn=dialog.done;dialog=null;draw();if(fn)fn();else hint()}
function save(){try{localStorage.setItem('posillipo.demo.v1',JSON.stringify({scene,hero,pal,won}))}catch{}}
async function enter(level,x,y,d='up'){
 stopControls();
 if(!sprites[level]){
  busy=true;say('LUDO','Carico la prossima mappa…');
  try{await loadSprite(level)}catch{busy=false;return talk('LUDO',['Mappa non disponibile. Riprova tra un momento.'])}busy=false;
 }
 screenEl.setAttribute('aria-label',level==='gym'?'Palestra. Tocca il pizzaiolo con la bandana rossa.':'Posillipo. Tocca la palestra.');scene=level;hero={x,y,dir:d};pal={x,y:y+(d==='up'?1:-1),dir:d};beep(370,.18,690);save();draw();hint()
}
function can(x,y){
 if(scene==='town')return (y===0&&x>=-4&&x<=5)||(x===0&&y>=-5&&y<=5)||(y===-1&&[4,-5,-4].includes(x))||(y===-2&&x===4)||(y===1&&x===-4)||(x===2&&y>=3&&y<=4)||(y===4&&x===1);
 return (Math.abs(x)<=3&&y>=-2&&y<=4&&!(x===-3&&y===1)&&!(x===3&&y===-1))||(x===0&&y===5);
}
function nearby(){
 const x=hero.x,y=hero.y,near=(a,b)=>Math.abs(a-x)+Math.abs(b-y)<=1;
 if(scene==='town'){
 if(near(4,-2))return 'door';
 if(x<=-4&&y===0)return 'grandpa';
 if(y===-1&&x<=-4)return 'home';
 if(x===5)return 'lady';
 if(y===1&&x===-4)return 'cat';
 if(x===2&&y>=3)return 'sea';
 }else{
 if(near(-3,1))return 'ciro';
 if(near(3,-1))return 'salvo';
 if(near(0,-3))return 'gino';
 if(near(0,5)&&hero.dir==='down')return 'exit';
 }
}
const labels={door:'Entra in palestra',grandpa:'Parla con il signore',home:'Bussa alla porta',lady:'Parla con la ragazza',cat:'Saluta il gatto',sea:'Guarda il mare',ciro:'Parla con Ciro Oliva',salvo:'Parla con Ciro Salvo',gino:'Parla con Gino Sorbillo',exit:'Torna a Posillipo'};
function second(){try{return won&&localStorage.getItem('ludo.corsa')==='1'}catch{return false}}
function flown(){try{return localStorage.getItem('ludo.volo')==='1'}catch{return false}}
// Il volo si carica in anticipo e parte qui, nello stesso tocco: così la musica può suonare.
let flight;
function loadFlight(){return flight??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='volo-cinema.js';s.onload=ok;s.onerror=()=>{flight=null;no()};document.head.append(s)})}
async function takeOff(){
 save();try{localStorage.setItem('ludo.volo','1')}catch{}
 stopControls();ready=false;
 if(!window.Volo){say('GINO SORBILLO','Un attimo, sto chiamando Lugia…');try{await loadFlight()}catch{location.href='./volo.html';return}}
 try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)()}catch{}
 window.Volo.start(audioCtx);
 document.querySelector('#volo a').onclick=e=>{e.preventDefault();history.replaceState(null,'','./index.html#palestra');location.reload()};
}
function hint(){
 if(dialog||scene==='battle')return;
 const id=nearby();
 if(id)return say('LUDO','A  ·  '+labels[id]);
 if(second())return say('MEDAGLIE  2 / 2',flown()?'Parla con Gino davanti al forno per volare di nuovo.':'Parla con Gino, il capopalestra, davanti al forno.');
 if(won)return say('MEDAGLIA  1 / 2','Tocca Ciro Salvo, il pizzaiolo in blu sulla destra.');
 if(scene==='town')say('POSILLIPO','Tocca la palestra in alto a destra o usa le frecce per raggiungerla.');
 else say('PALESTRA','Tocca il pizzaiolo con la bandana rossa o avvicinati e premi A.')
}
function interact(){
 guided=false;
 switch(nearby()){
 case 'door':return enter('gym',0,4);
 case 'exit':return enter('town',4,-1,'down');
 case 'grandpa':return talk('IL SIGNOR ANTONIO',['Cerchi la palestra? Segui il profumo di basilico.','Se senti odore di bruciato, è il turno di mio nipote.']);
 case 'home':return talk('ALLA PORTA',['«Ludo, hai preso le chiavi? E il caricabatterie?»',''+member.name+' si sente un po’ offeso.']);
 case 'cat':return talk('IL GATTO',['Miao.',''+member.name+' traduce. Vuole il cornicione.']);
 case 'lady':return talk('UNA PASSANTE',['Ti hanno già tenuto un posto a tavola.','Anzi, mi pare di aver visto due coperti…']);
 case 'sea':return talk('SUL MOLO',['Il sole si riflette sull’acqua. '+member.name+' si siede accanto a te.','Ci sono posti in cui è ancora più bello tornare in due.']);
 case 'salvo':
 if(!won)return talk('CIRO SALVO',['Prima devi battere Ciro Oliva. Occhio a quelle quattro mani!']);
 return talk('CIRO SALVO',second()?['Ci riproviamo? Ho fatto il pieno al motorino di Snorlax!']:['Ludo, Snorlax si è portato via pure la tua pizza!','Presto, manda Pikachu a riprenderlo!'],()=>{save();location.href='./corsa.html'});
 case 'gino':
 if(!second())return talk('GINO SORBILLO',[won?'Prima raggiungi Ciro Salvo, sulla destra.':'Prima devi battere Ciro Oliva.']);
 loadFlight().catch(()=>{});
 return talk('GINO SORBILLO',['Brava Ludo, direi che sei pronta.','Mo va’, ma statte accorta: nun aggio pagato l’assicurazione!'],takeOff);
 case 'ciro':return talk('CIRO OLIVA',won?['Una rivincita? ActonMan si è già rimesso gli occhiali.']:['Ludo! Per due, giusto?','Prima però devi convincere il mio aiutante. Ha quattro mani e non ne dà una.','Vai, ActonMan!'],startBattle);
 default:hint()
 }
}
function go(k){if(!dirs[k]||moving||busy||dialog||paused)return;
 const [dx,dy]=dirs[k],x=hero.x+dx,y=hero.y+dy;
 hero.dir=k;
 if(!can(x,y)){queue=[];draw();return}
 const a={...hero},b={...pal},begin=performance.now();
 hero={x,y,dir:k};pal={x:a.x,y:a.y,dir:Object.keys(dirs).find(d=>dirs[d][0]===a.x-b.x&&dirs[d][1]===a.y-b.y)||k};
 moving=true;stunt=0;restFrom=begin;if(!calm)dust.push({x:700+a.x*90,y:612+a.y*85,dx,t:begin});
 function tick(now){const t=Math.min(1,(now-begin)/156);
 const mix=(p,q)=>({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t,dir:q.dir});
 frame=t<.5?1:2;draw(mix(a,hero),mix(b,pal));
 if(t<1)return requestAnimationFrame(tick);
 moving=false;frame=0;restFrom=performance.now();
 if(scene==='town'&&y===-2&&x===4)return enter('gym',0,4);
 if(scene==='gym'&&y===5)return enter('town',4,-1,'down');
 save();draw();hint();
 if(queue.length){const cmd=queue.shift();if(cmd==='talk')interact();else go(cmd)}
 }
 requestAnimationFrame(tick)
}
function walkTo(x,y,act){
 if(moving)return;stopControls();
 const open=[[hero.x,hero.y,[]]],seen=new Set();
 for(let i=0;i<open.length;i++){
 const [px,py,steps]=open[i],key=px+','+py;if(seen.has(key))continue;seen.add(key);
 if(px===x&&py===y){queue=steps;if(act)queue.push('talk');const k=queue.shift();if(k==='talk')interact();else if(k)go(k);return}
 for(const [k,[dx,dy]]of Object.entries(dirs))if(can(px+dx,py+dy))open.push([px+dx,py+dy,steps.concat(k)])
 }
}
function tap(x,y){
 if(guided)return;
 if(!ready||busy||paused||teamOpen)return;if(dialog)return advance();
 if(scene==='battle'){
  if(phase!=='pick'){if(y>=235)continueBattle();return}
  if(y>=239&&x<278){
   const next=(x>=141?1:0)+(y>=271?2:0);
   if(armed===next)return attack();
   choice=armed=next;beep(540,.04);describe()
  }return
 }
 const u=x*1402/384,v=y*1122/307;
 if(scene==='town'){
 if(u>785&&v<510)return walkTo(4,-2);
 if(u<490&&v<490)return walkTo(-5,-1,true);
 if(u<300&&v<665)return walkTo(-4,0,true);
 if(u>1150&&v<680)return walkTo(5,0,true);
 if(u<480&&v>700)return walkTo(-4,1,true);
 if(u>805&&v>715)return walkTo(2,4,true);
 }else{
 if(u<540&&v>458&&v<815)return walkTo(-2,1,true);
 if(u>840&&v<660)return walkTo(2,-1,true);
 if(v<430&&u>540&&u<840)return walkTo(0,-2,true);
 if(v>976)return walkTo(0,5);
 }
 const px=Math.round((u-700)/90),py=Math.round((v-615)/85);
 if(can(px,py))return walkTo(px,py);
 if(scene==='town'&&Math.abs(py)<=1)return walkTo(Math.min(5,Math.max(-4,px)),0)
}
async function startBattle(){stopControls();dialog=null;
 if(!sprites.arena||!sprites.pik||!sprites.whi||!sprites.amp||!sprites.act){
  busy=true;say('LUDO','Preparo l’arena…');
  try{await Promise.all(['arena','pik','whi','amp','act'].map(loadSprite))}catch{busy=false;return talk('LUDO',['Arena non disponibile. Riprova a parlare con Ciro.'])}busy=false;
 }scene='battle';phase='pick';armed=-1;exchange=null;choice=turn=0;foe=68;partyStats=team.map(m=>({hp:72,pp:m.moves.map(a=>a[2]),boost:0}));({hp,pp,boost}=partyStats[active]);fx='';beep(170,.3,670);draw();describe()}
const rivals=[
 {name:'Impennata',damage:16},
 {name:'Uè frá, che c’hai n’euro?',damage:12},
 {name:'Quattro schiaffoni',damage:28},
 {name:'Che ha’ rett?',damage:18}
];
let armed=-1,phase='pick',exchange=null,anim=0;
const shortMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function battleLine(tag,body,action=''){
 say(tag,body,!!action);
 $('next').textContent=action?'A · '+action:'';
 $('caption').dataset.side=phase.startsWith('enemy')?'red':'blue';
 screenEl.setAttribute('aria-label',tag+'. '+body+' '+member.name+' '+hp+' PS. ActonMan '+foe+' PS.');
}
function describe(){
 phase='pick';fx='';draw();
 const preview=[member.name+' '+member.first,member.name+' colpisce e dimezza i danni della risposta.',member.name+' '+member.third,member.name+' schiva il colpo e potenzia il prossimo attacco.'];
 const tip=boost&&choice!==3?' Potenza +16.':turn===0&&choice===0?' Premi A per attaccare.':'';
 battleLine('TURNO '+(turn+1)+' · TOCCA A TE',pp[choice]?preview[choice]+tip:'PP esauriti. Scegli un’altra mossa.',pp[choice]?'Usa':'')
}
function rememberWin(){
 won=true;
 try{
  const key='posillipo.demo.v1',p=JSON.parse(localStorage.getItem(key));
  if(p){p.won=true;localStorage.setItem(key,JSON.stringify(p))}
 }catch{}
}
// One clock for both sides. A backgrounded tab cannot skip a whole step.
function sequence(ms,render){
 return new Promise(resolve=>{
  let elapsed=0,previous;
  function tick(now){
   if(previous!==undefined && !document.hidden)elapsed+=Math.min(100,Math.max(0,now-previous));
   previous=now;
   render(Math.min(1,elapsed/ms));
   if(elapsed>=ms)resolve();else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
 })
}
function story(enemy,headline,description,action=''){
 const actor=enemy?'ActonMan':member.name;
 const label='TURNO '+turn+' · '+actor.toUpperCase();
 battleLine(label,headline+' '+description,action);
 $('caption').dataset.story=action?'result':'move';
 $('line').textContent=headline;
 $('effect').textContent=description;
 screenEl.setAttribute('aria-label',headline+' '+description);
}
async function announce(enemy,move){
 const who=enemy?'ActonMan':member.name;
 const title=who+' usa';
 const name=move+(/[?!]$/.test(move)?'':'!');
 phase=enemy?'enemyAnnounce':'playerAnnounce';
 fx='';anim=0;
 story(enemy,title,name);draw();
 // Reveal the move first and allow time to read its full name.
 const typing=shortMotion?0:(title.length+name.length)*24;
 const hold=1080+Math.max(0,name.length-10)*38;
 if(typing){
  const words=$('line'),detail=$('effect');
  words.textContent='';detail.textContent='';
  words.setAttribute('aria-hidden','true');detail.setAttribute('aria-hidden','true');
  await sequence(typing,t=>{
   const n=Math.ceil(t*(title.length+name.length));
   words.textContent=title.slice(0,n);
   detail.textContent=name.slice(0,Math.max(0,n-title.length))
  });
  words.removeAttribute('aria-hidden');detail.removeAttribute('aria-hidden');
 }
 await sequence(hold,()=>{})
}
async function playMove(enemy,name,damage){
 await announce(enemy,name);
 phase=enemy?'enemyAnim':'playerAnim';
 const many=enemy&&exchange.enemy.damage===28&&damage>0;
 fx=enemy?'counter':'player';
 let last=-1;
 beep(enemy?230:340,.24,enemy?100:770);
 await sequence(shortMotion?280:many?1590:960,t=>{
  anim=t;
  const impact=(t-.32)/.57;
  if(impact>=0&&impact<1){
   const hit=Math.floor(impact*(many?4:1));
   if(hit!==last){last=hit;beep(damage?enemy?178:820:530,.13,damage?72:800)}
  }
  draw()
 });
 fx='';anim=0;
 phase=enemy?'enemyEffect':'playerEffect';
 if(damage){
  const initial=enemy?hp:foe;
  await sequence(shortMotion?160:450+damage*6,t=>{
   const value=initial-Math.round(damage*t);
   if(enemy)hp=value;else foe=value;
   draw();
  });
 }
}
function result(enemy,headline,detail){
 phase=enemy?'enemyDone':'playerDone';
 story(enemy,headline,detail,'Avanti');
 draw();busy=false;
}
async function attack(){
 if(busy||dialog||scene!=='battle'||phase!=='pick'||!pp[choice])return;
 busy=true;armed=-1;stopControls();
 const i=choice,m=moves[i],bonus=i===3?0:boost;
 const dealt=i===3?0:Math.min(foe,m[3]+bonus);
 const enemy=rivals[turn%rivals.length];
 const risk=i===3?0:i===1?Math.floor(enemy.damage/2):enemy.damage;
 exchange={i,enemy,risk,loss:Math.min(hp,risk)};
 turn++;pp[i]--;
 await playMove(false,i===1&&active===0?'Attacco rapido':m[0],dealt);
 boost=i===3?16:0;
 if(!foe)rememberWin();
 if(i===3)return result(false,member.name+' è più veloce!','Schiverà il prossimo colpo. Il suo prossimo attacco infliggerà 16 danni extra.');
 let detail='Gli restano '+foe+' PS su 68.';
 if(!foe)detail='ActonMan è esausto!';
 else if(i===1)detail=member.name+' subirà metà dei danni al prossimo colpo.';
 if(foe&&bonus)detail=i===1?moves[3][0]+' ha aggiunto 16 danni. Il prossimo colpo è dimezzato.':moves[3][0]+' ha aggiunto 16 danni al colpo.';
 result(false,'ActonMan perde '+dealt+' PS!',detail)
}
async function counter(){
 if(busy||phase!=='playerDone'||!foe)return;
 busy=true;stopControls();
 const {i,enemy,loss,risk}=exchange;
 await playMove(true,enemy.name,loss);
 if(!loss)return result(true,member.name+' schiva il colpo!',moves[3][0]+' evita '+enemy.damage+' danni. Non perde PS.');
 let detail='Gli restano '+hp+' PS su 72.';
 if(!hp)detail=member.name+' è esausto!';
 else if(i===1)detail=(active===0?'Attacco rapido':moves[1][0])+' ha ridotto i danni da '+enemy.damage+' a '+risk+'.';
 else if(enemy.damage===28)detail='Quattro colpi a segno, 7 danni ciascuno.';
 result(true,member.name+' perde '+loss+' PS!',detail)
}
function continueBattle(){
 if(busy||paused||dialog)return;
 switch(phase){
 case 'pick':return attack();
 case 'playerDone':
  if(foe)return counter();
  return talk('CIRO OLIVA',['ActonMan si arrende! Hai vinto la prima sfida.',active===1?'«Ludo, quel batuffolo può aiutarmi a infarinare il banco?»':'«Ludo, quel '+member.name+' me lo presti se salta la corrente?»','Ora tocca a Ciro Salvo. Vieni, ti accompagno!'],async()=>{await enter('gym',-1,2,'up');if(!second()){walkTo(2,-1,true);guided=true}});
 case 'enemyDone':
  if(!hp&&partyStats.some((v,i)=>i!==active&&v.hp))return openTeam();
  if(!hp)return talk('CIRO OLIVA',[member.name+' è stanco. Una pausa e si riparte!','Premi A per riprovare o B per tornare in palestra.'],startBattle);
  return describe()
 }
}
// Ludo in azione: art/ludo.png, celle 132x108. Colonne 0-1 ferma, 2-5 corsa, 6 posa; righe fronte, lato, spalle.
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
let restFrom=performance.now(),stunt=0,breath=0,dust=[];
const STUNT=1250;
function ludoPose(dir){
 const row=dir==='up'?2:dir==='down'?0:1;
 if(moving)return{row,col:(row===1?[2,3,4,5]:[2,5,4,5])[((hero.x+hero.y)&1)*2+(frame===2?1:0)],flip:dir==='left',up:frame===1?5:0};
 if(stunt){ // calcio al volo, giravolta e pugno in alto
  const u=(performance.now()-stunt)/STUNT;
  if(u<.62){const v=u/.62,turn=Math.floor(v*8);
   return v>.25&&v<.62?{row:1,col:6,flip:dir==='left',up:Math.sin(v*Math.PI)*62}:{row:[0,1,2,1][turn%4],col:3,flip:turn%4===3,up:Math.sin(v*Math.PI)*62}}
  return{row:0,col:6,flip:false,up:u<.70?0:Math.max(0,Math.sin((u-.70)/.12*Math.PI))*(u<.82?9:0),star:u}
 }
 return{row,col:0,flip:dir==='left',up:0,puff:breath}
}
function person(pt,isPal){
 const x=700+pt.x*90,y=615+pt.y*85,a=isPal?null:ludoPose(pt.dir),lift=a?a.up:0;
 ctx.save();ctx.translate(x,y);
 ctx.fillStyle='#37233f63';ctx.beginPath();ctx.ellipse(0,0,(isPal?35:38)*(1-lift/170),(isPal?12:10)*(1-lift/170),0,0,7);ctx.fill();
 ctx.imageSmoothingEnabled=false;
 if(isPal){
  if(pt.dir==='left')ctx.scale(-1,1);
  const n=member.size,col=pt.dir==='up'?2:pt.dir==='down'?0:1;
  ctx.drawImage(sprites.team,col*48,48*active,48,48,-n/2,-n-(frame===1?7:0)+2,n,n);
 }else{
  ctx.save();if(a.flip)ctx.scale(-1,1);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';const h=132+(a.puff?2.5:0);ctx.drawImage(sprites.ludo,a.col*132,a.row*108,132,108,-81,5-h*.98-lift,162,h);ctx.restore();
  if(a.star){const u=(a.star-.62)/.38,r=16+u*30;ctx.fillStyle=u<.5?'#fff6cf':'#ffd24a';for(let i=0;i<8;i++){const q=i*Math.PI/4,s=u<.7?7:4;ctx.fillRect(Math.round(43+Math.cos(q)*r)-s/2,Math.round(-108+Math.sin(q)*r)-s/2,s,s)}}
 }
 ctx.restore()
}
function puffs(){const n=performance.now();dust=dust.filter(d=>n-d.t<330);for(const d of dust){const u=(n-d.t)/330,s=Math.round(5+u*9);ctx.fillStyle='rgba(255,247,225,'+(.75*(1-u)).toFixed(2)+')';ctx.fillRect(d.x-u*d.dx*20-s/2,d.y-u*13-s/2,s,s);ctx.fillRect(d.x+9-u*d.dx*32,d.y-u*5,s*.6,s*.6)}}
// Da ferma respira, muove i capelli e ogni tanto fa la sua mossa.
setInterval(()=>{
 if(!ready||scene==='battle'||moving||busy||paused||teamOpen||document.hidden||document.querySelector('#ingresso')){restFrom=performance.now();stunt=0;return}
 const n=performance.now();let again=dust.length>0;
 if(dialog){restFrom=n;if(stunt){stunt=0;again=true}}
 if(stunt){again=true;if(n-stunt>STUNT){stunt=0;restFrom=n}}
 else if(!calm&&n-restFrom>5500){stunt=n;again=true;beep(420,.16,980)}
 const b=Math.floor(n/430)%2;if(b!==breath){breath=b;again=true}
 if(again)draw()
},33);
function draw(h=hero,p=pal){
 if(!ready)return;
 $('squad').disabled=!!(dialog||moving||paused||(scene==='battle'&&phase!=='pick'));
 ctx.setTransform(2,0,0,2,0,0);
 if(scene==='battle')return fightView();
 ctx.setTransform(768/1402,0,0,614/1122,0,0);
 const map=sprites[scene];ctx.imageSmoothingEnabled=true;
 ctx.drawImage(map,0,0,1402,1122);
 if(scene==='town'){
 // Restore the walkable paving tile under the starting marker.
 ctx.drawImage(map,649,314,102,18,649,499,102,18);
 ctx.drawImage(map,369,516,107,120,648,516,107,120);
 }else{
 for(let a=0;a<4;a++)ctx.drawImage(map,645,741,111,58,645,799+58*a,111,Math.min(58,181-a*58));
 
 if(second()){ctx.fillStyle='#fffbec';ctx.fillRect(673,192,54,59);ctx.fillStyle=flown()?'#298164':'#d33825';ctx.font='bold 48px monospace';ctx.fillText(flown()?'✓':'!',684,239)}
 if(won){ctx.fillStyle='#fffbec';ctx.fillRect(929,326,54,59);ctx.fillStyle=second()?'#298164':'#d33825';ctx.font='bold 48px monospace';ctx.fillText(second()?'✓':'!',940,373)}
 if(won){ctx.fillStyle='#fffbec';ctx.fillRect(412,537,45,33);ctx.fillStyle='#298164';ctx.fillRect(421,553,6,6);ctx.fillRect(426,558,8,7);for(let n=0;n<4;n++)ctx.fillRect(431+n*4,553-n*4,7,7)}
 }
 const arr=[[p,true],[h,false]].sort((a,b)=>a[0].y-b[0].y);
 puffs();
 for(const [pt,pet] of arr)person(pt,pet)
}
const ink='#1c203d',cream='#fff9df';
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function box(x,y,w,h,c){
 rect(x+4,y,w-8,h,c);rect(x,y+4,w,h-8,c);rect(x+2,y+2,w-4,h-4,c)
}
function panel(x,y,w,h){box(x,y,w,h,ink);box(x+2,y+2,w-4,h-4,'#e1ac62');box(x+4,y+4,w-8,h-8,cream)}
const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789./À -+?!’';
const f=['0e11111f111111','1e11111e11111e','0f10101010100f','1e11111111111e','1f10101e10101f','1f10101e101010','0f10101711110f','1111111f111111','0e04040404040e','0702020212120c','11121418141211','1010101010101f','111b1515111111','11191915131311','0e11111111110e','1e11111e101010','0e11111115120d','1e11111e141211','0f10100e01011e','1f040404040404','1111111111110e','11111111110a04','1111111515150a','11110a040a1111','11110a04040404','1f01020408101f','0e11131519110e','040c040404040e','0e11010204081f','1e01010e01011e','02060a121f0202','1f10101e01011e','0e10101e11110e','1f010204080808','0e11110e11110e','0e11110f01010e','00000000000606','01010204081010','0e11111f111111','00000000000000','0000001f000000','0004041f040400','0e110102040004','04040404040004','06020400000000'];
function tx(t,x,y,size,c=ink){for(const ch of t.toUpperCase()){const bits=f[abc.indexOf(ch)];if(!bits)continue;for(let i=0;i<7;i++)for(let j=0;j<5;j++)if((parseInt(bits.slice(i*2,i*2+2),16)>>(4-j))&1)rect(x+j*size,y+i*size,size+.22,size+.18,c);
if(ch==='À'){rect(x+size,y-2*size,size,size,c);rect(x+2*size,y-size,size,size,c)}x+=6*size}}
function bar(x,y,n,l,num,max){
 panel(x,y,165,55);tx(n,x+11,y+9,Math.min(1.94,16.9/n.length));tx('LV.'+l,x+116,y+12,1.3);
 box(x+10,y+27,145,12,ink);rect(x+32,y+30,119,6,'#69617a');
 tx('PS',x+15,y+30,1,'#ffde72');const w=Math.round(num/max*119);
 rect(x+32,y+30,w,6,w<29?'#e45335':w<60?'#ffac29':'#29bd87');rect(x+32,y+30,w,2,'#ffffff60');tx(num+' / '+max,x+100,y+42,1.12);
 rect(x+12,y+45,76,2,'#e5cda9');for(let i=0;i<3;i++)rect(x+12+i*7,y+44,4,4,'#24958f')
}
function burst(x,y,scale,color){
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 ctx.fillStyle=color;ctx.strokeStyle='#fff9cd';ctx.lineWidth=2;
 ctx.beginPath();
 for(let j=0;j<20;j++){const a=j*Math.PI/10,r=j%2?7:17+(j%3)*4;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}
 ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
}
function strike(x1,y1,x2,y2){
 const zig=[[0,0],[.26,-6],[.21,6],[.59,-4],[.53,7],[.78,1],[.73,11],[1,0]];
 for(const [w,color] of [[7,'#ffb317'],[3,'#ffffb9']]){
  ctx.beginPath();ctx.lineJoin='bevel';ctx.lineWidth=w;ctx.strokeStyle=color;
  for(const [t,h] of zig)ctx.lineTo(x1+t*(x2-x1),y1+t*(y2-y1)+h+Math.sin(anim*34)*h*.4);
  ctx.stroke()
 }
}
function duel(){
 const enemy=fx==='counter',player=fx==='player';
 const dodge=exchange?.i===3;
 const phaseT=Math.max(0,Math.min(1,(anim-.32)/.57));
 const push=shortMotion?0:Math.sin(Math.PI*Math.min(1,anim/.72))**2;
 const multiple=enemy&&exchange.enemy.damage===28;
 const hit=Math.sin(Math.PI*((phaseT*(multiple?4:1))%1));
 const wobble=shortMotion?0:Math.round(4*hit*Math.sin(anim*63));
 const dx=enemy? -32*push:player&&!dodge?wobble:0;
 const px=player&&!dodge?26*push:enemy&&!dodge?wobble:0;
 ctx.imageSmoothingEnabled=false;
 if(foe)ctx.drawImage(sprites.act,218+dx,enemy?12*push:0,134,134);
 if(hp){const [x,y,w,h]=member.box;ctx.drawImage(sprites[member.id],x+px,y-(active===2?0:dodge?24:12)*push,w,h)}
 if(!shortMotion&&phaseT>0&&phaseT<1){
  if(dodge){
   for(let j=0;j<4;j++)rect(36+j*25,201+j*4,18,2,'#ffffd8');
  }else if(enemy){
   const j=multiple?Math.floor(phaseT*4):0;
   burst(114-j*10,164+(j%2)*18,hit*1.25,'#fd5b32')
  }else if(active===1&&exchange.i!==1){
   if(exchange.i===0){
    for(let i=0;i<7;i++){
     const a=i*6.28/7+phaseT*6,t=Math.min(1,phaseT*1.67);
     ctx.save();ctx.translate(124+143*t+18*Math.cos(a),154-76*t+19*Math.sin(a));ctx.rotate(a);
     ctx.fillStyle=i%2?'#9ae84b':'#36b866';ctx.beginPath();ctx.ellipse(0,0,11,4,0,0,7);ctx.fill();rect(-9,0,17,1,'#fbffbd');ctx.restore()
    }
   }else{ctx.fillStyle='#ffdef6';ctx.beginPath();ctx.arc(263,68,31*hit,0,7);ctx.fill()}
   burst(268,72,hit,exchange.i?'#ec88d3':'#66cb58')
  }else if(exchange.i===0||active===2&&exchange.i===2){
   if(phaseT<.78)strike(145,152,275,74);
   burst(275,74,hit*1.22,'#ffbd14')
  }else{
   if(exchange.i===1)for(let j=0;j<3;j++)rect(134+j*14,139-j*12,32,2,'#fff6bb');
   else {ctx.strokeStyle='#e3f7ff';ctx.lineWidth=4;ctx.beginPath();ctx.arc(245,44,55,.1,1.52);ctx.stroke()}
   burst(267,77,hit,'#51bfde')
  }
 }
}
function fightView(){
 ctx.imageSmoothingEnabled=true;ctx.drawImage(sprites.arena,0,0,384,235);
 for(const [x,y] of [[288,128],[84,219]]){ctx.fillStyle='#43263755';ctx.beginPath();ctx.ellipse(x,y,51,7,0,0,7);ctx.fill()}
 duel();
 bar(8,21,'ActonMan',22,foe,68);bar(210,172,member.name,24,hp,72);
 rect(0,235,384,72,phase.startsWith('enemy')?'#8f392d':'#236073');if(phase!=='pick'){if(dialog){panel(3,239,378,65);const msg=foe?'SFIDA PERSA':'HAI VINTO!';tx(msg,192-msg.length*6,264,2,ink)}return;}panel(3,239,274,65);panel(279,239,102,65);
 for(let i=0;i<4;i++){const x=10+i%2*131,y=245+Math.floor(i/2)*26;if(choice===i){box(x,y,132,26,'#ffdc84');for(let k=0;k<5;k++)rect(x+5+k*1.6,y+7+k,2,12-2*k,'#ba3c20')}
 tx(moves[i][0],x+16,y+7,Math.min(1.65,18.8/moves[i][0].length),pp[i]?ink:'#9d8a77')}
 box(287,248,86,20,({ERBA:'#91dc88',FOLLETTO:'#ffb8d5',VOLANTE:'#96ddfa',PSICO:'#edb9f4',ACCIAIO:'#b6d2e3',NORMALE:'#e6d3ac'})[moves[choice][1]]||'#ffc844');tx(moves[choice][1],295,254,1.4);tx('PP',291,280,1.44,'#c83e31');tx(pp[choice]+'/'+moves[choice][2],318,278,1.7)
}
function pause(on){
 stopControls();paused=on;draw();$('menu').hidden=!on;resetAsk=false;$('reset').textContent='Ricomincia'
}
function command(k){
 if(!ready||busy)return;
 if(teamOpen)return teamCommand(k);
 if(k==='start'){if(!moving)pause(!paused);return}
 if(paused){if(k==='a'||k==='b')pause(false);return}
 if(moving){if(k==='b')stopControls();return}
 if(dialog){if(k==='a')advance();else if(k==='b'){if(scene==='battle'){if(dialog.name==='TORNA IN PALESTRA?'){dialog=null;describe()}else if(won&&foe===0)advance();else{dialog=null;enter('gym',-1,2,'up')}}else{dialog=null;hint()}}return}
 if(scene==='battle'){
 if(phase!=='pick'){if(k==='a')return continueBattle();return}
 if(dirs[k]){armed=-1;choice=choice^((k==='up'||k==='down')?2:1);beep(540,.04);draw();describe()}
 if(k==='a')return attack();
 if(k==='b')talk('TORNA IN PALESTRA?', ['A per uscire dalla lotta. B per continuare.'],()=>enter('gym',-1,2,'up'));
 return
 }
 if(k==='a')interact();else if(k==='b')stopControls();else go(k)
}
function press(k){
 if(guided)return;
 if(teamOpen)return teamCommand(k);
 if(!ready||paused&&k!=='start'&&k!=='b'&&k!=='a')return;
 if(held)stopControls();queue=[];
 if(dirs[k]&&!dialog&&scene!=='battle'&&!paused){held=k;heldSince=performance.now()}
 command(k)
}
setInterval(()=>{if(held&&!paused&&!moving&&performance.now()-heldSince>220)command(held)},30);
const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'a',' ':'a',a:'a',z:'a',x:'b',b:'b',Escape:'start'};
window.addEventListener('keydown',e=>{const k=keys[e.key];if(k){e.preventDefault();if(!e.repeat)press(k)}});
window.addEventListener('keyup',e=>{if(keys[e.key]===held)held=''});
window.addEventListener('blur',stopControls);
document.querySelectorAll('[data-key]').forEach(el=>{
 el.addEventListener('pointerdown',e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch{}press(el.dataset.key);el.classList.add('held')});
 const release=()=>{el.classList.remove('held');if(held===el.dataset.key)held=''};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,release);
 el.addEventListener('click',e=>{if(!e.detail){command(el.dataset.key)}})
});
$('caption').onclick=()=>{if(!guided)command('a')};
screenEl.addEventListener('pointerdown',e=>{const b=screenEl.getBoundingClientRect();tap((e.clientX-b.left)*384/b.width,(e.clientY-b.top)*307/b.height)});
$('resume').onclick=()=>pause(false);
$('reset').onclick=()=>{if(!resetAsk){resetAsk=true;$('reset').textContent='Confermi il riavvio?';return}pause(false);won=false;try{localStorage.removeItem('ludo.corsa');localStorage.removeItem('ludo.forno');localStorage.removeItem('ludo.volo')}catch{}dialog=null;enter('town',0,2)};
$('sound').onclick=()=>{
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 if(!audioCtx)audioCtx=new AC();audioCtx.resume();muted=!muted;
 $('wave').setAttribute('d',muted?'M13 7l6 6m0-6-6 6':'M13 6q4 4 0 8M16 3q6 7 0 14');$('sound').setAttribute('aria-pressed',String(!muted));$('sound').setAttribute('aria-label',(muted?'Attiva':'Disattiva')+' effetti sonori');beep(520,.1,760)
};
// Sagoma nelle coordinate dello screenshot originale. Il ritaglio segue tutte le animazioni.
function battlePikachu(source){
 const sprite=document.createElement('canvas');
 sprite.width=332;sprite.height=289;
 const g=sprite.getContext('2d');
 g.translate(-157,0);
 g.clip(new Path2D('M247 289V280L239 273 254 259 224 232V226L246 206 158 160V139L175 87H183L238 122 292 175H298L317 129 262 102 224 65 219 48H230L280 64 316 84 336 107 359 95 381 90 367 65 357 25V0H365L401 33 426 72 441 124 464 160V208H473L487 215V228L468 245 427 264 419 275V289Z M441 208L461 191V208Z'),'evenodd');
 g.drawImage(source,0,0);
 return sprite
}
function loadSprite(k){
 if(sprites[k])return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const im=new Image();
  const timer=setTimeout(()=>reject(new Error(k)),12000);
  im.onload=()=>{clearTimeout(timer);sprites[k]=k==='pik'?battlePikachu(im):im;resolve()};
  im.onerror=()=>{clearTimeout(timer);reject(new Error(k))};
  im.src=files[k].startsWith('data:')?files[k]:'art/'+files[k];
 });
}
function localStorageSafe(){try{return localStorage.getItem('posillipo.lead')}catch{return 0}}
async function init(){
 try{
 try{const p=JSON.parse(localStorage.getItem('posillipo.demo.v1'));if(p&&['town','gym'].includes(p.scene)&&p.hero&&p.pal){scene=p.scene;hero=p.hero;pal=p.pal;won=!!p.won}}catch{}
 if(location.hash==='#palestra'){scene='gym';hero={x:1,y:1,dir:'up'};pal={x:1,y:2,dir:'up'};save()}
 const quick=['sfida.html','sfida','lotta.html','lotta'].includes(location.pathname.split('/').pop());
 selectMember(Number(localStorageSafe())||0,false);await Promise.all([loadSprite(scene),loadSprite('team'),loadSprite('ludo')]);
 if(quick)await Promise.all(['arena','pik','whi','amp','act'].map(loadSprite));
 if(second())loadFlight().catch(()=>{});
 ready=true;if(quick)await startBattle();else{draw();hint();if(/\/squadra(\.html)?$/.test(location.pathname))openTeam()}window.ludoReady=true;$('retry').hidden=true;
 Promise.allSettled(Object.keys(files).map(loadSprite));
 }catch(err){ready=false;console.error(err);say('POSILLIPO','Non riesco a caricare la mappa.');$('retry').hidden=false}
}
init();
if('serviceWorker' in navigator&&window.isSecureContext&&location.protocol.startsWith('http')&&!files.town.startsWith('data:'))navigator.serviceWorker.register('./sw.js').catch(console.warn)

})();
