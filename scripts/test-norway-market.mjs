import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const base=new URL('../public/academy/',import.meta.url);const read=f=>fs.readFileSync(new URL(f,base),'utf8');
const sandbox={window:{}};vm.runInNewContext(read('norge-catalog.js'),sandbox);const courses=sandbox.window.TA_NORWAY_CATALOG;
test('market isolation and language coverage',()=>{assert.equal(courses.length,8);assert.equal(new Set(courses.map(c=>c.slug)).size,8);for(const c of courses){assert.equal(c.market,'NO');assert.equal(c.currency,'NOK');assert.equal(c.publicProgramme,true);assert.equal(c.published,false);assert.match(c.slug,/^no-/);for(const l of ['nb','pl','en']){assert.ok(c.title[l]);assert.ok(c.description[l]);assert.equal(c.stages[l].length,8);assert.equal(new Set(c.stages[l]).size,8)}assert.match(c.source,/^https:\/\/www\.arbeidstilsynet\.no\//)}});
test('catalogue delegates checkout, 40-hour Verneombud target, theory distinctions',()=>{assert.equal(courses.find(c=>c.slug==='no-verneombud-40').targetHours,40);assert.equal(courses.find(c=>c.slug==='no-lift-teori').type,'practice');assert.equal(courses.find(c=>c.slug==='no-fallsikring-teori').type,'practice');assert.equal(courses.find(c=>c.slug==='no-stillas-stiger-bruker').type,'site');const page=read('norge.html');assert.doesNotMatch(page,/stripe|\/kup\?|checkout/i);assert.match(page,/\/academy\/covers\/norge\//);assert.doesNotMatch(page,/norge-media\/|Planlagt kursbevis|Planned course certificates/);assert.match(read('index.html'),/href="\/academy\/wybierz-kraj\.html"/);new vm.Script(page.match(/<script type="module">\nimport [^\n]+\n([\s\S]*?)<\/script>/)[1])});

test('Norway header survives the Polish shared-header export pass',()=>{const page=read('norge.html');assert.doesNotMatch(page,/<header\b/i);assert.match(page,/role="banner" class="no-market-header"/);assert.match(page,/norge-catalog\.js\?v=/)});

import {marketEntry} from '../src/marketEntry.mjs';
test('root entry selects country and available course language, preserving auth/course/referral links',()=>{assert.equal(marketEntry(),'/academy/wybierz-kraj.html');assert.equal(marketEntry('?utm_source=x'),'/academy/wybierz-kraj.html?utm_source=x');assert.equal(marketEntry('?course=excel-skroty'),'/academy/index.html?course=excel-skroty');assert.equal(marketEntry('?ref=TA123456789012'),'/academy/index.html?ref=TA123456789012');assert.equal(marketEntry('','#kursy'),'/academy/index.html#kursy');assert.equal(marketEntry('?x=1','#type=recovery','#type=recovery'),'/konto?x=1#type=recovery');const page=read('wybierz-kraj.html');assert.match(page,/data-destination="PL" href="\/academy\/index\.html"/);assert.match(page,/id="pl" class="languages" aria-labelledby="pl-heading"/);assert.match(page,/href="#pl"/);assert.match(page,/href="#no"/);assert.match(page,/\.languages:target~#countries\{display:none\}/);assert.equal((page.match(/data-destination="PL"/g)||[]).length,1);for(const l of ['nb','pl','en'])assert.ok(page.includes('/academy/norge.html?lang='+l));assert.equal((page.match(/data-destination="NO"/g)||[]).length,3);assert.doesNotMatch(page,/<header\b/i);assert.doesNotMatch(read('index.html'),/aria-label="Kraj i język kursów"/);assert.doesNotMatch(read('norge.html'),/id="(?:country|language)"/);new vm.Script(page.match(/<script>\n([\s\S]*?)<\/script>/)[1]);});

test('Norwegian footer is concise in every language; course-specific scope stays visible',()=>{const page=read('norge.html');assert.doesNotMatch(page,/id="legal"|legal:'|Nie deklarujemy akredytacji|Ingen statlig godkjenning|No claim of state approval|Źródła sprawdzone/);assert.match(page,/Sama teoria nie stanowi dokumentacji/);assert.match(page,/Teoribevis alene/);assert.match(page,/Theory alone is not proof/);assert.match(page,/Wymagane dodatkowe szkolenie na konkretnym rusztowaniu/);for(const c of courses){assert.ok(Number.isInteger(c.priceNok)&&c.priceNok>0);assert.equal(c.published,false)};assert.doesNotMatch(page,/stripe|\/kup\?|checkout/i)});

test('every Norwegian course has its own native photographic cover and mobile rendition',()=>{
 const distinct=new Set();
 for(const course of courses){
  for(const width of [800,1600]){
   const file=fs.readFileSync(new URL('covers/norge/'+course.slug+'-'+width+'.webp',base));
   assert.equal(file.toString('ascii',0,4),'RIFF');assert.equal(file.toString('ascii',8,16),'WEBPVP8 ');
   assert.equal(file.readUInt16LE(26)&0x3fff,width);assert.equal(file.readUInt16LE(28)&0x3fff,width*9/16);
   if(width===1600)distinct.add(file.toString('base64'));
  }
 }
 assert.equal(distinct.size,courses.length);
});

const previewCopy={
 nb:{resume:'Jeg har allerede tilgang – gå til kurset',excerpt:'Utdrag fra første leksjon',preview:'Se kursplanen og et utdrag fra en leksjon',loading:'Sjekker påmelding …',exam:'Obligatorisk trinnprøve',final:'Slutteksamen'},
 pl:{resume:'Mam już dostęp – przejdź do nauki',excerpt:'Fragment pierwszej lekcji',preview:'Zobacz program i fragment lekcji',loading:'Sprawdzamy dostępność…',exam:'Obowiązkowy egzamin z działu',final:'Egzamin końcowy'},
 en:{resume:'I already have access – go to the course',excerpt:'First lesson excerpt',preview:'View the programme and a lesson excerpt',loading:'Checking availability…',exam:'Required exam for stage',final:'The final exam'}
};

test('catalogue separates purchase from previews and returning learners',()=>{
 const page=read('norge.html');
 for(const t of Object.values(previewCopy)){
  for(const key of ['resume','preview','loading'])assert.ok(page.includes(t[key]));
 }
 assert.ok(page.includes("const buy=elem('div',cardCopy[lang].loading"));
 assert.ok(page.includes('article.append(buy,page,resume)'));
 assert.doesNotMatch(page,/lekcja=/);
});

test('public programmes show prices, 30 titles without lesson links, 8 exams, final and correct practice form',()=>{
 const amounts={'no-lift-teori':632,'no-stillas-stiger-bruker':552,'no-fallsikring-teori':552,'no-sja-risikovurdering':392,'no-grunnleggende-hms':392,'no-internkontroll':632,'no-hms-for-ledere':792,'no-verneombud-40':3192};
 const forms={'no-lift-teori':'lift','no-stillas-stiger-bruker':'stillas','no-fallsikring-teori':'fallsikring'};
 for(const c of courses) for(const lang of ['nb','pl','en']){
  assert.equal(c.priceNok,amounts[c.slug]);assert.equal(c.publicProgramme,true);
  const page=read('norge/'+c.slug+'/'+lang+'.html');
  assert.ok(page.includes(new Intl.NumberFormat(lang).format(c.priceNok)+' NOK'));
  assert.equal((page.match(/<details\b/g)||[]).length,8);
  assert.equal((page.match(/<li>/g)||[]).length,30);
  const t=previewCopy[lang];
  const resume='<a class="course-start" href="/norge-pilot?kurs='+c.slug+'&amp;lang='+lang+'">'+t.resume+'</a>';
  assert.ok(page.indexOf(resume)>page.indexOf('data-no-offer='));
  assert.ok(page.includes('>'+t.loading+'</p>'));
  assert.ok(page.includes('<h2>'+t.excerpt+'</h2>'));
  assert.doesNotMatch(page,/lekcja=|<li>\s*<a\b/);
  let lesson=1;
  const blocks=Array.from(page.matchAll(/<details[^>]*>([\s\S]*?)<\/details>/g),m=>m[1]);
  assert.equal(blocks.length,8);
  for(const [i,block] of blocks.entries()){
   assert.ok(block.includes('<ol start="'+lesson+'">'));
   const titles=Array.from(block.matchAll(/<li>([^<]+)<\/li>/g),m=>m[1]);
   assert.ok(titles.length>0&&titles.every(title=>title.trim().length>0));
   lesson+=titles.length;
   assert.ok(block.endsWith('</ol><p class="stage-exam">'+t.exam+' '+(i+1)+'</p>'));
  }
  assert.equal(lesson,31);
  assert.ok(page.includes('</details><p class="final-exam">'+t.final));
  assert.doesNotMatch(page,/modelAnswer|correctOptionId|protectedAssessmentDraft/);
  if(forms[c.slug]){
   for(const formLang of ['nb','pl','en']){const form=forms[c.slug]+'-praksis-'+formLang+'.pdf';
   assert.ok(page.includes('/academy/forms/'+form));
   assert.ok(read('forms/'+form).startsWith('%PDF-'));}
   assert.ok(page.includes('kurs='+c.slug+'&amp;lang='+lang+'&amp;praktyka=1'));
  }else assert.doesNotMatch(page,/praktyka=1/);
 }
});

import {showOffers} from '../public/academy/norge-sale.mjs';

test('all eight matching offers replace loading labels with the correct checkout link',()=>{
 for(const [lang,t] of Object.entries(previewCopy)){
  const slots=courses.map(c=>({
   dataset:{noOffer:c.slug,noAmount:String(c.priceNok*100),noClosed:'closed'},
   textContent:t.loading,replaceChildren(a){this.textContent=a.textContent;this.link=a.href;}
  }));
  const doc={documentElement:{lang},getElementById:()=>null,querySelectorAll:()=>slots,createElement:()=>({})};
  const rows=courses.map(c=>({slug:c.slug,amount:c.priceNok*100,currency:'NOK',mode:'released'}));
  assert.equal(showOffers(rows,doc),8);
  for(const [i,c] of courses.entries()){
   assert.equal(slots[i].link,'/norge-kjop?kurs='+c.slug+'&lang='+lang);
   assert.ok(slots[i].textContent.includes(new Intl.NumberFormat(lang).format(c.priceNok)+' NOK'));
  }
  assert.equal(showOffers([],doc),0);
  assert.ok(slots.every(o=>o.textContent==='closed'));
 }
});

test('only a matching released offer shows checkout and invalid responses remove stale links',()=>{
 for(const lang of ['nb','pl','en']){
  const status={textContent:'initial'};
  const slots=courses.map(c=>({
   dataset:{noOffer:c.slug,noAmount:String(c.priceNok*100)},
   textContent:'closed',replaceChildren(a){this.textContent=a.textContent;this.link=a.href;}
  }));
  const doc={documentElement:{lang},getElementById:()=>status,querySelectorAll:()=>slots,createElement:()=>({})};
  for (const c of courses){
   const row={slug:c.slug,amount:c.priceNok*100,currency:'NOK',mode:'released'};
   const programme=read('norge/'+c.slug+'/'+lang+'.html');
   assert(programme.includes('data-no-offer="'+c.slug+'" data-no-amount="'+row.amount+'"'));
   assert.doesNotMatch(programme,/wszystkich ośmiu kursów|alle åtte kursene|all eight courses/i);
   assert.equal(showOffers([row],doc),1);
   const open=slots.filter(o=>o.textContent!=='closed');
   assert.equal(open.length,1);
   assert.equal(open[0].link,'/norge-kjop?kurs='+c.slug+'&lang='+lang);
   assert(open[0].textContent.includes(new Intl.NumberFormat(lang).format(c.priceNok)+' NOK'));
   for(const rows of [[{...row,amount:row.amount+1}],[{...row,currency:'PLN'}],[{...row,mode:'pilot'}],[{...row,mode:'closed'}],[null],null,[]]){
    assert.equal(showOffers(rows,doc),0);
    assert(slots.every(o=>o.textContent==='closed'));
    assert.equal(status.textContent,'initial');
   }
  }
 }
});

test('all localised lesson titles and stages match the public outline and explain completion',()=>{
 const outlines=JSON.parse(read('../../content/norway-public-programmes.json'));
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 assert.equal(outlines.length,24);
 for(const c of courses) for(const lang of ['nb','pl','en']){
  const page=read('norge/'+c.slug+'/'+lang+'.html');
  const expected=outlines.find(p=>p.slug===c.slug&&p.locale===lang);
  assert.ok(page.includes('<h1>'+escape(c.title[lang])+'</h1>'));
  const actual=Array.from(page.matchAll(/<details[^>]*>([\s\S]*?)<\/details>/g),([_,html],index)=>
   Array.from(html.matchAll(/<li>([^<]+)<\/li>/g),m=>[index+1,m[1]])).flat();
  assert.deepEqual(actual,expected.lessons.map(([n,title])=>[n,escape(title)]));
  assert.match(page,/<p class="final-exam">[^<]*\b16\b[^<]*\b13\b/);
  assert.equal(page.includes('class="written-review"'),['no-sja-risikovurdering','no-hms-for-ledere'].includes(c.slug));
 }
});
