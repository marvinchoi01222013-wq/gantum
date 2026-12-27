(()=>{
 const sample=document.querySelector('.example2');if(!sample)return;
 const buttons=sample.querySelectorAll('button'),answer=sample.querySelector('[role=status]');
 const outcomes=[
  ['It’s a match!','You and Alex both picked basketball. Start a Room and agree on the details together.'],
  ['No match yet','Your friends don’t get an invite. Your pick expires after 24 hours.'],
  ['It’s a match!','You and Jo both picked a movie. Start a Room and vote on what to watch.']
 ];
 buttons.forEach((button,i)=>button.addEventListener('click',()=>{
  for(const other of buttons)other.setAttribute('aria-pressed',String(button===other));
  const title=document.createElement('strong'),body=document.createElement('p');
  title.textContent=outcomes[i][0];body.textContent=outcomes[i][1];answer.replaceChildren(title,body);
 }));sample.hidden=false;
})();
