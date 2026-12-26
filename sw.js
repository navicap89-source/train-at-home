// Optional: makes the app load offline when served from a website (GitHub Pages, Netlify…).
const CACHE='train-at-home-v7';
const FILES=['./','index.html','manifest.webmanifest','icon.svg','fonts/google-sans-flex-latin.woff2','fonts/google-sans-flex-latin-ext.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  // network first (so updates arrive), cache fallback (so it works offline). no-cache: always ask the server whether the browser's copy is
  // still current, so the page and the 3D code it loads never come from two different versions
  const net=e.request.mode==='navigate'?fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}):fetch(e.request,{cache:'no-cache'});
  e.respondWith(net.then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});
