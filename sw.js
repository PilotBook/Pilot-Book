const CACHE='pilot-book-staging-v3';
const CACHE_PREFIX='pilot-book-staging-';
const ASSETS=['./','./index.html','./app.js','./vendor/supabase.js','./core.js','./offline-store.js','./i18n.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('message',event=>{if(event.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url),sameOrigin=url.origin===self.location.origin;
 if(!sameOrigin)return;
 const navigation=event.request.mode==='navigate';
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{
   const response=await fetch(event.request,{cache:'no-cache'});
   if(response.ok)await cache.put(event.request,response.clone());
   return response;
  }catch(error){
   const cached=await cache.match(event.request)|| (navigation?await cache.match('./index.html'):null);
   if(cached)return cached;
   throw error;
  }
 })());
});
