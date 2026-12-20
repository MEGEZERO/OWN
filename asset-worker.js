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
})({"_astro/Layout.BcdyOece.css":"d1571e74b4e0b44154d2c17c3702fa0eb7cbd21d2e0c1b9fb99c48e6cc32e4de","_astro/Layout.astro_astro_type_script_index_2_lang.CLLgSx_V.js":"2db60d9a900a819c1ee54cbe79db4dab887afcb3c0a5d6be847f9db26b2a79dc","_astro/pages.BcMsuxTa.css":"61d326dc256074fd92669d5db5207c02510f25a07a75965909553bd300de653a","_astro/world.DKfiI3MH.css":"3a3ba0b78ea9754e10709e47b5ca6e6b2b5643ced71df0d0a0f0a461ce73ec08","_astro/world.DmNPi3xt.css":"d0b70093df8eae17074974891ed24b58def8a4b0515551344bd728bfb54959fc","_astro/world.astro_astro_type_script_index_0_lang.B8OT_sFM.js":"6434dd19bf61d52d5aa7f9066edbfba6d1a89307255b2d5bf6e4fa6ee0278903","assets/egyptian-detail-01.webp":"34aed753b2df5d2e571f9a26537dc4f03d589891598113ef15bef4748c5ad5e6","assets/egyptian-detail-02.webp":"8e1a2ee9054f39c944a8c85c108e7dfcf6a25918201ee26f852f173171770c39","assets/egyptian-object.webp":"008445e4d3dac62f76057352d1f1e9bbf625ed03b6d5cb8ff624a1b238f5b5d2","assets/favicon.png":"d5f35acb79273e6b1b4c50d53009d7d3db8afead9c04a50e4a8e79377f1fda5e","assets/lantern-en-deck.webp":"4a4c0a5ebad7da83b8295da66f1a8b00013909ca23ae4e5733c62a9b3143fc7b","assets/lantern-en-map.webp":"a6262ad88ba5437419e99e4813acad0bf6100e269f710547618f7f0457bc85f7","assets/lantern-en-patrol.webp":"88ccf85e755f6240280e5507e1ccfae4f3125ce0fa67b848a68f1faca9074e03","assets/lantern-ja-deck.webp":"4524f620d58d7e0686f8955d612e46314e8c506a146db0a8442402b96fdd277b","assets/lantern-ja-map.webp":"00341c41abf1a54abf7f755fff8b56ce5b7b5a3d1230cc672bd36700243c2009","assets/lantern-ja-patrol.webp":"4a3d153dedb5f10105ff8fba10d588b9cffcbd0f41a3212ac46db47ac9716e7d","assets/lantern-zh-deck.webp":"aa32d5ce9f7ba924c0c2c9922558ad10f5754b55a3f03f5d87f2341134ca378e","assets/lantern-zh-map.webp":"9e6efa512f0b77fd2065dd77bb77d518d76ca77d772c26323d76c7ca86ebe1ff","assets/lantern-zh-patrol.webp":"4c319847f27fd5a7b9212b4027f165b7832d52972825cd43dad48cda2166ddd9","assets/monogram.webp":"28de7e7234f683ee687f5a744d2981c7090c489f651645b14928ef1c7f5f3fe4","assets/photo-1f097acb-8106-494d-ae05-436a30c73a5c.webp":"43040c6db5acfd239212534f34e4270fdc4b73f8f619c9f30faeed8e8d1bcccb","assets/photo-750ac078-8967-439b-93cc-ce2dade2d9c9.webp":"78ca774ed99a4a1a32b0180ba02a23c797ec63628ff5c025c197a8cad5d1e8cb","assets/photo-bb405b88-f524-450e-96e3-bcf51d165013.webp":"20efa2a96c345d05e0456a8f25379cce81cf55a04e8b98d4834b02617875facb","assets/spectrogram-lower.webp":"1ba573dda8db02a06b8558c5c4ce53691454309101eefd467be841a6110d3dcc","assets/spectrogram-middle.webp":"6753f4e3d7afeba432c80e68554e96bb70539fd53a2c57c57ca73354dc94541c","assets/spectrogram-upper.webp":"9868f67beea9c886dd6072ca8c5129edfae3b8269e0a4a044a047afa643d2403","assets/tholsth-01.webp":"093d9d0ea22998736a457e83f77e24496a48d937a562e89855d52f1ee6431209","assets/tholsth-02.webp":"29235be1edcc6eda4a572a10e8289039c70949f86ec2de447c1acd9ebd61590e","assets/tholsth-03.webp":"709cef75012cb147d22eedad9b386cc497ddba3927b52aaf211abf5d1b1bbdf0","assets/tholsth-bone-white-1-01.webp":"6b35036fddc94a4b63067ee8e140dc68622023a97b3a0f92db74d0470903b10f","assets/tholsth-bone-white-1-02.webp":"8e1895e749185b1d4de075ad7d9b4821111081c0800fb1fa00a86e75fe46f6d9","assets/tholsth-light-and-shadow-1-01.webp":"c66f75b3f5c74cb9f6bd385a84e3883fe06d099317f881f965e3cd94d3fa7f90","assets/tholsth-light-and-shadow-1-02.webp":"f64f0fcdb80dc2fc96954ab93530e8238695e43521fc430d2eb18de06b179efe","assets/tholsth-light-and-shadow-1-03.webp":"319ac2b75fba82834987634d1ba536c5689485b0be7f7dfe9dd111934f598184","assets/tholsth-light-and-shadow-1-04.webp":"3005e77848e7b08cbcf28f41a4d3afdba4cf90790b6659149fe33ff100e35f40","assets/wordmark.webp":"935e5879c160c0d0d9f20432b6bca00094248b28adda302e17ffa5bb54fc5a36","audio/master/CARTOUCHE_THRESHOLD_AMBIENT_75s.mp3":"b4da277c5de24a54576fee6354c933377d8740b79dc89a96552914fc5d01432a","audio/master/CARTOUCHE_THRESHOLD_FULL_75s.mp3":"d9c2fd2267c99dc819d56db86a1d0e3533394f40efc7bed1bd9d5435a041552d","audio/ui/archive-open.opus":"cddeac8e01de9b5023b059dbd1b61259a9ff9eee7ce53247c513c0116b7100f9","audio/ui/artifact-focus.opus":"d5d574e5b65878e03de0cb6c4fd5b8b9ec119550649cebcf0eff6038f13d6634","audio/ui/media-transition.opus":"55c4868b2193fd77d8a803ca7051d6afd4df467c7a53c68d77e0415e2974a6a9","audio/ui/mode-switch.opus":"251997c40b124256082eb1ded80ed0d047d668ab63ba89ed6d212ae6d8060db9","audio/ui/nav-register.opus":"0687f3152649a791b479e33bff1a79f4525352563e828955b26676c4fc8a1d0a","audio/ui/seal-confirm.opus":"3eba5ad098ed484eb32a522027dcda50be6903c67684e25d4a6372760e6be943","audio/ui/system-warning.opus":"089c75a8790248204c0cea13e590e51882f7faf77fc5c6aa6b033da52a9a7ad5","audio/ui/threshold-engage.opus":"075790a8d9fb66abfb72cf10808ba37f1a9829ddd724b94f9f4c08178aab5c9e","audio/web/01_entry_12s.opus":"11c8362c407e13e4371164a840ec986c519bc4c0e8933ac983f45112dc17a9d1","audio/web/02_archive_loop_15s.opus":"4f94ee27e4321398a9ae31f81998a89c869d64c1a8277a6b23f108c71fed6316","audio/web/03_resonance_loop_15s.opus":"ab23990f042fd08b75fa68eef04425aa702dbaa441d9e94e69298ab0a28086b1","audio/web/04_anomaly_bridge_8s.opus":"cf460d444478d10409d23eed4450c7d30c9f95da17d3e4e7e92652ef674d91c6","audio/web/05_seal_11s.opus":"fd621166842a365055925575bd9182720e4718d0007999cd2e172e422fe3e217","audio/web/CARTOUCHE_THRESHOLD_AMBIENT_75s.opus":"676fec8dea51436e408009a22d3eaf5ea3b5429082ba0612e9eb310da648e1bf","audio/web/CARTOUCHE_THRESHOLD_FULL_75s.opus":"74edd4dd00c0fbe6a7fa77ae16e169af7f7cb84a1288ae08175157ce5dbcbe12","en/world/index.html":"a69a9e91956c1db7fa1c9e087822ba3e3206873f8e31abcf428d7dcdc3706dce","ja/world/index.html":"7076591a6178bbf9a309da6a7202a05cd68eedd05b4a78aa2632da8da0a5ef6d","stage/actors.png":"956e8569c3d512e600abbabdaf736da4fb8b79ad8b8b0a9e7dba5d70a5218bcd","stage/room0.png":"7a8edfc1b74c224972a2adb45165c9b885868b6ba544ef26f94c0bbc162eff17","stage/room1.png":"cda011f5e92eb0fd042949dd225e14b96fea453e1ae0314356b26bac480f1efd","stage/room2.png":"d4f8f92191285d2979ebb841d12886a7c4ee601f4369a23abcdf76110c4808f2","stage/room3.png":"ba4f563aedf337577231ce510c8ce3ae921127ce3a6e55b96cc055aed93cd581","stage/room4.png":"8f8b850a393dd1539afd1e052084c05c157a65d263591cbcd83cd02f0048a4e7","stage/stage.js":"19eb180d568bb8e17bcf4c72ca034ed3af44deeb90304deefee4e665562dfe31","stage/stage.pck":"f9669263fbc83b835911cab923fb4983078a6051eef86744006c2e9f96f9f73e","stage/stage.wasm.gz":"33d94f975d33a3e0ecf226d7d1578a208f040bf59af1b04d6c61989fe660c5f9","world/index.html":"596dd7f3b832b9d34ae46a302dd921bc0158d8de484250555dd3179f41b71989"});
