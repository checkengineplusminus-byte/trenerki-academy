/* Roadside businesses in the same metre coordinates as the access lanes and fixtures. */
(function(root){
 "use strict";
 const gridByWorld=new WeakMap(),cell=160;
 const paper="#fff4dc",ink="#23323a",steel="#aeb9bc";
 const category={restaurant:"RESTAURACJA",icecream:"LODY",kiosk:"KIOSK",shop:"SKLEP",fuel:"CPN"};
 const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.a);
 const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
 const title=s=>String(s.short||s.label||category[s.kind]).split(" · ")[0].toLocaleUpperCase("pl");
 const palettes=[
  ["#efddba","#933d31","#67322c","#efa946"],["#d5b892","#1b5952","#344947","#ffca61"],
  ["#e3dcc8","#383944","#5c3d38","#ce6238"],["#edcfad","#833b26","#724331","#eeaf45"],
  ["#e8e1cc","#234562","#52647a","#d29448"],["#e9caa3","#7b2536","#532f39","#ffc959"]
 ];
 function theme(s){
  const n=s.number||0;
  if(s.frog)return ["#8ac74e","#076344","#125b40","#ecf79b"];
  if(s.kind==="fuel")return ["#fbf2db","#d7551b","#615f57","#f9b62c"];
  if(s.kind==="icecream")return ["#fff5dd",["#aa3557","#207375","#495e98"][n%3],"#4a817b",["#ff9eb0","#72dabd","#efa7c6"][n%3]];
  if(s.kind==="kiosk")return ["#d4d5ae",n%2?"#286855":"#206180","#324942","#ffd052"];
  if(s.kind==="shop")return ["#ebe3ce",n%2?"#286148":"#99442d","#48524d","#ffb72a"];
  return palettes[n%palettes.length];
 }
 // A board may be hundreds of metres away from its site. Index it independently.
 function geography(E){
  let index=gridByWorld.get(E);
  if(index?.sites&&index.sites===E.roadsideSites&&index.size===index.sites.length)return index;
  const sites=E.roadsideSites||[],grid=new Map(),stations=new Set();
  const add=(s,p,type,r,h)=>{
   if(!valid(p))return;
   const key=Math.floor(p.x/cell)*65536+Math.floor(p.y/cell);
   if(!grid.has(key))grid.set(key,[]);
   grid.get(key).push({s,p,type,r,h});
  };
  for(const s of sites){
   if(!category[s.kind])continue;
   add(s,s.lot,"lot",35,10);
   add(s,s.pylon,"pylon",2.4,6.3);
   for(const b of s.signs||[])add(s,b,"sign",2.4,4.8);
   if(s.kind==="fuel"&&s.station!=null)stations.add(s.station);
  }
  for(const s of E.frogShops||[])add(s,s.facade,"frog",32,7);
  index={grid,stations,sites,size:sites.length};gridByWorld.set(E,index);return index;
 }
 function frame(env){
  const {E,camera,visibleVolume,pose}=env,{grid,stations}=geography(E);
  const x=camera.x??pose.x,y=camera.y??pose.y,range=env.mirror?95:Math.max(206,camera.radius+36||0);
  const items=[];
  for(let i=Math.floor((x-range)/cell);i<=Math.floor((x+range)/cell);i++){
   for(let j=Math.floor((y-range)/cell);j<=Math.floor((y+range)/cell);j++){
    const entries=grid.get(i*65536+j);if(!entries)continue;
    for(const o of entries)if(visibleVolume(o.p.x,o.p.y,o.r,o.r,0,o.h))items.push(o);
   }
  }
  return {...env,items,stations};
 }
 // Local +u is storefront right, +v faces the forecourt. Only visible box
 // faces are emitted. Artwork stays in the world plane through camera turns.
 function model(e,p,angle=p.a){
  const c=Math.cos(angle),s=Math.sin(angle),eye=e.camera.eye||e.camera.origin;
  const dx=eye.x-p.x,dy=eye.y-p.y,uEye=c*dx+s*dy,vEye=c*dy-s*dx;
  const zoom=e.camera.scaleAt(p.x,p.y),fine=!e.mirror&&zoom>11,near=!e.mirror&&zoom>24;
  const at=(u,v,z=0)=>[p.x+c*u-s*v,p.y+s*u+c*v,z];
  const tint=(col,k=1)=>e.shade(col,k<0?Math.max(.87,e.ambient):e.ambient*k);
  function face(pts,col,k=1){
   const poly=e.camera.groundPolygon(pts.map(t=>at(...t)));
   if(poly.length>=3)e.polygon(poly,tint(col,k));
  }
  function wall(x1,x2,v,z1,z2,col,k=1){face([[x1,v,z1],[x2,v,z1],[x2,v,z2],[x1,v,z2]],col,k);}
  function end(u,v1,v2,z1,z2,col,k=.84){face([[u,v1,z1],[u,v2,z1],[u,v2,z2],[u,v1,z2]],col,k);}
  function deck(x1,x2,v1,v2,z,col,k=1.04){face([[x1,v1,z],[x2,v1,z],[x2,v2,z],[x1,v2,z]],col,k);}
  function box(u,v,z,l,w,h,col,top=col,k=1,ceiling=false){
   const x=u-l/2,y=v-w/2;
   if(vEye>y+w||vEye<y)wall(x,x+l,vEye>v?y+w:y,z,z+h,col,k);
   if(uEye>x+l||uEye<x)end(uEye>u?x+l:x,y,y+w,z,z+h,col,.81*k);
   if(eye.z>z+h)deck(x,x+l,y,y+w,z+h,top);
   if(ceiling&&eye.z<z)deck(x,x+l,y,y+w,z,top,.65);
  }
  function art(center,v,z,w,h,key,paint,dir=1,width=192){
   if(!e.art||dir*(vEye-v)<=.008||zoom*w<9)return;
   const height=Math.max(12,Math.round(width*h/w));
   e.art((x,y)=>at(center+(x-.5)*w*dir,v,z+(.5-y)*h),width,height,
    ctx=>paint(ctx,width,height),"roadside:"+key+":"+width+"x"+height);
  }
  return {at,face,box,deck,wall,end,art,uEye,vEye,eye,near,fine,zoom};
 }
 function text(c,str,x,y,w,size,col,serif=false){
  c.font=(serif?"bold "+size+"px Georgia,serif":"900 "+size+"px Arial,sans-serif");
  c.fillStyle=col;c.textBaseline="middle";c.textAlign="center";c.fillText(str,x,y,w);
 }
 function path(c,pts,color){
  c.beginPath();for(let i=0;i<pts.length;i++)c[i?"lineTo":"moveTo"](...pts[i]);
  c.closePath();c.fillStyle=color;c.fill();
 }
 function circle(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();}
 function icon(c,kind,x,y,size,color,bg){
  c.save();c.translate(x,y);c.scale(size/32,size/32);
  const rect=(x,y,w,h,t=color)=>{c.fillStyle=t;c.fillRect(x,y,w,h);};
  if(kind==="restaurant"){
   for(let i=0;i<3;i++)rect(-12+4*i,-14,2.3,10);
   rect(-12,-6,10.3,4);rect(-8.5,-4,3.4,18);
   path(c,[[4,-3],[5,-10],[10,-15],[11,-15],[11,14],[7,14],[7,2],[4,2]],color);
  }else if(kind==="icecream"){
   path(c,[[-8,1],[8,1],[0,15]],color);
   for(const [x,y] of [[-5,-5],[4,-5],[0,-10]])circle(c,x,y,5.6,color);
  }else if(kind==="fuel"){
   rect(-13,11,20,3);rect(-11,-13,16,25);rect(-8.5,-10.5,11,8,bg);
   c.beginPath();c.moveTo(4,0);c.bezierCurveTo(12,-2,4,10,11,9);c.bezierCurveTo(15,9,13,3,13,-6);
   c.lineTo(8,-12);c.lineWidth=2.4;c.strokeStyle=color;c.stroke();
   rect(10,-8,4,5);
  }else if(kind==="kiosk"){
   rect(-13,-12,22,25);rect(10,-8,3,21);rect(-10,-9,16,3,bg);
   rect(-10,-3,7,9,bg);for(let j=0;j<4;j++)rect(-1,-3+j*3,7,1.2,bg);rect(-10,8,16,1.3,bg);
  }else{
   path(c,[[-15,-3],[15,-3],[11,12],[-11,12]],color);
   for(const i of [-6,0,6])rect(i-1,-.5,2,9,bg);
   for(const i of [-1,1])path(c,[[i*3,-14],[i*6,-14],[i*11,-4],[i*8,-4]],color);
  }
  c.restore();
 }
 function arrow(c,x,y,side,r,col,straight=false){
  c.save();c.translate(x,y);if(straight)c.rotate(-Math.PI/2);c.scale(side*r/12,r/12);
  path(c,[[-13,-3],[2,-3],[-2,-9],[4,-9],[13,0],[4,9],[-2,9],[2,3],[-13,3]],col);
  c.restore();
 }
 function approach(e,o){
  const {s,p}=o,m=model(e,p,p.a+Math.PI/2);
  const {box,art,wall,fine}=m,side=p.side<0?-1:1,col="#145888";
  const w=3.62,h=1.78,z=2.97;
  box(0,0,0,.18,.16,z+.3,"#88969e");
  box(0,0,z-h/2,w,.119,h,"#697e88","#c9d2d3");
  if(m.vEye<0){
   for(const zz of [z-.45,z+.45])box(0,-.092,zz,w-.18,.07,.079,steel);
   box(0,-.131,z-.84,.14,.082,h,"#97a4a8");return;
  }
  wall(-w/2,w/2,.061,z-h/2,z+h/2,col,-1);
  const d=Math.max(1,Math.round(p.d||0));
  art(0,.064,z,w,h,"sign:"+s.id+":"+d+":"+side,(c,W,H)=>{
   c.fillStyle=col;c.fillRect(-W/2,-H/2,W,H);
   c.lineWidth=2;c.strokeStyle="#f6f9fb";c.strokeRect(-W/2+3,-H/2+3,W-6,H-6);
   c.fillStyle="#f7fbfd";c.fillRect(-W/2+9,-H/2+10,42,42);
   icon(c,s.kind,-W/2+30,-H/2+31,33,ink,"#f7fbfd");
   text(c,category[s.kind],21,-24,122,17,"#ffffff");
   text(c,title(s),21,-6,121,13,"#e0f1f3");
   c.fillStyle="#f8d572";c.fillRect(-W/2+8,12,W-16,H/2-20);
   text(c,d+" m",0,26,72,24,"#192f42");
   arrow(c,side*63,25,side,14,"#192f42");
   text(c,"P",-side*66,26,22,22,"#192f42");
  });
  if(fine)box(0,0,0,.31,.3,.18,"#646e6b");
 }
 function pylon(e,o){
  const {s,p}=o,m=model(e,p,p.a+Math.PI/2),{box,art,wall}=m;
  const [,color,,accent]=theme(s),fuel=s.kind==="fuel";
  const dir=m.vEye<0?-1:1,h=5.95;
  box(0,0,0,1.2,1.18,.3,"#bdb9ab");
  box(0,0,.3,.74,.55,3.1,ink);
  box(0,0,2.48,2.9,.5,h-2.48,color,accent);
  wall(-1.45,1.45,dir*.251,2.48,2.59,accent,-1);
  art(0,dir*.26,4.26,2.8,3.17,"pylon:"+s.id+":"+dir,(c,W,H)=>{
   c.fillStyle=color;c.fillRect(-W/2,-H/2,W,H);
   icon(c,s.kind,0,-.293*H,W*.34,paper,color);
   text(c,category[s.kind],0,-.067*H,W*.9,fuel?34:17,paper);
   text(c,fuel?"HOT DOG   6 TR":title(s),0,.089*H,W*.90,15,paper);
   c.fillStyle=accent;c.fillRect(-W/2,H*.215,W,H*.29);
   text(c,dir>0?"P":"WYJAZD",-W*.14,H*.36,W*.58,22,ink);
   arrow(c,W*.31,H*.36,1,W*.11,ink,true);
  },dir,122);
 }
 // Original pond mascot, drawn onto the same UV plane as the sign lettering.
 function frog(c,x,y,size){
  c.save();c.translate(x,y);c.scale(size/100,size/100);
  const oval=(x,y,w,h,col,angle=0)=>{
   c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill();
  };
  const dark="#103d31",light="#a7e146";
  circle(c,0,0,49,"#ffdc72");
  circle(c,-10,-10,36,"#fff5bc");
  oval(0,28,44,13,"#0c684b");oval(0,26,44,10,"#37ae66");
  path(c,[[-39,29],[-19,24],[-26,35]],"#0c684b");
  oval(0,18,21,18,dark);oval(0,17,19,17,"#79c340");oval(0,23,11,11,"#eeefad");
  for(const d of [-1,1]){
   oval(23*d,20,10,12,"#367d33",d*.4);oval(23*d,21,8,10,"#8fcb3a",d*.4);
   for(let j=0;j<3;j++)oval((20+j*4)*d,29-j%2,3.7,3,"#cced5f");
  }
  oval(0,-6,35,24,dark);oval(0,-6,32.5,22,"#70ba32");oval(0,-9,31.5,19,light);
  oval(0,4,25,10,"#ecf391");
  for(const d of [-1,1]){
   const u=d*16;
   circle(c,u,-24,14.5,dark);circle(c,u,-23.6,12.8,light);
   circle(c,u,-23,10.6,"#fffcee");oval(u-1,-22,6.2,7.8,dark);
   circle(c,u-3.2,-25.8,2.64,"#ffffff");circle(c,u+.4,-20.3,1.09,"#d4f7b1");
   oval(u*1.35,-3,5.2,3.4,"#fb9681");
   circle(c,d*3.6,-9,1.45,"#559339");
  }
  c.beginPath();c.moveTo(-14,-3);c.quadraticCurveTo(0,5,14,-3);
  c.bezierCurveTo(10,12,-10,12,-14,-3);c.fillStyle=dark;c.fill();
  oval(0,5.8,6.1,2.2,"#f27c75");
  c.restore();
 }
 // Rows of produce and bottles behind the glazing. Reuse a handful of
 // textures across the entire chain, including the view through an open door.
 function groceries(c,w,h,mode){
  const dark="#12362a",colors=["#eb6950","#f5ce5c","#84c858","#ffa230","#b5e4b3","#57a1bc"];
  const rect=(x,y,l,v,col)=>{c.fillStyle=col;c.fillRect(x,y,l,v);};
  c.save();c.translate(-w/2,-h/2);c.scale(w/120,h/98);
  rect(0,0,120,98,dark);rect(3,1,114,14,"#34604e");rect(10,5,100,3,"#fff2b2");
  if(mode==="inside"){
   path(c,[[43,45],[77,45],[120,98],[0,98]],"#c7be9e");
   rect(44,18,32,31,"#61866d");rect(51,20,18,27,"#e6e9af");
   for(let i=0;i<6;i++){
    const k=i*6;
    rect(k,15+i*3,5,70-i*9,"#4d735b");rect(115-k,15+i*3,5,70-i*9,"#4d735b");
    rect(k,72-i*5,5,4,colors[i]);rect(115-k,72-i*5,5,4,colors[(i+1)%6]);
   }
  }else{
   for(let i=0;i<3;i++){
    const y=34+24*i;
    rect(3,y,114,6,"#decfa8");rect(3,y+4,114,2,"#657866");
    for(let j=0;j<10;j++){
     const x=5+j*11,color=colors[(i*2+Math.floor(j/3)+mode)%6];
     if(i===2){circle(c,x+5,y-6,5.6,color);circle(c,x+6,y-9,2,"#f8e594");}
     else {
      rect(x,y-13,9,13,color);rect(x+1,y-9,7,5,"#ffebc0");
      if(i===0){rect(x+2,y-17,5,4,color);rect(x+2,y-18,5,2,"#f8fbca");}
     }
    }
    for(const x of [12,44,78])rect(x,y,11,3,"#ffd449");
   }
   rect(0,89,120,9,"#254a39");path(c,[[2,0],[101,0],[22,98],[2,98]],"rgba(165,219,235,.19)");
  }
  c.restore();
 }
 const doors=new WeakMap();
 function doorProgress(e,s){
  if(!s.door||!e.g)return 0;
  const p=e.g.playerAvatar,t=e.g.worldT??e.g.t??0;
  const open=!!p?.outside&&distance(p,s.door)<2.95;
  const old=doors.get(s),target=open?1:0;
  const a=!old||t<old.t||t-old.t>1?target:old.value;
  const step=old?Math.max(0,(t-old.t)*2.35):0;
  const value=target?Math.min(1,a+step):Math.max(0,a-step);
  doors.set(s,{t,value});
  return value*value*(3-2*value);
 }
 function shopFront(e,s,m,x,y,h){
  const {wall,box,art,deck,fine}=m;
  const v=y+.054,width=x*2,forest="#07543a",green="#128049",gold="#dffa70";
  wall(-x,x,v,0,h,forest);
  wall(-x,x,v+.01,.23,h-.09,green);
  const lintel=2.52,signBase=lintel+.13,signHeight=h-signBase-.14;
  const edge=x-.41,n=Math.max(2,Math.round((edge-2)/2.02)),span=(edge-2)/n;
  for(const d of [-1,1]){
   for(let i=0;i<n;i++){
    const a=d*(2+span*(i+.5));
    box(a,y+.08,.34,span-.01,.09,lintel-.34,ink);
    wall(a-span/2+.07,a+span/2-.07,v+.08,.43,lintel-.11,"#51776a");
    if(fine)art(a,v+.086,1.4,span-.14,1.92,"groceries:"+(i%3),(c,w,h)=>groceries(c,w,h,i%3),1,88);
   }
   wall(d*edge,d*x,v+.17,0,h-.3,"#8ec341");
   if(fine)for(let j=0;j<3;j++){
    const u=d*(edge+.045+j*.118);
    wall(u,u+d*.052,v+.18,.06,h-.43,forest);
   }
  }
  wall(-2,2,v+.065,.01,lintel,ink);
  art(0,v+.075,1.235,2.10,2.4,"groceries:inside",(c,w,h)=>groceries(c,w,h,"inside"),1,100);
  const open=doorProgress(e,s);
  for(const d of [-1,1]){
   wall(d,d*2,v+.09,.08,lintel-.04,"#326059");
   const u=d*(.505+open*1.01);
   wall(u-.508,u+.508,v+.117,.04,lintel-.08,"#b7c9be");
   wall(u-.465,u+.465,v+.125,.11,lintel-.15,"#386566");
   m.face([[u-.465,v+.13,.43],[u-.465,v+.13,2.34],[u+.44,v+.13,2.34]],"#689095");
   wall(u-.45,u+.45,v+.145,1.01,1.13,gold,-1);
   wall(u-.45,u+.45,v+.145,1.17,1.20,paper,-1);
  }
  box(0,y+.2,signBase,width+.06,.31,signHeight,forest);
  const signW=Math.min(width-.34,signHeight*7.3);
  art(0,y+.363,signBase+signHeight/2,signW,signHeight,"frog-brand:"+s.id,(c,w,h)=>{
   c.fillStyle=forest;c.fillRect(-w/2,-h/2,w,h);
   frog(c,-w*.322,0,h*.965);
   text(c,s.short,w*.08,h*.025,w*.59,h*.86,"#ffffff");
   for(const d of [-1,1])for(let j=0;j<3;j++)circle(c,d*(.433+j*.02)*w,0,h*.026,gold);
  },1,256);
  box(0,v+.52,lintel-.07,4.23,1.25,.18,forest);
  wall(-2.10,2.10,v+1.15,lintel-.045,lintel+.035,gold,-1);
  deck(-1.26,1.26,v+.11,v+1.97,.054,forest);
  const lit=open>.5?"#efff92":"#b8f764";
  for(const z of [.84,1.43]){
   m.face([[-.49,v+z,.064],[0,v+z-.31,.064],[.49,v+z,.064],[.49,v+z+.15,.064],[0,v+z-.16,.064],[-.49,v+z+.15,.064]],lit,-1);
  }
  art(0,v+.198,2.29,1.66,.32,"door-title",(c,w,h)=>{
   c.fillStyle=forest;c.fillRect(-w/2,-h/2,w,h);
   text(c,"WEJŚCIE",0,0,w*.89,h*.82,"#ffffff");
  },1,94);
 }
 function frontage(e,s,p,cpn=false){
  const m=model(e,p),{box,wall,end,deck,face,art,fine,near,uEye,vEye}=m;
  const [wallCol,col,roof,trim]=theme(s),W=p.length,D=p.width,H=p.height;
  const x=W/2,y=D/2,front=vEye>y,entry=cpn?0:(s.number%3-1)*W*.16;
  const food=s.kind==="restaurant",ice=s.kind==="icecream",kiosk=s.kind==="kiosk";
  const style=(s.number-1)%4,gable=food&&(style===0||style===1),hip=kiosk||ice&&style===1||s.kind==="shop"&&style===2;
  const eave=gable?H-1.76:hip?H-.55:H-.15;
  const bottom=kiosk?.88:ice?.8:.49,lintel=Math.min(eave-.97,kiosk?1.99:2.57);
  const fasciaTop=eave-.09,fasciaBase=lintel+.16;
  const sill=food&&style===0?"#764937":col;
  box(0,0,0,W,D,eave,wallCol,roof);
  box(0,0,.03,W+.06,D+.06,bottom-.04,sill);
  const side=uEye>0?1:-1;
  if(Math.abs(uEye)>x){
   const a=side*(x+.04);
   for(const b of [0,eave-.22])end(a,-y,y,b,b+.18,col);
   const panels=kiosk?2:ice?3:5;
   if(fine)for(let j=0;j<panels;j++){
    const v=-y+(j+.5)*D/panels,r=D/(2*panels)*.72;
    end(a,v-r,v+r,bottom+.2,lintel,"#3a535b");
    end(a,v-r+.04,v+r-.04,lintel-.57,lintel-.09,"#79949b");
    end(a,v-.035,v+.035,bottom+.2,lintel,paper);
   }
   if(near)end(a,-y+.2,-y+.29,.1,eave,steel);
  }
  if(vEye<-y){
   wall(-x,x,-y-.045,eave-.46,eave,col);
   if(fine){
    wall(-.82,.82,-y-.05,.04,2.09,"#4e5d5b");
    for(let u=-x+.62;u<x;u+=2.4)if(Math.abs(u)>1.45)wall(u-.54,u+.54,-y-.05,1.32,1.93,"#53666e");
   }
  }
  if(front&&s.frog)shopFront(e,s,m,x,y,eave);
  else if(front){
   const v=y+.04;
   const glass=e.ambient<.69?"#e8a954":"#3b5661",shine=e.ambient<.69?"#ffe5a2":"#96b8be";
   wall(-x+.32,x-.32,v,bottom,lintel,ink);
   const window=(l,r)=>{
    const n=Math.max(1,Math.round((r-l)/(food?2.25:1.65))),step=(r-l)/n;
    for(let i=0;i<n;i++){
     const a=l+i*step+.057,b=l+(i+1)*step-.057;
     wall(a,b,v+.02,bottom+.07,lintel-.07,glass);
     if(!fine)continue;
     wall(a,b,v+.021,lintel-.46,lintel-.09,shine);
     face([[a,v+.03,lintel-.53],[b,v+.03,lintel-.53],[b,v+.03,lintel-.81],[a,v+.03,bottom+.29]],shine,.73);
     if(kiosk||s.kind==="shop"){
      for(let j=0;j<4;j++){
       const l=a+(b-a)*j*.25;
       wall(l,l+(b-a)*.24,v+.04,bottom+.05,bottom+.42+.08*(j%2),[col,trim,paper,"#af4d38"][(i+j)%4]);
       if(near)wall(l,l+(b-a)*.24,v+.045,bottom+.32,bottom+.36,paper);
      }
     }else if(food){
      const u=(a+b)/2;
      wall(u-.019,u+.019,v+.043,lintel-.98,lintel-.53,ink);
      face([[u-.12,v+.046,lintel-.86],[u+.12,v+.046,lintel-.86],[u+.23,v+.046,lintel-1.02],[u-.23,v+.046,lintel-1.02]],"#ffcc73",-1);
      wall(u-.53,u+.53,v+.04,.77,.85,"#a17b62");
      for(const d of [-1,1]){
       wall(u+d*.68-.104,u+d*.68+.104,v+.045,.56,.96,"#3b3a37");
       wall(u+d*.24-.044,u+d*.24+.044,v+.044,.85,.98,paper);
      }
      wall(a,b,v+.051,.57,.595,shine,.82);
     }
    }
   };
   window(-x+.36,entry-.86);window(entry+.86,x-.36);
   if(kiosk||ice){
    wall(entry-.86,entry+.86,v+.05,bottom,lintel,ink);
    box(entry,v+.12,bottom,2.08,.47,.115,"#c1ad83",paper);
    if(fine){
     box(entry+.49,v+.1,bottom+.12,.34,.20,.26,"#41474c");
     box(entry+.49,v+.1,bottom+.38,.3,.19,.06,"#9de4bd");
     for(let i=0;i<4;i++)box(entry-.65+.21*i,v+.09,bottom+.12,.18,.17,.12+.035*i,[paper,trim,"#facbb0","#95c8b4"][i]);
    }
   }else{
    wall(entry-.86,entry+.86,v+.06,.01,lintel,ink);
    for(const d of [-1,1]){
     const u=entry+d*.407;
     wall(u-.365,u+.365,v+.08,.16,lintel-.09,glass);
     wall(u-.365,u+.365,v+.081,1.89,lintel-.12,shine);
     wall(entry+d*.14,entry+d*.175,v+.085,.79,1.29,paper);
    }
    box(entry,v+.21,.015,2,.54,.09,"#aaa99d");
   }
   box(0,y+.105,fasciaBase,W+.13,.27,fasciaTop-fasciaBase,col);
   const signHeight=Math.min(1.58,fasciaTop-fasciaBase),signWidth=Math.min(W-.32,signHeight*(food?12:10));
   const name=cpn?"CPN   •   KASA":title(s);
   art(0,y+.246,(fasciaTop+fasciaBase)/2,signWidth,signHeight,"name:"+s.id,(c,w,h)=>{
    c.fillStyle=col;c.fillRect(-w/2,-h/2,w,h);
    icon(c,s.kind,-w*.429,0,h*.72,paper,col);
    if(food){
     c.fillStyle=trim;c.fillRect(-w*.36,-h*.31,1,h*.62);
     c.fillRect(w*.43,-h*.31,1,h*.62);
    }
    text(c,name,w*.057,h*.02,w*.826,h*.83,paper,food&&style<2);
   });
   wall(-x-.05,x+.05,y+.249,fasciaBase-.062,fasciaBase,trim,-1);
   if(fine){
    for(const d of [-1,1]){
     box(d*(x-.13),y+.04,0,.2,.19,eave-.25,sill);
     box(d*(x-.13),y+.18,lintel-.49,.14,.10,.34,"#ffdb8e",ink,-1);
    }
   }
   if(food&&style<2||ice||kiosk){
    const l=-x+.21,r=x-.21,n=2*Math.round((r-l)/1.28)+1;
    const z0=lintel+.16,z1=lintel-.05,y1=y+(food?1.24:.86);
    for(let i=0;i<n;i++){
     const a=l+(r-l)*i/n,b=l+(r-l)*(i+1)/n,k=i%2?paper:ice?trim:col;
     face([[a,y+.11,z0],[b,y+.11,z0],[b,y1,z1],[a,y1,z1]],k,1.1);
     face([[a,y1,z1],[b,y1,z1],[b,y1,z1-.113],[(a+b)/2,y1,z1-.15],[a,y1,z1-.113]],k,.91);
    }
   }else{
    box(entry,y+.64,lintel-.03,Math.min(5,W*.54),1.35,.143,ink,roof);
    wall(entry-2.12,entry+2.12,y+1.32,lintel+.015,lintel+.062,"#ffdf95",-1);
   }
   // Small enamel menu fixed next to the service hatch or entrance.
   if(fine){
    const u=entry+(entry>0?-1:1)*(kiosk?1.38:1.81);
    const label=cpn?"HOT DOG":ice?"LODY":kiosk?"PRASA":food?"MENU":"SKLEP";
    art(u,y+.24,1.43,.69,.89,"menu:"+label,(c,w,h)=>{
     c.fillStyle="#cda877";c.fillRect(-w/2,-h/2,w,h);c.fillStyle="#254039";c.fillRect(-w/2+3,-h/2+3,w-6,h-6);
     text(c,label,0,-h*.28,w*.83,w*.20,paper,true);
     if(cpn)text(c,"6 TR",0,h*.12,w*.75,w*.34,"#f9cd75");
     else for(let j=0;j<4;j++){c.fillStyle=j%2?paper:"#e1ba7e";c.fillRect(-.34*w,(-.09+j*.11)*h,j%2?w*.52:w*.66,1.65);}
    },1,58);
   }
  }
  if(gable){
   const l=x+.39,r=y+.43;
   for(const d of [-1,1]){
    if(uEye*d>x)face([[d*x,-y,eave],[d*x,y,eave],[d*x,0,H]],wallCol,.78);
   }
   for(const d of vEye<0?[1,-1]:[-1,1]){
    face([[-l,0,H],[l,0,H],[l,r*d,eave],[-l,r*d,eave]],roof,d<0?.84:1.04);
    wall(-l,l,d*r,eave-.15,eave,"#4e3832");
    if(fine)for(let i=1;i<9;i++){
     const t=i/9,v=r*d*t,z=H+(eave-H)*t;
     face([[-l,v,z],[l,v,z],[l,v+.047*d,z-.01],[-l,v+.047*d,z-.01]],roof,.71);
    }
   }
   box(0,0,H-.045,W+.91,.2,.13,roof);
   box(x*.67,-.13,H-.22,.86,.72,1.13,"#9f5846");
   box(x*.67,-.13,H+.91,1,.88,.13,"#51453c");
  }else if(hip){
   const v=y+.35,b=x+.38;
   for(const d of [-1,1])if(uEye*d>x)face([[b*d,-v,eave],[b*d,v,eave],[x*.53*d,y*.38,H],[x*.53*d,-y*.38,H]],roof,.74);
   for(const d of vEye<0?[1,-1]:[-1,1])face([[-b,d*v,eave],[b,d*v,eave],[x*.53,y*.38*d,H],[-x*.53,y*.38*d,H]],roof,.96);
   deck(-x*.53,x*.53,-y*.38,y*.38,H,roof);
  }else{
   box(0,0,eave-.04,W+.53,D+.51,.21,roof,"#878879");
   if(fine&&!ice&&m.eye.z>H){
    box(x*.61,-y*.52,H+.015,1.77,1.18,.46,"#9fa79e");
    for(let i=0;i<4;i++)wall(x*.61-.76,x*.61+.76,-y*.52+.591,H+.09+i*.085,H+.13+i*.085,"#525c58");
   }
  }
  if(ice)cone(m,0,y*.08,H);
  if(food&&style===3){
   box(0,y-.27,H-.01,7,.39,1.2,col);
   art(0,y-.06,H+.58,6.94,1.16,"restaurant-roof:"+col,(c,w,h)=>text(c,"RESTAURACJA",0,1,w*.94,h*.79,paper));
  }
 }
 function cone(m,u,v,z){
  const n=m.fine?12:8,point=(i,d,h)=>[u+d*Math.cos(i*2*Math.PI/n),v+d*Math.sin(i*2*Math.PI/n),z+h];
  const ring=(r1,r2,z1,z2,col)=>{
   const surface=[];
   for(let i=0;i<n;i++){
    const p=point(i,r2,z2),q=point(i+1,r2,z2);
    surface.push({d:(m.uEye-u)*(p[0]+q[0]-2*u)+(m.vEye-v)*(p[1]+q[1]-2*v),
     pts:[point(i,r1,z1),point(i+1,r1,z1),q,p],k:.87+.19*Math.cos(i*2*Math.PI/n-.64)});
   }
   surface.sort((a,b)=>a.d-b.d);for(const p of surface)m.face(p.pts,col,p.k);
  };
  ring(.13,.63,0,1.13,"#de924b");ring(.68,.68,1.12,1.23,"#ffca73");
  ring(.64,.77,1.23,1.46,"#ec84a4");ring(.77,.63,1.46,1.77,"#fba6b9");
  ring(.58,.55,1.77,2.03,"#fff0cb");ring(.55,.03,2.03,2.25,"#fff2d3");
  ring(.13,.13,2.21,2.41,"#be3041");
 }
 function fuel(e,s){
  const st=e.E.stations?.find(v=>v.n===s.station),geo=st&&e.E.cpnGeometry(st);
  if(!geo)return;
  const {width,half,shop,roofHeight:h,side}=geo,l=width/2,r=half+.75;
  const p={x:st.x,y:st.y,a:geo.a},m=model(e,p),col=theme(s)[1],white="#efefe2";
  const {box,art,wall,end,face,deck,vEye,uEye,fine}=m;
  const x=e.pose.x-st.x,y=e.pose.y-st.y,c=Math.cos(p.a),sn=Math.sin(p.a);
  const under=Math.abs(c*x+sn*y)<l+.5&&Math.abs(c*y-sn*x)<r+.65&&m.eye.z>h-.2;
  const queue=(u,v,fn)=>{
   const q=geo.at(u,v);e.queueObject(q.x,q.y,fn,180);
  };
  if(shop){
   const q={...geo.at(shop.u,shop.v),a:geo.a+(side>0?Math.PI:0),length:shop.l,width:shop.w,height:3.48};
   queue(shop.u,shop.v,()=>frontage(e,s,q,true));
  }
  for(const d of [-1,1])for(const sign of [-1,1]){
   const u=d*(l-.8),v=sign*(r-.25);
   queue(u,v,()=>{
    box(u,v,0,.38,.38,h,white);
    box(u,v,0,.44,.44,.35,ink);
    box(u,v,1.05,.39,.39,.32,col);
    if(fine)box(u,v,1.43,.39,.39,.075,col);
   });
  }
  for(const [i,u] of geo.pumps.entries()){
   const v=side*(half+.5);
   queue(u,v,()=>{
    const front=vEye>v?1:-1;
    box(u,v,0,2.1,1,.13,"#aea99b");
    box(u,v,.13,.91,.62,1.8,white);
    box(u,v,.15,.922,.633,.65,col);
    box(u,v,1.86,1.075,.78,.16,col,white);
    const w=v+.32*front;
    wall(u-.39,u+.39,w,1.15,1.76,ink);
    wall(u-.33,u+.33,w+.008*front,1.25,1.67,"#c2d4b3",-1);
    art(u,w+.012*front,1.46,.65,.42,"display:"+i,(c,W,H)=>{
     text(c,"0,00 L",0,0,W*.88,H*.57,ink);
    },front,46);
    art(u,w+.033*front,.5,.82,.42,"pump:"+i,(c,W,H)=>{
     text(c,"CPN",0,0,W*.89,H*.68,paper);
    },front,50);
    if(fine){
     if(!under){
      box(u,v,h-.73,.27,.27,.73,ink);
      box(u,v,h-1.11,.73,.2,.55,"#193b4c");
      art(u,v+front*.108,h-.84,.69,.48,"island:"+i,(c,W,H)=>text(c,String(i+1),0,0,W*.93,H*.8,paper),front,44);
     }
     for(const d of [-1,1]){
      const hose=t=>[u+d*(.39+.33*Math.sin(Math.PI*t)),v+front*.35,1.62-1.24*Math.sin(Math.PI*t)-.46*t];
      for(let j=0;j<12;j++){
       const a=hose(j/12),b=hose((j+1)/12);
       face([a,b,[b[0]+.042,b[1],b[2]],[a[0]+.042,a[1],a[2]]],"#202b30");
      }
      box(u+.45*d,v+front*.31,1.05,.116,.19,.28,d<0?"#208552":"#21292f");
     }
    }
   });
  }
  if(!under)queue(0,0,()=>{
   box(0,0,h,width,2*r,.75,white,"#a4a7a5",1,true);
   const d=vEye>0?1:-1;
   if(Math.abs(vEye)>r){
    wall(-l,l,d*(r+.015),h+.093,h+.64,col,-1);
    art(0,d*(r+.023),h+.36,3.18,.54,"fuel-fascia",(c,W,H)=>text(c,"CPN",0,0,W,H,paper),d,86);
    for(const j of [-1,1])wall(j*(l-.45),j*(l-1.14),d*(r+.024),h+.144,h+.59,"#ffb442",-1);
   }
   if(Math.abs(uEye)>l)end((uEye>0?1:-1)*(l+.01),-r,r,h+.093,h+.64,col,-1);
   if(m.eye.z<h)for(const u of [-l+.94,0,l-.94])for(const v of [r-1.1,-r+1.1])deck(u-.67,u+.67,v-.19,v+.19,h-.038,"#ffe9ab",-1);
  });
 }
 // Paint the forecourt before lane strokes. Parking bays clear the driving
 // loop on the right. The fuel forecourt stays open between both dispensers.
 function bay(e,s){
  const m=model(e,s.bay),w=s.bay.width/2,l=s.bay.length/2;
  m.deck(-l,l,-w-.25,w+.07,.028,"#717873");
  m.deck(-l+.11,l-.11,-w+.08,w+.08,.033,"#48525b");
  for(const d of [-1,1])m.deck(d*l,d*(l-.15),-w+.04,w+.08,.035,"#fffee9");
  m.deck(-l,l,-w,-w+.12,.035,"#fffee9");
  for(let i=0;i<7;i++)m.deck(-l+i*2,-l+i*2+1,w-.17,w-.05,.035,"#fffefa");
  // A painted P read from the near lane with the driver facing north.
  m.deck(-1.47,1.47,-1.02,1.02,.037,"#175695");
  for(const [u,v,du,dv] of [[-1.08,-.6,2.16,.27],[-1.08,-.34,.27,.8],[-.93,.4,.99,.26],[-.06,-.38,.27,.91]])
   m.deck(u,u+du,-v,-v-dv,.039,"#f4faf1");
  const points=[{...s.bay,x:s.bay.x+w},...s.walk];
  for(let j=0;j<points.length-1;j++){
   const a=points[j],b=points[j+1],theta=Math.atan2(b.y-a.y,b.x-a.x),d=distance(a,b);
   const p=model(e,a,theta);
   p.deck(-.18,d+.12,-1.02,1.02,.026,"#a3a694");
   p.deck(-.10,d+.09,-.91,.91,.035,"#d5ccbb");
   if(p.fine)for(let k=1;k<d;k++)p.deck(k,k+.022,-.91,.91,.036,"#93948a");
  }
  const apron=model(e,s.facade),x=s.facade.length/2,y=s.facade.width/2;
  apron.deck(-x-.4,x+.4,y-.15,y+2.24,.044,"#bbb8a8");
  apron.deck(-x-.4,x+.4,y+2.15,y+2.24,.046,"#e4e3d3");
 }
 function ground(e){
  for(const {s,p,type} of e.items){
   if(type!=="lot")continue;
   const m=model(e,p),{deck}=m,w=p.length*.5;
   const fuel=s.kind==="fuel",stone=e.snow>.45?"#bac0c0":"#aaa99e";
   const t=fuel?-19:Math.min(-17,-14-(s.facade?.width||0)/2-1.4);
   deck(-w,w,t,13.4,.006,stone);
   deck(-w+.32,w-.32,t+.31,13.08,.008,e.snow>.45?"#929898":"#5b646a");
   if(!fuel){
    const b=s.facade;
    if(b){
     const y=-14+b.width/2;
     deck(-b.length/2-1.5,b.length/2+1.5,t+.07,y+1.78,.023,"#b3aea0");
     deck(-b.length/2-1.5,b.length/2+1.5,y+1.71,y+1.82,.026,"#d2d2bd");
     if(m.fine)for(let i=-b.length/2-1;i<b.length/2+1.5;i++)
      deck(i,i+.012,y+.04,y+1.7,.029,"#939287");
    }
    for(let j=0;j<=9;j++){
     const u=(j-4.5)*3.5;
     deck(u-.054,u+.054,5.76,11.34,.025,"#edead0");
    }
    deck(-15.8,15.8,11.28,11.4,.025,"#edead0");
    for(const d of [-1,1])for(let j=0;j<5;j++){
     const u=d*15.95,v=5.8+j*1.07;
     m.face([[u,v,.024],[u,v+.19,.024],[u+2*d,v+.99,.024],[u+2*d,v+.80,.024]],"#eee5c0");
    }
    if(m.fine)for(let j=-4;j<=4;j++){
     deck(j*3.5-.9,j*3.5+.9,10.73,10.93,.04,"#d1b86c");
    }
   }
   if(fuel){
    deck(-13,13,-5.1,5.1,.025,"#8c908b");
    for(const u of [-5,5])for(const j of [-1,1])deck(u-1.12,u+1.12,j*4.91,j*4.91+.08,.032,"#ffe69b");
   }
  }
 }
 function markings(e){
  for(const {s,p,type} of e.items){
   if(type==="frog"){bay(e,s);continue;}
   if(type!=="lot"&&type!=="pylon")continue;
   const m=model(e,s.lot);
   const paint=(u,v,a)=>{
    const c=Math.cos(a),sn=Math.sin(a);
    const points=[[-1.59,-.123],[.41,-.123],[.1,-.58],[.52,-.58],[1.59,0],[.52,.58],[.1,.58],[.41,.123],[-1.59,.123]];
    m.face(points.map(([x,y])=>[u+x*c-y*sn,v+y*c+x*sn,.043]),"#eee8d2");
   };
   if(type==="lot"){
    paint(15.8,2,0);paint(-15.8,-2,Math.PI);
    paint(-1.94,38,Math.PI/2);
    // The lane arriving at the loop can use either branch.
    m.face([[1.87,38.4,.041],[2.11,38.4,.041],[2.11,37.2,.041],[1.87,37.2,.041]],"#ede8d1");
    m.face([[.61,37.2,.041],[1.41,36.55,.041],[1.41,37.07,.041],[2.57,37.07,.041],[2.57,36.55,.041],[3.37,37.2,.041],[2.57,37.85,.041],[2.57,37.33,.041],[1.41,37.33,.041],[1.41,37.85,.041]],"#ede8d1");
   }else paint(1.98,108,-Math.PI/2);
  }
 }
 function draw(e){
  for(const o of e.items){
   const {s,p,type}=o;
   if(type==="sign"||type==="pylon"){
    e.queueObject(p.x,p.y,()=>type==="sign"?approach(e,o):pylon(e,o),157);
   }else if(s.kind==="fuel")fuel(e,s);
   else if(valid(s.facade)){
    const b=s.facade,wall=s.buildings?.[0]||null;
    e.queueObject(b.x,b.y,()=>frontage(e,s,b),181,distance(b,e.pose),wall);
    if(wall)e.structureShadows?.push(wall);
   }
  }
 }
 root.DrivingRoadsideVisuals=Object.freeze({frame,draw,ground,markings,frog});
})(typeof globalThis!=="undefined"?globalThis:this);
