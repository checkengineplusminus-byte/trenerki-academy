/** Source traces for the fictional D01–D36 month.
 * These are model source records, not a substitute for detailed payroll, stock
 * cards or asset registers, nor a tax declaration. All edits go through the
 * existing owner/version checked workspace save RPC. */
import {readScenario,readScenarioAnswers,checkScenarioAnswer,readJournalAttempts,checkJournalAttempt,supplierBalanceEvidence,supplierBalanceRecordMatches,contractStageEvidence,contractStageRecordMatches,auditIntegratedMonth} from './simulator-core.js';
import {livePostings,invoiceTotals} from './lab-core-base.js';
import {inspectScenarioInvoiceBridge} from './scenario-invoice-bridge.js';
const protectedMonth=scenario=>scenario.tax_model==='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending';
const damagedJournalList=state=>!Array.isArray(state?.journals)||state.journals.some(j=>!j||typeof j!=='object'||Array.isArray(j));
const dedicated=new Set(['sale','purchase','correction','bank_in','bank_out']);
const signature=lines=>Array.isArray(lines)&&lines.every(l=>l&&typeof l.account==='string'&&Number.isSafeInteger(l.debit)&&Number.isSafeInteger(l.credit)&&l.debit>=0&&l.credit>=0)?lines.map(l=>[l.account,l.debit,l.credit].join(':')).sort().join('|'):'invalid';
const ownLines=attempt=>attempt.lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}));
const safeNote=note=>typeof note==='string'&&note.trim().length>=20&&note.trim().length<=300&&!/[\u0000-\u001f]/.test(note);
const records=(state,scenario)=>{
 const r=state?.scenario_other_sources_v1;
 return r?.scenario_id===scenario.id&&r.records&&typeof r.records==='object'&&!Array.isArray(r.records)?r.records:{};
};
const sourceDocs=scenario=>scenario.documents.filter(d=>!dedicated.has(d.kind));
function ownAttempt(state,scenario,doc){
 const a=readJournalAttempts(state,scenario)[doc.id];
 if(!checkScenarioAnswer(doc,readScenarioAnswers(state)[doc.id]).correct||
    !checkJournalAttempt(scenario,doc.id,a).correct)return null;
 return ownLines(a);
}
const uniqueJournal=(state,j)=>typeof j?.id==='string'&&!!j.id.trim()&&state.journals.filter(row=>row?.id===j.id).length===1;
const claimsOtherDoc=(j,id)=>j?.source_id===id||[j?.scenario_other_ref,j?.scenario_invoice_ref,j?.scenario_bank_ref,j?.scenario_correction_ref].some(ref=>ref?.doc_id===id);
const exclusiveRecord=(saved,docId,journalId)=>!Object.entries(saved).some(([id,r])=>id!==docId&&r?.journal_id===journalId);
function eligibleJournal(state,j,doc,scenario){
 // A journal bearing another source ID is never a free candidate even
 // if the saved source-record map has been lost or edited.
 const declared=j.scenario_other_ref;
 if(declared&&(declared.doc_id!==doc.id||declared.kind!==doc.kind))return false;
 if(j.scenario_correction_ref||j.scenario_invoice_ref||j.scenario_bank_ref)return false;
 if(protectedMonth(scenario)&&doc.id==='D06'&&doc.kind==='asset'&&j.source_type!=='invoice')return false;
 if(j.source_type==='manual'){
  if(j.source_id&&[...(Array.isArray(state.invoices)?state.invoices:[]),...(Array.isArray(state.bank)?state.bank:[])].some(x=>x?.id===j.source_id))return false;
  return (!/^D(?:0[1-9]|[12][0-9]|3[0-6])$/.test(j.source_id||'')||j.source_id===doc.id);
 }
 if(j.source_type==='invoice'){
  // D28/D29 are internal events, not additional purchases in the protected month.
  if(doc.kind!=='asset'||(scenario.tax_model==='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending'&&doc.id!=='D06')||Object.values(state?.scenario_invoice_links_v1?.links||{}).includes(j.source_id)||
     typeof j.source_id!=='string'||!j.source_id.trim()||!Array.isArray(state?.invoices))return false;
  const invoices=state.invoices.filter(i=>i?.id===j.source_id);
  if(invoices.length!==1||livePostings(state).filter(x=>x.source_id===j.source_id).length!==1)return false;
  const invoice=invoices[0];
  try{
   const amounts=invoiceTotals(invoice);
   if(protectedMonth(scenario)&&doc.id==='D06'&&(j.lines.some(l=>!['010','202'].includes(l.account)||(l.account==='010'&&l.credit!==0)||(l.account==='202'&&l.debit!==0))||debitNet(j.lines,'010')!==amounts.gross_cents||debitNet(j.lines,'202')!==-amounts.gross_cents))return false;
   return invoice.kind==='purchase'&&invoice.status==='issued'&&invoice.date===doc.date&&
     amounts.gross_cents===doc.amount_pln*100&&amounts.gross_cents===invoice.gross_cents&&
     amounts.net_cents===invoice.net_cents&&amounts.tax_cents===invoice.tax_cents&&
     (scenario.tax_model!=='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending'||amounts.tax_cents===0);
  }catch{return false;}
 }
 return false;
}
function potential(state,doc,lines,scenario){
 return livePostings(state).filter(j=>j.date===doc.date&&signature(j.lines)===signature(lines)&&eligibleJournal(state,j,doc,scenario));
}
function compatible(state,doc,lines,scenario){return potential(state,doc,lines,scenario).filter(j=>uniqueJournal(state,j));}
// Confirm the existing source record, not merely the student's reference answer.
function recordedJournal(state,scenario,doc,saved,live){
 const attempt=ownAttempt(state,scenario,doc),record=saved[doc.id];
 if(!attempt?.length||record?.doc_id!==doc.id||record.kind!==doc.kind||record.date!==doc.date||
    record.mode!=='journal'||typeof record.journal_id!=='string'||!exclusiveRecord(saved,doc.id,record.journal_id))return null;
 const j=live.find(x=>x.id===record.journal_id);
 if(!j||!uniqueJournal(state,j)||j.date!==doc.date||signature(j.lines)!==signature(attempt)||
    !eligibleJournal(state,j,doc,scenario)||live.some(x=>x.id!==j.id&&claimsOtherDoc(x,doc.id)))return null;
 return dependencyError(state,scenario,doc,attempt,saved,live)?null:j;
}
const debitNet=(lines,account)=>lines.filter(l=>l.account===account).reduce((n,l)=>n+l.debit-l.credit,0);
function dependencyError(state,scenario,doc,lines,saved,live){
 if(!protectedMonth(scenario))return '';
 const prior=(id,kind)=>{
  const source=scenario.documents.find(d=>d.id===id&&d.kind===kind&&d.date<=doc.date);
  return source?recordedJournal(state,scenario,source,saved,live):null;
 };
 if(doc.id==='D28'&&doc.kind==='asset'){
  const acquisition=prior('D06','asset'),amount=-debitNet(lines,'070');
  if(!acquisition||!Number.isSafeInteger(amount)||amount!==Math.abs(doc.amount_pln*100)||amount<=0||lines.some(l=>l.account==='070'&&l.debit!==0)||amount>debitNet(acquisition.lines,'010'))
   return 'Najpierw powiąż zakup maszyny D06 z fakturą. Odpis D28 nie może przekroczyć wartości maszyny.';
 }
 if(doc.id==='D29'&&doc.kind==='asset'){
  const acquisition=prior('D06','asset'),depreciation=prior('D28','asset'),amount=-debitNet(lines,'079');
  if(!acquisition||!depreciation||!Number.isSafeInteger(amount)||amount!==Math.abs(doc.amount_pln*100)||amount<=0||lines.some(l=>l.account==='079'&&l.debit!==0)||amount>debitNet(acquisition.lines,'010')+debitNet(depreciation.lines,'070'))
   return 'Najpierw potwierdź zakup D06 i amortyzację D28. Odpis D29 nie może przekroczyć pozostałej wartości bilansowej.';
 }
 if(doc.id==='D07'&&doc.kind==='warehouse'){
  const source=scenario.documents.find(d=>d.id==='D04'&&d.kind==='purchase'&&d.date<=doc.date);
  const period=doc.date.slice(0,7);
  const verified=source&&inspectScenarioInvoiceBridge(state,scenario,period).verified_doc_ids.includes(source.id);
  const amount=debitNet(lines,'310');
  if(!verified||amount<=0||amount!==source.amount_pln*100||debitNet(lines,'300')!==-amount)
   return 'Najpierw potwierdź fakturę materiałów D04. Przyjęcie PZ D07 musi przenieść zgodną wartość z konta 300 na 310.';
 }
 if(doc.id==='D27'&&doc.kind==='warehouse'){
  const receipt=prior('D07','warehouse'),amount=-debitNet(lines,'310');
  if(!receipt||amount<=0||amount>debitNet(receipt.lines,'310')||debitNet(lines,'401')!==amount)
   return 'Najpierw potwierdź przyjęcie D07. Rozchód RW D27 nie może przekroczyć wartości przyjętych materiałów.';
 }
 return '';
}
export function inspectOtherSourceLedger(state,rawScenario){
 const scenario=readScenario(rawScenario),saved=records(state,scenario);
 const docs=sourceDocs(scenario);
 if(damagedJournalList(state))return {total:docs.length,recorded:0,rows:docs.map(doc=>({doc_id:doc.id,title:doc.title,kind:doc.kind,date:doc.date,status:'needs_source',dependency_error:'Uszkodzony dziennik. Najpierw napraw dane.',requires_note:false,solved:false,matching_journals:[]}))};
 const live=Array.isArray(state?.journals)?livePostings(state):[];
 const rows=docs.map(doc=>{
  const attempt=ownAttempt(state,scenario,doc),record=saved[doc.id];
  let status='needs_attempt';
  if(attempt){
   status='needs_source';
   if(record?.doc_id===doc.id&&record.kind===doc.kind&&record.date===doc.date){
    if(attempt.length===0){
     if(record.mode==='no_entry'&&!record.journal_id&&safeNote(record.note)&&
        !live.some(j=>claimsOtherDoc(j,doc.id))&&(!protectedMonth(scenario)||doc.id!=='D35'||doc.kind!=='reconciliation'||supplierBalanceRecordMatches(scenario,state,record.reconciliation))&&(!protectedMonth(scenario)||!((doc.id==='D10'&&doc.kind==='contract')||(['D12','D14'].includes(doc.id)&&doc.kind==='acceptance'))||contractStageRecordMatches(scenario,state,doc.id,record.contract_stage)))status='recorded_no_entry';
    }else if(record.mode==='journal'&&typeof record.journal_id==='string'&&exclusiveRecord(saved,doc.id,record.journal_id)){
     if(recordedJournal(state,scenario,doc,saved,live))status='recorded_journal';
    }
   }
  }
  const dependency=attempt?.length?dependencyError(state,scenario,doc,attempt,saved,live):'';
  return {doc_id:doc.id,title:doc.title,kind:doc.kind,date:doc.date,status,dependency_error:dependency,
    requires_note:attempt?.length===0,solved:attempt!==null,
    matching_journals:attempt?.length&&!dependency&&Array.isArray(state?.journals)?
      compatible(state,doc,attempt,scenario).filter(j=>exclusiveRecord(saved,doc.id,j.id)&&!live.some(x=>x.id!==j.id&&claimsOtherDoc(x,doc.id))).map(j=>({id:j.id,memo:j.memo||j.id})):[]};
 });
 return {total:rows.length,recorded:rows.filter(r=>r.status.startsWith('recorded_')).length,rows};
}
export function withOtherSourceRecord(state,rawScenario,docId,{note='',journalId=''}={}){
 const scenario=readScenario(rawScenario),doc=sourceDocs(scenario).find(d=>d.id===docId);
 if(damagedJournalList(state))throw new Error('Uszkodzony dziennik. Najpierw napraw dane.');
 if(!doc)throw new Error('Wybierz dowód spoza faktur, banku i korekt.');
 const lines=ownAttempt(state,scenario,doc);
 if(!lines)throw new Error('Najpierw poprawnie rozpoznaj dowód i samodzielnie rozwiąż dekretację.');
 const previous=records(state,scenario),already=inspectOtherSourceLedger(state,scenario).rows.find(r=>r.doc_id===doc.id);
 if(already?.status.startsWith('recorded_'))throw new Error('Ten dowód ma już potwierdzone źródło.');
 const live=livePostings(state),dependency=dependencyError(state,scenario,doc,lines,previous,live);
 if(dependency)throw new Error(dependency);
 if(protectedMonth(scenario)&&doc.id==='D06'&&doc.kind==='asset'&&!journalId)
  throw new Error('Zakup maszyny D06: wybierz aktywny dekret wystawionej faktury zakupu (np. przyjęcie z kartoteki majątku). Nie twórz drugiego ręcznego zapisu.');
 let record,journals=state.journals;
 const competing=live.filter(j=>claimsOtherDoc(j,doc.id));
 if(!lines.length){
  if(journalId||competing.length||!safeNote(note))throw new Error('Dowód bez księgowania: wpisz własne uzasadnienie (20–300 znaków), bez danych rzeczywistych.');
  record={doc_id:doc.id,kind:doc.kind,date:doc.date,mode:'no_entry',note:note.trim()};
  if(protectedMonth(scenario)&&((doc.id==='D10'&&doc.kind==='contract')||(['D12','D14'].includes(doc.id)&&doc.kind==='acceptance'))){
   const evidence=contractStageEvidence(scenario,state,doc.id);
   if(!evidence)throw new Error('Potwierdź zgodne faktury i aktywne dekrety etapów oraz zaliczkę dla etapu 1. Umowa i protokoły nie tworzą kolejnego dekretu.');
   record.contract_stage=evidence;
  }
  if(protectedMonth(scenario)&&doc.id==='D35'&&doc.kind==='reconciliation'){
   const evidence=supplierBalanceEvidence(scenario,state);
   if(!evidence)throw new Error('Najpierw uzgodnij fakturę materiałów D04 i zapłatę D19 z aktywnymi dekretami. Potwierdzenie salda nie jest kolejnym księgowaniem.');
   record.reconciliation=evidence;
  }
 }else{
  const matches=compatible(state,doc,lines,scenario);
  if(journalId){
   if(!matches.some(j=>j.id===journalId)||competing.some(j=>j.id!==journalId)||
      !exclusiveRecord(previous,doc.id,journalId))
    throw new Error('Wybierz jeden zgodny, aktywny dekret, niepowiązany z innym dowodem.');
  }else{
   if(potential(state,doc,lines,scenario).length||competing.length)throw new Error('Istnieje potencjalnie odpowiadający dekret. Powiąż go zamiast księgować drugi raz.');
   let n=1;while(journals.some(j=>j.id==='SC_OTHER_'+doc.id+'_'+n))n++;
   journalId='SC_OTHER_'+doc.id+'_'+n;
   journals=[...journals,{id:journalId,date:doc.date,status:'posted',source_type:'manual',source_id:doc.id,
     memo:'Fikcyjny dowód '+doc.id+' — własna dekretacja',scenario_other_ref:{doc_id:doc.id,kind:doc.kind},lines}];
  }
  record={doc_id:doc.id,kind:doc.kind,date:doc.date,mode:'journal',journal_id:journalId};
 }
 return {...state,journals,scenario_other_sources_v1:{scenario_id:scenario.id,records:{...previous,[doc.id]:record}}};
}

