/* The mission menu is shared with training. Keep its existing quiz and checkpoint DOM intact. */
var drivingShiftUI=(function(){
 "use strict";
 function create(o){
  const {E,shifts:S,get}=o,M=drivingShifts,C=drivingCareers,$=id=>document.getElementById(id);
  const panel=$("mission-panel"),tabs=$("shift-tabs"),body=$("shift-body"),button=$("shift-interact"),gps=$("gps-hud");
  const el=(tag,txt="",cls="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n;};
  const btn=(text,click,id="",cls="")=>{const n=el("button",text,cls);n.type="button";if(id)n.id=id;n.onclick=click;return n;};
  const label=(id,text)=>{const n=$(id);if(n.textContent!==text)n.textContent=text;};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const meters=m=>m<1000?Math.ceil(m)+" m":(m/1000).toFixed(1).replace(".",",")+" km";
  const style=el("style",`
   #shift-tabs{display:flex;gap:4px;padding:3px 0 9px;border-bottom:1px solid #35525e;margin-bottom:11px}
   #mission-panel #shift-tabs button{min-height:36px;flex:1;padding:5px 3px;background:transparent;border:1px solid #395866;color:#c5dce1;font-size:13px}
   #mission-panel #shift-tabs [aria-pressed=true]{background:#254653;border-color:#78e0c8;color:#adf4df}
   #shift-body{font:14px/1.42 system-ui,sans-serif;letter-spacing:0}
   #shift-body h2{font-size:23px;line-height:1.14;margin:4px 0 8px;color:#fff;letter-spacing:-.02em}
   #shift-body h3{font-size:16px;margin:4px 0;color:#f3f7f6}
   #shift-body .eyebrow{color:#84e1cb;font-size:11px;letter-spacing:.1em;font-weight:750;text-transform:uppercase}
   #shift-body p{color:#d6e4e6;margin:5px 0 11px}
   #shift-body .fineprint{font-size:12px;color:#afc7cd;margin:6px 0}
   #shift-body .dispatch{border-left:3px solid #ffce76;padding:8px 11px;background:#203b46;color:#ffe6b1;margin-bottom:12px}
   #shift-body button{background:#203e4c;border:1px solid #537581;color:#eff6f6;text-align:left;padding:8px 12px;margin:0 0 6px;width:100%;font-size:14px;display:flex;align-items:center;justify-content:space-between;gap:6px}
   #shift-body button b{white-space:nowrap;font-variant-numeric:tabular-nums;color:#ffda91}
   #shift-body button.go{background:#89e6cc;color:#0d313a;border-color:transparent}
   #shift-body button.go b{color:#104536}
   #shift-body button.alt{color:#ffcfb8;justify-content:center;background:transparent}
   #shift-body button:disabled{opacity:.65}
   #shift-body .route-row{color:#c6d9dc;padding:7px 0;border-top:1px solid #31505a;font-size:13px}
   #shift-body .route-row.current{color:#ffdc92;font-weight:700}
   #shift-body .route-row.past{color:#8ad9c7}
   #shift-body section{margin:12px 0 0;padding:9px 0 1px;border-top:1px solid #395361}
   #shift-body summary{padding:10px 2px;color:#9ad9db;cursor:pointer}
   #shift-body input{border:1px solid #7da6b0;border-radius:6px;background:#11242e;color:white;text-align:center;letter-spacing:.5em;font-size:20px;width:100%;padding:9px 0;margin:0 0 8px}
   #shift-feedback:not(:empty){padding:8px 11px;margin:0 0 10px;background:#334851;border-left:3px solid #f3c371;color:#fff}
   #gps-hud #shift-interact:not([hidden]){display:block;pointer-events:auto;min-height:38px;height:auto;padding:6px 10px;margin:4px 0 1px;white-space:normal;line-height:1.14;background:#ffdc94;color:#14313a;border-radius:6px;font-weight:750}
   #gps-hud #shift-interact[hidden]{display:none!important}
   #gps-hud[data-shift=true] #mission-step-hint{max-width:25em;white-space:normal}
   .stage:has(#gps-hud[data-shift=true]) #walk-note{top:auto;bottom:19%;max-width:70%;font-size:12px;line-height:1.3}
   #gps-hud[data-shift=true] #mission-km{white-space:normal}
   @media(max-height:450px){#mission-panel #shift-tabs button{min-height:31px;font-size:12px}#shift-tabs{margin-bottom:5px;padding-bottom:5px}#shift-body h2{font-size:18px}#shift-body{font-size:13px}#gps-hud[data-shift=true] #mission-step-hint{font-size:10px}}
   #mission-panel #shift-tabs button{flex:1 1 auto;min-width:0;font-size:clamp(11px,3.1vw,13px);padding:6px 3px}
   #mission-panel #neighbour-training{width:100%;min-height:36px;margin:0 0 9px;background:#214b52;color:#a9f5df;border:1px solid #4c9387;font-size:13px}
   #shift-body .neighbour-filters{display:flex;gap:6px}
   #shift-body .neighbour-filters button{font-size:12px;flex:1 1 auto;min-width:0;min-height:36px;width:auto;padding:6px;justify-content:center;margin:0;border-radius:24px;background:#16323f;color:#c8e3e7}
   #shift-body .neighbour-filters button[aria-pressed=true]{background:#8ae3cb;color:#0d3431;border-color:transparent}
   #shift-body p.neighbour-intro{font-size:13px;margin:11px 0;color:#c8dce4}
   #shift-body button.neighbour-card{padding:13px;gap:13px;align-items:flex-start;justify-content:start;background:linear-gradient(120deg,#214350,#193541);border-radius:15px;margin:0 0 10px;border-color:#3e6470}
   #shift-body button.neighbour-card:is(:focus-visible,:hover){border-color:#9ae5d0;background:#254955}
   #shift-body .stamp{padding:6px;box-sizing:border-box;flex:none;width:clamp(44px,13vw,62px);height:auto;display:grid;place-items:center;border-radius:13px;box-shadow:inset 0 0 0 3px #ffffff36}
   #shift-body .stamp svg{width:100%;display:block}
   #shift-body .neighbour-copy{display:grid;gap:4px;min-width:0;flex:1}
   #shift-body .neighbour-from{color:#92ead2;font-size:12px}
   #shift-body .neighbour-copy strong{font-size:17px;line-height:1.15;color:#fff}
   #shift-body .neighbour-blurb{font-size:14px;font-weight:450;color:#d6e4ea}
   #shift-body .length{display:flex;gap:4px;flex-wrap:wrap;justify-content:space-between;font-size:12px;color:#b1cfd7;border-top:1px solid #ffffff26;margin-top:4px;padding-top:7px}
   #shift-body .neighbour-head{display:flex;gap:12px;align-items:center;margin:12px 0}
   #shift-body .neighbour-head h2{margin:4px 0 0}
   #shift-body p.letter{background:#fef6dc;color:#15303a;font:500 16px/1.4 system-ui,sans-serif;padding:12px 14px;border-radius:3px 15px 15px 15px;margin:10px 0 14px}
   #shift-body[data-kids=true] :is(.neighbour-blurb,button[id^=neighbour-],h3){font-size:17px}
   #shift-body[data-kids=true] .neighbour-copy strong,#shift-body[data-kids=true] p.letter{font-size:19px}
   #shift-body[data-kids=true] :is(.neighbour-from,.length,.eyebrow){font-size:14px}
   #shift-body[data-kids=true] .neighbour-filters button{font-size:13px}
   .stage:has(#map[data-walk-controls="true"])>#gps-hud[data-walk="true"][data-shift="true"] #shift-interact:not([hidden]){min-height:44px;width:100%;font-size:14px}
   #gps-hud[data-walk=true][data-shift=true] #mission-km:not([hidden]){display:none}
   @media(max-width:355px){#mission-panel{padding-inline:9px}#shift-tabs{gap:2px}#mission-panel #shift-tabs button{font-size:10px;padding-inline:1px}#shift-body button.neighbour-card{padding:10px;gap:9px}}
  `);document.head.append(style);
  let lastPing=null,scanT=0,routeLost=-Infinity,hadShift=false;
  const close=()=>{panel.hidden=true;o.focus();o.refresh();};
  const message=txt=>{const f=$("shift-feedback");if(f){f.textContent=txt;panel.scrollTop=0;}else o.notice(txt);};
  function result(r){
   if(!r)return;
   if(r.ok===false){if(panel.hidden)o.notice(r.reason);else message(r.reason);return;}
   if(!r.changed)return;
   if(r.finished){
    o.clear();o.save();o.pause();o.missionMenu();show(r.theme?"help":"city",r);return;
   }
   if(r.target)o.navigate(r.target);
   if(r.message){o.status(r.message);o.notice(r.message);}
   o.save();
  }
  function start(mode,reply){
   const g=get();if(panel.hidden)return;
   const r=S.start(g,mode,reply);if(!r.ok){message(r.reason);return;}
   o.sync();o.clear();o.navigate(r.target);o.save();
   if(M.live(g)?.kind==="help"&&S.inspect(g).ready){show("city");return;}
   close();o.notice(r.message);
  }
  function taskButton(parent,text,mode,primary=false){
   const g=get(),spec=S.profile(g,mode),b=btn(text,()=>start(mode),"shift-"+mode,primary?"go":"");
   b.append(el("b","od "+spec.pay+" TR"));parent.append(b);
  }
  const marks={
   key:["#f5c375",'<circle cx="20" cy="21" r="13" fill="#fff0c3"/><path d="M29 30 52 53M47 48l8-8M39 40l6-6"/><circle cx="18" cy="19" r="4"/>'],
   tools:["#a9d7ee",'<path fill="#fff" d="M23 22 38 37Q56 33 54 50L46 43 40 49 47 56Q30 59 32 42L17 28Q4 28 6 10L14 17 20 11 13 5Q27 4 23 22Z"/>'],
   parcel:["#f0c899",'<path fill="#ffecce" d="M8 17 32 7 56 17V46L32 57 8 46ZM8 17 32 28 56 17M32 28V57M20 12 44 22V35"/>'],
   camera:["#aedde3",'<path fill="#e9f8fb" d="M6 19H20L24 12H40L44 19H58V51H6Z"/><circle cx="32" cy="34" r="11"/><path d="M48 26h3"/>'],
   water:["#addcf7",'<path d="M32 6Q14 26 14 37A18 18 0 1 0 50 37Q50 26 32 6Z" fill="#e2faff"/><path d="M23 38q0 7 8 8"/>'],
   documents:["#ffe4a2",'<path d="M14 7H39L51 19V56H14Z" fill="#fff8e1"/><path d="M39 7V19H51M23 27H42M23 36H42M23 45H34"/>'],
   crate:["#c0dda2",'<rect x="9" y="10" width="46" height="44" fill="#fcf0c7"/><path d="M9 18H55M9 46H55M15 18L49 46M49 18L15 46"/>'],
   radio:["#ffc0a4",'<rect x="6" y="19" width="52" height="34" rx="5" fill="#fff2d9"/><path d="M13 18 44 6M14 28H50M33 24V32"/><circle cx="21" cy="41" r="5"/><path d="M34 40H50M34 46H50"/>'],
   bike:["#97e5cf",'<circle cx="15" cy="40" r="10"/><circle cx="49" cy="40" r="10"/><path d="M15 40l10-17 8 17H15m18 0 10-17H25m-3-5h7m20 22L41 14h-7"/>'],
   dog:["#ffd08f",'<path d="M19 51Q11 47 17 39L27 27Q32 21 37 27L47 39Q54 49 43 52L32 49Z" fill="#fff6de"/><ellipse cx="11" cy="27" rx="5" ry="6"/><ellipse cx="24" cy="15" rx="5" ry="7"/><ellipse cx="40" cy="15" rx="5" ry="7"/><ellipse cx="53" cy="27" rx="5" ry="6"/>'],
   cake:["#ffbeb3",'<path fill="#fff8d4" d="M11 48V27Q11 22 17 22H47Q53 22 53 27V48ZM6 49H58"/><path d="M11 32Q18 43 25 32Q32 43 39 32Q46 43 53 32M23 22V15M41 22V15M23 10l1-3M41 10l1-3"/>'],
   kitten:["#f2c8f9",'<path d="M11 34V10L25 20H39L53 10V34Q53 53 32 53T11 34Z" fill="#fff5da"/><path d="M21 33h2m18 0h2M29 39h6l-3 3Z M5 38l10 2m34 0 10-2M5 48l10-3m34 0 10 3"/>'],
   music:["#b6ceff",'<path d="M26 45V17l24-6V39M26 24l24-6"/><ellipse cx="18" cy="45" rx="8" ry="6" fill="#fff"/><ellipse cx="42" cy="39" rx="8" ry="6" fill="#fff"/>'],
   library:["#f1d8a5",'<path fill="#fffae7" d="M7 14Q20 11 32 20Q44 11 57 14V47Q44 44 32 53Q20 44 7 47Z"/><path d="M32 20V53M14 24l11 3M14 32l11 3M40 27l10-3M40 35l10-3"/>'],
   flowers:["#bce7b1",'<path d="M32 22V56Q12 56 12 40Q22 37 32 51Q44 35 53 39Q51 51 32 54"/><path fill="#fff6b2" d="M25 16a7 7 0 0 1 14 0a7 7 0 0 1 2 14a7 7 0 0 1-9 8a7 7 0 0 1-10-8a7 7 0 0 1 3-14Z"/><circle cx="32" cy="24" r="5" fill="#ff8858"/>'],
   picnic:["#ffc699",'<path d="M10 29L15 50H49L54 29M19 28Q32-8 45 28M23 36l1 7M32 36v7M41 36l-1 7"/><rect x="6" y="23" width="52" height="7" rx="3" fill="#fff6dd"/>'],
   star:["#a0d7ff",'<path fill="#fff5bc" d="M32 7l7 16 17 2-13 13 4 17-15-9-15 9 4-17L8 25l17-2Z"/><path d="M49 9v7M45 13h8M7 43v7M3 47h8"/>'],
   festival:["#ffbdcf",'<path d="M5 12q27 16 54 0M9 15l4 14 10-10M25 20l7 15 7-15M41 19l10 10 4-14M13 49l6-7m26 0 6 7M32 45v8"/>']
  };
  function stamp(h){
   const [color,path]=marks[h.art||h.id],n=el("span","","stamp");
   n.style.background=color;n.setAttribute("aria-hidden","true");
   n.innerHTML='<svg viewBox="0 0 64 64" fill="none" stroke="#143943" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">'+path+'</svg>';
   return n;
  }
  function hero(h,overline,title){
   const row=el("div","","neighbour-head"),copy=el("div");
   copy.append(el("div",overline,"eyebrow"),el("h2",title));row.append(stamp(h),copy);body.append(row);
  }
  let filter="all",lastAge;
  function board(g,c){
   const album=M.memories(c),all=M.available(g),completed=all.filter(h=>album[h.id]);
   if(g.kidsMode!==lastAge){filter="all";lastAge=g.kidsMode;}
   const filters=el("div","","neighbour-filters");
   for(const [key,name] of [["all","Wszystkie"],["near","Blisko"],["album","Pamiątki "+completed.length+"/"+all.length]]){
    const b=btn(name,()=>{filter=key;show("help");},"neighbour-filter-"+key);
    b.setAttribute("aria-pressed",String(key===filter));filters.append(b);
   }
   body.append(filters);
   if(filter==="album"){
    if(!completed.length)body.append(el("p","Pomóż komuś w okolicy. Tutaj zostaną pamiątki i wiadomości od mieszkańców."),btn(g.kidsMode?"Poznaj Polę":"Poznaj Ninę",()=>show("invite",all[0]),"neighbour-first","go"));
    for(const h of completed.slice().reverse()){
     hero(h,h.sender+"   /   "+h.title,h.stamp);
     body.append(el("p",M.postcard(c,h.id),"letter"),btn("Spróbuj innej odpowiedzi",()=>show("invite",h),"again-"+h.id));
    }
    return;
   }
   const choices=all.filter(h=>filter!=="near"||h.routes.every(p=>p.length===1&&p[0]==="meet"));
   const ordered=[...choices.filter(h=>!album[h.id]),...choices.filter(h=>album[h.id])];
   body.append(el("p",filter==="near"?"Jedno spotkanie w pobliżu. Możesz podejść pieszo, jeśli postoisz blisko celu.":g.kidsMode?"Pomagaj, odkrywaj i zbieraj pamiątki. Masz tyle czasu, ile chcesz.":"Zlecenia w okolicy. Wybierz, za co dziś odpowiadasz.","neighbour-intro"));
   for(const h of ordered){
    const done=album[h.id],b=btn("",()=>show("invite",h),"neighbour-"+h.id,"neighbour-card");
    const text=el("span","","neighbour-copy");
    text.append(el("span",h.sender+" · "+h.type+(done?" · ✓":""),"neighbour-from"),el("strong",h.title),el("span",h.intro,"neighbour-blurb"));
    const tag=el("span",h.routes[0].length===1?"1 spotkanie":h.routes[0].length+" spotkania","length");
    tag.append(el("b",h.pay+" TR"+(h.id==="picnic"?" + premia":"")));
    text.append(tag);b.append(stamp(h),text);body.append(b);
   }
  }
  function invite(g,c,h){
   const m=M.memories(c)[h.id];
   hero(h,h.sender+" pisze",h.title);
   body.append(el("p",h.intro,"letter"));
   const isNear=h.routes[0][0]==="meet"&&h.routes[0].length===1;
   body.append(el("p",(isNear?"Jedno spotkanie blisko ciebie":h.routes[0].length===1?"Jeden dojazd":h.routes[0].length===2?"Dwa spotkania":"Trzy spotkania")+" · "+h.pay+" TR"+(h.id==="picnic"?" + 40 TR za komfort od 80%":""),"fineprint"));
   if(!S.permits(g,g.index,"help"))body.append(btn("Włącz swobodną jazdę",()=>{o.free();show("invite",h);},"shift-free"));
   if(g.mission?.phase==="drive"&&!g.mission.paused)body.append(el("p","Rozmowa wstrzyma trening. Wrócisz do niego w zakładce Trening.","fineprint"));
   body.append(el("h3","Jak odpowiesz?"));
   h.replies.forEach((text,i)=>body.append(btn(text+(m?.reply===i?"  ✓":""),()=>start("help:"+h.id,i),"neighbour-reply-"+i,(m?m.reply!==i:i===0)?"go":"")));
   body.append(btn("Wróć do listy historii",()=>show("help"),"neighbour-back","alt"));
  }
  function afterHelp(c,r){
   const h=M.favour(r.theme),album=M.memories(c),all=M.available(get());
   hero(h,h.sender+"   /   +"+r.receipt.amount+" TR",h.title);
   body.append(el("p",r.note,"letter"),el("p",(r.first?"Nowa pamiątka":"Pamiątka")+" · "+h.stamp+"   /   "+all.filter(n=>album[n.id]).length+" z "+all.length,"dispatch"));
   if(r.receipt.distance>0)body.append(el("p","Przejazd "+meters(r.receipt.distance)+(r.bonus?" · w tym "+r.bonus+" TR za płynną jazdę":""),"fineprint"));
   const next=all.find(n=>!album[n.id]);
   if(next)body.append(btn("Następna historia · "+next.title,()=>show("invite",next),"neighbour-next","go"));
   else body.append(el("p","Masz komplet pamiątek. Sprawdź, co się zmieni, gdy inaczej odpowiesz mieszkańcom."));
   body.append(btn("Wróć do listy historii",()=>{filter="all";show("help");},"shift-next"),btn("Zobacz pamiątki",()=>{filter="album";show("help");},"neighbour-album"));
  }
  function meeting(g,x){
   const {s,j}=x,h=M.favour(j.theme);
   hero(h,j.title+"   /   "+(j.step+1)+" z "+j.stops.length,s.person);
   body.append(el("p",s.text,"letter"));
   if(!x.ready){
    body.append(el("p",hint(x),"dispatch"));
    if(h.id==="picnic"&&j.step)body.append(el("p","Komfort "+Math.round(j.comfort)+"% · premia od 80%","fineprint"));
    return;
   }
   const step=j.step,round=j.round;
   function answer(cmd,value){
    if(panel.hidden||get()!==g||M.live(g)!==j||j.step!==step||j.round!==round)return;
    const r=S.act(g,cmd,value);
    if(r.continue){o.save();show("city");return;}
    if(r.ok&&!r.finished)close();
    result(r);
   }
   if(s.activity){
    const root=el("div");root.id="neighbour-activity";body.append(root);
    drivingActivities.mount(root,s.activity,{kids:!!g.kidsMode,seed:j.seed,done:()=>{if(root.isConnected)answer("activity",s.activity);}});
   }else if(s.r){
    body.append(el("h3",s.r.prompt));
    s.r.options.forEach((opt,i)=>body.append(btn(opt,()=>answer("reply",i),"neighbour-answer-"+i)));
   }else body.append(btn(s.button,()=>answer("interact"),"neighbour-give","go"));
  }
  function juniorTrips(g){
   body.append(el("div","Mały odkrywca","eyebrow"),el("h2","Wycieczki z opiekunem"),
    el("h3",S.profile(g,"bus").title),el("p","Zatrzymaj autobus przy każdej wiacie. Otwórz drzwi i poczekaj, aż cała grupa wsiądzie."));
   taskButton(body,"Wycieczka autobusem","bus",true);
   body.append(el("h3",S.profile(g,"pizza").title),el("p","Odbierz trzy pudełka. Na każdym postoju podejdź z pizzą do osoby oznaczonej na mapie."));
   taskButton(body,"Rozwieź pizzę","pizza");
  }
  function story(g,c){
   const ep=M.chapters[c.chapter];
   body.append(el("div","Linia widmo   /   "+(ep?"Rozdział "+(c.chapter+1)+" z "+M.chapters.length:"Finał"),"eyebrow"));
   if(ep){
    body.append(el("h2",ep.title),el("p",ep.intro));
    taskButton(body,"Rozpocznij rozdział","story",true);
   }else body.append(el("h2",c.ending?"Wspólny kurs":"Na antenie"),el("p",M.ending(c),"dispatch"));
   if(c.chapter){
    const notes=el("details");notes.append(el("summary","Dziennik · "+c.chapter+" ukończonych rozdziałów"));
    M.chapters.slice(0,c.chapter).forEach((e,i)=>notes.append(el("h3",(i+1)+". "+e.title),el("p",e.end||M.ending(c))));
    body.append(notes);
   }
   const jobs=el("section");jobs.append(el("div","Praca na dziś","eyebrow"),el("h3","Autobus · "+S.profile(g,"bus").title),
    el("p","Pięć przystanków. Otwórz drzwi po stronie wiaty. Płynna jazda to premia za komfort."));
   taskButton(jobs,"Przejmij autobus","bus");
   jobs.append(el("h3","Piec 7 · "+S.profile(g,"pizza").title),el("p","Odbierz trzy pizze i wręcz je klientom pieszo. Gorąca pizza i całe pudełko oznaczają wyższy napiwek."));
   taskButton(jobs,"Rozwoź pizzę","pizza");
   jobs.append(el("p","W razie potrzeby przesiądziesz się do pojazdu służbowego. Zmiana pojazdu wymaga wolnego miejsca.","fineprint"));
   body.append(jobs);
   if(!g.freeDrive&&!g.kidsMode){
    const free=btn("Włącz swobodną jazdę bez egzaminu",()=>{o.free();show("city");},"shift-free");
    body.insertBefore(free,body.firstChild);
   }
   if(g.mission?.phase==="drive"&&!g.mission.paused)body.append(el("p","Przyjęcie pracy wstrzyma trening. Możesz do niego wrócić później.","fineprint"));
  }
  function prompt(g,x){
   const {s,j}=x;
   if(s.action==="choice"){
    M.chapters[j.chapter].options.forEach((text,i)=>body.append(btn(text,()=>choose("choice",i),"shift-choice-"+i,i?"":"go")));
   }else if(s.action==="code"){
    const pin=el("input");pin.id="shift-pin";pin.maxLength=4;pin.inputMode="numeric";pin.autocomplete="off";pin.placeholder="• • • •";pin.setAttribute("aria-label","Czterocyfrowy kod szafki");
    const submit=()=>choose("code",pin.value);
    pin.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter")submit();};
    body.append(pin,btn("Otwórz szafkę",submit,"shift-unlock","go"),el("p","Wskazówka · godzina z biletu w pierwszym rozdziale.","fineprint"));
   }
   function choose(cmd,value){
    if(M.live(g)!==j)return;
    const r=S.act(g,cmd,value);if(r.ok)close();result(r);
   }
  }
  function dashboard(g){
   const x=S.inspect(g),{j,t,s}=x;
   if(j.kind==="help")meeting(g,x);
   else{
    body.append(el("div",summary(j),"eyebrow"),el("h2",t.label),el("p",s.text,"dispatch"));
    if(x.ready)prompt(g,x);
   }
   const resume=btn(x.p?"Wróć do gry":"Wróć na trasę",()=>{o.navigate(t);close();},"shift-resume",j.kind==="help"&&x.ready?"alt":"go");body.append(resume);
   if(g.index!==j.index||g.streetCar){
    body.append(btn("Wróć do pojazdu · "+E.vehicle(j.index).label,()=>{
     if(g.playerAvatar?.outside){message("Najpierw wsiądź do pojazdu.");return;}
     C.captureVehicle(E,g);if(!E.switchVehicle(g,j.index)){message("Brak miejsca na zmianę pojazdu.");return;}
     C.restoreVehicle(E,g);E.pauseMission(g);o.sync();o.save();o.navigate(t);close();
    },"shift-return"));
   }
   if(!S.permits(g,j.index,j.kind))body.append(btn("Włącz swobodną jazdę",()=>{o.free();show("city");},"shift-free"));
   body.append(el("p","Podstawa "+j.pay+" TR · "+meters(j.dist)+" przejazdu · "+Math.floor(j.elapsed/60)+" min "+Math.floor(j.elapsed%60)+" s","fineprint"));
   j.stops.forEach((stop,i)=>{
    const n=j.kind==="bus"?M.exchange(j,i):null;
    body.append(el("div",(i<j.step?"✓ ":i===j.step?"→ ":i+1+". ")+stop.label+(n?" · +"+n.boarding+" / −"+n.alighting:""),"route-row "+(i===j.step?"current":i<j.step?"past":"")));
   });
   const cancel=btn("Przerwij zlecenie",()=>{
    if(!cancel.dataset.confirm){cancel.dataset.confirm="1";cancel.textContent="Potwierdź przerwanie bez wypłaty";return;}
    if(M.live(g)!==j)return;
    C.cancel(E,g);o.clear();o.save();show(j.kind==="help"?"help":"city");
   },"shift-cancel","alt");body.append(el("section"),cancel);
  }
  function explore(g,c){
   const all=S.cacheList(),left=all.filter(t=>!c.found.includes(t.id)).sort((a,b)=>dist(a,g)-dist(b,g));
   body.append(el("div","Odkrycia   /   "+c.found.length+" z "+all.length,"eyebrow"),el("h2","Pieniądze na mieście"),
    el("p","Podejdź pieszo do skrzynki, żeby zgarnąć Tryby. Co piąta skrytka daje dodatkowe 80 TR. Za ostatnią dostaniesz premię 500 TR."));
   if(!left.length)body.append(el("p","Kolekcja pełna. Wszystkie skrytki odnalezione.","dispatch"));
   for(const t of left.slice(0,4)){
    const block=el("section");block.append(el("h3",t.label),el("p",t.clue));
    if(!g.career.active&&(g.mission?.phase!=="drive"||g.mission.paused)&&!g.playerAvatar?.outside){
     block.append(btn("GPS w pobliże · "+meters(dist(t,g)),()=>{
      const r=E.roads[t.road],q={road:t.road,u:t.u,...E.lane(r,1,t.u,0),label:t.label};
      if(!o.navigate(q)){message("Brak trasy dla tego pojazdu. Wróć na jezdnię.");return;}close();o.notice(t.clue);
     },"shift-clue-"+t.id));
    }
    body.append(block);
   }
   body.append(el("p","Lista pokazuje najbliższe tropy. Kolejne pojawiają się w innych miejscowościach i nad morzem.","fineprint"));
  }
  function shop(g,c){
   body.append(el("div","Portfel   /   "+g.career.balance+" TR","eyebrow"),el("h2","Wyposażenie"),
    el("p","Tryby zdobywasz w pracy i w skrytkach. Wydasz je tu i w warsztacie w Owidzu."));
   for(const [key,title,price,desc] of M.extras){
    const row=el("section"),owned=c.gear.includes(key);
    row.append(el("h3",title),el("p",desc));
    const b=btn(owned?"Na wyposażeniu":"Kup za "+price+" TR",()=>{
     if(!b.dataset.confirm){b.dataset.confirm=1;b.textContent="Potwierdź zakup · "+price+" TR";return;}
     const r=M.buy(g,key);if(r.ok){o.save();show("gear");}message(r.message||r.reason);
    },"shift-gear-"+key);b.disabled=owned;row.append(b);body.append(row);
   }
   body.append(el("p","Przewiezieni pasażerowie · "+c.riders+"   /   Gorące pizze · "+c.hot,"fineprint"));
  }
  function show(which,receipt){
   const g=get(),quiz=E.missionQuestion(g);C.state(g);
   const c=M.city(g),j=g.career.active;
   const view=quiz?"training":which||(j?"city":!g.kidsMode&&!g.freeDrive&&(g.mission||g.missionCompleted?.[E.vehicle(g.index).cat]?.length)?"training":"help");
   body.dataset.kids=String(!!g.kidsMode);
   body.replaceChildren();tabs.replaceChildren();panel.scrollTop=0;tabs.hidden=!!quiz;
   $("training-body").hidden=view!=="training";body.hidden=view==="training";
   if(!quiz)for(const [id,name] of [...(j?[]:[["help",g.kidsMode?"Przygody":"Zlecenia"]]),["city",j?"Trasa":g.kidsMode?"Wycieczki":"Miasto"],["explore","Skrytki"],["gear","Sklep"],g.kidsMode?["junior","Quiz"]:["training","Trening"]]){
    const b=btn(name,()=>{
     if(id==="junior"){close();$("kids-round").click();return;}
     show(id);
    },"shift-tab-"+id);b.setAttribute("aria-pressed",String(view===id||view==="invite"&&id==="help"));tabs.append(b);
   }
   const inviteTraining=$("neighbour-training");
   if(inviteTraining)inviteTraining.remove();
   if(view==="training"){
    if(!quiz&&!j){
     const b=btn("Historie z okolicy · Zlecenia 16+",()=>show("help"),"neighbour-training");
     $("training-body").prepend(b);
    }
    $("mission-start").disabled=!!j||!!g.pursuit;
    if(j){$("mission-feedback").textContent="Zakończ zlecenie, zanim wrócisz do treningu.";$("mission-start").textContent="Trwa zlecenie";}
    label("mission-count","Trening · kat. "+E.vehicle(g.index).cat+" · "+(g.missionCompleted?.[E.vehicle(g.index).cat]||[]).length+" / "+E.missions.length);
    return;
   }
   label("mission-count",(g.kidsMode?"Przygody dzieci":"Misje 16+")+"   /   "+g.career.balance+" TR");
   const feedback=el("div");feedback.id="shift-feedback";feedback.setAttribute("role","status");body.append(feedback);
   if(view==="invite"&&!j)invite(g,c,receipt);
   else if(receipt?.theme)afterHelp(c,receipt);
   else if(view==="help"&&!j)board(g,c);
   else if(receipt)body.append(el("div","Zlecenie wykonane   /   +"+receipt.receipt.amount+" TR","eyebrow"),el("h2",receipt.receipt.title),el("p",receipt.note,"dispatch"),
     el("p",meters(receipt.receipt.distance)+" · w tym premia "+receipt.bonus+" TR","fineprint"),btn("Dalej",()=>show("city"),"shift-next","go"));
   else if(view==="explore")explore(g,c);
   else if(view==="gear")shop(g,c);
   else if(M.live(g))dashboard(g);
   else if(j)body.append(el("h2",j.title),el("p","Dokończ lub anuluj bieżące zlecenie."),btn("Pokaż zlecenie",()=>{close();o.work();},"shift-work","go"));
   else if(g.kidsMode)juniorTrips(g);
   else story(g,c);
  }
  function summary(j){
   const n=(j.step+1)+"/"+j.stops.length;
   if(j.kind==="bus")return "Linia "+j.stops[j.step].line+" · "+n+" · "+(j.step?M.exchange(j,j.step-1).on:0)+" os. · "+Math.round(j.comfort)+"%";
   if(j.kind==="pizza")return "Piec 7 · "+(j.step?j.step+"/3 · ciepło "+Math.round(j.heat)+"% · +"+j.tips+" TR":"odbiór");
   if(j.kind==="help"&&j.theme==="picnic"&&j.step)return "Koszyk · komfort "+Math.round(j.comfort)+"%";
   return j.title+" · "+n;
  }
  function hint(x){
   const {j,s,t,stationary,p,mark,at,d,walk}=x;
   if(!x.eligible)return "Otwórz Misje i wróć do pojazdu zlecenia.";
   if(x.obstructed)return "Obejdź przeszkodę i podejdź od strony chodnika.";
   if(at&&s.action==="walk"&&!mark)return "Miejsce zajęte. Zostaw wolne przejście przy chodniku.";
   if(j.open)return (s.action==="doors"?"Wymiana pasażerów":"Transmisja")+" · "+Math.ceil((s.duration||5)-j.dwell)+" s";
   if(j.kind==="help"){
    if(!x.progress&&at)return "Dokończ dojazd pojazdem.";
    if(p)return mark?(x.ready?"Jesteście na miejscu.":"Podejdź bliżej · "+Math.ceil(walk)+" m"):"Wróć do pojazdu. GPS poprowadzi dalej.";
    if(!at)return s.person+" · "+t.label+" · zaparkuj i wysiądź";
    if(!stationary)return "Zatrzymaj się · "+s.person+" czeka";
    return "Wysiądź i podejdź · "+s.person+" · "+Math.ceil(dist(mark,get()))+" m";
   }
   if(p)return mark?(x.ready?s.text:"Podejdź do odbiorcy · "+Math.ceil(walk)+" m"):"Wróć do pojazdu.";
   if(!at)return (j.kind==="bus"&&d<=12?"Podjedź po stronie wiaty · ":"")+t.label+" · "+(j.kind==="bus"?"zatrzymaj się przy wiacie":s.action==="walk"?"zaparkuj i wysiądź":s.button);
   if(!stationary)return "Zatrzymaj się · "+t.label;
   if(!x.progress)return "Dokończ dojazd pojazdem.";
   if(mark)return "Wysiądź · "+(s.person||"odbiorca")+" · "+Math.ceil(dist(mark,get()))+" m";
   if(s.action==="horn"&&j.horns)return "Daj drugi sygnał klaksonem.";
   return s.text;
  }
  function bearing(p,t,txt){
   const b=$("walk-bearing");b.firstElementChild.style.transform="rotate("+(Math.atan2(t.y-p.y,t.x-p.x)-o.walkView())+"rad)";
   b.lastElementChild.textContent=txt;
  }
  function hud(){
   const g=get(),x=S.inspect(g),p=g.playerAvatar;
   if(!x||o.blocked()){
    button.hidden=true;
    if(hadShift&&!x){hadShift=false;gps.dataset.shift="false";if(!o.destination())gps.hidden=true;}
    if(!x&&p?.outside&&lastPing&&!o.blocked()&&!g.career?.active&&(!g.mission||g.mission.paused||g.mission.phase!=="drive"))bearing(p,lastPing,"SKRYTKA "+Math.ceil(dist(p,lastPing))+" m");
    return;
   }
   const {j,s,t,mark}=x;hadShift=true;
   if(!p?.outside&&!g.pursuit&&(o.destination()!==t||o.arrived()&&x.d>18)&&g.worldT-routeLost>1.3){
    routeLost=g.worldT;o.navigate(t);
   }
   gps.hidden=false;gps.dataset.shift="true";
   gps.dataset.walk=String(!!p?.outside);
   if(p?.outside)label("gps-instruction",mark?s.person||"Spotkanie":"Do pojazdu · "+Math.ceil(dist(p,g))+" m");
   $("mission-step-hint").hidden=false;$("mission-km").hidden=false;
   label("mission-km",summary(j));label("mission-step-hint",hint(x));
   if(p?.outside&&mark)bearing(p,mark,"CEL "+Math.ceil(x.walk)+" m");
   button.hidden=!x.ready||j.open||s.action==="horn";
   if(!button.hidden)label("shift-interact",s.button);
   label("missions-toggle",j.kind==="bus"?"BUS "+(j.step+1)+"/5":j.kind==="pizza"?"PIZZA":j.kind==="help"?"MISJE":"FABUŁA");
  }
  button.onclick=()=>{
   const g=get(),x=S.inspect(g);if(o.blocked()||!x?.ready)return;
   if(x.j.kind==="help"||["choice","code"].includes(x.s.action)){o.pause();o.missionMenu();return;}
   result(S.act(g));o.refresh();o.focus();
  };
  function honk(){
   const g=get(),x=S.inspect(g);if(!x?.ready||x.s.action!=="horn")return;
   result(S.act(g,"horn"));
  }
  function tick(dt){
   const g=get(),locked=o.blocked();
   if(M.live(g))result(S.tick(g,dt,locked));
   if(locked)return;
   if(!g.playerAvatar?.outside){lastPing=null;return;}
   if((scanT-=dt)>0)return;
   scanT=.12;C.state(g);
   const r=S.search(g);lastPing=r&&!r.changed?r.t:null;if(r?.changed)result(r);
  }
  return {show,tick,hud,honk};
 }
 return {create};
})();
