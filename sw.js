/* Crate offline copy. The page is fetched fresh when there is a connection, so updates arrive on the next open;
   everything else comes from the saved copy. Raise V when a file listed below changes. */
const V=1,CACHE='crate-v'+V,FILES=['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'lib/jsmediatags.min.js', 'fonts/barlow-condensed-600-ext.woff2', 'fonts/barlow-condensed-600.woff2', 'fonts/barlow-condensed-700-ext.woff2', 'fonts/barlow-condensed-700.woff2', 'fonts/ibm-plex-mono-400-ext.woff2', 'fonts/ibm-plex-mono-400.woff2', 'fonts/ibm-plex-mono-500-ext.woff2', 'fonts/ibm-plex-mono-500.woff2', 'fonts/ibm-plex-sans-ext.woff2', 'fonts/ibm-plex-sans.woff2'];
const fill=c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(fill).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('crate-v')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope)||r.cache==='no-store')return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    if(r.mode==='navigate'){
      const saved=await c.match('./'),live=fetch(r,{cache:'no-cache'}).then(x=>{if(x.ok)e.waitUntil(c.put('./',x.clone()));return x});
      if(!saved){e.waitUntil(live.then(()=>fill(c)).catch(()=>{}));return live} /* another app at this address cleared the saved copy: rebuild it */
      live.catch(()=>{});
      return Promise.race([live.then(x=>x.ok?x:saved).catch(()=>saved),new Promise(d=>setTimeout(()=>d(saved),3000))])}
    return await c.match(r,{ignoreSearch:true})||fetch(r)})())});
