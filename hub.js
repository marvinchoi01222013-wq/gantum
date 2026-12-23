import {auth,db,onAuthStateChanged,ensureProfile,avatar,label,readProfile} from './account.js';
import {sendEmailVerification,sendPasswordResetEmail,updatePassword,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {doc,collection,query,where,orderBy,limit,getDoc,getDocs,getDocFromServer,getDocsFromServer,addDoc,FieldPath,Timestamp,arrayRemove,setDoc,deleteDoc,updateDoc,onSnapshot,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {watchActivity,markSeen} from './spark-alerts.js';
import {api,action,stamp,el,defaults,privateView,privateUpload,photoView,say,showDialog} from './one.js';
const $=id=>document.getElementById(id),root=$('hubContent'),titles={pulse:'Pulse',rooms:'Rooms',messages:'Messages',capsules:'Capsules',memories:'Memories',circle:'Circle',discover:'Discover',alerts:'Notifications',calls:'Call history',saved:'Saved messages',settings:'Settings',feedback:'Help & feedback',admin:'Control center'};
const us=(...x)=>doc(db,'users',user.uid,...x),mine=k=>collection(db,'users',user.uid,k);
let user,admin=false,view,subs=[],generation=0,selected='',tab='chat',room,people=new Map();
function card(title,where=root){const c=el('section','card one-stack');if(title)c.append(el('h2','',title));where.append(c);return c}
const note=t=>el('p','one-note',t),line=(...els)=>{const d=el('div','one-line');d.append(...els);return d};
function link(name,url){const a=el('a','one-link',name);a.href=url;return a}
function field(parent,title,type='text',value='',choices=[]){
 const l=el('label','one-field',title),control=el(type==='select'||type==='textarea'?type:'input');if(control.tagName==='INPUT')control.type=type;
 if(type==='select')for(const [v,t] of choices)control.add(new Option(t,v));
 if(type==='checkbox')control.checked=!!value;else control.value=value;
 if(type==='checkbox')l.classList.add('one-switch');
 l.append(control);parent.append(l);return control
}
function listen(q,fn,confirmed=false){const n=generation;subs.push(onSnapshot(q,{includeMetadataChanges:confirmed},s=>{if(n===generation&&(!confirmed||!s.metadata.hasPendingWrites))fn(s)},()=>{if(n===generation)say('Could not load this section. Check your connection and access.')}))}
function identities(uid){return uid===user.uid?'You':label(people.get(uid))}
async function profiles(ids){await Promise.all([...new Set(ids)].map(async uid=>{if(!people.has(uid))people.set(uid,await readProfile(uid).catch(()=>null))}))}
function asRows(s){return s.docs.map(d=>({...d.data(),id:d.id}))}
function time(v){return v?.toDate?.().toLocaleString()||''}
function download(data){const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='gantum-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function settings(n){
 const p={...defaults,...(await getDoc(us('prefs','main'))).data()};if(n!==generation)return;
 const account=card('Your account');account.append(note(user.email||'Signed in'),link('Edit name, profile, visibility & blocked accounts','profile.html'));
 if(!user.emailVerified)account.append(action('Send verification email',async()=>{await sendEmailVerification(user);say('Check your inbox. Sign in again after verification.')}));else account.append(note('Email verified'));
 if(user.providerData.some(i=>i.providerId==='password')){
 account.append(action('Change password',()=>{const {body,dialog}=showDialog('Change password'),pw=field(body,'New password','password');pw.autocomplete='new-password';body.append(note('Sign in again first if your session is old.'),action('Save password',async()=>{if(pw.value.length<8)throw Error('Use at least 8 characters.');await updatePassword(user,pw.value);dialog.close();say('Password changed.')}))}),action('Send password reset email',async()=>{await sendPasswordResetEmail(auth,user.email);say('Check your inbox.')}))}
 const appearance=card('Appearance');const mode=field(appearance,'Color scheme','select',localStorage.getItem('gantum.theme')||'system',[['system','System'],['light','Light'],['dark','Dark']]);mode.onchange=()=>{localStorage.setItem('gantum.theme',mode.value);dispatchEvent(new Event('themechange'))};
 appearance.append(action('Text size, spacing & transparency',()=>$('display-settings').click()),action('Install Gantum',async()=>{if(window.gantumInstall){await window.gantumInstall.prompt();window.gantumInstall=null}else say('Use your browser’s Install or Add to Home Screen option if available.')}))
 const hide=field(appearance,'Hide follower totals and post like counts on this browser','checkbox',localStorage.getItem('gantum.hideCounts')==='1');hide.onchange=()=>{localStorage.setItem('gantum.hideCounts',hide.checked?'1':'0');say('Display preference saved.')};
 const privacy=card('Who can reach you?'),controls={};
 privacy.append(note('Direct messages require mutual contacts. Turning them off pauses sending and receiving. Existing groups are unchanged.'));
 for(const [k,title] of Object.entries({messagesAllowed:'Direct messages from contacts',requests:'New contact requests',invites:'Group and Room invitations from contacts',typing:'Show when I’m typing',receipts:'Share read receipts'}))controls[k]=field(privacy,title,'checkbox',p[k]);
 const notifications=card('Notifications');
 for(const [k,title] of Object.entries({messages:'Messages',calls:'Missed calls',social:'New followers',invitations:'Contact and room requests',browser:'Browser alerts while Gantum is open',quiet:'Quiet hours for browser alerts'}))controls[k]=field(notifications,title,'checkbox',p[k]);
 controls.start=field(notifications,'Quiet from','time',p.start);controls.end=field(notifications,'Until','time',p.end);
 notifications.append(note('Quiet hours use this device’s time. Invitations stay available even with alerts switched off.'));
 const save=async()=>{if(controls.browser.checked&&(!window.Notification||await Notification.requestPermission()!=='granted')){controls.browser.checked=false;say('Browser alerts are unavailable.')}
 const d={...defaults,...Object.fromEntries(Object.entries(controls).map(([k,c])=>[k,c.type==='checkbox'?c.checked:c.value]))};if(!d.start||!d.end)throw Error('Choose both times.');await setDoc(us('prefs','main'),d);say('Preferences saved.')};
 privacy.append(action('Save privacy & notifications',save));notifications.append(action('Save privacy & notifications',save));
 const security=card('Sessions & data');security.append(note('Spark can export selected account records. Full account closure and remote session revocation require an administrator.'),action('Download selected data',async()=>download(await api('export'))),action('Sign out on this device',()=>signOut(auth)),link('Request account deletion in Help & feedback','#feedback'));

}
function invitations(parent){
 let working=false,latest=[],drawGen=0;
 async function draw(){if(working||!parent.isConnected)return;const g=++drawGen,rows=latest;await profiles(rows.map(r=>r.from));if(g!==drawGen||working||!parent.isConnected)return;parent.replaceChildren();
 if(!rows.length)parent.append(note('No requests waiting.'));
 for(const r of rows){const c=card(r.name,parent);c.append(note((r.kind==='space'?'Room':r.kind)+' · from @'+(people.get(r.from)?.username||'member')),line(...[true,false].map(accept=>action(accept?'Accept':'Decline',async()=>{if(working)return;working=true;try{await api('answer',{id:r.id,accept});latest=latest.filter(x=>x.id!==r.id)}finally{working=false;await draw()}}))))}
 }
 listen(query(collection(db,'oneInvites'),where('to','==',user.uid),where('status','==','pending')),s=>{latest=asRows(s);void draw()},true)
}
function alerts(){
 quickList(true);
 const requests=card('Requests'),box=el('div','one-stack');requests.append(box);invitations(box);
 const board=card('From Gantum'),announcement=note('No current announcements.');board.append(announcement);
 listen(doc(db,'oneConfig','main'),s=>{announcement.textContent=s.data()?.announcement||'No current announcements.'});
 const feed=card('Recent activity'),list=el('div','one-stack');
 feed.append(note('Recent messages, missed calls and new followers. Only activity available to your account appears here.'),action('Mark all as read',()=>markSeen(user.uid)),list);
 const n=generation;subs.push(watchActivity(user.uid,(rows)=>{
 if(n!==generation)return;list.replaceChildren();if(!rows.length)list.append(note('You’re all caught up.'));
 for(const a of rows){const url=a.room?'chat.html?room='+encodeURIComponent(a.room):a.kind==='calls'?'hub.html#calls':a.peer?'member.html?uid='+encodeURIComponent(a.peer):'discover.html';
 list.append(line(link((a.read?'':'● ')+a.text,url),note(time(a.at))))}
 },()=>{if(n===generation)say('Some activity could not load. Check Firestore indexes.')}));
}
async function recent(kind,n){
 const calls=kind==='history';let s;
 if(calls){const [incoming,outgoing]=await Promise.all(['calleeId','callerId'].map(k=>getDocs(query(collection(db,'calls'),where(k,'==',user.uid),orderBy('createdAt','desc'),limit(50)))));s={docs:[...incoming.docs,...outgoing.docs]}}
 else s=await getDocs(query(mine(kind),orderBy('at','desc'),limit(100)));
 if(n!==generation)return;
 const rows=asRows(s);if(calls){for(const r of rows){r.incoming=r.calleeId===user.uid;r.peer=r.incoming?r.callerId:r.calleeId;if(r.state==='ringing'&&Date.now()-r.createdAt?.toMillis()>90000)r.state='missed'}rows.sort((a,b)=>(b.createdAt?.toMillis()||0)-(a.createdAt?.toMillis()||0))}if(!rows.length)root.append(note(calls?'No recent calls.':'Use the message menu in a conversation to save a message here.'));
 if(calls)await profiles(rows.map(d=>d.peer));if(n!==generation)return;
 for(const d of rows){const c=card(calls?identities(d.peer):'',root);
 if(calls)c.append(note([d.incoming?'Incoming':'Outgoing',d.kind,d.state,time(d.createdAt)].join(' · ')));
 else{const item=el('p','','Loading…');c.append(item);getDoc(doc(db,'conversations',d.room,'messages',d.message)).then(x=>{item.textContent=x.exists()?x.data().text||x.data().attachmentName:'Message removed.'}).catch(()=>item.textContent='Message unavailable.');c.append(link('Open conversation','chat.html?room='+encodeURIComponent(d.room)+'&message='+encodeURIComponent(d.message)))}
 if(!calls)c.append(action('Remove',async()=>{await deleteDoc(us(kind,d.id));c.remove()}))}
}
const sections={chat:'Chat',announcements:'Announcements',calendar:'Calendar',files:'Files',polls:'Polls',tasks:'Tasks',gallery:'Gallery',members:'Members'};
function spaces(){
 quickList();
 const bar=card('Lasting Rooms'),pick=el('div','one-line'),panel=el('div','one-stack');
 bar.append(pick,action('New Room',()=>{const {body,dialog}=showDialog('Create a Room'),name=field(body,'Room name');name.maxLength=60;body.append(note('Invitation only · up to 20 people. New members can see the history.'),action('Create',async()=>{const result=await api('space',{name:name.value});dialog.close();selected=result.id;tab='chat';route()}))}));
 root.append(panel);let itemsStop=null;subs.push(()=>itemsStop?.());
 listen(query(collection(db,'oneSpaces'),where('participants','array-contains',user.uid)),async s=>{
 const spaces=asRows(s);room=spaces.find(d=>d.id===selected)||spaces[0];selected=room?.id||'';
 pick.replaceChildren();for(const r of spaces){const b=action(r.name,()=>{selected=r.id;tab='chat';route()});b.setAttribute('aria-pressed',String(selected===r.id));pick.append(b)}
 if(!room){itemsStop?.();delete panel.dataset.room;panel.replaceChildren(note('Create an invitation-only Room or check Requests in Notifications.'));return}
 const current=room;await profiles(room.participants);if(current!==room||!panel.isConnected)return;
 const draw=()=>{
 itemsStop?.();panel.replaceChildren();const tabs=el('div','one-line');for(const [k,v] of Object.entries(sections)){const b=action(v,()=>{tab=k;draw()});b.setAttribute('aria-pressed',String(tab===k));tabs.append(b)}
 const c=card(room.name,panel);c.append(note(room.participants.length+' of 20 members · Invitation only'),tabs,line(link('Time capsules','#capsules'),link('Monthly memories','#memories')));
 const owner=room.createdBy===user.uid,mod=owner||room.mods.includes(user.uid);
 const run=(op,d={})=>api(op,{room:current.id,...d});
 if(tab==='members'){
 if(owner){const input=field(c,'Invite a mutual contact by @username');c.append(action('Send invitation',async()=>{const p=await getDoc(doc(db,'usernames',input.value.trim().toLowerCase().replace(/^@/,'')));if(!p.exists())throw Error('Check the username.');await run('invite',{target:p.data().uid});input.value='';say('Invitation sent.')}))}
 for(const uid of room.participants){const isMod=room.mods.includes(uid),row=line(note(identities(uid)+' · '+(uid===room.createdBy?'Owner':isMod?'Organiser':'Member')));
 if(owner&&uid!==user.uid)row.append(action(isMod?'Make member':'Make organiser',()=>run('role',{target:uid,promote:!isMod})),action('Remove',()=>{if(confirm('Remove this member?'))return run('remove',{target:uid})}));c.append(row)}
 if(!owner)c.append(action('Leave Room',()=>{if(confirm('Leave this Room?'))return run('leave')}));return}
 const kind=tab;
 if(kind!=='announcements'||mod){
 const text=field(c,({chat:'Message',polls:'Question',gallery:'Photo description',files:'File description'})[kind]||'Details',kind==='chat'?'text':'textarea');text.maxLength=1000;
 let extra;if(kind==='polls'){extra=field(c,'Options, one per line (2–6)','textarea');c.append(note('Votes are visible to members.'))}
 if(kind==='calendar')extra=field(c,'Event time · local','datetime-local');
 if(kind==='tasks')extra=field(c,'Assign to','select',user.uid,room.participants.map(uid=>[uid,identities(uid)]));
 if(['files','gallery'].includes(kind)){extra=field(c,'Choose a JPEG, PNG or WebP photo · compressed','file');extra.accept='image/jpeg,image/png,image/webp'}
 const submit=action(kind==='chat'?'Send':'Add to '+sections[kind],async()=>{
 const d={kind,text:text.value.trim()};if(!d.text)throw Error('Add some text first.');
 if(kind==='polls')d.options=extra.value.split('\n').map(x=>x.trim()).filter(Boolean);
 if(kind==='calendar'){d.when=Date.parse(extra.value);if(!d.when)throw Error('Choose a date.')}
 if(kind==='tasks')d.assignee=extra.value;
 if(extra?.type==='file'){if(!extra.files[0])throw Error('Choose a file.');d.photo=(await privateUpload(extra.files[0])).photo}
 try{await run('post',d)}catch(e){if(e.code==='permission-denied')throw Error('Check access and wait one second between Room posts.');throw e}if(text.value.trim()===d.text)text.value='';if(extra&&kind!=='tasks')extra.value=''
 });c.append(submit);if(kind==='chat')text.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)submit.click()}
 }
 const list=el('div','one-stack');panel.append(list);const roomId=current.id;
 itemsStop=onSnapshot(query(collection(db,'oneSpaces',roomId,'items'),where('kind','==',kind),orderBy('createdAt','desc'),limit(60)),{includeMetadataChanges:true},snap=>{
 if(snap.metadata.hasPendingWrites)return;list.replaceChildren();let rows=asRows(snap);if(kind==='calendar')rows.sort((a,b)=>a.when-b.when);
 if(!rows.length)list.append(note('No entries yet.'));
 for(const item of rows){const entry=card('',list);entry.append(note(identities(item.uid)+' · '+time(item.createdAt)),el('p','one-body',item.text));
 if(item.when)entry.append(el('strong','',new Date(item.when).toLocaleString()));
 if(item.photo)photoView(entry,item.photo);if(item.file)privateView(entry,item.file,kind==='gallery'?'Photo':'File');
 if(item.options)item.options.forEach((opt,i)=>{const votes=Object.values(item.votes).filter(v=>v===i).length,b=action(opt+' · '+votes,()=>run('vote',{id:item.id,choice:i}));b.setAttribute('aria-pressed',String(item.votes[user.uid]===i));entry.append(b)});
 if(item.assignee){entry.append(note(identities(item.assignee)+(item.done?' · Done':' · Open')));if(mod||[item.assignee,item.uid].includes(user.uid))entry.append(action(item.done?'Reopen':'Complete',()=>run('complete',{id:item.id})))}
 if(mod||item.uid===user.uid)entry.append(action('Remove',()=>{if(confirm('Remove this entry for everyone?'))return run('removeItem',{id:item.id})}))
 }
 },()=>list.replaceChildren(note('Could not load entries. Check access and the Room index.')))
 };if(panel.dataset.room!==room.id||panel.dataset.members!==JSON.stringify([room.participants,room.mods])){panel.dataset.room=room.id;panel.dataset.members=JSON.stringify([room.participants,room.mods]);draw()}
 })
}
function feedback(){const c=card('Contact the Gantum team');c.append(link('Help Center','help.html'),link('Safety and reporting','safety.html'),note('Only administrators can read your feedback. Leave out passwords, personal details and private conversations.'));const t=field(c,'Describe a problem or suggest a change','textarea');t.maxLength=600;c.append(action('Send feedback',async()=>{await api('feedback',{page:'hub',text:t.value});t.value='';say('Feedback sent.')}))}
async function dashboard(n){
 const flags=(await getDoc(doc(db,'oneConfig','main'))).data()||{};if(n!==generation)return;
 const c=card('Maintenance'),announcement=field(c,'Announcement · leave blank to clear','textarea',flags.announcement||'');announcement.maxLength=280;
 const fields={};for(const [k,t] of Object.entries({spacePosts:'Room posting',discoverPosts:'Discover publishing',calls:'New calls'}))fields[k]=field(c,t,'checkbox',flags[k]!==false);
 c.append(action('Save site controls',async()=>{await api('flags',{announcement:announcement.value,...Object.fromEntries(Object.entries(fields).map(([k,x])=>[k,x.checked]))});say('Controls updated.')}), link('Firebase usage and moderation console','https://console.firebase.google.com/project/gantum-e0a55/overview'),note('Account suspensions, deletion requests, private-content moderation and comprehensive statistics require review through the Firebase console by the project operator.'));
 for(const [source,title] of [['reports','Safety reports'],['oneFeedback','Feedback']]){
 const queue=card(title);const rows=asRows(await getDocs(query(collection(db,source),orderBy('createdAt','desc'),limit(50))));if(n!==generation)return;
 if(!rows.length)queue.append(note('Queue clear.'));
 for(const r of rows){const detail=el('div','one-stack');detail.append(note([r.text,r.reason,r.targetType,r.targetId,r.uid||r.reporterId].filter(Boolean).join(' · ')));
 if(r.targetType==='profile')detail.append(link('Open profile','member.html?uid='+encodeURIComponent(r.targetId)));
 detail.append(action('Mark reviewed',async()=>{if(confirm('Remove this review record?')){await deleteDoc(doc(db,source,r.id));detail.remove()}}));queue.append(detail)}
 }
}
async function route(){
 if(!user)return;if(generation>0)document.querySelectorAll('dialog.one-dialog[open]').forEach(d=>d.close());subs.forEach(stop=>stop());subs=[];const n=++generation;
 view=location.hash.slice(1);if(view==='spaces')view='rooms';if(!Object.hasOwn(titles,view)||view==='admin'&&!admin)view='pulse';
 $('hubTitle').textContent=titles[view];document.title=titles[view]+' · Gantum';root.replaceChildren();const nav=$('hubNav');nav.replaceChildren();
 for(const [k,t] of Object.entries(titles)){if(k==='admin'&&!admin)continue;const a=link(t,({messages:'chat.html',circle:'social.html',discover:'discover.html'})[k]||'#'+k);if(k===view)a.setAttribute('aria-current','page');nav.append(a)}
 const currentLink=nav.querySelector('[aria-current]');
 if(currentLink&&nav.scrollWidth>nav.clientWidth)nav.scrollLeft=currentLink.offsetLeft-nav.offsetLeft-10;
 const load=el('div','one-loading','Loading…');root.append(load);
 try{await ({pulse,rooms:spaces,capsules,memories,alerts,settings,messages:()=>location.assign('chat.html'),circle:()=>location.assign('social.html'),discover:()=>location.assign('discover.html'),calls:()=>recent('history',n),saved:()=>recent('saved',n),feedback,admin:dashboard})[view](n)}
 catch(e){if(n===generation)root.append(note(e.message||'Could not load this page.'),action('Retry',route))}finally{load.remove()}
}
addEventListener('hashchange',route);$('logout').onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{if(!u){location.replace('signin.html');return}user=u;
 try{const p=await ensureProfile(u);people.set(u.uid,p);avatar($('myAvatar'),p);$('accountName').textContent=label(p);$('logout').disabled=false;admin=await getDoc(doc(db,'sparkAdmin','main')).then(s=>s.data()?.uid===u.uid).catch(()=>false);await route()}catch{root.replaceChildren(note('Could not open your account.'),action('Retry',()=>location.reload()))}});


