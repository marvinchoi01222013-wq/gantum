const version='gantum-one-shell-spark-310';
const staticPaths=['offline.html','gantum-dm.woff2','favicon.png','gantum-192.png','gantum-512.png','one.css','inside.css','one-boot.js','two.css','design21.css','public21.css','ultra31.css','ultra31.js'];
const path=x=>new URL(x,self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(version);await c.add(path('offline.html'));await Promise.allSettled(staticPaths.slice(1).map(x=>c.add(path(x))));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('gantum-one-shell-')&&k!==version)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const r=e.request,url=new URL(r.url);if(r.method!=='GET'||!url.href.startsWith(self.registration.scope))return;
 if(r.mode==='navigate'){e.respondWith(fetch(r).catch(()=>caches.match(path('offline.html'))));return}
 if(staticPaths.some(x=>path(x)===url.origin+url.pathname))e.respondWith(fetch(r).catch(()=>caches.match(url.origin+url.pathname)));
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow(path('hub.html#alerts')))});
