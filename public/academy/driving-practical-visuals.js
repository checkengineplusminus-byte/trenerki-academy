/* Original interactive vehicle diagrams. All geometry is in a 600 x 338 view. */
(function(root){
"use strict";
const rect=(x,y,w,h,f,stroke="#333f48",rx=8)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="3"/>';
const circle=(x,y,r,f,stroke="#263742")=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="4"/>';
const label=(x,y,t)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="#263742" font-size="19" font-family="system-ui" font-weight="bold">'+t+'</text>';
const icon=(x,y,d)=>'<path transform="translate('+x+' '+y+')" d="'+d+'" stroke="#f2f6ef" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>';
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
  body+=rect(38,38,524,272,"#46545a","#73818a",26)+rect(189,65,200,146,"#909da1","#303e46",18)+rect(203,83,170,100,"#66767b","#28363d",10);
  for(let i=0;i<5;i++)body+=rect(218+i*29,98,14,65,"#424e54","none",3);
  body+=rect(74,65,99,74,"#e6d9b0","#6f7161",14)+circle(124,78,20,"#373c41")+rect(86,111,73,9,"#b99249","none",2);
  body+=rect(418,65,113,80,"#d1ddd8","#607579",24)+rect(428,109,90,23,"#85c9ad","none",3)+circle(474,75,19,"#343f46");
  body+=rect(410,220,123,71,"#b5cbd2","#64828c",20)+circle(474,244,24,"#226ca6")+icon(459,239,"M 0 10 Q 15 -8 30 10 M 5 15 Q 15 5 25 15");
  body+='<path d="M 292 200 L 292 246" stroke="#dcaa2e" stroke-width="8" stroke-linecap="round"/>'+circle(292,209,15,"#f4ca47","#635522")+circle(292,209,7,"#46545a","#f4ca47");
  body+=rect(80,208,140,64,"#323d45","#9ea7a7",6)+rect(92,218,118,17,"#5b666a","none",4);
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
