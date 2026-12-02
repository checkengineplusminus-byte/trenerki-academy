import * as __test_fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {EMPTY,cents,scaled,validDate,invoiceTotals,expectedInvoiceLines,journalTotals,parseBankCSV,BANK_TEMPLATE,balanceReport,inspect,invoiceHTML,reverseJournal} from '../src/accounting/lab-core.js';
const invoice=(kind='sale',unit=100000)=>({id:kind,kind,status:'issued',number:kind==='sale'?'CW/FV/1':'CW/ZAK/1',date:'2026-11-01',due:'2026-11-15',party:'Firma testowa',seller:'Moja firma',lines:[{label:'Usługa',qty_milli:1000,unit_cents:unit,tax_code:'23'}]});
test('Kwoty w groszach bez utraty 0,1 + 0,2',()=>assert.equal(cents('0,1')+cents('0,2'),30));
test('Polskie grupowanie i kwota ujemna',()=>assert.equal(cents('-1 234,56'),-123456));
test('Odrzucenie separatorów mieszanych i nadmiarowych miejsc',()=>{assert.throws(()=>cents('1.234,56'));assert.throws(()=>cents('1,005'));assert.throws(()=>cents('=1+2'));});
test('Ilość do trzech miejsc',()=>assert.equal(scaled('1,125',3),1125));
test('Rzeczywiste daty i lata przestępne',()=>{assert.equal(validDate('2026-02-29'),false);assert.equal(validDate('2028-02-29'),true);assert.equal(validDate('2026-13-01'),false);});
test('1000 netto + 230 VAT = 1230 brutto',()=>{const i=invoiceTotals(invoice());assert.equal(i.gross_cents,123000);assert.equal(i.tax_cents,23000);});
test('Zaokrąglenie pozycji pół grosza w górę',()=>{const i=invoice();i.lines[0].qty_milli=500;i.lines[0].unit_cents=1;assert.equal(invoiceTotals(i).net_cents,1);});
test('0, ZW i NP pozostają odrębnymi kodami',()=>{for(const code of ['0','ZW','NP']){const i=invoice();i.lines[0].tax_code=code;const out=invoiceTotals(i);assert.equal(out.tax_cents,0);assert.equal(out.lines[0].tax_code,code);}});
test('Brak sztucznej stawki podatku',()=>{const i=invoice();i.lines[0].tax_code='27';assert.throws(()=>invoiceTotals(i));});
test('Model księgowania faktury jest zbilansowany',()=>{for(const i of [invoice(),invoice('purchase',20000)]){const t=journalTotals({lines:expectedInvoiceLines(i)});assert.equal(t.debit,t.credit);assert.equal(t.debit,invoiceTotals(i).gross_cents);}});
test('Import szablonu CSV',()=>{const x=parseBankCSV(BANK_TEMPLATE);assert.equal(x.rows.length,2);assert.equal(x.errors.length,0);assert.equal(x.rows[1].amount_cents,-24600);});
test('Import BOM, cudzysłowów, średnika wewnątrz opisu',()=>{const x=parseBankCSV('\ufeffid;data;kwota;opis\r\nX;2026-11-01;12,50;"Opis; z ""cytatem"""\r\n');assert.equal(x.rows[0].description,'Opis; z "cytatem"');});
test('Import CSV rozdzielanego przecinkami',()=>assert.equal(parseBankCSV('id,data,kwota,opis\nX,2026-11-01,12.50,Opis').rows[0].amount_cents,1250));
test('Błędny dzień jest wskazany w wierszu',()=>{const x=parseBankCSV('id;data;kwota;opis\nX;2026-02-30;5;Opis');assert.equal(x.errors[0].row,2);assert.equal(x.rows.length,0);});
test('Identyczny import pomija duplikaty',()=>{const a=parseBankCSV(BANK_TEMPLATE).rows,b=parseBankCSV(BANK_TEMPLATE,a);assert.equal(b.rows.length,0);assert.equal(b.skipped,2);});
test('Ten sam identyfikator z inną kwotą jest błędem',()=>{const a=parseBankCSV(BANK_TEMPLATE).rows,b=parseBankCSV(BANK_TEMPLATE.replace('1230,00','1200,00'),a);assert.equal(b.errors.length,1);});
test('Odrzucenie uszkodzonego CSV i nadmiarowej kolumny',()=>{assert.throws(()=>parseBankCSV('id;data;kwota;opis\nA;2026-11-01;1;"brak'));assert.throws(()=>parseBankCSV('data;kwota;opis'));assert.equal(parseBankCSV('id;data;kwota;opis\nA;2026-11-01;1;X;Y').errors.length,1);});
test('Szkic nie jest ujmowany w obrotach',()=>{const s=EMPTY();s.journals.push({id:'j',status:'draft',lines:[{account:'130',debit:100,credit:0}]});assert.equal(balanceReport(s).debit,0);assert.ok(inspect(s).some(x=>x.severity==='błąd'));});
test('Zatwierdzony niezbilansowany dekret jest zgłaszany i nie zmienia danych',()=>{const s=EMPTY();s.journals.push({id:'j-unbalanced',status:'posted',source_type:'manual',source_id:'',lines:[{account:'130',debit:10000,credit:0},{account:'800',debit:0,credit:9000}]});const before=JSON.stringify(s);assert.ok(inspect(s).some(x=>x.code==='posted_unbalanced'&&x.id==='j-unbalanced'&&x.severity==='błąd'));assert.equal(JSON.stringify(s),before);});
test('Ujemna kwota zatwierdzonego dekretu jest wyraźnie wykrywana',()=>{const s=EMPTY();s.journals.push({id:'j-negative',status:'posted',source_type:'manual',source_id:'',lines:[{account:'130',debit:-100,credit:0},{account:'800',debit:0,credit:100}]});assert.ok(inspect(s).some(x=>x.code==='posted_invalid_amount'&&x.id==='j-negative'));});
test('Poprawny dekret nie otrzymuje fałszywego alarmu o niezbilansowaniu',()=>{const s=EMPTY();s.journals.push({id:'j-correct',status:'posted',source_type:'manual',source_id:'',lines:[{account:'130',debit:10000,credit:0},{account:'800',debit:0,credit:10000}]});assert.equal(inspect(s).filter(x=>['posted_unbalanced','posted_invalid_amount'].includes(x.code)).length,0);});

