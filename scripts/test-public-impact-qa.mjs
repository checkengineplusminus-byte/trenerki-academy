import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const origin='https://trenerki.com';
const source=name=>readFileSync('public/academy/'+name,'utf8');
const files=['driving-world.html','driving-world-engine.js','driving-authored-mesh.js','driving-authored-renderer.js','driving-world-gpu.js'];
const h=createHash('sha256');files.forEach((name,i)=>{if(i)h.update('\0');h.update(source(name));});const expected=h.digest('hex');
let manifest;
for(let i=0;i<45;i++){
 const r=await fetch(origin+'/academy/driving-release.json?impact-qa='+Date.now(),{cache:'no-store'});assert.equal(r.status,200);
 const m=await r.json();if(m.sourceHash===expected){manifest=m;break;}
 if(i%6===0)console.log('Awaiting exact impact release',i);
 await new Promise(r=>setTimeout(r,20000));
}
assert.ok(manifest,'exact production source hash was not deployed');
const E=new Function(source('driving-world-engine.js')+';return worldEngine({population:false});')();
const mobile=process.env.MODE==='mobile';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [speed,trailer] of [[10,false],[50,false],[100,false],[100,true]]){
  const v=E.R.vehicles.findIndex(v=>trailer?v.cat==='B+E':v.model==='125p'),r=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&!r.oneway),d=r.len*.55;
  const g=E.fresh(v,false,'city');Object.assign(g,E.lane(r,1,d),{a:r.a,v:speed/3.6,t:20,worldT:Date.now()/1000,roadQuiz:null});E.restoreTrailer(g,{});
  const n={id:'qa-impact',kind:'car',model:'polonez',road:r.id,dir:-1,d:r.len-d-(E.playerLength(g)+E.classicProfile('polonez').length)/2+.04,lateral:-r.width*.25,v:speed/3.6,wait:0};g.traffic=[n];
  assert.ok(E.playerContact(g,E.npcPoint(n),E.npcHeading(n),E.actorLength(n),E.actorWidth(n)));
  E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,n);
  const game=Object.fromEntries(['x','y','a','t','worldT','fuel','dist','score','earned','gameLost','consumption','damage','accident'].map(k=>[k,g[k]]));game.nearTraffic=E.nearbyTrafficSave(g);game.v=0;
  const checkpoint={version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,vehicle:v,zoom:4,bank:0,game};
  const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1363,height:936},isMobile:mobile,hasTouch:mobile}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(fixture=>{if(window===window.top)window.fixture=fixture;},checkpoint);
  await page.route(origin+'/__drive_impact_qa__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;overflow:hidden}</style><script>addEventListener("message",e=>{if(e.origin!==location.origin||e.source!==document.querySelector("iframe").contentWindow)return;if(e.data?.type==="trenerki-driving-ready")e.source.postMessage({type:"trenerki-driving-restore",mode:"journey",snapshot:window.fixture},location.origin);if(e.data?.type==="trenerki-driving-save")window.checkpoint=e.data.snapshot})</script><iframe src="'+manifest.path+'?account=1"></iframe>'}));
  await page.goto(origin+'/__drive_impact_qa__',{waitUntil:'domcontentloaded',timeout:60000});
  const frame=page.frameLocator('iframe');await frame.locator('#impact-summary').waitFor({state:'visible',timeout:90000});
  assert.match(await frame.locator('#impact-summary').textContent(),new RegExp(String(speed*2)+' km/h'));
  await page.waitForTimeout(750);assert.equal(await frame.locator('#map').getAttribute('data-render'),'ok');
  await page.screenshot({path:'/tmp/driving-public-impact-'+(mobile?'phone':'desktop')+'-'+speed+(trailer?'-trailer':'')+'.png'});
  await frame.locator('#aid-0').waitFor({state:'visible',timeout:12000});
  await page.evaluate(()=>{document.querySelector('iframe').contentWindow.postMessage({type:'trenerki-driving-save-now',mode:'journey'},location.origin);});
  await page.waitForFunction(()=>window.checkpoint?.game?.damage?.severity>0);
  const result=await page.evaluate(()=>({damage:window.checkpoint.game.damage,bank:window.checkpoint.bank,category:window.checkpoint.vehicle,size:JSON.stringify(window.checkpoint).length}));
  assert.equal(result.damage.severity,g.damage.severity);assert.equal(result.damage.angle,g.damage.angle);assert.equal(result.bank,0);assert.equal(result.category,v);assert.ok(result.size<60000);assert.deepEqual(errors,[]);
  console.log('PUBLIC IMPACT PASS',JSON.stringify({version:manifest.version,mobile,speed,trailer,severity:result.damage.severity,checkpointBytes:result.size,errors}));await ctx.close();
 }
}finally{await browser.close();}