// Gantum 2.0 · all private reads below require a confirmed server response.
const day=86400000,choices=['Basketball','Study','Gaming','Movie night','Food','Campfire','Walk','Call'];
const expires=t=>(t?.toMillis?.()||0)+day;
const privateRows=async q=>asRows(await getDocsFromServer(q));
function tick(fn){fn();const id=setInterval(fn,1000);subs.push(()=>clearInterval(id))}
function watchLive(q,fn,lost){
 const n=generation;const stop=onSnapshot(q,{includeMetadataChanges:true},s=>{
  if(n===generation&&!s.metadata.hasPendingWrites&&!s.metadata.fromCache)fn(s)
 },()=>{if(n===generation)lost()});subs.push(stop);return stop
}
function small(t,fn){return action(t,fn,'one-button two-sub')}
function report(kind,id){
 return small('Report',()=>{
 const {body,dialog}=showDialog('Send a report'),reasons=['harassment','spam','privacy','inappropriate','other'];
 const reason=field(body,'Reason','select','privacy',reasons.map(x=>[x,x]));
 body.append(note('The site operator receives your ID and a reference to this item.'),action('Submit report',async()=>{
 await addDoc(collection(db,'reports'),{reporterId:user.uid,targetType:kind,targetId:id,reason:reason.value,createdAt:serverTimestamp()});
 dialog.close();say('Report sent.')}))})
}
function vbox(parent){const d=el('div','one-stack');parent.append(d);return d}
function lockText(input,max){input.maxLength=max;input.autocomplete='off';return input}
function requiredText(input){const t=input.value.trim();if(!t)throw Error('Add some text first.');return t}
function dateTime(input){const t=Date.parse(input.value);if(!Number.isFinite(t))throw Error('Choose a date and time.');return Timestamp.fromMillis(t)}
async function contactList(){
 const ids=(await privateRows(mine('contacts'))).map(d=>d.id);
 await profiles(ids);return ids.sort((a,b)=>identities(a).localeCompare(identities(b)))
}
function picker(body,ids,initial=[]){
 if(!ids.length)body.append(note('Add a contact first. They need to accept your request.'),link('Open Messages','chat.html'));
 const box=el('div','two-peers');body.append(box);
 const inputs=ids.map(id=>[id,field(box,identities(id)+(people.get(id)?.username?' · @'+people.get(id).username:''),'checkbox',initial.includes(id))]);
 return ()=>{const picked=inputs.filter(([,x])=>x.checked).map(([id])=>id);if(!picked.length||picked.length>12)throw Error('Choose 1 to 12 contacts.');return picked}
}
function keyOf(t){return Array.from(new TextEncoder().encode(t.normalize('NFKC').toLowerCase()),v=>v.toString(16).padStart(2,'0')).join('')}
async function pulse(n){
 const intro=card('Who’s up for it?');intro.classList.add('two-intro');
 intro.append(note('Pick an activity and choose friends. You only see a match if you both pick each other and the same activity within 24 hours.'));
 const chips=line();intro.append(chips);
 const section=card('Your picks'),rows=vbox(section);
 section.append(line(small('Refresh matches',()=>refresh()),link('Room invites','#rooms'),link('How Pulse works','pulse.html')));
 const ids=await contactList();if(n!==generation)return;
 if(!ids.length)intro.append(link('Add your first contact in Messages →','chat.html'));
 const choose=(t='',selected=[])=>{
  const {body,dialog}=showDialog('Set a Pulse'),name=lockText(field(body,'Activity','text',t),32);
  body.append(note('Choose up to 12 contacts. Only matching friends see your activity. Saving the same activity replaces your previous selection and restarts the clock.'));
  const picked=picker(body,ids,selected);
  body.append(note('Custom activities match when the words are the same. Capital letters don’t matter.'),action('Save Pulse',async()=>{
   const title=requiredText(name).replace(/\s+/g,' '),k=keyOf(title),peers=picked();
   if(k.length>220)throw Error('Try a shorter activity name.');
   const b=writeBatch(db);stamp(b,'pulse',k);b.set(us('v2Pulse',k),{title,peers,at:serverTimestamp()});b.set(us('v2Match',k),{at:serverTimestamp()});
   try{await b.commit()}catch(e){if(e.code==='permission-denied')throw Error('Wait a second before saving another pick. Check that the 2.0 rules are installed.');throw e}dialog.close();await refresh(k)
  }))
 };
 for(const t of [...choices,'Custom'])chips.append(small(t,()=>choose(t==='Custom'?'':t)));
 let pass=0,nearest=Infinity;
 async function refresh(ping=''){
  const i=++pass;
  const picks=await privateRows(query(mine('v2Pulse'),orderBy('at','desc'),limit(40)));
  const out=document.createDocumentFragment();let end=Infinity;
  if(!picks.length)out.append(note('Your first pick will appear here.'));
  if(picks.length===40)out.append(note('Showing your 40 latest picks. Removing one brings older picks into view.'));
  for(const p of picks){
   if(i!==pass||n!==generation)return;
   const d=vbox(out),live=expires(p.at)>Date.now();d.classList.add('two-row');
   d.append(el('h3','',p.title),note(live?'Until '+new Date(expires(p.at)).toLocaleString()+' · '+p.peers.length+' selected':'Expired'));
   if(live){
    end=Math.min(end,expires(p.at));
    const matched=[];
    await Promise.all(p.peers.filter(id=>ids.includes(id)).map(async id=>{
     try{
      const m=await getDocFromServer(doc(db,'users',id,'v2Match',p.id));
      if(!m.exists()||expires(m.data().at)<=Date.now())return;
      end=Math.min(end,expires(m.data().at));matched.push(id);
      if(p.id===ping)await setDoc(doc(db,'users',id,'v2Pings',user.uid),{at:serverTimestamp(),k:p.id}).catch(()=>{});
     }catch(e){if(e.code!=='permission-denied')throw e}
    }));
    if(matched.length)d.append(el('strong','two-match',matched.map(identities).join(', ')+' · matched'),action('Plan in a Room',()=>quickDialog(p.title,matched)));
    else d.append(note('No matches yet. No invites sent.'));
   }
   d.append(line(small(live?'Edit':'Pick again',()=>choose(p.title,p.peers)),small(live?'Stop':'Remove',async()=>{
    const b=writeBatch(db);b.delete(us('v2Pulse',p.id));b.delete(us('v2Match',p.id));await b.commit();await refresh()
   })))
  }
  if(n===generation&&i===pass){nearest=end;rows.replaceChildren(out)}
 }
 const safeRefresh=()=>refresh().catch(()=>rows.replaceChildren(note('Reconnect and refresh your picks.')));
 await refresh();if(n!==generation)return;
 let last=0;
 watchLive(query(mine('v2Pings'),orderBy('at','desc'),limit(1)),s=>{
  const t=s.docs[0]?.data().at?.toMillis();if(t&&t!==last&&Date.now()-t<60000)safeRefresh();last=t
 },()=>say('Use Refresh matches to check again.'));
 tick(()=>{if(Date.now()>=nearest){nearest=Infinity;rows.replaceChildren();safeRefresh()}});
 const focus=()=>{if(!document.hidden)safeRefresh()};document.addEventListener('visibilitychange',focus);subs.push(()=>document.removeEventListener('visibilitychange',focus))
}
let activeQuick='';
async function quickDialog(title='',matches){
 const n=generation,ids=matches||await contactList();if(n!==generation)return;
 const {body,dialog}=showDialog('New 24-hour Room');
 const name=lockText(field(body,'Room name','text',title),48),kind=field(body,'Type','select',title==='Study'?'Study':'Hangout',['Hangout','Study','Team','Trip','Project'].map(v=>[v,v]));
 body.append(note('Choose up to 12 friends. Everyone who joins can see the discussion, votes and names of contributors. Room access ends 24 hours after creation. Records may remain stored.'));
 const read=picker(body,ids,ids.length===1?ids:[]);
 body.append(note('Study Rooms include a shared focus timer. One new Room per minute.'),action('Create and invite',async()=>{
  const guests=read(),ref=doc(collection(db,'v2Rooms')),b=writeBatch(db),host=user.uid;
  const info={host,title:requiredText(name),kind:kind.value,at:serverTimestamp()};
  stamp(b,'quickRoom',ref.id);b.set(ref,{...info,closed:false,focus:null});
  b.set(doc(db,'v2Rosters',ref.id),{guests});b.set(us('v2Tickets',ref.id),{...info,state:'joined'});
  await b.commit();dialog.close();
  const ticket=(await getDocFromServer(us('v2Tickets',ref.id))).data();
  const sent=await Promise.allSettled(guests.map(id=>setDoc(doc(db,'users',id,'v2Tickets',ref.id),{...ticket,state:'waiting'})));
  const failed=guests.filter((id,i)=>sent[i].status==='rejected');
  if(n!==generation)return;activeQuick=ref.id;
  if(view==='rooms')route();else location.hash='rooms';
  say(failed.length?'Could not invite '+failed.map(identities).join(', ')+'. Check contact and invite settings.':'Invitations sent.')
 }))
}
function quickList(onlyInvites=false){
 const n=generation,c=card(onlyInvites?'24-hour invitations':'24-hour Rooms'),list=vbox(c);
 if(!onlyInvites)c.append(line(action('New 24-hour Room',()=>quickDialog()),link('Find friends on Pulse','#pulse')));
 let sequence=0,earliest=Infinity,previous=[];
 async function render(tickets){
  previous=tickets;const v=++sequence,live=tickets.filter(t=>t.state!=='left'&&expires(t.at)>Date.now()&&(!onlyInvites||t.state==='waiting'));
  earliest=Math.min(...live.map(t=>expires(t.at)));
  await profiles(live.map(t=>t.host));if(v!==sequence||n!==generation)return;
  list.replaceChildren();
  if(!live.length)list.append(note(onlyInvites?'No new invitations.':'Start a short plan, or use a lasting Room below.'));
  for(const t of live){
   const ref=us('v2Tickets',t.id),row=vbox(list);row.classList.add('two-row');
   row.append(el('strong','',t.title),note(t.kind+' · '+identities(t.host)+' · ends '+new Date(expires(t.at)).toLocaleString()));
   if(t.state==='waiting')row.append(line(action('Join',async()=>{await updateDoc(ref,{state:'joined'});activeQuick=t.id;if(onlyInvites)location.hash='rooms';else route()}),small('Decline',()=>updateDoc(ref,{state:'left'})),report('roomInvite',t.id)));
   else{
    row.append(action(activeQuick===t.id?'Collapse':'Open',()=>{activeQuick=activeQuick===t.id?'':t.id;route()}));
    if(t.host!==user.uid)row.append(small('Leave',async()=>{await updateDoc(ref,{state:'left'});activeQuick='';route()}));
   }
  }
  const expired=tickets.filter(t=>expires(t.at)<=Date.now());
  if(expired.length&&!onlyInvites)list.append(small('Clear expired entries',async()=>{const b=writeBatch(db);expired.forEach(t=>b.delete(us('v2Tickets',t.id)));await b.commit()}))
 }
 watchLive(query(mine('v2Tickets'),orderBy('at','desc'),limit(80)),s=>render(asRows(s)),()=>list.replaceChildren(note('Reconnect to see invitations.')));
 tick(()=>{if(Date.now()>=earliest)render(previous)});
 if(!onlyInvites&&activeQuick)quickRoom(activeQuick);
}
function quickRoom(id){
 const c=card('Opening Room…'),h=c.querySelector('h2'),ref=doc(db,'v2Rooms',id);
 let end=Infinity,stopNotes,stopRoom,drawn=false,focus,ended=false,clock;
 const lose=()=>{if(ended)return;ended=true;stopNotes?.();stopRoom?.();c.replaceChildren(note('This Room is closed or unavailable.'),small('Back to Rooms',()=>{activeQuick='';route()}),small('Dismiss entry',async()=>{await deleteDoc(us('v2Tickets',id));activeQuick='';route()}))};
 stopRoom=watchLive(ref,s=>{
  if(!s.exists())return lose();
  const t=s.data(),host=t.host===user.uid;end=expires(t.at);focus=t.focus;if(t.closed||end<=Date.now())return lose();
  if(drawn||ended)return;drawn=true;h.textContent=t.title;
  clock=note('');c.append(clock);
  if(t.kind==='Study'&&host)c.append(line(action('Start 25 minutes',()=>updateDoc(ref,{focus:serverTimestamp()})),small('Stop timer',()=>updateDoc(ref,{focus:null}))));
  const kind=field(c,'Post type','select','chat',[['chat','Message'],['task','Task'],['poll','Yes or no poll'],['date','Event']]);
  const msg=lockText(field(c,'Write in this Room'),600),date=field(c,'Event time · local','datetime-local');
  (kind.onchange=()=>date.parentElement.hidden=kind.value!=='date')();
  const notes=collection(ref,'notes');
  const send=action('Post',async()=>{
   const data={uid:user.uid,body:requiredText(msg),kind:kind.value,at:serverTimestamp()};
   if(data.kind==='task')data.done=false;if(data.kind==='poll')data.votes={};if(data.kind==='date')data.when=dateTime(date);
   const r=doc(notes),b=writeBatch(db);stamp(b,'quickNote',id+'~'+r.id);b.set(r,data);await b.commit();msg.value='';date.value=''
  });
  msg.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)send.click()};
  c.append(send,note('Latest 50 posts · votes visible to members'));
  const posts=vbox(c);let ver=0;
  stopNotes=watchLive(query(notes,orderBy('at','desc'),limit(50)),async snap=>{
   const i=++ver,items=asRows(snap);await profiles(items.map(x=>x.uid));
   if(i!==ver||ended||!posts.isConnected)return;
   posts.replaceChildren();
   for(const x of items){
    const row=vbox(posts),r=doc(notes,x.id);row.classList.add('two-row');
    row.append(note(identities(x.uid)+' · '+time(x.at)+' · '+x.kind),el('p','one-body',x.body));
    if(x.when)row.append(el('strong','',time(x.when)));
    if(x.kind==='task')row.append(small(x.done?'Reopen':'Complete',()=>updateDoc(r,{done:!x.done})));
    if(x.kind==='poll')row.append(line(...[true,false].map(y=>{
     const b=small((y?'Yes':'No')+' · '+Object.values(x.votes).filter(v=>v===y).length,()=>updateDoc(r,new FieldPath('votes',user.uid),y));
     b.setAttribute('aria-pressed',String(x.votes[user.uid]===y));return b
    })));
    if(x.uid!==user.uid)row.append(report('roomNote',id+'~'+x.id));
    if(host||x.uid===user.uid)row.append(small('Remove post',()=>deleteDoc(r)))
   }
  },lose);
  if(host)c.append(line(small('Manage invites',async()=>{
   const r=doc(db,'v2Rosters',id),ids=(await getDocFromServer(r)).data().guests;
   await profiles(ids);const {body}=showDialog('Invited friends');body.append(note('Removing someone revokes access.'));
   ids.forEach(u=>body.append(small('Remove '+identities(u),async b=>{await updateDoc(r,{guests:arrayRemove(u)});await deleteDoc(doc(db,'users',u,'v2Tickets',id)).catch(()=>{});b.remove()})))
  }),small('Close Room',async()=>{if(confirm('End access for everyone now?')){const roster=await getDocFromServer(doc(db,'v2Rosters',id));await updateDoc(ref,{closed:true});await Promise.allSettled([user.uid,...(roster.data()?.guests||[])].map(uid=>deleteDoc(doc(db,'users',uid,'v2Tickets',id))));activeQuick='';route()}})))
 },lose);
 tick(()=>{
  if(ended)return;if(Date.now()>=end)return lose();if(!clock)return;
  const secs=Math.ceil(((focus?.toMillis?.()||0)+1500000-Date.now())/1000);
  clock.textContent=Math.ceil((end-Date.now())/60000)+' min left'+(focus?secs>0?' · Focus '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0'):' · Focus complete':'')
 })
}
async function chooseRoom(n,title,explanation,load){
 const c=card(title);c.append(note(explanation),link('Manage lasting Rooms','#rooms'));
 const rooms=await privateRows(query(collection(db,'oneSpaces'),where('participants','array-contains',user.uid)));
 if(n!==generation)return;
 if(!rooms.length){c.append(note('Create or join a lasting Room to get started.'));return}
 const pick=field(c,'Lasting Room','select',rooms.find(r=>r.id===selected)?.id||rooms[0].id,rooms.map(r=>[r.id,r.name]));
 const area=vbox(root);
 const draw=async()=>{
  const r=rooms.find(x=>x.id===pick.value);selected=r.id;area.replaceChildren();const target=vbox(area);
  try{await profiles(r.participants);if(target.isConnected)await load(r,target,draw)}catch{target.replaceChildren(note('Could not open this Room. Check membership and connection.'),small('Retry',draw))}
 };
 pick.onchange=draw;await draw()
}
function capsules(n){
 return chooseRoom(n,'Send something to later','Choose a date. Each member can seal one note and an optional photo. Only people on the original list who still belong to the Room can open it.',async(r,area,reload)=>{
 const caps=collection(db,'oneSpaces',r.id,'v2Capsules');
 const top=card('Time capsules',area);
 top.append(note('Everyone in the original audience can see the title and date. Firestore controls opening time. Project administrators can access stored data. Avoid sensitive material.'),line(action('New capsule',()=>{
  const {body,dialog}=showDialog('New capsule'),title=lockText(field(body,'Title'),60),when=field(body,'Open on · local time','datetime-local');
  body.append(note('For '+r.participants.map(identities).join(', ')+'. Choose a future time within 10 years. One capsule per minute.'),action('Create capsule',async()=>{
   const opens=dateTime(when);if(opens.toMillis()<=Date.now()||opens.toMillis()-Date.now()>3653*day)throw Error('Choose a time in the next 10 years.');
   const ref=doc(caps),b=writeBatch(db);stamp(b,'capsule',r.id+'~'+ref.id);
   b.set(ref,{at:serverTimestamp(),opens,title:requiredText(title),author:user.uid,audience:r.participants,cancelled:false});await b.commit();dialog.close();await reload()
  }))
 }),small('Refresh',reload)));
 const data=(await privateRows(query(caps,where('audience','array-contains',user.uid)))).filter(d=>!d.cancelled).sort((a,b)=>a.opens.toMillis()-b.opens.toMillis());
 if(!data.length)top.append(note('No capsules yet in this Room.'));
 for(const x of data){
  const c=card(x.title,area),ref=doc(caps,x.id),letters=collection(ref,'letters'),mine=doc(letters,user.uid),sealed=x.opens.toMillis()>Date.now();
  c.append(note((sealed?'Sealed until ':'Opened ')+time(x.opens)+' · '+identities(x.author)));
  if(sealed)c.append(action('Write or replace my note',()=>{
   const {body,dialog}=showDialog(x.title),msg=lockText(field(body,'Your note','textarea'),1200),file=field(body,'Optional photo · JPEG, PNG or WebP','file');file.accept='image/jpeg,image/png,image/webp';
   body.append(note('This replaces your previous contribution. You cannot read it back before the opening time.'),action('Seal note',async()=>{
    const d={at:serverTimestamp(),body:requiredText(msg)};if(file.files[0])d.photo=(await privateUpload(file.files[0])).photo;
    const b=writeBatch(db);stamp(b,'letter',r.id+'~'+x.id);b.set(mine,d);await b.commit();dialog.close();say('Note sealed.')
   }))
  }));
  else c.append(action('Open capsule',async b=>{
   const entries=await privateRows(letters);await profiles(entries.map(e=>e.id));b.remove();
   if(!entries.length)c.append(note('No notes inside.'));
   for(const e of entries){
    const entry=vbox(c);entry.append(el('strong','',identities(e.id)),el('p','one-body',e.body));
    if(e.photo)photoView(entry,e.photo);
    if(e.id!==user.uid)entry.append(report('capsuleLetter',r.id+'~'+x.id+'~'+e.id));
    if(r.createdBy===user.uid&&e.id!==user.uid)entry.append(small('Remove contribution',async()=>{await deleteDoc(doc(letters,e.id));entry.remove()}))
   }
  }));
  const tools=line(small('Delete my note',async()=>{if(confirm('Remove your note and photo?')){await deleteDoc(mine);await reload()}}));
  if([x.author,r.createdBy].includes(user.uid))tools.append(small('Cancel capsule',async()=>{if(confirm('Close access for everyone? Stored contributions will remain.')){await updateDoc(ref,{cancelled:true});await reload()}}));
  c.append(tools)
 }
 })
}
function memories(n){
 const info=card('Your highlights');info.append(note('Choose a month and collect moments on this device. Nothing is posted or shared.'),link('View saved messages','#saved'));
 const month=field(info,'Month','month'),today=new Date();month.value=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
 const saved=field(info,'Include messages you saved that month','checkbox',false);
 return chooseRoom(n,'Build a recap','Pick from Room posts, photos, plans and completed tasks. Downloads include selected text only. Keep them private.',async(r,area)=>{
  const c=card(r.name,area),out=vbox(area);
  const clear=()=>out.replaceChildren();month.onchange=saved.onchange=clear;
  c.append(action('Show my month',async()=>{
   clear();const tag=month.value;if(!/^\d{4}-\d\d$/.test(tag))throw Error('Choose a month.');
   const from=new Date(tag+'-01T00:00:00'),to=new Date(from);to.setMonth(to.getMonth()+1);
   const subset=(ref,by,max)=>privateRows(query(ref,where(by,'>=',Timestamp.fromDate(from)),where(by,'<',Timestamp.fromDate(to)),orderBy(by,'desc'),limit(max)));
   const items=await subset(collection(db,'oneSpaces',r.id,'items'),'createdAt',100);
   const extras=saved.checked?await subset(mine('saved'),'at',20):[];
   for(const x of extras){
    const snap=await getDocFromServer(doc(db,'conversations',x.room,'messages',x.message)).catch(()=>null);
    if(snap?.data()?.text)items.push({text:snap.data().text,kind:'Saved message',createdAt:x.at})
   }
   if(tag!==month.value||(!saved.checked&&extras.length)||!out.isConnected)return;
   const summary=card(tag,out);summary.append(note(items.length+' moments · '+items.filter(x=>x.done).length+' tasks completed · '+items.filter(x=>x.photo).length+' photos. Up to 100 Room posts and 20 saved messages.'));
   const selected=[];
   if(items.length)summary.append(action('Download selection',()=>{
    const lines=selected.filter(x=>x.check.checked).map(x=>x.text);if(!lines.length)throw Error('Choose at least one moment.');
    const a=el('a');a.download='Gantum-'+tag+'.txt';a.href=URL.createObjectURL(new Blob([[r.name,tag,...lines].join('\n\n')],{type:'text/plain'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
   }));
   for(const x of items.sort((a,b)=>b.createdAt.toMillis()-a.createdAt.toMillis())){
    const entry=card('',out),name=(sections[x.kind]||x.kind)+' · '+time(x.createdAt),check=field(entry,name,'checkbox');
    entry.append(el('p','one-body',x.text));if(x.photo)photoView(entry,x.photo);selected.push({check,text:name+'\n'+x.text})
   }
  }))
 })
}