function fullScenario(){const s=EMPTY();s.invoices=[invoiceTotals(invoice()),invoiceTotals(invoice('purchase',20000))];s.bank=parseBankCSV(BANK_TEMPLATE).rows;s.matches=s.invoices.map((i,n)=>({id:'m'+n,invoice_id:i.id,bank_id:s.bank[n].id,amount_cents:i.gross_cents}));s.journals=s.invoices.map(i=>({id:'j'+i.id,status:'posted',date:i.date,source_type:'invoice',source_id:i.id,lines:expectedInvoiceLines(i)}));s.journals.push({id:'jb1',status:'posted',date:s.bank[0].date,source_type:'bank',source_id:s.bank[0].id,lines:[{account:'130',debit:123000,credit:0},{account:'201',debit:0,credit:123000}]},{id:'jb2',status:'posted',date:s.bank[1].date,source_type:'bank',source_id:s.bank[1].id,lines:[{account:'202',debit:24600,credit:0},{account:'130',debit:0,credit:24600}]});return s;}
test('Cały scenariusz: wynik 800, VAT 184, bank 984',()=>{const r=balanceReport(fullScenario());assert.equal(r.profit,80000);assert.equal(r.vat,18400);assert.equal(r.bank,98400);assert.equal(r.ledgerBank,98400);assert.equal(r.receivable,0);assert.equal(r.payable,0);assert.equal(r.debit,r.credit);});
test('Anielka nie zgłasza uwag do poprawnego scenariusza',()=>assert.equal(inspect(fullScenario()).length,0));
test('Równość Wn i Ma nie ukrywa błędnego konta',()=>{const s=fullScenario();s.journals[0].lines[1].account='800';assert.ok(inspect(s).some(x=>x.code==='invoice_accounts'));});
test('Ponowne zaliczenie przelewu do przychodów jest wykryte',()=>{const s=fullScenario();s.journals[2].lines[1].account='700';assert.ok(inspect(s).some(x=>x.code==='bank_accounts'));});
test('Storno zachowuje oryginał i odwraca sumy',()=>{const s=fullScenario(),j=s.journals[0],copy=JSON.stringify(j),r=reverseJournal(j,'2026-11-06');assert.equal(r.lines[0].credit,j.lines[0].debit);assert.equal(JSON.stringify(j),copy);s.journals.push(r);assert.ok(inspect(s).some(x=>x.code==='unposted_invoice'));});
test('Wydruk nie wykonuje HTML kontrahenta',()=>{const i=invoice();i.party='<script>alert(1)</script>';const html=invoiceHTML(i);assert.ok(!html.includes('<script>alert'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('DOKUMENT ĆWICZENIOWY'));});
test('Import z pustymi wierszami nie tworzy pustych transakcji',()=>assert.equal(parseBankCSV('\n'+BANK_TEMPLATE+'\n').rows.length,2));

import {SCENARIO_ID,CLASS_KINDS,readScenario,readScenarioAnswers,withScenarioAnswer,checkScenarioAnswer,scenarioSummary} from '../src/accounting/simulator-core.js';

const kinds=Object.keys(CLASS_KINDS);
const fakeManifest={id:SCENARIO_ID,documents:Array.from({length:36},(_,i)=>({
 id:'D'+String(i+1).padStart(2,'0'),date:'2026-01-15',title:'Fikcyjny dokument '+(i+1),
 kind:kinds[i%kinds.length],amount_pln:i+1,fictional:true,source_verification:'training_only'
}))};
test('Manifest 36 dokumentów: ID, źródła i brak duplikatów',()=>{
 assert.equal(readScenario(fakeManifest).documents.length,36);
 assert.throws(()=>readScenario({...fakeManifest,documents:fakeManifest.documents.slice(1)}));
 assert.throws(()=>readScenario({...fakeManifest,documents:[...fakeManifest.documents.slice(0,35),fakeManifest.documents[0]]}));
 assert.throws(()=>readScenario({...fakeManifest,documents:fakeManifest.documents.map((d,i)=>i===0?{...d,fictional:false}:d)}));
});
test('Dwie uzasadnione role jednego fikcyjnego dokumentu liczą się także dla wcześniej zapisanych decyzji',()=>{
 const manifest=structuredClone(fakeManifest);
 const doc=manifest.documents[0];
 doc.alternative_kinds=['closing'];
 doc.classification_note='Ta fikcyjna karta ma dwie role określone w ramach ćwiczenia.';
 readScenario(manifest);
 for(const kind of [doc.kind,'closing']){
  assert.equal(checkScenarioAnswer(doc,kind).correct,true);
  assert.equal(checkScenarioAnswer(doc,kind).message,doc.classification_note);
  assert.equal(scenarioSummary(manifest,{[doc.id]:kind}).correct,1);
 }
 assert.equal(checkScenarioAnswer(doc,'payroll').correct,false);
 assert.equal(checkScenarioAnswer(fakeManifest.documents[0],'closing').correct,false);
 for(const invalid of [['unknown'],[doc.kind],['closing','closing'],'closing']){
  assert.throws(()=>readScenario({...manifest,documents:[{...doc,alternative_kinds:invalid},...manifest.documents.slice(1)]}));
 }
});
test('Błędne kategorie są odrzucane przed zapisem, odpowiedź na koncie jest izolowana od oryginału',()=>{
 const base={schema_version:1,invoices:[],bank:[],journals:[],matches:[]};
 assert.throws(()=>withScenarioAnswer(base,fakeManifest,'D01','admin'));
 assert.throws(()=>withScenarioAnswer(base,fakeManifest,'D37','formal'));
 const next=withScenarioAnswer(base,fakeManifest,'D01',fakeManifest.documents[0].kind);
 assert.equal(base.simulator_attempts_v1,undefined);
 assert.equal(readScenarioAnswers(next).D01,fakeManifest.documents[0].kind);
 assert.equal(checkScenarioAnswer(fakeManifest.documents[0],readScenarioAnswers(next).D01).correct,true);
 assert.equal(checkScenarioAnswer(fakeManifest.documents[0],'invalid').valid,false);
 assert.equal(readScenarioAnswers({...next,simulator_attempts_v1:{scenario_id:'inny',answers:{D01:'formal'}}}).D01,undefined);
});
test('Różne źródła dokumentów nie są traktowane jako drugie przepływy',()=>{
 const scenario={...fakeManifest,documents:fakeManifest.documents.map((d,i)=>i===0?{...d,kind:'bank_in',amount_pln:60000}:
 i===1?{...d,kind:'formal',amount_pln:60000}:i===2?{...d,kind:'bank_out',amount_pln:5000}:
 {...d,kind:'purchase',amount_pln:300})};
 const r=scenarioSummary(scenario);
 assert.equal(r.bankIn,60000);assert.equal(r.bankOut,5000);assert.equal(r.bankNet,55000);
 assert.equal(r.attempted,0);assert.equal(r.correct,0);
});
test('Odpowiedzi w prywatnym biurze można poprawiać bez oznaczania etapu jako ukończony',()=>{
 const base={schema_version:1,invoices:[],bank:[],journals:[],matches:[]};
 const a=withScenarioAnswer(base,fakeManifest,'D01','bank_out');
 const b=withScenarioAnswer(a,fakeManifest,'D01','formal');
 assert.equal(scenarioSummary(fakeManifest,readScenarioAnswers(a)).attempted,1);
 assert.equal(scenarioSummary(fakeManifest,readScenarioAnswers(a)).correct,0);
 assert.equal(scenarioSummary(fakeManifest,readScenarioAnswers(b)).correct,1);
 assert.equal(scenarioSummary(fakeManifest,readScenarioAnswers(b)).total,36);
});


import {readBankExercise,withBankExercise,checkBankExercise} from '../src/accounting/simulator-core.js';
const bankCase={...fakeManifest,documents:fakeManifest.documents.map((d,i)=>
 i===0?{...d,kind:'bank_in',amount_pln:94000}:
 i===1?{...d,kind:'bank_out',amount_pln:33900}:
 {...d,kind:'formal',amount_pln:94000})};
const bankAnswer={bank_in_cents:9400000,bank_out_cents:3390000,bank_net_cents:6010000};
test('Ćwiczenie bankowe liczy wyłącznie przelewy, nie faktury i inne dowody',()=>{
 const p=checkBankExercise(bankCase,bankAnswer);
 assert.equal(p.attempted,true);assert.equal(p.correct,true);
 assert.equal(p.consistent,true);assert.equal(p.checks.length,3);
});
test('Ćwiczenie rozróżnia błąd w jednej z trzech kwot',()=>{
 const p=checkBankExercise(bankCase,{...bankAnswer,bank_out_cents:3390001});
 assert.equal(p.correct,false);assert.equal(p.consistent,false);
 assert.deepEqual(p.checks.filter(x=>!x.correct).map(x=>x.key),['bank_out_cents']);
});
test('Niezgodne saldo netto nie przejdzie pomimo poprawnych wpływów i wypływów',()=>{
 const p=checkBankExercise(bankCase,{...bankAnswer,bank_net_cents:0});
 assert.equal(p.correct,false);assert.equal(p.consistent,false);
 assert.deepEqual(p.checks.filter(x=>!x.correct).map(x=>x.key),['bank_net_cents']);
});
test('Niedozwolone wartości i ujemne wypływy są odrzucane bez zapisu',()=>{
 const s=EMPTY();
 for(const wrong of [
  {...bankAnswer,bank_in_cents:-1},{...bankAnswer,bank_out_cents:-3390000},
  {...bankAnswer,bank_net_cents:NaN},{...bankAnswer,bank_in_cents:Infinity},
  {...bankAnswer,bank_in_cents:'94000'},{...bankAnswer,bank_out_cents:1e14}
 ])assert.throws(()=>withBankExercise(s,bankCase,wrong));
 assert.equal(readBankExercise(s),null);
});
test('Zapis uzgodnienia nie modyfikuje dziennika ani wcześniejszych klasyfikacji',()=>{
 const s=withScenarioAnswer(EMPTY(),bankCase,'D01','bank_in');
 const original=JSON.stringify(s);
 const next=withBankExercise(s,bankCase,bankAnswer);
 assert.equal(JSON.stringify(s),original);
 assert.equal(readScenarioAnswers(next).D01,'bank_in');
 assert.equal(next.journals.length,0);
 assert.deepEqual(readBankExercise(next),{...bankAnswer,attempts:1});
 const corrected=withBankExercise(next,bankCase,{...bankAnswer,bank_net_cents:0});
 assert.equal(readBankExercise(corrected).attempts,2);
 assert.equal(checkBankExercise(bankCase,readBankExercise(corrected)).correct,false);
 assert.equal(checkBankExercise(bankCase,readBankExercise(next)).correct,true);
});
test('Odczyt z innego manifestu lub uszkodzonego stanu nie jest zaliczany',()=>{
 const s=withBankExercise(EMPTY(),bankCase,bankAnswer);
 assert.equal(readBankExercise({...s,simulator_bank_exercise_v1:{
  ...s.simulator_bank_exercise_v1,scenario_id:'inna-firma'}}),null);
 assert.equal(readBankExercise({...s,simulator_bank_exercise_v1:{
  ...s.simulator_bank_exercise_v1,bank_in_cents:'94000'}}),null);
 assert.equal(checkBankExercise(bankCase,readBankExercise({})).attempted,false);
});
test('Ujemna zmiana banku może być poprawnym wynikiem',()=>{
 const month={...bankCase,documents:bankCase.documents.map((d,i)=>i===0?{...d,amount_pln:100}:i===1?{...d,amount_pln:250}:d)};
 const result=checkBankExercise(month,{bank_in_cents:10000,bank_out_cents:25000,bank_net_cents:-15000});
 assert.equal(result.correct,true);
});


import {readJournalPractice,readJournalAttempts,withJournalAttempt,checkJournalAttempt,journalPracticeSummary} from '../src/accounting/simulator-core.js';
const pair=(debit,credit,amount)=>[{account:debit,debit_cents:amount,credit_cents:0},{account:credit,debit_cents:0,credit_cents:amount}];
const sampleJournalManifest={...fakeManifest,journal_practice_v1:{
 version:1,currency:'PLN',accounts:{130:'Rachunek bankowy',800:'Kapitał własny',201:'Należności'},
 entries:Object.fromEntries(fakeManifest.documents.map((d,i)=>[d.id,{
  lines:i===0?pair('130','800',6000000):i===2?
   [...pair('201','800',1600000),...pair('130','201',800000)]:[],
  explanation:'Fikcyjne zadanie księgowe, bez potwierdzenia podatków.'
 }]))
}};
test('Wzorzec chroniony: dokładnie 36 kompletnych zbilansowanych dokumentów',()=>{
 const m=readJournalPractice(sampleJournalManifest);
 assert.equal(Object.keys(m.entries).length,36);
 assert.deepEqual(m.entries.D01.lines,pair('130','800',6000000));
 assert.equal(m.entries.D02.lines.length,0);
 assert.equal(journalPracticeSummary(sampleJournalManifest,{}).reference_posts,2);
});
test('Błędny klucz wzorcowy, nieznane konto i nierównowaga są blokowane',()=>{
 const copy=structuredClone(sampleJournalManifest);delete copy.journal_practice_v1.entries.D36;
 assert.throws(()=>readJournalPractice(copy));
 const unknown=structuredClone(sampleJournalManifest);unknown.journal_practice_v1.entries.D01.lines[0].account='999';
 assert.throws(()=>readJournalPractice(unknown));
 const unbalanced=structuredClone(sampleJournalManifest);unbalanced.journal_practice_v1.entries.D03.lines[0].debit_cents++;
 assert.throws(()=>readJournalPractice(unbalanced));
});
test('Kursant zapisuje prawidłowy dekret w osobnej przestrzeni bez zmiany dziennika',()=>{
 const base=EMPTY(),before=JSON.stringify(base),expected=sampleJournalManifest.journal_practice_v1.entries.D01.lines;
 const next=withJournalAttempt(base,sampleJournalManifest,'D01',expected);
 assert.equal(JSON.stringify(base),before);
 assert.equal(next.journals.length,0);
 assert.equal(checkJournalAttempt(sampleJournalManifest,'D01',readJournalAttempts(next,sampleJournalManifest).D01).correct,true);
 assert.equal(readJournalAttempts(next,sampleJournalManifest).D01.tries,1);
});
test('Dekret zbilansowany, ale na błędnych kontach nie zostaje zaliczony',()=>{
 const wrong=pair('130','201',6000000);
 const state=withJournalAttempt(EMPTY(),sampleJournalManifest,'D01',wrong);
 const result=checkJournalAttempt(sampleJournalManifest,'D01',readJournalAttempts(state,sampleJournalManifest).D01);
 assert.equal(result.balanced,true);assert.equal(result.correct,false);
});
test('Dekret Wn ≠ Ma pozostaje próbą wymagającą korekty',()=>{
 const wrong=[{account:'130',debit_cents:6000000,credit_cents:0}];
 const state=withJournalAttempt(EMPTY(),sampleJournalManifest,'D01',wrong);
 const result=checkJournalAttempt(sampleJournalManifest,'D01',readJournalAttempts(state,sampleJournalManifest).D01);
 assert.equal(result.balanced,false);assert.equal(result.correct,false);
});
test('Brak dekretu jest poprawny dla dowodu formalnego, a nie dla wpłaty',()=>{
 const a=withJournalAttempt(EMPTY(),sampleJournalManifest,'D02',[]);
 const b=withJournalAttempt(a,sampleJournalManifest,'D01',[]);
 const answers=readJournalAttempts(b,sampleJournalManifest);
 assert.equal(checkJournalAttempt(sampleJournalManifest,'D02',answers.D02).correct,true);
 assert.equal(checkJournalAttempt(sampleJournalManifest,'D01',answers.D01).correct,false);
 assert.deepEqual(journalPracticeSummary(sampleJournalManifest,answers),{total:36,attempted:2,correct:1,reference_posts:2});
});
test('Czterowierszowy rozrachunek zaliczki nie przechodzi po pominięciu części',()=>{
 const full=sampleJournalManifest.journal_practice_v1.entries.D03.lines;
 const a=withJournalAttempt(EMPTY(),sampleJournalManifest,'D03',full.slice(0,2));
 const b=withJournalAttempt(a,sampleJournalManifest,'D03',full);
 assert.equal(checkJournalAttempt(sampleJournalManifest,'D03',readJournalAttempts(a,sampleJournalManifest).D03).correct,false);
 assert.equal(checkJournalAttempt(sampleJournalManifest,'D03',readJournalAttempts(b,sampleJournalManifest).D03).correct,true);
 assert.equal(readJournalAttempts(b,sampleJournalManifest).D03.tries,2);
});
test('Nieprawidłowe i zbyt długie zapisy odrzucamy bez naruszania stanu',()=>{
 const base=EMPTY();
 for(const lines of [[{account:'999',debit_cents:5,credit_cents:0}],
 [{account:'130',debit_cents:5,credit_cents:5}],
 [{account:'130',debit_cents:-1,credit_cents:0}],
 [{account:'130',debit_cents:NaN,credit_cents:0}],
 Array(9).fill({account:'130',debit_cents:100,credit_cents:0})])
  assert.throws(()=>withJournalAttempt(base,sampleJournalManifest,'D01',lines));
 assert.throws(()=>withJournalAttempt(base,sampleJournalManifest,'D37',[]));
 assert.equal(base.simulator_journal_attempts_v1,undefined);
});
test('Zmiana scenariusza nie przejmuje zapisów innego wariantu',()=>{
 const next=withJournalAttempt(EMPTY(),sampleJournalManifest,'D01',pair('130','800',6000000));
 const changed={...next,simulator_journal_attempts_v1:{...next.simulator_journal_attempts_v1,scenario_id:'inna-firma'}};
 assert.deepEqual(readJournalAttempts(changed,sampleJournalManifest),{});
});


test('Konflikt CAS daje pobranie niezapisanego stanu bez nadpisywania nowszej wersji',async()=>{
 const {mountLab}=await import('../src/accounting/lab-ui.js');
 const originalWindow=globalThis.window,originalDocument=globalThis.document;
 const originalStorage=globalThis.localStorage;
 const originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL;
 const wsFixture={id:'synthetic-lab',name:'Fikcyjna firma',version:3,
  updated_at:'2026-11-14T12:00:00Z',state:EMPTY()};
 const root={innerHTML:'',handlers:{},addEventListener(k,cb){this.handlers[k]=cb;},
  removeEventListener(k){delete this.handlers[k];},querySelectorAll(){return [];}};
 let saves=0,exportedBlob=null,clicked=false;
 globalThis.window={addEventListener(){},removeEventListener(){}};
 globalThis.localStorage={getItem(){return null;},setItem(){}};
 globalThis.document={createElement(){return {href:'',download:'',click(){clicked=true;}}}};
 URL.createObjectURL=b=>{exportedBlob=b;return 'blob:synthetic';};
 URL.revokeObjectURL=()=>{};
 const db={
  auth:{getUser:async()=>({data:{user:{id:'synthetic-user'}}})},
  rpc:async(name,args)=>{
   if(name==='ta_accounting_overview')return {data:{},error:null};
   if(name==='ta_accounting_lab_save'){
    saves++;
    assert.equal(args.expected_version,3);
    assert.equal(args.workspace_id,wsFixture.id);
    return {data:null,error:{code:'40001',message:'concurrent version'}};
   }
   throw new Error('Unexpected RPC '+name);
  },
  from(table){
   return {select(){return this;},eq(){return this;},
    order:async()=>({data:[{id:wsFixture.id,name:wsFixture.name,version:wsFixture.version,updated_at:wsFixture.updated_at}],error:null}),
    single:async()=>({data:wsFixture,error:null}),
    maybeSingle:async()=>({data:null,error:{message:'no manifest for test'}})};
  }
 };
 let dispose=()=>{};
 try{
  dispose=mountLab(root,db);
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(root.innerHTML,/synthetic-lab|Fikcyjna firma/);
  await root.handlers.submit({target:{closest:()=>({dataset:{form:'journal'}})},
   submitter:{value:'draft'},preventDefault(){}});
  assert.equal(saves,1);
  assert.equal(wsFixture.version,3);
  assert.equal(wsFixture.state.journals.length,0);
  assert.match(root.innerHTML,/Pobierz niezapisane zmiany/);
  assert.match(root.innerHTML,/Zapis odrzucony/);
  await root.handlers.click({target:{closest:()=>({
   disabled:false,dataset:{action:'download-conflict',id:''}
  })}});
  assert.equal(clicked,true);
  const backup=JSON.parse(await exportedBlob.text());
  assert.equal(backup.format,'trenerki-unsaved-conflict-v1');
  assert.equal(backup.workspace_id,wsFixture.id);
  assert.equal(backup.expected_version,3);
  assert.equal(backup.next_state.journals.length,1);
  assert.equal(backup.next_state.journals[0].status,'draft');
  assert.equal(wsFixture.state.journals.length,0);
 }finally{
  dispose();
  if(originalWindow===undefined)delete globalThis.window;else globalThis.window=originalWindow;
  if(originalDocument===undefined)delete globalThis.document;else globalThis.document=originalDocument;
  if(originalStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=originalStorage;
  URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;
 }
});

test('Test interfejsu: moduł pracowni importuje się bez błędu składni',async()=>{
 const ui=await import('../src/accounting/lab-ui.js');
 assert.equal(typeof ui.mountLab,'function');
});


import {journalClosingPreview} from '../src/accounting/simulator-core.js';
test('Pełny fikcyjny miesiąc 36 dekretów tworzy zgodny bilans bez podwójnych wpływów',()=>{
 const manifest=structuredClone(sampleJournalManifest);
 manifest.journal_practice_v1.reconciliation={
  bank:68000,receivables:8000,inventory:0,machine:0,trade_payables:0,loan:0,profit:0
 };
 let state=EMPTY();
 for(const d of manifest.documents)state=withJournalAttempt(state,manifest,d.id,manifest.journal_practice_v1.entries[d.id].lines);
 const report=journalClosingPreview(manifest,readJournalAttempts(state,manifest));
 assert.equal(report.progress.attempted,36);assert.equal(report.progress.correct,36);
 assert.equal(report.debit_cents,report.credit_cents);
 assert.equal(report.assets_cents,7600000);assert.equal(report.liabilities_cents,0);assert.equal(report.equity_cents,7600000);
 assert.equal(report.checks.length,7);assert.ok(report.checks.every(c=>c.matches));
 assert.equal(report.model_reconciled,true);
});
test('Bilans próbny nie przechodzi przy zbilansowanej, lecz błędnej dekretacji',()=>{
 const manifest=structuredClone(sampleJournalManifest);
 manifest.journal_practice_v1.reconciliation={bank:68000,receivables:8000,inventory:0,machine:0,trade_payables:0,loan:0,profit:0};
 let state=EMPTY();
 for(const d of manifest.documents)state=withJournalAttempt(state,manifest,d.id,
  d.id==='D01'?pair('130','201',6000000):manifest.journal_practice_v1.entries[d.id].lines);
 const report=journalClosingPreview(manifest,readJournalAttempts(state,manifest));
 assert.equal(report.progress.attempted,36);assert.equal(report.progress.correct,35);
 assert.equal(report.debit_cents,report.credit_cents);
 assert.equal(report.model_reconciled,false);
 assert.ok(report.checks.some(c=>!c.matches));
});
test('Niepełny miesiąc nie jest zamknięciem nawet przy równych stronach',()=>{
 const manifest=structuredClone(sampleJournalManifest);
 manifest.journal_practice_v1.reconciliation={bank:68000,receivables:8000,inventory:0,machine:0,trade_payables:0,loan:0,profit:0};
 const state=withJournalAttempt(EMPTY(),manifest,'D02',[]);
 const report=journalClosingPreview(manifest,readJournalAttempts(state,manifest));
 assert.equal(report.progress.attempted,1);assert.equal(report.model_reconciled,false);
});


import {auditMonthWorkflow,inspectReferenceMonth,scenarioBankCSV} from '../src/accounting/simulator-core.js';
function completeIntegratedFixture(){
 const manifest=structuredClone(sampleJournalManifest);
 manifest.documents=manifest.documents.map((d,i)=>({
  ...d,kind:i===0||i===2?'bank_in':'formal',amount_pln:i===0?60000:i===2?8000:0
 }));
 manifest.journal_practice_v1.reconciliation={
  bank:68000,receivables:8000,inventory:0,machine:0,trade_payables:0,loan:0,profit:0
 };
 let state=EMPTY();
 for(const doc of manifest.documents){
  state=withScenarioAnswer(state,manifest,doc.id,doc.kind);
  state=withJournalAttempt(state,manifest,doc.id,manifest.journal_practice_v1.entries[doc.id].lines);
 }
 state=withBankExercise(state,manifest,{bank_in_cents:6800000,bank_out_cents:0,bank_net_cents:6800000});
 return {manifest,state};
}
import {monthTrainingReportHTML} from '../src/accounting/month-training-report.js';
test('Raport D01–D36 pobiera się dopiero po pełnym uzgodnieniu modelu',()=>{
 const {manifest,state}=completeIntegratedFixture();
 const html=monthTrainingReportHTML(manifest,state);
 assert.match(html,/RAPORT SZKOLENIOWY|Raport szkoleniowy/);
 assert.ok(html.includes('TYLKO DANE FIKCYJNE'));
 assert.ok(html.includes('68\u00a0000,00')||html.includes('68 000,00')||html.includes('68&#8239;000,00'));
 assert.equal((html.match(/<tr><td>D\d\d/g)||[]).length,36);
 assert.ok(html.includes('nie zastępuje opinii księgowego'));
 assert.throws(()=>monthTrainingReportHTML(manifest,EMPTY()));
 const partial=withScenarioAnswer(EMPTY(),manifest,'D01','bank_in');
 assert.throws(()=>monthTrainingReportHTML(manifest,partial));
});
test('Raport nie wykonuje HTML ani skryptów pochodzących z dokumentów',()=>{
 const {manifest,state}=completeIntegratedFixture();
 const polluted=structuredClone(manifest);
 polluted.documents[0].title='<script>alert(9)</script>';
 polluted.company='<img src=x onerror=alert(9)>';
 const html=monthTrainingReportHTML(polluted,state);
 assert.ok(!html.includes('<script>alert'));
 assert.ok(!html.includes('<img src=x'));
 assert.ok(html.includes('&lt;script&gt;'));
 assert.ok(html.includes('&lt;img'));
});

test('Etapy D01–D36: zgodność rozpoznania, banku, dziennika i bilansu',()=>{
 const {manifest,state}=completeIntegratedFixture();
 const audit=auditMonthWorkflow(manifest,state);
 assert.equal(audit.passed,5);
 assert.equal(audit.training_consistent,true);
 assert.equal(audit.bank_difference_cents,0);
 assert.equal(audit.real_two_account_e2e,'not_tested');
 assert.equal(audit.independent_restore,'not_tested');
});
test('D01-D36: pełny fikcyjny miesiąc przeżywa serializację stanu bez utraty pięciu kontroli',()=>{
 const {manifest,state}=completeIntegratedFixture(),before=JSON.stringify(state);
 const restored=JSON.parse(before);
 const result=auditMonthWorkflow(manifest,restored);
 assert.equal(result.passed,5);
 assert.equal(result.training_consistent,true);
 assert.equal(result.bank_difference_cents,0);
 assert.equal(result.real_two_account_e2e,'not_tested');
 assert.equal(JSON.stringify(state),before);
 const changed=withScenarioAnswer(restored,manifest,'D01','sale');
 assert.equal(auditMonthWorkflow(manifest,changed).training_consistent,false);
 assert.equal(JSON.stringify(state),before,'Nowa próba nie może zmieniać wcześniejszego stanu');
});

test('Przekrojowa kontrola nie uznaje pustych lub częściowych prób',()=>{
 const {manifest}=completeIntegratedFixture();
 const audit=auditMonthWorkflow(manifest,EMPTY());
 assert.equal(audit.passed,0);
 assert.equal(audit.training_consistent,false);
 assert.equal(audit.bank_difference_cents,null);
});
test('Poprawne dekrety nie maskują błędnego wyliczenia wyciągu',()=>{
 const {manifest,state}=completeIntegratedFixture();
 const wrong=withBankExercise(state,manifest,{bank_in_cents:6800000,bank_out_cents:0,bank_net_cents:0});
 const audit=auditMonthWorkflow(manifest,wrong);
 assert.equal(audit.checks.find(x=>x.key==='bank').passed,false);
 assert.equal(audit.checks.find(x=>x.key==='journal').passed,true);
 assert.equal(audit.training_consistent,false);
});
test('Błędnie rozpoznany dokument blokuje zgodność pomimo poprawnego banku i bilansu',()=>{
 const {manifest,state}=completeIntegratedFixture();
 const wrong=withScenarioAnswer(state,manifest,'D01','sale');
 const audit=auditMonthWorkflow(manifest,wrong);
 assert.equal(audit.checks.find(x=>x.key==='classification').passed,false);
 assert.equal(audit.checks.find(x=>x.key==='closing').passed,true);
 assert.equal(audit.training_consistent,false);
});
test('Równe Wn/Ma nie wystarczą: wykrywana jest różnica banku z dokumentami',()=>{
 const {manifest,state}=completeIntegratedFixture();
 const changed=withJournalAttempt(state,manifest,'D03',pair('201','800',1600000));
 const audit=auditMonthWorkflow(manifest,changed);
 assert.equal(audit.checks.find(x=>x.key==='bank_vs_journal').passed,false);
 assert.equal(audit.bank_difference_cents,-800000);
 assert.equal(audit.training_consistent,false);
});

test('Wzorzec D01–D36: ruch bankowy jest przypisany do właściwych dokumentów',()=>{
 const {manifest,state}=completeIntegratedFixture();
 const reference=inspectReferenceMonth(manifest);
 assert.equal(reference.ok,true);
 assert.equal(reference.checked_documents,36);
 assert.deepEqual(reference.issues,[]);
 const audit=auditMonthWorkflow(manifest,state);
 assert.equal(audit.reference_integrity,'passed');
 assert.equal(audit.training_consistent,true);
});
test('Wykrywa przeniesienie wpływu do obcego dowodu mimo 5/5 zgodnych etapów ucznia',()=>{
 const {manifest}=completeIntegratedFixture();
 const wrong=structuredClone(manifest);
 const first=wrong.journal_practice_v1.entries.D01.lines;
 wrong.journal_practice_v1.entries.D01.lines=wrong.journal_practice_v1.entries.D02.lines;
 wrong.journal_practice_v1.entries.D02.lines=first;
 let state=EMPTY();
 for(const doc of wrong.documents){
  state=withScenarioAnswer(state,wrong,doc.id,doc.kind);
  state=withJournalAttempt(state,wrong,doc.id,wrong.journal_practice_v1.entries[doc.id].lines);
 }
 state=withBankExercise(state,wrong,{bank_in_cents:6800000,bank_out_cents:0,bank_net_cents:6800000});
 const audit=auditMonthWorkflow(wrong,state);
 assert.equal(audit.passed,5,'Stary wynik byłby myląco pozytywny');
 assert.equal(audit.reference_integrity,'blocked');
 assert.equal(audit.training_consistent,false);
 assert.ok(audit.reference_issues.some(issue=>issue.code==='bank_source_mismatch'&&issue.document_id==='D01'));
 assert.ok(audit.reference_issues.some(issue=>issue.code==='bank_source_mismatch'&&issue.document_id==='D02'));
});
test('D01-D36: kompensujące ruchy Wn/Ma na banku nie ukrywają fałszywego obrotu',()=>{
 const {manifest}=completeIntegratedFixture(),wrong=structuredClone(manifest);
 wrong.journal_practice_v1.entries.D01.lines.push(
  {account:'130',debit_cents:100,credit_cents:0},
  {account:'130',debit_cents:0,credit_cents:100}
 );
 const reference=inspectReferenceMonth(wrong);
 assert.equal(reference.ok,false);
 assert.ok(reference.issues.some(i=>i.code==='bank_gross_direction_mismatch'&&i.document_id==='D01'));
 let state=EMPTY();
 for(const d of wrong.documents){
  state=withScenarioAnswer(state,wrong,d.id,d.kind);
  state=withJournalAttempt(state,wrong,d.id,wrong.journal_practice_v1.entries[d.id].lines);
 }
 state=withBankExercise(state,wrong,{bank_in_cents:6800000,bank_out_cents:0,bank_net_cents:6800000});
 const audit=auditMonthWorkflow(wrong,state);
 assert.equal(audit.passed,5,'Niezmieniona suma nie może wystarczyć do odbioru wzorca');
 assert.equal(audit.training_consistent,false);
 assert.equal(audit.reference_integrity,'blocked');
});
test('D01-D36: dokument formalny nie może mieć ukrytych, znoszących się obrotów banku',()=>{
 const {manifest}=completeIntegratedFixture(),wrong=structuredClone(manifest);
 wrong.journal_practice_v1.entries.D02.lines=[
  {account:'130',debit_cents:150,credit_cents:0},
  {account:'130',debit_cents:0,credit_cents:150}
 ];
 const reference=inspectReferenceMonth(wrong);
 assert.equal(reference.ok,false);
 assert.ok(reference.issues.some(i=>i.code==='unexpected_bank_posting'&&i.document_id==='D02'));
});

test('Wzorzec z rozbieżną kwotą kontrolną nie może przejść kontroli',()=>{
 const {manifest}=completeIntegratedFixture();
 const wrong=structuredClone(manifest);
 wrong.journal_practice_v1.reconciliation.bank=68001;
 const quality=inspectReferenceMonth(wrong);
 assert.equal(quality.ok,false);
 assert.ok(quality.issues.some(issue=>issue.code==='reference_reconciliation_mismatch'&&issue.field==='bank'));
});
test('Ujemny fikcyjny wpływ lub wydatek jest odrzucony na wejściu',()=>{
 const {manifest}=completeIntegratedFixture();
 for(const k of ['bank_in','bank_out']){
  const wrong=structuredClone(manifest);
  wrong.documents[0].kind=k;wrong.documents[0].amount_pln=-1;
  assert.throws(()=>readScenario(wrong));
 }
});

test('Zamknięcie fikcyjnego miesiąca dopuszcza stratę, nie tylko zysk',()=>{
 const {manifest:base}=completeIntegratedFixture();
 const manifest=structuredClone(base);
 manifest.documents=manifest.documents.map(d=>({
  ...d,kind:d.id==='D01'?'bank_in':d.id==='D03'?'bank_out':'formal',
  amount_pln:d.id==='D01'?60000:d.id==='D03'?5000:0
 }));
 manifest.journal_practice_v1.accounts['400']='Koszty działalności (model)';
 manifest.journal_practice_v1.entries.D03.lines=pair('400','130',500000);
 manifest.journal_practice_v1.reconciliation={
  bank:55000,receivables:0,inventory:0,machine:0,trade_payables:0,loan:0,profit:-5000
 };
 let state=EMPTY();
 for(const doc of manifest.documents){
  state=withScenarioAnswer(state,manifest,doc.id,doc.kind);
  state=withJournalAttempt(state,manifest,doc.id,manifest.journal_practice_v1.entries[doc.id].lines);
 }
 state=withBankExercise(state,manifest,{bank_in_cents:6000000,bank_out_cents:500000,bank_net_cents:5500000});
 const closing=journalClosingPreview(manifest,readJournalAttempts(state,manifest));
 assert.equal(closing.progress.correct,36);
 assert.equal(closing.debit_cents,6500000);
 assert.equal(closing.credit_cents,6500000);
 assert.equal(closing.assets_cents,5500000);
 assert.equal(closing.equity_cents,5500000);
 assert.equal(closing.balance_diff_cents,0);
 assert.equal(closing.checks.find(c=>c.key==='profit').expected_cents,-500000);
 assert.equal(closing.checks.find(c=>c.key==='profit').matches,true);
 assert.equal(closing.model_reconciled,true);
 const audit=auditMonthWorkflow(manifest,state);
 assert.equal(audit.passed,5);
 assert.equal(audit.training_consistent,true);
 assert.equal(audit.reference_integrity,'passed');
});
test('Fałszywy zysk i ujemna należność nie przechodzą kontroli straty',()=>{
 const {manifest:base}=completeIntegratedFixture();
 const manifest=structuredClone(base);
 manifest.journal_practice_v1.reconciliation={
  bank:68000,receivables:8000,inventory:0,machine:0,trade_payables:0,loan:0,profit:-1
 };
 const loss=inspectReferenceMonth(manifest);
 assert.equal(loss.ok,false);
 assert.ok(loss.issues.some(i=>i.code==='reference_reconciliation_mismatch'&&i.field==='profit'));
 manifest.journal_practice_v1.reconciliation.profit=0;
 manifest.journal_practice_v1.reconciliation.receivables=-8000;
 const negativeAsset=inspectReferenceMonth(manifest);
 assert.equal(negativeAsset.ok,false);
 assert.ok(negativeAsset.issues.some(i=>i.code==='reference_reconciliation_mismatch'&&i.field==='receivables'));
});


import {PERSONNEL_FLAGS,readPersonnelCases,withPersonnelCase,personnelDraftReview,validPersonnelCase} from '../src/accounting/personnel-practice.js';
const fakeEmployee=(id='P01')=>({id,fictional_name:'Ola Przykładowa',contract_kind:'indefinite',
 signed_on:'2026-01-02',starts_on:'2026-01-05',ends_on:'',
 monthly_gross_cents:520000,workload_pct:100,notes:'Fikcyjne ćwiczenie.',document_drafts:{
 contract_draft:true,onboarding_draft:true,payroll_draft:false,
 exit_notice_draft:false,final_settlement_draft:false,handover_draft:false
 }});
test('Kadry: dwie osoby nie zmieniają faktur, banku ani dziennika',()=>{
 const initial=fullScenario(),snap=JSON.stringify(initial);
 const first=withPersonnelCase(initial,fakeEmployee());
 const second=withPersonnelCase(first,{...fakeEmployee('P02'),fictional_name:'Piotr Przykładowy',
  workload_pct:50,monthly_gross_cents:310000});
 assert.equal(JSON.stringify(initial),snap);
 assert.equal(readPersonnelCases(second).P01.monthly_gross_cents,520000);
 assert.equal(readPersonnelCases(second).P02.workload_pct,50);
 assert.deepEqual(second.invoices,initial.invoices);
 assert.deepEqual(second.bank,initial.bank);
 assert.deepEqual(second.journals,initial.journals);
});
test('Kadry: data odejścia dodaje listę trzech projektów do przygotowania',()=>{
 const c={...fakeEmployee('P02'),ends_on:'2026-01-28'};
 const review=personnelDraftReview(c);
 assert.equal(review.recorded,true);
 assert.equal(review.drafts_total,6);
 assert.equal(review.drafts_marked,2);
 assert.equal(review.missing.length,4);
 assert.equal(review.legal_review,'not_tested');
 assert.equal(review.actual_documents,'not_verified');
 const marked={...c,document_drafts:Object.fromEntries(Object.keys(PERSONNEL_FLAGS).map(k=>[k,true]))};
 assert.equal(personnelDraftReview(marked).missing.length,0);
 assert.equal(personnelDraftReview(marked).legal_review,'not_tested');
});
test('Kadry: nieprawdziwa data i zła kolejność zatrudnienia blokują zapis',()=>{
 const c=fakeEmployee();
 for(const changes of [{signed_on:'2026-02-30'},{signed_on:'2026-01-06'},
  {starts_on:'2026-01-03',ends_on:'2026-01-02'},{starts_on:'2026-13-01'}]){
  assert.equal(validPersonnelCase({...c,...changes}),false);
  assert.throws(()=>withPersonnelCase(EMPTY(),{...c,...changes}));
 }
});
test('Kadry: odrzucamy numery PESEL w imieniu, e-maile, ujemne kwoty i fałszywe flagi',()=>{
 const c=fakeEmployee();
 for(const changes of [{fictional_name:'Jan 90010112345'}, {fictional_name:'ola@example.com'},
  {monthly_gross_cents:-100},{workload_pct:0},{contract_kind:'unknown'},
  {document_drafts:{contract_draft:'yes'}},{notes:'X'.repeat(801)}]){
  assert.equal(validPersonnelCase({...c,...changes}),false);
 }
});
test('Kadry: ponowny zapis jednej osoby nie tworzy duplikatów',()=>{
 const a=withPersonnelCase(EMPTY(),fakeEmployee());
 const b=withPersonnelCase(a,{...fakeEmployee(),monthly_gross_cents:550000,notes:'Zmiana'});
 assert.deepEqual(Object.keys(readPersonnelCases(b)),['P01']);
 assert.equal(readPersonnelCases(b).P01.monthly_gross_cents,550000);
 assert.equal(readPersonnelCases(a).P01.monthly_gross_cents,520000);
});
test('Kadry: uszkodzony lub obcy scenariusz nie uzyskuje pozornego zaliczenia',()=>{
 const state=withPersonnelCase(EMPTY(),fakeEmployee());
 assert.deepEqual(readPersonnelCases({...state,simulator_personnel_v1:{
  ...state.simulator_personnel_v1,scenario_id:'inny'}}),{});
 const damaged=structuredClone(state);
 damaged.simulator_personnel_v1.cases.P01.starts_on='2026-02-31';
 assert.deepEqual(readPersonnelCases(damaged),{});
 assert.equal(personnelDraftReview(damaged.simulator_personnel_v1.cases.P01).recorded,false);
});

import {PAYROLL_FIELDS,payrollMath,validPayrollPractice,readPayrollPractices,withPayrollPractice,payrollReview,payrollPeriodSummary,payrollBankMatch,bankRowAvailableForInvoice,payrollJournalPreview,payrollJournalDraft,payrollLifecycleChecklist} from '../src/accounting/payroll-practice.js';
const payrollCase=(id='P01')=>({
 employee_id:id,period:'2026-01',gross_cents:id==='P01'?520000:310000,
 social_cents:id==='P01'?60000:30000,health_cents:id==='P01'?35000:19000,
 pit_cents:id==='P01'?18000:10000,other_cents:0,
 employer_extra_cents:id==='P01'?90000:50000,
 paid_cents:id==='P01'?300000:251000,paid_on:'2026-01-31'
});
const payrollState=()=>{
 let a=withPersonnelCase(EMPTY(),fakeEmployee());
 a=withPersonnelCase(a,{...fakeEmployee('P02'),fictional_name:'Piotr Przykładowy',
  monthly_gross_cents:310000,workload_pct:50,ends_on:'2026-01-28'});
 return a;
};
test('Płace: brutto minus cztery potrącenia i wypłata daje saldo do zapłaty',()=>{
 const c=payrollCase();const m=payrollMath(c);
 assert.equal(m.deductions_cents,113000);
 assert.equal(m.net_cents,407000);
 assert.equal(m.outstanding_cents,107000);
 assert.equal(m.total_employer_cost_cents,610000);
 assert.equal(validPayrollPractice(c),true);
});
test('Płace: odrębne koszty pracodawcy nie pomniejszają netto',()=>{
 const c={...payrollCase(),employer_extra_cents:0};
 assert.equal(payrollMath(c).net_cents,407000);
 assert.equal(payrollMath(c).total_employer_cost_cents,520000);
});
test('Płace: prywatny zapis dwóch osób nie zmienia dokumentów finansowych',()=>{
 const state=payrollState(),snapshot=JSON.stringify(state);
 const a=withPayrollPractice(state,payrollCase('P01'));
 const b=withPayrollPractice(a,payrollCase('P02'));
 assert.equal(JSON.stringify(state),snapshot);
 assert.equal(Object.keys(readPayrollPractices(b)).length,2);
 assert.equal(payrollReview(b,'P02').net_cents,251000);
 assert.equal(payrollReview(b,'P02').outstanding_cents,0);
 assert.deepEqual(b.invoices,state.invoices);
 assert.deepEqual(b.journals,state.journals);
 assert.deepEqual(b.bank,state.bank);
 assert.equal(payrollReview(b,'P02').legal_rates,'not_verified');
 assert.equal(payrollReview(b,'P02').actual_bank_match,'not_tested');
});
test('Płace: nadmierne potrącenia, nadpłata i brak daty wypłaty są blokowane',()=>{
 const state=payrollState(),c=payrollCase();
 for(const wrong of [{...c,pit_cents:600000},{...c,paid_cents:500000},
  {...c,paid_on:''},{...c,social_cents:-1},{...c,period:'2026-13'}]){
  assert.equal(validPayrollPractice(wrong),false);
  assert.throws(()=>withPayrollPractice(state,wrong));
 }
});
test('Płace: okres poza umową i niepoprawna data wypłaty są odrzucane',()=>{
 const s=payrollState(),c=payrollCase('P02');
 assert.throws(()=>withPayrollPractice(s,{...c,period:'2026-02'}));
 assert.throws(()=>withPayrollPractice(s,{...c,period:'2025-12'}));
 assert.throws(()=>withPayrollPractice(s,{...c,paid_on:'2026-02-30'}));
 assert.throws(()=>withPayrollPractice(s,{...c,paid_on:'2025-12-31'}));
});
test('Płace: zmiana kwoty brutto w kartotece unieważnia zgodność szkicu',()=>{
 const a=withPayrollPractice(payrollState(),payrollCase('P01'));
 const changed=withPersonnelCase(a,{...readPersonnelCases(a).P01,monthly_gross_cents:530000});
 assert.equal(payrollReview(changed,'P01').recorded,true);
 assert.equal(payrollReview(changed,'P01').eligible,false);
 assert.throws(()=>withPayrollPractice(changed,payrollCase('P01')));
});
test('Płace: nadpisanie P01 zachowuje P02 i odrzuca nieprawidłowy scenariusz',()=>{
 const a=withPayrollPractice(withPayrollPractice(payrollState(),payrollCase('P01')),payrollCase('P02'));
 const next=withPayrollPractice(a,{...payrollCase('P01'),paid_cents:407000});
 assert.deepEqual(readPayrollPractices(next).P02,readPayrollPractices(a).P02);
 assert.equal(payrollReview(next,'P01').outstanding_cents,0);
 const other={...next,simulator_payroll_v1:{...next.simulator_payroll_v1,scenario_id:'other'}};
 assert.deepEqual(readPayrollPractices(other),{});
});
test('Płace: pusty HR nie może utworzyć listy płac; definicje pól są kompletne',()=>{
 assert.equal(Object.keys(PAYROLL_FIELDS).length,6);
 assert.throws(()=>withPayrollPractice(EMPTY(),payrollCase()));
 assert.equal(payrollReview(EMPTY(),'P01').recorded,false);
});

test('Płace: zestawienie płynności dwóch osób bez podwójnego liczenia potrąceń',()=>{
 const initial=payrollState(),before=JSON.stringify(initial);
 const a=withPayrollPractice(initial,payrollCase('P01'));
 const b=withPayrollPractice(a,payrollCase('P02'));
 const result=payrollPeriodSummary(b);
 assert.equal(JSON.stringify(initial),before);
 assert.deepEqual(result.excluded_employee_ids,[]);
 assert.equal(result.periods.length,1);
 const jan=result.periods[0];
 assert.equal(jan.period,'2026-01');
 assert.equal(jan.employee_count,2);
 assert.equal(jan.gross_cents,830000);
 assert.equal(jan.deductions_cents,172000);
 assert.equal(jan.net_cents,658000);
 assert.equal(jan.paid_cents,551000);
 assert.equal(jan.outstanding_cents,107000);
 assert.equal(jan.employer_extra_cents,140000);
 assert.equal(jan.total_employer_cost_cents,970000);
 assert.equal(jan.net_cents,jan.paid_cents+jan.outstanding_cents);
 assert.equal(result.bank_match,'not_tested');
 assert.equal(result.legal_rates,'not_verified');
});
test('Płace: różnych miesięcy nie sumujemy w jednej tabeli płynności',()=>{
 const first=withPayrollPractice(payrollState(),payrollCase('P01'));
 const p02=readPersonnelCases(first).P02;
 const extended=withPersonnelCase(first,{...p02,ends_on:'2026-02-28'});
 const state=withPayrollPractice(extended,{...payrollCase('P02'),period:'2026-02',paid_on:'2026-02-28'});
 const rows=payrollPeriodSummary(state).periods;
 assert.deepEqual(rows.map(x=>x.period),['2026-01','2026-02']);
 assert.deepEqual(rows.map(x=>x.employee_count),[1,1]);
 assert.equal(rows[0].outstanding_cents,107000);
 assert.equal(rows[1].outstanding_cents,0);
});
test('Płace: zmieniony pracownik wykluczony z płynności do czasu korekty',()=>{
 const base=payrollState();
 const a=withPayrollPractice(withPayrollPractice(base,payrollCase('P01')),payrollCase('P02'));
 const changed=withPersonnelCase(a,{...readPersonnelCases(a).P01,monthly_gross_cents:530000});
 const before=JSON.stringify(changed);
 const res=payrollPeriodSummary(changed);
 assert.deepEqual(res.excluded_employee_ids,['P01']);
 assert.equal(res.periods.length,1);
 assert.equal(res.periods[0].gross_cents,310000);
 assert.equal(JSON.stringify(changed),before);
});
test('Płace: pusty moduł nie udaje potwierdzenia przelewu',()=>{
 const data=payrollPeriodSummary(EMPTY());
 assert.deepEqual(data.periods,[]);
 assert.deepEqual(data.excluded_employee_ids,[]);
 assert.equal(data.cashflow_type,'declared_training_payments_not_bank_verified');
});


test('Płace/CSV: jawny wybór fikcyjnej operacji zgodnej z datą i kwotą',()=>{
 const original=payrollState();
 const bank=[{id:'CW-PAY-P01',date:'2026-01-31',amount_cents:-300000,description:'Fikcyjna wypłata P01'}];
 const state={...original,bank},before=JSON.stringify(state);
 const saved=withPayrollPractice(state,{...payrollCase('P01'),bank_transaction_id:'CW-PAY-P01'});
 assert.equal(JSON.stringify(state),before);
 assert.deepEqual(saved.bank,bank);
 assert.deepEqual(saved.invoices,state.invoices);
 assert.deepEqual(saved.journals,state.journals);
 assert.equal(payrollBankMatch(saved,'P01').status,'matched_training_csv');
 assert.equal(payrollBankMatch(saved,'P01').actual_bank_verified,false);
 assert.equal(payrollReview(saved,'P01').actual_bank_match,'not_tested');
 const summary=payrollPeriodSummary(saved).periods[0];
 assert.equal(summary.training_csv_matched_cents,300000);
 assert.equal(summary.training_csv_unmatched_cents,0);
 assert.equal(summary.outstanding_cents,107000);
});
test('Płace/CSV: nie zgodzą się data, kwota i znak operacji',()=>{
 const base=payrollState(),c={...payrollCase('P01'),bank_transaction_id:'CW-PAY-P01'};
 for(const bank of [
  [{id:'CW-PAY-P01',date:'2026-01-31',amount_cents:300000}],
  [{id:'CW-PAY-P01',date:'2026-01-31',amount_cents:-300001}],
  [{id:'CW-PAY-P01',date:'2026-02-01',amount_cents:-300000}],
  []])assert.throws(()=>withPayrollPractice({...base,bank},c));
 const ok=withPayrollPractice({...base,bank:[{id:'CW-PAY-P01',date:'2026-01-31',amount_cents:-300000}]},c);
 assert.equal(payrollBankMatch({...ok,bank:[]},'P01').status,'missing_bank_row');
 assert.equal(payrollBankMatch({...ok,bank:[{id:'CW-PAY-P01',date:'2026-01-30',amount_cents:-300000}]},'P01').status,'date_mismatch');
 assert.equal(payrollBankMatch({...ok,bank:[{id:'CW-PAY-P01',date:'2026-01-31',amount_cents:-299999}]},'P01').status,'amount_mismatch');
});
test('Płace/CSV: dowód rozliczony z fakturą nie jest drugi raz wypłatą',()=>{
 const state={...payrollState(),bank:[{id:'CW-PAY-P01',date:'2026-01-31',amount_cents:-300000}],
  matches:[{bank_id:'CW-PAY-P01',invoice_id:'F01',amount_cents:300000}]};
 assert.throws(()=>withPayrollPractice(state,{...payrollCase('P01'),bank_transaction_id:'CW-PAY-P01'}));
 const ok=withPayrollPractice({...state,matches:[]},{...payrollCase('P01'),bank_transaction_id:'CW-PAY-P01'});
 assert.equal(payrollBankMatch({...ok,matches:state.matches},'P01').status,'already_allocated_to_invoice');
});
test('Płace/CSV: dwie osoby nie mogą wybrać tego samego przelewu',()=>{
 const bank=[{id:'BANK-2510',date:'2026-01-31',amount_cents:-251000}];
 const first=withPayrollPractice({...payrollState(),bank},{...payrollCase('P01'),paid_cents:251000,bank_transaction_id:'BANK-2510'});
 assert.throws(()=>withPayrollPractice(first,{...payrollCase('P02'),bank_transaction_id:'BANK-2510'}));
 const other=withPayrollPractice(first,{...payrollCase('P02'),bank_transaction_id:''});
 assert.equal(payrollBankMatch(other,'P01').status,'matched_training_csv');
 assert.equal(payrollBankMatch(other,'P02').status,'not_linked');
 assert.equal(payrollPeriodSummary(other).periods[0].training_csv_unmatched_cents,251000);
});
test('Płace/CSV: stare karty działają bez nowego pola i bez pozornego przelewu',()=>{
 const s=withPayrollPractice(payrollState(),payrollCase('P01'));
 assert.equal(payrollBankMatch(s,'P01').status,'not_linked');
 assert.equal(payrollPeriodSummary(s).periods[0].training_csv_matched_cents,0);
 assert.equal(payrollPeriodSummary(s).periods[0].training_csv_unmatched_cents,300000);
 assert.equal(payrollReview(s,'P01').actual_bank_match,'not_tested');
 const zero={...payrollCase('P01'),paid_cents:0,paid_on:'',bank_transaction_id:'BANK-2510'};
 assert.equal(validPayrollPractice(zero),false);
});
test('Płace/CSV: zmiana kadrowa odbiera ważność dopasowania',()=>{
 const state=withPayrollPractice({...payrollState(),bank:[{id:'CW-PAY-P01',date:'2026-01-31',amount_cents:-300000}]},
  {...payrollCase('P01'),bank_transaction_id:'CW-PAY-P01'});
 const person=readPersonnelCases(state).P01;
 const changed=withPersonnelCase(state,{...person,monthly_gross_cents:530000});
 assert.equal(payrollBankMatch(changed,'P01').status,'personnel_stale');
 assert.deepEqual(payrollPeriodSummary(changed).excluded_employee_ids,['P01']);
 assert.equal(payrollPeriodSummary(changed).periods.length,0);
});

test('Płace/CSV: nie można ponownie rozliczyć wynagrodzenia w module faktur',()=>{
 const bank=[{id:'TRAIN-OUT-1',date:'2026-01-31',amount_cents:-300000,description:'fikcyjny'}];
 const original={...payrollState(),bank};
 assert.equal(bankRowAvailableForInvoice(original,'TRAIN-OUT-1'),true);
 const linked=withPayrollPractice(original,{...payrollCase('P01'),bank_transaction_id:'TRAIN-OUT-1'});
 assert.equal(bankRowAvailableForInvoice(linked,'TRAIN-OUT-1'),false);
 const cleared=withPayrollPractice(linked,{...payrollCase('P01'),bank_transaction_id:''});
 assert.equal(bankRowAvailableForInvoice(cleared,'TRAIN-OUT-1'),true);
 assert.equal(bankRowAvailableForInvoice(cleared,'NOT-IMPORTED'),false);
 assert.equal(bankRowAvailableForInvoice({...linked,bank:[]},'TRAIN-OUT-1'),false);
});


import {checkInvoiceBankMatch,withInvoiceBankMatch,inspectInvoiceBankMatches} from '../src/accounting/invoice-match.js';
const matchFixture=()=>{
 const sale=invoiceTotals(invoice('sale',100000)),purchase=invoiceTotals(invoice('purchase',20000));
 return {...EMPTY(),invoices:[sale,purchase],bank:[
  {id:'B-IN',date:'2026-11-05',amount_cents:123000,description:'Fikcyjny wpływ'},
  {id:'B-OUT',date:'2026-11-06',amount_cents:-24600,description:'Fikcyjny wypływ'}]};
};
test('Rozrachunki: poprawna częściowa wpłata i dopłata nie naruszają poprzedniego zapisu',()=>{
 const first=matchFixture(),snapshot=JSON.stringify(first);
 const a=withInvoiceBankMatch(first,{id:'m1',bank_id:'B-IN',invoice_id:'sale',amount_cents:23000});
 const b=withInvoiceBankMatch(a,{id:'m2',bank_id:'B-IN',invoice_id:'sale',amount_cents:100000});
 assert.equal(JSON.stringify(first),snapshot);
 assert.equal(a.matches.length,1);assert.equal(b.matches.length,2);
 assert.equal(checkInvoiceBankMatch(first,{id:'z',bank_id:'B-IN',invoice_id:'sale',amount_cents:123000}).invoice_remaining_cents,0);
 assert.deepEqual(inspectInvoiceBankMatches(b),[]);
});
test('Rozrachunki: zakup wymaga wypływu, sprzedaż wpływu; szkic faktury nie przechodzi',()=>{
 const s=matchFixture();
 assert.throws(()=>withInvoiceBankMatch(s,{id:'bad1',bank_id:'B-OUT',invoice_id:'sale',amount_cents:100}),/Wpłatę klienta/);
 assert.throws(()=>withInvoiceBankMatch(s,{id:'bad2',bank_id:'B-IN',invoice_id:'purchase',amount_cents:100}),/Zapłatę dostawcy/);
 const draft=structuredClone(s);draft.invoices[0].status='draft';
 assert.throws(()=>withInvoiceBankMatch(draft,{id:'bad3',bank_id:'B-IN',invoice_id:'sale',amount_cents:100}),/wystawioną fakturę/);
});
test('Rozrachunki: blokada nadpłaty faktury i większej kwoty niż pozostałość na banku',()=>{
 const s=matchFixture(),part=withInvoiceBankMatch(s,{id:'m1',bank_id:'B-IN',invoice_id:'sale',amount_cents:120000});
 assert.throws(()=>withInvoiceBankMatch(part,{id:'m2',bank_id:'B-IN',invoice_id:'sale',amount_cents:5000}),/przekracza/);
 const extra={...s,bank:[...s.bank,{id:'B-LARGE',date:'2026-11-07',amount_cents:200000,description:'Fikcyjny wpływ'}]};
 assert.throws(()=>withInvoiceBankMatch(extra,{id:'m1',bank_id:'B-LARGE',invoice_id:'sale',amount_cents:123001}),/przekracza/);
 assert.throws(()=>withInvoiceBankMatch(s,{id:'m1',bank_id:'B-OUT',invoice_id:'purchase',amount_cents:24601}),/przekracza/);
});
test('Rozrachunki: zero, ujemna kwota, NaN, powtórzony identyfikator i nieznana operacja są blokowane',()=>{
 const s=matchFixture();const good={id:'m1',bank_id:'B-IN',invoice_id:'sale',amount_cents:100};
 for(const amount_cents of [0,-1,NaN,100.5,Infinity])
  assert.throws(()=>withInvoiceBankMatch(s,{...good,amount_cents}));
 const a=withInvoiceBankMatch(s,good);
 assert.throws(()=>withInvoiceBankMatch(a,{...good,amount_cents:200}),/już istnieje/);
 assert.throws(()=>withInvoiceBankMatch(s,{...good,bank_id:'B-UNKNOWN'}),/istniejący przelew/);
});
test('Rozrachunki: przelew zarezerwowany dla wypłaty nie może być fakturą',()=>{
 let s=payrollState();
 s.bank=[{id:'PAY1',date:'2026-01-31',amount_cents:-300000,description:'Fikcyjna płaca'}];
 s=withPayrollPractice(s,{...payrollCase(),bank_transaction_id:'PAY1'});
 s.invoices=[invoiceTotals(invoice('purchase',300000))];
 assert.throws(()=>withInvoiceBankMatch(s,{id:'m1',bank_id:'PAY1',invoice_id:'purchase',amount_cents:300000}),/listy płac/);
});
test('Rozrachunki: historyczne błędne przypisania są widoczne w diagnostyce bez ich usuwania',()=>{
 const valid=matchFixture();
 const invalid={...valid,matches:[{id:'old',bank_id:'B-OUT',invoice_id:'sale',amount_cents:123000}]};
 const old=JSON.stringify(invalid);
 assert.equal(inspectInvoiceBankMatches(invalid).length,1);
 assert.equal(inspect(invalid).some(x=>x.code==='invalid_invoice_payment_match'),true);
 assert.equal(JSON.stringify(invalid),old);
 const duplicate={...valid,matches:[
  {id:'m1',bank_id:'B-IN',invoice_id:'sale',amount_cents:123000},
  {id:'m2',bank_id:'B-IN',invoice_id:'sale',amount_cents:100}]};
 assert.equal(inspectInvoiceBankMatches(duplicate).length,1);
 assert.deepEqual(inspectInvoiceBankMatches(valid),[]);
});


test('Płace: przykład dekretu Wn/Ma bilansuje brutto, netto i ręczne potrącenia',()=>{
 const state=withPayrollPractice(payrollState(),payrollCase());
 const before=JSON.stringify(state),p=payrollJournalPreview(state,'P01');
 assert.equal(p.ready,true);assert.equal(p.accrual.balanced,true);
 assert.equal(p.accrual.debit_cents,520000);
 assert.equal(p.accrual.credit_cents,520000);
 assert.equal(p.net_cents,407000);
 assert.equal(p.accrual.lines.find(x=>x.account==='404').debit_cents,520000);
 assert.equal(p.accrual.lines.find(x=>x.account==='231').credit_cents,407000);
 assert.equal(p.accrual.lines.find(x=>x.account==='229').credit_cents,95000);
 assert.equal(p.accrual.lines.find(x=>x.account==='220').credit_cents,18000);
 assert.equal(p.unclassified_employer_cost_cents,90000);
 assert.equal(p.payment,null);
 assert.equal(p.legal_verified,false);
 assert.equal(JSON.stringify(state),before);
});
test('Płace: plan zapisu bankowego powstaje tylko dla zgodnego fikcyjnego CSV',()=>{
 let state=payrollState();
 state.bank=[{id:'SALARY1',date:'2026-01-31',amount_cents:-300000,description:'Fikcyjne wynagrodzenie'}];
 const c={...payrollCase(),bank_transaction_id:'SALARY1'};
 state=withPayrollPractice(state,c);
 const preview=payrollJournalPreview(state,'P01');
 assert.equal(preview.payment_status,'matched_training_csv');
 assert.equal(preview.payment.balanced,true);
 assert.deepEqual(preview.payment.lines.map(x=>[x.account,x.debit_cents,x.credit_cents]),[
  ['231',300000,0],['130',0,300000]]);
 const invalid={...state,bank:[{...state.bank[0],amount_cents:-299999}]};
 assert.equal(payrollJournalPreview(invalid,'P01').payment,null);
});
test('Płace: bank nie pokazuje nieprzypisanego przelewu gdy jest zgodne powiązanie z listą płac',()=>{
 let state=payrollState();
 state.bank=[{id:'SALARY1',date:'2026-01-31',amount_cents:-300000,description:'Fikcyjny przelew'}];
 state=withPayrollPractice(state,{...payrollCase(),bank_transaction_id:'SALARY1'});
 const issues=inspect(state);
 assert.equal(issues.some(x=>x.code==='unmatched_bank'&&x.id==='SALARY1'),false);
 assert.equal(issues.some(x=>x.code==='unposted_bank'&&x.id==='SALARY1'),true);
});
test('Płace: księgowanie Wn 231 / Ma 130 zgadza się z fikcyjnym wyciągiem, nie tworzy drugiego kosztu',()=>{
 let state=payrollState();
 state.bank=[{id:'SALARY1',date:'2026-01-31',amount_cents:-300000,description:'Fikcyjna wypłata'}];
 state=withPayrollPractice(state,{...payrollCase(),bank_transaction_id:'SALARY1'});
 state.journals=[{id:'J-WAGE',status:'posted',date:'2026-01-31',source_type:'bank',
  source_id:'SALARY1',lines:[{account:'231',debit:300000,credit:0},{account:'130',debit:0,credit:300000}]}];
 const report=balanceReport(state);
 assert.equal(report.bank,-300000);assert.equal(report.ledgerBank,-300000);
 assert.equal(report.debit,report.credit);
 assert.equal(report.profit,0);
 assert.equal(inspect(state).some(x=>['payroll_bank_accounts','unmatched_bank','bank_difference','unposted_bank'].includes(x.code)),false);
});
test('Płace: przychód/koszt wynagrodzeń występuje przy liście płac, a nie przy samej wypłacie',()=>{
 let state=payrollState();
 state=withPayrollPractice(state,payrollCase());
 const p=payrollJournalPreview(state,'P01'),lines=p.accrual.lines.map(l=>({
  account:l.account,debit:l.debit_cents,credit:l.credit_cents
 }));
 state.journals=[{id:'J-GROSS',status:'posted',date:'2026-01-31',source_type:'manual',source_id:'',
  lines}];
 const report=balanceReport(state);
 assert.equal(report.profit,-520000);
 assert.equal(report.debit,520000);
 assert.equal(report.credit,520000);
 assert.equal(report.accounts.find(x=>x.code==='404').balance,520000);
});
test('Płace: błędny i podwójny dekret bankowy zostaje wskazany, nie skasowany',()=>{
 let state=payrollState();
 state.bank=[{id:'SALARY1',date:'2026-01-31',amount_cents:-300000,description:'Fikcyjna wypłata'}];
 state=withPayrollPractice(state,{...payrollCase(),bank_transaction_id:'SALARY1'});
 state.journals=[{id:'J-WRONG',status:'posted',date:'2026-01-31',source_type:'bank',
  source_id:'SALARY1',lines:[{account:'400',debit:300000,credit:0},{account:'130',debit:0,credit:300000}]}];
 const before=JSON.stringify(state);
 assert.ok(inspect(state).some(x=>x.code==='payroll_bank_accounts'));
 assert.equal(JSON.stringify(state),before);
 state.journals=[...state.journals,{...state.journals[0],id:'J-WRONG-2'}];
 assert.ok(inspect(state).some(x=>x.code==='payroll_bank_duplicate_journal'));
});
test('Płace: zmieniona kartoteka blokuje podpowiedź księgową i nie udaje zgodności',()=>{
 const state=withPayrollPractice(payrollState(),payrollCase());
 const changed=withPersonnelCase(state,{...fakeEmployee(),monthly_gross_cents:530000});
 const result=payrollJournalPreview(changed,'P01');
 assert.equal(result.ready,false);assert.equal(result.ledger_posted,false);
});


test('Duplikat dekretu aktywnej faktury jest wykrywany bez zmiany dziennika',()=>{
 const s=fullScenario(),before=JSON.stringify(s);
 s.journals.push({...s.journals[0],id:'drugi-zapis-faktury'});
 const snapshot=JSON.stringify(s);
 assert.ok(inspect(s).some(i=>i.code==='duplicate_invoice_posting'&&i.id==='sale'));
 assert.equal(JSON.stringify(s),snapshot);
 assert.notEqual(snapshot,before);
});
test('Duplikat dekretu jednego przelewu jest wykrywany nawet gdy oba Wn/Ma się bilansują',()=>{
 const s=fullScenario();
 s.journals.push({...s.journals[2],id:'drugi-zapis-bankowy'});
 assert.ok(inspect(s).some(i=>i.code==='duplicate_bank_posting'&&i.id===s.bank[0].id));
});
test('Osierocony dekret faktury i przelewu zgłasza brak dowodu',()=>{
 const s=fullScenario();
 s.journals.push({id:'obca-fv',status:'posted',source_type:'invoice',source_id:'NIE-ISTNIEJE',
  lines:[{account:'201',debit:100,credit:0},{account:'700',debit:0,credit:100}]});
 s.journals.push({id:'obcy-bank',status:'posted',source_type:'bank',source_id:'NIE-ISTNIEJE',
  lines:[{account:'130',debit:100,credit:0},{account:'201',debit:0,credit:100}]});
 const codes=inspect(s).map(i=>i.code);
 assert.ok(codes.includes('orphan_invoice_posting'));
 assert.ok(codes.includes('orphan_bank_posting'));
});
test('Jawne storno wyklucza zapis z aktywnych duplikatów',()=>{
 const s=fullScenario();
 s.journals.push({...s.journals[0],id:'drugi-zapis-faktury'});
 assert.ok(inspect(s).some(i=>i.code==='duplicate_invoice_posting'));
 s.journals.push({id:'storno-drugiego',status:'posted',reversal_of:'drugi-zapis-faktury',
  source_type:'manual',source_id:'',lines:s.journals[0].lines.map(x=>({account:x.account,debit:x.credit,credit:x.debit}))});
 assert.ok(!inspect(s).some(i=>i.code==='duplicate_invoice_posting'));
});


test('Nie można uznać dekretu szkicu faktury za zaksięgowaną wystawioną fakturę',()=>{
 const s=fullScenario();
 s.invoices[0].status='draft';
 const before=JSON.stringify(s);
 const issues=inspect(s);
 assert.ok(issues.some(x=>x.code==='posting_unissued_invoice'&&x.id==='jsale'));
 assert.equal(JSON.stringify(s),before,'audyt nie zmienia zapisów kursanta');
 s.invoices[0].status='issued';
 assert.equal(inspect(s).some(x=>x.code==='posting_unissued_invoice'),false);
});
test('Zapis nie może dotyczyć faktury o nieznanym statusie',()=>{
 const s=fullScenario();
 s.invoices[1].status='cancelled';
 assert.ok(inspect(s).some(x=>x.code==='posting_unissued_invoice'&&x.id==='jpurchase'));
});


test('Cykl kadrowo-płacowy: puste biuro pokazuje brak kroków, a nie kompletność',()=>{
 const initial=EMPTY(),snap=JSON.stringify(initial),r=payrollLifecycleChecklist(initial,'P01');
 assert.equal(r.ready_for_training_review,false);
 assert.equal(r.steps.find(x=>x.key==='personnel').status,'missing');
 assert.equal(r.steps.find(x=>x.key==='payroll').status,'blocked');
 assert.equal(r.legal_review,'not_tested');
 assert.equal(r.real_bank,'not_verified');
 assert.equal(r.ledger_posted,false);
 assert.equal(r.real_e2e,'not_tested');
 assert.equal(JSON.stringify(initial),snap);
});
test('Cykl kadrowo-płacowy: prawidłowe obliczenia nie zastępują dokumentów i przelewu',()=>{
 const state=withPayrollPractice(payrollState(),payrollCase('P01'));
 const result=payrollLifecycleChecklist(state,'P01');
 assert.equal(result.steps.find(x=>x.key==='documents').status,'pending');
 assert.equal(result.steps.find(x=>x.key==='payroll').status,'arithmetically_consistent');
 assert.equal(result.steps.find(x=>x.key==='bank').status,'pending');
 assert.equal(result.steps.find(x=>x.key==='settlement').status,'pending');
 assert.equal(result.ready_for_training_review,false);
});
test('Cykl kadrowo-płacowy: po dopasowaniu fikcyjnego CSV i netto nadal brak statusu E2E',()=>{
 const bank=[{id:'SALARY-FULL',date:'2026-01-31',amount_cents:-407000}];
 let state=withPayrollPractice({...payrollState(),bank},{
  ...payrollCase('P01'),paid_cents:407000,bank_transaction_id:'SALARY-FULL'});
 const before=JSON.stringify(state);
 const partial=payrollLifecycleChecklist(state,'P01');
 assert.equal(partial.steps.find(x=>x.key==='bank').status,'csv_matched');
 assert.equal(partial.steps.find(x=>x.key==='settlement').status,'amount_reconciled');
 assert.equal(partial.ready_for_training_review,false,'Zaznaczenie dokumentów to osobny etap');
 state=withPersonnelCase(state,{...readPersonnelCases(state).P01,
  document_drafts:{...readPersonnelCases(state).P01.document_drafts,payroll_draft:true}});
 const r=payrollLifecycleChecklist(state,'P01');
 assert.equal(r.ready_for_training_review,true,'Tylko gotowość do recenzji ćwiczenia');
 assert.equal(r.legal_review,'not_tested');
 assert.equal(r.actual_documents,'not_verified');
 assert.equal(r.ledger_posted,false);
 assert.equal(r.real_e2e,'not_tested');
 assert.equal(JSON.stringify(withPayrollPractice({...payrollState(),bank},{
  ...payrollCase('P01'),paid_cents:407000,bank_transaction_id:'SALARY-FULL'})),before);
});
test('Cykl kadrowo-płacowy: odejście wymaga trzech dodatkowych projektów, nie udaje odprawy',()=>{
 let state=payrollState();
 state.bank=[{id:'SALARY-EXIT',date:'2026-01-31',amount_cents:-251000}];
 state=withPayrollPractice(state,{...payrollCase('P02'),bank_transaction_id:'SALARY-EXIT'});
 const before=payrollLifecycleChecklist(state,'P02');
 assert.equal(before.steps.find(x=>x.key==='exit').status,'pending');
 assert.equal(before.ready_for_training_review,false);
 const person=readPersonnelCases(state).P02;
 state=withPersonnelCase(state,{...person,document_drafts:Object.fromEntries(Object.keys(PERSONNEL_FLAGS).map(k=>[k,true]))});
 const after=payrollLifecycleChecklist(state,'P02');
 assert.equal(after.steps.find(x=>x.key==='exit').status,'marked_by_student');
 assert.equal(after.ready_for_training_review,true);
 assert.equal(after.actual_documents,'not_verified');
 assert.equal(after.real_bank,'not_verified');
});
test('Cykl kadrowo-płacowy: zmieniona umowa odbiera zgodność płac i banku',()=>{
 const s=withPayrollPractice(payrollState(),payrollCase('P01'));
 const state=withPersonnelCase(s,{...readPersonnelCases(s).P01,monthly_gross_cents:530000});
 const before=JSON.stringify(state),result=payrollLifecycleChecklist(state,'P01');
 assert.equal(result.steps.find(x=>x.key==='payroll').status,'stale');
 assert.equal(result.steps.find(x=>x.key==='bank').status,'blocked');
 assert.equal(result.steps.find(x=>x.key==='settlement').status,'blocked');
 assert.equal(result.ready_for_training_review,false);
 assert.equal(JSON.stringify(state),before);
});

test('Płace do dziennika: szkic naliczenia nie księguje automatycznie',()=>{
 const s=withPayrollPractice(payrollState(),payrollCase('P01')),before=JSON.stringify(s);
 const d=payrollJournalDraft(s,'P01','accrual','J-PAY-ACCRUAL');
 assert.equal(d.status,'draft');assert.equal(d.source_type,'manual');assert.equal(d.date,'2026-01-31');
 assert.deepEqual(d.payroll_ref,{employee_id:'P01',period:'2026-01',stage:'accrual'});
 assert.equal(d.lines.reduce((n,l)=>n+l.debit-l.credit,0),0);
 assert.equal(d.lines.find(l=>l.account==='404').debit,520000);
 assert.equal(d.lines.find(l=>l.account==='231').credit,407000);
 assert.equal(JSON.stringify(s),before);
 assert.throws(()=>payrollJournalDraft({...s,journals:[{...d,status:'posted'}]},'P01','accrual','J2'),/już zaksięgowano/);
});
test('Płace do dziennika: wypłata z CSV nie tworzy drugiego kosztu, storno odblokowuje',()=>{
 let s=payrollState();
 s.bank=[{id:'SALARY1',date:'2026-01-31',amount_cents:-300000,description:'Fikcyjna wypłata'}];
 s=withPayrollPractice(s,{...payrollCase(),bank_transaction_id:'SALARY1'});
 const d=payrollJournalDraft(s,'P01','payment','J-PAY-BANK');
 assert.equal(d.status,'draft');assert.equal(d.source_type,'bank');assert.equal(d.source_id,'SALARY1');
 assert.deepEqual(d.lines,[{account:'231',debit:300000,credit:0},{account:'130',debit:0,credit:300000}]);
 assert.equal(d.lines.some(l=>l.account==='404'),false);
 const posted={...d,status:'posted'};
 assert.equal(balanceReport({...s,journals:[posted]}).ledgerBank,-300000);
 assert.throws(()=>payrollJournalDraft({...s,journals:[posted]},'P01','payment','J2'),/już zaksięgowano/);
 const reversed={id:'REV',status:'posted',date:'2026-01-31',source_type:'manual',source_id:'',
  reversal_of:posted.id,lines:posted.lines.map(l=>({account:l.account,debit:l.credit,credit:l.debit}))};
 assert.equal(payrollJournalDraft({...s,journals:[posted,reversed]},'P01','payment','J3').status,'draft');
 assert.throws(()=>payrollJournalDraft({...s,bank:[]},'P01','payment','J4'),/wymaga fikcyjnego CSV/);
});
test('Płace do dziennika: nieznany pracownik, etap i identyfikator są odrzucane',()=>{
 const s=withPayrollPractice(payrollState(),payrollCase());
 assert.throws(()=>payrollJournalDraft(s,'P03','accrual','J1'));
 assert.throws(()=>payrollJournalDraft(s,'P01','tax','J1'));
 assert.throws(()=>payrollJournalDraft(s,'P01','accrual','nie poprawne id'));
});

import {inspectPayrollLedger} from '../src/accounting/payroll-ledger-audit.js';

test('Integracja płac: poprawne naliczenie w dzienniku ma 0 dodatkowych błędów',()=>{
  const s=withPayrollPractice(payrollState(),payrollCase());
  const draft=payrollJournalDraft(s,'P01','accrual','ACCRUAL-1');
  const changed={...s,journals:[{...draft,status:'posted'}]};
  const snapshot=JSON.stringify(changed);
  assert.deepEqual(inspectPayrollLedger(changed),[]);
  assert.equal(JSON.stringify(changed),snapshot);
});
test('Integracja płac: zbilansowane, ale fałszywe potrącenie nie przechodzi kontroli',()=>{
  const s=withPayrollPractice(payrollState(),payrollCase());
  const draft=payrollJournalDraft(s,'P01','accrual','ACCRUAL-1');
  const wrong={...draft,status:'posted',lines:draft.lines.map(x=>({...x}))};
  wrong.lines.find(x=>x.account==='404').debit+=100;
  wrong.lines.find(x=>x.account==='231').credit+=100;
  const issues=inspectPayrollLedger({...s,journals:[wrong]});
  assert.ok(issues.some(x=>x.code==='payroll_ledger_mismatch'));
});
test('Integracja płac: niewłaściwy miesiąc i podwójne naliczenie są wykrywane',()=>{
  const s=withPayrollPractice(payrollState(),payrollCase());
  const draft=payrollJournalDraft(s,'P01','accrual','ACCRUAL-1');
  const posted={...draft,status:'posted'};
  const duplicate={...posted,id:'ACCRUAL-2'};
  const changed={...s,journals:[posted,duplicate]};
  assert.ok(inspectPayrollLedger(changed).some(x=>x.code==='payroll_ledger_duplicate'));
  const stale={...s,journals:[{...posted,payroll_ref:{...posted.payroll_ref,period:'2025-12'}}]};
  assert.ok(inspectPayrollLedger(stale).some(x=>x.code==='payroll_ledger_stale'));
  assert.deepEqual(inspectPayrollLedger({...s,journals:[{...posted,payroll_ref:null}]}).map(x=>x.code),['payroll_ref_invalid']);
});
test('Integracja płac: sam przelew nie zalicza naliczenia; poprawna para przechodzi',()=>{
  let s=payrollState();
  s={...s,bank:[{id:'SALARY1',date:'2026-01-31',amount_cents:-300000,description:'Fikcyjny przelew'}]};
  s=withPayrollPractice(s,{...payrollCase(),bank_transaction_id:'SALARY1'});
  const accrual={...payrollJournalDraft(s,'P01','accrual','ACCRUAL-1'),status:'posted'};
  const payment={...payrollJournalDraft(s,'P01','payment','PAYMENT-1'),status:'posted'};
  assert.ok(inspectPayrollLedger({...s,journals:[payment]}).some(x=>x.code==='payroll_payment_before_accrual'));
  const both={...s,journals:[accrual,payment]};
  assert.deepEqual(inspectPayrollLedger(both),[]);
  assert.equal(inspect(both).some(x=>['payroll_ledger_mismatch','payroll_payment_before_accrual'].includes(x.code)),false);
  assert.ok(inspectPayrollLedger({...s,journals:[accrual,{...payment,source_id:'OTHER'}]})
    .some(x=>x.code==='payroll_ledger_mismatch'));
});
test('Integracja płac: storno nie tworzy fałszywego duplikatu',()=>{
  const s=withPayrollPractice(payrollState(),payrollCase());
  const posted={...payrollJournalDraft(s,'P01','accrual','ACCRUAL-1'),status:'posted'};
  const reversed={id:'REV-1',status:'posted',date:posted.date,source_type:'manual',source_id:'',
    reversal_of:posted.id,lines:posted.lines.map(l=>({account:l.account,debit:l.credit,credit:l.debit}))};
  assert.deepEqual(inspectPayrollLedger({...s,journals:[posted,reversed]}),[]);
});


import {auditCompanyLifecycle} from '../src/accounting/lifecycle-audit.js';

test('Ścieżka firmy: pusty stan nie udaje ukończenia',()=>{
 const r=auditCompanyLifecycle(EMPTY(),null);
 assert.equal(r.steps.length,8);
 assert.equal(r.finished_training_stages,0);
 assert.equal(r.completed,false);
 assert.equal(r.integrated_full_cycle,'not_tested');
 assert.equal(r.steps.at(-1).status,'not_implemented');
});
test('Ścieżka: faktury i bank rozpoznane, ale bez kadr i majątku nie ma pełnego cyklu',()=>{
 const s=fullScenario(),r=auditCompanyLifecycle(s,null);
 assert.equal(r.steps.find(x=>x.key==='invoices').status,'passed_training');
 assert.equal(r.steps.find(x=>x.key==='bank').status,'passed_training');
 assert.equal(r.steps.find(x=>x.key==='payroll').status,'needs_work');
 assert.equal(r.steps.find(x=>x.key==='asset').status,'needs_work');
 assert.equal(r.completed,false);
});
test('Ścieżka: trzeci wiersz CSV bez własnego dekretu blokuje etap bankowy',()=>{
 const s=fullScenario();
 s.bank.push({id:'EXTRA-ROW',date:'2026-11-20',amount_cents:5000,description:'Fikcyjny wpływ bez dekretu'});
 const before=JSON.stringify(s),r=auditCompanyLifecycle(s);
 assert.equal(r.steps.find(x=>x.key==='invoices').status,'passed_training');
 assert.equal(r.steps.find(x=>x.key==='bank').status,'needs_work');
 assert.equal(JSON.stringify(s),before);
});
test('Ścieżka: ręczny dekret konta 130 bez wiersza CSV blokuje zaliczenie banku',()=>{
 const s=fullScenario();
 s.journals.push({id:'MANUAL-130',date:'2026-11-20',status:'posted',source_type:'manual',source_id:'',
  lines:[{account:'130',debit:500,credit:0},{account:'800',debit:0,credit:500}]});
 assert.equal(auditCompanyLifecycle(s).steps.find(x=>x.key==='bank').status,'needs_work');
});
test('Ścieżka: dekret CSV z obcego miesiąca nie zalicza banku',()=>{
 const s=fullScenario();s.journals.find(j=>j.id==='jb1').date='2026-10-02';
 const r=auditCompanyLifecycle(s);
 assert.equal(r.steps.find(x=>x.key==='invoices').status,'passed_training');
 assert.equal(r.steps.find(x=>x.key==='bank').status,'needs_work');
});
test('Ścieżka: sam poprawny przelew bez dekretu banku nie wystarcza',()=>{
 const s=fullScenario();s.journals=s.journals.filter(j=>j.source_type!=='bank');
 const r=auditCompanyLifecycle(s,null);
 assert.equal(r.steps.find(x=>x.key==='invoices').status,'passed_training');
 assert.equal(r.steps.find(x=>x.key==='bank').status,'needs_work');
});
test('Ścieżka: zasymulowane dokumenty D01-D36 bez wzorca księgowań nie dostają zaliczenia',()=>{
 const r=auditCompanyLifecycle(fullScenario(),fakeManifest);
 assert.equal(r.steps.find(x=>x.key==='month').status,'needs_work');
 assert.equal(r.steps.at(-1).status,'not_implemented');
 assert.equal(r.real_two_account_e2e,'not_tested');
});


test('Ścieżka: zbilansowane, ale błędne konto banku nie zalicza rozrachunków',()=>{
 const s=fullScenario();
 s.journals.find(j=>j.id==='jb1').lines[1].account='700';
 const r=auditCompanyLifecycle(s,null);
 assert.equal(r.steps.find(x=>x.key==='bank').status,'needs_work');
 assert.equal(r.completed,false);
});

test('Jeden okres: sprzedaż i zakup z różnych miesięcy nie zaliczają faktur',()=>{
 const s=fullScenario();
 s.invoices[0].date='2026-10-01';
 const r=auditCompanyLifecycle(s,null);
 assert.equal(r.period_scope.month,'2026-11');
 assert.deepEqual(r.period_scope.seen_invoice_months,['2026-10','2026-11']);
 assert.equal(r.steps.find(x=>x.key==='invoices').status,'needs_work');
 assert.equal(r.steps.find(x=>x.key==='bank').status,'needs_work');
});
test('Jeden okres: prawidłowy dekret przelewu z innego miesiąca nie zalicza banku',()=>{
 const s=fullScenario();
 s.bank[0].date='2026-12-05';
 const r=auditCompanyLifecycle(s,null);
 assert.equal(r.period_scope.month,'2026-11');
 assert.equal(r.steps.find(x=>x.key==='invoices').status,'passed_training');
 assert.equal(r.steps.find(x=>x.key==='bank').status,'needs_work');
});
test('Jeden okres: obie faktury przesunięte na grudzień wymagają grudniowych przelewów',()=>{
 const s=fullScenario();
 for(const invoice of s.invoices)invoice.date='2026-12-01';
 // Przeniesienie okresu wymaga również dekretów faktur z grudnia.
 for(const entry of s.journals.filter(j=>j.source_type==='invoice'))entry.date='2026-12-01';
 const r=auditCompanyLifecycle(s,null);
 assert.equal(r.period_scope.month,'2026-12');
 assert.equal(r.steps.find(x=>x.key==='invoices').status,'passed_training');
 assert.equal(r.steps.find(x=>x.key==='bank').status,'needs_work');
});
test('Jeden okres: dodatkowe faktury późniejszego miesiąca rozpoczynają nowy okres',()=>{
 const s=fullScenario();
 s.invoices.push({...s.invoices[0],id:'new-period',number:'CW/FV/12',date:'2026-12-01'});
 const r=auditCompanyLifecycle(s,null);
 assert.equal(r.period_scope.month,'2026-12');
 assert.equal(r.steps.find(x=>x.key==='invoices').status,'needs_work');
 assert.equal(r.finished_training_stages,0);
 assert.equal(r.integrated_full_cycle,'not_tested');
});


import {taxCloseTrainingAudit,withScenarioBankPosting,inspectScenarioBankBridge as inspectBankIntegrity} from '../src/accounting/tax-close-training.js';
import {inspectScenarioInvoiceBridge,withScenarioInvoiceLink,withScenarioInvoicePosting,scenarioInvoiceModelLines} from '../src/accounting/scenario-invoice-bridge.js';
import {inspectScenarioCorrectionBridge,withScenarioCorrectionJournal} from '../src/accounting/scenario-correction-bridge.js';
test('Zamknięcie szkoleniowe: sumy VAT z istniejącego miesiąca, bez wysyłki KSeF/JPK/UPO',()=>{
 const state=fullScenario();
 for(const j of state.journals.filter(x=>x.source_type==='bank'))j.date=state.bank.find(b=>b.id===j.source_id).date;
 const before=JSON.stringify(state),r=taxCloseTrainingAudit(state);
 assert.equal(r.period,'2026-11');
 assert.equal(r.figures.sale_vat_cents,23000);
 assert.equal(r.figures.purchase_vat_cents,4600);
 assert.equal(r.figures.vat_difference_cents,18400);
 assert.equal(r.figures.bank_statement_cents,98400);
 assert.equal(r.figures.bank_ledger_cents,98400);
 assert.equal(r.checks.find(x=>x.key==='invoice_posting').passed,true);
 assert.equal(r.checks.find(x=>x.key==='bank').passed,true);
 assert.equal(r.checks.find(x=>x.key==='payroll_assets').passed,false);
 assert.equal(r.ready_for_training_review,false);
 assert.equal(r.draft_documents.ksef.status,'NOT_SENT_TRAINING_REFERENCE_ONLY');
 assert.equal(r.draft_documents.jpk.status,'NOT_GENERATED_NOT_SCHEMA_VALIDATED');
 assert.equal(r.draft_documents.upo.status,'NOT_ISSUED');
 assert.equal(r.completed,false);
 assert.equal(JSON.stringify(state),before);
});
test('Zamknięcie szkoleniowe nie zalicza faktury bez księgowania lub innego miesiąca',()=>{
 const s=fullScenario();
 s.journals=s.journals.filter(j=>j.source_id!==s.invoices[0].id);
 assert.equal(taxCloseTrainingAudit(s).checks.find(x=>x.key==='invoice_posting').passed,false);
 const other=fullScenario();other.bank[0].date='2026-12-01';
 assert.equal(taxCloseTrainingAudit(other).checks.find(x=>x.key==='bank').passed,false);
 assert.equal(taxCloseTrainingAudit(other).ready_for_training_review,false);
});
test('Zamknięcie szkoleniowe wykrywa zbilansowany, ale niewłaściwy dekret i niezbilansowanie',()=>{
 const s=fullScenario();s.journals.find(j=>j.source_type==='invoice'&&j.source_id==='sale').lines[1].account='800';
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='invoice_posting').passed,false);
 const bad=fullScenario();bad.journals[0].lines[0].debit++;
 assert.equal(taxCloseTrainingAudit(bad).checks.find(x=>x.key==='ledger').passed,false);
});
test('Puste ćwiczenie nie generuje fałszywego UPO, wyniku podatkowego ani ukończenia',()=>{
 const r=taxCloseTrainingAudit(EMPTY());
 assert.equal(r.source_count,0);
 assert.equal(r.period,null);
 assert.equal(r.ready_for_training_review,false);
 assert.equal(r.completed,false);
 assert.equal(r.legal_review,'not_tested');
 assert.equal(r.authorized_e2e,'not_tested');
 assert.equal(r.draft_documents.upo.status,'NOT_ISSUED');
});


