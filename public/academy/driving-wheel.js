/* Analogue steering. The game owns contact dispatch and the simulation clock. */
var drivingWheel=(function(){
 "use strict";
 const DEG=Math.PI/180,LOCK=124,MAX_ANGLE=LOCK*DEG;
 let serial=0;

 // Three-spoke wheel and a stationary scale. Keep the rim, stitching, grip and
 // centre on the same rotor so a turn follows the finger exactly.
 function face(){
  const prefix="td-wheel-"+(++serial)+"-";
  const paint=name=>"url(#"+prefix+name+")";
  const stops=colors=>colors.map(([offset,color])=>'<stop offset="'+offset+'" stop-color="'+color+'"/>').join("");
  const metal=paint("metal"),leather=paint("leather"),edge=paint("edge");
  const wing=`
   <path fill="#0a1119" d="M32 -24Q52 -24 74 -34L93 -21 88 21 65 15Q45 14 34 30Z"/>
   <path fill="${metal}" d="M31 -20Q58 -24 76 -30L87 -20 84 14Q53 8 35 24Z"/>
   <path fill="#1a252e" d="M34 -17Q59 -20 77 -26L84 -19 82 7Q56 5 41 15Z"/>
   <path fill="#35434d" d="M40 -15L72 -21 76 -18 73 -12 43 -8Z"/>
   <path d="M45 -11L71 -16" stroke="#92a5b0" stroke-width="1.4" stroke-linecap="round"/>
   <path d="M48 2L68 -2" stroke="#101b24" stroke-width="7" stroke-linecap="round"/>
   <path d="M49 2L67 -2" stroke="#647881" stroke-width="1.6" stroke-linecap="round"/>
   <path fill="#0e171e" d="M79 -61Q89 -56 97 -40L102 -9 96 34 83 54 70 46 75 28Q77 18 72 7L71 -13Q72 -23 67 -32Q62 -40 67 -48Z"/>
   <path fill="${leather}" d="M78 -61Q99 -42 101 -6Q101 25 84 53L69 45Q82 20 75 6L73 -13Q74 -25 68 -34Q62 -43 70 -49Z"/>
   <path d="M76 -53Q64 -41 71 -32T76 -12L77 8Q81 22 72 42" stroke="#768691" stroke-width="1.7" fill="none"/>
   <path d="M85 -46Q104 -3 88 37" stroke="#8696a4" stroke-width="1.8" opacity=".55" fill="none"/>
   <path d="M78 -43Q89 -21 85 -2T80 34" stroke="#0c151e" stroke-dasharray=".3 5.1" stroke-linecap="round" stroke-width="2.1" fill="none"/>
  `;
  const ticks=Array.from({length:17},(_,i)=>{
   const major=i%4===0;
   return '<path transform="rotate('+((i-8)*LOCK/8)+')" d="M0 -112V-'+(major?105:109)+'" stroke="'+(major?"#eff7fa":"#849ba8")+'" stroke-width="'+(major?2.7:1.7)+'"/>';
  }).join("");
  return `<div class="td-wheel-face" aria-hidden="true">
   <style>
    .td-wheel-face{display:block;position:relative;box-sizing:border-box;width:100%;height:100%;border-radius:50%;overflow:hidden;isolation:isolate;pointer-events:none;user-select:none;-webkit-user-select:none;box-shadow:0 3px 6px #020c1766}
    .td-wheel-face *{pointer-events:none}
    .td-wheel-face svg{display:block;position:absolute;inset:0;width:100%;height:100%;overflow:visible}
    .td-wheel-face .td-wheel-turn{transform-origin:50% 50%;will-change:transform}
    .td-wheel-face .td-wheel-live{opacity:.3}
    .td-wheel-face[data-grip] .td-wheel-live{opacity:1}
   </style>
   <svg viewBox="-116 -116 232 232" focusable="false">
    <circle r="115" fill="#031826" fill-opacity=".6" stroke="#c4dfdf" stroke-opacity=".38"/>
    <circle r="109" stroke="#18303e" stroke-width="8" fill="none"/>
    <g>${ticks}</g>
    <path class="td-wheel-scale" fill="none" stroke="#86f3d4" stroke-width="5" stroke-linecap="round"/>
    <path d="M-7 -114H7L0 -106Z" fill="#fff2c4"/>
    <circle class="td-wheel-live" r="114.5" stroke="#8af3d6" stroke-width="2" fill="none"/>
   </svg>
   <svg class="td-wheel-turn" viewBox="-116 -116 232 232" focusable="false">
    <defs>
     <linearGradient id="${prefix}metal" x1="0" y1="0" x2=".3" y2="1">${stops([[0,"#8d9ca6"],[.19,"#edf5fa"],[.4,"#a3b7c6"],[.6,"#51636e"],[.87,"#d7e0e1"],[1,"#859fac"]])}</linearGradient>
     <linearGradient id="${prefix}edge" x1=".18" y1="0" x2=".85" y2="1">${stops([[0,"#9aadb8"],[.17,"#536776"],[.45,"#182530"],[.76,"#596d78"],[1,"#0c141e"]])}</linearGradient>
     <linearGradient id="${prefix}leather" x1=".05" y1=".1" x2=".45" y2="1">${stops([[0,"#566875"],[.1,"#384a57"],[.35,"#22303b"],[.67,"#2c3944"],[.93,"#101a23"],[1,"#30414c"]])}</linearGradient>
     <radialGradient id="${prefix}rim">${stops([[.74,"#040e16"],[.78,"#101c25"],[.81,"#4d5e69"],[.835,"#283642"],[.9,"#293744"],[.97,"#15232c"],[1,"#081016"]])}</radialGradient>
     <radialGradient id="${prefix}pad" cx=".37" cy=".1" r=".96">${stops([[0,"#465968"],[.42,"#31404a"],[.84,"#1d2a36"],[1,"#101923"]])}</radialGradient>
    </defs>
    <path fill="#0d171f" d="M-30 22Q-12 52 -22 91H22Q12 52 30 22Z"/>
    <path fill="${metal}" d="M-29 23L-15 88H15L29 23Z"/>
    <path fill="#16232e" d="M-22 29L-9 84H9L22 29Z"/>
    <path fill="${edge}" d="M-13 39L-5 77H5L13 39Z"/>
    <path fill="${paint("rim")}" fill-rule="evenodd" d="M0 -103A103 103 0 1 1 0 103A103 103 0 1 1 0 -103M0 -78A78 78 0 1 0 0 78A78 78 0 1 0 0 -78"/>
    <circle r="103" fill="none" stroke="#111c25" stroke-width="2.5"/>
    <circle r="100" fill="none" stroke="${edge}" stroke-width="3"/>
    <circle r="81.5" fill="none" stroke="#9ab5bf" stroke-width="1.5" stroke-dasharray="3.2 3.3" opacity=".85"/>
    <path d="M-65 -69Q-38 -95 -5 -95M5 -95Q39 -95 64 -70" fill="none" stroke="#718591" stroke-width="2.5" stroke-linecap="round"/>
    <path fill="#ffca76" d="M-6 -102H6L5 -79H-5Z"/>
    <path d="M-5 -100H5" stroke="#fff2c5" stroke-width="3"/>
    <g>${wing}</g><g transform="scale(-1 1)">${wing}</g>
    <path fill="#0d1821" d="M-48 -9Q-49 -40 0 -40T48 -9Q44 15 24 41Q0 56 -24 41Q-44 15 -48 -9Z"/>
    <path fill="${edge}" d="M-46 -9Q-47 -38 0 -38T46 -9Q43 14 23 38Q0 53 -23 38Q-43 14 -46 -9Z"/>
    <path fill="${paint("pad")}" d="M-43 -9Q-44 -35 0 -35T43 -9Q40 13 22 35Q0 49 -22 35Q-40 13 -43 -9Z"/>
    <circle r="23.8" fill="#101a20" stroke="#172530" stroke-width="1.6"/>
    <circle r="21" fill="#0b2431" stroke="${metal}" stroke-width="3"/>
    <path d="M-14 -6H-1M-7 -6V8M3 -6V8H7C16 8 16 -6 7 -6Z" stroke="#e2f6f9" stroke-width="4.2" stroke-linejoin="round" fill="none"/>
    <path class="td-wheel-live" d="M-10 30Q0 33 10 30" stroke="#80f4d3" fill="none" stroke-width="3" stroke-linecap="round"/>
   </svg>
  </div>`;
 }

 function create(element){
  element.innerHTML=face();
  const shell=element.querySelector(".td-wheel-face"),rotor=shell.querySelector(".td-wheel-turn"),scale=shell.querySelector(".td-wheel-scale");
  element.setAttribute("role","slider");
  element.setAttribute("aria-label","Kierownica. Obróć obręcz albo przesuń środek w lewo lub w prawo.");
  element.setAttribute("aria-orientation","horizontal");
  element.setAttribute("aria-valuemin","-100");
  element.setAttribute("aria-valuemax","100");
  element.setAttribute("aria-keyshortcuts","ArrowLeft ArrowRight");
  if(!element.hasAttribute("tabindex"))element.tabIndex=0;

  // The first wheel contact drives. Other wheel fingers maintain their own
  // reference points so one can take over without moving the steering rack.
  const fingers=new Map();
  let axis=0,unsampled=false,owner=null,shown=null;
  function render(){
   const degrees=axis*LOCK,angle=degrees*DEG,percent=Math.round(axis*100);
   rotor.style.transform="rotate("+degrees.toFixed(2)+"deg)";
   scale.setAttribute("d",axis?"M0 -109A109 109 0 0 "+(axis>0?1:0)+" "+(109*Math.sin(angle)).toFixed(2)+" "+(-109*Math.cos(angle)).toFixed(2):"");
   if(shown===percent)return;
   shown=percent;
   element.setAttribute("aria-valuenow",String(percent));
   element.setAttribute("aria-valuetext",percent?Math.abs(percent)+"% w "+(percent>0?"prawo":"lewo"):"Na wprost");
  }
  function down(id,x,y){
   if(id==null||!Number.isFinite(x)||!Number.isFinite(y))return false;
   if(fingers.has(id))return true;
   const rect=element.getBoundingClientRect(),r=Math.min(rect.width,rect.height)*.5;
   if(!(r>0))return false;
   const cx=rect.left+rect.width*.5,cy=rect.top+rect.height*.5;
   const u=(x-cx)/r,v=(y-cy)/r;
   fingers.set(id,{cx,cy,r,u,v,drag:Math.hypot(u,v)<.55||(Math.abs(v)<.25&&Math.abs(u)<.69)});
   if(owner===null){owner=id;shell.setAttribute("data-grip","");}
   return true;
  }
  function move(id,x,y){
   const p=fingers.get(id);
   if(!p||!Number.isFinite(x)||!Number.isFinite(y))return false;
   const u=(x-p.cx)/p.r,v=(y-p.cy)/p.r,dx=u-p.u,dy=v-p.v;
   if(Math.hypot(dx,dy)*p.r<.6)return true;
   let change=0;
   if(p.drag){
    // The hub has no stable polar angle. A horizontal swipe always steers
    // in its own direction, including while crossing or leaving the centre.
    change=dx/.91;
   }else{
    const cross=p.u*v-p.v*u,dot=p.u*u+p.v*v;
    // A stroke through the hub isn't a half-turn. Pick up drag control here
    // rather than letting atan2 flip the car to the opposite steering lock.
    if(Math.hypot(u,v)<.31||(dot<0&&Math.abs(cross)/Math.hypot(dx,dy)<.22))p.drag=true;
    else change=Math.atan2(cross,dot)/MAX_ANGLE;
   }
   p.u=u;p.v=v;
   if(id!==owner||!Number.isFinite(change))return true;
   const next=Math.max(-1,Math.min(1,axis+change));
   if(next!==axis){axis=next;unsampled=true;render();}
   return true;
  }
  function up(id){
   if(!fingers.delete(id))return false;
   if(owner===id)owner=fingers.size?fingers.keys().next().value:null;
   if(!fingers.size)shell.removeAttribute("data-grip");
   return true;
  }
  function reset(){
   fingers.clear();owner=null;axis=0;unsampled=false;
   shell.removeAttribute("data-grip");render();
  }
  function step(dt){
   if(!Number.isFinite(dt)||dt<=0)return axis;
   // A quick down/move/up can all land inside one physics frame.
   if(fingers.size||unsampled){unsampled=false;return axis;}
   if(axis){
    // Damped return with a small linear component so it settles exactly
    // at zero in about a third of a second, independent of tick frequency.
    const amount=Math.max(0,(Math.abs(axis)+.13)*Math.exp(-6.8*dt)-.13);
    axis=amount?Math.sign(axis)*amount:0;
    render();
   }
   return axis;
  }
  render();
  return {down,move,up,reset,step,get active(){return fingers.size>0;}};
 }
 return {create};
})();
