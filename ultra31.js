(() => {
  const root = document.documentElement, menu = document.getElementById('uMenu'), nav = document.getElementById('uNav');
  if(menu && nav){
    const small = matchMedia('(max-width: 899px)');
    const set = open => {
      menu.hidden = !small.matches;
      nav.hidden = small.matches && !open;
      menu.setAttribute('aria-expanded', String(small.matches && open));
    };
    set(false); small.addEventListener('change',()=>set(false));
    menu.addEventListener('click',()=>set(nav.hidden));
    document.addEventListener('keydown', e=>{if(e.key==='Escape'&&small.matches&&!nav.hidden){set(false);menu.focus()}});
    document.addEventListener('click',e=>{if(!menu.contains(e.target)&&(!nav.contains(e.target)||e.target.closest('a')))set(false)});
    document.addEventListener('focusin',e=>{if(small.matches&&!nav.contains(e.target)&&!menu.contains(e.target))set(false)});
  }
  const contents=document.querySelector('.uContents');
  if(contents){
    const compact=matchMedia('(max-width: 899px)');
    const set=()=>{contents.open=!compact.matches};
    contents.querySelector("summary").addEventListener("click", e=>{if(!compact.matches)e.preventDefault()});
    set();compact.addEventListener('change',set);
    contents.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',()=>{if(compact.matches)contents.open=false}));
    const links=[...contents.querySelectorAll('a[href^="#"]')];
    const sections=links.map(a=>document.getElementById(a.hash.slice(1))).filter(Boolean);
    let ticking=false;
    function mark(){let active=sections[0];for(const s of sections){if(s.getBoundingClientRect().top<=160)active=s}for(const a of links)a.hash==='#'+active?.id?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current');ticking=false}
    addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(mark)}},{passive:true});mark();
  }
})();
