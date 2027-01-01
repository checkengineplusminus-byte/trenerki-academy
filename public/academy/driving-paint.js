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
 const siteIds=[96,97,98,99,100,101,102,103,104,105,106,107,6,22,54,94,121,123,124,null];
 const hex=c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c);
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function shops(E){
  if(!shopsByWorld.has(E)){
   const all=siteIds.map((site,i)=>{
    // Local +y runs from the edge of the access road towards the shutters.
    // The original workshop scene on Domowa lies on the opposite shoulder.
    const domowa=site===null,parcel=domowa?null:E.urbanSites[site],t=domowa?{road:19302}:E.gpsSiteTarget(site,E.defaultVehicle),r=E.roads[t.road];
    const u=domowa?60:r.len-19,id="paint-"+(i+1),name=domowa?"Domowa · Owidz":parcel.label.replace("Pasaż sklepów","Pasaż");
    const side=domowa?-1:1,a=r.a+(domowa?Math.PI:0),at=(x,y)=>E.lane(r,1,u+side*x,side*(r.width/2+y));
    const box=(x,y,length,width)=>({...at(x,y),a,length,width});
    const building=Object.freeze({...box(0,21.7,22,13),id,height:6.4,v:0,wall:true,object:"ściana lakierni",occluderKind:"building"});
    const apron=Object.freeze(box(0,7.6,22,15.2)),clearance=Object.freeze(box(0,14.1,24,30.2));
    const door=Object.freeze({...at(4.8,13.8),a:a+Math.PI/2}),position=at(0,9.4);
    return Object.freeze({...position,u,road:r.id,id,name,label:"Lakiernia · "+name,shop:i+1,door,apron,building,clearance});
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
 function inBay(s,p){
  const b=s.apron,dx=p.x-b.x,dy=p.y-b.y;
  if(Math.abs(dx)>14||Math.abs(dy)>14)return false;
  const c=Math.cos(b.a),sn=Math.sin(b.a),u=dx*c+dy*sn,v=dy*c-dx*sn+b.width/2;
  // Leave the footway, the road and the flared entrance outside the trigger.
  return Math.abs(u)<=9.7&&v>=4.5&&v<15.2;
 }
 function here(E,g){
  const p=g.playerAvatar?.outside?g.playerAvatar:null;
  return shops(E).find(s=>p?distance(p,s.door)<=3||inBay(s,p)&&inBay(s,g)&&distance(p,g)<=5:inBay(s,g))||null;
 }
 function workshopReady(E,g){
  const s=here(E,g);
  return s&&inBay(s,g)&&Number.isFinite(g.v)&&Math.abs(g.v)<=.05;
 }
 function color(g,index=g.index){
  if(g.streetCar&&arguments.length===1)return null;
  const c=g.career?.paint?.[index];
  return hex(c)?c:null;
 }
 function apply(E,g,value){
  if(value!==null&&!hex(value))return "Wybierz kolor z palety.";
  if(g.streetCar||!E.ownsVehicle(g,g.index))return "Przyjedź pojazdem ze swojego garażu.";
  if(g.done||g.pursuit||E.accidentActive(g)||E.policeHold(g))return "Wróć do pojazdu po zakończeniu zdarzenia.";
  if(!workshopReady(E,g))return "Zatrzymaj się na stanowisku lakierni.";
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
   confirm.disabled=!current||!workshopReady(E,g)||!!g.streetCar||!E.ownsVehicle(g,g.index)||value===color(g,g.index);
   status.textContent=g.streetCar?"Do lakierni przyjedź własnym pojazdem.":current?(workshopReady(E,g)?current.name+" · Zmiana koloru jest bezpłatna.":"Zaparkuj pojazd na podjeździe przed bramą."):"Podgląd koloru. Wybierz lakiernię, zaparkuj przed bramą i naciśnij „Wjedź”.";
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
 // The paved footprint is the same rectangle used by the driving surface.
 // Paint the slab before vehicles so their contact shadows and wheels remain visible.
 function ground(s,emit,shade,ambient,detail=true){
  const b=s.apron,c=Math.cos(b.a),sn=Math.sin(b.a),pt=(x,y)=>[b.x+x*c-(y-7.6)*sn,b.y+x*sn+(y-7.6)*c,.012];
  const face=(q,col,k=1)=>emit(q.map(p=>pt(...p)),shade(col,ambient*k));
  const strip=(x,y,w,h,col,k)=>face([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],col,k);
  strip(-11,-.1,22,15.5,"#737f84");
  strip(-10.78,-.06,21.56,15.29,"#aeb5b6");
  strip(-10.78,-.08,21.56,3.82,"#737e83");
  strip(-10.78,3.74,21.56,.18,"#394951");
  strip(-11,14.48,22,.78,"#798588");
  for(const x of [-8.65,-2.9,2.9])strip(x,6,.12,8.45,"#f6f3db");
  for(const x of [-5.8,0]){
   strip(x-2.75,10.5,5.5,.19,"#ffce4d");
   face([[x-.85,8.42],[x,9.52],[x+.85,8.42],[x+.45,8.42],[x,8.94],[x-.45,8.42]],"#f8f1cb");
   strip(x-.18,5.22,.36,2.8,"#f8f1cb");
  }
  strip(3.2,4.04,3.1,10.35,"#c4c9c4");
  strip(6.26,4.01,.12,10.55,"#e9e5d7");
  if(!detail)return;
  for(let x=-10.5;x<10.5;x+=1.25)strip(x,3.76,.055,.13,"#84979f");
  for(let x=-9.4;x<10.7;x+=2.7)strip(x,3.95,.025,10.53,"#858f91");
  for(let y=4;y<14.5;y+=2.7)strip(-10.75,y,21.5,.023,"#828f92");
  for(let y=.4;y<3.7;y+=.6)strip(3.47,y,2.55,.29,"#e2dfcf");
  for(let y=4.9;y<=13.5;y+=1.42)strip(3.19,y,.12,.74,"#eeeacb");
  for(let x=-10.75;x<=10.75;x+=.73)face([[x,13.94],[x+.24,13.94],[x+.56,14.39],[x+.32,14.39]],"#f9ce51");
  strip(7.09,6.2,3.2,.11,"#f7f4db");strip(7.09,12.5,3.2,.11,"#f7f4db");
  strip(7.09,6.2,.11,6.34,"#f7f4db");strip(10.18,6.2,.11,6.34,"#f7f4db");
 }
 // Two full height section doors, a glazed reception, fluted metal sides and
 // a colour fan on both approaches. All dimensions are in world metres.
 function draw(s,emit,shade,ambient,eye,art){
  const b=s.building,c=Math.cos(b.a),sn=Math.sin(b.a),accent=palette[4+(s.shop*7)%12][1];
  const point=(x,y,z)=>[b.x+x*c-y*sn,b.y+x*sn+y*c,z];
  const face=(q,col,k=1)=>emit(q.map(p=>point(...p)),shade(col,ambient*k));
  const ux=(eye.x-b.x)*c+(eye.y-b.y)*sn,vy=(eye.y-b.y)*c-(eye.x-b.x)*sn,edge=ux<0?-11:11;
  const detail=ux*ux+vy*vy<(art?72*72:29*29);
  const front=(a,d,z,h,col,y=-6.53,k=1)=>face([[a,y,z],[d,y,z],[d,y,h],[a,y,h]],col,k);
  const side=(lo,hi,z,h,col)=>face([[edge,lo,z],[edge,hi,z],[edge,hi,h],[edge,lo,h]],col,.88);
  if(Math.abs(ux)>10.95){
   side(-6.5,6.5,0,6.4,"#657887");
   side(-6.5,6.5,.08,.6,"#273445");
   if(detail)for(let i=-6;i<=6;i++)side(i,i+.078,.6,5.1,"#526677");
   side(-6.5,6.5,5.1,6.38,"#342445");
   side(-6.5,6.5,4.92,5.1,accent);
   for(let i=0;i<8;i++)side(-5.85+i*1.49,-4.52+i*1.49,5.38,6.09,palette[4+i][1]);
   side(-4.6,4.6,3.04,4.25,"#243343");
   for(let i=0;i<6;i++)side(-4.48+i*1.5,-3.09+i*1.5,3.17,4.12,"#8eafb9");
  }
  if(vy>6.49){
   front(-11,11,0,6.4,"#536775",6.5);
   front(-11,11,5.1,6.38,"#382450",6.53);
   front(-11,11,4.92,5.1,accent,6.54);
   for(let i=-10;i<11;i+=4)front(i-.04,i+.04,.2,4.92,"#354859",6.52);
  }
  if(vy< -6.49){
   front(-11,11,0,6.4,"#a7b6bc",-6.5);
   front(-11,11,.03,.52,"#344555");
   front(-11,11,4.89,5.1,accent);
   for(const x of [-5.8,0]){
    front(x-2.69,x+2.69,.03,4.69,"#142938");
    front(x-2.48,x+2.48,.13,4.52,"#c1ccce");
    front(x-2.45,x+2.45,.14,.34,"#495e70");
    if(detail){
     for(let i=1;i<10;i++)front(x-2.46,x+2.46,.1+.44*i,.134+.44*i,"#778b96");
     front(x-2.41,x+2.41,4.26,4.52,"#95a7b2");
     front(x-.42,x+.42,.73,.836,"#273441");
     for(const sign of [-1,1])for(let h=.1;h<1.62;h+=.39)front(x+sign*2.56-.084,x+sign*2.56+.084,h,h+.22,"#f1c04e");
    }
    front(x-2.48,x+2.48,1.44,2.23,"#263747");
    for(let i=0;i<4;i++){
     const offset=x-2.35+i*1.2;
     front(offset,offset+1.09,1.53,2.15,"#7ca6b4");
     if(detail)front(offset,offset+1.09,1.9,2.15,"#a6c4ce");
    }
    front(x-1.05,x+1.05,4.72,4.84,"#f4f7e4");
   }
   front(3.39,10.55,.51,3.63,"#213343");
   for(let i=0;i<4;i++){
    const x=3.56+i*1.73;
    front(x,x+1.6,.79,3.45,"#517e90");
    front(x,x+1.6,2.58,3.45,"#82aab6");
    front(x,x+1.6,1.31,1.43,"#cce0df");
   }
   front(4.01,5.6,.02,2.68,"#173142");
   front(4.14,5.47,.12,2.56,"#4e7f8f");
   front(5.27,5.35,.84,1.43,"#edf4ed");
   for(let i=0;i<10;i++)front(3.46+i*.71,4.08+i*.71,3.89,4.55,palette[4+i][1]);
   front(-11,11,5.08,6.38,"#382450",-6.58);
   for(let i=0;i<5;i++)for(const sign of [-1,1]){
    const x=sign*(7.32+i*.73);
    face([[x-.49,-6.61,5.25],[x+.08,-6.61,5.25],[x+.49,-6.61,6.24],[x-.08,-6.61,6.24]],palette[4+i+(sign===1?5:0)][1]);
   }
   art?.((u,v)=>point((.5-u)*12.2,-6.625,6.36-v*1.26));
  }
  if(eye.z===undefined||eye.z>6.2){
   face([[-11.12,-6.62,6.4],[11.12,-6.62,6.4],[11.12,6.62,6.4],[-11.12,6.62,6.4]],"#798997");
   if(detail)for(let j=-10;j<=10;j+=2)face([[j,-6.4,6.43],[j+.075,-6.4,6.43],[j+.075,6.4,6.43],[j,6.4,6.43]],"#9aadb5");
  }
 }
 function lettering(brush){
  brush.fillStyle="#392553";brush.fillRect(-144,-15,288,30);
  brush.textAlign="center";brush.textBaseline="middle";brush.font="bold 19px Arial";brush.fillStyle="#fcf5ff";brush.fillText("LAKIERNIA", -39,1);
  brush.fillStyle="#97ecd2";brush.fillText("0 TR",88,1);
 }
 return {palette,shops,target,here,color,apply,mapOptions,mapPin,menu,ground,draw,lettering};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=drivingPaint;