// Read the protected machine card from the very same live D06/D28/D29
// source records. This does not post depreciation or write the workspace.
export function inspectScenarioAssetCard(state,rawScenario,asset){
 const scenario=readScenario(rawScenario);
 if(!protectedMonth(scenario)||!asset||asset.status!=='active'||!Array.isArray(state?.journals))return null;
 const saved=records(state,scenario),acquisitionRecord=saved.D06;
 if(!acquisitionRecord?.journal_id)return null;
 const tagged=state.journals.filter(j=>j?.id===acquisitionRecord.journal_id&&j.asset_id===asset.id&&j.asset_action==='acquire'&&j.source_type==='invoice'&&j.source_id===asset.invoice_id);
 if(!tagged.length)return null;
 const docs=Object.fromEntries(scenario.documents.filter(d=>['D06','D28','D29'].includes(d.id)&&d.kind==='asset').map(d=>[d.id,d]));
 const live=livePostings(state);
 const acquire=docs.D06?recordedJournal(state,scenario,docs.D06,saved,live):null;
 if(tagged.length!==1||!acquire||acquire.id!==tagged[0].id)return {linked:true,valid:false,complete:false,reason:'Przyjęcie D06 wymaga ponownego uzgodnienia.'};
 const cost=debitNet(acquire.lines,'010');
 const depreciation=docs.D28?recordedJournal(state,scenario,docs.D28,saved,live):null;
 const impairment=docs.D29?recordedJournal(state,scenario,docs.D29,saved,live):null;
 const accumulated=depreciation?-debitNet(depreciation.lines,'070'):0;
 const loss=impairment?-debitNet(impairment.lines,'079'):0;
 const ordinary=live.some(j=>j.asset_id===asset.id&&j.asset_action!=='acquire');
 if(ordinary||!Number.isSafeInteger(cost)||cost<=0||accumulated<0||loss<0||accumulated+loss>cost)
  return {linked:true,valid:false,complete:false,reason:'Konflikt zapisu kartoteki z modelem D06/D28/D29. Uzgodnij aktywne dekrety.'};
 return {linked:true,valid:true,complete:!!depreciation&&!!impairment,cost,accumulated,impairment:loss,carrying:cost-accumulated-loss,documents:[{id:'D06',verified:true},{id:'D28',verified:!!depreciation},{id:'D29',verified:!!impairment}]};
}


