/**
 * Szkoleniowy PRZEGLĄD przygotowania rozliczenia jednego miesiąca.
 * Wyłącznie odczyt własnego, fikcyjnego biura. Nie tworzy JPK, pliku KSeF,
 * autentycznego UPO, deklaracji ani żądania HTTP do administracji.
 * Liczby to założenia istniejącego modelu, NIE kwalifikacja podatkowa.
 */
import {invoiceTotals,expectedInvoiceLines,livePostings,validDate} from './lab-core-base.js';
import {auditCompanyLifecycle} from './lifecycle-audit.js';
import {readScenario,readJournalPractice,readScenarioAnswers,checkScenarioAnswer,readJournalAttempts,checkJournalAttempt} from './simulator-core.js';
import {acquisitionLines,assetFacts} from './assets-core.js';
import {normalizeIdentity} from './identity-core.js';
import {inspectScenarioInvoiceBridge,scenarioInvoiceModelLines} from './scenario-invoice-bridge.js';
import {inspectScenarioCorrectionBridge} from './scenario-correction-bridge.js';
import {inspectScenarioUnlinkedSources} from './scenario-unlinked-sources.js';

const monthOf=date=>typeof date==='string'&&/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(date)?date.slice(0,7):null;
const signature=lines=>lines.map(l=>l.account+':'+l.debit+':'+l.credit).sort().join('|');
const total=(items,pick)=>items.reduce((n,item)=>n+pick(item),0);
const isMoney=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000000;
const bankClaimMatches=(j,doc)=>!j.scenario_invoice_ref&&!j.scenario_other_ref&&!j.scenario_correction_ref&&(!j.scenario_bank_ref||j.scenario_bank_ref.doc_id===doc.id);
const claimsBankDoc=(j,id)=>j?.source_id===id||[j?.scenario_invoice_ref,j?.scenario_other_ref,j?.scenario_correction_ref,j?.scenario_bank_ref].some(r=>r?.doc_id===id);


/**
 * Pierwszy most D01-D36 -> biuro. Każdy fikcyjny dowód Dxx banku
 * musi być importowany z tym samym ID, datą i kwotą i mieć dokładnie
 * jeden aktywny, zbilansowany dekret 130 w tym samym okresie.
 */
export function inspectScenarioBankBridge(state,rawScenario,period){
 if(!rawScenario)return {passed:false,status:'not_tested',matched:0,total:0,issues:[]};
 let docs;
 try{docs=readScenario(rawScenario).documents.filter(d=>d.kind==='bank_in'||d.kind==='bank_out');}
 catch{return {passed:false,status:'not_tested',matched:0,total:0,
  issues:[{code:'scenario_bank_manifest_not_verified',invoice:'D01-D36'}]};}
 if(!period||!docs.length)return {passed:false,status:'not_tested',matched:0,total:docs.length,issues:[]};
 let reference;
 try{reference=readJournalPractice(rawScenario);}
 catch{return {passed:false,status:'not_tested',matched:0,total:docs.length,
   issues:[{code:'scenario_bank_reference_not_verified',invoice:'D01-D36'}]};}
 const issues=[],bank=Array.isArray(state?.bank)?state.bank:[],
       journals=Array.isArray(state?.journals)?livePostings(state):[];
 let matched=0;
 for(const doc of docs){
  const signed=(doc.kind==='bank_in'?1:-1)*doc.amount_pln*100;
  if(!isMoney(doc.amount_pln*100)||doc.amount_pln<=0||!validDate(doc.date)||doc.date.slice(0,7)!==period){
   issues.push({code:'scenario_bank_amount_or_period_invalid',invoice:doc.id});continue;
  }
  const rows=bank.filter(b=>b?.id===doc.id);
  if(rows.length!==1||rows[0].date!==doc.date||rows[0].amount_cents!==signed){
   issues.push({code:'scenario_bank_csv_missing_duplicate_or_mismatch',invoice:doc.id});continue;
  }
  const entries=journals.filter(j=>j.source_type==='bank'&&j.source_id===doc.id);
  if(entries.length!==1||typeof entries[0].id!=='string'||!entries[0].id.trim()||state.journals.filter(j=>j?.id===entries[0].id).length!==1||entries[0].date!==doc.date||!Array.isArray(entries[0].lines)){
   issues.push({code:'scenario_bank_journal_missing_duplicate_or_period',invoice:doc.id});continue;
  }
  if(!bankClaimMatches(entries[0],doc)||journals.some(j=>j!==entries[0]&&claimsBankDoc(j,doc.id))){
   issues.push({code:'scenario_bank_conflicting_source_claim',invoice:doc.id});continue;
  }
  const lines=entries[0].lines;
  if(lines.some(l=>!l||typeof l!=='object'||typeof l.account!=='string')){
   issues.push({code:'scenario_bank_ledger_130_mismatch',invoice:doc.id});continue;
  }
  const bankLines=lines.filter(l=>l.account==='130');
  const balanced=lines.length>=2&&lines.every(l=>
   Number.isSafeInteger(l.debit)&&Number.isSafeInteger(l.credit)&&
   l.debit>=0&&l.credit>=0&&((l.debit>0)!==(l.credit>0)))&&
   lines.reduce((v,l)=>v+l.debit,0)===lines.reduce((v,l)=>v+l.credit,0);
  if(!balanced||bankLines.length!==1||
     bankLines[0].debit!==(signed>0?signed:0)||
     bankLines[0].credit!==(signed<0?-signed:0)){
   issues.push({code:'scenario_bank_ledger_130_mismatch',invoice:doc.id});continue;
  }
  // Kwota na 130 nie dowodzi prawidlowych kont Wn/Ma. Pelny dekret
  // musi odpowiadac chronionemu wzorcowi Dxx, bez publikacji tresci.
  const expected=reference.entries[doc.id]?.lines;
  if(!Array.isArray(expected)||signature(lines)!==signature(expected.map(l=>({
   account:l.account,debit:l.debit_cents,credit:l.credit_cents
  })))){
   issues.push({code:'scenario_bank_source_accounts_or_amount_mismatch',invoice:doc.id});
   continue;
  }
  matched++;
 }
 const passed=issues.length===0&&matched===docs.length;
 return {passed,status:passed?'verified_training_sources':'needs_work',
  matched,total:docs.length,issues};
}