import {acquisitionLines as assetAcquisitionLines} from '../src/accounting/assets-core.js';
test('Zakup środka trwałego: zgodny dekret 010/221/202 jest technicznie rozpoznany bez zatwierdzenia VAT',()=>{
 const s=fullScenario(),invoice=s.invoices.find(i=>i.kind==='purchase');
 const asset={id:'A1',inventory_no:'CW/INW/1',name:'Fikcyjna maszyna',category:'machine',
  invoice_id:invoice.id,in_service_date:'2026-11-02',start_month:'2026-11',months:12,
  residual_cents:0,deductible_bps:10000,status:'active'};
 s.assets=[asset];
 const posting=s.journals.find(j=>j.source_type==='invoice'&&j.source_id===invoice.id);
 posting.lines=assetAcquisitionLines(asset,s);
 posting.asset_id=asset.id;posting.asset_action='acquire';
 for(const j of s.journals.filter(x=>x.source_type==='bank'))j.date=s.bank.find(b=>b.id===j.source_id).date;
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.issues.length,0);
 assert.equal(r.checks.find(x=>x.key==='invoice_posting').passed,true);
 assert.ok(r.review_notes.some(x=>x.includes('010/221/202')));
 assert.equal(r.figures.purchase_vat_cents,4600);
 assert.equal(r.legal_review,'not_tested');
 assert.equal(r.draft_documents.jpk.status,'NOT_GENERATED_NOT_SCHEMA_VALIDATED');
 assert.equal(r.completed,false);
});
test('Zakup środka trwałego z błędnym kontem nie dostaje szkoleniowego zaliczenia',()=>{
 const s=fullScenario(),invoice=s.invoices.find(i=>i.kind==='purchase');
 const asset={id:'A1',inventory_no:'CW/INW/1',name:'Fikcyjna maszyna',category:'machine',
  invoice_id:invoice.id,in_service_date:'2026-11-02',start_month:'2026-11',months:12,
  residual_cents:0,deductible_bps:10000,status:'active'};
 s.assets=[asset];
 const j=s.journals.find(j=>j.source_type==='invoice'&&j.source_id===invoice.id);
 j.lines=assetAcquisitionLines(asset,s);j.lines[0].account='400';j.asset_id=asset.id;j.asset_action='acquire';
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='invoice_posting').passed,false);
 assert.ok(r.issues.some(x=>x.code==='asset_acquisition_posting_mismatch'));
});


import {taxCloseTrainingReportHTML} from '../src/accounting/tax-close-training.js';
test('Lokalny raport kontrolny do recenzji zawiera kwoty i jawne NIE WYSŁANO',()=>{
 const s=fullScenario(),html=taxCloseTrainingReportHTML(s);
 assert.match(html,/BRAK WYSYŁKI URZĘDOWEJ/);
 assert.match(html,/184,00 PLN/);
 assert.match(html,/KSeF: NIE WYSŁANO/);
 assert.match(html,/JPK: NIE WYGENEROWANO/);
 assert.match(html,/UPO: NIE WYDANO/);
 assert.match(html,/Odbiór eksperta: NIE PRZEPROWADZONO/);
 assert.ok(!html.includes('<form'));
});
test('Lokalny raport nie wykonuje HTML z nieprawidłowej faktury i nie mutuje danych',()=>{
 const s=fullScenario();
 s.invoices[0].number='<script>alert(1)</script>';
 s.journals=s.journals.filter(j=>j.source_id!==s.invoices[0].id);
 const before=JSON.stringify(s),html=taxCloseTrainingReportHTML(s);
 assert.ok(!html.includes('<script>alert(1)</script>'));
 assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
 assert.equal(JSON.stringify(s),before);
});


test('Ścieżka życia firmy rozpoznaje prawidłowe przyjęcie majątku zamiast zwykłego kosztu',()=>{
 const s=fullScenario(),invoice=s.invoices.find(i=>i.kind==='purchase');
 const card={id:'LIFE-A1',inventory_no:'CW/INW/11',name:'Maszyna fikcyjna',category:'machine',
  invoice_id:invoice.id,in_service_date:'2026-11-02',start_month:'2026-11',
  months:12,residual_cents:0,deductible_bps:10000,status:'active'};
 s.assets=[card];
 const j=s.journals.find(j=>j.source_type==='invoice'&&j.source_id===invoice.id);
 j.lines=assetAcquisitionLines(card,s);j.asset_action='acquire';j.asset_id=card.id;
 const before=JSON.stringify(s),audit=auditCompanyLifecycle(s,null);
 assert.equal(audit.steps.find(x=>x.key==='invoices').status,'passed_training');
 assert.equal(audit.steps.find(x=>x.key==='asset').status,'needs_work');
 assert.equal(audit.steps.at(-1).status,'not_implemented');
 assert.equal(audit.completed,false);
 assert.equal(JSON.stringify(s),before);
});
test('Ścieżka firmy nie zalicza zakupionego środka trwałego z błędnym kontem',()=>{
 const s=fullScenario(),invoice=s.invoices.find(i=>i.kind==='purchase');
 const card={id:'LIFE-A1',inventory_no:'CW/INW/11',name:'Maszyna fikcyjna',category:'machine',
  invoice_id:invoice.id,in_service_date:'2026-11-02',start_month:'2026-11',
  months:12,residual_cents:0,deductible_bps:10000,status:'active'};
 s.assets=[card];
 const j=s.journals.find(j=>j.source_type==='invoice'&&j.source_id===invoice.id);
 j.lines=assetAcquisitionLines(card,s);j.asset_action='acquire';j.asset_id=card.id;
 j.lines[0].account='400';
 assert.equal(auditCompanyLifecycle(s,null).steps.find(x=>x.key==='invoices').status,'needs_work');
});

test('Kontrola CSV: każdy wyciąg ma własny aktywny dekret bankowy (bez danych prawdziwych)',()=>{
 const s=fullScenario();
 for(const j of s.journals.filter(j=>j.source_type==='bank'))j.date=s.bank.find(b=>b.id===j.source_id).date;
 const before=JSON.stringify(s),r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='bank').passed,true);
 assert.equal(r.checks.find(x=>x.key==='bank_sources').passed,true);
 assert.equal(r.issues.filter(x=>x.code.startsWith('bank_')).length,0);
 assert.equal(r.ready_for_training_review,false,'Kadry i majątek nadal wymagają przebiegu');
 assert.equal(JSON.stringify(s),before);
});
test('Kontrola CSV: ręczny dekret 130 nie maskuje braku księgowania wiersza wyciągu',()=>{
 const s=fullScenario();
 for(const j of s.journals.filter(j=>j.source_type==='bank'))j.date=s.bank.find(b=>b.id===j.source_id).date;
 s.bank.push({id:'EXTRA-CSV',date:'2026-11-18',amount_cents:500});
 s.journals.push({id:'MANUAL-MASK',date:'2026-11-18',status:'posted',source_type:'manual',source_id:'',
  lines:[{account:'130',debit:500,credit:0},{account:'800',debit:0,credit:500}]});
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='bank').passed,true,'Zwykła suma maskuje brak');
 assert.equal(r.checks.find(x=>x.key==='bank_sources').passed,false);
 assert.ok(r.issues.some(x=>x.code==='bank_row_missing_or_duplicate_posting'&&x.invoice==='EXTRA-CSV'));
 assert.ok(r.issues.some(x=>x.code==='bank_ledger_entry_without_period_csv'&&x.invoice==='MANUAL-MASK'));
 assert.equal(r.checks.find(x=>x.key==='invoice_posting').passed,true,
  'Błędy CSV nie są mylone z kontrolą samych faktur');
 assert.equal(r.ready_for_training_review,false);
});
test('Kontrola CSV: błędna data, duplikat, kwota i storno nie przechodzą',()=>{
 const s=fullScenario();
 for(const j of s.journals.filter(j=>j.source_type==='bank'))j.date=s.bank.find(b=>b.id===j.source_id).date;
 const wrongDate=structuredClone(s);wrongDate.journals.find(j=>j.id==='jb1').date='2026-12-01';
 assert.equal(taxCloseTrainingAudit(wrongDate).checks.find(c=>c.key==='bank_sources').passed,false);
 const wrongAmount=structuredClone(s);
 wrongAmount.journals.find(j=>j.id==='jb1').lines[0].debit+=1;
 wrongAmount.journals.find(j=>j.id==='jb1').lines[1].credit+=1;
 assert.ok(taxCloseTrainingAudit(wrongAmount).issues.some(x=>x.code==='bank_source_amount_or_period_mismatch'));
 const duplicate=structuredClone(s);duplicate.journals.push({...duplicate.journals.find(j=>j.id==='jb1'),id:'jb1-again'});
 assert.ok(taxCloseTrainingAudit(duplicate).issues.some(x=>x.code==='bank_row_missing_or_duplicate_posting'));
 const reversed=structuredClone(s),orig=reversed.journals.find(j=>j.id==='jb1');
 reversed.journals.push({...reverseJournal(orig,'2026-11-25'),id:'REV-JB1'});
 assert.equal(taxCloseTrainingAudit(reversed).checks.find(c=>c.key==='bank_sources').passed,false);
});

