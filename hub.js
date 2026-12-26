import {firstStep} from './start3.js?v=301';
import {planChanged,availableAudience,visibleWindows,planTimeLabel} from './plan-model.js?v=301';
import {auth,db,onAuthStateChanged,ensureProfile,avatar,label,readProfile} from './account.js?v=301';
import {sendEmailVerification,sendPasswordResetEmail,updatePassword,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {doc,collection,query,where,orderBy,limit,runTransaction,deleteField,getDoc,getDocs,getDocFromServer,getDocsFromServer,addDoc,FieldPath,Timestamp,arrayRemove,setDoc,deleteDoc,updateDoc,onSnapshot,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {watchActivity,markSeen} from './spark-alerts.js?v=301';
import {api,action,stamp,el,defaults,privateView,privateUpload,photoView,say,showDialog} from './one.js?v=301';
const $=id=>document.getElementById(id),root=$('hubContent'),titles={pulse:'Pulse',rooms:'Rooms',messages:'Messages',capsules:'Capsules',memories:'Memories',circle:'Circle',discover:'Discover',alerts:'Notifications',calls:'Call history',saved:'Saved messages',settings:'Settings',search:'Search',feedback:'Help & feedback',admin:'Control center'};
const us=(...x)=>doc(db,'users',user.uid,...x),mine=k=>collection(db,'users',user.uid,k);
let user,initializing=true,admin=false,view,subs=[],generation=0,selected='',tab='chat',room,people=new Map();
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
 notifications.append(action('Save privacy & notifications',save));
 const security=card('Sessions & data');security.append(note('Spark can export selected account records. Full account closure and remote session revocation require an administrator.'),action('Download selected data',async()=>download(await api('export'))),action('Sign out on this device',()=>signOut(auth)),link('Request account deletion in Help & feedback','#feedback'));
 closureControl(security);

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
 if(n!==generation)return;list.replaceChildren();if(!rows.length)list.append(line(glyph('bell'),note('You’re all caught up.')));
 for(const a of rows){const url=a.space?'hub.html#rooms/'+encodeURIComponent(a.space):a.room?'chat.html?room='+encodeURIComponent(a.room):a.kind==='calls'?'hub.html#calls':a.peer?'member.html?uid='+encodeURIComponent(a.peer):'discover.html';
 const row=line(link(a.text,url),note(time(a.at)));row.classList.add(a.read?'gRead':'gUnread');list.append(row)}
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
 else{const item=el('p','','Loading…');c.append(item);watchLive(doc(db,'conversations',d.room,'messages',d.message),x=>{item.textContent=x.exists()?x.data().text||x.data().attachmentName:'Message removed.'},()=>item.textContent='Message unavailable.');c.append(link('Open conversation','chat.html?room='+encodeURIComponent(d.room)+'&message='+encodeURIComponent(d.message)))}
 if(!calls)c.append(action('Remove',async()=>{await deleteDoc(us(kind,d.id));c.remove()}))}
}
const sections={chat:'Stream',calendar:'Plans',polls:'Polls',tasks:'Tasks',someday:'Someday',gallery:'Albums',members:'Members',announcements:'Announcements',files:'Files'}
function spaces(){
 if(!path[1]){
  const c=card('My Rooms'),list=vbox(c)
  c.append(action('New Room',()=>{
   const {body,dialog}=showDialog('Create a Room'),name=lockText(field(body,'Room name'),60)
   body.append(note('Invite up to 19 people. New members see posts shared after they join.'),action('Create',async()=>{
    const result=await api('space',{name:requiredText(name)});dialog.close();location.hash='#rooms/'+result.id
   }))
  }),link('See invitations','#alerts'))
  watchLive(query(collection(db,'oneSpaces'),where('participants','array-contains',user.uid)),s=>{
   list.replaceChildren();for(const r of asRows(s))list.append(line(link(r.name,groupPath(r)),small('Room options',()=>roomOptions(r))))
   if(!s.size)list.append(note('Create a Room to keep plans, polls and memories together.'))
  },()=>list.replaceChildren(note('Could not load your Rooms.'),small('Retry',route)))
  quickList();return
 }
 const id=path[1],kind=Object.hasOwn(sections,path[2])?path[2]:'chat'
 const area=vbox(root);area.append(note('Opening Room…'))
 const n=generation
 let ready=false,closed=false,signature=''
 watchLive(doc(db,'oneSpaces',id),async snap=>{
  if(!snap.exists())return unavailable()
  const nextSignature=JSON.stringify([snap.data().name,snap.data().participants,snap.data().mods,snap.data().joinedAt]);if(ready){if(signature!==nextSignature)route();return}
  ready=true;signature=nextSignature
  const r={...snap.data(),id};await profiles(r.participants)
  if(closed||!area.isConnected||n!==generation)return
  selected=flowId=id;room=r
  const title=$('hubTitle');title.replaceChildren(roomArt(r.name),el('span','',r.name))
  if(r.createdBy===user.uid&&kind!=='members')title.append(link('Invite',groupPath(r,'members')))
  title.append(small('Room options',()=>roomOptions(r)))
  area.replaceChildren()
  navTabs(area,sections,kind,'#rooms/'+id+'/')
  if(kind==='members')members(r,area)
  else roomPanel(r,area,kind)
  sidePanel(r)
 },unavailable)
 function unavailable(){closed=true;area.replaceChildren(note('This Room is unavailable.'),link('My Rooms','#rooms'));$('hubTitle').textContent='Rooms';$('context').replaceChildren();document.body.dataset.context='no'}
}
function members(room,panel){
 const c=card('People in this Room',panel),owner=room.createdBy===user.uid,run=(op,d={})=>api(op,{room:room.id,...d})
 const current=room
 if(owner){const input=field(c,'Invite a mutual contact by @username');c.append(action('Send invitation',async()=>{const p=await getDoc(doc(db,'usernames',input.value.trim().toLowerCase().replace(/^@/,'')));if(!p.exists())throw Error('Check the username.');await run('invite',{target:p.data().uid});input.value='';say('Invitation sent.')}))}
 for(const uid of room.participants){const isMod=room.mods.includes(uid),row=line(note(identities(uid)+' · '+(uid===room.createdBy?'Owner':isMod?'Organiser':'Member')));
 if(owner&&uid!==user.uid)row.append(action(isMod?'Make member':'Make organiser',()=>run('role',{target:uid,promote:!isMod})),action('Remove',()=>{if(confirm('Remove this member?'))return run('remove',{target:uid})}));c.append(row)}
 if(!owner)c.append(action('Leave Room',()=>{if(confirm('Leave this Room?'))return run('leave')}));return
}
function roomPanel(r,panel,kind,agenda=false){
 const stream=kind==='chat',owner=r.createdBy===user.uid,mod=owner||r.mods.includes(user.uid)
 const run=(op,d={})=>api(op,{room:r.id,...d})
 const list=el('div','gList'),items=collection(db,'oneSpaces',r.id,'items')
 if(stream){list.classList.add('gThread');list.role='log';list.setAttribute('aria-label','Room stream')}
 if(!stream&&!agenda){
  const tools=line(el('h2','',sections[kind]))
  if(kind!=='announcements'||mod)tools.append(action('Add '+({calendar:'plan',polls:'poll',someday:'idea',tasks:'task',gallery:'photo',files:'file',announcements:'announcement'})[kind],()=>compose(kind)))
  panel.append(tools)
 }
 function compose(kind){
  if(kind==='calendar')return planIn(r)
  const {body:c,dialog}=showDialog(sections[kind]),room=r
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
 try{await run('post',d)}catch(e){if(e.code==='permission-denied')throw Error('Check access and wait one second between Room posts.');throw e}dialog.close();say('Shared in '+r.name)
 });c.append(submit)
 }
 if(stream||kind==='calendar')followSharedPlans(r,panel,{compact:stream});
 panel.append(list)
 if(stream){
  const bar=el('div','gComposer'),input=el('textarea'),add=action('+',()=>{
   const {body,dialog}=showDialog('Share in '+r.name)
   for(const k of ['calendar','polls','tasks','someday','gallery'])body.append(small(sections[k],()=>{dialog.close();compose(k)}))
  })
  input.placeholder='Message '+r.name+'…';input.rows=1;input.maxLength=1000;input.setAttribute('aria-label','Room message')
  let suggestion=Number(new URLSearchParams(location.hash.split('?')[1]).get('at'))
  if(suggestion>Date.now()&&suggestion<+midnight(new Date(),36))input.value='How about '+dayName(suggestion)+' at '+hour(suggestion)+' '+Intl.DateTimeFormat().resolvedOptions().timeZone+'?'
  add.setAttribute('aria-label','Add to stream')
  const send=action('',async()=>{
   const text=requiredText(input)
   await run('post',{kind:'chat',text})
   if(input.value.trim()===text){input.value='';input.style.height='';if(suggestion)history.replaceState(null,'',location.hash.split('?')[0])}
   list.scrollTop=list.scrollHeight
  })
  send.append(glyph('send'));send.setAttribute('aria-label','Send message')
  input.oninput=()=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight,140)+'px'}
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send.click()}}
  bar.append(add,input,send);panel.append(bar)
 }
 let first=true
 const q=stream?query(items,roomHistory(r),orderBy('createdAt','desc'),limit(60)):query(items,where('kind','==',kind),roomHistory(r),orderBy('createdAt','desc'),limit(60))
 watchLive(q,snap=>{
  const y=list.scrollTop,follow=first||list.scrollHeight-y-list.clientHeight<80
  first=false;list.replaceChildren()
  let rows=asRows(snap)
  if(stream)rows.reverse()
  if(kind==='calendar'){
   rows.sort((a,b)=>a.when-b.when)
   if(agenda)rows=rows.filter(x=>x.when>Date.now()&&(view!=='today'||x.when<+midnight(new Date(),1)))
   else rows=rows.filter(x=>x.when>Date.now()).concat(rows.filter(x=>x.when<=Date.now()).reverse())
  }
  if(!rows.length&&kind==='gallery')list.append(glyph('images',30));if(!rows.length)list.append(note(stream?'Start the conversation.':agenda?'No upcoming plans in the latest 60 events.':'Nothing here yet.'))
  if(snap.size===60)list.append(note('Showing entries from the latest 60.'))
  let prev=''
  for(const item of rows){
   const own=item.uid===user.uid,chat=item.kind==='chat',d=item.createdAt.toMillis(),day=dayName(d)
   if(stream&&prev!==day){list.append(el('div','gDivider',day));prev=day}
   const entry=el('div',chat?'gMessage'+(own?' gOwn':''):'gEvent')
   const head=line(face(item.uid),el('strong','',identities(item.uid)),note(hour(d)+(chat?'':' · '+sections[item.kind])))
   if(!chat)head.prepend(glyph(({calendar:'calendar-days',tasks:'list-checks',polls:'vote',gallery:'images',someday:'bookmark',announcements:'bell',files:'files'})[item.kind]||'hash',17))
   if(!stream)head.append(note(day))
   if(mod||own){
    const remove=small('×',()=>{if(confirm('Remove this entry for everyone?'))return run('removeItem',{id:item.id})})
    remove.setAttribute('aria-label','Remove entry');head.append(remove)
   }
   entry.append(head,el('p','one-body',item.text));list.append(entry)
   if(item.when)entry.append(el('strong','',new Date(item.when).toLocaleString()))
   if(item.photo)photoView(entry,item.photo)
   if(item.file)privateView(entry,item.file,item.kind==='gallery'?'Photo':'File')
   if(['calendar','gallery','someday'].includes(item.kind))responseBlock(entry,r,item)
   if(item.options){
    const votes=Object.values(item.votes)
    item.options.forEach((opt,i)=>{
     const total=votes.filter(v=>v===i).length,b=action(opt,()=>run('vote',{id:item.id,choice:i}),'gVote')
     b.append(el('strong','',total));b.style.setProperty('--pct',100*total/(votes.length||1)+'%');b.setAttribute('aria-pressed',String(item.votes[user.uid]===i));entry.append(b)
    })
    entry.append(note(votes.length+' votes · choose one'))
   }
   if(item.assignee){entry.classList.toggle('gDone',!!item.done);entry.append(note(identities(item.assignee)+(item.done?' · Done':' · Open')));if(mod||[item.assignee,item.uid].includes(user.uid))entry.append(small(item.done?'Reopen':'Complete',()=>run('complete',{id:item.id})))}
  }
  if(stream)list.scrollTop=follow?list.scrollHeight:y
 },()=>list.replaceChildren(note('Could not load these entries. Check access, connection and the Room index.'),small('Retry',route)))
}
function sidePanel(r){
 const ctx=$('context')
 ctx.replaceChildren()
 const c=card('Next up',ctx),box=vbox(c),area=vbox(ctx);c.classList.add('gNext')
 c.append(link(r.name,groupPath(r)))
 followSharedPlans(r,c,{compact:true});
 const q=query(collection(db,'oneSpaces',r.id,'items'),where('kind','==','calendar'),roomHistory(r),orderBy('createdAt','desc'),limit(60))
 watchLive(q,s=>{
  const event=asRows(s).filter(x=>x.when>Date.now()).sort((a,b)=>a.when-b.when)[0]
  box.replaceChildren()
  if(event){
   let ids=r.participants.filter(u=>event.responses?.[u]===1)
   box.append(link(event.text,groupPath(r,'calendar')),note(dayName(event.when)+' · '+hour(event.when)),line(faces(ids),note(ids.length+' going')))
  }else box.replaceChildren()
 },()=>box.replaceChildren(note('Check Room access.')))
 syncGrid(r,area,true)
}
async function homeContext(n){
 const rooms=await privateRows(query(collection(db,'oneSpaces'),where('participants','array-contains',user.uid)))
 if(n!==generation)return
 const r=rooms.find(v=>v.id===flowId)||rooms[0]
 if(!r){$('context').replaceChildren();const c=card('Plan together',$('context'));c.append(note('Create a lasting Room to compare free time with friends.'),link('My Rooms','#rooms'));return}
 flowId=r.id;await profiles(r.participants)
 if(n!==generation)return
 sidePanel(r)
 if(rooms.length>1){const selector=el('div','gTools');$('context').prepend(selector);roomPick(selector,rooms,r)}
 watchLive(doc(db,'oneSpaces',r.id),s=>{if(!s.exists()||s.data().participants.join()!==r.participants.join())route()},()=>{$('context').replaceChildren()})
}
function feedback(){const c=card('Contact the Gantum team');c.append(link('Help Center','help.html'),link('Safety and reporting','safety.html'),small('Show first-use guide again',()=>{try{localStorage.removeItem('gantum.first.'+user.uid)}catch{}location.hash='#pulse'}),note('Only administrators can read your feedback. Leave out passwords, personal details and private conversations.'));const t=field(c,'Describe a problem or suggest a change','textarea');t.maxLength=600;c.append(action('Send feedback',async()=>{await api('feedback',{page:'hub',text:t.value});t.value='';say('Feedback sent.')}))}
async function dashboard(n){
 const flags=(await getDoc(doc(db,'oneConfig','main'))).data()||{};if(n!==generation)return;
 const c=card('Maintenance'),announcement=field(c,'Announcement · leave blank to clear','textarea',flags.announcement||'');announcement.maxLength=280;
 const fields={};for(const [k,t] of Object.entries({spacePosts:'Room posting',discoverPosts:'Discover publishing',calls:'New calls'}))fields[k]=field(c,t,'checkbox',flags[k]!==false);
 c.append(action('Save site controls',async()=>{await api('flags',{announcement:announcement.value,...Object.fromEntries(Object.entries(fields).map(([k,x])=>[k,x.checked]))});say('Controls updated.')}), link('Firebase usage and moderation console','https://console.firebase.google.com/project/gantum-e0a55/overview'),note('Account suspensions, deletion requests, private-content moderation and comprehensive statistics require review through the Firebase console by the project operator.'));
 const closures=card('Account closure requests');watchLive(query(collection(db,'closureRequests3'),orderBy('at','asc'),limit(50)),s=>{closures.replaceChildren(el('h2','','Account closure requests'));for(const d of s.docs)closures.append(note('Account '+d.id+' · '+time(d.data().at)));if(!s.size)closures.append(note('No pending requests.'));closures.append(note('Review in Firebase with a trusted administrator. Do not mark complete until retained data and account access have been addressed.'))},()=>closures.append(note('Could not check requests.')));
 for(const [source,title] of [['reports','Safety reports'],['oneFeedback','Feedback']]){
 const queue=card(title);const rows=asRows(await getDocs(query(collection(db,source),orderBy('createdAt','desc'),limit(50))));if(n!==generation)return;
 if(!rows.length)queue.append(note('Queue clear.'));
 for(const r of rows){const detail=el('div','one-stack');detail.append(note([r.text,r.reason,r.targetType,r.targetId,r.uid||r.reporterId].filter(Boolean).join(' · ')));
 if(r.targetType==='profile')detail.append(link('Open profile','member.html?uid='+encodeURIComponent(r.targetId)));
 detail.append(action('Mark reviewed',async()=>{if(confirm('Remove this review record?')){await deleteDoc(doc(db,source,r.id));detail.remove()}}));queue.append(detail)}
 }
}
async function route(){
 if(!user||initializing)return;if(generation>0)document.querySelectorAll('dialog.one-dialog[open]').forEach(d=>d.close());subs.forEach(stop=>stop());subs=[];const n=++generation;
 path=location.hash.slice(1).split('?')[0].split('/');view=path[0];
 if(path[1]&&!/^[A-Za-z0-9]{20}$/.test(path[1]))path=[]
 if(view==='spaces')view='rooms';if(!Object.hasOwn(titles,view)||view==='admin'&&!admin)view='pulse';
 const hasContext=['pulse','matches'].includes(view)||(view==='rooms'&&!!path[1]);
 const context=$('context');context.replaceChildren();document.body.dataset.context=hasContext?'yes':'no';document.body.dataset.screen=view;
 if(hasContext){const status=card('',context);status.classList.add('gContextLoading');status.role='status';status.append(note('Checking Room details…'))}
 document.querySelector('.one-layout main').scrollTop=0;if(admin)document.body.dataset.admin='yes';
 $('hubTitle').textContent=titles[view];document.title=titles[view]+' · Gantum';root.replaceChildren();const nav=$('hubNav');nav.replaceChildren();
 if(Object.hasOwn(pulseTabs,view)){
 $('hubTitle').textContent='Pulse';navTabs(root,pulseTabs,view)
 if(['pulse','matches'].includes(view))homeContext(n).catch(()=>{if(n===generation){context.replaceChildren();card('Room details',context).append(note('Could not check shared availability.'),action('Retry',route))}})
 }
 if(['together','replay','memories','capsules'].includes(view))navTabs(root,{together:'Together',replay:'Replay',memories:'Memories',capsules:'Capsules'},view)
 if(admin&&view==='settings')root.prepend(link('Control center','#admin'))
 const load=el('div','one-loading','Loading…');load.role='status';root.append(load);
 if(['pulse','matches'].includes(view))load.remove();
 try{await ({...Object.fromEntries(Object.keys(flowNames).map(k=>[k,flow])),matches:pulse,pulse,rooms:spaces,capsules,memories,alerts,settings,messages:()=>location.assign('chat.html'),circle:()=>location.assign('social.html'),discover:()=>location.assign('discover.html'),calls:()=>recent('history',n),search:searchAll,saved:()=>recent('saved',n),feedback,admin:dashboard})[view](n)}
 catch(e){if(n===generation)root.append(note(e.message||'Could not load this page.'),action('Retry',route))}finally{load.remove()}
}
addEventListener('hashchange',route);addEventListener('offline',()=>{if(user&&!initializing){subs.forEach(stop=>stop());subs=[];generation++;root.replaceChildren(note('Connection lost. Reconnect to check your private content.'),small('Retry',route));$('context').replaceChildren();document.querySelectorAll('dialog.one-dialog[open]').forEach(d=>d.close())}});addEventListener('online',route);
 document.addEventListener('visibilitychange',()=>{if(!user||initializing||view!=='together')return;if(document.hidden){subs.forEach(stop=>stop());subs=[];generation++;root.replaceChildren(note('Checking friendship permissions when you return.'));$('context').replaceChildren();document.querySelectorAll('dialog.one-dialog[open]').forEach(d=>d.close())}else route()});
 $('logout').onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{if(!u){initializing=true;generation++;people.clear();subs.forEach(stop=>stop());subs=[];root.replaceChildren();location.replace('signin.html');return}user=u;initializing=true;people.clear();
 try{const [p,isAdmin]=await Promise.all([ensureProfile(u),getDoc(doc(db,'sparkAdmin','main')).then(s=>s.data()?.uid===u.uid).catch(()=>false)]);if(auth.currentUser?.uid!==u.uid)return;admin=isAdmin;people.set(u.uid,p);avatar($('myAvatar'),p);$('accountName').textContent=label(p);$('logout').disabled=false;initializing=false;await route()}catch{root.replaceChildren(note('Could not open your account.'),action('Retry',()=>location.reload()))}});


