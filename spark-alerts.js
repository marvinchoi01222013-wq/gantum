import {db} from './account.js?v=301';
import {doc,collection,query,where,orderBy,limit,onSnapshot,setDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const toMs=t=>t?.toMillis?.()||0;
export const markSeen=uid=>setDoc(doc(db,'users',uid,'sparkSeen','main'),{at:serverTimestamp()});
export function watchActivity(uid,callback,fail=()=>{}){
 const result={requests:[],rooms:[],calls:[],follows:[],threads:[],spaces:[],roomPrefs:[],roomPrefsReady:false,seen:0},stops=[];
 const input=(key,q,fn=s=>s.docs.map(d=>({id:d.id,...d.data()})))=>stops.push(onSnapshot(q,{includeMetadataChanges:true},s=>{if(s.metadata.fromCache||s.metadata.hasPendingWrites)return;result[key]=fn(s);if(key==='roomPrefs')result.roomPrefsReady=true;emit()},()=>{if(key==='seen')result.seen=0;else result[key]=[];emit();fail()}));
 function emit(){
  const threads=new Map(result.threads.map(d=>[d.id,d]));
  const prefs=new Map(result.roomPrefs.map(d=>[d.id,d]));
  const rows=[
   ...result.spaces.filter(d=>result.roomPrefsReady&&d.lastPostAt&&d.lastPostBy!==uid&&!prefs.get(d.id)?.muted&&toMs(d.lastPostAt)>=toMs(d.joinedAt?.[uid])).map(d=>({key:'space:'+d.id+':'+d.lastPost,kind:'messages',text:'New Room activity',space:d.id,at:d.lastPostAt})),
   ...result.rooms.filter(d=>d.lastMessageAt&&d.lastSender&&d.lastSender!==uid&&!threads.get(d.id)?.muted).map(d=>({key:'message:'+d.id+':'+d.lastMessage,kind:'messages',text:d.type==='group'?'New message in '+(d.groupName||'a group'):'New direct message',room:d.id,at:d.lastMessageAt,read:toMs(d.lastMessageAt)<=Math.max(result.seen,toMs(threads.get(d.id)?.seen))})),
   ...result.calls.filter(d=>['declined','expired','cancelled'].includes(d.state)||(d.state==='ringing'&&Date.now()-toMs(d.createdAt)>90000)).map(d=>({key:'call:'+d.id,kind:'calls',text:'Missed '+d.kind+' call',at:d.updatedAt||d.createdAt})),
   ...result.follows.map(d=>({key:'follow:'+d.id,kind:'social',text:'A member followed you',at:d.createdAt,peer:d.from}))
  ].map(d=>({...d,read:d.read??toMs(d.at)<=result.seen})).sort((a,b)=>toMs(b.at)-toMs(a.at)).slice(0,80);
  callback(rows,result.requests.length);
 }
 input('seen',doc(db,'users',uid,'sparkSeen','main'),s=>toMs(s.data()?.at));
 input('threads',collection(db,'users',uid,'threads'));input('roomPrefs',collection(db,'users',uid,'roomPrefs3'));input('spaces',query(collection(db,'oneSpaces'),where('participants','array-contains',uid),limit(100)));
 input('requests',query(collection(db,'oneInvites'),where('to','==',uid),where('status','==','pending'),limit(80)));
 input('rooms',query(collection(db,'conversations'),where('participants','array-contains',uid),orderBy('updatedAt','desc'),limit(80)));
 input('calls',query(collection(db,'calls'),where('calleeId','==',uid),orderBy('createdAt','desc'),limit(30)));
 input('follows',query(collection(db,'follows'),where('to','==',uid),orderBy('createdAt','desc'),limit(30)));
 return ()=>stops.forEach(stop=>stop());
}
