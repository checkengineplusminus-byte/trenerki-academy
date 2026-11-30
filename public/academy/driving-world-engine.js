/* © 2026 TRENERKI. Autorski silnik szkoleniowy. */
function rules(){
 const vehicles=[
 ["AM","Motorower","moped",.15,.7,1.2,45,false],["AM","Lekki czterokołowiec","quad",.45,1.5,1.5,45,false],
 ["A1","Motocykl 125 cm³","motorcycle",.16,.8,1.2,125,false],["A2","Motocykl do 35 kW","motorcycle",.2,.8,1.2,155,false],["A","Motocykl","motorcycle",.25,.8,1.2,180,false],
 ["B1","Czterokołowiec","quad",.55,1.5,1.6,80,false],["B","Samochód osobowy","motorcar",1.8,1.9,1.55,170,false],["B+E","Osobowy z przyczepą","motorcar",4.5,2.1,2.4,120,true],
 ["C1","Ciężarówka 7,5 t","hgv",7.5,2.45,3.3,100,false],["C1+E","Ciężarówka z przyczepą 12 t","hgv",12,2.55,3.5,100,true],["C","Ciężarówka 18 t","hgv",18,2.55,3.8,100,false],["C+E","Zestaw 40 t","hgv",40,2.55,4,100,true],
 ["D1","Minibus","bus",5,2.2,3,110,false],["D1+E","Minibus z przyczepą","bus",6.5,2.2,3,100,true],["D","Autobus","bus",18,2.55,3.5,110,false],["D+E","Autobus z przyczepą","bus",20,2.55,3.5,100,true],
 ["T","Ciągnik z przyczepą","agricultural",12,2.5,3,50,true]
 ].map(([cat,label,type,mass,width,height,top,trailer])=>({cat,label,type,mass,width,height,top,trailer}));
 const num=v=>/^\d+(\.\d+)?(?:\s*(?:km\/h|t|m))?$/.test(String(v??"").trim())?parseFloat(v):null;
 function roadType(t){if(t.highway==="motorway"||t.highway==="motorway_link")return "motorway";if(/^S\d/.test(t.ref||"")&&["trunk","trunk_link","primary"].includes(t.highway)||t["zone:traffic"]==="PL:expressway")return "expressway";return "ordinary";}
 function access(t,v,rev=false){
  const type=roadType(t);
  if((type!=="ordinary"||t.motorroad==="yes")&&["moped","quad","agricultural"].includes(v.type))return {code:"road",reason:"Ten pojazd nie może wjechać na tę drogę.",law:"Art. 2 pkt 3–4 PoRD"};
  if((t.oneway==="yes"||t.oneway==="1"||(t.junction==="roundabout"||t.highway==="motorway")&&t.oneway!=="no"&&t.oneway!=="-1")&&rev||t.oneway==="-1"&&!rev)return {code:"oneway",reason:"Wjazd pod prąd.",law:"Oznakowanie drogi jednokierunkowej"};
  if(Object.keys(t).some(k=>k.endsWith(":conditional")&&(/access|vehicle|hgv|bus|moped|motorcar|motorcycle|agricultural|maxweight|maxheight|maxwidth|oneway/.test(k))))return {unknown:true,reason:"Ograniczenie warunkowe — wymagane sprawdzenie oznakowania."};
  const keys=[v.type,...(v.type==="quad"?["motorcar"]:[]),"motor_vehicle","vehicle","access"];
  const key=keys.find(k=>t[k]!==undefined);
  if(key&&["no","private"].includes(t[key]))return {code:key,reason:"Zakaz wjazdu lub brak uprawnień do tej drogi ("+key+").",law:"Oznakowanie / dane dostępu"};
  if(key&&["destination","delivery","customers","permit","agricultural","forestry"].includes(t[key]))return {unknown:true,reason:"Dostęp warunkowy: "+t[key]+". Nie oceniono automatycznie."};
  for(const [k,value,unit] of [["maxweight",v.mass,"t"],["maxheight",v.height,"m"],["maxwidth",v.width,"m"]]){const limit=num(t[k]);if(limit!==null&&value>limit)return {code:k,reason:"Ograniczenie "+limit+" "+unit+"; Twój pojazd: "+value+" "+unit+".",law:"Oznakowanie ograniczenia parametrów pojazdu"};}
  return null;
 }
 function speedLimit(t,v,rev=false){
  if(Object.keys(t).some(k=>k.startsWith("maxspeed")&&(k.endsWith(":conditional")||k.includes(":lanes"))))return null;
  const dir=rev?"backward":"forward",type=roadType(t),z=t["zone:traffic"]||t["source:maxspeed"]||t["maxspeed:type"]||"";
  const raw=t["maxspeed:"+v.type+":"+dir]??t["maxspeed:"+v.type]??t["maxspeed:"+dir]??t.maxspeed;
  let posted=num(raw);
  if(t.highway?.endsWith("_link")&&posted===null&&!t.training_zone)return null;
  const urban=z==="PL:urban"||t.training_zone==="urban",rural=z==="PL:rural"||t.training_zone==="rural",living=t.highway==="living_street";
  const divided=t.training_divided==="yes"||t.dual_carriageway==="yes"||t.oneway==="yes"&&type==="expressway"&&Number(t.lanes)>=2;
  const light=["motorcar","motorcycle"].includes(v.type)&&!v.trailer;
  let limit=living?20:type==="motorway"?(light?140:80):type==="expressway"?(light?(divided?120:100):80):urban?50:rural?(light?(divided?100:90):(divided?80:70)):null;
  if(type==="expressway"&&light&&!divided&&t.training_single!=="yes"&&t.dual_carriageway!=="no"&&posted===null)return null;
  if(posted!==null){
   if(light)limit=limit===null||urban?posted:Math.min(limit,posted);
   else if(limit!==null)limit=Math.min(limit,posted);
   else if(posted<=50)limit=posted;
   else return null;
  }
  if(v.type==="agricultural")limit=limit===null?null:Math.min(limit,40);
  if(v.type==="moped"||v.cat==="AM")limit=limit===null?null:Math.min(limit,45);
  return limit;
 }
 function assess(s,kmh,lim,dt){
  if(lim===null||kmh<=lim+1){s.over=0;s.clear=(s.clear||0)+dt;if(s.clear>=1)s.event=null;return;}
  s.clear=0;s.over=(s.over||0)+dt;if(s.over<=.5&&!s.event)return;
  if(!s.event||s.event.limit!==lim){s.event={limit:lim,peak:0,points:0};s.events.push(s.event);}
  const e=s.event;e.peak=Math.max(e.peak,Math.round(kmh));const delta=e.peak-lim,p=delta<=10?5:delta<=20?10:delta<=30?15:delta<=40?20:30;
  s.score=Math.max(0,s.score-Math.max(0,p-e.points));e.points=Math.max(e.points,p);e.roadPenalty=e.points;e.msg=e.peak+" km/h / limit "+lim+" km/h · przekroczenie o "+delta+" km/h · −"+e.points+" pkt";
 }
 return {vehicles,roadType,access,speedLimit,assess};
}
function journey(){
 const TANK=50,RESERVE=60,GOAL=1000,REFUEL_COST=10,TOW_COST=100;
 function rate(v){const base={moped:2.5,quad:4,motorcycle:5,motorcar:7,hgv:28,bus:24,agricultural:30}[v.type]||7;return base*(v.trailer?1.2:1);}
 function fresh(v,reserve=false){const consumption=rate(v);return {fuel:reserve?consumption*RESERVE/100:TANK,consumption,earned:0,gameLost:0,gameWon:false,tow:false,refuels:0};}
 const available=s=>Math.max(0,s.fuel/s.consumption*100000);
 const reserve=s=>available(s)<=RESERVE*1000+0.0001;
 const range=s=>Math.max(0,Math.ceil(available(s)/1000-1e-8));
 const points=s=>Math.max(0,s.earned-s.gameLost-s.events.reduce((n,e)=>n+(e.roadPenalty||0),0));
 function advance(s,metres){const d=Math.min(Math.max(0,metres),available(s));s.dist+=d;s.fuel=Math.max(0,s.fuel-d*s.consumption/100000);
  const km=s.dist/1000+1e-9;s.earned=Math.floor(km/10)*50+Math.floor(km/50)*100+Math.floor(km/100)*500;
  return d;}
 function refuel(s,station,stopped){if(s.tow||s.gameWon||!station||!stopped||s.fuel>=TANK-.01)return false;
  s.fuel=TANK;s.refuels++;s.gameLost+=REFUEL_COST;s.events.push({msg:"Tankowanie do 50 l · −"+REFUEL_COST+" pkt gry"});return true;}
 function outcome(s){if(s.tow)return "tow";if(s.gameWon)return "win";
  if(s.fuel<1e-8){s.fuel=0;s.tow=true;s.gameLost+=TOW_COST;s.events.push({msg:"Brak paliwa. Laweta · −"+TOW_COST+" pkt gry. Rozpocznij kurs od nowa."});return "tow";}
  if(points(s)>=GOAL){s.gameWon=true;s.events.push({msg:"Zwycięstwo! Osiągnięto 1000 pkt gry."});return "win";}return null;}
 return {TANK,RESERVE,GOAL,REFUEL_COST,TOW_COST,rate,fresh,available,reserve,range,points,advance,refuel,outcome};
}


