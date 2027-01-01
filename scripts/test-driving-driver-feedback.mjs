import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';

const url=process.argv[2]||'http://127.0.0.1:8787/academy/driving-world.html';
const E=worldEngine({population:false});
const road=E.roads.find(r=>r.name==='ul. Kolejowa Górna · Kalinów'&&r.len>1300);
assert.ok(road);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
function checkpoint(offRoad){
 const game=E.fresh(),lateral=offRoad?road.width/2+5:undefined;
 Object.assign(game,E.lane(road,1,road.len*.35,lateral),{a:road.a,roadQuiz:{kind:'start',id:E.preparationPool(game)[0],order:[0,1,2]}});
 assert.equal(!!E.locate(game.x,game.y,game.a),!offRoad);
 return {version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,bank:0,vehicle:game.index,game};
}
async function scenario(mobile){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:700}:{width:1180,height:760},hasTouch:mobile,isMobile:mobile});
 const page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.addInitScript(s=>{
   if(!localStorage.getItem('trenerki-world-3'))localStorage.setItem('trenerki-world-3',JSON.stringify(s));
   window.tones=[];window.spoken=[];
   const start=OscillatorNode.prototype.start;
   OscillatorNode.prototype.start=function(...args){
    if(this.frequency.value===740)window.tones.push(performance.now());
    return start.apply(this,args);
   };
   Object.defineProperty(window,'speechSynthesis',{value:{
    getVoices:()=>[{lang:'pl-PL'}],speak:u=>window.spoken.push(u.text),cancel:()=>{}
   }});
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text;}}});
  },checkpoint(mobile));
  await page.goto(url);
  await page.locator('#road-quiz-1').click();
  assert.match(await page.locator('#road-quiz-result').innerText(),/Błędna odpowiedź · −1 pkt. Poprawna odpowiedź: .+/);
  await page.locator('#driving-minimap').waitFor({state:'visible'});
  const layout=await page.locator('.stage').evaluate(stage=>{
   const rect=s=>stage.querySelector(s).getBoundingClientRect(),m=rect('#driving-minimap'),a=rect('#road-quiz-result'),speed=rect('#speed'),distance=rect('#distance'),world=rect('#map'),rail=rect('#left-hud'),feedback=rect('#hud-feedback'),st=stage.getBoundingClientRect();
   return {left:m.left-st.left, mapBottom:st.bottom-m.bottom, mapWidth:m.width, alertWidth:a.width, belowMap:a.top>=m.bottom-.5, sameColumn:Math.abs(a.left-m.left)<=2, speedTop:speed.top-st.top, distanceInside:distance.top>=m.top&&distance.bottom<=m.bottom+.5, railBottom:st.bottom-rail.bottom, feedbackHeight:feedback.height, mapHeight:m.height, fullRoad:Math.abs(world.width-st.width)<=2&&Math.abs(world.height-st.height)<=2};
  });
  assert.ok(layout.left>=0&&layout.left<=12&&layout.railBottom>=0&&layout.railBottom<=12&&layout.mapBottom<layout.mapHeight+105,JSON.stringify(layout));
  assert.ok(layout.belowMap&&layout.sameColumn&&layout.alertWidth<=layout.mapWidth+1&&layout.feedbackHeight<=layout.mapHeight+1,JSON.stringify(layout));
  assert.ok(layout.speedTop<48&&layout.distanceInside&&layout.fullRoad,JSON.stringify(layout));
  const expand=page.locator('#road-quiz-more');
  await expand.click();assert.equal(await expand.getAttribute('aria-expanded'),'true');
  assert.match(await page.locator('#road-quiz-result').innerText(),/Poprawna odpowiedź:/);
  await expand.click();assert.equal(await expand.getAttribute('aria-expanded'),'false');
  if(mobile){
   const gas=await page.locator('[data-key="gas"]').boundingBox(),touch=await ctx.newCDPSession(page);
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2}]});
   await page.locator('#last-fault').waitFor({state:'visible'});
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.equal(await page.locator('#fault-title').innerText(),'Zjazd z jezdni');
   assert.equal(await page.locator('#fault-cost').innerText(),'−10 pkt gry');
   assert.match(await page.locator('#fault-hint').innerText(),/Zwolnij i wróć na jezdnię/);
   const title=page.locator('#fault-title');
   assert.ok(await title.evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=15));
   const toast=await page.locator('#road-quiz-result').boundingBox(),card=await page.locator('#last-fault').boundingBox();
   assert.ok(card.x>=0&&card.x+card.width<=390&&(!toast||toast.y>=card.y+card.height||toast.x>=card.x+card.width));
   assert.equal(await page.locator('#speed-excess').isVisible(),false);
   await page.locator('#last-fault').waitFor({state:'hidden',timeout:11500});
   assert.deepEqual(await page.evaluate(()=>window.tones),[]);
   const spoken=await page.evaluate(()=>window.spoken);
   assert.deepEqual(spoken,[],'free driving must stay silent even after a penalty');
  }else{
   await page.keyboard.down('ArrowUp');
   await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>=5);
   await page.keyboard.up('ArrowUp');await page.keyboard.down('ArrowUp');
   await page.locator('#limit[data-over="true"]').waitFor({timeout:22000});
   assert.equal(await page.locator('#limit').textContent(),'30');
   const obscured=await page.locator('#limit').evaluate(sign=>{
    const toast=document.querySelector('#road-quiz-result'),a=sign.getBoundingClientRect(),b=toast.getBoundingClientRect();
    return !toast.hidden&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
   });
   assert.equal(obscured,false,'quiz result must leave the speed limit visible');
   assert.match(await page.locator('#speed-excess').innerText(),/^\+[1-9]\d* km\/h$/);
   assert.equal(await page.locator('#limit').evaluate(e=>getComputedStyle(e).animationName),'limit-pulse');
   await page.emulateMedia({reducedMotion:'reduce'});
   assert.equal(await page.locator('#limit').evaluate(e=>getComputedStyle(e).animationName),'none');
   await page.waitForFunction(()=>window.tones.length>=2,null,{timeout:8000});
   const tones=await page.evaluate(()=>window.tones.slice());
   assert.ok(tones[1]-tones[0]>=3900&&tones[1]-tones[0]<5000,JSON.stringify(tones));
   await page.keyboard.up('ArrowUp');await page.keyboard.down('Space');
   await page.locator('#limit[data-over="false"]').waitFor({timeout:6500});
   await page.keyboard.up('Space');
   assert.equal(await page.locator('#speed-excess').isVisible(),false);
   assert.match(await page.locator('#fault-title').innerText(),/km\/h przy limicie 30/);
   assert.equal(await page.locator('#fault-hint').innerText(),'Zwolnij do 30 km/h.');
   const stoppedCount=await page.evaluate(()=>window.tones.length);
   await page.waitForTimeout(4300);
   assert.equal(await page.evaluate(()=>window.tones.length),stoppedCount);
  }
  await page.locator('#settings-toggle').click();
  const history=page.locator('#fault-history li').first();
  assert.match(await history.innerText(),mobile?/Zjazd z jezdni · −10 pkt gry\s+Zwolnij/:/km\/h przy limicie 30 km\/h · −\d+ pkt gry\s+Zwolnij/);
  await page.locator('#settings-close').click();
  await page.locator('#missions-toggle').click();await page.locator('#shift-tab-training').click();await page.locator('#mission-start').click();
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(()=>window.spoken.length===1);
  await page.keyboard.up('ArrowUp');
  assert.deepEqual(await page.evaluate(()=>window.spoken),[E.missions[0].goal]);
  await page.waitForTimeout(1500);assert.equal(await page.evaluate(()=>window.spoken.length),1);
  await page.locator('#settings-toggle').click();
  await page.locator('#sound').click();
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('#coach-voice').isDisabled(),true);
  await page.reload();assert.equal(await page.locator('#last-fault').isVisible(),false);
  await page.locator('#settings-toggle').click();
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false');
  assert.match(await history.innerText(),/Zwolnij/);
  assert.deepEqual(errors,[]);
  console.log('PASS '+(mobile?'touch: free drive stays silent after a fault, visual tip, history and reload':'keyboard: speeding, 4 s repeat, braking, reduced motion, history and mute'));
 }finally{await ctx.close();}
}
async function resume(mobile){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:760}:{width:1363,height:936},isMobile:mobile,hasTouch:mobile});
 try{
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const s=checkpoint(false);s.bank=271;Object.assign(s.game,{dist:123,earned:41,gameLost:7,legalPoints:3,finesPLN:100,missionCompleted:{B:[2,3]}});assert.ok(E.startMission(s.game,1));
  Object.assign(s.game,E.lane(road,1,road.len*.35,-road.width*.25));
  await page.addInitScript(save=>{if(!localStorage.getItem('trenerki-world-3'))localStorage.setItem('trenerki-world-3',JSON.stringify(save));},s);
  await page.goto(url);
  const answer=page.locator('#road-quiz-0');
  await answer.click();
  const alert=page.locator('#alert');
  await alert.filter({hasText:/lewym pasie/}).waitFor({state:'visible',timeout:10000});
  assert.ok(await alert.evaluate(el=>{
   const a=el.getBoundingClientRect(),box=el.closest('#hud-feedback').getBoundingClientRect();
   return a.top>=box.top-1&&a.bottom<=box.bottom+1&&el.scrollWidth<=el.clientWidth+1;
  }),'full lane warning should fit below minimap');
  if(mobile){
   for(const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:1024,height:768}]){
    await page.setViewportSize(viewport);await page.waitForTimeout(150);
    await page.locator('#gps-hud').waitFor({state:'visible'});
    const navigation=await page.locator('.stage').evaluate(stage=>{
     const rect=selector=>{const r=stage.querySelector(selector).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
     return {stage:rect('#map'),gps:rect('#gps-hud'),limit:rect('#limit'),sign:rect('#sign-ahead')};
    });
    const overlaps=(a,b)=>a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5;
    assert.ok(!overlaps(navigation.gps,navigation.limit),'GPS must leave the speed limit visible '+JSON.stringify({viewport,navigation}));
    assert.ok(!overlaps(navigation.gps,navigation.sign),'GPS must leave the upcoming sign visible '+JSON.stringify({viewport,navigation}));
    assert.ok(navigation.gps.left>=navigation.stage.left&&navigation.gps.right<=navigation.stage.right&&navigation.gps.bottom<=navigation.stage.bottom,'navigation fits on the road viewport');
    await page.screenshot({path:'/tmp/trenerki-driving-navigation-'+viewport.width+'x'+viewport.height+'.png'});
   }
   await page.setViewportSize({width:390,height:760});
   console.log('PASS navigation, speed limit and upcoming sign have separate space on phone portrait/landscape and tablet');
  }
  assert.equal(await page.locator('#restart').count(),0,'destructive restart control must be absent');
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
  await page.reload();await answer.waitFor({state:'visible',timeout:10000});
  const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
  for(const key of ['dist','earned','gameLost','mission','missionCompleted','legalPoints','finesPLN'])assert.deepEqual(after.game[key],before.game[key],key+' survives reloading');
  assert.equal(after.bank,before.bank,'saved training points survive reloading');
  assert.ok(Math.hypot(after.game.x-before.game.x,after.game.y-before.game.y)<.01,'same saved location');
  await answer.click();
  const gas=page.locator('[data-key="gas"]');
  if(mobile){
   const cdp=await ctx.newCDPSession(page),b=await gas.boundingBox();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:b.x+b.width/2,y:b.y+b.height/2}]});
   try{await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>4,null,{timeout:10000});}
   finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  }else{
   await page.keyboard.down('ArrowUp');
   try{await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>4,null,{timeout:10000});}
   finally{await page.keyboard.up('ArrowUp');}
  }
  assert.equal(await page.locator('#map').getAttribute('data-render'),'ok');
  assert.deepEqual(errors,[]);
  console.log('PASS lane warning fits, no destructive restart, saved progress resumes and accelerates on '+(mobile?'touch':'keyboard'));
 }finally{await ctx.close();}
}
try{await scenario(false);await scenario(true);await resume(false);await resume(true);}finally{await browser.close();}
