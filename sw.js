const version='ludo-demo-25';
const assets=["./volo.html","./volo-cinema.js","./art/cortile.webp",'./corsa.html','./corsa.js','./art/vicolo.webp','./art/snorlax.webp','./','./index.html','./ingresso.js','./sfida.html','./lotta.html','./battle-v6.css','./battle-v7.js','./app.webmanifest','./art/icon.png','./art/icon-192.png','./art/town.webp','./art/gym.webp','./art/arena.webp','./art/pik-fight.jpeg','./art/act.png','./squadra.html','./art/team7.png','./art/amp-front.png','./art/amp-fight.png','./art/ludo.png','./art/pik-front.png','./art/whi-front.png','./art/whi-fight.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ludo-demo-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Pagine e codice: prima la rete (al massimo 3 secondi), poi la copia salvata. Immagini: prima la copia salvata.
self.addEventListener('fetch',e=>{
 const u=e.request.url.split('#')[0];
 if(e.request.method!=='GET'||!u.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(version).then(async c=>{
  const hit=await c.match(e.request,{ignoreSearch:true});
  if(hit&&/\/art\//.test(u))return hit;
  const net=fetch(u,{cache:'no-cache'});
  if(!hit)return net;
  net.catch(()=>{});
  const late=new Promise((_,no)=>setTimeout(no,3000));
  try{const r=await Promise.race([net,late]);return r.ok?r:hit}catch{return hit}
 }))
});
