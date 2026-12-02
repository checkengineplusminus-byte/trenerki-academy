import test from 'node:test';
import assert from 'node:assert/strict';
import {accountingExamReadiness,accountingExamBank,accountingAssessmentBank} from '../supabase/functions/ta-exam/accounting.mjs';
import {examPhaseChoices} from '../supabase/functions/ta-exam/course-bank.mjs';
import {SCENARIO_ID,withScenarioAnswer,withBankExercise,withJournalAttempt,auditIntegratedMonth} from '../src/accounting/simulator-core.js';

// Invented zero-activity training month, without any paid lesson content.
const documents=Array.from({length:36},(_,index)=>({
 id:'D'+String(index+1).padStart(2,'0'),date:'2026-01-15',
 title:'Fikcyjny dowód '+(index+1),kind:'formal',amount_pln:0,
 fictional:true,source_verification:'training_only'
}));
const scenario={id:SCENARIO_ID,documents,journal_practice_v1:{
 version:1,currency:'PLN',accounts:{130:'Bank',800:'Kapitał',201:'Należności'},
 entries:Object.fromEntries(documents.map(row=>[row.id,{lines:[],explanation:'Fikcyjny dowód bez księgowania.'}])),
 reconciliation:{bank:0,receivables:0,inventory:0,machine:0,trade_payables:0,loan:0,profit:0}
}};
let state={schema_version:1,invoices:[],bank:[],journals:[],matches:[]};
for(const document of documents){
 state=withScenarioAnswer(state,scenario,document.id,'formal');
 state=withJournalAttempt(state,scenario,document.id,[]);
}
state=withBankExercise(state,scenario,{bank_in_cents:0,bank_out_cents:0,bank_net_cents:0});
const materials=Array.from({length:100},(_,index)=>({topic_no:index+1,material:{
 ...(index===95?{scenario}:{}),
 exercises:Array.from({length:8},(_,n)=>n===0?
  {id:'q'+n,type:'choice',prompt:'Fikcyjna decyzja '+index,choices:['Tak','Nie','Sprawdzę'],correctIndex:2,explanation:'Zbierz dane.'}:
  {id:'q'+n,type:'number',expected:n})
}}));
const answers=materials.flatMap(row=>row.material.exercises.map((q,index)=>({
 topic_no:row.topic_no,exercise_id:q.id,answer:String(index===0?2:index)
})));
const homeworks=materials.map(row=>({topic_no:row.topic_no,version:1,
 response:'Fikcyjna samodzielna praca ucznia. '.repeat(5),submitted_at:'2026-11-27T10:00:00Z'}));
const workspaces=[{state}];
const ready=(m=materials,a=answers,h=homeworks,w=workspaces)=>accountingExamReadiness(m,a,h,w);

