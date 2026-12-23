(()=>{
 const root=document.documentElement;
 const apply=()=>{let mode="system";try{mode=localStorage.getItem("gantum.theme")||mode}catch{}
 try{root.dataset.quietCounts=localStorage.getItem("gantum.hideCounts")==="1"?"on":"off"}catch{}
 root.dataset.theme=mode==="system"?(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"):mode;
 };
 apply();matchMedia("(prefers-color-scheme:dark)").addEventListener("change",apply);
 window.addEventListener("storage",apply);window.addEventListener("themechange",apply);
 if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./gantum-sw.js",{scope:"./"}).catch(()=>{});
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
