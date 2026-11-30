import assert from "node:assert/strict";
import fs from "node:fs";
const html=fs.readFileSync(new URL("../public/academy/driving-poland.html",import.meta.url),"utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];

const start=script.indexOf("\n(function browser"),pure=script.slice(0,start);
const {R,G}=new Function(pure+"\nreturn {R:rules(),G:graph()};")();
const B=R.vehicles.find(v=>v.cat==="B"),AM=R.vehicles[0],C=R.vehicles.find(v=>v.cat==="C");
assert.equal(R.speedLimit({highway:"motorway"},B),140);
assert.equal(R.speedLimit({highway:"motorway"},C),80);
assert.equal(R.speedLimit({highway:"motorway_link"},B),null);
assert.ok(R.access({highway:"motorway"},AM)?.code);
assert.ok(R.access({highway:"residential",hgv:"no"},C)?.code);
assert.equal(R.speedLimit({highway:"residential",training_zone:"urban"},B),50);
assert.equal(G.training().edges.length,22);
const points={score:100,events:[]};for(let i=0;i<30;i++)R.assess(points,76,50,.025);
assert.equal(points.score,85);assert.ok(points.events[0].msg.includes("26 km/h"));
const ctx=new Proxy({},{get:(obj,k)=>obj[k]??(()=>{}),set:(obj,k,v)=>(obj[k]=v,true)});
function elem(id){return {id,value:"0",hidden:false,dataset:{},style:{},children:[],classList:{toggle(){}},append(o){this.children.push(o)},replaceChildren(...o){this.children=o},addEventListener(){},blur(){},getContext(){return ctx},width:760,height:540};}
const elements=new Map();
const doc={getElementById(id){if(!elements.has(id))elements.set(id,elem(id));return elements.get(id)},createElement(){return elem("")},querySelectorAll(){return []},addEventListener(){}};
for(const id of ["map-api","lat","lon"])doc.getElementById(id).value="";
const calls=[];const lat=52,lon=19;
function fixture(){const nodes=Array.from({length:7},(_,i)=>({type:"node",id:i+1,lat:lat+i*200/111320,lon,tags:{}}));const ways=Array.from({length:6},(_,i)=>({type:"way",id:i+100,osm_way_id:1000,nodes:[i+1,i+2],tags:{name:"Synthetic test street",highway:"residential",maxspeed:"50"}}));return {elements:[...nodes,...ways]};}
const fakeFetch=async(url)=>{calls.push(url.pathname);return {ok:true,json:async()=>url.pathname.endsWith("/search")?[{display_name:"TEST ONLY",lat,lon}]:fixture()};};
class FakeURL{constructor(path,base){this.protocol="https:";this.pathname=path.startsWith("/")?path:base.pathname+path;this.searchParams={set(){}}}}
const source=pure+"\nreturn "+script.slice(start+1).replace("reset();requestAnimationFrame(frame);","reset();return {get:()=>({state,net,stream,loaded,origin}),maybeStream,nextRoad,reset};");
const app=new Function("document","window","location","fetch","matchMedia","requestAnimationFrame","URL","AbortSignal",source)(doc,{addEventListener(){}},{href:"https://example.invalid/academy/driving-poland.html"},fakeFetch,()=>({matches:true}),()=>{},FakeURL,{timeout:()=>undefined});
doc.getElementById("query").value="Test, street";await doc.getElementById("search").onclick();assert.equal(doc.getElementById("found").hidden,false,doc.getElementById("status").textContent);
await doc.getElementById("load-found").onclick();assert.ok(app.get().stream,doc.getElementById("status").textContent);assert.equal(app.get().state.e.t.name,"Synthetic test street");
const state=app.get().state;state.score=85;state.dist=400;state.e=app.get().net.edges.find(e=>e.a.id===3&&e.b.id===4);state.d=25;state.v=20;
await app.maybeStream();assert.equal(app.get().state.score,85);assert.equal(app.get().state.dist,400);assert.equal(app.get().state.v,20);assert.equal(app.get().state.e.a.id,3);assert.equal(app.get().state.d,25);assert.ok(calls.filter(x=>x.endsWith("/roads")).length>=2);
console.log("PASS: category rules, speeding, search selection, and map continuation without reset.");