test('800 current answers, 100 submissions and a reconciled month unlock the exam',()=>{
 assert.deepEqual(ready(),{completed:100,total:100,month_complete:true,ready:true});
});
test('a wrong current answer blocks the exam despite 800 stored rows',()=>{
 const wrong=answers.map((row,index)=>index===799?{...row,answer:'999'}:row);
 assert.equal(ready(materials,wrong).completed,99);
 assert.equal(ready(materials,wrong).ready,false);
});
test('a missing topic, duplicate material or an exercise removed from the curriculum blocks readiness',()=>{
 assert.equal(ready(materials.slice(1)).ready,false);
 assert.equal(ready([...materials.slice(1),materials[1]]).ready,false);
 const incomplete=structuredClone(materials);incomplete[0].material.exercises.pop();
 assert.equal(ready(incomplete).ready,false);
});
test('stored answers for old IDs do not replace missing current answers',()=>{
 const old=[...answers.slice(0,-1),{topic_no:100,exercise_id:'obsolete',answer:'7'}];
 assert.equal(ready(materials,old).ready,false);
});
test('unsubmitted or incomplete homework cannot unlock a topic',()=>{
 assert.equal(ready(materials,answers,homeworks.slice(1)).completed,99);
 const draft=homeworks.map((row,index)=>index===0?{...row,submitted_at:null}:row);
 assert.equal(ready(materials,answers,draft).ready,false);
});
test('800 answers and homework do not replace the practical month',()=>{
 assert.equal(ready(materials,answers,homeworks,[]).ready,false);
 const incomplete=structuredClone(state);delete incomplete.simulator_attempts_v1.answers.D36;
 assert.equal(ready(materials,answers,homeworks,[{state:incomplete}]).ready,false);
});
test('a valid saved month can be found after another unfinished workspace',()=>{
 assert.equal(ready(materials,answers,homeworks,[{state:{}},...workspaces]).ready,true);
});
test('authored three-option questions retain their correct answer and final-topic attribution',()=>{
 const bank=accountingExamBank(materials);
 assert.equal(bank.length,100);assert.equal(bank[0].correct_option,2);
 assert.deepEqual(bank[0].question_options,['Tak','Nie','Sprawdzę']);
 assert(bank.filter(row=>row.advanced).every(row=>row.lesson_no>=90));
});
test('invalid choices and ambiguous keys are excluded from the exam bank',()=>{
 const broken=structuredClone(materials.slice(0,3));
 broken[0].material.exercises[0].correctIndex=99;
 broken[1].material.exercises[0].choices=['Tak','Tak','Nie'];
 broken[2].material.exercises[0].choices=['Tak','', 'Nie'];
 assert.equal(accountingExamBank(broken).length,0);
});
test('practice questions span new sections and final questions come from the final section',()=>{
 const bank=accountingExamBank(materials);
 const practice=examPhaseChoices('ksiegowosc-od-podstaw',bank,[{lesson_no:0}], 'practice');
 assert(practice.every(row=>row.lesson_no>=10));
 for(const phase of ['final','extra']){
  assert(examPhaseChoices('ksiegowosc-od-podstaw',bank,[],phase).every(row=>row.lesson_no>=90));
 }
});

test('Independent assessment covers ten sections, 138 unique prompts and 30 final choices',()=>{
 const bank=accountingAssessmentBank();
 assert.equal(bank.length,138);assert.equal(new Set(bank.map(q=>q.question)).size,138);
 assert.equal(bank.filter(q=>q.advanced).length,30);
 for(let section=0;section<10;section++)assert(bank.filter(q=>Math.floor(q.lesson_no/10)===section).length>=12);
 for(const q of bank){
  assert.equal(q.question_options.length,4);
  assert.equal(new Set(q.question_options).size,4);
  assert(q.expected_answer.startsWith(q.question_options[q.correct_option]));
 }
 const practiced=new Set(accountingExamBank(materials).map(q=>q.question));
 assert(bank.every(q=>!practiced.has(q.question)));
 const h=[{lesson_no:2},{lesson_no:12}];
 assert(examPhaseChoices('ksiegowosc-od-podstaw',bank,h,'practice').every(q=>q.lesson_no>=20));
 for(const phase of ['final','extra'])assert(examPhaseChoices('ksiegowosc-od-podstaw',bank,[],phase).every(q=>q.advanced));
});

