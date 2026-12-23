(()=>{
 const sample=document.querySelector('.example2');if(!sample)return;
 const buttons=sample.querySelectorAll('button'),answer=sample.querySelector('[role=status]');
 const outcomes=['You and Alex both picked basketball. Start a Room and ask “Court at five?”','No match yet. Your friends don’t get an invite. The pick expires after 24 hours.','You and Jo both picked a movie. Invite Jo to a Room and vote on what to watch.'];
 buttons.forEach((button,i)=>button.addEventListener('click',()=>{
  for(const other of buttons)other.setAttribute('aria-pressed',String(button===other));
  answer.textContent=outcomes[i]
 }));
 sample.hidden=false;
})();
