'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const all = s => Array.from(document.querySelectorAll(s));
  const element = (tag, value = '', cls = '') => {
    const e = document.createElement(tag);
    if (value) e.textContent = value;
    if (cls) e.className = cls;
    return e;
  };
  async function copy(value, status) {
    status.replaceChildren();
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = 'Copied to clipboard.';
    } catch {
      const field = element('textarea');
      field.readOnly = true;
      field.rows = 4;
      field.value = value;
      field.setAttribute('aria-label','Text to copy');
      status.append('Select and copy this text:',field);
      field.focus();
      field.select();
    }
  }
  const share = $('.gShare');
  if (share) {
    share.hidden=false;
    share.querySelector('button').addEventListener('click',()=>copy($('link[rel="canonical"]').href, share.querySelector('span')));
  }
  const finder = $('#gAvailability');
  if (finder) {
    const people = $('#people'), times = $('#times'), status = $('#copyStatus');
    const defaults = ['Sat, 3 pm','Sat, 5 pm','Sun, 3 pm','Sun, 5 pm','Mon, 6 pm'];
    const choices = ['?', 'Yes','Maybe','No'];
    let labels = defaults.slice(), answers = blank(), summary = '';
    const count = () => Number(people.value);
    const slots = () => Number(times.value);
    function blank() { return Array.from({length:5},() => Array(8).fill(0)); }
    function paint() {
      $('#options').replaceChildren();
      for (let r=0; r<slots(); r++) {
        const row = element('div','','gRow'), label=element('label','Time '+(r+1));
        const input=element('input');
        input.type='text';input.autocomplete='off';input.maxLength=45;input.value=labels[r];
        input.addEventListener('input',()=>{labels[r]=input.value;update()});
        label.append(input);row.append(label);
        const votes = element('div','','gVotes');
        for (let i=0;i<count();i++) {
          const unit=element('div'),btn=element('button');
          btn.type='button';btn.className='gVote';
          btn.addEventListener('click',()=>{answers[r][i]=(answers[r][i]+1)%4; update()});
          unit.append(element('span','P'+(i+1)),btn);votes.append(unit);
        }
        row.append(votes);$('#options').append(row);
      }
      update();
    }
    function update() {
      status.replaceChildren();
      const names=labels.slice(0,slots()).map(s=>s.trim().replace(/\s+/g,' '));
      const keys=names.map(s=>s.toLowerCase());
      let missing=0, yesTotal=0;
      const table=all('#options .gRow').map((row,r)=>{
        const tally=[0,0,0,0];
        Array.from(row.querySelectorAll('button')).forEach((b,i)=>{
          const v=answers[r][i];tally[v]++;
          b.textContent=choices[v];b.dataset.vote=String(v);
          b.setAttribute('aria-label',(names[r]||'Time '+(r+1))+', person '+(i+1)+', '+(v?choices[v]:'unknown')+'. Change to '+(choices[(v+1)%4]==='?'?'unknown':choices[(v+1)%4]));
        });
        const bad=!keys[r]||keys.indexOf(keys[r])!==keys.lastIndexOf(keys[r]);
        row.querySelector('input').setAttribute('aria-invalid',String(bad));
        const [pending,yes,maybe,no]=tally;
        missing+=pending;yesTotal+=yes;
        return {slot:names[r],yes,maybe,no,pending,bad};
      });
      $('#filled').textContent=(count()*slots()-missing)+' of '+(count()*slots())+' replies';
      const valid=!table.some(x=>x.bad);
      $('#copyPoll').disabled=!valid;
      $('#copyResult').disabled=!valid||missing===count()*slots();
      const rank=(a,b)=>b.yes-a.yes||b.maybe-a.maybe||a.pending-b.pending;
      const sorted=table.slice().sort(rank);
      const top=sorted[0], tied=sorted.filter(x=>rank(top,x)===0);
      const complete=top.yes===count();
      const best=$('#best'),reason=$('#reason');
      $('#scores').replaceChildren();
      if(!valid){
        best.textContent='Check the times';
        reason.textContent='Give each option a different day and time.';return;
      }
      if(missing===count()*slots()){
        best.textContent='Waiting for replies';
        reason.textContent='Tap ? for yes, then tap again for maybe, no or unknown. Use the same person number for every time.';
      } else if (!yesTotal) {
        best.textContent='No confirmed yeses';
        reason.textContent=missing?'Check the missing replies before deciding.':table.some(x=>x.maybe)?'Ask which maybes can commit or offer another time.':'Try another time. Everyone answered no.';
      } else {
        best.textContent=tied.map(x=>x.slot).join(' or ');
        reason.textContent=complete?'Everyone can make '+(tied.length===1?'this time.':'any of these times.'):(tied.length>1?'Tied for the lead. ':'Best fit so far. ')+top.yes+' of '+count()+' confirmed. '+(top.pending||top.maybe?'Check the remaining replies.':'No time works for everyone.');
      }
      const results=sorted.map(x=>{
        const li=element('li'), score=x.yes+' yes · '+x.maybe+' maybe · '+x.no+' no · '+x.pending+' unknown';
        li.append(element('strong',x.slot),element('span',score));
        if(yesTotal&&rank(top,x)===0)li.className='leading';
        $('#scores').append(li);return x.slot+' — '+score;
      });
      summary=[best.textContent,reason.textContent,...results].join('\n');
    }
    people.addEventListener('change',paint); times.addEventListener('change',paint);
    $('#reset').addEventListener('click',()=>{answers=blank();paint()});
    $('#demo').addEventListener('click',()=>{
      if((answers.some(r=>r.some(Boolean))||labels.some((s,i)=>s!==defaults[i])||count()!==4||slots()!==3)&&!confirm('Replace your current times and replies with an example?'))return;
      people.value='4';times.value='3';labels=defaults.slice();answers=blank();
      [[1,2,3,1],[1,1,1,1],[1,0,1,2]].forEach((row,r)=>row.forEach((v,i)=>answers[r][i]=v));
      paint();
    });
    $('#copyPoll').addEventListener('click',()=>copy('Which times work for you? Reply yes, maybe or no for each.\n'+labels.slice(0,slots()).map((s,i)=>(i+1)+'. '+s.trim()).join('\n'),status));
    $('#copyResult').addEventListener('click',()=>copy(summary,status));
    paint();finder.removeAttribute('inert');
  }
  const filters=$('.gFilters');
  if (filters) {
    const buttons=all('.gFilters button'), scenes=all('.gScenes section');
    const show=i=>{
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      scenes.forEach((e,j)=>e.hidden=i!==j);
      all('.gInvite').forEach(c=>c.hidden=i>0&&c.dataset.cat!==buttons[i].textContent);
    };
    buttons.forEach((b,i)=>b.addEventListener('click',()=>show(i)));
    filters.removeAttribute('inert');show(0);
    if(scenes.length) $('.gScenes').classList.add('isLive');
    window.addEventListener('hashchange',()=>{
      const target=document.getElementById(location.hash.slice(1));
      if(target?.matches('.gInvite')&&target.hidden){show(0);target.scrollIntoView()}
    });
  }
  all('.gInvite').forEach(c=>{
    const p=c.querySelector('.draft'), edit=c.querySelector('.editText'), btn=c.querySelector('.copyText'),status=c.querySelector('.gNotice');
    let field;
    edit.addEventListener('click',()=>{
      status.replaceChildren();
      if(field) {
        if(!field.value.trim()){status.textContent='Enter a message first.';field.focus();return}
        p.textContent=field.value.trim();field.replaceWith(p);field=null;edit.textContent='Edit';
      } else {
        field=element('textarea');field.rows=6;field.value=p.textContent;field.maxLength=1200;
        field.setAttribute('aria-label',c.querySelector('h2').textContent+' message');
        field.addEventListener('input',()=>status.replaceChildren());
        p.replaceWith(field);field.focus();edit.textContent='Done';
      }
      edit.setAttribute('aria-label',edit.textContent+' · '+c.querySelector('h2').textContent);
    });
    btn.addEventListener('click',()=>{
      const text=(field?field.value:p.textContent).trim();
      if(text)copy(text,status);else status.textContent='Enter a message first.';
    });
    c.querySelector('.gActions').removeAttribute('inert');
  });
})();
