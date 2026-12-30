import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { workplaceCourse, formLanguages } from '../public/academy/norge-practice.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const academy=path.join(root,'public/academy');
const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(academy,'norge-catalog.js'),'utf8'),context);
const courses=context.window.TA_NORWAY_CATALOG;
const samples=JSON.parse(fs.readFileSync(path.join(root,'content/norway-public-programmes.json'),'utf8'));
const coverDescriptions=JSON.parse(fs.readFileSync(path.join(root,'content/norway-programme-cover-alt.json'),'utf8'));
const languages=formLanguages;
const text={
 nb:{back:'Tilbake til alle kurs',begin:'Jeg har allerede tilgang – gå til kurset',loading:'Sjekker påmelding …',price:'Totalpris',status:'Påmeldingen til dette kurset er stengt.',program:'Kursprogram',stage:'Trinn',lesson:'Utdrag fra første leksjon',exam:'Obligatorisk trinnprøve',final:'Slutteksamen består av 16 spørsmål fra alle åtte trinn. Du må ha minst 13 riktige svar for å bestå.',path:'Fullfør leksjonene i rekkefølge. Du må svare riktig på alle spørsmålene i hver trinnprøve. Svarer du feil, kan du lese forklaringen og prøve igjen. Når du har bestått alle åtte trinnprøvene, åpnes slutteksamen.',sjaReview:'Før siste trinnprøve skal du skrive en sikker jobb-analyse for oppgaven du får tildelt. En fagperson må godkjenne besvarelsen.',managementReview:'Før siste trinnprøve skal du lage en handlingsplan for virksomheten i oppgaven. En fagperson må godkjenne besvarelsen.',example:'Eksempel fra arbeidshverdagen',practice:'Praksis på arbeidsplassen',form:'Last ned praksisskjema (PDF)',upload:'Praksis på deltakerkontoen',source:'Arbeidstilsynet',open:'Åpne deltakerkontoen',stages:'trinn',lessons:'leksjoner'},
 pl:{back:'Cofnij do wszystkich kursów',begin:'Mam już dostęp – przejdź do nauki',loading:'Sprawdzamy dostępność…',price:'Cena brutto',status:'Zapisy na ten kurs są zamknięte.',program:'Program kursu',stage:'Dział',lesson:'Fragment pierwszej lekcji',exam:'Obowiązkowy egzamin z działu',final:'Egzamin końcowy obejmuje 16 pytań z ośmiu działów. Do zaliczenia potrzebujesz co najmniej 13 poprawnych odpowiedzi.',path:'Przechodź przez lekcje po kolei. Po każdym dziale odpowiedz poprawnie na wszystkie pytania testowe. W razie błędu przeczytaj wyjaśnienie i spróbuj ponownie. Po zaliczeniu ośmiu działów otworzysz egzamin końcowy.',sjaReview:'Przed testem z ostatniego działu przygotujesz pisemną analizę bezpiecznej pracy dla przydzielonej sytuacji. Pracę musi zaakceptować osoba oceniająca.',managementReview:'Przed testem z ostatniego działu opracujesz plan działań dla przydzielonej firmy. Pracę musi zaakceptować osoba oceniająca.',example:'Przykład z pracy',practice:'Praktyka u pracodawcy',form:'Pobierz formularz praktyki (PDF)',upload:'Praktyka na koncie kursanta',source:'Arbeidstilsynet',open:'Przejdź do konta kursanta',stages:'działów',lessons:'lekcji'},
 en:{back:'Back to all courses',begin:'I already have access – go to the course',loading:'Checking availability…',price:'Total price',status:'Enrolment for this course is closed.',program:'Course programme',stage:'Stage',lesson:'First lesson excerpt',exam:'Required exam for stage',final:'The final exam has 16 questions covering all eight stages. You need at least 13 correct answers to pass.',path:'Complete the lessons in order. You need to answer every question correctly on each stage test. If you make a mistake, read the explanation and try again. Passing all eight tests unlocks the final exam.',sjaReview:'Before the last stage test, write a job safety analysis for the scenario you receive. A reviewer must approve your submission.',managementReview:'Before the last stage test, prepare an action plan for the company in your assigned case. A reviewer must approve your submission.',example:'Workplace example',practice:'Workplace practice',form:'Download the practice form (PDF)',upload:'Practice in the learner account',source:'Norwegian Labour Inspection Authority',open:'Open learner account',stages:'stages',lessons:'lessons'}
};
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function url(course,lang){return '/academy/norge/'+course.slug+'/'+lang+'.html'}
function programme(c,lang){
 const t=text[lang],topic=workplaceCourse(c.slug),sample=samples.find(s=>s.slug===c.slug&&s.locale===lang);
 if(sample?.lessons.length!==30||sample.concepts.length!==3||!c.publicProgramme||!Number.isInteger(c.priceNok))throw Error(c.slug+' '+lang);
 const portfolio='/norge-pilot?kurs='+c.slug+'&amp;lang='+lang;
 const listing='/academy/norge.html?lang='+lang;
 const review=c.slug==='no-sja-risikovurdering'?t.sjaReview:c.slug==='no-hms-for-ledere'?t.managementReview:'';
 const stages=c.stages[lang].map((stage,i)=>{
   const lessons=sample.lessons.map(([n,label],index)=>({n,label,index})).filter(l=>l.n===i+1);
   if(!lessons.length)throw Error('Empty stage '+c.slug);
   return '<details'+(i===0?' open':'')+'><summary>'+t.stage+' '+(i+1)+' · '+escape(stage)+'</summary><ol start="'+(lessons[0].index+1)+'">'+lessons.map(l=>'<li>'+escape(l.label)+'</li>').join('')+'</ol><p class="stage-exam">'+t.exam+' '+(i+1)+'</p></details>';
 }).join('\n');
 const concepts=sample.concepts.map(block=>{const [title,...body]=block.split('\n');return '<h3>'+escape(title)+'</h3><p>'+escape(body.join(' '))+'</p>'}).join('\n');
 const practice=topic?'<section class="panel"><h2>'+t.practice+'</h2><p>'+escape(topic[lang].rule)+'</p><p>'+t.form+'</p><div class="actions">'+Object.entries(formLanguages).map(([code,label])=>'<a lang="'+code+'" hreflang="'+code+'" href="/academy/forms/'+topic.form+'-praksis-'+code+'.pdf">'+label+' (PDF)</a>').join('')+'</div><div class="actions"><a href="'+portfolio+'&amp;praktyka=1">'+t.upload+'</a></div></section>':'';
 const cover='/academy/covers/norge/'+c.slug+'-1600.webp';
 const alt=escape(coverDescriptions[c.slug][lang]);
 if(!alt.trim())throw Error('Missing cover description for '+c.slug+' '+lang);
 const share='<meta property="og:image" content="https://trenerki.com'+cover+'"><meta property="og:image:alt" content="'+alt+'">';
 const alternate=Object.keys(languages).map(l=>'<link rel="alternate" hreflang="'+l+'" href="https://trenerki.com'+url(c,l)+'">').join('');
 const languageNav=Object.entries(languages).map(([l,label])=>l===lang?'<span lang="'+l+'" aria-current="page">'+label+'</span>':'<a href="'+url(c,l)+'" lang="'+l+'" hreflang="'+l+'">'+label+'</a>').join('');
 return '<!doctype html>\n<html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+escape(c.title[lang])+' · Trenerki Norge</title><meta name="description" content="'+escape(c.description[lang])+'"><link rel="canonical" href="https://trenerki.com'+url(c,lang)+'">'+alternate+share+'<link rel="stylesheet" href="/academy/norge-programme.css?v=20261230"></head><body>'+
 '<div role="banner" class="programme-head"><div class="wrap top"><a class="brand" href="'+listing+'">TRENERKI ACADEMY · NORGE</a><nav>'+languageNav+'</nav></div></div><main class="wrap"><div class="hero"><div><a class="course-back" href="'+listing+'">‹ '+t.back+'</a><h1>'+escape(c.title[lang])+'</h1><p>'+escape(c.description[lang])+'</p><p class="price">'+t.price+' · '+new Intl.NumberFormat(lang).format(c.priceNok)+' NOK</p><p class="sub" role="status" data-no-offer="'+c.slug+'" data-no-amount="'+(c.priceNok*100)+'" data-no-closed="'+t.status+'">'+t.loading+'</p><a class="course-start" href="'+portfolio+'">'+t.begin+'</a></div><img width="1600" height="900" src="/academy/covers/norge/'+c.slug+'-1600.webp" srcset="/academy/covers/norge/'+c.slug+'-800.webp 800w, /academy/covers/norge/'+c.slug+'-1600.webp 1600w" sizes="(max-width:780px) 95vw, 50vw" alt="'+alt+'"></div>'+
 '<div class="body"><section class="panel curriculum"><h2>'+t.program+'</h2><p class="sub">8 '+t.stages+' · 30 '+t.lessons+'</p><p>'+t.path+'</p>'+(review?'<p class="written-review">'+review+'</p>':'')+stages+'<p class="final-exam">'+t.final+'</p></section><div><section class="panel"><h2>'+t.lesson+'</h2>'+concepts+'<h3>'+t.example+'</h3>'+sample.example.split(/\n\s*\n/).map(p=>'<p>'+escape(p)+'</p>').join('')+'</section>'+practice+'</div></div></main>'+
 '<footer><div class="wrap"><a href="'+portfolio+'">'+t.open+'</a><a href="'+escape(topic?.source||c.source)+'">'+t.source+'</a></div></footer><script type="module" src="/academy/norge-sale.mjs?v=20261215-cta"></script></body></html>\n';
}
const paths=[];
for(const c of courses) for(const lang of Object.keys(languages)){
 const dest=path.join(root,'public',url(c,lang));
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 fs.writeFileSync(dest,programme(c,lang));paths.push(url(c,lang));
}
const sitemap=path.join(root,'public/sitemap.xml');
const source=fs.readFileSync(sitemap,'utf8');
const links=['/academy/norge.html',...paths].filter(p=>!source.includes('<loc>https://trenerki.com'+p+'</loc>'));
if(links.length)fs.writeFileSync(sitemap,source.replace('</urlset>',links.map(p=>' <url><loc>https://trenerki.com'+p+'</loc></url>').join('\n')+'\n</urlset>'));

const listingFile=path.join(academy,'norge.html');
const listingSource=fs.readFileSync(listingFile,'utf8');
const fallback=courses.map(c=>'<li><a href="'+url(c,'nb')+'">'+escape(c.title.nb)+'</a> · '+new Intl.NumberFormat('nb').format(c.priceNok)+' NOK</li>').join('');
fs.writeFileSync(listingFile,listingSource.replace(/<noscript>[\s\S]*?<\/noscript>/,'<noscript><h2>Kursprogrammer for Norge</h2><ul>'+fallback+'</ul></noscript>'));
