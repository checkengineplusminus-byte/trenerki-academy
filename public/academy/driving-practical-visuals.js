/* Original interactive vehicle diagrams. All geometry is in a 600 x 338 view. */
(function(root){
"use strict";
const rect=(x,y,w,h,f,stroke="#333f48",rx=8)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="3"/>';
const circle=(x,y,r,f,stroke="#263742")=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="4"/>';
const label=(x,y,t)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="#263742" font-size="19" font-family="system-ui" font-weight="bold">'+t+'</text>';
const icon=(x,y,d)=>'<path transform="translate('+x+' '+y+')" d="'+d+'" stroke="#f2f6ef" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>';
function engineBay(){
 // Front edge at the bottom, windscreen at the top. The hydraulic reservoir
 // sits towards the driver's side at the bulkhead. A second cap on the engine
 // cover helps distinguish the filler from the dipstick.
 let s='<defs><linearGradient id="bayMetal" x2="0" y2="1"><stop stop-color="#c1cbd0"/><stop offset=".46" stop-color="#78878e"/><stop offset="1" stop-color="#44505b"/></linearGradient><linearGradient id="bayDark" x2=".3" y2="1"><stop stop-color="#58636b"/><stop offset=".7" stop-color="#292f35"/><stop offset="1" stop-color="#141b21"/></linearGradient><linearGradient id="bayTank" x2=".2" y2="1"><stop stop-color="#fffde1"/><stop offset="1" stop-color="#b3b8ae"/></linearGradient></defs>';
 const metal="url(#bayMetal)",plastic="url(#bayDark)",tank="url(#bayTank)";
 const pipe=(d,w)=>'<path d="'+d+'" fill="none" stroke="#0a1014" stroke-width="'+w+'" stroke-linecap="round"/><path d="'+d+'" fill="none" stroke="#424b52" stroke-width="'+w*.58+'" stroke-linecap="round" transform="translate(0 -1.5)"/>';
 s+=rect(0,0,600,338,metal,"#657983",0)+rect(17,8,566,317,"#152129","#2d414e",44);
 s+=rect(69,4,462,37,plastic,"#141c23",13);
 for(let x=83;x<520;x+=9)s+=rect(x,12,4,20,"#151f25","none",1);
 s+=pipe("M105 18 L230 27 M372 18 L493 27",7);
 for(const x of [43,557]){
  s+=circle(x,57,29,metal)+circle(x,57,16,plastic)+circle(x,57,7,"#bbc7ce");
  for(const y of [101,138,175,211,247])s+=circle(x,y,6,metal);
 }
 s+=pipe("M114 122 V161 Q114 185 181 183 L217 185 M452 132 V155 L397 158",19);
 s+=pipe("M149 81 C178 80 165 53 200 53 H335 Q355 53 355 87 M505 126 Q522 130 522 163 L414 173",11);
 s+=pipe("M378 116 Q444 170 357 250 L398 250 M255 170 H214 Q194 173 220 220 L246 270",32);
 s+=rect(184,69,213,142,metal,"#151a1d",17)+rect(194,75,193,123,plastic,"#69757e",15);
 for(let i=0;i<5;i++)s+=rect(207+i*17,91,8,88,metal,"#20292d",4);
 for(let i=0;i<4;i++)s+=rect(305,151+i*9,66,4,"#737e80","none",1);
 s+=circle(337,112,27,"#20282d","#82939c")+icon(318,104,"M0 4 H19 L28 10 L36 5 M8 4 V17 H26 V10 M16 0 V5");
 s+=rect(393,184,131,24,"#303e48","#121a20");
 for(let i=0;i<11;i++)s+=rect(403+i*10,187,4,16,"#717d84","none",2);
 // Translucent level markings, thermometer, brake and washer symbols.
 s+=rect(65,61,119,89,tank,"#9eaaa3",28)+rect(72,116,105,26,"#d78082","none",12);
 s+=rect(411,64,121,83,tank,"#959c92",16)+rect(418,116,107,24,"#b98b45","none",8);
 for(const x of [90,437]){
  s+=circle(x,80,26,"#20252a","#5d676b");
  for(const [text,y] of [["MAX",110],["MIN",135]]){
   s+='<path d="M'+(x+11)+' '+(y-5)+'h19" stroke="#3e4344" stroke-width="3"/><text x="'+(x+32)+'" y="'+y+'" fill="#252c30" font-size="14" font-weight="bold" font-family="system-ui">'+text+'</text>';
  }
 }
 s+=icon(90,77,"M0 -13 V2 M0 -10 H6 M0 -4 H6 M-14 11 q4 -5 8 0 t8 0 t8 0 t7 0")+circle(90,81,4,"#fff","#fff");
 s+=icon(437,80,"M-14 -10 Q-22 0 -14 10 M14 -10 Q22 0 14 10 M0 -5 V0 M0 5 h.2")+'<circle cx="437" cy="80" r="11" fill="none" stroke="#fff" stroke-width="3"/>';
 s+=rect(414,220,116,73,"#bdcfd1","#688690",24)+circle(473,253,31,"#247cbd","#135283");
 s+=icon(473,252,"M-22 1 Q0 -9 22 1 L15 16 Q0 11 -15 16 Z M0 9 V-6 Q6 -20 17 -14 M0 -6 Q-6 -20 -17 -14");
 s+=pipe("M294 235 V267 L333 277 M51 211 H100 M51 242 V270 H118",14);
 s+=rect(289,226,10,34,"#db9615","#75530e",3)+circle(294,215,20,"#ffd62f","#916714")+circle(294,215,9,"#202830","#ffc633");
 s+=rect(70,204,146,80,"#1b2329","#707d82",7)+rect(83,212,118,25,plastic,"#171d21",4);
 for(let i=0;i<6;i++)s+=circle(93+i*18,224,6,"#253039","#707d83");
 s+=rect(78,244,34,30,"#ae3931","#5a241f",6)+icon(95,259,"M-8 0 H8 M0 -8 V8");
 s+=rect(172,244,34,30,"#424e55","#1b2529",6)+icon(189,259,"M-8 0 H8");
 s+=rect(83,300,434,23,plastic,"#121a1f",7)+rect(261,297,78,27,metal,"#354551",7)+rect(282,303,36,11,"#1b2228","#323b42",4);
 for(const x of [111,229,371,489])s+=circle(x,311,5,metal);
 return s;
}
function scene(kind,cat){
 let body='<rect width="600" height="338" fill="#d4d8da"/>';
 if(kind==="bars"){
  // Rider's view. Separate switchgear, throttle and brake lever.
  body+='<path d="M215 338 Q208 219 257 214 H343 Q392 219 385 338" fill="#81342d" stroke="#51221e" stroke-width="5"/>';
  body+=circle(300,298,30,"#9ba7ad")+circle(300,298,21,"#606f75");
  for(const x of [252,348]){
   body+=circle(x,71,46,"#71818b")+circle(x,71,39,"#1d292f")+circle(x,71,5,"#cba467");
   for(let i=0;i<11;i++)body+='<path transform="rotate('+(-125+25*i)+' '+x+' 71)" d="M'+x+' 36 v8" stroke="#dfdfca" stroke-width="3"/>';
   body+='<path d="M '+x+' 71 l-23 13" stroke="#e58646" stroke-width="4"/>';
  }
  const bar='M109 183 H202 Q230 186 255 215 H345 Q370 186 398 183 H491';
  for(const [c,w] of [["#25343c",25],["#adb8bf",19],["#e5ebeb",5]])body+='<path d="'+bar+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>';
  for(const x of [247,326])body+=rect(x,185,27,57,"#556068","#293d48",6)+circle(x+13,195,4,"#e1e2de")+circle(x+13,232,4,"#e1e2de");
  for(const x of [34,447]){
   body+=rect(x,159,119,49,"#263338","#162326",12);
   for(let j=9;j<116;j+=10)body+=rect(x+j,165,4,36,"#49565c","none",2);
  }
  body+='<path d="M427 137 Q477 111 562 110" fill="none" stroke="#273940" stroke-width="16" stroke-linecap="round"/><path d="M427 136 Q488 110 562 109" fill="none" stroke="#a4b4b8" stroke-width="9" stroke-linecap="round"/>';
  body+=circle(563,110,10,"#98a9af")+rect(377,128,66,95,"#39454b")+rect(387,151,46,32,"#9e3528")+circle(410,203,10,"#171d20");
  body+=rect(135,103,85,146,"#334047","#243237",16)+rect(142,111,70,56,"#26475f");
  body+=icon(153,127,"M 0 0 H18 M 0 11 H18 M 0 22 H18 M25 -4 Q51 11 25 26 Z");
  body+=rect(142,180,70,62,"#17282e")+icon(159,200,"M0 4 H12 L24 -5 V26 L12 17 H0 Z M30 3 Q38 11 30 19");
 }else if(kind==="bike-rear"){
  body+='<path d="M182 34 Q300 9 418 34 L393 99 H207 Z" fill="#253239" stroke="#171f25" stroke-width="5"/>';
  body+=rect(243,155,114,203,"#273336","#1b262c",40);
  for(let y=225;y<350;y+=21)body+='<path d="M255 '+y+' l45 13 45 -13" fill="none" stroke="#445258" stroke-width="6"/>';
  body+=rect(126,123,348,22,"#414f56")+rect(198,75,204,173,"#762e24","#4d2620",24);
  body+=rect(212,95,176,66,"#c33228","#4d2620",15)+rect(222,102,156,14,"#e55b42","none",5);
  for(const x of [92,424]){
   body+=rect(x-6,105,96,62,"#3f4d51","#293135",16)+rect(x,111,84,50,"#d78c25","#7c4911",14);
   for(let j=14;j<80;j+=13)body+=rect(x+j,116,4,40,"#f7b958","none",3);
  }
  body+=rect(215,174,170,63,"#232d32","#bdc6c2",5)+'<text x="300" y="217" text-anchor="middle" fill="#efe9d4" font-size="32" font-weight="bold" font-family="monospace">GD 1284</text>';
  body+=circle(400,278,32,"#8e9ba2")+circle(400,278,21,"#1e272d");
 }else if(kind==="engine"){
  body+=engineBay();
 }else if(kind==="cockpit"){
  body+=rect(24,22,552,292,"#45545c","#73818a",28)+rect(165,38,268,95,"#222d34","#6e7c81",15);
  for(const x of [225,370])body+=circle(x,85,34,"#212b32","#bdc7c6")+'<path d="M '+x+' 85 l 14 -19" stroke="#e7a955" stroke-width="4"/>';
  body+=circle(300,196,110,"#222c32","#89969a")+circle(300,196,77,"#536167","#232b30")+rect(239,137,122,80,"#39464c","#a5acaa",24)+icon(283,170,"M 0 5 L 12 5 L 22 -6 L 22 26 L 12 15 L 0 15 Z M 29 1 Q 40 10 29 19");
  body+=rect(462,122,95,59,"#813438","#414f56",8)+icon(490,132,"M 16 0 L 32 29 L 0 29 Z");
  body+=rect(465,206,84,43,"#303c43","#9ba6a8",8)+rect(45,207,88,42,"#303c43","#9ba6a8",8);
 }else if(kind==="front"){
  body+=rect(45,74,510,211,"#627c8b","#354b56",48)+rect(100,80,400,65,"#263d47","#a5bac0",23)+rect(88,212,424,52,"#37464d","#65747a",16);
  body+=rect(78,118,56,40,"#e8e3b8","#8c8d78",8)+rect(144,123,81,62,"#e8e8d1","#87959a",8)+circle(260,154,29,"#e3dfc3","#8b999e");
  body+=rect(466,118,56,40,"#e8e3b8","#8c8d78",8)+rect(375,123,81,62,"#e8e8d1","#87959a",8)+circle(340,154,29,"#e3dfc3","#8b999e");
  body+=rect(255,225,90,21,"#e7e7da","#3d464c",2);
 }else{
  body+=rect(45,74,510,220,"#6f8890","#354b56",45)+rect(100,79,400,48,"#263d47","#a5bac0",15);
  body+=rect(88,119,118,47,"#c44846","#7c3434",7)+rect(394,119,118,47,"#c44846","#7c3434",7);
  body+=rect(89,187,112,43,"#d7a34c","#806535",6)+rect(216,187,72,43,"#e7e6d2","#8b999e",6)+rect(294,187,83,43,"#aa292d","#742626",6)+rect(399,187,112,43,"#d7a34c","#806535",6);
  body+=rect(237,250,126,23,"#e9e9df","#4b565b",3);
 }
 return '<svg viewBox="0 0 600 338" preserveAspectRatio="none" role="img" aria-label="Schemat techniczny pojazdu, dotknij wskazanego elementu" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>';
}
root.DrivingPracticalVisuals={scene};if(typeof module!=="undefined"&&module.exports)module.exports={scene};
})(globalThis);
