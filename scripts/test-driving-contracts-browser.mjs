// An isolated licensed driver, no networked account or wallet.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import worldEngine from '../public/academy/driving-world-engine.js';
const E=worldEngine({population:false}),g=E.fresh();
E.restoreDrivingLicences(g,{licences:{B:{status:'licensed',testVersion:1,routeId:'QA-001',awardedAt:2,penaltyBaseline:0}}});
assert.ok(E.startMission(g,1));
const checkpoint={version:1,world:E.WORLD_VERSION,geometryRevision:E.ROAD_GEOMETRY_REVISION,bank:g.bank,vehicle:g.index,game:g};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const tap=id=>page.locator('#'+id).tap();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')).game);
 await page.addInitScript(s=>{if(!localStorage.getItem('trenerki-world-3'))localStorage.setItem('trenerki-world-3',JSON.stringify(s));},checkpoint);
 await page.goto(process.argv[2]||'http://127.0.0.1:8787/academy/driving-world.html');
 await tap('world-actions');
 await tap('construction-board summary');
 assert.equal(await page.locator('button[data-company]').count(),5);
 await page.locator('button[data-company="0"]').tap();
 assert.match(await page.locator('#drive-life-result').innerText(),/Przyjęto/);
 const first=await saved();
 assert.equal(first.mission.paused,true);
 assert.equal(first.career.active.phase,'pickup');
 assert.match(first.career.active.title,/Dom-Bud/);
 await tap('drive-life-job-gps');
 await page.reload();await tap('world-actions');
 assert.match(await page.locator('#drive-life-jobs').innerText(),/Dom-Bud/);
 assert.equal((await saved()).career.active.instance,first.career.active.instance);
 await tap('drive-life-job-cancel');await tap('drive-life-job-cancel');
 const last=await saved();assert.equal(last.career.active,null);
 assert.equal(first.career.balance,1000);assert.equal(last.career.balance,first.career.balance);assert.equal(last.career.works[0].stage,0);
 assert.ok(last.mission.paused);assert.deepEqual(errors,[]);
 console.log('PASS touch 390x844, 5 contractors, GPS, suspended campaign, saved contract and cancellation');
}finally{await browser.close();}
