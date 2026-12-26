import {CallController} from "./calls.js?v=301";
import {auth,db,onAuthStateChanged,signOut,ensureProfile,readProfile,byUsername,watchOwn,watchBlocks,blockMember,avatar as paintAvatar} from "./account.js?v=301";
import { doc, setDoc, getDoc, getDocFromServer, collection, query, where, getDocs, addDoc, onSnapshot, orderBy, limitToLast, limit, startAt, endBefore, runTransaction, serverTimestamp, updateDoc, deleteDoc, deleteField, writeBatch, arrayRemove, FieldPath } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $=id=>document.getElementById(id);
import {PAGE,LIVE_CAP,latestPage,earlierPage,livePage,mergePages} from './pagination3.js?v=301';
import {commitMessage,withDeadline} from './send3.js?v=301';
const calls=new CallController();
const icons={
 chat:'<path d="M20 11.5a8 8 0 0 1-8.5 8L4 21l1.5-5A8 8 0 1 1 20 11.5Z"/>',
 phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.7 3a2 2 0 0 1-.6 2L8 10a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2-.6l3 .7a2 2 0 0 1 1.7 2Z"/>',video:'<rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 10 6-4v12l-6-4"/>',
 discover:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z"/>',block:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
 circle:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/>',
 person:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M19 8v6m-3-3h6"/>',
 group:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v1"/>',
 back:'<path d="m15 18-6-6 6-6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
 smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 0 0 8 0M9 9h.01M15 9h.01"/>',
 paperclip:'<path d="m8 13 6.5-6.5a2.5 2.5 0 0 1 3.5 3.5l-8.5 8.5a4 4 0 0 1-5.7-5.7l9-9a5 5 0 0 1 7 7l-9 9"/>',
 send:'<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>',
 reply:'<path d="m9 10-5 5 5 5M4 15h10a5 5 0 0 0 0-10h-2"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'
};
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+(icons[name]||'')+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
import {action,api,defaults,showDialog,privateView,privateUpload,photoView,stamp} from './one.js?v=301';