test('Wynik i płynność w jednej firmie to odrębne wielkości z tego samego miesiąca',()=>{
 const s=fullScenario();
 for(const j of s.journals.filter(j=>j.source_type==='bank'))j.date=s.bank.find(b=>b.id===j.source_id).date;
 const before=JSON.stringify(s),r=taxCloseTrainingAudit(s),f=r.training_result;
 assert.equal(f.revenue_cents,100000);assert.equal(f.expense_cents,20000);
 assert.equal(f.profit_or_loss_cents,80000);assert.equal(f.result_label,'zysk modelowy');
 assert.equal(f.bank_inflow_cents,123000);assert.equal(f.bank_outflow_cents,24600);
 assert.equal(f.bank_net_movement_cents,98400);
 assert.notEqual(f.profit_or_loss_cents,f.bank_net_movement_cents);
 assert.equal(f.status,'bank_and_journal_reconciled_training');
 assert.equal(r.completed,false);assert.equal(JSON.stringify(s),before);
});
test('Koszt bez zapłaty może dać stratę, a CSV nadal pokazuje dodatni przepływ banku',()=>{
 const s=fullScenario();
 for(const j of s.journals.filter(j=>j.source_type==='bank'))j.date=s.bank.find(b=>b.id===j.source_id).date;
 s.journals.push({id:'EXPENSE-NOV',date:'2026-11-15',source_type:'manual',source_id:'',status:'posted',
  lines:[{account:'400',debit:200000,credit:0},{account:'202',debit:0,credit:200000}]});
 const r=taxCloseTrainingAudit(s),f=r.training_result;
 assert.equal(f.result_label,'strata modelowa');assert.equal(f.profit_or_loss_cents,-120000);
 assert.equal(f.bank_net_movement_cents,98400);assert.equal(r.completed,false);
 const html=taxCloseTrainingReportHTML(s);
 assert.match(html,/strata modelowa/);assert.match(html,/1.*200,00 PLN|1.*200,00/);
 assert.match(html,/nie jest przepływem gotówki/);
});
test('Wynik miesięczny nie miesza kosztów z poprzedniego okresu ani nie deklaruje podatku',()=>{
 const s=fullScenario();
 for(const j of s.journals.filter(j=>j.source_type==='bank'))j.date=s.bank.find(b=>b.id===j.source_id).date;
 s.journals.push({id:'EXPENSE-OCT',date:'2026-10-31',source_type:'manual',source_id:'',status:'posted',
  lines:[{account:'400',debit:999999,credit:0},{account:'202',debit:0,credit:999999}]});
 const f=taxCloseTrainingAudit(s).training_result;
 assert.equal(f.profit_or_loss_cents,80000);
 assert.equal(f.status,'bank_and_journal_reconciled_training');
 assert.match(f.explanation,/NIE jest saldo otwarcia ani dochód podatkowy/);
 const html=taxCloseTrainingReportHTML(s);
 assert.match(html,/To nie jest JPK|TO NIE JEST JPK/);
});

import {planAcquisition as lifecycleAcquire,planDepreciation as lifecycleDepreciate,
 planSale as lifecycleSell} from '../src/accounting/assets-core.js';

/** Jedna fikcyjna firma, jeden miesiąc: źródłowe dokumenty, CSV, kadry,
 * płace, majątek, sprzedaż środka, bilans i 36 odrębnych ćwiczeń.
 * Nic nie trafia do Supabase; brak stawek prawnych, KSeF/JPK/UPO i logowania.
 */
function fictionalFullCompanyMonth(deductible_bps=10000){
 const {manifest,state:practice}=completeIntegratedFixture();
 let s=payrollState();
 s.company={schema_version:1,status:'ready',fictional:true,entity_type:'jdg',
  record_system:'books',vat_status:'active',
  identity:{legal_name:'Fikcyjna Firma do Testów',nip:'9000000016',regon:'',
   krs:'',address:'ul. Przykładowa 1, 00-001 Testowo',country:'PL'}};
 for(const id of ['P01','P02']){
  s=withPersonnelCase(s,{...readPersonnelCases(s)[id],
   document_drafts:Object.fromEntries(Object.keys(PERSONNEL_FLAGS).map(key=>[key,true]))});
 }
 const sale=invoiceTotals({...invoice('sale'),date:'2026-01-03',due:'2026-01-15'});
 const purchase=invoiceTotals({...invoice('purchase',20000),date:'2026-01-02',due:'2026-01-15'});
 const equipment=invoiceTotals({id:'equipment',kind:'purchase',status:'issued',
  number:'TEST/MACHINE/01',date:'2026-01-02',due:'2026-01-15',party:'Fikcyjny dostawca',
  seller:'Fikcyjna firma',lines:[{label:'Maszyna testowa',qty_milli:1000,
   unit_cents:1200000,tax_code:'23'}]});
 const sold=invoiceTotals({id:'machine-sale',kind:'sale',status:'issued',
  number:'TEST/MACHINE/SALE',date:'2026-01-31',due:'2026-02-14',party:'Fikcyjny klient',
  seller:'Fikcyjna firma',lines:[{label:'Sprzedaż TEST/MACHINE/A',qty_milli:1000,
   unit_cents:800000,tax_code:'23'}]});
 s.invoices=[sale,purchase,equipment,sold].map(i=>({...i,identity_version:1,
  own_identity:{...s.company.identity},
  counterparty_identity:{legal_name:'Fikcyjny kontrahent',nip:'9000000022',regon:'',
   krs:'',address:'ul. Fikcyjna 2, 00-002 Testowo',country:'PL'}}));
 const imported=parseBankCSV(BANK_TEMPLATE).rows.map((row,index)=>({...row,
  date:index===0?'2026-01-05':'2026-01-06'}));
 s.bank=[...imported,
  {id:'WAGE-A',date:'2026-01-31',amount_cents:-407000,description:'Fikcyjna pensja P01'},
  {id:'WAGE-B',date:'2026-01-31',amount_cents:-251000,description:'Fikcyjna pensja P02'}];
 s.matches=[{id:'M-SALE',invoice_id:sale.id,bank_id:imported[0].id,amount_cents:sale.gross_cents},
  {id:'M-PURCHASE',invoice_id:purchase.id,bank_id:imported[1].id,amount_cents:purchase.gross_cents}];
 s.journals=[sale,purchase,sold].map(i=>({
  id:'J-'+i.id,status:'posted',date:i.date,source_type:'invoice',
  source_id:i.id,lines:expectedInvoiceLines(i)}));
 s.journals.push({id:'J-B-IN',date:imported[0].date,status:'posted',source_type:'bank',
  source_id:imported[0].id,lines:[{account:'130',debit:123000,credit:0},
   {account:'201',debit:0,credit:123000}]},
  {id:'J-B-OUT',date:imported[1].date,status:'posted',source_type:'bank',
   source_id:imported[1].id,lines:[{account:'202',debit:24600,credit:0},
    {account:'130',debit:0,credit:24600}]});
 s=lifecycleAcquire(s,{id:'ASSET-A',inventory_no:'TEST/MACHINE/A',
  name:'Maszyna fikcyjna',category:'machine',invoice_id:equipment.id,
  in_service_date:'2026-01-03',start_month:'2026-01',
  months:12,residual_cents:0,deductible_bps,status:'draft'},'J-ASSET-ACQUIRE').state;
 s=lifecycleDepreciate(s,'ASSET-A','J-ASSET-DEPR').state;
 s=lifecycleSell(s,'ASSET-A','machine-sale','2026-01-31','J-ASSET-SALE').state;
 for(const [id,bankId,paid] of [['P01','WAGE-A',407000],['P02','WAGE-B',251000]]){
  s=withPayrollPractice(s,{...payrollCase(id),paid_cents:paid,bank_transaction_id:bankId});
  const accrual=payrollJournalDraft(s,id,'accrual','J-'+id+'-ACCRUAL');
  s.journals.push({...accrual,status:'posted'});
  const payment=payrollJournalDraft(s,id,'payment','J-'+id+'-PAYMENT');
  s.journals.push({...payment,status:'posted'});
 }
 for(const [key,value] of Object.entries(practice))
  if(key.startsWith('simulator_'))s[key]=structuredClone(value);
 return {manifest,state:s};
}
test('PEŁNY PRZEKRÓJ FIKCYJNY: styczeń 2026 łączy dokumenty, CSV, dwie płace, odejście, aktywa, sprzedaż, bilans i D01-D36',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),before=JSON.stringify(state);
 const lifecycle=auditCompanyLifecycle(state,manifest);
 const byKey=Object.fromEntries(lifecycle.steps.map(x=>[x.key,x.status]));
 assert.deepEqual(Object.fromEntries(Object.entries(byKey).filter(([k])=>k!=='tax_and_close')),
  {company:'passed_training',invoices:'passed_training',bank:'passed_training',
   payroll:'passed_training',asset:'passed_training',month:'passed_training',final_practice:'needs_work'});
 assert.equal(byKey.tax_and_close,'not_implemented','Nie udajemy KSeF/JPK/UPO');
 const tax=taxCloseTrainingAudit(state,manifest);
 assert.equal(tax.period,'2026-01');
 assert.equal(tax.ready_for_training_review,false,'D01-D36 nie ma jeszcze powiązania ze źródłem bankowym');
 assert.equal(tax.checks.find(x=>x.key==='scenario_bank_ledger').passed,false);
 assert.equal(tax.checks.find(x=>x.key==='bank_sources').passed,true);
 assert.equal(tax.checks.find(x=>x.key==='payroll_assets').passed,true);
 assert.equal(tax.training_result.result_label,'strata modelowa');
 assert.equal(tax.training_result.status,'bank_and_journal_reconciled_training');
 assert.equal(tax.completed,false);
 assert.equal(lifecycle.completed,false);
 assert.equal(lifecycle.integrated_full_cycle,'not_tested');
 assert.equal(tax.authorized_e2e,'not_tested');
 assert.equal(JSON.stringify(state),before,'Audyt ma być odczytowy');
});

function fixtureWithTrainingBankSources(){
 const {manifest,state}=fictionalFullCompanyMonth(),parsed=parseBankCSV(scenarioBankCSV(manifest));
 assert.deepEqual(parsed.errors,[]);
 for(const row of parsed.rows){
  const reference=manifest.journal_practice_v1.entries[row.id].lines;
  state.bank.push(row);
  state.journals.push({id:'J-'+row.id+'-SOURCE',date:row.date,status:'posted',
   source_type:'bank',source_id:row.id,lines:reference.map(l=>({
    account:l.account,debit:l.debit_cents,credit:l.credit_cents
   }))});
 }
 return {manifest,state,bankRows:parsed.rows};
}

function linkedScenarioInvoicesFixture(){
 const {manifest,state}=fixtureWithTrainingBankSources();
 const model=structuredClone(manifest);
 const spec=[['D04','purchase',900],['D05','purchase',1000],['D08','purchase',2000],
  ['D09','purchase',4000],['D13','sale',1600],['D15','sale',1400]];
 for(const [id,kind,amount] of spec){
  const d=model.documents.find(d=>d.id===id);
  Object.assign(d,{kind,amount_pln:amount});
 }
 return {manifest:model,state,spec};
}

function syntheticCorrectionFixture(){
 const {manifest,state:base}=linkedScenarioInvoicesFixture();
 const original=manifest.documents.find(d=>d.id==='D21'),correction=manifest.documents.find(d=>d.id==='D22');
 Object.assign(original,{kind:'sale',date:'2026-01-19',amount_pln:1200});
 Object.assign(correction,{kind:'correction',date:'2026-01-21',amount_pln:-150,corrects_doc_id:'D21'});
 const lines=[{account:'700',debit_cents:15000,credit_cents:0},
  {account:'201',debit_cents:0,credit_cents:15000}];
 manifest.journal_practice_v1.accounts['700']='Przychody modelowe';
 manifest.journal_practice_v1.entries.D22.lines=lines;
 const i=invoiceTotals({id:'SCEN-D21',kind:'sale',status:'issued',number:'CW/SYNTH/D21',
  date:original.date,due:original.date,
  party:'Fikcyjny klient',seller:'Fikcyjna spółka',
  lines:[{label:'Usługa testowa',qty_milli:1000,unit_cents:120000,tax_code:'0'}]});
 let s={...base,invoices:[...base.invoices,i],
  journals:[...base.journals,{id:'SCEN-J-D21',status:'posted',date:original.date,
  source_type:'invoice',source_id:i.id,lines:expectedInvoiceLines(i)}]};
 s=withScenarioInvoiceLink(s,manifest,original.id,i.id);
 s=withScenarioAnswer(s,manifest,correction.id,'correction');
 s=withJournalAttempt(s,manifest,correction.id,lines);
 return {manifest,state:s,original,correction};
}
test('KOREKTA: poprawna własna dekretacja i pierwotna faktura tworzą jeden odrębny wpis',()=>{
 const {manifest,state}=syntheticCorrectionFixture(),before=JSON.stringify(state);
 const linked=withScenarioCorrectionJournal(state,manifest,'D22');
 assert.equal(JSON.stringify(state),before,'Nie wolno zmieniać starego biura w miejscu');
 const audit=inspectScenarioCorrectionBridge(linked,manifest,'2026-01');
 assert.equal(audit.passed,true);
 assert.equal(audit.matched,1);
 assert.equal(audit.legal_review,'not_tested');
 assert.equal(linked.journals.length,state.journals.length+1);
 assert.equal(linked.journals.at(-1).scenario_correction_ref.original_doc_id,'D21');
 assert.equal(linked.journals.at(-1).source_type,'manual');
 assert.equal(taxCloseTrainingAudit(linked,manifest).checks.find(c=>c.key==='scenario_correction_ledger').passed,true);
 assert.equal(taxCloseTrainingAudit(linked,manifest).completed,false);
 assert.throws(()=>withScenarioCorrectionJournal(linked,manifest,'D22'),/już zapis/);
});
test('KOREKTA: brak faktury pierwotnej i błędna własna próba blokują, nie udają wysyłki',()=>{
 const {manifest,state}=syntheticCorrectionFixture();
 const broken=structuredClone(state);delete broken.scenario_invoice_links_v1;
 assert.throws(()=>withScenarioCorrectionJournal(broken,manifest,'D22'),/correction_original_invoice_not_verified/);
 const wrong=withJournalAttempt(state,manifest,'D22',[
  {account:'700',debit_cents:14999,credit_cents:0},
  {account:'201',debit_cents:0,credit_cents:14999}]);
 assert.throws(()=>withScenarioCorrectionJournal(wrong,manifest,'D22'),/correction_student_journal_not_verified/);
 const missingMeta=structuredClone(manifest);delete missingMeta.documents.find(d=>d.id==='D22').corrects_doc_id;
 assert.throws(()=>withScenarioCorrectionJournal(state,missingMeta,'D22'),/correction_private_source_missing_or_period/);
 assert.equal(inspectScenarioCorrectionBridge(state,manifest,'2026-01').passed,false);
});
test('KOREKTA: zła data, ręcznie podmieniony dekret lub storno odbierają zgodność',()=>{
 const {manifest,state}=syntheticCorrectionFixture();
 const posted=withScenarioCorrectionJournal(state,manifest,'D22');
 const wrongDate=structuredClone(posted);wrongDate.journals.at(-1).date='2026-01-30';
 assert.equal(inspectScenarioCorrectionBridge(wrongDate,manifest,'2026-01').passed,false);
 const wrongAccount=structuredClone(posted);wrongAccount.journals.at(-1).lines[0].account='800';
 assert.equal(inspectScenarioCorrectionBridge(wrongAccount,manifest,'2026-01').passed,false);
 const reversed=structuredClone(posted),j=reversed.journals.at(-1);
 reversed.journals.push({id:'REV-CORR',status:'posted',date:j.date,
  source_type:'manual',source_id:'',reversal_of:j.id,
  lines:j.lines.map(l=>({...l,debit:l.credit,credit:l.debit}))});
 assert.equal(inspectScenarioCorrectionBridge(reversed,manifest,'2026-01').passed,false);
});

test('MOST fakturowy D01-D36: sześć niezależnych źródeł uzgadnia faktury i dekrety',()=>{
 const {manifest,spec}=linkedScenarioInvoicesFixture();
 let state=linkedScenarioInvoicesFixture().state;
 const first=spec[0],d=manifest.documents.find(x=>x.id===first[0]);
 const issue=(id,kind,amount,date)=>invoiceTotals({id:'SCEN-'+id,kind,status:'issued',
  number:'TEST/SOURCE/'+id,date,due:date,party:'Fikcyjny kontrahent',seller:'Fikcyjna spółka',
  lines:[{label:'Model '+id,qty_milli:1000,unit_cents:amount*100,tax_code:'0'}]});
 const firstInvoice=issue(first[0],first[1],first[2],d.date);
 state.invoices.push(firstInvoice);
 const before=JSON.stringify(state);
 state=withScenarioInvoiceLink(state,manifest,first[0],firstInvoice.id);
 assert.equal(JSON.stringify(state.invoices),JSON.stringify(JSON.parse(before).invoices),'Powiązanie nie zmienia faktur');
 assert.equal(inspectScenarioInvoiceBridge(state,manifest,'2026-01').matched,0,'Bez dekretu nie zalicza');
 state.journals.push({id:'SOURCE-'+first[0],status:'posted',date:d.date,
  source_type:'invoice',source_id:firstInvoice.id,lines:expectedInvoiceLines(firstInvoice)});
 assert.equal(inspectScenarioInvoiceBridge(state,manifest,'2026-01').matched,1);
 for(const [id,kind,amount] of spec.slice(1)){
  const doc=manifest.documents.find(x=>x.id===id),i=issue(id,kind,amount,doc.date);
  state.invoices.push(i);
  state.journals.push({id:'SOURCE-'+id,status:'posted',date:doc.date,
   source_type:'invoice',source_id:i.id,lines:expectedInvoiceLines(i)});
  state=withScenarioInvoiceLink(state,manifest,id,i.id);
 }
 const inspect=inspectScenarioInvoiceBridge(state,manifest,'2026-01');
 assert.equal(inspect.total,6);assert.equal(inspect.matched,6);
 assert.equal(inspect.passed,true);
 assert.equal(inspect.issues.length,0);
 const review=taxCloseTrainingAudit(state,manifest);
 assert.equal(review.checks.find(c=>c.key==='scenario_invoice_ledger').passed,true);
 assert.equal(review.scenario_invoice_bridge.matched,6);
 assert.equal(review.completed,false,'Nawet po źródłach KSeF/JPK/UPO nie są zakończone');
});
test('MOST fakturowy: duplikat, data, kwota, stornowany dekret i szkic są odrzucane',()=>{
 const {manifest,state:base,spec}=linkedScenarioInvoicesFixture();
 const [id,kind,amount]=spec[0],doc=manifest.documents.find(x=>x.id===id);
 const good=invoiceTotals({id:'A',kind,status:'issued',number:'FIK/A',date:doc.date,due:doc.date,
  party:'Fikcyjny kontrahent',seller:'Fikcyjna firma',
  lines:[{label:'Test',qty_milli:1000,unit_cents:amount*100,tax_code:'0'}]});
 const state={...base,invoices:[...base.invoices,good]};
 assert.throws(()=>withScenarioInvoiceLink(state,manifest,'D99',good.id));
 assert.throws(()=>withScenarioInvoiceLink({...state,invoices:[...base.invoices,{...good,date:'2026-01-31'}]},manifest,id,good.id));
 assert.throws(()=>withScenarioInvoiceLink({...state,invoices:[...base.invoices,{...good,gross_cents:1234}]},manifest,id,good.id));
 const link=withScenarioInvoiceLink(state,manifest,id,good.id);
 assert.equal(inspectScenarioInvoiceBridge(link,manifest,'2026-01').matched,0);
 const journal={id:'SOURCE-'+id,date:doc.date,status:'posted',source_type:'invoice',source_id:good.id,lines:expectedInvoiceLines(good)};
 const passed={...link,journals:[...base.journals,journal]};
 assert.equal(inspectScenarioInvoiceBridge(passed,manifest,'2026-01').matched,1);
 const draft={...passed,journals:[...base.journals,{...journal,status:'draft'}]};
 assert.equal(inspectScenarioInvoiceBridge(draft,manifest,'2026-01').matched,0);
 const reversed={...passed,journals:[...passed.journals,{id:'REV-SOURCE',date:doc.date,status:'posted',source_type:'manual',source_id:'',reversal_of:journal.id,
  lines:journal.lines.map(l=>({...l,debit:l.credit,credit:l.debit}))}]};
 assert.equal(inspectScenarioInvoiceBridge(reversed,manifest,'2026-01').matched,0);
 const duplicate={...passed,journals:[...passed.journals,{...journal,id:'DOUBLE'}]};
 assert.ok(inspectScenarioInvoiceBridge(duplicate,manifest,'2026-01').issues.some(x=>x.code==='scenario_invoice_posting_missing_duplicate_or_wrong_date'));
 const wrongAccount={...passed,journals:[...base.journals,{...journal,lines:[{account:'400',debit:amount*100,credit:0},{account:'201',debit:0,credit:amount*100}]}]};
 assert.equal(inspectScenarioInvoiceBridge(wrongAccount,manifest,'2026-01').matched,0);
});
test('MOST D01-D36: bankowy CSV z dokumentow jest importowalny i unikalny',()=>{
 const {manifest}=fictionalFullCompanyMonth(),csv=scenarioBankCSV(manifest);
 const parsed=parseBankCSV(csv);
 assert.deepEqual(parsed.errors,[]);
 assert.deepEqual(parsed.rows.map(x=>x.id),['D01','D03']);
 assert.equal(parsed.rows.length,2);
 const repeated=parseBankCSV(csv,parsed.rows);
 assert.equal(repeated.rows.length,0);
 assert.equal(repeated.skipped,2);
});
test('MOST D01-D36: osobne dekrety źródeł CSV umożliwiają TYLKO szkoleniową recenzję',()=>{
 const {manifest,state}=fixtureWithTrainingBankSources(),before=JSON.stringify(state);
 const r=taxCloseTrainingAudit(state,manifest);
 assert.equal(r.checks.find(c=>c.key==='scenario_bank_ledger').passed,true);
 assert.equal(r.scenario_bank_bridge.matched,2);
 assert.equal(r.ready_for_training_review,false,'Most bankowy nie oznacza jeszcze powiązania faktur Dxx');
 assert.equal(r.checks.find(c=>c.key==='scenario_invoice_ledger').passed,false);
 assert.equal(r.completed,false);
 assert.equal(r.draft_documents.upo.status,'NOT_ISSUED');
 assert.equal(JSON.stringify(state),before);
});
test('MOST D01-D36: samo konto 130 nie ukrywa blednego kontrkonta ani wyrownujacych zapisow',()=>{
 const {manifest,state,bankRows}=fixtureWithTrainingBankSources(),before=JSON.stringify(state);
 const wrongAccount=structuredClone(state);
 wrongAccount.journals.find(j=>j.source_id===bankRows[0].id).lines[1].account='201';
 const auditWrong=taxCloseTrainingAudit(wrongAccount,manifest);
 assert.equal(auditWrong.checks.find(c=>c.key==='scenario_bank_ledger').passed,false);
 assert.ok(auditWrong.issues.some(i=>i.code==='scenario_bank_source_accounts_or_amount_mismatch'&&i.invoice===bankRows[0].id));
 const compensated=structuredClone(state),j=compensated.journals.find(j=>j.source_id===bankRows[0].id);
 j.lines.push({account:'201',debit:100,credit:0},{account:'800',debit:0,credit:100});
 const auditExtra=taxCloseTrainingAudit(compensated,manifest);
 assert.equal(auditExtra.checks.find(c=>c.key==='scenario_bank_ledger').passed,false);
 assert.ok(auditExtra.issues.some(i=>i.code==='scenario_bank_source_accounts_or_amount_mismatch'));
 assert.equal(JSON.stringify(state),before,'Audit tylko czyta dane firmy');
});
test('MOST D01-D36: bez zweryfikowanego chronionego wzorca nie mozna potwierdzic dekretow',()=>{
 const {manifest,state}=fixtureWithTrainingBankSources(),without=structuredClone(manifest);
 delete without.journal_practice_v1;
 const result=taxCloseTrainingAudit(state,without);
 assert.equal(result.checks.find(c=>c.key==='scenario_bank_ledger').passed,false);
 assert.ok(result.issues.some(i=>i.code==='scenario_bank_reference_not_verified'));
});
test('MOST D01-D36: brak CSV lub dekretu i podwójny dekret blokują weryfikację',()=>{
 const {manifest,state,bankRows}=fixtureWithTrainingBankSources();
 const missing=structuredClone(state);
 missing.bank=missing.bank.filter(b=>b.id!==bankRows[0].id);
 assert.ok(taxCloseTrainingAudit(missing,manifest).issues.some(x=>
  x.code==='scenario_bank_csv_missing_duplicate_or_mismatch'));
 const noPosting=structuredClone(state);
 noPosting.journals=noPosting.journals.filter(j=>j.source_id!==bankRows[0].id);
 assert.equal(taxCloseTrainingAudit(noPosting,manifest).checks.find(c=>c.key==='scenario_bank_ledger').passed,false);
 const twice=structuredClone(state),j=twice.journals.find(j=>j.source_id===bankRows[0].id);
 twice.journals.push({...j,id:'DOUBLE'});
 assert.ok(taxCloseTrainingAudit(twice,manifest).issues.some(x=>
  x.code==='scenario_bank_journal_missing_duplicate_or_period'));
});
test('MOST D01-D36: błędna kwota albo inna data nie przechodzą mimo równych sum',()=>{
 const {manifest,state,bankRows}=fixtureWithTrainingBankSources();
 const wrongAmount=structuredClone(state);
 wrongAmount.bank.find(b=>b.id===bankRows[0].id).amount_cents+=100;
 assert.equal(taxCloseTrainingAudit(wrongAmount,manifest).checks.find(c=>c.key==='scenario_bank_ledger').passed,false);
 const wrongDay=structuredClone(state);
 wrongDay.journals.find(j=>j.source_id===bankRows[0].id).date='2026-01-30';
 assert.equal(taxCloseTrainingAudit(wrongDay,manifest).checks.find(c=>c.key==='scenario_bank_ledger').passed,false);
});

test('PRZEKRÓJ: trzecia niezaksięgowana faktura nie może ukryć się za dwiema poprawnymi',()=>{
 const {manifest,state}=fictionalFullCompanyMonth();
 const extra=invoiceTotals({...invoice('sale',30000),id:'EXTRA-SALE',number:'CW/FV/EXTRA',date:'2026-01-17'});
 state.invoices.push({...extra,identity_version:1,own_identity:{...state.company.identity}});
 const before=JSON.stringify(state),life=auditCompanyLifecycle(state,manifest);
 assert.equal(life.steps.find(x=>x.key==='invoices').status,'needs_work');
 assert.equal(life.steps.find(x=>x.key==='bank').status,'needs_work');
 assert.equal(taxCloseTrainingAudit(state,manifest).checks.find(x=>x.key==='invoice_posting').passed,false);
 assert.equal(JSON.stringify(state),before);
});
test('PRZEKRÓJ: faktura i dekret w różnych miesiącach nie zaliczają dokumentów',()=>{
 const {manifest,state}=fictionalFullCompanyMonth();
 state.journals.find(j=>j.source_type==='invoice'&&j.source_id==='sale').date='2026-02-03';
 const life=auditCompanyLifecycle(state,manifest);
 assert.equal(life.steps.find(x=>x.key==='invoices').status,'needs_work');
 assert.equal(life.steps.find(x=>x.key==='bank').status,'needs_work');
 assert.equal(taxCloseTrainingAudit(state,manifest).checks.find(x=>x.key==='invoice_posting').passed,false);
});
test('PRZEKRÓJ: oddzielny styczeń D01-D36 nie zamyka faktur i biura z lutego',()=>{
 const {manifest,state}=fictionalFullCompanyMonth();
 assert.equal(auditMonthWorkflow(manifest,state).training_consistent,true);
 const wrong=structuredClone(state);
 wrong.invoices.find(i=>i.id==='sale').date='2026-02-03';
 const life=auditCompanyLifecycle(wrong,manifest);
 assert.equal(life.period_scope.month,'2026-02');
 assert.equal(life.steps.find(x=>x.key==='month').status,'needs_work');
 assert.equal(taxCloseTrainingAudit(wrong,manifest).checks.find(x=>x.key==='scenario_same_period').passed,false);
});
test('PRZEKRÓJ: usterka dekretu wypłaty blokuje gotowość, mimo poprawnego bilansu Wn/Ma',()=>{
 const {manifest,state}=fictionalFullCompanyMonth();
 const wrong=structuredClone(state);
 const bankEntry=wrong.journals.find(j=>j.id==='J-P01-PAYMENT');
 bankEntry.lines[0].account='202';
 const tax=taxCloseTrainingAudit(wrong,manifest),life=auditCompanyLifecycle(wrong,manifest);
 assert.equal(tax.checks.find(x=>x.key==='bank').passed,true,'Sama suma 130 nic nie wykrywa');
 assert.equal(tax.checks.find(x=>x.key==='payroll_assets').passed,false);
 assert.equal(tax.ready_for_training_review,false);
 assert.equal(life.steps.find(x=>x.key==='payroll').status,'needs_work');
});
test('PRZEKRÓJ: storno sprzedaży środka trwałego zatrzymuje cykl bez zmiany źródłowych danych',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),wrong=structuredClone(state);
 const entry=wrong.journals.find(j=>j.id==='J-ASSET-SALE');
 wrong.journals.push({id:'REV-ASSET-SALE',date:entry.date,status:'posted',
  reversal_of:entry.id,source_type:'manual',source_id:'',
  lines:entry.lines.map(l=>({account:l.account,debit:l.credit,credit:l.debit}))});
 const before=JSON.stringify(wrong),life=auditCompanyLifecycle(wrong,manifest),tax=taxCloseTrainingAudit(wrong,manifest);
 assert.equal(life.steps.find(x=>x.key==='asset').status,'needs_work');
 assert.equal(tax.checks.find(x=>x.key==='payroll_assets').passed,false);
 assert.equal(tax.ready_for_training_review,false);
 assert.equal(JSON.stringify(wrong),before);
});

test('Zamknięcie miesiąca wymaga zapisanej karty firmy, nie tylko udanych księgowań',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),withoutCompany=structuredClone(state);
 delete withoutCompany.company;
 const result=taxCloseTrainingAudit(withoutCompany,manifest);
 assert.equal(result.checks.find(c=>c.key==='company_opening').passed,false);
 assert.equal(result.ready_for_training_review,false);
 assert.equal(result.completed,false);
});
test('Przekrój: sama flaga ready nie potwierdza otwarcia, NIP i wyboru ewidencji/VAT',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),before=JSON.stringify(state);
 const variants=[
  {status:'ready',fictional:true},
  {...state.company,identity:{...state.company.identity,nip:'9000000017'}},
  {...state.company,record_system:'unconfirmed'},
  {...state.company,vat_status:'unconfirmed'}
 ];
 for(const company of variants){
  const broken={...state,company};
  const audit=auditCompanyLifecycle(broken,manifest);
  const report=taxCloseTrainingAudit(broken,manifest);
  assert.equal(audit.steps.find(x=>x.key==='company').status,'needs_work');
  assert.equal(report.checks.find(x=>x.key==='company_opening').passed,false);
  assert.equal(report.ready_for_training_review,false);
  assert.equal(report.completed,false);
 }
 assert.equal(JSON.stringify(state),before,'Odczytowa kontrola nie zmienia danych');
});
test('Jeden miesiąc: fikcyjny styczeń D01–D36 nie zalicza innego okresu biura',()=>{
 const {manifest,state}=fictionalFullCompanyMonth();
 const mismatch={...manifest,month:'2026-11'};
 const result=taxCloseTrainingAudit(state,mismatch);
 assert.equal(result.period,'2026-01');
 assert.equal(result.checks.find(c=>c.key==='scenario_same_period').passed,false);
 assert.equal(result.ready_for_training_review,false);
 assert.equal(result.draft_documents.upo.status,'NOT_ISSUED');
});
test('Scenariusz bez zapisanych odpowiedzi nie zastępuje pracy z 36 dowodami',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),withoutAttempts=structuredClone(state);
 for(const key of Object.keys(withoutAttempts))if(key.startsWith('simulator_'))delete withoutAttempts[key];
 const result=taxCloseTrainingAudit(withoutAttempts,manifest);
 assert.equal(result.checks.find(c=>c.key==='scenario_same_period').passed,false);
 assert.equal(result.ready_for_training_review,false);
});
test('Powiązanie firmy z dokumentami: obcy NIP we własnej migawce blokuje przegląd',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),copy=structuredClone(state);
 copy.invoices[0].own_identity.nip='9000000022';
 const review=taxCloseTrainingAudit(copy,manifest);
 assert.equal(review.checks.find(c=>c.key==='company_opening').passed,true);
 assert.equal(review.checks.find(c=>c.key==='company_invoice_identity').passed,false);
 assert.ok(review.issues.some(x=>x.code==='invoice_own_identity_mismatch'));
 assert.equal(review.ready_for_training_review,false);
 assert.equal(review.completed,false);
});
test('Powiązanie firmy z dokumentami: starsza faktura bez migawki pozostaje niezweryfikowana',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),copy=structuredClone(state);
 delete copy.invoices[0].identity_version;
 delete copy.invoices[0].own_identity;
 const review=taxCloseTrainingAudit(copy,manifest);
 assert.equal(review.checks.find(c=>c.key==='company_invoice_identity').passed,false);
 assert.match(review.checks.find(c=>c.key==='company_invoice_identity').detail,/bez zapisanej tożsamości: 1/);
 assert.equal(review.ready_for_training_review,false);
 assert.equal(review.completed,false);
});
test('Pełen fikcyjny cykl dopuszcza wyłącznie recenzję, nie zamknięcie urzędowe',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),before=JSON.stringify(state);
 const r=taxCloseTrainingAudit(state,manifest);
 assert.equal(r.checks.find(c=>c.key==='company_opening').passed,true);
 assert.equal(r.checks.find(c=>c.key==='scenario_same_period').passed,true);
 assert.equal(r.ready_for_training_review,false);
 assert.equal(r.checks.find(x=>x.key==='scenario_bank_ledger').passed,false);
 assert.equal(r.completed,false);
 assert.equal(r.draft_documents.ksef.status,'NOT_SENT_TRAINING_REFERENCE_ONLY');
 assert.equal(r.draft_documents.jpk.status,'NOT_GENERATED_NOT_SCHEMA_VALIDATED');
 assert.equal(r.draft_documents.upo.status,'NOT_ISSUED');
 assert.equal(JSON.stringify(state),before);
});

