const name='chunshan-clock-web-v1';
const items=['./','./index.html','./clock.js','./clock.webmanifest','./icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(items))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('chunshan-clock-web-')&&k!==name).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!items.some(i=>new URL(i,self.registration.scope).href===e.request.url))return;
  e.respondWith(fetch(e.request).catch(()=>caches.open(name).then(c=>c.match(e.request))));
});
