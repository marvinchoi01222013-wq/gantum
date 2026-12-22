import {auth,onAuthStateChanged,signOut,ensureProfile,avatar,label,connectionError} from './account.js';
import {followCounts} from './follow.js';
import {formatPoints,validUid,isActivated,readTotal,watchActivity,savedContacts,activateCredits,sendKudos,readKudos,hasPassed,passStar} from './recognition.js?v=spark1';
import {creatorHandle,PrivateAILab} from './ai-lab.js?v=spark1';
const $=id=>document.getElementById(id);
const aiLab=new PrivateAILab($);
const E=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
let user=null,generation=0,active=false,unwatch=null,totalRequest=0,activating=false,sending=false,contacts=[],canGiveKudos=false;
function feedback(id,text,err=false){$(id).textContent=text;$(id).className='feedback'+(err?' error':' success')}
const current=(g,u)=>generation===g&&user?.uid===u;
function grantError(e){if(e?.code==='permission-denied')return 'This recognition was not accepted. Only the reserved @creatorofgantum account can give kudos. Check that both accounts have activated Credits, saved each other as contacts, and neither account is blocked. The configured supply limit or updated rules may also prevent a grant.';if(e?.code==='unavailable'||e?.code==='deadline-exceeded')return 'Connection unavailable. Check your connection and try again.';return connectionError(e)}
async function refreshTotal(g,uid){const ticket=++totalRequest;try{const [units,kudos]=await Promise.all([readTotal(uid),readKudos(uid)]);if(!current(g,uid)||ticket!==totalRequest)return;$('balance').textContent=formatPoints(units);$('kudosCount').textContent=kudos.toLocaleString('en-US');$('syncStatus').textContent='Synced with Gantum';feedback('activityFeedback','')}catch(e){if(!current(g,uid)||ticket!==totalRequest)return;console.warn('Point total unavailable',e);$('syncStatus').textContent='Unable to verify current total';feedback('activityFeedback','Your point total could not be refreshed. Please retry when connected.',true)}}
function renderActivity(rows){const root=$('activity');root.replaceChildren();if(!rows.length){root.append(E('li','note','No confirmed activity yet.'));return}for(const row of rows){const welcome=row.kind==='welcome';const title={welcome:'Welcome recognition',kudos:'Kudos received',sent:'Welcome point passed',received:'Welcome point received'}[row.kind];if(!title)continue;const li=E('li','activity-item'),info=E('div','activity-detail'),date=row.createdAt?.toDate?.(),time=E('time','',date?date.toLocaleString():'Time unavailable');if(date)time.dateTime=date.toISOString();info.append(E('strong','',title),time);li.append(E('span','activity-icon',welcome?'✓':'✦'),info,E('span','activity-amount',(row.units>0?'+':'')+formatPoints(row.units)+' GTC'));root.append(li)}}
function updateKudosEnabled(){const select=$('recipient');select.disabled=!active||!canGiveKudos||sending||!contacts.length;$('giveKudos').disabled=!active||!canGiveKudos||sending||!contacts.some(c=>c.uid===select.value)}
async function loadContacts(g,uid){if(!canGiveKudos||!current(g,uid))return;contacts=[];const select=$('recipient');select.replaceChildren(new Option('Loading contacts…',''));updateKudosEnabled();try{const rows=await savedContacts(uid);if(!current(g,uid))return;contacts=rows;select.replaceChildren(new Option(rows.length?'Choose a contact':'No saved contacts',''));for(const c of rows)select.append(new Option(c.label+(c.handle?' (@'+c.handle+')':''),c.uid));updateKudosEnabled()}catch(e){if(!current(g,uid))return;select.replaceChildren(new Option('Contacts unavailable',''));feedback('kudosFeedback','Your contacts could not be loaded. Refresh Credits and try again.',true)}}
function startLive(g,uid){if(!current(g,uid))return;active=true;unwatch?.();void populatePass(g,uid);$('activation').hidden=true;$('livePoints').hidden=false;$('kudosCard').hidden=!canGiveKudos;$('balance').textContent='—';$('kudosCount').textContent='—';$('syncStatus').textContent='Checking your account…';$('activity').replaceChildren(E('li','note','Loading your activity…'));unwatch=watchActivity(uid,(rows,meta)=>{if(!current(g,uid))return;if(meta.pending)return;renderActivity(rows);if(!meta.fromCache&&rows.some(r=>r.kind==='sent')){passed=true;showSent()}if(meta.fromCache){$('syncStatus').textContent='Showing cached activity; reconnect to verify total';return}void refreshTotal(g,uid)},e=>{if(!current(g,uid))return;feedback('activityFeedback','Recognition activity could not be loaded. Check the updated Gantum rules.',true)});void refreshTotal(g,uid);void loadContacts(g,uid)}
$('activate').onclick=async()=>{if(!user||active||activating)return;const uid=user.uid,g=generation;activating=true;$('activate').disabled=true;feedback('activationFeedback','Registering your account…');try{await activateCredits(uid);if(!current(g,uid))return;feedback('activationFeedback','');startLive(g,uid)}catch(e){if(!current(g,uid))return;try{if(await isActivated(uid)&&current(g,uid)){startLive(g,uid);return}}catch{}if(current(g,uid))feedback('activationFeedback','Could not activate Credits. Check your connection, the global point limit and the updated Firestore rules.',true)}finally{if(current(g,uid)){activating=false;$('activate').disabled=false}}};
$('recipient').onchange=updateKudosEnabled;
$('kudosForm').onsubmit=async e=>{e.preventDefault();if(!user||!active||!canGiveKudos||sending)return;const uid=user.uid,g=generation,recipient=$('recipient').value;if(!validUid(recipient)||recipient===uid||!contacts.some(c=>c.uid===recipient))return;sending=true;updateKudosEnabled();feedback('kudosFeedback','Recording your kudos…');try{const result=await sendKudos(uid,recipient);if(!current(g,uid))return;feedback('kudosFeedback',result.duplicate?'You have already recognized this contact.':'Kudos recorded. Your contact received 0.10 recognition points.');if(!result.duplicate)$('recipient').value=''}catch(e){if(current(g,uid))feedback('kudosFeedback',grantError(e),true)}finally{if(current(g,uid)){sending=false;updateKudosEnabled()}}};
$('refreshPoints').onclick=()=>{if(active&&user){void refreshTotal(generation,user.uid);void loadContacts(generation,user.uid);if(!passing)void populatePass(generation,user.uid)}};
$('logout').onclick=async()=>{try{await signOut(auth);location.replace('signin.html')}catch(e){$('loading').hidden=false;$('loading').textContent=connectionError(e)}};
async function loadMilestone(g,uid){$('followers').textContent='Loading…';$('milestoneProgress').value=0;$('milestoneStatus').textContent='Checking your follower count…';try{const result=await followCounts(uid);if(!current(g,uid))return;const n=result.followers;if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid count');$('followers').textContent=n.toLocaleString('en-US');$('milestoneProgress').value=Math.min(n,100000);$('milestoneStatus').textContent=n>=100000?'Community milestone reached! No cash or point payout is attached.':(100000-n).toLocaleString('en-US')+' followers remaining to the recognition target.'}catch{if(current(g,uid)){$('followers').textContent='Unavailable';$('milestoneStatus').textContent='Follower count could not be loaded.'}}}
async function open(u){const g=++generation;resetPass();totalRequest++;unwatch?.();unwatch=null;user=u;active=false;contacts=[];activating=false;sending=false;canGiveKudos=false;aiLab.enable(false);$('activate').disabled=false;feedback('activationFeedback','');feedback('kudosFeedback','');feedback('activityFeedback','');$('aiLab').hidden=true;$('kudosCard').hidden=true;$('dashboard').hidden=true;$('activation').hidden=true;$('livePoints').hidden=true;$('loading').hidden=false;$('loading').textContent='Opening your Credits account…';$('logout').disabled=!u;if(!u){location.replace('signin.html');return}try{const profile=await ensureProfile(u);if(!current(g,u.uid))return;avatar($('myAvatar'),profile);$('accountName').textContent=label(profile);canGiveKudos=creatorHandle(profile.username);aiLab.enable(canGiveKudos);$('loading').hidden=true;$('dashboard').hidden=false;if(canGiveKudos&&location.hash==='#aiLab')$('aiLab').scrollIntoView({block:'start'});void loadMilestone(g,u.uid);try{const joined=await isActivated(u.uid);if(!current(g,u.uid))return;if(joined)startLive(g,u.uid);else $('activation').hidden=false}catch(e){if(current(g,u.uid)){$('activation').hidden=false;$('activate').disabled=true;feedback('activationFeedback','Credits account could not be verified. Publish the new rules and refresh when connected.',true)}}}catch(e){if(current(g,u.uid))$('loading').textContent=connectionError(e)}}
let passed=false,passing=false,passTicket=0;
function resetPass(){
 ++passTicket;passed=false;passing=false;$('passForm').hidden=false;$('passOK').checked=false;
 $('passTo').replaceChildren();$('passTo').disabled=true;$('passButton').disabled=true;feedback('passStatus','');
}
function showSent(){
 $('passForm').hidden=true;feedback('passStatus','Your one-time welcome point has been passed. See Public activity for recent entries.');
}
function enablePass(){
 $('passButton').disabled=passing||passed||!active||!$('passTo').value||!$('passOK').checked;
}
async function populatePass(g,uid){
 const ticket=++passTicket;
 $('passButton').disabled=true;$('passTo').disabled=true;$('passOK').checked=false;
 try{
  const already=await hasPassed(uid);
  if(!current(g,uid)||ticket!==passTicket)return;
  if(already||passed){passed=true;showSent();return}
  const list=await savedContacts(uid);
  if(!current(g,uid)||ticket!==passTicket||passed)return;
  const options=list.map(c=>new Option(c.label+(c.handle?' (@'+c.handle+')':''),c.uid));
  $('passTo').replaceChildren(new Option(list.length?'Select a contact':'Add a contact first',''),...options);
  $('passTo').disabled=!list.length;feedback('passStatus','');enablePass();
 }catch{if(current(g,uid)&&ticket===passTicket)feedback('passStatus','Could not verify your welcome point. Use Refresh when online.',true)}
}
$('passTo').onchange=()=>{$('passOK').checked=false;enablePass()};
$('passOK').onchange=enablePass;
$('passForm').onsubmit=async e=>{
 e.preventDefault();const g=generation,uid=user?.uid,to=$('passTo').value;
 if(!active||!uid||passing||passed||!$('passOK').checked||!validUid(to)||uid===to)return;
 passing=true;$('passTo').disabled=true;enablePass();feedback('passStatus','Confirming the pass…');
 try{await passStar(uid,to);if(current(g,uid)){passed=true;showSent();void refreshTotal(g,uid)}}
 catch{if(current(g,uid)&&!passed)feedback('passStatus','Pass could not be confirmed. Refresh first. Both people need activated Credits and mutual unblocked contacts.',true)}
 finally{if(current(g,uid)){passing=false;$('passTo').disabled=false;enablePass()}}
};
await auth.authStateReady();onAuthStateChanged(auth,open);
