// Replay the mobile counter, food purchases, checkpoint and map filters.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import engine from '../public/academy/driving-world-engine.js';
import C from '../public/academy/driving-careers.js';
import N from '../public/academy/driving-needs.js';
const E=engine({population:false}),game=E.fresh(),door=E.frogShops[0].door;
game.freeDrive=true;C.state(game);N.state(game).hunger=84;
game.playerAvatar={version:1,outside:true,x:door.x,y:door.y,a:door.a,walkDistance:40,parked:{index:game.index,x:game.x,y:game.y,a:game.a}};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 const page=await browser.newPage({viewport:{width:390,height:805},isMobile:true,hasTouch:true}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(s=>{if(!localStorage.getItem('trenerki-world-3'))localStorage.setItem('trenerki-world-3',JSON.stringify(s));},{version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,bank:0,vehicle:game.index,game});
 const tap=s=>page.locator(s).tap(),career=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')).game.career);
 await page.goto(process.argv[2]||'http://127.0.0.1:8787/academy/driving-world.html');
 await tap('#frog-enter');assert.equal((await career()).balance,1000);
 await tap('#frog-shelf-0');await tap('#frog-item-1');
 const room=page.locator('#frog-room');await room.tap({position:{x:(await room.boundingBox()).width*.85,y:48}});
 await tap('#frog-item-4');await tap('#frog-total');await tap('#frog-pay');
 assert.equal((await career()).balance,990);await tap('#frog-exit');
 await tap('#needs-meter');await tap('[data-food="1"]');await tap('#needs-close');
 await page.reload();await tap('#needs-meter');
 const c=await career();assert.equal(c.balance,990);assert.equal(c.needs.bag[1],0);assert.equal(c.needs.bag[4],1);assert.equal(c.needs.hunger,59);
 await tap('#needs-close');await tap('#map-toggle');await tap('#poi-toggle');await tap('#poi-filter [data-kind="restaurant"]');
 assert.match(await page.locator('#poi-summary').innerText(),/130/);
 await page.locator('#poi-list .poi-row').first().tap();
 assert.ok(await page.locator('#map-go').isEnabled());assert.deepEqual(errors,[]);
 console.log('PASS touch grocery, basket, payment, meal, retained inventory, one-time welcome credit and restaurant GPS');
}finally{await browser.close();}