let me=null,myProfile={},contacts=[],conversations=new Map(),profiles=new Map(),pendingProfiles=new Set(),blocked=new Set(),stopBlocks=null,stopOwn=null,stopActiveProfile=null,active=null,stopMessages=null,stopContacts=null,stopConversations=null,quoteTarget=null,openGeneration=0,sending=false,firstSnapshot=true,renderedMessages=new Map(),selectedMembers=new Set(),mentionOptions=[],mentionIndex=0,mentionRange=null,confirmCallback=null,popAnchor=null,toastTimer;
const initials=s=>(String(s||"G").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("")||"G").toUpperCase();
const nameOf=p=>p?.displayName||p?.username||"Gantum member";
const directId=(a,b)=>[a,b].sort().join("_");
const element=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const hide=(id,hidden=true)=>$(id).classList.toggle("hidden",hidden);
const safeURL=value=>{try{const u=new URL(value);return u.protocol==="https:"?u.href:null}catch{return null}};
function button(label,iconName,callback,cls="iconbtn"){const b=element("button",cls);b.type="button";b.title=label;b.setAttribute("aria-label",label);b.innerHTML=icon(iconName);b.onclick=callback;return b}
function setFeedback(id,text,error=false){$(id).textContent=text;$(id).classList.toggle("error",error)}
function status(text="",error=false){setFeedback("composerStatus",text,error);hide("composerStatus",!text)}
function toast(text){clearTimeout(toastTimer);$("toast").textContent=text;hide("toast",false);toastTimer=setTimeout(()=>hide("toast"),4000)}
function usefulError(e){console.error(e);return e?.code==="permission-denied"?"This conversation is unavailable with your current access.":e?.code==="unavailable"?"Connection unavailable. Please retry.":(e?.message||"Something went wrong. Please try again.")}
function openDialog(id){const d=$(id);if(!d.open)d.showModal()}
function closeDialog(id){const d=$(id);if(d.open)d.close()}
document.querySelectorAll("[data-close]").forEach(btn=>btn.onclick=()=>closeDialog(btn.dataset.close));
document.querySelectorAll("dialog:not(#callDialog)").forEach(d=>d.addEventListener("click",e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
function askConfirm(title,body,label,callback){$("confirmTitle").textContent=title;$("confirmText").textContent=body;$("confirmAction").textContent=label;confirmCallback=callback;openDialog("confirmModal")}
$("confirmAction").onclick=()=>{const action=confirmCallback;closeDialog("confirmModal");confirmCallback=null;action?.()};
function memberProfile(uid,group=active){return uid===me?.uid?{uid,...myProfile}:profiles.get(uid)||contacts.find(c=>c.uid===uid)||group?.memberProfiles?.[uid]||{uid}};
function groupMembers(group=active){if(!group?.participants)return[];const used=new Set();return group.participants.map(uid=>{const p=memberProfile(uid,group);let base=(p.username||group.memberProfiles?.[uid]?.username||nameOf(p)).toLowerCase().replace(/[^a-z0-9_]/g,"_").replace(/_+/g,"_").slice(0,28)||"member";let handle=base;if(used.has(handle))handle=base+"_"+uid.slice(0,6);while(used.has(handle))handle+="_";used.add(handle);return{uid,name:nameOf(p),handle}})}
// Store stable handles on creation; only display names can be refreshed.
function mentionMembers(group=active){return groupMembers(group).map(p=>({...p,handle:group?.memberProfiles?.[p.uid]?.handle||p.handle}))}
function loadProfile(uid){if(!uid||uid===me?.uid||profiles.has(uid)||pendingProfiles.has(uid))return;pendingProfiles.add(uid);readProfile(uid).then(p=>{if(p){profiles.set(uid,p);renderContacts();if($("groupModal").open)renderGroupPicker();if(active){renderHeader();if(active.type==="group"&&renderedMessages.size)renderMessages([...renderedMessages.values()],false)}}}).catch(console.warn).finally(()=>pendingProfiles.delete(uid))}
function convTime(c){return c?.updatedAt?.toMillis?.()||0}
function avatarFor(name,group=false){const av=element("div","avatar"+(group?" group":""));if(group)av.innerHTML=icon("group");else av.textContent=initials(name);return av}
const pendingSends=new Map();
let threads=new Map(),archived=false,pref={...defaults},signals=[],firstUnread='',more=false,typingAt=0,unsubsOne=[],stopSignals=null,readAt=0;
const threadRef=id=>doc(db,'users',me.uid,'threads',id),signalRef=id=>doc(db,'conversations',id,'signals',me.uid);
const draftKey=id=>'gantum.draft.'+me.uid+'.'+id;
function draft(id,value){try{const key=draftKey(id);if(value===undefined)return sessionStorage.getItem(key)||'';if(value)sessionStorage.setItem(key,value);else sessionStorage.removeItem(key)}catch{return ''}}
function typeNow(){
 if(!active?.ready)return;draft(active.id,$('messageInput').value);
 if(pref.typing&&Date.now()-typingAt>3200){typingAt=Date.now();setDoc(signalRef(active.id),{typing:serverTimestamp()},{merge:true}).catch(()=>{})}
}
function threadButtons(){
 const tools=$('chatListTools');tools.replaceChildren(action(archived?'Inbox':'Archive',()=>{archived=!archived;threadButtons();renderContacts()}));
 tools.firstElementChild.title=archived?'Show inbox':'Find archived chats; new messages stay archived until you unarchive.';
 for(const [name,hash] of [['Saved','saved'],['Requests','alerts']]){const a=element('a','one-link',name);a.href='hub.html#'+hash;tools.append(a)}
}
threadButtons();
let linkRoom=new URLSearchParams(location.search).get('room'),linkMessage=new URLSearchParams(location.search).get('message');
function visitRoom(){
 if(!linkRoom||!me)return;
 const saved=archived;archived=!!threads.get(linkRoom)?.archived;const row=conversationRows().find(r=>r.id===linkRoom);
 if(!row){archived=saved;return}
 linkRoom='';threadButtons();history.replaceState({},'',location.pathname);openConversation(row)
}
function watchOne(uid){
 unsubsOne.push(onSnapshot(doc(db,'users',uid,'prefs','main'),s=>{pref={...defaults,...s.data()}}),
 onSnapshot(collection(db,'users',uid,'threads'),s=>{threads=new Map(s.docs.map(d=>[d.id,d.data()]));renderContacts();if(active?.ready)ack()}));
}
function messageNode(id){return [...$('messages').querySelectorAll('.message-row')].find(x=>x.dataset.id===id)}
function jump(id){const row=messageNode(id);if(row){row.scrollIntoView({block:'center'});row.classList.add('one-highlight');setTimeout(()=>row.classList.remove('one-highlight'),2000)}else if(more){const {body,dialog}=showDialog('Earlier message');body.append(element('p','one-note','This message is outside the loaded history.'),action('Look 40 messages further back',()=>{dialog.close();linkMessage=id;active?.loadOlder?.()}))}else toast('This message is no longer available.')}
function receipt(m){
 const date=m.createdAt?.toDate?.();if(!date)return 'Sending…';
 let label=date.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+(m.editedAt?' · Edited':'');
 if(m.senderId===me.uid){const s=signals.find(x=>x.id===active?.uid);label+=' · '+(s?.seen?.toMillis()>=+date?'Read':s?.delivered?.toMillis()>=+date?'Delivered':'Sent')}
 return label
}
function typing(){
 if(!active?.ready)return;
 const writers=signals.filter(s=>s.id!==me.uid&&Date.now()-Number(s.typing?.toMillis())<6000);
 $('typingStatus').textContent=writers.length>1?'Several people are typing…':writers.length?nameOf(memberProfile(writers[0].id))+' is typing…':'';
}
setInterval(typing,1300);
function ack(){
 const box=$('messages');if(!active?.ready||!renderedMessages.size||document.hidden||box.scrollHeight-box.clientHeight-box.scrollTop>110)return;
 const recent=[...renderedMessages.values()].reverse().find(m=>m.senderId!==me.uid&&m.createdAt);
 const ms=recent?.createdAt?.toMillis()||0;
 if(readAt>=ms&&!threads.get(active.id)?.unread)return;
 const id=active.id;readAt=ms;
 setDoc(threadRef(id),{unread:0,seen:serverTimestamp()},{merge:true}).catch(()=>{if(active?.id===id)readAt=0});
 if(pref.receipts&&recent)setDoc(signalRef(id),{seen:serverTimestamp()},{merge:true}).catch(()=>{})
}
$('messages').addEventListener('scroll',ack);document.addEventListener('visibilitychange',ack);
function retryChat(row,text){const e=element('div','emptylist',text);e.append(action('Retry',()=>openConversation(row)));$('messages').replaceChildren(e)}
function closeThread(){
 stopSignals?.();stopSignals=null;signals=[];firstUnread='';readAt=typingAt=0;more=false;hide('threadTools');$('typingStatus').textContent='';
}
function threadOpen(id,generation){
 hide('threadTools',false);$('messageInput').value=draft(id);resizeInput();$('unreadJump').hidden=true;
 stopSignals=onSnapshot(collection(db,'conversations',id,'signals'),snap=>{
 if(generation!==openGeneration)return;
 signals=snap.docs.map(d=>({id:d.id,...d.data()}));typing();
 for(const n of $('messages').querySelectorAll('.message-row')){const m=renderedMessages.get(n.dataset.id);if(m)n.querySelector('.stamp').textContent=receipt(m)}
 },()=>{});
 let delivered=0,first=true,loading=false,frozen=false,latest=[],older=[],liveStop=null,olderStops=[];
 const f={query,orderBy,limitToLast,limit,startAt,endBefore},ref=collection(db,'conversations',id,'messages');
 const lost=e=>{if(generation!==openGeneration)return;active.ready=false;renderedMessages.clear();document.querySelectorAll('dialog.one-dialog[open]').forEach(d=>d.close());liveStop?.();olderStops.forEach(stop=>stop());retryChat({...active},'Could not load this conversation. '+usefulError(e));setComposerEnabled(false)};
 const ordered=()=>mergePages([...older.map(s=>s.docs.map(d=>({id:d.id,...d.data()}))),latest.map(d=>({id:d.id,...d.data()}))]);
 const draw=()=>{
  if(generation!==openGeneration||!active?.ready)return;
  const values=ordered();more=(older.length?older.at(-1).docs.length:latest.length)>=PAGE;
 const incoming=values.filter(m=>m.senderId!==me.uid&&m.createdAt);
 if(first&&values.length){active.unreadOnOpen=incoming.filter(m=>m.createdAt.toMillis()>(threads.get(id)?.seen?.toMillis?.()||0)).length;active.openCutoff=incoming.at(-1)?.createdAt?.toMillis()||0}
 const unreadCount=active.unreadOnOpen||0,atOpen=incoming.filter(m=>m.createdAt.toMillis()<=active.openCutoff);
 firstUnread=unreadCount?atOpen[Math.max(0,atOpen.length-unreadCount)]?.id:'';$('unreadJump').hidden=!firstUnread;
 $('unreadJump').textContent=more&&unreadCount>atOpen.length?'Earlier unread':'First unread';
 renderMessages(values,first);first=false;
 if(linkMessage){const key=linkMessage;linkMessage='';requestAnimationFrame(()=>{if(generation===openGeneration)jump(key)})}
 const ms=incoming.at(-1)?.createdAt.toMillis()||0;
 if(ms>delivered){delivered=ms;setDoc(signalRef(id),{delivered:serverTimestamp()},{merge:true}).catch(()=>{})}
 ack()

  if(frozen&&latest.length>=LIVE_CAP){active.ready=false;setComposerEnabled(false);const banner=element('div','emptylist','This long-running chat needs a refresh.');banner.append(action('Refresh conversation',()=>{const box=$('messages');const anchor=[...box.querySelectorAll('.message-row')].find(x=>x.offsetTop+x.offsetHeight>=box.scrollTop);if(anchor)linkMessage=anchor.dataset.id;draft(id,$('messageInput').value);openConversation({...active})}));$('messages').append(banner)}
 };
 function watch(q,cb){let verified=false;return onSnapshot(q,{includeMetadataChanges:true},snap=>{if(generation!==openGeneration||snap.metadata.hasPendingWrites)return;if(snap.metadata.fromCache){if(verified)lost(Error('Connection lost. Reconnect to check your messages.'));return}verified=true;cb(snap)},lost)}
 liveStop=watch(latestPage(f,ref),s=>{latest=s.docs;draw()});
 stopMessages=()=>{liveStop?.();olderStops.forEach(stop=>stop());olderStops=[];older=[];latest=[]};
 active.loadOlder=()=>{
  if(loading||!more||generation!==openGeneration)return;
  const boundary=(older.length?older.at(-1).docs:latest)[0];if(!boundary){more=false;draw();return}
  loading=true;
  if(!frozen){frozen=true;liveStop?.();liveStop=watch(livePage(f,ref,boundary),s=>{latest=s.docs;draw()})}
  const index=older.length;older.push({docs:[]});
  olderStops.push(watch(earlierPage(f,ref,boundary),s=>{older[index]=s;loading=false;draw()}))
 };
}

$('unreadJump').onclick=()=>{if($('unreadJump').textContent==='Earlier unread')active?.loadOlder?.();else jump(firstUnread)};
$('chatTools').onclick=()=>{
 if(!active?.ready)return;const id=active.id,{body,dialog}=showDialog('Conversation'),row=element('div','one-line'),cfg=threads.get(id)||{};
 for(const [k,a,b] of [['pinned','Pin','Unpin'],['muted','Mute','Unmute'],['archived','Archive','Unarchive']])row.append(action(cfg[k]?b:a,async()=>{
 await setDoc(threadRef(id),{[k]:!cfg[k]},{merge:true});dialog.close();if(k==='archived'&&active?.id===id)resetConversation()
 }));
 const input=element('input'),list=element('div','one-stack'),searchLabel=element('label','one-field','Find in loaded messages');
 input.type='search';input.placeholder='Search text or attachment names';searchLabel.append(input);let media=false;
 const draw=()=>{list.replaceChildren();if(!active?.ready||active.id!==id||!navigator.onLine){list.append(element('p','one-note','Access cannot be confirmed.'));return}const q=input.value.trim().toLowerCase();
 for(const m of [...renderedMessages.values()].reverse()){
 if(media&&!m.photo&&!m.fileId&&!m.attachmentUrl)continue;
 if(!(m.text+' '+(m.attachmentName||'')).toLowerCase().includes(q))continue;
 const b=action(senderName(m)+' · '+(m.text||m.attachmentName||'Attachment').slice(0,155),()=>{dialog.close();jump(m.id)},'one-button one-result');list.append(b);if(media)mediaFor(list,m)
 }
 if(!list.childNodes.length)list.append(element('p','one-note','Nothing matches here.'))
 };
 const changed=()=>draw();document.addEventListener('gantum-messages-changed',changed);dialog.addEventListener('close',()=>{document.removeEventListener('gantum-messages-changed',changed);list.replaceChildren()},{once:true});input.oninput=draw;body.append(row,searchLabel,action('Show media & files',b=>{media=!media;b.textContent=media?'Show all messages':'Show media & files';draw()}));
 if(more)body.append(action('Load 40 earlier messages',()=>{dialog.close();active?.loadOlder?.()}));body.append(list);draw()
};
async function saveOne(t){
 closePop();try{await setDoc(doc(db,'users',me.uid,'saved',t.id+'~'+t.messageId),{room:t.id,message:t.messageId,at:serverTimestamp()});toast('In Saved messages.')}catch(e){toast(usefulError(e))}
}
function editOne(t){
 closePop();const {dialog,body}=showDialog('Edit message'),input=element('textarea'),label=element('label','one-field','Message');
 input.maxLength=2000;input.value=renderedMessages.get(t.messageId)?.text||'';label.append(input);body.append(label,action('Save changes',async()=>{
 if(!input.value.trim())throw Error('Enter some text.');await updateDoc(doc(db,'conversations',t.id,'messages',t.messageId),{text:input.value.trim(),editedAt:serverTimestamp()});dialog.close()
 }));input.focus()
}

function conversationRows(){
 const map=new Map();
 for(const c of contacts){if(blocked.has(c.uid))continue;const id=directId(me.uid,c.uid);const p=memberProfile(c.uid);map.set(id,{...conversations.get(id),id,type:"direct",uid:c.uid,title:nameOf(p),subtitle:p.username?"@"+p.username:"Contact"});loadProfile(c.uid)}
 for(const [id,c] of conversations){if(c.type==="group"){map.set(id,{...c,id,title:c.groupName||"Group chat",subtitle:c.participants.length+" members"})}else if(!map.has(id)){const uid=c.participants.find(u=>u!==me.uid);if(uid&&!blocked.has(uid)){const p=memberProfile(uid);map.set(id,{...c,id,type:"direct",uid,title:nameOf(p),subtitle:p.username?"@"+p.username:"Conversation"});loadProfile(uid)}}}
 return [...map.values()].filter(x=>!!threads.get(x.id)?.archived===archived).sort((a,b)=>Number(!!threads.get(b.id)?.pinned)-Number(!!threads.get(a.id)?.pinned)||convTime(b)-convTime(a)||a.title.localeCompare(b.title))
}
function renderContacts(){
 if(!me)return;const root=$("contactList");root.replaceChildren();const keyword=$("search").value.trim().toLowerCase().replace(/^@/,"");if(pendingRequests.length){const p=element("a","gPendingLink",pendingRequests.length+" contact request"+(pendingRequests.length===1?"":"s")+" pending");p.href="hub.html#alerts";root.append(p);for(const request of pendingRequests){loadProfile(request.to);const profile=profiles.get(request.to);root.append(element('div','gPendingLink',(profile?nameOf(profile):'Gantum member')+' · Request sent'))}}const rows=conversationRows().filter(r=>(r.title+" "+r.subtitle).toLowerCase().includes(keyword));
 for(const [type,label] of [["direct","Direct messages"],["group","Groups"]]){
  const matches=rows.filter(r=>r.type===type);root.append(element("div","sectionlabel",label));
  if(!matches.length){root.append(element("div","emptylist",keyword?"No matching conversations.":type==="group"?"No groups yet. Create one with the group button.":"No contacts yet. Add someone to start chatting."));continue}
  for(const row of matches){const item=element("button","contact"+(active?.id===row.id?" active":""));item.type="button";item.setAttribute("aria-label",row.title+", "+row.subtitle);if(active?.id===row.id)item.setAttribute("aria-current","true");const info=element("div","cinfo");info.append(element("div","cname",row.title),element("div","cemail",row.subtitle));const av=avatarFor(row.title,type==="group");if(type==="direct")paintAvatar(av,memberProfile(row.uid));const state={...threads.get(row.id)};if(row.lastSender&&row.lastSender!==me.uid&&(row.lastMessageAt?.toMillis?.()||0)>(state.seen?.toMillis?.()||0))state.unread=1;if(state.pinned||state.muted)info.lastChild.textContent+=(state.pinned?" · Pinned":"")+(state.muted?" · Muted":"");item.append(av,info);
   const recent=row.lastMessageAt?.toDate?.()
   if(recent){
    const sameDay=recent.toDateString()===new Date().toDateString()
    const stamp=element('time','gRecent',recent.toLocaleString(undefined,sameDay?{hour:'numeric',minute:'2-digit'}:{month:'short',day:'numeric'}))
    stamp.dateTime=recent.toISOString();stamp.title=recent.toLocaleString();info.prepend(stamp)
   }
   if(state.unread>0){item.append(element("span","one-unread",state.unread>99?"99+":state.unread));item.setAttribute("aria-label",row.title+", "+state.unread+" unread")}item.onclick=()=>openConversation(row);root.append(item)}
 }
}
$("search").oninput=renderContacts;
function renderHeader(){if(!active)return;const isGroup=active.type==="group",name=isGroup?active.groupName||active.title||"Group chat":nameOf(memberProfile(active.uid));$("chatName").textContent=name;$("chatAvatar").className="avatar"+(isGroup?" group":"");$("chatAvatar").replaceChildren();if(isGroup)$("chatAvatar").innerHTML=icon("group");else paintAvatar($("chatAvatar"),memberProfile(active.uid));const p=memberProfile(active.uid);$("chatStatus").textContent=isGroup?(active.participants?.length||0)+" members":[p.username?"@"+p.username:"Gantum contact",p.availability&&p.availability!=="hidden"?p.availability.charAt(0).toUpperCase()+p.availability.slice(1):"",p.statusMessage||""].filter(Boolean).join(" · ");hide("groupDetails",!isGroup);hide("blockContact",isGroup);hide("voiceCall",isGroup);hide("videoCall",isGroup);$("voiceCall").disabled=$("videoCall").disabled=isGroup||blocked.has(active.uid)||!contacts.some(c=>c.uid===active.uid)}
function resetComposer(){quoteTarget=null;hide("quoteBar");$("attachmentInput").value="";hide("attachNote");$("messageInput").value="";resizeInput();hideMentions();closePop();status()}
function resetConversation(){document.querySelectorAll('dialog.one-dialog[open]').forEach(d=>d.close());closeThread();openGeneration++;stopMessages?.();stopActiveProfile?.();stopActiveProfile=null;stopMessages=null;active=null;renderedMessages.clear();resetComposer();hide("chatHead");hide("messages");hide("composerShell");hide("welcome",false);$("layout").classList.remove("chatopen");renderContacts()}
$("back").onclick=resetConversation;
function setComposerEnabled(enabled){$("send").disabled=!enabled||sending;$("messageInput").disabled=!enabled;$("attachBtn").disabled=!enabled;$("emojiBtn").disabled=!enabled}
async function openConversation(row){
 if(!me||row.type==="direct"&&blocked.has(row.uid))return;if(active?.id===row.id&&active.ready){$("layout").classList.add("chatopen");return}
 closeThread();const generation=++openGeneration;stopMessages?.();stopActiveProfile?.();stopActiveProfile=null;stopMessages=null;resetComposer();renderedMessages=new Map();
 active={...row,ready:false};if(row.type==="group"){active={...active,...(conversations.get(row.id)||row),id:row.id};for(const uid of active.participants)loadProfile(uid)}else {loadProfile(row.uid);stopActiveProfile=onSnapshot(doc(db,"profiles",row.uid),snap=>{if(snap.exists()){profiles.set(row.uid,{...snap.data(),uid:row.uid});if(active?.uid===row.uid){renderHeader();renderContacts()}}},console.warn)}
 hide("welcome");hide("chatHead",false);hide("messages",false);hide("composerShell",false);$("layout").classList.add("chatopen");$("messages").replaceChildren(element("div","emptylist","Loading conversation…"));setComposerEnabled(false);renderHeader();renderContacts();firstSnapshot=true;
 try{
  const id=row.id,ref=doc(db,"conversations",id);
  if(row.type==="direct"&&!conversations.has(id)){try{await setDoc(ref,{participants:[me.uid,row.uid].sort(),updatedAt:serverTimestamp()},{merge:true})}catch(e){const existing=await getDoc(ref).catch(()=>null);if(!existing?.exists())throw e}}
  if(generation!==openGeneration)return;active.ready=true;setComposerEnabled(true);
  threadOpen(id,generation);announcePending(id);


 }catch(e){if(generation!==openGeneration)return;retryChat(row,"Could not open this conversation. "+usefulError(e));setComposerEnabled(false)}
}
function addContactDialog(){if(!me)return;$("addForm").reset();setFeedback("feedback","");openDialog("contactModal");$("contactEmail").focus()}
$("addContact").onclick=$("welcomeAdd").onclick=addContactDialog;
$("addForm").onsubmit=async e=>{
 e.preventDefault();if(!me)return;const term=$("contactEmail").value.trim(),lower=term.toLowerCase();if(!term)return;$("addSubmit").disabled=true;setFeedback("feedback","Looking for that account…");
 try{
  let p=await byUsername(term);
  if(!p&&!term.startsWith("@")){const snap=await getDocs(query(collection(db,"profiles"),where("discoverable","==",true),where("displayName","==",term)));if(snap.size>1){setFeedback("feedback","More than one account matches. Use their unique @username.",true);return}if(!snap.empty)p={...snap.docs[0].data(),uid:snap.docs[0].id}}
  if(!p){setFeedback("feedback","No match. Ask them to sign in to the updated Gantum and share their username.",true);return}
  if(p.uid===me.uid){setFeedback("feedback","That is your account.",true);return}if(blocked.has(p.uid)){setFeedback("feedback","Unblock this account in your profile settings first.",true);return}
  if(contacts.some(c=>c.uid===p.uid)){setFeedback('feedback','You are already connected. Open your conversation.');return}
  if(pendingRequests.some(r=>r.to===p.uid)){setFeedback('feedback','Request sent. Waiting for this person to accept.');return}
  try{await api('contact',{target:p.uid})}catch(e){const request=await getDocFromServer(doc(db,'oneInvites','contact~'+me.uid+'~'+p.uid)).catch(()=>null);if(request?.data()?.status==='pending'){setFeedback('feedback','Request sent. Waiting for this person to accept.');return}throw e}
  closeDialog('contactModal');toast('Request sent. They can accept in Notifications.');


 }catch(e){setFeedback("feedback",usefulError(e),true)}finally{$("addSubmit").disabled=false}
};
function updateGroupCount(){$("selectionCount").textContent="("+selectedMembers.size+" selected)";$("createGroup").disabled=selectedMembers.size<2||selectedMembers.size>19}
function renderGroupPicker(){const root=$("memberPicker");root.replaceChildren();const key=$("groupSearch").value.trim().toLowerCase().replace(/^@/,"");const rows=contacts.map(c=>({...c,...memberProfile(c.uid)})).filter(c=>c.uid!==me.uid&&!blocked.has(c.uid)&&(nameOf(c)+" "+(c.username||"")).toLowerCase().includes(key)).sort((a,b)=>nameOf(a).localeCompare(nameOf(b)));if(!rows.length){root.append(element("div","emptylist",contacts.length?"No matching contacts.":"Add contacts before creating a group."))}for(const c of rows){const row=element("label","member-row"),check=element("input");check.type="checkbox";check.checked=selectedMembers.has(c.uid);check.onchange=()=>{if(check.checked&&selectedMembers.size>=19){check.checked=false;setFeedback("groupFeedback","A group supports up to 20 people, including you.",true);return}if(check.checked)selectedMembers.add(c.uid);else selectedMembers.delete(c.uid);setFeedback("groupFeedback","");updateGroupCount()};const info=element("div","cinfo");info.append(element("div","cname",nameOf(c)),element("div","cemail",c.username?"@"+c.username:"Contact"));row.append(avatarFor(nameOf(c)),info,check);root.append(row)}updateGroupCount()}
function newGroupDialog(){if(!me)return;selectedMembers.clear();$("groupForm").reset();setFeedback("groupFeedback","");renderGroupPicker();openDialog("groupModal");$("groupName").focus()}
$("newGroup").onclick=$("welcomeGroup").onclick=newGroupDialog;$("groupSearch").oninput=renderGroupPicker;
$("groupForm").onsubmit=async e=>{
 e.preventDefault();const groupName=$("groupName").value.trim();if(!me||!groupName||selectedMembers.size<2||selectedMembers.size>19)return;
 const members=[me.uid,...[...selectedMembers].filter(uid=>contacts.some(c=>c.uid===uid)&&!blocked.has(uid))];if(members.length<3){setFeedback("groupFeedback","Select at least two saved contacts.",true);return}
 $("createGroup").disabled=true;setFeedback("groupFeedback","Creating your group…");
 try{
  const result=await api('group',{name:groupName,members:members.slice(1)});closeDialog('groupModal');toast(result.failed?'Group created. '+result.failed+' invitations could not be sent.':'Group created. Invited members can join from Notifications.');


 }catch(e){setFeedback("groupFeedback",usefulError(e),true)}finally{updateGroupCount()}
};
$("groupDetails").onclick=()=>{if(active?.type!=="group")return;$("detailsTitle").textContent=active.groupName;$("detailsSubtitle").textContent=active.participants.length+" members · Only members can access this conversation.";$("detailsMembers").replaceChildren();for(const p of mentionMembers()){const row=element("div","member-row"),info=element("div","cinfo");info.append(element("div","cname",p.name+(p.uid===me.uid?" (you)":"")),element("div","cemail","@"+p.handle));row.append(avatarFor(p.name),info);$("detailsMembers").append(row)}openDialog("detailsModal")};
$("leaveGroup").onclick=()=>{if(active?.type!=="group")return;const id=active.id;closeDialog("detailsModal");askConfirm("Leave group?","You will no longer have access to this conversation or its future messages. Your previously sent messages will remain for other members.","Leave group",async()=>{try{await updateDoc(doc(db,"conversations",id),{participants:arrayRemove(me.uid),updatedAt:serverTimestamp()});if(active?.id===id)resetConversation();toast("You left the group.")}catch(e){toast(usefulError(e))}})};
function senderName(m){if(m.senderId===me?.uid)return nameOf(myProfile);const p=memberProfile(m.senderId);return p.displayName||p.username||m.senderName||"Gantum member"}
function renderText(root,text,m){const s=String(text||"");if(active?.type!=="group"||!Array.isArray(m.mentions)||!m.mentions.length){root.textContent=s;return}const handles=new Map(mentionMembers().filter(p=>m.mentions.includes(p.uid)).map(p=>[p.handle.toLowerCase(),p]));let pos=0;for(const match of s.matchAll(/(^|[^\w@])@([a-z0-9_]+)/gi)){const p=handles.get(match[2].toLowerCase());if(!p)continue;const start=match.index+match[1].length;root.append(document.createTextNode(s.slice(pos,start)),element("span","mention",s.slice(start,start+1+match[2].length)));pos=start+1+match[2].length}root.append(document.createTextNode(s.slice(pos)))}
function mediaFor(b,m){if(m.photo)return photoView(b,m.photo,m.attachmentName);if(m.fileId)return privateView(b,m.fileId,m.attachmentName);const url=safeURL(m.attachmentUrl);if(!url)return;const type=m.attachmentType||"";if(type.startsWith("image/")){const image=element("img","media-preview");image.src=url;image.alt=m.attachmentName||"Shared image";image.loading="lazy";image.referrerPolicy="no-referrer";b.append(image)}else if(type.startsWith("video/")){const video=element("video","media-preview");video.src=url;video.controls=true;video.preload="metadata";b.append(video)}const link=element("a","attachment","📎 "+(m.attachmentName||"Open attachment"));link.href=url;link.target="_blank";link.rel="noopener noreferrer";b.append(link)}
function targetFor(m){return{id:active.id,messageId:m.id,author:senderName(m),text:m.text||m.attachmentName||"Attachment",isMine:m.senderId===me.uid}}
function reactionChips(row,m){
 const reactions=m.reactions||{},items=new Map();for(const [uid,r] of Object.entries(reactions)){if(!r||typeof r.value!=="string"||!["emoji","gif"].includes(r.kind)||r.kind==="gif"&&!safeURL(r.value))continue;const key=r.kind+":"+r.value;if(!items.has(key))items.set(key,{r,uids:[]});items.get(key).uids.push(uid)}
 if(!items.size)return;const bubble=element("div","reaction-bubble");for(const {r,uids} of items.values()){const mine=uids.includes(me.uid),chip=element("button","reaction"+(mine?" mine-reaction":""));chip.type="button";chip.title=uids.map(uid=>uid===me.uid?"You":nameOf(memberProfile(uid))).join(", ")+(mine?" · Remove your reaction":" · React");chip.setAttribute("aria-label",(mine?"Remove ":"Add ")+(r.kind==="gif"?"GIF reaction":r.value+" reaction"));chip.setAttribute("aria-pressed",String(mine));if(r.kind==="gif"){const im=element("img");im.src=safeURL(r.value);im.alt="GIF reaction";im.loading="lazy";im.referrerPolicy="no-referrer";chip.append(im)}else chip.append(document.createTextNode(r.value));if(uids.length>1)chip.append(element("small","",String(uids.length)));const target=targetFor(m);chip.onclick=()=>setReaction(target,mine?null:r);bubble.append(chip)}row.append(bubble)
}
function renderMessages(values,forceBottom=false){
 if(!active)return;const box=$("messages"),oldTop=box.scrollTop,nearBottom=box.scrollHeight-box.clientHeight-oldTop<100,shouldScroll=forceBottom||nearBottom;
 const beforeNodes=[...box.querySelectorAll(".message-row")];const firstVisible=beforeNodes.find(n=>n.offsetTop+n.offsetHeight>=oldTop);const anchor=firstVisible?{id:firstVisible.dataset.id,offset:firstVisible.offsetTop-oldTop}:null;
 renderedMessages=new Map(values.map(m=>[m.id,m]));closePop();const fragment=document.createDocumentFragment();
 if(!values.length)fragment.append(element("div","emptylist",active.type==="group"?"Your group is ready. Send a message to start the conversation.":"No messages yet. Say hello!"));
 if(more)fragment.append(action('Load earlier messages',()=>active?.loadOlder?.()));let day='';
 for(const m of values){const today=(m.createdAt?.toDate?.()||new Date()).toLocaleDateString([],{dateStyle:'medium'});if(today!==day){fragment.append(element('div','one-date',today));day=today}const mine=m.senderId===me.uid,target=targetFor(m),row=element("article","message-row"+(mine?" mine":""));row.dataset.id=m.id;if(active.type==="group"&&!mine)row.append(element("div","sender-name",senderName(m)));
  if(active.type==="group"&&!mine&&Array.isArray(m.mentions)&&m.mentions.includes(me.uid)){row.classList.add("mentioned-you");row.append(element("div","mention-notice","Mentioned you"))}
  const line=element("div","message-line"),bubble=element("div","bubble");if(m.deleted){bubble.append(element("div","deleted","This message was deleted"))}else{if(m.quoteText){const q=element("button","quote-preview"),author=element("strong","",m.quoteSenderName||"Reply"),content=element("span","",m.quoteText);q.type="button";q.append(author,content);q.onclick=()=>{const original=[...box.querySelectorAll(".message-row")].find(n=>n.dataset.id===m.quoteMessageId);if(original)original.scrollIntoView({behavior:"smooth",block:"center"});else toast("The original message is no longer available.")};bubble.append(q)}const text=element("div","message-body");renderText(text,m.text,m);bubble.append(text);mediaFor(bubble,m)}
  bubble.append(element("div","stamp",receipt(m)));line.append(bubble);
  if(!m.deleted){const actions=element("div","message-options");let more;more=button("Message options","more",()=>showMessageMenu(more,target));more.setAttribute("aria-haspopup","menu");more.setAttribute("aria-expanded","false");actions.append(more);line.append(actions)}
  row.append(line);if(!m.deleted)reactionChips(row,m);fragment.append(row)
 }
 box.replaceChildren(fragment);document.dispatchEvent(new Event('gantum-messages-changed'));
 // Keep the reading position when older messages are being read; autoscroll only at bottom/new chat.
 if(shouldScroll)box.scrollTop=box.scrollHeight;else if(anchor){const node=[...box.querySelectorAll(".message-row")].find(n=>n.dataset.id===anchor.id);box.scrollTop=node?node.offsetTop-anchor.offset:oldTop}else box.scrollTop=oldTop;
 if(shouldScroll){const id=active.id;requestAnimationFrame(()=>{if(active?.id===id&&box.scrollHeight-box.clientHeight-box.scrollTop<150)box.scrollTop=box.scrollHeight})}
}
function closePop(){if(popAnchor)popAnchor.setAttribute("aria-expanded","false");popAnchor=null;hide("popover");$("popover").replaceChildren()}
function showPop(anchor,content){closePop();const pop=$("popover");pop.className="pop";pop.append(content);popAnchor=anchor;anchor.setAttribute("aria-expanded","true");const r=anchor.getBoundingClientRect();const x=Math.max(8,Math.min(r.right-pop.offsetWidth,window.innerWidth-pop.offsetWidth-8));const y=r.top>=pop.offsetHeight+12?r.top-pop.offsetHeight-6:Math.min(r.bottom+6,window.innerHeight-pop.offsetHeight-8);pop.style.left=x+"px";pop.style.top=Math.max(8,y)+"px"}
document.addEventListener("pointerdown",e=>{if(popAnchor&&!$("popover").contains(e.target)&&!popAnchor.contains(e.target))closePop()},true);
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closePop();hideMentions()}});
window.addEventListener("resize",closePop);$("messages").addEventListener("scroll",()=>{if(popAnchor&&$("messages").contains(popAnchor))closePop()});
function menuItem(label,ico,action,danger=false){const b=button(label,ico,action,"menuitem"+(danger?" danger":""));b.append(document.createTextNode(label));b.setAttribute("role","menuitem");return b}
function showMessageMenu(anchor,target){if(popAnchor===anchor){closePop();return}const menu=element("div");menu.setAttribute("role","menu");menu.append(menuItem("React","smile",()=>showEmojiPicker(anchor,target)),menuItem("Reply","reply",()=>{closePop();startQuote(target)}),menuItem("Copy message","copy",async()=>{closePop();try{await navigator.clipboard.writeText(target.text);toast("Copied message.")}catch{toast("Copy was unavailable.")}}));menu.append(menuItem('Save message','chat',()=>saveOne(target)));if(target.isMine&&renderedMessages.get(target.messageId)?.text)menu.append(menuItem('Edit message','more',()=>editOne(target)));if(target.isMine)menu.append(menuItem("Delete message","trash",()=>{closePop();askConfirm("Delete message?","This removes the message for everyone. Existing quoted replies and downloaded files may remain.","Delete",async()=>{try{await deleteDoc(doc(db,"conversations",target.id,"messages",target.messageId));toast("Message deleted.")}catch(e){toast(usefulError(e))}})},true));showPop(anchor,menu)}
const emojis=["😀","😃","😄","😁","😆","😅","😂","🤣","😊","🙂","🙃","😉","😍","🥰","😘","😎","🤩","🥳","😇","🤔","😐","😮","😯","😴","😢","😭","🥹","😤","😡","😱","🤯","😬","🫠","👍","👎","👏","🙌","🤝","🙏","✌️","🫶","💪","👀","❤️","💚","💙","💜","💔","🔥","✨","⭐","💯","🎉","🎊","🏆","🎯","⚡","🚀","🍀","🌈","🎵","💬","✅","❌","🫡","🤷","🤗","🤍","🧡","🖤","💡","🎁","🥇","🤍","👋","💀"];
function showEmojiPicker(anchor,target=null){const panel=element("div","picker");panel.append(element("h3","",target?"React to message":"Choose an emoji"));const grid=element("div","emoji-grid");function choose(value){if(!value.trim())return;closePop();if(target){const existing=renderedMessages.get(target.messageId)?.reactions?.[me.uid];setReaction(target,existing?.kind==="emoji"&&existing.value===value?null:{kind:"emoji",value})}else insertText(value)}for(const e of [...new Set(emojis)]){const b=element("button","",e);b.type="button";b.setAttribute("aria-label",e);b.onclick=()=>choose(e);grid.append(b)}panel.append(grid);
 const form=element("form","picker-form"),input=element("input"),submit=element("button","smallbtn","Use");input.placeholder="Or type/paste any emoji";input.maxLength=32;input.setAttribute("aria-label","Custom emoji");submit.type="submit";form.append(input,submit);form.onsubmit=e=>{e.preventDefault();if(!input.value.trim())return;if(!/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(input.value)){input.setCustomValidity("Enter an emoji.");input.reportValidity();return}choose(input.value.trim())};input.oninput=()=>input.setCustomValidity("");panel.append(form);
 if(target){const gifForm=element("form","picker-form"),gif=element("input"),send=element("button","smallbtn","GIF");gif.type="url";gif.placeholder="Direct HTTPS GIF / WebP URL";gif.setAttribute("aria-label","GIF reaction URL");send.type="submit";gifForm.append(gif,send);gifForm.onsubmit=e=>{e.preventDefault();const url=safeURL(gif.value.trim());if(!url||! /\.(gif|webp)$/i.test(new URL(url).pathname)){gif.setCustomValidity("Paste a direct HTTPS GIF or WebP image URL.");gif.reportValidity();return}closePop();setReaction(target,{kind:"gif",value:url})};gif.oninput=()=>gif.setCustomValidity("");panel.append(gifForm,element("div","picker-copy","GIF reactions load from their external image host."))}
 showPop(anchor,panel)}
