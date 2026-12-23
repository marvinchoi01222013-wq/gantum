import {auth,db,onAuthStateChanged} from './account.js';
import {doc,collection,query,where,onSnapshot} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {watchActivity} from './spark-alerts.js';
import {api,el,action,defaults,quiet,say,showDialog} from './one.js';
const header=document.querySelector('.top .account,.ui-lab header nav');
const bell=el('a','one-icon'),menu=el('button','one-icon'),counter=el('span','one-count');
bell.href="hub.html#alerts";bell.setAttribute("aria-label","Notifications");
bell.innerHTML='<svg viewBox="0 0 24 24"><path d="M5 10a7 7 0 0 1 14 0c0 5 2 5 2 7H3c0-2 2-2 2-7m5 10q2 3 4 0"/></svg>';
counter.hidden=true;bell.append(counter);menu.setAttribute("aria-label","Gantum menu");menu.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';header?.prepend(bell,menu);
menu.onclick=()=>{const {body}=showDialog("Gantum");for(const [title,url] of Object.entries({Pulse:'hub.html#pulse',Rooms:'hub.html#rooms',Messages:'chat.html',Capsules:'hub.html#capsules',Memories:'hub.html#memories',Circle:'social.html',Discover:'discover.html','My profile':'profile.html',Notifications:'hub.html#alerts','Call history':'hub.html#calls','Saved messages':'hub.html#saved',Settings:'hub.html#settings','Help & feedback':'hub.html#feedback','Sign out':'#logout'})){
 if(url==='#logout'){body.append(action(title,async()=>{const out=document.getElementById('logout');if(out&&!out.disabled)out.click();else{await auth.signOut();location.replace('signin.html')}}));continue}
 const a=el('a','one-link',title);a.href=url;a.addEventListener("click",()=>body.closest("dialog")?.close());body.append(a)}
 if(matchMedia('(min-width:991px)').matches&&document.querySelector('.nav,.ui-chat .side'))body.append(action(document.body.classList.contains('one-fold')?'Show sidebar':'Collapse sidebar',()=>{document.body.classList.toggle('one-fold');localStorage.setItem('gantum.fold',document.body.classList.contains('one-fold')?'1':'0');body.closest('dialog').close()}))
};
try{document.body.classList.toggle('one-fold',localStorage.getItem('gantum.fold')==='1')}catch{}
let stops=[];
onAuthStateChanged(auth,async user=>{
 for(const stop of stops)stop();stops=[];counter.hidden=true;if(!user){
 try{for(const key of Object.keys(sessionStorage))if(key.startsWith('gantum.draft.'))sessionStorage.removeItem(key)}catch{}
 return}
 let roomInvites=0,normal=0;const recount=()=>{const count=normal+(cfg.invitations?roomInvites:0);counter.hidden=!count;counter.textContent=count>99?'99+':count;bell.setAttribute('aria-label','Notifications · '+count+' unread')};let cfg={...defaults},ready=false,last=new Set();const uid=user.uid;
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
