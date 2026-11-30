import assert from "node:assert/strict";
import fs from "node:fs";
const html=fs.readFileSync(new URL("../public/academy/driving-poland.html",import.meta.url),"utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];

const start=script.indexOf("\n(function browser"),pure=script.slice(0,start);
const {R,G,F}=new Function(pure+"\nreturn {R:rules(),G:graph(),F:journey()};")();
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
const fakeFetch=async(url)=>{
 const p=typeof url==="string"?url:url.pathname;calls.push(p);
 if(p.endsWith("/manifest.json"))return {ok:true,json:async()=>({version:1,packs:[{id:"krakow",name:"Kraków",lat,lon,streets:[{name:"Łąkowa",norm:"lakowa",lat,lon}],tiles:[{lat,lon,path:"krakow/1-1.json"}]}]})};
 if(p.endsWith("/krakow/1-1.json"))return {ok:true,json:async()=>fixture()};
 return {ok:true,json:async()=>p.endsWith("/search")?[{display_name:"Kraków",lat,lon}]:fixture()};
};
class FakeURL{constructor(path,base){this.protocol="https:";this.pathname=path.startsWith("/")?path:base.pathname+path;this.searchParams={set(){}}}}
const source=pure+"\nreturn "+script.slice(start+1).replace(" requestAnimationFrame(frame);\n})();"," return {get:()=>({state,net,stream,loaded,origin,activePack,bank}),maybeStream,nextRoad,reset,nearStation,tick,render,staticSearch,staticRoads,showPacks,cityMatches,saveAccount,restoreAccount};\n})();");
const app=new Function("document","window","location","fetch","matchMedia","requestAnimationFrame","URL","AbortSignal",source)(doc,{addEventListener(){}},{href:"https://example.invalid/academy/driving-poland.html"},fakeFetch,()=>({matches:true}),()=>{},FakeURL,{timeout:()=>undefined});
doc.getElementById("query").value="Krakow";await doc.getElementById("search").onclick();assert.equal(doc.getElementById("found").hidden,true,doc.getElementById("status").textContent);
assert.ok(app.get().stream,doc.getElementById("status").textContent);assert.equal(app.get().state.e.t.name,"Synthetic test street");
const state=app.get().state;state.score=85;state.dist=400;state.e=app.get().net.edges.find(e=>e.a.id===3&&e.b.id===4);state.d=25;state.v=20;
await app.maybeStream();assert.equal(app.get().state.score,85);assert.equal(app.get().state.dist,400);assert.equal(app.get().state.v,20);assert.equal(app.get().state.e.a.id,3);assert.equal(app.get().state.d,25);assert.ok(calls.filter(x=>x.endsWith("/roads")).length>=2);
console.log("PASS: category rules, speeding, search selection, and map continuation without reset.");

const make=(v=B,reserve=false)=>({...F.fresh(v,reserve),dist:0,events:[]});
const j=make();
assert.equal(j.fuel,50);
F.advance(j,10000);assert.equal(j.earned,50);
F.advance(j,40000);assert.equal(j.earned,350);
F.advance(j,50000);assert.equal(j.earned,1200);
assert.equal(F.outcome(j),"win");
const reserve=make(B,true);assert.equal(F.range(reserve),60);
F.advance(reserve,59000);assert.equal(F.range(reserve),1);
assert.equal(F.refuel(reserve,{},false),false);
assert.equal(F.refuel(reserve,null,true),false);
assert.equal(F.refuel(reserve,{},true),true);assert.equal(reserve.fuel,50);
assert.equal(reserve.gameLost,10);assert.equal(reserve.refuels,1);
assert.equal(F.refuel(reserve,{},true),false);
const failure=make(B,true);
F.advance(failure,70000);assert.ok(Math.abs(failure.dist-60000)<1e-6);
assert.equal(F.outcome(failure),"tow");assert.equal(failure.gameLost,100);
F.outcome(failure);assert.equal(failure.gameLost,100);
const penalties=make();
F.advance(penalties,10000);
for(let i=0;i<30;i++)R.assess(penalties,76,50,.025);
assert.equal(F.points(penalties),35);
assert.ok(G.training(true).stations.length===5);
doc.getElementById("reserve-demo").onclick();
assert.equal(F.range(app.get().state),60);
assert.ok(doc.getElementById("tank").disabled);
const ns=app.get().state, station=app.get().net.stations[0];
ns.e=app.get().net.edges.find(e=>e.t.highway==="service"&&Math.hypot(e.a.x-station.x,e.a.y-station.y)<1);
ns.d=0;ns.v=0;app.render();
assert.ok(app.nearStation());assert.equal(doc.getElementById("tank").disabled,false);
doc.getElementById("tank").onclick();assert.equal(ns.fuel,50);assert.equal(ns.gameLost,10);
doc.getElementById("long-demo").onclick();
assert.equal(app.get().state.e.t.name,"Droga treningowa długodystansowa");
assert.equal(app.get().state.fuel,50);
for(const z of [0,1,2])doc.getElementById("zoom").onchange({target:{value:String(z)}});
console.log("PASS: fuel, reserve, station-only refuelling, deductions, towing, victory, mileage and all zoom modes.");

const packFound=await app.staticSearch("Kraków, ul. Łąkowa");
assert.equal(packFound[0].pack,"krakow");
assert.equal(packFound[0].display_name,"Kraków, Łąkowa");
assert.ok((await app.staticRoads({lat,lon},"krakow")).elements.length);
await assert.rejects(()=>app.staticRoads({lat:55,lon},"krakow"),/Koniec/);
await app.showPacks();assert.equal(doc.getElementById("exam-cities").children.length,89);assert.equal(app.cityMatches("Elk")[0].name,"Ełk");assert.equal(app.cityMatches("Hrubieszów")[0].examStatus,"pending_verification");assert.equal(app.cityMatches("Zakopane").length,0);
console.log("PASS: static city pack search, loading, coverage and selection (synthetic fixture).");

 // Simulate reopening the journey on another device. The browser-reported
 // practice state must never be used by the verified rewards ledger.
const sent=[];const parent={postMessage(message){sent.push(message)}};
const listeners={};const child={parent,location:{origin:"https://example.invalid"},addEventListener(type,fn){listeners[type]=fn;}};
const accountApp=new Function("document","window","location","fetch","matchMedia","requestAnimationFrame","URL","AbortSignal","setInterval","clearInterval",source)(doc,child,{href:"https://example.invalid/academy/driving-poland.html"},fakeFetch,()=>({matches:true}),()=>{},FakeURL,{timeout:()=>undefined},()=>0,()=>{});
const checkpoint={version:1,bank:1200,roundPoints:45,vehicle:6,demo:true,longPractice:false,reservePractice:false,edge:{a:1,b:2,way:100},position:{x:0,y:340},game:{d:20,t:24,dist:10000,score:95,fuel:43,gameLost:0,earned:50,refuels:0,gameWon:false,tow:false,events:[{msg:"Test penalty",roadPenalty:5}]},zoomLevel:2};
assert.ok(sent.some(m=>m.type==="trenerki-driving-ready"));
await accountApp.restoreAccount(checkpoint);
assert.equal(accountApp.get().bank,1200);assert.equal(accountApp.get().state.dist,10000);assert.equal(accountApp.get().state.fuel,43);
assert.equal(F.points(accountApp.get().state),45);assert.equal(accountApp.get().state.d,20);
accountApp.saveAccount();
const stored=sent.find(m=>m.type==="trenerki-driving-save").snapshot;
assert.equal(stored.bank,1200);assert.equal(stored.roundPoints,45);assert.equal(stored.game.fuel,43);
assert.equal(stored.game.v,0);
console.log("PASS: authenticated-frame checkpoint restores distance, fuel, deductions and practice points.");
