/* POI index is built once per map, then projected in the same heading as GPS. */
var drivingAtlas=(function(){
 "use strict";
 const key={
  frog:["Pod Żabką","#126637","M3 12q-2-9 5-9l3 3h2l3-3q7 0 5 9a9 8 0 1 1-18 0M7 8h1M16 8h1M8 14q4 5 8 0"],
  restaurant:["Restauracje","#b83c26","M5 3v6q0 3 3 3t3-3V3M8 3v18M19 3c-3 0-4 5-4 10h4M19 3v18"],
  fuel:["Stacje CPN","#09695e","M3 21h13M5 21V4h10v17M5 11h10M15 13q3 0 3 3t2 2q1 0 1-2V9l-3-4M21 9h-2V7"],
  icecream:["Lodziarnie","#ac3970","M7 12l5 10 5-10M6 12a2 2 0 0 1 0-4a6 6 0 0 1 12 0a2 2 0 0 1 0 4z"],
  shop:["Sklepy","#355c98","M4 8h16l-1 13H5zM8 10V7a4 4 0 1 1 8 0v3"],
  kiosk:["Kioski","#835423","M3 8l2-5h14l2 5zM5 8v13h14V8M5 16h14M14 12v4M17 13v3"],
  paint:["Lakiernie","#783f98","M3 4h14v6H3zM17 7h4v6l-10 1v3M10 17h2v4h-2z"],
  dealer:["Komisy","#895228","M3 12h18v6H3zM4 12l3-7h10l3 7M6 18v2m12-2v2M6 15h2m8 0h2"],
  bus:["Przystanki","#255b80","M5 4q7-2 14 0v14H5zM5 12h14M8 18v2m8-2v2M8 15h1m6 0h1"],
  word:["WORD","#174b7c","M3 5l4 14 5-10 5 10 4-14"],
  maneuver:["Plac manewrowy","#8b5b13","M7 20V4h10v16M10 16h4M12 6v2m0 3v1"],
  other:["Pozostałe miejsca","#465a43","M12 22Q4 13 4 10a8 8 0 0 1 16 0q0 3-8 12M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0"]
 };
 const fold=x=>x.toLowerCase().replace(/ł/g,"l").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 const mark=type=>{
  const [,color,path]=key[type],i=document.createElement("span");i.className="place-icon";i.style.backgroundColor=color;
  // SVG paths are internal constants shared by the legend and map symbols.
  i.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  return i;
 };
 const meters=d=>d<1000?Math.round(d)+" m":(d/1000).toFixed(1).replace(".",",")+" km";
 const el=(tag,label,css)=>{const n=document.createElement(tag);if(label)n.textContent=label;if(css)n.className=css;return n;};
 function index(E){
  const points=[],fuels=new Set();
  function add(type,x,y,title,route,site){
   if(!(Number.isFinite(x)&&Number.isFinite(y)))return;
   points.push({type,x,y,title,route,site,search:fold(title+" "+key[type][0])});
  }
  for(const s of E.roadsideSites||[]){
   if(s.kind==="fuel")fuels.add(s.station);
   add(s.kind,s.targetX,s.targetY,s.label,g=>E.gpsSiteTarget(s.id,g.index),s);
  }
  for(const s of E.stations)if(!fuels.has(s.n))add("fuel",s.x,s.y,"CPN "+s.n,g=>E.gpsTarget(s.x,s.y,g.index,s.n));
  for(const s of globalThis.drivingPaint?.shops(E)||[])add("paint",s.x,s.y,s.label,g=>drivingPaint.target(E,g,s.id));
  for(const s of E.wordCentres)add("word",s.x,s.y,s.label,g=>E.gpsSiteTarget(s.id,g.index));
  for(const s of E.urbanSites){
   if(s.roadside)continue;
   const type=key[s.kind]?s.kind:"other";
   add(type,s.targetX,s.targetY,s.label,g=>E.gpsSiteTarget(s.id,g.index));
  }
  for(const s of E.busStops||[]){
   const r=E.roads[s.road],p=E.lane(r,s.dir,s.d);
   add("bus",s.x,s.y,s.name,g=>E.gpsAllowed(r,s.dir,g.index)?{x:p.x,y:p.y,label:s.name,road:s.road,u:s.dir===1?s.d:r.len-s.d,dir:s.dir}:null);
  }
  return points;
 }
 function create(o){
  const {E,get}=o,$=id=>document.getElementById(id),N=globalThis.drivingNeeds,C=globalThis.drivingCareers;
  const drawer=$("poi-drawer"),filter=$("poi-filter"),list=$("poi-list"),search=$("poi-search"),summary=$("poi-summary"),toggle=$("poi-toggle");
  const info=$("needs-dialog"),meter=$("needs-meter"),food=$("needs-menu"),status=$("meal-status");
  let all=null,selected="",pins=[],lastHealth=-1,lastHunger=-1,prevReward,active=null;
  const store=N.market(o);
  const paths={},points=()=>all??=index(E),isFood=p=>p.site&&p.site.roadside;
  const dist=p=>Math.hypot(p.x-get().x,p.y-get().y);
  function nearby(type,term=""){
   const q=fold(term.trim());
   return points().filter(p=>(!type||type===p.type)&&(!q||p.search.includes(q))).map(p=>({p,d:dist(p)})).sort((a,b)=>a.d-b.d);
  }
  function reset(){
   drawer.hidden=true;toggle.setAttribute("aria-expanded","false");pins=[];
  }
  function go(p){
   const g=get(),target=p.route(g);
   if(!target||!o.navigate(target)){
    const msg="Brak trasy dla tego pojazdu. Wybierz inne miejsce.";
    (info.open?status:drawer.hidden?$("gps-feedback"):summary).textContent=msg;return;
   }
   active=p;reset();if(info.open)info.close();
   if(o.open())o.focus(target);else o.notice(target.label+" · GPS włączony");
  }
  function row(p,d){
   const b=el("button",null,"poi-row");b.append(mark(p.type),el("span",p.title),el("b",meters(d)));b.onclick=()=>go(p);return b;
  }
  function refresh(){
   list.replaceChildren();filter.replaceChildren();
   const count={};for(const p of points())count[p.type]=(count[p.type]||0)+1;
   if(!selected&&!search.value){
    summary.textContent="Wybierz symbol, żeby zobaczyć miejsca i ustawić GPS.";
    for(const [id,[name]] of Object.entries(key)){
     if(!count[id])continue;
     const b=el("button",null,"poi-kind");b.dataset.kind=id;b.append(mark(id),el("span",name),el("b",String(count[id])));
     b.onclick=()=>{selected=id;refresh();o.draw();};filter.append(b);
    }
    const copy=$("poi-roads");copy.hidden=false;
   }else{
    $("poi-roads").hidden=true;
    const back=el("button","←  Wszystkie kategorie","poi-back");
    back.onclick=()=>{selected="";search.value="";refresh();o.draw();};filter.append(back);
    const found=nearby(selected,search.value);summary.textContent=(key[selected]?.[0]||"Wyniki")+" · "+found.length+" · od najbliższych";
    let start=0;
    function more(){
     const end=Math.min(found.length,start+25);
     for(const {p,d} of found.slice(start,end))list.append(row(p,d));
     start=end;
     if(end<found.length){const b=el("button","Pokaż kolejne","poi-back");b.onclick=()=>{b.remove();more();};list.append(b);}
    }
    more();
   }
   drawer.scrollTop=0;
   toggle.textContent=selected?"Legenda · "+key[selected][0]:"Legenda";
   $("poi-clear").hidden=!selected;
  }
  toggle.onclick=()=>{drawer.hidden=!drawer.hidden;toggle.setAttribute("aria-expanded",String(!drawer.hidden));if(!drawer.hidden)refresh();};
  $("poi-dismiss").onclick=reset;search.oninput=refresh;
  $("poi-clear").onclick=()=>{selected="";search.value="";refresh();o.draw();};
  function pin(ctx,p,x,y,r,small){
   const [,fill,path]=key[p.type];
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
   ctx.strokeStyle="#fffdf3";ctx.lineWidth=small?1:1.65;ctx.stroke();
   if(!small&&typeof Path2D==="function"){
    const icon=paths[p.type]??=new Path2D(path);
    ctx.save();ctx.translate(x-r*.72,y-r*.72);ctx.scale(r*.06,r*.06);ctx.strokeStyle="white";ctx.lineWidth=2.3;ctx.lineCap=ctx.lineJoin="round";ctx.stroke(icon);ctx.restore();
   }
  }
  function draw(ctx,P,W,H,z,label,destination){
   pins=[];ctx.save();
   const used=new Set(),small=!selected&&z<2.5,cell=small?14:25;
   const put=p=>{
    if(selected&&p.type!==selected)return;
    if(!selected&&!isFood(p)&&p.type!=="frog"&&p.type!=="fuel"&&(z<3.2||p.type==="other"))return;
    const [x,y]=P(p.x,p.y);if(x<0||y<0||x>W||y>H)return;
    const k=Math.round(x/cell)+"-"+Math.round(y/cell);
    if(used.has(k))return;
    used.add(k);pins.push({x,y,p});
    const chosen=p===active&&destination&&Math.hypot(destination.x-p.x,destination.y-p.y)<18;
    pin(ctx,p,x,y,chosen?14:small?3.8:11.5,small&&!chosen);
    if(z>3||chosen||selected&&z>=2.3)label(p.title,[x,y+14],chosen?125:87,11,"#16372f");
   };
   if(active)put(active);
   for(const p of points())if(p!==active)put(p);
   ctx.restore();
  }
  function pick(x,y){
   let min=15,found;
   for(const p of pins){const d=Math.hypot(p.x-x,p.y-y);if(d<min){min=d;found=p;}}
   if(found)go(found.p);
   return !!found;
  }
  function mini(ctx,P,cx,cy,radius){
   ctx.save();
   for(const s of E.roadsideSites||[]){
    if(Math.abs(s.targetX-cx)>radius||Math.abs(s.targetY-cy)>radius)continue;
    pin(ctx,{type:s.kind},...P(s.targetX,s.targetY),3,true);
   }
   ctx.restore();
  }
  function hud(hidden){
   const g=get();
   if(prevReward?.game!==g)prevReward={game:g,n:g.safeKm||0};
   if((g.safeKm||0)>prevReward.n){prevReward.n=g.safeKm;o.notice("+50 pkt · kilometr bez błędu");o.save();}
   store.hud(hidden);
   if(meter.hidden!==hidden)meter.hidden=hidden;
   if(hidden||!g.career)return;
   const n=N.state(g),h=Math.ceil(n.health),a=Math.floor(n.hunger);
   if(lastHealth===h&&lastHunger===a)return;
   lastHealth=h;lastHunger=a;
   $("health-value").style.width=h+"%";$("hunger-value").style.width=a+"%";
   meter.setAttribute("aria-label","Zdrowie "+h+"%. Głód "+a+"%. Otwórz jadłospis");
   meter.dataset.low=String(a>=75||h<=30);
  }
  function foodMenu(message){
   const g=get(),n=N.state(g),s=N.nearby(E,g);food.replaceChildren();
   $("needs-title").textContent=s?s.label:"Zdrowie i jedzenie";
   $("needs-info").textContent="Zdrowie "+Math.ceil(n.health)+"%   ·   Głód "+Math.floor(n.hunger)+"%   ·   "+g.career.balance+" TR";
   status.textContent=message||(n.hunger>=75?"Dopóki nie zjesz, poruszasz się wolniej.":"Gdy głód przekroczy 75%, zwolnisz. Posiłek odnawia zdrowie.");
   function meal(item,i){
    const [title,cost,hunger,hp]=item,b=el("button",null,"meal-row");
    const name=el("span",title);name.append(el("small","Głód −"+hunger+"  ·  Zdrowie +"+hp));
    b.append(name,el("b",cost+" TR"));
    b.onclick=()=>{const msg=N.eat(E,C,g,s,i);o.save();hud(false);foodMenu(msg);};
    food.append(b);
   }
   n.bag.forEach((q,i)=>{
    if(!q)return;
    const [name,,h,hp]=N.goods[i],b=el("button",null,"meal-row"),title=el("span",name+" × "+q);
    title.append(el("small","Plecak · głód −"+h+" · zdrowie +"+hp));b.append(title,el("b",i>=4&&i<8?"Wypij":"Zjedz"));
    b.dataset.food=i;b.onclick=()=>{const msg=N.use(g,i);o.save();hud(false);foodMenu(msg);};food.append(b);
   });
   if(s){N.menu(s).forEach(meal);return;}
   if(n.snack)meal(["Kanapka z plecaka",0,45,6],0);
   food.append(el("h3","Gdzie zjeść w pobliżu"));
   for(const {p,d} of nearby("").filter(x=>isFood(x.p)||x.p.type==="frog").slice(0,5))food.append(row(p,d));
   food.append(el("small","Wybierz cel GPS, zatrzymaj się na miejscu i dotknij pasków ponownie. W każdym punkcie dostaniesz też darmową kanapkę."));
  }
  meter.onclick=()=>{
   if(o.locked()||get().pursuit||!get().career)return;
   if(Math.abs(get().v)>.08){o.notice("Zatrzymaj się, żeby coś zjeść.");return;}
   o.pause();foodMenu();info.showModal();
  };
  $("needs-close").onclick=()=>info.close();info.onclose=o.resume;
  function tick(dt,keys){
   const g=get();if(!g.career||g.practicalExamActive)return;
   const moving=keys&&(g.playerAvatar?.outside?g.playerAvatar.walking:Math.abs(g.v)>.1);
   const msg=N.tick(g,dt,moving,!!keys?.run);if(msg)o.notice(msg);
  }
  return {reset,draw,pick,mini,hud,tick,marked:t=>active&&Math.hypot(active.x-t.x,active.y-t.y)<18,filtered:()=>!!selected};
 }
 return {create,index,key};
})();
if(typeof module!=="undefined")module.exports=drivingAtlas;
