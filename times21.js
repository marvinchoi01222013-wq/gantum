export const step=1800000
export function midnight(date=new Date(),offset=0){return new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset)}
export function daysFrom(start,count){return Array.from({length:count},(_,i)=>midnight(start,i))}
export function times(date){
 const result=[]
 for(let t=Math.ceil(+midnight(date)/step)*step;t<+midnight(date,1);t+=step)result.push(t)
 return result
}
export function segments(date,sets,now){
 const out=[]
 for(const t of times(date)){
  if(t<=now)continue
  const ids=[...sets].filter(([,s])=>s.has(t)).map(([id])=>id)
  if(!ids.length)continue
  const prev=out.at(-1)
  if(prev&&prev.end===t&&prev.ids.length===ids.length&&ids.every((id,i)=>id===prev.ids[i]))prev.end+=step
  else out.push({start:t,end:t+step,ids})
 }
 return out.sort((a,b)=>b.ids.length-a.ids.length||b.end-b.start-(a.end-a.start)||a.start-b.start)
}
export function safeSlots(list,now){
 return new Set((Array.isArray(list)?list:[]).filter(t=>Number.isSafeInteger(t)&&t>now&&t<+midnight(new Date(now),35)))
}

export function fitWindows(date,sets,now,duration=90){
 const ms=duration*60000;if(!Number.isInteger(duration)||duration<30||duration>360||duration%30)return [];
 const out=[];const endOfDay=+midnight(date,1);
 for(const start of times(date)){
  if(start<=now||start+ms>endOfDay)continue;
  const ids=[...sets].filter(([,s])=>{for(let t=start;t<start+ms;t+=step)if(!s.has(t))return false;return true}).map(([id])=>id);
  if(ids.length)out.push({start,end:start+ms,ids});
 }
 return out.sort((a,b)=>b.ids.length-a.ids.length||a.start-b.start)
}
