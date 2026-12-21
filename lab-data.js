import {db} from './account.js';
import {doc,collection,query,orderBy,limit,onSnapshot,writeBatch,serverTimestamp,runTransaction,increment,setDoc,deleteDoc,getDocFromServer,addDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {initialRoster,nextRoster,proposal} from './lab-core.js';
const ref=(table,key)=>doc(db,table,key);
const table=key=>collection(db,key);
const roster=()=>ref('labRoster','main');
export const seat=id=>ref('labSeats',id);
export const ownerRef=()=>ref('usernames','creatorofgantum');
export const read=getDocFromServer;
export function watch(ref,consume,fail){
 return onSnapshot(ref,{includeMetadataChanges:true},s=>{if(!s.metadata.hasPendingWrites&&!s.metadata.fromCache)consume(s)},fail);
}
export const watchRoster=(consume,fail)=>watch(roster(),snap=>consume(snap.data()||initialRoster()),fail);
export const watchSeats=(consume,fail)=>watch(query(table('labSeats'),limit(50)),s=>consume(s.docs.map(x=>({id:x.id,...x.data()}))),fail);
export const watchPosts=(consume,fail)=>watch(query(table('labMessages'),orderBy('createdAt','desc'),limit(50)),s=>consume(s.docs.map(x=>({id:x.id,...x.data()})).reverse()),fail);
export const invite=(uid,handle)=>setDoc(seat(uid),{handle,createdAt:serverTimestamp()});
export const removeSeat=uid=>deleteDoc(seat(uid));
export const removePost=id=>deleteDoc(ref('labMessages',id));
export const report=(uid,id)=>addDoc(table('reports'),{reporterId:uid,targetType:'labMessage',targetId:id,reason:'inappropriate',createdAt:serverTimestamp()});
export async function postHuman(user,handle,text,ask){
 const post=doc(table('labMessages')),batch=writeBatch(db),now=serverTimestamp();
 batch.set(post,{kind:'person',uid:user.uid,handle,text,ask,createdAt:now});
 batch.set(ref('labPace',user.uid),{postId:post.id,at:now});
 await batch.commit();
}
export async function publishReply(source,text,model){
 const target=ref('labMessages','reply_'+source.id);
 await runTransaction(db,async tx=>{
  const [question,taken,state]=await Promise.all([tx.get(ref('labMessages',source.id)),tx.get(target),tx.get(roster())]);
  if(!question.exists()||taken.exists())throw Error('Question removed or already answered.');
  const agent=question.data().ask,r=state.data()||initialRoster();
  if(!r.members.includes(agent))throw Error('Reviewer unavailable.');
  tx.set(target,{kind:'reply',agent,text,model,source:source.id,guest:proposal(agent,text,r),createdAt:serverTimestamp()});
 });
}
export async function publishGuest(parent,text,model){
 const activity=doc(table('publicGtc')),post=ref('labMessages','join_'+parent.guest);
 return runTransaction(db,async tx=>{
  const [origin,state]=await Promise.all([tx.get(ref('labMessages',parent.id)),tx.get(roster())]);
  if(!origin.exists()||origin.data().guest!==parent.guest)throw Error('The invitation is no longer available.');
  const now=serverTimestamp();
  const next=nextRoster(state.data()||initialRoster(),parent.agent,parent.guest,post.id,activity.id,now);
  tx.set(post,{kind:'join',agent:parent.guest,text,model,source:parent.id,sponsor:parent.agent,createdAt:now});
  tx.set(roster(),next);
  if(next.awardId){
    tx.set(activity,{kind:'team',agent:parent.agent,units:1,createdAt:now});
    tx.set(ref('recognitionSupply','main'),{issuedUnits:increment(1),recipientId:'lab_'+parent.agent,eventId:'lab',updatedAt:now},{merge:true});
  }
  return !!next.awardId;
 });
}
