const version='ludo-demo-17';
const assets=["./volo.html","./volo-cinema.js","./art/cortile.webp",'./corsa.html','./corsa.js','./art/vicolo.webp','./art/snorlax.webp','./','./index.html','./ingresso.js','./sfida.html','./lotta.html','./battle-v6.css','./battle-v7.js','./app.webmanifest','./art/icon.png','./art/icon-192.png','./art/town.webp','./art/gym.webp','./art/arena.webp','./art/pik-fight.jpeg','./art/act.png','./squadra.html','./art/team7.png','./art/pik-front.png','./art/whi-front.png','./art/amp-front.png','./art/whi-fight.png','./art/amp-fight.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ludo-demo-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(version).then(async c=>{
  const hit=await c.match(e.request,{ignoreSearch:true});
  if(hit)return hit;
  return fetch(e.request);
 }))
});