async function setReaction(target,reaction){if(!me)return;try{const field=new FieldPath("reactions",me.uid);await updateDoc(doc(db,"conversations",target.id,"messages",target.messageId),field,reaction||deleteField())}catch(e){toast(usefulError(e))}}
function startQuote(target){if(active?.id!==target.id)return;quoteTarget=target;$("quoteAuthor").textContent="Replying to "+target.author;$("quoteText").textContent=target.text;hide("quoteBar",false);$("messageInput").focus()}
$("cancelQuote").onclick=()=>{quoteTarget=null;hide("quoteBar");$("messageInput").focus()};
function resizeInput(){const inp=$("messageInput");inp.style.height="auto";inp.style.height=Math.min(112,Math.max(47,inp.scrollHeight+2))+"px"}
function insertText(value){const inp=$("messageInput"),start=inp.selectionStart??inp.value.length,end=inp.selectionEnd??start;if(inp.value.length-(end-start)+value.length>2000)return;inp.setRangeText(value,start,end,"end");inp.focus();resizeInput();updateMentions()}
$("emojiBtn").onclick=()=>{if(popAnchor===$("emojiBtn"))closePop();else showEmojiPicker($("emojiBtn"))};
$("attachBtn").onclick=()=>$("attachmentInput").click();$("attachmentInput").onchange=()=>{const f=$("attachmentInput").files[0];hide("attachNote",!f);$("fileText").textContent=f?f.name+" · "+(f.size/1024/1024).toFixed(1)+" MB":""};$("cancelAttachment").onclick=()=>{$("attachmentInput").value="";hide("attachNote")};
function hideMentions(){mentionOptions=[];mentionRange=null;hide("mentionPanel");$("mentionPanel").replaceChildren();$("messageInput").removeAttribute("aria-activedescendant")}
function updateMentions(){
 const inp=$("messageInput");if(active?.type!=="group"){hideMentions();return}const pos=inp.selectionStart,before=inp.value.slice(0,pos),match=before.match(/(?:^|\s)@([a-z0-9_]*)$/i);if(!match){hideMentions();return}const term=match[1].toLowerCase();mentionRange={start:pos-match[1].length-1,end:pos};mentionOptions=mentionMembers().filter(m=>m.uid!==me.uid&&(m.handle.toLowerCase().startsWith(term)||m.name.toLowerCase().includes(term))).slice(0,12);if(!mentionOptions.length){hideMentions();return}mentionIndex=0;renderMentions();
}
function renderMentions(){const root=$("mentionPanel");root.replaceChildren();mentionOptions.forEach((m,i)=>{const row=element("button","mention-option"+(i===mentionIndex?" selected":""));row.type="button";row.id="mention-"+i;row.setAttribute("role","option");row.setAttribute("aria-selected",String(i===mentionIndex));const info=element("div","cinfo");info.append(element("div","cname",m.name),element("div","cemail","@"+m.handle));row.append(avatarFor(m.name),info);row.onmousedown=e=>e.preventDefault();row.onclick=()=>selectMention(m);root.append(row)});hide("mentionPanel",false);$("messageInput").setAttribute("aria-activedescendant","mention-"+mentionIndex);root.children[mentionIndex]?.scrollIntoView({block:"nearest"})}
function selectMention(member){if(!mentionRange)return;const inp=$("messageInput");const text="@"+member.handle+" ";if(inp.value.length-(mentionRange.end-mentionRange.start)+text.length>2000)return;inp.setRangeText(text,mentionRange.start,mentionRange.end,"end");hideMentions();resizeInput();inp.focus()}
$("messageInput").oninput=()=>{typeNow();resizeInput();updateMentions()};
$("messageInput").onclick=updateMentions;
$("messageInput").onkeydown=e=>{if(e.isComposing)return;if(mentionOptions.length){if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();mentionIndex=(mentionIndex+(e.key==="ArrowDown"?1:-1)+mentionOptions.length)%mentionOptions.length;renderMentions();return}if(e.key==="Enter"&&!e.shiftKey||e.key==="Tab"){e.preventDefault();selectMention(mentionOptions[mentionIndex]);return}if(e.key==="Escape"){e.preventDefault();hideMentions();return}}if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("composer").requestSubmit()}};
function mentionsIn(text,chat){if(chat.type!=="group")return[];const handles=new Map(mentionMembers(chat).filter(m=>m.uid!==me.uid).map(m=>[m.handle.toLowerCase(),m.uid]));const ids=[];for(const m of text.matchAll(/(?:^|[^\w@])@([a-z0-9_]+)/gi)){const uid=handles.get(m[1].toLowerCase());if(uid&&!ids.includes(uid))ids.push(uid)}return ids}
function retryKey(uid,room){return 'gantum.pending.'+uid+'.'+room}
function pendingRecord(uid,room){try{const x=JSON.parse(sessionStorage.getItem(retryKey(uid,room))||'null');return x&&/^[A-Za-z0-9]{20}$/.test(x.id)&&Date.now()-x.at<86400000?x:null}catch{return null}}
async function fingerprint(raw,file,quote){
 if(!globalThis.crypto?.subtle)return '';
 const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 // Preserve the previous plain-text fingerprint format for an older uncertain send.
 if(!file&&!quote)return hash(new TextEncoder().encode(raw));
 const fileHash=file?await hash(await file.arrayBuffer()):'';
 return hash(new TextEncoder().encode(JSON.stringify([raw,fileHash,quote?.messageId||''])))
}
function recoverId(uid,room,digest){
 try{const key=retryKey(uid,room),old=JSON.parse(sessionStorage.getItem(key)||'null');if(old?.digest===digest&&Date.now()-old.at<86400000&&/^[A-Za-z0-9]{20}$/.test(old.id))return old.id}catch{}
 return doc(collection(db,'conversations',room,'messages')).id
}
function announcePending(id){
 const p=pendingSends.get(id);if(active?.id!==id)return;
 if(!p){const uid=me.uid,saved=pendingRecord(uid,id);if(!saved)return;
  status('Earlier send not confirmed. '+(saved.attachment?'Reselect the original photo. ':'')+(saved.quoted?'Select the original reply again. ':'')+'Keep the original caption or message, then retry. The same send ID is retained in this tab.',true);
  const check=action('Check earlier send',async()=>{
   const snap=await getDocFromServer(doc(db,'conversations',id,'messages',saved.id));
   if(active?.id!==id||me?.uid!==uid||pendingRecord(uid,id)?.id!==saved.id)return;
   if(snap.exists()&&snap.data().senderId===uid){try{sessionStorage.removeItem(retryKey(uid,id))}catch{}status('Earlier message was sent. Your draft is kept; clear it if you do not want to send again.');return}
   status('The earlier send is not confirmed by the server. Retry the same text or reselect the original file.',true);
   $('composerStatus').append(document.createTextNode(' '),action('Discard retry',()=>{if(confirm('Discard this retry? An unconfirmed message may still arrive. Continue only if you intend to start a new message.')){try{sessionStorage.removeItem(retryKey(uid,id))}catch{}status('Retry discarded. Your draft is kept.')}}))
  });$('composerStatus').append(document.createTextNode(' '),check);return}
 status('Send not confirmed. Retry the earlier message; your draft will be kept.',true);
 const retry=action('Retry send',()=>attempt(p));$('composerStatus').append(document.createTextNode(' '),retry)
}
async function attempt(p){
 if(sending||!active?.ready||active.id!==p.room||me?.uid!==p.uid)return;
 sending=true;$('send').disabled=true;hideMentions();closePop();status(p.file&&!p.payload.photo?'Preparing attachment…':'Sending…');
 try{
  if(p.file&&!p.payload.photo){const f=await privateUpload(p.file,'chat',p.room);p.payload.photo=f.photo;p.payload.attachmentName=f.name;p.payload.attachmentType=f.type}
  await withDeadline(commitMessage({db,doc,runTransaction,serverTimestamp,uid:p.uid,room:p.room,id:p.id,payload:p.payload}));
  pendingSends.delete(p.room);try{sessionStorage.removeItem(retryKey(p.uid,p.room))}catch{}
  if(me?.uid===p.uid&&draft(p.room)===p.raw)draft(p.room,'');
  if(active?.id===p.room&&me?.uid===p.uid){
   if($('messageInput').value===p.raw){$('messageInput').value='';resizeInput()}
   if($('attachmentInput').files[0]===p.file){$('attachmentInput').value='';hide('attachNote')}
   if(quoteTarget===p.quote){quoteTarget=null;hide('quoteBar')}
   status();$('messages').scrollTop=$('messages').scrollHeight
  }
 }catch(err){if(active?.id===p.room&&me?.uid===p.uid){announcePending(p.room);$('composerStatus').append(document.createTextNode(' '+(err?.code==='permission-denied'?'Check access and wait one second between sends.':usefulError(err))))}}
 finally{sending=false;$('send').disabled=!active?.ready}
}
$('composer').onsubmit=async e=>{
 e.preventDefault();if(!me||!active?.ready||sending)return;
 const room=active.id,uid=me.uid,raw=$('messageInput').value,text=raw.trim(),file=$('attachmentInput').files[0],quote=quoteTarget;
 if(pendingSends.has(room)){return attempt(pendingSends.get(room))}
 if(!text&&!file)return;if(file&&file.size>8*1024*1024){status('Choose a photo under 8 MB.',true);return}
 let digest='';sending=true;try{digest=await fingerprint(raw,file,quote)}catch{status('Could not prepare this send. Try selecting the file again.',true);return}finally{sending=false}
 if(me?.uid!==uid||active?.id!==room)return;
 const saved=pendingRecord(uid,room);
 if(saved&&(!digest||saved.digest!==digest)){
  announcePending(room);return
 }
 const id=digest?recoverId(uid,room,digest):doc(collection(db,'conversations',room,'messages')).id;
 const payload={senderId:uid,senderName:nameOf(myProfile).slice(0,200),text,reactions:{},mentions:mentionsIn(text,active)};
 if(quote&&quote.id===room){payload.quoteMessageId=quote.messageId;payload.quoteText=quote.text.slice(0,500);payload.quoteSenderName=quote.author.slice(0,100)}
 const pending={uid,room,id,raw,file,quote,payload};pendingSends.set(room,pending);draft(room,raw);
 // Persist only an ID and draft fingerprint, not an additional copy of message content.
 if(digest)try{sessionStorage.setItem(retryKey(uid,room),JSON.stringify({id,digest,attachment:!!file,quoted:!!quote,at:Date.now()}))}catch{}
 return attempt(pending)
};
function stopAll(){pendingSends.clear();pendingRequests=[];unsubsOne.splice(0).forEach(f=>f());closeThread();threads.clear();calls.stop();stopContacts?.();stopConversations?.();stopMessages?.();stopBlocks?.();stopOwn?.();stopActiveProfile?.();stopContacts=stopConversations=stopMessages=stopBlocks=stopOwn=stopActiveProfile=null}
$("logout").onclick=async()=>{try{await calls.hangup("ended");await signOut(auth);location.replace("signin.html")}catch(e){toast(usefulError(e))}};
$("voiceCall").onclick=()=>{if(active?.type==="direct"&&contacts.some(c=>c.uid===active.uid)&&!blocked.has(active.uid))calls.prepare(active.uid,"voice",memberProfile(active.uid))};
$("videoCall").onclick=()=>{if(active?.type==="direct"&&contacts.some(c=>c.uid===active.uid)&&!blocked.has(active.uid))calls.prepare(active.uid,"video",memberProfile(active.uid))};
$("blockContact").onclick=()=>{if(active?.type!=="direct")return;const uid=active.uid;askConfirm("Block this contact?","New direct messages, calls, follows and reactions between you will be blocked. You can unblock the account in profile settings. Existing shared groups are unaffected.","Block",async()=>{try{await blockMember(me.uid,uid);blocked.add(uid);calls.handleBlocks(blocked);if(active?.uid===uid)resetConversation();renderContacts();toast("Contact blocked.")}catch(e){toast(usefulError(e))}})};
let pendingRequests=[];
function startListeners(user){watchOne(user.uid);
 unsubsOne.push(onSnapshot(query(collection(db,'oneInvites'),where('from','==',user.uid),where('status','==','pending')),{includeMetadataChanges:true},snap=>{
 if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
 pendingRequests=snap.docs.map(d=>d.data()).filter(d=>d.kind==='contact');renderContacts()
 },()=>{pendingRequests=[];renderContacts()}));
 stopBlocks=watchBlocks(user.uid,ids=>{blocked=ids;calls.handleBlocks(ids);if(active?.type==="direct"&&ids.has(active.uid))resetConversation();renderContacts();if($("groupModal").open)renderGroupPicker()},err=>toast(usefulError(err)));
 stopOwn=watchOwn(user.uid,p=>{myProfile=p;paintAvatar($("myAvatar"),p);$("accountEmail").textContent=nameOf(p);renderContacts()});

 stopContacts=onSnapshot(collection(db,"users",user.uid,"contacts"),{includeMetadataChanges:true},snap=>{if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;contacts=snap.docs.map(d=>({uid:d.id,...d.data()}));visitRoom();renderContacts();if(active)renderHeader();if($("groupModal").open)renderGroupPicker()},err=>{console.error(err);$("contactList").replaceChildren(element("div","emptylist","Contacts could not load. "+usefulError(err)))});
 stopConversations=onSnapshot(query(collection(db,"conversations"),where("participants","array-contains",user.uid)),{includeMetadataChanges:true},snap=>{if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
  conversations=new Map(snap.docs.map(d=>[d.id,{...d.data(),id:d.id}]));visitRoom();
  if(active?.type==="group"){const updated=conversations.get(active.id);if(updated){active={...active,...updated};renderHeader()}else if(active.ready&&!snap.metadata.fromCache){resetConversation();toast("You are no longer a member of this group.")}}
  renderContacts();
 },err=>{console.error(err);toast("Could not load groups. "+usefulError(err))});
}
addEventListener('offline',()=>{if(active){resetConversation();toast('Connection lost. Reconnect to check your messages.')}});
await auth.authStateReady();
onAuthStateChanged(auth,async user=>{
 if(!user){stopAll();me=null;location.replace("signin.html");return}if(me?.uid===user.uid)return;stopAll();resetConversation();contacts=[];conversations.clear();profiles.clear();blocked.clear();me=user;$("accountEmail").textContent=user.displayName||user.email||"Signed in";$("myAvatar").textContent=initials(user.displayName||user.email);$("logout").disabled=false;
 try{
  myProfile=await ensureProfile(user);if(auth.currentUser?.uid!==user.uid)return;paintAvatar($("myAvatar"),myProfile);$("accountEmail").textContent=nameOf(myProfile);
  for(const id of ["addContact","newGroup","welcomeAdd","welcomeGroup"])$(id).disabled=false;
  startListeners(user);calls.start(user);if(new URLSearchParams(location.search).get('add')==='1'){history.replaceState({},'',location.pathname);addContactDialog()}
 }catch(e){$("contactList").replaceChildren(element("div","emptylist","Could not connect to Firestore. "+usefulError(e)),action("Retry",()=>location.reload()))}
});