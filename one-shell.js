import {auth,db,onAuthStateChanged} from './account.js?v=301';
import {doc,collection,query,where,onSnapshot} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {watchActivity} from './spark-alerts.js?v=301';
import {api,el,action,defaults,quiet,say,showDialog} from './one.js?v=301';
const header=document.querySelector('.top .account');
const bell=header?.querySelector('[data-g-bell]')||el('a','one-icon'),menu=header?.querySelector('[data-g-header-menu]')||el('button','one-icon'),counter=bell.querySelector('.one-count')||el('span','one-count');
bell.href="hub.html#alerts";bell.setAttribute("aria-label","Notifications");
bell.innerHTML='<svg viewBox="0 0 24 24"><path d="M5 10a7 7 0 0 1 14 0c0 5 2 5 2 7H3c0-2 2-2 2-7m5 10q2 3 4 0"/></svg>';
counter.hidden=true;bell.append(counter);menu.setAttribute("aria-label","Gantum menu");menu.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';if(header&&!bell.isConnected)header.prepend(bell,menu);
let stops=[];
onAuthStateChanged(auth,async user=>{
 for(const stop of stops)stop();stops=[];counter.hidden=true;if(!user){
 try{for(const key of Object.keys(sessionStorage))if(key.startsWith('gantum.draft.')||key.startsWith('gantum.pending.'))sessionStorage.removeItem(key)}catch{}
 return}
 buildRail(user);let roomInvites=0,normal=0;const recount=()=>{const count=normal+(cfg.invitations?roomInvites:0);counter.hidden=!count;counter.textContent=count>99?'99+':count;bell.setAttribute('aria-label','Notifications · '+count+' unread')};let cfg={...defaults},ready=false,last=new Set();const uid=user.uid;
 stops.push(onSnapshot(doc(db,'users',uid,'prefs','main'),snap=>{cfg={...defaults,...snap.data()}},()=>{}));
 stops.push(onSnapshot(query(collection(db,'users',uid,'v2Tickets'),where('state','==','waiting')),s=>{roomInvites=s.docs.filter(v=>v.data().at?.toMillis()+86400000>Date.now()).length;recount()},()=>{}));
 stops.push(watchActivity(uid,(rows,requests)=>{
 const visible=rows.filter(r=>!r.read&&cfg[r.kind]!==false);
 normal=visible.length+(cfg.invitations?requests:0);
 recount();
 if(ready&&visible.some(r=>!last.has(r.key))&&cfg.browser&&!quiet(cfg)&&document.hidden&&window.Notification?.permission==='granted'){
 navigator.serviceWorker?.getRegistration().then(sw=>sw?.showNotification('Gantum',{body:'New activity in Gantum',tag:'gantum',icon:'gantum-192.png'})).catch(()=>{});
 }last=new Set(visible.map(r=>r.key));ready=true;
 }));
 stops.push(onSnapshot(doc(db,'oneConfig','main'),snap=>{const d=snap.data()||{};window.gantumFlags=d;
 if(d.announcement){const k='announcement.'+d.updatedAt?.seconds;try{if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1')}catch{}say(d.announcement)}
 },()=>{}));

});
import {avatar} from './account.js?v=301'
import {icons} from './icons21.js?v=301'
export function glyph(name,size=19){
 const box=el('span','gIcon')
 box.innerHTML='<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||icons.circle)+'</svg>'
 return box
}
const core=[['Pulse','activity','hub.html#pulse'],['Messages','message-circle','chat.html'],['Circle','circle-dot','social.html'],['Profile','user','profile.html']]
const options=[['Search','search','hub.html#search'],['Sync','calendar-days','hub.html#sync'],['Someday','bookmark','hub.html#someday'],['Replay','history','hub.html#replay'],['Together','users','hub.html#together'],['Plans','calendar-check','hub.html#plans'],['Matches','layers','hub.html#matches'],['Today','sun','hub.html#today'],['Discover','compass','discover.html'],['Saved messages','bookmark','hub.html#saved'],['Call history','phone','hub.html#calls'],['Notifications','bell','hub.html#alerts'],['Capsules','package','hub.html#capsules'],['Memories','image','hub.html#memories'],['Help & feedback','life-buoy','hub.html#feedback'],['Quick Rooms','timer','hub.html#rooms'],['Settings','settings','hub.html#settings'],['Shared tasks','list-checks','hub.html#tasks'],['Polls','chart-no-axes-column','hub.html#polls'],['Albums','images','hub.html#gallery']]
export function roomArt(name){
 const a=el('span','gRoomImage')
 const scene=/basket|court|hoops|ball/i.test(name)?'court':/hike|walk|trail/i.test(name)?'hike':/trip|holiday|travel/i.test(name)?'trip':/camp|fire/i.test(name)?'fire':'sunrise'
 a.style.backgroundImage='url('+scene+'-680.webp)'
 a.setAttribute('aria-hidden','true');return a
}
function buildRail(user){
 const rail=document.querySelector('.gInitialRail')||el('nav','gRail'),key='gt21.'+user.uid
 rail.classList.remove('gInitialRail');rail.setAttribute('aria-label','Gantum')
 let rooms=[],roomPrefs=new Map(),pins=['Sync','Someday','Replay']
 try{let p=JSON.parse(localStorage.getItem(key));if(Array.isArray(p))pins=[...new Set(p.filter(name=>options.some(o=>o[0]===name)))]}catch{}
 function fill(parent,full=false){
  parent.replaceChildren()
  function add([title,img,href]){
   let a=el('a','gNav'),url=new URL(href,location.href)
   a.href=href;a.title=title
   if(img==='hash'){a.classList.add('gRoomLink');a.append(roomArt(title));const id=url.hash.split('/')[1];if(roomPrefs.get(id)?.muted){a.title=title+' · Room activity muted';a.setAttribute('aria-label',a.title);}}else a.append(glyph(img))
   a.append(el('span','',title))
   if(url.pathname===location.pathname&&(url.hash===location.hash.split('?')[0]||(url.hash.startsWith('#rooms/')&&location.hash.split('?')[0].startsWith(url.hash+'/'))||(!location.hash&&title==='Pulse')))a.setAttribute('aria-current','page')
   a.onclick=()=>parent.closest('dialog')?.close()
   parent.append(a)
  }
  core.forEach(add)
  function group(label,btn){const h=el('div','gLabel',label);if(btn)h.append(btn);parent.append(h)}
  const manage=el('a','','Manage');manage.href='hub.html#rooms';manage.onclick=()=>parent.closest('dialog')?.close()
  group('My Rooms',manage)
  ;[...rooms].sort((a,b)=>Number(!!roomPrefs.get(b.id)?.pinned)-Number(!!roomPrefs.get(a.id)?.pinned)||a.name.localeCompare(b.name)).forEach(r=>add([r.name,'hash','hub.html#rooms/'+r.id]))
  if(!rooms.length)add(['Create or join','plus','hub.html#rooms'])
  group('Shortcuts',action('Edit',edit,'gEdit'))
  for(const name of pins)add(options.find(o=>o[0]===name))
  if(full){group('More');for(const opt of options)if(!pins.includes(opt[0]))add(opt);if(document.body.dataset.admin)add(['Control center','shield','hub.html#admin']);add(['Help Center','book-open','help.html']);parent.append(action('Sign out',()=>{let b=document.getElementById('logout');if(b&&!b.disabled)b.click();else return auth.signOut()},'gNav'))}
  else {let more=action('More',open,'gNav');more.prepend(glyph('menu'));parent.append(more)}
 }
 function edit(){
  const {dialog,body}=showDialog('Edit shortcuts')
  body.append(el('p','one-note','Choose shortcuts and set their order on this browser.'))
  const rows=el('div','gSort');body.append(rows)
  for(const [name,img] of [...pins.map(name=>options.find(o=>o[0]===name)),...options.filter(o=>!pins.includes(o[0]))]){
   const l=el('label','gOption'),x=el('input');x.type='checkbox';x.checked=pins.includes(name);x.value=name;l.append(x,glyph(img),name);const row=el('div','gSortRow')
   const move=dir=>{const b=action(dir<0?'↑':'↓',()=>{
    const peer=dir<0?row.previousElementSibling:row.nextElementSibling
    if(peer){if(dir<0)peer.before(row);else peer.after(row);row.scrollIntoView({block:'nearest'});setTimeout(()=>b.focus(),0)}
   },'gEdit');b.setAttribute('aria-label','Move '+name+(dir<0?' up':' down'));return b}
   row.append(l,move(-1),move(1));rows.append(row)
  }
  body.append(action('Save shortcuts',()=>{pins=[...rows.querySelectorAll("input:checked")].map(b=>b.value);fill(rail);dialog.close();document.querySelector('dialog.gMenu')?.close();try{localStorage.setItem(key,JSON.stringify(pins))}catch{say('Saved for this page only.')}}))
 }
 function open(){const {dialog,body}=showDialog('Menu');dialog.classList.add('gMenu');fill(body,true)}
 menu.disabled=false;menu.onclick=open
 document.querySelectorAll('label[for=postFile]').forEach(l=>l.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();document.getElementById('postFile')?.click()}}))
 const host=document.querySelector('.one-layout,.layout,.shell')
 if(host){document.body.classList.add('g21');if(!rail.isConnected)host.prepend(rail)}
 const render=()=>fill(rail)
 render();window.addEventListener('hashchange',render)
 stops.push(onSnapshot(collection(db,'users',user.uid,'roomPrefs3'),{includeMetadataChanges:true},s=>{if(s.metadata.fromCache||s.metadata.hasPendingWrites)return;roomPrefs=new Map(s.docs.map(d=>[d.id,d.data()]));render()},()=>{roomPrefs.clear();render()}),()=>{rail.remove();window.removeEventListener('hashchange',render)},onSnapshot(query(collection(db,'oneSpaces'),where('participants','array-contains',user.uid)),{includeMetadataChanges:true},s=>{
 if(s.metadata.fromCache)return
 const next=s.docs.map(d=>({name:d.data().name,id:d.id})).sort((a,b)=>a.name.localeCompare(b.name));if(JSON.stringify(next)!==JSON.stringify(rooms)){rooms=next;render()}
 },()=>{rooms=[];render()}))
}

