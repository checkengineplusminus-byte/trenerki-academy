/**
 * Fikcyjny most D01-D36 -> faktury i AKTYWNE dekrety tej samej prywatnej firmy.
 * Manifest oraz jego rozwiązania pozostają w chronionym Supabase.
 * To kontrola pochodzenia dowodu szkoleniowego, NIE kwalifikacja VAT/KSeF/JPK.
 */
import {readScenario,readJournalPractice,readScenarioAnswers,checkScenarioAnswer,readJournalAttempts,checkJournalAttempt} from './simulator-core.js';
import {invoiceTotals,expectedInvoiceLines,livePostings,validDate} from './lab-core-base.js';
import {acquisitionLines} from './assets-core.js';

const damagedJournalList=state=>!Array.isArray(state?.journals)||state.journals.some(j=>!j||typeof j!=='object'||Array.isArray(j));
const supported=doc=>doc.kind==='purchase'||doc.kind==='sale';
const sig=lines=>Array.isArray(lines)&&lines.every(l=>l&&typeof l.account==='string'&&Number.isSafeInteger(l.debit)&&Number.isSafeInteger(l.credit)&&l.debit>=0&&l.credit>=0)?lines.map(l=>String(l.account)+':'+String(l.debit)+':'+String(l.credit)).sort().join('|'):'invalid';
const periodOf=date=>validDate(date)?date.slice(0,7):null;
const preliminaryModel=scenario=>scenario?.tax_model==='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending';
const matchesSource=(invoice,doc,scenario)=>{
 if(!invoice||invoice.status!=='issued'||invoice.kind!==doc.kind||invoice.date!==doc.date)return false;
 const cents=doc.amount_pln*100;
 if(!Number.isSafeInteger(cents)||cents<=0)return false;
 try{
  const amounts=invoiceTotals(invoice);
  return amounts.gross_cents===cents&&amounts.gross_cents===invoice.gross_cents&&
   amounts.net_cents===invoice.net_cents&&amounts.tax_cents===invoice.tax_cents&&(!preliminaryModel(scenario)||amounts.tax_cents===0);
 }catch{return false;}
};
// A saved link is not proof of an unambiguous invoice identity.
function uniqueInvoice(state,id){
 if(typeof id!=='string'||!id.trim()||!Array.isArray(state?.invoices))return null;
 const rows=state.invoices.filter(i=>i?.id===id);
 return rows.length===1?rows[0]:null;
}
const uniqueLink=(links,docId,id)=>Object.entries(links).filter(([key,value])=>key!==docId&&value===id).length===0;
const uniqueJournal=(state,j)=>typeof j?.id==='string'&&!!j.id.trim()&&state.journals.filter(x=>x?.id===j.id).length===1;
const declaresDoc=(j,id)=>[j?.scenario_invoice_ref,j?.scenario_bank_ref,j?.scenario_correction_ref,j?.scenario_other_ref].some(r=>r?.doc_id===id);
const invoiceClaimMatches=(j,doc)=>!j.scenario_bank_ref&&!j.scenario_correction_ref&&!j.scenario_other_ref&&(!j.scenario_invoice_ref||j.scenario_invoice_ref.doc_id===doc.id);
function validateLinkState(state,scenario){
 const candidate=state?.scenario_invoice_links_v1;
 if(candidate==null)return {};
 if(candidate.scenario_id!==scenario.id||!candidate.links||typeof candidate.links!=='object'||
    Array.isArray(candidate.links))return {};
 return candidate.links;
}
/** Jawne przypisanie przez ucznia — nie zapisuje nic bez wywołania istniejącego RPC. */
export function withScenarioInvoiceLink(state,rawScenario,docId,invoiceId){
 const scenario=readScenario(rawScenario);
 if(!Array.isArray(state?.invoices)||damagedJournalList(state))throw new Error('Otwórz kompletne, własne biuro.');
 const doc=scenario.documents.find(d=>d.id===docId&&supported(d));
 if(!doc)throw new Error('Wybierz fakturę zakupu albo sprzedaży z D01–D36.');
 const invoice=uniqueInvoice(state,invoiceId);
 if(!matchesSource(invoice,doc,scenario))throw new Error('Dokument musi być wystawiony, z właściwym rodzajem, datą oraz kwotą BRUTTO równą modelowemu dowodowi Dxx. Nie dobieramy tu automatycznie VAT.');
 const previous=validateLinkState(state,scenario);
 const oldId=previous[docId];
 if(oldId&&oldId!==invoiceId&&livePostings(state).some(j=>j.source_id===oldId||j.source_id===docId||declaresDoc(j,docId)))
  throw new Error('Poprzednia faktura ma aktywny dekret. Wykonaj storno przed zmianą powiązania Dxx.');
 if(Object.entries(previous).some(([other,id])=>other!==docId&&id===invoiceId))
  throw new Error('Jedna faktura nie może być źródłem dwóch różnych dowodów Dxx.');
 return {...state,scenario_invoice_links_v1:{scenario_id:scenario.id,links:{...previous,[docId]:invoiceId}}};
}
/** Model has its own source postings (inventory and advance settlement).
 * A student must solve the reference entry before transferring it; no VAT
 * is inferred. The ordinary invoice and the protected model are distinct. */
