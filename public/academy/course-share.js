'use strict';

const academySections = [
  ['Kursy','/academy/index.html#kursy'],
  ['Moje kursy','/moje-kursy'],
  ['Jak to działa','/academy/index.html#jak-dziala'],
  ['Dyplomy','/moje-dyplomy'],
  ['Dla firm','/firma'],
  ['Driving Academy','/academy/driving-academy.html']
];

// No release notice on paid course offers; genuine demo entitlements remain distinct in the exam and diploma records.
function courseRelease(slug){return null;}
function courseReleaseMarkup(slug){return ''; }
function courseReleaseSummaryMarkup(slug){return ''; }

// Only these static labels and destinations are inserted into the header.
function academyMenuMarkup(signedIn,pathname='') {
  const links=academySections.map(([label,url])=>
    '<a href="'+url+'"'+(url===pathname?' aria-current="page"':'')+'>'+label+'</a>').join('');
  // The destination verifies the session. Public pages must not guess whether
  // somebody is signed in, or rename the same destination across screens.
  const profile='Moje konto';
  const support='<a class="nav-help" href="/pomoc"><span class="nav-help-heart" aria-hidden="true">❤️</span><span class="nav-help-copy">Nie jesteś sam<small>Bezpłatna pomoc</small></span></a>';
  return '<nav class="ta-academy-bar" aria-label="Nawigacja akademii" data-academy-shortcuts>'+
    '<div class="ta-academy-inner"><a class="ta-academy-brand" href="/academy/index.html" aria-label="TRENERKI Academy">'+
    '<span class="ta-academy-mark" aria-hidden="true">T.</span><span>TRENERKI <small>ACADEMY</small></span></a>'+
    '<div class="ta-academy-links">'+links+'<a class="ta-market-link" href="/academy/wybierz-kraj.html" aria-label="Zmień kraj i język">PL · Polski ▾</a></div>'+
    '<details class="ta-academy-mobile"><summary>Menu <span aria-hidden="true">▾</span></summary><div>'+links+'<a href="/academy/wybierz-kraj.html" class="ta-market-link">Zmień kraj i język · PL</a><a href="/pomoc">Nie jesteś sam</a></div></details>'+
    '<div class="ta-academy-actions">'+support+'<a class="ta-academy-profile" href="/konto"'+(pathname==='/konto'?' aria-current="page"':'')+'>'+profile+'</a></div></div></nav>';
}

function bindAcademyDisclosure(menu) {
  if(!menu)return ()=>{};
  const closeOutside=event=>{if(menu.open&&!menu.contains(event.target))menu.open=false;};
  const escape=event=>{if(event.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();}};
  const resize=()=>{if(window.innerWidth>1070)menu.open=false;};
  const navigate=event=>{if(event.target.closest('a'))menu.open=false;};
  document.addEventListener('pointerdown',closeOutside);
  document.addEventListener('keydown',escape);
  window.addEventListener('resize',resize);
  menu.addEventListener('click',navigate);
  return ()=>{
    document.removeEventListener('pointerdown',closeOutside);
    document.removeEventListener('keydown',escape);
    window.removeEventListener('resize',resize);
    menu.removeEventListener('click',navigate);
  };
}

function initializeAcademyShortcuts() {
  if (!location.pathname.startsWith('/academy/')) return;
  const header=document.querySelector('body > header');
  if(!header)return;
  if(!header.querySelector('.ta-academy-bar'))header.innerHTML=academyMenuMarkup();
  // Legacy static pages already have a header. Add the new module once, without replacing their navigation.
  for(const group of header.querySelectorAll('.ta-academy-links,.ta-academy-mobile > div')){
    if(!group.querySelector('a[href="/academy/driving-academy.html"]')){
      const link=document.createElement('a');link.href='/academy/driving-academy.html';link.textContent='Driving Academy';group.appendChild(link);
    }
  }
  for(const group of header.querySelectorAll('.ta-academy-links,.ta-academy-mobile > div')){
    if(!group.querySelector('a[href="/academy/wybierz-kraj.html"]')){
      const link=document.createElement('a');link.href='/academy/wybierz-kraj.html';link.className='ta-market-link';link.setAttribute('aria-label','Zmień kraj i język');link.textContent=group.classList.contains('ta-academy-links')?'PL · Polski ▾':'Zmień kraj i język · PL';group.appendChild(link);
    }
  }
  header.className='ta-course-header';
  bindAcademyDisclosure(header.querySelector('details'));
}
// Close the responsive dropdown on outside interaction, Escape and desktop resize.
function initializeAcademyMobileMenu() {
  const menu = document.querySelector('header .mobile-nav');
  if (!menu) return;
  document.addEventListener('pointerdown', (event) => {
    if (menu.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1070 && menu.open) menu.open = false;
  }, {passive:true});
}

