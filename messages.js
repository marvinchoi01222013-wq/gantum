import {CallController} from "./calls.js?v=20261220-4";
import {auth,db,onAuthStateChanged,signOut,ensureProfile,readProfile,byUsername,watchOwn,watchBlocks,blockMember,avatar as paintAvatar} from "./account.js";
import { doc, setDoc, getDoc, collection, query, where, getDocs, addDoc, onSnapshot, orderBy, serverTimestamp, updateDoc, deleteDoc, deleteField, writeBatch, arrayRemove, FieldPath } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const $=id=>document.getElementById(id);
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
const CLOUDINARY_CLOUD_NAME="beglmhlk",CLOUDINARY_UPLOAD_PRESET="gantum_media";
async function uploadToCloudinary(file){
 const form=new FormData();form.append("file",file);form.append("upload_preset",CLOUDINARY_UPLOAD_PRESET);
 const response=await fetch('https://api.cloudinary.com/v1_1/'+CLOUDINARY_CLOUD_NAME+'/auto/upload',{method:"POST",body:form});
 const result=await response.json();if(!response.ok||!result.secure_url)throw new Error(result.error?.message||"Media upload failed");return result.secure_url;
}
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
function usefulError(e){console.error(e);return e?.code==="permission-denied"?"Access denied. Check the updated Firestore rules.":e?.code==="unavailable"?"Connection unavailable. Please retry.":"Something went wrong. Please try again."}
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
function loadProfile(uid){if(!uid||uid===me?.uid||profiles.has(uid)||pendingProfiles.has(uid))return;pendingProfiles.add(uid);readProfile(uid).then(p=>{if(p){profiles.set(uid,p);renderContacts();if(active){renderHeader();if(active.type==="group"&&renderedMessages.size)renderMessages([...renderedMessages.values()],false)}}}).catch(console.warn).finally(()=>pendingProfiles.delete(uid))}
function convTime(c){return c?.updatedAt?.toMillis?.()||0}
function avatarFor(name,group=false){const av=element("div","avatar"+(group?" group":""));if(group)av.innerHTML=icon("group");else av.textContent=initials(name);return av}
function conversationRows(){
 const map=new Map();
 for(const c of contacts){if(blocked.has(c.uid))continue;const id=directId(me.uid,c.uid);const p=memberProfile(c.uid);map.set(id,{id,type:"direct",uid:c.uid,title:nameOf(p),subtitle:p.username?"@"+p.username:"Contact",updatedAt:conversations.get(id)?.updatedAt});loadProfile(c.uid)}
 for(const [id,c] of conversations){if(c.type==="group"){map.set(id,{...c,id,title:c.groupName||"Group chat",subtitle:c.participants.length+" members"})}else if(!map.has(id)){const uid=c.participants.find(u=>u!==me.uid);if(uid&&!blocked.has(uid)){const p=memberProfile(uid);map.set(id,{...c,id,type:"direct",uid,title:nameOf(p),subtitle:p.username?"@"+p.username:"Conversation"});loadProfile(uid)}}}
 return [...map.values()].sort((a,b)=>convTime(b)-convTime(a)||a.title.localeCompare(b.title))
}
function renderContacts(){
 if(!me)return;const root=$("contactList");root.replaceChildren();const keyword=$("search").value.trim().toLowerCase().replace(/^@/,"");const rows=conversationRows().filter(r=>(r.title+" "+r.subtitle).toLowerCase().includes(keyword));
 for(const [type,label] of [["direct","Direct messages"],["group","Groups"]]){
  const matches=rows.filter(r=>r.type===type);root.append(element("div","sectionlabel",label));
  const showLive=type==="group"&&(!keyword||"ai lab live gantum discussion room".includes(keyword));
  if(showLive){
    const item=element("button","contact"),info=element("div","cinfo");
    item.type="button";item.setAttribute("aria-label","AI Lab Live — invited members and AI");
    info.append(element("div","cname","AI Lab Live"),element("div","cemail","Invited members · AI reviewers"));
    item.append(avatarFor("AI Lab Live",true),info);item.onclick=()=>{location.href="lab.html"};root.append(item);
  }
  const showLab=type==="group"&&myProfile?.username?.toLowerCase()==="creatorofgantum"&&(!keyword||("private ai lab product review group".includes(keyword)));
  if(showLab){const item=element("button","contact");item.type="button";item.setAttribute("aria-label","AI Lab — private AI review group");const info=element("div","cinfo");info.append(element("div","cname","AI Lab"),element("div","cemail","Private · local AI"));item.append(avatarFor("AI Lab",true),info);item.onclick=()=>{location.href="credits.html#aiLab"};root.append(item)}
  if(!matches.length){if(!showLab&&!showLive)root.append(element("div","emptylist",keyword?"No matching conversations.":type==="group"?"No groups yet. Create one with the group button.":"No contacts yet. Add someone to start chatting."));continue}
  for(const row of matches){const item=element("button","contact"+(active?.id===row.id?" active":""));item.type="button";item.setAttribute("aria-label",row.title+", "+row.subtitle);if(active?.id===row.id)item.setAttribute("aria-current","true");const info=element("div","cinfo");info.append(element("div","cname",row.title),element("div","cemail",row.subtitle));const av=avatarFor(row.title,type==="group");if(type==="direct")paintAvatar(av,memberProfile(row.uid));item.append(av,info);item.onclick=()=>openConversation(row);root.append(item)}
 }
}
$("search").oninput=renderContacts;
function renderHeader(){if(!active)return;const isGroup=active.type==="group",name=isGroup?active.groupName||active.title||"Group chat":nameOf(memberProfile(active.uid));$("chatName").textContent=name;$("chatAvatar").className="avatar"+(isGroup?" group":"");$("chatAvatar").replaceChildren();if(isGroup)$("chatAvatar").innerHTML=icon("group");else paintAvatar($("chatAvatar"),memberProfile(active.uid));const p=memberProfile(active.uid);$("chatStatus").textContent=isGroup?(active.participants?.length||0)+" members":[p.username?"@"+p.username:"Gantum contact",p.availability&&p.availability!=="hidden"?p.availability.charAt(0).toUpperCase()+p.availability.slice(1):"",p.statusMessage||""].filter(Boolean).join(" · ");hide("groupDetails",!isGroup);hide("blockContact",isGroup);hide("voiceCall",isGroup);hide("videoCall",isGroup);$("voiceCall").disabled=$("videoCall").disabled=isGroup||blocked.has(active.uid)||!contacts.some(c=>c.uid===active.uid)}
function resetComposer(){quoteTarget=null;hide("quoteBar");$("attachmentInput").value="";hide("attachNote");$("messageInput").value="";resizeInput();hideMentions();closePop();status()}
function resetConversation(){openGeneration++;stopMessages?.();stopActiveProfile?.();stopActiveProfile=null;stopMessages=null;active=null;renderedMessages.clear();resetComposer();hide("chatHead");hide("messages");hide("composerShell");hide("welcome",false);$("layout").classList.remove("chatopen");renderContacts()}
$("back").onclick=resetConversation;
function setComposerEnabled(enabled){$("send").disabled=!enabled||sending;$("messageInput").disabled=!enabled;$("attachBtn").disabled=!enabled;$("emojiBtn").disabled=!enabled}
async function openConversation(row){
 if(!me||row.type==="direct"&&blocked.has(row.uid))return;if(active?.id===row.id&&active.ready){$("layout").classList.add("chatopen");return}
 const generation=++openGeneration;stopMessages?.();stopActiveProfile?.();stopActiveProfile=null;stopMessages=null;resetComposer();renderedMessages=new Map();
 active={...row,ready:false};if(row.type==="group"){active={...active,...(conversations.get(row.id)||row),id:row.id};for(const uid of active.participants)loadProfile(uid)}else {loadProfile(row.uid);stopActiveProfile=onSnapshot(doc(db,"profiles",row.uid),snap=>{if(snap.exists()){profiles.set(row.uid,{...snap.data(),uid:row.uid});if(active?.uid===row.uid){renderHeader();renderContacts()}}},console.warn)}
 hide("welcome");hide("chatHead",false);hide("messages",false);hide("composerShell",false);$("layout").classList.add("chatopen");$("messages").replaceChildren(element("div","emptylist","Loading conversation…"));setComposerEnabled(false);renderHeader();renderContacts();firstSnapshot=true;
 try{
  const id=row.id,ref=doc(db,"conversations",id);
  if(row.type==="direct"&&!conversations.has(id))await setDoc(ref,{participants:[me.uid,row.uid].sort(),updatedAt:serverTimestamp()},{merge:true});
  if(generation!==openGeneration)return;active.ready=true;setComposerEnabled(true);
  stopMessages=onSnapshot(query(collection(db,"conversations",id,"messages"),orderBy("createdAt","asc")),snap=>{
   if(generation!==openGeneration)return;const values=snap.docs.map(d=>({id:d.id,...d.data()}));renderMessages(values,firstSnapshot);firstSnapshot=false;
  },e=>{if(generation!==openGeneration)return;active.ready=false;$("messages").replaceChildren(element("div","emptylist","Could not load this conversation. "+usefulError(e)));setComposerEnabled(false)});
 }catch(e){if(generation!==openGeneration)return;$("messages").replaceChildren(element("div","emptylist","Could not open this conversation. "+usefulError(e)));setComposerEnabled(false)}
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
  const c={uid:p.uid,username:p.username||"",displayName:p.displayName||p.username||"Gantum member"};profiles.set(c.uid,p);
  await setDoc(doc(db,"users",me.uid,"contacts",c.uid),{...c,addedAt:serverTimestamp()},{merge:true});
  if(!contacts.some(x=>x.uid===c.uid))contacts.push(c);closeDialog("contactModal");openConversation({id:directId(me.uid,c.uid),type:"direct",uid:c.uid,title:nameOf(c)});
 }catch(e){setFeedback("feedback",usefulError(e),true)}finally{$("addSubmit").disabled=false}
};
function updateGroupCount(){$("selectionCount").textContent="("+selectedMembers.size+" selected)";$("createGroup").disabled=selectedMembers.size<2||selectedMembers.size>19}
function renderGroupPicker(){const root=$("memberPicker");root.replaceChildren();const key=$("groupSearch").value.trim().toLowerCase().replace(/^@/,"");const rows=contacts.filter(c=>c.uid!==me.uid&&!blocked.has(c.uid)&&(nameOf(c)+" "+(c.username||"")).toLowerCase().includes(key)).sort((a,b)=>nameOf(a).localeCompare(nameOf(b)));if(!rows.length){root.append(element("div","emptylist",contacts.length?"No matching contacts.":"Add contacts before creating a group."))}for(const c of rows){const row=element("label","member-row"),check=element("input");check.type="checkbox";check.checked=selectedMembers.has(c.uid);check.onchange=()=>{if(check.checked&&selectedMembers.size>=19){check.checked=false;setFeedback("groupFeedback","A group supports up to 20 people, including you.",true);return}if(check.checked)selectedMembers.add(c.uid);else selectedMembers.delete(c.uid);setFeedback("groupFeedback","");updateGroupCount()};const info=element("div","cinfo");info.append(element("div","cname",nameOf(c)),element("div","cemail",c.username?"@"+c.username:"Contact"));row.append(avatarFor(nameOf(c)),info,check);root.append(row)}updateGroupCount()}
function newGroupDialog(){if(!me)return;selectedMembers.clear();$("groupForm").reset();setFeedback("groupFeedback","");renderGroupPicker();openDialog("groupModal");$("groupName").focus()}
$("newGroup").onclick=$("welcomeGroup").onclick=newGroupDialog;$("groupSearch").oninput=renderGroupPicker;
$("groupForm").onsubmit=async e=>{
 e.preventDefault();const groupName=$("groupName").value.trim();if(!me||!groupName||selectedMembers.size<2||selectedMembers.size>19)return;
 const members=[me.uid,...[...selectedMembers].filter(uid=>contacts.some(c=>c.uid===uid)&&!blocked.has(uid))];if(members.length<3){setFeedback("groupFeedback","Select at least two saved contacts.",true);return}
 $("createGroup").disabled=true;setFeedback("groupFeedback","Creating your group…");
 try{
  const memberProfiles={};for(const m of groupMembers({participants:members}))memberProfiles[m.uid]={displayName:m.name,username:memberProfile(m.uid).username||"",handle:m.handle};
  const group={type:"group",groupName,participants:members,memberProfiles,createdBy:me.uid,createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
  const ref=await addDoc(collection(db,"conversations"),group);const row={...group,id:ref.id,title:groupName};conversations.set(ref.id,row);closeDialog("groupModal");await openConversation(row);
 }catch(e){setFeedback("groupFeedback",usefulError(e),true)}finally{updateGroupCount()}
};
$("groupDetails").onclick=()=>{if(active?.type!=="group")return;$("detailsTitle").textContent=active.groupName;$("detailsSubtitle").textContent=active.participants.length+" members · Only members can access this conversation.";$("detailsMembers").replaceChildren();for(const p of mentionMembers()){const row=element("div","member-row"),info=element("div","cinfo");info.append(element("div","cname",p.name+(p.uid===me.uid?" (you)":"")),element("div","cemail","@"+p.handle));row.append(avatarFor(p.name),info);$("detailsMembers").append(row)}openDialog("detailsModal")};
$("leaveGroup").onclick=()=>{if(active?.type!=="group")return;const id=active.id;closeDialog("detailsModal");askConfirm("Leave group?","You will no longer have access to this conversation or its future messages. Your previously sent messages will remain for other members.","Leave group",async()=>{try{await updateDoc(doc(db,"conversations",id),{participants:arrayRemove(me.uid),updatedAt:serverTimestamp()});if(active?.id===id)resetConversation();toast("You left the group.")}catch(e){toast(usefulError(e))}})};
function senderName(m){if(m.senderId===me?.uid)return nameOf(myProfile);const p=memberProfile(m.senderId);return p.displayName||p.username||m.senderName||"Gantum member"}
function renderText(root,text,m){const s=String(text||"");if(active?.type!=="group"||!Array.isArray(m.mentions)||!m.mentions.length){root.textContent=s;return}const handles=new Map(mentionMembers().filter(p=>m.mentions.includes(p.uid)).map(p=>[p.handle.toLowerCase(),p]));let pos=0;for(const match of s.matchAll(/(^|[^\w@])@([a-z0-9_]+)/gi)){const p=handles.get(match[2].toLowerCase());if(!p)continue;const start=match.index+match[1].length;root.append(document.createTextNode(s.slice(pos,start)),element("span","mention",s.slice(start,start+1+match[2].length)));pos=start+1+match[2].length}root.append(document.createTextNode(s.slice(pos)))}
function mediaFor(b,m){const url=safeURL(m.attachmentUrl);if(!url)return;const type=m.attachmentType||"";if(type.startsWith("image/")){const image=element("img","media-preview");image.src=url;image.alt=m.attachmentName||"Shared image";image.loading="lazy";image.referrerPolicy="no-referrer";b.append(image)}else if(type.startsWith("video/")){const video=element("video","media-preview");video.src=url;video.controls=true;video.preload="metadata";b.append(video)}const link=element("a","attachment","📎 "+(m.attachmentName||"Open attachment"));link.href=url;link.target="_blank";link.rel="noopener noreferrer";b.append(link)}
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
 for(const m of values){const mine=m.senderId===me.uid,target=targetFor(m),row=element("article","message-row"+(mine?" mine":""));row.dataset.id=m.id;if(active.type==="group"&&!mine)row.append(element("div","sender-name",senderName(m)));
  if(active.type==="group"&&!mine&&Array.isArray(m.mentions)&&m.mentions.includes(me.uid)){row.classList.add("mentioned-you");row.append(element("div","mention-notice","Mentioned you"))}
  const line=element("div","message-line"),bubble=element("div","bubble");if(m.deleted){bubble.append(element("div","deleted","This message was deleted"))}else{if(m.quoteText){const q=element("button","quote-preview"),author=element("strong","",m.quoteSenderName||"Reply"),content=element("span","",m.quoteText);q.type="button";q.append(author,content);q.onclick=()=>{const original=[...box.querySelectorAll(".message-row")].find(n=>n.dataset.id===m.quoteMessageId);if(original)original.scrollIntoView({behavior:"smooth",block:"center"});else toast("The original message is no longer available.")};bubble.append(q)}const text=element("div","message-body");renderText(text,m.text,m);bubble.append(text);mediaFor(bubble,m)}
  const date=m.createdAt?.toDate?.();bubble.append(element("div","stamp",date?date.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):"Sending…"));line.append(bubble);
  if(!m.deleted){const actions=element("div","message-options");let more;more=button("Message options","more",()=>showMessageMenu(more,target));more.setAttribute("aria-haspopup","menu");more.setAttribute("aria-expanded","false");actions.append(more);line.append(actions)}
  row.append(line);if(!m.deleted)reactionChips(row,m);fragment.append(row)
 }
 box.replaceChildren(fragment);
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
function showMessageMenu(anchor,target){if(popAnchor===anchor){closePop();return}const menu=element("div");menu.setAttribute("role","menu");menu.append(menuItem("React","smile",()=>showEmojiPicker(anchor,target)),menuItem("Reply","reply",()=>{closePop();startQuote(target)}),menuItem("Copy message","copy",async()=>{closePop();try{await navigator.clipboard.writeText(target.text);toast("Copied message.")}catch{toast("Copy was unavailable.")}}));if(target.isMine)menu.append(menuItem("Delete message","trash",()=>{closePop();askConfirm("Delete message?","This removes the message for everyone. Existing quoted replies and downloaded files may remain.","Delete",async()=>{try{await deleteDoc(doc(db,"conversations",target.id,"messages",target.messageId));toast("Message deleted.")}catch(e){toast(usefulError(e))}})},true));showPop(anchor,menu)}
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
$("messageInput").oninput=()=>{resizeInput();updateMentions()};
$("messageInput").onclick=updateMentions;
$("messageInput").onkeydown=e=>{if(e.isComposing)return;if(mentionOptions.length){if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();mentionIndex=(mentionIndex+(e.key==="ArrowDown"?1:-1)+mentionOptions.length)%mentionOptions.length;renderMentions();return}if(e.key==="Enter"&&!e.shiftKey||e.key==="Tab"){e.preventDefault();selectMention(mentionOptions[mentionIndex]);return}if(e.key==="Escape"){e.preventDefault();hideMentions();return}}if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("composer").requestSubmit()}};
function mentionsIn(text,chat){if(chat.type!=="group")return[];const handles=new Map(mentionMembers(chat).filter(m=>m.uid!==me.uid).map(m=>[m.handle.toLowerCase(),m.uid]));const ids=[];for(const m of text.matchAll(/(?:^|[^\w@])@([a-z0-9_]+)/gi)){const uid=handles.get(m[1].toLowerCase());if(uid&&!ids.includes(uid))ids.push(uid)}return ids}
$("composer").onsubmit=async e=>{
 e.preventDefault();if(!me||!active?.ready||sending)return;const chat={...active},id=chat.id,raw=$("messageInput").value,text=raw.trim(),file=$("attachmentInput").files[0],quote=quoteTarget;
 if(!text&&!file)return;if(file&&file.size>20*1024*1024){status("Choose a file smaller than 20 MB.",true);return}
 sending=true;$("send").disabled=true;hideMentions();closePop();status(file?"Uploading attachment…":"Sending…");
 try{
  const payload={senderId:me.uid,senderName:nameOf(myProfile).slice(0,200),text,createdAt:serverTimestamp(),reactions:{},mentions:mentionsIn(text,chat)};
  if(quote&&quote.id===id){payload.quoteMessageId=quote.messageId;payload.quoteText=quote.text.slice(0,500);payload.quoteSenderName=quote.author.slice(0,100)}
  if(file){payload.attachmentUrl=await uploadToCloudinary(file);payload.attachmentName=file.name.slice(0,255);payload.attachmentType=file.type||"application/octet-stream"}
  const messageRef=doc(collection(db,"conversations",id,"messages")),batch=writeBatch(db);batch.set(messageRef,payload);batch.update(doc(db,"conversations",id),{updatedAt:serverTimestamp()});await batch.commit();
  if(active?.id===id){if($("messageInput").value===raw){$("messageInput").value="";resizeInput()}if($("attachmentInput").files[0]===file){$("attachmentInput").value="";hide("attachNote")}if(quoteTarget===quote){quoteTarget=null;hide("quoteBar")}status();$("messages").scrollTop=$("messages").scrollHeight}
 }catch(err){if(active?.id===id)status(err?.code==="permission-denied"?"Message not sent. This conversation may be restricted.":"Message not sent. "+usefulError(err),true);else toast("A message could not be sent. "+usefulError(err))}finally{sending=false;$("send").disabled=!active?.ready}
};
function stopAll(){calls.stop();stopContacts?.();stopConversations?.();stopMessages?.();stopBlocks?.();stopOwn?.();stopActiveProfile?.();stopContacts=stopConversations=stopMessages=stopBlocks=stopOwn=stopActiveProfile=null}
$("logout").onclick=async()=>{try{await calls.hangup("ended");await signOut(auth);location.replace("signin.html")}catch(e){toast(usefulError(e))}};
$("voiceCall").onclick=()=>{if(active?.type==="direct"&&contacts.some(c=>c.uid===active.uid)&&!blocked.has(active.uid))calls.prepare(active.uid,"voice",memberProfile(active.uid))};
$("videoCall").onclick=()=>{if(active?.type==="direct"&&contacts.some(c=>c.uid===active.uid)&&!blocked.has(active.uid))calls.prepare(active.uid,"video",memberProfile(active.uid))};
$("blockContact").onclick=()=>{if(active?.type!=="direct")return;const uid=active.uid;askConfirm("Block this contact?","New direct messages, calls, follows and reactions between you will be blocked. You can unblock the account in profile settings. Existing shared groups are unaffected.","Block",async()=>{try{await blockMember(me.uid,uid);blocked.add(uid);calls.handleBlocks(blocked);if(active?.uid===uid)resetConversation();renderContacts();toast("Contact blocked.")}catch(e){toast(usefulError(e))}})};
function startListeners(user){
 stopBlocks=watchBlocks(user.uid,ids=>{blocked=ids;calls.handleBlocks(ids);if(active?.type==="direct"&&ids.has(active.uid))resetConversation();renderContacts();if($("groupModal").open)renderGroupPicker()},err=>toast(usefulError(err)));
 stopOwn=watchOwn(user.uid,p=>{myProfile=p;paintAvatar($("myAvatar"),p);$("accountEmail").textContent=nameOf(p);renderContacts()});

 stopContacts=onSnapshot(collection(db,"users",user.uid,"contacts"),snap=>{contacts=snap.docs.map(d=>({uid:d.id,...d.data()}));renderContacts();if(active)renderHeader();if($("groupModal").open)renderGroupPicker()},err=>{console.error(err);$("contactList").replaceChildren(element("div","emptylist","Contacts could not load. "+usefulError(err)))});
 stopConversations=onSnapshot(query(collection(db,"conversations"),where("participants","array-contains",user.uid)),snap=>{
  conversations=new Map(snap.docs.map(d=>[d.id,{...d.data(),id:d.id}]));
  if(active?.type==="group"){const updated=conversations.get(active.id);if(updated){active={...active,...updated};renderHeader()}else if(active.ready&&!snap.metadata.fromCache){resetConversation();toast("You are no longer a member of this group.")}}
  renderContacts();
 },err=>{console.error(err);toast("Could not load groups. "+usefulError(err))});
}
await auth.authStateReady();
onAuthStateChanged(auth,async user=>{
 if(!user){stopAll();me=null;location.replace("signin.html");return}if(me?.uid===user.uid)return;stopAll();me=user;$("accountEmail").textContent=user.displayName||user.email||"Signed in";$("myAvatar").textContent=initials(user.displayName||user.email);$("logout").disabled=false;
 try{
  myProfile=await ensureProfile(user);paintAvatar($("myAvatar"),myProfile);$("accountEmail").textContent=nameOf(myProfile);
  for(const id of ["addContact","newGroup","welcomeAdd","welcomeGroup"])$(id).disabled=false;
  startListeners(user);calls.start(user);
 }catch(e){$("contactList").replaceChildren(element("div","emptylist","Could not connect to Firestore. "+usefulError(e)))}
});
