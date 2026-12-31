/* Trenerki Drive. Short, locally packaged effects from Freesound, CC0 1.0
   https://creativecommons.org/publicdomain/zero/1.0/
   fiat   unfa, Fiat 126p, Old Car Starting in Winter (raw)  https://freesound.org/people/unfa/sounds/180032/
   mg     jedg, vintage MG                                    https://freesound.org/people/jedg/sounds/505816/
   mini   seth-m, car idle, four-cylinder Mini                 https://freesound.org/people/seth-m/sounds/269771/
   lorry  ibirdfilm, Diesel Truck Idling Front                 https://freesound.org/people/ibirdfilm/sounds/128160/
   moto   brucehep, Motorcycle Startup and Idle                https://freesound.org/people/brucehep/sounds/724080/
   bell   Kalomina, Church Bell                               https://freesound.org/people/Kalomina/sounds/611469/
   Adaptations: mono, spectral balancing, correlated crossfade, level and
   compression. The 126p loop uses the running engine at 20.74–22.55 s,
   attenuating the cold fan belt squeal. Other models share source families.
   No fetch, audio worklet, frame-sized PCM processing or extra AudioContext. */
var TrenerkiDrivingAudio=(function(){
 "use strict";
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // Sound gearbox only. Ratios are km/h per 1000 rpm. Hysteresis avoids
 // constant hunting around a shift, with a short torque interruption.
 // Loop, approximate source rpm, idle, shift, max rpm, ratios, tone, pulses/rev.
 const motors={
  maluch:["fiat",980,930,3820,5200,[6.0,9.5,15.0,22.5],1450,1],
  sedan:["mg",900,860,3670,5550,[8.8,14,22,31],1290,2],
  polonez:["mg",900,800,3530,5550,[8.4,13.5,20,28,34],1150,2],
  lada:["mg",900,840,3750,5650,[8.1,13.3,21,30],1550,2],
  van:["mg",900,770,3150,4600,[8,14.3,22,30],1070,2],
  compact:["mini",880,825,3400,5580,[8.4,14.8,23,32,40],1320,2],
  twoStroke:["moto",1380,1020,4060,5400,[7,12,19,26],2090,3],
  diesel:["lorry",860,685,2010,2760,[7,12,20,29,41,53],1220,3],
  bus:["lorry",860,710,2190,2770,[7.6,12,19,29,43],1000,3],
  tractor:["lorry",860,630,1850,2400,[3.1,5.4,8.5,12.3,18],1390,1],
  moped:["moto",1380,1580,4940,6750,[4.2,7.5,10],2460,1],
  bike:["moto",1380,1250,5340,9110,[7.8,12.6,16.7,21,26,31],2350,1],
  single:["moto",1380,1070,3850,5550,[7.4,12.4,18,24],1580,.5]
 };
 function model(v){
  const m=typeof v.model==="string"?v.model:"",k=v.type||v.kind;
  if(m==="126p")return "maluch";
  if(m==="syrena")return "twoStroke";
  if(m==="125p"||m==="warszawa")return "sedan";
  if(m==="polonez")return "polonez";
  if(m.startsWith("lada"))return "lada";
  if(m==="zuk"||m==="nysa"||m==="tarpan"||m==="lublin"||k==="van")return "van";
  if(m==="junak")return "single";
  if(k==="moped"||["komar","ogar","shl","wsk","osa"].includes(m))return "moped";
  if(k==="motorcycle"||k==="quad")return "bike";
  if(k==="bus"||m==="autosan"||m==="jelcz043")return "bus";
  if(k==="agricultural"||k==="farm"||m==="ursus")return "tractor";
  if(k==="truck"||k==="hgv"||k==="freight"||k==="garbage"||k==="tow"||["star","jelcz","tanker","refuse"].includes(m))return "diesel";
  return "compact";
 }
 const steps=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767];
 const delta=[-1,-1,-1,-1,2,4,6,8];
 function decode(ctx,name){
  if(name==="pull"||name==="release"){
   // Short armature strike, damped casing and contact bounce. Closing
   // sounds brighter than the spring pulling the armature back. Generate
   // just two tiny mono buffers, independent of the world's random stream.
   const pull=name==="pull",rate=24000,buf=ctx.createBuffer(1,1440,rate);
   const out=buf.getChannelData(0),tone=pull?1375:915,bounce=pull ? .0053 : .0081;
   let seed=pull?9324:1015,peak=0,noise=0;
   function hit(t){
    const phase=t*tone*2*Math.PI;
    return (1-Math.exp(-5100*t))*(
     (.46*Math.sin(phase*.47)+.68*Math.sin(phase))*Math.exp(-t*167)+
     (.48*Math.sin(phase*1.89)+.21*Math.sin(phase*2.62)+.75*noise)*Math.exp(-t*465)+
     .23*Math.sin(phase*.21)*Math.exp(-t*132));
   }
   for(let i=0;i<out.length;i++){
    const t=i/rate;
    seed=Math.imul(seed,1664525)+1013904223|0;
    noise=.55*noise+.45*seed/2147483648;
    out[i]=hit(t)+(t>bounce ? .28*hit(t-bounce) : 0);
    peak=Math.max(peak,Math.abs(out[i]));
   }
   const trim=(pull ? .039 : .029)/peak;
   for(let i=0;i<out.length;i++)out[i]*=trim;
   return buf;
  }
  if(name==="road"){
   // Independent of the city's seeded random stream.
   const buf=ctx.createBuffer(1,19371,14000),out=buf.getChannelData(0);
   let seed=1823;
   for(let i=0;i<out.length;i++){seed=Math.imul(seed,1664525)+1013904223|0;out[i]=seed/2147483648;}
   return buf;
  }
  // IMA ADPCM single block, signed little-endian seed, index, low nibble first.
  const [rate,data]=clips[name],raw=atob(data),buf=ctx.createBuffer(1,(raw.length-3)*2,rate),out=buf.getChannelData(0);
  let x=raw.charCodeAt(0)|(raw.charCodeAt(1)<<24>>16),k=raw.charCodeAt(2);
  for(let i=0;i<out.length;i++){
   const n=(raw.charCodeAt(3+(i>>1))>>((i&1)*4))&15,s=steps[k];
   const d=(s>>3)+(n&4?s:0)+(n&2?s>>1:0)+(n&1?s>>2:0);
   x=clamp(x+(n&8?-d:d),-32768,32767);k=clamp(k+delta[n&7],0,88);
   out[i]=x/32768;
  }
  return buf;
 }
 function create(E,ctx){
  if(!ctx?.createBufferSource||!ctx.createBiquadFilter||!ctx.createGain||!ctx.createBuffer)return null;
  const cache={},buffer=key=>cache[key]||(cache[key]=decode(ctx,key));
  const churches=[];
  for(const s of E.urbanSites||[])if(s.kind==="church"){
   const b=s.buildings?.find(x=>x.shape==="spire")||s;
   churches.push({x:b.x+(b.w||0)/2,y:b.y+(b.h||0)/2,pitch:b.clockTower ? .88 : .94+(s.id%7)*.018,last:-Infinity});
  }
  let own=null,road=null,scrub=null,bell=null,parish=null,retired=false,active=false;
  let nextTraffic=0,nextUpdate=0,nextChurch=0,slip=0,rings=0;
  const nearby=[];
  function set(p,v,t,tau=.052){p.setTargetAtTime(v,t,tau);}
  function voice(key,t,spatial,rate=1,loop=true,type="lowpass",offset=0){
   const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
   const pan=spatial&&ctx.createStereoPanner?ctx.createStereoPanner():null;
   gain.gain.value=0;
   filter.type=type;filter.Q.value=type==="bandpass"?2.6:-2;
   filter.frequency.value=key==="bell"?3400:1220;
   src.buffer=buffer(key);src.loop=loop;src.playbackRate.value=rate;
   src.connect(filter);filter.connect(gain);gain.connect(pan||ctx.destination);
   if(pan)pan.connect(ctx.destination);
   src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect();pan?.disconnect();};
   src.start(t,offset);
   return {src,filter,gain,pan};
  }
  function stop(v,t,decay=.009){
   if(!v)return;
   const end=t+decay*6+.003;
   set(v.gain.gain,0,t,decay);v.src.stop(end);
   if(v.body){set(v.bodyGain.gain,0,t,decay);v.body.stop(end);}
  }
  // Turn signals keep ticking even with the drivetrain off. Use the same
  // lamp edge as the vehicle and HUD, not a second timer or the engine's
  // throttled updates. A skipped frame must never queue several clicks.
  let relay=0,click=null,relayTicks=0;
  function stopClick(){
   if(!click)return;
   const t=ctx.currentTime;
   set(click.gain.gain,0,t,.0009);click.src.stop(t+.005);
   click=null;
  }
  function indicator(g,enabled){
   if(retired||ctx.state==="closed")return;
   const side=g?.signal||0,lit=side&&E.blink(g)?side:0;
   if(!enabled||!g||g.playerAvatar?.outside){
    stopClick();relay=lit;return;
   }
   if(relay===lit)return;
   relay=lit;
   stopClick();
   const src=ctx.createBufferSource(),gain=ctx.createGain();
   src.buffer=buffer(lit?"pull":"release");
   src.connect(gain);gain.connect(ctx.destination);
   src.onended=()=>{
    src.disconnect();gain.disconnect();
    if(click?.src===src)click=null;
   };
   click={src,gain};relayTicks++;
   src.start(ctx.currentTime);
  }
  let collision=null,lastContact=null;
  function stopImpact(){
   if(!collision)return;
   const t=ctx.currentTime;
   set(collision.gain.gain,0,t,.002);collision.src.stop(t+.014);collision=null;
  }
  function impact(event){
   if(retired||ctx.state==="closed"||!event?.contact||!event.impact||lastContact===event)return;
   lastContact=event;
   const {normal,angle,offset}=event.contact,speed=event.impact.speedKmh/3.6;
   if(![speed,angle,normal,event.impact.severity].every(Number.isFinite)||speed<.34)return;
   stopImpact();
   const slide=clamp(Math.sqrt(Math.max(0,speed*speed-normal*normal))/11,0,1);
   const soft=event.contact.roadUser==="pedestrian";
   const crush=soft?0:clamp(event.impact.severity,0,1),thud=1-Math.exp(-normal/7);
   const hz=22050,seconds=.18+.33*crush+.36*slide;
   const clip=ctx.createBuffer(1,Math.ceil(seconds*hz),hz),samples=clip.getChannelData(0);
   // A short panel impulse, a lower chassis resonance and a tangential
   // scrape. The latter is strongest when the two doors pass one another.
   let seed=19787,low=0,previous=0;
   for(let i=0;i<samples.length;i++){
    const t=i/hz;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const n=seed/2147483648-1;
    low+=(n-low)*.16;
    const thump=Math.sin(2*Math.PI*t*(76-17*crush+32*Math.exp(-t*28)));
    const plate=Math.sin(2*Math.PI*t*(153-28*crush));
    const hit=thud*((.49*thump+.19*plate+low)*Math.exp(-t*18)+(.45*n+low)*Math.exp(-t*49));
    const scrape=slide*(n-low)*(.15+.09*Math.sin(t*161))*Math.exp(-t*5.6);
    const fragments=crush>.4&&t>.032?(n-previous)*crush*.29*Math.exp(-t*7)*(.52+.48*Math.cos(t*131)):0;
    const env=Math.min(1,t*1600,(seconds-t)*30);
    // No shattering glass or sheet-metal grinding for a pedestrian contact.
    samples[i]=soft?.16*env*(thump*.55+low*.8)*Math.exp(-t*25)*Math.max(.11,thud):.29*env*Math.tanh(hit+scrape+fragments);
    previous=n;
   }
   const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.();
   src.buffer=clip;
   if(pan)pan.pan.value=clamp(Math.sin(angle)*.72+(offset||0)*Math.cos(angle)*.35,-.85,.85);
   src.connect(gain);gain.connect(pan||ctx.destination);pan?.connect(ctx.destination);
   if(!soft&&event.contact.static){
    const material=event.contact.material;
    const key=material==='metal'?'panel':material==='wood'?'splinter':material==='plastic'?'hollow':null;
    if(key)fx(key,ctx.currentTime+.009,.085+.11*thud,1.07-.32*crush,pan?.pan.value||0);
   }
   collision={src,gain};
   src.onended=()=>{src.disconnect();gain.disconnect();pan?.disconnect();if(collision?.src===src)collision=null;};
   src.start(ctx.currentTime);
  }
  // Short contact sounds. All envelopes use seconds, the same buffer can
  // play at different rates and positions without allocating PCM per step.
  const oneShots=new Set(),sampleBank=new Map();
  const timings={mower:.55,bark:.48,latch:.175,close:.34,clink:.26,roll:.45,slide:.49,lift:.32,
   graze:.245,knock:.155,panel:.66,shards:.76,hollow:.245,splinter:.24,winch:.48,pump:.43,
   step:.19,turf:.23,grit:.22,splash:.24,ratchet:.21,horn:.35,truck:.41,bike:.27,beep:.11};
  function contactSample(key){
   if(sampleBank.has(key))return sampleBank.get(key);
   const hz=24000,duration=timings[key];
   const clip=ctx.createBuffer(1,Math.ceil(duration*hz),hz),out=clip.getChannelData(0);
   let seed=65171,body=0,rustle=0,band=0,peak=0,grain=0;
   const sine=(f,t)=>Math.sin(t*f*2*Math.PI);
   function knock(t,hz,decay,noise){
    if(t<0)return 0;
    return (1-Math.exp(-t*2900))*Math.exp(-decay*t)*(
     sine(hz,t)+.51*sine(hz*1.531,t)+.18*sine(hz*3.15,t)+noise*band);
   }
   for(let i=0;i<out.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)|0;
    const n=seed/2147483648,t=i/hz;
    body+=.108*(n-body);rustle+=.64*(n-rustle);band=rustle-body;
    grain=n>.988?.4+.6*Math.abs(body):grain*.977;
    const env=Math.sin(Math.PI*t/duration);
    let v=0;
    switch(key){
     case "bark":{
      for(const delay of [0,.207]){
       const d=t-delay;
       if(d<0||d>.184)continue;
       const throat=Math.PI*2*(220*d+4.65*Math.sin(d*14));
       v+=Math.sin(Math.PI*d/.184)**.7*Math.exp(-d*6)*Math.tanh(Math.sin(throat)+.87*Math.sin(throat*2)+.42*Math.sin(throat*3.96)+2.45*body+.28*band);
      }
      break;
     }
     case "mower":{
      const crank=Math.PI*2*52*t+.15*sine(7,t);
      v=(.48+.52*env)*(.28*Math.sin(crank)+.23*Math.sin(crank*2)+.14*Math.sin(crank*5)+.65*body+.13*band+.25*knock(t%.03846,129,74,.6));
      break;
     }
     case "graze":
      v=env*(band*(.65+grain*1.65+.16*sine(46,t))+.22*body+.115*sine(721+16*sine(9,t),t))+.21*knock(t-.07,166,23,3);
      break;
     // Layer a short impulse with the plate's inharmonic vibration, a hollow
     // bin wall, wood fibres or a shower of short, irregular glass impacts.
     case "panel":
      v=knock(t,219,10,1.28)+.59*knock(t-.006,633,7,.5)+.29*knock(t-.003,1537,14,.36)+.22*knock(t-.034,442,22,1.4);
      break;
     case "hollow":
      v=knock(t,92,28,1.55)+.67*knock(t-.012,358,33,2)+.44*knock(t-.08,176,37,1.2);
      break;
     case "splinter":
      v=knock(t,128,23,2.3)+.54*knock(t-.021,822,87,4)+.32*knock(t-.049,541,66,3.3);
      break;
     case "shards":
      v=knock(t,547,46,3.8)+band*(.45+grain*7)*Math.exp(-4*t);
      for(let j=1;j<=17;j++){
       const u=t-.014*j-.00143*j*j;
       if(u>=0&&u<.09)v+=knock(u,1750+(j*1381)%3419,48,2.5)*(.68-.028*j);
      }
      break;
     case "knock":v=knock(t,121,31,1.5)+.43*knock(t-.013,277,45,1.8);break;
     case "winch":{
      const cycle=2*Math.PI*(t*107+.025*sine(6,t));
      v=env*(body*.65+band*.16+.32*Math.sin(cycle)+.17*Math.sin(cycle*5)+.12*Math.sin(cycle*7)+.54*knock(t%.069,476,96,1.4));
      break;
     }
     case "pump":v=env*(body*.92+band*.14+.41*sine(157+15*t,t)+.23*sine(480+43*t,t));break;
     case "latch":
      v=knock(t,842,99,3)+.78*knock(t-.029,513,58,1.6)+.42*knock(t-.047,1129,84,2);
      break;
     case "close":
      v=.46*knock(t,603,120,2)+knock(t-.014,103,21,1.2)+.6*knock(t-.031,171,31,.8)+.31*knock(t-.045,569,78,3)+body*1.2*Math.exp(-t*22);
      break;
     case "clink":v=knock(t,1598,33,2)+.6*knock(t-.011,943,47,2)+.25*knock(t-.04,1313,48,1.5);break;
     case "roll":
      v=env*(body*1.45+.23*band+.6*knock(t%.083,236,74,1)+.24*knock(t%.051,727,155,1.8));
      break;
     case "slide":
      v=env*(band*(.44+.09*sine(18,t))+.1*sine(850+360*t,t)+.33*knock(t%.064,486,92,1.3));
      break;
     case "lift":v=env*(body+.23*band+.24*sine(261+128*t,t))+.42*knock(t-.22,324,41,1);break;
     case "step":v=knock(t,143,44,1.65)+.73*knock(t-.056,209,35,1.1)+.52*env*band;break;
     case "turf":v=body*env+.44*knock(t,109,33,.1)+env*band*(.33+grain);break;
     case "grit":v=env*(band*(.45+grain*4)+.58*body)+.59*knock(t,170,39,1);break;
     case "splash":v=env*(band*(.65+grain*1.4)+body*1.3)+.8*knock(t,155,36,.1);break;
     case "ratchet":v=knock(t%.036,889,162,2)*(1-t/duration)+.52*knock(t-.16,262,65,2);break;
     case "beep":v=env*env*(sine(846,t)+.2*sine(1690,t));break;
     default:{
      // Twin electromechanical horns with staggered attack and slight droop.
      const f=key==="truck"?242:key==="bike"?487:396;
      const diaphragm=(u,f)=>u<=0?0:Math.min(1,u/.015)*Math.exp(-Math.max(0,u-duration+.075)*54)*
       Math.tanh(1.6*sine(f+6*Math.exp(-u*75),u)+.38*sine(2*f,u)+.21*sine(3*f,u));
      v=diaphragm(t,f)+(key==="bike"?0:.87*diaphragm(t-.009,f*1.244));
     }
    }
    out[i]=v*Math.min(1,t*2100,(duration-t)*165);peak=Math.max(peak,Math.abs(out[i]));
   }
   for(let i=0;i<out.length;i++)out[i]*=.76/Math.max(.01,peak);
   sampleBank.set(key,clip);return clip;
  }
  let effectCount=0,lastEffect="",stepCount=0,nextHorn=0;
  function fx(name,t,level,rate=1,pan=0){
   if(retired||ctx.state==="closed"||!Object.hasOwn(timings,name)||!Number.isFinite(pan)||oneShots.size>=12)return;
   const src=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner?.();
   src.buffer=contactSample(name);src.playbackRate.value=clamp(rate,.55,1.6);
   gain.gain.value=level;src.connect(gain);gain.connect(stereo||ctx.destination);
   if(stereo){stereo.pan.value=clamp(pan,-1,1);stereo.connect(ctx.destination);}
   const v={src,gain};oneShots.add(v);effectCount++;lastEffect=name;
   src.onended=()=>{oneShots.delete(v);src.disconnect();gain.disconnect();stereo?.disconnect();};
   src.start(t);
  }
  let walker=null,brush=null,towTrack=null;
  function clearEffects(){
   if(ctx.state!=="closed")for(const v of oneShots)stop(v,ctx.currentTime,.001);
   oneShots.clear();walker=brush=towTrack=null;clearRescueEffects();nextHorn=0;
  }
  function walkingSounds(g,t){
   const p=g.playerAvatar,d=p?.walkDistance;
   if(!p?.outside||!Number.isFinite(d)){walker=null;return;}
   if(!walker||walker.p!==p||walker.d>d||d-walker.d>1.55){
    walker={p,d,phase:0,next:t};
    return;
   }
   const dx=d-walker.d;walker.d=d;
   if(dx<=0||!p.walking)return;
   const run=clamp(((p.v||0)-1.65)/1.14,0,1);
   walker.phase+=dx/(.54+.32*run*run*(3-2*run));
   if(walker.phase<1)return;
   walker.phase%=1;
   if(t<walker.next)return;
   walker.next=t+.145;
   const side=(++stepCount%2)?1:-1,loc=E.locate?.(p.x,p.y,p.a,2.45);
   const street=loc?.r,flank=street&&loc.dist>street.width*.5;
   const gravel=street?.tag?.surface==="gravel"||street?.feature?.surface==="gravel";
   const soft=!street||(flank&&!E.roadsideProfile?.(street)?.sidewalk);
   const key=soft?"turf":gravel?"grit":g.weather?.wet>.34?"splash":"step";
   const pitch=1+side*.056+.038*Math.sin(stepCount*5.74);
   fx(key,t,.146+.066*run,pitch,side*.165);
  }
  function cue(name,g){
   if(retired||ctx.state==="closed")return;
   const t=ctx.currentTime;
   if(name==="horn"){
    if(t<nextHorn||g.playerAvatar?.outside)return;
    nextHorn=t+.42;
    const v=E.vehicle(g.index);
    fx(["motorcycle","moped"].includes(v.type)?"bike":v.mass>=3.5||["bus","hgv","agricultural"].includes(v.type)?"truck":"horn",t,.18,v.model==="126p"?1.155:1);
   }else if(name==="seat"){
    const v=E.vehicle(g.index),outside=!!g.playerAvatar?.outside;
    if(["motorcycle","moped"].includes(v.type))fx("clink",t,.174,outside?.88:1.12,-.22);
    else{
     const rate=v.mass>3.5?.84:v.model==="126p"?1.15:1;
     fx("latch",t,.235,rate,-.32);
     fx("close",t+(outside?.46:.29),outside?.235:.31,rate,-.28);
    }
   }else if(name==="brake")fx("ratchet",t,.158);
   else if(name==="release")fx("latch",t,.139,.78);
   else if(name==="check")fx("beep",t,.105);
   else if(name==="switch")fx("latch",t,.122,1.32);
  }
  function passingContact(g,t){
   const s=g.scrape;
   if(!s||g.accident||g.worldT-s.last>.16||g.worldT<s.last){brush=null;return;}
   const pan=clamp(Math.sin(s.angle)*.76,-.8,.8);
   if(!brush||brush.at!==s.at||brush.id!==s.id){
    brush={at:s.at,id:s.id,next:t,last:-Infinity};
    if(s.normal>.12){
     const intensity=Math.min(1,s.normal/4),level=.048+.122*intensity;
     fx("knock",t,.057+.081*Math.min(1,s.normal),.89,pan);
     const key=s.material==="metal"?"panel":s.material==="plastic"?"hollow":s.material==="wood"?"splinter":
      s.material==="glass"?(s.broken?"shards":"clink"):null;
     if(key){
      fx(key,t+.004,level,1.12-.21*intensity,pan);
      if(s.fallTime>0)fx(key,t+s.fallTime,.71*level,.76,pan);
     }
    }
   }
   if(brush.last===s.last)return;
   brush.last=s.last;
   if(s.kind!=="scrape"||t<brush.next)return;
   const speed=clamp(s.slide/8,0,1),rate=.78+.49*speed;
   fx("graze",t,.088+.095*speed,rate,pan);
   brush.next=t+.183/rate;
  }
  function towingSounds(g,t){
   // Follow only the nearest active loading bed, including a roadside
   // recovery witnessed on foot. No audio timer can outrun a blocked winch.
   const listener=g.playerAvatar?.outside?g.playerAvatar:g;
   let scene=null,distance=38,pan=0;
   const consider=s=>{
    if(!s?.plan||s.staged||s.medical||s.delivered||s.finished||s.elapsed>=17&&!s.unload)return;
    const truck=E.recoveryTruckPose?.(s);
    if(!truck)return;
    const dx=truck.x-3*Math.cos(truck.a)-listener.x,dy=truck.y-3*Math.sin(truck.a)-listener.y;
    const d=Math.hypot(dx,dy);
    if(!(d<distance))return;
    scene=s;distance=d;pan=clamp((dy*Math.cos(listener.a)-dx*Math.sin(listener.a))/(d+2),-.8,.8);
   };
   consider(g.accident?.recovery);
   for(const s of g.npcRecovery||[])consider(s);
   if(!scene){towTrack=null;return;}
   const unloading=!!scene.unload,clock=unloading?scene.unload:scene.elapsed;
   const fresh=towTrack?.scene!==scene||towTrack.out!==unloading||clock<towTrack.clock;
   if(fresh){towTrack={scene,out:unloading,clock,next:t};return;}
   // A long frame may land in the middle of a working stroke. The pump
   // still runs now. Do not replay any latches that have already closed.
   const prev=clock-towTrack.clock>1.25?clock:towTrack.clock;
   if(clock===towTrack.clock||scene.waiting)return;
   towTrack.clock=clock;
   const gain=(1-distance/38)**2,pitch=scene.heavy?.82:1;
   const event=(at,k,l,f)=>{if(prev<at&&clock>=at)fx(k,t,l*gain,f*pitch,pan);};
   let motor="";
   if(!unloading){
    event(3.92,"knock",.18,.82);event(5.72,"clink",.25,.93);event(6.03,"latch",.21,.9);
    event(14.02,"knock",.24,.8);event(14.32,"ratchet",.26,.89);event(14.96,"ratchet",.23,1.03);
    event(16.9,"latch",.22,.72);
    if(clock>=4&&clock<5.6||clock>=15.3&&clock<16.9)motor="pump";
    if(clock>6&&clock<14)motor=scene.heavy&&clock>12.5?"pump":"winch";
   }else{
    event(.21,"ratchet",.23,1.14);event(.95,"clink",.22,.8);event(7.13,"clink",.25,1);event(7.86,"latch",.24,.8);
    motor=clock<1||clock>=7?"pump":"winch";
   }
   if(motor&&t>=towTrack.next){
    const f=pitch*(unloading?1.09:1)*(.96+.04*Math.cos(clock*2.7));
    fx(motor,t,.167*gain,f,pan);towTrack.next=t+timings[motor]*.61/f;
   }
  }
  function effects(g,enabled){
   if(retired||ctx.state==="closed")return;
   if(!enabled){if(walker||rescueTrack||towTrack||brush||oneShots.size)clearEffects();return;}
   if(g.scrape||brush)passingContact(g,ctx.currentTime);
   if(g.accident?.recovery||g.npcRecovery?.length||towTrack)towingSounds(g,ctx.currentTime);
   if(g.accident?.victim)rescueEffects(g,ctx.currentTime);
   else if(rescueTrack)clearRescueEffects();
  }
  let nextMower=0,nextBark=0;
  function neighborhood(g,events,enabled){
   if(!enabled||retired||ctx.state!=="running")return;
   const now=ctx.currentTime;
   for(const e of events){
    const bark=e.name==="bark";
    if(bark?now<nextBark:now<nextMower)continue;
    const p=g.playerAvatar?.outside?g.playerAvatar:g;
    const x=e.x-p.x,y=e.y-p.y,d=Math.hypot(x,y);
    if(!(d<25))continue;
    if(bark)nextBark=now+1.65;else nextMower=now+.49;
    const pan=(y*Math.cos(p.a||0)-x*Math.sin(p.a||0))/Math.max(5,d);
    fx(e.name,now,(bark?.27:.126)*(1-d/25)/(1+.095*d),bark?.93+(d%1)*.12:1,pan);
   }
  }
  function silence(){clearEffects();stopClick();stopImpact();relay=0;stopDrive();}
  function stopDrive(recovered=false){
   if(!active)return;
   const t=ctx.currentTime;
   active=false;
   for(const n of nearby)stop(n,t);
   nearby.length=0;
   stop(own,t,recovered&&own?.fallen ? .076 : .009);clearRoadEffects();stop(bell,t);
   own=road=scrub=bell=null;slip=nextUpdate=nextChurch=nextTraffic=0;
  }
  // Tyre contact and helmet wind use the same short noise loop at
  // independent rates. Loose stones get a single cached burst envelope.
  let airRush=null,stones=null,roadCheck=0,gravel=false,wetTrack=false;
  let lastRoadSpeed=0,lastRoadTime=null,lastRoadIndex=null;
  function clearRoadEffects(){
   const t=ctx.currentTime;
   stop(road,t);stop(scrub,t);stop(airRush,t);stop(stones,t);
   road=scrub=airRush=stones=null;
   slip=roadCheck=lastRoadSpeed=0;lastRoadTime=lastRoadIndex=null;
   gravel=wetTrack=false;
  }
  function roadEffects(g,t){
   const speed=Math.abs(g.v);
   if(!(speed>.28)||!Number.isFinite(speed)||g.playerAvatar?.outside||g.accident?.playerFall){
    if(road)clearRoadEffects();
    return;
   }
   const v=E.vehicle(g.index),bike=v.type==="motorcycle"||v.type==="moped";
   const clock=Number.isFinite(g.t)?g.t:t,dt=clock-lastRoadTime;
   const decel=lastRoadIndex===g.index&&dt>.005&&dt<.4?(lastRoadSpeed-speed)/dt:0;
   lastRoadSpeed=speed;lastRoadTime=clock;lastRoadIndex=g.index;
   if(t>=roadCheck){
    const r=E.drivableLocation?.(g)?.r;
    gravel=r?.tag?.surface==="gravel"||r?.feature?.surface==="gravel";
    wetTrack=!!r?.feature?.raceWet;
    roadCheck=t+.13;
   }
   const loose=gravel||g.off,wet=wetTrack?1:clamp(g.weather?.wet||0,0,1);
   const roll=clamp((speed-.28)/22,0,1),rough=clamp(Math.abs(g.suspension?.heave||0)*14+(g.suspension?.railKick||0)*20,0,1);
   // Tread noise, a brighter spray on wet asphalt and a short low
   // resonance from the actual suspension stroke on bumps or tram rails.
   if(!road)road=voice("road",t,false);
   set(road.src.playbackRate,.64+Math.min(1.28,speed*.034),t);
   set(road.filter.frequency,(360+Math.min(speed*42,1180)+wet*1000)*(loose?.62:1)*(1-.62*rough),t,.034);
   set(road.gain.gain,(.038*roll**.71*(bike?.67:1)*(1+.32*wet)+.077*rough),t,.035);
   if(loose){
    if(!stones){
     if(!cache.gravel){
      const src=buffer("road").getChannelData(0),buf=ctx.createBuffer(1,src.length,14000),out=buf.getChannelData(0);
      let env=0;
      for(let i=0;i<out.length;i++){
       env=src[i]>.986?(.3+.7*Math.abs(src[(i+223)%src.length])):env*.973;
       out[i]=src[i]*env;
      }
      cache.gravel=buf;
     }
     stones=voice("gravel",t,false,1,true,"bandpass",.29);
     stones.filter.Q.value=.72;
    }
    set(stones.src.playbackRate,.42+roll*1.26,t);set(stones.filter.frequency,780+roll*1450,t);
    set(stones.gain.gain,(gravel?.175:.112)*Math.sqrt(roll),t);
   }else if(stones){stop(stones,t,.026);stones=null;}
   if(bike&&speed>3){
    if(!airRush)airRush=voice("road",t,false,.59,true,"lowpass",.8);
    const pressure=clamp((speed-3)/27,0,1),gust=1+.09*Math.sin(t*4.2)+.05*Math.sin(t*7.9);
    set(airRush.filter.frequency,195+pressure*430,t,.085);
    set(airRush.gain.gain,.09*pressure**1.24*gust,t,.081);
   }else if(airRush){stop(airRush,t,.024);airRush=null;}
   // Coasting also lights the brake lamps. Only audible tyre loading,
   // rear lock or lateral sliding should bring up the friction band.
   const lateral=Math.max(Math.abs(g.driftSlip||0),Math.abs(g.raceSlip||0));
   const lock=g.handbrake?clamp((speed-3)/12,0,.74):0;
   const braking=g.braking?clamp((decel-3.8*(1-.28*wet))*.14,0,.36):0;
   slip=clamp((lateral-.062)*3.7,0,1)*clamp((speed-2)/7,0,1);
   const friction=Math.max(slip,lock,braking*roll);
   if(friction>.012){
    if(!scrub)scrub=voice("road",t,false,1.16,true,"bandpass",.43);
    set(scrub.filter.Q,loose?1.1:3+13*friction*(1-.42*wet),t,.036);
    set(scrub.filter.frequency,(loose?285:710)+roll*230+friction*320+36*Math.sin(t*39),t,.029);
    set(scrub.gain.gain,(loose?.064:.204)*friction*(1-.34*wet),t,.033);
   }else if(scrub){stop(scrub,t,.019);scrub=null;}
  }
  // Soft low-frequency intake pressure under load. The recorded engine
  // supplies the main sound, including the valve train and cooling fan.
  let wave;
  function intake(v,t){
   if(!ctx.createPeriodicWave||!ctx.createOscillator)return;
   if(!wave)wave=ctx.createPeriodicWave(new Float32Array(9),new Float32Array([0,.72,.49,.34,.18,.11,.08,.04,.02]));
   const o=v.body=ctx.createOscillator(),gain=v.bodyGain=ctx.createGain();
   o.setPeriodicWave(wave);gain.gain.value=0;o.connect(gain);gain.connect(ctx.destination);
   o.onended=()=>{o.disconnect();gain.disconnect();};
   o.start(t);
  }
  function motor(id,kind,t,local){
   const p=motors[kind],v=voice(p[0],t,!local,p[2]/p[1],true,"lowpass",local?0:.17+nearby.length*.27);
   Object.assign(v,{id,kind,p,gear:0,rpm:p[2],cutUntil:t,reverse:false});
   if(local)intake(v,t);
   return v;
  }
  function drive(v,kph,throttle,amount,t,doppler=1){
   const [,rpm0,idle,shift,max,ratios,tone,pulses]=v.p;
   const reverse=kph<-.1,speed=Math.abs(kph),old=v.gear,oldDir=v.reverse;
   const up=shift*(throttle?1:.9);
   if(reverse)v.gear=0;
   else{
    while(v.gear<ratios.length-1&&speed>ratios[v.gear]*up/1000)v.gear++;
    while(v.gear>0&&speed<ratios[v.gear-1]*shift*.68/1000)v.gear--;
   }
   if(old!==v.gear||oldDir!==reverse)v.cutUntil=t+.105;
   v.reverse=reverse;
   const shifting=t<v.cutUntil,load=throttle&&!shifting;
   const coupled=1000*speed/(ratios[v.gear]*(reverse ? .94 : 1));
   const rumble=Math.sin(t*11)*.009+Math.sin(t*7.3)*.008;
   v.rpm=clamp(Math.max(idle*(load?1.53:1),coupled)*(1+rumble),idle*.96,max);
   const rev=v.rpm/max,rate=v.rpm/rpm0;
   set(v.src.playbackRate,clamp(rate*doppler,.48,6.9),t,v.fallen ? .19 : shifting ? .062 : load ? .075 : .11);
   set(v.filter.frequency,tone*(.68+rev*.42+(load ? .45 : 0))*(v.pan ? .75 : 1),t);
   set(v.gain.gain,amount*(shifting ? .54 : load ? 1 : .66+rev*.12),t);
   if(v.body){
    set(v.body.frequency,v.rpm*pulses/60,t,v.fallen ? .19 : .067);
    set(v.bodyGain.gain,amount*(load ? .105 : .029),t);
   }
  }
  // Read the same hinges, wheel extension and medic strides the renderer uses.
  // A restored incident or a jump in the animation seeds a new observation.
  let rescueTrack=null;
  function clearRescueEffects(){rescueTrack=null;}
  function rescueEffects(g,t){
   const a=g?.accident;
   if(!a?.victim||!E.medicalRescue){clearRescueEffects();return;}
   const clock=(a.arrivalElapsed||0)+(a.phase==="departure"?a.elapsed||0:0);
   const prev=rescueTrack?.incident===a?rescueTrack:null;
   // During the first-aid questions the crew can stand still indefinitely.
   if(prev&&clock===prev.clock)return;
   const s=E.medicalRescue(g);
   if(!s?.visible){clearRescueEffects();return;}
   const dt=prev?clock-prev.clock:0;
   if(!prev||dt<=0||dt>.5){
    rescueTrack={incident:a,clock,scene:s,nextWheel:t,nextStep:t};
    return;
   }
   const old=prev.scene;
   prev.scene=s;prev.clock=clock;
   const pan=p=>clamp(((p.y-g.y)*Math.cos(g.a)-(p.x-g.x)*Math.sin(g.a))*.105,-.64,.64);
   const bed=pan(s.bed);
   if(!s.plan.offScene){
    const rear=pan(s.tail);
    if(old.doors<=.03&&s.doors>.03)fx("latch",t,.26,.91,rear);
    if(old.doors<.96&&s.doors>=.96)fx("slide",t,.21,.84,rear);
    if(old.wheels<.98&&s.wheels>=.98)fx("clink",t,.2,1.08,bed);
    if(old.wheels>=.97&&s.wheels<.97)fx("slide",t,.22,.94,rear);
    if(old.wheels>.02&&s.wheels<=.02)fx("latch",t,.21,1.14,rear);
    if(old.doors>.04&&s.doors<=.04)fx("close",t,.29,.82,rear);
   }
   if(old.bed.z>=.8&&s.bed.z<.8)fx("lift",t,.16,.86,bed);
   if(old.bed.z>.27&&s.bed.z<=.27)fx("clink",t,.16,.81,bed);
   if(old.strapped<.65&&s.strapped>=.65)fx("latch",t,.2,1.3,bed);
   if(old.bed.z<=.45&&s.bed.z>.45)fx("lift",t,.16,1.08,bed);
   if(old.bed.z<.86&&s.bed.z>=.86)fx("clink",t,.19,.97,bed);
   // Match caster rattle to actual bed travel. Never replay missed strides.
   const speed=Math.hypot(s.bed.x-old.bed.x,s.bed.y-old.bed.y)/dt;
   if(s.showBed&&s.wheels>.92&&speed>.28&&t>=prev.nextWheel){
    const rate=clamp(.78+speed*.1,.83,1.24);
    fx("roll",t,Math.min(.18,.075+.032*speed),rate,bed);
    prev.nextWheel=t+.35/rate;
   }
   const stride=Math.floor((s.crew[0]?.gaitDistance||0)/.68);
   if(s.crew[0]?.walking&&t>=prev.nextStep&&stride>Math.floor((old.crew[0]?.gaitDistance||0)/.68)){
    const side=stride%2;
    fx("step",t,.145,side?.94:1.07,pan(s.crew[side]));
    prev.nextStep=t+.19;
   }
  }
  function scene(g,listener,t){
   const {x,y,a}=listener,co=Math.cos(a),si=Math.sin(a);
   if(t>=nextChurch){
    nextChurch=t+.22;
    if(parish&&Math.hypot(parish.x-x,parish.y-y)>245)parish=null;
    if(!parish)for(const c of churches){
     if(Math.abs(c.x-x)>195||Math.hypot(c.x-x,c.y-y)>195)continue;
     parish=c;
     if(t-c.last>36){
      stop(bell,t);
      bell=voice("bell",t,true,c.pitch,false);c.last=t;rings++;
     }
     break;
    }
   }
   if(bell){
    if(!parish){stop(bell,t);bell=null;}
    else if(t-parish.last>bell.src.buffer.duration/parish.pitch)bell=null;
    else{
     const dx=parish.x-x,dy=parish.y-y,d=Math.hypot(dx,dy);
     if(bell.pan)set(bell.pan.pan,(dy*co-dx*si)/(d+18),t);
     set(bell.gain.gain,(listener===g ? .111 : .141)*clamp((240-d)/173,.22,1),t,.019);
    }
   }
   if(t<nextTraffic)return;
   nextTraffic=t+.102;
   // Select two individually located passing vehicles. Retain a small
   // distance bias for current voices so overtaking doesn't retrigger them.
   let first=null,second=null;
   for(const n of g.traffic||[]){
    if(n.crashed||n.riderFall||n.kind==="cycle"||n.kind==="cyclist"||n.kind==="bicycle"||n.kind==="tram"||n.id==null)continue;
    const pt=E.npcPoint(n),dx=pt.x-x,dy=pt.y-y,d2=dx*dx+dy*dy;
    if(!(d2<58*58))continue;
    const resident=nearby[0]?.id===n.id||nearby[1]?.id===n.id;
    const score=d2*(resident ? .67 : 1)*(Math.abs(n.v)<.18?1.6:1);
    if(second&&score>=second.score)continue;
    const pick={n,dx,dy,d:Math.sqrt(d2),score};
    if(!first||score<first.score){second=first;first=pick;}else second=pick;
   }
   for(let i=nearby.length-1;i>=0;i--)if(nearby[i].id!==first?.n.id&&nearby[i].id!==second?.n.id){
    stop(nearby[i],t);nearby.splice(i,1);
   }
   for(const item of [first,second]){
    if(!item)continue;
    const {n,dx,dy,d}=item;
    let v=nearby.find(z=>z.id===n.id);
    if(!v){
     const p=Number.isInteger(n.trainingIndex)?E.vehicle(n.trainingIndex):n;
     v=motor(n.id,model(p),t,false);nearby.push(v);
    }
    const angle=E.npcHeading(n),den=d+1,s=n.v||0;
    const rate=((listener.v||0)*(co*dx+si*dy)-s*(Math.cos(angle)*dx+Math.sin(angle)*dy))/den;
    const mix=clamp((58-d)/30,0,1)/(1+d/11);
    if(v.pan)set(v.pan.pan,(dy*co-dx*si)/(d+1.7),t,.047);
    drive(v,s*3.6,!n.braking&&s>1,(listener===g ? .087 : .145)*mix,t,clamp(343/(343-rate),.82,1.24));
   }
  }
  function update(g,enabled,held,audible=false){
   if(retired)return;
   if(!enabled||!g||ctx.state==="closed"){stopDrive(audible&&!g?.accident);return;}
   const t=ctx.currentTime;
   const fallen=!!g.accident?.playerFall;
   if(t<nextUpdate&&fallen===!!own?.fallen)return;
   active=true;nextUpdate=t+.035;
   const onFoot=g.playerAvatar?.outside===true;
   if(onFoot||g.fuel<=0){
    if(own){stop(own,t);own=null;}
   }else{
    if(own?.id!==g.index){
     stop(own,t);own=motor(g.index,model(E.vehicle(g.index)),t,true);
    }
    let throttle=held===true;
    if(held?.size)for(const k of held.values()){
     if(k==="gas"||k==="reverse")throttle=true;
     else if(k==="brake"){throttle=false;break;}
    }
    // Once the clutch is out of the equation, neither the sliding
    // chassis nor a previously held accelerator can spin the engine up.
    // Use the recorded bike's idle and glide from the previous RPM.
    own.fallen=fallen;
    if(fallen){
     own.gear=0;own.cutUntil=t;own.reverse=false;
     drive(own,0,false,.093,t);
    }else drive(own,g.v*3.6,throttle,.132,t);
   }
   roadEffects(g,t);
   walkingSounds(g,t);
   scene(g,onFoot?g.playerAvatar:g,t);
  }
  function state(){return {active,stepCount,effectCount,lastEffect,model:own?.kind||null,sample:own?.p[0]||null,rpm:Math.round(own?.rpm||0),gear:own?.reverse?-1:own?own.gear+1:0,traffic:nearby.map(n=>n.id),slip,rings,church:!!bell,relayTicks,relayLit:!!relay};}
  function dispose(){silence();retired=true;sampleBank.clear();for(const key in cache)delete cache[key];}
  return {update,indicator,impact,cue,effects,neighborhood,silence,state,dispose};
 }
 // Packed mono clips are decoded once on first use and cached by family.
const clips={
  fiat:[14000, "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"],
  mg:[11000, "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"],
  mini:[10000, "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"],
  lorry:[14000, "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"],
  moto:[12000, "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"],
  bell:[10000, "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"]
 };
 return {create};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=TrenerkiDrivingAudio;
