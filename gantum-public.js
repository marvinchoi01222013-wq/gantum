'use strict';
(()=>{
 const byId=id=>document.getElementById(id);
 const menu=byId('toggle'),nav=byId('primary'),small=matchMedia('(max-width: 860px)');
 if(menu&&nav){
 function navState(open){
   const bar=nav.parentElement,account=menu.parentElement;
   if(small.matches && nav!==bar.lastElementChild)bar.append(nav);
   if(!small.matches && nav.nextElementSibling!==account)bar.insertBefore(nav,account);
   menu.hidden=!small.matches;
   nav.hidden=small.matches&&!open;
   menu.setAttribute('aria-expanded',String(small.matches&&open));
 }
 navState(false);
 menu.addEventListener('click',()=>navState(nav.hidden));
 small.addEventListener('change',()=>navState(false));
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!menu.hidden&&!nav.hidden){navState(false);menu.focus()}
 });
 document.addEventListener('click',e=>{if(!menu.contains(e.target)&&(!nav.contains(e.target)||e.target.closest('a')))navState(false)});
 document.addEventListener('focusin',e=>{if(!nav.contains(e.target)&&!menu.contains(e.target))navState(false)});
 }
 const picture=byId('picture');
 if(picture){
  const gallery=picture.parentElement;
  const all=[picture.firstElementChild,...Array.from(gallery.querySelectorAll('template'),t=>t.content.firstElementChild)];
  const controls=gallery.querySelector('.galleryNav');
  let i=0;
  controls.hidden=false;
  controls.querySelectorAll('button').forEach((el,n)=>el.addEventListener('click',()=>{
   i=(i+(n?1:-1)+all.length)%all.length;
   const node=all[i];node.querySelector('img').loading='eager';picture.replaceChildren(node);
  }));
 }
 const finder=byId('finder');
 if(finder){
  const query=byId('query'),clear=byId('clear'),status=byId('hits');
  const topics=[...document.querySelectorAll('[data-search]')];
  const words=value=>value.normalize('NFKD').toLowerCase().replace(/sign[ -]?in|log[ -]?in/g,'login').replace(/wi[ -]?fi/g,'wifi').replace(/[’']/g,'').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const index=topics.map(t=>words([...t.querySelectorAll('h2,h3,p,summary')].map(s=>s.textContent).join(' ')+' '+t.dataset.search+' '+t.id));
  const skip=new Set('i a my for it is to the do how on in an with of can why does what wont cant'.split(' '));
  function filter(){
   const raw=words(query.value);
   const terms=raw.filter(t=>!skip.has(t));
   const tokens=(terms.length?terms:raw).map(t=>t.length>3&&!t.endsWith('ss')?t.replace(/s$/,''):t);
   clear.hidden=!query.value.trim();
   let count=0;
   topics.forEach((el,i)=>{el.hidden=!tokens.every(t=>index[i].some(w=>w.startsWith(t)));if(!el.hidden)count++});
   for(const group of document.querySelectorAll('[data-group]'))group.hidden=!group.querySelector('[data-search]:not([hidden])');
   status.textContent=!query.value.trim()?'':!count?'No matches. Try “group”, “calls” or “username”, or clear your search.':count+' matching '+(count===1?'topic':'topics');
  }
  finder.hidden=false;
  query.addEventListener('input',filter);
  function reset(){query.value='';filter()}
  clear.addEventListener('click',()=>{reset();query.focus()});
  window.addEventListener('hashchange',()=>{reset();scrollHash()});
  window.addEventListener('pageshow',()=>{if(location.hash)reset();else filter()});
  filter();
 }
 function scrollHash(){
  const item=byId(location.hash.slice(1));
  if(item){if(item.tagName==='DETAILS')item.open=true;item.scrollIntoView({block:'start'})}
 }
 if(location.hash)scrollHash();
 if(!finder)window.addEventListener('hashchange',scrollHash);
})();
