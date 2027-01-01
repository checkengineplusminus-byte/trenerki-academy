/* Local character state and food purchases share the career checkpoint. */
var drivingNeeds=(function(){
 "use strict";
 const finite=(n,d,min=0,max=100)=>Number.isFinite(n)?Math.max(min,Math.min(n,max)):d;
 function restore(raw){
  return {bag:goods.map((_,i)=>Math.floor(finite(raw?.bag?.[i],0,0,24))),orders:Math.floor(finite(raw?.orders,0,0,1e7)),health:finite(raw?.health,100,1),hunger:finite(raw?.hunger,0),
   snack:raw?.snack!==false,meals:Math.floor(finite(raw?.meals,0,0,1e7)),hurt:raw?.hurt===true};
 }
 function state(g){return g.career.needs??=restore();}
 function pace(g){
  const n=g.career?.needs;if(!n||g.practicalExamActive)return 1;
  const strain=finite((n.hunger-75)/25,0,0,1);
  return 1-.49*strain-.10*finite((30-n.health)/30,0,0,1);
 }
 function tick(g,dt,moving,run=false){
  if(!g.career||g.practicalExamActive||g.done)return;
  const n=state(g);
  if(g.accident){
   if(!n.hurt){
    const loss=finite((g.accident.impact?.speedKmh||20)*.48,10,5,45);
    n.health=Math.max(1,n.health-loss);n.hurt=true;
   }
   return;
  }
  n.hurt=false;
  if(!moving||!Number.isFinite(dt)||dt<=0)return;
  const prev=n.hunger;
  // No offline time, parked menus, loading screens or real clock jumps.
  n.hunger=Math.min(100,n.hunger+Math.min(dt,.25)*(g.playerAvatar?.outside?(run ? .116 : .078):.052));
  if(n.hunger>90)n.health=Math.max(1,n.health-(n.hunger-90)*.004*Math.min(dt,.25));
  else if(n.hunger<35)n.health=Math.min(100,n.health+.064*dt);
  if(prev<80&&n.hunger>=80)return "Głód spowalnia jazdę i chód. Dotknij pasków, żeby znaleźć posiłek.";
 }
 const meals={
  restaurant:[["Pierogi z serem",26,76,24],["Rosół z makaronem",14,52,16],["Ryba z ziemniakami",39,87,26],["Żurek z jajkiem",19,68,20],["Gołąbki",32,80,24],["Placki ziemniaczane",23,63,17],["Naleśniki z owocami",25,66,18],["Krupnik",15,50,15],["Kopytka z sosem",24,71,19],["Pomidorowa",14,55,16],["Schabowy z surówką",36,92,25],["Kasza z grzybami",28,74,22]],
  fuel:[["Hot dog",6,39,6],["Tost",5,34,5],["Banan",3,22,7]],
  kiosk:[["Drożdżówka",4,29,5],["Jabłko",2,18,6],["Obwarzanek",3,22,3]],
  shop:[["Bułka z serem",5,39,8],["Kefir i kajzerka",6,41,10],["Sałatka",7,43,12],["Jogurt z musli",6,36,9]],
  icecream:[["Śmietankowe",4,23,6],["Sorbet malinowy",5,26,8],["Truskawkowe",4,22,6],["Pistacjowe",6,28,7],["Czekoladowe",5,27,6],["Cytrynowe",4,21,6]]
 };
 function menu(s){
  const list=meals[s.kind];if(!list)return [];
  const i=((s.number||1)-1)%list.length;
  return [list[i],list[(i+1)%list.length],list[(i+2)%list.length],["Kanapka na drogę",0,34,4]];
 }
 function nearby(E,g){
  const p=g.playerAvatar?.outside?g.playerAvatar:g;
  let best=null,d=18;
  for(const s of E.roadsideSites||[]){
   const dx=p.x-s.targetX,dy=p.y-s.targetY;
   if(Math.abs(dx)>d||Math.abs(dy)>d)continue;
   const gap=Math.hypot(dx,dy);if(gap<d){best=s;d=gap;}
  }
  return best;
 }
 function eat(E,C,g,s,i){
  const n=state(g),c=g.career;
  if(!g.playerAvatar?.outside&&Math.abs(g.v)>.08||g.accident||g.done||g.pursuit||g.practicalExamActive)return "Najpierw zatrzymaj się w spokojnym miejscu.";
  if(s&&nearby(E,g)!==s)return "Podejdź bliżej punktu obsługi.";
  if(!s&&!n.snack)return "Zapas już wykorzystany. Uzupełnisz go przy następnym posiłku.";
  const item=s?menu(s)[i]:["Kanapka z plecaka",0,45,6];
  if(!item)return "Wybierz posiłek z menu.";
  const [title,cost,food,health]=item;
  if(n.hunger<1&&n.health>99)return "Masz pełne zdrowie i nie czujesz głodu.";
  if(cost>c.balance)return "Za mało Trybów. Możesz wybrać bezpłatną kanapkę.";
  const was=n.hunger,before=n.health;
  n.hunger=Math.max(0,n.hunger-food);n.health=Math.min(100,n.health+health);n.meals++;n.snack=!!s;
  if(cost){
   c.balance-=cost;
   c.history.push({type:"meal",id:"meal:"+n.meals,title,vehicleId:C.vehicleId(E,g),at:g.worldT||0,amount:-cost});
   if(c.history.length>C.HISTORY)c.history.splice(0,c.history.length-C.HISTORY);
  }
  return title+" · głód −"+Math.round(was-n.hunger)+" · zdrowie +"+Math.round(n.health-before);
 }
 // Prices in whole Tryby. A purchase transfers goods to the saved backpack.
 const goods=[
  ["Hot dog z parówką",7,42,7],["Parówka na ciepło",4,25,4],["Zapiekanka",10,55,10],["Kanapka z szynką",9,46,10],
  ["Cola 0,5 l",6,9,2],["Woda 0,5 l",3,4,5],["Sok jabłkowy",5,12,6],["Kefir",4,18,7],
  ["Banan",2,20,7],["Jabłko",2,15,7],["Sałatka z kurczakiem",15,54,17],["Jogurt owocowy",4,22,6],
  ["Kajzerka",1,12,2],["Pączek",4,23,3],["Drożdżówka",5,28,5],["Rogalik",4,24,4]
 ];
 const count=bag=>bag.reduce((n,a)=>n+a,0);
 function checkout(g,C,basket){
  const c=g.career,n=state(g),p=g.playerAvatar;
  if(!p?.outside||!Array.isArray(basket)||basket.length!==goods.length||Array.from(basket).some(v=>!Number.isInteger(v)||v<0||v>24)||!count(basket))return "Koszyk jest pusty.";
  const cost=basket.reduce((n,q,i)=>n+q*goods[i][1],0);
  if(cost>c.balance)return "Brakuje "+(cost-c.balance)+" TR. Odłóż część produktów.";
  if(count(n.bag)+count(basket)>24)return "W plecaku zmieszczą się 24 produkty. Zwolnij miejsce.";
  n.bag=n.bag.map((q,i)=>q+basket[i]);c.balance-=cost;n.orders++;
  c.history.push({type:"meal",id:"frog:"+n.orders,title:"Pod Żabką · zakupy",vehicleId:"player:"+g.index,amount:-cost,at:g.worldT||0});
  if(c.history.length>C.HISTORY)c.history.shift();
  basket.fill(0);return "";
 }
 function use(g,i){
  const n=state(g);
  if(!Number.isInteger(i)||!n.bag[i]||!goods[i]||g.done||g.accident||g.pursuit||g.practicalExamActive||!g.playerAvatar?.outside&&Math.abs(g.v)>.08)return "Nie można teraz skorzystać z plecaka.";
  const [name,,food,health]=goods[i];
  if(!n.hunger&&n.health>=100)return "Zachowaj na później. Masz już pełne zdrowie i nie czujesz głodu.";
  n.bag[i]--;n.meals++;n.hunger=Math.max(0,n.hunger-food);n.health=Math.min(100,n.health+health);
  return name+" · zdrowie "+Math.ceil(n.health)+"% · głód "+Math.floor(n.hunger)+"%";
 }
 function market(o){
  const {E,get}=o,$=id=>document.getElementById(id),enter=$("frog-enter"),dialog=$("frog-store"),canvas=$("frog-room"),C=canvas.getContext("2d"),offer=$("frog-offer"),msg=$("frog-tip"),total=$("frog-total"),wallet=$("frog-wallet");
  const basket=goods.map(()=>0),zones=["Na ciepło","Napoje","Świeże","Piekarnia","Kasa"];
  let x=210,y=246,target=null,raf=0,phase=0,time=0,zone=-1,near=null,keys=new Set();
  const rect=(x,y,w,h,col,r=0)=>{C.fillStyle=col;C.beginPath();C.roundRect(x,y,w,h,r);C.fill();};
  const dot=(x,y,r,col)=>{C.beginPath();C.arc(x,y,r,0,Math.PI*2);C.fillStyle=col;C.fill();};
  const label=(word,x,y,size=13,color="#fff")=>{C.textAlign="center";C.fillStyle=color;C.font="bold "+size+"px system-ui";C.fillText(word,x,y);};
  function person(x,y,shirt,walking,clerk=false){
   C.save();C.translate(x,y);C.scale(.93,.93);
   C.fillStyle="#192c3136";C.beginPath();C.ellipse(2,2,18,6,0,0,Math.PI*2);C.fill();
   for(const i of [-1,1]){const step=walking?Math.sin(phase)*i*3:0;rect(i*5-3,-17+step,7,17,"#304555",2);rect(i*5-4,-3+step,9,5,"#1c2b36",2);}
   rect(-11,-36,22,24,shirt,7);rect(-12,-24,24,3,clerk?"#d6eb54":"#164565",1);
   if(!clerk)rect(-8,-30,16,15,"#172d40",4);
   dot(-12,-16,3.5,"#d69d71");dot(12,-16,3.5,"#d69d71");
   dot(0,-40,11,"#f1bb88");dot(0,-45,10,"#543927");
   if(clerk){rect(-11,-51,22,7,"#0d5536",3);dot(-4,-39,1.2,"#301f19");dot(4,-39,1.2,"#301f19");}
   C.restore();
  }
  function draw(){
   C.save();C.scale(2,2);rect(0,0,420,280,"#edecdf");
   for(let i=0;i<12;i++)for(let j=0;j<9;j++)rect(i*35,j*35,34,34,(i+j)%2?"#dadccf":"#e4e6db");
   rect(0,0,420,59,"#0d553c");rect(0,55,420,5,"#99cb5a");
   rect(142,7,136,37,"#f7f6df",8);
   dot(167,27,12,"#76ad42");for(let i of [160,174]){dot(i,20,6.6,"#76ad42");dot(i,20,4.1,"#fff");dot(i,20,2.1,"#112d24");}
   C.beginPath();C.arc(167,26,7,.25,Math.PI-.25);C.strokeStyle="#123629";C.lineWidth=1.7;C.stroke();
   if(globalThis.DrivingRoadsideVisuals?.frog){
    rect(149,10,36,31,"#f7f6df");DrivingRoadsideVisuals.frog(C,167,25,32);
   }
   label("Pod Żabką",225,31,15,"#134b37");
   rect(0,259,420,22,"#0d553c");rect(158,259,104,22,"#91bc88");label("↓ WYJŚCIE",210,274,12,"#0c3f2c");
   const colors=["#df7345","#7fae37","#d44531","#edc344","#e0e7da","#6798b2"];
   for(let k=0;k<4;k++){
    const left=k%2?301:6,top=k<2?8:141;
    rect(left+2,top+6,113,94,"#10393141",7);
    rect(left,top,113,94,"#3f554c",6);
    rect(left+3,top+25,107,64,"#253831",3);
    for(let row=0;row<2;row++){
     const y=top+53+row*31;
     rect(left+2,y,109,5,"#f2e2b7");
     for(let j=0;j<7;j++){
      const x=left+11+j*15,c=colors[(j+row*4+k)%colors.length];
      if(k===1){rect(x-2,y-22,5,6,"#d5ded9",1);rect(x-5,y-17,11,17,c,3);rect(x-5,y-12,11,6,"#f8e9c9",1);}
      else if(k===2){dot(x,y-6,6,j%3===0?"#ca3d2d":c);rect(x-1,y-14,5,3,"#9ebe52",2);}
      else {rect(x-5,y-20,11,20,k===0?"#f2b85c":"#ce8d41",5);rect(x-2,y-18,5,16,k===0?"#994224":"#eeb964",2);}
      if(j%3===0)rect(x-4,y+1,11,4,"#f8d546");
     }
    }
    rect(left+2,top+2,109,21,zone===k?"#f7d865":"#e7f2de",4);label(zones[k],left+56,top+17,13,"#123e2e");
   }
   person(211,96,"#2a9160",false,true);
   rect(149,87,122,38,"#143d31",6);rect(146,83,128,15,"#f2ce8a",4);rect(160,67,31,24,"#334446",3);rect(163,70,25,14,"#72d69c",1);
   label("KASA",211,117,14,zone===4?"#ffe05e":"#fff");
   if(target){dot(target.x,target.y,7,"#1586647d");dot(target.x,target.y,3,"#fff");}
   person(x,y,o.shirt?.()||"#79557b",!!target||keys.size>0);
   C.restore();
  }
  const cost=()=>basket.reduce((n,q,i)=>n+q*goods[i][1],0);
  function totals(){
   total.textContent="Kasa · "+count(basket)+" szt. · "+cost()+" TR";
   wallet.textContent=get().career.balance+" TR";
  }
  function button(text,fn,id){
   const b=document.createElement("button");b.type="button";b.textContent=text;b.id=id;b.onclick=fn;
   offer.append(b);return b;
  }
  function select(id,notice){
   zone=id;offer.replaceChildren();totals();
   msg.textContent=notice||["Wybierz coś na ciepło.","Wybierz napój.","Wybierz świeży produkt.","Wybierz pieczywo.","Sprawdź koszyk przed zapłatą."][id]||"Dotknij regału lub podejdź do niego klawiszami WASD.";
   if(id===-1){
    for(let i=0;i<4;i++)button(zones[i],()=>walkTo(i),"frog-shelf-"+i);
   }else if(id===4){
    basket.forEach((q,i)=>{if(q)button("−   "+goods[i][0]+" × "+q,()=>{basket[i]--;select(4);},"frog-remove-"+i);});
    if(!count(basket))msg.textContent=notice||"Koszyk jest pusty. Wybierz regał.";
    if(count(basket))button("Zapłać "+cost()+" TR",()=>{
     if(zone!==4||!dialog.open||!count(basket))return;
     const value=cost(),reason=checkout(get(),globalThis.drivingCareers,basket);
     if(reason){msg.textContent=reason;return;}
     o.save();select(4,"Zapłacono "+value+" TR. Zakupy są w plecaku. Dotknij pasków po wyjściu, żeby zjeść.");
    },"frog-pay");
    button("Wróć do regałów",()=>select(-1),"frog-more");
   }else{
    for(let i=id*4;i<id*4+4;i++){
     const [name,price]=goods[i];
     button(name+" · "+price+" TR",()=>{
      if(count(basket)>=24){msg.textContent="Koszyk jest pełny.";return;}
      basket[i]++;totals();msg.textContent=name+" · w koszyku "+basket[i]+" szt.";
     },"frog-item-"+i);
    }
   }
   draw();
  }
  const spots=[[132,139],[288,139],[132,211],[288,211],[210,149]];
  function walkTo(id){
   const [a,b]=spots[id];target={x:a,y:b,id};keys.clear();run();
  }
  function run(){if(!raf){time=performance.now();raf=requestAnimationFrame(move);}}
  function move(t){
   raf=0;if(!dialog.open)return;
   const dt=Math.min(.06,(t-time)/1000),span=dt*212*pace(get());time=t;
   let dx=0,dy=0;
   if(target){dx=target.x-x;dy=target.y-y;}
   else{dx=Number(keys.has("right"))-Number(keys.has("left"));dy=Number(keys.has("down"))-Number(keys.has("up"));}
   const d=Math.hypot(dx,dy)||1;phase+=span*.095;
   if(target&&d<=span){x=target.x;y=target.y;const id=target.id;target=null;select(id);return;}
   x=finite(x+dx/d*span,x,132,288);y=finite(y+dy/d*span,y,136,251);
   if(!target){
    const id=spots.findIndex(([a,b])=>Math.hypot(a-x,b-y)<32);
    if(id!==zone)select(id);
   }
   draw();if(keys.size||target)raf=requestAnimationFrame(move);
  }
  canvas.onclick=e=>{
   const r=canvas.getBoundingClientRect(),u=(e.clientX-r.left)*420/r.width,v=(e.clientY-r.top)*280/r.height;
   if(v>254&&u>155&&u<265){leave();return;}
   if(u<124||u>296)walkTo((u>296?1:0)+(v>=123?2:0));
   else if(v<131)walkTo(4);
   else {target={x:finite(u,210,132,288),y:finite(v,210,136,251),id:-1};run();}
  };
  const map={ArrowUp:"up",KeyW:"up",ArrowDown:"down",KeyS:"down",ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right"};
  dialog.onkeydown=e=>{if(map[e.code]){e.preventDefault();e.stopPropagation();target=null;keys.add(map[e.code]);run();}};
  dialog.onkeyup=e=>{if(map[e.code])keys.delete(map[e.code]);};
  function leave(){if(dialog.open)dialog.close();}
  $("frog-exit").onclick=leave;total.onclick=()=>walkTo(4);
  dialog.onclose=()=>{keys.clear();target=null;cancelAnimationFrame(raf);raf=0;basket.fill(0);o.resume();};
  function hud(hidden){
   const p=get().playerAvatar;
   near=!hidden&&p?.outside&&E.frogEntrance?.(p.x,p.y);
   enter.hidden=!near;
  }
  enter.onclick=()=>{
   const p=get().playerAvatar;if(!near||!p?.outside||!E.frogEntrance?.(p.x,p.y)||o.locked())return;
   o.pause();x=210;y=246;phase=0;basket.fill(0);dialog.showModal();select(-1);
  };
  return {hud};
 }
 return {restore,state,pace,nearby,tick,menu,eat,market,goods,use,checkout};
})();
if(typeof module!=="undefined")module.exports=drivingNeeds;
