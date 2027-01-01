import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.DRIVING_QA_CHROMIUM});
try{
 const p=await browser.newPage({viewport:{width:390,height:800},isMobile:true,hasTouch:true}),errors=[];
 p.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
 const url=(process.argv[2]||"http://127.0.0.1:8787")+(process.env.DRIVING_PATH||"/academy/driving-world.html");
 const tap=s=>p.locator('#'+s).tap(),profile=async()=>{await tap('wallet-open');await p.locator("#profile-wallet summary").tap();};
 const mode=()=>p.getAttribute("body","data-kids"),snap=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('trenerki-world-3')));
 await p.goto(url);await p.locator('#profile-start summary').tap();
 const [birth,sixteen]=await p.evaluate(()=>{
  const today=new Date(),m=today.getMonth(),day=today.getDate(),year=today.getFullYear()-16;
  const format=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  return [format(new Date(year,m,day+1)),format(new Date(year,m,day))];
 });await p.fill('#start-birth',birth);await tap('start-match');
 assert.equal(await mode(),'true');assert.match(await p.innerText('#road-quiz-title'),/odkrywca/);
 assert.ok(!JSON.stringify(await snap()).includes(birth),'no birth date in checkpoint');
 await tap('quiz-free-drive');await profile();
 assert.equal(await p.inputValue('#wallet-birth'),birth);
 await p.fill('#wallet-birth',sixteen);await tap('wallet-match');
 assert.equal(await mode(),'false','adult profile from the 16th birthday');
 await p.fill('#wallet-birth',birth);await tap('wallet-match');
 assert.equal(await mode(),'true','child profile until the previous day');
 await tap('profile-adults');assert.equal(await mode(),'false');
 await tap('wallet-close');await p.reload();await profile();
 assert.equal(await mode(),'false','explicit preference survives reload');assert.equal(await p.inputValue('#wallet-birth'),birth);
 await p.fill('#wallet-birth','2099-02-01');await tap('wallet-match');
 assert.match(await p.innerText('#wallet-status'),/prawidłową/);assert.equal(await mode(),'false');
 await p.fill('#wallet-birth','2000-02-29');await tap('wallet-match');
 assert.equal(await mode(),'false');
 await tap('wallet-forget');assert.equal(await p.inputValue('#wallet-birth'),'');
 await tap('profile-kids');assert.equal(await mode(),'true');
 await tap('wallet-close');await p.reload();await profile();
 assert.equal(await mode(),'true');assert.equal(await p.inputValue('#wallet-birth'),'');
 assert.equal((await snap()).game.career.balance,1000);
 assert.deepEqual(errors,[]);
 console.log('PASS first question, local date, override, invalid future date, leap day, deletion, two reloads, balance unchanged');
}finally{await browser.close();}
