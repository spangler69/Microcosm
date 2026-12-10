/* Versioned, app-scoped offline shell. Network-first HTML; no remote dependencies. */
const CACHE='microcosm-shell-095b';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./mobile.js','./mobile.css','./landscape.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('microcosm-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;const root=new URL('./',self.registration.scope).href;const known=ASSETS.map(a=>new URL(a,root).href);if(!known.includes(u.href))return;const key=e.request.mode==='navigate'?'./index.html':e.request;e.respondWith(fetch(e.request).then(async r=>{if(r.ok){const c=await caches.open(CACHE);await c.put(key,r.clone());}return r;}).catch(async()=>{const c=await caches.open(CACHE);return (await c.match(key))||Response.error();}));});
