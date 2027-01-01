/* Hands-on tasks in the neighbourhood. The shift controller owns rewards and saves. */
var drivingActivities=(function(){
 "use strict";
 const css=`
 .td-act{--label:14px;--copy:16px;font:600 var(--copy)/1.33 system-ui,sans-serif;color:#f3faf7;letter-spacing:0;margin:9px auto 12px;max-width:475px;min-width:0;overflow-wrap:anywhere}
 .td-act.td-junior{--copy:19px;--label:16px}
 .td-act .td-desk{position:relative;border-radius:15px;background:#173949;overflow:hidden;isolation:isolate}
 .td-act svg{display:block;width:100%;height:auto;pointer-events:none}
 .td-act .td-desk>svg{max-height:179px}
 .td-act .td-cake{max-width:413px;margin:auto}
 .td-act .td-flowers{max-width:372px;margin:auto;background:#bcdaca}
 .td-act .td-request,.td-act .td-tip{text-wrap:pretty}
 .td-act .td-tools:empty{display:none}
 .td-act .td-request{margin:6px 0 9px}
 .td-act .td-tip{font-size:var(--label);font-weight:600;color:#b5efe3;padding:6px 1px;min-height:1.5em}
 .td-act .td-tip[data-try]{color:#ffda91}
 .td-act .td-grid{display:grid;grid-template-columns:repeat(var(--cols,3),minmax(0,1fr));gap:6px}
 .td-act .td-tools{display:flex;gap:6px;margin-top:7px}
 :is(#shift-body,.td-act) .td-act button.td-key,.td-act button.td-key{
  cursor:pointer;touch-action:manipulation;border-radius:11px;display:flex;flex-direction:column;align-items:center;
  justify-content:center;gap:4px;flex:1;min-width:0;width:100%;min-height:45px;font:680 var(--label)/1.13 system-ui,sans-serif;
  color:#f6fbfa;border:1px solid #60838c;background:#244752;text-align:center;margin:0;padding:8px 3px;transition:transform .12s}
 :is(#shift-body,.td-act) .td-act button.td-key:active,.td-act button.td-key:active{transform:scale(.95)}
 .td-act button.td-key:focus-visible{outline:3px solid #ffdf99;outline-offset:-3px}
 .td-act .td-key svg{width:32px;height:32px}
 .td-act .td-count{font-size:.93em;color:#abeed9}
 :is(#shift-body,.td-act) .td-act button.td-next,.td-act button.td-next{background:#94e7cb;color:#113639;border-color:#94e7cb;flex:1.65}
 .td-act .td-seq{display:flex;justify-content:center;gap:5px;align-items:center;padding:10px 7px}
 .td-act .td-slot{box-sizing:border-box;background:#102934;min-width:0;flex:0 1 54px;min-height:56px;display:grid;place-items:center;border-radius:11px;color:#e6f8f3;font-size:var(--label);font-weight:800;padding:4px 1px}
 .td-act .td-slot svg{width:26px}
 .td-act .td-slot.td-match{background:#245e5b;box-shadow:inset 0 0 0 2px #91eed5}
 .td-act .td-map{margin:auto;position:relative;width:100%;max-width:366px;aspect-ratio:300/166}
 .td-act .td-bike{max-width:350px;aspect-ratio:300/150;margin:auto}
 .td-act .td-desk.td-bike>svg{max-height:none}
 .td-act .td-desk.td-work{max-width:408px;margin:auto;font-variant-numeric:tabular-nums}
 .td-act .td-desk.td-work>svg{max-height:none}
 .td-act .td-work svg{font-family:system-ui,sans-serif}
 .td-act .td-work~.td-grid .td-count{font-variant-numeric:tabular-nums}
 :is(#shift-body,.td-act) .td-act button.td-key[data-lit],.td-act button.td-key[data-lit]{border-color:#75efc5;background:#1c5b56}
 .td-act .td-key:disabled{opacity:.58;cursor:default}
 :is(#shift-body,.td-act) .td-act button.td-target,.td-act button.td-target{position:absolute;width:44px;height:44px;display:grid;place-items:center;min-height:44px;
  margin:-22px 0 0 -22px;padding:0;background:none;border:0;border-radius:50%;touch-action:manipulation;cursor:pointer;place-content:center;gap:0}
 .td-act .td-target span{display:grid;place-items:center;color:#172e41;font:800 17px system-ui;
  height:31px;width:31px;border-radius:50%;background:#fff8e5;box-shadow:0 1px 5px #00183270}
 .td-act .td-target[data-lit] span{background:#ffce65;box-shadow:0 0 15px #ffdb6499}
 .td-act .td-target[data-guide] span{outline:2px dashed #ffdc72;outline-offset:3px}
 .td-act button.td-target:focus-visible span{outline:3px solid #78eec9;outline-offset:3px}
 @media(max-height:440px){
  .td-act .td-desk>svg{max-height:94px}
  .td-act .td-cake{max-width:217px}
  .td-act .td-flowers{max-width:195px}
  .td-act .td-map{max-width:267px}
  .td-act .td-bike{max-width:261px}
  .td-act .td-desk.td-work{max-width:300px}
  .td-act .td-request{margin:2px 0 5px}
  .td-act .td-tip{padding:3px 1px}
  .td-act .td-seq{padding:5px}
  .td-act .td-slot{min-height:43px}
  .td-act .td-key svg{height:25px;width:25px}
 }
 @media(prefers-reduced-motion:no-preference){
  .td-act .td-new{animation:tdAppear .32s ease-out both;transform-box:fill-box;transform-origin:center}
  .td-act .td-play{animation:tdFlash .55s ease-out both}
  .td-act .td-spin{animation:tdTurn 1.1s ease-out both;transform-box:fill-box;transform-origin:center}
  @keyframes tdTurn{to{transform:rotate(360deg)}}
  @keyframes tdAppear{from{opacity:0;transform:translateY(-8px)}}
  @keyframes tdFlash{0%,100%{transform:scale(1)}36%{transform:scale(1.07);background:#406373;box-shadow:0 0 0 2px #ffdc89}}
 }
 `;
 const el=(tag,cls,txt="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n;};
 const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
 const svg=(w,h,inside)=>'<svg aria-hidden="true" focusable="false" viewBox="0 0 '+w+' '+h+'" xmlns="http://www.w3.org/2000/svg">'+inside+'</svg>';
 const group=(x,y,s,markup)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+markup+'</g>';
 const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const box=(x,y,w,h,r,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
 const line=(d,c,w=2)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+w+'"/>';
 const fill=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>';
 const wrap=(s)=>'<g class="td-new">'+s+'</g>';
 const label=(x,y,text,size=14,color="#e6fbf6")=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="middle" font-weight="700" fill="'+color+'">'+text+'</text>';
 function cake({seed,desk,ask,tip,grid,keys,finish}){
  const cream=["waniliowy","malinowy","kakaowy"],fruit=["kiwi","borówki","wiśnie"];
  const icing=["#fff3ce","#f998b0","#86503c"],c=seed%3,f=(seed+Math.floor(seed/3)+1)%3;
  const topping=[
   dot(0,0,10,"#508348")+dot(0,0,9,"#b7d963")+dot(0,0,4,"#fff6b2")+range(10,i=>dot(6*Math.sin(i*.628),6*Math.cos(i*.628),.8,"#245844")),
   dot(0,0,10,"#4a458d")+dot(-1,-2,8,"#7c84df")+fill("M-2 -8L0 -5 4 -7 3 -3 6 0 1 0 -1 3 -3 0 -6 -1 -3 -4Z","#3b4177")+dot(-5,2,1.7,"#d5eaff"),
   line("M-2 1Q-3 -10 7 -13","#387052",2)+fill("M5 -11Q5 -18 -4 -15Q-4 -10 5 -11","#499b63")+dot(-1,3,9,"#be3856")+dot(-2,1,7,"#ea4552")+dot(-6,-1,2,"#fff2d6")
  ];
  ask("„Dziadek uwielbia krem "+cream[c]+" i "+fruit[f]+"!”");
  function paint(color,t){
   const stuff=t===undefined?"":range(5,i=>group(97+i*26,53-(i%2)*5,.92,topping[t]));
   desk.innerHTML=svg(300,130,box(0,0,300,130,0,"#f5dcbf")+
    range(16,i=>box(i*20,0,10,130,0,"#f9e4ce"))+line("M0 1Q150 59 300 1","#99624f",1.2)+
    range(8,i=>group(17+38*i,29-1.15*(i-3.5)**2,1,fill("M-9 0H9L0 13Z",["#d87075","#299d94","#db963c"][i%3])))+
    box(0,100,300,32,0,"#bd7562")+'<ellipse cx="155" cy="111" rx="103" ry="9" fill="#93574d"/>'+
    box(61,101,178,11,6,"#7ba7ab")+box(60,100,180,8,5,"#ecfafa")+
    box(76,54,148,48,6,"#c07a41")+box(77,60,146,36,4,"#efb962")+box(76,75,148,9,2,"#a23f53")+box(76,73,148,5,2,"#ffdfc8")+
    (color===undefined?box(76,52,148,11,5,"#ffc677"):wrap(fill("M75 61Q75 51 85 51H215Q225 51 225 61V74Q216 82 210 70T188 69T165 71T140 66T118 74T95 69T75 73Z",icing[color])+line("M86 57H214","#fff9e484",3)))+
    wrap(stuff)+(t===f?wrap(group(150,85,1,
      box(-21,-12,42,24,12,"#fff3d6")+box(-19,-10,38,20,10,"#ffd782")+
      '<text x="0" y="7" text-anchor="middle" font-size="19" font-weight="800" fill="#783e33">80</text>')):""));
  }
  paint();tip("Zacznij od kremu.");
  const names=["Wanilia","Malina","Kakao"];
  names.forEach((name,i)=>keys(grid,"cream-"+i,name,dot(0,0,13,icing[i])+line("M-8 3Q-3 -9 6 -5","#fff9e5",3),()=>{
   paint(i);
   if(i!==c)return tip("Spróbuj jeszcze raz. Dziadek lubi krem "+cream[c]+".",true);
   tip("Pycha! Ułóż owoce na wierzchu.");grid.replaceChildren();
   fruit.forEach((name,j)=>keys(grid,"fruit-"+j,name[0].toUpperCase()+name.slice(1),group(0,1,1.15,topping[j]),()=>{
    paint(i,j);
    if(j!==f)return tip("Zamień owoce na "+fruit[f]+".",true);
    grid.replaceChildren();tip("Osiemdziesiątka na miejscu. Pakujemy!");
    const pack=keys(grid,"pack","Zapakuj tort","",finish,"td-next");
    pack.style.gridColumn="1/-1";pack.focus({preventScroll:true});
   }));
   grid.firstElementChild.focus({preventScroll:true});
  }));
 }
 function bike({kids,seed,desk,ask,tip,grid,keys,finish}){
  const hole=seed%3,goal=kids?2:3+seed%2;
  let patched=false,air=0;
  ask("„Z koła ucieka powietrze! Widzisz bąbelki?”");
  const points=[[96,44],[176,44],[136,125]];
  function wheel(){
   const [x,y]=points[hole];
   return svg(300,150,box(0,0,300,150,0,"#cbebdf")+box(0,132,300,18,0,"#73b4a7")+
    line("M135 78L61 59 33 102H0 M135 78L110 0 M61 59L49 0","#be5035",9)+line("M135 78L61 59 33 102H0 M135 78L110 0 M61 59L49 0","#fa8850",5)+
    dot(136,76,55,"#243f50")+dot(136,76,46,"#a2bbc0")+dot(136,76,43,"#c1e6de")+
    group(136,76,1,'<g class="'+(air===goal?"td-spin":"")+'">'+range(12,i=>'<g transform="rotate('+i*30+')">'+line("M0 0V42","#729598",1.6)+'</g>')+'</g>'+
    dot(0,0,9,"#2a5060")+dot(0,0,4,"#f2e1ce"))+
    line("M161 118Q165 154 218 134V58","#2d5364",3)+box(206,126,26,7,2,"#1b3948")+
    box(210,83,17,43,3,"#ea5f36")+box(216,air%2?75:58,5,34,2,"#496574")+box(199,air%2?70:53,39,7,4,"#244554")+
    (patched?group(x,y,1,box(-9,-8,18,16,4,"#ea753d")+line("M-4 0L-1 3 5 -4","white",2)):
    range(3,i=>dot(x-1+i*6,y-17-i*9,6-i,"#2685ab")+dot(x-1+i*6,y-18-i*9,4-i,"#efffff")))+
    (patched?range(goal,i=>box(254,117-i*21,25,16,4,air>i?"#137368":"#ebf9f4")):line("M223 26H262M242 7V45","#8ac9c1",3)));
  }
  desk.innerHTML=wheel();tip("Przyklej łatkę w miejscu z bąbelkami.");
  points.forEach(([x,y],i)=>{
   const b=keys(desk,"patch-"+i,"","",()=>{
    if(i!==hole)return tip("Tu jest szczelnie. Spójrz, skąd lecą bąbelki.",true);
    patched=true;
    ask("„Świetnie! Teraz napompuj koło, aż zapełnisz wszystkie pola.”");
    function progress(){
     desk.innerHTML=wheel();tip("Zielone pola "+air+" / "+goal);
    }
    progress();
    grid.style.setProperty("--cols",1);
    const pump=keys(grid,"pump","Pompuj","",()=>{
     if(air===goal)return finish();
     air++;progress();
     if(air===goal){pump.textContent="Oddaj rower";ask("„Kręci się jak nowe! Patrz, teraz ruszę sama.”");tip("Powietrze już nie ucieka.");}
    },"td-next");
    pump.focus({preventScroll:true});
   },"td-target");
   b.innerHTML="<span>"+(i+1)+"</span>";b.setAttribute("aria-label","Łatka "+(i+1)+(i===hole?" · uciekają bąbelki":""));
   b.style.left=x/3+"%";b.style.top=y/1.5+"%";
  });
 }
 function music({kids,seed,desk,ask,tip,grid,tools,keys,finish}){
  const labels=["Puk","Klap","Tup"];
  const art=[dot(0,0,13,"#ffc16b")+dot(-4,-4,4,"#ffda97"),
   fill("M0 -15L15 12H-15Z","#69e3c9")+fill("M0 -15L0 12H-15Z","#9bf2df"),
   box(-12,-12,24,24,5,"#ed94b6")+line("M-6 -6V6","#ffc8e0",4)];
  const motifs=[[0,1,0,2,2],[0,0,2,1,0],[1,2,0,1,1],[2,1,1,2,0]];
  const pattern=motifs[Math.floor(seed/3)%motifs.length].slice(0,kids?3:5).map(k=>(k+seed)%3);
  let pos=0;
  ask("„Pomożesz mi z próbą przed występem? Powtórz mój rytm!”");
  function show(play){
   const seq=el("div","td-seq");desk.replaceChildren(seq);
   pattern.forEach((k,i)=>{
    const s=el("div","td-slot"+(i<pos?" td-match":"")+(play?" td-play":""));
    if(play)s.style.animationDelay=(i*.55)+"s";
    const known=play||kids||i<pos;
    s.innerHTML=known?svg(36,36,group(18,18,1,art[k]))+labels[k]:"?";
    if(i===pos)s.setAttribute("aria-current","step");
    seq.append(s);
   });
  }
  show(true);
  tip(kids?"Dotknij znaków po kolei, od lewej.":"Zapamiętaj znaki. Po pierwszym uderzeniu część zniknie.");
  labels.forEach((name,i)=>keys(grid,"beat-"+i,name,art[i],()=>{
   if(pattern[pos]!==i){show(true);return tip("Spróbuj jeszcze raz. Teraz "+labels[pattern[pos]]+"!",true);}
   pos++;show(false);
   if(pos===pattern.length)return finish();
   tip(kids?"Super! Teraz "+labels[pattern[pos]]+".":"Tak! Masz już "+pos+" z "+pattern.length+" uderzeń.");
  }));
  keys(tools,"replay","Pokaż rytm jeszcze raz","",()=>{show(true);tip("Zacznij od pola nr "+(pos+1)+".");});
 }
 function flowers({kids,seed,desk,ask,tip,grid,tools,keys,finish}){
  const names=["Tulipany","Stokrotki","Maki"],a=seed%3,b=(a+1+Math.floor(seed/3)%2)%3;
  const need=[0,0,0],picked=[0,0,0],order=[];
  need[a]=(kids?1:2)+(seed%2);need[b]=kids?1:2;
  const art=[
   fill("M-12 -12L-5 -7 0 -15 5 -7 12 -12Q13 12 0 12T-12 -12","#f17e9a")+fill("M-12 -12Q-10 9 5 11Q1 14 -6 11Q-14 7 -12 -12","#cc4968"),
   range(9,i=>dot(9*Math.sin(i*.698),9*Math.cos(i*.698),5,"#fffdf2"))+dot(0,0,6,"#f3ac30"),
   range(5,i=>dot(7*Math.sin(i*1.256),7*Math.cos(i*1.256),8,"#ff6748"))+dot(0,0,5,"#492941")+dot(1,2,1.5,"#fdd188")
  ];
  const total=need[a]+need[b];
  const requests=["„Pani Ela ma na kubku tulipany. Dodajmy je do bukietu!”","„Pani Ela nauczyła mnie pleść wianki ze stokrotek. Wybierzemy je?”","„W świetlicy pani Eli wiszą moje malowane maki. Dziś damy jej prawdziwe!”"];
  ask(requests[a]);
  const note=[a,b].map(i=>names[i]+" × "+need[i]).join(" · ");
  function draw(){
   const slots=[[150,32],[112,48],[188,48],[129,70],[171,70]];
   let stems="",heads="";
   order.forEach((index,i)=>{
    const [x,y]=order.length===2?[131+i*38,39]:slots[i];
    stems+=line("M"+x+" "+y+" L150 97 L"+(157-i*4)+" 134","#326b4f",3.6);
    const bloom=group(x,y,1.28,art[index]);
    heads+=i===order.length-1?wrap(bloom):bloom;
   });
   desk.innerHTML=svg(300,144,box(0,0,300,144,0,"#bcdaca")+
    range(7,i=>line("M"+i*48+" 0l-49 144","#b5d1bf",2))+
    fill("M62 49Q150 -26 238 49L158 137H138Z","#ffefd1")+
    fill("M150 100Q126 37 75 37Q75 70 150 100 M151 94Q176 31 225 29Q221 64 151 94","#438663")+
    line("M90 48L150 95 211 42","#74b185",2)+stems+
    fill("M75 62L164 97 142 136Z","#e9ae76")+fill("M225 61L134 100 158 136Z","#f3c68f")+
    heads+line("M136 105L164 101","#b63f5b",6)+
    (order.length===total?wrap(fill("M150 103Q118 75 120 101Q122 122 150 103Q177 125 181 101Q184 79 150 103","#d34a6b")+dot(150,103,6,"#f58d93")+
      line("M155 103Q171 127 199 117","#b63f5b",1.5)+box(184,105,68,25,4,"#fffae7")+
      '<text x="218" y="123" text-anchor="middle" font-size="15" fill="#814041">Dla Eli</text>'):""));
   undo.disabled=order.length===0;
   tie.disabled=order.length!==total;
   tip(order.length===total?"Wstążka zawiązana. Czas ruszać!":note);
   [a,b].forEach(i=>{counters[i].textContent=picked[i]+" z "+need[i];});
  }
  const counters=names.map((name,i)=>{
   const btn=keys(grid,"pick-"+i,name,art[i],()=>{
    if(picked[i]===need[i])return tip(!need[i]?"Te zostawmy na inny bukiet.":"Tych kwiatów już wystarczy.",true);
    picked[i]++;order.push(i);draw();
   });
   const count=el("span","td-count","–");btn.append(count);return count;
  });
  const undo=keys(tools,"undo","Cofnij","",()=>{if(order.length){picked[order.pop()]--;draw();}});
  const tie=keys(tools,"give","Zabierz bukiet","",()=>{if(order.length===total)finish();},"td-next");
  draw();
 }
 function star({seed,kids,ask,tip,keys,desk,tools,finish}){
  const paths=kids?[
   [[57,95],[137,33],[226,96]],[[51,39],[140,107],[231,34]],[[70,103],[208,103],[146,35]]
  ]:[
   [[39,104],[92,41],[142,101],[193,39],[251,99]],
   [[47,113],[110,80],[170,31],[241,73],[176,112]],
   [[37,83],[97,34],[155,103],[217,44],[264,106]]
  ];
  const points=paths[seed%paths.length].map(([x,y])=>[Math.floor(seed/3)%2?300-x:x,y]);
  let n=0;
  ask("„Widzisz te gwiazdy? Połącz je po kolei. Zaczynamy od jedynki!”");
  desk.classList.add("td-map");
  const sky=el("div","td-sky");desk.append(sky);
  function paint(){
   const path=n<2?"":line("M"+points.slice(0,n).map(p=>p.join(" ")).join("L"),"#ffce65",3);
   sky.innerHTML=svg(300,166,box(0,0,300,166,0,"#182649")+
    range(60,i=>dot((i*61+seed)%300,(i*i*17)%129,(i%3)*.4+.4,"#d7deef"))+
    dot(271,22,13,"#ffdf99")+dot(276,18,12,"#182649")+
    fill("M0 86L59 127 110 112 171 134 236 111 300 129V166H0Z","#30436a")+
    fill("M0 136Q86 126 171 148T300 129V166H0Z","#0c2339")+
    range(8,i=>group(17+(i%4)*17+Math.floor(i/4)*190,144+(i%3)*4,.85,
     box(0,0,14,13,1,"#294d62")+fill("M-2 0L7 -7 16 0Z","#12213a")+box(3,4,4,4,0,"#ffda83")))+path+
    points.map(([x,y])=>group(x,y,1,fill("M0 -23L6 -8 22 -7 10 4 14 21 0 11 -14 21 -10 4 -22 -7 -6 -8Z","#ffcf63"))).join(""));
  }
  const buttons=points.map(([x,y],i)=>{
   const b=keys(desk,"star-"+i,"","",()=>{
    if(n!==i)return tip("Poszukaj gwiazdy nr "+(n+1)+".",true);
    n++;b.setAttribute("data-lit","");b.removeAttribute("data-guide");paint();
    if(n===points.length){
     const title=(kids?["Szczyt","Uśmiech","Namiot"]:["Korona","Latawiec","Skrzydła"])[seed%3];
     ask("„Udało się! Nazwijmy nasz gwiazdozbiór «"+title+"».”");
     tip("Wszystkie gwiazdy połączone.");
     buttons.forEach(btn=>{btn.disabled=true;});
     keys(tools,"shine","Podaj mapę Olkowi","",finish,"td-next").focus({preventScroll:true});
     return;
    }
    if(kids)buttons[n].setAttribute("data-guide","");
    tip("Teraz połącz z gwiazdą nr "+(n+1)+".");
   },"td-target");
   b.innerHTML="<span>"+(i+1)+"</span>";b.setAttribute("aria-label","Gwiazda "+(i+1));
   b.style.left=x/3+"%";b.style.top=y/1.66+"%";
   return b;
  });
  paint();buttons[0].setAttribute("data-guide","");tip("Dotknij gwiazd od 1 do "+points.length+".");
 }
 // Activities at work. All instruments and scenes below live inside the game.
 function sort({seed,desk,ask,tip,grid,keys,finish}){
  const bins=["Rynek","Ogrody","Port"],colours=["#f9be6c","#96deb5","#84c9e7"];
  const parcels=["Szkła do okularów","Szpule nici","Części do zegara","Formy do ciasta","Sadzonki mięty","Farby akwarelowe"];
  const order=Array.from({length:3},(_,i)=>(seed%3+i*(1+Math.floor(seed/3)%2))%3);
  let n=0;
  ask("Trzy paczki przed odjazdem kuriera. Dobierz kosz według kodu na etykiecie.");
  function show(){
   const code=100+300*order[n]+(seed*13+n*83+49)%300;
   const content=parcels[(seed+n)%parcels.length];
   desk.dataset.code=code;
   desk.innerHTML=svg(300,113,
    box(0,0,300,113,0,"#193c4b")+box(0,87,300,26,0,"#416170")+
    range(15,i=>dot(i*22,99,8,"#799296")+dot(i*22,99,4,"#294455"))+
    wrap(fill("M25 24L43 10H247L268 24Z","#ecc290")+box(25,24,243,63,3,"#ce925b")+
     fill("M49 23L64 10H91L79 23Z","#f9dfa9")+box(49,24,30,63,1,"#eecc93")+
     box(96,14,154,66,3,"#fff7e7")+label(173,32,content,13,"#374755")+
     range(21,i=>box(107+i*3,40,(i*i+code)%3+1,28,0,"#27394a"))+
     label(208,66,code,29,"#173b47")+line("M38 76V50M33 56L38 49 43 56","#573824",2)));
   tip("Paczka "+(n+1)+" z 3 · "+content+" · kod "+code);
  }
  bins.forEach((name,i)=>{
   const start=100+300*i,end=start+299;
   const key=keys(grid,"bin-"+i,name,box(-14,-6,28,18,3,colours[i])+box(-16,-10,32,6,2,colours[i])+box(-8,-1,16,5,2,"#173a45"),()=>{
    if(order[n]!==i)return tip("Kod "+desk.dataset.code+" jest poza zakresem "+start+"–"+end+". Sprawdź sąsiedni kosz.",true);
    key.setAttribute("data-lit","");
    if(++n===3)return finish();
    show();
   });
   key.append(el("span","td-count",start+"–"+end));
  });
  show();
 }
 function radio({seed,desk,ask,tip,grid,tools,keys,finish}){
  const target=418+seed%27;
  let tuned=target+(6+Math.floor(seed/2)%9)*(seed%2?1:-1);
  const fmt=n=>(n/10).toFixed(1).replace(".",",");
  desk.dataset.target=target;
  ask("Dyspozytornia czeka. Ustaw częstotliwość "+fmt(target)+" na skali Radia TD.");
  const receive=keys(tools,"receive","Odbierz komunikat","",()=>{if(tuned===target)finish();},"td-next");
  const controls=[[-5,"down5"],[-1,"down"],[1,"up"],[5,"up5"]];
  grid.style.setProperty("--cols",4);
  const knobs=controls.map(([delta,id])=>keys(grid,id,(delta>0?"+":"−")+fmt(Math.abs(delta)),"",()=>{tuned+=delta;render();}));
  function render(){
   const gap=target-tuned,signal=Math.max(1,8-Math.ceil(Math.abs(gap)/2));
   const ink=gap?"#f8ce86":"#8bf9c9",cx=Math.max(18,Math.min(282,150+gap*8));
   desk.dataset.tuned=tuned;
   receive.disabled=!!gap;
   knobs.forEach((b,i)=>{b.disabled=Math.abs(tuned+controls[i][0]-target)>20;});
   desk.innerHTML=svg(300,105,box(0,0,300,105,10,"#254555")+box(7,7,286,91,7,"#102c36")+
    label(61,31,"RADIO  TD",12,"#8db9be")+label(150,48,fmt(tuned),30,ink)+
    range(8,i=>box(226+i*7,45-i*4,5,7+i*4,1,i<signal?ink:"#284b54"))+
    range(33,i=>box(21+i*8,60,2,i%4===0?17:9,1,"#68929b"))+
    fill("M"+cx+" 76l-7 10h14Z","#99e4fa")+line("M150 57V89",ink,3)+
    line("M24 43H33L38 38 43 47 49 35 54 43H88","#8db9be",1.6));
   tip(gap?"Skala wskazuje "+fmt(tuned)+". "+(gap>0?"Zwiększ":"Zmniejsz")+" o "+fmt(Math.abs(gap))+".":"„Baza do ekipy. Słyszymy się?” Sygnał jest czysty.");
  }
  render();
 }
 function power({seed,desk,ask,tip,grid,tools,keys,finish}){
  ask("Rozświetl makietę miasta. Obracaj pola, aż ścieżka połączy gwiazdę z domami.");
  const tiles=[[76,84,"M-21 0H-7Q0 0 0 -7V-21"],[76,30,"M0 21V7Q0 0 7 0H21"],[171,30,"M-21 0H-7Q0 0 0 7V21"]];
  const positions=tiles.map((_,i)=>1+Math.floor(seed/3**i+i)%3);
  const switches=tiles.map((_,i)=>keys(grid,"turn-"+i,"↻ Pole "+(i+1),"",()=>{positions[i]=(positions[i]+1)%4;render();}));
  const light=keys(tools,"light","Uruchom pokaz","",()=>{if(!positions.some(Boolean))finish();},"td-next");
  function render(){
   const firstBroken=positions.findIndex(Boolean),live=firstBroken<0?3:firstBroken;
   const glow="#ffdc88",quiet="#80aac2";
   light.disabled=live!==3;
   switches.forEach((b,i)=>{
    b.toggleAttribute("data-lit",!positions[i]);
    b.setAttribute("aria-label","Obróć pole "+(i+1)+(positions[i]?", brak połączenia":", ustawione"));
   });
   desk.innerHTML=svg(300,115,
    box(0,0,300,115,0,"#152c43")+range(42,i=>dot(i*37%300,(i*61)%115,.9,"#557693"))+
    line("M25 84H55",glow,5)+line("M76 63V51",live>=1?glow:quiet,5)+
    line("M97 30H150",live>=2?glow:quiet,5)+line("M171 51V84H239",live===3?glow:quiet,5)+
    group(25,84,1,fill("M0 -17L5 -5 17 -4 8 4 11 15 0 9 -11 15 -8 4 -17 -4 -5 -5Z",glow))+
    tiles.map(([x,y,d],i)=>group(x,y,1,box(-21,-21,42,42,7,positions[i]?"#425f77":"#2d7369")+
     '<g transform="rotate('+positions[i]*90+')">'+line(d,i<live?glow:"#e2f7fa",5)+'</g>'+
     label(33,i===1?-7:5,i+1,14,"#f6f7e6"))).join("")+
    range(3,i=>group(220+i*21,i===1?19:41,1,
     box(0,7,20,53,2,"#486684")+fill("M-3 7L10 -2 23 7Z","#8c6a65")+
     range(6,j=>box(3+(j%2)*8,14+Math.floor(j/2)*12,5,7,1,live===3?glow:"#172c43"))))+
    box(206,97,94,8,3,"#7fa7ac"));
   tip(live===3?"Świecą nawet okna na poddaszu. Można otwierać wystawę.":"Światło dociera do pola "+(live+1)+". Dopasuj zakręt do obu końców ścieżki.");
  }
  render();
 }
 function load({seed,desk,ask,tip,grid,tools,keys,finish}){
  const light=8+seed%9,d=2+Math.floor(seed/2)%6;
  const mass=[light,light+d,light+d+4,light+2*d+4];
  const order=[[0,3,1,2],[1,0,2,3],[3,2,1,0]][seed%3];
  const weights=order.map(i=>mass[i]),placed=[];
  if(Math.floor(seed/3)%2)weights.reverse();
  desk.dataset.weights=weights.join(",");
  grid.style.setProperty("--cols",2);
  ask("Cztery skrzynie, po dwie na stronę. Rozłóż je tak, żeby obie strony ważyły tyle samo.");
  const sideKeys=["left","right"].map((id,i)=>keys(grid,id,i?"Prawa strona →":"← Lewa strona","",()=>{
   if(placed.length<4){placed.push(i);render();}
  }));
  const undo=keys(tools,"undo","Cofnij","",()=>{placed.pop();render();});
  const secure=keys(tools,"secure","Zamknij ładownię","",()=>{if(!secure.disabled)finish();},"td-next");
  function render(){
   const cargo=[[],[]];
   placed.forEach((side,i)=>cargo[side].push(weights[i]));
   const totals=cargo.map(loads=>loads.reduce((sum,w)=>sum+w,0));
   sideKeys.forEach((b,i)=>{
    b.disabled=cargo[i].length===2;
    b.textContent=(i===0?"← Lewa · ":"Prawa · ")+totals[i]+" kg"+(i?" →":"");
   });
   undo.disabled=!placed.length;
   secure.disabled=placed.length!==4||totals[0]!==totals[1];
   const crate=(x,y,k)=>group(x,y,1,box(0,0,82,24,3,"#bc7c4b")+box(3,3,76,18,2,"#edbc79")+
    line("M9 5V19M73 5V19","#ab6a3e",3)+label(41,17,k+" kg",14,"#4d2d25"));
   desk.innerHTML=svg(300,136,box(0,0,300,136,0,"#294d5d")+
    range(4,i=>group(18+68*i,6,1,
     box(0,0,60,24,5,i===placed.length?"#ffe09a":i<placed.length?"#1f654f":"#163745")+
     label(30,17,weights[i]+" kg",14,i===placed.length?"#433422":"#f3fbf7")))+
    box(39,113,36,21,6,"#0e2330")+box(225,113,36,21,6,"#0e2330")+
    box(28,37,244,86,6,"#aecbd0")+box(40,44,220,59,3,"#183442")+
    line("M150 44V103","#81a0ab",4)+box(35,108,17,8,2,"#ed7852")+box(248,108,17,8,2,"#ed7852")+
    box(104,108,92,8,3,"#617b88")+dot(150+Math.max(-40,Math.min(40,totals[1]-totals[0])),112,5,secure.disabled?"#ffd681":"#39e8ad")+
    cargo.map((list,i)=>list.map((k,j)=>crate(54+i*110,76-j*28,k)).join("")).join(""));
   const target=(weights[0]+weights[1]+weights[2]+weights[3])/2;
   if(placed.length<4)return tip("Teraz "+weights[placed.length]+" kg. Cel na każdą stronę to "+target+" kg.");
   if(secure.disabled)return tip("Różnica wynosi "+Math.abs(totals[0]-totals[1])+" kg. Cofnij ruchy i połącz najlżejszą skrzynię z najcięższą.",true);
   tip("Ładunek zrównoważony. Po "+target+" kg z każdej strony.");
  }
  render();
 }
 function photo({seed,desk,ask,tip,grid,tools,keys,finish}){
  const want=1+seed%2,scale=[.66,.93,1.19],names=["1×","1,5×","2×"];
  let offset=(seed%3+1)*(Math.floor(seed/3)%2?-1:1),zoom=0;
  ask("Zdjęcie do katalogu modelarni. Ustaw miniaturę latarni w ramce i wybierz zbliżenie "+names[want]+".");
  desk.dataset.want=want;
  const west=keys(grid,"west","← W lewo","",()=>{offset++;render();});
  const zoomKey=keys(grid,"zoom","Zbliżenie","",()=>{zoom=(zoom+1)%scale.length;render();});
  const east=keys(grid,"east","W prawo →","",()=>{offset--;render();});
  const shoot=keys(tools,"shoot","Zrób zdjęcie","",()=>{
   if(offset||zoom!==want)return render(true);
   finish();
  },"td-next");
  function render(wrong=false){
   desk.dataset.offset=offset;desk.dataset.zoom=zoom;
   const ok=!offset&&zoom===want,mark=ok?"#9affbd":"#fff2c7",s=scale[zoom];
   west.disabled=offset===3;east.disabled=offset===-3;
   zoomKey.textContent="Zoom "+names[zoom];
   shoot.classList.toggle("td-next",ok);
   const tree=group(0,0,1,box(-2,-3,4,10,0,"#715948")+fill("M0 -25L-10 1H10Z","#26635c")+fill("M0 -19L0 1H9Z","#438878"));
   const model=fill("M-108 36L-71 22H83L106 37 65 50H-66Z","#2c8094")+
    fill("M-108 36L-66 50H65L106 37V44L65 58H-66L-108 43Z","#825945")+
    fill("M-43 34L-34 24 -14 18 14 16 32 22 41 32 19 41H-28Z","#92a45f")+
    group(-27,25,.91,tree)+group(-17,28,.65,tree)+group(32,26,.91,tree)+
    fill("M-13 32L-8 -21H8L13 32Z","#fff5d6")+
    fill("M-10 -10H10L11 2H-11ZM-12 13H12L13 25H-13Z","#d3513f")+
    box(-3,20,6,12,2,"#5b4552")+box(-11,-35,22,15,2,"#264658")+
    box(-7,-32,14,11,1,"#ffe08b")+line("M0 -32V-22M-14 -19H14","#442f43",2)+
    fill("M-15 -35L0 -46 15 -35Z","#dc4c40")+dot(0,-47,2,"#79392b")+
    box(10,19,15,13,1,"#ffeecd")+fill("M7 19L17 11 28 19Z","#ae533f")+
    line("M-75 36H-48M43 41H64M19 45H33","#8bcbd1",2);
   desk.innerHTML=svg(300,146,box(0,0,300,146,0,"#54748a")+
    box(0,97,300,50,0,"#ab785a")+line("M0 130H300M0 100H300","#90634e",1)+
    group(150+offset*22,72,s,
     box(-135,-61,270,103,6,"#7fabc1")+dot(51,-31,16,"#ffe2a2")+
     fill("M-135 17L-89 -14 -45 10 -13 -5 33 15 69 -6 135 17V42H-135Z","#497787")+
     line("M-135 -61H135M-135 -60V42M135 -60V42","#3c5665",4)+
     box(-135,-61,15,7,1,"#273e49")+box(120,-61,15,7,1,"#273e49")+model)+
    group(20,20,1,line("M0 0L10 30V97M-6 97H23","#323947",4)+fill("M-17 -20L22 -12 38 12 15 26 -13 14Z","#223b4a")+
     fill("M18 -11L39 12 21 23 8 -4Z","#fff2d1"))+
    line("M269 122H293M281 122V38","#303b46",4)+
    fill("M255 13L273 -3 301 10 299 41 271 54 255 36Z","#293d4b")+fill("M257 14L271 1 273 45 257 36Z","#ffefcb")+
    group(150,72,scale[want],line("M-13 -53H-29V-37M13 -53H29V-37M-13 38H-29V22M13 38H29V22",mark,3))+
    box(9,115,57,24,5,"#102833")+label(37,132,names[zoom],15));
   tip(offset?"Przesuń kadr w "+(offset>0?"prawo":"lewo")+". "+(wrong?"Latarnia jest poza środkiem.":""):zoom!==want?"Latarnia na środku. Ustaw zoom "+names[want]+".":"Gotowe. Cała latarnia mieści się w ramce.",wrong);
  }
  render();
 }
 function mount(root,id,{kids=false,seed=0,done}={}){
  const tasks={cake,bike,music,flowers,star,sort,radio,power,load,photo};
  if(!Object.prototype.hasOwnProperty.call(tasks,id))throw new Error("Nieznane zadanie");
  const view=el("div","td-act"+(kids?" td-junior":""));
  const request=el("div","td-request"),desk=el("div","td-desk"),feedback=el("div","td-tip");
  desk.classList.add("td-"+id);
  if(["sort","radio","power","load","photo"].includes(id))desk.classList.add("td-work");
  const grid=el("div","td-grid"),tools=el("div","td-tools");
  feedback.setAttribute("role","status");
  view.append(el("style","",css),request,desk,feedback,grid,tools);root.replaceChildren(view);
  let complete=false;
  const ask=str=>{request.textContent=str;};
  const tip=(str,bad=false)=>{feedback.textContent=str;feedback.toggleAttribute("data-try",bad);};
  function keys(parent,action,text,art,cb,cls=""){
   const b=el("button",cls==="td-target"?cls:"td-key "+cls,text);
   b.type="button";b.dataset.act=action;
   if(art)b.insertAdjacentHTML("afterbegin",svg(36,36,group(18,18,1,art)));
   b.onclick=()=>{if(!complete&&root.contains(view)&&view.contains(b))cb();};
   parent.append(b);return b;
  }
  const finish=()=>{
   if(complete||!root.contains(view))return;
   complete=true;view.querySelectorAll("button").forEach(b=>{b.disabled=true;});
   if(typeof done==="function")done();
  };
  const value=Number.isSafeInteger(seed)?Math.abs(seed):Array.from(String(seed)).reduce((v,c)=>(31*v+c.charCodeAt(0))>>>0,0);
  tasks[id]({kids,seed:value,ask,tip,desk,grid,tools,keys,finish});
 }
 return {mount};
})();
