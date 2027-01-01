/* Trenerki Drive — local story, shifts and exploration. Only the career ledger uses TR. */
var drivingShifts=(function(){
 "use strict";
 const chapters=[
  {title:"Puste pudełko",kind:"story",pay:105,
   intro:"Lena z Pieca 7 dostaje opłacone zamówienie. Jeden pusty karton, bez pizzy. Klient podpisał się numerem autobusu, który od miesiąca nie jeździ.",
   scenes:[
    ["retail","take","Lena · W podwójnym dnie coś grzechocze. Nie otwieraj po drodze.","Odbierz karton"],
    ["market","horn","Lena · Daj dwa krótkie sygnały na postoju. Ktoś podejdzie.","Dwa sygnały"],
    ["estate","walk","Iga · Jestem pod latarnią. Przynieś mi karton pieszo.","Przekaż karton"]],
   end:"W środku był kasownik. Ostatni bilet sprzedał o 23.17, trzy tygodnie po likwidacji linii. Iga ma dla ciebie zmianę za kierownicą."},
  {title:"Ostatni kurs",kind:"bus",pay:165,
   intro:"Iga · Dyspozytor twierdzi, że po zmroku autobusy wożą powietrze. Zastąp mnie dziś na trasie. Policz pasażerów i posłuchaj, co mówią.",
   chatter:["Iga · Zatrzymaj się po stronie wiaty. Otwórz drzwi.","Pielęgniarka · Bez tego kursu idę po dyżurze sześć kilometrów.","Pasażer · Widzisz mój bilet? Na wydruku jest inny numer wozu.","Mechanik · Ktoś założył drugi kasownik. Widziałem go w magazynie.","Iga · Wysadź wszystkich. Zostawiłam ci kluczyk pod fotelem."],
   end:"Kluczyk ma blaszkę z numerem 317. Za ten sam kurs dwie firmy pobierały zapłatę. Jedna z nich należy do brata Leny."},
  {title:"Druga zmiana",kind:"story",pay:150,
   intro:"Bartek · Drugi kasownik był w moim aucie. Zamontowałem go na polecenie szefa. Zanim mnie osądzisz, znajdź oryginał zlecenia.",
   scenes:[
    ["warehouse","walk","Bartek · Podejdź z kluczem do skrytki 317. Weź kopię faktury.","Otwórz skrytkę"],
    ["centre","listen","Iga · Stań. Potrzebuję pięciu sekund, żeby zgrać nagranie z radia.","Nagraj rozmowę"],
    ["mall","choice","Lena · Nagranie obciąża Bartka. Komu dajesz jedyną kopię?","Wybierz kontakt"]],
   options:["Lenie · sprawdź alibi Bartka","Idze · śledź pieniądze"],end:"Na taśmie słychać głos dyspozytora. „Dajcie spokój z tymi biletami. Jutro zniknie całe archiwum”."},
  {title:"Trzy adresy",kind:"pizza",pay:180,
   intro:"Lena · Trzy osoby z nocnej zmiany schowały kopie list przewozowych. Rozwieź im zamówienia. Kto odbierze pizzę osobiście, odda ci swój odcinek.",
   end:"Po złożeniu odcinków widać podpis dyspozytora i kod do szafki w zajezdni. Zapamiętaj godzinę z biletu. To cztery cyfry bez kropki."},
  {title:"Cztery cyfry",kind:"story",pay:220,
   intro:"Iga · Ktoś wyczyścił serwer. Mamy jedną szansę na odzyskanie papierowego rozkładu. Sprawdź, dokąd prowadzi twój trop.",
   scenes:[
    ["clinic","walk","Odbierz od świadka awaryjny klucz do biura.","Odbierz klucz"],
    ["warehouse","code","Otwórz szafkę. Wpisz godzinę z pierwszego biletu.","Wpisz kod"],
    ["market","listen","Zatrzymaj się w zasięgu nadajnika. Prześlij skan do radia.","Nadaj skan"]],
   end:"Na odwrocie rozkładu jest lista nazwisk. Gdy puścisz ją w eter, wszyscy usłyszą, kto zgłosił sprawę. Możesz jeszcze zmienić plan."},
  {title:"Linia widmo",kind:"story",pay:280,
   intro:"Lena · Dziennikarka czeka przy radiu. Pasażerowie zebrali się w centrum. Zdecyduj, kto pierwszy pozna prawdę i co stanie się z nocnym kursem.",
   scenes:[
    ["estate","walk","Bartek · Oddaję ci oryginał. Na tej kopii zakryłem nazwiska.","Weź dokumenty"],
    ["centre","choice","Iga · Radio czeka na sygnał. Albo jedziemy do ludzi. Ty wybierasz.","Zdecyduj o finale"],
    ["mall","walk","Dostarcz dokumenty osobiście.","Oddaj dokumenty"]],
   options:["Radio · ujawnij nagranie","Mieszkańcy · chroń świadków"]}
 ];
 const extras=[
  ["bag","Torba termiczna",90,"Pizza zachowuje temperaturę dwa razy dłużej."],
  ["scanner","Odbiornik radiowy",135,"Na piechotę wykrywa ukrytą gotówkę z 55 m zamiast 12 m."],
  ["pad","Amortyzowane siedzenia",225,"Pasażerowie lepiej znoszą nagłe hamowanie."] ];
 const pies=["Margherita","Capricciosa","Funghi","Salami","Wiejska","Cztery sery","Diavola","Wegetariańska"];
 const calls=["Kuba · Będę przy bramie.","Pani Ela · Proszę nie dzwonić. Mały śpi.","Zuza · Zamówiłam dla całej zmiany!","Leon · Mieszkam tu od wczoraj. Też szukałem numeru.","Adam · Tylko ostrożnie z sosem.","Anka · Dziś odbieram na dworze."];
 const bounded=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 const clamp=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(n,max)):0;
 const meter=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const failed=reason=>({ok:false,reason});
 const live=g=>g.career?.active?.role==="shift"?g.career.active:null;
 function city(g){return g.career.city??={chapter:0,ally:-1,ending:-1,found:[],gear:[],bus:0,pizza:0,riders:0,hot:0};}
 function ending(c){
  return (c.ending===0?"Radio nadało taśmę. Po kontroli miasto przywróciło nocną linię. Za mikrofonem po raz pierwszy usiadła Iga.":"Na spotkaniu pasażerowie rozpoznali fałszywe kursy. Nazwiska świadków zostały w sejfie. Nocną linię przejęła spółdzielnia kierowców.")+
   (c.ally===0?" Dzięki alibi Bartek wrócił do warsztatu. W piątki dowozi pizzę siostrze.":" Iga odzyskała pieniądze z podwójnych biletów. Przez rok nocny kurs będzie bezpłatny.");
 }
 function record(g,id,title,amount,type="job",distance=0){
  const s=g.career;
  if(s.history.some(h=>h.id===id))return null;
  const actual=Math.min(amount,10000000-s.balance);
  const row={id,title,amount:actual,type,at:g.worldT||0,distance:Math.round(distance)};
  s.balance+=actual;s.history.push(row);if(s.history.length>48)s.history.shift();return row;
 }
 function buy(g,key){
  const c=city(g),item=extras.find(([id])=>id===key);
  if(!item||c.gear.includes(key))return failed("Ten dodatek już masz.");
  if(g.career.balance<item[2])return failed("Brakuje "+(item[2]-g.career.balance)+" TR.");
  if(!record(g,"gear:"+key,item[1],-item[2],"gear"))return failed("Zakup jest już w portfelu.");
  c.gear.push(key);return {ok:true,message:item[1]+" · kupiono"};
 }
  function exchange(j,i){
   let on=0,total=0,boarding=0,alighting=0;
   for(let k=0;k<=i;k++){
    alighting=k===j.stops.length-1?on:k===0?0:Math.min(on,1+(j.seed+k)%3);
    boarding=k===j.stops.length-1?0:2+(j.seed*3+k*7)%4;
    on+=boarding-alighting;total+=boarding;
   }
   return {boarding,alighting,on,total,duration:2.2+.5*Math.max(boarding,alighting)};
  }
 function attach(E,C,D,V){
  const point=t=>V.point(E,t);
  const blocked=g=>g.done||g.pursuit||g.practiceExam||g.practicalExamActive||g.roadQuiz||g.fuelQuiz||g.wordQuiz||g.mission?.phase==="quiz"||E.policeHold(g)||E.accidentActive(g);
  const cacheList=()=>D.caches(E);
  function nearby(g,radius){
   const p=g.playerAvatar?.outside?g.playerAvatar:g,found=g.career?.city?.found;
   return cacheList().filter(t=>Math.abs(t.x-p.x)<radius&&meter(p,t)<=radius&&!found?.includes(t.id));
  }
  function search(g){
   if(blocked(g)||!g.playerAvatar?.outside)return null;
   const c=city(g),p=g.playerAvatar,t=nearby(g,c.gear.includes("scanner")?55:12).sort((a,b)=>meter(a,p)-meter(b,p))[0];
   if(!t)return null;
   const d=meter(t,p);
   if(d>1.95||E.propertySegmentClear?.(p,t,null,.14,false)===false)return {t,d};
   const n=c.found.length+1,bonus=n===cacheList().length?500:n%5===0?80:0;
   const row=record(g,"stash:"+t.id,"Skrytka · "+t.label,25+((t.id*37+13)%91)+bonus,"stash");
   c.found.push(t.id);
   if(!row)return null;
   return {t,d,changed:true,message:"Skrytka "+n+"/"+cacheList().length+" · +"+row.amount+" TR"+(bonus?" · premia za kolekcję!":"")};
  }
  function recommended(g,kind){
   const v=E.vehicle(g.index),ok=i=>g.freeDrive||g.kidsMode||E.hasDrivingLicence(g,E.vehicle(i).cat);
   if(kind==="bus"){
    if(v.type==="bus"&&!v.trailer)return g.index;
    const buses=E.R.vehicles.map((q,i)=>[q,i]).filter(([q,i])=>q.type==="bus"&&!q.trailer&&E.ownsVehicle(g,i)&&ok(i));
    return (buses.find(([q])=>q.cat==="D")||buses[0])?.[1]??-1;
   }
   if(!v.trailer&&["motorcycle","motorcar","quad","moped"].includes(v.type))return g.index;
   return ok(E.defaultVehicle)?E.defaultVehicle:-1;
  }
  function profile(g,mode){
   const c=city(g),chapter=mode==="story"?c.chapter:-1,ep=chapters[chapter],kind=ep?.kind||mode;
   if(!ep&&!["pizza","bus"].includes(mode))return null;
   const seed=(c[kind]||0)+Math.max(0,chapter)*3;
   const prefs=ep?.scenes?.map(x=>x[0]);
   if(chapter===4&&c.ally===0)prefs[0]="retail";
   return {chapter,kind,seed,prefs,count:prefs?.length||(kind==="pizza"?4:5),
    title:ep?.title||(kind==="bus"?"Autobus miejski":"Piec 7 · gorąca dostawa"),pay:ep?.pay||(kind==="bus"?125:95)};
  }
  const sample=g=>({x:g.x,y:g.y,v:g.v,dist:g.dist,t:g.worldT});
  function start(g,mode){
   const s=C.state(g),spec=profile(g,mode);
   if(!spec||s.active)return failed("Najpierw zakończ bieżące zlecenie.");
   if(blocked(g)||g.streetCar||g.playerAvatar?.outside||Math.abs(g.v)>.05)return failed("Zatrzymaj się w swoim pojeździe i dokończ bieżącą czynność.");
   const index=recommended(g,spec.kind);
   if(index<0||(!g.freeDrive&&!g.kidsMode&&!E.hasDrivingLicence(g,E.vehicle(index).cat)))return failed("Wybierz swobodną jazdę lub zdobądź prawo jazdy gry dla odpowiedniej kategorii.");
   const stops=D.plan(E,{...g,index},spec.kind,spec.seed,spec.count,spec.prefs);
   if(stops?.length!==spec.count||!stops.every(t=>D.valid(E,t,index)))return failed("GPS nie znalazł pełnej trasy. Podjedź do centrum miejscowości i spróbuj ponownie.");
   if(g.index!==index){
    C.captureVehicle(E,g);
    if(!E.switchVehicle(g,index))return failed("Za mało miejsca na zmianę pojazdu. Zatrzymaj się na wolnym odcinku drogi.");
    C.restoreVehicle(E,g);
   }
   E.pauseMission(g);
   const j=s.active={...spec,role:"shift",index,vehicleId:C.vehicleId(E,g),instance:"work:"+(++s.sequence),
    stops,step:0,choice:-1,dist:0,leg:0,heat:100,comfort:100,tips:0,hot:0,elapsed:0,dwell:0,open:false,horns:0,
    last:sample(g),startDamage:g.damage?.severity||0};
   return {ok:true,target:stops[0],message:j.title+" · "+stops[0].label};
  }
  function scene(g,j){
   const i=j.step,t=j.stops[i],ep=chapters[j.chapter];
   if(j.kind==="bus"){
    const x=exchange(j,i);
    return {...x,action:"doors",button:"Otwórz drzwi",text:ep?.chatter[i]||("Wsiada "+x.boarding+" · wysiada "+x.alighting)};
   }
   if(j.kind==="pizza"){
    if(!i)return {action:"take",button:"Odbierz 3 pizze",text:"Piec 7 · Zaparkuj przy lokalu i odbierz zamówienia."};
    const name=pies[(j.seed+t.road+i)%pies.length];
    return {action:"walk",button:"Wręcz · "+name,text:calls[(j.seed+i-1)%calls.length]+" · "+name};
   }
   const [,action,text,button]=ep.scenes[i];
   if(j.chapter===4&&!i)return {action,text:city(g).ally===0?"Lena · Kasjer pamięta Bartka. Przyjdź po klucz i paragon z godziną.":"Iga · Pielęgniarka rozpoznała dyspozytora. Odbierz od niej klucz.",button};
   if(j.chapter===5&&i===2)return {action,button,text:j.choice===0?"Radio · Przekaż nagranie reporterce.":"Rada osiedla · Przekaż kopię bez nazwisk."};
   return {action,text,button};
  }
  function visual(g){
   const j=live(g);if(!j)return null;
   const target=j.stops[j.step],s=scene(g,j);
   return {kind:j.kind,target,action:s.action,chapter:j.chapter,step:j.step,pickup:j.step===0,boarding:s.boarding||0,alighting:s.alighting||0,
    progress:j.open?Math.min(1,j.dwell/(s.duration||5)):0,line:target.line||"17",id:j.instance+"-"+j.step};
  }
  function inspect(g){
   const j=live(g);if(!j)return null;
   const t=j.stops[j.step],s=scene(g,j),p=g.playerAvatar?.outside?g.playerAvatar:null;
   const d=meter(g,t),bus=j.kind==="bus",stationary=Math.abs(g.v)<=.05;
   const stopRadius=bus?12:s.action==="walk"?23:11,close=d<=stopRadius;
   const loc=close?E.locate(g.x,g.y,g.a):null;
   const at=close&&(!bus||loc?.r.id===t.road&&(!t.dir||loc.dir===t.dir));
   const mark=s.action==="walk"&&at?point(t):null,walk=mark&&p?meter(mark,p):Infinity;
   const eligible=j.index===g.index&&!g.streetCar&&!blocked(g)&&(g.freeDrive||g.kidsMode||E.hasDrivingLicence(g,E.vehicle(g.index).cat));
   const progress=j.step===0||j.leg>=Math.min(35,Math.max(0,(j.span||0)-stopRadius-10)*.6);
   const ready=eligible&&at&&stationary&&progress&&(s.action==="walk"?walk<=2.65:!p);
   return {j,t,s,p,d,at,walk,mark,ready,eligible,stationary,progress};
  }
  function finish(g,j){
   const c=city(g),bus=j.kind==="bus",pizza=j.kind==="pizza",story=j.chapter>=0;
   const total=bus?exchange(j,j.step).total:0;
   const bonus=bus?total*3+Math.round(j.comfort*.55):pizza?j.tips:Math.max(0,Math.round(j.comfort*.3));
   const row=record(g,j.instance,j.title,j.pay+bonus,"job",j.dist);
   g.career.active=null;
   if(!row)return failed("Już rozliczono.");
   if(bus){c.bus++;c.riders+=total;}
   if(pizza){c.pizza++;c.hot+=j.hot;}
   if(story){
    if(j.chapter===2)c.ally=j.choice;
    if(j.chapter===5)c.ending=j.choice;
    c.chapter++;
   }
   const note=story?chapters[j.chapter].end||ending(c):bus?"Pasażerowie dowiezieni do celu. Komfort jazdy "+Math.round(j.comfort)+"%.":"Napiwki za temperaturę i stan zamówień wyniosły "+j.tips+" TR.";
   return {ok:true,changed:true,finished:true,receipt:row,bonus,message:"+"+row.amount+" TR · "+j.title,note};
  }
  function advance(g,j){
   const prev=j.stops[j.step];
   if(j.kind==="pizza"&&j.step){
    j.tips+=Math.round(j.heat*.25*j.comfort/100);if(j.heat>=65)j.hot++;
   }
   if(j.step===j.stops.length-1)return finish(g,j);
   const target=j.stops[++j.step];
   j.span=meter(prev,target);j.leg=0;j.dwell=0;j.open=false;j.last=sample(g);j.horns=0;
   return {ok:true,changed:true,target,message:scene(g,j).text};
  }
  function act(g,cmd="interact",arg){
   const x=inspect(g);if(!x?.ready)return failed("Zatrzymaj się przy celu i sprawdź wskazówkę na GPS.");
   const {j,s}=x;
   if(j.open)return failed("Poczekaj chwilę.");
   if(s.action==="horn"){
    if(cmd!=="horn")return failed("Użyj klaksonu dwa razy.");
    if(!j.horns++){return {ok:true,changed:true,message:"Jeszcze jeden sygnał."};}
   }else if(s.action==="choice"){
    if(cmd!=="choice"||![0,1].includes(arg))return failed("Wybierz dalszą drogę.");
    if(j.chapter===5){
     const dest=D.plan(E,g,"story",j.seed+arg,1,[arg?"estate":"mall"])?.[0];
     if(!dest||!D.valid(E,dest,g.index)||meter(dest,g)<35)return failed("Brak dojazdu. Podjedź kilka metrów i ponów wybór.");
     j.stops[2]=dest;
    }
    j.choice=arg;
   }else if(s.action==="code"){
    if(cmd!=="code"||arg!=="2317")return failed("Zamek nie puścił. Na bilecie była godzina 23.17.");
   }else if(cmd!=="interact")return failed("Niewłaściwa czynność.");
   if(["doors","listen"].includes(s.action)){
    j.open=true;j.dwell=0;g.handbrake=true;
    return {ok:true,changed:true,message:s.action==="doors"?"Drzwi otwarte · poczekaj na pasażerów.":"Trwa transmisja · zostań na miejscu."};
   }
   return advance(g,j);
  }
  function tick(g,dt,frozen){
   const j=live(g);if(!j||!Number.isFinite(dt)||dt<=0||dt>.25)return;
   const last=j.last;j.last=sample(g);
   if(frozen||blocked(g)||g.streetCar||g.index!==j.index||(!g.freeDrive&&!g.kidsMode&&!E.hasDrivingLicence(g,E.vehicle(g.index).cat)))return;
   if(!last||g.worldT<=last.t||g.worldT-last.t>dt+.06)return;
   const dx=meter(last,g),odo=g.dist-last.dist;
   if(!g.playerAvatar?.outside&&dx<=Math.max(2,Math.abs(g.v)*dt*2+1)&&odo>=0&&odo<Math.max(3,dx+1)){
    j.leg+=Math.min(dx,odo);j.dist+=Math.min(dx,odo);
    const decel=Math.max(0,(Math.abs(last.v)-Math.abs(g.v))/dt-5.5);
    if(Math.abs(last.v)>2&&decel>0)j.comfort=Math.max(0,j.comfort-Math.min(8,decel*dt*2)*(city(g).gear.includes("pad")&&j.kind==="bus"?.5:1));
   }
   const damage=g.damage?.severity||0;
   if(damage>j.startDamage){j.comfort=Math.max(0,j.comfort-(damage-j.startDamage)*130);j.startDamage=damage;}
   j.elapsed+=dt;
   if(j.kind==="pizza"&&j.step>0)j.heat=Math.max(0,j.heat-dt*(city(g).gear.includes("bag")?.095:.19));
   if(!j.open)return;
   const x=inspect(g);
   if(!x.ready){j.dwell=0;j.open=false;return {changed:true,message:"Postój przerwany. Powtórz czynność."};}
   j.dwell+=dt;if(j.dwell+1e-6>=(x.s.duration||5))return advance(g,j);
  }
  function restore(g,s,raw){
   const c=city(g),a=raw.city||{};
   for(const key of ["bus","pizza","riders","hot"])if(bounded(a[key],1e7))c[key]=a[key];
   if(bounded(a.chapter,chapters.length))c.chapter=a.chapter;
   if(c.chapter>=3&&bounded(a.ally,1))c.ally=a.ally;
   if(c.chapter===chapters.length&&bounded(a.ending,1))c.ending=a.ending;
   if(Array.isArray(a.found))c.found=cacheList().filter(t=>a.found.includes(t.id)).map(t=>t.id);
   if(Array.isArray(a.gear))c.gear=extras.map(x=>x[0]).filter(k=>a.gear.includes(k));
   const j=raw.active;
   if(!j||j.role!=="shift"||j.instance!=="work:"+s.sequence||s.history.some(h=>h.id===j.instance))return;
   const spec=profile(g,j.chapter===-1?j.kind:"story");
   if(!spec||j.chapter!==spec.chapter||j.kind!==spec.kind||!bounded(j.index,E.R.vehicles.length-1)||
      !E.ownsVehicle(g,j.index)||C.vehicleId(E,j)!==j.vehicleId||!Array.isArray(j.stops)||j.stops.length!==spec.count||
      !bounded(j.step,spec.count-1)||!j.stops.every((t,i)=>t&&E.roads[t.road]&&D.valid(E,t,j.index)&&
      (j.kind==="bus"?t.kind==="bus":j.kind==="pizza"?(i===0?t.food===true:t.kind==="home"):!t.food&&t.kind!=="home"&&t.kind!=="bus")))return;
   const choice=j.chapter===5&&j.step===2?j.choice:-1;
   if(choice!==-1&&!bounded(choice,1)||j.chapter===5&&j.step===2&&choice===-1)return;
   const stops=j.stops.map(t=>Object.fromEntries(Object.entries(t).filter(([k])=>["x","y","u","road","side","kind","dir","site","label","busId","line","homeId","food","depot","meters"].includes(k))));
   s.active={...spec,role:"shift",stops,choice,index:j.index,vehicleId:j.vehicleId,instance:j.instance,step:j.step,
    span:j.step?meter(stops[j.step-1],stops[j.step]):0,leg:clamp(j.leg,1e7),dist:clamp(j.dist,1e7),
    heat:clamp(j.heat,100),comfort:clamp(j.comfort,100),hot:Math.floor(clamp(j.hot,3)),tips:Math.floor(clamp(j.tips,75)),
    elapsed:clamp(j.elapsed,1e7),open:false,horns:0,dwell:0,last:sample(g),startDamage:clamp(j.startDamage,1)};
   E.pauseMission(g);
  }
  return {restore,inspect,scene,visual,start,act,tick,search,nearby,profile,cacheList,recommended};
 }
 return {attach,chapters,city,ending,live,extras,buy,exchange};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=drivingShifts;
