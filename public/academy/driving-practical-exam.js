/* © TRENERKI. In-game driving skills check: separate from official qualifications and reward wallets. */
(function(root){
"use strict";
const MINUTES=Object.freeze({AM:10,A1:25,A2:25,A:25,B1:40,B:40,"B+E":25,C1:45,"C1+E":45,C:45,"C+E":45,D1:45,"D1+E":45,D:45,"D+E":45,T:25});
const QUESTION_LIMIT=300000,TEST_VERSION=1;
const q=(id,group,scene,prompt,x,y,w,h)=>Object.freeze({id,group,scene,prompt,rect:[x,y,w,h]});
const questions=Object.freeze([
 q("oil","mechanical","engine","Wskaż bagnet do sprawdzenia poziomu oleju silnikowego.",.43,.54,.12,.24),
 q("coolant","mechanical","engine","Wskaż zbiornik płynu chłodzącego.",.68,.18,.22,.27),
 q("brake-fluid","mechanical","engine","Wskaż zbiornik płynu hamulcowego.",.12,.18,.18,.25),
 q("washer","mechanical","engine","Wskaż wlew płynu do spryskiwaczy.",.68,.65,.22,.24),
 q("horn","mechanical","cockpit","Wskaż przycisk sygnału dźwiękowego.",.39,.40,.22,.23),
 q("position","lights","front","Wskaż światło pozycyjne.",.13,.35,.10,.12),
 q("dipped","lights","front","Wskaż światło mijania.",.24,.36,.14,.20),
 q("high","lights","front","Wskaż światło drogowe.",.39,.36,.10,.20),
 q("stop","lights","rear","Wskaż światło hamowania STOP.",.15,.35,.20,.14),
 q("reverse","lights","rear","Wskaż światło cofania.",.36,.55,.12,.13),
 q("indicator","lights","rear","Wskaż kierunkowskaz.",.15,.55,.19,.13),
 q("hazard","lights","cockpit","Wskaż włącznik świateł awaryjnych.",.77,.36,.16,.18),
 q("fog","lights","rear","Wskaż tylne światło przeciwmgłowe.",.49,.55,.14,.13)
]);
const byId=id=>questions.find(x=>x.id===id);
const twoWheel=cat=>["AM","A1","A2","A"].includes(cat);
function taskIds(cat){
 if(twoWheel(cat))return cat==="AM"?["slow","fast","eight","hill","brake"]:["slow","fast","eight","avoid","hill","brake"];
 if(cat==="B"||cat==="B1")return ["arc","hill"];
 return ["arc","angled","perp",...(["C1","C","D1","D"].includes(cat)?["parallel"]:[]),"hill"];
}
function select(items,random){return items[Math.max(0,Math.min(items.length-1,Math.floor(random()*items.length)))];}
function validateBank(E,bank){
 if(bank.geometryRevision!==E.ROAD_GEOMETRY_REVISION||bank.routes.length!==120)throw Error("Niezgodna wersja tras egzaminacyjnych.");
 const ids=new Set(),paths=new Set(),counts={};
 for(const route of bank.routes){
  if(ids.has(route.id)||MINUTES[route.category]*60!==route.minRoadSeconds||E.vehicle(route.vehicleIndex).cat!==route.category)throw Error("Błędny identyfikator lub kategoria.");
  ids.add(route.id);counts[route.category]=(counts[route.category]||0)+1;
  const sig=route.legs.map(l=>l[0]+":"+l[1]).join(",");if(paths.has(sig))throw Error("Powtórzona trasa.");paths.add(sig);
  const pad=E.practicePadFor(route.vehicleIndex);let last=null,distance=0;
  for(const leg of route.legs){
   const [id,dir,start,end]=leg,r=E.roads[id];
   if(!r||!E.gpsAllowed(r,dir,route.vehicleIndex)||![start,end].every(Number.isFinite)||start<-.002||end>r.len+.002||end<=start)throw Error("Nielegalny odcinek "+route.id);
   if(last){const prev=E.roads[last[0]];if(Math.abs(last[3]-prev.len)>.003||Math.abs(start)>.003||!E.gpsTransitionAllowed(E.direct(prev,last[1]),E.direct(r,dir)))throw Error("Przerwana trasa "+route.id);}
   last=leg;distance+=end-start;
  }
  if(route.legs[0][0]!==pad.road||route.legs[0][1]!==-1||last[0]!==pad.road||last[1]!==1||Math.abs(distance-route.meters)>.5)throw Error("Niepoprawny początek, koniec lub dystans "+route.id);
  if(route.coverage.crossings<1||route.coverage.leftTurns<1||route.coverage.rightTurns<1||route.coverage.roundaboutSegments<1||route.coverage.stopApproaches<1||route.coverage.trafficLights<1)throw Error("Niepełny przekrój drogowy "+route.id);
 }
 for(const cat of Object.keys(MINUTES))if(counts[cat]!== (MINUTES[cat]===45?7:8))throw Error("Niepełna kategoria "+cat);
 return counts;
}
function create(E,bank,cat,now,random=Math.random,previousId=null){
 if(!Object.hasOwn(MINUTES,cat)||!Number.isFinite(now))throw Error("Nieprawidłowa kategoria lub zegar.");
 if(bank.geometryRevision!==E.ROAD_GEOMETRY_REVISION)throw Error("Nieaktualna geometria egzaminu.");
 const pool=bank.routes.filter(r=>r.category===cat&&r.id!==previousId),route=select(pool,random);
 if(!route)throw Error("Brak trasy dla kategorii.");
 // Original technical diagrams. Two-wheel questions cover only applicable elements.
 const mechanical=questions.filter(q=>q.group==="mechanical"&&(!twoWheel(cat)||q.id==="horn"));
 const lamps=questions.filter(q=>q.group==="lights"&&(!twoWheel(cat)||!["reverse","fog","hazard"].includes(q.id)));
 const ids=[select(mechanical,random).id,select(lamps,random).id];
 return {version:1,testVersion:TEST_VERSION,phase:"technical",routeId:route.id,category:cat,vehicleIndex:route.vehicleIndex,questions:ids,question:0,wrong:0,technicalStarted:now,technicalPassed:[],yardTasks:taskIds(cat),yardDone:[],faults:[],cursor:0,at:0,meters:0,roadMs:0,lastClock:null,roadStarted:false,result:null};
}
function fail(s,reason){if(["passed","review","failed"].includes(s.phase))return false;s.phase="failed";s.result=String(reason);return false;}
function currentQuestion(s){return s.phase==="technical"?byId(s.questions[s.question]):null;}
function technicalClock(s,now){if(s.phase==="technical"&&(!Number.isFinite(now)||now-s.technicalStarted>=QUESTION_LIMIT))return fail(s,"Przekroczono 5 minut przygotowania technicznego.");return s.phase==="technical";}
function technicalTap(s,x,y,now){
 if(!technicalClock(s,now)||![x,y].every(Number.isFinite)||x<0||x>1||y<0||y>1)return {ok:false,phase:s.phase};
 const item=currentQuestion(s);if(!item)return {ok:false,phase:s.phase};
 const [a,b,w,h]=item.rect,ok=x>=a&&x<=a+w&&y>=b&&y<=b+h;
 if(!ok){s.wrong++;if(s.wrong>=2)fail(s,"Dwukrotna niepoprawna odpowiedź: "+item.prompt);return {ok:false,phase:s.phase};}
 s.technicalPassed.push(item.id);s.wrong=0;s.question++;
 if(s.question===s.questions.length)s.phase="readiness";
 return {ok:true,phase:s.phase};
}
function readinessItems(cat){
 return twoWheel(cat)?["Kask i wymagany strój","Kontrola pojazdu i napędu","Ustawienie lusterek"]:["Ustawienie fotela i zagłówka","Ustawienie lusterek","Zapięcie pasa i zamknięcie drzwi",...((cat.includes("+E")||cat==="T")?["Kontrola sprzęgu i połączeń przyczepy"]:[])];
}
function confirmReadiness(s,checks){if(s.phase!=="readiness"||!Array.isArray(checks)||!readinessItems(s.category).every((_,i)=>checks.includes(i)))return false;s.phase="yard";return true;}
function yardProgress(s,g,E){
 if(s.phase!=="yard")return false;
 const pad=E.practicePadFor(s.vehicleIndex);
 if(!pad||E.practicePadAt(g.x,g.y)?.id!==pad.id)return fail(s,"Opuszczono plac przed ukończeniem zadań.");
 // The game assesses ordered paths and controlled hill starts; it does not issue statutory qualifications.
 const completed=g.practice?.completed||[];
 s.yardDone=s.yardTasks.filter(id=>completed.includes(id));
 if(s.yardDone.length===s.yardTasks.length){s.phase="road";s.cursor=0;s.at=0;s.lastClock=null;return true;}
 return false;
}
function fault(s,key,detail,critical=false){
 if(!["yard","road"].includes(s.phase))return false;
 const label=String(key).slice(0,180);s.faults.push({key:label,detail:String(detail||key).slice(0,250),phase:s.phase,critical:!!critical});
 if(critical||s.faults.filter(f=>f.key===label&&f.phase===s.phase).length>=2)return fail(s,detail||key);
 return true;
}
function activeClock(s,now,visible=true,publicRoad=false){
 if(s.phase!=="road"||!Number.isFinite(now)){s.lastClock=null;s.clockEligible=false;return;}
 const eligible=visible&&publicRoad&&s.roadStarted;
 if(s.lastClock!==null&&now>=s.lastClock&&now-s.lastClock<=250&&eligible&&s.clockEligible)s.roadMs+=now-s.lastClock;
 s.lastClock=visible?now:null;s.clockEligible=eligible;
}
function roadProgress(s,route,loc,E,now,visible=true,speed=0){
 if(s.phase!=="road"||!route||route.id!==s.routeId)return false;
 if(!visible){activeClock(s,now,false);return false;}
 activeClock(s,now,true,!!loc?.r&&!loc.r.feature.parking&&!loc.r.feature.siteAisle);
 if(!loc||!loc.r||!Number.isFinite(loc.u))return false;
 const legs=route.legs,cur=legs[s.cursor];if(!cur)return false;
 const [id,dir,start,end]=cur,at=loc.dir===1?loc.u:loc.r.len-loc.u;
 // Progress is sequential and never jumps to a later repeated road.
 if(loc.r.id===id&&loc.dir===dir&&at>=start-4&&at<=end+4){
  const capped=Math.max(start,Math.min(end,at));
  if(s.at===0){if(capped>start+5)return false;s.at=start;}
  const delta=capped-s.at;
  if(delta>12)return false;
  if(delta>0){s.meters+=delta;s.at=capped;}
  if(!loc.r.feature.parking&&!loc.r.feature.siteAisle)s.roadStarted=true;
 }else if(s.cursor+1<legs.length){
  const next=legs[s.cursor+1];
  if(loc.r.id===next[0]&&loc.dir===next[1]&&s.at>=end-4&&at<=next[2]+5&&at>=next[2]-4){
   s.meters+=Math.max(0,end-s.at);s.cursor++;s.at=next[2];return roadProgress(s,route,loc,E,now,true,speed);
  }
  return false;
 }else return false;
 if(s.cursor===legs.length-1&&s.at>=end-.25&&s.meters>=route.meters-1&&Math.abs(speed)<.2){
  s.timeMet=s.roadMs>=route.minRoadSeconds*1000;s.phase=s.timeMet?"passed":"failed";
  s.result=s.timeMet?"Sprawdzian gry zaliczony: przygotowanie, plac i cała trasa. Zdobywasz wirtualne prawo jazdy kategorii "+s.category+" w Drive Academy.":"Trasa ukończona przed wymaganym czasem. Rozpocznij kolejną próbę; oczekiwanie na placu nie zalicza czasu jazdy.";return true;
 }
 return false;
}
function instruction(s,route,E){
 if(s.phase==="technical")return currentQuestion(s)?.prompt||"";
 if(s.phase==="readiness")return "Przygotuj pojazd do jazdy.";
 if(s.phase==="yard")return "Wykonaj wszystkie wyznaczone zadania na placu.";
 if(s.phase==="road"){
  const a=route.legs[s.cursor],b=route.legs[s.cursor+1];
  if(!b)return "Zatrzymaj pojazd w wyznaczonym miejscu na placu.";
  const from=E.direct(E.roads[a[0]],a[1]),to=E.direct(E.roads[b[0]],b[1]),kind=E.junctionManeuver(from,to);
  const prefix={left:"Skręć w lewo",right:"Skręć w prawo",exit:"Zjedź z ronda",straight:"Jedź prosto",enter:"Wjedź na rondo"}[kind]||"Kontynuuj jazdę";
  return prefix+" · "+E.roads[b[0]].name;
 }
 return s.result||"";
}
function credential(s){return s.phase==="passed"&&s.testVersion===TEST_VERSION&&s.timeMet?{type:"DRIVE_GAME_LICENCE",category:s.category,route:s.routeId,notice:"Wirtualne uprawnienia wyłącznie w Drive Academy. Nie są dokumentem kierowcy ani kwalifikacją państwową."}:null;}
const api={MINUTES,QUESTION_LIMIT,TEST_VERSION,questions,currentQuestion,technicalClock,technicalTap,readinessItems,confirmReadiness,taskIds,validateBank,create,yardProgress,activeClock,roadProgress,instruction,fault,fail,credential};
root.DrivingPracticalExam=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(globalThis);
