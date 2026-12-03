import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const origin=new URL(process.argv[2]).origin;
const proxy=process.env.HTTPS_PROXY && new URL(origin).protocol==='https:' ? new URL(process.env.HTTPS_PROXY) : null;
const browser=await chromium.launch(proxy?{proxy:{server:proxy.origin,...(proxy.username?{username:decodeURIComponent(proxy.username),password:decodeURIComponent(proxy.password)}:{})}}:{});
async function tabTo(page, target) {
  await target.waitFor();
  for (let i=0; i<12; i++) {
    if (await target.evaluate(el => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw Error('Visible control is unreachable by Tab: '+await target.innerText());
}
async function reviewKeyboard(width) {
  const page=await browser.newPage({viewport:{width,height:850},ignoreHTTPSErrors:!!proxy});
  try {
    if (width===390) {
      const network=await page.context().newCDPSession(page);
      await network.send('Network.enable');
      await network.send('Network.emulateNetworkConditions',{offline:false,latency:200,downloadThroughput:200000,uploadThroughput:80000});
    }
    await page.goto(origin+'/academy/wybierz-kraj.html',{waitUntil:'domcontentloaded'});
    await tabTo(page,page.locator('#countries a[href="#no"]'));
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.activeElement?.id==='no-heading');
    await tabTo(page,page.locator('#no .back'));
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.activeElement?.id==='country-heading');
    await tabTo(page,page.locator('#countries a[href="#pl"]'));
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.activeElement?.id==='pl-heading');
    await tabTo(page,page.locator('#pl [data-destination="PL"]'));
    await page.keyboard.press('Enter');
    await page.waitForURL(url=>url.pathname==='/academy/index.html');
    await page.locator('#course-cards .course-card').first().waitFor();
    const how=page.locator('#jak-dziala');
    assert.equal(await how.isVisible(),false,'Learning instructions should appear only on request');
    await page.goto(origin+'/academy/index.html#jak-dziala',{waitUntil:'domcontentloaded'});
    await how.getByRole('heading',{name:'Jak działa kurs',exact:true}).waitFor();
    await page.goto(origin+'/academy/index.html#kursy',{waitUntil:'domcontentloaded'});
    await page.locator('#course-cards .course-card').first().waitFor();
    assert.equal(await how.isVisible(),false);
    console.log(width+'px: keyboard-only country/language selection, back, focus and catalogue passed'+(width===390?' under simulated slow network.':'.'));
  } finally {await page.close();}
}
try{
  for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:850},ignoreHTTPSErrors:!!proxy});
    for(const [market,languages] of [['pl',['pl']],['no',['nb','pl','en']]]){
      for(const language of languages){
        await page.goto(origin+'/academy/wybierz-kraj.html?utm_source=qa',{waitUntil:'domcontentloaded'});
        await page.locator('#countries a[href="#'+market+'"]').click();
        const step=page.locator('#'+market);
        await step.getByRole('heading').waitFor();
        assert.equal(await page.locator('#countries').isVisible(),false);
        assert.equal(await step.getByRole('link').count(),languages.length+1);
        await step.locator('.back').click();
        await page.locator('#countries').waitFor();
        await page.locator('#countries a[href="#'+market+'"]').click();
        const link=market==='pl'?step.locator('a[data-destination="PL"]'):step.locator('a[href*="lang='+language+'"]');
        await link.click();
        const url=new URL(page.url());
        assert.equal(url.pathname,market==='pl'?'/academy/index.html':'/academy/norge.html');
        assert.equal(url.searchParams.get('utm_source'),'qa');
        if(market==='no')assert.equal(url.searchParams.get('lang'),language);
        await page.locator(market==='pl'?'#course-cards .course-card':'main').first().waitFor();
      }
    }
    console.log(width+'px: country, back, all four available language/catalogue paths and campaign parameter passed.');
    await page.close();
    await reviewKeyboard(width);
  }
}finally{await browser.close();}
