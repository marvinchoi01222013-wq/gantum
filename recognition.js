// Account-linked non-monetary recognition. Firestore rules independently
// enforce fixed grants and the global cap; no trust in browser balances.
import {starRecords} from './lab-core.js';
import {db,readProfile} from './account.js';
import {collection,doc,getDocs,getDocFromServer,getAggregateFromServer,sum,where,getCountFromServer,query,orderBy,limit,onSnapshot,writeBatch,increment,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
export const MAX_POINTS=1_220_000;
export const WELCOME_UNITS=1;
export const KUDOS_UNITS=10;
export const formatPoints=units=>(units/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export const validUid=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(value);
const events=uid=>collection(db,'recognitionAccounts',uid,'events');
const receipt=(uid,eventId)=>doc(db,'recognitionAccounts',uid,'events',eventId);
const supply=()=>doc(db,'recognitionSupply','main');
function requireUid(uid){if(!validUid(uid))throw Error('Invalid account identifier.');}
export async function isActivated(uid){requireUid(uid);return (await getDocFromServer(receipt(uid,'welcome'))).exists()}
export async function readTotal(uid){requireUid(uid);const result=await getAggregateFromServer(events(uid),{units:sum('units')});const n=result.data().units;if(!Number.isSafeInteger(n)||n<0||n>MAX_POINTS*100)throw Error('Point total is unavailable.');return n;}
export function watchActivity(uid,callback,fail){requireUid(uid);return onSnapshot(query(events(uid),orderBy('createdAt','desc'),limit(25)),{includeMetadataChanges:true},snap=>{const rows=snap.docs.filter(d=>!d.metadata.hasPendingWrites).map(d=>({...d.data(),id:d.id}));callback(rows,{fromCache:snap.metadata.fromCache,pending:snap.metadata.hasPendingWrites})},fail)}
export async function savedContacts(uid){requireUid(uid);const snapshot=await getDocs(collection(db,'users',uid,'contacts'));return (await Promise.all(snapshot.docs.filter(d=>validUid(d.id)&&d.id!==uid).map(async d=>{const p=await readProfile(d.id).catch(()=>d.data());return {uid:d.id,label:String(p?.displayName||p?.username||'Contact').slice(0,60),handle:String(p?.username||'').slice(0,20)}}))).sort((a,b)=>a.label.localeCompare(b.label))}
async function award(actor,recipient,kind){
 requireUid(actor);requireUid(recipient);
 if(kind==='welcome'&&actor!==recipient||kind==='kudos'&&actor===recipient||!['welcome','kudos'].includes(kind))throw Error('This recognition action is not allowed.');
 const units=kind==='welcome'?WELCOME_UNITS:KUDOS_UNITS,eventId=kind==='welcome'?'welcome':'kudos_'+actor,ref=receipt(recipient,eventId);
 // A duplicate or forged grant is denied by the rules, even if the browser
 // skips this convenience check. No editable account balance is written.
 if((await getDocFromServer(ref)).exists())return {duplicate:true};
 const batch=writeBatch(db);
 batch.set(ref,{actorId:actor,recipientId:recipient,kind,units,createdAt:serverTimestamp()});
 batch.set(supply(),{issuedUnits:increment(units),recipientId:recipient,eventId,updatedAt:serverTimestamp()},{merge:true});
 await batch.commit();return {duplicate:false};
}
export const activateCredits=uid=>award(uid,uid,'welcome');
export const sendKudos=(actor,recipient)=>award(actor,recipient,'kudos');

export async function readKudos(uid){
 requireUid(uid);
 return (await getCountFromServer(query(events(uid),where('kind','==','kudos')))).data().count;
}
export async function hasPassed(uid){
 requireUid(uid);
 return (await getDocFromServer(receipt(uid,'sent_star'))).exists();
}
export async function passStar(actor,recipient){
 const log=doc(collection(db,'publicGtc'));
 const records=starRecords(actor,recipient,log.id,serverTimestamp());
 const batch=writeBatch(db);
 batch.set(receipt(actor,'sent_star'),records.out);
 batch.set(receipt(recipient,'star_'+actor),records.in);
 batch.set(log,records.public);
 await batch.commit();
 return log.id;
}
