(()=>{
 const root=document.documentElement;
 const apply=()=>{let mode="system";try{mode=localStorage.getItem("gantum.theme")||mode}catch{}
 try{root.dataset.quietCounts=localStorage.getItem("gantum.hideCounts")==="1"?"on":"off"}catch{}
 root.dataset.theme=mode==="system"?(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"):mode;
 };
 apply();matchMedia("(prefers-color-scheme:dark)").addEventListener("change",apply);
 window.addEventListener("storage",apply);window.addEventListener("themechange",apply);
 if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./gantum-sw.js?v=301",{scope:"./"}).catch(()=>{});
 window.addEventListener('beforeinstallprompt',e=>{if(location.pathname.endsWith('/hub.html')){e.preventDefault();window.gantumInstall=e}});
 document.addEventListener("DOMContentLoaded",()=>{
 const panel=document.getElementById("look-panel");
 if(panel){const row=document.createElement('label'),s=document.createElement('select');row.textContent="Appearance";row.append(s);for(const name of ["System","Light","Dark"])s.add(new Option(name,name.toLowerCase()));try{s.value=localStorage.getItem("gantum.theme")||"system"}catch{}s.onchange=()=>{try{localStorage.setItem("gantum.theme",s.value)}catch{}apply()};panel.querySelector("form div")?.before(row)}
 const offline=document.createElement('div');offline.className='one-toast';offline.role='status';document.body.append(offline);const check=()=>{offline.hidden=navigator.onLine;offline.textContent="Offline · Check your connection before sending."};check();addEventListener('offline',check);addEventListener('online',check);
 });
})();
document.addEventListener('DOMContentLoaded',()=>{
 const form=document.getElementById('form');
 if(form)window.addEventListener('pagehide',()=>{for(const field of form.querySelectorAll('input[type=password]'))field.value=''});
});

// The shell is already in the HTML. Reflect the destination before auth or network data arrives.
(()=>{
 const page=location.pathname.split('/').pop();
 const internal=new Set(['hub.html','chat.html','social.html','discover.html','profile.html','member.html']);
 if(!internal.has(page))return;
 const titles={pulse:'Pulse',matches:'Pulse',today:'Pulse',sync:'Pulse',plans:'Pulse',someday:'Pulse',rooms:'Rooms',spaces:'Rooms',together:'Together',replay:'Replay',memories:'Memories',capsules:'Capsules',alerts:'Notifications',saved:'Saved messages',calls:'Call history',settings:'Settings',search:'Search',feedback:'Help & feedback',tasks:'Shared tasks',polls:'Polls',gallery:'Albums',admin:'Control center'};
 window.gantumRouteFrame=()=>{
  if(page!=='hub.html'||!document.body)return;
  const [key,id]=location.hash.slice(1).split('?')[0].split('/');
  const name=titles[key]||'Pulse';
  document.body.dataset.context=(!key||['pulse','matches'].includes(key)||(['rooms','spaces'].includes(key)&&/^[A-Za-z0-9]{20}$/.test(id||'')))?'yes':'no';
  const title=document.querySelector('#hubTitle');
  if(title)title.textContent=name;
  for(const a of document.querySelectorAll('.gInitialRail a.gNav')){
   const target=new URL(a.href);
   if(target.hash===(location.hash||'#pulse'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
 };
 // Native navigation remains intact. Only prefetch public, static HTML on intent.
 const prefetched=new Set();
 function destination(event){
  const a=event.target.closest?.('a[href]');
  if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;
  const url=new URL(a.href,location.href);
  const name=url.pathname.split('/').pop();
  if(url.origin!==location.origin||url.pathname.slice(0,-name.length)!==location.pathname.slice(0,-page.length)||!internal.has(name)||url.pathname===location.pathname)return;
  return {url,name};
 }
 function prefetch(event){
  if(navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||''))return;
  const d=destination(event);if(!d||prefetched.has(d.url.pathname))return;
  prefetched.add(d.url.pathname);
  const l=document.createElement('link');l.rel='prefetch';l.href=d.url.pathname;document.head.append(l);
 }
 document.addEventListener('pointerover',prefetch,{passive:true});
 document.addEventListener('focusin',prefetch);
 let overlay,timer;
 function reset(){clearTimeout(timer);document.body?.classList.remove('gLeaving');if(overlay)overlay.hidden=true}
 window.addEventListener('pageshow',reset);
 document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const d=destination(event);if(!d)return;
  const name=({ 'chat.html':'Messages','social.html':'Circle','discover.html':'Discover','profile.html':'Profile','member.html':'Profile','hub.html':titles[d.url.hash.slice(1).split('/')[0].split('?')[0]]||'Pulse' })[d.name];
  if(!overlay){overlay=document.createElement('div');overlay.className='gRouteOverlay';overlay.setAttribute('role','status');document.body.append(overlay)}
  const message=document.createElement('span');message.textContent='Opening '+name+'…';
  const progress=document.createElement('div');progress.className='gRouteProgress';progress.setAttribute('aria-hidden','true');
  overlay.replaceChildren(message,progress);overlay.hidden=false;document.body.classList.add('gLeaving');
  clearTimeout(timer);timer=setTimeout(reset,12000);
 });
})();

if(location.pathname.endsWith('/chat.html')&&window.visualViewport){
 const size=()=>document.documentElement.style.setProperty('--keyboardHeight',Math.floor(window.visualViewport.height)+'px');
 visualViewport.addEventListener('resize',size);size()
}
