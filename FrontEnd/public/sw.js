/* Savora offline shell: only public static files, never private API/auth/orders. */
const SHELL='savora-public-v2-2';
const ASSETS='savora-assets-v2-2';
const SHELL_URLS=['/','/manifest.webmanifest','/icon-192.png','/icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(SHELL).then(cache=>cache.addAll(SHELL_URLS)));
  self.skipWaiting();
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>![SHELL,ASSETS].includes(key)).map(key=>caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  if(url.pathname.startsWith('/api/')||url.pathname.startsWith('/v2/')||url.pathname.startsWith('/orders/')||url.pathname.startsWith('/razorpay/'))return;
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).catch(()=>caches.match('/')));
    return;
  }
  if(url.pathname.startsWith('/assets/')||url.pathname.startsWith('/food/')){
    event.respondWith(caches.open(ASSETS).then(async cache=>{
      const found=await cache.match(request);
      if(found)return found;
      const response=await fetch(request);
      if(response.ok)await cache.put(request,response.clone());
      return response;
    }));
  }else if(SHELL_URLS.includes(url.pathname)){
    event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));
  }
});
