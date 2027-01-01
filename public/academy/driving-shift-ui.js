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
  `);document.head.append(style);
  let lastPing=null,scanT=0,routeLost=-Infinity,hadShift=false;
  const close=()=>{panel.hidden=true;o.focus();o.refresh();};
  const message=txt=>{const f=$("shift-feedback");if(f){f.textContent=txt;panel.scrollTop=0;}else o.notice(txt);};
  function result(r){
   if(!r)return;
   if(r.ok===false){if(panel.hidden)o.notice(r.reason);else message(r.reason);return;}
   if(!r.changed)return;
   if(r.finished){
    o.clear();o.save();o.pause();o.missionMenu();show("city",r);return;
   }
   if(r.target)o.navigate(r.target);
   if(r.message){o.status(r.message);o.notice(r.message);}
   o.save();
  }
  function start(mode){
   const g=get();if(panel.hidden)return;
   const r=S.start(g,mode);if(!r.ok){message(r.reason);return;}
   o.sync();o.clear();o.navigate(r.target);o.save();close();o.notice(r.message);
  }
  function taskButton(parent,text,mode,primary=false){
   const g=get(),spec=S.profile(g,mode),b=btn(text,()=>start(mode),"shift-"+mode,primary?"go":"");
   b.append(el("b","od "+spec.pay+" TR"));parent.append(b);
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
   const jobs=el("section");jobs.append(el("div","Praca na dziś","eyebrow"),el("h3","Linia miejska"),
    el("p","Pięć przystanków. Otwórz drzwi po stronie wiaty. Płynna jazda to premia za komfort."));
   taskButton(jobs,"Przejmij autobus","bus");
   jobs.append(el("h3","Piec 7"),el("p","Odbierz trzy pizze i wręcz je klientom pieszo. Gorąca pizza i całe pudełko oznaczają wyższy napiwek."));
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
   body.append(el("div",summary(j),"eyebrow"),el("h2",t.label),el("p",s.text,"dispatch"));
   if(x.ready)prompt(g,x);
   const resume=btn("Wróć na trasę",()=>{o.navigate(t);close();},"shift-resume","go");body.append(resume);
   if(g.index!==j.index||g.streetCar){
    body.append(btn("Wróć do pojazdu · "+E.vehicle(j.index).label,()=>{
     if(g.playerAvatar?.outside){message("Najpierw wsiądź do pojazdu.");return;}
     C.captureVehicle(E,g);if(!E.switchVehicle(g,j.index)){message("Brak miejsca na zmianę pojazdu.");return;}
     C.restoreVehicle(E,g);E.pauseMission(g);o.sync();o.save();o.navigate(t);close();
    },"shift-return"));
   }
   if(!g.freeDrive&&!g.kidsMode&&!E.hasDrivingLicence(g,E.vehicle(j.index).cat))body.append(btn("Włącz swobodną jazdę",()=>{o.free();show("city");},"shift-free"));
   body.append(el("p","Podstawa "+j.pay+" TR · "+meters(j.dist)+" przejazdu · "+Math.floor(j.elapsed/60)+" min "+Math.floor(j.elapsed%60)+" s","fineprint"));
   j.stops.forEach((stop,i)=>{
    const n=j.kind==="bus"?M.exchange(j,i):null;
    body.append(el("div",(i<j.step?"✓ ":i===j.step?"→ ":i+1+". ")+stop.label+(n?" · +"+n.boarding+" / −"+n.alighting:""),"route-row "+(i===j.step?"current":i<j.step?"past":"")));
   });
   const cancel=btn("Przerwij zlecenie",()=>{
    if(!cancel.dataset.confirm){cancel.dataset.confirm="1";cancel.textContent="Potwierdź przerwanie bez wypłaty";return;}
    if(M.live(g)!==j)return;
    C.cancel(E,g);o.clear();o.save();show("city");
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
   const view=quiz?"training":which||(!j&&!g.freeDrive&&(g.mission||g.missionCompleted?.[E.vehicle(g.index).cat]?.length)?"training":"city");
   body.replaceChildren();tabs.replaceChildren();panel.scrollTop=0;tabs.hidden=!!quiz;
   $("training-body").hidden=view!=="training";body.hidden=view==="training";
   if(!quiz)for(const [id,name] of [["city",j?"Trasa":"Miasto"],["explore","Skrytki"],["gear","Sklep"],["training","Trening"]]){
    const b=btn(name,()=>show(id),"shift-tab-"+id);b.setAttribute("aria-pressed",String(view===id));tabs.append(b);
   }
   if(view==="training"){
    $("mission-start").disabled=!!j||!!g.pursuit;
    if(j){$("mission-feedback").textContent="Zakończ zlecenie, zanim wrócisz do treningu.";$("mission-start").textContent="Trwa zlecenie";}
    label("mission-count","Trening · kat. "+E.vehicle(g.index).cat+" · "+(g.missionCompleted?.[E.vehicle(g.index).cat]||[]).length+" / "+E.missions.length);
    return;
   }
   label("mission-count","Misje   /   "+g.career.balance+" TR");
   const feedback=el("div");feedback.id="shift-feedback";feedback.setAttribute("role","status");body.append(feedback);
   if(receipt)body.append(el("div","Zlecenie wykonane   /   +"+receipt.receipt.amount+" TR","eyebrow"),el("h2",receipt.receipt.title),el("p",receipt.note,"dispatch"),
     el("p",meters(receipt.receipt.distance)+" · w tym premia "+receipt.bonus+" TR","fineprint"),btn("Dalej",()=>show("city"),"shift-next","go"));
   else if(view==="explore")explore(g,c);
   else if(view==="gear")shop(g,c);
   else if(M.live(g))dashboard(g);
   else if(j)body.append(el("h2",j.title),el("p","Dokończ lub anuluj bieżące zlecenie."),btn("Pokaż zlecenie",()=>{close();o.work();},"shift-work","go"));
   else story(g,c);
  }
  function summary(j){
   const n=(j.step+1)+"/"+j.stops.length;
   if(j.kind==="bus")return "Linia "+j.stops[j.step].line+" · "+n+" · "+(j.step?M.exchange(j,j.step-1).on:0)+" os. · "+Math.round(j.comfort)+"%";
   if(j.kind==="pizza")return "Piec 7 · "+(j.step?j.step+"/3 · ciepło "+Math.round(j.heat)+"% · +"+j.tips+" TR":"odbiór");
   return j.title+" · "+n;
  }
  function hint(x){
   const {j,s,t,stationary,p,mark,at,d,walk}=x;
   if(!x.eligible)return "Otwórz Misje i wróć do pojazdu zlecenia.";
   if(j.open)return (s.action==="doors"?"Wymiana pasażerów":"Transmisja")+" · "+Math.ceil((s.duration||5)-j.dwell)+" s";
   if(p)return mark?(x.ready?s.text:"Podejdź do odbiorcy · "+Math.ceil(walk)+" m"):"Wróć do pojazdu.";
   if(!at)return (j.kind==="bus"&&d<=12?"Podjedź po stronie wiaty · ":"")+t.label+" · "+(j.kind==="bus"?"zatrzymaj się przy wiacie":s.action==="walk"?"zaparkuj i wysiądź":s.button);
   if(!stationary)return "Zatrzymaj się · "+t.label;
   if(!x.progress)return "Dokończ dojazd pojazdem.";
   if(mark)return "Wysiądź i podejdź do odbiorcy · "+Math.ceil(dist(mark,get()))+" m";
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
   $("mission-step-hint").hidden=false;$("mission-km").hidden=false;
   label("mission-km",summary(j));label("mission-step-hint",hint(x));
   if(p?.outside&&mark)bearing(p,mark,"CEL "+Math.ceil(x.walk)+" m");
   button.hidden=!x.ready||j.open||s.action==="horn";
   if(!button.hidden)label("shift-interact",s.button);
   label("missions-toggle",j.kind==="bus"?"BUS "+(j.step+1)+"/5":j.kind==="pizza"?"PIZZA":"FABUŁA");
  }
  button.onclick=()=>{
   const g=get(),x=S.inspect(g);if(o.blocked()||!x?.ready)return;
   if(["choice","code"].includes(x.s.action)){o.pause();o.missionMenu();return;}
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
