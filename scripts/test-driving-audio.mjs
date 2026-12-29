// Audio QA without speakers, network, account or new permissions.
// Renders the real graph in Chromium at precisely scheduled control changes.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';
import {fileURLToPath} from 'node:url';
const E=worldEngine({population:false});
const vehicles=E.R.vehicles.map(({type,model})=>({type,model}));
const urbanSites=E.urbanSites.filter(s=>s.kind==='church');
assert.equal(urbanSites.length,10);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addScriptTag({path:fileURLToPath(new URL('../public/academy/driving-audio.js',import.meta.url))});
 const result=await page.evaluate(async({vehicles,urbanSites})=>{
  const game={vehicle:i=>vehicles[i],urbanSites,npcPoint:n=>n,npcHeading:n=>n.a};
  const index=m=>vehicles.findIndex(v=>v.model===m),rate=48000;
  const fresh=()=>({index:index('126p'),v:0,x:0,y:0,a:0,traffic:[],fuel:20});
  const g=fresh(),held=new Map(),ctx=new OfflineAudioContext(2,rate*17,rate);
  const mixer=TrenerkiDrivingAudio.create(game,ctx),history=[];
  const tower=urbanSites[0].buildings.find(b=>b.shape==='spire');
  const p={outside:true,x:0,y:0,a:0,v:0},n={id:'pass',model:'125p',v:9,x:0,y:-3,a:0};
  const moments=[
   [.2,()=>{}],
   [1.2,()=>{held.set(1,'gas');g.v=5;}],
   [2.2,()=>{g.v=7;}],
   [2.5,()=>{}],
   [3.2,()=>{g.v=13;}],
   [3.45,()=>{}],
   [4.2,()=>{g.driftSlip=.39;}],
   [5,()=>{g.playerAvatar=p;held.clear();}],
   [5.4,()=>{g.traffic=[n,{...n,id:'park',v:0,crashed:true},{...n,id:'bike',kind:'cycle'},{...n,id:'far',x:120}];}],
   [6.35,()=>{n.y=3;}],
   [7.15,()=>{g.traffic=[];}],
   [7.5,()=>{p.x=tower.x;p.y=tower.y;}],
   [8.4,()=>{}],
   [10.2,()=>{p.y+=320;}],
   [10.55,()=>{p.y-=320;}],
   [11.1,()=>{g.playerAvatar=null;g.driftSlip=0;g.index=index('junak');g.v=10;}],
   [12,()=>{g.index=index('star');g.v=4;}],
   [13,()=>{g.index=6;g.v=-4;held.set(1,'reverse');}],
   [14,()=>{g.fuel=0;g.v=0;}],
   [14.7,()=>{g.fuel=7;g.index=index('126p');}],
   [15.5,()=>{},false],
   [16.1,()=>{mixer.dispose();}]
  ];
  const tasks=moments.map(([t,change,enabled=true])=>ctx.suspend(t).then(()=>{
   change();mixer.update(g,enabled,held);history.push(mixer.state());return ctx.resume();
  }));
  const audio=await ctx.startRendering();
  await Promise.all(tasks);
  const channel=ch=>audio.getChannelData(ch);
  function rms(t,end,ch=0){
   const x=channel(ch);let e=0;
   for(let i=Math.round(t*rate);i<end*rate;i++)e+=x[i]*x[i];
   return Math.sqrt(e/((end-t)*rate));
  }
  let peak=0;
  for(let ch=0;ch<2;ch++)for(const x of channel(ch))peak=Math.max(peak,Math.abs(x));
  // Test every playable model and a set of direction, gain and mute changes.
  const ctx2=new OfflineAudioContext(2,3*rate,rate),mix2=TrenerkiDrivingAudio.create(game,ctx2);
  const fleet=fresh(),types=new Set(),clips=new Set(),marks=[];
  for(let k=0;k<64;k++){
   const i=k%vehicles.length;
   marks.push(ctx2.suspend(.045*k+.005).then(()=>{
    Object.assign(fleet,{index:i,v:(i%7===0?-1:1)*(i%19),driftSlip:i%3===0?.2:0});
    mix2.update(fleet,true,k%2===0);
    const s=mix2.state();types.add(s.model);clips.add(s.sample);return ctx2.resume();
   }));
  }
  const audio2=await ctx2.startRendering();await Promise.all(marks);
  return {history,peak,pre:rms(0,.18),idle:rms(.55,1.18),acceleration:rms(1.5,2.15),drift:rms(4.5,4.95),foot:rms(5.17,5.38),left:[rms(5.8,6.25),rms(5.8,6.25,1)],right:[rms(6.7,7.1),rms(6.7,7.1,1)],bell:rms(7.6,8.35),quiet:rms(10.8,11.06),bike:rms(11.4,11.9),diesel:rms(12.4,12.9),reverse:rms(13.4,13.95),empty:rms(14.2,14.62),restored:rms(15.1,15.4),muted:rms(15.65,16.95),types:[...types],clips:[...clips],finite:audio2.getChannelData(0).every(x=>Number.isFinite(x)&&Math.abs(x)<1)};
 },{vehicles,urbanSites});
 const {history:s,...report}=result;
 console.log('Audio RMS and model coverage',report);
 assert.deepEqual(errors,[]);
 assert.equal(s[0].sample,'fiat');assert.equal(s[0].gear,1);
 assert.ok(s[1].rpm>s[0].rpm*2);assert.ok(s[2].rpm<s[1].rpm&&s[2].gear===2);
 assert.ok(s[6].slip>.5);assert.equal(s[7].model,null);assert.equal(s[7].slip,0);
 assert.deepEqual(s[8].traffic,['pass']);
 assert.equal(s[11].rings,1);assert.equal(s[14].rings,1);
 assert.equal(s[15].sample,'moto');assert.equal(s[16].sample,'lorry');assert.equal(s[17].gear,-1);
 assert.equal(s.at(-1).active,false);
 for(const k of ['pre','foot','quiet','muted','empty'])assert.ok(result[k]<1e-6,k+' must be silent');
 for(const k of ['idle','acceleration','drift','bell','diesel','bike','reverse','restored'])assert.ok(result[k]>.001&&result[k]<.07,k+' audible but restrained');
 assert.ok(result.acceleration>result.idle);
 assert.ok(result.left[0]>result.left[1]*1.5&&result.right[1]>result.right[0]*1.5);
 assert.ok(result.finite&&result.peak<.6);
 assert.equal(result.clips.length,5);assert.ok(result.types.length>=12);
 console.log('PASS',vehicles.length,'vehicles, 64 changes, six clips, stereo traffic, bell hysteresis, gears, drift, exit, fuel and mute');
}finally{await browser.close();}
