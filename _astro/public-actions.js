document.querySelectorAll('.print-button').forEach(b=>b.addEventListener('click',()=>window.print()));document.querySelectorAll('a[href="#top"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}));;(function installCache(){
  if(!isSecureContext||!('serviceWorker' in navigator)||!document.currentScript)return;
  const base=new URL('../',document.currentScript.src);
  if(location.origin!==base.origin||!location.pathname.startsWith(base.pathname))return;
  navigator.serviceWorker.register(new URL('asset-worker.js',base),{scope:base.href,updateViaCache:'none'})
    .then(async registration=>{
      const prime=()=>{
        const worker=registration.active;
        if(!worker)return;
        // Import only already downloaded files. No speculative network traffic.
        const paths=performance.getEntriesByType('resource').map(entry=>entry.name)
          .filter(name=>name.startsWith(base.href)&&!name.includes('?')&&!name.includes('#'))
          .map(name=>name.slice(base.href.length)).filter(path=>/^(?:assets|_astro|audio)\//.test(path)).slice(0,80);
        worker.postMessage({prime:paths});
      };
      await navigator.serviceWorker.ready;
      if(document.readyState==='complete')prime();
      else addEventListener('load',prime,{once:true});
    }).catch(()=>{/* A disabled worker or storage policy leaves ordinary HTTP intact. */});
})();