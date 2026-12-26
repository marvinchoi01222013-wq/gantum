export const PAGE=40;
export const LIVE_CAP=500;
export const latestPage=(f,ref,n=PAGE)=>f.query(ref,f.orderBy('createdAt','asc'),f.limitToLast(n));
export const earlierPage=(f,ref,boundary)=>f.query(ref,f.orderBy('createdAt','asc'),f.endBefore(boundary),f.limitToLast(PAGE));
export const livePage=(f,ref,boundary)=>f.query(ref,f.orderBy('createdAt','asc'),f.startAt(boundary),f.limit(LIVE_CAP));
export function mergePages(pages){
 const map=new Map();
 for(const rows of pages)for(const row of rows)map.set(row.id,row);
 return [...map.values()].sort((a,b)=>(a.createdAt?.toMillis?.()||0)-(b.createdAt?.toMillis?.()||0)||(a.id<b.id?-1:a.id>b.id?1:0))
}
