// One-to-one WebRTC call signaling. No camera/mic use before an explicit user action.
import {db,readProfile,avatar,label} from "./account.js";
import {doc,collection,query,where,onSnapshot,addDoc,updateDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
const $=id=>document.getElementById(id),hide=(id,value=true)=>$(id).classList.toggle("hidden",value);
const terminal=new Set(["ended","declined","cancelled","expired"]);
const waitICE=(pc,ms=9000)=>new Promise(resolve=>{if(pc.iceGatheringState==="complete"){resolve();return}let timer;const check=()=>{if(pc.iceGatheringState==="complete")done()};const done=()=>{clearTimeout(timer);pc.removeEventListener("icegatheringstatechange",check);resolve()};pc.addEventListener("icegatheringstatechange",check);timer=setTimeout(done,ms)});
const stopStream=stream=>stream?.getTracks?.().forEach(track=>track.stop());
const callError=e=>e?.code==="permission-denied"?"Calls require both people to save each other as contacts, and neither account may be blocked.":e?.name==="NotAllowedError"?"Microphone or camera permission was declined.":e?.name==="NotFoundError"?"No microphone or camera was found.":e?.name==="NotReadableError"?"Your microphone or camera is busy or unavailable.":"Couldn't connect this call. Check your browser permissions and connection.";
export class CallController{
 constructor(){
  this.user=null;this.session=null;this.stopIncoming=null;this.blocked=new Set();this.seen=new Set();
  $("placeCall").onclick=()=>this.place();$("acceptCall").onclick=()=>this.accept();$("declineCall").onclick=()=>this.hangup("declined");$("endCall").onclick=()=>this.hangup();$("muteCall").onclick=()=>this.toggleMedia("audio");$("cameraCall").onclick=()=>this.toggleMedia("video");$("playRemote").onclick=()=>this.playRemote();$("callDialog").addEventListener("cancel",e=>{e.preventDefault();this.hangup()});window.addEventListener("pagehide",()=>this.hangup("ended"));
 }
 start(user){this.stopIncoming?.();this.user=user;this.seen.clear();
  this.stopIncoming=onSnapshot(query(collection(db,"calls"),where("calleeId","==",user.uid),where("state","==","ringing")),snap=>{if(this.session)return;for(const d of snap.docs){const call=d.data(),created=call.createdAt?.toMillis?.();if(this.seen.has(d.id)||!created||Date.now()-created>90000||this.blocked.has(call.callerId))continue;this.seen.add(d.id);this.incoming(d.id,call);break}},console.warn)
 }
 stop(){this.stopIncoming?.();this.stopIncoming=null;this.hangup("ended");this.user=null}
 handleBlocks(ids){this.blocked=ids;if(this.session&&ids.has(this.session.peer))this.hangup("ended")}
 prepare(peer,kind,profile){
  if(!this.user||this.blocked.has(peer)||this.session||peer===this.user.uid)return;
  const s={role:"caller",peer,kind,profile,phase:"confirm",ref:null,queue:Promise.resolve(),stream:null,pc:null};this.session=s;this.render(s,"Start a "+kind+" call?");this.openDialog()
 }
 incoming(id,data){
  if(this.session||!this.user)return;
  const s={role:"callee",id,ref:doc(db,"calls",id),peer:data.callerId,kind:data.kind,profile:null,phase:"incoming",wireState:"ringing",queue:Promise.resolve(),stream:null,pc:null};this.session=s;this.render(s,"Incoming "+s.kind+" call");this.openDialog();this.watch(s);this.armTimeout(s,Math.max(5000,90000-(Date.now()-(data.createdAt?.toMillis?.()||Date.now()))));readProfile(s.peer).then(p=>{if(this.session===s){s.profile=p;this.render(s,$("callState").textContent)}}).catch(console.warn)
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
  const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:s.kind==="video"?{width:{ideal:640},height:{ideal:480}}:false});
  if(this.session!==s){stopStream(stream);return false}
  s.stream=stream;$("localVideo").srcObject=stream;if(s.kind==="video")$("localVideo").play().catch(()=>{});return true
 }
 async place(){
  const s=this.session;if(!s||s.phase!=="confirm"||!this.user)return;s.phase="permission";this.render(s,"Requesting microphone"+(s.kind==="video"?" and camera":"")+" permission…");
  try{if(!await this.acquire(s))return;this.render(s,"Calling… Your media is not sent until your contact accepts.");const ref=await addDoc(collection(db,"calls"),{callerId:this.user.uid,calleeId:s.peer,kind:s.kind,state:"ringing",offer:"",answer:"",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
   if(this.session!==s){await updateDoc(ref,{state:"cancelled",offer:"",answer:"",updatedAt:serverTimestamp()}).catch(()=>{});return}
   s.ref=ref;s.id=ref.id;s.phase="ringing";s.wireState="ringing";this.watch(s);this.armTimeout(s,90000)
  }catch(e){if(this.session!==s)return;stopStream(s.stream);s.stream=null;$("localVideo").srcObject=null;s.phase="confirm";this.render(s,"Call could not start.");this.error(s,callError(e))}
 }
 async accept(){
  const s=this.session;if(!s||s.phase!=="incoming"||!this.user)return;s.phase="permission";this.render(s,"Requesting microphone"+(s.kind==="video"?" and camera":"")+" permission…");
  try{if(!await this.acquire(s))return;s.acceptedHere=true;s.phase="connecting";this.render(s,"Connecting…");await updateDoc(s.ref,{state:"accepted",updatedAt:serverTimestamp()})}
  catch(e){if(this.session!==s)return;stopStream(s.stream);s.stream=null;$("localVideo").srcObject=null;s.acceptedHere=false;s.phase="incoming";this.render(s,"Could not accept the call.");this.error(s,callError(e))}
 }
 watch(s){s.unsubscribe=onSnapshot(s.ref,snap=>{if(this.session!==s||!snap.exists())return;s.queue=s.queue.then(()=>this.process(s,snap.data())).catch(e=>{if(this.session===s){console.error(e);this.fail(s,callError(e))}})},e=>{if(this.session===s)this.fail(s,callError(e))})}
 async process(s,data){
  if(this.session!==s||s.phase==="closed")return;s.wireState=data.state;
  if(terminal.has(data.state)){const text=data.state==="declined"?"Call declined.":data.state==="expired"?"Call timed out.":data.state==="cancelled"?"Call cancelled.":"Call ended.";this.finished(s,text);return}
  if(s.role==="callee"&&data.state!=="ringing"&&!s.acceptedHere){this.finished(s,"This call was handled in another session.");return}
  if(s.role==="caller"&&data.state==="accepted"&&!s.offerStarted){s.offerStarted=true;s.phase="connecting";this.render(s,"Connecting securely to your contact…");const pc=this.createPeer(s);await pc.setLocalDescription(await pc.createOffer());await waitICE(pc);if(this.session!==s)return;await updateDoc(s.ref,{state:"offered",offer:pc.localDescription.sdp,updatedAt:serverTimestamp()})}
  if(s.role==="callee"&&data.state==="offered"&&!s.answerStarted&&s.acceptedHere){s.answerStarted=true;const pc=this.createPeer(s);await pc.setRemoteDescription({type:"offer",sdp:data.offer});await pc.setLocalDescription(await pc.createAnswer());await waitICE(pc);if(this.session!==s)return;await updateDoc(s.ref,{state:"answered",answer:pc.localDescription.sdp,updatedAt:serverTimestamp()})}
  if(s.role==="caller"&&data.state==="answered"&&!s.answerApplied){s.answerApplied=true;await s.pc.setRemoteDescription({type:"answer",sdp:data.answer})}
 }
 createPeer(s){
  if(s.pc)return s.pc;
  // Free development setup. A production deployment should use an authenticated
  // TURN relay with short-lived credentials and iceTransportPolicy:"relay".
  const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});s.pc=pc;
  for(const track of s.stream.getTracks())pc.addTrack(track,s.stream);
  pc.ontrack=e=>{if(this.session!==s)return;const stream=e.streams[0]||s.remote||new MediaStream();if(!e.streams[0])stream.addTrack(e.track);s.remote=stream;const remote=s.kind==="video"?$("remoteVideo"):$("remoteAudio");remote.srcObject=stream;if(s.kind==="video"){hide("remoteVideo",false);hide("callAvatar")}this.playRemote()};
  pc.onconnectionstatechange=()=>{if(this.session!==s)return;if(pc.connectionState==="connected"){clearTimeout(s.timeout);clearTimeout(s.disconnectTimeout);s.phase="connected";this.render(s,"Connected");if(s.kind==="video"&&s.remote){hide("remoteVideo",false);hide("callAvatar")}}else if(pc.connectionState==="failed"){this.fail(s,"The connection could not be established. A TURN relay may be needed on this network.")}else if(pc.connectionState==="disconnected"){this.message(s,"Connection interrupted…");clearTimeout(s.disconnectTimeout);s.disconnectTimeout=setTimeout(()=>{if(this.session===s&&pc.connectionState==="disconnected")this.fail(s,"Connection interrupted.")},10000)}};
  return pc
 }
 async playRemote(){const s=this.session;if(!s?.remote)return;const media=s.kind==="video"?$("remoteVideo"):$("remoteAudio");try{await media.play();hide("playRemote")}catch{hide("playRemote",false)}}
 toggleMedia(kind){const s=this.session;if(!s?.stream)return;const track=(kind==="video"?s.stream.getVideoTracks():s.stream.getAudioTracks())[0];if(!track)return;track.enabled=!track.enabled;this.updateMediaButtons(s)}
 armTimeout(s,ms){clearTimeout(s.timeout);s.timeout=setTimeout(()=>{if(this.session===s&&s.phase!=="connected"){if(s.role==="callee"&&s.phase==="incoming")this.hangup("expired");else this.fail(s,"Call timed out. Please try again.")}},ms)}
 cleanup(s){
  if(!s)return;clearTimeout(s.timeout);clearTimeout(s.disconnectTimeout);s.unsubscribe?.();try{s.pc?.close()}catch{}stopStream(s.stream);
  $("localVideo").srcObject=null;$("remoteVideo").srcObject=null;$("remoteAudio").srcObject=null;hide("remoteVideo");hide("localVideo");hide("playRemote");hide("callAvatar",false);s.phase="closed";
 }
 finished(s,text){
  this.cleanup(s);if(this.session!==s)return;this.session=null;$("callState").textContent=text;for(const id of ["placeCall","acceptCall","declineCall","muteCall","cameraCall","playRemote"])hide(id);hide("callStage");hide("callPrivacy");hide("callError");hide("endCall",false);$("endCall").textContent="Close";
 }
 async fail(s,text){if(this.session!==s)return;const ref=s.ref;this.finished(s,text);if(ref)await updateDoc(ref,{state:"ended",offer:"",answer:"",updatedAt:serverTimestamp()}).catch(console.warn)}
 async hangup(state){
  const s=this.session;if(!s){if($("callDialog").open)$("callDialog").close();return}
  const ref=s.ref;const finalState=state||((s.role==="caller"&&s.wireState==="ringing")?"cancelled":(s.role==="callee"&&s.phase==="incoming")?"declined":"ended");
  this.session=null;this.cleanup(s);if($("callDialog").open)$("callDialog").close();if(ref)await updateDoc(ref,{state:finalState,offer:"",answer:"",updatedAt:serverTimestamp()}).catch(console.warn)
 }
}
