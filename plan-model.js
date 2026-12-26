export function planState(plan,participants,joinedAt={}){
 const created=plan.createdAt?.toMillis?.()||0;
 const people=plan.audience.filter(id=>participants.includes(id)&&(!joinedAt[id]?.toMillis||joinedAt[id].toMillis()<=created));
 const confirmed=people.filter(id=>plan.confirmations?.[id]===plan.revision);
 const membershipChanged=people.length!==plan.audience.length;
 return {people,confirmed,membershipChanged,confirmedAll:!plan.cancelled&&!membershipChanged&&people.length>0&&confirmed.length===people.length}
}
export function validPlanTime(start,duration,now=Date.now()){
 return Number.isSafeInteger(start)&&start>now&&Number.isInteger(duration)&&duration>=30&&duration<=360&&duration%30===0
}

export function planChanged(old,next){
 return ['title','start','end','place'].some(k=>old[k]!==next[k]) ||
 old.audience.length!==next.audience.length || next.audience.some(id=>!old.audience.includes(id))
}
export function availableAudience(ids,organizer){
 return [...new Set([organizer,...ids])]
}
export function visibleWindows(windows,expanded=false,selected=0){
 const visible=expanded?windows:windows.slice(0,12);
 const chosen=windows.find(x=>x.start===selected);
 return chosen&&!visible.includes(chosen)?[...visible,chosen]:visible
}
export function planTimeLabel(start,end,formatDay,formatHour){
 const a=new Date(start),b=new Date(end),same=a.toDateString()===b.toDateString();
 return formatDay(start)+' · '+formatHour(start)+' – '+(same?'':formatDay(end)+' · ')+formatHour(end)
}