/** Transfer only the learner's independently correct entry, never an answer key.
 * The CSV row must already exist. This does not settle invoices or taxes. */
export function withScenarioBankPosting(state,rawScenario,docId){
 const scenario=readScenario(rawScenario);
 const doc=scenario.documents.find(d=>d.id===docId&&['bank_in','bank_out'].includes(d.kind));
 if(!doc||!Array.isArray(state?.bank)||!Array.isArray(state?.journals))
  throw new Error('Wybierz dowód bankowy D01–D36 i otwórz własne biuro.');
 const signed=(doc.kind==='bank_in'?1:-1)*doc.amount_pln*100;
 const rows=state.bank.filter(b=>b?.id===doc.id);
 if(!isMoney(doc.amount_pln*100)||doc.amount_pln<=0||!validDate(doc.date)||rows.length!==1||rows[0].date!==doc.date||rows[0].amount_cents!==signed)
  throw new Error('Najpierw zaimportuj właściwy wiersz CSV: zgodne ID, data i kwota.');
 const attempts=readJournalAttempts(state,scenario),answer=readScenarioAnswers(state)[doc.id];
 if(!checkScenarioAnswer(doc,answer).correct||!checkJournalAttempt(scenario,doc.id,attempts[doc.id]).correct)
  throw new Error('Najpierw samodzielnie poprawnie rozpoznaj i zadekretuj ten dowód w ćwiczeniu D01–D36.');
 if(livePostings(state).some(j=>claimsBankDoc(j,doc.id)))
  throw new Error('Istnieje aktywny dekret tego przelewu. Nie księguj dwukrotnie; w razie błędu wykonaj storno.');
 const lines=attempts[doc.id].lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}));
 const bankLines=lines.filter(l=>l.account==='130');
 if(bankLines.length!==1||bankLines[0].debit!==Math.max(0,signed)||bankLines[0].credit!==Math.max(0,-signed))
  throw new Error('Zapis Wn/Ma nie odpowiada operacji bankowej.');
 let n=1,id='SC_BANK_'+doc.id+'_'+n;
 while(state.journals.some(j=>j.id===id)){n++;id='SC_BANK_'+doc.id+'_'+n;}
 return {...state,journals:[...state.journals,{id,status:'posted',source_type:'bank',source_id:doc.id,date:doc.date,
  memo:'Dekret szkoleniowy '+doc.id+' z własnej poprawnej próby',scenario_bank_ref:{doc_id:doc.id},lines}]};
}

const MONTH_CLOSE_GUIDANCE = Object.freeze([
 ["company_opening","Karta firmy","Otwórz kartę fikcyjnej firmy. Uzupełnij nazwę, identyfikatory ćwiczeniowe, rodzaj ewidencji i status VAT; nie zgłaszaj nic do urzędu.","start","/dane-biura"],
 ["period","Wybór okresu","Wystaw co najmniej jedną fikcyjną fakturę sprzedaży i zakupu z tego samego miesiąca. Pamiętaj, że płatność może być późniejsza.","invoices",null],
 ["calendar_dates","Daty dokumentów","Popraw nieistniejące dni i daty wszystkich faktur, wierszy CSV i zatwierdzonych dekretów. Nie zmieniaj dat wyłącznie po to, by uzyskać zielony wynik.","invoices",null],
 ["sources","Faktury źródłowe","Wystaw dokument sprzedaży i zakupu na dane tej samej firmy ćwiczeniowej; przejdź do Dziennika dopiero po zapisaniu dowodów.","invoices",null],
 ["company_invoice_identity","Dane firmy na fakturach","Sprawdź migawkę danych własnego podmiotu na każdej fakturze. Nie zatwierdzaj dokumentów bez jednoznacznie ustalonej strony.","invoices",null],
 ["source_identity","Unikalne źródła","Sprawdź identyfikator dokumentu, numer i wystawcę. U różnych dostawców numer zakupu może się powtarzać; w ramach jednej serii sprzedaży własnej firmy — nie.","invoices",null],
 ["annual_source_identity","Numeracja roczna","Zestaw faktury z innymi miesiącami fikcyjnego roku i usuń konflikt numerów sprzedaży lub powtórzone identyfikatory źródeł.","invoices",null],
 ["invoice_posting","Księgowanie faktur","W Dzienniku dodaj dokładnie jeden poprawny dekret dla każdej wystawionej faktury. Zakup środka trwałego rozlicz w odpowiedniej kartotece.","journal",null],
 ["ledger","Bilans Wn i Ma","Sprawdź każdy zatwierdzony dekret: suma strony Wn musi być równa sumie strony Ma, a data musi dotyczyć właściwego okresu.","journal",null],
 ["vat_model_vs_ledger","VAT w modelu","Uzgodnij kontrolne wartości VAT z fikcyjnych faktur oraz kont 221 i 222. Nie traktuj symulowanej kwoty jako ustawowego zobowiązania.","journal",null],
 ["bank","Wyciąg i księga bankowa","Zaimportuj fikcyjny wyciąg CSV. Porównaj go z ruchem na koncie 130 w tym samym miesiącu.","bank",null],
 ["bank_sources","Każdy przelew osobno","Dla każdego wiersza CSV sprawdź źródłowy identyfikator, dokładną datę, kwotę i jeden aktywny dekret 130. Sama zgodna suma banku nie wystarczy.","bank",null],
 ["receivables","Rozrachunki","Połącz przelewy z właściwymi fakturami. Nie księguj wpływu ze sprzedaży jako drugiego przychodu.","matches",null],
 ["payroll_assets","Płace i majątek","Dokończ kartoteki dwóch fikcyjnych pracowników, listy płac, wypłaty i zakończenie umowy; następnie sprawdź zakup, odpis i sprzedaż majątku.","payroll","/majatek-ksiegowy"],
 ["scenario_bank_ledger","Połączenie D01–D36 z bankiem","Pobierz wyciąg scenariusza D01–D36, zaimportuj go do tego samego biura i połącz wszystkie pozycje z prawidłowymi dekretami.","bank",null],
 ["scenario_invoice_ledger","Połączenie D01–D36 z fakturami","Dla każdego dowodu kupna i sprzedaży scenariusza wskaż fakturę z tego okresu oraz jej aktywny dekret w Dzienniku.","invoices",null],
 ["scenario_correction_ledger","Korekta D01–D36","Powiąż korektę z dokumentem pierwotnym i wykonaj osobny poprawny dekret; nie traktuj korekty jako nowej niezależnej sprzedaży.","journal",null],
 ["scenario_other_source_links","Pozostałe dowody D01–D36","Otwórz kartę pozostałych dowodów. Przenieś własne poprawne dekrety albo powiąż istniejące wpisy i uzasadnij brak księgowania dla dokumentów formalnych.","simulator",null],
 ["scenario_same_period","Jeden wspólny miesiąc","Rozwiąż 36 decyzji i kontroli scenariusza. Daty faktur, banku, płac, majątku i wzorca muszą dotyczyć tego samego miesiąca.","simulator",null],
]);