test('Kontrola rozliczenia wykrywa dwie faktury o tym samym identyfikatorze',()=>{
 const s=fullScenario(),first=s.invoices[0];s.invoices.push({...first,number:'FV/NOWA'});
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='source_identity').passed,false);
 assert.ok(r.issues.some(x=>x.code==='source_id_missing_or_duplicate'));
 assert.equal(r.source_inventory.length,3);
 assert.equal(r.ready_for_training_review,false);
});
test('Jedna firma nie może ukryć w zamknięciu miesiąca duplikatu numeru sprzedaży z wcześniejszego miesiąca',()=>{
 const s=fullScenario(),sale=s.invoices.find(i=>i.kind==='sale'),before=JSON.stringify(s);
 s.invoices.push({...sale,id:'YEAR-EARLIER-SALE',date:'2026-10-02'});
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.period,'2026-11');
 assert.equal(r.checks.find(c=>c.key==='source_identity').passed,true);
 assert.equal(r.checks.find(c=>c.key==='annual_source_identity').passed,false);
 assert.ok(r.issues.some(i=>i.code==='annual_invoice_number_duplicate'));
 assert.equal(r.ready_for_training_review,false);
 assert.ok(before.length>0);
});
test('Roczna unikalność nie odrzuca takich samych numerów zakupowych od różnych dostawców',()=>{
 const s=fullScenario(),purchase=s.invoices.find(i=>i.kind==='purchase');
 s.invoices.push({...purchase,id:'YEAR-OTHER-SUPPLIER',date:'2026-10-02',party:'Inny fikcyjny dostawca'});
 assert.equal(taxCloseTrainingAudit(s).checks.find(c=>c.key==='annual_source_identity').passed,true);
});
test('Ten sam ID dokumentu w dwóch okresach pozostaje błędem źródła',()=>{
 const s=fullScenario(),sale=s.invoices.find(i=>i.kind==='sale');
 s.invoices.push({...sale,number:'FV/2026/INNY',date:'2026-10-02'});
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(c=>c.key==='annual_source_identity').passed,false);
 assert.ok(r.issues.some(i=>i.code==='annual_invoice_id_duplicate'));
});
test('Różni dostawcy mogą mieć powtarzające się numery faktur zakupowych',()=>{
 const s=fullScenario(),purchase=s.invoices.find(i=>i.kind==='purchase');
 s.invoices.push({...purchase,id:'OTHER-PURCHASE',party:'Inny fikcyjny dostawca'});
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='source_identity').passed,true);
 assert.equal(r.source_inventory.length,3);
 assert.equal(r.checks.find(x=>x.key==='invoice_posting').passed,false);
});
test('Raport do recenzji pokazuje identyfikowalne faktury i koduje niebezpieczny HTML',()=>{
 const s=fullScenario();s.invoices[0].number='<script>oops</script>';
 const r=taxCloseTrainingAudit(s),html=taxCloseTrainingReportHTML(s);
 assert.equal(r.source_inventory.length,2);
 assert.match(html,/Wykaz źródłowych faktur/);
 assert.match(html,/&lt;script&gt;oops&lt;\/script&gt;/);
 assert.ok(!html.includes('<script>'));
 assert.match(html,/Dekrety/);
 assert.match(html,/NIE WYSŁANO/);
});

test('VAT w jednym okresie: źródło faktur musi odpowiadać kontom 221 i 222',()=>{
 const s=fullScenario();
 for(const j of s.journals.filter(j=>j.source_type==='bank'))j.date=s.bank.find(b=>b.id===j.source_id).date;
 const result=taxCloseTrainingAudit(s);
 assert.equal(result.vat_ledger.sales_cents,23000);
 assert.equal(result.vat_ledger.purchases_cents,4600);
 assert.equal(result.vat_ledger.matching,true);
 assert.equal(result.checks.find(x=>x.key==='vat_model_vs_ledger').passed,true);
 assert.equal(result.vat_ledger.review,'not_tested');
});
test('Nadmiarowy VAT 222 nie może być ukryty przez zbilansowany dekret',()=>{
 const s=fullScenario();s.journals.push({id:'MANUAL-VAT',date:'2026-11-20',status:'posted',source_type:'manual',source_id:'',
 lines:[{account:'400',debit:500,credit:0},{account:'222',debit:0,credit:500}]});
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='ledger').passed,true);
 assert.equal(r.checks.find(x=>x.key==='vat_model_vs_ledger').passed,false);
 assert.ok(r.issues.some(x=>x.code==='model_vat_ledger_does_not_match_invoices'));
 assert.equal(r.ready_for_training_review,false);
});
test('VAT z obcego okresu nie zmienia bieżącej zgodności źródeł z dziennikiem',()=>{
 const s=fullScenario();s.journals.push({id:'OCT-VAT',date:'2026-10-10',status:'posted',source_type:'manual',source_id:'',
 lines:[{account:'221',debit:700,credit:0},{account:'202',debit:0,credit:700}]});
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.vat_ledger.matching,true);
 assert.equal(r.issues.some(x=>x.code==='model_vat_ledger_does_not_match_invoices'),false);
});

test('Zamknięcie nie akceptuje 31 listopada w fakturze pomimo poprawnego prefiksu RRRR-MM',()=>{
 const s=fullScenario();s.invoices[0].date='2026-11-31';
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.period,'2026-11');
 assert.equal(r.checks.find(x=>x.key==='calendar_dates').passed,false);
 assert.ok(r.issues.some(x=>x.code==='source_invoice_invalid_calendar_date'));
 assert.equal(r.ready_for_training_review,false);
});
test('Zamknięcie wykrywa niemożliwy dzień na wyciągu i brak daty zatwierdzonego dekretu',()=>{
 const s=fullScenario();s.bank[0].date='2026-11-31';
 s.journals.find(j=>j.id==='jb1').date='';
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='calendar_dates').passed,false);
 assert.ok(r.issues.some(x=>x.code==='bank_invalid_calendar_date'));
 assert.ok(r.issues.some(x=>x.code==='posted_journal_invalid_calendar_date'));
});
test('Ważne daty z różnych okresów nie są błędem daty w audycie kalendarza',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),a=taxCloseTrainingAudit(state,manifest);
 assert.equal(a.checks.find(c=>c.key==='calendar_dates').passed,true);
 const s=structuredClone(state);
 s.journals.push({id:'LAST_YEAR',date:'2025-12-31',status:'posted',source_type:'manual',source_id:'',
  lines:[{account:'400',debit:100,credit:0},{account:'202',debit:0,credit:100}]});
 assert.equal(taxCloseTrainingAudit(s,manifest).checks.find(c=>c.key==='calendar_dates').passed,true);
});

test('Ścieżka firmy odmawia zaliczenia nieistniejącej daty na fakturze',()=>{
 const s=fullScenario();s.invoices.find(i=>i.kind==='purchase').date='2026-11-31';
 const r=auditCompanyLifecycle(s);
 assert.equal(r.period_scope.month,'2026-11');
 assert.equal(r.steps.find(x=>x.key==='invoices').status,'needs_work');
 assert.equal(r.steps.find(x=>x.key==='bank').status,'needs_work');
 assert.equal(r.completed,false);
});
test('Ścieżka firmy nie zalicza banku z datą 31 listopada',()=>{
 const s=fullScenario();s.bank[0].date='2026-11-31';
 const r=auditCompanyLifecycle(s);
 assert.equal(r.steps.find(x=>x.key==='bank').status,'needs_work');
 assert.equal(taxCloseTrainingAudit(s).checks.find(x=>x.key==='calendar_dates').passed,false);
});


import {inspectWorkspaceBackup} from '../src/accounting/backup-recovery.js';
const BACKUP_OWNER='00000000-0000-4000-a000-000000000111';
const BACKUP_OTHER='00000000-0000-4000-a000-000000000112';
const BACKUP_ORIGINAL='00000000-0000-4000-a000-000000000113';
const BACKUP_COPY='00000000-0000-4000-a000-000000000114';
function syntheticOwnBackup(){
 return JSON.stringify({format:'trenerki-lab-backup-v1',exported_at:'2026-11-15T08:00:00Z',
  workspace:{id:BACKUP_ORIGINAL,user_id:BACKUP_OWNER,version:7,name:'Fikcyjne Biuro',
   state:{...EMPTY(),invoices:[{id:'FAKE1',kind:'sale',status:'draft'}]}}});
}
test('Kopia biura: walidacja właściciela, wersji i liczników bez zapisu',()=>{
 const input=syntheticOwnBackup(),snap=JSON.parse(input);
 const parsed=inspectWorkspaceBackup(input,BACKUP_OWNER);
 assert.equal(parsed.imported_name,'Fikcyjne Biuro (odzyskane)');
 assert.equal(parsed.owner_id,BACKUP_OWNER);
 assert.equal(parsed.source_workspace_id,BACKUP_ORIGINAL);
 assert.equal(parsed.source_version,7);
 assert.deepEqual(parsed.counts,{invoices:1,bank:0,journals:0,matches:0});
 assert.deepEqual(JSON.parse(input),snap);
 assert.throws(()=>inspectWorkspaceBackup(input,BACKUP_OTHER),/innego konta/);
});
test('Kopia biura: odrzucone nieznane, niepełne i złośliwe pliki',()=>{
 const good=JSON.parse(syntheticOwnBackup());
 for(const patch of [
  obj=>{obj.format='trenerki-unsaved-conflict-v1';},
  obj=>{obj.workspace.state.schema_version=99;},
  obj=>{delete obj.workspace.state.bank;},
  obj=>{obj.workspace.user_id=BACKUP_OTHER;},
  obj=>{obj.workspace.version=0;},
  obj=>{Object.defineProperty(obj.workspace.state,'__proto__',{value:{admin:true},enumerable:true});}
 ]){
  const candidate=structuredClone(good);
  patch(candidate);
  assert.throws(()=>inspectWorkspaceBackup(JSON.stringify(candidate),BACKUP_OWNER));
 }
 assert.throws(()=>inspectWorkspaceBackup('{broken',BACKUP_OWNER));
 assert.throws(()=>inspectWorkspaceBackup('x'.repeat(1000001),BACKUP_OWNER));
});
test('Kopia biura: odtworzenie do NOWEGO biura wymaga zgody i nie rusza oryginału',async()=>{
 const {mountLab}=await import('../src/accounting/lab-ui.js');
 const prevWindow=globalThis.window,prevLocal=globalThis.localStorage;
 const original={id:BACKUP_ORIGINAL,user_id:BACKUP_OWNER,name:'Fikcyjne Biuro',
  version:3,updated_at:'2026-11-15T07:00:00Z',state:EMPTY()};
 const before=JSON.stringify(original);
 const root={innerHTML:'',handlers:{},addEventListener(k,fn){this.handlers[k]=fn;},
  removeEventListener(k){delete this.handlers[k];},querySelectorAll(){return [];}};
 let inserted=0,saved=0,mayConfirm=false,newRecord=null;
 globalThis.window={confirm:()=>mayConfirm,addEventListener(){},removeEventListener(){}};
 globalThis.localStorage={getItem(){return null;},setItem(){}};
 const db={
  auth:{getUser:async()=>({data:{user:{id:BACKUP_OWNER}}})},
  rpc:async(name,args)=>{
   if(name==='ta_accounting_overview')return {data:{},error:null};
   if(name==='ta_accounting_lab_save'){
    assert.equal(args.workspace_id,BACKUP_COPY);
    assert.equal(args.expected_version,1);
    assert.equal(args.next_state.invoices.length,1);
    saved++;
    newRecord={...newRecord,state:args.next_state,version:2};
    return {data:newRecord,error:null};
   }
   throw new Error('unexpected RPC '+name);
  },
  from(table){
   assert.ok(['ta_accounting_lab_workspaces','ta_accounting_core_materials_v3','ta_accounting_lab_events'].includes(table));
   return {
    newName:null,idFilter:null,
    select(){return this;},
    eq(k,v){this.idFilter=v;return this;},
    order:async()=>({data:[{id:original.id,name:original.name,version:original.version,
       updated_at:original.updated_at}],error:null}),
    maybeSingle:async()=>({data:null,error:{message:'Synthetic protected lesson unavailable'}}),
    insert(payload){this.newName=payload.name;return this;},
    single:async function(){
     if(this.newName){
      inserted++;
      newRecord={id:BACKUP_COPY,user_id:BACKUP_OWNER,name:this.newName,
       version:1,updated_at:'2026-11-15T08:00:00Z',state:EMPTY()};
      return {data:newRecord,error:null};
     }
     return {data:original,error:null};
    }
   };
  }
 };
 let dispose=()=>{};
 try{
  dispose=mountLab(root,db);
  await new Promise(resolve=>setImmediate(resolve));
  await root.handlers.change({target:{
   id:'lab-backup-file',dataset:{},files:[{size:syntheticOwnBackup().length,text:async()=>syntheticOwnBackup()}]
  }});
  assert.match(root.innerHTML,/Utwórz NOWE biuro z kopii/);
  const event={target:{closest:()=>({disabled:false,dataset:{action:'restore-copy',id:''}})}};
  await root.handlers.click(event);
  assert.equal(inserted,0,'Bez potwierdzenia niczego nie tworzymy');
  mayConfirm=true;
  await root.handlers.click(event);
  assert.equal(inserted,1);
  assert.equal(saved,1);
  assert.equal(newRecord.state.invoices[0].id,'FAKE1');
  assert.equal(newRecord.id,BACKUP_COPY);
  assert.equal(newRecord.version,2);
  assert.match(root.innerHTML,/Kopia odzyskana do osobnego biura/);
  assert.equal(JSON.stringify(original),before);
 }finally{
  dispose();
  if(prevWindow===undefined)delete globalThis.window;else globalThis.window=prevWindow;
  if(prevLocal===undefined)delete globalThis.localStorage;else globalThis.localStorage=prevLocal;
 }
});

import {prepareLabInvoice} from '../src/accounting/identity-core.js';
test('Biuro: wystawienie z gotowej karty firmy zachowuje w fakturze dane stron i miesiąc',()=>{
 const company={schema_version:1,status:'ready',fictional:true,entity_type:'jdg',record_system:'books',
  vat_status:'active',identity:{legal_name:'Fikcyjna Firma do Testów',nip:'9000000016',
   regon:'',krs:'',address:'ul. Przykładowa 1, 00-001 Testowo',country:'PL'}};
 const draft={id:'INVOICE-INTEGRATION-1',kind:'sale',number:'CW/FV/TEST1',
  party:'Fikcyjny kontrahent',party_address:'ul. Przykładowa 2, 00-002 Testowo',
  party_nip:'9000000022',party_kind:'business',seller:'Fikcyjna Firma do Testów',
  date:'2026-01-15',due:'2026-01-20',
  lines:[{label:'Test integracyjny',qty:'1',price:'1000,00',code:'23'}]};
 const before=JSON.stringify({company,draft});
 const issued=prepareLabInvoice(draft,company,'issued');
 assert.equal(issued.identity_version,1);
 assert.equal(issued.own_identity.nip,'9000000016');
 assert.equal(issued.counterparty_identity.nip,'9000000022');
 assert.equal(issued.date,'2026-01-15');
 assert.equal(issued.gross_cents,123000);
 assert.equal(JSON.stringify({company,draft}),before,'Brak mutacji danych formularza i firmy');
});
test('Biuro: z gotową firmą brak adresu lub zły NIP nabywcy blokuje wystawienie',()=>{
 const company={schema_version:1,status:'ready',entity_type:'jdg',record_system:'books',
  vat_status:'active',identity:{legal_name:'Fikcyjna Firma',nip:'9000000016',
  regon:'',krs:'',address:'Fikcyjna 1, Testowo',country:'PL'}};
 const draft={id:'INVOICE-NEGATIVE',kind:'purchase',number:'CW/ZAK/TEST1',
  party:'Fikcyjny dostawca',party_address:'',party_nip:'9000000022',
  party_kind:'business',seller:'Fikcyjna Firma',
  date:'2026-01-15',due:'2026-01-18',
  lines:[{label:'Materiał testowy',qty:'1',price:'200,00',code:'23'}]};
 assert.throws(()=>prepareLabInvoice(draft,company,'issued'),/adres/i);
 assert.throws(()=>prepareLabInvoice({...draft,party_address:'Fikcyjna 2',party_nip:'1234567890'},company,'issued'),/NIP/i);
 assert.throws(()=>prepareLabInvoice({...draft,party_address:'Fikcyjna 2'}, {...company,identity:{...company.identity,nip:'1234567890'}},'issued'),/NIP/i);
});
test('Biuro: brak karty firmy nadal pozwala na szkic i zwykły model, ale bez fałszywego powiązania',()=>{
 const d={id:'LEGACY-1',kind:'sale',number:'CW/FV/LEGACY',party:'Test',
  seller:'Testowa Firma',date:'2026-01-15',due:'2026-01-31',
  lines:[{label:'Szkic',qty:'1',price:'100,00',code:'0'}]};
 const issued=prepareLabInvoice(d,null,'issued');
 assert.equal(issued.identity_version,undefined);
 assert.equal(prepareLabInvoice(d,null,'draft').status,'draft');
});


test('Puste biuro: brak dowodów nie może wyglądać jak zerowy przychód i saldo',()=>{
 const s={invoices:[],bank:[],journals:[],matches:[]},before=JSON.stringify(s);
 const r=taxCloseTrainingAudit(s),html=taxCloseTrainingReportHTML(s);
 assert.equal(r.training_result.profit_or_loss_cents,null);
 assert.equal(r.training_result.revenue_cents,null);
 assert.equal(r.training_result.bank_net_movement_cents,null);
 assert.equal(r.training_result.result_label,'brak wiarygodnego wyniku okresu');
 assert.equal(r.figures.sale_net_cents,null);
 assert.equal(r.figures.vat_difference_cents,null);
 assert.equal(r.ready_for_training_review,false);
 assert.match(html,/BRAK WIARYGODNYCH DANYCH/);
 assert.doesNotMatch(html,/Sprzedaż netto: 0,00 PLN/);
 assert.equal(JSON.stringify(s),before);
});
test('Niekompletny dziennik nie dostaje wiarygodnego wyniku mimo faktur',()=>{
 const s=fullScenario();s.journals=[];
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.training_result.profit_or_loss_cents,null);
 assert.equal(r.training_result.status,'incomplete_model');
 assert.equal(r.figures.sale_net_cents,null);
 assert.equal(r.figures.vat_difference_cents,null);
 assert.equal(r.completed,false);
});
test('Fikcyjny miesiąc z uzgodnionymi źródłami zachowuje niezerowy wynik modelowy',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),r=taxCloseTrainingAudit(state,manifest);
 assert.equal(Number.isSafeInteger(r.training_result.profit_or_loss_cents),true);
 assert.equal(r.completed,false);
});

test('Bank CSV → dekret → kontrola zamknięcia: dzień źródła musi zgadzać się z księgowaniem',()=>{
 const s=fullScenario();
 const first=auditCompanyLifecycle(s);
 const original=taxCloseTrainingAudit(s);
 assert.equal(first.steps.find(x=>x.key==='bank').status,'passed_training');
 assert.equal(original.checks.find(x=>x.key==='bank_sources').passed,true);
 const earlier=JSON.stringify(s);
 s.journals.find(j=>j.id==='jb1').date='2026-11-07'; // W tym samym miesiącu; CSV ma 05.11.
 const snapshot=JSON.stringify(s),lifecycle=auditCompanyLifecycle(s),close=taxCloseTrainingAudit(s);
 assert.equal(lifecycle.steps.find(x=>x.key==='invoices').status,'passed_training');
 assert.equal(lifecycle.steps.find(x=>x.key==='bank').status,'needs_work');
 assert.equal(close.checks.find(x=>x.key==='bank').passed,true,'Suma 130 nadal się bilansuje');
 assert.equal(close.checks.find(x=>x.key==='bank_sources').passed,false,'Kontrola źródłowa ma zablokować fałszywą zgodność');
 assert.ok(close.issues.some(x=>x.code==='bank_source_amount_or_period_mismatch'&&x.invoice==='CW-BANK-1'));
 assert.equal(close.ready_for_training_review,false);
 assert.equal(JSON.stringify(s),snapshot,'Obydwa audyty nie zmieniają danych');
 assert.notEqual(snapshot,earlier);
});
test('Import CSV z datą inną niż data dekretu w tym samym miesiącu nie zalicza etapu',()=>{
 const s=fullScenario();
 s.bank[0].date='2026-11-08';
 assert.equal(auditCompanyLifecycle(s).steps.find(x=>x.key==='bank').status,'needs_work');
 const closing=taxCloseTrainingAudit(s);
 assert.equal(closing.checks.find(x=>x.key==='bank_sources').passed,false);
 assert.ok(closing.issues.some(x=>x.code==='bank_source_amount_or_period_mismatch'));
});


test('Zamknięcie: dwa numery sprzedaży w tej samej firmie nie mogą być takie same mimo zmiany sprzedawcy i odbiorcy',()=>{
 const s=fullScenario(),first=s.invoices.find(i=>i.kind==='sale');
 s.invoices.push({...first,id:'SECOND-SALE',seller:'Zmieniona fikcyjna nazwa',party:'Inny fikcyjny klient'});
 const before=JSON.stringify(s),report=taxCloseTrainingAudit(s);
 assert.equal(report.checks.find(x=>x.key==='source_identity').passed,false);
 assert.ok(report.issues.some(x=>x.code==='source_invoice_number_duplicate_for_party'&&x.invoice===first.number));
 assert.equal(report.ready_for_training_review,false);
 assert.equal(JSON.stringify(s),before,'Audyt nie modyfikuje prywatnych dokumentów');
});
test('Zamknięcie: brak pola sprzedawcy nie ukrywa powtórzonego numeru własnej sprzedaży',()=>{
 const s=fullScenario(),first=s.invoices.find(i=>i.kind==='sale');
 const {seller,...withoutSeller}=first;
 s.invoices.push({...withoutSeller,id:'THIRD-SALE',party:'Fikcyjny odbiorca drugi'});
 assert.ok(taxCloseTrainingAudit(s).issues.some(x=>x.code==='source_invoice_number_duplicate_for_party'));
});


test('Majątek → księgi VAT → zamknięcie: 0%, 50%, 100% odliczenia nie udają błędu Wn/Ma',()=>{
 for(const bps of [0,5000,10000]){
  const {manifest,state}=fictionalFullCompanyMonth(bps),before=JSON.stringify(state);
  const audit=taxCloseTrainingAudit(state,manifest);
  const fullInvoiceTax=audit.figures.purchase_vat_cents;
  const assetTax=state.invoices.find(i=>i.id==='equipment').tax_cents;
  const expectedDeduction=fullInvoiceTax-assetTax+(assetTax*bps/10000);
  assert.equal(audit.figures.purchase_deductible_model_cents,expectedDeduction);
  assert.equal(audit.vat_ledger.purchases_cents,expectedDeduction);
  assert.equal(audit.vat_ledger.matching,true);
  assert.equal(audit.checks.find(c=>c.key==='vat_model_vs_ledger').passed,true);
  assert.equal(audit.checks.find(c=>c.key==='payroll_assets').passed,true,'Pozostałe etapy własnego biura muszą pozostać spójne');
  assert.equal(audit.figures.vat_difference_cents,audit.figures.sale_vat_cents-expectedDeduction);
  assert.equal(audit.completed,false,'Bez KSeF/JPK/UPO i prawdziwego odbioru nie ma ukończenia');
  assert.equal(JSON.stringify(state),before);
 }
});
test('VAT przy zakupie majątku: niepoprawna karta odliczenia pozostaje nieweryfikowalna, nie 0 zł',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(5000);
 state.assets[0].deductible_bps=-5;
 const r=taxCloseTrainingAudit(state,manifest);
 assert.equal(r.vat_ledger.matching,false);
 assert.equal(r.vat_ledger.purchases_deductible_model_cents,null);
 assert.equal(r.figures.vat_difference_cents,null);
 assert.ok(r.issues.some(x=>x.code==='purchase_vat_deduction_model_incomplete'));
 assert.equal(r.checks.find(c=>c.key==='vat_model_vs_ledger').passed,false);
});

// Gdy model umie uzgodnić bank, ale nie ma dowodu pełnego miesiąca,
// nie pokazuj pozornie zamkniętych źródeł ani zera zamiast braku danych.
import {formatReviewMoney} from '../src/accounting/lab-ui.js';
test('Brak wiarygodnego VAT/wyniku nie jest kwotą 0 zł w UI',()=>{
 assert.equal(formatReviewMoney(null),'BRAK WIARYGODNYCH DANYCH');
 assert.equal(formatReviewMoney(undefined),'BRAK WIARYGODNYCH DANYCH');
 assert.equal(formatReviewMoney(Number.NaN),'BRAK WIARYGODNYCH DANYCH');
 assert.match(formatReviewMoney(0),/0,00 zł/);
 assert.match(formatReviewMoney(-120000),/1.*200,00 zł/);
});
test('Uzgodniony bank i dziennik NIE zaliczają osobno 36 dokumentów, kadr i rozliczenia prawnego',()=>{
 const {manifest,state}=fictionalFullCompanyMonth();
 const r=taxCloseTrainingAudit(state,manifest);
 assert.equal(r.training_result.status,'bank_and_journal_reconciled_training');
 assert.equal(r.ready_for_training_review,false);
 assert.equal(r.completed,false);
 assert.equal(r.checks.find(c=>c.key==='scenario_bank_ledger').passed,false);
});


test('Początkujący widzi pierwsze trzy realne kroki zamknięcia bez sztucznego zaliczenia',()=>{
 const result=taxCloseTrainingAudit(EMPTY());
 assert.equal(result.next_actions[0].key,'company_opening');
 assert.equal(result.next_actions[1].key,'period');
 assert.ok(result.next_actions.every(x=>x.instruction&&x.title&&(x.href||x.tab)));
 assert.equal(result.completed,false);
 const html=taxCloseTrainingReportHTML(EMPTY());
 assert.match(html,/Co poprawić w pierwszej kolejności/);
 assert.match(html,/Karta firmy/);
 assert.match(html,/NIE WYSŁANO/);
});
test('Wspólny fikcyjny miesiąc pokazuje brakujące powiązania, nie cofa zgodnych etapów',()=>{
 const {manifest,state}=fictionalFullCompanyMonth(),before=JSON.stringify(state);
 const result=taxCloseTrainingAudit(state,manifest);
 assert.ok(!result.next_actions.some(x=>x.key==='company_opening'));
 assert.ok(!result.next_actions.some(x=>x.key==='period'));
 assert.ok(result.next_actions.some(x=>x.key==='scenario_bank_ledger'));
 assert.equal(result.ready_for_training_review,false);
 assert.equal(result.completed,false);
 assert.equal(JSON.stringify(state),before);
});

test('Podstawowe Zestawienia nie pokazują niezweryfikowanego wyniku i VAT jako 0 zł',()=>{
 const {readFileSync}=__test_fs;
 const text=readFileSync(new URL('../src/accounting/lab-ui.js',import.meta.url),'utf8');
 const view=text.slice(text.indexOf(' function report(){'),text.indexOf(' function taxAndCloseCard(){'));
 assert.match(view,/formatReviewMoney\(fin\.profit_or_loss_cents\)/);
 assert.match(view,/formatReviewMoney\(audit\.figures\.vat_difference_cents\)/);
 assert.match(view,/formatReviewMoney\(fin\.bank_net_movement_cents\)/);
 assert.match(view,/BRAK WIARYGODNYCH DANYCH oznacza/);
 assert.doesNotMatch(view,/money\(r\.profit\)|money\(r\.vat\)|money\(r\.ledgerBank\)/);
 const empty=taxCloseTrainingAudit(EMPTY());
 assert.equal(empty.training_result.profit_or_loss_cents,null);
 assert.equal(empty.figures.vat_difference_cents,null);
 assert.equal(empty.training_result.bank_net_movement_cents,null);
 assert.equal(empty.completed,false);
});


import {FINAL_PRACTICE_QUESTIONS,readFinalPractice,withFinalPracticeAnswers,gradeFinalPractice} from '../src/accounting/final-practice.js';
test('Końcowa praktyka: 8 pytań zapisywanych w prywatnym modelu, bez nadpisania źródeł',()=>{
 const state=fullScenario(),prior=JSON.stringify(state);
 const answers={source:'1',bank:'984',posting:'0',vat:'184,00',assets:'1',reversal:'2',result:'800',official:'1'};
 const saved=withFinalPracticeAnswers(state,answers);
 assert.equal(JSON.stringify(state),prior);
 assert.equal(gradeFinalPractice(saved).passed,true);
 assert.equal(auditCompanyLifecycle(saved,null).steps.find(x=>x.key==='final_practice').status,'passed_training');
 assert.equal(gradeFinalPractice(saved).correct,FINAL_PRACTICE_QUESTIONS.length);
 assert.equal(gradeFinalPractice(state).passed,false);
 assert.equal(taxCloseTrainingAudit(saved).completed,false);
 assert.equal(saved.journals.length,state.journals.length);
 assert.equal(readFinalPractice(saved).vat,'184.00');
});
test('Końcowa praktyka: błędna odpowiedź nie daje zaliczenia i można ponowić próbę',()=>{
 const state=fullScenario(),right={source:'1',bank:'984',posting:'0',vat:'184',assets:'1',reversal:'2',result:'800',official:'1'};
 const wrong=withFinalPracticeAnswers(state,{...right,bank:'1230'});
 const grade=gradeFinalPractice(wrong);
 assert.equal(grade.correct,7);assert.equal(grade.passed,false);
 const corrected=withFinalPracticeAnswers(wrong,right);
 assert.equal(gradeFinalPractice(corrected).passed,true);
 assert.equal(gradeFinalPractice(wrong).passed,false);
 assert.throws(()=>withFinalPracticeAnswers(state,{...right,bank:'pieniądze'}));
 assert.throws(()=>withFinalPracticeAnswers(state,{...right,source:''}));
});
test('Końcowa praktyka: nigdy nie wierzymy zapisanej fladze zaliczenia',()=>{
 const state=fullScenario();
 state.accounting_final_practice_v1={version:1,passed:true,answers:{source:'1'}};
 assert.equal(gradeFinalPractice(state).passed,false);
 const text=__test_fs.readFileSync(new URL('../src/accounting/lab-ui.js',import.meta.url),'utf8');
 assert.match(text,/finalPracticeCard\(\)/);
 assert.match(text,/withFinalPracticeAnswers\(ws.state,finalPracticeInput\)/);
});


import {inspectScenarioUnlinkedSources} from '../src/accounting/scenario-unlinked-sources.js';

test('D01–D36: rozwiązane 36 ćwiczeń nie podszywa się pod powiązanie wszystkich źródeł',()=>{
 const {manifest,state}=completeIntegratedFixture();
 const before=JSON.stringify(state);
 const coverage=inspectScenarioUnlinkedSources(manifest);
 assert.equal(coverage.total,36);
 assert.equal(coverage.pending,34);
 assert.equal(coverage.pending_by_kind.formal,34);
 assert.equal(coverage.covered_by_existing_bridge,2);
 assert.equal(coverage.passed,false);
 const result=taxCloseTrainingAudit(state,manifest);
 const gate=result.checks.find(x=>x.key==='scenario_other_source_links');
 assert.ok(gate);
 assert.equal(gate.passed,false);
 assert.match(gate.detail,/34\/36/);
 assert.ok(result.next_actions.some(x=>x.key==='scenario_other_source_links'));
 assert.equal(result.ready_for_training_review,false);
 assert.equal(result.completed,false);
 assert.equal(JSON.stringify(state),before);
});
test('D01–D36: kategorie obsługiwane przez mosty nie wystarczą bez ich własnej weryfikacji',()=>{
 const {manifest,state}=completeIntegratedFixture();
 const onlyBridged={...manifest,documents:manifest.documents.map(d=>({
  ...d,kind:'bank_in',amount_pln:1
 }))};
 const coverage=inspectScenarioUnlinkedSources(onlyBridged);
 assert.equal(coverage.total,36);
 assert.equal(coverage.pending,0);
 assert.equal(coverage.passed,true);
 // Nie ma 36 rzeczywistych wierszy CSV ani 36 dekretów w tym biurze.
 const audit=taxCloseTrainingAudit(state,onlyBridged);
 assert.equal(audit.checks.find(x=>x.key==='scenario_other_source_links').passed,true);
 assert.equal(audit.checks.find(x=>x.key==='scenario_bank_ledger').passed,false);
 assert.equal(audit.ready_for_training_review,false);
});
test('D01–D36: brak lub błędny manifest oznacza NO_GO, bez domyślnych zaliczeń',()=>{
 assert.equal(inspectScenarioUnlinkedSources(null).passed,false);
 assert.equal(inspectScenarioUnlinkedSources({scenario:{id:'wrong',documents:[]}}).status,'manifest_invalid');
 assert.equal(taxCloseTrainingAudit(EMPTY()).checks.find(x=>x.key==='scenario_other_source_links').passed,false);
});

test('Model D01–D36: brakujące konta nie psują bilansu, koszty finansowe obniżają wynik',()=>{
 const s=EMPTY();
 s.journals=[{id:'account-check',status:'posted',source_type:'manual',date:'2026-01-01',lines:[
  {account:'751',debit:20000,credit:0},{account:'130',debit:0,credit:20000},
  {account:'010',debit:100000,credit:0},{account:'202',debit:0,credit:100000},
  {account:'400',debit:30000,credit:0},{account:'070',debit:0,credit:10000},{account:'079',debit:0,credit:20000},
  {account:'310',debit:50000,credit:0},{account:'300',debit:0,credit:50000},
  {account:'130',debit:100000,credit:0},{account:'240',debit:0,credit:100000},
  {account:'130',debit:50000,credit:0},{account:'840',debit:0,credit:50000}
 ]}];
 const result=balanceReport(s);
 assert.equal(result.debit,result.credit);
 assert.equal(result.profit,-50000);
 assert.equal(result.assetCarrying,70000);
});
test('D01–D36: transfer własnego poprawnego dekretu bankowego wymaga zgodnego CSV i blokuje duplikat',()=>{
 const manifest={id:'core-v3-firma-demo-2026-01-v1',month:'2026-01',documents:Array.from({length:36},(_,i)=>({
 id:'D'+String(i+1).padStart(2,'0'),date:'2026-01-01',title:'Fikcyjny dowód '+(i+1),
 kind:i===0?'bank_in':'formal',amount_pln:i===0?100:0,fictional:true,source_verification:'training_only'}))};
 const lines=[{account:'130',debit_cents:10000,credit_cents:0},{account:'240',debit_cents:0,credit_cents:10000}];
 manifest.journal_practice_v1={version:1,currency:'PLN',accounts:{130:'Bank',240:'Pożyczka',800:'Kapitał'},
 entries:Object.fromEntries(manifest.documents.map(d=>[d.id,{lines:d.id==='D01'?lines:[],explanation:'Wyłącznie fikcyjny dowód szkoleniowy.'}]))};
 const state={...EMPTY(),bank:[{id:'D01',date:'2026-01-01',amount_cents:10000,description:'Wpływ szkoleniowy'}],
 simulator_attempts_v1:{scenario_id:manifest.id,answers:{D01:'bank_in'}},
 simulator_journal_attempts_v1:{scenario_id:manifest.id,entries:{D01:{lines,tries:1}}}};
 const before=JSON.stringify(state);
 const posted=withScenarioBankPosting(state,manifest,'D01');
 assert.equal(JSON.stringify(state),before);
 assert.equal(posted.journals.length,1);
 assert.equal(posted.journals[0].source_id,'D01');
 assert.equal(posted.journals[0].lines[1].account,'240');
 assert.throws(()=>withScenarioBankPosting(posted,manifest,'D01'),/aktywny dekret/);
 assert.throws(()=>withScenarioBankPosting({...state,bank:[]},manifest,'D01'),/CSV/);
 assert.throws(()=>withScenarioBankPosting({...state,simulator_journal_attempts_v1:null},manifest,'D01'),/samodzielnie/);
});

