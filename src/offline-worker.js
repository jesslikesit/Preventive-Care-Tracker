const cachePrefix = "preventive-care:" + self.registration.scope + ":";
const cacheName = cachePrefix + VERSION;
const cacheUrls = new Set(ASSETS.map(file=>new URL(file,self.registration.scope).href));
const shell = new URL("index.html",self.registration.scope).href;

self.addEventListener("install",event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...cacheUrls].map(url=>new Request(url,{cache:"reload"})))));
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(cachePrefix)&&key!==cacheName)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const {url,mode}=event.request;
  if(mode!=="navigate"&&!cacheUrls.has(url))return;
  if(mode==="navigate"&&!url.startsWith(self.registration.scope))return;
  const target=mode==="navigate"?shell:url;
  event.respondWith(caches.open(cacheName).then(async cache=>await cache.match(target)??fetch(event.request)));
});
