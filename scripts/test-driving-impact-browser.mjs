import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
const host=process.env.DRIVING_TEST_HOST||'http://127.0.0.1:8787',html=readFileSync('public/academy/driving-world.html','utf8');
const capture=process.env.DRIVING_TEST_CAPTURE!=='0';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 if(process.env.DRIVING_TEST_SCOPE!=='flow')for(const software of [false,true]){
  const ctx=await browser.newContext({viewport:{width:1100,height:600}}),page=await ctx.newPage(),errors=[];
  page.setDefaultNavigationTimeout(120000);page.on('pageerror',e=>errors.push(e.message));
  if(software)await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return k==='webgl2'?null:get.call(this,k,...a);};});
  await page.route(host+'/academy/impact-gallery',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>body{margin:0;background:#c9d2d5;font:18px system-ui;color:#1d2a30}canvas{display:block}p{position:absolute;top:0;width:33%;text-align:center}</style><p>10 km/h</p><p style="left:33%">50 km/h</p><p style="left:66%">100 km/h</p><canvas id="gallery" width="1100" height="600"></canvas><script src="/academy/driving-authored-mesh.js"></script><script src="/academy/driving-authored-renderer.js"></script><script src="/academy/driving-world-engine.js"></script>`}));
  await page.goto(host+'/academy/impact-gallery');
  const report=await page.evaluate(()=>{
   const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),Mesh=DrivingAuthoredMesh,R=DrivingAuthoredRenderer,E=worldEngine({population:false}),S=Mesh.models['125p'].spec,m={id:'125p'};
   const images=[];
   for(let i=0;i<3;i++){
    const left=i*366,scale=60,yaw=-2.35;
    const P=(x,y,z=0)=>[left+182+(-x*Math.sin(yaw)+y*Math.cos(yaw))*scale,440-((x*Math.cos(yaw)+y*Math.sin(yaw))*.44+z)*scale];
    const camera={width:1100,height:600,eye:{x:8,y:8,z:5},project:P,scaleAt:()=>scale,tilt:.44};
    const speed=[10,50,100][i]/3.6,impact=E.impactRecord({x:0,y:0,a:0,v:speed,length:S.length,width:S.width,massKg:1200},{x:S.length-.08,y:0,a:Math.PI,v:0,length:S.length,width:S.width,massKg:1200});
    const actor={id:'test-car-'+i,damage:impact.a,crashed:true};
    const ok=R.draw({ctx,camera,P,oblique:true,preview:true,ambient:1,yaw,quality:1,sunlight:{level:1},weather:{rain:0}},0,0,0,m,S.length,S.width,S.height,'#a73830',false,actor);
    const data=ctx.getImageData(left,0,366,600).data;let pixels=0,checksum=2166136261;
    for(let j=0;j<data.length;j+=4)if(data[j+3]){pixels++;checksum=Math.imul(checksum^data[j],16777619);checksum=Math.imul(checksum^data[j+1],16777619);}
    images.push({ok,severity:impact.a.severity,pixels,checksum:checksum>>>0});
   }
   return {images,state:R.status};
  });
  assert.ok(report.images.every(i=>i.ok&&i.pixels>1500));assert.equal(new Set(report.images.map(i=>i.checksum)).size,3);assert.ok(report.images[2].severity>report.images[0].severity*10);
  assert.equal(report.state.fallbacks,0);
  if(software){assert.equal(report.state.softwareDraws.garage,3);assert.match(report.state.error||'',/WebGL2 unavailable/);}else assert.equal(report.state.error,null);
  if(!software)assert.equal(report.state.state,'ready','GPU must support damaged meshes');
  if(capture)await page.screenshot({path:'/tmp/driving-vehicle-impact-gallery-'+(software?'cpu':'gpu')+'.png'});
  assert.deepEqual(errors,[]);
  console.log('IMPACT GALLERY',software?'CPU':'GPU',JSON.stringify(report));await ctx.close();
 }
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),page=await context.newPage(),errors=[];
  await context.addInitScript(()=>{Date.now=()=>Date.parse('2026-12-14T11:00:00Z');});
  page.setDefaultNavigationTimeout(120000);page.on('pageerror',e=>errors.push(e.message));
  const marker=' function save(){';assert.equal(html.split(marker).length,2);
  const test=html.replace(marker,` window.__workshopQA=()=>({phase:g.accident?.phase,elapsed:g.accident?.elapsed,reveal:g.accident?.arrivalElapsed,impact:g.accident?.impact,last,now:performance.now(),renderFailed,ready,running,wreck:g.accident?.wreck?.damage?.severity,service:E.needsWorkshop(g),active:!!g.accident,cat:E.vehicle(g.index).cat,exit:E.locate(g.x,g.y,g.a)?.r.feature.siteId===E.salvageYard.id,aligned:g.trailerState?.angle===g.a});window.__impactQA=(speed,trailer=false)=>{
   const v=E.R.vehicles.findIndex(v=>trailer?v.cat==='B+E':v.model==='125p'),rd=E.roads.find(r=>r.name==='Droga Regionalna 1'&&r.urban&&r.len>80&&!r.oneway),d=rd.len*.55;
   g=E.fresh(v,false,'city');syncCategory(v);Object.assign(g,E.lane(rd,1,d),{a:rd.a,v:speed/3.6,worldT:Date.now()/1000,t:20,roadQuiz:null});E.restoreTrailer(g,{});
   const hit={id:'qa-impact',kind:'car',model:'polonez',road:rd.id,dir:-1,d:rd.len-d-(E.playerLength(g)+E.classicProfile('polonez').length)/2+.04,v:speed/3.6,lateral:-rd.width*.25,wait:0};g.traffic=[hit];
   if(!E.playerContact(g,E.npcPoint(hit),E.npcHeading(hit),E.actorLength(hit),E.actorWidth(hit)))throw Error('Crash test must start at real same-lane contact');
   zoom=4;updateZoomLabel();resize();startQuizDue=false;E.startAccident(g,{x:g.x,y:g.y,a:g.a},()=>.3,hit);running=false;clearInterpolation();hud();return g.damage;
  };`+marker);
  await page.route(host+'/academy/driving-impact-qa',r=>r.fulfill({contentType:'text/html',body:test}));
  await page.goto(host+'/academy/driving-impact-qa',{waitUntil:'domcontentloaded'});
  await page.locator('#road-quiz-0').click({timeout:90000});
  for(const speed of [10,50,100]){
   const damage=await page.evaluate(speed=>window.__impactQA(speed),speed);
   await page.locator('#impact-summary').waitFor({state:'visible'});
   assert.match(await page.locator('#impact-summary').textContent(),new RegExp(String(speed*2)+' km/h'));
   await page.waitForTimeout(750);
   assert.equal(await page.locator('#map').getAttribute('data-render'),'ok');
   if(capture)await page.screenshot({path:'/tmp/driving-vehicle-impact-'+speed+'-'+(mobile?'phone':'desktop')+'.png'});
   await page.locator('#aid-0').waitFor({state:'visible',timeout:30000}).catch(async error=>{console.log('FIRST AID DEBUG',JSON.stringify({errors,state:await page.evaluate(()=>window.__workshopQA())}));throw error;});
   assert.ok(damage.severity>(speed===100?.8:speed===50?.5:0));console.log('PASS IMPACT FIRST AID',mobile?'phone':'desktop',speed,JSON.stringify(await page.evaluate(()=>window.__workshopQA())));
   assert.deepEqual(errors,[]);
  }
  const trailerDamage=await page.evaluate(()=>window.__impactQA(100,true));
  await page.locator('#impact-summary').waitFor({state:'visible'});
  await page.waitForTimeout(750);
  assert.ok(trailerDamage.severity>.6);assert.equal(await page.locator('#map').getAttribute('data-render'),'ok');
  if(capture)await page.screenshot({path:'/tmp/driving-vehicle-impact-trailer-'+(mobile?'phone':'desktop')+'.png'});
  await page.locator('#aid-0').waitFor({state:'visible',timeout:30000}).catch(async error=>{console.log('FIRST AID DEBUG',JSON.stringify({errors,state:await page.evaluate(()=>window.__workshopQA())}));throw error;});assert.deepEqual(errors,[]);
  const wreck=await page.evaluate(()=>window.__workshopQA());
  assert.ok(wreck.wreck>.3&&wreck.service,'the second car is damaged too');
  assert.match(await page.locator('#aid-status').textContent(),/warsztat/);
  for(let i=0;i<3;i++){
   await page.locator('#aid-0').click();
   await page.locator('#aid-next').click();
  }
  await page.waitForFunction(()=>!window.__workshopQA().active,null,{timeout:25000});
  const after=await page.evaluate(()=>window.__workshopQA());
  assert.ok(after.exit&&after.aligned&&!after.service&&after.cat==='B+E');
  await page.locator('#map[data-render="ok"]').waitFor();
  const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
  assert.equal(save.game.accident,null);assert.equal(save.game.damage,null);
  if(capture)await page.screenshot({path:'/tmp/driving-vehicle-workshop-'+(mobile?'phone':'desktop')+'.png'});
  assert.deepEqual(errors,[]);
  console.log('PASS speed-scaled crash at zoom 5, trailer collision, visible impact, finite camera and first-aid handover',mobile?'mobile':'desktop');await context.close();
 }
}finally{await browser.close();}
