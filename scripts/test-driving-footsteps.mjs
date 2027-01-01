import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import engine from '../public/academy/driving-world-engine.js';
import player from '../public/academy/driving-player.js';
import audio from '../public/academy/driving-audio.js';
const E=engine({population:false});
// Evaluate the same audio helper with real geometry and the lightweight test double.
{
 const source=readFileSync(new URL("../public/academy/driving-audio.js",import.meta.url),"utf8");
 const sample=new Function("E",source.slice(source.indexOf("  function footSurface("),source.indexOf("  function walkingSounds("))+";return footSurface;");
 const foot=sample(E),dry={},wet={weather:{wet:.8}};
 const rd=E.roads.find(r=>r.tag?.surface==="gravel"&&r.len>50);
 assert.equal(foot(dry,E.lane(rd,1,rd.len*.5),1),"grit");
 const paved=E.lane(E.roads[3362],1,430);
 assert.equal(foot(dry,paved,1),"step");assert.equal(foot(wet,paved,-1),"splash");
 const r=E.roads.find(r=>{const f=E.roadsideProfile(r);return f?.sidewalk&&f.walkOffset-r.width*.5>5&&E.roadsideClearRanges(r,f.walkOffset,f.walkWidth,f.start,f.end).some(s=>s.end-s.start>10)});
 const f=E.roadsideProfile(r),s=E.roadsideClearRanges(r,f.walkOffset,f.walkWidth,f.start,f.end).find(s=>s.end-s.start>10);
 const pavement=E.lane(r,1,(s.start+s.end)/2,f.walkOffset);
 assert.equal(foot(dry,pavement,1),"step");assert.equal(foot(wet,pavement,-1),"splash");
 const trail=E.footpaths.find(p=>p.kind==="trail").segments[0];
 assert.equal(foot(dry,E.lane(trail,1,trail.len*.5,0),1),"grit");
 assert.equal(sample({})(dry,paved,1),"turf");
 assert.equal(sample({locate:()=>({r:{width:6},dist:1})})(wet,paved,-1),"splash");
 console.log("PASS heel-strike audio for paved, wet, gravel, setback pavement, forest trail and stub");
}
// Trigger the actual decoder and capture its Web Audio buffer events.
const events=[],buffers=[],node=()=>({connect(){},disconnect(){}});
const ctx={state:'running',currentTime:0,createGain:()=>({...node(),gain:{}}),
 createBiquadFilter:node,createStereoPanner:()=>({...node(),pan:{}}),
 createBuffer(c,size,rate){
  const data=new Float32Array(size);const buf={data,rate,getChannelData:()=>data};buffers.push(buf);return buf;
 },
 createBufferSource(){return {...node(),playbackRate:{},start(t){events.push({t,buf:this.buffer,rate:this.playbackRate.value});this.onended?.();}};}
};
const motion=player.create({SIZE:500,landAt:()=>'',pedestrianClearance:()=>10,pedestrianSceneBodies:()=>[]});
const p={version:1,outside:true,id:'player-avatar',x:104,y:100,a:0,walkDistance:0,stepPhase:.53,parked:{index:0,x:100,y:100,a:0}};
const g={...p.parked,traffic:[],v:0,playerAvatar:p,weather:{wet:0}};
const html=readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8');
const {visualCitizen,citizenProfile}=new Function('E',html.slice(html.indexOf(' function citizenHash('),html.indexOf(' function uniqueCitizens('))+';return {visualCitizen,citizenProfile}')(E);
let surface='step';
const sound=audio.create({locate:()=>surface==='turf'?null:{dist:0,r:{width:8,tag:{surface:surface==='grit'?'gravel':'asphalt'}}}},ctx);
sound.update(g,true);
let walk,run;
for(const [key,sprint] of [['step',false],['step',true],['turf',false],['grit',false],['splash',false],['turf',true],['grit',true],['splash',true]]){
 surface=key;g.weather.wet=key==='splash'?1:0;
 const before=sound.state().stepCount,start=events.length;
 for(let k=0;k<240;k++){
  const prev=Math.floor(p.stepPhase),count=sound.state().stepCount;
  motion.step(g,{forward:true,run:sprint},.025);ctx.currentTime+=.025;
  const body=visualCitizen(motion.pose(g),ctx.currentTime);
  sound.update(g,true);
  const phase=body.gaitPhase+(citizenProfile(body).n%1000)/1000;
  assert.ok(Math.abs(phase*2-p.stepPhase)<1e-8);
  assert.equal(sound.state().stepCount-count,Math.floor(p.stepPhase)-prev);
 }
 const steps=sound.state().stepCount-before;
 assert.ok(sprint?steps>=17&&steps<=19:steps>=11&&steps<=13,steps);
 assert.equal(sound.state().lastEffect,key);
 const samples=events.slice(start).map(a=>a.buf);
 if(!sprint||key==='step'){
  assert.equal(new Set(samples).size,5);
  assert.ok(samples.slice(1).every((b,i)=>b!==samples[i]));
  if(key==='step'){if(sprint)run=samples;else walk=samples;}
 }
 const n=events.length;
 for(let i=0;i<32;i++){motion.step(g,{brake:true},.025);ctx.currentTime+=.025;sound.update(g,true);}
 assert.equal(events.length,n);
}
assert.ok(!walk.some(a=>run.includes(a)));
assert.equal(buffers.length,25);
for(const b of buffers){
 assert.ok(b.data.length/b.rate>.19&&b.data.length/b.rate<.34);
 assert.ok(b.data.every(x=>Number.isFinite(x)&&Math.abs(x)<.998));
 assert.ok(b.data.some(x=>Math.abs(x)>.2));
}
console.log('PASS 25 cached shoe samples, walk/run cadence, sole phase, material, silent stops');
