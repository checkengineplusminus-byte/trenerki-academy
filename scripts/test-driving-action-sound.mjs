// Render mechanical effects and footsteps with a real Web Audio graph.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 const p=await b.newPage();
 await p.addScriptTag({path:fileURLToPath(new URL('../public/academy/driving-audio.js',import.meta.url))});
 const result=await p.evaluate(async()=>{
  const hz=24000,ctx=new OfflineAudioContext(2,hz*7,hz),calls=[];
  const person={outside:true,walking:true,x:0,y:0,a:0,v:1.5,walkDistance:0};
  const g={playerAvatar:person,fuel:0,x:0,y:0,v:0,index:0,weather:{wet:0},traffic:[]};
  let terrain='asphalt';
  const E={urbanSites:[],vehicle:i=>[{model:'126p',type:'car'},{type:'motorcycle'},{type:'bus'}][i],
   locate:()=>terrain==='grass'?null:{r:{width:8,tag:{surface:terrain}},dist:1}};
  const mixer=TrenerkiDrivingAudio.create(E,ctx);
  function tick(){mixer.update(g,true,false);}
  function walk(d,s){person.walkDistance+=d;terrain=s;tick();}
  const timeline=[
   [.025,tick],[.2,()=>walk(.6,'asphalt')],[.6,()=>walk(.62,'grass')],[1,()=>walk(.58,'gravel')],
   [1.4,()=>{g.weather.wet=.8;walk(.55,'asphalt');}],
   [1.82,()=>{person.walking=false;tick();mixer.cue('horn',g);}],
   [2.1,()=>{g.playerAvatar=null;mixer.cue('seat',g);}],
   [2.9,()=>{mixer.cue('horn',g);mixer.cue('horn',g);}],
   [3.55,()=>{g.index=1;mixer.cue('horn',g);}],
   [4.2,()=>{g.index=2;mixer.cue('horn',g);}],
   [4.85,()=>mixer.cue('brake',g)],[5.15,()=>mixer.cue('release',g)],
   [5.52,()=>mixer.cue('check',g)],
   [6,()=>mixer.cue('seat',g)],[6.06,()=>mixer.silence()]
  ];
  const tasks=timeline.map(([at,fn])=>ctx.suspend(at).then(()=>{
   fn();const s=mixer.state();calls.push([s.lastEffect,s.effectCount]);return ctx.resume();
  }));
  const rendered=await ctx.startRendering();await Promise.all(tasks);
  const rms=(a,b,c=0)=>{let e=0;const x=rendered.getChannelData(c);for(let i=Math.round(a*hz);i<b*hz;i++)e+=x[i]*x[i];return Math.sqrt(e/((b-a)*hz));};
  const starts=[.2,.6,1,1.4,2.1,2.39,2.9,3.55,4.2,4.85,5.15,5.52];
  let peak=0;for(let c=0;c<2;c++)for(const x of rendered.getChannelData(c))peak=Math.max(peak,Math.abs(x));
  return {calls,peak,levels:starts.map(t=>rms(t,t+.115)),quiet:rms(1.81,2.09),muted:rms(6.13,6.99),alternating:rms(.2,.35,1)>rms(.2,.35)&&rms(.6,.75)>rms(.6,.75,1)};
 });
 assert.deepEqual(result.calls.slice(1,5).map(r=>r[0]),['step','turf','grit','splash']);
 assert.equal(result.calls[5][1],4,'no horn or steps when standing outside');
 assert.equal(result.calls[7][1],7,'one horn per press, two door contacts');
 assert.deepEqual(result.calls.slice(7,10).map(r=>r[0]),['horn','bike','truck']);
 assert.ok(result.alternating&&result.peak<.58&&result.peak>.045);
 assert.ok(result.levels.every(x=>x>.001&&x<.13),JSON.stringify(result.levels));
 assert.equal(result.muted,0);assert.equal(result.quiet,0);
 console.log('PASS ground contact, stereo steps, car doors, horns, handbrake and scheduled sound cancellation',result.peak);
}finally{await b.close();}
