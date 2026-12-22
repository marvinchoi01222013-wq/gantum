import {auth,db,onAuthStateChanged,ensureProfile,avatar,label,readProfile} from './account.js';
import {sendEmailVerification,sendPasswordResetEmail,updatePassword,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {doc,collection,query,where,orderBy,limit,getDoc,getDocs,setDoc,deleteDoc,updateDoc,onSnapshot,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {watchActivity,markSeen} from './spark-alerts.js';
import {api,action,el,defaults,privateView,privateUpload,photoView,say,showDialog} from './one.js';
const $=id=>document.getElementById(id),root=$('hubContent'),titles={spaces:'Spaces',alerts:'Notifications',calls:'Call history',saved:'Saved messages',settings:'Settings',feedback:'Help & feedback',admin:'Control center'};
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
 const privacy=card('Who can reach you?'),controls={};
 privacy.append(note('Direct messages require mutual contacts. Turning them off pauses sending and receiving. Existing groups are unchanged.'));
 for(const [k,title] of Object.entries({messagesAllowed:'Direct messages from contacts',requests:'New contact requests',invites:'Group and Space invitations from contacts',typing:'Show when I’m typing',receipts:'Share read receipts'}))controls[k]=field(privacy,title,'checkbox',p[k]);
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
 for(const r of rows){const c=card(r.name,parent);c.append(note(r.kind+' · from @'+(people.get(r.from)?.username||'member')),line(...[true,false].map(accept=>action(accept?'Accept':'Decline',async()=>{if(working)return;working=true;try{await api('answer',{id:r.id,accept});latest=latest.filter(x=>x.id!==r.id)}finally{working=false;await draw()}}))))}
 }
 listen(query(collection(db,'oneInvites'),where('to','==',user.uid),where('status','==','pending')),s=>{latest=asRows(s);void draw()},true)
}
function alerts(){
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
 const bar=card('Your Spaces'),pick=el('div','one-line'),panel=el('div','one-stack');
 bar.append(pick,action('New Space',()=>{const {body,dialog}=showDialog('Create a Space'),name=field(body,'Space name');name.maxLength=60;body.append(note('Invitation only · up to 20 people. New members can see the history.'),action('Create',async()=>{const result=await api('space',{name:name.value});dialog.close();selected=result.id;tab='chat';route()}))}));
 root.append(panel);let itemsStop=null;subs.push(()=>itemsStop?.());
 listen(query(collection(db,'oneSpaces'),where('participants','array-contains',user.uid)),async s=>{
 const spaces=asRows(s);room=spaces.find(d=>d.id===selected)||spaces[0];selected=room?.id||'';
 pick.replaceChildren();for(const r of spaces){const b=action(r.name,()=>{selected=r.id;tab='chat';route()});b.setAttribute('aria-pressed',String(selected===r.id));pick.append(b)}
 if(!room){itemsStop?.();delete panel.dataset.room;panel.replaceChildren(note('Create an invitation-only Space or check Requests in Notifications.'));return}
 const current=room;await profiles(room.participants);if(current!==room||!panel.isConnected)return;
 const draw=()=>{
 itemsStop?.();panel.replaceChildren();const tabs=el('div','one-line');for(const [k,v] of Object.entries(sections)){const b=action(v,()=>{tab=k;draw()});b.setAttribute('aria-pressed',String(tab===k));tabs.append(b)}
 const c=card(room.name,panel);c.append(note(room.participants.length+' of 20 members · Invitation only'),tabs);
 const owner=room.createdBy===user.uid,mod=owner||room.mods.includes(user.uid);
 const run=(op,d={})=>api(op,{room:current.id,...d});
 if(tab==='members'){
 if(owner){const input=field(c,'Invite a mutual contact by @username');c.append(action('Send invitation',async()=>{const p=await getDoc(doc(db,'usernames',input.value.trim().toLowerCase().replace(/^@/,'')));if(!p.exists())throw Error('Check the username.');await run('invite',{target:p.data().uid});input.value='';say('Invitation sent.')}))}
 for(const uid of room.participants){const isMod=room.mods.includes(uid),row=line(note(identities(uid)+' · '+(uid===room.createdBy?'Owner':isMod?'Organiser':'Member')));
 if(owner&&uid!==user.uid)row.append(action(isMod?'Make member':'Make organiser',()=>run('role',{target:uid,promote:!isMod})),action('Remove',()=>{if(confirm('Remove this member?'))return run('remove',{target:uid})}));c.append(row)}
 if(!owner)c.append(action('Leave Space',()=>{if(confirm('Leave this Space?'))return run('leave')}));return}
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
 try{await run('post',d)}catch(e){if(e.code==='permission-denied')throw Error('Check access and wait one second between Space posts.');throw e}if(text.value.trim()===d.text)text.value='';if(extra&&kind!=='tasks')extra.value=''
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
 },()=>list.replaceChildren(note('Could not load entries. Check access and the Space index.')))
 };if(panel.dataset.room!==room.id||panel.dataset.members!==JSON.stringify([room.participants,room.mods])){panel.dataset.room=room.id;panel.dataset.members=JSON.stringify([room.participants,room.mods]);draw()}
 })
}
function feedback(){const c=card('Contact the Gantum team');c.append(link('Help Center','help.html'),link('Safety and reporting','safety.html'),note('Only administrators can read your feedback. Leave out passwords, personal details and private conversations.'));const t=field(c,'Describe a problem or suggest a change','textarea');t.maxLength=600;c.append(action('Send feedback',async()=>{await api('feedback',{page:'hub',text:t.value});t.value='';say('Feedback sent.')}))}
async function dashboard(n){
 const flags=(await getDoc(doc(db,'oneConfig','main'))).data()||{};if(n!==generation)return;
 const c=card('Maintenance'),announcement=field(c,'Announcement · leave blank to clear','textarea',flags.announcement||'');announcement.maxLength=280;
 const fields={};for(const [k,t] of Object.entries({spacePosts:'Space posting',discoverPosts:'Discover publishing',calls:'New calls'}))fields[k]=field(c,t,'checkbox',flags[k]!==false);
 c.append(action('Save site controls',async()=>{await api('flags',{announcement:announcement.value,...Object.fromEntries(Object.entries(fields).map(([k,x])=>[k,x.checked]))});say('Controls updated.')}), link('Firebase usage and moderation console','https://console.firebase.google.com/project/gantum-e0a55/overview'),link('Clip review · creator only','clips.html'),note('Account suspensions, deletion requests, private-content moderation and comprehensive statistics require review through the Firebase console by the project operator.'));
 for(const [source,title] of [['reports','Safety reports'],['oneFeedback','Feedback']]){
 const queue=card(title);const rows=asRows(await getDocs(query(collection(db,source),orderBy('createdAt','desc'),limit(50))));if(n!==generation)return;
 if(!rows.length)queue.append(note('Queue clear.'));
 for(const r of rows){const detail=el('div','one-stack');detail.append(note([r.text,r.reason,r.targetType,r.targetId,r.uid||r.reporterId].filter(Boolean).join(' · ')));
 if(r.targetType==='profile')detail.append(link('Open profile','member.html?uid='+encodeURIComponent(r.targetId)));
 detail.append(action('Mark reviewed',async()=>{if(confirm('Remove this review record?')){await deleteDoc(doc(db,source,r.id));detail.remove()}}));queue.append(detail)}
 }
}
async function route(){
 if(!user)return;subs.forEach(stop=>stop());subs=[];const n=++generation;
 view=location.hash.slice(1);if(!Object.hasOwn(titles,view)||view==='admin'&&!admin)view='spaces';
 $('hubTitle').textContent=titles[view];document.title=titles[view]+' · Gantum';root.replaceChildren();const nav=$('hubNav');nav.replaceChildren();
 for(const [k,t] of Object.entries(titles)){if(k==='admin'&&!admin)continue;const a=link(t,'#'+k);if(k===view)a.setAttribute('aria-current','page');nav.append(a)}
 const currentLink=nav.querySelector('[aria-current]');
 if(currentLink&&nav.scrollWidth>nav.clientWidth)nav.scrollLeft=currentLink.offsetLeft-nav.offsetLeft-10;
 const load=el('div','one-loading','Loading…');root.append(load);
 try{await ({spaces,alerts,settings,calls:()=>recent('history',n),saved:()=>recent('saved',n),feedback,admin:dashboard})[view](n)}
 catch(e){if(n===generation)root.append(note(e.message||'Could not load this page.'),action('Retry',route))}finally{load.remove()}
}
addEventListener('hashchange',route);$('logout').onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{if(!u){location.replace('signin.html');return}user=u;
 try{const p=await ensureProfile(u);people.set(u.uid,p);avatar($('myAvatar'),p);$('accountName').textContent=label(p);$('logout').disabled=false;admin=await getDoc(doc(db,'sparkAdmin','main')).then(s=>s.data()?.uid===u.uid).catch(()=>false);await route()}catch{root.replaceChildren(note('Could not open your account.'),action('Retry',()=>location.reload()))}});
