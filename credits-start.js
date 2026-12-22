const loading=document.getElementById('loading');
function offerRetry(text){
 if(loading.hidden)return;
 loading.replaceChildren(document.createTextNode(text+' '));
 const button=document.createElement('button');button.className='btn secondary';button.type='button';button.textContent='Retry';button.onclick=()=>location.reload();loading.append(button);
}
const timer=setTimeout(()=>offerRetry('Credits is taking longer than expected. Check your connection.'),15000);
import('./credits.js?v=spark1').catch(e=>{console.error('Credits startup failed',e);clearTimeout(timer);offerRetry('Credits could not start. Check that all Spark files were uploaded.')});