function modelLines(scenario,doc){
 if(!preliminaryModel(scenario))return null;
 const lines=readJournalPractice(scenario).entries[doc.id]?.lines;
 if(!Array.isArray(lines)||!lines.length)throw new Error('Brak zweryfikowanego wzorca modelowego.');
 const result=lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}));
 if(doc.id==='D04'&&doc.kind==='purchase'){
  const amount=doc.amount_pln*100;
  const net=account=>result.filter(l=>l.account===account).reduce((n,l)=>n+l.debit-l.credit,0);
  if(!Number.isSafeInteger(amount)||amount<=0||result.some(l=>!['300','202'].includes(l.account)||(l.account==='300'&&l.credit!==0)||(l.account==='202'&&l.debit!==0))||net('300')!==amount||net('202')!==-amount)throw new Error('D04: zakup materiałów wymaga konta 300 i zobowiązania 202, nie kosztu usługi.');
 }
 return result;
}
// The protected January model explicitly settles the advance D11 in D13.
// Derive the amount and accounts from the private manifest, not from public fixtures.
function advanceEvidence(state,scenario,doc){
 if(!preliminaryModel(scenario)||doc.id!=='D13'||doc.kind!=='sale')return true;
 const finalLines=modelLines(scenario,doc);
 if(finalLines.some(l=>!['201','700','840'].includes(l.account)||(l.account==='700'&&l.debit!==0)||(l.account==='840'&&l.credit!==0)))return false;
 const revenue=finalLines.filter(l=>l.account==='700').reduce((sum,l)=>sum+l.credit-l.debit,0);
 if(!Number.isSafeInteger(revenue)||revenue!==doc.amount_pln*100)return false;
 const used=finalLines.filter(l=>l.account==='840').reduce((sum,l)=>sum+l.debit-l.credit,0);
 if(!Number.isSafeInteger(used)||used<0)return false;
 const receivable=finalLines.filter(l=>l.account==='201').reduce((sum,l)=>sum+l.debit-l.credit,0);
 if(!Number.isSafeInteger(receivable)||receivable!==doc.amount_pln*100-used||receivable<0)return false;
 const receivableDebit=finalLines.filter(l=>l.account==='201').reduce((sum,l)=>sum+l.debit,0);
 const receivableCredit=finalLines.filter(l=>l.account==='201').reduce((sum,l)=>sum+l.credit,0);
 if(!((receivableDebit===receivable&&receivableCredit===0)||(receivableDebit===doc.amount_pln*100&&receivableCredit===used)))return false;
 if(used===0)return !scenario.documents.some(d=>d.id==='D11'&&d.kind==='bank_in'&&d.amount_pln>0);
 const advance=scenario.documents.find(d=>d.id==='D11'&&d.kind==='bank_in');
 if(!advance||advance.date>doc.date||advance.amount_pln*100!==used)return false;
 const expected=readJournalPractice(scenario).entries[advance.id]?.lines;
 if(!Array.isArray(expected))return false;
 const advanceLines=expected.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}));
 const credit=advanceLines.filter(l=>l.account==='840').reduce((sum,l)=>sum+l.credit-l.debit,0);
 const bankDebit=advanceLines.filter(l=>l.account==='130').reduce((sum,l)=>sum+l.debit-l.credit,0);
 if(credit!==used||bankDebit!==used||advanceLines.some(l=>!['130','840'].includes(l.account)||(l.account==='130'&&l.credit!==0)||(l.account==='840'&&l.debit!==0)))return false;
 const rows=Array.isArray(state?.bank)?state.bank.filter(b=>b?.id===advance.id):[];
 const entries=Array.isArray(state?.journals)?livePostings(state).filter(j=>j.source_type==='bank'&&j.source_id===advance.id):[];
 return rows.length===1&&rows[0].date===advance.date&&rows[0].amount_cents===used&&
  entries.length===1&&uniqueJournal(state,entries[0])&&entries[0].date===advance.date&&sig(entries[0].lines)===sig(advanceLines)&&
  !entries[0].scenario_invoice_ref&&!entries[0].scenario_correction_ref&&!entries[0].scenario_other_ref&&
  (!entries[0].scenario_bank_ref||entries[0].scenario_bank_ref.doc_id===advance.id)&&
  !livePostings(state).some(j=>j!==entries[0]&&(j.source_id===advance.id||declaresDoc(j,advance.id)));
}
export function scenarioInvoiceModelLines(state,rawScenario,invoice,entry=null){
 if(!rawScenario||damagedJournalList(state))return null;
 try{
  const scenario=readScenario(rawScenario);
  const stored=uniqueInvoice(state,invoice?.id);
  if(!preliminaryModel(scenario)||!stored)return null;
  const links=validateLinkState(state,scenario);
  const docs=scenario.documents.filter(d=>supported(d)&&links[d.id]===invoice.id);
  if(docs.length!==1||!uniqueLink(links,docs[0].id,invoice.id)||!matchesSource(invoice,docs[0],scenario)||!matchesSource(stored,docs[0],scenario))return null;
  if(entry&&(entry.date!==docs[0].date||!invoiceClaimMatches(entry,docs[0])))return null;
  if(!advanceEvidence(state,scenario,docs[0]))return null;
  return modelLines(scenario,docs[0]);
 }catch{return null;}
}
export function withScenarioInvoicePosting(state,rawScenario,docId){
 const scenario=readScenario(rawScenario),doc=scenario.documents.find(d=>d.id===docId&&supported(d));
 if(!preliminaryModel(scenario)||!doc||!Array.isArray(state?.invoices)||damagedJournalList(state))
  throw new Error('Wybierz źródło faktury z chronionego modelu D01–D36.');
 const links=validateLinkState(state,scenario),invoiceId=links[doc.id],invoice=uniqueInvoice(state,invoiceId);
 if(!uniqueLink(links,doc.id,invoiceId))throw new Error('Jedna faktura nie może być źródłem dwóch różnych dowodów Dxx.');
 if(!matchesSource(invoice,doc,scenario))throw new Error('Najpierw powiąż zgodną fakturę modelową. W tym miesiącu nie rozliczamy VAT.');
 const attempt=readJournalAttempts(state,scenario)[doc.id];
 if(!checkScenarioAnswer(doc,readScenarioAnswers(state)[doc.id]).correct||
    !checkJournalAttempt(scenario,doc.id,attempt).correct)
  throw new Error('Najpierw samodzielnie rozpoznaj dowód i poprawnie wykonaj jego dekretację.');
 if(livePostings(state).some(j=>j.source_id===invoiceId||j.source_id===doc.id||declaresDoc(j,doc.id)))
  throw new Error('Faktura ma już aktywny dekret. Sprawdź go lub wykonaj storno; nie księguj dwa razy.');
 const lines=attempt.lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}));
 if(sig(lines)!==sig(modelLines(scenario,doc)))throw new Error('Dekret nie odpowiada modelowi.');
 if(!advanceEvidence(state,scenario,doc))throw new Error('Najpierw zaimportuj i prawidłowo zaksięguj zaliczkę D11; faktura D13 rozlicza tę zaliczkę.');
 let n=1;while(state.journals.some(j=>j.id==='SC_INV_'+doc.id+'_'+n))n++;
 const journal={id:'SC_INV_'+doc.id+'_'+n,date:doc.date,status:'posted',source_type:'invoice',source_id:invoiceId,
  memo:'Model D01–D36 '+doc.id+' — własna poprawna dekretacja',scenario_invoice_ref:{doc_id:doc.id},lines};
 return {...state,journals:[...state.journals,journal]};
}
/** Wyłącznie odczyt: 6 przykładowych dokumentów (lub tyle, ile definiuje manifest). */
export function inspectScenarioInvoiceBridge(state,rawScenario,period=null){
 if(!rawScenario)return {passed:false,status:'not_tested',matched:0,total:0,issues:[],verified_doc_ids:[]};
 let scenario;
 try{scenario=readScenario(rawScenario);}
 catch{return {passed:false,status:'not_tested',matched:0,total:0,issues:[{code:'scenario_invoice_manifest_invalid',invoice:'D01–D36'}],verified_doc_ids:[]};}
 if(damagedJournalList(state))return {passed:false,status:'needs_work',matched:0,total:scenario.documents.filter(supported).length,issues:[{code:'scenario_invoice_journal_list_invalid',invoice:'Dxx'}],verified_doc_ids:[]};
 const docs=scenario.documents.filter(supported),links=validateLinkState(state,scenario),
  invoices=Array.isArray(state?.invoices)?state.invoices:[],
  posted=Array.isArray(state?.journals)?livePostings(state):[];
 const issues=[],verified_doc_ids=[],seenInvoices=new Set();
 for(const doc of docs){
  const id=links[doc.id],inv=uniqueInvoice({invoices},id);
  if(typeof id!=='string'||!id||!matchesSource(inv,doc,scenario)||periodOf(doc.date)!==period){
   issues.push({code:'scenario_invoice_source_not_linked_or_mismatch',invoice:doc.id});continue;
  }
  if(seenInvoices.has(id)||!uniqueLink(links,doc.id,id)){
   issues.push({code:'scenario_invoice_reused_for_two_documents',invoice:doc.id});continue;
  }
  seenInvoices.add(id);
  const journals=posted.filter(j=>j.source_type==='invoice'&&j.source_id===id);
  if(journals.length!==1||!uniqueJournal(state,journals[0])||journals[0].date!==doc.date||periodOf(journals[0].date)!==period||
     !invoiceClaimMatches(journals[0],doc)||posted.some(j=>j!==journals[0]&&(j.source_id===id||j.source_id===doc.id||declaresDoc(j,doc.id)))){
   issues.push({code:'scenario_invoice_posting_missing_duplicate_or_wrong_date',invoice:doc.id});continue;
  }
  let expected;
  try{
   if(preliminaryModel(scenario))expected=modelLines(scenario,doc);
   else if(inv.kind==='purchase'&&journals[0].asset_action==='acquire'){
    const asset=(Array.isArray(state?.assets)?state.assets:[]).find(a=>
      a.id===journals[0].asset_id&&a.invoice_id===id&&a.status==='active');
    expected=asset?acquisitionLines(asset,state):null;
   }else expected=expectedInvoiceLines(inv);
  }catch{expected=null;}
  if(!expected||sig(expected)!==sig(journals[0].lines)){
   issues.push({code:'scenario_invoice_posting_accounts_or_amount_mismatch',invoice:doc.id});continue;
  }
  if(!advanceEvidence(state,scenario,doc)){
   issues.push({code:'scenario_invoice_advance_source_missing_or_mismatch',invoice:doc.id});continue;
  }
  verified_doc_ids.push(doc.id);
 }
 const passed=docs.length>0&&verified_doc_ids.length===docs.length&&issues.length===0;
 return {passed,status:!docs.length?'not_tested':passed?'verified_training_sources':'needs_work',
  matched:verified_doc_ids.length,total:docs.length,issues,verified_doc_ids};
}
