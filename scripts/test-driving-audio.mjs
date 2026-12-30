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
 // Sample the actual stationary world clock, including automatic cancellation.
 const parked=E.fresh(),frames=[];
 E.signal(parked,-1);
 for(let i=0;i<=103;i++){
  frames.push({at:.1+i*.05,side:parked.signal,lit:E.blink(parked)});
  E.advanceWorld(parked,.05);
 }
 assert.equal(parked.signal,0);
 const edges=frames.filter((f,i)=>f.lit!==!!frames[i-1]?.lit);
 assert.equal(edges.length,14,'seven complete flashes including the final partial one');
 const relay=await page.evaluate(async frames=>{
  const rate=48000,ctx=new OfflineAudioContext(1,rate*8,rate);
  const g={index:0,x:0,y:0,a:0,v:0,fuel:20,signal:0,traffic:[]};
  const E={vehicle:()=>({type:'motorcar'}),blink:g=>g.lit};
  const mix=TrenerkiDrivingAudio.create(E,ctx),events=[],tasks=[];
  const mark=(at,fn)=>tasks.push(ctx.suspend(at).then(()=>{
   const n=mix.state().relayTicks;
   fn();
   if(mix.state().relayTicks!==n)events.push({at,lit:g.lit,n:mix.state().relayTicks,sample:Math.round(ctx.currentTime*rate)});
   return ctx.resume();
  }));
  for(const {at,side,lit} of frames)mark(at,()=>{
   g.signal=side;g.lit=lit;
   mix.indicator(g,true); // input and frame on the same lamp transition
   mix.update(g,false,null);mix.indicator(g,true);
  });
  mark(5.4,()=>{g.signal=1;g.lit=true;g.playerAvatar={outside:true};mix.indicator(g,true);});
  mark(5.8,()=>{g.lit=false;mix.indicator(g,true);});
  mark(6.2,()=>{g.playerAvatar=null;g.lit=true;mix.indicator(g,false);});
  mark(6.6,()=>{g.lit=false;mix.indicator(g,false);});
  mark(7,()=>{g.v=12;g.lit=true;mix.update(g,true,true);mix.indicator(g,true);});
  mark(7.3,()=>{g.signal=0;g.lit=false;mix.indicator(g,true);});
  mark(7.305,()=>mix.silence());
  mark(7.6,()=>{mix.dispose();g.signal=1;g.lit=true;mix.indicator(g,true);});
  const out=(await ctx.startRendering()).getChannelData(0);
  await Promise.all(tasks);
  for(const e of events){
   let max=0,power=0,jitter=0;
   for(let i=e.sample;i<e.sample+960;i++){
    power+=out[i]**2;jitter+=(out[i]-out[i-1])**2;max=Math.max(max,Math.abs(out[i]));
   }
   e.rms=Math.sqrt(power/960);e.brightness=jitter/power;e.peak=max;
  }
  return {events,clean:out.slice(rate*5.25,rate*6.9).every(x=>x===0)&&out.slice(rate*7.5).every(x=>x===0)};
 },frames);
 assert.deepEqual(relay.events.map(e=>e.at),[...edges.map(e=>e.at),7,7.3]);
 assert.ok(relay.clean,'no ticking while on foot, muted, or disposed');
 const [pull,release]=relay.events;
 assert.ok(pull.brightness>release.brightness&&pull.peak>release.peak&&pull.rms>release.rms);
 for(const [i,edge] of edges.entries()){
  const e=relay.events[i];
  assert.equal(e.n,i+1);assert.equal(e.lit,edge.lit);
  assert.ok(e.rms>.001&&e.rms<.012&&e.peak<.04,'soft, audible relay contact');
 }
 // One source must span the impact, the fall and the first-aid screen.
 // Rendering the actual graph catches a still-live source with zero gain.
 const bikes=vehicles.filter(v=>['motorcycle','moped'].includes(v.type));
 assert.ok(bikes.length>0);
 const runs=await page.evaluate(async bikes=>{
  const runs=[];
  for(const bike of bikes){
   const sampleRate=24000,ctx=new OfflineAudioContext(1,sampleRate*5,sampleRate);
   const mix=TrenerkiDrivingAudio.create({vehicle:()=>bike,urbanSites:[]},ctx);
   const g={x:0,y:0,a:0,index:0,v:11,fuel:3,traffic:[],driftSlip:.25};
   const tasks=[],sources=[],create=ctx.createBufferSource.bind(ctx);
   ctx.createBufferSource=()=>{const s=create();sources.push(s);return s;};
   const mark=(t,run)=>tasks.push(ctx.suspend(t).then(()=>{run();return ctx.resume();}));
   const drive=()=>mix.update(g,true,true,true);
   drive();const src=sources[0],high=mix.state().rpm;
   let idle,rate,slip,off;
   mark(.6,()=>{g.accident={playerFall:{},phase:'quiz'};drive();});
   mark(.92,()=>{g.v=0;drive();});
   mark(2,()=>{drive();idle=mix.state().rpm;slip=mix.state().slip;rate=src.playbackRate.value;});
   mark(3,()=>{g.accident.phase='departure';drive();});
   mark(3.6,()=>{mix.update(g,false,false,false);off=mix.state().active;});
   mark(4,()=>{g.fuel=0;drive();});
   mark(4.64,()=>mix.dispose());
   const audio=await ctx.startRendering();await Promise.all(tasks);
   const data=audio.getChannelData(0);
   const rms=(start,end)=>{let v=0;for(let i=start;i<end;i++)v+=data[i]*data[i];return Math.sqrt(v/(end-start));};
   let minimum=1;
   for(let i=sampleRate*.4;i<sampleRate*3.5;i+=2400)minimum=Math.min(minimum,rms(i,i+2400));
   runs.push({model:bike.model||bike.type,high,idle,rate,slip,minimum,off,muted:rms(Math.round(sampleRate*3.78),data.length),loops:sources.filter(s=>s.buffer===src.buffer).length});
  }
  return runs;
 },bikes);
 for(const r of runs){
  assert.equal(r.loops,1,r.model+' engine restarted after a fall');
  assert.ok(r.minimum>.0001&&r.minimum<.08,r.model+' continuous idle');
  assert.ok(r.idle>1000&&r.idle<1620&&r.high>r.idle,r.model+' idle rpm after releasing the clutch');
  assert.ok(Math.abs(r.rate-r.idle/1380)<.055,r.model+' playback speed follows RPM');
  assert.equal(r.slip,0);assert.equal(r.off,false);assert.ok(r.muted<.00001);
 }
 console.log('PASS',runs.length,'two-wheelers keep their engine through a fall, slow to idle, mute on demand or empty fuel');
 assert.deepEqual(errors,[]);
 console.log('PASS actual lamp timing, manual and automatic cancellation, distinct pull/release, stopped and moving, mute and on foot',pull.rms,release.rms);
}finally{await browser.close();}
