const cachePrefix = "preventive-care:" + self.registration.scope + ":";
const cacheName = cachePrefix + VERSION;
// Cloudflare redirects /index.html to /. Chromium rejects redirected responses
// when a service worker returns them for a navigation, even from the cache.
const shell = self.registration.scope;
const cacheUrls = new Set(ASSETS.map(file=>file==="index.html"?shell:new URL(file,shell).href));

self.addEventListener("install",event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(
    [...cacheUrls].map(url=>new Request(url,{cache:"reload",redirect:"error"}))
  )));
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(cachePrefix)&&key!==cacheName)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
async function cachedOrNetwork(request,target){
  try{
    const cached=await (await caches.open(cacheName)).match(target);
    if(cached?.ok&&!cached.redirected)return cached;
  }catch{
    // Storage may be unavailable or evicted. Keep the online app usable.
  }
  return fetch(request);
}
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const {url,mode}=event.request;
  if(mode!=="navigate"&&!cacheUrls.has(url))return;
  if(mode==="navigate"&&!url.startsWith(shell))return;
  event.respondWith(cachedOrNetwork(event.request,mode==="navigate"?shell:url));
});