// Gantum 2.0 · all private reads below require a confirmed server response.
const day=86400000,choices=['Basketball','Study','Gaming','Movie night','Food','Campfire','Walk','Call'];
const expires=t=>(t?.toMillis?.()||0)+day;
const privateRows=async q=>asRows(await getDocsFromServer(q));
function tick(fn){fn();const id=setInterval(fn,1000);subs.push(()=>clearInterval(id))}
function watchLive(q,fn,lost){
 const n=generation;let verified=false;const stop=onSnapshot(q,{includeMetadataChanges:true},s=>{
  if(n!==generation||s.metadata.hasPendingWrites)return;if(s.metadata.fromCache){if(verified||!navigator.onLine){verified=false;lost()}return}verified=true;fn(s)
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
 const chips=line();chips.classList.add('gGrid');intro.after(chips);const guide=el('section','gFirstSteps');chips.after(guide);guide.hidden=true
 if(view==='matches'){intro.remove();chips.remove();guide.remove()}
 const section=card(view==='matches'?'Matches':'Your picks'),rows=vbox(section);
 section.append(line(small('Refresh matches',()=>refresh()),link('Room invites','#rooms'),link('How Pulse works','pulse.html')));
 let ids=null,contactError=null;
 const contactsReady=contactList().then(v=>ids=v,e=>{contactError=e;return []});
 rows.append(note('Checking your picks…'));
 
 const choose=async(t='',selected=[])=>{
  await contactsReady;if(n!==generation)return;
  if(contactError){say('Could not load contacts. Reconnect and refresh.');return}
  const {body,dialog}=showDialog('Set a Pulse'),name=lockText(field(body,'Activity','text',t),32);
  body.append(note('Choose up to 12 contacts. Only matching friends see your activity. Saving the same activity replaces your previous selection and restarts the clock.'));
  const picked=picker(body,ids,selected);
  body.append(note('Custom activities match when the words are the same. Capital letters don’t matter.'),action('Save Pulse',async()=>{
   const title=requiredText(name).replace(/\s+/g,' '),k=keyOf(title),peers=picked();
   if(k.length>220)throw Error('Try a shorter activity name.');
   const b=writeBatch(db);stamp(b,'pulse',k);b.set(us('v2Pulse',k),{title,peers,at:serverTimestamp()});b.set(us('v2Match',k),{at:serverTimestamp()});
   try{await b.commit()}catch(e){if(e.code==='permission-denied')throw Error('Wait a second before saving another pick. Check your connection and permissions.');throw e}dialog.close();await refresh(k)
  }))
 };
 const icons=['ball','book-open','gamepad-2','clapperboard','utensils','flame','footprints','phone','plus']
 const labels=[...choices,'Custom']
 labels.forEach((t,i)=>{const b=small(t,()=>choose(t==='Custom'?'':t));b.prepend(glyph(icons[i],21));chips.append(b)})
 let pass=0,nearest=Infinity;
 async function refresh(ping=''){
  const i=++pass;
  const [picks]=await Promise.all([privateRows(query(mine('v2Pulse'),orderBy('at','desc'),limit(40))),contactsReady]);
  if(i!==pass||n!==generation)return;
  if(contactError)throw contactError;
  const out=document.createDocumentFragment();let end=Infinity;
 Array.from(chips.children).forEach((b,j)=>{const p=picks.find(x=>expires(x.at)>Date.now()&&x.title===labels[j]);b.setAttribute('aria-pressed',String(!!p));if(p)b.onclick=()=>choose(p.title,p.peers);else b.onclick=()=>choose(j===8?'':labels[j])})
  if(view!=='matches'){
   let dismissed=false;try{dismissed=localStorage.getItem('gantum.first.'+user.uid)==='1'}catch{}
   const stage=firstStep({contacts:ids.length,picks:picks.length,dismissed});guide.hidden=stage==='done'||stage==='skipped';guide.replaceChildren();
   if(stage!=='done'&&stage!=='skipped') {
    guide.append(el('h2','',stage==='contact'?'Start with one friend':'Make your first Pulse'),note(stage==='contact'?'Add a friend by their @username and wait for them to accept.':'Choose an activity above and select a friend. They can make their own pick privately.'));
    guide.append(line(stage==='contact'?link('Add a contact','chat.html?add=1'):small('Choose an activity',()=>chips.querySelector('button')?.focus()),small('Skip guide',()=>{guide.hidden=true;try{localStorage.setItem('gantum.first.'+user.uid,'1')}catch{}})));
   }if(!picks.length)out.append(note('Your first pick will appear here.'));
  }
  if(picks.length===40)out.append(note('Showing your 40 latest picks. Removing one brings older picks into view.'));
  for(const p of picks){
   if(i!==pass||n!==generation)return;
   const d=vbox(out),live=expires(p.at)>Date.now();d.classList.add('two-row');
   if(!live&&view==='matches'){d.remove();continue}
   d.append(line(glyph(icons[labels.indexOf(p.title)]||'plus'),el('h3','',p.title)),note(live?'Until '+dayName(expires(p.at))+' · '+hour(expires(p.at))+' · '+p.peers.length+' selected':'Expired'));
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
    if(matched.length){d.classList.add('gMatch');d.append(faces([...matched,user.uid]),el('strong','two-match',matched.map(identities).join(', ')+' · matched'),action('Find a time',()=>matchToSync(p.title,matched)))}else if(view==='matches'){d.remove();continue}
    else d.append(note('No matches yet. No invites sent.'));
   }
   d.append(line(small(live?'Edit':'Pick again',()=>choose(p.title,p.peers)),small(live?'Stop':'Remove',async()=>{
    const b=writeBatch(db);b.delete(us('v2Pulse',p.id));b.delete(us('v2Match',p.id));await b.commit();await refresh()
   })))
  }
  if(n===generation&&i===pass){if(!out.childElementCount)out.append(note('No mutual picks yet.'),link('Choose an activity','#pulse'));nearest=end;rows.replaceChildren(out)}
 }
 const safeRefresh=()=>refresh().catch(()=>rows.replaceChildren(note('Reconnect and refresh your picks.')));
 await refresh();if(n!==generation)return;
 if(!ids.length&&view==='matches')root.append(link('Add your first contact in Messages →','chat.html?add=1'));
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
 let stopRoom;const draw=async()=>{
  stopRoom?.();const r=rooms.find(x=>x.id===pick.value);selected=r.id;area.replaceChildren();const target=vbox(area);
  stopRoom=watchLive(doc(db,'oneSpaces',r.id),s=>{if(!s.exists()||JSON.stringify(s.data().participants)!==JSON.stringify(r.participants))route()},()=>{target.replaceChildren(note('Room access could not be confirmed.'));document.querySelectorAll('dialog.one-dialog[open]').forEach(d=>d.close())});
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
 const data=(await privateRows(query(caps,where('audience','array-contains',user.uid),where('at','>=',joinedAfter(r))))).filter(d=>!d.cancelled).sort((a,b)=>a.opens.toMillis()-b.opens.toMillis());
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
   const items=await privateRows(query(collection(db,'oneSpaces',r.id,'items'),where('createdAt','>=',Timestamp.fromMillis(Math.max(+from,joinedAfter(r).toMillis()))),where('createdAt','<',Timestamp.fromDate(to)),orderBy('createdAt','desc'),limit(100)));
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
import {glyph,roomArt} from './one-shell.js?v=301'
import {times,midnight,segments,fitWindows,safeSlots,daysFrom,step} from './times21.js?v=301'
let path=[],flowId='',focusedDay=midnight(),focusedTime=0
const pulseTabs={pulse:'Activities',matches:'Matches',today:'Today',sync:'Sync',plans:'Plans',someday:'Someday'}
const flowNames={sync:'Sync',plans:'Plans',today:'Today',someday:'Someday',together:'Together',replay:'Replay',tasks:'Tasks',polls:'Polls',gallery:'Albums'}
Object.assign(titles,flowNames,{matches:'Matches'})
function navTabs(where,map,active,prefix='#'){
 const tabs=el('div','gTabs')
 for(const [key,t] of Object.entries(map)){
  const a=link(t,prefix+key);if(key===active)a.setAttribute('aria-current','page');tabs.append(a)
 }
 where.append(tabs)
 requestAnimationFrame(()=>{let a=tabs.querySelector('[aria-current]');if(a&&a.offsetLeft+a.offsetWidth>tabs.clientWidth)tabs.scrollLeft=Math.max(0,a.offsetLeft-16)})
}
const friendly=(t,options)=>new Date(t).toLocaleString(undefined,options)
const dayName=t=>friendly(t,{weekday:'short',month:'short',day:'numeric'})
const hour=t=>friendly(t,{hour:'numeric',minute:'2-digit'})
const range=x=>hour(x.start)+' – '+hour(x.end)
const planRange=x=>planTimeLabel(x.start,x.end,dayName,hour)
const face=id=>avatar(el('span','gFace'),people.get(id))
function faces(ids){let p=el('div','gPile');for(const id of ids.slice(0,6))p.append(face(id));if(ids.length>6)p.append('+'+(ids.length-6));return p}
import {planState,validPlanTime} from './plan-model.js?v=301';
const groupPath=(r,k='chat')=>'#rooms/'+r.id+'/'+k
const joinedAfter=r=>r.joinedAt?.[user.uid]||Timestamp.fromMillis(0);
const roomHistory=r=>where('createdAt','>=',joinedAfter(r));
const roomPlans=r=>query(collection(db,'oneSpaces',r.id,'plans3'),where('audience','array-contains',user.uid),roomHistory(r),limit(100));
const planURL=(r,x)=>groupPath(r,'calendar')+'?plan='+encodeURIComponent(x.id);
let pulsePlan=null,desiredDuration=90;
function followSharedPlans(r,where,{compact=false}={}){
 const n=generation;const box=vbox(where);let focused=false;
 watchLive(roomPlans(r),s=>{
   if(n!==generation||!box.isConnected)return;
   box.replaceChildren();
   const rows=asRows(s).filter(x=>!x.cancelled&&(!compact||x.end>Date.now())).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||a.start-b.start);
   if(!rows.length){if(compact)box.append(small('Make a plan',()=>planIn(r)));return}
   for(const x of compact?rows.slice(0,2):rows)planCard(box,r,x,compact);
   const id=new URLSearchParams(location.hash.split('?')[1]).get('plan');
   if(id&&!focused){focused=true;box.querySelector('[data-plan="'+CSS.escape(id)+'"]')?.scrollIntoView({block:'start'})}
 },()=>box.replaceChildren(note('Shared plans could not be checked.'),small('Retry',route)));
}
function planCard(where,r,x,compact=false){
 const c=card('',where);c.classList.add('gSharedPlan');c.dataset.plan=x.id;
 const state=planState(x,r.participants,r.joinedAt),status=x.cancelled?'Cancelled':state.membershipChanged?'Participants changed · reschedule required':state.confirmedAll?'Confirmed':'Awaiting confirmation';
 c.append(line(el('strong','',x.title),el('span','gPlanStatus',status)),note(planRange(x)),note(state.confirmed.length+' / '+state.people.length+' confirmed'+(x.pinned?' · Pinned':'')));
 if(x.revision>1&&x.previousStart!=null&&x.previousEnd!=null)c.append(note('Previous time: '+planRange({start:x.previousStart,end:x.previousEnd})+' · Current: '+planRange(x)));
 if(compact){c.append(link('Open plan',planURL(r,x)));return}
 if(x.place)c.append(note(x.place));
 c.append(note('Only selected Room members can see this plan. Confirmation is for this version of the time, not attendance.'));
 if(!x.cancelled&&!state.membershipChanged&&x.start>Date.now()){
  const mine=x.confirmations?.[user.uid]===x.revision;
  c.append(action(mine?'Withdraw confirmation':'Confirm this time',async()=>{
   const ref=doc(db,'oneSpaces',r.id,'plans3',x.id);
   await runTransaction(db,async tx=>{const current=(await tx.get(ref)).data();if(!current||current.revision!==x.revision||current.cancelled)throw Error('This plan has changed. Review the latest time.');tx.update(ref,new FieldPath('confirmations',user.uid),mine?deleteField():x.revision,'updatedAt',serverTimestamp())})
  }))
 }
 if(x.owner===user.uid&&!x.cancelled){
  const ref=doc(db,'oneSpaces',r.id,'plans3',x.id);
  c.append(line(small('Edit time',()=>planIn(r,x.title,x.start,'',Math.round((x.end-x.start)/60000),x.audience,x)),small(x.pinned?'Unpin plan for everyone with access':'Pin plan for everyone with access',()=>updateDoc(ref,{pinned:!x.pinned,updatedAt:serverTimestamp()})),small('Cancel plan',async()=>{if(confirm('Cancel the shared plan for everyone?'))await updateDoc(ref,{cancelled:true,updatedAt:serverTimestamp()})})))
 }
 if(state.membershipChanged&&!state.people.includes(x.owner)&&x.start>Date.now())c.append(note('The original organizer left. Create a separate plan with your own details; the old plan stays unconfirmed.'),small('Create a replacement plan',()=>planIn(r,'',0,'',90,state.people)));
}
async function matchToSync(title,matches){
 const n=generation,group=[...new Set([user.uid,...matches])];
 const rooms=await privateRows(query(collection(db,'oneSpaces'),where('participants','array-contains',user.uid)));
 if(n!==generation)return;
 const eligible=rooms.filter(r=>group.every(id=>r.participants.includes(id)));
 const {body,dialog}=showDialog('Find time for '+title);
 if(eligible.length){
  const choose=field(body,'Existing Room','select',eligible[0].id,eligible.map(r=>[r.id,r.name]));
  body.append(action('Open Sync',()=>{pulsePlan={title,audience:group,room:choose.value};selected=flowId=choose.value;dialog.close();location.hash='#sync'}))
 }else{
  body.append(note('Create a lasting Room, then wait for the invited friends to accept. Their availability stays private until they choose to share.'));
  const name=lockText(field(body,'Room name','text',title),60);
  body.append(action('Create and invite',async()=>{
   const {id}=await api('space',{name:requiredText(name)});
   const result=await Promise.allSettled(matches.map(target=>api('invite',{room:id,target})));
   pulsePlan={title,audience:group,room:id};dialog.close();selected=flowId=id;location.hash='#rooms/'+id+'/members';
   say(result.some(x=>x.status==='rejected')?'Room created; some invites could not be sent.':'Room created. Open Sync after everyone accepts.')
  }))
 }
 body.append(small('Use a 24-hour Room instead',()=>{dialog.close();return quickDialog(title,matches)}))
}
const sendTo=id=>'chat.html?room='+encodeURIComponent([user.uid,id].sort().join('_'))
function roomPick(where,rooms,r){
 const s=field(where,'Room','select',r.id,rooms.map(x=>[x.id,x.name]))
 s.onchange=()=>{selected=flowId=s.value;focusedTime=0;route()}
}
function planIn(r,title='',when=0,origin='',duration=90,audience=null,existing=null){
 const {body,dialog}=showDialog((existing?'Revise plan':'Plan')+' in '+r.name),name=lockText(field(body,'Activity','text',title),120),date=field(body,'Start · your local time','datetime-local')
 if(when)date.value=new Date(when-new Date(when).getTimezoneOffset()*60000).toISOString().slice(0,16);
 const len=field(body,'Duration','select',String(duration),Array.from({length:12},(_,i)=>(i+1)*30).map(v=>[String(v),v+' minutes']));
 const place=lockText(field(body,'Meeting point (optional)','text',existing?.place||''),200);
 const selected=(existing?planState(existing,r.participants,r.joinedAt).people:(audience||r.participants)).filter(id=>r.participants.includes(id));
 const choices=selected.filter(id=>id!==user.uid).map(id=>[id,field(body,identities(id),'checkbox',true)]);
 const description=note(existing?'Changing the time, activity, meeting point or participants clears confirmations. Only original participants still in the Room may remain.':'Only the listed members receive this plan. New Room members will not automatically receive it.');
 const preview=note('');preview.setAttribute('aria-live','polite');
 const readForm=()=>{const start=Date.parse(date.value),duration=Number(len.value);return {title:name.value.trim(),start,end:start+duration*60000,place:place.value.trim(),audience:availableAudience(choices.filter(([,i])=>i.checked).map(([id])=>id),user.uid)}};
 body.append(description,preview);
 const save=action(existing?'Save revised time':'Share plan',async()=>{
  const data=readForm(),duration=Number(len.value);
  if(!data.title||!validPlanTime(data.start,duration))throw Error('Choose an activity, future time and duration.');
  if(existing&&!planChanged(existing,data))throw Error('No changes to save.');
  Object.assign(data,{confirmations:{},updatedAt:serverTimestamp()});
  let id;
  if(existing){
   const ref=doc(db,'oneSpaces',r.id,'plans3',existing.id);id=ref.id;
   await runTransaction(db,async tx=>{const current=(await tx.get(ref)).data();if(!current||current.revision!==existing.revision||current.cancelled)throw Error('The plan has changed. Reopen it.');if(!planChanged(current,data))throw Error('No changes to save.');tx.update(ref,{...data,revision:current.revision+1,previousStart:current.start,previousEnd:current.end})})
  }else{
   const ref=doc(collection(db,'oneSpaces',r.id,'plans3'));id=ref.id;
   const batch=writeBatch(db);stamp(batch,'space',id);batch.set(ref,{...data,owner:user.uid,revision:1,cancelled:false,pinned:false,createdAt:serverTimestamp()});await batch.commit()
  }
  dialog.close();say(existing?'Plan revised. Confirm again.':'Plan shared');location.hash=planURL(r,{id});if(existing)route()
 });
 body.append(save);
 const updatePreview=()=>{const next=readForm(),valid=next.title&&validPlanTime(next.start,Number(len.value)),changed=!existing||planChanged(existing,next);
  save.disabled=!valid||!changed;
  preview.textContent=(valid?((existing?'Previous: '+planRange(existing)+' · Proposed: ':'Time: ')+planRange(next)):'Choose an activity and a future time.')+' · Recipients ('+next.audience.length+'): '+next.audience.map(identities).join(', ')+(existing?(changed?' · Everyone included must confirm again.':' · No changes to save.'):'');
 };
 [name,date,len,place,...choices.map(([,i])=>i)].forEach(input=>{input.addEventListener('input',updatePreview);input.addEventListener('change',updatePreview)});updatePreview();
}
function responseBlock(c,r,x){
 const states=x.kind==='calendar'?['Pass','Going','Maybe']:x.kind==='gallery'?['Remove from Replay','Remember']:['Undo interest','I’m interested']
 const options=x.kind==='calendar'?[1,2,0]:[x.responses?.[user.uid]===1?0:1]
 const ids=r.participants.filter(u=>x.responses?.[u]===1)
 const bar=line()
 for(const v of options){
  const b=small(states[v],async()=>{await updateDoc(doc(db,'oneSpaces',r.id,'items',x.id),new FieldPath('responses',user.uid),v)})
  b.setAttribute('aria-pressed',String(x.responses?.[user.uid]===v));bar.append(b)
 }
 if(x.kind==='someday')bar.append(action('Make a plan',()=>planIn(r,x.text)))
 c.append(bar)
 if(ids.length)c.append(line(faces(ids),note(ids.map(identities).join(', '))))
 if(x.kind==='gallery')c.append(note('Room members see your choice. Mutual saves appear in Together.'))
}
async function flow(n){
 const rooms=await privateRows(query(collection(db,'oneSpaces'),where('participants','array-contains',user.uid)))
 if(n!==generation)return
 const r=rooms.find(v=>v.id===(flowId||selected))||rooms[0]
 if(!r){const empty=card('Start with a lasting Room');empty.append(note('Plans, shared time and memories stay with the people you invite.'),link('Create a Room','#rooms'));return}
 selected=flowId=r.id
 await profiles(r.participants);if(n!==generation)return
 const bar=el('div','gTools');root.append(bar);roomPick(bar,rooms,r)
 bar.append(link('Open stream →',groupPath(r)))
 const area=vbox(root)
 let denied=false
 const lost=()=>{denied=true;root.replaceChildren(note('Could not confirm Room access. Check your connection or choose another Room.'),small('Retry',route),link('My Rooms','#rooms'))}
 watchLive(doc(db,'oneSpaces',r.id),s=>{
 if(!s.exists())return lost()
 if(JSON.stringify(s.data().participants)!==JSON.stringify(r.participants)){area.replaceChildren();route()}
 },lost)
 if(view==='sync'){syncGrid(r,area,false);const shared=card('Current Room plans',root);followSharedPlans(r,shared,{compact:true});return}
 if(['someday','tasks','polls','gallery'].includes(view))return roomPanel(r,area,view)
 if(view==='plans'||view==='today'){
  bar.append(action('New plan',()=>planIn(r)))
  return roomPanel(r,area,'calendar',true)
 }
 const together=view==='together'
 let focus='',events=[],caps=[],canonical=[],loaded=false,consent=[false,false],consentReady=[false,false],stopConsent=[],consentCheck=0,consentSaving=false
 if(together){
  const friends=(await contactList()).filter(id=>r.participants.includes(id))
  if(!area.isConnected)return
  if(!friends.length){area.append(note('Choose a Room that includes an accepted contact.'));return}
  focus=friends[0]
  const choices=el('div','gPeople');bar.after(choices)
  for(const id of friends){const b=small(identities(id),()=>{focus=id;for(const x of choices.children)x.setAttribute('aria-pressed',String(x===b));checkConsent()});b.prepend(face(id));b.setAttribute('aria-pressed',String(id===focus));choices.append(b)}
  checkConsent();
  watchLive(query(collection(db,'oneSpaces',r.id,'v2Capsules'),where('audience','array-contains',user.uid),where('at','>=',joinedAfter(r)),limit(50)),s=>{caps=asRows(s);render()},()=>{caps=[];render()})
 }
 function checkConsent(){
  stopConsent.forEach(stop=>stop());stopConsent=[];consent=[false,false];consentReady=[false,false];const id=focus,check=++consentCheck;
  area.replaceChildren(note('Checking mutual consent…'));
  for(const [i,ref] of [us('together3',id),doc(db,'users',id,'together3',user.uid)].entries()){
   let live=false;
   const valid=()=>id===focus&&check===consentCheck&&area.isConnected;
   const verified=s=>{if(!valid())return;consentReady[i]=true;consent[i]=s.data()?.enabled===true;render()};
   const denied=()=>{if(!valid())return;consentReady[i]=true;consent[i]=false;render()};
   stopConsent.push(watchLive(ref,s=>{live=true;verified(s)},()=>{live=true;denied()}));
   getDocFromServer(ref).then(s=>{if(!live)verified(s)},()=>{if(!live)denied()})
  }
 }
 function render(){
  if(denied||!area.isConnected)return;
  if(together&&(!consentReady.every(Boolean)||!consent.every(Boolean))){
   area.replaceChildren();const c=card('Together · '+identities(focus),area);
   c.append(note('Both friends must opt in before a friendship view appears. Only mutually remembered items from this Room are included. You can withdraw permission anytime.'));
   if(consentReady.every(Boolean)){
    const target=focus,withdraw=consent[0];
    const button=action(consentSaving?'Saving permission…':withdraw?'Withdraw my permission':'Allow Together with this friend',async()=>{
     if(consentSaving||target!==focus||!area.isConnected)return;
     consentSaving=true;render();
     try{const ref=us('together3',target);if(withdraw)await deleteDoc(ref);else await setDoc(ref,{enabled:true,at:serverTimestamp()})}
     finally{consentSaving=false;if(area.isConnected&&target===focus)checkConsent()}
    });button.disabled=consentSaving;c.append(button);
   }
   c.append(note(consentReady.every(Boolean)?(consent[0]?'Waiting for your friend’s permission.':'Not shared yet.'):'Checking permissions…'),small('Check permissions again',checkConsent));return
  }
  if(!loaded)return
  const mine=x=>x.responses?.[user.uid]===1
  const currentPlans=canonical.filter(x=>!x.cancelled&&!planState(x,r.participants,r.joinedAt).membershipChanged).map(x=>({id:x.id,kind:'calendar',text:x.title,when:x.start,createdAt:x.createdAt,responses:Object.fromEntries(x.audience.filter(id=>x.confirmations?.[id]===x.revision).map(id=>[id,1]))}));
  const rows=[...events,...currentPlans].filter(x=>['calendar','gallery'].includes(x.kind)&&mine(x)&&(!together||x.responses?.[focus]===1))
  const upcoming=rows.filter(x=>x.when>Date.now()).sort((a,b)=>a.when-b.when)
  const past=rows.filter(x=>!x.when||x.when<=Date.now()).sort((a,b)=>(b.when||b.createdAt.toMillis())-(a.when||a.createdAt.toMillis()))
  const photos=past.filter(x=>x.photo).length
  area.replaceChildren()
  const head=card(together?'You & '+identities(focus):'Your Replay',area)
  head.append(faces(together?[user.uid,focus]:[user.uid]),note(together?'Based on shared plan confirmations, Going replies and photos you both chose to remember.':'Plans you confirmed or marked Going, and Room photos you chose to remember.'),note('Latest 100 Room entries · replies don’t confirm attendance.'))
  head.classList.add('gFriends');const counts=el('div','gStats')
  for(const [num,label] of [[past.length-photos,'Past plans'],[photos,'Photos'],[upcoming.length,'Upcoming'],...(together?[[caps.filter(x=>!x.cancelled&&x.audience.includes(focus)).length,'Shared capsules (up to 50)']]:[])]){
   const stat=el('div');stat.append(el('strong','',num),note(label));counts.append(stat)
  }
  head.append(counts,line(link('Plans',groupPath(r,'calendar')),link('Albums',groupPath(r,'gallery')),link('Monthly memories','#memories')))
  if(together)head.append(link('Message '+identities(focus),sendTo(focus)),small('Withdraw Together permission',async()=>{await deleteDoc(us('together3',focus));checkConsent();say('Permission withdrawn.')}))
  for(const [title,items] of [['Coming up',upcoming],['Looking back',past]]){
   const c=card(title,area)
   if(!items.length)c.append(note('Nothing here yet.'))
   let month=''
   for(const x of items){const key=friendly(x.when||x.createdAt.toMillis(),{month:'long',year:'numeric'});if(month!==key){c.append(el('strong','gMonth',key));month=key}
    const d=el('div','two-row');d.append(note(dayName(x.when||x.createdAt.toMillis())+(x.when?' · '+hour(x.when):'')),el('h3','',x.text));if(x.photo)photoView(d,x.photo);c.append(d)}
  }
 }
 watchLive(roomPlans(r),s=>{canonical=asRows(s);render()},()=>{canonical=[];render()});
 watchLive(query(collection(db,'oneSpaces',r.id,'items'),roomHistory(r),orderBy('createdAt','desc'),limit(100)),s=>{events=asRows(s);loaded=true;render()},lost)
}
function syncGrid(r,area,mini){
 let failed=false,expanded=false;const shared=new Set();
 const subset=pulsePlan?.room===r.id?pulsePlan.audience.filter(id=>r.participants.includes(id)):r.participants;
 const slots=new Map(),waiting=new Set(subset),docFor=id=>doc(db,'oneSpaces',r.id,'windows',id)
 const today=midnight(),days=daysFrom(today,35)
 if(!days.some(d=>+d===+focusedDay))focusedDay=today
 function edit(){
  const date=focusedDay,own=slots.get(user.uid)||new Set()
  const {dialog,body}=showDialog(dayName(date)+' · '+r.name)
  const options=el('div','gSlots'),active=new Set(own)
  body.append(note('Select half hours in your local time. Saving shares selected times only with the current Room members. People joining later do not automatically receive them. Unselected times stay unspecified.'),options)
  let previous=''
  const future=times(date).filter(t=>t>Date.now())
  if(!future.length)options.append(note('No more half hours today. Choose another day.'))
  for(const t of future){
   const group=new Date(t).getHours()<12?'Morning':new Date(t).getHours()<18?'Afternoon':'Evening'
   if(previous!==group){options.append(el('strong','gPart',group));previous=group}
   const b=small(hour(t),()=>{if(active.has(t))active.delete(t);else active.add(t);b.setAttribute('aria-pressed',String(active.has(t)))})
   b.setAttribute('aria-pressed',String(active.has(t)));options.append(b)
  }
  body.append(action('Save availability',async()=>{
   if(own!==slots.get(user.uid))throw Error('Availability changed elsewhere. Reopen to edit your latest times.')
   const values=[...safeSlots([...active],Date.now())]
   if(values.length)await setDoc(docFor(user.uid),{at:serverTimestamp(),audience:r.participants,slots:values})
   else await deleteDoc(docFor(user.uid))
   dialog.close();say('Availability updated')
  }),small('Clear all my times in this Room',async()=>{if(confirm('Stop sharing all times in this Room?')){await deleteDoc(docFor(user.uid));dialog.close()}}))
 }
 function paint(){
  if(!area.isConnected)return
  area.replaceChildren()
  if(failed){area.append(note('Unable to confirm your shared time.'),small('Retry',route));return}
  if(waiting.size){area.append(note('Checking shared times…'));return}
  const c=card(mini?'Sync':friendly(focusedDay,{month:'long',year:'numeric'}),area)
  let list=mini?days.slice(0,7):days
  const grid=el('div','gDays')
  const spans=d=>fitWindows(d,slots,Date.now(),desiredDuration)
  for(const d of list.slice(0,7))grid.append(el('span','',friendly(d,{weekday:'short'})))
  for(const d of list){
   const max=spans(d)[0]?.ids.length||0,total=subset.length
   const b=action(String(d.getDate()),()=>{focusedDay=d;focusedTime=0;expanded=false;paint()},'gDay gLevel'+(max===total?4:Math.ceil(max/total*3)))
   if(+d===+today)b.setAttribute('aria-current','date')
   if(!mini)b.append(el('small','',max+' / '+total))
   b.setAttribute('aria-label',dayName(d)+' · '+max+' of '+total+' free');b.setAttribute('aria-pressed',String(+d===+focusedDay));grid.append(b)
  }
  if(!mini)c.append(note('Next 35 days · '+dayName(today)+' to '+dayName(days.at(-1))+' · best overlap per day'))
  c.append(grid)
  let windows=spans(focusedDay),best=windows.find(x=>x.start===focusedTime)||windows[0]
  if(!mini){
 const control=field(c,'Activity duration','select',String(desiredDuration),[30,60,90,120,180,240,360].map(t=>[String(t),t+' min']));control.onchange=()=>{desiredDuration=Number(control.value);focusedTime=0;expanded=false;paint()};
 c.append(line(action('My availability',edit),note('Local time · '+Intl.DateTimeFormat().resolvedOptions().timeZone)));
 if(shared.has(user.uid))c.append(small('Stop sharing my times',async()=>{if(confirm('Withdraw your future availability? Existing shared plans remain until cancelled or revised.')){await deleteDoc(docFor(user.uid));say('Sharing stopped. Existing plans are unchanged.')}}));
 if(pulsePlan?.room===r.id)c.append(line(note(pulsePlan.title+' · '+subset.length+' accepted / '+pulsePlan.audience.length+' invited'),small('Show whole Room',()=>{pulsePlan=null;route()})));
 c.append(note(shared.size+' of '+subset.length+' have shared availability. Sync uses half-hour increments. Others have not shared or access is unavailable. Existing plans are not cancelled by withdrawing availability.'));
 }
  c.append(el('h3','',dayName(focusedDay)))
  if(!best)c.append(note(shared.size?'No shared slot fits this duration.':'No one has shared availability yet.'))
  else if(mini)c.append(note(best.ids.length+' of '+subset.length+' free · '+range(best)))
  else {
   const shown=visibleWindows(windows,expanded,focusedTime);
   for(const x of shown){
    let b=small(range(x)+' · '+x.ids.length+' of '+subset.length+' free',()=>{focusedTime=x.start;paint()})
    b.setAttribute('aria-pressed',String(best===x));c.append(b)
   }
   if(windows.length>12){const b=small(expanded?'Show fewer times':'Show '+(windows.length-shown.length)+' more times',()=>{expanded=!expanded;paint()});b.setAttribute('aria-expanded',String(expanded));c.append(b)}
  }
  if(mini)c.append(link('Find a time →','#sync'))
  const p=card('People available',area)
  if(best){
   p.append(note(range(best)))
   for(const id of best.ids){let row=line(face(id),el('strong','',identities(id)));if(id!==user.uid)row.append(link('Chat',sendTo(id)));p.append(row)}
   if(!mini){
    const audience=availableAudience(best.ids,user.uid);
    p.append(note('Plan recipients ('+audience.length+'): '+audience.map(identities).join(', ')));
    if(!best.ids.includes(user.uid))p.append(note('You have no matching shared slot. You are included as organizer; confirm only if this time works for you.'));
    p.append(action('Plan for this time',()=>planIn(r,pulsePlan?.room===r.id?pulsePlan.title:'',best.start,'',desiredDuration,audience)),link('Suggest in Room',groupPath(r,'chat')+'?at='+best.start))
   }
  }else p.append(note('Only shared availability appears here.'))
  if(!mini){for(const id of subset.filter(id=>!best?.ids.includes(id))){const text=shared.has(id)?'No matching shared slot':'Not shared or access unavailable';p.append(line(face(id),el('strong','',identities(id)),note(text)))}}
 }
 function put(id,set,has=false){waiting.delete(id);slots.set(id,set);if(has)shared.add(id);else shared.delete(id);paint()}
 for(const id of subset){
  let verified=false;
  const stop=onSnapshot(docFor(id),{includeMetadataChanges:true},s=>{
   if(s.metadata.hasPendingWrites)return;
   if(s.metadata.fromCache){if(verified){verified=false;put(id,new Set())}return}
   verified=true;if(id===user.uid)failed=false;put(id,safeSlots(s.data()?.slots,Date.now()),s.exists())
  },()=>{if(id===user.uid)failed=true;put(id,new Set())})
  subs.push(stop)
 }
 const timer=setInterval(()=>{if(+today!==+midnight()){route();return}if(!area.contains(document.activeElement))paint()},60000);subs.push(()=>clearInterval(timer));paint()
}

async function roomOptions(r){
 const ref=us('roomPrefs3',r.id),{dialog,body}=showDialog('Room options');
 try{const cfg=(await getDocFromServer(ref)).data()||{};if(!dialog.open)return;
  for(const [k,title] of [['pinned','Pin in My Rooms'],['muted','Mute Room activity alerts']]){
   const input=field(body,title,'checkbox',cfg[k]);input.onchange=async()=>{input.disabled=true;try{await setDoc(ref,{[k]:input.checked},{merge:true});say('Preference saved.')}catch{input.checked=!input.checked;say('Could not save preference.')}finally{input.disabled=false}}
  }
  body.append(note('Your preferences are private. Muting stops Room activity alerts only. Invitations, direct messages, linked group conversations and their mentions follow their own settings. Other members are unaffected.'));
 }catch{body.append(note('Could not confirm your settings.'),small('Retry',()=>{dialog.close();roomOptions(r)}))}
}
function searchAll(){
 const n=generation,c=card('Find a Room, group or plan'),input=field(c,'Search','search'),results=vbox(c);
 input.placeholder='Type a name or plan title';c.append(note('Searches up to 100 of your accessible Rooms, group chats and plans per Room. Search message text inside a conversation.'));
 let rooms=[],groups=[],plans=new Map(),planStops=[],ready=false;
 function draw(){
  if(n!==generation||!results.isConnected)return;const focused=results.contains(document.activeElement)?document.activeElement.href:null;results.replaceChildren();
  const term=input.value.trim().toLowerCase();if(!navigator.onLine||!ready){results.append(note('Checking your current access…'));if(focused)input.focus();return}if(!term){results.append(note('Enter a search term.'));return}
  const rows=[...rooms.map(r=>({name:r.name,url:groupPath(r),type:'Room'})),...groups.map(r=>({name:r.groupName,url:'chat.html?room='+encodeURIComponent(r.id),type:'Group chat'})),...rooms.flatMap(r=>(plans.get(r.id)||[]).filter(x=>!x.cancelled).map(x=>({name:x.title,url:planURL(r,x),type:'Plan · '+r.name+' · '+dayName(x.start)+' '+hour(x.start)})))].filter(x=>x.name?.toLowerCase().includes(term));
  for(const x of rows.slice(0,100))results.append(line(link(x.name,x.url),note(x.type)));if(!rows.length)results.append(note('No matching accessible items.'));if(focused){const next=[...results.querySelectorAll('a')].find(a=>a.href===focused);(next||input).focus()}
 }
 input.oninput=draw;
 const clear=()=>{rooms=[];groups=[];plans.clear();planStops.forEach(s=>s());planStops=[];ready=false;draw()};
 watchLive(query(collection(db,'oneSpaces'),where('participants','array-contains',user.uid),limit(100)),s=>{
  const next=asRows(s);if(ready&&JSON.stringify(next.map(r=>[r.id,r.joinedAt]))===JSON.stringify(rooms.map(r=>[r.id,r.joinedAt]))){rooms=next;draw();return}planStops.forEach(stop=>stop());planStops=[];plans.clear();rooms=next;ready=true;draw();
  for(const r of rooms)planStops.push(watchLive(roomPlans(r),v=>{if(rooms.some(x=>x.id===r.id)){plans.set(r.id,asRows(v));draw()}},()=>{plans.delete(r.id);draw()}))
 },clear);
 watchLive(query(collection(db,'conversations'),where('participants','array-contains',user.uid),limit(100)),s=>{groups=asRows(s).filter(x=>x.type==='group');draw()},()=>{groups=[];draw()});
 draw();
}

function closureControl(parent){
 const ref=doc(db,'closureRequests3',user.uid),box=vbox(parent);
 watchLive(ref,s=>{box.replaceChildren();
 if(s.exists())box.append(note('Your closure request was received and is awaiting administrator review. It has not deleted your account, shared messages or media. A trusted adult administrator must review retained records and backups.'),small('Cancel request',()=>deleteDoc(ref)));
 else box.append(action('Request account closure',async()=>{if(confirm('Send a private account closure request to the site operator? This does not immediately delete your account.'))await setDoc(ref,{at:serverTimestamp(),state:'requested'})}));
 },()=>box.replaceChildren(note('Could not check closure requests.'),small('Retry',route)))
}
