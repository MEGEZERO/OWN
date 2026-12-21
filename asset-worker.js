(function publicCache(assets){
  const base=self.registration.scope;
  const name='MEGE.static.1.'+new URL(base).pathname;
  const key=path=>base+path+'?v='+assets[path];
  const known=path=>Object.hasOwn(assets,path);
  const valid=new Set(Object.keys(assets).map(key));
  const formats={html:'text/html;charset=utf-8',js:'text/javascript;charset=utf-8',css:'text/css;charset=utf-8',
    png:'image/png',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',avif:'image/avif',mp3:'audio/mpeg',opus:'audio/ogg; codecs=opus'};
  const mime=path=>formats[path.split('.').pop()]||'application/octet-stream';
  const isPage=path=>path.endsWith('.html');
  const pathOf=url=>url.pathname.slice(new URL(base).pathname.length).replace(/\/$/,'/index.html');
  const approved=url=>{
    if(!url.href.startsWith(base)||url.hash)return false;
    const path=pathOf(url);
    return known(path)&&(path.startsWith('stage/')?url.search==='?v='+assets[path]:!url.search);
  };
  async function matches(path,bytes){
    if(!bytes.byteLength||bytes.byteLength>16*1024*1024)return false;
    const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    return Array.from(sum,x=>x.toString(16).padStart(2,'0')).join('')===assets[path];
  }
  function make(path,bytes,range){
    const headers={'Content-Type':mime(path),'X-Content-Type-Options':'nosniff'};
    if(range){
      const parsed=/^bytes=(\d+)-(\d*)$/.exec(range);
      if(!parsed)return;
      const size=bytes.byteLength,from=Number(parsed[1]),to=Math.min(size-1,parsed[2]?Number(parsed[2]):size-1);
      if(from>to)return;
      const part=bytes.slice(from,to+1);
      return new Response(part,{status:206,headers:{...headers,'Accept-Ranges':'bytes',
        'Content-Range':'bytes '+from+'-'+to+'/'+size,'Content-Length':String(part.byteLength)}});
    }
    return new Response(bytes,{headers});
  }
  async function read(path,range){
    try{
      const cache=await caches.open(name),record=await cache.match(key(path));
      if(!record)return;
      const bytes=await record.arrayBuffer();
      if(await matches(path,bytes))return make(path,bytes,range);
      await cache.delete(key(path));
    }catch{/* Quota, storage denial or an unreadable entry. */}
  }
  async function remember(path,response){
    if(response.redirected||response.status!==200&&response.status!==206)return false;
    const bytes=await response.arrayBuffer();
    if(!await matches(path,bytes))return false;
    if(!/(?:no-store|private)/i.test(response.headers.get('Cache-Control')||''))
      await (await caches.open(name)).put(key(path),make(path,bytes));
    return bytes;
  }
  self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
  self.addEventListener('activate',event=>event.waitUntil((async()=>{
    try{
      const cache=await caches.open(name);
      for(const entry of await cache.keys())if(!valid.has(entry.url))await cache.delete(entry);
    }catch{/* Cache storage is optional. */}
    await self.clients.claim();
  })()));
  self.addEventListener('message',event=>{
    const sender=event.source,paths=event.data?.prime;
    if(!sender?.url.startsWith(base)||!Array.isArray(paths)||paths.length>80)return;
    const here=new URL(sender.url);
    if(approved(here)&&isPage(pathOf(here)))paths.unshift(pathOf(here));
    if(isPage(pathOf(here))&&!approved(here))return;
    event.waitUntil((async()=>{
      for(const path of new Set(paths)){
        if(typeof path!=='string'||!known(path)||path.startsWith('stage/'))continue;
        if(isPage(path)&&path!==pathOf(here))continue;
        try{
          if(await (await caches.open(name)).match(key(path)))continue;
          const link=isPage(path)?here.href:base+path;
          const response=await fetch(link,{mode:'same-origin',cache:'only-if-cached',redirect:'error',credentials:'omit'});
          await remember(path,response);
        }catch{/* Absent from the browser HTTP cache. */}
      }
    })());
  });
  self.addEventListener('fetch',event=>{
    const request=event.request;
    if(request.method!=='GET'||request.cache==='no-store'||request.headers.has('Authorization'))return;
    const url=new URL(request.url);
    if(!approved(url))return;
    const path=pathOf(url),page=isPage(path),range=request.headers.get('Range');
    if(page&&request.mode!=='navigate'||range&&!path.startsWith('audio/'))return;
    event.respondWith((async()=>{
      if(!page){
        const hit=await read(path,range);
        if(hit)return hit;
      }
      let response;
      try{
        // Reconstructing a no-cors media request can strip the browser's
        // Range header. Preserve it so cold and cached reads agree on 206.
        response=await (page?fetch(request,{cache:'no-cache'}):fetch(request));
      }catch(error){
        if(page){
          const saved=await read(path);
          if(saved)return saved;
        }
        throw error;
      }
      if(!response.ok||response.redirected)return response;
      // HTML always goes to the origin first. Only exact signed pages are
      // retained for an offline return. Fixed URLs can update across releases.
      try{
        const kept=await remember(path,response.clone());
        // Chromium cannot seek reliably between a native head response and
        // a worker-generated tail. Use the same MIME and range construction
        // for the first verified full audio body and all later cache hits.
        if(kept&&range&&path.startsWith('audio/'))return make(path,kept,range)||response;
        if(!kept&&path.startsWith('stage/')){
          const fresh=await fetch(request,{cache:'reload',redirect:'error'});
          if(!fresh.ok||!await remember(path,fresh.clone()).catch(()=>true))return Response.error();
          return fresh;
        }
      }catch{/* A full disk must not break online play. */}
      return response;
    })());
  });
})({"_astro/Layout.BcdyOece.css":"d1571e74b4e0b44154d2c17c3702fa0eb7cbd21d2e0c1b9fb99c48e6cc32e4de","_astro/Layout.astro_astro_type_script_index_2_lang.CLLgSx_V.js":"2db60d9a900a819c1ee54cbe79db4dab887afcb3c0a5d6be847f9db26b2a79dc","_astro/pages.BcMsuxTa.css":"61d326dc256074fd92669d5db5207c02510f25a07a75965909553bd300de653a","_astro/world.DhBzP8IK.css":"e04d98f4bec43c33ccda6e4698027f80081d3bcaa46c2dc8a9f383e06a00dea2","_astro/world.DmNPi3xt.css":"d0b70093df8eae17074974891ed24b58def8a4b0515551344bd728bfb54959fc","_astro/world.astro_astro_type_script_index_0_lang.DcpYyKyM.js":"3dd91d88b4eed9602cd34017ad777036b75c439e4553e9921b521639ad0082fa","assets/egyptian-detail-01.webp":"34aed753b2df5d2e571f9a26537dc4f03d589891598113ef15bef4748c5ad5e6","assets/egyptian-detail-02.webp":"8e1a2ee9054f39c944a8c85c108e7dfcf6a25918201ee26f852f173171770c39","assets/egyptian-object.webp":"008445e4d3dac62f76057352d1f1e9bbf625ed03b6d5cb8ff624a1b238f5b5d2","assets/favicon.png":"d5f35acb79273e6b1b4c50d53009d7d3db8afead9c04a50e4a8e79377f1fda5e","assets/lantern-en-deck.webp":"9512e8f0c30e223cf96f3326e6875098415a5ca38b61cebc95631d08d1f9f1b1","assets/lantern-en-map.webp":"3dc7713c284f81c60103858971d8d4d1bcdf5417a1005cfc72d417182a9c2812","assets/lantern-en-patrol.webp":"ee2bba1b916c1360071bd60a925b32ba26ba3cc5d9a39283400735ca859faa0c","assets/lantern-ja-deck.webp":"e3c192ecb6569553377c30bce57a18b9ed75e06557f5971f8d234896b45713e5","assets/lantern-ja-map.webp":"58e65c34a64056be13152b763230d594b1b83c6fe0329f2e488836293be2438a","assets/lantern-ja-patrol.webp":"393be5110ea93c103603699e52625e781f9ca8ebae10a003208b0e23a44d126e","assets/lantern-zh-deck.webp":"2015d377582cc05e0fe58a8f081958530d46c0f35d54d6e2547d3f42b805491f","assets/lantern-zh-map.webp":"7360ed3bcab7fd2832b872cbd1ace958878142629e75e1367b3d76cf4b93b0d2","assets/lantern-zh-patrol.webp":"5794214155aaf6ab530e51bc95ffeab024d8319433221a62c32938e987ea446f","assets/monogram.webp":"28de7e7234f683ee687f5a744d2981c7090c489f651645b14928ef1c7f5f3fe4","assets/photo-1f097acb-8106-494d-ae05-436a30c73a5c.webp":"43040c6db5acfd239212534f34e4270fdc4b73f8f619c9f30faeed8e8d1bcccb","assets/photo-750ac078-8967-439b-93cc-ce2dade2d9c9.webp":"78ca774ed99a4a1a32b0180ba02a23c797ec63628ff5c025c197a8cad5d1e8cb","assets/photo-bb405b88-f524-450e-96e3-bcf51d165013.webp":"20efa2a96c345d05e0456a8f25379cce81cf55a04e8b98d4834b02617875facb","assets/spectrogram-lower.webp":"1ba573dda8db02a06b8558c5c4ce53691454309101eefd467be841a6110d3dcc","assets/spectrogram-middle.webp":"6753f4e3d7afeba432c80e68554e96bb70539fd53a2c57c57ca73354dc94541c","assets/spectrogram-upper.webp":"9868f67beea9c886dd6072ca8c5129edfae3b8269e0a4a044a047afa643d2403","assets/tholsth-01.webp":"093d9d0ea22998736a457e83f77e24496a48d937a562e89855d52f1ee6431209","assets/tholsth-02.webp":"29235be1edcc6eda4a572a10e8289039c70949f86ec2de447c1acd9ebd61590e","assets/tholsth-03.webp":"709cef75012cb147d22eedad9b386cc497ddba3927b52aaf211abf5d1b1bbdf0","assets/tholsth-bone-white-1-01.webp":"6b35036fddc94a4b63067ee8e140dc68622023a97b3a0f92db74d0470903b10f","assets/tholsth-bone-white-1-02.webp":"8e1895e749185b1d4de075ad7d9b4821111081c0800fb1fa00a86e75fe46f6d9","assets/tholsth-light-and-shadow-1-01.webp":"c66f75b3f5c74cb9f6bd385a84e3883fe06d099317f881f965e3cd94d3fa7f90","assets/tholsth-light-and-shadow-1-02.webp":"f64f0fcdb80dc2fc96954ab93530e8238695e43521fc430d2eb18de06b179efe","assets/tholsth-light-and-shadow-1-03.webp":"319ac2b75fba82834987634d1ba536c5689485b0be7f7dfe9dd111934f598184","assets/tholsth-light-and-shadow-1-04.webp":"3005e77848e7b08cbcf28f41a4d3afdba4cf90790b6659149fe33ff100e35f40","assets/wordmark.webp":"935e5879c160c0d0d9f20432b6bca00094248b28adda302e17ffa5bb54fc5a36","audio/master/CARTOUCHE_THRESHOLD_AMBIENT_75s.mp3":"b4da277c5de24a54576fee6354c933377d8740b79dc89a96552914fc5d01432a","audio/master/CARTOUCHE_THRESHOLD_FULL_75s.mp3":"d9c2fd2267c99dc819d56db86a1d0e3533394f40efc7bed1bd9d5435a041552d","audio/ui/archive-open.opus":"cddeac8e01de9b5023b059dbd1b61259a9ff9eee7ce53247c513c0116b7100f9","audio/ui/artifact-focus.opus":"d5d574e5b65878e03de0cb6c4fd5b8b9ec119550649cebcf0eff6038f13d6634","audio/ui/media-transition.opus":"55c4868b2193fd77d8a803ca7051d6afd4df467c7a53c68d77e0415e2974a6a9","audio/ui/mode-switch.opus":"251997c40b124256082eb1ded80ed0d047d668ab63ba89ed6d212ae6d8060db9","audio/ui/nav-register.opus":"0687f3152649a791b479e33bff1a79f4525352563e828955b26676c4fc8a1d0a","audio/ui/seal-confirm.opus":"3eba5ad098ed484eb32a522027dcda50be6903c67684e25d4a6372760e6be943","audio/ui/system-warning.opus":"089c75a8790248204c0cea13e590e51882f7faf77fc5c6aa6b033da52a9a7ad5","audio/ui/threshold-engage.opus":"075790a8d9fb66abfb72cf10808ba37f1a9829ddd724b94f9f4c08178aab5c9e","audio/web/01_entry_12s.opus":"11c8362c407e13e4371164a840ec986c519bc4c0e8933ac983f45112dc17a9d1","audio/web/02_archive_loop_15s.opus":"4f94ee27e4321398a9ae31f81998a89c869d64c1a8277a6b23f108c71fed6316","audio/web/03_resonance_loop_15s.opus":"ab23990f042fd08b75fa68eef04425aa702dbaa441d9e94e69298ab0a28086b1","audio/web/04_anomaly_bridge_8s.opus":"cf460d444478d10409d23eed4450c7d30c9f95da17d3e4e7e92652ef674d91c6","audio/web/05_seal_11s.opus":"fd621166842a365055925575bd9182720e4718d0007999cd2e172e422fe3e217","audio/web/CARTOUCHE_THRESHOLD_AMBIENT_75s.opus":"676fec8dea51436e408009a22d3eaf5ea3b5429082ba0612e9eb310da648e1bf","audio/web/CARTOUCHE_THRESHOLD_FULL_75s.opus":"74edd4dd00c0fbe6a7fa77ae16e169af7f7cb84a1288ae08175157ce5dbcbe12","en/world/index.html":"43f56a083376df5c2388f1cbf062f592a8dd9d2db59751b9febf28f6a0a3bbfb","ja/world/index.html":"5d6b835ebf4c93beaba9260b8d8b3c08d9ee59afa92b79f721688345a8be54c6","stage/actors.png":"65c751075a987d04ecd79a46db6796838edb7cb0b01b31fe509c377217f670b0","stage/room0.png":"ff34e85ddc1ca8069dbf780a8e1df8c048c1c62d0c52a6d66d21dbe3428b9bdd","stage/room1.png":"ad9f592e714642a2c3df728bf75dc305ade016336af4bc0c25a3392f08817e9a","stage/room2.png":"4a3e4220d2ef5b331af828ba3a0c8bafd88ed09b86244d5374b3d867a5ef0f15","stage/room3.png":"e76ddf1d1ac4bf1c025898c0a43e59f40c1522f0ad302e3c6a460309cdcf6b1c","stage/room4.png":"9437e29344121e6cdf4d687923dda63d0357fa39a62aedfe951690b828848bef","stage/stage.js":"19eb180d568bb8e17bcf4c72ca034ed3af44deeb90304deefee4e665562dfe31","stage/stage.pck":"9e16b04f43cde12ca516d0ebe46ea1c30e32c66cfdd30e6d0d0e817563bb2bab","stage/stage.wasm.gz":"33d94f975d33a3e0ecf226d7d1578a208f040bf59af1b04d6c61989fe660c5f9","world/index.html":"faeb16f9d355fca17afe62ca14c91031875a81e36e3b0cfa60a69a836249d46b"});
