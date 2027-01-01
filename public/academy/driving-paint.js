/* Free bodywork colours for the local garage. Workshop data never touches money. */
var drivingPaint=(function(){
 "use strict";
 const shopsByWorld=new WeakMap();
 const palette=[
  ["Biel polarna","#f4f6f2"],["Srebrna mgła","#aebcca"],["Grafit","#485363"],["Czerń","#191e25"],
  ["Wiśnia","#a72643"],["Czerwień rajdowa","#eb3433"],["Mandarynka","#f67926"],["Bursztyn","#f4bf32"],
  ["Limonka","#a9d941"],["Butelkowa zieleń","#177457"],["Turkus","#0bb7ac"],["Błękit","#5bbced"],
  ["Kobalt","#2454cf"],["Granat","#1c305e"],["Śliwka","#774bb3"],["Malina","#e24985"]
 ];
 const siteIds=[96,97,98,99,100,101,102,103,104,105,106,107,6,22,54,94,121,123,124,126];
 const hex=c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c);
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function shops(E){
  if(!shopsByWorld.has(E)){
   const all=siteIds.map((site,i)=>{
    const parcel=E.urbanSites[site],t=E.gpsSiteTarget(site,E.defaultVehicle),r=E.roads[t.road];
    // A free section of the aisle at each town centre, retail park or beach.
    // The booth itself sits beyond the kerb. The service apron is drive-through.
    const u=r.len-19,id="paint-"+(i+1),name=parcel.label.replace("Pasaż sklepów","Pasaż");
    const building=Object.freeze({...E.lane(r,1,u,r.width/2+3.8),id,a:r.a,length:9.6,width:5.4,height:4.8,v:0,occluderKind:"building"});
    return Object.freeze({...E.lane(r,1,u,0),u,road:r.id,id,name,label:"Lakiernia · "+name,shop:i+1,building});
   });
   shopsByWorld.set(E,Object.freeze(all));
  }
  return shopsByWorld.get(E);
 }
 function ordered(E,g){return [...shops(E)].sort((a,b)=>distance(g,a)-distance(g,b));}
 function target(E,g,id){
  const shop=shops(E).find(s=>s.id===id);
  if(!shop)return null;
  const {x,y,road,u,label}=shop,r=E.roads[road];
  return E.gpsAllowed(r,1,g.index)||E.gpsAllowed(r,-1,g.index)?{x,y,road,u,label,site:id,paint:true}:null;
 }
 function here(E,g){
  const shop=shops(E).find(t=>Math.abs(t.x-g.x)<12&&distance(g,t)<=11.5);
  return shop&&E.locate(g.x,g.y,g.a)?.r.id===shop.road?shop:null;
 }
 function color(g,index=g.index){
  if(g.streetCar&&arguments.length===1)return null;
  const c=g.career?.paint?.[index];
  return hex(c)?c:null;
 }
 function apply(E,g,value){
  if(value!==null&&!hex(value))return "Wybierz kolor z palety.";
  if(g.streetCar||!E.ownsVehicle(g,g.index))return "Przyjedź pojazdem ze swojego garażu.";
  if(g.done||g.pursuit||g.playerAvatar?.outside||E.accidentActive(g)||E.policeHold(g))return "Wróć do pojazdu po zakończeniu zdarzenia.";
  if(!here(E,g)||!Number.isFinite(g.v)||Math.abs(g.v)>.05)return "Zatrzymaj się na stanowisku lakierni.";
  if(!g.career)return "Otwórz garaż ponownie.";
  const finishes=g.career.paint??={};
  if(value===null)delete finishes[g.index];else finishes[g.index]=value.toLowerCase();
  return "";
 }
 function mapOptions(E,g,select,format){
  const group=document.createElement("optgroup");group.label="Lakiernie · 0 TR";
  for(const s of ordered(E,g)){
   const o=document.createElement("option");o.value=s.id;o.textContent="Lakiernia · "+s.name+" · "+format(distance(g,s));group.append(o);
  }
  select.append(group);
 }
 function mapPin(C,x,y,selected){
  C.save();C.fillStyle=selected?"#ffd47a":"#662e91";C.strokeStyle="#fff3f9";C.lineWidth=1.2;
  C.beginPath();C.arc(x,y,8.5,0,2*Math.PI);C.fill();C.stroke();
  C.fillStyle=selected?"#422857":"#fff";C.font="bold 11px system-ui";C.textAlign="center";C.textBaseline="middle";C.fillText("L",x,y);C.restore();
 }
 function menu(E,g,list,preview,format,navigate,save){
  const shops=ordered(E,g),current=here(E,g),v=E.vehicle(g.index);
  let value=color(g,g.index);
  const el=(type,title,cls)=>{const x=document.createElement(type);if(title)x.textContent=title;if(cls)x.className=cls;return x;};
  const root=el("div",null,"paint-shop"),display=el("div",null,"finish-preview"),panel=el("div",null,"finish-tools");
  const title=el("b",v.label),sample=el("div"),name=el("output"),grid=el("div",null,"finish-grid");
  const custom=el("input"),customLabel=el("label","Własny kolor "),factory=el("button","Fabryczny"),confirm=el("button","Lakieruj · 0 TR","paint-apply");
  const status=el("p",null,"finish-note");status.setAttribute("role","status");
  custom.type="color";custom.id="paint-custom";confirm.id="paint-apply";customLabel.append(custom);
  const update=next=>{
   value=next;sample.replaceChildren(preview(v,value));
   name.textContent=palette.find(p=>p[1]===value)?.[0]||value?.toUpperCase()||"Kolor fabryczny";
   custom.value=value||E.classicProfile(v.model)?.color||"#e3e7e9";
   for(const b of grid.children)b.setAttribute("aria-pressed",String(b.dataset.paint===value));
   factory.setAttribute("aria-pressed",String(value===null));
   confirm.disabled=!current||!!g.streetCar||!E.ownsVehicle(g,g.index)||value===color(g,g.index);
   status.textContent=g.streetCar?"Do lakierni przyjedź własnym pojazdem.":current?current.name+" · Zmiana koloru jest bezpłatna.":"To jest podgląd. Wybierz lakiernię, dojedź na miejsce i otwórz Garaż → Lakiernie.";
  };
  for(const [label,c] of palette){
   const b=el("button");b.title=label;b.dataset.paint=c;b.setAttribute("aria-label",label);
   b.style.backgroundColor=c;b.onclick=()=>update(c);grid.append(b);
  }
  custom.oninput=()=>update(custom.value);factory.onclick=()=>update(null);
  confirm.onclick=()=>{
   const why=apply(E,g,value);
   if(why){status.textContent=why;return;}
   save();confirm.disabled=true;
   status.textContent=(value?"Nowy lakier · "+name.textContent:"Przywrócono kolor fabryczny")+" · 0 TR";
  };
  display.append(title,sample,name);panel.append(grid,customLabel,factory);
  const tools=el("div",null,"paint-picker");tools.append(display,panel);
  root.append(tools,status,confirm);
  const head=el("b","20 lakierni · od najbliższej","paint-directory");root.append(head);
  for(const shop of shops){
   const row=el("div",null,"garage-row"),label=el("span",shop.name),go=el("button",current===shop?"Na miejscu":"GPS · "+format(distance(g,shop)));
   go.disabled=current===shop;go.dataset.shop=shop.id;
   go.onclick=()=>{if(!navigate(shop.id))status.textContent="Brak trasy z tego miejsca. Wróć na drogę i spróbuj ponownie.";};
   row.append(label,go);root.append(row);
  }
  list.replaceChildren(root);list.parentNode.scrollTop=0;update(value);
 }
 // Roller shutters, glazing and the projecting fascia use the same world
 // points as the collision body. Keep the approach free of solid props.
 function draw(s,emit,shade,ambient,eye,art){
  const b=s.building,c=Math.cos(b.a),sn=Math.sin(b.a);
  const point=(x,y,z)=>[b.x+x*c-y*sn,b.y+x*sn+y*c,z];
  const face=(q,col,k=1)=>emit(q.map(p=>point(...p)),shade(col,ambient*k));
  const front=(a,d,z,h,col,y=-2.72,k=1)=>face([[a,y,z],[d,y,z],[d,y,h],[a,y,h]],col,k);
  const ux=(eye.x-b.x)*c+(eye.y-b.y)*sn,vy=(eye.y-b.y)*c-(eye.x-b.x)*sn,edge=ux<0?-4.8:4.8;
  const side=(lo,hi,z,h,col)=>face([[edge,lo,z],[edge,hi,z],[edge,hi,h],[edge,lo,h]],col,.85);
  side(-2.7,2.7,0,4.8,"#475866");
  side(-2.7,2.7,.1,.55,"#24303d");side(-2.7,2.7,3.9,4.6,"#392653");
  for(let i=0;i<5;i++)side(-1.9+i*.75,-1.28+i*.75,4,4.5,palette[4+2*i][1]);
  front(-4.8,4.8,0,4.8,"#718796",vy<0?-2.7:2.7);
  if(vy<0){
   front(-4.55,1.38,.05,3.64,"#172735");front(-4.35,1.18,.05,3.43,"#8598a3");
   for(let i=0;i<12;i++)front(-4.35,1.18,.12+.28*i,.16+.28*i,"#4b5e6c");
   front(-4.35,1.18,1.48,2.18,"#344451");
   for(let i=0;i<4;i++)front(-4.23+1.36*i,-2.99+1.36*i,1.55,2.12,"#94c3c9");
   front(1.77,3.23,.05,2.78,"#20333f");front(1.87,3.13,.15,2.65,"#56818c");front(1.9,3.1,1.36,1.42,"#c9d2d6");
   for(let i=0;i<8;i++)front(3.54,4.48,.38+i*.37,.69+i*.37,palette[4+i][1]);
   front(-4.82,4.82,3.76,4.78,"#382450",-2.76);
   art?.((u,v)=>point((.5-u)*9.5,-2.78,4.74-v*.94));
  }
  face([[-4.93,-2.83,4.8],[4.93,-2.83,4.8],[4.93,2.83,4.8],[-4.93,2.83,4.8]],"#728393");
 }
 function lettering(brush){
  brush.fillStyle="#392553";brush.fillRect(-144,-15,288,30);
  brush.textAlign="center";brush.textBaseline="middle";brush.font="bold 19px Arial";brush.fillStyle="#fcf5ff";brush.fillText("LAKIERNIA", -39,1);
  brush.fillStyle="#97ecd2";brush.fillText("0 TR",88,1);
 }
 return {palette,shops,target,here,color,apply,mapOptions,mapPin,menu,draw,lettering};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=drivingPaint;
