/* Crate offline copy. The saved page opens straight away; the page itself checks version.json and swaps in a new one
   when the person taps Restart. Raise V when a file listed below, other than the page, changes. */
const V=3,CACHE='crate-v'+V,FILES=['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'lib/jsmediatags.min.js', 'lib/jsqr.min.js', 'lib/qrcode.min.js', 'fonts/barlow-condensed-600-ext.woff2', 'fonts/barlow-condensed-600.woff2', 'fonts/barlow-condensed-700-ext.woff2', 'fonts/barlow-condensed-700.woff2', 'fonts/ibm-plex-mono-400-ext.woff2', 'fonts/ibm-plex-mono-400.woff2', 'fonts/ibm-plex-mono-500-ext.woff2', 'fonts/ibm-plex-mono-500.woff2', 'fonts/ibm-plex-sans-ext.woff2', 'fonts/ibm-plex-sans.woff2', 'fonts/permanent-marker.woff2'];
const OK='__started';
self.addEventListener('message',e=>{if(e.data==='started')e.waitUntil(caches.open(CACHE).then(c=>c.put(OK,new Response('1'))))});
const fill=c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})));
self.addEventListener('install',e=>e.waitUntil((async()=>{const old=await caches.match('./'),c=await caches.open(CACHE);await fill(c);if(old)await c.put('./',old)})().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('crate-v')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope)||r.cache==='no-store')return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    if(r.mode==='navigate'){
      const saved=await c.match('./'),ok=await c.match(OK);
      if(saved&&ok){await c.delete(OK);return saved} /* the page sets OK again once it has started */
      const live=fetch(r,{cache:'no-cache'}).then(x=>{if(x.ok)e.waitUntil(c.put('./',x.clone()));return x});
      if(!saved){e.waitUntil(live.then(()=>fill(c)).catch(()=>{}));return live} /* another app at this address cleared the saved copy: rebuild it */
      live.catch(()=>{}); /* the saved page did not start last time: try the server first, so a bad version can always be replaced */
      return Promise.race([live.then(x=>x.ok?x:saved).catch(()=>saved),new Promise(d=>setTimeout(()=>d(saved),3000))])}
    if(r.url.includes('/help/'))return fetch(r).then(x=>{if(x.ok)e.waitUntil(c.put(r.url.split('?')[0],x.clone()));return x}).catch(async()=>await c.match(r,{ignoreSearch:true})||Response.error()); /* help pictures: kept once seen */
    if(r.url.includes('/beat/')){const k=r.url.split('?')[0],got=await c.match(k);if(got)return got;const x=await fetch(r);if(x.ok)e.waitUntil(c.put(k,x.clone()));return x} /* the beat maker's recordings: kept once used */
    return await c.match(r,{ignoreSearch:true})||fetch(r)})())});
