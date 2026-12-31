import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 const p=await browser.newPage();
 await p.addScriptTag({path:fileURLToPath(new URL('../public/academy/driving-audio.js',import.meta.url))});
 const results=await p.evaluate(async()=>{
  const hz=24000,ctx=new OfflineAudioContext(2,6*hz,hz);
  const g={x:10,y:100,a:0,worldT:21,npcRecovery:[]};
  const mix=TrenerkiDrivingAudio.create({urbanSites:[],recoveryTruckPose:s=>s.plan},ctx);
  const s={elapsed:3.83,plan:{x:13,y:106,a:0}};
  const events=[],counts={};
  const run=(k,enabled=true)=>{
   const n=mix.state().effectCount;
   mix.effects(g,enabled);
   if(mix.state().effectCount>n)events.push([k,mix.state().lastEffect]);
   counts[k]=mix.state().effectCount;
  };
  g.accident={recovery:s};
  run('seed');
  for(const [k,elapsed] of [['stop',4.1],['ramp',4.5],['before',5.12],['hook',5.75],['pull',6.12],['block',6.12],['away',6.3]]){
   if(k==='away')s.plan.y=190;
   s.elapsed=elapsed;
   run(k);
  }
  g.accident=null;g.npcRecovery=[s];s.elapsed=13.9;s.plan.y=106;
  run('restore');s.elapsed=14.35;run('belt');
  run('off',false);s.elapsed=14.99;run('mute',false);run('resume');
  s.unload=.15;run('dock');s.unload=.6;run('unlatch');s.unload=1.18;run('release');
  run('reset',false);g.npcRecovery=[];
  const timeline=[
   [.6,()=>{g.scrape={id:1,at:21,last:21,kind:'scrape',angle:-Math.PI/2,slide:5,normal:.5};run('left');}],
   [.9,()=>run('same')],
   [1.2,()=>{g.worldT+=.2;run('ended');}],
   [1.55,()=>{g.worldT=22;Object.assign(g.scrape,{at:22,last:22,angle:Math.PI/2});run('right');}],
   [2.10,()=>{g.worldT=23;Object.assign(g.scrape,{at:23,last:23,kind:'touch'});run('tap');}],
   [2.62,()=>{g.worldT=24;Object.assign(g.scrape,{at:24,last:24,kind:'scrape'});run('muted',false);}],
   [3.10,()=>{g.scrape=null;g.npcRecovery=[s];s.unload=1.5;run('seed2');}],
   [3.20,()=>{s.unload=1.6;run('winch');}],
   [3.69,()=>run('still')],
   [4.1,()=>{s.unload=2;run('working');}],
   [4.2,()=>run('mutewinch',false)],
   [4.42,()=>{s.unload=0;s.elapsed=5.98;run('coupling');}],
   [4.54,()=>{s.elapsed=6.1;run('drum');}],
   [5.12,()=>{s.elapsed=3.1;run('startSlowFrame');}],
   [5.24,()=>{s.elapsed=5.12;run('pumpAfterStall');}],
   [5.76,()=>{s.waiting=true;s.elapsed=5.21;run('waiting');}],
  ];
  const jobs=timeline.map(([t,act])=>ctx.suspend(t).then(()=>{act();return ctx.resume();}));
  const rendered=await ctx.startRendering();await Promise.all(jobs);
  function rms(start,end,channel=1){const a=rendered.getChannelData(channel);let q=0;for(let i=Math.round(start*hz);i<end*hz;i++)q+=a[i]**2;return Math.sqrt(q/((end-start)*hz));}
  return {counts,events,left:rms(.62,.78,0),right:rms(.62,.78),right2:rms(1.58,1.7),tap:rms(2.11,2.2),muted:rms(2.64,3),winch:rms(3.25,3.55),blocked:rms(3.83,4),off:rms(4.3,4.4),drum:rms(4.61,4.85),pump:rms(5.31,5.61)};
 });
 console.log(results);
 const {counts:c,events,left,right,right2,tap,muted,winch,blocked,off}=results;
 assert.equal(c.seed,0);assert.equal(c.pull,c.block);assert.equal(c.block,c.restore);assert.equal(c.belt,c.resume);
 assert.equal(c.same,c.left);assert.equal(c.left,c.ended);
 const played=Object.fromEntries(events);
 assert.equal(played.pumpAfterStall,'pump');assert.ok(results.pump>.004);
 assert.equal(c.startSlowFrame+1,c.pumpAfterStall);assert.equal(c.pumpAfterStall,c.waiting);
 assert.equal(played.hook,'clink');assert.equal(played.pull,'latch');assert.equal(played.belt,'ratchet');
 assert.equal(played.drum,'winch');assert.ok(results.drum>.004);assert.equal(played.release,'clink');assert.equal(played.winch,'winch');assert.equal(played.left,'graze');assert.equal(played.tap,'knock');
 assert.ok(left>right*2&&left>.004&&right2>.004&&tap>.002&&winch>.004);
 assert.ok(muted===0&&blocked===0&&off===0);
}finally{await browser.close();}
