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
})({"assets/egyptian-detail-01.webp":"90af64cdb1400340e62347d68b5d09e4a775acce150dfdfd854b17cfa6c9f14b","assets/egyptian-detail-02.webp":"360263baf7505c2d798425b2e1da4920f9c6b0bea0362a1273d508388eb80378","assets/egyptian-object.webp":"25d0171663a333a7a82e48e111a4bb2c28a4730f5a59e357940ffa9b854dc1be","assets/favicon.png":"d5f35acb79273e6b1b4c50d53009d7d3db8afead9c04a50e4a8e79377f1fda5e","assets/lantern-en-deck.webp":"10daa3d259f7ac5c4cab8816bd6d540d2acafa33b6374e88c8fdd63f8338bffc","assets/lantern-en-map.webp":"33c3034b5eb9f03980513f40b65bf0d64660dda1702933a26be8e3ceac2c0390","assets/lantern-en-patrol.webp":"e1e3c2fd2aaf7b5f2d4593e3646b0098783767914a92755274211ebe1d04a5e2","assets/lantern-ja-deck.webp":"98c42cce5e033f6b0f85ab1832968654faaf68db3afb64e9d2cbbd3359da9ab7","assets/lantern-ja-map.webp":"3d5fb6d91bce713a1f1f2602cd8aa94cc8665c38d9b8ca0a8d6579bbb59d4c54","assets/lantern-ja-patrol.webp":"5437719bacd42bc129183520b31ada104969762f5df7a582f9050debbad32e31","assets/lantern-zh-deck.webp":"763b3a43be6a81b9df9264486d95671261588bf94f44ec85a688e09fc55c6785","assets/lantern-zh-map.webp":"670fba45854e0cfd274a6c643a899786536aac836f30ebdbb08d9ea3f2488540","assets/lantern-zh-patrol.webp":"575d84116c997b2cbda589479f28a89bf19934859f1e569e0ca702a653b236b7","assets/monogram.webp":"28de7e7234f683ee687f5a744d2981c7090c489f651645b14928ef1c7f5f3fe4","assets/photo-1f097acb-8106-494d-ae05-436a30c73a5c.webp":"d60d124249709326c7d7cb8aeaac9539541fa68a9ee9cbc3c5ac7dfe65bdf214","assets/photo-750ac078-8967-439b-93cc-ce2dade2d9c9.webp":"fe56767254acc63c7813cc9b5a787c11baaa2ad4e156d40de3dfbeee0f9b42d3","assets/photo-bb405b88-f524-450e-96e3-bcf51d165013.webp":"d03ed720cdcfafad4c3c0fc8b335800892f41bd321151ffb3960b93d97f91906","assets/spectrogram-lower.webp":"5a281a3b02814046e2664690d320336fa0e778ef396b7a36ce36fd83c6f99b9e","assets/spectrogram-middle.webp":"f2e757eb5dec40ab72d8d3de8053628e012e5678a724b1bd539fbadef59bea5e","assets/spectrogram-upper.webp":"645d4c32b094b2947e0f51c86c2455e4177b3ae9fdc9dcaa8bb1cae0337fe4ae","assets/tholsth-01.webp":"9564f1921844fb46b52ab82052a045faf6076835adc8b91b9c418c4b0bd8ac78","assets/tholsth-02.webp":"337f2867e86c3ce0fe2c1ef5a4c524db0da39de8bfde3d55c3cdc03c0c1bce93","assets/tholsth-03.webp":"4ce23a526a5e37e24f73ec19e8651469c8be7eef05fc9bae1e2d508016ea66f8","assets/tholsth-bone-white-1-01.webp":"e4e6a16aa9ef900fee4d465331a42e9c9d73d39960441103451f3adbe08aa145","assets/tholsth-bone-white-1-02.webp":"770fa4148cc8744c808673f0c4171f2472fb8f73137bdf75dffdc7df8d37782e","assets/tholsth-light-and-shadow-1-01.webp":"0e7fab2315ddafe644ae9841f81c3324b16a1c3ff847b17be401b7511fa61985","assets/tholsth-light-and-shadow-1-02.webp":"bde9cf2ed8f66029a5d4cef1cfffcd0c77f76e7d7716f3e4017601732e9baf44","assets/tholsth-light-and-shadow-1-03.webp":"c5323298248e57285e33d754f6debf705b0eefe1c5cd4063e9cebd2f1be08ae6","assets/tholsth-light-and-shadow-1-04.webp":"5b0c11fbb7d2af81beb8c5e278ef45b23512bbf45b42830b0a8ef69589de5ab6","assets/wordmark.webp":"935e5879c160c0d0d9f20432b6bca00094248b28adda302e17ffa5bb54fc5a36","audio/master/CARTOUCHE_THRESHOLD_AMBIENT_75s.mp3":"b4da277c5de24a54576fee6354c933377d8740b79dc89a96552914fc5d01432a","audio/master/CARTOUCHE_THRESHOLD_FULL_75s.mp3":"d9c2fd2267c99dc819d56db86a1d0e3533394f40efc7bed1bd9d5435a041552d","audio/ui/archive-open.opus":"cddeac8e01de9b5023b059dbd1b61259a9ff9eee7ce53247c513c0116b7100f9","audio/ui/artifact-focus.opus":"d5d574e5b65878e03de0cb6c4fd5b8b9ec119550649cebcf0eff6038f13d6634","audio/ui/media-transition.opus":"55c4868b2193fd77d8a803ca7051d6afd4df467c7a53c68d77e0415e2974a6a9","audio/ui/mode-switch.opus":"251997c40b124256082eb1ded80ed0d047d668ab63ba89ed6d212ae6d8060db9","audio/ui/nav-register.opus":"0687f3152649a791b479e33bff1a79f4525352563e828955b26676c4fc8a1d0a","audio/ui/seal-confirm.opus":"3eba5ad098ed484eb32a522027dcda50be6903c67684e25d4a6372760e6be943","audio/ui/system-warning.opus":"089c75a8790248204c0cea13e590e51882f7faf77fc5c6aa6b033da52a9a7ad5","audio/ui/threshold-engage.opus":"075790a8d9fb66abfb72cf10808ba37f1a9829ddd724b94f9f4c08178aab5c9e","audio/web/01_entry_12s.opus":"11c8362c407e13e4371164a840ec986c519bc4c0e8933ac983f45112dc17a9d1","audio/web/02_archive_loop_15s.opus":"4f94ee27e4321398a9ae31f81998a89c869d64c1a8277a6b23f108c71fed6316","audio/web/03_resonance_loop_15s.opus":"ab23990f042fd08b75fa68eef04425aa702dbaa441d9e94e69298ab0a28086b1","audio/web/04_anomaly_bridge_8s.opus":"cf460d444478d10409d23eed4450c7d30c9f95da17d3e4e7e92652ef674d91c6","audio/web/05_seal_11s.opus":"fd621166842a365055925575bd9182720e4718d0007999cd2e172e422fe3e217","audio/web/CARTOUCHE_THRESHOLD_AMBIENT_75s.opus":"676fec8dea51436e408009a22d3eaf5ea3b5429082ba0612e9eb310da648e1bf","audio/web/CARTOUCHE_THRESHOLD_FULL_75s.opus":"74edd4dd00c0fbe6a7fa77ae16e169af7f7cb84a1288ae08175157ce5dbcbe12","en/world/index.html":"0a59353593a60be1ea96a68a92ec4ec2c810090a8341bd12697273485ba75142","ja/world/index.html":"fc1698a10c071900a60398c9c894d5ed0473711dde655c05fabc246411f72e2e","stage/actors.png":"0f5d8b73cc04858add4f87251db3c193cf46aecf29afcbbaee7d3e35d1d9a12e","stage/room0.png":"ff34e85ddc1ca8069dbf780a8e1df8c048c1c62d0c52a6d66d21dbe3428b9bdd","stage/room1.png":"ad9f592e714642a2c3df728bf75dc305ade016336af4bc0c25a3392f08817e9a","stage/room2.png":"4a3e4220d2ef5b331af828ba3a0c8bafd88ed09b86244d5374b3d867a5ef0f15","stage/room3.png":"e76ddf1d1ac4bf1c025898c0a43e59f40c1522f0ad302e3c6a460309cdcf6b1c","stage/room4.png":"9437e29344121e6cdf4d687923dda63d0357fa39a62aedfe951690b828848bef","stage/stage.js":"19eb180d568bb8e17bcf4c72ca034ed3af44deeb90304deefee4e665562dfe31","stage/stage.pck":"e7507dcc970231de60341066a7d8d8aaff8f484d3c77fc3628c6fbfe116d7dbc","stage/stage.wasm.gz":"33d94f975d33a3e0ecf226d7d1578a208f040bf59af1b04d6c61989fe660c5f9","world/index.html":"66dedb1dcb9adc988542be9f163c84eaa17c68acd3630b7298ce3a7edf1b6d69","_astro/Layout.astro_astro_type_script_index_2_lang.CLLgSx_V.js":"2db60d9a900a819c1ee54cbe79db4dab887afcb3c0a5d6be847f9db26b2a79dc","_astro/Layout.BcdyOece.css":"d1571e74b4e0b44154d2c17c3702fa0eb7cbd21d2e0c1b9fb99c48e6cc32e4de","_astro/pages.BcMsuxTa.css":"61d326dc256074fd92669d5db5207c02510f25a07a75965909553bd300de653a","_astro/world.astro_astro_type_script_index_0_lang.BXW3LIWk.js":"40baebcfdd2018c2497cd9a976c5efac95be6673be47ab363f78c9894e437a6a","_astro/world.DehVLikU.css":"a428ac2b907163913962a5dbb95af0cf3d2dc968714c64580874c70e284183d6","_astro/world.DmNPi3xt.css":"d0b70093df8eae17074974891ed24b58def8a4b0515551344bd728bfb54959fc"});