import {inspectOtherSourceLedger,withOtherSourceRecord,inspectScenarioAssetCard} from '../src/accounting/scenario-other-ledger.js';
test('D01–D36: source records preserve independent work, no double posting, reversal invalidates trace',()=>{
 const manifest={id:'core-v3-firma-demo-2026-01-v1',month:'2026-01',documents:Array.from({length:36},(_,i)=>({
 id:'D'+String(i+1).padStart(2,'0'),date:'2026-01-01',title:'Fikcyjny dowód '+(i+1),
 kind:i===0?'warehouse':i===1?'formal':'bank_in',amount_pln:i===1?0:100,fictional:true,source_verification:'training_only'}))};
 const lines=[{account:'310',debit_cents:10000,credit_cents:0},{account:'300',debit_cents:0,credit_cents:10000}];
 manifest.journal_practice_v1={version:1,currency:'PLN',accounts:{310:'Materiały',300:'Rozliczenie zakupu',130:'Bank'},
 entries:Object.fromEntries(manifest.documents.map(d=>[d.id,{lines:d.id==='D01'?lines:[],explanation:'Wyłącznie fikcyjny dowód szkoleniowy.'}]))};
 let state=EMPTY();
 assert.throws(()=>withOtherSourceRecord(state,manifest,'D01'),/samodzielnie/);
 state=withScenarioAnswer(state,manifest,'D01','warehouse');
 state=withJournalAttempt(state,manifest,'D01',lines);
 state=withScenarioAnswer(state,manifest,'D02','formal');
 state=withJournalAttempt(state,manifest,'D02',[]);
 const before=JSON.stringify(state);
 const posted=withOtherSourceRecord(state,manifest,'D01');
 assert.equal(JSON.stringify(state),before);
 assert.equal(posted.journals.length,1);
 assert.equal(posted.journals[0].source_id,'D01');
 assert.equal(inspectOtherSourceLedger(posted,manifest).recorded,1);
 assert.throws(()=>withOtherSourceRecord(posted,manifest,'D01'),/już/);
 assert.throws(()=>withOtherSourceRecord(posted,manifest,'D02',{note:'Za krótko'}),/uzasadnienie/);
 const recorded=withOtherSourceRecord(posted,manifest,'D02',{note:'To potwierdzenie bez nowej operacji gospodarczej.'});
 assert.equal(recorded.journals.length,1);
 assert.equal(inspectOtherSourceLedger(recorded,manifest).recorded,2);
 assert.equal(inspectScenarioUnlinkedSources(recorded?manifest:null,recorded).passed,true);
 assert.equal(inspectScenarioUnlinkedSources(manifest,recorded).recorded_other_sources,2);
 const j=posted.journals[0];
 const reversed={...recorded,journals:[j,{id:'R1',status:'posted',reversal_of:j.id,lines:j.lines.map(l=>({...l,debit:l.credit,credit:l.debit}))}]};
 assert.equal(inspectOtherSourceLedger(reversed,manifest).recorded,1);
 const existing={...state,journals:[{id:'OTHER1',date:'2026-01-01',status:'posted',source_type:'manual',source_id:'',lines:j.lines}]};
 assert.throws(()=>withOtherSourceRecord(existing,manifest,'D01'),/Powiąż/);
 const linked=withOtherSourceRecord(existing,manifest,'D01',{journalId:'OTHER1'});
 assert.equal(linked.journals.length,1);
 assert.equal(inspectOtherSourceLedger(linked,manifest).recorded,1);
});

test('Model: zakup zapasu i faktura rozliczająca zaliczkę używają własnych dekretów',()=>{
 const manifest={id:'core-v3-firma-demo-2026-01-v1',month:'2026-01',
 tax_model:'exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending',
 documents:Array.from({length:36},(_,i)=>({id:'D'+String(i+1).padStart(2,'0'),date:'2026-01-01',
 title:'Fikcyjny dowód '+(i+1),kind:i===0?'purchase':i===1?'sale':'formal',
 amount_pln:i===0?100:i===1?200:0,fictional:true,source_verification:'training_only'}))};
 const purchase=[{account:'300',debit_cents:10000,credit_cents:0},{account:'202',debit_cents:0,credit_cents:10000}];
 const sale=[{account:'201',debit_cents:20000,credit_cents:0},{account:'700',debit_cents:0,credit_cents:20000},
 {account:'840',debit_cents:5000,credit_cents:0},{account:'201',debit_cents:0,credit_cents:5000}];
 manifest.journal_practice_v1={version:1,currency:'PLN',accounts:{300:'Zapasy',202:'Dostawcy',201:'Klienci',700:'Sprzedaż',840:'Zaliczki'},
 entries:Object.fromEntries(manifest.documents.map(d=>[d.id,{lines:d.id==='D01'?purchase:d.id==='D02'?sale:[],explanation:'Wyłącznie fikcyjny dowód szkoleniowy.'}]))};
 const invoice=(doc,id,tax_code='NP')=>invoiceTotals({id,kind:doc.kind,status:'issued',number:'CW/'+id,date:doc.date,due:doc.date,
 party:'Fikcyjny kontrahent',seller:'Fikcyjna spółka',lines:[{label:'Ćwiczenie',qty_milli:1000,unit_cents:doc.amount_pln*100,tax_code}]});
 let state={...EMPTY(),invoices:[invoice(manifest.documents[0],'I1'),invoice(manifest.documents[1],'I2')]};
 state=withScenarioInvoiceLink(state,manifest,'D01','I1');
 state=withScenarioInvoiceLink(state,manifest,'D02','I2');
 assert.throws(()=>withScenarioInvoicePosting(state,manifest,'D01'),/samodzielnie/);
 state=withScenarioAnswer(state,manifest,'D01','purchase');state=withJournalAttempt(state,manifest,'D01',purchase);
 state=withScenarioAnswer(state,manifest,'D02','sale');state=withJournalAttempt(state,manifest,'D02',sale);
 const before=JSON.stringify(state);
 let posted=withScenarioInvoicePosting(state,manifest,'D01');
 posted=withScenarioInvoicePosting(posted,manifest,'D02');
 assert.equal(JSON.stringify(state),before);
 assert.equal(posted.journals[0].lines[0].account,'300');
 assert.equal(posted.journals[1].lines.length,4);
 assert.equal(inspectScenarioInvoiceBridge(posted,manifest,'2026-01').passed,true);
 assert.equal(scenarioInvoiceModelLines(posted,manifest,posted.invoices[1]).length,4);
 assert.throws(()=>withScenarioInvoicePosting(posted,manifest,'D01'),/aktywny dekret/);
 const wrong=structuredClone(posted);
 wrong.journals[0].lines[0].account='400';
 assert.equal(inspectScenarioInvoiceBridge(wrong,manifest,'2026-01').passed,false);
});


test('S02: duplicate persisted invoice ID cannot supply a model invoice or its correction',()=>{
 const {manifest,state,original}=syntheticCorrectionFixture();
 const invoice=state.invoices.find(i=>i.id===state.scenario_invoice_links_v1.links[original.id]);
 assert.ok(inspectScenarioInvoiceBridge(state,manifest,'2026-01').verified_doc_ids.includes(original.id));
 const broken={...state,invoices:[...state.invoices,{...invoice}]};
 assert.throws(()=>withScenarioInvoiceLink(broken,manifest,original.id,invoice.id));
 assert.ok(!inspectScenarioInvoiceBridge(broken,manifest,'2026-01').verified_doc_ids.includes(original.id));
 assert.throws(()=>withScenarioCorrectionJournal(broken,manifest,'D22'),/correction_original_invoice_not_verified/);
});

test('S03: model D13 needs the exact active D11 bank source before applying an advance',()=>{
 const scenario={id:'core-v3-firma-demo-2026-01-v1',month:'2026-01',
  tax_model:'exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending',
  documents:Array.from({length:36},(_,i)=>({id:'D'+String(i+1).padStart(2,'0'),date:'2026-01-01',
   title:'Fikcyjny dokument '+(i+1),kind:i===10?'bank_in':i===12?'sale':'formal',
   amount_pln:i===10?25:i===12?100:0,fictional:true,source_verification:'training_only'}))};
 const advance=[{account:'130',debit_cents:2500,credit_cents:0},{account:'840',debit_cents:0,credit_cents:2500}];
 const sale=[{account:'201',debit_cents:10000,credit_cents:0},{account:'700',debit_cents:0,credit_cents:10000},
  {account:'840',debit_cents:2500,credit_cents:0},{account:'201',debit_cents:0,credit_cents:2500}];
 scenario.journal_practice_v1={version:1,currency:'PLN',accounts:{130:'Bank',840:'Zaliczki',201:'Klienci',700:'Przychód'},
  entries:Object.fromEntries(scenario.documents.map(d=>[d.id,{lines:d.id==='D11'?advance:d.id==='D13'?sale:[],explanation:'Fikcyjny wzorzec do testu jednostkowego.'}]))};
 const invoice=invoiceTotals({id:'TEST-ADV-SALE',kind:'sale',status:'issued',number:'CW/ADV',date:'2026-01-01',
  lines:[{label:'Usługa szkoleniowa',qty_milli:1000,unit_cents:10000,tax_code:'NP'}]});
 let state={...EMPTY(),invoices:[invoice]};
 state=withScenarioInvoiceLink(state,scenario,'D13',invoice.id);
 for(const [id,kind,lines] of [['D11','bank_in',advance],['D13','sale',sale]]){
  state=withScenarioAnswer(state,scenario,id,kind);
  state=withJournalAttempt(state,scenario,id,lines);
 }
 assert.throws(()=>withScenarioInvoicePosting(state,scenario,'D13'),/zaliczkę D11/);
 state={...state,bank:[{id:'D11',date:'2026-01-01',amount_cents:2500,description:'Fikcyjna zaliczka'}]};
 assert.throws(()=>withScenarioInvoicePosting(state,scenario,'D13'),/zaliczkę D11/);
 state=withScenarioBankPosting(state,scenario,'D11');
 const posted=withScenarioInvoicePosting(state,scenario,'D13');
 assert.equal(inspectScenarioInvoiceBridge(posted,scenario,'2026-01').passed,true);
 const j=state.journals[0];
 const reversed={...posted,journals:[...posted.journals,{id:'REV-ADV',status:'posted',reversal_of:j.id,date:j.date,
  lines:j.lines.map(l=>({...l,debit:l.credit,credit:l.debit}))}]};
 assert.equal(inspectScenarioInvoiceBridge(reversed,scenario,'2026-01').passed,false);
 assert.ok(inspectScenarioInvoiceBridge(reversed,scenario,'2026-01').issues.some(i=>i.code==='scenario_invoice_advance_source_missing_or_mismatch'));
 const wrong=structuredClone(posted);wrong.journals[0].lines[1].account='201';
 assert.equal(inspectScenarioInvoiceBridge(wrong,scenario,'2026-01').passed,false);
});

test('S04: storno korekty pozwala ponownie zapisać poprawną próbę bez usunięcia historii',()=>{
 const {manifest,state}=syntheticCorrectionFixture();
 const first=withScenarioCorrectionJournal(state,manifest,'D22'),j=first.journals.at(-1);
 const reversed={...first,journals:[...first.journals,{id:'REV-RETRY-CORR',status:'posted',date:j.date,
  source_type:'manual',source_id:'',reversal_of:j.id,lines:j.lines.map(l=>({...l,debit:l.credit,credit:l.debit}))}]};
 assert.equal(inspectScenarioCorrectionBridge(reversed,manifest,'2026-01').passed,false);
 const retried=withScenarioCorrectionJournal(reversed,manifest,'D22');
 assert.notEqual(retried.journals.at(-1).id,j.id);
 assert.equal(retried.journals.length,reversed.journals.length+1);
 assert.deepEqual(retried.journals.slice(0,-1),reversed.journals);
 assert.equal(inspectScenarioCorrectionBridge(retried,manifest,'2026-01').passed,true);
 assert.throws(()=>withScenarioCorrectionJournal(retried,manifest,'D22'),/już zapis/);
});

test('S04: same date and amounts do not permit reusing a journal assigned to another Dxx',()=>{
 const manifest={id:'core-v3-firma-demo-2026-01-v1',month:'2026-01',
  documents:Array.from({length:36},(_,i)=>({id:'D'+String(i+1).padStart(2,'0'),date:'2026-01-01',
   title:'Fikcyjny dokument '+(i+1),kind:i<2?'warehouse':'formal',amount_pln:i<2?100:0,fictional:true,source_verification:'training_only'}))};
 const lines=[{account:'310',debit_cents:10000,credit_cents:0},{account:'300',debit_cents:0,credit_cents:10000}];
 manifest.journal_practice_v1={version:1,currency:'PLN',accounts:{310:'Materiały',300:'Zakup',130:'Bank'},
  entries:Object.fromEntries(manifest.documents.map(d=>[d.id,{lines:d.kind==='warehouse'?lines:[],explanation:'Fikcyjny wzorzec do testu jednostkowego.'}]))};
 let state=EMPTY();
 for(const id of ['D01','D02']){
  state=withScenarioAnswer(state,manifest,id,'warehouse');state=withJournalAttempt(state,manifest,id,lines);
 }
 state=withOtherSourceRecord(state,manifest,'D01');
 const j=state.journals[0];
 const lost={...state};delete lost.scenario_other_sources_v1;
 assert.throws(()=>withOtherSourceRecord(lost,manifest,'D02',{journalId:j.id}),/zgodny, aktywny dekret/);
 const forged={...lost,scenario_other_sources_v1:{scenario_id:manifest.id,records:{D02:{doc_id:'D02',kind:'warehouse',date:j.date,mode:'journal',journal_id:j.id}}}};
 assert.equal(inspectOtherSourceLedger(forged,manifest).rows.find(r=>r.doc_id==='D02').status,'needs_source');
 const own=withOtherSourceRecord(lost,manifest,'D02');
 assert.equal(own.journals.length,2);
 assert.notEqual(own.journals[1].id,j.id);
});

test('S06: reimport rejects already ambiguous stored bank IDs even when one row matches',()=>{
 const input='id;data;kwota;opis\nD01;2026-01-01;12,00;Fikcyjny przelew\n';
 const rows=parseBankCSV(input).rows;
 assert.equal(rows.length,1);
 assert.equal(parseBankCSV(input,rows).skipped,1);
 for(const old of [[rows[0],{...rows[0]}],[{...rows[0],amount_cents:1},rows[0]]]){
  const result=parseBankCSV(input,old);
  assert.equal(result.rows.length,0);assert.equal(result.skipped,0);
  assert.equal(result.errors.length,1);assert.match(result.errors[0].message,/powtórzony/);
 }
});

test('Rozrachunki: zduplikowane ID wyciągu lub faktury nie pozwala wybrać przypadkowego źródła',()=>{
 const m={id:'MATCH-UNIQUE',bank_id:'B-IN',invoice_id:'sale',amount_cents:100};
 for(const key of ['bank','invoices']){
  const s=matchFixture();s[key].push({...s[key][0]});
  assert.throws(()=>withInvoiceBankMatch(s,m),/niejednoznaczny/);
  assert.equal(inspectInvoiceBankMatches({...s,matches:[m]})[0].code,'invalid_invoice_payment_match');
 }
 assert.equal(withInvoiceBankMatch(matchFixture(),m).matches.length,1);
});

test('S07: rozrachunek odrzuca niespójne kwoty zapisanej faktury',()=>{
 const match={id:'MATCH-CHECK',bank_id:'B-IN',invoice_id:'sale',amount_cents:100};
 for(const key of ['net_cents','tax_cents','gross_cents']){
  const s=matchFixture();s.invoices[0][key]++;
  assert.throws(()=>withInvoiceBankMatch(s,match),/nie uzgadniają/);
 }
 assert.equal(withInvoiceBankMatch(matchFixture(),match).matches.length,1);
});
test('S07: nowy rozrachunek nie bazuje na wcześniejszym powtórzonym ID',()=>{
 const s=matchFixture();const old={id:'DUP',bank_id:'B-IN',invoice_id:'sale',amount_cents:100};
 s.matches=[old,{...old,bank_id:'B-OUT',invoice_id:'purchase'}];
 assert.throws(()=>withInvoiceBankMatch(s,{...old,id:'NEW'}),/niejednoznaczny identyfikator/);
 const onlyOne={...s,matches:[old]};
 assert.equal(withInvoiceBankMatch(onlyOne,{...old,id:'NEW'}).matches.length,2);
});


function bridgeIntegrityFixture(){
 const manifest={id:'core-v3-firma-demo-2026-01-v1',month:'2026-01',
  tax_model:'exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending',
  documents:Array.from({length:36},(_,i)=>({id:'D'+String(i+1).padStart(2,'0'),date:i===15?'2026-01-02':'2026-01-01',
   title:'Fikcyjny dokument '+(i+1),kind:i===10?'bank_in':i===12?'sale':i===15?'correction':'formal',
   amount_pln:i===10?25:i===12?100:i===15?-10:0,fictional:true,source_verification:'training_only'}))};
 manifest.documents[15].corrects_doc_id='D13';
 const advance=[{account:'130',debit_cents:2500,credit_cents:0},{account:'840',debit_cents:0,credit_cents:2500}];
 const sale=[{account:'201',debit_cents:10000,credit_cents:0},{account:'700',debit_cents:0,credit_cents:10000},
  {account:'840',debit_cents:2500,credit_cents:0},{account:'201',debit_cents:0,credit_cents:2500}];
 const correction=[{account:'700',debit_cents:1000,credit_cents:0},{account:'201',debit_cents:0,credit_cents:1000}];
 manifest.journal_practice_v1={version:1,currency:'PLN',accounts:{130:'Bank',840:'Zaliczki',201:'Klienci',700:'Przychód'},
  entries:Object.fromEntries(manifest.documents.map(d=>[d.id,{lines:d.id==='D11'?advance:d.id==='D13'?sale:d.id==='D16'?correction:[],explanation:'Fikcyjny wzorzec do testu jednostkowego.'}]))};
 const invoice=invoiceTotals({id:'TEST-BRIDGE-SALE',kind:'sale',status:'issued',number:'CW/BRIDGE',date:'2026-01-01',
  lines:[{label:'Usługa szkoleniowa',qty_milli:1000,unit_cents:10000,tax_code:'NP'}]});
 let state={...EMPTY(),invoices:[invoice],bank:[{id:'D11',date:'2026-01-01',amount_cents:2500,description:'Fikcyjna zaliczka'}]};
 state=withScenarioInvoiceLink(state,manifest,'D13',invoice.id);
 for(const [id,kind,lines] of [['D11','bank_in',advance],['D13','sale',sale],['D16','correction',correction]]){
  state=withScenarioAnswer(state,manifest,id,kind);state=withJournalAttempt(state,manifest,id,lines);
 }
 const bank=withScenarioBankPosting(state,manifest,'D11');
 const posted=withScenarioInvoicePosting(bank,manifest,'D13');
 const corrected=withScenarioCorrectionJournal(posted,manifest,'D16');
 return {manifest,invoice,bank,posted,corrected};
}
function duplicateHistoricalJournal(state,entry){
 return {...state,journals:[...state.journals,{...entry,status:'draft',source_type:'manual',source_id:''}]};
}
test('S02: persisted duplicate Dxx links cannot transfer or verify either source',()=>{
 const {manifest,invoice,bank,posted}=bridgeIntegrityFixture();
 const duplicate=s=>({...s,scenario_invoice_links_v1:{...s.scenario_invoice_links_v1,links:{...s.scenario_invoice_links_v1.links,D01:invoice.id}}});
 assert.throws(()=>withScenarioInvoicePosting(duplicate(bank),manifest,'D13'),/dwóch różnych/);
 assert.equal(inspectScenarioInvoiceBridge(duplicate(posted),manifest,'2026-01').passed,false);
 assert.equal(scenarioInvoiceModelLines(duplicate(posted),manifest,invoice),null);
 assert.equal(inspectScenarioInvoiceBridge(posted,manifest,'2026-01').passed,true);
});
test('S02: invoice evidence needs a unique journal identity even across drafts',()=>{
 const {manifest,posted}=bridgeIntegrityFixture(),entry=posted.journals.at(-1);
 assert.equal(inspectScenarioInvoiceBridge(duplicateHistoricalJournal(posted,entry),manifest,'2026-01').passed,false);
 assert.equal(inspectScenarioInvoiceBridge(posted,manifest,'2026-01').passed,true);
});
test('S03: ambiguous advance journal ID blocks D13 transfer and existing verification',()=>{
 const {manifest,bank,posted}=bridgeIntegrityFixture(),entry=bank.journals[0];
 assert.throws(()=>withScenarioInvoicePosting(duplicateHistoricalJournal(bank,entry),manifest,'D13'),/zaliczkę D11/);
 assert.equal(inspectScenarioInvoiceBridge(duplicateHistoricalJournal(posted,entry),manifest,'2026-01').passed,false);
 assert.equal(inspectScenarioInvoiceBridge(posted,manifest,'2026-01').passed,true);
});
test('S04: correction cannot be verified with duplicate historical journal ID',()=>{
 const {manifest,corrected}=bridgeIntegrityFixture(),entry=corrected.journals.at(-1);
 assert.equal(inspectScenarioCorrectionBridge(duplicateHistoricalJournal(corrected,entry),manifest,'2026-01').passed,false);
 assert.equal(inspectScenarioCorrectionBridge(corrected,manifest,'2026-01').passed,true);
});
test('S06: bank source proof fails when journal ID also identifies a historical draft',()=>{
 const {manifest,bank}=bridgeIntegrityFixture(),entry=bank.journals[0];
 assert.equal(inspectBankIntegrity(duplicateHistoricalJournal(bank,entry),manifest,'2026-01').passed,false);
 assert.equal(inspectBankIntegrity(bank,manifest,'2026-01').passed,true);
});


function otherBridgeIntegrityFixture(){
 const manifest={id:'core-v3-firma-demo-2026-01-v1',month:'2026-01',
 documents:Array.from({length:36},(_,i)=>({id:'D'+String(i+1).padStart(2,'0'),date:'2026-01-01',
 title:'Fikcyjny dowód '+(i+1),kind:i<2?'warehouse':i===2?'asset':i===3?'formal':'bank_in',
 amount_pln:i===3?0:100,fictional:true,source_verification:'training_only'}))};
 const lines=[{account:'310',debit_cents:10000,credit_cents:0},{account:'300',debit_cents:0,credit_cents:10000}];
 const assetLines=[{account:'010',debit_cents:10000,credit_cents:0},{account:'202',debit_cents:0,credit_cents:10000}];
 manifest.journal_practice_v1={version:1,currency:'PLN',accounts:{310:'Materiały',300:'Zakup',130:'Bank','010':'Majątek',202:'Dostawcy'},
 entries:Object.fromEntries(manifest.documents.map(d=>[d.id,{lines:d.kind==='warehouse'?lines:d.kind==='asset'?assetLines:[],explanation:'Fikcyjny wzorzec do testu jednostkowego.'}]))};
 let state=EMPTY();
 for(const [id,kind,l] of [['D01','warehouse',lines],['D02','warehouse',lines],['D03','asset',assetLines],['D04','formal',[]]]){
  state=withScenarioAnswer(state,manifest,id,kind);state=withJournalAttempt(state,manifest,id,l);
 }
 const journal={id:'TEST-OTHER-UNIQUE',date:'2026-01-01',status:'posted',source_type:'manual',source_id:'',
 lines:lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}))};
 return {manifest,state,journal,assetLines};
}
test('S04: other sources reject duplicate journal IDs even in history and prevent a second posting',()=>{
 const {manifest,state,journal}=otherBridgeIntegrityFixture();
 const base={...state,journals:[journal]};
 const linked=withOtherSourceRecord(base,manifest,'D01',{journalId:journal.id});
 assert.equal(inspectOtherSourceLedger(linked,manifest).recorded,1);
 const broken={...linked,journals:[journal,{...journal,status:'draft'}]};
 assert.equal(inspectOtherSourceLedger(broken,manifest).recorded,0);
 assert.equal(inspectOtherSourceLedger(broken,manifest).rows[0].matching_journals.length,0);
 const unlinked={...base,journals:broken.journals};
 assert.throws(()=>withOtherSourceRecord(unlinked,manifest,'D01',{journalId:journal.id}));
 assert.throws(()=>withOtherSourceRecord(unlinked,manifest,'D01'),/potencjalnie/);
});
test('S04: duplicate saved source claims invalidate both rows',()=>{
 const {manifest,state,journal}=otherBridgeIntegrityFixture();
 const linked=withOtherSourceRecord({...state,journals:[journal]},manifest,'D01',{journalId:journal.id});
 const r=linked.scenario_other_sources_v1;
 const broken={...linked,scenario_other_sources_v1:{...r,records:{...r.records,D02:{...r.records.D01,doc_id:'D02'}}}};
 assert.equal(inspectOtherSourceLedger(linked,manifest).recorded,1);
 assert.equal(inspectOtherSourceLedger(broken,manifest).recorded,0);
});
test('D02: a no-entry record cannot simultaneously claim a journal',()=>{
 const {manifest,state}=otherBridgeIntegrityFixture();
 const linked=withOtherSourceRecord(state,manifest,'D04',{note:'To fikcyjny dowód bez dodatkowej operacji gospodarczej.'});
 assert.equal(inspectOtherSourceLedger(linked,manifest).recorded,1);
 const broken=JSON.parse(JSON.stringify(linked));
 broken.scenario_other_sources_v1.records.D04.journal_id='ORPHAN-ID';
 assert.equal(inspectOtherSourceLedger(broken,manifest).recorded,0);
});
test('S04: other sources cannot adopt journals marked as invoice, bank or correction bridges',()=>{
 const {manifest,state,journal}=otherBridgeIntegrityFixture();
 for(const field of ['scenario_invoice_ref','scenario_bank_ref','scenario_correction_ref']){
  const broken={...state,journals:[{...journal,[field]:{doc_id:'D11'}}]};
  assert.throws(()=>withOtherSourceRecord(broken,manifest,'D01',{journalId:journal.id}));
  assert.equal(inspectOtherSourceLedger(broken,manifest).rows[0].matching_journals.length,0);
 }
 assert.equal(inspectOtherSourceLedger(withOtherSourceRecord({...state,journals:[journal]},manifest,'D01',{journalId:journal.id}),manifest).recorded,1);
});
test('S05: asset source requires a unique issued purchase invoice and matching amount',()=>{
 const {manifest,state,journal,assetLines}=otherBridgeIntegrityFixture();
 const invoice=invoiceTotals({id:'ASSET-OTHER',kind:'purchase',status:'issued',number:'CW/A',date:'2026-01-01',
 lines:[{label:'Fikcyjny środek trwały',qty_milli:1000,unit_cents:10000,tax_code:'NP'}]});
 const j={...journal,source_type:'invoice',source_id:invoice.id,lines:assetLines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}))};
 const base={...state,invoices:[invoice],journals:[j]};
 const linked=withOtherSourceRecord(base,manifest,'D03',{journalId:j.id});
 assert.equal(inspectOtherSourceLedger(linked,manifest).recorded,1);
 for(const invoices of [[],[invoice,invoice],[{...invoice,status:'draft'}],[{...invoice,gross_cents:1}],[{...invoice,date:'2026-01-02'}]]){
  assert.throws(()=>withOtherSourceRecord({...base,invoices},manifest,'D03',{journalId:j.id}));
  assert.equal(inspectOtherSourceLedger({...linked,invoices},manifest).recorded,0);
 }
 assert.throws(()=>withOtherSourceRecord({...base,journals:[{...journal,source_type:'invoice',source_id:invoice.id}]},manifest,'D01',{journalId:journal.id}));
});


function completionInvoiceFixture(){
 const manifest={id:'core-v3-firma-demo-2026-01-v1',month:'2026-01',tax_model:'exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending',documents:Array.from({length:36},(_,n)=>({id:'D'+String(n+1).padStart(2,'0'),date:'2026-01-01',title:'Fikcyjny dowód '+(n+1),kind:n===5||n===27?'asset':n===10?'bank_in':n===12?'sale':'formal',amount_pln:n===10?25:n===5||n===27||n===12?100:0,fictional:true,source_verification:'training_only'}))};
 const asset=[{account:'010',debit_cents:10000,credit_cents:0},{account:'202',debit_cents:0,credit_cents:10000}],dep=[{account:'400',debit_cents:10000,credit_cents:0},{account:'070',debit_cents:0,credit_cents:10000}],advance=[{account:'130',debit_cents:2500,credit_cents:0},{account:'840',debit_cents:0,credit_cents:2500}],sale=[{account:'201',debit_cents:10000,credit_cents:0},{account:'700',debit_cents:0,credit_cents:10000},{account:'840',debit_cents:2500,credit_cents:0},{account:'201',debit_cents:0,credit_cents:2500}];
 const entries={D06:asset,D28:dep,D11:advance,D13:sale};
 manifest.journal_practice_v1={version:1,currency:'PLN',accounts:{'010':'Maszyna','070':'Umorzenie',400:'Koszt',202:'Dostawcy',130:'Bank',840:'Zaliczki',201:'Klienci',700:'Przychód'},entries:Object.fromEntries(manifest.documents.map(d=>[d.id,{lines:entries[d.id]||[],explanation:'Fikcyjny wzorzec do testu jednostkowego.'}]))};
 const inv=invoiceTotals({id:'CF-SALE',kind:'sale',status:'issued',number:'CW/CF',date:'2026-01-01',lines:[{label:'Usługa szkoleniowa',qty_milli:1000,unit_cents:10000,tax_code:'NP'}]});
 const purchase=invoiceTotals({...inv,id:'CF-ASSET',kind:'purchase',number:'CW/CF-A'});
 let state={...EMPTY(),invoices:[inv,{...inv,id:'CF-SALE2',number:'CW/CF2'},purchase],bank:[{id:'D11',date:'2026-01-01',amount_cents:2500,description:'Zaliczka fikcyjna'}]};
 for(const id of Object.keys(entries)){state=withScenarioAnswer(state,manifest,id,manifest.documents.find(d=>d.id===id).kind);state=withJournalAttempt(state,manifest,id,entries[id]);}
 const makeJournal=(id,ls,extra={})=>({id,date:'2026-01-01',status:'posted',source_type:'manual',source_id:'',lines:ls.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents})),...extra});
 state={...state,journals:[makeJournal('CF-ADV',advance,{source_type:'bank',source_id:'D11'})]};
 state=withScenarioInvoiceLink(state,manifest,'D13',inv.id);
 return {manifest,state,inv,purchase,asset,dep,makeJournal};
}
test('S02: changing an already posted Dxx invoice requires reversal',()=>{
 const {manifest,state}=completionInvoiceFixture(),posted=withScenarioInvoicePosting(state,manifest,'D13'),entry=posted.journals.at(-1);
 assert.throws(()=>withScenarioInvoiceLink(posted,manifest,'D13','CF-SALE2'),/storno/);
 const reversed={...posted,journals:[...posted.journals,{id:'CF-REV',date:entry.date,status:'posted',reversal_of:entry.id,lines:entry.lines.map(l=>({...l,debit:l.credit,credit:l.debit}))}]};
 assert.equal(withScenarioInvoiceLink(reversed,manifest,'D13','CF-SALE2').scenario_invoice_links_v1.links.D13,'CF-SALE2');
 assert.equal(withScenarioInvoiceLink(posted,manifest,'D13','CF-SALE').scenario_invoice_links_v1.links.D13,'CF-SALE');
});
test('S02/S04: conflicting source declarations cannot be transferred or verified',()=>{
 const {manifest,state,makeJournal,asset,inv}=completionInvoiceFixture(),posted=withScenarioInvoicePosting(state,manifest,'D13'),entry=posted.journals.at(-1);
 assert.equal(inspectScenarioInvoiceBridge(posted,manifest,'2026-01').passed,true);
 const wrong={...entry,scenario_invoice_ref:{doc_id:'D15'}};
 assert.equal(inspectScenarioInvoiceBridge({...posted,journals:[posted.journals[0],wrong]},manifest,'2026-01').passed,false);
 assert.equal(scenarioInvoiceModelLines(posted,manifest,inv,wrong),null);
 const extra=makeJournal('CF-OTHER',asset,{scenario_other_ref:{doc_id:'D13'}});
 assert.throws(()=>withScenarioInvoicePosting({...state,journals:[...state.journals,extra]},manifest,'D13'),/aktywny dekret/);
 assert.equal(inspectScenarioInvoiceBridge({...posted,journals:[...posted.journals,extra]},manifest,'2026-01').passed,false);
});
test('S03: D13 cannot consume an advance claimed by another bridge',()=>{
 const {manifest,state,asset,makeJournal}=completionInvoiceFixture(),posted=withScenarioInvoicePosting(state,manifest,'D13');
 assert.equal(inspectScenarioInvoiceBridge(posted,manifest,'2026-01').passed,true);
 for(const extra of [{scenario_bank_ref:{doc_id:'D17'}},{scenario_other_ref:{doc_id:'D11'}}])assert.throws(()=>withScenarioInvoicePosting({...state,journals:[{...state.journals[0],...extra}]},manifest,'D13'),/zaliczkę D11/);
 const conflict=makeJournal('CF-DUP-ADV',asset,{scenario_other_ref:{doc_id:'D11'}});
 assert.throws(()=>withScenarioInvoicePosting({...state,journals:[...state.journals,conflict]},manifest,'D13'),/zaliczkę D11/);
});
test('S06: conflicting CSV rows with the same new ID are not partially imported',()=>{
 const head='id;data;kwota;opis\n',a='NEW;2026-01-01;1,00;A\n',b='NEW;2026-01-01;2,00;B\n',c='OK;2026-01-02;3,00;C\n';
 for(const input of [a+a+b+c,b+a+c]){const r=parseBankCSV(head+input);assert.equal(r.rows.length,1);assert.equal(r.rows[0].id,'OK');assert.equal(r.skipped,0);assert.equal(r.errors.length,1);}
 assert.equal(parseBankCSV(head+a+a+c).skipped,1);
});
test('S05: D06 follows no-VAT model and D28 cannot adopt a purchase invoice',()=>{
 const {manifest,state,asset,dep,purchase,makeJournal}=completionInvoiceFixture(),j=makeJournal('CF-ACQ',asset,{source_type:'invoice',source_id:purchase.id}),good={...state,journals:[...state.journals,j]};
 assert.equal(inspectOtherSourceLedger(withOtherSourceRecord(good,manifest,'D06',{journalId:j.id}),manifest).rows.find(r=>r.doc_id==='D06').status,'recorded_journal');
 const vat=invoiceTotals({...purchase,lines:[{label:'Towar',qty_milli:1000,unit_cents:10000,tax_code:'23'}]});
 const changed=JSON.parse(JSON.stringify(manifest));changed.documents[5].amount_pln=123;changed.journal_practice_v1.entries.D06.lines=asset.map(l=>({...l,debit_cents:l.debit_cents?12300:0,credit_cents:l.credit_cents?12300:0}));
 let bad={...state,invoices:state.invoices.map(i=>i.id===purchase.id?vat:i),journals:[...state.journals,makeJournal('CF-VAT',changed.journal_practice_v1.entries.D06.lines,{source_type:'invoice',source_id:purchase.id})]};
 bad=withScenarioAnswer(bad,changed,'D06','asset');bad=withJournalAttempt(bad,changed,'D06',changed.journal_practice_v1.entries.D06.lines);
 assert.throws(()=>withOtherSourceRecord(bad,changed,'D06',{journalId:'CF-VAT'}));
 const dj=makeJournal('CF-DEP',dep,{source_type:'invoice',source_id:purchase.id});
 assert.throws(()=>withOtherSourceRecord({...state,journals:[...state.journals,dj]},manifest,'D28',{journalId:dj.id}));
});


