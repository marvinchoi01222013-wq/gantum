import {createPaced} from './one.js?v=301';
import {auth,db,onAuthStateChanged,signOut,ensureProfile,watchOwn,watchBlocks,blockMember,avatar,label,readProfile,connectionError} from "./account.js?v=301";
import {watchFollowing,changeFollow,memberLink} from "./follow.js?v=301";
import {collection,doc,query,where,orderBy,documentId,limit,startAfter,getDoc,getDocs,getCountFromServer,setDoc,addDoc,updateDoc,deleteDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {uploadsEnabled,uploadPreset,cloudName} from "./clips-config.js?v=301";
import {guideClips,validateVideo,validCloudURL,visibleClips} from "./clips-model.js?v=301";
const $=id=>document.getElementById(id), E=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
const PAGE=15, clips=collection(db,"clipPosts"), comments=collection(db,"clipComments");
let user,profile,creator=false,serverUploads=false,mode="guides",items=[],index=0,cursor=null,more=false,loading=false,epoch=0,renderEpoch=0,blocked=new Set(),following=new Set(),savedIds=new Set(),reportTarget=null,stops=[],busyUpload=false;
const status=t=>$("clipStatus").textContent=t;
const rows=s=>s.docs.map(d=>({...d.data(),id:d.id}));
const clipRef=id=>doc(db,"clipPosts",id), savedRef=id=>doc(db,"clipBookmarks",user.uid,"items",id);
const fail=e=>status(connectionError(e));
function button(text,fn,pressed){const b=E("button","btn secondary",text);b.type="button";if(pressed!==undefined)b.setAttribute("aria-pressed",String(pressed));b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){fail(e)}finally{b.disabled=false}};return b}
function pause(){const v=$("clipPlayer").querySelector("video");v?.pause()}
function renderPager(){$("clipPosition").textContent=items.length?(index+1)+" / "+items.length:"0 / 0";$("previousClip").disabled=index<=0;$("nextClip").disabled=index>=items.length-1;$("moreClips").hidden=!more;$("moreClips").disabled=loading}
async function refreshSaved(){const s=await getDocs(query(collection(db,"clipBookmarks",user.uid,"items"),limit(200)));savedIds=new Set(s.docs.map(d=>d.id))}
async function switchMode(next,append=false){
 if(!user)return;if(loading&&append)return;const token=++epoch;loading=true;mode=next;pause();
 document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));
 if(!append){items=[];index=0;cursor=null;more=false;render();}status("Loading "+(next==="guides"?"Gantum tips":"clips")+"…");renderPager();
 try{
  let fresh=[],snap=null;
  if(next==="guides")fresh=guideClips;
  else if(next==="saved"){
   const q=[orderBy(documentId()),limit(PAGE)];if(cursor)q.push(startAfter(cursor));snap=await getDocs(query(collection(db,"clipBookmarks",user.uid,"items"),...q));
   fresh=(await Promise.all(snap.docs.map(async d=>{const guide=guideClips.find(g=>g.id===d.id);if(guide)return guide;try{const s=await getDoc(clipRef(d.id));return s.exists()?{...s.data(),id:s.id}:null}catch{return null}}))).filter(Boolean);
  }else{
   const clauses=next==="mine"?[where("uid","==",user.uid)]:next==="review"?[where("status","==","pending")]:[where("status","==","approved")];
   if(next==="review"&&!creator)throw Error("Review access denied");
   clauses.push(orderBy(documentId()),limit(PAGE));if(cursor)clauses.push(startAfter(cursor));
   snap=await getDocs(query(clips,...clauses));fresh=rows(snap)
  }
  if(token!==epoch)return;
  if(snap){cursor=snap.docs.at(-1)||cursor;more=snap.size===PAGE}else more=false;
  const list=visibleClips(fresh,{mode:next,uid:user.uid,blocked,following});
  const known=new Set(items.map(c=>c.id));items.push(...list.filter(c=>!known.has(c.id)));
  status(next==="following"?"Clips from people you follow. Load the next page to check more.":next==="review"?"Review submissions before they can be shared.":next==="mine"?"Manage your submitted clips.":next==="saved"?"Your personal saved list.":next==="all"?"Reviewed clips from signed-in members.":"Original Gantum tutorials · choose a clip and press play.");
 }catch(e){if(token===epoch)fail(e)}finally{if(token===epoch){loading=false;render();renderPager()}}
}
function removeCurrent(){items.splice(index,1);index=Math.max(0,Math.min(index,items.length-1));render()}
function render(){
 const token=++renderEpoch;pause();const player=$("clipPlayer"),detail=$("clipDetail");player.replaceChildren();detail.replaceChildren();renderPager();const c=items[index];let currentVideo=null;
 if(!c){player.append(E("p","",loading?"Loading clips…":"No clips on this page."));detail.append(E("h2","",mode==="review"?"Review comments":"Nothing to watch yet"),E("p","",mode==="saved"?"Save a clip to find it here.":mode==="mine"?"Submitted videos appear here.":more?"Try the next page.":"Explore Gantum tips or another channel."));if(mode==="review"&&creator)reviewComments(detail,token);return}
 if((c.guide||validCloudURL(c.mediaUrl))&&c.status!=="rejected"&&c.status!=="withdrawn"){const video=E("video");currentVideo=video;if(c.guide){
 const url=type=>new URL(c.id+"."+type+"?v=20261221-playback2",document.baseURI).href;
 video.poster=url("jpg");for(const type of ["mp4","webm"]){const source=E("source");source.src=url(type);source.type="video/"+type;video.append(source)}}else video.src=c.mediaUrl;video.controls=true;video.playsInline=true;video.preload="metadata";video.setAttribute("aria-label",c.caption);video.addEventListener("error",()=>{if(token===renderEpoch)status("This video could not be loaded. Try again later or choose another clip.")});player.append(video);if("IntersectionObserver" in window){const observer=new IntersectionObserver(entries=>{if(!video.isConnected){observer.disconnect();return}if(!entries[0].isIntersecting)video.pause()},{threshold:.15});observer.observe(video)}}else player.append(E("p","","Video unavailable or withdrawn."));
 const title=E("h2","",c.caption), author=E(c.guide?"span":"a","clip-author",c.guide?"Gantum · Official tutorial":"Gantum member");if(!c.guide){author.href=memberLink(c.uid);readProfile(c.uid).then(p=>{if(token===renderEpoch)author.textContent=label(p)}).catch(()=>{})}
 detail.append(title,author);if(c.guide)detail.append(E("p","",c.description));else detail.append(E("p","clip-state",({pending:"Awaiting review",approved:"Reviewed for community sharing",rejected:"Not approved",withdrawn:"Withdrawn"})[c.status]||"Unavailable"));
 const actions=E("div","clip-actions");detail.append(actions);
 if(currentVideo){const v=currentVideo;const playButton=button("Play video",async()=>{
  if(!v.paused){v.pause();return}
  try{v.scrollIntoView({block:"nearest",inline:"nearest"});await v.play()}catch{status("Playback could not start. Try the direct video link or another browser.")}
 });actions.append(playButton);v.addEventListener("play",()=>{playButton.textContent="Pause video"});v.addEventListener("pause",()=>{playButton.textContent="Play video"});v.addEventListener("ended",()=>{playButton.textContent="Play video"});
 if(c.guide){const direct=E("a","btn secondary","Open tutorial directly");direct.href=new URL(c.id+".mp4?v=20261221-playback2",document.baseURI).href;direct.target="_blank";direct.rel="noopener";actions.append(direct)}
 }
 if(c.guide||c.status==="approved"){
  const save=button(savedIds.has(c.id)?"Remove saved":"Save",async()=>{const ref=savedRef(c.id),s=await getDoc(ref);if(s.exists()){await deleteDoc(ref);savedIds.delete(c.id);if(mode==="saved"){removeCurrent();return}}else{await setDoc(ref,{createdAt:serverTimestamp()});savedIds.add(c.id)}save.textContent=savedIds.has(c.id)?"Remove saved":"Save";save.setAttribute("aria-pressed",String(savedIds.has(c.id)))},savedIds.has(c.id));actions.append(save);getDoc(savedRef(c.id)).then(s=>{if(token!==renderEpoch)return;if(s.exists())savedIds.add(c.id);else savedIds.delete(c.id);save.textContent=s.exists()?"Remove saved":"Save";save.setAttribute("aria-pressed",String(s.exists()))}).catch(()=>{});
  if(!c.guide){loadLike(c,actions,token);if(c.uid!==user.uid){const follow=button(following.has(c.uid)?"Following":"Follow",async()=>{const wanted=!following.has(c.uid);if(wanted&&!profile?.discoverable){status("Turn on Appear in Discover in My profile to follow.");return}await changeFollow(user.uid,c.uid,wanted);if(wanted)following.add(c.uid);else following.delete(c.uid);follow.textContent=following.has(c.uid)?"Following":"Follow";follow.setAttribute("aria-pressed",String(following.has(c.uid)))},following.has(c.uid));actions.append(follow,button("Hide / block",async()=>{if(!confirm("Block this member and hide their content from your view?"))return;await blockMember(user.uid,c.uid);blocked.add(c.uid);items=items.filter(x=>x.uid!==c.uid);index=Math.min(index,Math.max(0,items.length-1));render()}),button("Report",()=>openReport("clip",c.id)))}}
 }
 if(!c.guide&&c.uid===user.uid&&["pending","approved"].includes(c.status))actions.append(button(c.commentsOpen?"Turn comments off":"Turn comments on",async()=>{await updateDoc(clipRef(c.id),{commentsOpen:!c.commentsOpen});c.commentsOpen=!c.commentsOpen;render()}));
 if(!c.guide&&c.uid===user.uid&&["pending","approved"].includes(c.status))actions.append(button("Withdraw clip",async()=>{if(!confirm("Withdraw this clip from Gantum? Copies of the media link may still exist."))return;await updateDoc(clipRef(c.id),{status:"withdrawn"});c.status="withdrawn";render();status("Clip withdrawn. Ask the administrator to delete the original media asset.")}));
 if(creator&&!c.guide&&c.status==="pending")actions.append(button("Approve",async()=>{if(!confirm("Have you reviewed the full video, audio and caption for safety and consent?"))return;await updateDoc(clipRef(c.id),{status:"approved"});removeCurrent()}),button("Reject",async()=>{await updateDoc(clipRef(c.id),{status:"rejected"});removeCurrent()}));
 if(creator&&!c.guide&&c.status==="approved")actions.append(button("Unpublish",async()=>{if(!confirm("Remove this clip from the feed?"))return;await updateDoc(clipRef(c.id),{status:"rejected"});removeCurrent()}));
 if(!c.guide&&c.status==="approved")showComments(c,detail,token);
 if(mode==="review"&&creator)reviewComments(detail,token)
}
async function loadLike(c,actions,token){
 try{const ref=doc(db,"clipPosts",c.id,"likes",user.uid), col=collection(db,"clipPosts",c.id,"likes");
  const [s,count]=await Promise.all([getDoc(ref),getCountFromServer(col)]);if(token!==renderEpoch)return;
  let liked=s.exists(),n=count.data().count;
  const b=button((liked?"Liked":"Like")+" · "+n,async()=>{if(liked)await deleteDoc(ref);else await setDoc(ref,{createdAt:serverTimestamp()});liked=!liked;n=Math.max(0,n+(liked?1:-1));b.textContent=(liked?"Liked":"Like")+" · "+n;b.setAttribute("aria-pressed",String(liked))},liked);actions.prepend(b)
 }catch(e){if(token===renderEpoch)status("Like information is currently unavailable.")}
}
function openReport(type,id){reportTarget={type,id};$("reportStatus").textContent="";$("reportDialog").showModal()}
$("cancelReport").onclick=()=>$("reportDialog").close();
$("reportForm").onsubmit=async e=>{e.preventDefault();if(!user||!reportTarget)return;const b=$("submitReport");b.disabled=true;try{await setDoc(doc(db,"clipReports",user.uid+"~"+reportTarget.type+"~"+reportTarget.id),{reporterId:user.uid,targetType:reportTarget.type,targetId:reportTarget.id,reason:$("reportReason").value,createdAt:serverTimestamp()});$("reportDialog").close();status("Report submitted for administrator review.")}catch(err){$("reportStatus").textContent="Report could not be submitted. You may already have reported this item."}finally{b.disabled=false}};
async function showComments(c,detail,token){
 const area=E("section","clip-comments"), list=E("div");area.append(E("h3","","Comments"),list);detail.append(area);
 if(!c.commentsOpen){list.textContent="Comments are turned off.";return}
 list.textContent="Loading reviewed comments…";
 try{const q=query(comments,where("clipId","==",c.id),where("status","==","approved"),limit(30)),mine=query(comments,where("clipId","==",c.id),where("uid","==",user.uid),limit(30));const [s,m]=await Promise.all([getDocs(q),getDocs(mine)]);if(token!==renderEpoch)return;
  const unique=new Map([...rows(s),...rows(m)].map(x=>[x.id,x]));list.replaceChildren();for(const x of unique.values()){if(blocked.has(x.uid))continue;const line=E("div","clip-comment"), name=E("small","","Member"+(x.status!=="approved"?" · "+x.status:""));line.append(name,E("p","",x.text));readProfile(x.uid).then(p=>name.textContent=label(p)+(x.status!=="approved"?" · "+x.status:"")).catch(()=>{});if(x.uid===user.uid||creator)line.append(button("Remove",async()=>{await deleteDoc(doc(db,"clipComments",x.id));line.remove()}));else line.append(button("Report",()=>openReport("comment",x.id)));list.append(line)}if(!list.childElementCount)list.textContent="No reviewed comments yet.";
 }catch(e){list.textContent="Comments could not be loaded."}
 if(token!==renderEpoch)return;
 const field=E("textarea");field.maxLength=300;field.placeholder="Write a comment for review…";field.setAttribute("aria-label","Comment");const b=button("Submit comment",async()=>{const text=field.value.trim();if(!text)return;await createPaced(comments,{clipId:c.id,uid:user.uid,text,status:"pending",createdAt:serverTimestamp()},'comment');field.value="";status("Comment submitted for review.");render()});area.append(field,b)
}
async function reviewComments(detail,token){
 const box=E("section","clip-comments");box.append(E("h3","","Pending comments"),E("p","note","Review the first 30 pending comments. Refresh the channel to check the next items."));detail.append(box);
 try{const s=await getDocs(query(comments,where("status","==","pending"),limit(30)));if(token!==renderEpoch)return;for(const c of rows(s)){const article=E("div","clip-comment");article.append(E("p","",c.text));const context=E("p","note","Checking parent clip…");article.append(context);let valid=false;try{const p=await getDoc(clipRef(c.clipId));valid=p.exists()&&p.data().status==="approved"&&p.data().commentsOpen;context.textContent=p.exists()?"Clip: "+p.data().caption:"Clip removed."}catch{context.textContent="Clip unavailable."}const approve=button("Approve comment",async()=>{await updateDoc(doc(db,"clipComments",c.id),{status:"approved"});article.remove()});approve.disabled=!valid;article.append(approve,button("Reject comment",async()=>{await updateDoc(doc(db,"clipComments",c.id),{status:"rejected"});article.remove()}));box.append(article)}if(s.empty)box.append(E("p","note","No pending comments."))}catch(e){box.append(E("p","note","Could not load pending comments."))}
}
function metadata(file){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),v=document.createElement("video");let timer;const done=(error)=>{clearTimeout(timer);const duration=v.duration;v.removeAttribute("src");v.load();URL.revokeObjectURL(url);error?reject(Error("Could not read video metadata.")):resolve(duration)};v.onloadedmetadata=()=>done(false);v.onerror=()=>done(true);timer=setTimeout(()=>done(true),10000);v.preload="metadata";v.src=url})}
$("uploadOpen").onclick=()=>{if(!uploadsEnabled||!serverUploads){status("Uploads are not enabled yet. The administrator needs to configure the dedicated moderated upload preset.");return}if(!profile?.discoverable){status("Enable Appear in Discover in My profile before submitting a community clip.");return}$("uploadStatus").textContent="";$("uploadDialog").showModal()};
$("cancelUpload").onclick=()=>{if(!busyUpload)$("uploadDialog").close()};
$("uploadDialog").addEventListener("cancel",e=>{if(busyUpload)e.preventDefault()});
$("uploadForm").onsubmit=async e=>{e.preventDefault();if(busyUpload||!uploadsEnabled||!serverUploads||!profile?.discoverable||!user)return;const file=$("clipFile").files[0],caption=$("caption").value.trim();const report=t=>$("uploadStatus").textContent=t;busyUpload=true;$("submitClip").disabled=true;$("cancelUpload").disabled=true;try{
 if(!caption||!$("shareConsent").checked)throw Error("Add a caption and confirm permission.");
 validateVideo(file,1);const duration=await metadata(file);validateVideo(file,duration);
 report("Uploading for review…");const form=new FormData();form.append("file",file);form.append("upload_preset",uploadPreset);
 const res=await fetch("https://api.cloudinary.com/v1_1/"+cloudName+"/video/upload",{method:"POST",body:form});const data=await res.json();if(!res.ok||!validCloudURL(data.secure_url))throw Error("Upload failed; check the dedicated preset.");
 if(!Number.isInteger(data.bytes)||data.bytes<=0||data.bytes>20*1024*1024||!Number.isFinite(data.duration)||data.duration<1||data.duration>60)throw Error("Uploaded video rejected: size or duration limit.");
 await createPaced(clips,{uid:user.uid,caption,mediaUrl:data.secure_url,duration:data.duration,bytes:data.bytes,commentsOpen:$("commentsOpen").checked,status:"pending",createdAt:serverTimestamp()},'clip');
 $("uploadForm").reset();$("uploadDialog").close();await switchMode("mine");status("Submitted. Your clip is not in the community feed until approved.");
 }catch(err){report(err.message?.startsWith("Choose")||err.message?.startsWith("Add")?err.message:"Submission failed. Check the upload preset and rules. If media uploaded but the submission failed, ask the administrator to remove it.")}finally{busyUpload=false;$("submitClip").disabled=false;$("cancelUpload").disabled=false}};
