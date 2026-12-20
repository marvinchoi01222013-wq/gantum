// One-to-one WebRTC call signaling. No camera/mic use before an explicit user action.
import {db,readProfile,avatar,label} from "./account.js";
import {doc,collection,query,where,onSnapshot,addDoc,updateDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
const $=id=>document.getElementById(id),hide=(id,value=true)=>$(id).classList.toggle("hidden",value);
const terminal=new Set(["ended","declined","cancelled","expired"]);
const waitICE=(pc,ms=9000)=>new Promise(resolve=>{if(pc.iceGatheringState==="complete"){resolve();return}let timer;const check=()=>{if(pc.iceGatheringState==="complete")done()};const done=()=>{clearTimeout(timer);pc.removeEventListener("icegatheringstatechange",check);resolve()};pc.addEventListener("icegatheringstatechange",check);timer=setTimeout(done,ms)});
const FAST_PROTOCOL=2, MAX_CANDIDATES=32, MAX_ICE_JSON=32768;
const VIDEO_NORMAL={bitrate:500000,fps:24}, VIDEO_LOW={bitrate:240000,fps:15};
const freshIce=()=>({localIce:[],remoteIceSeen:new Set(),sentIce:"",localPublished:false,iceWriteTimer:null,iceWriting:false,fast:false});
const candidateJSON=c=>({candidate:c.candidate,sdpMid:c.sdpMid??null,sdpMLineIndex:c.sdpMLineIndex??null,usernameFragment:c.usernameFragment??null});
function validCandidate(c){return c&&typeof c.candidate==="string"&&c.candidate.startsWith("candidate:")&&c.candidate.length<=1600&&(c.sdpMid===null||typeof c.sdpMid==="string"&&c.sdpMid.length<=64)&&(c.sdpMLineIndex===null||Number.isInteger(c.sdpMLineIndex)&&c.sdpMLineIndex>=0&&c.sdpMLineIndex<32)&&(c.sdpMid!==null||c.sdpMLineIndex!==null)&&(c.usernameFragment===null||typeof c.usernameFragment==="string"&&c.usernameFragment.length<=256)}
function readIce(raw){if(typeof raw!=="string"||raw.length>MAX_ICE_JSON)return[];try{const rows=JSON.parse(raw);return Array.isArray(rows)?rows.slice(0,MAX_CANDIDATES).filter(validCandidate):[]}catch{return[]}}
const stopStream=stream=>stream?.getTracks?.().forEach(track=>track.stop());
const callError=e=>e?.code==="permission-denied"?"Calls require mutual saved contacts, no blocks, and the latest Gantum call rules.":e?.name==="NotAllowedError"?"Microphone or camera permission was declined.":e?.name==="NotFoundError"?"No microphone or camera was found.":e?.name==="NotReadableError"?"Your microphone or camera is busy or unavailable.":"Couldn't connect this call. Check your browser permissions and connection.";
export class CallController{
 constructor(){
  this.user=null;this.session=null;this.stopIncoming=null;this.blocked=new Set();this.seen=new Set();
  $("placeCall").onclick=()=>this.place();$("acceptCall").onclick=()=>this.accept();$("declineCall").onclick=()=>this.hangup("declined");$("endCall").onclick=()=>this.hangup();$("muteCall").onclick=()=>this.toggleMedia("audio");$("cameraCall").onclick=()=>this.toggleMedia("video");$("playRemote").onclick=()=>this.playRemote();$("callDialog").addEventListener("cancel",e=>{e.preventDefault();this.hangup()});$("callDialog").addEventListener("close",()=>{if(this.session&&!$("callDialog").open)this.hangup()});window.addEventListener("pagehide",()=>this.hangup("ended"));
 }
 start(user){this.stopIncoming?.();this.user=user;this.seen.clear();
  this.stopIncoming=onSnapshot(query(collection(db,"calls"),where("calleeId","==",user.uid),where("state","==","ringing")),snap=>{if(this.session)return;for(const d of snap.docs){const call=d.data(),created=call.createdAt?.toMillis?.();if(this.seen.has(d.id)||!created||Date.now()-created>90000||this.blocked.has(call.callerId))continue;this.seen.add(d.id);this.incoming(d.id,call);break}},console.warn)
 }
 stop(){this.stopIncoming?.();this.stopIncoming=null;this.hangup("ended");this.user=null}
 handleBlocks(ids){this.blocked=ids;if(this.session&&ids.has(this.session.peer))this.hangup("ended")}
 prepare(peer,kind,profile){
  if(!this.user||this.blocked.has(peer)||this.session||peer===this.user.uid)return;
  const s={...freshIce(),role:"caller",peer,kind,profile,phase:"confirm",ref:null,queue:Promise.resolve(),stream:null,pc:null,protocol:FAST_PROTOCOL};this.session=s;this.render(s,"Start a "+kind+" call?");this.openDialog()
 }
 incoming(id,data){
  if(this.session||!this.user)return;
  const s={...freshIce(),protocol:data.signalVersion===FAST_PROTOCOL?FAST_PROTOCOL:1,role:"callee",id,ref:doc(db,"calls",id),peer:data.callerId,kind:data.kind,profile:null,phase:"incoming",wireState:"ringing",queue:Promise.resolve(),stream:null,pc:null};this.session=s;this.render(s,"Incoming "+s.kind+" call");this.openDialog();this.watch(s);this.armTimeout(s,Math.max(5000,90000-(Date.now()-(data.createdAt?.toMillis?.()||Date.now()))));readProfile(s.peer).then(p=>{if(this.session===s){s.profile=p;this.render(s,$("callState").textContent)}}).catch(console.warn)
 }
 openDialog(){if(!$("callDialog").open)$("callDialog").showModal()}
 render(s,message){
  if(this.session!==s)return;const before=s.phase==="confirm"||s.phase==="incoming",incoming=s.phase==="incoming",hasStream=!!s.stream;
  $("callTitle").textContent=(s.kind==="video"?"Video call":"Voice call")+" · "+(s.profile?label(s.profile):"Contact");$("callState").textContent=message;
  avatar($("callAvatar"),s.profile||{});hide("callPrivacy",!before);hide("callStage",before);hide("placeCall",s.phase!=="confirm");hide("acceptCall",!incoming);hide("declineCall",!incoming);hide("endCall",incoming);hide("muteCall",!hasStream);hide("cameraCall",!hasStream||s.kind!=="video");$("endCall").textContent=before?"Cancel":"End call";$("placeCall").disabled=false;$("acceptCall").disabled=false;
  hide("callError");this.updateMediaButtons(s)
 }
 message(s,text){if(this.session===s)$("callState").textContent=text}
 error(s,text){if(this.session!==s)return;$("callError").textContent=text;hide("callError",false)}
 updateMediaButtons(s){if(!s.stream)return;const mic=s.stream.getAudioTracks()[0],cam=s.stream.getVideoTracks()[0];$("muteCall").textContent=mic?.enabled?"Mute":"Unmute";$("muteCall").setAttribute("aria-pressed",String(!mic?.enabled));$("cameraCall").textContent=cam?.enabled?"Camera off":"Camera on";$("cameraCall").setAttribute("aria-pressed",String(!cam?.enabled));hide("localVideo",!cam?.enabled)}
 async acquire(s){
  if(!navigator.mediaDevices?.getUserMedia||typeof RTCPeerConnection==="undefined")throw Error("This browser does not support WebRTC over HTTPS.");
  const audio={echoCancellation:{ideal:true},noiseSuppression:{ideal:true},autoGainControl:{ideal:true},channelCount:{ideal:1}};
  let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio,video:s.kind==="video"?{width:{ideal:480,max:640},height:{ideal:360,max:480},frameRate:{ideal:20,max:24}}:false})}catch(e){if(e?.name!=="OverconstrainedError"||s.kind!=="video"||this.session!==s)throw e;stream=await navigator.mediaDevices.getUserMedia({audio,video:{width:{ideal:480},height:{ideal:360},frameRate:{ideal:20}}})}
  if(this.session!==s){stopStream(stream);return false}
  s.stream=stream;const camera=stream.getVideoTracks()[0];if(camera){try{camera.contentHint="motion"}catch{}}$("localVideo").srcObject=stream;if(s.kind==="video")$("localVideo").play().catch(()=>{});return true
 }
 async place(){
  const s=this.session;if(!s||s.phase!=="confirm"||!this.user)return;s.phase="permission";this.render(s,"Requesting microphone"+(s.kind==="video"?" and camera":"")+" permission…");
  try{if(!await this.acquire(s))return;this.render(s,"Calling… Your media is not sent until your contact accepts.");const ref=await addDoc(collection(db,"calls"),{callerId:this.user.uid,calleeId:s.peer,kind:s.kind,state:"ringing",offer:"",answer:"",signalVersion:FAST_PROTOCOL,fastSignal:false,callerIce:"",calleeIce:"",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
   if(this.session!==s){await updateDoc(ref,this.terminalPatch(s,"cancelled")).catch(()=>{});return}
   s.ref=ref;s.id=ref.id;s.phase="ringing";s.wireState="ringing";this.watch(s);this.armTimeout(s,90000)
  }catch(e){if(this.session!==s)return;stopStream(s.stream);s.stream=null;$("localVideo").srcObject=null;s.phase="confirm";this.render(s,"Call could not start.");this.error(s,callError(e))}
 }
 async accept(){
  const s=this.session;if(!s||s.phase!=="incoming"||!this.user)return;s.phase="permission";this.render(s,"Requesting microphone"+(s.kind==="video"?" and camera":"")+" permission…");
  try{if(!await this.acquire(s))return;s.acceptedHere=true;s.phase="connecting";this.render(s,"Connecting…");await updateDoc(s.ref,{state:"accepted",...(s.protocol===FAST_PROTOCOL?{fastSignal:true}:{}),updatedAt:serverTimestamp()});if(this.session===s&&s.phase!=="connected")this.armTimeout(s,30000)}
  catch(e){if(this.session!==s)return;stopStream(s.stream);s.stream=null;$("localVideo").srcObject=null;s.acceptedHere=false;s.phase="incoming";this.render(s,"Could not accept the call.");this.error(s,callError(e))}
 }
 watch(s){s.unsubscribe=onSnapshot(s.ref,snap=>{if(this.session!==s||!snap.exists()||snap.metadata?.hasPendingWrites)return;s.queue=s.queue.then(()=>this.process(s,snap.data())).catch(e=>{if(this.session===s){console.error(e);this.fail(s,callError(e))}})},e=>{if(this.session===s)this.fail(s,callError(e))})}
 async process(s,data){
  if(this.session!==s||s.phase==="closed")return;s.wireState=data.state;
  if(terminal.has(data.state)){const text=data.state==="declined"?"Call declined.":data.state==="expired"?"Call timed out.":data.state==="cancelled"?"Call cancelled.":"Call ended.";this.finished(s,text);return}
  if(s.role==="callee"&&data.state!=="ringing"&&!s.acceptedHere){this.finished(s,"This call was handled in another session.");return}
  if(s.protocol===FAST_PROTOCOL&&data.fastSignal===true)s.fast=true;
  if(s.role==="caller"&&data.state==="accepted"&&!s.offerStarted){
   s.offerStarted=true;s.phase="connecting";this.render(s,"Connecting to your contact…");this.armTimeout(s,30000);
   const pc=this.createPeer(s);const offer=await pc.createOffer();if(this.session!==s)return;await pc.setLocalDescription(offer);if(this.session!==s)return;
   if(!s.fast){await waitICE(pc);if(this.session!==s)return}
   await updateDoc(s.ref,{state:"offered",offer:pc.localDescription.sdp,updatedAt:serverTimestamp()});if(this.session!==s)return;
   s.localPublished=true;this.scheduleIce(s);void this.setVideoQuality(s,VIDEO_NORMAL);
  }
  if(s.role==="callee"&&data.state==="offered"&&!s.answerStarted&&s.acceptedHere){
   s.answerStarted=true;const pc=this.createPeer(s);await pc.setRemoteDescription({type:"offer",sdp:data.offer});if(this.session!==s)return;
   await this.applyRemoteIce(s,data);if(this.session!==s)return;
   const answer=await pc.createAnswer();if(this.session!==s)return;await pc.setLocalDescription(answer);if(this.session!==s)return;
   if(!s.fast){await waitICE(pc);if(this.session!==s)return}
   await updateDoc(s.ref,{state:"answered",answer:pc.localDescription.sdp,updatedAt:serverTimestamp()});if(this.session!==s)return;
   s.localPublished=true;this.scheduleIce(s);void this.setVideoQuality(s,VIDEO_NORMAL);
  }
  if(s.role==="caller"&&data.state==="answered"&&!s.answerApplied){s.answerApplied=true;await s.pc.setRemoteDescription({type:"answer",sdp:data.answer});if(this.session!==s)return}
  await this.applyRemoteIce(s,data);
 }
 scheduleIce(s){
  if(this.session!==s||!s.fast||!s.localPublished||s.iceWriting||s.iceWriteTimer)return;
  const text=JSON.stringify(s.localIce);if(!s.localIce.length||text===s.sentIce)return;
  s.iceWriteTimer=setTimeout(()=>{s.iceWriteTimer=null;void this.flushIce(s)},180);
 }
 async flushIce(s){
  if(this.session!==s||!s.fast||!s.localPublished||s.iceWriting)return;
  const text=JSON.stringify(s.localIce);if(!s.localIce.length||text===s.sentIce||text.length>MAX_ICE_JSON)return;
  s.iceWriting=true;const key=s.role==="caller"?"callerIce":"calleeIce";
  try{await updateDoc(s.ref,{[key]:text,updatedAt:serverTimestamp()});if(this.session===s){s.sentIce=text;s.iceFailures=0}}
  catch(e){if(this.session!==s)return;console.warn("Call ICE update failed",e);s.iceFailures=(s.iceFailures||0)+1;if(s.iceFailures>=3){if(s.phase==="connected"){s.sentIce=text;return}this.fail(s,"Call signaling could not complete. Refresh both devices and check the Firestore rules.");return}}
  finally{s.iceWriting=false}
  if(this.session===s)this.scheduleIce(s);
 }
 async applyRemoteIce(s,data){
  const pc=s.pc;if(this.session!==s||!s.fast||!pc?.remoteDescription)return;
  const raw=s.role==="caller"?data.calleeIce:data.callerIce;
  for(const c of readIce(raw)){
   if(this.session!==s)return;const signature=JSON.stringify(c);if(s.remoteIceSeen.has(signature))continue;
   if(s.remoteIceSeen.size>=MAX_CANDIDATES*2)return;s.remoteIceSeen.add(signature);
   try{await pc.addIceCandidate(c)}catch(e){if(this.session===s)console.warn("Could not add remote ICE candidate",e)}
  }
 }
 async setVideoQuality(s,quality){
  if(this.session!==s||s.kind!=="video"||s.qualityChanging)return;
  const sender=s.pc?.getSenders?.().find(sender=>sender.track?.kind==="video");if(!sender?.getParameters||!sender?.setParameters)return;
  s.qualityChanging=true;
  try{const params=sender.getParameters();if(!params.encodings?.length)return;for(const encoding of params.encodings){encoding.maxBitrate=quality.bitrate;encoding.maxFramerate=quality.fps}await sender.setParameters(params);if(this.session===s)s.videoQuality=quality}
  catch(e){console.debug("Video quality controls not supported; using browser defaults",e)}finally{s.qualityChanging=false}
 }
 startQualityMonitor(s){
  if(s.qualityTimer)return;void this.setVideoQuality(s,VIDEO_NORMAL);
  s.qualityTimer=setInterval(async()=>{if(this.session!==s||s.phase!=="connected"||s.statsBusy)return;s.statsBusy=true;try{const report=await s.pc.getStats();if(this.session!==s)return;let pair=null,selected=null;for(const r of report.values()){if(r.type==="transport"&&r.selectedCandidatePairId)selected=r.selectedCandidatePairId;if(r.type==="candidate-pair"&&r.state==="succeeded"&&r.nominated)pair=r}if(selected)pair=report.get(selected)||pair;if(!pair)return;
   const bandwidth=pair.availableOutgoingBitrate,rtt=pair.currentRoundTripTime;const weak=(Number.isFinite(bandwidth)&&bandwidth>0&&bandwidth<350000)||(Number.isFinite(rtt)&&rtt>0.45);const recovered=(Number.isFinite(bandwidth)&&bandwidth>750000&&(!Number.isFinite(rtt)||rtt<0.25));
   s.badSamples=weak?(s.badSamples||0)+1:0;s.goodSamples=recovered?(s.goodSamples||0)+1:0;
   if(s.badSamples>=2){this.message(s,s.kind==="video"?"Connected · weak network; lower video quality":"Connected · weak network");if(s.videoQuality!==VIDEO_LOW)void this.setVideoQuality(s,VIDEO_LOW)}
   else if(s.goodSamples>=3){this.message(s,"Connected");if(s.videoQuality!==VIDEO_NORMAL)void this.setVideoQuality(s,VIDEO_NORMAL)}
  }catch(e){console.debug("Connection statistics unavailable",e)}finally{s.statsBusy=false}},3000);
 }
 createPeer(s){
  if(s.pc)return s.pc;
  // STUN-only development setup; strict networks may require an authenticated TURN relay.
  const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});s.pc=pc;
  for(const track of s.stream.getTracks())pc.addTrack(track,s.stream);
  pc.onicecandidate=e=>{if(this.session!==s||!s.fast||!e.candidate||s.localIce.length>=MAX_CANDIDATES)return;const c=candidateJSON(e.candidate);if(!validCandidate(c))return;const signature=JSON.stringify(c);if(s.localIce.some(v=>JSON.stringify(v)===signature))return;const next=[...s.localIce,c];if(JSON.stringify(next).length>MAX_ICE_JSON)return;s.localIce=next;this.scheduleIce(s)};
  pc.ontrack=e=>{if(this.session!==s)return;const isVideo=e.track.kind==="video",key=isVideo?"remoteVideoStream":"remoteAudioStream",media=$(isVideo?"remoteVideo":"remoteAudio");const stream=s[key]||(s[key]=new MediaStream());if(!stream.getTracks().some(t=>t.id===e.track.id))stream.addTrack(e.track);if(media.srcObject!==stream)media.srcObject=stream;if(isVideo){media.muted=true;hide("remoteVideo",false);hide("callAvatar")}this.playRemote()};
  const changed=()=>{if(this.session!==s)return;const state=pc.connectionState||pc.iceConnectionState;if(state==="connected"||state==="completed"){clearTimeout(s.timeout);clearTimeout(s.disconnectTimeout);if(s.phase!=="connected"){s.phase="connected";this.render(s,"Connected");this.startQualityMonitor(s)}else if(s.interrupted){this.message(s,"Connected")}s.interrupted=false;if(s.remoteVideoStream){hide("remoteVideo",false);hide("callAvatar")}}else if(state==="failed"){this.fail(s,"Connection failed. This network may require a TURN relay.")}else if(state==="disconnected"){s.interrupted=true;this.message(s,"Connection interrupted · reconnecting…");clearTimeout(s.disconnectTimeout);s.disconnectTimeout=setTimeout(()=>{if(this.session===s&&(pc.connectionState||pc.iceConnectionState)==="disconnected")this.fail(s,"Connection interrupted. Please try again on a steadier network.")},12000)}};
  pc.onconnectionstatechange=changed;pc.oniceconnectionstatechange=changed;
  return pc
 }
 async playRemote(){const s=this.session;if(!s)return;const media=[];if(s.remoteAudioStream)media.push($("remoteAudio"));if(s.remoteVideoStream)media.push($("remoteVideo"));if(!media.length)return;const results=await Promise.allSettled(media.map(el=>el.play()));if(this.session===s)hide("playRemote",results.every(result=>result.status==="fulfilled"))}
 terminalPatch(s,state){return {state,offer:"",answer:"",...(s.protocol===FAST_PROTOCOL?{callerIce:"",calleeIce:""}:{}),updatedAt:serverTimestamp()}}
 toggleMedia(kind){const s=this.session;if(!s?.stream)return;const track=(kind==="video"?s.stream.getVideoTracks():s.stream.getAudioTracks())[0];if(!track)return;track.enabled=!track.enabled;this.updateMediaButtons(s)}
 armTimeout(s,ms){clearTimeout(s.timeout);s.timeout=setTimeout(()=>{if(this.session===s&&s.phase!=="connected"){if(s.role==="callee"&&s.phase==="incoming")this.hangup("expired");else this.fail(s,"Call timed out. Please try again.")}},ms)}
 cleanup(s){
  if(!s)return;clearTimeout(s.timeout);clearTimeout(s.disconnectTimeout);clearTimeout(s.iceWriteTimer);clearInterval(s.qualityTimer);s.unsubscribe?.();if(s.pc){s.pc.ontrack=null;s.pc.onicecandidate=null;s.pc.onconnectionstatechange=null;s.pc.oniceconnectionstatechange=null;try{s.pc.close()}catch{}}stopStream(s.stream);
  $("localVideo").srcObject=null;$("remoteVideo").srcObject=null;$("remoteAudio").srcObject=null;hide("remoteVideo");hide("localVideo");hide("playRemote");hide("callAvatar",false);s.phase="closed";
 }
 finished(s,text){
  this.cleanup(s);if(this.session!==s)return;this.session=null;$("callState").textContent=text;for(const id of ["placeCall","acceptCall","declineCall","muteCall","cameraCall","playRemote"])hide(id);hide("callStage");hide("callPrivacy");hide("callError");hide("endCall",false);$("endCall").textContent="Close";
 }
 async fail(s,text){if(this.session!==s)return;const ref=s.ref;this.finished(s,text);if(ref)await updateDoc(ref,this.terminalPatch(s,"ended")).catch(console.warn)}
 async hangup(state){
  const s=this.session;if(!s){if($("callDialog").open)$("callDialog").close();return}
  const ref=s.ref;const finalState=state||((s.role==="caller"&&s.wireState==="ringing")?"cancelled":(s.role==="callee"&&s.phase==="incoming")?"declined":"ended");
  this.session=null;this.cleanup(s);if($("callDialog").open)$("callDialog").close();if(ref)await updateDoc(ref,this.terminalPatch(s,finalState)).catch(console.warn)
 }
}
