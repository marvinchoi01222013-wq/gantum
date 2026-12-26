import {initializeApp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {getAuth,onAuthStateChanged as observeAuth,signOut} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {getFirestore,doc,getDoc,getDocFromServer,setDoc,runTransaction,serverTimestamp,collection,onSnapshot,deleteDoc,writeBatch} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
const cfg={apiKey:"AIzaSyAJGmkmBex0iSA3NvoEG3-v-k7SuFKgnno",authDomain:"gantum-e0a55.firebaseapp.com",projectId:"gantum-e0a55",storageBucket:"gantum-e0a55.firebasestorage.app",messagingSenderId:"269298085656",appId:"1:269298085656:web:2fea862f9226e518bc786d",measurementId:"G-6D3MVE3KS0"};
const app=initializeApp(cfg);
export const auth=getAuth(app),db=getFirestore(app);
export {signOut};
const privateScreen=/\/(chat|hub|social|discover|member|profile)\.html$/.test(location.pathname);
let sessionUid,changing=false;
function clearSessionDrafts(){try{for(const key of Object.keys(window.sessionStorage))if(key.startsWith('gantum.draft.')||key.startsWith('gantum.pending.'))window.sessionStorage.removeItem(key)}catch{}}
if(privateScreen){
 window.addEventListener('pagehide',()=>document.documentElement.classList.add('gSessionChanging'));
 window.addEventListener('pageshow',e=>{if(e.persisted){document.documentElement.classList.add('gSessionChanging');location.reload()}});
}
export function onAuthStateChanged(a,fn, ...rest){
 return observeAuth(a,u=>{
  if(privateScreen){
   if(changing)return;
   if(sessionUid && sessionUid!==u?.uid){
    changing=true;document.documentElement.classList.add('gSessionChanging');clearSessionDrafts();try{window.sessionStorage.removeItem('gantum.return')}catch{}
    location.replace(u?'hub.html#pulse':'signin.html');if(u&&location.pathname.endsWith('/hub.html'))location.reload();return
   }
   if(u)sessionUid=u.uid;
   else if(!sessionUid){try{const url=new URL(location.href);window.sessionStorage.setItem('gantum.return',url.pathname.split('/').at(-1)+url.search+url.hash)}catch{}}
  }
  fn(u)
 },...rest)
}
const profileTasks=new Map();
function chooseUsername(old='',error=''){
 return new Promise((resolve,reject)=>{
 const d=document.createElement('dialog');d.className='one-dialog gSetup';d.setAttribute('aria-label','Choose a username');
 const f=document.createElement('form'),h=document.createElement('h2'),n=document.createElement('p'),l=document.createElement('label'),i=document.createElement('input'),b=document.createElement('button'),cancel=document.createElement('button');
 h.textContent='Choose your username';n.textContent=error||'Friends use your unique @username to find you. You can keep Discover turned off.';if(error)n.setAttribute('role','alert');l.textContent='Username';i.name='username';i.required=true;i.pattern='[a-zA-Z0-9_]{3,20}';i.minLength=3;i.maxLength=20;i.value=old;i.autocomplete='off';i.autocapitalize='none';l.append(i);b.type='submit';b.textContent='Continue';cancel.type='button';cancel.textContent='Cancel';cancel.onclick=()=>d.close();f.append(h,n,l,b,cancel);d.append(f);document.body.append(d);
 let done=false;f.onsubmit=e=>{e.preventDefault();done=true;resolve(i.value.trim().toLowerCase());d.close()};d.onclose=()=>{d.remove();if(!done)reject(Error('Choose a username to continue.'))};d.showModal();i.focus()
 })
}
export function ensureProfile(user){
 if(!profileTasks.has(user.uid)){const job=createProfile(user);profileTasks.set(user.uid,job);job.finally(()=>profileTasks.delete(user.uid)).catch(()=>{})}
 return profileTasks.get(user.uid)
}
export const initials=name=>(String(name||"G").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("")||"G").toUpperCase();
export const label=p=>p?.displayName||p?.username||"Gantum member";
const avatarPattern=/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
export function avatar(el,p){
 el.replaceChildren();el.textContent=initials(label(p));
 if(typeof p?.avatar==="string"&&p.avatar.length<85000&&avatarPattern.test(p.avatar)){const img=document.createElement("img");img.alt="";img.src=p.avatar;img.decoding="async";img.style.cssText="width:100%;height:100%;border-radius:inherit;object-fit:cover;display:block";el.replaceChildren(img)}
 return el;
}
async function createProfile(user){
 const privateRef=doc(db,"users",user.uid),publicRef=doc(db,"profiles",user.uid);
 const [privateSnap,publicSnap]=await Promise.all([getDocFromServer(privateRef),getDocFromServer(publicRef)]);
 const old=privateSnap.data()||{},existing=publicSnap.data();
 if(existing){return {uid:user.uid,...existing}}
 let handle=(old.username||"").toLowerCase();
 for(;;){
  if(!/^[a-z0-9_]{3,20}$/.test(handle)){const input=await chooseUsername();handle=input.trim().replace(/^@/,"").toLowerCase();if(!/^[a-z0-9_]{3,20}$/.test(handle)){handle="";continue}}
  const username=handle,handleRef=doc(db,"usernames",username);
  const profile={uid:user.uid,username,displayName:(String(old.displayName||user.displayName||username).trim()||username).slice(0,60),avatar:"",statusMessage:"",availability:"hidden",discoverable:false,updatedAt:serverTimestamp()};
  try{
   return await runTransaction(db,async tx=>{
    const current=await tx.get(publicRef),reserved=await tx.get(handleRef);
    if(current.exists())return {uid:user.uid,...current.data()};
    if(reserved.exists()&&reserved.data().uid!==user.uid)throw new Error("USERNAME_TAKEN");
    if(!reserved.exists())tx.set(handleRef,{uid:user.uid});
    tx.set(privateRef,{uid:user.uid,email:user.email||"",username,usernameLower:username,updatedAt:serverTimestamp()},{merge:true});
    tx.set(publicRef,profile);
    return profile;
   });
  }catch(e){if(e.message!=="USERNAME_TAKEN")throw e;handle=await chooseUsername(username,'That username is already taken. Choose another; your setup details have been kept.');}
 }
}
export async function readProfile(uid){const s=await getDoc(doc(db,"profiles",uid));return s.exists()?{...s.data(),uid}:null}
export async function byUsername(username){const handle=username.trim().replace(/^@/,"").toLowerCase();if(!/^[a-z0-9_]{3,20}$/.test(handle))return null;const s=await getDoc(doc(db,"usernames",handle));return s.exists()?readProfile(s.data().uid):null}
export function watchBlocks(uid,callback,fail=console.error){return onSnapshot(collection(db,"users",uid,"blocks"),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites)callback(new Set(s.docs.map(d=>d.id)))},fail)}
export async function blockMember(uid,target){if(uid===target)throw Error("You can't block yourself.");await setDoc(doc(db,"users",uid,"blocks",target),{uid:target,createdAt:serverTimestamp()});
 // Remove both existing follow relationships. The block itself has already been saved.
 for(const id of [uid+"~"+target,target+"~"+uid]){try{const ref=doc(db,"follows",id),snap=await getDoc(ref);if(snap.exists())await deleteDoc(ref)}catch(e){console.warn("Could not remove old follow relationship",e)}}
}
export async function unblockMember(uid,target){await deleteDoc(doc(db,"users",uid,"blocks",target))}
export function watchOwn(uid,cb,fail=console.error){return onSnapshot(doc(db,"profiles",uid),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites&&s.exists())cb(s.data())},fail)}
export async function saveProfile(user,publicData,privateData){const batch=writeBatch(db);batch.update(doc(db,"profiles",user.uid),{...publicData,updatedAt:serverTimestamp()});batch.set(doc(db,"users",user.uid),{uid:user.uid,...privateData,updatedAt:serverTimestamp()},{merge:true});await batch.commit()}
export async function makeAvatar(file){
 if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024)throw Error("Choose a JPEG, PNG or WebP image under 8 MB.");
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();const c=document.createElement("canvas");c.width=c.height=160;const ctx=c.getContext("2d");ctx.fillStyle="#eef4ef";ctx.fillRect(0,0,160,160);const side=Math.min(img.naturalWidth,img.naturalHeight);if(!side)throw Error("Invalid image.");ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,160,160);const picture=c.toDataURL("image/jpeg",.78);if(picture.length>=85000)throw Error("Choose a simpler image.");return picture}finally{URL.revokeObjectURL(url)}
}
export function safeURL(value){try{const u=new URL(value);return u.protocol==="https:"?u.href:null}catch{return null}}
export function connectionError(e){console.error(e);return e?.code==="permission-denied"?"Access denied. Check the updated Firestore rules, or your sharing settings.":e?.code==="unavailable"?"Connection unavailable. Please try again.":"Could not complete this action. Please try again."}