function nextMonthActions(checks,protectedOffice=false){
 const unresolved=new Set(checks.filter(c=>!c.passed).map(c=>c.key));
 return MONTH_CLOSE_GUIDANCE.filter(([key])=>unresolved.has(key)).map(([key,title,instruction,tab,href])=>{
  if(protectedOffice&&key==='payroll_assets')return {key,title:'Płace, magazyn i majątek D01–D36',instruction:'W tym samym biurze uzgodnij D24–D26, przyjęcie D06 i odpisy D28/D29 oraz kartotekę materiałów D04/D07/D27. Nie powielaj zapisów w dodatkowych ćwiczeniach.',tab:'simulator',href:null};
  return {key,title,instruction,tab,href};
 });
}

export function taxCloseTrainingAudit(raw,scenario=null){
 const state=raw||{},lifecycle=auditCompanyLifecycle(state,scenario);
 const period=lifecycle.period_scope.month,issued=(Array.isArray(state.invoices)?state.invoices:[])
   .filter(i=>i&&i.status==='issued'&&['sale','purchase'].includes(i.kind)&&!!period&&monthOf(i.date)===period);
 const posted=Array.isArray(state.journals)?livePostings(state):[];
 const issues=[],review_notes=[],totals={sale_net_cents:0,sale_vat_cents:0,purchase_net_cents:0,purchase_vat_cents:0};
 let correctPostings=0;
 for(const i of issued){
  try{
   const t=invoiceTotals(i);
   if(![t.net_cents,t.tax_cents,t.gross_cents].every(isMoney)||
      t.net_cents!==i.net_cents||t.tax_cents!==i.tax_cents||t.gross_cents!==i.gross_cents)
    throw new Error('kwoty nie odpowiadają pozycjom dokumentu');
   if(i.kind==='sale'){totals.sale_net_cents+=t.net_cents;totals.sale_vat_cents+=t.tax_cents;}
   else{totals.purchase_net_cents+=t.net_cents;totals.purchase_vat_cents+=t.tax_cents;}
   const j=posted.filter(x=>x.source_type==='invoice'&&x.source_id===i.id);
   if(j.length!==1||monthOf(j[0].date)!==period){
    issues.push({code:'invoice_posting_missing_or_duplicate',invoice:i.number||i.id});continue;
   }
   const acquisition=j[0].asset_action==='acquire'&&i.kind==='purchase';
   if(acquisition){
    const asset=(Array.isArray(state.assets)?state.assets:[]).find(a=>
      a.id===j[0].asset_id&&a.invoice_id===i.id&&a.status==='active');
    if(!asset||signature(j[0].lines)!==signature(acquisitionLines(asset,state))){
     issues.push({code:'asset_acquisition_posting_mismatch',invoice:i.number||i.id});continue;
    }
    // Zakup majątku poprawny w tym modelu nie jest zwykłym kosztem usługi.
    // Ujęcie prawa do odliczenia podatku VAT wymaga osobnej recenzji człowieka.
    correctPostings++;
    review_notes.push('Zakup majątku '+(i.number||i.id)+': dekret 010/221/202 zgodny z kartą; odliczenie VAT wymaga recenzji.');
    continue;
   }
   if(signature(j[0].lines)!==signature(scenarioInvoiceModelLines(state,scenario,i,j[0])||expectedInvoiceLines(i))){
    issues.push({code:'invoice_journal_mismatch',invoice:i.number||i.id});continue;
   }
   correctPostings++;
  }catch{
   issues.push({code:'invalid_invoice_amounts',invoice:i.number||i.id});
  }
 }
 // ISO pasujące do miesiąca może być datą niemożliwą (np. 31 listopada).
 // Odrzucamy takie dowody, wyciągi oraz zatwierdzone dekrety bez ingerencji w dane.
 const sourceDateIssues=[];
 const allSourceInvoices=Array.isArray(state.invoices)?state.invoices.filter(i=>
  i?.status==='issued'&&['sale','purchase'].includes(i.kind)):[];
 for(const i of allSourceInvoices)if(!validDate(i.date))
  sourceDateIssues.push({code:'source_invoice_invalid_calendar_date',invoice:i.number||i.id||'(brak ID)'});
 for(const row of (Array.isArray(state.bank)?state.bank:[]))if(!validDate(row?.date))
  sourceDateIssues.push({code:'bank_invalid_calendar_date',invoice:row?.id||'(brak ID)'});
 for(const j of posted)if(!validDate(j?.date))
  sourceDateIssues.push({code:'posted_journal_invalid_calendar_date',invoice:j?.id||'(brak ID)'});
 const periodPostings=posted.filter(j=>monthOf(j.date)===period);
 // Identyfikator dekretu nie może być ponownie użyty, nawet przez szkic
 // lub zapis z innego miesiąca. Inaczej źródło i storno są niejednoznaczne.
 const journalHistory=Array.isArray(state.journals)?state.journals:[];
 const ledgerIdentityIssues=periodPostings.filter(j=>typeof j.id!=='string'||!j.id.trim()||
  journalHistory.filter(x=>x?.id===j.id).length!==1).map(j=>({
  code:'period_journal_id_missing_or_duplicate',invoice:j.id||'(brak ID)'
 }));
 const ledgerBalanced=ledgerIdentityIssues.length===0&&periodPostings.length>0&&periodPostings.every(j=>{
  if(!Array.isArray(j.lines)||!j.lines.length)return false;
  if(j.lines.some(l=>!l||!isMoney(l.debit)||!isMoney(l.credit)||
   ((l.debit>0)===(l.credit>0))))return false;
  const debit=total(j.lines,l=>l.debit),credit=total(j.lines,l=>l.credit);
  return Number.isSafeInteger(debit)&&Number.isSafeInteger(credit)&&debit===credit;
 });
 const bank=Array.isArray(state.bank)?state.bank.filter(b=>monthOf(b.date)===period):[];
 const bankStatementCents=total(bank,b=>b.amount_cents);
 const bankLedgerCents=total(periodPostings,j=>total(j.lines,l=>l.account==='130'?l.debit-l.credit:0));
 const bankBalanced=bank.length>0&&Number.isSafeInteger(bankStatementCents)&&
  Number.isSafeInteger(bankLedgerCents)&&bankStatementCents===bankLedgerCents;
 // The aggregate on account 130 can balance even when a CSV row was never posted:
 // a compensating manual journal or two wrong bank postings could hide the gap.
 // Audit every fictional CSV row against exactly one effective, dated source journal.
 const bankCoverageIssues=[],bankIds=new Set();
 const allBankRows=Array.isArray(state.bank)?state.bank:[];
 const bankIdCounts=new Map();
 for(const row of allBankRows)if(typeof row?.id==='string'&&row.id.trim()){
  bankIdCounts.set(row.id,(bankIdCounts.get(row.id)||0)+1);
 }
 if(period){
  for(const row of bank){
   const id=typeof row?.id==='string'?row.id:'';
   if(!id.trim()||bankIdCounts.get(id)!==1||bankIds.has(id)||!Number.isSafeInteger(row.amount_cents)||
      row.amount_cents===0||Math.abs(row.amount_cents)>1000000000000){
    bankCoverageIssues.push({code:'invalid_or_duplicate_bank_row',invoice:id||'(brak ID)'});
    continue;
   }
   bankIds.add(id);
   const sourceEntries=posted.filter(j=>j.source_type==='bank'&&j.source_id===id);
   if(sourceEntries.length!==1){
    bankCoverageIssues.push({code:'bank_row_missing_or_duplicate_posting',invoice:id});
    continue;
   }
   const entry=sourceEntries[0];
   const bankLines=Array.isArray(entry.lines)?entry.lines.filter(l=>l.account==='130'):[];
   // Nie zaliczamy przeksięgowania z inną datą w obrębie tego samego miesiąca.
   if(entry.date!==row.date||bankLines.length!==1||
      bankLines[0].debit!==Math.max(0,row.amount_cents)||
      bankLines[0].credit!==Math.max(0,-row.amount_cents)){
    bankCoverageIssues.push({code:'bank_source_amount_or_period_mismatch',invoice:id});
   }
  }
  for(const entry of periodPostings){
   if(Array.isArray(entry.lines)&&entry.lines.some(l=>l.account==='130')&&
      (entry.source_type!=='bank'||!bankIds.has(entry.source_id))){
    bankCoverageIssues.push({code:'bank_ledger_entry_without_period_csv',invoice:entry.id||'(brak ID)'});
   }
  }
 }
 const bankCovered=bank.length>0&&bankCoverageIssues.length===0&&bankIds.size===bank.length;
 // Wynik i płynność są dwoma RÓŻNYMI odczytami tego samego okresu.
 // Wartości z modelowego planu kont, bez uznawania ich za podstawę PIT/CIT/VAT.
 const periodMovement=account=>total(periodPostings,j=>
  total(Array.isArray(j.lines)?j.lines:[],l=>l.account===account?l.debit-l.credit:0));
 const revenueCents=-periodMovement('700');
 const expenseCents=['400','401','404','751','761'].reduce((n,account)=>n+periodMovement(account),0);
 const resultCents=revenueCents-expenseCents;
 const cashInCents=total(bank,row=>Math.max(0,row.amount_cents));
 const cashOutCents=total(bank,row=>Math.max(0,-row.amount_cents));
 const moneyInputsSafe=[revenueCents,expenseCents,resultCents,cashInCents,cashOutCents]
  .every(Number.isSafeInteger);
 // Spójny wykaz dokumentów źródłowych dla fikcyjnego zamknięcia i recenzji.
 // Numery zakupów od różnych dostawców mogą się powtarzać.
 const sourceIdentityIssues=[],sourceIds=new Set(),documentKeys=new Set();
 const source_inventory=issued.map(i=>{
  const id=typeof i.id==='string'?i.id.trim():'';
  const number=typeof i.number==='string'?i.number.trim():'';
  // Sprzedawca wystawia dokumenty we WŁASNEJ jednej firmie ćwiczeniowej.
  // Nie wolno obejść unikalności numeru przez zmianę opisu sprzedawcy.
  // Przy zakupach numer może powtórzyć się u dwóch różnych dostawców.
  const party=i.kind==='sale'?'__own_company__':String(i.party??'').trim();
  if(!id||sourceIds.has(id))sourceIdentityIssues.push({code:'source_id_missing_or_duplicate',invoice:number||id||'(brak ID)'});
  if(id)sourceIds.add(id);
  if(!number)sourceIdentityIssues.push({code:'source_invoice_number_missing',invoice:id||'(brak ID)'});
  if(i.kind==='purchase'&&!party)sourceIdentityIssues.push({code:'source_purchase_supplier_missing',invoice:number||id||'(brak ID)'});
  if(number&&party){
   const key=[i.kind,party.toLocaleLowerCase('pl-PL'),number.toLocaleLowerCase('pl-PL')].join('|');
   if(documentKeys.has(key))sourceIdentityIssues.push({code:'source_invoice_number_duplicate_for_party',invoice:number});
   documentKeys.add(key);
  }
  let amounts=null;
  try{const v=invoiceTotals(i);
   if(v.net_cents===i.net_cents&&v.tax_cents===i.tax_cents&&v.gross_cents===i.gross_cents)amounts=v;
  }catch{}
  return {id,number,kind:i.kind,date:i.date,
   net_cents:amounts?.net_cents??null,vat_cents:amounts?.tax_cents??null,
   gross_cents:amounts?.gross_cents??null,
   journal_count:posted.filter(j=>j.source_type==='invoice'&&j.source_id===i.id).length,
   legal_qualification:'not_tested'};
 });
 // Zamknięcie listopada nie może ukryć drugiej faktury z tym samym numerem
 // wystawionej w październiku tej samej fikcyjnej firmy. Zakup tego samego
 // numeru od INNEGO dostawcy pozostaje dozwolony; to kontrola ewidencji,
 // a nie urzędowe potwierdzenie numeracji faktur.
 const annualSourceIssues=[],annualIds=new Set(),annualNumbers=new Set();
 if(period){
  const year=period.slice(0,4);
  for(const i of allSourceInvoices){
   if(!validDate(i.date)||i.date.slice(0,4)!==year)continue;
   const id=typeof i.id==='string'?i.id.trim():'';
   if(id){
    if(annualIds.has(id))annualSourceIssues.push({code:'annual_invoice_id_duplicate',invoice:id});
    annualIds.add(id);
   }
   const number=typeof i.number==='string'?i.number.trim().toLocaleLowerCase('pl-PL'):'';
   if(!number)continue;
   const party=i.kind==='sale'?'__own_company__':String(i.party??'').trim().toLocaleLowerCase('pl-PL');
   if(!party)continue;
   const key=[i.kind,party,number].join('|');
   if(annualNumbers.has(key))annualSourceIssues.push({code:'annual_invoice_number_duplicate',invoice:i.number});
   annualNumbers.add(key);
  }
 }
 // Pusty lub tylko częściowo zadekretowany miesiąc nie ma wyniku 0 zł.
 // Nie ukrywamy braku dowodów pod arytmetycznie poprawną sumą pustych tablic.
 const sourceAmountsReady=issued.length>0&&correctPostings===issued.length&&
   issues.length===0&&sourceDateIssues.length===0&&sourceIdentityIssues.length===0&&
   annualSourceIssues.length===0&&Object.values(totals).every(Number.isSafeInteger);
 const financialEvidencePresent=!!period&&sourceAmountsReady&&periodPostings.length>0&&
   bank.length>0&&moneyInputsSafe&&ledgerBalanced&&bankBalanced&&bankCovered;
 const trainingResult={
  revenue_cents:financialEvidencePresent?revenueCents:null,
  expense_cents:financialEvidencePresent?expenseCents:null,
  profit_or_loss_cents:financialEvidencePresent?resultCents:null,
  result_label:!financialEvidencePresent?'brak wiarygodnego wyniku okresu':
   resultCents<0?'strata modelowa':resultCents>0?'zysk modelowy':'wynik zerowy',
  bank_inflow_cents:financialEvidencePresent?cashInCents:null,
  bank_outflow_cents:financialEvidencePresent?cashOutCents:null,
  bank_net_movement_cents:financialEvidencePresent?cashInCents-cashOutCents:null,
  status:'incomplete_model', // ostateczna ocena dopiero po sprawdzeniu wszystkich mostów
  explanation:'Wynik modelu: konto 700 minus 400/401/404/751/761. Przepływ banku: wpływy minus wypływy CSV. Brak zweryfikowanych źródeł oznacza BRAK DANYCH, nie zero. To NIE jest saldo otwarcia ani dochód podatkowy.'
 };
 // W tym fikcyjnym modelu każda faktura musi mieć ślad na kontach 221/222.
 // NIE oznacza to jednak odliczenia VAT ani kwalifikacji podatkowej.
 const vatLedgerSalesCents=-periodMovement('222');
 const vatLedgerPurchasesCents=periodMovement('221');
 // W zwykłym zakupie testowym model zakłada pełne odliczenie VAT.
 // Środek trwały używa WYŁĄCZNIE zadeklarowanego deductible_bps z karty,
 // nie pełnej kwoty podatku na fakturze. To nie jest ocena prawa do odliczenia.
 let deductiblePurchaseCents=0,deductibleModelKnown=true;
 const activeAssetCards=Array.isArray(state.assets)?
   state.assets.filter(a=>a?.status==='active'):[];
 for(const invoice of issued.filter(i=>i.kind==='purchase')){
  try{
   const cards=activeAssetCards.filter(a=>a.invoice_id===invoice.id);
   if(cards.length>1)throw new Error('Powtórzony zakup środka trwałego');
   deductiblePurchaseCents+=cards.length?assetFacts(cards[0],state).deductible:
     invoiceTotals(invoice).tax_cents;
  }catch{deductibleModelKnown=false;}
 }
 if(!Number.isSafeInteger(deductiblePurchaseCents))deductibleModelKnown=false;
 const deductibleModelValue=deductibleModelKnown?deductiblePurchaseCents:null;
 const vatLedgerValid=[vatLedgerSalesCents,vatLedgerPurchasesCents].every(Number.isSafeInteger);
 const vatLedgerMatches=!!period&&issued.length>0&&vatLedgerValid&&deductibleModelKnown&&
  vatLedgerSalesCents===totals.sale_vat_cents&&vatLedgerPurchasesCents===deductiblePurchaseCents;
 const vatLedgerIssues=[];
 if(!deductibleModelKnown)vatLedgerIssues.push({code:'purchase_vat_deduction_model_incomplete',invoice:period||'brak okresu'});
 if(!vatLedgerMatches&&!!period&&issued.length>0)
  vatLedgerIssues.push({code:'model_vat_ledger_does_not_match_invoices',invoice:period});
 // Wystawione faktury muszą należeć do TEJ SAMEJ fikcyjnej firmy.
 // Legacy bez zapisanej tożsamości jest nieweryfikowalne, nie zaliczone.
 const companyInvoiceIssues=[];
 const withIdentity=issued.filter(i=>i.identity_version===1);
 const legacyInvoiceCount=issued.length-withIdentity.length;
 let companySnapshot=null;
 try{companySnapshot=JSON.stringify(normalizeIdentity(state.company?.identity));}catch{}
 for(const i of withIdentity){
   let ownSnapshot=null;
   try{ownSnapshot=JSON.stringify(normalizeIdentity(i.own_identity));}catch{}
   if(!companySnapshot||!ownSnapshot||ownSnapshot!==companySnapshot)
     companyInvoiceIssues.push({code:'invoice_own_identity_mismatch',invoice:i.number||i.id||'(brak ID)'});
 }
 const companyInvoicesConsistent=issued.length>0&&legacyInvoiceCount===0&&
   companyInvoiceIssues.length===0&&!!companySnapshot;
 const bankBridge=inspectScenarioBankBridge(state,scenario,period);
 const invoiceBridge=inspectScenarioInvoiceBridge(state,scenario,period);
  const correctionBridge=inspectScenarioCorrectionBridge(state,scenario,period);
 const otherSources=inspectScenarioUnlinkedSources(scenario,state);
  const steps=Object.fromEntries(lifecycle.steps.map(x=>[x.key,x.status]));
  const protectedOffice=lifecycle.period_scope.jan_scenario_separate===false;
 const checks=[
  {key:'period',label:'Jeden miesiąc źródłowy',passed:!!period,detail:period||'Najpierw wystaw ćwiczeniowe dokumenty.'},
  {key:'calendar_dates',label:'Prawidłowe daty kalendarzowe faktur, CSV i dekretów',
   passed:sourceDateIssues.length===0,
   detail:sourceDateIssues.length+' nieprawidłowych dat (brak daty, nieistniejący dzień lub poza zakresem ćwiczenia)'},
  {key:'sources',label:'Faktury zakupu i sprzedaży',passed:issued.some(i=>i.kind==='sale')&&issued.some(i=>i.kind==='purchase'),detail:issued.length+' dokumentów w miesiącu'},
  {key:'source_identity',label:'Unikalne faktury źródłowe w miesiącu',
   passed:issued.length>0&&sourceIdentityIssues.length===0,
   detail:sourceIdentityIssues.length+' powtórzonych ID / numerów tej samej strony'},
  {key:'annual_source_identity',label:'Unikalne numery i ID dokumentów w roku ćwiczeniowym',
   passed:!!period&&annualSourceIssues.length===0,
   detail:annualSourceIssues.length+' konfliktów źródeł w roku '+(period?.slice(0,4)||'nieustalonym')+'; sprzedaż w jednej serii firmy, zakupy rozróżnione według dostawcy'},
  {key:'invoice_posting',label:'Jedno poprawne księgowanie każdej faktury',passed:issued.length>0&&correctPostings===issued.length&&issues.length===0,detail:correctPostings+'/'+issued.length+'; sprawdź wyjątki dotyczące majątku'},
  {key:'ledger',label:'Wn = Ma na każdym dekrecie miesiąca',passed:ledgerBalanced,detail:periodPostings.length+' aktywnych dekretów'},
  {key:'vat_model_vs_ledger',label:'VAT faktur = konta 221/222 tego samego miesiąca',
   passed:vatLedgerMatches,
   detail:'konto 222 '+vatLedgerSalesCents+' gr / faktury '+totals.sale_vat_cents+
    ' gr; konto 221 '+vatLedgerPurchasesCents+' gr / założone odliczenie '+(deductibleModelValue??'nieweryfikowalne')+
    ' gr; VAT na fakturach zakupowych '+totals.purchase_vat_cents+
    ' gr. To kontrola ćwiczeniowa, nie kwalifikacja VAT'},
  {key:'bank',label:'Bank z wyciągu = konto 130 w miesiącu',passed:bankBalanced,detail:'Porównanie kwot z fikcyjnego CSV oraz dziennika'},
  {key:'bank_sources',label:'Każdy wiersz CSV ma jeden zgodny dekret źródłowy',passed:bankCovered,
   detail:bank.length+' wierszy okresu; '+bankCoverageIssues.length+' rozbieżności (w tym daty, ID, kwoty i nieopisane księgowania 130)'},
  {key:'receivables',label:'Rozrachunki z płatnościami',passed:steps.bank==='passed_training',detail:'Wymagane prawidłowe konta i przypisanie obu faktur'},
  {key:'payroll_assets',label:protectedOffice?'Płace, magazyn i majątek D01–D36 w tym samym biurze':'Kadry, płace i majątek w tym samym okresie',passed:steps.payroll==='passed_training'&&steps.asset==='passed_training'&&(!protectedOffice||steps.warehouse==='passed_training'),detail:protectedOffice?'Własne aktywne dowody D24–D26, D06/D28/D29 i D04/D07/D27 oraz zgodna kartoteka ilościowa.':'Wszystkie moduły muszą mieć własne zapisy; sam bilans nie wystarcza'},
  // Odbiór rozliczenia jednego biura nie może bazować na odrębnym ćwiczeniu
  // D01–D36 z innego miesiąca ani pominąć dokumentu otwarcia firmy.
  {key:'company_opening',label:'Karta firmy i dane otwarcia w tym samym biurze',
   passed:steps.company==='passed_training',
   detail:'Wymagana zapisana karta fikcyjnej firmy; ćwiczenie nie jest rejestracją urzędową'},
  {key:'company_invoice_identity',label:'Własna jednostka na wszystkich fakturach miesiąca',
   passed:steps.company==='passed_training'&&companyInvoicesConsistent,
   detail:'Migawki danych własnej firmy: '+withIdentity.length+'/'+issued.length+
    '; dokumenty bez zapisanej tożsamości: '+legacyInvoiceCount+
    '; rozbieżności: '+companyInvoiceIssues.length+
    '. Tylko zgodność danych ćwiczenia, nie weryfikacja w rejestrze'},
  {key:'scenario_bank_ledger',label:'D01–D36: źródła CSV i dekrety 130 mają wspólne ID',
    passed:bankBridge.passed,
    detail:'Powiązano '+bankBridge.matched+'/'+bankBridge.total+
     ' źródeł. Pobierz CSV D01–D36, zaimportuj do biura i zaksięguj każdy przelew oddzielnie.'},
  {key:'scenario_invoice_ledger',label:'D01–D36: każda faktura modelowa ma własny dokument i aktywny dekret',
   passed:invoiceBridge.passed,
   detail:'Związano i zaksięgowano '+invoiceBridge.matched+'/'+invoiceBridge.total+' dowodów zakupów i sprzedaży. Korekty oraz KSeF/JPK/UPO wymagają dalszej, osobnej kontroli.'},
   {key:'scenario_correction_ledger',label:'D01–D36: korekta łączy fakturę pierwotną i samodzielny dekret',
    passed:correctionBridge.passed,
    detail:'Korekty z powiązaną fakturą i aktywnym, sprawdzonym dekretem: '+correctionBridge.matched+'/'+correctionBridge.total+
     '. To weryfikacja modelu ucznia, nie wystawienie faktury korygującej ani kwalifikacja VAT.'},
   {key:'scenario_other_source_links',label:'D01–D36: pozostałe dowody mają własny ślad źródłowy',
    passed:otherSources.passed,
    detail:'Bez zweryfikowanego śladu modelowego pozostaje '+otherSources.pending+'/'+otherSources.total+
      ' dokumentów ('+otherSources.pending_doc_ids.join(', ')+'). Kategorie do uzupełnienia: '+
      Object.entries(otherSources.pending_by_kind).map(([kind,count])=>kind+' '+count).join('; ')+
      '. Zarejestrowane źródła modelowe: '+(otherSources.recorded_other_sources||0)+'. Szczegółowe kartoteki i podatki są sprawdzane osobno.'},
   {key:'scenario_same_period',label:'36 dokumentów i zamknięcie z TEGO miesiąca',
   passed:!!period&&steps.month==='passed_training'&&
    (scenario?.scenario??scenario)?.documents?.length===36&&
    (scenario.scenario??scenario).documents.every(d=>monthOf(d.date)===period)&&
    (!(scenario.scenario??scenario).month||(scenario.scenario??scenario).month===period),
   detail:'D01–D36 i faktury, bank, kadry oraz majątek muszą dotyczyć tego samego miesiąca ('+(period||'nieustalonego')+'). Osobny styczeń nie zamyka listopada'}
 ];
 // Poprawne CSV i Wn/Ma są tylko etapem. Pełne źródła modelu wolno
 // nazwać uzgodnionymi dopiero po zaliczeniu WSZYSTKICH mostów D01–D36.
 const readyForTrainingReview=checks.every(c=>c.passed);
 const next_actions=nextMonthActions(checks,protectedOffice);
 trainingResult.status=financialEvidencePresent
  ?(readyForTrainingReview?'source_reconciled_training':'bank_and_journal_reconciled_training')
  :'incomplete_model';
 const vatDifferenceCents=sourceAmountsReady&&vatLedgerMatches?
  totals.sale_vat_cents-deductiblePurchaseCents:null;
 const visibleInvoiceTotals=Object.fromEntries(Object.entries(totals).map(
  ([key,value])=>[key,sourceAmountsReady?value:null]));
 return {
  period:period||null,source_count:issued.length,
   scenario_bank_bridge:{status:bankBridge.status,matched:bankBridge.matched,total:bankBridge.total},
   scenario_invoice_bridge:{status:invoiceBridge.status,matched:invoiceBridge.matched,total:invoiceBridge.total},
    scenario_correction_bridge:{status:correctionBridge.status,matched:correctionBridge.matched,total:correctionBridge.total,legal_review:'not_tested'},
  vat_ledger:{sales_cents:vatLedgerSalesCents,purchases_cents:vatLedgerPurchasesCents,
   purchases_deductible_model_cents:deductibleModelValue,
   purchases_invoice_vat_cents:totals.purchase_vat_cents,matching:vatLedgerMatches,
   review:'not_tested'},
  figures:{...visibleInvoiceTotals,purchase_deductible_model_cents:sourceAmountsReady?deductibleModelValue:null,
   vat_difference_cents:vatDifferenceCents,
   bank_statement_cents:bankStatementCents,bank_ledger_cents:bankLedgerCents},
  checks,next_actions,issues:[...issues,...sourceDateIssues,...ledgerIdentityIssues,...sourceIdentityIssues,...annualSourceIssues,...vatLedgerIssues,...bankCoverageIssues,...companyInvoiceIssues,...bankBridge.issues,...invoiceBridge.issues,...correctionBridge.issues],source_inventory,review_notes,training_result:trainingResult,
  ready_for_training_review:readyForTrainingReview,
  draft_documents:{
   ksef:{status:'NOT_SENT_TRAINING_REFERENCE_ONLY',source_invoice_count:issued.filter(i=>i.kind==='sale').length},
   jpk:{status:'NOT_GENERATED_NOT_SCHEMA_VALIDATED',totals_status:'TRAINING_MODEL_ONLY'},
   upo:{status:'NOT_ISSUED',explanation:'UPO powstaje wyłącznie po rzeczywistej właściwej wysyłce; ten kurs go nie wystawia.'}
  },
  completed:false,legal_review:'not_tested',authorized_e2e:'not_tested',
  disclaimer:'To kontrola fikcyjnych liczb i dokumentów. Nie tworzy ani nie wysyła KSeF/JPK, nie wyznacza terminu ustawowego, nie udaje UPO i nie zatwierdza rozliczenia.'
 };
}


