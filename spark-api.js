import {auth,db,readProfile,label} from './account.js?v=301';
import {collection,doc,getDoc,getDocs,query,where,limit,orderBy,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp,arrayUnion,arrayRemove,FieldPath} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const ref=(...a)=>doc(db,...a), col=(...a)=>collection(db,...a), now=serverTimestamp, uid=()=>auth.currentUser?.uid;
const roomRef=(kind,id)=>ref(kind==='group'?'conversations':'oneSpaces',id);
const invRef=(kind,room,target)=>ref('oneInvites',kind+'~'+(kind==='contact'?uid():room)+'~'+target);
function requireUser(){if(!uid())throw Error('Sign in again.');return uid()}
async function pacedCreate(r,data,kind){const b=writeBatch(db);b.set(ref('users',uid(),'pace',kind),{at:now(),id:r.id});b.set(r,data);await b.commit();return {id:r.id}}
async function invite(kind,room,target,name='Contact request'){
 if(!target||target===uid())throw Error('Choose another Gantum member.');
 const r=invRef(kind,room,target),data={kind,room,from:uid(),to:target,name,status:'pending',createdAt:now()};
 if(kind==='contact')return pacedCreate(r,data,'contact');
 await setDoc(r,data);return {id:r.id};
}
async function answer(id,accept){
 const r=ref('oneInvites',id),snap=await getDoc(r),i=snap.data();
 if(!i||i.to!==uid()||i.status!=='pending')throw Error('This invitation is no longer pending.');
 const b=writeBatch(db);b.update(r,{status:accept?'accepted':'declined'});
 if(accept){
  if(i.kind==='contact'){
   for(const [a,z] of [[i.to,i.from],[i.from,i.to]])b.set(ref('users',a,'contacts',z),{uid:z,inviteId:id,createdAt:now()});
  }else if(i.kind==='space')b.update(roomRef(i.kind,i.room),new FieldPath('participants'),arrayUnion(uid()),new FieldPath('updatedAt'),now(),new FieldPath('joinedAt',uid()),now());
  else b.update(roomRef(i.kind,i.room),{participants:arrayUnion(uid()),updatedAt:now()});
 }
 await b.commit();return {};
}
export async function privateUpload(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>8*1024*1024)throw Error('Spark supports JPEG, PNG and WebP photos up to 8 MB before compression. Video and document uploads are unavailable privately.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  let size=Math.min(720,Math.max(image.naturalWidth,image.naturalHeight));const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  for(let i=0;i<9;i++){
   const scale=size/Math.max(image.naturalWidth,image.naturalHeight);canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
   const photo=canvas.toDataURL('image/jpeg',.72);
   if(photo.startsWith('data:image/jpeg;base64,')&&photo.length<=160000)return {photo,name:file.name.slice(0,255),type:'image/jpeg'};
   size*=.78;
  }
  throw Error('Choose a smaller photo.');
 }finally{URL.revokeObjectURL(url)}
}
async function exportData(){
 const u=uid(),output={exportedAt:new Date().toISOString(),note:'Selected account records and up to 100 rows per personal collection. Shared content and media may require manual export.',collections:{}};
 for(const key of ['users','profiles']){const s=await getDoc(ref(key,u));output[key]=s.data()||null}
 const pref=await getDoc(ref('users',u,'prefs','main'));
 output.collections.prefs=pref.exists()?[{id:'main',...pref.data()}]:[];
 for(const key of ['contacts','blocks','threads','saved','v2Pulse','v2Tickets']){const s=await getDocs(query(col('users',u,key),limit(100)));output.collections[key]=s.docs.map(d=>({id:d.id,...d.data()}))}
 for(const key of ['posts','discoverPosts']){const s=await getDocs(query(col(key),where('uid','==',u),limit(100)));output.collections[key]=s.docs.map(d=>({id:d.id,...d.data()}))}
 return output;
}
export async function api(action,d={}){
 const u=requireUser();
 if(action==='relay')return {ice:[]};
 if(action==='contact')return invite('contact','',d.target);
 if(action==='answer')return answer(d.id,d.accept);
 if(action==='group'||action==='space'){
  const name=String(d.name||'').trim();if(!name||name.length>60)throw Error('Use a name of 1–60 characters.');
  const r=doc(col(action==='group'?'conversations':'oneSpaces')),group=action==='group';
  await pacedCreate(r,{...(group?{type:'group',groupName:name,memberProfiles:{}}:{name,mods:[]}),participants:[u],createdBy:u,createdAt:now(),updatedAt:now()},'room');
  if(group){let failed=0;for(const target of [...new Set(d.members||[])].slice(0,19)){try{await invite('group',r.id,target,name)}catch{failed++}}return {id:r.id,failed}}
  return {id:r.id};
 }
 if(action==='circle'){
  const own=await getDocs(query(col('users',u,'contacts'),limit(201)));
  if(own.size>200)throw Error('Circle supports up to 200 contacts.');
  const audience=[u];for(const row of own.docs){
   const target=row.id;
   const [other,blocked]=await Promise.all([getDoc(ref('users',target,'contacts',u)).catch(()=>null),getDoc(ref('users',u,'blocks',target))]);
   if(other?.exists()&&!blocked.exists())audience.push(target);
  }
  const p=await readProfile(u);
  await pacedCreate(ref('posts',d.id),{uid:u,displayName:label(p),text:d.text,mediaUrl:'',mediaType:d.photo?'image/jpeg':'',mediaName:d.photo?String(d.name||'Photo').slice(0,255):'',createdAt:now(),likes:{},audience,...(d.photo?{photo:d.photo}:{})},'post');
  return {count:audience.length-1};
 }
 if(action==='export')return exportData();
 if(action==='feedback'){
  const text=String(d.text||'').trim();if(!text||text.length>600)throw Error('Write 1–600 characters.');
  return pacedCreate(doc(col('oneFeedback')),{uid:u,text,page:'hub',createdAt:now()},'feedback');
 }
 if(action==='flags'){await setDoc(ref('oneConfig','main'),{announcement:String(d.announcement||'').slice(0,280),spacePosts:!!d.spacePosts,discoverPosts:!!d.discoverPosts,calls:!!d.calls,updatedAt:now()});return {}}
 if(['invite','role','remove','leave','post','vote','complete','removeItem'].includes(action)){
  const r=ref('oneSpaces',d.room),item=()=>ref('oneSpaces',d.room,'items',d.id);
  if(action==='invite'){const room=(await getDoc(r)).data();if(!room||room.createdBy!==u)throw Error('Only the Room owner can invite.');return invite('space',d.room,d.target,room.name)}
  if(action==='role'){await updateDoc(r,{mods:d.promote?arrayUnion(d.target):arrayRemove(d.target),updatedAt:now()});return {}}
  if(action==='remove'||action==='leave'){const t=action==='leave'?u:d.target;await updateDoc(r,{participants:arrayRemove(t),mods:arrayRemove(t),updatedAt:now()});return {}}
  if(action==='post'){
   const row={kind:d.kind,text:String(d.text||'').trim(),uid:u,createdAt:now()};
   if(d.kind==='polls')Object.assign(row,{options:d.options||[],votes:{}});
   if(d.kind==='calendar')row.when=d.when;
   if(d.kind==='tasks')Object.assign(row,{assignee:d.assignee,done:false});
   if(d.photo)row.photo=d.photo;
   const post=doc(col('oneSpaces',d.room,'items')),batch=writeBatch(db);
   batch.set(ref('users',u,'pace','space'),{at:now(),id:post.id});batch.set(post,row);
   batch.update(r,{lastPost:post.id,lastPostAt:now(),lastPostBy:u,updatedAt:now()});
   await batch.commit();return {id:post.id};
  }
  if(action==='vote'){await updateDoc(item(),new FieldPath('votes',u),d.choice);return {}}
  if(action==='complete'){const s=await getDoc(item());await updateDoc(item(),{done:!s.data().done});return {}}
  if(action==='removeItem'){await deleteDoc(item());return {}}
 }
 throw Error('This feature requires a trusted backend and is unavailable in Spark.');
}
