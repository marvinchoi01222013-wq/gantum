(()=>{
 const root=document.documentElement;
 const key='gantum.display.1';
 const prefs=['solid','large','compact'];
 function apply(){
  let settings=[];
  try{const v=JSON.parse(localStorage.getItem(key));if(Array.isArray(v))settings=v}catch{}
  for(const p of prefs)root.classList.toggle('ui-'+p,settings.includes(p));
 }
 apply();
 document.addEventListener('DOMContentLoaded',()=>{
  const trigger=document.getElementById('display-settings'),panel=document.getElementById('look-panel');
  if(!trigger)return;
  trigger.hidden=false;
  function sync(){for(const p of prefs)panel.querySelector('[name='+p+']').checked=root.classList.contains('ui-'+p)}
  trigger.addEventListener('click',()=>{sync();panel.showModal()});
  panel.addEventListener('change',()=>{
   const selected=prefs.filter(p=>panel.querySelector('[name='+p+']').checked);
   for(const p of prefs)root.classList.toggle('ui-'+p,selected.includes(p));
   try{localStorage.setItem(key,JSON.stringify(selected))}catch{panel.querySelector('small').textContent='Settings apply to this page only.'}
  });
  window.addEventListener('storage',e=>{if(e.key===key){apply();sync()}});
  const search=document.getElementById('search');
  if(search){
   search.placeholder='Search conversations  ·  /';
   search.setAttribute('aria-keyshortcuts','/');
   document.addEventListener('keydown',e=>{
    if(e.key!=='/'||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented||!search.offsetWidth||document.querySelector('dialog[open]')||e.target.closest('input,select,textarea,[contenteditable]'))return;
    e.preventDefault();search.focus();search.select();
   });
  }
 });
})();
