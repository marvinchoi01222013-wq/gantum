export const MAX_SIZE=20*1024*1024, MAX_DURATION=60;
export const guideClips=[
 {id:"guide-messages",caption:"Send your first message",description:"Find a saved contact by username and write a message. Keep personal information private.",seconds:12},
 {id:"guide-circle",caption:"Share with your Circle",description:"Circle updates are for your selected saved contacts. Check the audience before sending.",seconds:12},
 {id:"guide-discover",caption:"Explore Discover",description:"Choose Members, search a username, and use the follower sort to explore public profiles.",seconds:12},
 {id:"guide-privacy",caption:"Control your profile",description:"Your Discover visibility is optional. Review your sharing settings and use blocking or reporting if needed.",seconds:12}
].map(g=>({...g,guide:true,mediaUrl:"clips-media/"+g.id+".mp4",uid:"",status:"approved",commentsOpen:false}));
export function validateVideo(file,duration){if(!file||!["video/mp4","video/webm"].includes(file.type)||file.size<=0||file.size>MAX_SIZE)throw Error("Choose an MP4 or WebM video up to 20 MB.");if(!Number.isFinite(duration)||duration<1||duration>MAX_DURATION)throw Error("Choose a video between 1 and 60 seconds.");return true}
export function validCloudURL(url){try{const u=new URL(url);return u.protocol==="https:"&&u.hostname==="res.cloudinary.com"&&!u.port&&!u.username&&!u.password&&u.pathname.startsWith("/beglmhlk/video/upload/")&&url.length<=2048}catch{return false}}
export function visibleClips(rows,{mode,uid,blocked,following}){return rows.filter(c=>mode==="mine"?c.uid===uid:mode==="review"?c.status==="pending":c.guide||(!blocked.has(c.uid)&&c.status==="approved"&&(mode!=="following"||following.has(c.uid))))}
export function compareClips(a,b){return (b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0)||a.id.localeCompare(b.id)}
