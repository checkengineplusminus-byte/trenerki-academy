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
 const roads=[],nodes=[],stations=[],crossings=[],signs=[],keys=new Map(),raw=[];
 const urban=(x,y)=>x>=4800&&x<=6800&&y>=4800&&y<=6000;
 function line(name,p,o={}){for(let i=1;i<p.length;i++)raw.push({name,a:p[i-1],b:p[i],o});}
 const H=(name,y,xs,o)=>line(name,xs.map(x=>[x,y]),o),V=(name,x,ys,o)=>line(name,ys.map(y=>[x,y]),o);
 const xs=[400,1800,3600,4800,6800,8400,10000,11600],ys=[400,2000,3600,4800,6000,7600,9400,11800];
 for(const [y,n] of [[400,"Droga Północna"],[2000,"Droga Leśna"],[3600,"Droga Jeziorna"],[7600,"Droga Polna"],[9400,"Droga Dolinna"],[11800,"Droga Południowa"]])H(n,y,xs);
 for(const [x,n] of [[400,"Obwodnica Zachodnia"],[1800,"Droga Sosnowa"],[3600,"Droga Zachodnia"],[8400,"Droga Wschodnia"],[10000,"Droga Wzgórz"],[11600,"Obwodnica Wschodnia"]])V(n,x,ys);
 const cx=[4800,5000,5200,5400,5600,5800,6000,6200,6400,6600,6800],cy=[4800,5000,5200,5400,5600,5800,6000];
 H("ul. Północna",4800,[400,1800,3600,...cx,8400,10000,11600]);
 H("ul. Południowa",6000,[400,1800,3600,...cx,8400,10000,11600]);
 const names=["Zachodnia","Kwiatowa","Szkolna","Parkowa","Główna","Ogrodowa","Rynkowa","Kolejowa","Sportowa","Brzozowa","Wschodnia"];
 for(let i=0;i<cx.length;i++)V("ul. "+names[i],cx[i],i===0||i===4||i===10?[400,2000,3600,...cy,7600,9400]:cy,{slow:i===2,truckBan:i===6});
 for(const [y,n] of [[5000,"ul. Dworcowa"],[5200,"ul. Szkolna"],[5400,"ul. Ratuszowa"],[5600,"ul. Lipowa"],[5800,"ul. Słoneczna"]])H(n,y,cx,{slow:y===5200});
 // Separate, two-lane directional carriageways, deliberately away from ordinary crossings.
 H("A1 · autostrada treningowa",11012,[2000,4000,6000,8000,10000],{motorway:true,oneway:true,width:8});
 line("A1 · autostrada treningowa",[[10000,10988],[8000,10988],[6000,10988],[4000,10988],[2000,10988]],{motorway:true,oneway:true,width:8});
 line("Wjazd A1",[[400,11300],[1500,11300],[2000,11012]],{ramp:true,oneway:true,width:4.5});
 line("Zjazd A1",[[10000,11012],[10500,11300],[11600,11300]],{ramp:true,oneway:true,width:4.5});
 line("Wjazd A1",[[11600,10700],[10500,10700],[10000,10988]],{ramp:true,oneway:true,width:4.5});
 line("Zjazd A1",[[2000,10988],[1500,10700],[400,10700]],{ramp:true,oneway:true,width:4.5});
 function station(x,y,vertical,n){
  const p=vertical?[[x,y+20],[x+18,y+20],[x+18,y-20],[x,y-20]]:[[x-20,y],[x-20,y+18],[x+20,y+18],[x+20,y]];
  line("Stacja paliw "+n,p,{station:true,width:8});stations.push({x:vertical?x+18:x,y:vertical?y:y+18,n});
 }
 station(5600,5950,true,1);station(3600,1900,true,2);station(8200,7600,false,3);station(11600,8300,true,4);station(3200,11800,false,5);station(400,6500,true,6);station(9700,3600,false,7);
 const cuts=raw.map(()=>[0,1]),eps=1e-6;
 function param(s,p){let x=s.b[0]-s.a[0],y=s.b[1]-s.a[1];return ((p[0]-s.a[0])*x+(p[1]-s.a[1])*y)/(x*x+y*y);}
 for(let i=0;i<raw.length;i++)for(let j=i+1;j<raw.length;j++){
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
   const o=s.o,u=urban((A.x+B.x)/2,(A.y+B.y)/2)&&!o.motorway&&!o.ramp,tag={highway:o.motorway?"motorway":o.ramp?"motorway_link":o.station?"service":u?"residential":"secondary",training_zone:u?"urban":"rural"};
   if(o.oneway)tag.oneway="yes";if(o.ramp)tag.maxspeed="70";if(o.station)tag.maxspeed="20";if(o.slow&&u)tag.maxspeed="30";if(o.truckBan&&u)tag.hgv="no";
   const r={id:roads.length,A,B,dx:dx/len,dy:dy/len,len,a:Math.atan2(dy,dx),width:o.width||9,name:s.name,tag,urban:u,oneway:!!o.oneway,motorway:!!o.motorway,ramp:!!o.ramp,station:!!o.station};roads.push(r);A.edges.push(r);B.edges.push(r);
  }
 });
 for(const n of nodes){if(n.edges.filter(r=>!r.station&&!r.motorway&&!r.ramp).length>=3){const k=(Math.round(n.x/200)+Math.round(n.y/200))%4;n.type=urban(n.x,n.y)?(k===0?"light":k===1?"stop":k===2?"yield":"equal"):"yield";}}
 function direct(r,dir){return {r,dir,from:dir===1?r.A:r.B,to:dir===1?r.B:r.A,a:ang(r.a+(dir===1?0:Math.PI))};}
 function lane(r,dir,d,offset){const u=dir===1?d:r.len-d,o=offset===undefined?(r.ramp?0:r.width*.25):offset;return {x:r.A.x+r.dx*u-r.dy*o*dir,y:r.A.y+r.dy*u+r.dx*o*dir};}
 function rule(r,dir){const n=direct(r,dir).to;if(!n.type||r.station||r.motorway||r.ramp)return null;if(n.type==="light"||n.type==="equal")return n.type;if(Math.abs(r.dy)>.7)return n.type;return null;}
 function addSign(r,dir,d,code,value){const p=lane(r,dir,clamp(d,0,r.len),r.width/2+1.7);signs.push({...p,code,value,r,dir});}
 for(const r of roads)for(const dir of r.oneway?[1]:[1,-1]){
  const n=direct(r,dir),pr=n.from.edges.filter(x=>x!==r),q=rule(r,dir);
  if(q==="stop"||q==="yield"||q==="light")addSign(r,dir,r.len-8,q==="stop"?"B-20":q==="yield"?"A-7":"S-1",n.to.id);
  if(pr.some(x=>x.urban!==r.urban)&&!r.station){addSign(r,dir,5,r.urban?"D-42":"D-43");addSign(r,dir,11,r.urban?"E-17a":"E-18a");}
  if(r.tag.maxspeed&&!r.station&&pr.some(x=>x.tag.maxspeed!==r.tag.maxspeed))addSign(r,dir,14,"B-33",r.tag.maxspeed);
  if(r.tag.hgv==="no"&&pr.some(x=>x.tag.hgv!=="no"))addSign(r,dir,20,"B-5");
  if(r.ramp&&r.name==="Wjazd A1"&&pr.some(x=>!x.ramp&&!x.motorway))addSign(r,dir,7,"D-9");
  if(r.ramp&&r.name==="Zjazd A1"&&pr.some(x=>x.motorway))addSign(r,dir,7,"D-10");
  if(r.station&&pr.some(x=>!x.station))addSign(r,dir,4,"D-23");
 }
 for(const r of roads.filter(r=>r.urban&&!r.station&&r.len>70&&r.id%3===0)){const d=r.len*.55,p=lane(r,1,d,0);crossings.push({id:crossings.length,r,d,...p,phase:(r.id%7)*2});addSign(r,1,d-7,"D-6");addSign(r,-1,r.len-d-7,"D-6");}
 function projection(r,x,y){const dx=x-r.A.x,dy=y-r.A.y,t=dx*r.dx+dy*r.dy,u=clamp(t,0,r.len);return {t,u,side:-dx*r.dy+dy*r.dx,dist:Math.hypot(dx-r.dx*u,dy-r.dy*u)};}
 function locate(x,y,a,extra=0){let best=null;for(const r of roads){if(x<Math.min(r.A.x,r.B.x)-12-extra||x>Math.max(r.A.x,r.B.x)+12+extra||y<Math.min(r.A.y,r.B.y)-12-extra||y>Math.max(r.A.y,r.B.y)+12+extra)continue;const p=projection(r,x,y);if(p.dist>r.width/2+extra)continue;const c=Math.cos(a-r.a),w=p.dist+2*(1-Math.abs(c));if(!best||w<best.w)best={r,...p,dir:c>=0?1:-1,w};}return best;}
 const def=R.vehicles.findIndex(v=>v.cat==="B"),vehicle=i=>R.vehicles[i]||R.vehicles[def];
 function fresh(index=def,reserve=false,spawn="city",bank=0){const v=vehicle(index);let x=5602.25,y=5900,a=-Math.PI/2;
  if(spawn==="country"){x=4000;y=2002.25;a=0;}
  if(spawn==="highway"&&!R.access({highway:"motorway"},v)?.code){x=2050;y=11014;a=0;}
  return {world:2,index,spawn,x,y,a,v:0,t:0,dist:0,score:100,events:[],over:0,clear:0,event:null,bank,done:false,braking:false,signal:0,signalAt:0,mode:"touch",wrong:0,wrongFlag:false,off:false,blocked:null,approach:null,pedFlag:null,turnNode:null,traffic:[],...F.fresh(v,reserve)};
 }
 function light(n,t,r){const p=(t+(n.id%4)*4)%44;return Math.abs(r.dy)>.7?(p<16?"green":p<19?"yellow":p<43?"red":"redyellow"):(p>=22&&p<38?"green":p>=38&&p<41?"yellow":p>=21&&p<22?"redyellow":"red");}
 function ped(c,t){const p=(t+c.phase)%28,walking=p>=5&&p<15,ratio=walking?(p-5)/10:p>=15?1:0,s=(ratio-.5)*(c.r.width+4);return {id:c.id,x:c.x-c.r.dy*s,y:c.y+c.r.dx*s,walking,crossing:walking&&Math.abs(s)<c.r.width/2+1};}
 const nearby=(g,d=170)=>crossings.filter(c=>Math.abs(g.x-c.x)<d&&Math.abs(g.y-c.y)<d);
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
   for(const r of roads){if(g.traffic.length>=8)break;const p=projection(r,g.x,g.y);if(p.dist>105||r.station||r.len<25)continue;
    const dir=r.oneway?1:((r.id+Math.floor(g.t))%2?1:-1),d=clamp((dir===1?p.u:r.len-p.u)+((r.id%2)?70:-70),8,r.len-8),n={road:r.id,dir,d,v:0,wait:0,color:["#e5b452","#8cb9d6","#d6dbdf","#b66c68"][r.id%4]},pos=npcPoint(n);
    if(Math.hypot(pos.x-g.x,pos.y-g.y)>40&&Math.hypot(pos.x-g.x,pos.y-g.y)<140&&!g.traffic.some(a=>Math.hypot(npcPoint(a).x-pos.x,npcPoint(a).y-pos.y)<14))g.traffic.push(n);
   }
  }
  const people=nearby(g).map(c=>ped(c,g.t));
  for(const n of g.traffic){
   const r=roads[n.road],q=direct(r,n.dir),p=npcPoint(n),left=r.len-n.d,kind=rule(r,n.dir);
   let target=(r.motorway?95:r.ramp?45:r.urban?35:65)/3.6;if(r.tag.maxspeed)target=Math.min(target,+r.tag.maxspeed/3.6);
   const red=kind==="light"&&light(q.to,g.t,r)!=="green",wait=(kind==="stop"||kind==="yield"||kind==="equal")&&n.wait<.9;
   if(left<30&&(red||wait))target=Math.min(target,Math.sqrt(Math.max(0,7*(left-7))));
   if(wait&&!red&&left<=7.3&&n.v<.2)n.wait+=dt;
   function ahead(other){const dx=other.x-p.x,dy=other.y-p.y,a=(dx*r.dx+dy*r.dy)*n.dir,b=Math.abs(-dx*r.dy+dy*r.dx);if(a>0&&b<2.5)target=Math.min(target,Math.sqrt(Math.max(0,6*(a-5))));}
   ahead(g);for(const o of g.traffic)if(o!==n)ahead(npcPoint(o));for(const p of people)if(p.crossing)ahead(p);
   n.v=target>n.v?Math.min(target,n.v+1.5*dt):Math.max(target,n.v-4*dt);n.d+=n.v*dt;
   if(n.d>=r.len){const next=q.to.edges.flatMap(x=>x===r?[]:x.A===q.to?[direct(x,1)]:!x.oneway?[direct(x,-1)]:[]).filter(x=>!x.r.station).sort((a,b)=>Math.abs(ang(a.a-q.a))-Math.abs(ang(b.a-q.a)))[0];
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
  if(withTraffic){traffic(g,dt);if(g.traffic.some(n=>{const p=npcPoint(n);return Math.hypot(p.x-g.x,p.y-g.y)<2.4;})||nearby(g,15).some(c=>{const p=ped(c,g.t);return Math.hypot(p.x-g.x,p.y-g.y)<1.4;})){fault(g,100,"Kolizja — zakończono przejazd.");g.done=true;g.v=0;return;}}
  if(g.x<0||g.x>12000||g.y<0||g.y>12200){fault(g,100,"Opuszczenie mapy.");g.done=true;g.v=0;return;}
  const outcome=F.outcome(g);if(outcome){g.done=true;g.v=0;if(outcome==="win")g.bank+=F.points(g);}
 }
 return {R,F,roads,nodes,stations,crossings,signs,defaultVehicle:def,vehicle,fresh,locate,projection,lane,direct,rule,light,ped,nearby,npcPoint,step,atStation,refuel,signal,blink,ang};
}

if(typeof module!=='undefined'&&module.exports)module.exports=worldEngine;
