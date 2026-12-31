// Render the tyre and airflow layers without an engine, speakers or network.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {fileURLToPath} from "node:url";

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 const page=await browser.newPage();
 await page.addScriptTag({path:fileURLToPath(new URL("../public/academy/driving-audio.js",import.meta.url))});
 const samples=await page.evaluate(async()=>{
  const hz=24000,ctx=new OfflineAudioContext(1,16*hz,hz);
  const g={index:0,x:0,y:0,t:0,v:0,fuel:0,traffic:[],a:0};
  const E={
   vehicle:i=>({model:i?"junak":"126p",type:i?"motorcycle":"motorcar"}),
   drivableLocation:p=>({r:{tag:{surface:p.testSurface}}}),
   blink:()=>false
  };
  const mix=TrenerkiDrivingAudio.create(E,ctx),tasks=[],times=[];
  function mark(time,id,data,enabled=true){
   times.push([time,id]);
   tasks.push(ctx.suspend(time).then(()=>{
    Object.assign(g,{t:time,testSurface:"asphalt"},data);
    mix.update(g,enabled,new Map());
    return ctx.resume();
   }));
  }
  mark(.01,"idle",{});
  mark(1,"slow",{v:3});
  mark(2,"fast",{v:20});
  mark(3,"rain",{weather:{wet:1}});
  mark(4,"gravel",{weather:{wet:0},testSurface:"gravel"});
  mark(5,"off",{off:true});
  mark(6,"rail",{off:false,suspension:{railKick:.027}});
  mark(7,"coast",{suspension:{},braking:true});
  mark(8,"handbrake",{handbrake:true});
  mark(9,"slide",{handbrake:false,driftSlip:.45});
  mark(10,"bike",{driftSlip:0,index:1});
  mark(11,"fall",{accident:{playerFall:{}}});
  mark(12,"reverse",{accident:null,v:-12});
  mark(13,"foot",{playerAvatar:{outside:true,x:0,y:0,a:0,v:0}});
  mark(14,"return",{playerAvatar:null,v:20});
  mark(15,"mute",{},false);
  const rendered=await ctx.startRendering();await Promise.all(tasks);
  const channel=rendered.getChannelData(0),report={};
  for(const [time,id] of times){
   const frames=channel.subarray(Math.round(hz*(time+.5)),Math.round(hz*(time+.95)));
   let sum=0,peak=0,low=0,high=0;
   for(const s of frames){
    sum+=s*s;peak=Math.max(peak,Math.abs(s));
    // Check that some energy survives the loss of bass on small speakers.
    low+=(s-low)*(1-Math.exp(-2*Math.PI*350/hz));high+=(s-low)**2;
   }
   report[id]={rms:Math.sqrt(sum/frames.length),peak,treble:Math.sqrt(high/frames.length)};
  }
  return report;
 });
 for(const [id,{rms,peak,treble}] of Object.entries(samples)){
  if(["idle","foot","fall","mute"].includes(id))assert.ok(peak<1e-6,id+" leaked tyre sound");
  else assert.ok(rms>.0004&&rms<.07&&peak<.2&&treble>.0004,id+" "+JSON.stringify(samples[id]));
 }
 assert.ok(samples.fast.rms>samples.slow.rms*2);
 for(const id of ["rain","gravel","rail","slide","handbrake","bike"])
  assert.ok(samples[id].rms>samples.fast.rms*1.1,id+" indistinguishable from smooth asphalt");
 assert.ok(samples.coast.rms<samples.handbrake.rms*.85,"coasting should not sound like rear lock");
 console.log("PASS tyre noise, gravel, water, helmet airflow, sliding, brake, fall and mute",Object.keys(samples).length);
}finally{await browser.close();}
