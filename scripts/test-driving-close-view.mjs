import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';

const base=process.argv[2]||'http://127.0.0.1:8787';
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});
try{
 for(const viewport of [{width:390,height:760},{width:1280,height:760}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width<500,hasTouch:viewport.width<500}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Expose the actual game's state to the fixture; the production engine,
  // frame loop, camera and Canvas drawing are otherwise unchanged.
  await page.route('**/academy/driving-close-test',route=>route.fulfill({contentType:'text/html',body:readFileSync(new URL('../public/academy/driving-world.html',import.meta.url),'utf8').replace('function save(){','window.__qaGame=()=>g;window.__qaEngine=E;window.__qaSave=()=>save();window.__qaZoom=()=>zoom;window.__qaMapZoom=()=>mapZoom;window.__qaRenderVehicle=renderVehicleMesh;window.__qaProjection=chaseCamera;window.__qaRecovering=()=>renderFailed;function save(){').replace('function draw(elapsed=1/60){','function draw(elapsed=1/60){if(window.__qaFailNext){window.__qaFailNext=false;throw Error("Injected 3D frame failure");}').replace('g.trafficRadius=Math.ceil(camera.radius','window.__qaCamera={zoom,oblique,horizon:camera.horizon};g.trafficRadius=Math.ceil(camera.radius')}));
  await page.goto(base+'/academy/driving-close-test');
  await page.locator('#road-quiz-0').click();
  await page.locator('#mirrors').waitFor({state:'visible'});
  await page.waitForFunction(()=>window.__qaCamera?.horizon>0&&!window.__qaRecovering());
  // Verify the actual projection at every zoom and four headings, including
  // the widest zoom, on both phone and desktop. World points ahead must be up.
  const projection=await page.evaluate(()=>{
   const E=window.__qaEngine,g=window.__qaGame(),rect=document.getElementById('map').getBoundingClientRect();
   let checked=0;
   for(let level=0;level<5;level++)for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    const camera=window.__qaProjection(g.x,g.y,a,rect.width,rect.height,level,E.vehicle(g.index),0,rect.width<500);
    const p=camera.project(g.x,g.y),q=camera.project(g.x+20*Math.cos(a),g.y+20*Math.sin(a));
    if(!Number.isFinite(camera.horizon)||camera.horizon<=0||Math.abs(p[0]-q[0])>.001||q[1]>=p[1])return {level,a,p,q};
    checked++;
   }return {checked};
  });
  assert.deepEqual(projection,{checked:20},'all driving zooms face the vehicle heading');
  await page.evaluate(()=>{window.__qaFailNext=true;});
  await page.waitForFunction(()=>window.__qaRecovering());
  await page.waitForFunction(()=>!window.__qaRecovering()&&window.__qaCamera?.oblique&&window.__qaCamera?.horizon>0);
  assert.equal(await page.locator('#map-state').isVisible(),false,'3D recovers without a page refresh or permanent map fallback');
  const visited=new Set();
  for(let i=0;i<5;i++){
   const level=await page.evaluate(()=>window.__qaZoom());visited.add(level);
   await page.waitForFunction(()=>window.__qaCamera?.zoom===window.__qaZoom()&&window.__qaCamera.oblique&&window.__qaCamera.horizon>0);
   await page.locator('#map-toggle').click();
   await page.locator('#overview').waitFor({state:'visible'});
   assert.equal(await page.locator('#mirrors').isVisible(),false,'full world map hides mirror UI');
   const minus=page.locator('#map-minus'),plus=page.locator('#map-plus');
   if(!(await minus.isEnabled())){const atMinimum=await page.evaluate(()=>window.__qaMapZoom());assert.ok(await plus.isEnabled());await plus.click();assert.ok(await page.evaluate(()=>window.__qaMapZoom())>atMinimum,'map can zoom in from minimum');}
   const prior=await page.evaluate(()=>window.__qaMapZoom());await minus.click();
   const beforeMap=await page.evaluate(()=>window.__qaMapZoom());assert.ok(beforeMap<prior,'map zoom out responds');
   await plus.click();assert.ok(await page.evaluate(()=>window.__qaMapZoom())>beforeMap,'map zoom in responds after camera zoom '+level);
   await page.locator('#map-close').click();await page.locator('#mirrors').waitFor({state:'visible'});
   await page.locator('#zoom').click();
  }
  assert.equal(visited.size,5,'map opens and closes at each driving zoom');
  if(viewport.width>=760){
   while(await page.evaluate(()=>window.__qaZoom())>1)await page.locator('#drive-zoom-minus').click();
   while(await page.evaluate(()=>window.__qaZoom())<1)await page.locator('#drive-zoom-plus').click();
   const bounds=await page.locator('#map').boundingBox();assert.ok(bounds);
   await page.mouse.move(bounds.x+bounds.width*.5,bounds.y+bounds.height*.62);
   await page.mouse.wheel(0,-150);
   await page.waitForFunction(()=>window.__qaZoom()===2);
   await page.waitForTimeout(140);
   await page.mouse.wheel(0,150);
   await page.waitForFunction(()=>window.__qaZoom()===1);
   await page.locator('#drive-zoom-plus').click();assert.equal(await page.evaluate(()=>window.__qaZoom()),2);
   await page.locator('#drive-zoom-minus').click();assert.equal(await page.evaluate(()=>window.__qaZoom()),1);
  }
  for(let i=0;i<5&&await page.evaluate(()=>window.__qaZoom())!==4;i++)await page.locator('#zoom').click();
  assert.equal(await page.evaluate(()=>window.__qaZoom()),4);
  await page.locator('#mirrors').waitFor({state:'visible'});
  await page.evaluate(()=>{
   const g=window.__qaGame(),E=window.__qaEngine,loc=E.locate(g.x,g.y,g.a),d=loc.dir===1?loc.u:loc.r.len-loc.u,base=loc.side*loc.dir;
   g.traffic=[-1,1].map(side=>({id:side<0?'mirror-left-fixture':'mirror-right-fixture',kind:'car',model:'polonez',road:loc.r.id,dir:loc.dir,d:d-1,lateral:base+side*4.5,v:0,wait:3,crashed:true,crashAt:g.worldT,color:side<0?'#ff00ff':'#00ffff'}));
   g.v=0;window.__qaFrontD=d+18;
  });
  const colors=()=>page.evaluate(()=>['mirror-left','mirror-right'].map(id=>{
   const canvas=document.getElementById(id),pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let magenta=0,cyan=0;
   for(let i=0;i<pixels.length;i+=4){if(pixels[i]>90&&pixels[i+2]>90&&pixels[i+1]<Math.min(pixels[i],pixels[i+2])*.35)magenta++;if(pixels[i+1]>90&&pixels[i+2]>90&&pixels[i]<Math.min(pixels[i+1],pixels[i+2])*.35)cyan++;}
   return {id,magenta,cyan,width:canvas.width,height:canvas.height};
  }));
  await page.waitForFunction(()=>document.getElementById('mirror-left').width>1);await page.waitForTimeout(150);
  const first=await colors();assert.ok(first[0].magenta>2&&first[0].cyan===0&&first[1].cyan>2&&first[1].magenta===0,'each side mirror shows its own passing car: '+JSON.stringify(first));
  await page.evaluate(()=>{const g=window.__qaGame();g.traffic.find(n=>n.id==='mirror-left-fixture').color='#e9d347';});
  await page.waitForTimeout(150);const changed=await colors();assert.ok(changed[0].magenta===0&&changed[1].cyan>2,'mirrors reflect live actor colours');
  await page.screenshot({path:'/tmp/driving-close-'+viewport.width+'.png'});
  await page.evaluate(()=>{for(const n of window.__qaGame().traffic)n.d=window.__qaFrontD;});
  await page.waitForTimeout(150);assert.ok((await colors()).every(p=>p.cyan===0&&p.magenta===0),'vehicles ahead are excluded');
  const clock=await page.evaluate(()=>window.__qaGame().worldT);
  await page.evaluate(()=>{const end=performance.now()+1250;while(performance.now()<end){/* reproduce a blocked browser frame */}});
  await page.waitForTimeout(100);
  const after=await page.evaluate(()=>({time:window.__qaGame().worldT,exists:window.__qaGame().traffic.some(n=>n.id==='mirror-left-fixture')}));
  assert.ok(after.time-clock<.8&&after.exists,'a visible frame stall must not skip the world or erase a visible actor');
  const hiddenAdvance=await page.evaluate(()=>{
   const g=window.__qaGame(),time=g.worldT,pose={x:g.x,y:g.y},now=Date.now,at=now();
   Object.defineProperty(document,'hidden',{configurable:true,value:true});Date.now=()=>at;document.dispatchEvent(new Event('visibilitychange'));
   Object.defineProperty(document,'hidden',{configurable:true,value:false});Date.now=()=>at+60000;document.dispatchEvent(new Event('visibilitychange'));Date.now=now;
   return {elapsed:g.worldT-time,moved:Math.hypot(g.x-pose.x,g.y-pose.y)};
  });
  assert.ok(Math.abs(hiddenAdvance.elapsed-60)<.001&&hiddenAdvance.moved===0,'hidden-tab time must advance without relocating the player');
  await page.locator('#settings-toggle').click();await page.locator('#mirrors').waitFor({state:'hidden'});
  await page.locator('#settings-close').click();await page.locator('#mirrors').waitFor({state:'visible'});
  await page.evaluate(()=>{const g=window.__qaGame();g.wheelDamage=[1,.3,0,0];g.v=0;window.__qaSave();});
  await page.reload();
  assert.deepEqual(await page.evaluate(()=>window.__qaGame().wheelDamage),[1,.3,0,0],'wheel condition survives a real saved-page reload');
  await page.evaluate(()=>{const g=window.__qaGame(),station=window.__qaEngine.stations[0];Object.assign(g,{x:station.x,y:station.y,v:0});});
  await page.locator('#repair').waitFor({state:'visible'});await page.locator('#repair').click();
  assert.deepEqual(await page.evaluate(()=>window.__qaGame().wheelDamage),[0,0,0,0],'station service button repairs wheels');
  await page.reload();
  assert.deepEqual(await page.evaluate(()=>window.__qaGame().wheelDamage),[0,0,0,0],'repair remains saved after reload');
  const result=await page.evaluate(()=>{
   const E=window.__qaEngine,render=window.__qaRenderVehicle;
   const styles={motorcar:'sedan',moped:'moped',motorcycle:'heavybike',quad:'quad',hgv:'heavy',bus:'bus',agricultural:'tractor'},colors={motorcar:'#e3e7e9',moped:'#bb7138',motorcycle:'#9c3842',quad:'#987233',hgv:'#46738c',bus:'#468e89',agricultural:'#54835b'};
   const shade=(color,k)=>{if(!/^#[0-9a-f]{6}$/i.test(color))return color;const n=parseInt(color.slice(1),16);return '#'+[n>>16&255,n>>8&255,n&255].map(v=>Math.max(0,Math.min(255,Math.round(v*k))).toString(16).padStart(2,'0')).join('');};
   function surface(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#dce3e5';ctx.fillRect(0,0,w,h);
    function polygon(points,color){if(points.length<3)return;if(points.some(p=>!p||!p.every(Number.isFinite)))throw Error('Nonfinite vertex');ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=color;ctx.fill();}
    return {c,ctx,polygon};
   }
   const counts={main:0,left:0,right:0},atlas=[],failures=[];
   for(let batch=0;batch<Math.ceil(E.R.vehicles.length/10);batch++){
    const models=E.R.vehicles.slice(batch*10,batch*10+10),sheet=surface(1010,models.length*144+22),s=sheet.ctx;
    s.fillStyle='#172633';s.fillRect(0,0,sheet.c.width,sheet.c.height);s.font='12px system-ui';s.fillStyle='#fff';s.fillText('Five angles: model / left mirror / right mirror',8,15);
    for(const [row,v] of models.entries()){
     const index=batch*10+row,profile=E.classicProfile(v.model)||{style:styles[v.type],color:colors[v.type],modern:true};
     s.font='11px system-ui';s.fillStyle='#e9f1f3';s.fillText(index+' · '+v.label,5,22+row*144+12);
     for(let k=0;k<5;k++){
      const yaw=k*Math.PI*2/5+.25,cs=Math.cos(yaw),sn=Math.sin(yaw),sunlight={level:k===4?.5:1},weather={rain:k===3?.3:0,mist:k===4?.1:0,cloud:0},actor={braking:k===2,signal:k%2?1:-1,crashed:k===4};
      const main=surface(190,80),scale=Math.min(178/(v.length+v.width),66/(v.height+(v.length+v.width)*.30)),P=(x,y,z=0)=>[95+(-x*sn+y*cs)*scale,59-(x*cs+y*sn)*scale*.35-z*scale];
      const env={ctx:main.ctx,camera:{scaleAt:()=>scale,tilt:.35,depthCos:1,depthSin:.35,eye:{x:-cs*15,y:-sn*15}},P,ambient:sunlight.level,shade,polygon:main.polygon,oblique:true,yaw,quality:1,weather,sunlight,g:{},visualT:.2,glow:()=>{}};
      function run(env,p){
       const draw=(q,m,L,W,H,a)=>render(env,q.x,q.y,q.a,m,L,W,H,m.color||profile.color,false,a);
       if(!v.trailer){draw(p,profile,v.length,v.width,v.height,actor);return;}
       const geom=E.trailerGeometry(v),parts=E.combinationBodies(p,v,{key:geom.key,angle:p.a+(k===3?.3:0)});
       const objects=[{p:parts[0],m:{...profile,style:v.cat==='C+E'?'tractor-head':profile.style},h:v.height,a:actor},{p:parts[1],m:{style:'trailer',color:'#a5bbc9'},h:v.type==='hgv'?3.5:v.type==='agricultural'?1.5:1.65,a:{...actor,trailerHeavy:v.type==='hgv',trailerBed:v.cat==='C+E'?1.4:.45,axleU:geom.bodyOffset-geom.axleDistance}}];
       objects.sort((a,b)=>(b.p.x-a.p.x)*Math.cos(env.yaw)+(b.p.y-a.p.y)*Math.sin(env.yaw));for(const o of objects)draw(o.p,o.m,o.p.length,o.p.width,o.h,o.a);
      }
      function check(surface,kind){
       const p=surface.ctx.getImageData(0,0,surface.c.width,surface.c.height).data;let changed=0;
       for(let i=0;i<p.length;i+=4)if(Math.abs(p[i]-220)+Math.abs(p[i+1]-227)+Math.abs(p[i+2]-229)>12)changed++;
       if(changed<(kind==='main'?35:1))failures.push({index,k,kind,changed});
       counts[kind]++;
      }
      run(env,{x:0,y:0,a:0});check(main,'main');
      const x=5+k*201,y=22+row*144+16;s.drawImage(main.c,x,y);
      for(const side of [-1,1]){
       const mirror=surface(94,42),view=E.sideMirror({x:0,y:0,a:0},side,1.85,94,42),p={x:-9-k*1.5,y:side*4.5,a:yaw};
       run({...env,ctx:mirror.ctx,camera:{scaleAt:view.scaleAt,tilt:0,depthCos:1,depthSin:0,eye:view.origin},P:view.project,polygon:()=>{},clipPolygon:(pts,col)=>mirror.polygon(view.polygon(pts),col),mirror:true,yaw:view.heading,quality:0},p);
       check(mirror,side<0?'left':'right');s.drawImage(mirror.c,x+(side>0?96:0),y+82);
      }
     }
    }
    atlas.push(sheet.c.toDataURL('image/png').split(',')[1]);
   }
   return {counts,variants:E.R.vehicles.length,failures,atlas};
  });
  for(const [i,png] of result.atlas.entries())writeFileSync('/tmp/driving-vehicle-atlas-'+viewport.width+'-'+(i+1)+'.png',Buffer.from(png,'base64'));
  assert.deepEqual(result.failures,[],'every model must rasterize in all five angles and both mirrors');
  for(const kind of ['main','left','right'])assert.equal(result.counts[kind],result.variants*5);
  console.log('PASS',viewport.width,'px:',result.counts,'actual Chromium model rasterizations; screenshots saved');
  assert.deepEqual(errors,[]);
  console.log('PASS '+viewport.width+'px: independent passing cars in side mirrors, live colour change, front exclusion, no clock jump after a stalled frame, menu isolation, wheel damage reload and station service');
  await context.close();
 }
}finally{await browser.close();}