function worldEngine(){
 const R=rules(),F=journey(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ang=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const SIZE=100000,WORLD_VERSION=3;
 const roads=[],nodes=[],stations=[],crossings=[],signs=[],hazards=[],keys=new Map(),raw=[];
 const towns=[],roundabouts=[],parkingAreas=[];const townNames=["Brzeziny","Nowe Łąki","Wierzbica","Sosnowe Pole","Różanów","Zielone Wzgórza","Dębowy Las","Jasny Brzeg","Kalinów","Zacisze","Kamienne Łąki","Borki"];
 let ti=0;for(const y of [22000,50000,78000])for(const x of [14000,38000,62000,86000])towns.push({id:ti,name:townNames[ti++],x,y,left:x-1000,right:x+1000,top:y-600,bottom:y+600});
 const townAt=(x,y)=>towns.find(t=>x>=t.left&&x<=t.right&&y>=t.top&&y<=t.bottom)||null;
 const urban=(x,y)=>!!townAt(x,y);
 // Water is placed entirely inside rural blocks; ordinary roads do not cross the lakes.
 const lakes=[{x:23500,y:30500,rx:4300,ry:2700},{x:72000,y:42500,rx:3400,ry:2400},{x:50000,y:85000,rx:3100,ry:1900}];
 const forests=[{x:6500,y:14500,rx:4800,ry:4600},{x:27000,y:13000,rx:7600,ry:3800},{x:52000,y:12500,rx:7500,ry:4200},{x:76000,y:15000,rx:7000,ry:4500},{x:94500,y:29000,rx:3500,ry:6800},{x:50000,y:41000,rx:8000,ry:4300},{x:25500,y:42000,rx:6500,ry:3600},{x:7000,y:62000,rx:4500,ry:6000},{x:26500,y:63000,rx:7400,ry:5000},{x:74000,y:65000,rx:8000,ry:4700},{x:50000,y:96000,rx:8500,ry:3000},{x:95500,y:90000,rx:3500,ry:7000}];
 const inside=(p,x,y)=>((x-p.x)/p.rx)**2+((y-p.y)/p.ry)**2<=1;
 function landAt(x,y){if(x<0||x>SIZE||y<0||y>SIZE)return "boundary";if(urban(x,y))return "town";if(lakes.some(p=>inside(p,x,y)))return "water";if(forests.some(p=>inside(p,x,y)))return "forest";return (Math.floor(x/900)+Math.floor(y/1200))%3===0?"meadow":"field";}
 function line(name,p,o={}){for(let i=1;i<p.length;i++)raw.push({name,a:p[i-1],b:p[i],o});}
 const H=(name,y,xs,o)=>line(name,xs.map(x=>[x,y]),o),V=(name,x,ys,o)=>line(name,ys.map(y=>[x,y]),o);
 const xs=[1000,14000,38000,62000,86000,99000],ys=[8000,22000,36000,50000,64000,78000,92000,99000];
 const ruralNames=["Droga Północna","Droga Leśna","Droga Jeziorna","Droga Dolinna","Droga Polna","Droga Wzgórz","Droga Łąkowa","Obwodnica Południowa"];
 ys.forEach((y,i)=>H(ruralNames[i],y,xs));
 xs.forEach((x,i)=>V(i===0?"Obwodnica Zachodnia":i===xs.length-1?"Obwodnica Wschodnia":"Droga Regionalna "+i,x,i===0||i===xs.length-1?[1000,4000,...ys]:ys.slice(0,-1)));
 H("Droga Nadleśna",4000,xs);H("Obwodnica Północna",1000,xs);for(const x of xs.slice(1,-1))V("Droga do lasu",x,[1000,4000]);
 const names=["Zachodnia","Kwiatowa","Szkolna","Parkowa","Ratuszowa","Główna","Ogrodowa","Rynkowa","Kolejowa","Sportowa","Wschodnia"];
 for(const t of towns){
  const cx=Array.from({length:11},(_,i)=>t.left+i*200),cy=Array.from({length:7},(_,i)=>t.top+i*200);
  for(let i=0;i<cx.length;i++)V("ul. "+names[i],cx[i],cy,{slow:i===2,truckBan:i===7});
  for(let i=0;i<cy.length;i++){if(i===3)continue;H("ul. "+["Północna","Dworcowa","Szkolna","Główna","Lipowa","Słoneczna","Południowa"][i],cy[i],cx,{slow:i===2});}
  // Separate one-way connecting alleys, not a one-way whole city.
  line("ul. Jednokierunkowa",[[t.x-800,t.y+400],[t.x-700,t.y+480],[t.x-600,t.y+400]],{oneway:true,localOneWay:true,width:4.5,limit:30});
  // A three-approach roundabout, with a continuous anticlockwise carriageway.
  const rr=14,rx=t.x+1280,ry=t.y+200,ring=[];
  for(let i=0;i<=16;i++){const a=Math.PI-i*Math.PI/8;ring.push([rx+Math.cos(a)*rr,ry+Math.sin(a)*rr]);}
  line("Rondo "+t.name,ring,{roundabout:true,oneway:true,width:5.5,limit:30});
  line("ul. Rondo Zachód",[[t.right,t.y+200],ring[0]],{limit:30,width:8});
  line("ul. Rondo Północ",[ring[12],[rx,t.y]],{limit:30,width:8});
  line("ul. Rondo Południe",[ring[4],[rx,t.y+400],[t.right,t.y+400]],{limit:30,width:8});
  roundabouts.push({x:rx,y:ry,r:rr,id:t.id});
  line("ul. Ślepa",[[t.x-800,t.y-600],[t.x-800,t.y-690],[t.x-720,t.y-690]],{deadend:true,width:6,limit:20});
  line("Parking "+t.name,[[t.x-200,t.y-600],[t.x-200,t.y-650],[t.x-150,t.y-650],[t.x-150,t.y-675],[t.x-200,t.y-675],[t.x-200,t.y-650]],{parking:true,width:8,limit:20});
  parkingAreas.push({x:t.x-175,y:t.y-660,name:t.name});
  // A locally closed construction shortcut. The ordinary grid stays available.
  line("Roboty drogowe",[[t.x+600,t.y+200],[t.x+700,t.y+260],[t.x+800,t.y+200]],{works:true,width:6,limit:20,closed:true});
  // Authored underpasses/narrow bridges with matching restrictions and a legal alternative route.
  line("ul. Pod Mostem",[[t.x+400,t.y+400],[t.x+500,t.y+480],[t.x+600,t.y+400]],{underpass:true,width:6,limit:30,maxheight:"3"});
  line("Most Lokalny",[[t.x-400,t.y-400],[t.x-300,t.y-480],[t.x-200,t.y-400]],{bridge:true,width:5.6,limit:30,maxweight:"7"});
  line("ul. Wąska",[[t.x+400,t.y-400],[t.x+500,t.y-480],[t.x+600,t.y-400]],{narrow:true,width:3.0,limit:20,maxwidth:"2.2"});
  // Each village has a school crossing and a physical speed bump on a local street.
  line("ul. Przy Szkole",[[t.x-600,t.y+200],[t.x-500,t.y+260],[t.x-400,t.y+200]],{school:true,width:7,limit:30});
  line("ul. Osiedlowa",[[t.x+200,t.y+200],[t.x+300,t.y+260],[t.x+400,t.y+200]],{bump:true,width:7,limit:20});
 }
 // Grade-separated motorway corridor: paired carriageways and real access roads;
 // normal north/south travel passes around its ends. No perpendicular road at grade.
 const east=6014,west=5986,interchanges=Array.from({length:10},(_,i)=>8000+i*9000);
 const eastXs=[3000,...interchanges.flatMap(x=>[x-650,x+650]),97000];
 H("A1 · autostrada treningowa",east,eastXs,{motorway:true,oneway:true,width:8});
 H("A1 · autostrada treningowa",west,[...eastXs].reverse(),{motorway:true,oneway:true,width:8});
 for(const x of interchanges){
  line("Zjazd A1",[[x-650,east],[x-240,6900],[x,8000]],{ramp:true,oneway:true,width:4.5});
  line("Wjazd A1",[[x,8000],[x+240,6900],[x+650,east]],{ramp:true,oneway:true,width:4.5});
  line("Zjazd A1",[[x+650,west],[x+240,5100],[x,4000]],{ramp:true,oneway:true,width:4.5});
  line("Wjazd A1",[[x,4000],[x-240,5100],[x-650,west]],{ramp:true,oneway:true,width:4.5});
 }
 line("Wjazd A1",[[1000,8000],[2000,7000],[3000,east]],{ramp:true,oneway:true,width:4.5});
 line("Zjazd A1",[[97000,east],[98000,7000],[99000,8000]],{ramp:true,oneway:true,width:4.5});
 line("Wjazd A1",[[99000,4000],[98000,5000],[97000,west]],{ramp:true,oneway:true,width:4.5});
 line("Zjazd A1",[[3000,west],[2000,5000],[1000,4000]],{ramp:true,oneway:true,width:4.5});
 // An independent expressway along the southern perimeter. Approaches do not
 // cross its through carriageways at grade; local roads bypass either end.
 const sy=96014,sn=95986;
 H("S7 · droga ekspresowa",sy,eastXs,{expressway:true,oneway:true,width:8});
 H("S7 · droga ekspresowa",sn,[...eastXs].reverse(),{expressway:true,oneway:true,width:8});
 for(const x of interchanges){
  line("Zjazd S7",[[x-650,sy],[x-240,97500],[x,99000]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
  line("Wjazd S7",[[x,99000],[x+240,97500],[x+650,sy]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
  line("Zjazd S7",[[x+650,sn],[x+240,94000],[x,92000]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
  line("Wjazd S7",[[x,92000],[x-240,94000],[x-650,sn]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
 }
 line("Wjazd S7",[[1000,99000],[2000,97800],[3000,sy]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
 line("Zjazd S7",[[97000,sy],[98000,97800],[99000,99000]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
 line("Wjazd S7",[[99000,92000],[98000,93800],[97000,sn]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
 line("Zjazd S7",[[3000,sn],[2000,93800],[1000,92000]],{expressRamp:true,ramp:true,oneway:true,width:4.5});
 function station(x,y,vertical,n){
  const p=vertical?[[x,y+20],[x+18,y+20],[x+18,y-20],[x,y-20]]:[[x-20,y],[x-20,y+18],[x+20,y+18],[x+20,y]];
  line("Stacja paliw "+n,p,{station:true,width:8});stations.push({x:vertical?x+18:x,y:vertical?y:y+18,n});
 }
 for(const t of towns)station(t.x,t.y+550,true,t.id+1);
 for(let i=0;i<interchanges.length;i++)station(interchanges[i]+80,8000,false,13+i);
 // Curving woodland routes with wildlife crossing; each route connects to the rural grid.
 for(const [y,row] of [[8000,0],[36000,1],[64000,2]]){
  for(let i=0;i<4;i++){const x=xs[i];const right=xs[i+1],mid=(x+right)/2;const dy=row===1?-1900:1900;
   line("Droga przez las "+(row*4+i+1),[[x,y],[x+1100,y+dy],[mid,y+dy*1.25],[right-1100,y+dy],[right,y]],{wildlife:true,limit:70});
  }
 }
 const cuts=raw.map(()=>[0,1]),eps=1e-6;
 function param(s,p){let x=s.b[0]-s.a[0],y=s.b[1]-s.a[1];return ((p[0]-s.a[0])*x+(p[1]-s.a[1])*y)/(x*x+y*y);}
 const rawCells=new Map(),BIN=2000;
 const boundsKeys=(x1,y1,x2,y2,size)=>{const out=[];for(let x=Math.floor(x1/size);x<=Math.floor(x2/size);x++)for(let y=Math.floor(y1/size);y<=Math.floor(y2/size);y++)out.push(x+":"+y);return out;};
 const rawKeys=s=>boundsKeys(Math.min(s.a[0],s.b[0]),Math.min(s.a[1],s.b[1]),Math.max(s.a[0],s.b[0]),Math.max(s.a[1],s.b[1]),BIN);
 raw.forEach((s,i)=>{for(const key of rawKeys(s)){if(!rawCells.has(key))rawCells.set(key,[]);rawCells.get(key).push(i);}});
 for(let i=0;i<raw.length;i++)for(const j of new Set(rawKeys(raw[i]).flatMap(key=>rawCells.get(key)||[]).filter(j=>j>i))){
  const a=raw[i],b=raw[j],rx=a.b[0]-a.a[0],ry=a.b[1]-a.a[1],sx=b.b[0]-b.a[0],sy=b.b[1]-b.a[1],qx=b.a[0]-a.a[0],qy=b.a[1]-a.a[1],d=rx*sy-ry*sx;
  if(Math.abs(d)>eps){const t=(qx*sy-qy*sx)/d,u=(qx*ry-qy*rx)/d;if(t>=-eps&&t<=1+eps&&u>=-eps&&u<=1+eps){cuts[i].push(clamp(t,0,1));cuts[j].push(clamp(u,0,1));}}
  else if(Math.abs(qx*ry-qy*rx)<eps){for(const p of [a.a,a.b]){const u=param(b,p);if(u>eps&&u<1-eps)cuts[j].push(u);}for(const p of [b.a,b.b]){const t=param(a,p);if(t>eps&&t<1-eps)cuts[i].push(t);}}
 }
 function node(x,y){const key=Math.round(x*1000)+":"+Math.round(y*1000);if(keys.has(key))return keys.get(key);const n={id:nodes.length,x,y,edges:[],type:null};nodes.push(n);keys.set(key,n);return n;}
 const seen=new Set();
 raw.forEach((s,i)=>{const ts=[...new Set(cuts[i].map(t=>Math.round(t*1e8)/1e8))].sort((a,b)=>a-b);
  const at=t=>node(s.a[0]+(s.b[0]-s.a[0])*t,s.a[1]+(s.b[1]-s.a[1])*t);
  for(let j=1;j<ts.length;j++){
   const A=at(ts[j-1]),B=at(ts[j]),dx=B.x-A.x,dy=B.y-A.y,len=Math.hypot(dx,dy),key=[A.id,B.id].sort((a,b)=>a-b).join(":");if(len<.1||seen.has(key))continue;seen.add(key);
   const o=s.o,u=urban((A.x+B.x)/2,(A.y+B.y)/2)&&!o.motorway&&!o.expressway&&!o.ramp,tag={highway:o.motorway?"motorway":o.expressway?"trunk":o.expressRamp?"trunk_link":o.ramp?"motorway_link":o.station||o.parking?"service":u?"residential":"secondary",training_zone:u?"urban":"rural"};if(o.expressway||o.expressRamp){tag.ref="S7";tag.training_divided="yes";}if(o.roundabout)tag.junction="roundabout";if(o.closed)tag.access="no";
   if(o.oneway)tag.oneway="yes";if(o.ramp)tag.maxspeed="70";if(o.station)tag.maxspeed="20";if(o.slow&&u)tag.maxspeed="30";if(o.truckBan&&u)tag.hgv="no";if(o.limit)tag.maxspeed=String(o.limit);for(const k of ["maxheight","maxweight","maxwidth"])if(o[k])tag[k]=o[k];
   const r={id:roads.length,A,B,dx:dx/len,dy:dy/len,len,a:Math.atan2(dy,dx),width:o.width||9,name:s.name,tag,urban:u,oneway:!!o.oneway,motorway:!!o.motorway,expressway:!!o.expressway,ramp:!!o.ramp,station:!!o.station,feature:o};roads.push(r);A.edges.push(r);B.edges.push(r);
  }
 });
 for(const n of nodes){if(n.edges.some(r=>r.feature.roundabout)){n.type="roundabout";continue;}if(n.edges.filter(r=>!r.station&&!r.motorway&&!r.expressway&&!r.ramp&&!r.feature.parking&&!r.feature.deadend&&!r.feature.works).length>=3){const k=(Math.round(n.x/200)+Math.round(n.y/200))%4;n.type=urban(n.x,n.y)?(k===0?"light":k===1?"stop":k===2?"yield":"equal"):"yield";}}
 const CELL=256,roadCells=new Map();
 function indexItem(map,item,keys){for(const k of keys){if(!map.has(k))map.set(k,[]);map.get(k).push(item);}}
 for(const r of roads)indexItem(roadCells,r,boundsKeys(Math.min(r.A.x,r.B.x)-20,Math.min(r.A.y,r.B.y)-20,Math.max(r.A.x,r.B.x)+20,Math.max(r.A.y,r.B.y)+20,CELL));
 function around(map,x,y,d){return [...new Set(boundsKeys(x-d,y-d,x+d,y+d,CELL).flatMap(k=>map.get(k)||[]))];}
 const roadsNear=(x,y,d=180)=>around(roadCells,x,y,d);
 function direct(r,dir){return {r,dir,from:dir===1?r.A:r.B,to:dir===1?r.B:r.A,a:ang(r.a+(dir===1?0:Math.PI))};}
 function lane(r,dir,d,offset){const u=dir===1?d:r.len-d,o=offset===undefined?(r.ramp||r.feature.roundabout?0:r.width*.25):offset;return {x:r.A.x+r.dx*u-r.dy*o*dir,y:r.A.y+r.dy*u+r.dx*o*dir};}
 function rule(r,dir){const n=direct(r,dir).to;if(!n.type||r.station||r.motorway||r.expressway||r.ramp||r.feature.roundabout)return null;if(n.type==="roundabout")return "yield";if(n.type==="light"||n.type==="equal")return n.type;if(Math.abs(r.dy)>.7)return n.type;return null;}
 function addSign(r,dir,d,code,value){const p=lane(r,dir,clamp(d,0,r.len),r.width/2+1.7);signs.push({...p,code,value,r,dir,distance:clamp(d,0,r.len)});}
 for(const r of roads)for(const dir of r.oneway?[1]:[1,-1]){
  const n=direct(r,dir),pr=n.from.edges.filter(x=>x!==r),q=rule(r,dir),fromTown=townAt(n.from.x,n.from.y),toTown=townAt(n.to.x,n.to.y);
  if(q==="stop"||q==="yield"||q==="light")addSign(r,dir,r.len-8,q==="stop"?"B-20":q==="yield"?"A-7":"S-1",n.to.id);
  if(q==="equal"&&r.len>35)addSign(r,dir,r.len-27,"A-5",n.to.id);
    if(n.to.type&&(n.to.type==="stop"||n.to.type==="yield")&&q===null&&!r.motorway&&!r.expressway&&!r.ramp&&!r.station&&r.len>30){addSign(r,dir,Math.min(18,r.len-10),"D-1");if(!r.urban&&r.len>350)addSign(r,dir,r.len-180,"A-6a");}
  if(q==="equal"&&Math.abs(r.dx)>.7&&pr.some(x=>Math.abs(x.dx)>.7&&(direct(x,x.B===n.from?1:-1).from.type==="stop"||direct(x,x.B===n.from?1:-1).from.type==="yield")))addSign(r,dir,r.len-15,"D-2");
  if(n.to.type==="roundabout"&&!r.feature.roundabout&&r.len>15){addSign(r,dir,r.len-9,"C-12");if(r.len>65)addSign(r,dir,r.len-45,"A-8");}
  if(r.feature.deadend&&pr.some(x=>!x.feature.deadend))addSign(r,dir,4,"D-4a");
  if(r.feature.parking&&pr.some(x=>!x.feature.parking))addSign(r,dir,5,"D-18");
  if(r.feature.works&&pr.some(x=>!x.feature.works)){addSign(r,dir,5,"B-1");for(const approach of pr.filter(x=>x.len>40&&!x.feature.works)){const ad=approach.B===n.from?1:-1;addSign(approach,ad,approach.len-25,"A-14");}}
  if(pr.some(x=>x.urban!==r.urban)&&!r.station&&!r.motorway&&!r.ramp){
   const t=fromTown||toTown||towns.reduce((a,b)=>Math.hypot(b.x-n.from.x,b.y-n.from.y)<Math.hypot(a.x-n.from.x,a.y-n.from.y)?b:a);
   addSign(r,dir,5,r.urban?"D-42":"D-43");addSign(r,dir,11,r.urban?"E-17a":"E-18a",t.name);
  }
  if(r.tag.maxspeed&&!r.station&&pr.some(x=>x.tag.maxspeed!==r.tag.maxspeed))addSign(r,dir,14,"B-33",r.tag.maxspeed);
  if(r.tag.hgv==="no"&&pr.some(x=>x.tag.hgv!=="no"))addSign(r,dir,20,"B-5");
  if(r.ramp&&r.name==="Wjazd A1"&&pr.some(x=>!x.ramp&&!x.motorway))addSign(r,dir,7,"D-9");
  if(r.ramp&&r.name==="Zjazd A1"&&pr.some(x=>x.motorway))addSign(r,dir,7,"D-10");
  if(r.feature.expressRamp&&r.name==="Wjazd S7"&&pr.some(x=>!x.ramp&&!x.expressway))addSign(r,dir,7,"D-7");
  if(r.feature.expressRamp&&r.name==="Zjazd S7"&&pr.some(x=>x.expressway))addSign(r,dir,7,"D-8");
  if(r.station&&pr.some(x=>!x.station))addSign(r,dir,4,"D-23");
  if(r.feature.localOneWay&&pr.some(x=>!x.feature.localOneWay))addSign(r,dir,5,"D-3");
  for(const [key,code] of [["maxheight","B-16"],["maxweight","B-18"],["maxwidth","B-15"]])if(r.tag[key]&&pr.some(x=>x.tag[key]!==r.tag[key]))addSign(r,dir,6,code,r.tag[key]);
 }
 for(const r of roads.filter(r=>r.feature.localOneWay&&r.B.edges.some(x=>!x.feature.localOneWay)))addSign(r,-1,5,"B-2");
 function addCross(r,d,school=false){
  const p=lane(r,1,d,0);crossings.push({id:crossings.length,r,d,...p,phase:(r.id%7)*2,school});
  for(const dir of [1,-1]){const ahead=dir===1?d:r.len-d;addSign(r,dir,ahead-4,"D-6");if(school)addSign(r,dir,ahead-18,"A-17");}
 }
 for(const r of roads.filter(r=>r.urban&&!r.station&&!r.oneway&&r.len>70&&(r.id%3===0||r.feature.school)))addCross(r,r.len*.55,!!r.feature.school);
 for(const r of roads.filter(r=>r.feature.bump&&r.len>30&&r.A.edges.some(x=>!x.feature.bump))){
  const d=r.len*.55,p=lane(r,1,d,0);hazards.push({id:hazards.length,type:"bump",r,d,...p});addSign(r,1,d-20,"A-11a");addSign(r,-1,r.len-d-20,"A-11a");
 }
 // One wildlife crossing per independent forest route, with an actual moving animal.
 const wildNames=new Set();
 for(const r of roads.filter(r=>r.feature.wildlife&&r.len>500)){if(wildNames.has(r.name))continue;wildNames.add(r.name);const d=r.len*.5,p=lane(r,1,d,0);hazards.push({id:hazards.length,type:"wildlife",r,d,...p,phase:(r.id%13)*4});addSign(r,1,d-150,"A-18b");addSign(r,-1,r.len-d-150,"A-18b");}
 const signCells=new Map(),crossCells=new Map(),hazardCells=new Map();
 for(const [arr,map] of [[signs,signCells],[crossings,crossCells],[hazards,hazardCells]])for(const item of arr)indexItem(map,item,[Math.floor(item.x/CELL)+":"+Math.floor(item.y/CELL)]);
 const signsNear=(x,y,d)=>around(signCells,x,y,d),hazardsNear=(x,y,d)=>around(hazardCells,x,y,d);
 function signCoverage(){const result={};for(const s of signs){if(!result[s.code])result[s.code]={count:0,sites:new Set()};result[s.code].count++;result[s.code].sites.add(s.r.id);}return Object.fromEntries(Object.entries(result).map(([code,r])=>[code,{count:r.count,sites:r.sites.size}]));}
 function projection(r,x,y){const dx=x-r.A.x,dy=y-r.A.y,t=dx*r.dx+dy*r.dy,u=clamp(t,0,r.len);return {t,u,side:-dx*r.dy+dy*r.dx,dist:Math.hypot(dx-r.dx*u,dy-r.dy*u)};}
 function locate(x,y,a,extra=0){let best=null;for(const r of roadsNear(x,y,20+extra)){if(x<Math.min(r.A.x,r.B.x)-12-extra||x>Math.max(r.A.x,r.B.x)+12+extra||y<Math.min(r.A.y,r.B.y)-12-extra||y>Math.max(r.A.y,r.B.y)+12+extra)continue;const p=projection(r,x,y);if(p.dist>r.width/2+extra)continue;const c=Math.cos(a-r.a),w=p.dist+2*(1-Math.abs(c));if(!best||w<best.w)best={r,...p,dir:c>=0?1:-1,w};}return best;}
 const def=R.vehicles.findIndex(v=>v.cat==="B"),vehicle=i=>R.vehicles[i]||R.vehicles[def];
 function fresh(index=def,reserve=false,spawn="city",bank=0){const v=vehicle(index);let x=14002.25,y=22450,a=-Math.PI/2;
  return {world:WORLD_VERSION,index,spawn:"city",x,y,a,v:0,t:0,dist:0,score:100,events:[],over:0,clear:0,event:null,bank,done:false,braking:false,signal:0,signalAt:0,mode:"touch",wrong:0,wrongFlag:false,off:false,blocked:null,approach:null,pedFlag:null,turnNode:null,hazardSeen:null,traffic:[],...F.fresh(v,reserve)};
 }
 function light(n,t,r){const p=(t+(n.id%4)*4)%44;return Math.abs(r.dy)>.7?(p<16?"green":p<19?"yellow":p<43?"red":"redyellow"):(p>=22&&p<38?"green":p>=38&&p<41?"yellow":p>=21&&p<22?"redyellow":"red");}
 function ped(c,t){const p=(t+c.phase)%28,walking=p>=5&&p<15,ratio=walking?(p-5)/10:p>=15?1:0,s=(ratio-.5)*(c.r.width+4);return {id:c.id,x:c.x-c.r.dy*s,y:c.y+c.r.dx*s,walking,crossing:walking&&Math.abs(s)<c.r.width/2+1};}
 const nearby=(g,d=170)=>around(crossCells,g.x,g.y,d).filter(c=>Math.abs(g.x-c.x)<d&&Math.abs(g.y-c.y)<d);
 function fault(g,p,msg){g.score=Math.max(0,g.score-p);g.events.push({msg,roadPenalty:p,t:g.t});}
 function steer(g,k,dt){const v=vehicle(g.index),gas=!!k.gas&&!k.reverse,reverse=!!k.reverse&&!k.gas,touch=g.mode!=="keyboard";g.braking=!!k.brake||touch&&!gas&&!reverse;
  if(k.brake)g.v-=Math.sign(g.v)*Math.min(Math.abs(g.v),6*dt);
  else if(gas&&g.v>=0)g.v=Math.min(v.top/3.6,g.v+(["hgv","bus","agricultural"].includes(v.type)?1.25:2.1)*dt);
  else if(reverse&&g.v<=0)g.v=Math.max(-3.8,g.v-1.1*dt);
  else g.v-=Math.sign(g.v)*Math.min(Math.abs(g.v),(touch?3.5:.5)*dt);
  const turn=(k.right?1:0)-(k.left?1:0);if(Math.abs(g.v)>.04)g.a=ang(g.a+turn*Math.sign(g.v)*Math.min(.85,Math.abs(g.v)*.23,5.5/Math.max(5,Math.abs(g.v)))*dt);
 }
 function npcPoint(n){return lane(roads[n.road],n.dir,n.d);}
 function traffic(g,dt){
  g.traffic=g.traffic.filter(n=>{const p=npcPoint(n);return Math.hypot(p.x-g.x,p.y-g.y)<220;});
  if(g.traffic.length<8&&Math.floor(g.t*2)!==Math.floor((g.t-dt)*2)){
   for(const r of roadsNear(g.x,g.y,150)){if(g.traffic.length>=8)break;const p=projection(r,g.x,g.y);if(p.dist>105||r.station||r.feature.closed||r.feature.parking||r.len<25)continue;
    const dir=r.oneway?1:((r.id+Math.floor(g.t))%2?1:-1),d=clamp((dir===1?p.u:r.len-p.u)+((r.id%2)?70:-70),8,r.len-8),n={road:r.id,dir,d,v:0,wait:0,color:["#e5b452","#8cb9d6","#d6dbdf","#b66c68"][r.id%4]},pos=npcPoint(n);
    if(Math.hypot(pos.x-g.x,pos.y-g.y)>40&&Math.hypot(pos.x-g.x,pos.y-g.y)<140&&!g.traffic.some(a=>Math.hypot(npcPoint(a).x-pos.x,npcPoint(a).y-pos.y)<14))g.traffic.push(n);
   }
  }
  const people=nearby(g).map(c=>ped(c,g.t));
  for(const n of g.traffic){
   const r=roads[n.road],q=direct(r,n.dir),p=npcPoint(n),left=r.len-n.d,kind=rule(r,n.dir);
   let target=(r.motorway?105:r.expressway?95:r.ramp?45:r.urban?35:65)/3.6;if(r.tag.maxspeed)target=Math.min(target,+r.tag.maxspeed/3.6);
   const red=kind==="light"&&light(q.to,g.t,r)!=="green",wait=(kind==="stop"||kind==="yield"||kind==="equal")&&n.wait<.9;
   if(left<30&&(red||wait))target=Math.min(target,Math.sqrt(Math.max(0,7*(left-7))));
   if(wait&&!red&&left<=7.3&&n.v<.2)n.wait+=dt;
   function ahead(other){const dx=other.x-p.x,dy=other.y-p.y,a=(dx*r.dx+dy*r.dy)*n.dir,b=Math.abs(-dx*r.dy+dy*r.dx);if(a>0&&b<2.5)target=Math.min(target,Math.sqrt(Math.max(0,6*(a-5))));}
   ahead(g);for(const o of g.traffic)if(o!==n)ahead(npcPoint(o));for(const p of people)if(p.crossing)ahead(p);
   n.v=target>n.v?Math.min(target,n.v+1.5*dt):Math.max(target,n.v-4*dt);n.d+=n.v*dt;
   if(n.d>=r.len){const next=q.to.edges.flatMap(x=>x===r?[]:x.A===q.to?[direct(x,1)]:!x.oneway?[direct(x,-1)]:[]).filter(x=>!x.r.station&&!x.r.feature.closed&&!x.r.feature.parking).sort((a,b)=>Math.abs(ang(a.a-q.a))-Math.abs(ang(b.a-q.a)))[0];
    if(next){n.road=next.r.id;n.dir=next.dir;n.d=0;n.wait=0;}else if(!r.oneway){n.dir=-n.dir;n.d=0;n.wait=0;}else{n.d=r.len;n.v=0;}
   }
  }
 }
 function atStation(g){return Math.abs(g.v)<.12&&!!locate(g.x,g.y,g.a)?.r.station&&!!stations.find(s=>Math.hypot(s.x-g.x,s.y-g.y)<10);}
 function refuel(g){return F.refuel(g,atStation(g),Math.abs(g.v)<.12);}
 function signal(g,d){g.signal=g.signal===d?0:d;g.signalAt=g.t;}
 function blink(g){return !!g.signal&&(g.t-g.signalAt)%0.8<.4;}
 function step(g,k,dt,withTraffic=true){
  if(g.done)return;dt=clamp(dt,0,.05);const old=locate(g.x,g.y,g.a),ox=g.x,oy=g.y,oa=g.a,v=vehicle(g.index);g.t+=dt;steer(g,k,dt);
  const travel=Math.min(Math.abs(g.v)*dt,F.available(g))*Math.sign(g.v);g.x+=Math.cos(g.a)*travel;g.y+=Math.sin(g.a)*travel;
  let cur=locate(g.x,g.y,g.a);
  if(cur){const a=R.access(cur.r.tag,v,cur.r.oneway&&cur.dir===-1);if(a?.code&&(!old||old.r!==cur.r||cur.r.oneway&&cur.dir===-1)){if(g.blocked!==cur.r.id)fault(g,30,a.reason);g.blocked=cur.r.id;g.x=ox;g.y=oy;g.v=0;cur=old;}else g.blocked=null;}
  const moved=Math.hypot(g.x-ox,g.y-oy);if(cur)F.advance(g,moved);else{g.fuel=Math.max(0,g.fuel-moved*g.consumption/100000);if(!g.off){fault(g,10,"Zjazd z jezdni");g.off=true;}g.v=clamp(g.v,-2,2);}
  if(cur){
   g.off=false;const r=cur.r,dir=cur.dir,q=direct(r,dir),left=dir===1?r.len-cur.u:cur.u,kmh=Math.abs(g.v)*3.6,limit=R.speedLimit(r.tag,v);
   R.assess(g,kmh,limit,dt);
   const atNode=Math.min(cur.u,r.len-cur.u)<8;
   if(!r.oneway&&!r.station&&!atNode&&cur.side*dir<-.45&&Math.abs(g.v)>1){g.wrong+=dt;if(g.wrong>.65&&!g.wrongFlag){fault(g,25,"Jazda lewym pasem pod prąd (art. 16 PoRD)");g.wrongFlag=true;}}else{g.wrong=0;g.wrongFlag=false;}
   const kind=rule(r,dir),key=r.id+":"+dir;
   if(kind&&left<24&&left>0){
    if(g.approach?.key!==key)g.approach={key,stopped:false,checked:false};
    if(Math.abs(g.v)<.12&&left>=5&&left<=15)g.approach.stopped=true;
    const previous=old?.r===r?(dir===1?r.len-old.u:old.u):left;
    if(left<6&&previous>=6&&!g.approach.checked){g.approach.checked=true;
     if(kind==="stop"&&!g.approach.stopped)fault(g,20,"Brak zatrzymania przed STOP");
     if(kind==="light"&&["red","redyellow"].includes(light(q.to,g.t,r)))fault(g,30,"Wjazd na czerwonym świetle");
     if(kind!=="light"&&g.traffic.some(n=>{const p=npcPoint(n),nr=roads[n.road];return nr!==r&&Math.hypot(p.x-q.to.x,p.y-q.to.y)<12&&n.v>1;}))fault(g,25,"Nieustąpienie pierwszeństwa w strefie konfliktu");
    }
   }else g.approach=null;
   if(old&&old.r!==r&&!r.station&&!old.r.station){const diff=ang(q.a-direct(old.r,old.dir).a);if(Math.abs(diff)>.65&&Math.abs(diff)<2.7&&g.turnNode!==q.from.id){g.turnNode=q.from.id;if(g.signal!==Math.sign(diff)||g.t-g.signalAt<.6)fault(g,5,"Brak odpowiednio wczesnego kierunkowskazu");}}
   for(const c of nearby(g,30)){if(c.r!==r)continue;const p=ped(c,g.t);if(p.crossing&&Math.hypot(g.x-c.x,g.y-c.y)<5&&Math.abs(g.v)>.3&&g.pedFlag!==c.id){fault(g,40,"Nieustąpienie pieszemu");g.pedFlag=c.id;}if(Math.hypot(g.x-c.x,g.y-c.y)>12&&g.pedFlag===c.id)g.pedFlag=null;}
  }
  for(const hazard of hazardsNear(g.x,g.y,45)){
   const distance=Math.hypot(g.x-hazard.x,g.y-hazard.y);
   if(hazard.type==="bump"&&distance<2.2&&Math.abs(g.v)*3.6>20&&g.hazardSeen!==hazard.id){fault(g,10,"Za szybki przejazd przez próg zwalniający");g.v*=.55;g.hazardSeen=hazard.id;}
   if(distance>12&&g.hazardSeen===hazard.id)g.hazardSeen=null;
   if(withTraffic&&hazard.type==="wildlife"){const animal=wildlife(hazard,g.t);if(animal.crossing&&Math.hypot(g.x-animal.x,g.y-animal.y)<1.8){fault(g,100,"Kolizja z dzikim zwierzęciem.");g.done=true;g.v=0;return;}}
  }
  if(withTraffic){traffic(g,dt);if(g.traffic.some(n=>{const p=npcPoint(n);return Math.hypot(p.x-g.x,p.y-g.y)<2.4;})||nearby(g,15).some(c=>{const p=ped(c,g.t);return Math.hypot(p.x-g.x,p.y-g.y)<1.4;})){fault(g,100,"Kolizja — zakończono przejazd.");g.done=true;g.v=0;return;}}
  if(g.x<0||g.x>SIZE||g.y<0||g.y>SIZE){fault(g,100,"Opuszczenie mapy.");g.done=true;g.v=0;return;}
  const outcome=F.outcome(g);if(outcome){g.done=true;g.v=0;if(outcome==="win")g.bank+=F.points(g);}
 }
 function wildlife(h,t){const p=(t+h.phase)%90,active=p>=16&&p<28,ratio=active?(p-16)/12:p>=28?1:0,s=(ratio-.5)*(h.r.width+12);return{x:h.x-h.r.dy*s,y:h.y+h.r.dx*s,crossing:active&&Math.abs(s)<=h.r.width/2+1};}
 function daylight(date=new Date()){
  const day=Math.floor((Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(date.getFullYear(),0,1))/86400000)+1;
  const dec=.409*Math.sin((day-81)*2*Math.PI/365),lat=52*Math.PI/180,half=Math.acos(clamp(-Math.tan(lat)*Math.tan(dec),-1,1))*12/Math.PI;
  const noon=12+(date.getMonth()>=3&&date.getMonth()<=8?1:0),sunrise=noon-half,sunset=noon+half,hour=date.getHours()+date.getMinutes()/60+date.getSeconds()/3600;
  const level=clamp(Math.min((hour-sunrise+.55)/1.1,(sunset+.55-hour)/1.1),0,1);
  return {hour,sunrise,sunset,level,night:level<.35,label:level<.35?"Noc":level<.85?"Zmierzch / świt":"Dzień",clock:String(date.getHours()).padStart(2,"0")+":"+String(date.getMinutes()).padStart(2,"0")};
 }
 return {R,F,SIZE,WORLD_VERSION,towns,lakes,forests,roundabouts,parkingAreas,landAt,roads,nodes,stations,crossings,signs,hazards,roadsNear,signsNear,hazardsNear,signCoverage,daylight,wildlife,defaultVehicle:def,vehicle,fresh,locate,projection,lane,direct,rule,light,ped,nearby,npcPoint,step,atStation,refuel,signal,blink,ang};
}

if(typeof module!=='undefined'&&module.exports)module.exports=worldEngine;