// The protected manifest gives values but not quantities. The learner explicitly
// defines a homogeneous training lot; no quantity is invented by the application.
// The card follows the original active source IDs, not a second stock journal.
const stockKey='scenario_warehouse_v1';
const stockQuantity=n=>Number.isSafeInteger(n)&&n>0&&n<=1000000;
export function inspectScenarioWarehouse(state,rawScenario){
 const scenario=readScenario(rawScenario);
 if(!protectedMonth(scenario)||damagedJournalList(state))return null;
 const docs=Object.fromEntries(scenario.documents.filter(d=>['D07','D27'].includes(d.id)&&d.kind==='warehouse').map(d=>[d.id,d]));
 const saved=records(state,scenario),live=livePostings(state);
 const pz=docs.D07?recordedJournal(state,scenario,docs.D07,saved,live):null;
 const rw=docs.D27?recordedJournal(state,scenario,docs.D27,saved,live):null;
 const receipt=pz?debitNet(pz.lines,'310'):0,issue=rw?-debitNet(rw.lines,'310'):0;
 const card=state[stockKey]?.scenario_id===scenario.id?state[stockKey]:null;
 const quantityValid=!!pz&&card?.receipt_journal_id===pz.id&&stockQuantity(card.received_units)&&receipt>0&&receipt%card.received_units===0;
 const received=quantityValid?card.received_units:0,unit=quantityValid?receipt/received:0;
 const issueValid=!!rw&&quantityValid&&card?.issue_journal_id===rw.id&&stockQuantity(card.issued_units)&&card.issued_units<=received&&card.issued_units*unit===issue;
 const quantitiesComplete=quantityValid&&(!rw||issueValid);
 return {receipt_verified:!!pz,issue_verified:!!rw,receipt_cents:receipt,issue_cents:issue,balance_cents:receipt-issue,
   receipt_quantity_verified:quantityValid,issue_quantity_verified:issueValid,quantities_complete:quantitiesComplete,
   received_units:quantityValid?received:null,issued_units:issueValid?card.issued_units:null,
   balance_units:quantitiesComplete?received-(issueValid?card.issued_units:0):null,unit_cost_cents:quantityValid?unit:null,
   complete:!!pz&&!!rw&&issueValid,receipt_journal_id:pz?.id||null,issue_journal_id:rw?.id||null};
}
export function withScenarioWarehouseQuantities(state,rawScenario,receivedUnits,issuedUnits=null){
 const scenario=readScenario(rawScenario),view=inspectScenarioWarehouse(state,scenario);
 if(!view?.receipt_verified)throw new Error('Najpierw potwierdź D04 i aktywny PZ D07.');
 if(!stockQuantity(receivedUnits)||view.receipt_cents%receivedUnits!==0)
  throw new Error('Wpisz dodatnią całkowitą liczbę sztuk jednorodnej partii; koszt jednostkowy musi być pełną liczbą groszy.');
 const unit=view.receipt_cents/receivedUnits;
 if(view.issue_verified&&(!stockQuantity(issuedUnits)||issuedUnits>receivedUnits||issuedUnits*unit!==view.issue_cents))
  throw new Error('Ilość RW musi odpowiadać wartości aktywnego D27 i nie przekraczać przyjęcia.');
 if(!view.issue_verified&&issuedUnits!==null)throw new Error('Najpierw potwierdź rozchód D27.');
 return {...state,[stockKey]:{scenario_id:scenario.id,receipt_journal_id:view.receipt_journal_id,
  received_units:receivedUnits,issue_journal_id:view.issue_journal_id,issued_units:issuedUnits}};
}