$("previousClip").onclick=()=>{if(index>0){index--;render()}};$("nextClip").onclick=()=>{if(index<items.length-1){index++;render()}};
$("moreClips").onclick=()=>switchMode(mode,true);document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>switchMode(b.dataset.mode));
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
$("logout").onclick=async()=>{await signOut(auth);location.replace("signin.html")};
await auth.authStateReady();
onAuthStateChanged(auth,async u=>{
 if(!u){stops.forEach(s=>s());pause();location.replace("signin.html");return}
 if(user?.uid===u.uid)return;user=u;$("logout").disabled=false;await switchMode("guides");
 try{profile=await ensureProfile(u);avatar($("myAvatar"),profile);$("accountName").textContent=label(profile);
 const reserved=await getDoc(doc(db,"usernames","creatorofgantum"));creator=reserved.exists()&&reserved.data().uid===u.uid;
 document.querySelector('[data-mode="review"]').hidden=!creator;
 try{const settings=await getDoc(doc(db,"clipSettings","main"));serverUploads=settings.exists()&&settings.data().acceptingUploads===true}catch{serverUploads=false}
 stops.push(watchOwn(u.uid,p=>{profile=p;avatar($("myAvatar"),p);$("accountName").textContent=label(p)},fail));
 stops.push(watchBlocks(u.uid,ids=>{blocked=ids;if(!["mine","review","guides"].includes(mode)){const before=items[index]?.id;items=items.filter(c=>c.guide||!blocked.has(c.uid));if(before!==items[index]?.id){index=Math.max(0,Math.min(index,items.length-1));render()}}},fail));
 stops.push(watchFollowing(u.uid,ids=>{following=ids;if(mode==="following"){items=items.filter(c=>following.has(c.uid));index=Math.max(0,Math.min(index,items.length-1));render()}},fail));
 try{await refreshSaved()}catch(e){fail(e)}
 $("uploadOpen").disabled=false;
 }catch(e){fail(e)}
});
