/* Original interactive draft diagrams, no photos, no human faces. */
(function(root){
"use strict";
const rect=(x,y,w,h,f,stroke="#333f48",rx=8)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="3"/>';
const circle=(x,y,r,f,stroke="#263742")=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+stroke+'" stroke-width="4"/>';
const label=(x,y,t)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="#263742" font-size="19" font-family="system-ui" font-weight="bold">'+t+'</text>';
const icon=(x,y,d)=>'<path transform="translate('+x+' '+y+')" d="'+d+'" stroke="#f2f6ef" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>';
function scene(kind,cat){
 let body='<rect width="600" height="338" fill="#d4d8da"/>';
 if(kind==="engine"){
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
