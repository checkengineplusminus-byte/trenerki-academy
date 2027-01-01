/* Driving Academy: local virtual jobs and workshop accounting. No reward-wallet writes. */
var drivingCareers=(function(){
 "use strict";
 const VERSION=1,HISTORY=48,MAX_BALANCE=10000000,MAX_TIME=1e12;
 const finite=(n,lo=0,hi=MAX_TIME)=>Number.isFinite(n)&&n>=lo&&n<=hi;
 const copy=x=>JSON.parse(JSON.stringify(x));
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const now=g=>finite(g.worldT)?g.worldT:finite(g.t)?g.t:0;
 const label=s=>String(s??"").slice(0,180);
 const failed=reason=>({ok:false,reason});
 function vehicleId(E,g){const v=E.vehicle(g.index);return "player:"+(v.model?"model:"+v.model:"training:"+v.cat+":"+g.index);}
 function initial(){return {version:VERSION,balance:0,sequence:0,active:null,history:[],vehicles:{}};}
 function state(g){if(!g.career||g.career.version!==VERSION)g.career=initial();return g.career;}
 // Paid exactly once when a save first enters the city economy.
 function welcome(g){
  const c=state(g);
  if(c.startGranted)return false;
  c.startGranted=true;c.balance=Math.min(MAX_BALANCE,c.balance+1000);
  record(c,{type:"start",amount:1000,id:"welcome",title:"Na dobry początek",vehicleId:vehicleIdForSave(g),at:now(g)});
  return true;
 }
 function vehicleIdForSave(g){return "player:"+g.index;}
 function canWork(E,g){return g.freeDrive===true||typeof E.hasDrivingLicence==="function"&&E.hasDrivingLicence(g,E.vehicle(g.index).cat)===true;}
 function available(E,g){
  if(g.kidsMode)return "Wybierz przygodę lub wycieczkę dla dzieci.";
  if(g.pursuit)return "Zakończ pościg przed pracą.";
  if(g.streetCar)return "Do pracy wróć do pojazdu z garażu.";
  if(!canWork(E,g))return "Najpierw zdaj egzamin gry w kategorii "+E.vehicle(g.index).cat+".";
  if(g.done||g.practiceExam||g.practicalExam||g.practicalExamActive||E.accidentActive?.(g)||E.policeHold?.(g))return "Zakończ bieżące zdarzenie przed pracą.";
  if(g.playerAvatar?.outside===true||g.player?.mode==="walking"||g.avatar?.mode==="walking")return "Wróć do pojazdu.";
  return "";
 }
 function role(E,g){
  const c=E.vehicle(g.index).cat;
  if(/^D/.test(c))return {id:"passengers",name:"Kierowca autobusu",cargo:"Przewóz pasażerów",kinds:["school","clinic","store","mall"]};
  if(/^C/.test(c))return {id:"freight",name:"Kierowca dostaw",cargo:"Dostawa towaru",kinds:["warehouse","store","mall","fuel","market"]};
  if(c==="T")return {id:"farm",name:"Transport gospodarczy",cargo:"Dostawa gospodarcza",kinds:["store","warehouse","market"]};
  return {id:"courier",name:"Kurier",cargo:"Przesyłka",kinds:["store","mall","school","clinic","market"]};
 }
 const isSite=s=>Number.isInteger(s.id)&&!s.scenery&&!s.home&&!['home','housing','estate','cemetery','church','maneuver','playground','salvage','dealer'].includes(s.kind);
 function targetFor(E,index,id){const t=E.gpsSiteTarget(id,index);return t&&Number.isInteger(t.road)&&finite(t.u)?{road:t.road,u:t.u,x:t.x,y:t.y,label:label(t.label),site:id}:null;}
 function jobId(pickup,delivery,index){return "job:"+index+":"+pickup+":"+delivery;}
 function offers(E,g,limit=4){
  if(available(E,g)||state(g).active)return [];
  const loc=E.locate(g.x,g.y,g.a);if(!loc)return [];
  const spec=role(E,g),index=g.index,near=E.urbanSites.filter(isSite).map(s=>({s,d:Math.hypot(s.targetX-g.x,s.targetY-g.y)})).sort((a,b)=>a.d-b.d||a.s.id-b.s.id);
  const preferred=near.filter(x=>spec.kinds.includes(x.s.kind)),sites=(preferred.length>=3?preferred:near).slice(0,12),out=[];
  // Route generation runs when opening the job list, never on every frame.
  for(const {s:from} of sites.slice(0,4)){
   const pickup=targetFor(E,index,from.id);if(!pickup)continue;
   const approach=E.gpsPlan(loc,pickup,index,20000);if(!approach)continue;
   const road=E.roads[pickup.road];
   for(const {s:to} of sites){
    if(to.id===from.id||Math.hypot(to.targetX-from.targetX,to.targetY-from.targetY)<150)continue;
    const delivery=targetFor(E,index,to.id);if(!delivery)continue;
    const fromLoc={r:road,u:pickup.u,dir:approach.legs?.at(-1)?.dir||1};
    const route=E.gpsPlan(fromLoc,delivery,index,30000);
    if(!route||route.meters<150)continue;
    out.push({id:jobId(from.id,to.id,index),index,category:E.vehicle(index).cat,role:spec.id,title:spec.cargo+" · "+label(to.label),pickup,delivery,meters:Math.round(route.meters),approachMeters:Math.round(approach.meters),pay:Math.min(1000,30+Math.round(route.meters*.012)),vehicleId:vehicleId(E,g)});
    break;
   }
   if(out.length>=clamp(Math.floor(limit)||4,1,4))break;
  }
  return out;
 }
 // Retrofit deliveries use the actual businesses and stops on the player's
 // map. Changes to stock and project progress belong to the journey ledger.
 const builders=[
  ["Dom-Bud","Remont mieszkań","estate",["Zawory grzejnikowe","Klamki i zamki","Numery lokali"]],
  ["Drogomost","Baza drogowa","centre",["Lampy ostrzegawcze","Osprzęt znaków","Kasety z odblaskami"]],
  ["Kłos","Piekarnia przy targu","market",["Termostaty pieca","Filtry wentylacji","Wagi sklepowe"]],
  ["Instal-Med","Modernizacja przychodni","clinic",["Zawory do umywalek","Uchwyty do poręczy","Tabliczki gabinetów"]],
  ["Witryna","Przebudowa sklepu","retail",["Rolki do drzwi","Okucia gablot","Oświetlenie witryny"]]
 ];
 function projects(g){
  const s=state(g);
  if(!s.works)s.works=builders.map(()=>({site:null,stage:0}));
  return builders.map(([company,title,kind,loads],i)=>{
   const w=s.works[i];
   return {i,company,title,kind,site:w.site,stage:w.stage,total:loads.length,cargo:loads[w.stage]||null};
  });
 }
 function dispatchConstruction(E,g,i){
  if(!Number.isInteger(i)||!builders[i])return failed("Brak takiej inwestycji.");
  const s=state(g),p=projects(g)[i],why=available(E,g);
  if(why)return failed(why);
  if(s.active)return failed("Najpierw zakończ bieżące zlecenie.");
  if(Math.abs(g.v)>.15)return failed("Zatrzymaj pojazd przed przyjęciem dostawy.");
  if(!p.cargo)return failed("Wszystkie partie na tej budowie zostały odebrane.");
  const v=E.vehicle(g.index),index=g.index;
  if(!["motorcar","hgv","agricultural"].includes(v.type))return failed("Wybierz samochód osobowy, ciężarówkę lub ciągnik z garażu.");
  const loc=E.locate(g.x,g.y,g.a);if(!loc)return failed("Wróć na drogę i zatrzymaj pojazd.");
  const byDistance=(a,b)=>Math.hypot(a.targetX-g.x,a.targetY-g.y)-Math.hypot(b.targetX-g.x,b.targetY-g.y);
  const sites=E.urbanSites.filter(n=>n.kind===p.kind&&(p.site==null||p.site===n.id)).sort(byDistance);
  const stock=E.urbanSites.filter(n=>n.kind==="warehouse").sort(byDistance);
  for(const depot of stock){
   const pickup=targetFor(E,index,depot.id);if(!pickup)continue;
   const approach=E.gpsPlan(loc,pickup,index,60000);if(!approach)continue;
   const from={r:E.roads[pickup.road],u:pickup.u,dir:approach.legs.at(-1)?.dir||1};
   for(const site of sites.slice(0,4)){
    const delivery=targetFor(E,index,site.id);if(!delivery)continue;
    const road=E.gpsPlan(from,delivery,index,60000);if(!road||road.meters<150||road.meters>60000)continue;
    const meters=Math.round(road.meters),pay=Math.min(1000,65+Math.round(meters*.013)+p.stage*18);
    s.sequence++;
    const title=p.company+" · "+p.cargo+" · "+(p.stage+1)+"/"+p.total;
    s.active={id:jobId(depot.id,site.id,index),instance:"work:"+s.sequence,index,vehicleId:vehicleId(E,g),
      category:v.cat,phase:"pickup",role:"builder",project:i,lot:p.stage,title,pickup,delivery,meters,pay,
      acceptedAt:now(g),loadedAt:null,distance:0,dwell:0,last:{x:g.x,y:g.y,dist:g.dist,time:now(g)}};
    return {ok:true,job:copy(s.active)};
   }
  }
  return failed("Nie ma połączonej trasy do hurtowni i na budowę dla tego pojazdu. Spróbuj bliżej miasta.");
 }
 function validLoad(E,g,j){
  const p=Number.isInteger(j.project)&&projects(g)[j.project];
  const to=E.urbanSites[j.delivery?.site],from=E.urbanSites[j.pickup?.site];
  return !!(p&&p.cargo&&j.lot===p.stage&&(p.site==null||p.site===to?.id)&&to?.kind===p.kind&&from?.kind==="warehouse"&&
    j.pay===Math.min(1000,65+Math.round(j.meters*.013)+j.lot*18));
 }
 function accept(E,g,id){
  const s=state(g),why=available(E,g);if(why)return failed(why);
  if(s.active)return failed("Masz już aktywne zlecenie.");
  if(Math.abs(g.v)>.15)return failed("Zatrzymaj pojazd przed przyjęciem zlecenia.");
  const offer=offers(E,g).find(o=>o.id===id);if(!offer)return failed("Zlecenie nie jest dostępne z tego miejsca.");
  E.pauseMission?.(g);s.sequence++;s.active={...offer,instance:"work:"+s.sequence,phase:"pickup",acceptedAt:now(g),loadedAt:null,distance:0,dwell:0,last:{x:g.x,y:g.y,dist:g.dist,time:now(g)}};
  return {ok:true,job:copy(s.active)};
 }
 function target(E,g){const j=state(g).active;if(j?.role==="shift")return j.stops[j.step];return j?(j.phase==="pickup"?j.pickup:j.delivery):null;}
 function captureVehicle(E,g){
  // A matching street model must never overwrite a garage damage record.
  if(g.streetCar)return null;
  const s=state(g),id=vehicleId(E,g),v=E.vehicle(g.index),old=s.vehicles[id],damage=E.cleanDamage(g.damage);
  const wheels=Array.from({length:v.trailer?6:4},(_,i)=>finite(g.wheelDamage?.[i],0,1)?g.wheelDamage[i]:0);
  const changed=JSON.stringify([old?.damage??null,old?.wheels??[]])!==JSON.stringify([damage,wheels]);
  s.vehicles[id]={id,index:g.index,category:v.cat,model:v.model||null,damage:damage?copy(damage):null,wheels,revision:(old?.revision||0)+(changed?1:0)};
  return s.vehicles[id];
 }
 function resetSurface(g){g.suspension={heave:0,roll:0,pitch:0};g.surfaceContacts=[];g.surfaceWarning="";}
 function restoreVehicle(E,g){
  const row=state(g).vehicles[vehicleId(E,g)];
  g.damage=E.cleanDamage(row?.damage);g.wheelDamage=row?[...row.wheels]:Array(E.vehicle(g.index).trailer?6:4).fill(0);resetSurface(g);
  return row||null;
 }
 function requiredDistance(j){return Math.min(Math.max(75,j.meters*.7),Math.max(55,Math.hypot(j.delivery.x-j.pickup.x,j.delivery.y-j.pickup.y)*.8));}
 function tick(E,g,dt){
  const s=state(g),j=s.active;if(!j||j.role==="shift")return {changed:false};
  const why=available(E,g);if(why)return {changed:false,reason:why};
  if(vehicleId(E,g)!==j.vehicleId||g.index!==j.index)return {changed:false,reason:"Wróć do pojazdu przypisanego do zlecenia."};
  if(j.phase==="ready")return {changed:false,ready:true};
  if(!finite(dt,.001,.25))return {changed:false};
  const time=now(g),last=j.last,dist=finite(g.dist)?g.dist:0;
  const movement=last?Math.hypot(g.x-last.x,g.y-last.y):0,delta=last?dist-last.dist:0;
  // The odometer alone is insufficient: count only sampled physical motion.
  const elapsed=last?time-last.time:0;
  const plausible=last&&elapsed>0&&elapsed<=dt+.05&&movement<=Math.max(3,Math.abs(g.v)*dt*2+1)&&delta>=-.05&&delta<=Math.max(3,Math.abs(g.v)*dt*2+1);
  if(j.phase==="delivery"&&plausible)j.distance+=Math.min(movement,Math.max(0,delta));
  j.last={x:g.x,y:g.y,dist,time};
  const goal=target(E,g),loc=E.locate(g.x,g.y,g.a),onTarget=loc&&loc.r.id===goal.road&&Math.hypot(g.x-goal.x,g.y-goal.y)<=9&&Math.abs(g.v)<=.15&&g.handbrake===true;
  j.dwell=onTarget&&plausible?j.dwell+dt:0;
  if(j.dwell<2)return {changed:false,phase:j.phase,dwell:j.dwell};
  j.dwell=0;
  if(j.phase==="pickup"){j.phase="delivery";j.loadedAt=time;j.distance=0;return {changed:true,phase:"delivery",target:copy(j.delivery)};}
  if(j.distance<requiredDistance(j))return {changed:false,reason:"Dostawa wymaga rzeczywistego przejazdu z ładunkiem."};
  j.phase="ready";return {changed:true,ready:true};
 }
 function record(s,row){s.history.push(row);if(s.history.length>HISTORY)s.history.splice(0,s.history.length-HISTORY);}
 function settle(E,g){
  const s=state(g),j=s.active,why=available(E,g);if(why)return failed(why);
  if(!j||j.phase!=="ready")return failed("Najpierw odbierz ładunek i zakończ dostawę.");
  if(vehicleId(E,g)!==j.vehicleId)return failed("Niewłaściwy pojazd.");
  const goal=j.delivery,loc=E.locate(g.x,g.y,g.a);
  if(!loc||loc.r.id!==goal.road||Math.hypot(g.x-goal.x,g.y-goal.y)>9||Math.abs(g.v)>.15||!g.handbrake)return failed("Rozlicz dostawę po bezpiecznym zatrzymaniu u odbiorcy.");
  if(s.history.some(h=>h.id===j.instance)){s.active=null;return failed("Zlecenie zostało już rozliczone.");}
  if(j.role==="builder"){
   if(!validLoad(E,g,j))return failed("Dostawa nie pasuje do bieżącego etapu robót.");
   const w=s.works[j.project];w.site=j.delivery.site;w.stage++;w.last=now(g);
  }
  const row={id:j.instance,type:"job",title:label(j.title),vehicleId:j.vehicleId,category:j.category,amount:j.pay,distance:Math.round(j.distance),at:now(g)};
  s.balance=Math.min(MAX_BALANCE,s.balance+j.pay);record(s,row);s.active=null;
  return {ok:true,receipt:copy(row),balance:s.balance};
 }
 function cancel(E,g){const s=state(g),j=s.active;if(!j)return failed("Brak aktywnego zlecenia.");record(s,{id:j.instance,type:"cancelled",title:label(j.title),vehicleId:j.vehicleId,amount:0,at:now(g)});s.active=null;return {ok:true};}
 function atWorkshop(E,g){const s=E.salvageYard;if(!s)return null;return g.x>s.x+2&&g.x<s.x+s.w-2&&g.y>s.y+2&&g.y<s.y+s.h-2?s:null;}
 function quoteRepair(E,g){
  if(g.streetCar)return failed("Warsztat obsługuje pojazdy z Twojego garażu.");
  const workshop=atWorkshop(E,g),s=state(g),v=captureVehicle(E,g);
  if(!workshop)return failed("Dojedź do warsztatu w Owidzu.");
  if(!E.ownsVehicle(g,g.index))return failed("Warsztat naprawia pojazd, którym dysponujesz.");
  if(Math.abs(g.v)>.15||!g.handbrake)return failed("Zatrzymaj pojazd i włącz hamulec postojowy.");
  if(E.accidentActive?.(g))return failed("Poczekaj na zakończenie akcji ratunkowej.");
  const severity=v.damage?.severity||0,wheels=v.wheels.reduce((sum,n)=>sum+n,0);
  if(severity<.001&&wheels<.001)return failed("Ten pojazd nie wymaga naprawy.");
  const amount=15+Math.ceil(severity*350+wheels*25);
  return {ok:true,id:"repair:"+v.id+":"+v.revision+":"+Math.round((severity+wheels)*10000),vehicleId:v.id,workshopId:"site:"+workshop.id,amount,affordable:s.balance>=amount,damage:copy(v.damage),wheels:[...v.wheels]};
 }
 function repair(E,g,quoteId){
  const s=state(g),q=quoteRepair(E,g);if(!q.ok)return q;
  if(q.id!==quoteId)return failed("Stan pojazdu zmienił się. Pobierz nową wycenę.");
  if(s.balance<q.amount)return failed("Za mało pieniędzy gry na naprawę.");
  if(s.active)return failed("Najpierw zakończ lub anuluj zlecenie.");
  s.balance-=q.amount;g.damage=null;g.wheelDamage=q.wheels.map(()=>0);resetSurface(g);const v=captureVehicle(E,g);
  const row={id:q.id,type:"repair",title:"Naprawa pojazdu",vehicleId:v.id,workshopId:q.workshopId,amount:-q.amount,at:now(g)};record(s,row);
  return {ok:true,receipt:copy(row),balance:s.balance};
 }
 function restore(E,g,raw){
  const s=initial();g.career=s;if(!raw||raw.version!==VERSION)return s;
  s.balance=Number.isInteger(raw.balance)?clamp(raw.balance,0,MAX_BALANCE):0;s.sequence=Number.isSafeInteger(raw.sequence)?clamp(raw.sequence,0,100000000):0;
  const ids=new Set();
  for(const h of (Array.isArray(raw.history)?raw.history:[]).slice(-HISTORY)){
   if(!h||typeof h.id!=="string"||h.id.length>160||ids.has(h.id)||!['job','repair','cancelled','gear','stash','meal','start'].includes(h.type)||!Number.isInteger(h.amount)||Math.abs(h.amount)>1000||!finite(h.at))continue;
   if(h.type==="start"&&(h.id!=="welcome"||h.amount!==1000))continue;
   if(["repair","gear","meal"].includes(h.type)&&h.amount>0||["job","stash"].includes(h.type)&&h.amount<0||h.type==="cancelled"&&h.amount!==0)continue;
   ids.add(h.id);s.history.push({id:h.id,type:h.type,title:label(h.title),vehicleId:label(h.vehicleId),amount:h.amount,at:h.at,...(finite(h.distance)?{distance:Math.round(h.distance)}:{}),...(typeof h.workshopId==="string"?{workshopId:label(h.workshopId)}:{})});
  }
  for(const row of Object.values(raw.vehicles||{}).slice(0,80)){
   if(!row||!Number.isInteger(row.index)||!E.R.vehicles[row.index])continue;
   const expected=vehicleId(E,{index:row.index});if(row.id!==expected)continue;
   const v=E.vehicle(row.index),wheels=Array.from({length:v.trailer?6:4},(_,i)=>finite(row.wheels?.[i],0,1)?row.wheels[i]:0);
   s.vehicles[expected]={id:expected,index:row.index,category:v.cat,model:v.model||null,damage:E.cleanDamage(row.damage),wheels,revision:Number.isSafeInteger(row.revision)?clamp(row.revision,0,1000000):0};
  }
  if(Array.isArray(raw.works)){
   s.works=builders.map(([,,kind,loads],i)=>{
    const w=raw.works[i];
    if(!w||!Number.isInteger(w.stage)||w.stage<1||w.stage>loads.length||!Number.isInteger(w.site)||E.urbanSites[w.site]?.kind!==kind)return {stage:0,site:null};
    return {stage:w.stage,site:w.site,last:finite(w.last)?w.last:0};
   });
  }
  if(raw.paint&&typeof raw.paint==="object"){
   s.paint={};
   for(let i=0;i<E.R.vehicles.length;i++){
    const finish=raw.paint[i];
    if(typeof finish==="string"&&/^#[0-9a-f]{6}$/i.test(finish)&&E.ownsVehicle(g,i))s.paint[i]=finish.toLowerCase();
   }
  }
  if(raw.startGranted===true||ids.has("welcome"))s.startGranted=true;
  if(raw.needs&&globalThis.drivingNeeds)s.needs=drivingNeeds.restore(raw.needs);
  const j=raw.active;
  if(raw.city||j?.role==="shift")drivingCareers.shifts?.restore(g,s,raw);
  if(j?.role==="shift")return s;
  const contract=restoreContract(E,g,s,j);
  if(contract)s.active=contract;
  if(j&&g.kidsMode)drivingCareers.shifts?.syncAge(g);
  return s;
 }
 function restoreContract(E,g,s,j,held=false){
  if(j&&j.role!=="shift"&&Number.isInteger(j.index)&&E.R.vehicles[j.index]&&['pickup','delivery','ready'].includes(j.phase)&&j.vehicleId===vehicleId(E,{index:j.index})&&(held?/^work:[1-9][0-9]{0,8}$/.test(j.instance)&&Number(j.instance.slice(5))<=s.sequence:j.instance==="work:"+s.sequence)&&!s.history.some(h=>h.id===j.instance)&&finite(j.acceptedAt)&&finite(j.distance,0,1e7)){
   const pickup=targetFor(E,j.index,j.pickup?.site),delivery=targetFor(E,j.index,j.delivery?.site);
   if(pickup&&delivery&&pickup.site!==delivery.site&&j.id===jobId(pickup.site,delivery.site,j.index)&&Number.isInteger(j.pay)&&j.pay>=30&&j.pay<=1000&&finite(j.meters,150,j.role==="builder"?60000:30000)&&(j.phase!=="ready"||j.distance>=requiredDistance(j))){
    if(j.role==="builder"&&!validLoad(E,g,j))return null;
    return {...(j.role==="builder"?{project:j.project,lot:j.lot}:{}),id:j.id,index:j.index,category:E.vehicle(j.index).cat,vehicleId:j.vehicleId,instance:j.instance,title:label(j.title),role:label(j.role),pickup,delivery,meters:j.meters,pay:j.pay,phase:j.phase,acceptedAt:j.acceptedAt,loadedAt:finite(j.loadedAt)?j.loadedAt:null,distance:j.distance,dwell:0,last:{x:g.x,y:g.y,dist:finite(g.dist)?g.dist:0,time:now(g)}};
   }
  }
  return null;
 }
 return {VERSION,HISTORY,initial,state,welcome,restoreContract,vehicleId,projects,dispatchConstruction,available,role,offers,accept,target,tick,settle,cancel,captureVehicle,restoreVehicle,quoteRepair,repair,restore};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=drivingCareers;
