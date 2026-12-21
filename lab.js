import {auth,onAuthStateChanged,byUsername,watchBlocks} from './account.js';
import {LocalEngine} from './ai-lab.js?v=3';
import {buildPrompt,initialRoster,isRole,proposal,roles,safeDraft,unit} from './lab-core.js';
import * as data from './lab-data.js';

const $=id=>document.getElementById(id);
const node=(tag,cls='',text='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el};
const button=(label,action,style='quiet')=>{const el=node('button',style,label);el.type='button';el.onclick=action;return el};
function say(id,text,error=false){$(id).textContent=text;$(id).className=error?'status error':'status'}
function gate(title,text){$('gate').hidden=false;$('gateTitle').textContent=title;$('gateText').textContent=text}
const engine=new LocalEngine();
let seatsFull=false;
let epoch=0,me,host=false,handle,entered=false,ready=false,roster=initialRoster(),posts=[],disposers=[];
let muted=new Set(),blocked=new Set(),listening=false,known=new Set(),pending=[],draft=null,generating=false,busy=false,run=0,blockedReady=false,postsReady=false,rosterReady=false;
const current=e=>e===epoch;
const subscribed=fn=>disposers.push(fn);
const visible=p=>p.kind!=='person'||(!blocked.has(p.uid)&&!muted.has(p.uid));
const eligible=p=>p.kind==='person'&&isRole(p.ask)&&visible(p)&&!posts.some(a=>a.id==='reply_'+p.id);
function stopAll(){
 ++epoch;entered=ready=blockedReady=postsReady=rosterReady=false;stopAI();
 for(const fn of disposers.splice(0))fn();
 me=null;host=false;seatsFull=false;handle='';roster=initialRoster();posts=[];known.clear();blocked.clear();muted.clear();
 for(const id of ['posts','seats','roster'])$(id).replaceChildren();
 for(const id of ['text','handle'])$(id).value='';
 for(const id of ['room','login','enter','decline','studio','manage'])$(id).hidden=true;
 for(const id of ['feedback','inviteStatus','engine'])say(id,'');
 $('send').disabled=$('text').disabled=true;
 $('sync').textContent='Connecting…';$('ask').replaceChildren(new Option('Room only',''));hint();
}
function denied(){stopAll();gate('Room unavailable','Your invitation may have changed, or the room could not connect. Check mutual contact status and ask the host to verify the room settings. Reload to retry.')}
async function open(user){
 stopAll();const e=epoch;
 if(!user){gate('Sign in to continue','This group is for invited Gantum members. Once signed in, open Messages → Groups → AI Lab Live.');$('login').hidden=false;return}
 me=user;
 try{
  const owner=await data.read(data.ownerRef());if(!current(e))return;
  if(!owner.exists()){gate('Host unavailable','The creator account must be set up first.');return}
  host=owner.data().uid===user.uid;
  if(host){handle='creatorofgantum';startRoom();return}
  subscribed(data.watch(data.seat(user.uid),s=>{
   if(!current(e))return;
   if(!s.exists()){
    if(entered)stopAll();
    gate('Invitation required','Only the creator and invited mutual contacts can join. If you have an invitation, make sure you signed in with the right account.');
    $('enter').hidden=$('decline').hidden=true;return;
   }
   handle=s.data().handle;
   if(entered)return;
   gate('Join AI Lab Live?','The host and invited members, including future guests, can read the group history and your username. Questions addressed to AI are processed on the creator’s device. Keep personal information out. You can leave at any time.');
   $('enter').hidden=$('decline').hidden=false;
  },()=>{if(current(e))denied()}));
 }catch{if(current(e))denied()}
}
function startRoom(){
 if(!me||entered)return;
 const e=epoch;entered=true;$('gate').hidden=true;$('room').hidden=false;
 $('manage').hidden=$('studio').hidden=!host;$('leave').textContent=host?'Back to chats':'Leave room';
 const fail=()=>{if(current(e))denied()};
 function update(){
  if(!current(e)||!blockedReady||!postsReady||!rosterReady)return;
  if(!ready){ready=true;$('send').disabled=$('text').disabled=false}
  $('sync').textContent=navigator.onLine?'Recent 50 · connected':'Offline';
  renderPosts();
  const incoming=posts.filter(p=>!known.has(p.id)&&eligible(p));
  known=new Set(posts.map(p=>p.id));
  if(host&&listening){
    const openIds=new Set(posts.map(p=>p.id));
    pending=pending.filter(id=>openIds.has(id));
    pending.push(...incoming.map(p=>p.id));pump();
  }
 }
 subscribed(watchBlocks(me.uid,ids=>{if(current(e)){blocked=ids;blockedReady=true;update()}},fail));
 subscribed(data.watchRoster(r=>{if(!current(e))return;roster=r;rosterReady=true;renderRoster();update()},fail));
 subscribed(data.watchPosts(rows=>{if(!current(e))return;
  const initial=!postsReady;posts=rows;postsReady=true;
  if(initial)known=new Set(rows.map(p=>p.id));
  update()},fail));
 if(host)subscribed(data.watchSeats(rows=>{
  if(!current(e))return;$('seats').replaceChildren();
  seatsFull=rows.length>=50;$('invite').disabled=seatsFull;
  if(seatsFull)say('inviteStatus','Remove an invitation to free a place.');
  else if($('inviteStatus').textContent==='Remove an invitation to free a place.')say('inviteStatus','');
  for(const seat of rows){
   const row=node('li');
   row.append(node('div','','@'+seat.handle),button('Remove',async()=>{
    if(!confirm('Remove @'+seat.handle+' from this room?'))return;
    try{await data.removeSeat(seat.id)}catch{if(current(e))say('inviteStatus','Could not remove member.',true)}
   }));$('seats').append(row);
  }
 },()=>{if(current(e))say('inviteStatus','Could not load invitations.',true)}));
}
function renderRoster(){
 const choice=$('ask').value;$('roster').replaceChildren();$('ask').replaceChildren(new Option('Room only',''));
 for(const name of roster.members.filter(isRole)){
  const count=roster.counts[name]||0,row=node('li');
  row.append(node('strong','',name+' · '+roles[name][0]),node('small','',count+' joined · '+unit(Math.floor(count/3))+' GTC earned'));
  $('roster').append(row);$('ask').append(new Option('Ask '+name+' · AI',name));
 }
 if(roster.members.includes(choice))$('ask').value=choice;hint();
}
function hint(){$('hint').textContent=$('ask').value?'Only this question goes to the local model. A reply requires the host to be online and approve it.':'Room only · Keep private details out of the group.'}
$('ask').onchange=hint;
function renderPosts(){
 const list=$('posts'),scroll=list.scrollHeight-list.scrollTop-list.clientHeight<=55,top=list.scrollTop;
 const previousFocus=document.activeElement?.dataset?.key;
 list.replaceChildren();
 for(const p of posts.filter(visible)){
  const human=p.kind==='person',mine=human&&p.uid===me.uid;
  const article=node('article','post '+(human?(mine?'mine':''):'bot')),header=node('div','posthead'),actions=node('div','actions');
  header.append(node('strong','',human?'@'+p.handle:p.agent));
  if(!human)header.append(node('span','tag','AI · '+roles[p.agent][0]));
  if(p.kind==='reply'){
   const question=posts.find(x=>x.id===p.source&&visible(x));
   if(question)header.append(node('span','tag','reply to @'+question.handle));
  }
  if(human&&p.ask)header.append(node('span','tag','asks '+p.ask));
  if(p.kind==='reply'&&p.guest&&!roster.members.includes(p.guest))header.append(node('span','tag','invites '+p.guest));
  if(p.kind==='join')header.append(node('span','tag','invited by '+p.sponsor));
  if(p.createdAt?.toDate){const date=p.createdAt.toDate(),time=node('time','',date.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));time.dateTime=date.toISOString();time.title=date.toLocaleString();header.append(time)}
  article.append(header,node('p','',p.text));
  if(host&&eligible(p))actions.append(button('Draft '+p.ask+' reply',()=>generate(p,false),'primary'));
  if(host&&p.kind==='reply'&&p.guest&&!roster.members.includes(p.guest)){
   actions.append(button('Review invitation to '+p.guest,()=>generate(p,true),'primary'));
  }
  if(host||mine)actions.append(button('Remove',()=>managePost(p,'remove')));
  if(!mine&&!host)actions.append(button('Report',()=>managePost(p,'report')));
  if(human&&!mine)actions.append(button('Hide',()=>{muted.add(p.uid);renderPosts()}));
  for(const b of actions.children)b.dataset.key=p.id+b.textContent;
  article.append(actions);list.append(article);
 }
 if(!list.children.length)list.append(node('p','small','No messages to show. Start with a question about Gantum.'));
 if(scroll)list.scrollTop=list.scrollHeight;else list.scrollTop=top;
 if(previousFocus)Array.from(list.querySelectorAll('button')).find(b=>b.dataset.key===previousFocus)?.focus({preventScroll:true});
}
async function managePost(p,action){
 const e=epoch,report=action==='report';
 if(!confirm(report?'Send the message ID to the administrator for review?':'Remove this message from the group? This will not remove separate replies or earned awards.'))return;
 try{if(report)await data.report(me.uid,p.id);else await data.removePost(p.id);
 if(current(e))say('feedback',report?'Report submitted.':'Message removed.')}
 catch{if(current(e))say('feedback','Could not complete that action.',true)}
}
$('composer').onsubmit=async event=>{
 event.preventDefault();const e=epoch,text=$('text').value.trim(),ask=$('ask').value;
 if(!ready||!text||$('send').disabled)return;
 if(!navigator.onLine){say('feedback','Reconnect to send a message.',true);return}
 if(ask&&(/https?:|www\.|\d{5}|\S+@\S+/i.test(text))){say('feedback','Remove links and identifying details before asking an AI.',true);return}
 $('send').disabled=true;say('feedback','Sending…');
 try{await data.postHuman(me,handle,text,ask);if(!current(e))return;
  if($('text').value.trim()===text)$('text').value='';
  say('feedback',ask?'Question posted for '+ask+'.':'Sent.');$('posts').scrollTop=$('posts').scrollHeight;
 }catch{if(current(e))say('feedback','Could not send. Allow four seconds between posts and check your invitation.',true)}
 finally{if(current(e))$('send').disabled=false}
};
$('invites').onsubmit=async event=>{
 event.preventDefault();if(!host||!entered||seatsFull)return;const e=epoch;
 $('invite').disabled=true;say('inviteStatus','Checking contact…');
 try{
  const target=await byUsername($('handle').value);
  if(!current(e))return;
  if(!target||target.uid===me.uid)throw Error('Invalid member');
  await data.invite(target.uid,target.username);
  if(current(e)){$('handle').value='';say('inviteStatus','Invited @'+target.username+'. They can open the group from Messages.')}
 }catch{if(current(e))say('inviteStatus','Check the username, mutual contacts and existing invitations.',true)}
 finally{if(current(e))$('invite').disabled=seatsFull}
};
async function leave(){
 if(host){location.href='chat.html';return}
 if(!me||!confirm('Remove your invitation? Earlier messages stay visible to the room.'))return;
 try{await data.removeSeat(me.uid);location.href='chat.html'}catch{stopAll();gate('Could not leave','Check your connection, then reload to try again.')}
}
$('leave').onclick=$('decline').onclick=leave;
$('enter').onclick=startRoom;
function renderStudio(){
 $('listen').textContent=listening?'Pause listening':'Listen for questions';
 $('listen').setAttribute('aria-pressed',String(listening));
 $('stop').hidden=!generating&&!listening&&!draft;
 $('model').disabled=generating||busy;
 $('draft').hidden=!draft;$('approve').disabled=$('discard').disabled=busy;
 $('stop').disabled=busy;
 if(draft){
  $('draftName').textContent=draft.agent+' · AI draft for review';
  $('result').textContent=draft.text;
  $('suggestion').textContent=draft.join?'Approving adds '+draft.agent+' to the roster and counts one join for '+draft.source.agent+'.':draft.guest?'This reviewer suggests inviting '+draft.guest+' based on the response. The guest needs your separate approval.':'All reviewer roles have joined.';
  $('approve').textContent=draft.join?'Approve guest & first post':'Approve & post';
 }else{$('result').textContent=$('draftName').textContent=$('suggestion').textContent=''}
}
function stopAI(){
 run++;listening=generating=busy=false;draft=null;pending=[];engine.stop();renderStudio();say('engine','Generation stopped.');
}
function pump(){
 if(!host||!listening||generating||draft||busy)return;
 while(pending.length){
  const id=pending.shift(),source=posts.find(p=>p.id===id);
  if(source&&eligible(source)){void generate(source,false,true);return}
 }
}
async function generate(source,join,automatic=false){
 if(!host||!ready)return;
 if(generating||draft||busy){say('feedback','Review the current draft or stop generation first.',true);$('studio').scrollIntoView({block:'nearest'});return}
 const agent=join?source.guest:source.ask;
 if(!isRole(agent)||(join?roster.members.includes(agent):!eligible(source)))return;
 const ticket=++run,model=$('model').value;generating=true;renderStudio();
 if(!automatic)$('studio').scrollIntoView({block:'nearest'});
 say('engine','Starting '+agent+'…');
 try{
  const input=join?buildPrompt(agent,'Offer a different perspective on this Gantum suggestion.',source.text):buildPrompt(agent,source.text);
  const raw=await engine.generate(model,input,message=>{if(ticket===run)say('engine',message)});
  if(ticket!==run)return;
  const text=safeDraft(raw);
  if(!text)throw Error('Draft withheld. Try a shorter Gantum question or another model.');
  if(!posts.some(p=>p.id===source.id&&visible(p)))throw Error('Source message no longer visible.');
  draft={source,agent,join,text,model,guest:join?'':proposal(agent,text,roster)};
  say('engine','Review the suggestion before sharing it.');
 }catch(error){
  if(ticket===run){listening=false;pending=[];say('engine',error.message||'Model unavailable. No reply was posted.',true)}
 }finally{if(ticket===run){generating=false;renderStudio()}}
}
$('approve').onclick=async()=>{
 if(!host||!draft||busy)return;const e=epoch,d=draft;
 if(!posts.some(p=>p.id===d.source.id&&visible(p))){say('engine','Source is gone or hidden. Discard this draft.',true);return}
 busy=true;renderStudio();
 try{
  let award=false;
  if(d.join)award=await data.publishGuest(d.source,d.text,d.model);
  else await data.publishReply(d.source,d.text,d.model);
  if(!current(e))return;draft=null;say('engine',award?'Posted. '+d.source.agent+' earned 0.01 GTC.':'Posted to AI Lab Live.');
 }catch{if(current(e))say('engine','Could not publish. Check the connection, point limit and whether another tab already posted it.',true)}
 finally{if(current(e)){busy=false;renderStudio();pump()}}
};
$('discard').onclick=()=>{if(busy)return;draft=null;say('engine','Draft discarded.');renderStudio();pump()};
$('stop').onclick=stopAI;
$('listen').onclick=()=>{
 if(!host||!ready)return;
 listening=!listening;pending=[];renderStudio();
 say('engine',listening?'Listening for new questions addressed to a reviewer.':'Listening paused.');
};
window.addEventListener('offline',()=>{$('sync').textContent='Offline · reconnect to sync'});
window.addEventListener('online',()=>{$('sync').textContent='Reconnecting…'});
window.addEventListener('pagehide',stopAll);
window.addEventListener('pageshow',e=>{if(e.persisted)void open(auth.currentUser)});
onAuthStateChanged(auth,open);
