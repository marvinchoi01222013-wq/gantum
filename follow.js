import {db} from "./account.js?v=301";
import {collection,doc,getDoc,setDoc,deleteDoc,query,where,onSnapshot,serverTimestamp,getCountFromServer} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
export const followId=(from,to)=>from+"~"+to;
export const memberLink=uid=>"member.html?uid="+encodeURIComponent(uid);
export function watchFollowing(uid,cb,fail=console.error){return onSnapshot(query(collection(db,"follows"),where("from","==",uid)),s=>cb(new Set(s.docs.map(d=>d.data().to))),fail)}
export async function changeFollow(from,to,wanted){if(!from||!to||from===to)throw Error("You cannot follow yourself.");const ref=doc(db,"follows",followId(from,to)),existing=await getDoc(ref);if(wanted&&!existing.exists())await setDoc(ref,{from,to,createdAt:serverTimestamp()});if(!wanted&&existing.exists())await deleteDoc(ref)}
export async function relationship(from,to){const s=await getDoc(doc(db,"follows",followId(from,to)));return s.exists()}
export async function followCounts(uid){const root=collection(db,"follows");const [followers,following]=await Promise.all([getCountFromServer(query(root,where("to","==",uid))),getCountFromServer(query(root,where("from","==",uid)))]);return{followers:followers.data().count,following:following.data().count}}
