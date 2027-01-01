/* Drive Academy: player, virtual work and nearby real-player presentation. */
(function(root){
 'use strict';
 // Match the registry's scheduled locations to the existing sidewalk/park
 // paths. Keep the physics IDs, gait, velocity, casualty handling and mirrors
 // intact. No straight-line movement between a job and a house.
 function createNeighbors(roster,calendar){
  const byPath=new Map(),taken=new Set(),unassigned=new Map();
  const schedule=(r,d)=>calendar(r.schedule,r.student,(d.getDay()+6)%7,d.getHours()*3600+d.getMinutes()*60+d.getSeconds());
  function update(g,people){
   const date=new Date(g.worldT*1000),pos=g.playerAvatar?.outside?g.playerAvatar:g;
   if(!Number.isFinite(date.getTime()))return;
   const now=g.worldT;
   for(const [id,t] of unassigned)if(now<t||now-t>6)unassigned.delete(id);
   for(const [id,b] of byPath){
    if(now<b.seen||now-b.seen>6){byPath.delete(id);taken.delete(b.r.id);}
   }
   // A person stays the same while in sight, even across a shift change.
   const nearby=people.filter(p=>p.id!=null&&!p.falling&&!p.riding&&!p.unsteady&&Math.hypot(p.x-pos.x,p.y-pos.y)<=155);
   nearby.sort((a,b)=>Math.hypot(a.x-pos.x,a.y-pos.y)-Math.hypot(b.x-pos.x,b.y-pos.y));
   const hour=date.getHours(),size=roster.cellSize;
   let count=0;
   for(const p of nearby){
    const old=byPath.get(p.id);
    if(old){old.seen=now;continue;}
    if(unassigned.has(p.id)||count++>=40||byPath.size>=48){unassigned.set(p.id,now);continue;}
    const cx=Math.floor(p.x/size),cy=Math.floor(p.y/size);
    let best=null,score=175;
    for(let x=cx-1;x<=cx+1;x++)for(let y=cy-1;y<=cy+1;y++){
     const buckets=roster.cells.get(x+':'+y);if(!buckets)continue;
     for(const away of [0,1])for(const r of buckets[away]){
      if(taken.has(r.id)||r.student&&(hour<7||hour>=20))continue;
      const activity=schedule(r,date);
      if(away!==Number(activity!=='home'&&activity!=='commute_to_place'))continue;
      const endpoint=away?r.place:r.home;
      const distance=Math.hypot(p.x-endpoint.x,p.y-endpoint.y);
      if(distance>170)continue;
      // Travellers suit an actor heading toward their next stop. A player
      // never sees this actor teleport if that destination is far away.
      const dest=activity==='commute_home'?r.home:activity==='commute_to_place'?r.place:null;
      const rank=distance+(dest?(-22-16*Math.cos((p.a||0)-Math.atan2(dest.y-p.y,dest.x-p.x))):0);
      if(rank<score){best=r;score=rank;}
     }
    }
    if(best){taken.add(best.id);byPath.set(p.id,{r:best,seen:now});}
    else unassigned.set(p.id,now);
   }
  }
  function decorate(people){
   if(!byPath.size)return people;
   return people.map(p=>{
    const r=byPath.get(p.id)?.r;
    return r?{...p,residentId:r.id,outfitId:r.id,role:r.look,sex:r.sex,child:r.look==='child',backpack:p.backpack||r.student}:p;
   });
  }
  function closest(g,E){
   const pos=g.playerAvatar;
   if(!pos?.outside||!byPath.size||g.pursuit||g.practicalExamActive||E.accidentActive?.(g)||E.policeHold?.(g))return null;
   let best=null,gap=3.35;
   for(const p of E.walkersNear({...g,x:pos.x,y:pos.y},5)){
    const r=byPath.get(p.id)?.r,d=Math.hypot(pos.x-p.x,pos.y-p.y);
    if(!r||p.falling||d>gap||E.propertySegmentClear?.(pos,p,null,.18,false)===false)continue;
    const bodies=E.pedestrianSceneBodies?.(g,pos.x,pos.y,8)||[];
    if(bodies.some(b=>[.25,.5,.75].some(t=>E.pedestrianClearance({x:pos.x+t*(p.x-pos.x),y:pos.y+t*(p.y-pos.y)},b)<.18)))continue;
    best={r,activity:schedule(r,new Date(g.worldT*1000))};gap=d;
   }
   return best;
  }
  return {update,decorate,closest,reset(){byPath.clear();taken.clear();unassigned.clear();}};
 }
 // Each simulated day offers a local call for help. Reuse a real parked
 // vehicle, never spawn an obstacle or alter the shared vehicle template.
 function createAssistance(E){
  const calls=[
   ['Rozładowany akumulator','Rozrusznik ledwo kręci. Masz czym zmierzyć napięcie?','Pożycz miernik kierowcy','Kierowca sprawdził akumulator i zamówił wymianę. Oddał Ci miernik.','Miernik napięcia'],
   ['Przebita opona','Mam zapas i podnośnik, ale nie mam czym odkręcić śrub. Pomożesz?','Podaj klucz do kół','Kierowca założył zapas i zwrócił klucz. Dziękuje za pomoc.','Klucz do kół'],
   ['Awaria chłodzenia','Spod maski idzie para. Nie dojadę do warsztatu. Masz kontakt z dyspozytorem?','Zgłoś lawetę przez radio','Dyspozytor przyjął zgłoszenie. Kierowca czeka na parkingu.','Radiotelefon']
  ];
  let current=null,delay=0,inspection=null;
  const dayOf=g=>Math.floor((g.worldT||0)/86400);
  function restore(g,data){
   current=null;delay=0;inspection=null;
   const day=data?.assistedDay;
   if(Number.isSafeInteger(day)&&day>=0&&day<=dayOf(g))g.assistedDay=day;
   else delete g.assistedDay;
   const task=data?.streetAid;delete g.streetAid;
   if(task&&task.day===dayOf(g)&&task.day!==g.assistedDay&&['fetch','return'].includes(task.stage)&&typeof task.id==='string'){
    const car=E.parkedCars?.find(n=>n.id===task.id);
    if(car&&Math.hypot(car.x-g.x,car.y-g.y)<=210&&Number.isFinite(task.x)&&Number.isFinite(task.y)&&Math.hypot(task.x-car.x,task.y-car.y)<=4.5)
     g.streetAid={id:car.id,day:task.day,stage:task.stage,x:task.x,y:task.y};
   }
  }
  function blocked(g){
   return g.done||g.pursuit||g.tow||g.practiceExam||g.practicalExam||g.practicalExamActive||g.fuelQuiz||g.roadQuiz||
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
   if(g.streetAid&&(!g.playerAvatar?.outside||g.streetAid.day!==dayOf(g)))delete g.streetAid;
   if(blocked(g)||!E.parkedNear||!Number.isFinite(g.worldT)||Math.abs(g.v)>6){current=null;delay=0;inspection=null;return null;}
   delay-=dt;
   if(delay>0&&!force)return current;
   delay=.5;
   const pos=g.playerAvatar?.outside?g.playerAvatar:g,day=dayOf(g),task=g.streetAid,centre=task||pos;
   let found=null,selectedCar=null,selectedSeed=0;
   for(const car of E.parkedNear(centre.x,centre.y,task?6:32,g)){
    if(task&&task.id!==car.id)continue;
    if(!Number.isInteger(car.site)||car.crashed||car.damage?.severity>0||E.recoveryControls?.(g,car.id))continue;
    const d=Math.hypot(car.x-pos.x,car.y-pos.y);
    if(d>(task?410:32)||!Number.isFinite(d))continue;
    let seed=day;
    for(const c of String(car.id))seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
    if(seed%4!==0)continue;
    if(inspection&&(inspection.day!==day||inspection.id!==car.id))continue;
    if(found&&d>=found.distance)continue;
    const near=!!g.playerAvatar?.outside&&d<=4.5&&E.propertySegmentClear?.(pos,car,null,.1,false)!==false;
    found={id:car.id,day,distance:d,near,place:E.urbanSites?.[car.site]?.label||'Parking',call:calls[(seed>>>2)%calls.length]};
    selectedCar=car;selectedSeed=seed;
   }
   if(found&&!task&&(selectedSeed%8===0||inspection)){
    const same=current?.id===found.id&&current.day===day;
    // Check geometry only on arrival or an explicit panel action, never per rendered frame.
    const points=inspection?.points||(same&&!force?current.check?.points:inspectionPoints(g,selectedCar));
    if(points){
     const stage=inspection?.stage||0,target=points[Math.min(stage,1)],distance=Math.hypot(pos.x-target.x,pos.y-target.y);
     found.check={stage,points,distance,near:!!g.playerAvatar?.outside&&distance<=1.15&&E.propertySegmentClear?.(pos,target,null,.34,false)!==false};
    }
   }
   if(!found){inspection=null;delete g.streetAid;}
   if(found&&!found.check&&E.vehicle){
    const fetching=task?.stage==='fetch',vehicle=E.vehicle(g.index),point=fetching?(E.playerBodies?.(g)?.[0]||g):task||selectedCar;
    const distance=Math.hypot(pos.x-point.x,pos.y-point.y);
    const close=fetching?distance<=Math.max(2.8,(point.length||vehicle.length)*.55)&&E.propertySegmentClear?.(pos,point,null,.1,false)!==false:
     found.near&&(!task||distance<2.2&&E.propertySegmentClear?.(pos,point,null,.1,false)!==false);
    found.equipment={stage:task?.stage||'offer',x:point.x,y:point.y,distance,close,item:found.call[4]};
   }
   current=found;return found;
  }
  function assist(g,shown){
   const now=scan(g,0,true);
   if(!now?.near||now.check||now.id!==shown?.id||now.day!==shown.day)return null;
   if(now.equipment&&(now.equipment.stage!=='return'||!now.equipment.close||shown.equipment?.stage!=='return'))return null;
   g.assistedDay=now.day;current=null;delete g.streetAid;
   return now.call[3];
  }
  function service(g,shown,action){
   const event=scan(g,0,true),q=event?.equipment;
   if(!q||!g.playerAvatar?.outside||event.id!==shown?.id||event.day!==shown.day||shown.equipment?.stage!==q.stage)return null;
   if(action==='cancel'&&g.streetAid){delete g.streetAid;current=null;return 'Zakończono pomoc. Sprzęt został u Ciebie.';}
   if(!q.close)return null;
   if(q.stage==='offer'&&action==='accept'){
    g.streetAid={id:event.id,day:event.day,stage:'fetch',x:g.playerAvatar.x,y:g.playerAvatar.y};current=null;
    return 'Podejdź do swojego pojazdu i wybierz sprzęt. Strzałka wskaże drogę.';
   }
   if(q.stage==='fetch'&&calls.some(c=>c[4]===action)){
    if(action!==q.item)return 'Ten przedmiot nie rozwiąże problemu. Przeczytaj prośbę kierowcy i wybierz ponownie.';
    g.streetAid.stage='return';current=null;
    return 'Masz sprzęt. Wróć pieszo do kierowcy na parkingu.';
   }
   return q.stage==='return'&&action==='deliver'?assist(g,event):null;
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
   if(current?.equipment?.stage==='fetch')return current.equipment.close?'SPRZĘT':'PO SPRZĘT';
   if(current?.equipment?.stage==='return')return current.equipment.close?'POMÓŻ':'WRÓĆ';
   if(current?.check&&current.distance<20){const q=current.check;return q.near?'ŚWIATŁA':(q.stage===0?'PRZÓD ': 'TYŁ ')+Math.ceil(q.distance)+' m';}
   return current?.near?'POMÓŻ':current?.distance<20?'SOS '+Math.ceil(current.distance)+' m':'';
  }
  function helpTarget(){
   const q=current?.equipment;
   if(!q||q.stage==='offer')return null;
   return {x:q.x,y:q.y,label:(q.stage==='fetch'?'SPRZĘT':'KIEROWCA')+' · '+Math.ceil(q.distance)+' m'};
  }
  return {restore,scan,assist,inspect,service,helpLabel,helpTarget,items:calls.map(c=>c[4]),actor:n=>current&&current.id===n.id?{...n,hazardLights:true}:n};
 }
 function create(o){
  const {E,getGame,save,pause,status,navigate}=o;
  const Player=root.TrenerkiDrivingPlayer?.create(E);
  const Careers=root.drivingCareers;
  const assistance=createAssistance(E);let seenCall=null,neighbors=null,conversation=null;
  let registry=null,registryPending=false,registryRetryAt=0,open=false,online={state:'offline',peers:[]},lastPose=-Infinity,lastJobTarget='',repairQuote=null,lastWalkNotice='';
  const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const style=el('style');style.textContent='#drive-life[hidden]{display:none}#drive-life{position:fixed;inset:0;z-index:35;background:#101d2aee;display:flex;align-items:center;justify-content:center;padding:12px}#drive-life>div{width:min(100%,620px);max-height:100%;overflow:auto;background:#182f40;color:#f3ead9;border:1px solid #bda272;border-radius:10px;padding:16px}#drive-life button{min-height:42px;margin:4px;padding:7px 12px}#drive-life h2{margin:0 0 8px}#drive-life p{line-height:1.45}#drive-life-jobs{display:grid;gap:6px}#drive-life-jobs button{display:block;width:100%;text-align:left;margin:0}#drive-life-online{font-size:12px;color:#bddee5}#drive-life-result{color:#ffe0a1}#drive-life-balance{font-weight:bold}';document.head.append(style);
  const panel=el('section');panel.id='drive-life';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','drive-life-title');
  const box=el('div'),title=el('h2','Postać, świat i praca');title.id='drive-life-title';box.append(title);
  const close=el('button','Wróć do gry ×');close.id='drive-life-close';box.append(close);
  const result=el('p');result.id='drive-life-result';result.setAttribute('role','status');box.append(result);
  const callBox=el('div');callBox.id='drive-life-assistance';box.append(callBox);
  const chat=el('div');chat.id='drive-life-chat';box.append(chat);
  function updateResidents(){
   const g=getGame();if(!neighbors||!E.walkersNear||g.practicalExamActive)return;
   const pos=foot()?g.playerAvatar:g;
   neighbors.update(g,E.walkersNear(foot()?{...g,x:pos.x,y:pos.y}:g,160));
   conversation=neighbors.closest(g,E);
  }
  function renderChat(){
   const g=getGame();chat.replaceChildren();chat.hidden=!foot()||!neighbors;
   if(chat.hidden)return;
   const person=neighbors.closest(g,E);conversation=person;
   if(!person){chat.append(el('p','Podejdź do przechodnia i wybierz ROZMOWA.'));return;}
   const {r,activity}=person;
   const clock=s=>String(Math.floor(s/3600)).padStart(2,'0')+':'+String(Math.floor(s%3600/60)).padStart(2,'0');
   const label=r.student?'szkoły':'pracy',place=r.place?.label;
   const hello=g.lastConversation===r.id?'Znowu się spotykamy!':'Dzień dobry!';
   const reply={commute_to_place:'Idę do '+label+'. Zaczynam o '+clock(r.schedule.activity_start_seconds)+'.',
    commute_home:'Wracam do domu. Na dziś koniec '+(r.student?'lekcji.':'pracy.'),
    work:'Mam chwilę przerwy. Kończę zmianę o '+clock(r.schedule.activity_end_seconds)+'.',
    school:'Mam przerwę między lekcjami.',home:'Mieszkam tu niedaleko. Jestem na spacerze.'}[activity];
   const name=el('h3',r.name),answer=el('p',hello),ask=el('button','Dokąd idziesz?'),where=el('button','Znasz okolicę?');
   ask.id='drive-life-ask';where.id='drive-life-directions';chat.append(name,answer,ask,where);
   function respond(body){
    if(g!==getGame()||!open)return;
    g.lastConversation=r.id;answer.textContent=body;save();
   }
   ask.onclick=()=>respond(reply+(place?' '+(r.student?'Szkoła':'Miejsce pracy')+' · '+place:''));
   where.onclick=()=>{
    const local=[r.street,r.town].filter(Boolean).join(', ');
    const st=E.stations?.reduce((a,b)=>!a||Math.hypot(b.x-g.x,b.y-g.y)<Math.hypot(a.x-g.x,a.y-g.y)?b:a,null);
    respond((local?'Znam tę okolicę. Moja ulica to '+local+'. ':'')+(st?'Najbliższa stacja CPN jest '+Math.max(10,Math.round(Math.hypot(st.x-g.x,st.y-g.y)/10)*10)+' m stąd w linii prostej.':'Mieszkam w tej okolicy.'));
    if(!st||g.career?.active||g.mission?.phase==='drive'||!navigate)return;
    where.disabled=true;
    const go=el('button','Zaznacz CPN na mapie');go.id='drive-life-chat-cpn';chat.append(go);
    go.onclick=()=>{
     if(g!==getGame()||!open||g.career?.active||g.mission?.phase==='drive')return;
     const target=E.gpsTarget(st.x,st.y,g.index,st.n);
     if(!target||navigate(target)===false){tell('Brak trasy do tej stacji dla wybranego pojazdu.');return;}
     closePanel();
    };
   };
  }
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
   callBox.append(el('h3',event.call[0]+' · '+event.place),el('p','„'+event.call[1]+'”'));
   if(event.equipment){
    const q=event.equipment;
    function option(id,label,action){
     const b=el('button',label);b.id='drive-aid-'+id;callBox.append(b);
     b.onclick=()=>{
      if(!open||g!==getGame())return;
      const reply=assistance.service(g,event,action);
      tell(reply||'Podejdź bliżej i sprawdź, czy kierowca nadal czeka na pomoc.');
      if(reply){status(reply);save();}
      renderCall();
     };
    }
    if(q.stage==='offer'){
     if(q.close)option('accept','Pomogę. Przyniosę sprzęt','accept');
     else callBox.append(el('p',(foot()?'Podejdź':'Zaparkuj i podejdź pieszo')+' do auta na awaryjnych · '+Math.ceil(event.distance)+' m.'));
    }else{
     if(q.stage==='fetch'){
      if(q.close){
       callBox.append(el('p','Co zabierasz z pojazdu?'));
       assistance.items.forEach((item,i)=>option('tool-'+i,item,item));
      }else callBox.append(el('p','Wróć pieszo po sprzęt do swojego pojazdu · '+Math.ceil(q.distance)+' m.'));
     }else{
      callBox.append(el('p','Masz przy sobie · '+q.item));
      if(q.close)option('deliver',event.call[2],'deliver');
      else callBox.append(el('p','Wróć do miejsca rozmowy z kierowcą · '+Math.ceil(q.distance)+' m.'));
     }
     callBox.append(el('p','Wsiadanie do pojazdu przerwie pomoc.'));
     option('cancel','Przerwij pomoc','cancel');
    }
    return;
   }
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
  const wardrobe=el('button','Zmień ubranie');wardrobe.id='drive-life-wardrobe';box.append(wardrobe);
  wardrobe.onclick=()=>{if(open&&foot()&&o.wardrobe){closePanel();o.wardrobe();}};
  const brake=el('button','Zaciągnij hamulec postojowy');brake.id='drive-life-brake';box.append(brake);brake.onclick=()=>{const g=getGame();if(Math.abs(g.v)>.05){tell('Najpierw zatrzymaj pojazd.');return;}g.handbrake=true;tell('Hamulec postojowy włączony.');save();};
  const hint=el('p','Wysiądź lub wsiądź klawiszem E. Drążkiem wybierasz kierunek i tempo. Przesuń go do krawędzi, żeby biec, lub przytrzymaj „Biegnij”. Na komputerze chodź klawiszami WASD albo strzałkami, a z Shiftem biegnij. Przeciągnij palcem lub myszą po widoku ulicy, aby obrócić kamerę. Na komputerze spacja obraca postać w stronę pojazdu. Zielone punkty na minimapie oznaczają zaparkowane pojazdy. Podejdź do drzwi dowolnego auta. WSIĄDŹ pozwala odjechać z parkingu. UKRADNIJ przejmuje auto z kierowcą i uruchamia pościg policji. Zatrzymaj się do kontroli lub zgub radiowóz.');box.append(hint);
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
    const finish=(counts,roster)=>{
     if(settled)return;settled=true;registryPending=false;
     if(timer!==null)clearTimeout(timer);worker?.terminate();if(url)URL.revokeObjectURL(url);
     if(counts&&Number.isSafeInteger(counts.units)&&counts.units>=0&&Number.isSafeInteger(counts.residents)&&counts.residents>=0){
      registry=counts;renderRegistry();
      if(roster?.cells instanceof Map&&root.TrenerkiDrivingResidents?.activity){
       neighbors=createNeighbors(roster,root.TrenerkiDrivingResidents.activity);
       updateResidents();if(open)renderChat();
      }
     }else{registryRetryAt=performance.now()+30000;world.textContent='Rejestr mieszkańców jest chwilowo niedostępny. Otwórz panel ponownie później.';}
    };
    try{
     const source=[...document.scripts].find(s=>/\/driving-residents(?:\.[a-f0-9]{12})?\.js(?:\?|$)/.test(s.src))?.src;
     if(!source||typeof Worker!=='function')throw Error('worker unavailable');
     url=URL.createObjectURL(new Blob(['importScripts('+JSON.stringify(source)+');onmessage=e=>{try{const r=TrenerkiDrivingResidents.create(e.data);postMessage({counts:r.metadata.counts,roster:TrenerkiDrivingResidents.streetRoster(r)});}catch{postMessage({error:true});}}'],{type:'text/javascript'}));
     worker=new Worker(url);
     worker.onmessage=e=>finish(e.data?.counts||null,e.data?.roster);
     worker.onerror=()=>finish(null);
     timer=setTimeout(()=>finish(null),30000);
     // Do not clone the city's road network, thousands of signs, etc.
     const rows=E.worldRegistry();
     worker.postMessage(Array.isArray(rows)?rows.filter(r=>['parcel','building','church','cemetery','fuel_station','school_bus'].includes(r.kind)||r.kind.endsWith('_vehicle')):rows);
    }catch{finish(null);}
   },0);
  }
  function show(){if(getGame().practicalExamActive)return;pause();o.hideSettings?.();open=true;panel.hidden=false;result.textContent='';repairQuote=null;repair.textContent='Warsztat · sprawdź naprawę';refresh();close.focus();}
  function refresh(){
   const g=getGame(),cat=E.vehicle(g.index).cat;
   wardrobe.hidden=!foot()||!o.wardrobe;
   const target=foot()&&Player.seatTarget(getGame());
   walk.textContent=foot()?(target?(target.theft?'Ukradnij · ':'Wsiądź · ')+E.vehicle(target.index).label:'Wsiądź do swojego pojazdu'):'Wysiądź z pojazdu';walk.disabled=!Player;
   const licensed=E.hasDrivingLicence?.(g,cat)===true;
   licence.textContent=g.kidsMode?'Mały odkrywca · wybierz przygodę lub wycieczkę':g.freeDrive?'Swobodna jazda · praca bez egzaminu gry':'Wirtualne prawo jazdy · kat. '+cat+': '+(licensed?'zdane':'nauka / wymagany egzamin w grze');
   balance.textContent='Tryby · '+Math.round(g.career?.balance||0)+' TR · osobno od punktów treningowych i nagród za kursy.';
   jobs.replaceChildren();
   if(o.shifts){
    const menu=el('button',g.career?.active?.role==='shift'?'Wróć do zlecenia · '+g.career.active.title:g.kidsMode?'Przygody · Wycieczki · Skrytki':'Fabuła · Autobus · Pizza · Skrytki');
    menu.id='drive-city-open';menu.onclick=()=>{closePanel();o.shifts();};jobs.append(menu);
   }
   if(!g.kidsMode&&Careers&&g.career?.active?.role!=='shift'){
    if(g.career?.active){
     const active=g.career.active,summary=el('p',active.title||active.label||'Aktywne zlecenie');jobs.append(summary);
     const target=Careers.target(E,g);if(target)jobs.append(el('p','Cel: '+(target.label||'punkt na mapie')));
     const gps=el('button','Prowadź do celu');gps.id='drive-life-job-gps';gps.onclick=()=>{const t=Careers.target(E,g);if(t){if(E.pauseMission?.(g))save();navigate(t);closePanel();}};jobs.append(gps);
     const phase=active.phase==='pickup'?'Odbiór':active.phase==='delivery'?'Dostawa':'Dostawa gotowa do rozliczenia';
     jobs.append(el('p',phase+' · '+active.pay+' TR. U celu zatrzymaj pojazd i zaciągnij hamulec postojowy na 2 sekundy.'));
     function finishJob(cancel){
      if(getGame()!==g||g.career?.active?.instance!==active.instance)return;
      const r=cancel?Careers.cancel(E,g):Careers.settle(E,g);
      if(r.ok){lastJobTarget='';o.clearRoute?.(target);}
      tell(!r.ok?r:cancel?'Anulowano zlecenie. Saldo bez zmian.':'Rozliczono zlecenie. Zarobek: '+r.receipt.amount+' TR.');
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
     if(!offers.length)jobs.append(el('p',foot()?'Wsiądź do pojazdu, aby wybrać zlecenie.':licensed||g.freeDrive?'W tym miejscu nie ma dostępnych zleceń.':'Zdaj egzamin w grze dla wybranej kategorii, aby przyjmować zlecenia.'));
     for(const offer of offers.slice(0,6)){
      const b=el('button',(offer.title||offer.label||'Zlecenie')+(offer.pickup?.label?' · Odbiór: '+offer.pickup.label:'')+' · '+(offer.pay??offer.reward??offer.wage??0)+' TR');b.dataset.offer=String(offer.id);
      b.onclick=()=>{const r=Careers.accept(E,g,offer.id);tell(r);if(r?.ok){const t=Careers.target(E,g);if(t)navigate(t);}save();refresh();};jobs.append(b);
     }
    }
   }
   if(!g.kidsMode)o.businesses?.(jobs,g,refresh);
   renderCall();renderChat();renderPeers();renderRegistry();loadRegistry();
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
   if(!foot())delete getGame().streetAid;
   else loadRegistry();
   pause();
   for(const id of ['category','vehicle']){const n=document.getElementById(id);if(n)n.disabled=foot();}
   o.resetCamera?.();closePanel();
   if(r.code==='switched'||r.code==='stolen'){
    seenCall=null;assistance.scan(getGame(),0,true);
    o.transferred?.(r.code,r.speed);
   }
   const message=foot()?(root.matchMedia?.('(pointer:fine) and (hover:hover)').matches?'WASD · Shift do biegu · przeciągnij myszą, aby się rozejrzeć':'Drążek do krawędzi, aby biec. Przeciągnij po ulicy, aby się rozejrzeć.'):r.reason;
   status(message);o.notice?.(message);
   return r;
  }
  walk.onclick=changeSeat;
  repair.onclick=()=>{if(!Careers)return;const g=getGame(),quote=Careers.quoteRepair(E,g);if(!quote?.ok){repairQuote=null;repair.textContent='Warsztat · sprawdź naprawę';tell(quote);return;}if(!repairQuote||quote.id!==repairQuote.id){repairQuote=quote;repair.textContent='Napraw ten pojazd · '+quote.amount+' TR';tell('Wycena naprawy: '+quote.amount+' TR z pieniędzy w grze.');return;}tell(Careers.repair(E,g,quote.id));repairQuote=null;repair.textContent='Warsztat · sprawdź naprawę';save();refresh();};
  function restore(data){
   const g=getGame();assistance.restore(g,data);seenCall=null;Player?.restore(g,data?.playerAvatar);Careers?.restore(E,g,data?.career);lastJobTarget='';
   neighbors?.reset();conversation=null;
   if(typeof data?.lastConversation==='string'&&/^resident:[\w:-]{1,128}$/.test(data.lastConversation))g.lastConversation=data.lastConversation;
   else delete g.lastConversation;
  }
  function tick(dt,keys={}){
   const g=getGame();
   const event=assistance.scan(g,dt);
   if(g.practicalExamActive)return;
   if(event&&foot()&&g.streetAid){
    const key=event.id+'-'+event.equipment.stage+'-'+event.equipment.close;
    if(key!==seenCall){seenCall=key;status(event.equipment.stage==='fetch'?(event.equipment.close?'Wybierz SPRZĘT przy swoim pojeździe.':'Idź do swojego pojazdu po sprzęt.'):(event.equipment.close?'Wybierz POMÓŻ, żeby przekazać sprzęt.':'Wróć do kierowcy ze sprzętem.'));}
   }else if(event&&foot()&&event.distance<=20){
    const key=event.id+(event.check?'-light-'+event.check.stage+(event.check.near?'-near':'-far'):(event.near?'-near':'-far'));
    if(key!==seenCall){seenCall=key;status(event.check?'Nocna kontrola świateł. '+(event.check.near?'Wybierz ŚWIATŁA.':'Podejdź do wskazanej części auta.'):event.near?'Kierowca prosi o pomoc. Wybierz POMÓŻ.':'Auto na światłach awaryjnych. Podejdź, żeby pomóc.');}
   }else seenCall=null;
   if(foot()){Player.step(g,keys,dt);const note=Player.notice?.(g)||'';if(note&&note!==lastWalkNotice)status(note);lastWalkNotice=note;}
   o.onShiftTick?.(dt);
   if(Careers&&g.career?.active?.role!=="shift"){const r=Careers.tick(E,g,dt);if(r?.changed){status(r.ready?'Dostawa gotowa. Rozlicz zlecenie w menu Postać, świat i praca.':'Odbiór potwierdzony. Jedź do odbiorcy.');save();if(open)refresh();}const t=Careers.target(E,g),id=t?JSON.stringify([t.road,t.u,t.label]):'';if(id!==lastJobTarget){lastJobTarget=id;if(id&&(!g.mission||g.mission.paused||g.mission.phase!=='drive'))navigate(t);}}
  }
  // Nearby sessions report positions only every two seconds. Interpolate
  // successive observations locally, never feed delayed network poses into
  // the physical traffic, scoring, save or rescue systems.
  function receive(data){
   const peers=Array.isArray(data?.peers)?data.peers:[],at=performance.now();
   const previous=new Map(nearby().map(p=>[p.id,p]));
   const duration=Math.max(250,Math.min(2500,at-(online.at??at)));
   online={state:String(data?.state||'offline'),peers:peers.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&[p.x,p.y,p.a,p.v].every(Number.isFinite)&&p.x>=0&&p.x<=E.SIZE&&p.y>=0&&p.y<=E.SIZE&&Number.isInteger(p.vehicle)&&E.R.vehicles[p.vehicle]).slice(0,32),at,duration,previous};
   if(open)renderPeers();
  }
  function nearby(){
   const age=performance.now()-online.at;
   if(getGame().practicalExamActive||!online.peers.length||age>=6000)return [];
   const t=Math.min(1,Math.max(0,age/online.duration)),opacity=Math.max(0,Math.min(1,(3500-age)/1000));
   return online.peers.map(p=>{
    const q=online.previous.get(p.id);
    if(!q||q.onFoot!==p.onFoot||q.vehicle!==p.vehicle||
       Math.hypot(q.x-p.x,q.y-p.y)>(p.onFoot?8:65)*online.duration/1000+3)return {...p,opacity};
    const turn=Math.atan2(Math.sin(p.a-q.a),Math.cos(p.a-q.a));
    return {...p,x:q.x+(p.x-q.x)*t,y:q.y+(p.y-q.y)*t,a:q.a+turn*t,opacity};
   });
  }
  function heartbeat(t,embedded){
   if(t-lastPose<1000)return;lastPose=t;const g=getGame();if(g.practicalExamActive)return;
   if(!registry&&!registryPending&&!g.v&&(g.roadQuiz||foot()))loadRegistry();
   if(neighbors)updateResidents();
   if(foot())for(const id of ['category','vehicle']){const n=document.getElementById(id);if(n)n.disabled=true;}
   if(!embedded)return;const p=foot()?Player.pose(g):g;window.parent.postMessage({type:'trenerki-driving-online-pose',mode:'journey',pose:{world:String(E.WORLD_VERSION)+'-'+E.ROAD_GEOMETRY_REVISION,x:p.x,y:p.y,a:p.a,v:foot()?(p.v||0):g.v,vehicle:g.index,onFoot:foot()}},location.origin);
  }
  function residents(people){return !getGame().practicalExamActive&&neighbors?neighbors.decorate(people):people;}
  const helpLabel=()=>assistance.helpLabel()||(foot()&&conversation?'ROZMOWA':'');
  return {changeSeat,seatTarget:()=>Player?.seatTarget(getGame()),helpLabel,helpTarget:()=>foot()?assistance.helpTarget():null,parkedActor:n=>getGame().practicalExamActive?n:assistance.actor(n),open:()=>open,foot,pose:()=>foot()?Player.pose(getGame()):null,restore,tick,receive,nearby,heartbeat,show,refresh,residents};
 }
 root.TrenerkiDrivingLife={create,createAssistance,createNeighbors};
})(typeof globalThis!=='undefined'?globalThis:this);
