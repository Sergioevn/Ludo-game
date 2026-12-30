'use strict';
const $=q=>document.querySelector(q),c=$('canvas').getContext('2d'),go=$('#go'),fire=$('#fire'),nav=$('nav'),pause=$('#pause'),card=$('section');
const bg=new Image(),rider=new Image(),team=new Image(),ink='#141c38',yellow='#ffdc43',mint='#54fdb3';
const FOE=11,CHARGE=2.3;
let losses=0,leaving=false,backTimer=0,swipe=null;
let state='intro',t,hp,enemy,lane,x,target,boss,cool,hit,shock,spawn,move,ammo,bolt,end,flash,last=0,ac;
function reset(){
 t=0;hp=8;enemy=FOE;lane=x=target=boss=0;cool=hit=shock=flash=end=0;move=3.7;spawn=1.1;ammo=[];bolt=null
}
reset();
function beep(from,to,length){
 if(!ac)return;
 let o=ac.createOscillator(),v=ac.createGain(),s=ac.currentTime;
 o.type='square';o.frequency.value=from;o.frequency.exponentialRampToValueAtTime(to,s+length);
 v.gain.value=.035;v.gain.exponentialRampToValueAtTime(.001,s+length);
 o.connect(v);v.connect(ac.destination);o.start();o.stop(s+length)
}
function panel(mode,title,msg,button){
 state=mode;nav.hidden=pause.hidden=true;card.hidden=false;$('h1').textContent=title;$('p').textContent=msg;go.textContent=button
}
function stop(){if(state==='run')panel('pause','In pausa','Snorlax si è appisolato al semaforo.','Riprendi')}
pause.onclick=stop;
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
// Vinta la corsa si torna in palestra: il volo parte parlando con Gino.
function backToGym(){
 if(leaving)return;leaving=true;clearTimeout(backTimer);location.href='./index.html#palestra'
}
go.onclick=()=>{
 if(go.disabled)return;
 if(state==='win')return backToGym();
 try{ac??=new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}
 if(state!=='pause')reset();
 state='run';nav.hidden=pause.hidden=false;card.hidden=true;beep(350,800,.2)
}
const lock=()=>Math.abs(boss-x)<.34&&Math.abs(x-lane)<.25;
function input(k){
 if(state!=='run')return;
 if(k!==0){lane=Math.max(-1,Math.min(1,lane+k));return}
 if(cool>0)return;
 const ok=lock();
 bolt={x,b:boss,ok};flash=.24;cool=ok?CHARGE:.7;
 beep(1300,95,.23);
 if(ok){
 shock=.5;
 if(--enemy===0){
 state='finish';nav.hidden=pause.hidden=true;
 try{if(JSON.parse(localStorage.getItem('posillipo.demo.v1'))?.won)localStorage.setItem('ludo.corsa','1')}catch{}
 }
 }
}
for(const [id,k] of [['left',-1],['right',1],['fire',0]]){
 let b=$('#'+id);b.onpointerdown=e=>{e.preventDefault();input(k)};b.onclick=e=>{if(!e.detail)input(k)}
}
// Anche lo schermo comanda: striscia di lato per cambiare corsia, tocca per lanciare Scintilla.
const field=$('canvas');
field.onpointerdown=e=>{swipe={x:e.clientX,done:false}};
field.onpointermove=e=>{if(!swipe||swipe.done)return;const d=e.clientX-swipe.x;if(Math.abs(d)>26){swipe.done=true;input(Math.sign(d))}};
field.onpointerup=()=>{if(swipe&&!swipe.done)input(0);swipe=null};
field.onpointercancel=()=>swipe=null;
window.onkeydown=e=>{
 if(e.repeat||leaving)return;
 if(e.key==='Escape')return state==='pause'?go.click():stop();
 if(['ArrowLeft','ArrowRight',' ','Enter'].includes(e.key)){
 if(document.activeElement?.tagName==='A'&&e.key==='Enter')return;
 e.preventDefault();if(!card.hidden){if([' ','Enter'].includes(e.key))go.click();return}
 input(e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0)}
}
function tick(d){
 if(state==='finish'){
 end+=d;shock=Math.max(0,shock-d);flash-=d;
 if(end>1.55){beep(530,1060,.4);panel('win','Consegna riuscita!','Il motorino si è ingolfato e Snorlax dorme sul manubrio. Torna in palestra: Gino, il capopalestra, ti aspetta!','Torna in palestra');$('section a').hidden=true;backTimer=setTimeout(backToGym,5200)}
 return
 }
 if(state!=='run')return;
 t+=d;hit-=d;shock-=d;flash-=d;cool=Math.max(0,cool-d);
 const step=(a,b,v)=>a+Math.sign(b-a)*Math.min(Math.abs(b-a),d*v);
 x=step(x,lane,6);boss=step(boss,target,2.4);
 const hard=Math.max(0,1-enemy/FOE-losses*.25);
 if(t>=move){target=target?0:Math.random()<.5?-1:1;move=t+3.45-hard*.85+Math.random()*.55}
 if(t>=spawn){
 let kind=Math.floor(Math.random()*3),aim=Math.random()<.72?lane:target;
 const send=(l,k)=>ammo.push({l,k,origin:boss,p:0,speed:(k===1?.79:.61)+hard*.17});
 send(aim,kind);
 if(enemy<=FOE/2&&losses<2&&Math.random()<.42)send(aim===0?(Math.random()<.5?-1:1):0,kind);
 spawn=t+1.85-hard*.62
 }
 for(let a of ammo){
 a.p+=d*a.speed;
 if(a.p>=1&&!a.done){
 a.done=true;
 if(hit<=0&&Math.abs(x-a.l)<.52){
 hit=1.15;beep(210,55,.26);
 if(--hp===0){losses++;return panel('lose','Pizza in faccia!','Cambia corsia appena vedi il segnale rosso. Rientra dopo il passaggio della pizza.','Riprova')}
 }
 }
 }
 ammo=ammo.filter(a=>a.p<1.26);
 fire.style.setProperty('--charge',100*(1-cool/CHARGE)+'%');
 fire.textContent=cool>0?'⚡ '+cool.toFixed(1)+' s':'⚡ SCINTILLA';
 fire.style.borderColor=lock()&&!cool?mint:ink
}
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function oval(x,y,w,h,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,7);c.fill()}
function line(x,y,X,Y,w,col){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
function label(msg,x,y,n,col){c.fillStyle=col;c.font='bold '+n+'px monospace';c.fillText(msg,x,y)}
function food(a){
 let f=a.p**1.65,X=180+60*a.origin*(1-a.p)+a.l*(48+64*f)*a.p,Y=315+185*f;
 oval(X,Y,10+16*f,4+4*f,'#24163465');
 c.save();c.translate(X,Y-22-(a.k===2?Math.abs(Math.sin(a.p*9.425))*48:Math.sin(a.p*Math.PI)*29));c.scale(.54+.65*f,.54+.65*f);
 c.rotate(t*6);
 if(!a.k){
 for(let [r,col] of [[26,ink],[24,'#ed9334'],[20,'#b93619'],[17,'#ffd85d']])oval(0,0,r,r,col);
 for(let i=0;i<5;i++){c.rotate(1.257);oval(11,0,4,4,'#db321e');oval(4,6,3,5,'#26934c')}
 }else{
 oval(0,0,20,20,ink);oval(0,0,18,18,a.k===1?'#ee3327':'#cedcf4');oval(-5,-6,9,7,a.k===1?'#ff8b57':'white');
 if(a.k===1){box(-10,-19,20,6,'#168544');box(-3,-25,6,16,'#168544')}
 }
 c.restore()
}
function draw(){
 c.imageSmoothingEnabled=false;c.drawImage(bg,0,0,360,640);
 const intro=state==='intro',px=180+x*112,bx=180+boss*62,by=322+Math.sin(t*25)*1.6;
 if(!intro){
 for(let j of [-1,1])for(let i=0;i<10;i++){
 let u=((i+t*4)%10)/10,v=u*u;
 line(180+j*(16+68*v),305+322*v,180+j*(16+68*v+7*u),305+322*v+30*u,1+3*u,'#fff2bb99')
 }
 for(let a of ammo)if(a.p<.94){
 const xx=180+a.l*112;
 for(let j of [-1,1])line(xx,508,xx+14*j,520,5,'#ff4534');
 }
 }
 const size=intro?178:118;
 if(intro){
 box(43,72,274,54,ink);box(46,75,268,48,'#fff4d7');
 for(let i=0;i<11;i++)box(185+i,126+i,22-i*2,1,ink);
 label('«Tengo dodici pizze da consegnà',55,94,13,ink);
 label('e tu me vuò fa’ perdere tiempo?»',55,112,13,ink)
 }
 if(state==='run'){
 for(let i=0;i<4;i++){
 let u=(t*2+i/4)%1;
 oval(bx+23+u*26,by-8+u*24,3+u*6,2+u*5,'rgba(215,220,237,'+(.65-u*.65)+')')
 }
 }
 oval(bx,by,42,9,'#17163388');
 c.save();c.translate(bx+(shock>0?Math.sin(shock*80)*4:0),by);c.rotate((target-boss)*.16+Math.min(end,.65)*.3);
 c.drawImage(rider,-size/2,-size,size,size);c.restore();
 if(end>0)for(let i=0;i<22;i++){
 let u=(end*1.6+i/22)%1;oval(bx+28+Math.sin(i*42)*u*55,315-u*105,6+u*24,6+u*21,'#242333aa')
 }
 if(!intro){
 const color=lock()&&!cool?mint:'#fff9da';
 for(let i of [-1,1])for(let j of [-1,1]){
 let X=bx+i*56,Y=by-60+j*57;
 for(let [w,col] of [[6,ink],[3,color]]){line(X,Y,X-i*13,Y,w,col);line(X,Y,X,Y-j*13,w,col)}
 }
 }
 if(end>.35){
 for(let i=0;i<3;i++){
 let X=bx-27+i*14,Y=by-113-i*12-6*Math.sin(end*4);
 label('Z',X+2,Y+2,14+i*4,ink);label('Z',X,Y,14+i*4,'white')
 }
 }
 if(!end)ammo.forEach(food);
 if(flash>0&&bolt){
 let X=180+112*bolt.x,Y=447;
 for(let i=1;i<=12;i++){
 let u=i/12,A=180+112*bolt.x*(1-u)+60*(bolt.ok?bolt.b:bolt.x)*u+(i%2?7:-7),B=447-u*187;
 line(X,Y,A,B,9,yellow);line(X,Y,A,B,4,'white');X=A;Y=B
 }
 }
 if(shock>0)for(let i=0;i<12;i++){
 let a=i*Math.PI/6;line(bx+42*Math.cos(a),by-58+42*Math.sin(a),bx+64*Math.cos(a),by-58+64*Math.sin(a),5,yellow)
 }
 const py=intro?393:509;
 oval(px,py,35,8,'#25163680');
 if(hit<=0||Math.floor(hit*12)%2){
 c.save();c.translate(px,py-Math.abs(Math.sin(t*14))*6);c.rotate((lane-x)*.15+Math.sin(t*14)*.055);
 c.drawImage(team,96,0,48,48,-42,-84,84,84);c.restore()
 }
 if(hit>.94)box(0,0,360,640,'#f5303033');
 for(let [X,name,val,max,col] of [[10,'PIKACHU',hp,8,mint],[159,'SNORLAX',enemy,FOE,yellow]]){
 box(X,13,142,45,ink);label(name,X+8,31,14,'white');label(val+'/'+max,X+96,31,12,col);
 for(let i=0;i<max;i++)box(X+8+i*126/max,39,126/max-1,10,i<val?col:'#48526e')
 }
}
function frame(now){if(leaving)return;tick(Math.min(.05,(now-last)/1000));last=now;draw();requestAnimationFrame(frame)}
Promise.all([bg,rider,team].map((im,i)=>{im.src='art/'+['vicolo.webp','snorlax.webp','squadra.png'][i];return im.decode()})).then(()=>{go.disabled=false;go.textContent='Parti!';requestAnimationFrame(frame)}).catch(()=>{go.disabled=false;go.textContent='Ricarica';go.onclick=()=>location.reload()})
