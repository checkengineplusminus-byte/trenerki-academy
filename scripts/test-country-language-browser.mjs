import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const origin=new URL(process.argv[2]).origin;
const proxy=process.env.HTTPS_PROXY && new URL(origin).protocol==='https:' ? new URL(process.env.HTTPS_PROXY) : null;
const browser=await chromium.launch(proxy?{proxy:{server:proxy.origin,...(proxy.username?{username:decodeURIComponent(proxy.username),password:decodeURIComponent(proxy.password)}:{})}}:{});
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
  }
}finally{await browser.close();}