test('The actual model requires a source-reconciled ledger, not just answers to the 36 questions',()=>{
 const canonical=structuredClone(scenario);
 canonical.month='2026-01';canonical.tax_model='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending';
 const doc=canonical.documents[0];doc.kind='bank_in';doc.amount_pln=100;
 const lines=[{account:'130',debit_cents:10000,credit_cents:0},{account:'800',debit_cents:0,credit_cents:10000}];
 canonical.journal_practice_v1.entries[doc.id].lines=lines;
 canonical.journal_practice_v1.reconciliation.bank=100;
 let own={schema_version:1,invoices:[],bank:[],journals:[],matches:[]};
 for(const d of canonical.documents){
  own=withScenarioAnswer(own,canonical,d.id,d.kind);
  own=withJournalAttempt(own,canonical,d.id,canonical.journal_practice_v1.entries[d.id].lines);
 }
 own=withBankExercise(own,canonical,{bank_in_cents:10000,bank_out_cents:0,bank_net_cents:10000});
 const course=structuredClone(materials);course[95].material.scenario=canonical;
 assert.equal(auditIntegratedMonth(canonical,own).complete,false);
 assert.equal(ready(course,answers,homeworks,[{state:own}]).ready,false);
 own.bank=[{id:doc.id,date:doc.date,amount_cents:10000,description:'Fikcyjna wpłata'}];
 own.journals=[{id:'J1',status:'posted',source_type:'bank',source_id:doc.id,date:doc.date,lines:lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}))}];
 own.scenario_other_sources_v1={scenario_id:canonical.id,records:Object.fromEntries(canonical.documents.slice(1).map(d=>[d.id,{doc_id:d.id,kind:d.kind,date:d.date,mode:'no_entry',note:'Fikcyjne uzasadnienie braku nowego zapisu.'}]))};
 const full=auditIntegratedMonth(canonical,own);
 assert.equal(full.complete,true);assert.equal(full.documents_verified,36);
 assert.equal(ready(course,answers,homeworks,[{state:own}]).ready,true);
 const duplicate=structuredClone(own);duplicate.journals.push({...duplicate.journals[0],id:'J2'});
 assert.equal(auditIntegratedMonth(canonical,duplicate).complete,false);
 // A formal source is evidence without a journal. An otherwise valid bank
 // posting must not simultaneously claim that no-entry document.
 const noEntryId=canonical.documents[1].id;
 const badLink=structuredClone(own);
 badLink.scenario_other_sources_v1.records[noEntryId].journal_id='J1';
 assert.equal(auditIntegratedMonth(canonical,badLink).complete,false);
 assert.equal(ready(course,answers,homeworks,[{state:badLink}]).ready,false);
 for(const field of ['scenario_other_ref','scenario_invoice_ref','scenario_bank_ref','scenario_correction_ref']){
  const conflict=structuredClone(own);
  conflict.journals[0][field]={doc_id:noEntryId};
  assert.equal(auditIntegratedMonth(canonical,conflict).complete,false,field);
  assert.equal(ready(course,answers,homeworks,[{state:conflict}]).ready,false,field);
 }
 const missing=structuredClone(own);delete missing.scenario_other_sources_v1.records.D36;
 assert.equal(auditIntegratedMonth(canonical,missing).complete,false);
 const wrong=structuredClone(own);wrong.journals[0].date='2026-01-16';
 assert.equal(auditIntegratedMonth(canonical,wrong).complete,false);
});


