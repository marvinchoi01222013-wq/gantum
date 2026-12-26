import {followCounts,memberLink} from "./follow.js?v=301";
import {auth,db,onAuthStateChanged,signOut,ensureProfile,readProfile,watchBlocks,unblockMember,avatar,label,saveProfile,makeAvatar,connectionError} from "./account.js?v=301";
import {doc,getDoc} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
const $=id=>document.getElementById(id),E=(t,c,v)=>{const e=document.createElement(t);if(c)e.className=c;if(v!==undefined)e.textContent=v;return e};
const icons={chat:'<path d="M20 11.5a8 8 0 0 1-8.5 8L4 21l1.5-5A8 8 0 1 1 20 11.5Z"/>',circle:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/>',discover:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z"/>',profile:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'};
for(const el of document.querySelectorAll("[data-icon]"))el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[el.dataset.icon]+'</svg>';
let user=null,profile=null,picture="",ready=false,loadingPhoto=false,saving=false,stopBlocks=null,blockGeneration=0;
function feedback(text,error=false){$("profileFeedback").textContent=text;$("profileFeedback").className="feedback"+(error?" error":" success")}
function saveEnabled(){$("saveProfile").disabled=!ready||loadingPhoto||saving}
function preview(){
 const summary=$('gIdentity')
 if(summary){
 const title=document.createElement('h2'),handle=document.createElement('span'),bio=document.createElement('p')
 title.textContent=$("displayName").value||label(profile);handle.textContent=$("username").value;bio.textContent=$("statusMessage").value
 summary.replaceChildren(title,handle,bio)
 }
 avatar($("previewAvatar"),{displayName:$("displayName").value||label(profile),avatar:picture})}
function fill(p,privateData){profile=p;picture=p.avatar||"";$("displayName").value=p.displayName||"";$("username").value="@"+p.username;$("statusMessage").value=p.statusMessage||"";$("availability").value=p.availability||"hidden";$("discoverable").checked=!!p.discoverable;$("ageRange").value=privateData.ageRange||"";$("gender").value=privateData.gender||"";avatar($("myAvatar"),p);$("accountName").textContent=label(p);preview()}
$("displayName").oninput=preview;
$("avatarFile").onchange=async()=>{const file=$("avatarFile").files[0];if(!file||!ready)return;loadingPhoto=true;saveEnabled();try{picture=await makeAvatar(file);preview();feedback("Picture ready. Save changes to update your profile.")}catch(e){feedback(e.message||"Could not read the image.",true)}finally{$("avatarFile").value="";loadingPhoto=false;saveEnabled()}};
$("removeAvatar").onclick=()=>{picture="";preview();feedback("Picture removed from preview. Save changes to apply.")};
$("profileForm").onsubmit=async e=>{e.preventDefault();if(!ready||saving||loadingPhoto)return;const displayName=$("displayName").value.trim();if(!displayName){feedback("Enter a display name.",true);return}const publicData={displayName,statusMessage:$("statusMessage").value.trim(),availability:$("availability").value,avatar:picture,discoverable:$("discoverable").checked},privateData={ageRange:$("ageRange").value,gender:$("gender").value};saving=true;saveEnabled();try{await saveProfile(user,publicData,privateData);profile={...profile,...publicData};avatar($("myAvatar"),profile);$("accountName").textContent=label(profile);feedback("Profile saved.")}catch(e){feedback(connectionError(e),true)}finally{saving=false;saveEnabled()}};
async function renderBlocks(ids){const generation=++blockGeneration,root=$("blockedList");root.replaceChildren();if(!ids.size){root.textContent="You have no blocked contacts.";return}for(const uid of ids){const p=await readProfile(uid).catch(()=>null);if(generation!==blockGeneration)return;const row=E("div","blocked-row"),av=E("div","avatar small"),info=E("div","member-info"),b=E("button","btn secondary small","Unblock");avatar(av,p||{});info.append(E("div","member-name",label(p)),E("div","member-handle",p?.username?"@"+p.username:"Blocked account"));b.type="button";b.onclick=async()=>{b.disabled=true;try{await unblockMember(user.uid,uid)}catch(e){feedback(connectionError(e),true);b.disabled=false}};row.append(av,info,b);root.append(row)}}
$("logout").onclick=async()=>{try{await signOut(auth);location.replace("signin.html")}catch(e){feedback(connectionError(e),true)}};
await auth.authStateReady();onAuthStateChanged(auth,async u=>{if(!u){stopBlocks?.();location.replace("signin.html");return}if(user?.uid===u.uid)return;user=u;$("logout").disabled=false;try{const p=await ensureProfile(u),s=await getDoc(doc(db,"users",u.uid));fill(p,s.data()||{});$("viewMyProfile").href=memberLink(u.uid);followCounts(u.uid).then(c=>{$("myFollowers").textContent=c.followers;$("myFollowing").textContent=c.following}).catch(console.warn);ready=true;saveEnabled();stopBlocks=watchBlocks(u.uid,renderBlocks,e=>feedback(connectionError(e),true))}catch(e){feedback(connectionError(e),true)}});

$("statusMessage").addEventListener("input",preview);
