/* Drive Academy: player, virtual work and nearby real-player presentation. */
(function(root){
 'use strict';
 // Each simulated day offers a local call for help. Reuse a real parked
 // vehicle, never spawn an obstacle or alter the shared vehicle template.
 function createAssistance(E){
  const calls=[
   ['Rozładowany akumulator','Silnik nie odpala. Kierowca prosi o przekazanie adresu do warsztatu.','Podaj warsztatowi miejsce postoju','Mechanik przyjął zgłoszenie i jedzie na parking.'],
   ['Przebita opona','Kierowca nie ma koła zapasowego. Na którym parkingu ma go szukać pomoc drogowa?','Przekaż lokalizację pomocy drogowej','Pomoc drogowa zna już miejsce postoju. Kierowca dziękuje.'],
   ['Awaria chłodzenia','Kierowca czeka na transport auta. Dyspozytor prosi o dokładne miejsce odbioru.','Potwierdź odbiór auta z parkingu','Dyspozytor potwierdził wysłanie lawety.']
  ];
  let current=null,delay=0,inspection=null;
  const dayOf=g=>Math.floor((g.worldT||0)/86400);
  function restore(g,data){
   current=null;delay=0;inspection=null;
   const day=data?.assistedDay;
   if(Number.isSafeInteger(day)&&day>=0&&day<=dayOf(g))g.assistedDay=day;
   else delete g.assistedDay;
  }
  function blocked(g){
   return g.done||g.tow||g.practiceExam||g.practicalExam||g.practicalExamActive||g.fuelQuiz||g.roadQuiz||
    g.mission?.phase==='quiz'||E.accidentActive?.(g)||E.policeHold?.(g)||g.assistedDay===dayOf(g);
  }
  // Night event: two actual locations beside a parked car, no new traffic or save schema.
  function inspectionPoints(g,car){
   if(!E.daylight?.(new Date(g.worldT*1000)).night||!E.pedestrianSceneBodies||!E.pedestrianClearance||!E.actorLength||!E.actorWidth||!Number.isFinite(car.a))return null;
   const length=E.actorLength(car),width=E.actorWidth(car),bodies=E.pedestrianSceneBodies(g,car.x,car.y,12);
   if(!Number.isFinite(length)||!Number.isFinite(width))return null;
   const ca=Math.cos(car.a),sa=Math.sin(car.a);
   for(const side of [-1,1]){
    const lateral=side*(width/2+.85),points=[1,-1].map(sign=>({x:car.x+ca*sign*length*.42-sa*lateral,y:car.y+sa*sign*length*.42+ca*lateral}));
    const free=p=>E.propertySegmentClear?.(p,p,null,.34,false)!==false&&bodies.every(b=>E.pedestrianClearance(p,b)>=.38);
    if(points.every(free)&&[.25,.5,.75].every(t=>free({x:points[0].x+(points[1].x-points[0].x)*t,y:points[0].y+(points[1].y-points[0].y)*t}))&&E.propertySegmentClear?.(points[0],points[1],null,.34,false)!==false)return points;
   }
   return null;
  }
  function scan(g,dt=0,force=false){
   if(blocked(g)||!E.parkedNear||!Number.isFinite(g.worldT)||Math.abs(g.v)>6){current=null;delay=0;inspection=null;return null;}
   delay-=dt;
   if(delay>0&&!force)return current;
   delay=.5;
   const pos=g.playerAvatar?.outside?g.playerAvatar:g,day=dayOf(g);
   let found=null,selectedCar=null,selectedSeed=0;
   for(const car of E.parkedNear(pos.x,pos.y,32,g)){
    if(!Number.isInteger(car.site)||car.crashed||car.damage?.severity>0||E.recoveryControls?.(g,car.id))continue;
    const d=Math.hypot(car.x-pos.x,car.y-pos.y);
    if(d>32||!Number.isFinite(d))continue;
    let seed=day;
    for(const c of String(car.id))seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
    if(seed%4!==0)continue;
    if(inspection&&(inspection.day!==day||inspection.id!==car.id))continue;
    if(found&&d>=found.distance)continue;
    const near=!!g.playerAvatar?.outside&&d<=4.5&&E.propertySegmentClear?.(pos,car,null,.1,false)!==false;
    found={id:car.id,day,distance:d,near,place:E.urbanSites?.[car.site]?.label||'Parking',call:calls[(seed>>>2)%calls.length]};
    selectedCar=car;selectedSeed=seed;
   }
   if(found&&(selectedSeed%8===0||inspection)){
    const same=current?.id===found.id&&current.day===day;
    // Check geometry only on arrival or an explicit panel action, never per rendered frame.
    const points=inspection?.points||(same&&!force?current.check?.points:inspectionPoints(g,selectedCar));
    if(points){
     const stage=inspection?.stage||0,target=points[Math.min(stage,1)],distance=Math.hypot(pos.x-target.x,pos.y-target.y);
     found.check={stage,points,distance,near:!!g.playerAvatar?.outside&&distance<=1.15&&E.propertySegmentClear?.(pos,target,null,.34,false)!==false};
    }
   }
   if(!found)inspection=null;
   current=found;return found;
  }
  function assist(g,shown){
   const now=scan(g,0,true);
   if(!now?.near||now.check||now.id!==shown?.id||now.day!==shown.day)return null;
   g.assistedDay=now.day;current=null;
   return now.call[3];
  }
  function inspect(g,shown,action){
   const now=scan(g,0,true),check=now?.check;
   if(!check?.near||now.id!==shown?.id||now.day!==shown.day||check.stage!==shown.check?.stage)return null;
   const target=check.points[Math.min(check.stage,1)];
   if(!E.pedestrianSceneBodies(g,target.x,target.y,8).every(b=>E.pedestrianClearance(target,b)>=.34))return null;
   if(check.stage<2){
    if(action!=='check')return null;
    inspection={id:now.id,day:now.day,points:check.points,stage:check.stage+1};current=null;
    return check.stage===0?'Przód sprawny. Obejdź auto i sprawdź tył.':'Tylne światło pozycyjne nie działa. Wybierz bezpieczne rozwiązanie.';
   }
   if(action==='drive')return 'Nie: po zmroku niesprawne światło ogranicza widoczność pojazdu. Zostaw auto na parkingu i zorganizuj naprawę.';
   if(action!=='repair')return null;
   g.assistedDay=now.day;current=null;inspection=null;
   return 'Zgłoszono usterkę. Kierowca pozostaje na parkingu do naprawy. Zadanie zakończone.';
  }
  function helpLabel(){
   if(current?.check&&current.distance<20){const q=current.check;return q.near?'ŚWIATŁA':(q.stage===0?'PRZÓD ': 'TYŁ ')+Math.ceil(q.distance)+' m';}
   return current?.near?'POMÓŻ':current?.distance<20?'SOS '+Math.ceil(current.distance)+' m':'';
  }
  return {restore,scan,assist,inspect,helpLabel,actor:n=>current&&current.id===n.id?{...n,hazardLights:true}:n};
 }
 function create(o){
  const {E,getGame,save,pause,status,navigate}=o;
  const Player=root.TrenerkiDrivingPlayer?.create(E);
  const Careers=root.drivingCareers;
  const assistance=createAssistance(E);let seenCall=null;
  let registry=null,registryPending=false,registryRetryAt=0,open=false,online={state:'offline',peers:[]},lastPose=-Infinity,lastJobTarget='',repairQuote=null,lastWalkNotice='';
  const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const style=el('style');style.textContent='#drive-life[hidden]{display:none}#drive-life{position:fixed;inset:0;z-index:35;background:#101d2aee;display:flex;align-items:center;justify-content:center;padding:12px}#drive-life>div{width:min(100%,620px);max-height:100%;overflow:auto;background:#182f40;color:#f3ead9;border:1px solid #bda272;border-radius:10px;padding:16px}#drive-life button{min-height:42px;margin:4px;padding:7px 12px}#drive-life h2{margin:0 0 8px}#drive-life p{line-height:1.45}#drive-life-jobs{display:grid;gap:6px}#drive-life-jobs button{display:block;width:100%;text-align:left;margin:0}#drive-life-online{font-size:12px;color:#bddee5}#drive-life-result{color:#ffe0a1}#drive-life-balance{font-weight:bold}';document.head.append(style);
  const panel=el('section');panel.id='drive-life';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','drive-life-title');
  const box=el('div'),title=el('h2','Postać, świat i praca');title.id='drive-life-title';box.append(title);
  const close=el('button','Wróć do gry ×');close.id='drive-life-close';box.append(close);
  const result=el('p');result.id='drive-life-result';result.setAttribute('role','status');box.append(result);
  const callBox=el('div');callBox.id='drive-life-assistance';box.append(callBox);
  function renderCall(){
   const g=getGame(),event=assistance.scan(g,0,true);
   callBox.replaceChildren();callBox.hidden=!event;
   if(!event)return;
   if(event.check){
    const q=event.check,part=q.stage===0?'przód':'tył';
    callBox.append(el('h3','Nocna kontrola świateł · '+event.place),el('p',q.stage===0?'Kierowca zaparkowanego auta prosi o sprawdzenie świateł. Zacznij od przodu.':q.stage===1?'Przód sprawny. Sprawdź tylne światła.':'Tylne światło pozycyjne jest niesprawne. Co doradzisz kierowcy?'));
    if(!q.near){
     callBox.append(el('p',(foot()?'Podejdź obok pojazdu od strony: ':'Zaparkuj i podejdź pieszo od strony: ')+part+' · '+Math.ceil(q.distance)+' m.'));
     return;
    }
    const choices=q.stage<2?[['check','Sprawdź '+part+' pojazdu']]:[['repair','Pozostań na parkingu i zorganizuj naprawę'],['drive','Jedź dalej mimo usterki']];
    for(const [action,label] of choices){
     const b=el('button',label);b.id='drive-light-'+action;callBox.append(b);
     b.onclick=()=>{if(g!==getGame())return;const reply=assistance.inspect(g,event,action);tell(reply||'Podejdź do wskazanego miejsca przy pojeździe.');if(reply){status(reply);if(action==='repair')save();}renderCall();};
    }
    return;
   }
   callBox.append(el('h3',event.call[0]+' · '+event.place),el('p',event.call[1]));
   if(!event.near){
    callBox.append(el('p',(foot()?'Podejdź do auta':'Zaparkuj i podejdź pieszo do auta')+' ze światłami awaryjnymi. Odległość: '+Math.ceil(event.distance)+' m.'));
    return;
   }
   const act=el('button',event.call[2]);act.id='drive-life-assist';callBox.append(act);
   act.onclick=()=>{
    if(g!==getGame())return;
    const reply=assistance.assist(g,event);
    if(reply){save();tell(reply);status(reply);}else tell('Sprawdź, czy nadal jesteś przy tym pojeździe.');
    renderCall();
   };
  }
  const walk=el('button','Wysiądź z pojazdu');walk.id='drive-life-walk';box.append(walk);
  const brake=el('button','Zaciągnij hamulec postojowy');brake.id='drive-life-brake';box.append(brake);brake.onclick=()=>{const g=getGame();if(Math.abs(g.v)>.05){tell('Najpierw zatrzymaj pojazd.');return;}g.handbrake=true;tell('Hamulec postojowy włączony.');save();};
  const hint=el('p','Wysiądź lub wsiądź klawiszem E. Pieszo użyj W i S do chodzenia, A i D do obrotu. Przytrzymaj BIEG lub Z, aby biec. DO AUTA lub spacja obraca postać w stronę pojazdu. Zielone punkty na minimapie oznaczają zaparkowane pojazdy. Podejdź do drzwi dowolnego auta. WSIĄDŹ pozwala odjechać z parkingu. UKRADNIJ przejmuje auto z kierowcą i uruchamia pościg policji. Zatrzymaj się do kontroli lub zgub radiowóz.');box.append(hint);
  const balance=el('p');balance.id='drive-life-balance';box.append(balance);
  const licence=el('p');licence.id='drive-life-licence';box.append(licence);
  box.append(el('h3','Zlecenia kierowcy'));const jobs=el('div');jobs.id='drive-life-jobs';box.append(jobs);
  const repair=el('button','Warsztat · sprawdź naprawę');repair.id='drive-life-repair';box.append(repair);
  const world=el('p');world.id='drive-life-world';box.append(world);
  const peers=el('p');peers.id='drive-life-online';box.append(peers);
  panel.append(box);document.body.append(panel);
  const button=el('button','Postać, świat i praca');button.id='drive-life-toggle';document.querySelector('#settings-panel')?.insertBefore(button,document.querySelector('#theory-toggle'));
  function foot(){return !!Player?.active(getGame());}
  function tell(value){result.textContent=typeof value==='string'?value:value?.reason||value?.message||(value?.ok?'Gotowe.':'Nie można wykonać tej czynności.');}
  function closePanel(){open=false;panel.hidden=true;o.focus?.();}
  function loadRegistry(){
   if(registry||registryPending||performance.now()<registryRetryAt)return;registryPending=true;world.textContent='Wczytuję rejestr mieszkańców…';
   // Construct the large deterministic population off the rendering thread.
   // Resolve the module from this exact HTML release, including its content hash.
   setTimeout(()=>{
    let worker=null,url=null,timer=null,settled=false;
    const finish=counts=>{
     if(settled)return;settled=true;registryPending=false;
     if(timer!==null)clearTimeout(timer);worker?.terminate();if(url)URL.revokeObjectURL(url);
     if(counts&&Number.isSafeInteger(counts.units)&&counts.units>=0&&Number.isSafeInteger(counts.residents)&&counts.residents>=0){registry=counts;renderRegistry();}else{registryRetryAt=performance.now()+30000;world.textContent='Rejestr mieszkańców jest chwilowo niedostępny. Otwórz panel ponownie później.';}
    };
    try{
     const source=[...document.scripts].find(s=>/\/driving-residents(?:\.[a-f0-9]{12})?\.js(?:\?|$)/.test(s.src))?.src;
     if(!source||typeof Worker!=='function')throw Error('worker unavailable');
     url=URL.createObjectURL(new Blob(['importScripts('+JSON.stringify(source)+');onmessage=e=>{try{const r=TrenerkiDrivingResidents.create(e.data);postMessage({counts:r.metadata.counts});}catch{postMessage({error:true});}}'],{type:'text/javascript'}));
     worker=new Worker(url);
     worker.onmessage=e=>finish(e.data?.counts||null);
     worker.onerror=()=>finish(null);
     timer=setTimeout(()=>finish(null),30000);
     worker.postMessage(E.worldRegistry());
    }catch{finish(null);}
   },0);
  }
  function show(){if(getGame().practicalExamActive)return;pause();o.hideSettings?.();open=true;panel.hidden=false;result.textContent='';repairQuote=null;repair.textContent='Warsztat · sprawdź naprawę';refresh();close.focus();}
  function refresh(){
   const g=getGame(),cat=E.vehicle(g.index).cat;
   const target=foot()&&Player.seatTarget(getGame());
   walk.textContent=foot()?(target?(target.theft?'Ukradnij · ':'Wsiądź · ')+E.vehicle(target.index).label:'Wsiądź do swojego pojazdu'):'Wysiądź z pojazdu';walk.disabled=!Player;
   const licensed=E.hasDrivingLicence?.(g,cat)===true;
   licence.textContent='Wirtualne prawo jazdy · kat. '+cat+': '+(licensed?'zdane':'nauka / wymagany egzamin w grze');
   balance.textContent='Pieniądze w grze: '+Math.round(g.career?.balance||0)+' zł · osobno od punktów treningowych i nagród za kursy.';
   jobs.replaceChildren();
   if(Careers){
    if(g.career?.active){
     const active=g.career.active,summary=el('p',active.title||active.label||'Aktywne zlecenie');jobs.append(summary);
     const target=Careers.target(E,g);if(target)jobs.append(el('p','Cel: '+(target.label||'punkt na mapie')));
     const gps=el('button','Prowadź do celu');gps.id='drive-life-job-gps';gps.onclick=()=>{const t=Careers.target(E,g);if(t){navigate(t);closePanel();}};jobs.append(gps);
     const phase=active.phase==='pickup'?'Odbiór':active.phase==='delivery'?'Dostawa':'Dostawa gotowa do rozliczenia';
     jobs.append(el('p',phase+' · '+active.pay+' zł. U celu zatrzymaj pojazd i zaciągnij hamulec postojowy na 2 sekundy.'));
     function finishJob(cancel){
      if(getGame()!==g||g.career?.active?.instance!==active.instance)return;
      const r=cancel?Careers.cancel(E,g):Careers.settle(E,g);
      if(r.ok){lastJobTarget='';o.clearRoute?.(target);}
      tell(!r.ok?r:cancel?'Anulowano zlecenie. Saldo bez zmian.':'Rozliczono zlecenie. Zarobek: '+r.receipt.amount+' zł.');
      save();refresh();
     }
     const settle=el('button','Rozlicz wykonane zlecenie');settle.id='drive-life-job-settle';settle.onclick=()=>finishJob(false);jobs.append(settle);
     const cancel=el('button','Anuluj zlecenie');cancel.id='drive-life-job-cancel';jobs.append(cancel);
     cancel.onclick=()=>{
      if(cancel.dataset.confirm==='yes'){finishJob(true);return;}
      cancel.dataset.confirm='yes';cancel.textContent='Potwierdź anulowanie bez wypłaty';
     };
    }else{
     const offers=Careers.offers(E,g)||[];
     if(!offers.length)jobs.append(el('p',foot()?'Wsiądź do pojazdu, aby wybrać zlecenie.':licensed?'W tym miejscu nie ma dostępnych zleceń.':'Zdaj egzamin w grze dla wybranej kategorii, aby przyjmować zlecenia.'));
     for(const offer of offers.slice(0,6)){
      const b=el('button',(offer.title||offer.label||'Zlecenie')+(offer.pickup?.label?' · Odbiór: '+offer.pickup.label:'')+' · '+(offer.pay??offer.reward??offer.wage??0)+' zł');b.dataset.offer=String(offer.id);
      b.onclick=()=>{const r=Careers.accept(E,g,offer.id);tell(r);if(r?.ok){const t=Careers.target(E,g);if(t)navigate(t);}save();refresh();};jobs.append(b);
     }
    }
   }
   renderCall();renderPeers();renderRegistry();loadRegistry();
  }
  function renderPeers(){
   peers.textContent=online.state==='online'?'Wspólna mapa · '+online.peers.length+' innych graczy w pobliżu.':online.state==='another-session'?'Wspólna mapa jest aktywna w innej Twojej karcie.':online.state==='unavailable'?'Połączenie wspólnej mapy jest chwilowo niedostępne. Jazda i zapis pozostają dostępne.':'Zaloguj się przez konto Drive, aby zobaczyć innych graczy.';
  }
  function renderRegistry(){
   if(registry){const counts=registry.metadata?.counts||registry;world.textContent='Stały rejestr świata: '+counts.units+' lokali, '+counts.residents+' mieszkańców. Każdy lokal ma przypisane gospodarstwo domowe.';}
  }
  button.onclick=show;close.onclick=closePanel;
  panel.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePanel();}
   if(e.key==='Tab'){const buttons=[...panel.querySelectorAll('button:not([disabled])')];const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  });
  function changeSeat(){
   if(!Player||getGame().practicalExamActive)return;
   // Check speed and door clearance before pause clears the driving input.
   const r=foot()?Player.enter(getGame(),()=>Careers?.captureVehicle?.(E,getGame())):Player.exit(getGame());
   if(!r?.ok){if(open)tell(r);else o.notice?.(r?.reason);return r;}
   pause();
   for(const id of ['category','vehicle']){const n=document.getElementById(id);if(n)n.disabled=foot();}
   o.resetCamera?.();closePanel();
   if(r.code==='switched'||r.code==='stolen'){
    seenCall=null;assistance.scan(getGame(),0,true);
    o.transferred?.(r.code,r.speed);
   }
   const message=foot()?'Idziesz pieszo. Pojazd pozostaje zaparkowany.':r.reason;
   status(message);o.notice?.(message);
   return r;
  }
  walk.onclick=changeSeat;
  repair.onclick=()=>{if(!Careers)return;const g=getGame(),quote=Careers.quoteRepair(E,g);if(!quote?.ok){repairQuote=null;repair.textContent='Warsztat · sprawdź naprawę';tell(quote);return;}if(!repairQuote||quote.id!==repairQuote.id){repairQuote=quote;repair.textContent='Napraw ten pojazd · '+quote.amount+' zł';tell('Wycena naprawy: '+quote.amount+' zł z pieniędzy w grze.');return;}tell(Careers.repair(E,g,quote.id));repairQuote=null;repair.textContent='Warsztat · sprawdź naprawę';save();refresh();};
  function restore(data){const g=getGame();assistance.restore(g,data);seenCall=null;Player?.restore(g,data?.playerAvatar);Careers?.restore(E,g,data?.career);lastJobTarget='';}
  function tick(dt,keys={}){
   const g=getGame();
   const event=assistance.scan(g,dt);
   if(g.practicalExamActive)return;
   if(event&&foot()&&event.distance<=20){
    const key=event.id+(event.check?'-light-'+event.check.stage+(event.check.near?'-near':'-far'):(event.near?'-near':'-far'));
    if(key!==seenCall){seenCall=key;status(event.check?'Nocna kontrola świateł. '+(event.check.near?'Wybierz ŚWIATŁA.':'Podejdź do wskazanej części auta.'):event.near?'Kierowca prosi o pomoc. Wybierz POMÓŻ.':'Auto na światłach awaryjnych. Podejdź, żeby pomóc.');}
   }else seenCall=null;
   if(foot()){Player.step(g,keys,dt);const note=Player.notice?.(g)||'';if(note&&note!==lastWalkNotice)status(note);lastWalkNotice=note;}
   if(Careers){const r=Careers.tick(E,g,dt);if(r?.changed){status(r.ready?'Dostawa gotowa. Rozlicz zlecenie w menu Postać, świat i praca.':'Odbiór potwierdzony. Jedź do odbiorcy.');save();if(open)refresh();}const t=Careers.target(E,g),id=t?JSON.stringify([t.road,t.u,t.label]):'';if(id!==lastJobTarget){lastJobTarget=id;if(id&&(!g.mission||g.mission.phase!=='drive'))navigate(t);}}
  }
  function receive(data){
   const peers=Array.isArray(data?.peers)?data.peers:[];
   online={state:String(data?.state||'offline'),peers:peers.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&[p.x,p.y,p.a,p.v].every(Number.isFinite)&&p.x>=0&&p.x<=E.SIZE&&p.y>=0&&p.y<=E.SIZE&&Number.isInteger(p.vehicle)&&E.R.vehicles[p.vehicle]).slice(0,32),at:performance.now()};
   if(open)renderPeers();
  }
  function nearby(){return !getGame().practicalExamActive&&performance.now()-(online.at||0)<6000?online.peers:[];}
  function heartbeat(t,embedded){if(t-lastPose<1000)return;lastPose=t;const g=getGame();if(g.practicalExamActive)return;if(foot())for(const id of ['category','vehicle']){const n=document.getElementById(id);if(n)n.disabled=true;}if(!embedded)return;const p=foot()?Player.pose(g):g;window.parent.postMessage({type:'trenerki-driving-online-pose',mode:'journey',pose:{world:String(E.WORLD_VERSION)+'-'+E.ROAD_GEOMETRY_REVISION,x:p.x,y:p.y,a:p.a,v:foot()?(p.v||0):g.v,vehicle:g.index,onFoot:foot()}},location.origin);}
  return {changeSeat,seatTarget:()=>Player?.seatTarget(getGame()),helpLabel:assistance.helpLabel,parkedActor:n=>getGame().practicalExamActive?n:assistance.actor(n),open:()=>open,foot,pose:()=>foot()?Player.pose(getGame()):null,restore,tick,receive,nearby,heartbeat,show,refresh};
 }
 root.TrenerkiDrivingLife={create,createAssistance};
})(typeof globalThis!=='undefined'?globalThis:this);
