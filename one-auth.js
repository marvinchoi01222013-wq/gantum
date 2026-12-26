import {auth,onAuthStateChanged} from "./account.js?v=301";
import {GoogleAuthProvider,signInWithPopup,signInWithRedirect,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,updateProfile,sendPasswordResetEmail} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
const $=id=>document.getElementById(id),signup=!!$("name"),provider=new GoogleAuthProvider();let busy=false,creating=false;
provider.setCustomParameters({prompt:'select_account'});
function note(text,err=false){$("notice").textContent=text;$("notice").className="notice"+(err?" error":"");$("notice").style.display="block"}
function lock(v){busy=v;for(const id of ["google","submit","recover"])if($(id))$(id).disabled=v;$("form").setAttribute("aria-busy",String(v))}
const errors={"auth/invalid-credential":"Check your email and password, or use Google if you signed up with Google.","auth/network-request-failed":"Connection interrupted. Reconnect and try again.","auth/popup-blocked":"Allow the Google sign-in window for this site and retry, or use email.","auth/popup-closed-by-user":"Sign-in window closed. You can try again.","auth/too-many-requests":"Please wait a little before trying again.","auth/email-already-in-use":"Try signing in with your existing account.","auth/weak-password":"Choose a longer password."};
async function run(text,fn){
 if(busy)return;if(!navigator.onLine){note("You’re offline. Reconnect and try again.",true);return}
 lock(true);note(text);$("retryLogin").hidden=true;
 const timer=setTimeout(()=>{note("Still connecting. You can restart sign-in if the network has stalled.");$("retryLogin").hidden=false},15000);
 try{await fn()}catch(e){note(errors[e.code]||"Could not continue. Check your connection and try again.",true);$("retryLogin").hidden=false}
 finally{clearTimeout(timer);lock(false)}
}
clearTimeout(window.gantumAuthTimer);lock(false);$("notice").style.display="none";$("retryLogin").hidden=true;
$("google").onclick=()=>run("Opening Google…",async()=>{try{await signInWithPopup(auth,provider)}catch(e){if(e.code!=="auth/popup-blocked")throw e;await signInWithRedirect(auth,provider)}});
if($("recover"))$("recover").onclick=()=>{if(!$("email").reportValidity())return;run("Requesting recovery email…",async()=>{try{await sendPasswordResetEmail(auth,$("email").value.trim())}catch(e){if(e.code!=="auth/user-not-found")throw e}note("If your email is eligible, check your inbox and spam folder for a reset link.")})};
$("form").onsubmit=e=>{e.preventDefault();run(signup?"Creating your account…":"Signing in…",async()=>{
 const email=$("email").value.trim(),password=$("password").value;
 if(!signup){await signInWithEmailAndPassword(auth,email,password);return}
 creating=true;
 try{const {user}=await createUserWithEmailAndPassword(auth,email,password);
 await Promise.allSettled([updateProfile(user,{displayName:$("name").value.trim().slice(0,60)}),sendEmailVerification(user)]);
 location.replace("chat.html")}finally{creating=false}
})};
function returnToApp(){let next='chat.html';try{const v=sessionStorage.getItem('gantum.return');sessionStorage.removeItem('gantum.return');if(v&&/^(chat|hub|social|discover|member|profile)\.html(?:[?#].*)?$/.test(v)&&!/[\r\n\\]/.test(v))next=v}catch{}location.replace(next)}
onAuthStateChanged(auth,u=>{if(u&&!creating)returnToApp()});
