// StockEdge: guarda a app no aparelho para abrir sem rede. Versão c1d84e29
const C='stockedge-c1d84e29';const F=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==location.origin)return;
 if(e.request.mode==='navigate'){e.respondWith(caches.match('index.html').then(m=>{const n=fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(C).then(x=>x.put('index.html',c))}return r});return m?Promise.race([n.catch(()=>m),new Promise(ok=>setTimeout(()=>ok(m),2500))]):n}));return}
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