import {withOtherSourceRecord,inspectOtherSourceLedger} from '../src/accounting/scenario-other-ledger.js';
import {withScenarioInvoiceLink,withScenarioInvoicePosting} from '../src/accounting/scenario-invoice-bridge.js';
import {invoiceTotals} from '../src/accounting/lab-core-base.js';
test('Supplier confirmation D35 requires actual D04 and D19 postings and invalidates stale evidence',()=>{
 // Synthetic amounts only. The production manifest is never committed here.
 const m=structuredClone(scenario);m.month='2026-01';m.tax_model='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending';
 Object.assign(m.journal_practice_v1.accounts,{'202':'Zobowiązania','300':'Rozliczenie zakupu'});
 const d=id=>m.documents.find(x=>x.id===id),entry=id=>m.journal_practice_v1.entries[id];
 Object.assign(d('D04'),{kind:'purchase',date:'2026-01-05',amount_pln:250});
 Object.assign(d('D19'),{kind:'bank_out',date:'2026-01-22',amount_pln:100});
 Object.assign(d('D35'),{kind:'reconciliation',date:'2026-01-31',amount_pln:150});
 entry('D04').lines=[{account:'300',debit_cents:25000,credit_cents:0},{account:'202',debit_cents:0,credit_cents:25000}];
 entry('D19').lines=[{account:'202',debit_cents:10000,credit_cents:0},{account:'130',debit_cents:0,credit_cents:10000}];
 let s={invoices:[],bank:[],journals:[]};
 for(const id of ['D04','D19','D35']){
  s=withScenarioAnswer(s,m,id,d(id).kind);
  s=withJournalAttempt(s,m,id,entry(id).lines);
 }
 const invoice={id:'QA-PURCHASE',kind:'purchase',status:'issued',date:d('D04').date,
  lines:[{qty_milli:1000,unit_cents:25000,tax_code:'NP'}]};
 Object.assign(invoice,invoiceTotals(invoice));s.invoices=[invoice];
 s=withScenarioInvoiceLink(s,m,'D04',invoice.id);s=withScenarioInvoicePosting(s,m,'D04');
 const note='Fikcyjne uzgodnienie faktury dostawcy i częściowej zapłaty.';
 const save=x=>withOtherSourceRecord(x,m,'D35',{note});
 const accepted=x=>inspectOtherSourceLedger(x,m).rows.find(r=>r.doc_id==='D35').status==='recorded_no_entry';
 const audited=x=>auditIntegratedMonth(m,x).records.find(r=>r.doc_id==='D35').passed;
 assert.throws(()=>save(s));
 const payment={id:'QA-PAYMENT',date:d('D19').date,status:'posted',source_type:'bank',source_id:'D19',
  scenario_bank_ref:{doc_id:'D19'},lines:entry('D19').lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}))};
 s={...s,bank:[{id:'D19',date:d('D19').date,amount_cents:-10000}],journals:[...s.journals,payment]};
 const verified=save(s);
 assert.equal(verified.journals.length,s.journals.length);
 assert.equal(verified.scenario_other_sources_v1.records.D35.reconciliation.balance_cents,15000);
 assert.equal(accepted(structuredClone(verified)),true);assert.equal(audited(verified),true);
 assert.throws(()=>save(verified));
 for(const mutate of [
  x=>x.invoices=[],x=>x.bank=[],x=>x.bank[0].amount_cents++,
  x=>x.bank.push(structuredClone(x.bank[0])),
  x=>x.scenario_invoice_links_v1.links.D05=invoice.id,
  x=>x.journals.push({...structuredClone(payment),id:'DUPLICATE'}),
  x=>x.journals[1].scenario_bank_ref.doc_id='D20',
  x=>x.journals[1].lines[0].debit++,
  x=>delete x.scenario_other_sources_v1.records.D35.reconciliation,
  x=>x.scenario_other_sources_v1.records.D35.reconciliation.balance_cents++,
  x=>x.journals.push({id:'REV',status:'posted',reversal_of:payment.id,lines:[]}),
 ]){
  const invalid=structuredClone(verified);mutate(invalid);
  assert.equal(accepted(invalid),false);assert.equal(audited(invalid),false);
 }
 const again=structuredClone(verified);
 again.journals.push({id:'REV',status:'posted',reversal_of:payment.id,lines:[]},{...payment,id:'QA-PAYMENT-2'});
 assert.equal(accepted(again),false);
 const confirmed=save(again);assert.equal(accepted(confirmed),true);assert.equal(audited(confirmed),true);
});

