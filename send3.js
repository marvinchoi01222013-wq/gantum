// Stable client-assigned message ID. Repeated network attempts race safely.
export async function commitMessage({db,doc,runTransaction,serverTimestamp,uid,room,id,payload}){
 const ref=doc(db,'conversations',room,'messages',id);
 return runTransaction(db,async tx=>{
  const existing=await tx.get(ref);
  if(existing.exists()){if(existing.data().senderId!==uid)throw Error('Message ID collision.');return 'already-sent'}
  tx.set(doc(db,'users',uid,'pace','message'),{id,at:serverTimestamp()});
  tx.set(ref,{...payload,createdAt:serverTimestamp()});
  tx.update(doc(db,'conversations',room),{updatedAt:serverTimestamp(),lastSender:uid,lastMessage:id,lastMessageAt:serverTimestamp()});
  return 'sent';
 });
}
export function withDeadline(promise,ms=15000){
 let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Confirmation timed out. Retry this same message.')),ms)})]).finally(()=>clearTimeout(timer))
}