// Read the gross liability and both actual bank settlements in the same protected
// office. D26 is a contractual amount, not statutory payroll calculation.
export function inspectScenarioPayroll(state,rawScenario){
 const scenario=readScenario(rawScenario);
 if(!protectedMonth(scenario)||damagedJournalList(state)||!Array.isArray(state.bank))return null;
 const docs=Object.fromEntries(scenario.documents.filter(d=>['D24','D25','D26'].includes(d.id)).map(d=>[d.id,d]));
 if(docs.D24?.kind!=='payroll'||docs.D25?.kind!=='bank_out'||docs.D26?.kind!=='bank_out')return null;
 const saved=records(state,scenario),live=livePostings(state),accrual=recordedJournal(state,scenario,docs.D24,saved,live);
 const gross=accrual?debitNet(accrual.lines,'404'):0;
 const validAccrual=!!accrual&&gross>0&&gross===docs.D24.amount_pln*100&&debitNet(accrual.lines,'231')===-gross;
 function settlement(id){
  const doc=docs[id],amount=doc.amount_pln*100;
  if(!validAccrual||doc.date<docs.D24.date||amount<=0)return 0;
  const rows=state.bank.filter(b=>b?.id===id),journals=live.filter(j=>j.source_type==='bank'&&j.source_id===id);
  if(rows.length!==1||rows[0].date!==doc.date||rows[0].amount_cents!==-amount||journals.length!==1)return 0;
  const j=journals[0];
  if(!uniqueJournal(state,j)||j.date!==doc.date||j.scenario_invoice_ref||j.scenario_other_ref||j.scenario_correction_ref||(j.scenario_bank_ref&&j.scenario_bank_ref.doc_id!==id)||
    live.some(x=>x!==j&&claimsOtherDoc(x,id))||!Array.isArray(j.lines)||signature(j.lines)==='invalid'||!checkJournalAttempt(scenario,id,{lines:j.lines.map(l=>({account:l.account,debit_cents:l.debit,credit_cents:l.credit}))}).correct||
    debitNet(j.lines,'231')!==amount||debitNet(j.lines,'130')!==-amount||
    (Array.isArray(state.matches)&&state.matches.some(m=>m?.bank_id===id)))return 0;
  return {amount,journal_id:j.id,date:j.date};
 }
 const netEvidence=settlement('D25'),deductionEvidence=settlement('D26');
 const net=netEvidence?.amount||0,deductions=deductionEvidence?.amount||0,balance=validAccrual?gross-net-deductions:null;
 return {accrual_verified:validAccrual,net_verified:net>0,deductions_verified:deductions>0,
   accrual_journal_id:validAccrual?accrual.id:null,accrual_date:validAccrual?accrual.date:null,
   net_journal_id:netEvidence?.journal_id||null,net_date:netEvidence?.date||null,
   deductions_journal_id:deductionEvidence?.journal_id||null,deductions_date:deductionEvidence?.date||null,
   gross_cents:validAccrual?gross:null,net_paid_cents:net,deductions_paid_cents:deductions,
   balance_cents:balance,employer_cost_cents:validAccrual?gross:null,
   complete:validAccrual&&net>0&&deductions>0&&balance===0};
}