// Same-month model dependencies with independent invented values.
function chainedSourcesFixture({depAmount=1000,lossAmount=2000,usageAmount=6000}={}){
 const entries={D04:[['300',9000],['202',-9000]],D06:[['010',12000],['202',-12000]],
 D07:[['310',9000],['300',-9000]],D27:[['401',usageAmount],['310',-usageAmount]],
 D28:[['400',depAmount],['070',-depAmount]],D29:[['400',lossAmount],['079',-lossAmount]]};
 const kinds={D04:'purchase',D06:'asset',D07:'warehouse',D27:'warehouse',D28:'asset',D29:'asset'};
 const amounts={D04:90,D06:120,D07:90,D27:usageAmount/100,D28:depAmount/100,D29:lossAmount/100};
 const manifest={id:SCENARIO_ID,month:'2026-01',tax_model:'exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending',
 documents:Array.from({length:36},(_,n)=>{const id='D'+String(n+1).padStart(2,'0');return {id,date:'2026-01-'+String(Math.min(n+1,31)).padStart(2,'0'),title:'Fikcyjny dowód '+id,kind:kinds[id]||'formal',amount_pln:amounts[id]||0,fictional:true,source_verification:'training_only'};})};
 const lines=id=>(entries[id]||[]).map(([account,value])=>({account,debit_cents:Math.max(0,value),credit_cents:Math.max(0,-value)}));
 manifest.journal_practice_v1={version:1,currency:'PLN',accounts:Object.fromEntries(['300','202','010','310','401','400','070','079'].map(k=>[k,'Konto '+k])),
 entries:Object.fromEntries(manifest.documents.map(d=>[d.id,{lines:lines(d.id),explanation:'Fikcyjny wzorzec do testu jednostkowego.'}]))};
 const inv=(id,docId,unit)=>invoiceTotals({id,number:'CW/'+id,kind:'purchase',status:'issued',date:manifest.documents.find(d=>d.id===docId).date,lines:[{label:'Fikcyjne źródło',qty_milli:1000,unit_cents:unit,tax_code:'NP'}]});
 const machine=inv('CH-MACHINE','D06',12000),materials=inv('CH-MATERIALS','D04',9000);
 let state={...EMPTY(),invoices:[machine,materials],journals:[]};
 for(const id of Object.keys(entries)){state=withScenarioAnswer(state,manifest,id,kinds[id]);state=withJournalAttempt(state,manifest,id,lines(id));}
 const acquisition={id:'CH-ACQUIRE',date:machine.date,status:'posted',source_type:'invoice',source_id:machine.id,lines:lines('D06').map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}))};
 const acquire=s=>withOtherSourceRecord({...s,journals:[...s.journals,acquisition]},manifest,'D06',{journalId:acquisition.id});
 const purchase=s=>withScenarioInvoicePosting(withScenarioInvoiceLink(s,manifest,'D04',materials.id),manifest,'D04');
 const record=(s,id)=>withOtherSourceRecord(s,manifest,id);
 const status=(s,id)=>inspectOtherSourceLedger(s,manifest).rows.find(r=>r.doc_id===id).status;
 const reverse=(s,id)=>({...s,journals:[...s.journals,{id:'REV-'+id,date:'2026-01-31',status:'posted',reversal_of:id,lines:[]}]});
 return {manifest,state,acquisition,acquire,purchase,record,status,reverse};
}
test('S05 D06: protected machine acquisition needs an issued invoice-backed journal',()=>{
 const {manifest,state,acquisition,acquire,status}=chainedSourcesFixture();
 assert.throws(()=>withOtherSourceRecord(state,manifest,'D06'),/faktury zakupu/);
 const manual={...acquisition,source_type:'manual',source_id:'D06'};
 assert.throws(()=>withOtherSourceRecord({...state,journals:[manual]},manifest,'D06',{journalId:manual.id}));
 assert.equal(status(acquire(state),'D06'),'recorded_journal');
});
test('S05 D28: depreciation requires a live acquisition and cannot exceed cost',()=>{
 const {state,acquisition,acquire,record,status,reverse}=chainedSourcesFixture();
 assert.throws(()=>record(state,'D28'),/D06/);
 const posted=record(acquire(state),'D28');
 assert.equal(status(posted,'D28'),'recorded_journal');
 assert.equal(status(reverse(posted,acquisition.id),'D28'),'needs_source');
 const excess=chainedSourcesFixture({depAmount:12100});
 assert.throws(()=>excess.record(excess.acquire(excess.state),'D28'),/wartości maszyny/);
});
test('S05 D29: impairment requires depreciation and cannot exceed carrying value',()=>{
 const {state,acquire,record,status,reverse}=chainedSourcesFixture();
 const acquired=acquire(state);
 assert.throws(()=>record(acquired,'D29'),/D28/);
 const depreciated=record(acquired,'D28'),impaired=record(depreciated,'D29');
 assert.equal(status(impaired,'D29'),'recorded_journal');
 assert.equal(status(reverse(impaired,depreciated.journals.at(-1).id),'D29'),'needs_source');
 const excess=chainedSourcesFixture({lossAmount:11100});
 assert.throws(()=>excess.record(excess.record(excess.acquire(excess.state),'D28'),'D29'),/wartości bilansowej/);
});
test('S08 D07: receipt needs the verified purchase D04 and loses proof after its reversal',()=>{
 const {state,purchase,record,status,reverse}=chainedSourcesFixture();
 assert.throws(()=>record(state,'D07'),/D04/);
 const purchased=purchase(state),received=record(purchased,'D07');
 assert.equal(status(received,'D07'),'recorded_journal');
 assert.equal(status(reverse(received,purchased.journals.at(-1).id),'D07'),'needs_source');
});
test('S08 D27: issue needs live receipt and cannot exceed received value',()=>{
 const {state,purchase,record,status,reverse}=chainedSourcesFixture();
 const purchased=purchase(state);
 assert.throws(()=>record(purchased,'D27'),/D07/);
 const received=record(purchased,'D07'),issued=record(received,'D27');
 assert.equal(status(issued,'D27'),'recorded_journal');
 assert.equal(status(reverse(issued,received.journals.at(-1).id),'D27'),'needs_source');
 const excess=chainedSourcesFixture({usageAmount:9100});
 assert.throws(()=>excess.record(excess.record(excess.purchase(excess.state),'D07'),'D27'),/przekroczyć/);
});

// Independent bank-source regressions with invented values.

function bankIntegrityFixture(){
 const manifest={id:SCENARIO_ID,month:'2026-01',documents:Array.from({length:36},(_,i)=>({id:'D'+String(i+1).padStart(2,'0'),date:'2026-01-01',title:'Fikcyjny dowód '+(i+1),kind:i===0?'bank_in':'formal',amount_pln:i===0?100:0,fictional:true,source_verification:'training_only'}))};
 const lines=[{account:'130',debit_cents:10000,credit_cents:0},{account:'240',debit_cents:0,credit_cents:10000}];
 manifest.journal_practice_v1={version:1,currency:'PLN',accounts:{130:'Bank',240:'Pożyczka',800:'Kapitał'},entries:Object.fromEntries(manifest.documents.map(d=>[d.id,{lines:d.id==='D01'?lines:[],explanation:'Wyłącznie fikcyjny dowód szkoleniowy.'}]))};
 const state={...EMPTY(),bank:[{id:'D01',date:'2026-01-01',amount_cents:10000,description:'Wpływ szkoleniowy'}],simulator_attempts_v1:{scenario_id:manifest.id,answers:{D01:'bank_in'}},simulator_journal_attempts_v1:{scenario_id:manifest.id,entries:{D01:{lines,tries:1}}}};
 return {manifest,state};
}

test('S06: a bank journal bearing another bridge claim cannot verify',()=>{
 const {manifest,state}=bankIntegrityFixture(),posted=withScenarioBankPosting(state,manifest,'D01'),j=posted.journals[0];
 assert.equal(inspectBankIntegrity(posted,manifest,'2026-01').passed,true);
 for(const field of ['scenario_invoice_ref','scenario_other_ref','scenario_correction_ref']){
  assert.equal(inspectBankIntegrity({...posted,journals:[{...j,[field]:{doc_id:'D01'}}]},manifest,'2026-01').passed,false);
 }
});
test('S04/S06: competing source claims block a new bank posting and invalidate proof',()=>{
 const {manifest,state}=bankIntegrityFixture(),posted=withScenarioBankPosting(state,manifest,'D01'),j=posted.journals[0];
 for(const manual of [{...j,id:'CONFLICT',source_type:'manual',source_id:'D01',scenario_bank_ref:null},
 {...j,id:'CONFLICT',source_type:'manual',source_id:'',scenario_bank_ref:null,scenario_other_ref:{doc_id:'D01'}}]){
  assert.throws(()=>withScenarioBankPosting({...state,journals:[manual]},manifest,'D01'),/aktywny dekret/);
  assert.equal(inspectBankIntegrity({...posted,journals:[j,manual]},manifest,'2026-01').passed,false);
 }
});
test('S06: nominal amounts outside the money range do not enter the bank journal',()=>{
 const {manifest,state}=bankIntegrityFixture(),bad=JSON.parse(JSON.stringify(manifest));
 bad.documents[0].amount_pln=10000000001;
 assert.equal(inspectBankIntegrity(withScenarioBankPosting(state,manifest,'D01'),bad,'2026-01').issues[0].code,'scenario_bank_amount_or_period_invalid');
 assert.throws(()=>withScenarioBankPosting({...state,bank:[{...state.bank[0],amount_cents:1000000000100}]},bad,'D01'),/CSV/);
});
test('S06: new postings carry bank provenance and reject a contradictory Dxx ID',()=>{
 const {manifest,state}=bankIntegrityFixture(),posted=withScenarioBankPosting(state,manifest,'D01'),j=posted.journals[0];
 assert.equal(j.scenario_bank_ref.doc_id,'D01');
 assert.equal(inspectBankIntegrity(posted,manifest,'2026-01').passed,true);
 assert.equal(inspectBankIntegrity({...posted,journals:[{...j,scenario_bank_ref:{doc_id:'D02'}}]},manifest,'2026-01').passed,false);
});
test('S21: malformed bank journal rows produce an audit error instead of crashing',()=>{
 const {manifest,state}=bankIntegrityFixture(),posted=withScenarioBankPosting(state,manifest,'D01'),j=posted.journals[0];
 for(const invalid of [null,5,{debit:1,credit:0}]){
  const result=inspectBankIntegrity({...posted,journals:[{...j,lines:[...j.lines,invalid]}]},manifest,'2026-01');
  assert.equal(result.passed,false);assert.equal(result.issues[0].code,'scenario_bank_ledger_130_mismatch');
 }
});


// Period close regression: invented training amounts, no customer data.
test('S21: duplicate journal ID even in another period invalidates the current ledger',()=>{
 const s=fullScenario(),original=s.journals[0];
 assert.equal(taxCloseTrainingAudit(s).checks.find(x=>x.key==='ledger').passed,true);
 s.journals.push({...original,date:'2026-10-10',status:'draft'});
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='ledger').passed,false);
 assert.ok(r.issues.some(x=>x.code==='period_journal_id_missing_or_duplicate'));
 assert.equal(r.training_result.profit_or_loss_cents,null);
});
test('S21: balanced but out-of-range and unsafe aggregate ledger values do not pass',()=>{
 const s=fullScenario(),lines=[{account:'400',debit:1000000000001,credit:0},{account:'202',debit:0,credit:1000000000001}];
 s.journals.push({id:'OUTSIDE-MONEY-RANGE',date:'2026-11-15',status:'posted',source_type:'manual',source_id:'',lines});
 assert.equal(taxCloseTrainingAudit(s).checks.find(x=>x.key==='ledger').passed,false);
 const large=fullScenario();
 large.journals.push({id:'UNSAFE-TOTAL',date:'2026-11-15',status:'posted',source_type:'manual',source_id:'',
  lines:Array.from({length:9008},()=>[{account:'400',debit:1000000000000,credit:0},{account:'202',debit:0,credit:1000000000000}]).flat()});
 assert.equal(taxCloseTrainingAudit(large).checks.find(x=>x.key==='ledger').passed,false);
});
test('S06: bank source ID reused in an earlier period blocks current reconciliation',()=>{
 const s=fullScenario();
 assert.equal(taxCloseTrainingAudit(s).checks.find(x=>x.key==='bank_sources').passed,true);
 s.bank.push({...s.bank[0],date:'2026-10-02'});
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='bank_sources').passed,false);
 assert.ok(r.issues.some(x=>x.code==='invalid_or_duplicate_bank_row'));
 assert.equal(r.training_result.bank_net_movement_cents,null);
});
test('S02: an issued purchase without an identified supplier fails source control',()=>{
 const s=fullScenario();
 assert.equal(taxCloseTrainingAudit(s).checks.find(x=>x.key==='source_identity').passed,true);
 s.invoices.find(i=>i.kind==='purchase').party='   ';
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='source_identity').passed,false);
 assert.ok(r.issues.some(x=>x.code==='source_purchase_supplier_missing'));
 assert.equal(r.figures.purchase_net_cents,null);
});
test('S21: annual source number collision suppresses otherwise balanced monthly figures',()=>{
 const s=fullScenario(),before=taxCloseTrainingAudit(s);
 assert.equal(before.training_result.profit_or_loss_cents,80000);
 assert.equal(before.figures.sale_net_cents,100000);
 const i=s.invoices.find(i=>i.kind==='sale');
 s.invoices.push({...i,id:'EARLIER-SOURCE',date:'2026-10-02'});
 const r=taxCloseTrainingAudit(s);
 assert.equal(r.checks.find(x=>x.key==='annual_source_identity').passed,false);
 assert.equal(r.training_result.profit_or_loss_cents,null);
 assert.equal(r.figures.sale_net_cents,null);
 assert.equal(r.figures.vat_difference_cents,null);
});


 // Independent synthetic source-integrity tests.
function correctionIntegrityFixture(){
 const manifest={id:SCENARIO_ID,month:'2026-01',documents:Array.from({length:36},(_,n)=>({id:'D'+String(n+1).padStart(2,'0'),date:n===1?'2026-01-02':'2026-01-01',title:'Fikcyjny dowód '+(n+1),kind:n===0?'sale':n===1?'correction':'formal',amount_pln:n===0?100:n===1?-20:0,fictional:true,source_verification:'training_only',...(n===1?{corrects_doc_id:'D01'}:{})}))};
 const lines=[{account:'700',debit_cents:2000,credit_cents:0},{account:'201',debit_cents:0,credit_cents:2000}];
 manifest.journal_practice_v1={version:1,currency:'PLN',accounts:{700:'Przychód',201:'Należności',130:'Bank'},entries:Object.fromEntries(manifest.documents.map(d=>[d.id,{lines:d.id==='D02'?lines:[],explanation:'Wyłącznie fikcyjny test jednostkowy.'}]))};
 const inv=invoiceTotals({id:'CI-INVOICE',kind:'sale',status:'issued',number:'CW/CI',date:'2026-01-01',lines:[{label:'Usługa',qty_milli:1000,unit_cents:10000,tax_code:'NP'}]});
 let state={...EMPTY(),invoices:[inv],journals:[{id:'CI-ORIGINAL',date:inv.date,source_type:'invoice',source_id:inv.id,status:'posted',lines:expectedInvoiceLines(inv)}]};
 state=withScenarioInvoiceLink(state,manifest,'D01',inv.id);
 state=withScenarioAnswer(state,manifest,'D02','correction');
 state=withJournalAttempt(state,manifest,'D02',lines);
 return {manifest,state};
}
test('S04: correction transfer refuses a competing claim from a different bridge',()=>{
 const {manifest,state}=correctionIntegrityFixture();
 assert.equal(inspectScenarioCorrectionBridge(withScenarioCorrectionJournal(state,manifest,'D02'),manifest,'2026-01').passed,true);
 const extra={id:'CI-CONFLICT',status:'posted',source_type:'bank',source_id:'D02',date:'2026-01-02',lines:[]};
 assert.throws(()=>withScenarioCorrectionJournal({...state,journals:[...state.journals,extra]},manifest,'D02'),/już zapis/);
});
test('S04: correction audit rejects foreign markers and independent claims',()=>{
 const {manifest,state}=correctionIntegrityFixture(),posted=withScenarioCorrectionJournal(state,manifest,'D02'),j=posted.journals.at(-1);
 assert.equal(inspectScenarioCorrectionBridge(posted,manifest,'2026-01').passed,true);
 for(const extra of [{...j,scenario_other_ref:{doc_id:'D03'}},{...j,scenario_bank_ref:{doc_id:'D02'}}])assert.equal(inspectScenarioCorrectionBridge({...posted,journals:[...posted.journals.slice(0,-1),extra]},manifest,'2026-01').passed,false);
 const conflict={...j,id:'CI-SECOND',source_type:'bank',scenario_correction_ref:null};
 assert.equal(inspectScenarioCorrectionBridge({...posted,journals:[...posted.journals,conflict]},manifest,'2026-01').passed,false);
});
test('S02: numeric strings or missing rows in invoice ledger cannot verify',()=>{
 const {manifest,state}=correctionIntegrityFixture(),j=state.journals[0];
 assert.equal(inspectScenarioInvoiceBridge(state,manifest,'2026-01').passed,true);
 for(const lines of [j.lines.map(l=>({...l,debit:String(l.debit)})),[...j.lines,null]])assert.equal(inspectScenarioInvoiceBridge({...state,journals:[{...j,lines}]},manifest,'2026-01').passed,false);
});
test('S04: correction audit does not coerce strings or throw on missing rows',()=>{
 const {manifest,state}=correctionIntegrityFixture(),posted=withScenarioCorrectionJournal(state,manifest,'D02'),j=posted.journals.at(-1);
 assert.equal(inspectScenarioCorrectionBridge(posted,manifest,'2026-01').passed,true);
 for(const lines of [j.lines.map(l=>({...l,credit:String(l.credit)})),[...j.lines,null]])assert.equal(inspectScenarioCorrectionBridge({...posted,journals:[...posted.journals.slice(0,-1),{...j,lines}]},manifest,'2026-01').passed,false);
});
test('S03: D13 advance cannot coexist with an untagged manual claim of D11',()=>{
 const {manifest,state,asset,makeJournal}=completionInvoiceFixture();
 assert.equal(inspectScenarioInvoiceBridge(withScenarioInvoicePosting(state,manifest,'D13'),manifest,'2026-01').passed,true);
 const conflict=makeJournal('CI-ADV-DUP',asset,{source_type:'manual',source_id:'D11'});
 assert.throws(()=>withScenarioInvoicePosting({...state,journals:[...state.journals,conflict]},manifest,'D13'),/zaliczkę D11/);
});


test('S02: untagged manual source claim prevents duplicate invoice posting and verification',()=>{
 const {manifest,state,asset,makeJournal}=completionInvoiceFixture();
 const posted=withScenarioInvoicePosting(state,manifest,'D13');
 assert.equal(inspectScenarioInvoiceBridge(posted,manifest,'2026-01').passed,true);
 const conflict=makeJournal('CF-MANUAL-INVOICE',asset,{source_id:'D13'});
 assert.throws(()=>withScenarioInvoicePosting({...state,journals:[...state.journals,conflict]},manifest,'D13'),/aktywny dekret/);
 assert.equal(inspectScenarioInvoiceBridge({...posted,journals:[...posted.journals,conflict]},manifest,'2026-01').passed,false);
});
test('S03: D13 cannot ignore the existing advance or misstate remaining receivable',()=>{
 const {manifest,state}=completionInvoiceFixture();
 assert.equal(inspectScenarioInvoiceBridge(withScenarioInvoicePosting(state,manifest,'D13'),manifest,'2026-01').passed,true);
 for(const offset of [0,1000]){
  const changed=JSON.parse(JSON.stringify(manifest));
  const lines=[{account:'201',debit_cents:10000+offset,credit_cents:0},{account:'700',debit_cents:0,credit_cents:10000+offset}];
  if(offset)lines.push({account:'840',debit_cents:2500,credit_cents:0},{account:'201',debit_cents:0,credit_cents:2500});
  changed.journal_practice_v1.entries.D13.lines=lines;
  const attempt=withJournalAttempt(state,changed,'D13',lines);
  assert.throws(()=>withScenarioInvoicePosting(attempt,changed,'D13'),/zaliczkę D11/);
 }
});
test('S04: other ledger rejects string amounts and null rows without crashing',()=>{
 const {manifest,state,journal}=otherBridgeIntegrityFixture();
 const linked=withOtherSourceRecord({...state,journals:[journal]},manifest,'D01',{journalId:journal.id});
 assert.equal(inspectOtherSourceLedger(linked,manifest).recorded,1);
 for(const lines of [journal.lines.map(l=>({...l,debit:String(l.debit)})),[...journal.lines,null]]){
  const broken={...linked,journals:[{...journal,lines}]};
  assert.equal(inspectOtherSourceLedger(broken,manifest).recorded,0);
  assert.equal(inspectOtherSourceLedger(broken,manifest).rows[0].matching_journals.length,0);
 }
});
test('S05: D06 cannot coexist with a conflicting claim in a different bridge',()=>{
 const {manifest,state,acquisition,acquire,status}=chainedSourcesFixture();
 const linked=acquire(state);
 assert.equal(status(linked,'D06'),'recorded_journal');
 const foreign={...acquisition,id:'CH-FOREIGN',source_type:'bank',source_id:'FOREIGN',scenario_bank_ref:{doc_id:'D06'}};
 assert.equal(status({...linked,journals:[...linked.journals,foreign]},'D06'),'needs_source');
 assert.throws(()=>withOtherSourceRecord({...state,journals:[acquisition,foreign]},manifest,'D06',{journalId:acquisition.id}));
});
test('S06: CSV export rejects amounts that the importer cannot represent',()=>{
 const {manifest}=completionInvoiceFixture();
 const changed=JSON.parse(JSON.stringify(manifest));
 changed.documents[10].amount_pln=10000000000;
 const ok=parseBankCSV(scenarioBankCSV(changed));
 assert.equal(ok.errors.length,0);
 assert.equal(ok.rows[0].amount_cents,1000000000000);
 changed.documents[10].amount_pln++;
 assert.throws(()=>scenarioBankCSV(changed),/Nieprawidłowa kwota/);
});


test('S02: a stale invoice copy cannot replace the current stored source in model lines',()=>{
 const {manifest,state,inv}=completionInvoiceFixture();
 assert.ok(scenarioInvoiceModelLines(state,manifest,inv));
 const broken={...state,invoices:state.invoices.map(i=>i.id===inv.id?{...i,status:'draft'}:i)};
 assert.equal(scenarioInvoiceModelLines(broken,manifest,inv),null);
});
test('S03: final invoice cannot shift part of revenue to another account',()=>{
 const {manifest,state}=completionInvoiceFixture();
 assert.ok(withScenarioInvoicePosting(state,manifest,'D13'));
 const changed=JSON.parse(JSON.stringify(manifest));
 const lines=changed.journal_practice_v1.entries.D13.lines;
 lines[1].credit_cents=9000;
 lines.push({account:'202',debit_cents:0,credit_cents:1000});
 const attempt=withJournalAttempt(state,changed,'D13',lines);
 assert.throws(()=>withScenarioInvoicePosting(attempt,changed,'D13'),/zaliczkę D11/);
});
test('S04: the candidate list hides journals blocked by a competing source claim',()=>{
 const {manifest,state,journal}=otherBridgeIntegrityFixture();
 assert.equal(inspectOtherSourceLedger({...state,journals:[journal]},manifest).rows[0].matching_journals.length,1);
 const conflict={...journal,id:'OTHER-CLAIM',source_type:'bank',source_id:'D01'};
 assert.equal(inspectOtherSourceLedger({...state,journals:[journal,conflict]},manifest).rows[0].matching_journals.length,0);
});
test('S05: acquisition rejects another live journal claiming the same invoice ID',()=>{
 const {manifest,state,acquisition,acquire,status}=chainedSourcesFixture();
 const linked=acquire(state);
 assert.equal(status(linked,'D06'),'recorded_journal');
 const conflict={...acquisition,id:'ASSET-CLAIM',source_type:'manual'};
 assert.equal(status({...linked,journals:[...linked.journals,conflict]},'D06'),'needs_source');
 assert.throws(()=>withOtherSourceRecord({...state,journals:[acquisition,conflict]},manifest,'D06',{journalId:acquisition.id}));
});
test('S06: CSV import fails explicitly on a corrupt existing bank identifier',()=>{
 const {manifest}=bankIntegrityFixture();
 assert.equal(parseBankCSV(scenarioBankCSV(manifest),[]).rows.length,1);
 for(const bad of [null,{}, {id:''}])assert.throws(()=>parseBankCSV(scenarioBankCSV(manifest),[bad]),/uszkodzony identyfikator/);
});


test('S02: a foreign journal using the actual invoice ID blocks transfer, relinking and audit',()=>{
 const {manifest,state,inv,asset,makeJournal}=completionInvoiceFixture();
 const posted=withScenarioInvoicePosting(state,manifest,'D13');
 const foreign=makeJournal('FOREIGN-INVOICE-ID',asset,{source_type:'manual',source_id:inv.id});
 assert.equal(inspectScenarioInvoiceBridge(posted,manifest,'2026-01').passed,true);
 assert.throws(()=>withScenarioInvoicePosting({...state,journals:[...state.journals,foreign]},manifest,'D13'),/aktywny dekret/);
 assert.throws(()=>withScenarioInvoiceLink({...state,journals:[...state.journals,foreign]},manifest,'D13','CF-SALE2'),/storno/);
 assert.equal(inspectScenarioInvoiceBridge({...posted,journals:[...posted.journals,foreign]},manifest,'2026-01').passed,false);
});
test('S03: D11 must debit the bank account for the actual advance',()=>{
 const {manifest,state}=completionInvoiceFixture();
 assert.ok(withScenarioInvoicePosting(state,manifest,'D13'));
 const bad=JSON.parse(JSON.stringify(manifest));
 bad.journal_practice_v1.entries.D11.lines[0].account='201';
 const changed={...state,journals:state.journals.map(j=>({...j,lines:j.lines.map(l=>l.account==='130'?{...l,account:'201'}:l)}))};
 assert.throws(()=>withScenarioInvoicePosting(changed,bad,'D13'),/zaliczkę D11/);
});
test('S04: successive active reductions cannot exceed the original invoice',()=>{
 const {manifest,state}=correctionIntegrityFixture();
 const changed=JSON.parse(JSON.stringify(manifest));
 Object.assign(changed.documents[2],{kind:'correction',amount_pln:-90,date:'2026-01-03',corrects_doc_id:'D01'});
 const lines=[{account:'700',debit_cents:9000,credit_cents:0},{account:'201',debit_cents:0,credit_cents:9000}];
 changed.journal_practice_v1.entries.D03.lines=lines;
 let attempt=withScenarioAnswer(state,changed,'D03','correction');
 attempt=withJournalAttempt(attempt,changed,'D03',lines);
 const first=withScenarioCorrectionJournal(attempt,changed,'D02');
 assert.throws(()=>withScenarioCorrectionJournal(first,changed,'D03'),/correction_exceeds_original_invoice/);
 const entry=first.journals.at(-1);
 const reversed={...first,journals:[...first.journals,{id:'REV-CUMULATIVE',status:'posted',date:'2026-01-03',reversal_of:entry.id,lines:entry.lines.map(l=>({...l,debit:l.credit,credit:l.debit}))}]};
 assert.ok(withScenarioCorrectionJournal(reversed,changed,'D03'));
});
test('S05: D06 must capitalize the full purchase amount on account 010 and credit 202',()=>{
 const {manifest,state,asset,purchase,makeJournal}=completionInvoiceFixture();
 const j=makeJournal('ASSET-GOOD',asset,{source_type:'invoice',source_id:purchase.id});
 assert.equal(inspectOtherSourceLedger(withOtherSourceRecord({...state,journals:[...state.journals,j]},manifest,'D06',{journalId:j.id}),manifest).rows.find(r=>r.doc_id==='D06').status,'recorded_journal');
 const bad=JSON.parse(JSON.stringify(manifest));
 const lines=[{account:'400',debit_cents:10000,credit_cents:0},{account:'202',debit_cents:0,credit_cents:10000}];
 bad.journal_practice_v1.entries.D06.lines=lines;
 const changed=withJournalAttempt(state,bad,'D06',lines);
 const wrong=makeJournal('ASSET-EXPENSE',lines,{source_type:'invoice',source_id:purchase.id});
 assert.throws(()=>withOtherSourceRecord({...changed,journals:[...changed.journals,wrong]},bad,'D06',{journalId:wrong.id}));
});
test('S06: a malformed duplicate CSV row cannot leave a valid-looking partial import',()=>{
 const head='id;data;kwota;opis\n',valid='DUP;2026-01-01;10,00;A\n',bad='DUP;2026-02-30;10,00;A\n',ok='OK;2026-01-02;5,00;B\n';
 for(const input of [valid+bad+ok,bad+valid+ok]){
  const r=parseBankCSV(head+input);
  assert.equal(r.rows.length,1);assert.equal(r.rows[0].id,'OK');assert.ok(r.errors.length>=1);
 }
 assert.equal(parseBankCSV(head+valid+ok).rows.length,2);
});

test('S02: D04 independently requires materials clearing rather than service expense',()=>{
 const {manifest,state,purchase}=chainedSourcesFixture();
 assert.ok(purchase(state));
 const bad=JSON.parse(JSON.stringify(manifest));
 const lines=bad.journal_practice_v1.entries.D04.lines;
 lines[0].account='400';
 const changed=withJournalAttempt(state,bad,'D04',lines);
 assert.throws(()=>withScenarioInvoicePosting(withScenarioInvoiceLink(changed,bad,'D04','CH-MATERIALS'),bad,'D04'),/D04/);
});
test('S03: D13 cannot contain unrelated balanced expense and payable entries',()=>{
 const {manifest,state}=completionInvoiceFixture();
 assert.ok(withScenarioInvoicePosting(state,manifest,'D13'));
 const bad=JSON.parse(JSON.stringify(manifest));
 const lines=bad.journal_practice_v1.entries.D13.lines;
 lines.push({account:'400',debit_cents:100,credit_cents:0},{account:'202',debit_cents:0,credit_cents:100});
 const changed=withJournalAttempt(state,bad,'D13',lines);
 assert.throws(()=>withScenarioInvoicePosting(changed,bad,'D13'),/zaliczkę D11/);
});
test('S04: correction lookup does not crash on an unrelated missing invoice row',()=>{
 const {manifest,state}=correctionIntegrityFixture();
 const posted=withScenarioCorrectionJournal({...state,invoices:[null,...state.invoices]},manifest,'D02');
 assert.equal(inspectScenarioCorrectionBridge(posted,manifest,'2026-01').passed,true);
});
test('S05: D28 depreciation must agree with the document amount as well as acquisition value',()=>{
 const {manifest,state,acquire,record,status}=chainedSourcesFixture();
 assert.equal(status(record(acquire(state),'D28'),'D28'),'recorded_journal');
 const bad=JSON.parse(JSON.stringify(manifest));
 bad.documents.find(d=>d.id==='D28').amount_pln=11;
 assert.throws(()=>withOtherSourceRecord(acquire(state),bad,'D28'),/D28/);
});
test('S06: wrong column count cannot conceal a duplicate bank identifier',()=>{
 const header='id;data;kwota;opis\n',valid='X;2026-01-01;10,00;A\n',bad='X;2026-01-01;10,00;A;EXTRA\n',ok='Y;2026-01-02;5,00;B\n';
 for(const rows of [valid+bad+ok,bad+valid+ok]){
  const result=parseBankCSV(header+rows);
  assert.equal(result.rows.length,1);assert.equal(result.rows[0].id,'Y');
 }
 assert.equal(parseBankCSV(header+valid+ok).rows.length,2);
});