/** Raport do lokalnego druku i przekazania ekspertowi. Bez prawdziwego formularza. */
export function taxCloseTrainingReportHTML(state,scenario=null){
 const r=taxCloseTrainingAudit(state,scenario);
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=n=>(n/100).toLocaleString('pl-PL',{minimumFractionDigits:2,maximumFractionDigits:2})+' PLN';
 const body=r.checks.map(c=>'<tr><td>'+escape(c.label)+'</td><td>'+
  (c.passed?'Zgodne w modelu':'Do uzupełnienia')+'</td><td>'+escape(c.detail)+'</td></tr>').join('');
 const issues=r.issues.map(x=>'<li>'+escape(x.code)+' — '+escape(x.invoice)+'</li>').join('');
 const prioritized=r.next_actions.slice(0,3).map(a=>'<li><strong>'+escape(a.title)+'</strong> — '+escape(a.instruction)+'</li>').join('');
 const notes=r.review_notes.map(x=>'<li>'+escape(x)+'</li>').join('');
 const fin=r.training_result;
 const fm=n=>n===null?'BRAK WIARYGODNYCH DANYCH':money(n);
 return [
  '<!doctype html><html lang="pl"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<title>Trenerki — przegląd szkoleniowy okresu</title>',
  '<style>body{font:14px/1.5 Arial,sans-serif;max-width:980px;margin:auto;padding:22px;color:#183c2b}',
  'table{border-collapse:collapse;width:100%}th,td{text-align:left;border:1px solid #c8d8c3;padding:9px;vertical-align:top}',
  '.warning{border:3px solid #aa503e;padding:16px;font-weight:bold}h1{font-size:24px}',
  '@media print{body{padding:8mm;font-size:11px}}</style></head><body>',
  '<div class="warning">WYŁĄCZNIE FIKCYJNE DANE. BRAK WYSYŁKI URZĘDOWEJ. ',
  'TO NIE JEST JPK, PLIK KSeF, UPO ANI DEKLARACJA PODATKOWA.</div>',
  '<h1>Raport kontrolny — przygotowanie rozliczenia okresu</h1>',
  '<p>Okres ćwiczeniowy: <strong>',escape(r.period||'nieustalony'),'</strong>; dokumenty: ',r.source_count,'</p>',
  '<p>Sprzedaż netto: ',escape(fm(r.figures.sale_net_cents)),
  '; VAT z dokumentów sprzedaży: ',escape(fm(r.figures.sale_vat_cents)),
  '; VAT z dokumentów zakupu (pełna kwota): ',escape(fm(r.figures.purchase_vat_cents)),
  '; odliczenie przyjęte w fikcyjnym modelu: ',escape(fm(r.figures.purchase_deductible_model_cents)),
  '; różnica modelowa, NIE zobowiązanie podatkowe: ',escape(fm(r.figures.vat_difference_cents)),
  '. Odliczenie i rozliczenie wymaga recenzji księgowego.</p>',
  '<p>VAT według aktywnych dekretów: 222 — ',escape(fm(r.vat_ledger.matching?r.vat_ledger.sales_cents:null)),
  '; 221 — ',escape(fm(r.vat_ledger.matching?r.vat_ledger.purchases_cents:null)),
  '; zgodność z fakturami: ',r.vat_ledger.matching?'TAK, WYŁĄCZNIE W MODELU':'NIE — WYJAŚNIJ ROZBIEŻNOŚĆ','.</p>',
  '<h2>Wykaz źródłowych faktur do weryfikacji</h2>',
  '<p>Wyłącznie źródła z miesiąca. Liczba dekretów nie oznacza ich prawidłowości ani kwalifikacji prawnej VAT.</p>',
  '<table><thead><tr><th>Dokument</th><th>Rodzaj</th><th>Data</th><th>Netto</th><th>VAT</th><th>Brutto</th><th>Dekrety</th></tr></thead><tbody>',
  r.source_inventory.map(i=>'<tr><td>'+escape(i.number||i.id)+'</td><td>'+escape(i.kind)+'</td><td>'+escape(i.date)+'</td><td>'+
   escape(fm(i.net_cents))+'</td><td>'+escape(fm(i.vat_cents))+'</td><td>'+escape(fm(i.gross_cents))+'</td><td>'+i.journal_count+'</td></tr>').join(''),
  '</tbody></table>',
  '<h2>Wynik i przepływy pieniężne okresu — wyłącznie model</h2>',
  '<p>Przychody 700: ',escape(fm(fin.revenue_cents)),
  '; koszty 400/401/404/761: ',escape(fm(fin.expense_cents)),
  '; ',escape(fin.result_label),': ',escape(fm(fin.profit_or_loss_cents)),'</p>',
  '<p>Wpływy CSV: ',escape(fm(fin.bank_inflow_cents)),
  '; wypływy CSV: ',escape(fm(fin.bank_outflow_cents)),
  '; zmiana banku bez salda otwarcia: ',escape(fm(fin.bank_net_movement_cents)),'</p>',
  '<p>Wiarygodność danych: ',escape(fin.status),
  '. Wynik księgowy nie jest przepływem gotówki; nie jest też podstawą PIT/CIT.</p>',
  '<h2>Co poprawić w pierwszej kolejności</h2>',
  prioritized?'<ol>'+prioritized+'</ol>':'<p>Wszystkie kontrole techniczne w zakresie modelu są spełnione; nadal konieczna jest odrębna recenzja.</p>',
  '<p>Lista poniżej pokazuje również pozostałe warunki. Zielony wynik ćwiczenia nie oznacza zamknięcia ksiąg ani wysyłki urzędowej.</p>',
  '<h2>Kontrole wykonane przez model</h2><table><thead><tr><th>Warunek</th><th>Stan</th><th>Opis</th></tr></thead><tbody>',
  body,'</tbody></table>',
  '<h2>Wyjątki wymagające wyjaśnienia</h2>',issues?'<ul>'+issues+'</ul>':'<p>Brak błędów dokumentowych wykrytych przez ten zakres testów.</p>',
  '<h2>Uwagi do sprawdzenia przez księgowego</h2>',notes?'<ul>'+notes+'</ul>':'<p>Niezależna recenzja prawna nadal jest wymagana.</p>',
  '<h2>Status etapów urzędowych</h2><p>KSeF: NIE WYSŁANO. JPK: NIE WYGENEROWANO W SCHEMACIE URZĘDOWYM. UPO: NIE WYDANO.</p>',
  '<p>',escape(r.disclaimer),'</p>',
  '<p>Odbiór eksperta: NIE PRZEPROWADZONO. Test dwóch rzeczywistych kont: NIE PRZEPROWADZONO. ',
  'Niezależne odtworzenie backupu: NIE PRZEPROWADZONO.</p>',
  '</body></html>'
 ].join('');
}