// The protected month contains an advance, a correction and partial payments.
// Its open items must follow the actual active source-linked postings, not the
// ordinary gross-minus-cash helper intended for separate simple exercises.
// Each row remains unknown until ALL its source documents have been verified.
export function inspectProtectedReceivables(state,rawScenario,integrated=null){
 const scenario=readScenario(rawScenario);
 if(!protectedMonth(scenario)||!Array.isArray(state?.invoices)||!Array.isArray(state?.matches)||damagedJournalList(state))return null;
 const audit=integrated||auditIntegratedMonth(scenario,state);
 const verified=new Set(audit.records.filter(r=>r.passed).map(r=>r.doc_id));
 const by=id=>scenario.documents.find(d=>d.id===id);
 const links=state.scenario_invoice_links_v1?.scenario_id===scenario.id?state.scenario_invoice_links_v1.links||{}:{};
 const other=records(state,scenario);
 const acquisition=livePostings(state).find(j=>j.id===other.D06?.journal_id&&j.source_type==='invoice');
 const pairs=[['D04','D19'],['D05','D20'],['D06','D21'],['D08','D22'],['D09','D23'],['D13','D17'],['D15','D18']];
 const rows=pairs.map(([docId,bankId])=>{
  const doc=by(docId),bankDoc=by(bankId),invoiceId=docId==='D06'?acquisition?.source_id:links[docId];
  const invoice=state.invoices.find(i=>i.id===invoiceId),sale=doc?.kind==='sale';
  const bank=Array.isArray(state.bank)?state.bank.find(b=>b.id===bankId):null;
  const amount=doc?.amount_pln*100;
  const advance=docId==='D13'?by('D11'):null,correction=docId==='D15'?by('D16'):null;
  const advanceCents=advance&&verified.has('D11')?advance.amount_pln*100:0;
  const correctionCents=correction&&verified.has('D16')?correction.amount_pln*100:0;
  const dependencies=docId==='D13'?['D11','D12']:docId==='D15'?['D14','D16']:docId==='D04'?['D35']:[];
  const valid=!!invoice&&invoice.status==='issued'&&invoice.kind===(sale?'sale':'purchase')&&
   Number.isSafeInteger(amount)&&amount>0&&invoice.gross_cents===amount&&
   bankDoc?.kind===(sale?'bank_in':'bank_out')&&verified.has(docId)&&verified.has(bankId)&&
   dependencies.every(id=>verified.has(id))&&
   (!correction||correction.corrects_doc_id===docId)&&
   Number.isSafeInteger(bank?.amount_cents)&&bank.amount_cents===bankDoc.amount_pln*100*(sale?1:-1);
  const paid=valid?Math.abs(bank.amount_cents):null;
  const balance=valid?amount-advanceCents+correctionCents-paid:null;
  const complete=valid&&Number.isSafeInteger(balance)&&balance>=0;
  return {doc_id:docId,bank_id:bankId,invoice_id:invoiceId||null,invoice_number:invoice?.number||null,
   kind:sale?'sale':'purchase',gross_cents:valid?amount:null,advance_cents:valid?advanceCents:null,
   correction_cents:valid?correctionCents:null,paid_cents:paid,balance_cents:complete?balance:null,complete};
 });
 // Ordinary optional cash matches are not additional postings. Reject a
 // contradictory old match (including advance or payroll assigned to invoices);
 // retain it for explicit user correction rather than silently deleting it.
 const matchConflicts=state.matches.filter(m=>{
  const row=rows.find(x=>x.bank_id===m?.bank_id);
   const related=state.matches.filter(x=>x?.bank_id===m?.bank_id);
  return !row||!row.invoice_id||row.invoice_id!==m.invoice_id||
   typeof m.id!=='string'||!m.id.trim()||state.matches.filter(x=>x?.id===m.id).length!==1||
   !Number.isSafeInteger(m.amount_cents)||m.amount_cents<=0||
   related.some(x=>!Number.isSafeInteger(x?.amount_cents)||x.amount_cents<=0)||
   (row.complete&&related.reduce((n,x)=>n+x.amount_cents,0)>row.paid_cents);
 });
 const allRows=rows.every(x=>x.complete);
 const receivables=allRows?rows.filter(x=>x.kind==='sale').reduce((n,x)=>n+x.balance_cents,0):null;
 const payables=allRows?rows.filter(x=>x.kind==='purchase').reduce((n,x)=>n+x.balance_cents,0):null;
 const monthLines=livePostings(state).filter(j=>j.date?.slice(0,7)===scenario.month).flatMap(j=>j.lines);
 const ledgerMatches=allRows&&signature(monthLines)!=='invalid'&&
  debitNet(monthLines,'201')===receivables&&-debitNet(monthLines,'202')===payables;
 const complete=ledgerMatches&&matchConflicts.length===0;
 return {rows,complete,ledger_matches:ledgerMatches,conflicting_match_ids:matchConflicts.map(m=>m?.id||null),
  receivables_cents:complete?receivables:null,payables_cents:complete?payables:null};
}
