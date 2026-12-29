"use strict";
const VERSION="1.9.0";
const CACHE="world-systems-lab-v"+VERSION;
const asset=name=>"./"+name+"?v="+VERSION;
const INDEX=asset("index.html");
const FILES=[INDEX,...["style.css","data.js","finance.js","government.js","trade.js","structure-data.js","demography-data.js","demography.js","structure.js","politics.js","geopolitics.js","migration.js","currency.js","model.js","app.js","manifest.webmanifest","icon-192.png","icon-512.png"].map(asset),"./icon-192.png","./icon-512.png"];
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(FILES.map(url=>new Request(url,{cache:"reload"})));
  // Don't skip waiting automatically: open sessions may keep working with their
  // installed cache until the user accepts an update.
 })());
});
self.addEventListener("message",event=>{
 if(event.data?.type==="GET_VERSION"){event.ports[0]?.postMessage({version:VERSION});return}
 if(event.data?.type==="SKIP_WAITING")event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 const names=await caches.keys();
 await Promise.all(names.filter(k=>k.startsWith("world-systems-lab-")&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||!req.url.startsWith(self.registration.scope))return;
 // Explicit release checks must never read cached data.
 if(url.pathname===new URL("version.json",self.registration.scope).pathname||url.pathname===new URL("sw.js",self.registration.scope).pathname)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  // Cache-first navigation is deliberate: old and new HTML/JS must not mix.
  if(req.mode==="navigate"){
   return (await cache.match(INDEX))||fetch(req);
  }
  return (await cache.match(req))||fetch(req);
 })());
});
