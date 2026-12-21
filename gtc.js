import {db} from './account.js';
import {collection,query,orderBy,limit,onSnapshot,startAfter,getDocsFromServer} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {isRole,unit} from './lab-core.js';
const $=id=>document.getElementById(id);
const table=collection(db,'publicGtc');
let stop,more=false,cursor=null,seq=0,connectionTimer;
const order=()=>orderBy('createdAt','desc');
function display(snap,live){
 clearTimeout(connectionTimer);
 const list=$('entries');list.replaceChildren();
 for(const entry of snap.docs){
  const {kind,units,agent,createdAt}=entry.data();
  if(units!==1||!(kind==='pass'||(kind==='team'&&isRole(agent)))||!createdAt?.toDate)continue;
  const row=document.createElement('li'),name=document.createElement('strong'),time=document.createElement('time'),amount=document.createElement('b'),col=document.createElement('div');
  name.textContent=kind==='pass'?'Welcome pass':agent+' · AI invitation award';
  const date=createdAt.toDate();time.textContent=date.toLocaleString();time.dateTime=date.toISOString();
  amount.textContent=unit(units)+' GTC';const reference=document.createElement('small');reference.textContent='Entry '+entry.id;col.append(name,time,reference);row.append(col,amount);list.append(row);
 }
 cursor=snap.docs.at(-1)||null;
 $('older').disabled=snap.size<20;
 $('latest').disabled=live;
 $('boardStatus').textContent=snap.empty?(live?'No public activity has been recorded yet.':'No earlier entries.'):(live?'Live · recent activity':'Earlier activity · updates paused');
}
function unavailable(){
 clearTimeout(connectionTimer);
 $('boardStatus').textContent='Activity unavailable. Check your connection and try Latest.';
 $('latest').disabled=false;$('older').disabled=true;
}
function latest(){
 const ticket=++seq;stop?.();clearTimeout(connectionTimer);more=false;
 connectionTimer=setTimeout(()=>{if(ticket===seq)unavailable()},15000);$('boardStatus').textContent='Connecting…';
 $('older').disabled=$('latest').disabled=true;
 stop=onSnapshot(query(table,order(),limit(20)),{includeMetadataChanges:true},snap=>{
  if(ticket!==seq||snap.metadata.hasPendingWrites)return;
  if(snap.metadata.fromCache){$('boardStatus').textContent='Waiting for a connection…';$('latest').disabled=false;return}
  display(snap,true);
 },()=>{if(ticket===seq)unavailable()});
}
$('latest').onclick=latest;
$('older').onclick=async()=>{
 if(!cursor||more)return;more=true;stop?.();const ticket=++seq;
 $('older').disabled=true;$('latest').disabled=false;
 try{const snap=await getDocsFromServer(query(table,order(),startAfter(cursor),limit(20)));
  if(ticket===seq)display(snap,false);
 }catch{if(ticket===seq)unavailable()}finally{more=false}
};
latest();