test('Contract D10 and protocols D12/D14 bind active stages and advance without double posting',()=>{
 const m=structuredClone(scenario);m.month='2026-01';m.tax_model='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending';
 Object.assign(m.journal_practice_v1.accounts,{'700':'Przychód','840':'Zaliczki'});
 const doc=id=>m.documents.find(x=>x.id===id),entry=id=>m.journal_practice_v1.entries[id];
 // Invented test amounts, not the protected month.
 for(const [id,kind,date,amount] of [
  ['D10','contract','2026-01-02',450],['D11','bank_in','2026-01-03',70],
  ['D12','acceptance','2026-01-04',250],['D13','sale','2026-01-05',250],
  ['D14','acceptance','2026-01-06',200],['D15','sale','2026-01-07',200]
 ])Object.assign(doc(id),{kind,date,amount_pln:amount});
 const l=(account,debit_cents,credit_cents)=>({account,debit_cents,credit_cents});
 entry('D11').lines=[l('130',7000,0),l('840',0,7000)];
 entry('D13').lines=[l('201',18000,0),l('840',7000,0),l('700',0,25000)];
 entry('D15').lines=[l('201',20000,0),l('700',0,20000)];
 let s={invoices:[],bank:[],journals:[]};
 for(const id of ['D10','D11','D12','D13','D14','D15']){
  s=withScenarioAnswer(s,m,id,doc(id).kind);s=withJournalAttempt(s,m,id,entry(id).lines);
 }
 const ids=['D10','D12','D14'],note='Fikcyjne potwierdzenie etapu bez ponownego księgowania.';
 const save=(x,id)=>withOtherSourceRecord(x,m,id,{note});
 const accepted=(x,id)=>inspectOtherSourceLedger(x,m).rows.find(r=>r.doc_id===id).status==='recorded_no_entry';
 const audited=(x,id)=>auditIntegratedMonth(m,x).records.find(r=>r.doc_id===id).passed;
 for(const id of ids)assert.throws(()=>save(s,id));
 s.bank=[{id:'D11',date:doc('D11').date,amount_cents:7000}];
 s.journals=[{id:'ADV',source_type:'bank',source_id:'D11',status:'posted',date:doc('D11').date,
  lines:entry('D11').lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}))}];
 for(const id of ['D13','D15']){
  const inv={id:'QA-'+id,kind:'sale',status:'issued',date:doc(id).date,lines:[{qty_milli:1000,unit_cents:doc(id).amount_pln*100,tax_code:'NP'}]};
  Object.assign(inv,invoiceTotals(inv));s.invoices.push(inv);
  s=withScenarioInvoiceLink(s,m,id,inv.id);s=withScenarioInvoicePosting(s,m,id);
  if(id==='D13'){assert.throws(()=>save(s,'D10'));assert.throws(()=>save(s,'D14'));assert.equal(accepted(save(s,'D12'),'D12'),true);}
 }
 for(const id of ids){
  const n=s.journals.length;s=save(s,id);assert.equal(s.journals.length,n);
  assert.equal(accepted(structuredClone(s),id),true);assert.equal(audited(s,id),true);
  assert.throws(()=>save(s,id));
 }
 for(const [mutate,affected] of [
  [x=>x.bank=[],['D10','D12']],
  [x=>x.invoices.pop(),['D10','D14']],
  [x=>x.scenario_invoice_links_v1.links.D13='QA-D15',ids],
  [x=>x.journals.push({...structuredClone(x.journals[1]),id:'DUP'}),['D10','D12']],
  [x=>x.scenario_other_sources_v1.records.D10.contract_stage.contract_cents++,['D10']],
  [x=>x.journals.push({id:'REV',status:'posted',reversal_of:x.journals[2].id,lines:[]}),['D10','D14']]
 ]){
  const bad=structuredClone(s);mutate(bad);
  for(const id of affected){assert.equal(accepted(bad,id),false);assert.equal(audited(bad,id),false);}
 }
 const again=structuredClone(s);again.journals.push({id:'REV',status:'posted',reversal_of:again.journals[2].id,lines:[]});
 const reposted=withScenarioInvoicePosting(again,m,'D15');assert.equal(accepted(reposted,'D14'),false);
 const confirmed=save(save(reposted,'D14'),'D10');
 for(const id of ids){assert.equal(accepted(confirmed,id),true);assert.equal(audited(confirmed,id),true);}
});