async function refreshPublicCoursePrice(){
 const match=location.pathname.match(/^\/academy\/kursy\/([a-z0-9-]+)\.html$/);
 const slug=match?.[1]||(location.pathname==='/academy/ksiegowosc-od-podstaw.html'?'ksiegowosc-od-podstaw':null);
 if(!slug)return;
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const base='https://kcvvixcjuwglfvdpypzs.supabase.co/rest/v1/';
 const headers={apikey:'sb_publishable_wpRp2JuWNW_WcjZdWXwIRQ_HfCPlxrj',accept:'application/json'};
 const get=async path=>{const res=await fetch(base+path,{headers,cache:'no-store'});if(!res.ok)throw Error('price lookup');return res.json();};
 try{
  const [courses,discounts]=await Promise.all([get('ta_courses?select=price_grosze&published=eq.true&slug=eq.'+encodeURIComponent(slug)),get('ta_daily_discounts?select=percent&day=eq.'+day)]);
  const list=courses[0]?.price_grosze,percent=Number(discounts[0]?.percent??0);
  if(!Number.isInteger(list)||list<0||!Number.isInteger(percent)||percent<0||percent>80)return;
  const current=list>0?Math.max(200,Math.round(list*(100-percent)/100)):0;
  const fmt=n=>(n/100).toLocaleString('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:2})+' zł';
  const targets=[...document.querySelectorAll('main .price, main .info > span')].filter(el=>el.classList.contains('price')||el.dataset.liveCoursePrice||/^Cena katalogowa:/.test(el.textContent));
  for(const el of targets){
   el.dataset.liveCoursePrice='true';el.replaceChildren();
   if(current<list){const old=document.createElement('del');old.textContent=fmt(list);old.style.cssText='font-size:.72em;opacity:.75;margin-right:.4em';el.append(old);}
   const value=document.createElement('strong');value.textContent=current===0?'Bezpłatnie':fmt(current);el.append(value);
   if(current<list){const badge=document.createElement('small');badge.textContent=' −'+percent+'%';badge.style.cssText='font-size:12px;background:#F4D991;color:#14263B;border-radius:5px;padding:4px 6px;margin-left:6px';el.append(badge);}
  }
 }catch(e){console.warn('TRENERKI course price refresh failed',e);}
}

function initializeAcademyNavigation() {
  void refreshPublicCoursePrice();
  setInterval(()=>{if(!document.hidden)void refreshPublicCoursePrice();},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshPublicCoursePrice();});
  initializeAcademyShortcuts();
  initializeAcademyMobileMenu();
}
// Expo and the static export consume the same navigation markup as the public pages.
if(typeof module!=='undefined'&&module.exports){
  module.exports={academyMenuMarkup,bindAcademyDisclosure,courseRelease,courseReleaseMarkup,courseReleaseSummaryMarkup};
}else if(typeof document!=='undefined'){
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded',initializeAcademyNavigation,{once:true});
} else {
  initializeAcademyNavigation();
}


document.addEventListener('click', async (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest('button[data-share-course]');
  const slug = button?.dataset.shareCourse;
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || button.disabled) return;

  const status = button.nextElementSibling;
  const url = new URL(`/academy/kursy/${slug}.html`, 'https://trenerki.com').href;
  const title = document.querySelector('main h1')?.textContent?.trim() || 'TRENERKI Academy';
  button.disabled = true;
  status.replaceChildren();

  try {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Link skopiowany.';
    } catch {
      const label = document.createElement('label');
      const input = document.createElement('input');
      label.textContent = 'Skopiuj adres kursu';
      input.type = 'url';
      input.value = url;
      input.readOnly = true;
      label.append(input);
      status.append(label);
      input.focus();
      input.select();
    }
  } finally {
    button.disabled = false;
  }
});

}
