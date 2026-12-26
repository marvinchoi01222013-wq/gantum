import {auth,db} from './account.js?v=301';
import {doc,collection,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
export {api,privateUpload} from './spark-api.js?v=301';
export function el(t,cl,txt){const n=document.createElement(t);if(cl)n.className=cl;if(txt!=null)n.textContent=txt;return n}
export function action(text,fn,cl="one-button"){
 const b=el('button',cl,text);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn(b)}catch(e){say(e.message||'Try again.')}finally{b.disabled=false}};return b
}
export function say(t){const d=el('div','one-toast',t);d.role='status';(document.querySelector('dialog[open]')||document.body).append(d);setTimeout(()=>d.remove(),5000)}
export function privateView(parent,id,name='File'){
 parent.append(el('p','one-note','This file was stored by the server edition. It is unavailable in Spark.'));
}
export function photoView(parent,data,name='Shared photo'){
 if(typeof data!=='string'||data.length>160000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data))return;
 const img=el('img','one-asset');img.src=data;img.alt=name;img.loading='lazy';img.decoding='async';img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','Enlarge '+name)
 img.onclick=()=>{const {dialog,body}=showDialog(name);dialog.classList.add('gViewer');const full=el('img');full.src=data;full.alt=name;body.append(full)}
 img.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();img.click()}}
 parent.append(img);
}
export function stamp(batch,k,id){batch.set(doc(db,'users',auth.currentUser.uid,'pace',k),{at:serverTimestamp(),id})}
export async function createPaced(c,data,k,r=doc(c)){const batch=writeBatch(db);stamp(batch,k,r.id);batch.set(r,data);await batch.commit();return r}
export const defaults={requests:true,invites:true,messagesAllowed:true,receipts:false,typing:false,messages:true,invitations:true,social:true,clips:true,calls:true,quiet:false,start:'22:00',end:'08:00',browser:false};
export function quiet(p){const d=new Date(),v=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');return p.quiet&&(p.start<p.end?v>=p.start&&v<p.end:v>=p.start||v<p.end)}
export function showDialog(title){
 const trigger=document.activeElement,dialog=el('dialog','one-dialog'),bar=el('div','one-line'),body=el('div','one-stack');dialog.setAttribute('aria-label',title);bar.append(el('h2','',title),action('Close',()=>dialog.close()));dialog.append(bar,body);dialog.onclose=()=>{dialog.remove();if(trigger?.isConnected&&typeof trigger.focus==='function')trigger.focus()};document.body.append(dialog);dialog.showModal();return {dialog,body}
}