test('S02: D04 rejects offsetting turnover on the clearing and supplier accounts',()=>{
 const {manifest,state,purchase}=chainedSourcesFixture();
 assert.ok(purchase(state));
 const bad=JSON.parse(JSON.stringify(manifest)),lines=bad.journal_practice_v1.entries.D04.lines;
 lines[0].debit_cents+=100;lines[1].credit_cents+=100;
 lines.push({account:'300',debit_cents:0,credit_cents:100},{account:'202',debit_cents:100,credit_cents:0});
 const attempt=withJournalAttempt(state,bad,'D04',lines);
 assert.throws(()=>withScenarioInvoicePosting(withScenarioInvoiceLink(attempt,bad,'D04','CH-MATERIALS'),bad,'D04'),/D04/);
});
test('S03: D11 cannot contain unrelated balanced turnover even with correct bank and advance amounts',()=>{
 const {manifest,state}=completionInvoiceFixture();
 assert.ok(withScenarioInvoicePosting(state,manifest,'D13'));
 const bad=JSON.parse(JSON.stringify(manifest)),lines=bad.journal_practice_v1.entries.D11.lines;
 lines.push({account:'400',debit_cents:100,credit_cents:0},{account:'202',debit_cents:0,credit_cents:100});
 const changed={...state,journals:state.journals.map(j=>j.source_id==='D11'?{...j,lines:lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}))}:j)};
 assert.throws(()=>withScenarioInvoicePosting(changed,bad,'D13'),/zaliczkę D11/);
});
test('S04: a reducing correction cannot increase the receivable on an offsetting line',()=>{
 const {manifest,state}=correctionIntegrityFixture();
 assert.ok(withScenarioCorrectionJournal(state,manifest,'D02'));
 const bad=JSON.parse(JSON.stringify(manifest)),lines=bad.journal_practice_v1.entries.D02.lines;
 lines[0].debit_cents+=100;lines[1].credit_cents+=100;
 lines.push({account:'201',debit_cents:100,credit_cents:0},{account:'700',debit_cents:0,credit_cents:100});
 const changed=withJournalAttempt(state,bad,'D02',lines);
 assert.throws(()=>withScenarioCorrectionJournal(changed,bad,'D02'),/correction_model_settlement_amount_mismatch/);
});
test('S05: D29 impairment cannot differ from the source document amount',()=>{
 const {manifest,state,acquire,record,status}=chainedSourcesFixture();
 const ready=record(acquire(state),'D28');
 assert.equal(status(record(ready,'D29'),'D29'),'recorded_journal');
 const bad=JSON.parse(JSON.stringify(manifest));bad.documents.find(d=>d.id==='D29').amount_pln=21;
 assert.throws(()=>withOtherSourceRecord(ready,bad,'D29'),/D29/);
});
test('S06: noncanonical existing bank identifiers cannot bypass duplicate detection',()=>{
 const csv='id;data;kwota;opis\nX;2026-01-01;10,00;A\n';
 const existing=parseBankCSV(csv).rows;
 assert.equal(parseBankCSV(csv,existing).skipped,1);
 for(const id of [' X','X ','X!','X\n'])assert.throws(()=>parseBankCSV(csv,[{...existing[0],id}]),/uszkodzony identyfikator/);
});


test('S02: a direct active Dxx claim prevents relinking its invoice',()=>{
 const {manifest,state,asset,makeJournal}=completionInvoiceFixture();
 assert.equal(withScenarioInvoiceLink(state,manifest,'D13','CF-SALE2').scenario_invoice_links_v1.links.D13,'CF-SALE2');
 const conflict=makeJournal('CF-DIRECT',asset,{source_id:'D13'});
 assert.throws(()=>withScenarioInvoiceLink({...state,journals:[...state.journals,conflict]},manifest,'D13','CF-SALE2'),/storno/);
});
test('S03: D13 rejects offsetting revenue and advance turnover',()=>{
 const {manifest,state}=completionInvoiceFixture();
 assert.ok(withScenarioInvoicePosting(state,manifest,'D13'));
 for(const account of ['700','840']){
  const bad=JSON.parse(JSON.stringify(manifest)),lines=bad.journal_practice_v1.entries.D13.lines;
  lines.push({account,debit_cents:100,credit_cents:0},{account,debit_cents:0,credit_cents:100});
  const attempt=withJournalAttempt(state,bad,'D13',lines);
  assert.throws(()=>withScenarioInvoicePosting(attempt,bad,'D13'),/zaliczkę D11/);
 }
});
test('S04: a damaged journal list blocks correction transfer and audit without crashing',()=>{
 const {manifest,state}=correctionIntegrityFixture();
 const good=withScenarioCorrectionJournal(state,manifest,'D02');
 assert.equal(inspectScenarioCorrectionBridge(good,manifest,'2026-01').passed,true);
 const broken={...state,journals:[...state.journals,null]};
 assert.throws(()=>withScenarioCorrectionJournal(broken,manifest,'D02'),/correction_journal_list_invalid/);
 const audit=inspectScenarioCorrectionBridge({...good,journals:[...good.journals,null]},manifest,'2026-01');
 assert.equal(audit.passed,false);
 assert.equal(audit.issues[0].code,'correction_journal_list_invalid');
});
test('S05: D28 cannot contain offsetting turnover on accumulated depreciation',()=>{
 const {manifest,state,acquire,record,status}=chainedSourcesFixture(),ready=acquire(state);
 assert.equal(status(record(ready,'D28'),'D28'),'recorded_journal');
 const bad=JSON.parse(JSON.stringify(manifest)),lines=bad.journal_practice_v1.entries.D28.lines;
 lines.push({account:'070',debit_cents:100,credit_cents:0},{account:'070',debit_cents:0,credit_cents:100});
 const attempt=withJournalAttempt(ready,bad,'D28',lines);
 assert.throws(()=>withOtherSourceRecord(attempt,bad,'D28'),/D28/);
});
test('S06: invalid dates and amounts in saved bank rows block CSV import',()=>{
 const csv='id;data;kwota;opis\nX;2026-01-01;10,00;A\n',existing=parseBankCSV(csv).rows;
 assert.equal(parseBankCSV(csv,existing).skipped,1);
 for(const bad of [{date:'2026-02-30'},{amount_cents:'1000'},{amount_cents:0},{amount_cents:1000000000001}])
  assert.throws(()=>parseBankCSV(csv,[{...existing[0],id:'OTHER',...bad}]),/nieprawidłową datę lub kwotę/);
});


test('S02: malformed journal collections block invoice linking, transfer and audit explicitly',()=>{
 const {manifest,state}=completionInvoiceFixture(),posted=withScenarioInvoicePosting(state,manifest,'D13');
 assert.equal(inspectScenarioInvoiceBridge(posted,manifest,'2026-01').passed,true);
 const broken={...state,journals:[...state.journals,null]};
 assert.throws(()=>withScenarioInvoiceLink(broken,manifest,'D13','CF-SALE2'),/kompletne/);
 assert.throws(()=>withScenarioInvoicePosting(broken,manifest,'D13'),/chronionego modelu/);
 const audit=inspectScenarioInvoiceBridge({...posted,journals:[...posted.journals,null]},manifest,'2026-01');
 assert.equal(audit.passed,false);assert.equal(audit.issues[0].code,'scenario_invoice_journal_list_invalid');
});
test('S03: D13 rejects artificial receivable turnover beyond gross and advance',()=>{
 const {manifest,state}=completionInvoiceFixture();assert.ok(withScenarioInvoicePosting(state,manifest,'D13'));
 const bad=JSON.parse(JSON.stringify(manifest)),lines=bad.journal_practice_v1.entries.D13.lines;
 lines.push({account:'201',debit_cents:100,credit_cents:0},{account:'201',debit_cents:0,credit_cents:100});
 const attempt=withJournalAttempt(state,bad,'D13',lines);
 assert.throws(()=>withScenarioInvoicePosting(attempt,bad,'D13'),/zaliczkę D11/);
});
test('S04: malformed journal collections block other-source records and candidate list',()=>{
 const {manifest,state,journal}=otherBridgeIntegrityFixture();
 const ready={...state,journals:[journal]};
 assert.equal(inspectOtherSourceLedger(ready,manifest).rows[0].matching_journals.length,1);
 const bad={...ready,journals:[journal,null]};
 const audit=inspectOtherSourceLedger(bad,manifest);
 assert.equal(audit.recorded,0);assert.equal(audit.rows[0].matching_journals.length,0);
 assert.throws(()=>withOtherSourceRecord(bad,manifest,'D01',{journalId:journal.id}),/Uszkodzony dziennik/);
});
test('S05: D29 rejects offsetting impairment turnover on account 079',()=>{
 const {manifest,state,acquire,record,status}=chainedSourcesFixture(),ready=record(acquire(state),'D28');
 assert.equal(status(record(ready,'D29'),'D29'),'recorded_journal');
 const bad=JSON.parse(JSON.stringify(manifest)),lines=bad.journal_practice_v1.entries.D29.lines;
 lines.push({account:'079',debit_cents:100,credit_cents:0},{account:'079',debit_cents:0,credit_cents:100});
 const attempt=withJournalAttempt(ready,bad,'D29',lines);
 assert.throws(()=>withOtherSourceRecord(attempt,bad,'D29'),/D29/);
});
test('S06: saved bank descriptions must be valid before CSV import',()=>{
 const csv='id;data;kwota;opis\nX;2026-01-01;10,00;A\n',existing=parseBankCSV(csv).rows;
 assert.equal(parseBankCSV(csv,existing).skipped,1);
 for(const description of [null,42,' A','A ','A'.repeat(301)])
  assert.throws(()=>parseBankCSV(csv,[{...existing[0],id:'OTHER',description}]),/nieprawidłowy opis/);
});


test('S02: model invoice lookup cannot certify a damaged journal collection',()=>{
 const {manifest,state,purchase}=chainedSourcesFixture(),ready=purchase(state),inv=ready.invoices.find(i=>i.id==='CH-MATERIALS');
 assert.ok(scenarioInvoiceModelLines(ready,manifest,inv));
 assert.equal(scenarioInvoiceModelLines({...ready,journals:[...ready.journals,null]},manifest,inv),null);
});
test('S03: D13 without an advance still requires exact receivable turnover',()=>{
 const {manifest,state}=completionInvoiceFixture(),bad=JSON.parse(JSON.stringify(manifest));
 Object.assign(bad.documents.find(d=>d.id==='D11'),{kind:'formal',amount_pln:0});
 bad.journal_practice_v1.entries.D11.lines=[];
 const lines=[{account:'201',debit_cents:10000,credit_cents:0},{account:'700',debit_cents:0,credit_cents:10000}];
 bad.journal_practice_v1.entries.D13.lines=lines;
 const clean={...state,journals:[],bank:[]};
 assert.ok(withScenarioInvoicePosting(withJournalAttempt(clean,bad,'D13',lines),bad,'D13'));
 lines.push({account:'201',debit_cents:100,credit_cents:0},{account:'201',debit_cents:0,credit_cents:100});
 assert.throws(()=>withScenarioInvoicePosting(withJournalAttempt(clean,bad,'D13',lines),bad,'D13'),/zaliczkę D11/);
});
test('S04: a manual journal claiming a real invoice or bank ID cannot be adopted for an unrelated source',()=>{
 const {manifest,state,journal}=otherBridgeIntegrityFixture();
 assert.equal(inspectOtherSourceLedger({...state,journals:[journal]},manifest).rows[0].matching_journals.length,1);
 for(const key of ['invoices','bank']){
  const bad={...state,[key]:[{id:'REAL-SOURCE'}],journals:[{...journal,source_id:'REAL-SOURCE'}]};
  assert.equal(inspectOtherSourceLedger(bad,manifest).rows[0].matching_journals.length,0);
  assert.throws(()=>withOtherSourceRecord(bad,manifest,'D01',{journalId:journal.id}));
 }
});
test('S05: D06 rejects extra turnover while retaining valid machine acquisition',()=>{
 const {manifest,state,acquisition,acquire,status}=chainedSourcesFixture();
 assert.equal(status(acquire(state),'D06'),'recorded_journal');
 const bad=JSON.parse(JSON.stringify(manifest)),lines=bad.journal_practice_v1.entries.D06.lines;
 lines.push({account:'010',debit_cents:100,credit_cents:0},{account:'010',debit_cents:0,credit_cents:100});
 const changed=withJournalAttempt(state,bad,'D06',lines),j={...acquisition,lines:lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}))};
 assert.throws(()=>withOtherSourceRecord({...changed,journals:[j]},bad,'D06',{journalId:j.id}));
});
test('S06: CSV import and scenario export reject invalid control characters but preserve ordinary descriptions',()=>{
 const csv='id;data;kwota;opis\nX;2026-01-01;10,00;A\n',existing=parseBankCSV(csv).rows;
 assert.equal(parseBankCSV(csv,existing).skipped,1);
 const {manifest}=completionInvoiceFixture();
 assert.equal(parseBankCSV(scenarioBankCSV(manifest)).errors.length,0);
 for(const ch of ['\u0000','\u000b','\u007f']){
  assert.equal(parseBankCSV(csv.replace('00;A','00;A'+ch)).rows.length,0);
  assert.throws(()=>parseBankCSV(csv,[{...existing[0],description:'A'+ch}]),/nieprawidłowy opis/);
  const bad=JSON.parse(JSON.stringify(manifest));bad.documents.find(d=>d.id==='D11').title='Fikcyjny'+ch+' przelew';
  assert.throws(()=>scenarioBankCSV(bad),/Nieprawidłowy opis/);
 }
});

import {assetLinkedToProtectedMonth,planDepreciation as protectedGuardDepreciation,planDisposal as protectedGuardDisposal} from '../src/accounting/assets-core.js';
import {selectOwnedWorkspace,workspacePracticeHref} from '../src/accounting/lab-navigation.js';
import {protectedAssetEvidence,auditIntegratedMonth} from '../src/accounting/simulator-core.js';
test('Protected machine card shares the source records, preserves history and blocks ordinary depreciation',()=>{
 const {manifest,state,acquisition,record,reverse}=chainedSourcesFixture();
 const card={id:'CH-CARD',invoice_id:acquisition.source_id,status:'active'};
 const tagged={...acquisition,asset_id:card.id,asset_action:'acquire'};
 const acquired=withOtherSourceRecord({...state,assets:[card],journals:[tagged]},manifest,'D06',{journalId:tagged.id});
 assert.equal(assetLinkedToProtectedMonth(card,acquired),true);
 let p=inspectScenarioAssetCard(acquired,manifest,card);
 assert.equal(p.valid,true);assert.equal(p.complete,false);assert.equal(p.cost,12000);assert.equal(p.carrying,12000);
 const depreciated=record(acquired,'D28'),impaired=record(depreciated,'D29');
 p=inspectScenarioAssetCard(impaired,manifest,card);
 assert.equal(p.complete,true);assert.equal(p.accumulated,1000);assert.equal(p.impairment,2000);assert.equal(p.carrying,9000);
 const reloaded=JSON.parse(JSON.stringify(impaired));
 assert.deepEqual(inspectScenarioAssetCard(reloaded,manifest,card),p);
 assert.throws(()=>protectedGuardDepreciation(reloaded,card.id,'OTHER-DEP'),/D01–D36/);
 assert.throws(()=>protectedGuardDisposal(reloaded,card.id,'2026-01-31','OTHER-DISPOSE'),/D01–D36/);
 assert.equal(inspectScenarioAssetCard(reverse(impaired,tagged.id),manifest,card).valid,false);
 assert.equal(inspectScenarioAssetCard(reverse(impaired,depreciated.journals.at(-1).id),manifest,card).complete,false);
 const conflict={...impaired,journals:[...impaired.journals,{id:'EXTRA',status:'posted',asset_id:card.id,asset_action:'depreciation',lines:[]}]};
 assert.equal(inspectScenarioAssetCard(conflict,manifest,card).valid,false);
});
test('Accounting workspace deep links cannot silently select a different company',()=>{
 const list=[{id:'first'},{id:'chosen'}];
 assert.equal(selectOwnedWorkspace(list,'chosen'),'chosen');
 assert.equal(selectOwnedWorkspace(list,'missing'),null);
 assert.equal(selectOwnedWorkspace(list,undefined),'first');
 assert.equal(selectOwnedWorkspace([],undefined),null);
 assert.equal(selectOwnedWorkspace(list,['chosen']),null);
});

test('Protected machine chain is independently verified by the month audit',()=>{
 const {manifest,state,acquisition,record,reverse}=chainedSourcesFixture();
 const card={id:'CH-CARD',invoice_id:acquisition.source_id,status:'active'};
 const tagged={...acquisition,asset_id:card.id,asset_action:'acquire'};
 const acquired=withOtherSourceRecord({...state,assets:[card],journals:[tagged]},manifest,'D06',{journalId:tagged.id});
 const done=record(record(acquired,'D28'),'D29');
 assert.equal(protectedAssetEvidence(manifest,done,'D29').carrying_cents,9000);
 assert.equal(auditIntegratedMonth(manifest,done).records.find(r=>r.doc_id==='D29').passed,true);
 const bads=[
  x=>x.invoices=x.invoices.filter(i=>i.id!==card.invoice_id),
  x=>x.assets=[],
  x=>x.journals.find(j=>j.id===tagged.id).source_type='manual',
  x=>x.journals.push({id:'EXTRA',status:'posted',asset_id:card.id,asset_action:'depreciation',lines:[]}),
  x=>x.scenario_other_sources_v1.records.D29.journal_id=x.scenario_other_sources_v1.records.D28.journal_id
 ];
 for(const mutate of bads){
  const x=structuredClone(done);mutate(x);
  assert.equal(protectedAssetEvidence(manifest,x,'D29'),null);
  assert.equal(auditIntegratedMonth(manifest,x).records.find(r=>r.doc_id==='D29').passed,false);
 }
 const reversed=reverse(done,done.scenario_other_sources_v1.records.D28.journal_id);
 assert.equal(protectedAssetEvidence(manifest,reversed,'D29'),null);
 const legacy=structuredClone(done);delete legacy.journals[0].asset_id;delete legacy.journals[0].asset_action;
 assert.equal(protectedAssetEvidence(manifest,legacy,'D29').carrying_cents,9000);
});


import {inspectScenarioWarehouse,withScenarioWarehouseQuantities,inspectScenarioPayroll} from '../src/accounting/scenario-other-ledger.js';
test('S08: quantities in the protected month follow active PZ/RW without another journal',()=>{
 const {manifest,state,purchase,record,reverse}=chainedSourcesFixture();
 const received=record(purchase(state),'D07');
 assert.throws(()=>withScenarioWarehouseQuantities(received,manifest,9,6),/D27/);
 const saved=withScenarioWarehouseQuantities(received,manifest,9);
 const issued=record(saved,'D27');
 assert.equal(inspectScenarioWarehouse(issued,manifest).complete,false);
 assert.throws(()=>withScenarioWarehouseQuantities(issued,manifest,9,10));
 assert.throws(()=>withScenarioWarehouseQuantities(issued,manifest,9,5));
 const done=withScenarioWarehouseQuantities(issued,manifest,9,6);
 const view=inspectScenarioWarehouse(JSON.parse(JSON.stringify(done)),manifest);
 assert.equal(view.complete,true);assert.equal(view.balance_units,3);
 assert.equal(view.balance_cents,3000);assert.equal(view.unit_cost_cents,1000);
 assert.deepEqual(done.journals,issued.journals);
 assert.equal(inspectScenarioWarehouse(reverse(done,view.receipt_journal_id),manifest).complete,false);
 assert.equal(inspectScenarioWarehouse(reverse(done,view.issue_journal_id),manifest).complete,false);
});
test('S09: D24-D26 use the same protected source records and actual bank posting function',()=>{
 const {manifest,state,purchase,record,reverse}=chainedSourcesFixture();
 for(const [id,kind,amount,lines] of [
  ['D24','payroll',70,[['404',7000],['231',-7000]]],
  ['D25','bank_out',55,[['231',5500],['130',-5500]]],
  ['D26','bank_out',15,[['231',1500],['130',-1500]]]
 ]){
  const doc=manifest.documents.find(d=>d.id===id);doc.kind=kind;doc.amount_pln=amount;
  manifest.journal_practice_v1.entries[id].lines=lines.map(([account,value])=>({account,debit_cents:Math.max(0,value),credit_cents:Math.max(0,-value)}));
 }
 for(const account of ['404','231','130'])manifest.journal_practice_v1.accounts[account]='Konto '+account;
 let next=purchase(state);
 for(const id of ['D24','D25','D26']){
  const doc=manifest.documents.find(d=>d.id===id);
  next=withScenarioAnswer(next,manifest,id,doc.kind);
  next=withJournalAttempt(next,manifest,id,manifest.journal_practice_v1.entries[id].lines);
 }
 next=record(next,'D24');
 assert.equal(inspectScenarioPayroll(next,manifest).balance_cents,7000);
 next={...next,bank:parseBankCSV(scenarioBankCSV(manifest)).rows};
 for(const id of ['D25','D26'])next=withScenarioBankPosting(next,manifest,id);
 const done=JSON.parse(JSON.stringify(next)),pay=inspectScenarioPayroll(done,manifest);
 assert.equal(pay.complete,true);assert.equal(pay.gross_cents,7000);
 assert.equal(pay.net_paid_cents,5500);assert.equal(pay.deductions_paid_cents,1500);assert.equal(pay.balance_cents,0);
 assert.equal(pay.accrual_date,manifest.documents.find(d=>d.id==='D24').date);
 assert.equal(pay.net_date,manifest.documents.find(d=>d.id==='D25').date);
 assert.equal(pay.deductions_date,manifest.documents.find(d=>d.id==='D26').date);
 assert.equal(new Set([pay.accrual_journal_id,pay.net_journal_id,pay.deductions_journal_id]).size,3);
 for(const id of [pay.accrual_journal_id,pay.net_journal_id,pay.deductions_journal_id])assert.ok(done.journals.some(j=>j.id===id));
 assert.equal(pay.employer_cost_cents,pay.gross_cents);
 assert.equal(isProtectedPayrollOffice(done),true);
 assert.throws(()=>guardedPayrollPractice(done,{}),/D01–D36/);
 assert.throws(()=>guardedPayrollDraft(done,'P01','accrual','QA-DUP'),/D01–D36/);
 assert.throws(()=>assertSeparatePayrollOffice(done),/D01–D36/);
 const j=done.journals.find(x=>x.source_id==='D25');
 assert.equal(inspectScenarioPayroll(reverse(done,j.id),manifest).complete,false);
 assert.equal(inspectScenarioPayroll({...done,bank:[...done.bank,done.bank[0]]},manifest).complete,false);
 assert.equal(inspectScenarioPayroll({...done,journals:done.journals.map(x=>x.id===j.id?{...x,lines:[null]}:x)},manifest).complete,false);
 const actual=auditCompanyLifecycle(done,manifest);
 assert.equal(actual.period_scope.jan_scenario_separate,false);
 assert.equal(actual.steps.find(x=>x.key==='payroll').status,'passed_training');
 assert.equal(actual.steps.find(x=>x.key==='warehouse').status,'needs_work');
 assert.equal(auditCompanyLifecycle(done,null).period_scope.jan_scenario_separate,true);
});

test('Company card round trip keeps the owned workspace and training stage',()=>{
 const list=[{id:'first'},{id:'chosen'}];
 assert.equal(workspacePracticeHref('/dane-biura','chosen','simulator'),'/dane-biura?workspace=chosen&returnTab=simulator');
 assert.equal(workspacePracticeHref('/biuro-ksiegowe','chosen','report'),'/biuro-ksiegowe?workspace=chosen&tab=report');
 assert.equal(workspacePracticeHref('/majatek-ksiegowy','chosen','report'),'/majatek-ksiegowy?workspace=chosen');
 assert.equal(workspacePracticeHref('/biuro-ksiegowe','a&b','invalid'),'/biuro-ksiegowe?workspace=a%26b&tab=start');
 assert.equal(workspacePracticeHref('/formularze-ksiegowego','chosen'),'/formularze-ksiegowego');
 assert.equal(workspacePracticeHref('/dane-biura',undefined),'/dane-biura');
 assert.equal(selectOwnedWorkspace(list,'chosen'),'chosen');
 assert.equal(selectOwnedWorkspace(list,'foreign'),null);
 assert.equal(selectOwnedWorkspace(list,['chosen']),null);
});

import {isProtectedPayrollOffice,assertSeparatePayrollOffice,withPayrollPractice as guardedPayrollPractice,payrollJournalDraft as guardedPayrollDraft} from '../src/accounting/payroll-practice.js';
import {appendWarehouseMovement as appendSameOfficeWarehouseMovement,inspectWarehousePractice as inspectSameOfficeWarehousePractice} from '../src/accounting/warehouse-practice.js';
test('S08/S09: same protected office retains source-linked stock and refuses unrelated payroll postings',()=>{
 const {manifest,state,purchase,record,reverse}=chainedSourcesFixture();
 const received=record(purchase(state),'D07');
 const issued=record(withScenarioWarehouseQuantities(received,manifest,9),'D27');
 const done=withScenarioWarehouseQuantities(issued,manifest,9,6);
 const opening=inspectScenarioWarehouse(done,manifest);
 assert.equal(opening.complete,true);
 const moves=[{kind:'PZ',location:'A',quantity:2,unit_cents:1500},{kind:'MM',location:'A',destination:'B',quantity:1},{kind:'RW',location:'A',quantity:2},{kind:'WZ',location:'B',quantity:1}];
 const next=moves.reduce((s,m)=>appendSameOfficeWarehouseMovement(s,opening,m),done);
 const restored=JSON.parse(JSON.stringify(next));
 const v=inspectSameOfficeWarehousePractice(restored,inspectScenarioWarehouse(restored,manifest));
 assert.equal(v.fifo.balances.A.quantity,2);
 assert.equal(v.average.balances.A.quantity,2);
 assert.equal(v.fifo.balances.B.quantity,0);
 assert.equal(v.average.balances.B.quantity,0);
 assert.equal(v.fifo.balances.A.value_cents,3000);
 assert.equal(v.average.balances.A.value_cents,2400);
 assert.deepEqual(restored.journals,done.journals);
 assert.equal(isProtectedPayrollOffice(restored),true);
 assert.equal(isProtectedPayrollOffice(EMPTY()),false);
 assert.doesNotThrow(()=>assertSeparatePayrollOffice(EMPTY()));
 assert.throws(()=>guardedPayrollPractice(restored,{}),/D01–D36/);
 assert.throws(()=>guardedPayrollDraft(restored,'P01','accrual','QA-DUP'),/D01–D36/);
 assert.throws(()=>inspectSameOfficeWarehousePractice(restored,inspectScenarioWarehouse(reverse(restored,opening.issue_journal_id),manifest)));
});


// Full integration regression with invented amounts, never the private course manifest.
import {inspectProtectedReceivables as qaOpenItems} from '../src/accounting/scenario-other-ledger.js';
import {prepareCompany as qaCompany,prepareLabInvoice as qaInvoice} from '../src/accounting/identity-core.js';
import {planAcquisition as qaAcquisition} from '../src/accounting/assets-core.js';
import {scenarioSummary as qaScenarioSummary,scenarioBankCSV as qaBankCSV,withScenarioAnswer as qaAnswer,withJournalAttempt as qaAttempt,withBankExercise as qaBankExercise,auditIntegratedMonth as qaIntegrated} from '../src/accounting/simulator-core.js';
import {EMPTY as qaEmpty,parseBankCSV as qaParseBank} from '../src/accounting/lab-core-base.js';
import {withScenarioBankPosting as qaPostBank,taxCloseTrainingAudit as qaClose} from '../src/accounting/tax-close-training.js';
import {withScenarioInvoiceLink as qaLinkInvoice,withScenarioInvoicePosting as qaPostInvoice} from '../src/accounting/scenario-invoice-bridge.js';
import {withScenarioCorrectionJournal as qaCorrection} from '../src/accounting/scenario-correction-bridge.js';
import {withOtherSourceRecord as qaRecord,withScenarioWarehouseQuantities as qaStock} from '../src/accounting/scenario-other-ledger.js';
import {auditCompanyLifecycle as qaLifecycle} from '../src/accounting/lifecycle-audit.js';

test('Protected month reconciles partial payments, advances, corrections and active ledger without duplicate matches',()=>{
 const definitions={
  D03:['bank_in',1000,[['130',1000],['800',-1000]]],
  D04:['purchase',90,[['300',90],['202',-90]]],
  D05:['purchase',15,[['400',15],['202',-15]]],
  D06:['asset',120,[['010',120],['202',-120]]],
  D07:['warehouse',90,[['310',90],['300',-90]]],
  D08:['purchase',25,[['400',25],['202',-25]]],
  D09:['purchase',35,[['400',35],['202',-35]]],
  D10:['contract',270,[]],D11:['bank_in',50,[['130',50],['840',-50]]],
  D12:['acceptance',150,[]],D13:['sale',150,[['201',100],['840',50],['700',-150]]],
  D14:['acceptance',120,[]],D15:['sale',120,[['201',120],['700',-120]]],
  D16:['correction',-20,[['700',20],['201',-20]]],
  D17:['bank_in',70,[['130',70],['201',-70]]],D18:['bank_in',80,[['130',80],['201',-80]]],
  D19:['bank_out',40,[['202',40],['130',-40]]],D20:['bank_out',15,[['202',15],['130',-15]]],
  D21:['bank_out',120,[['202',120],['130',-120]]],D22:['bank_out',25,[['202',25],['130',-25]]],
  D23:['bank_out',35,[['202',35],['130',-35]]],D24:['payroll',70,[['404',70],['231',-70]]],
  D25:['bank_out',55,[['231',55],['130',-55]]],D26:['bank_out',15,[['231',15],['130',-15]]],
  D27:['warehouse',60,[['401',60],['310',-60]]],
  D28:['asset',10,[['400',10],['070',-10]]],D29:['asset',20,[['400',20],['079',-20]]],
  D35:['reconciliation',50,[]],D36:['closing',0,[]]
 };
 const docs=Array.from({length:36},(_,n)=>{
  const id='D'+String(n+1).padStart(2,'0'),[kind,amount]=definitions[id]||['formal',0,[]];
  return {id,date:'2026-01-'+String(Math.min(n+1,31)).padStart(2,'0'),title:'Niezależny dowód testowy '+id,kind,amount_pln:amount,fictional:true,source_verification:'training_only',...(id==='D16'?{corrects_doc_id:'D15'}:{})};
 });
 const entries=Object.fromEntries(docs.map(d=>[d.id,{lines:(definitions[d.id]?.[2]||[]).map(([account,v])=>({account,debit_cents:Math.max(v,0)*100,credit_cents:Math.max(-v,0)*100})),explanation:'Wyłącznie niezależne dane regresji.'}]));
 const accounts=Object.fromEntries([...new Set(Object.values(entries).flatMap(e=>e.lines.map(l=>l.account)))].map(a=>[a,'Konto testowe '+a]));
 const manifest={id:'core-v3-firma-demo-2026-01-v1',month:'2026-01',company:'Biuro testowe sp. z o.o.',tax_model:'exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending',documents:docs,journal_practice_v1:{version:1,currency:'PLN',accounts,entries,reconciliation:{bank:895,receivables:50,inventory:30,machine:90,trade_payables:50,loan:0,profit:15}}};
 const doc=id=>docs.find(d=>d.id===id);
 const nip=prefix=>{const weights=[6,5,7,2,3,4,5,6,7],n=prefix.split('').reduce((a,b,i)=>a+Number(b)*weights[i],0)%11;return n===10?null:prefix+n};
 const validNips=['999000001','999000002','999000003','999000004'].map(nip).filter(Boolean);
 const company=qaCompany({entity_type:'zoo',record_system:'books',vat_status:'exempt',identity:{legal_name:manifest.company,nip:validNips[0],krs:'0000000001',address:'Fikcyjna 1, 00-000 Demo',country:'PL'}},'ready');
 let state={...qaEmpty(),company};
 for(const d of docs){state=qaAnswer(state,manifest,d.id,d.kind);state=qaAttempt(state,manifest,d.id,entries[d.id].lines);}
 const summary=qaScenarioSummary(manifest);
 state=qaBankExercise(state,manifest,{bank_in_cents:summary.bankIn*100,bank_out_cents:summary.bankOut*100,bank_net_cents:summary.bankNet*100});
 state={...state,bank:qaParseBank(qaBankCSV(manifest)).rows};
 for(const d of docs.filter(d=>['purchase','sale'].includes(d.kind)||d.id==='D06')){
  const draft={id:'QA-'+d.id,kind:d.kind==='sale'?'sale':'purchase',number:'CW/QA/'+d.id,party:'Kontrahent demonstracyjny '+d.id,party_address:'Fikcyjna 2, 00-000 Demo',party_nip:validNips[1],party_kind:'business',seller:manifest.company,date:d.date,due:d.date,lines:[{label:'Dowód ćwiczeniowy '+d.id,qty:'1',price:String(d.amount_pln),code:'NP'}]};
  state={...state,invoices:[...state.invoices,qaInvoice(draft,state.company,'issued')]};
 }
 for(const d of docs.filter(d=>d.kind==='bank_in'||d.kind==='bank_out'))state=qaPostBank(state,manifest,d.id);
 for(const d of docs.filter(d=>['purchase','sale'].includes(d.kind))){
  state=qaLinkInvoice(state,manifest,d.id,'QA-'+d.id);state=qaPostInvoice(state,manifest,d.id);
 }
 state=qaAcquisition(state,{id:'QA-MACHINE',inventory_no:'QA/1',name:'Maszyna ćwiczeniowa',category:'machine',invoice_id:'QA-D06',in_service_date:doc('D06').date,start_month:'2026-01',months:12,residual_cents:0,deductible_bps:0,status:'draft'},'QA-ACQUIRE').state;
 state=qaRecord(state,manifest,'D06',{journalId:'QA-ACQUIRE'});
 state=qaCorrection(state,manifest,'D16');
 for(const d of docs.filter(d=>!['purchase','sale','bank_in','bank_out','correction'].includes(d.kind)&&d.id!=='D06'))state=qaRecord(state,manifest,d.id,{note:'Niezależny dowód testowy uzgodniony źródłowo.'});
 state=qaStock(state,manifest,9,6);
 const restored=JSON.parse(JSON.stringify(state)),audit=qaIntegrated(manifest,restored),open=qaOpenItems(restored,manifest);
 assert.equal(audit.complete,true);assert.equal(audit.documents_verified,36);
 assert.equal(open.complete,true);assert.equal(open.receivables_cents,5000);assert.equal(open.payables_cents,5000);
 assert.equal(open.rows.find(r=>r.doc_id==='D13').balance_cents,3000);
 assert.equal(open.rows.find(r=>r.doc_id==='D15').balance_cents,2000);
 assert.equal(qaLifecycle(restored,manifest).steps.find(s=>s.key==='source_close').status,'passed_training');
 assert.equal(qaClose(restored,manifest).ready_for_training_review,true);
 assert.equal(qaClose(restored,manifest).completed,false);
 const missing={...restored,journals:restored.journals.filter(j=>!(j.source_type==='bank'&&j.source_id==='D17'))};
 assert.equal(qaOpenItems(missing,manifest).complete,false);
 assert.equal(qaIntegrated(manifest,missing).complete,false);
 assert.equal(qaLifecycle(missing,manifest).steps.find(s=>s.key==='source_close').status,'needs_work');
 const bad={...restored,matches:[{id:'QA-BAD',bank_id:'D17',invoice_id:'QA-D15',amount_cents:1000}]};
 assert.equal(qaOpenItems(bad,manifest).complete,false);
 const tooMuch={...restored,matches:[{id:'QA-EXCESS',bank_id:'D17',invoice_id:'QA-D13',amount_cents:7001}]};
 assert.equal(qaOpenItems(tooMuch,manifest).complete,false);
 const valid={...restored,matches:[{id:'QA-OLD',bank_id:'D17',invoice_id:'QA-D13',amount_cents:7000}]};
 assert.equal(qaOpenItems(valid,manifest).complete,true);
 const duplicate={...restored,matches:[{id:'QA-DUP',bank_id:'D17',invoice_id:'QA-D13',amount_cents:1000},{id:'QA-DUP',bank_id:'D17',invoice_id:'QA-D13',amount_cents:1000}]};
 assert.equal(qaOpenItems(duplicate,manifest).complete,false);
});
