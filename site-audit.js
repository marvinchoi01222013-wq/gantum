// Bounded read-only checks for Gantum's own static source pages.
// No external crawling, authenticated requests, account actions, or live data.
export const PAGES=Object.freeze(['index.html','chat.html','discover.html','social.html','profile.html','member.html','credits.html','signin.html','signup.html','privacy.html','terms.html','gtc.html','lab.html','help.html','guidelines.html']);
export const ASSETS=Object.freeze(['messages.js','calls.js','account.js','follow.js','community.js','community.css','profile.js','member.js','credits.js','credits.css','recognition.js','ai-lab.js','ai-lab-worker.js','site-audit.js','credits-demo.js','lab.css','lab.js','lab-core.js','lab-data.js','gtc.js','favicon.png']);
export const MAX_PAGES=3,MAX_HEAD_REQUESTS=8,MAX_SOURCE_BYTES=350000;
const tidy=(value,max=100)=>String(value??'').replace(/\s+/g,' ').trim().slice(0,max);
const finding=(page,level,code,message)=>({page,level,code,message});
const attrs=(el,name)=>el.getAttribute(name)||'';
async function timed(task,parent,ms){const controller=new AbortController();const abort=()=>controller.abort();if(parent?.aborted)abort();else parent?.addEventListener('abort',abort,{once:true});const timer=setTimeout(abort,ms);try{return await task(controller.signal)}finally{clearTimeout(timer);parent?.removeEventListener('abort',abort)}}
const nameFor=el=>tidy(el.getAttribute('aria-label')||el.getAttribute('title')||el.textContent||'',100);
// Template markup stays detached and inert. We do not run scripts, attach HTML,
// open frames, render images, or evaluate application code during the audit.
export function snapshotHTML(raw,page){
 const tpl=document.createElement('template');tpl.innerHTML=raw;const root=tpl.content,all=selector=>[...root.querySelectorAll(selector)];
 const ids=all('[id]').map(el=>attrs(el,'id')).filter(Boolean);
 const idSet=new Set(ids),labelTargets=all('label[for]').map(el=>attrs(el,'for')).filter(Boolean);
 const fields=[];for(const el of all('input, textarea, select')){const type=attrs(el,'type').toLowerCase();if(['hidden','submit','button','reset','image'].includes(type)||el.closest('[aria-hidden="true"]'))continue;const id=attrs(el,'id');const refs=attrs(el,'aria-labelledby').trim().split(/\s+/).filter(Boolean);const named=!!(tidy(attrs(el,'aria-label'))||tidy(attrs(el,'title'))||refs.some(v=>idSet.has(v))||(id&&labelTargets.includes(id))||el.closest('label'));if(!named)fields.push({name:tidy(id||attrs(el,'name')||el.tagName.toLowerCase()),dynamic:el.hasAttribute('data-icon')});}
 const refs=all('[aria-labelledby], [aria-describedby], [aria-controls]').flatMap(el=>['aria-labelledby','aria-describedby','aria-controls'].flatMap(key=>attrs(el,key).split(/\s+/).filter(Boolean).map(target=>({source:tidy(attrs(el,'id')||el.tagName.toLowerCase()),key,target:tidy(target)}))));
 const images=all('img').filter(el=>!el.hasAttribute('alt')).map(el=>tidy(attrs(el,'id')||'image'));
 const clicks=all('a[href], button').filter(el=>!el.closest('[aria-hidden="true"]')).filter(el=>!nameFor(el)&&!attrs(el,'aria-labelledby')&&!el.querySelector('img[alt]:not([alt=""]),svg title')&&!el.hasAttribute('data-icon')).map(el=>tidy(attrs(el,'id')||el.tagName.toLowerCase()));
 const anchors=all('a[href]').map(el=>({href:attrs(el,'href'),name:nameFor(el)||'link'}));
 const assets=[...all('script[src]').map(el=>({url:attrs(el,'src'),kind:'script'})),...all('link[rel~="stylesheet"][href]').map(el=>({url:attrs(el,'href'),kind:'stylesheet'}))];
 const labels=[];for(const el of all('title,h1,h2,h3,nav a,aside.nav a,label[for]')){if(el.closest('script,style,#aiLab,#posts,#messages,#contactList,#activity'))continue;const text=tidy(el.textContent,80);if(text&&!labels.includes(text))labels.push(text);if(labels.length>=12)break;}
 return {page,available:true,labels,ids,labelTargets,refs,fields,images,clicks,anchors,assets,title:tidy(root.querySelector('title')?.textContent),viewport:all('meta[name]').some(el=>attrs(el,'name').toLowerCase()==='viewport'&&!!attrs(el,'content')),bytes:raw.length};
}
export function inspectSnapshot(page){
 if(!page.available)return [finding(page.page,'error','page-unavailable',page.error||'Static page could not be read.')];
 const out=[],ids=new Set(page.ids),duplicates=new Set();const seen=new Set();for(const id of page.ids){if(seen.has(id))duplicates.add(id);seen.add(id)}
 if(!page.title)out.push(finding(page.page,'warning','missing-title','No static page title was found.'));
 if(!page.viewport)out.push(finding(page.page,'warning','missing-viewport','No static mobile viewport meta tag was found.'));
 for(const id of duplicates)out.push(finding(page.page,'error','duplicate-id','Duplicate HTML ID: '+tidy(id,64)));
 for(const target of new Set(page.labelTargets))if(!ids.has(target))out.push(finding(page.page,'error','label-target','A label points to a missing static ID: '+tidy(target,64)));
 for(const ref of page.refs)if(!ids.has(ref.target))out.push(finding(page.page,'review','aria-reference',ref.source+' has '+ref.key+' pointing to '+ref.target+'; the target may be added at runtime.'));
 for(const field of page.fields)if(!field.dynamic)out.push(finding(page.page,'review','unlabeled-control','Review the accessible name of static control: '+field.name));
 for(const image of page.images)out.push(finding(page.page,'review','image-alt','Image is missing an alt attribute: '+image));
 for(const control of page.clicks)out.push(finding(page.page,'review','unlabeled-action','Review the accessible name of static button/link: '+control));
 for(const a of page.anchors){if(/^javascript:/i.test(a.href.trim()))out.push(finding(page.page,'review','script-link','A link uses a JavaScript URL: '+tidy(a.name,60)));if(a.href.startsWith('#')&&a.href.length>1){let target;try{target=decodeURIComponent(a.href.slice(1))}catch{continue}if(!ids.has(target))out.push(finding(page.page,'review','missing-fragment','Link points to a fragment not found in static HTML: #'+tidy(target,64)))}}
 if(page.bytes>100000)out.push(finding(page.page,'review','large-html','Static HTML exceeds 100,000 characters; review page size.'));
 return out.slice(0,35);
}
export function knownTarget(raw,base){try{const root=new URL(base),url=new URL(raw,root);if(url.origin!==root.origin||!['http:','https:'].includes(url.protocol)||url.username||url.password)return null;for(const file of [...PAGES,...ASSETS]){const allowed=new URL(file,root);if(url.pathname===allowed.pathname)return {file,url:allowed.href,fragment:url.hash.slice(1),kind:PAGES.includes(file)?'page':'asset'};}return null}catch{return null}}
export async function fetchStaticPage(page,{base=location.href,signal,fetcher=fetch,snapshot=snapshotHTML}={}){
 if(!PAGES.includes(page))throw Error('Page not in audit allowlist.');const target=knownTarget(page,base);if(!target)throw Error('Page not allowed.');
 const response=await fetcher(target.url,{method:'GET',credentials:'omit',redirect:'error',signal,cache:'no-cache'});if(!response.ok)throw Error('HTTP '+response.status);if(!(response.headers.get('content-type')||'').includes('text/html'))throw Error('Response was not HTML');
 const length=Number(response.headers.get('content-length'));if(Number.isFinite(length)&&length>MAX_SOURCE_BYTES)throw Error('Static page exceeds audit size limit.');const raw=await response.text();if(raw.length>MAX_SOURCE_BYTES)throw Error('Static page exceeds audit size limit.');return snapshot(raw,page);
}
export async function auditWebsite(pages,{signal,onStatus=()=>{},base=location.href,fetcher=fetch,reader=fetchStaticPage}={}){
 const chosen=[...new Set(pages)].filter(p=>PAGES.includes(p)).slice(0,MAX_PAGES);if(!chosen.length)throw Error('No supported audit pages selected.');const snapshots=[],findings=[],assetChecks=[];
 for(const page of chosen){if(signal?.aborted)throw new DOMException('Stopped','AbortError');onStatus('Checking '+page+'…');try{const data=await timed(localSignal=>reader(page,{base,signal:localSignal,fetcher}),signal,12000);snapshots.push(data);findings.push(...inspectSnapshot(data))}catch(e){if(signal?.aborted)throw e;const entry={page,available:false,labels:[],error:'Page could not be read: '+tidy(e.message,100)};snapshots.push(entry);findings.push(...inspectSnapshot(entry))}}
 const checkedPages=new Map(snapshots.map(s=>[s.page,s])),targets=new Map();
 // Check only fixed, known file references; external or dynamic destinations
 // are not requested. Candidate references are deduplicated and capped.
 for(const snap of snapshots){if(!snap.available)continue;for(const item of [...snap.assets.map(a=>({url:a.url,kind:a.kind})),...snap.anchors.map(a=>({url:a.href,kind:'link'}))]){if(!item.url||item.url.startsWith('#'))continue;const target=knownTarget(item.url,base);if(!target)continue;
  const dest=checkedPages.get(target.file);if(dest){if(target.fragment&&dest.available){let fragment=target.fragment;try{fragment=decodeURIComponent(fragment)}catch{}if(!dest.ids.includes(fragment))findings.push(finding(snap.page,'review','missing-linked-fragment','Link to '+target.file+' has a fragment missing in static HTML.'))}continue;}
  if(targets.size<MAX_HEAD_REQUESTS&&!targets.has(target.file))targets.set(target.file,{...target,from:snap.page});
 }}
 for(const target of targets.values()){if(signal?.aborted)throw new DOMException('Stopped','AbortError');onStatus('Checking file '+target.file+'…');let result='not verified',status=null;try{const response=await timed(localSignal=>fetcher(target.url,{method:'HEAD',credentials:'omit',redirect:'error',signal:localSignal,cache:'no-cache'}),signal,8000);status=response.status;result=response.ok?'available':status===404||status===410?'missing':'not verified';}catch(e){if(signal?.aborted)throw e;}assetChecks.push({file:target.file,from:target.from,result,status});if(result==='missing')findings.push(finding(target.from,'error','missing-file','Referenced local file '+target.file+' returned HTTP '+status+'.'));else if(result==='not verified')findings.push(finding(target.from,'review','file-unverified','Could not verify referenced local file '+target.file+' with HEAD.'))}
 const unique=new Map();for(const f of findings){const key=f.page+'|'+f.code+'|'+f.message;if(!unique.has(key))unique.set(key,f)}
 const ordered=[...unique.values()].sort((a,b)=>({error:0,warning:1,review:2}[a.level]-{error:0,warning:1,review:2}[b.level]));
 return {pages:snapshots.map(s=>({page:s.page,available:s.available,labels:s.labels||[]})),findings:ordered.slice(0,80),findingCount:ordered.length,assetChecks,pageCount:snapshots.length,availablePages:snapshots.filter(s=>s.available).length,completed:true};
}
