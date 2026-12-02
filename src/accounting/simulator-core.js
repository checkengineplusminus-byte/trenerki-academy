/**
 * Pierwszy etap praktycznego miesiąca D01–D36: rozpoznawanie źródeł dokumentów.
 * Manifest (wraz z odpowiedziami) jest pobierany z chronionego Supabase, nie z repo.
 * Zaliczenie tej klasyfikacji NIE oznacza księgowania, zamknięcia miesiąca ani E2E.
 */
export const SCENARIO_ID='core-v3-firma-demo-2026-01-v1';
export const CLASS_KINDS=Object.freeze({
  formal:'Dokument formalny / organizacyjny',
  contract:'Umowa',
  acceptance:'Protokół odbioru',
  purchase:'Faktura zakupu',
  sale:'Faktura sprzedaży',
  correction:'Korekta',
  bank_in:'Wpływ na rachunek',
  bank_out:'Wydatek z rachunku',
  warehouse:'Dokument magazynowy',
  asset:'Majątek i odpisy',
  payroll:'Dokument płacowy',
  reconciliation:'Potwierdzenie salda',
  closing:'Zamknięcie okresu'
});
const isKind=k=>Object.prototype.hasOwnProperty.call(CLASS_KINDS,k);
export function readScenario(raw){
 const scenario=raw?.scenario??raw;
 if(!scenario||scenario.id!==SCENARIO_ID||!Array.isArray(scenario.documents)||scenario.documents.length!==36)
  throw new Error('Niekompletny lub niezgodny manifest miesiąca D01–D36.');
 const seen=new Set();
 for(const d of scenario.documents){
  if(!d||typeof d.id!=='string'||!/^D(?:0[1-9]|[12][0-9]|3[0-6])$/.test(d.id)||seen.has(d.id)||
     !/^2026-01-(?:0[1-9]|[12][0-9]|3[01])$/.test(d.date)||typeof d.title!=='string'||
     d.title.length<3||d.title.length>250||!isKind(d.kind)||!Number.isSafeInteger(d.amount_pln)||
     ((d.kind==='bank_in'||d.kind==='bank_out')&&d.amount_pln<0)||
     d.fictional!==true||d.source_verification!=='training_only')
   throw new Error('Niespójne dane dokumentu w manifeście ćwiczeniowym.');
  if(d.alternative_kinds!==undefined){
   if(!Array.isArray(d.alternative_kinds)||d.alternative_kinds.length>2||
      d.alternative_kinds.some(k=>!isKind(k)||k===d.kind)||
      new Set(d.alternative_kinds).size!==d.alternative_kinds.length)
    throw new Error('Nieprawidłowe dodatkowe role dokumentu w ćwiczeniu.');
  }
  if(d.classification_note!==undefined&&(typeof d.classification_note!=='string'||
     d.classification_note.trim().length<1||d.classification_note.length>400))
   throw new Error('Nieprawidłowe wyjaśnienie roli dokumentu.');
  seen.add(d.id);
 }
 for(let n=1;n<=36;n++)if(!seen.has('D'+String(n).padStart(2,'0')))
  throw new Error('W manifeście brakuje dokumentu ćwiczeniowego.');
 return scenario;
}

/** Fikcyjne źródła D01-D36 -> CSV biura. Manifest pozostaje w prywatnym Supabase. */
export function scenarioBankCSV(raw){
 const docs=readScenario(raw).documents.filter(d=>d.kind==='bank_in'||d.kind==='bank_out');
 if(!docs.length)throw new Error('Brak dowodów bankowych w scenariuszu.');
 const rows=['id;data;kwota;opis'];
 for(const d of docs){
  if(!Number.isSafeInteger(d.amount_pln)||d.amount_pln<=0||
     !Number.isSafeInteger(d.amount_pln*100)||d.amount_pln*100>1000000000000)throw new Error('Nieprawidłowa kwota dla '+d.id);
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(d.title))throw new Error('Nieprawidłowy opis dla '+d.id);
  const caption=(d.id+' — '+d.title).replace(/[\r\n]/g,' ').slice(0,245).trim().replace(/"/g,'""');
  rows.push([d.id,d.date,(d.kind==='bank_out'?'-':'')+d.amount_pln+',00','"'+caption+'"'].join(';'));
 }
 return rows.join('\n')+'\n';
}

export function readScenarioAnswers(state){
 const saved=state?.simulator_attempts_v1;
 if(saved?.scenario_id!==SCENARIO_ID||!saved.answers||typeof saved.answers!=='object'||Array.isArray(saved.answers))return {};
 return Object.fromEntries(Object.entries(saved.answers).filter(([id,k])=>/^D(?:0[1-9]|[12][0-9]|3[0-6])$/.test(id)&&isKind(k)));
}
export function checkScenarioAnswer(doc,kind){
 if(!doc||!isKind(doc.kind)||!isKind(kind))return {valid:false,correct:false,message:'Wybierz rodzaj dokumentu.'};
 const correct=kind===doc.kind||(Array.isArray(doc.alternative_kinds)&&doc.alternative_kinds.includes(kind));
 return {valid:true,correct,message:correct?
  (doc.classification_note||'Rozpoznano prawidłowo. Następny etap to ustalenie skutku księgowego, a nie automatyczne księgowanie.'):
  'Wróć do tytułu i daty dokumentu. Ustal, czy to zdarzenie źródłowe, wpływ lub wydatek bankowy, czy tylko potwierdzenie wcześniej ujętej operacji.'};
}
export function withScenarioAnswer(state,scenario,docId,kind){
 const docs=readScenario(scenario).documents;
 if(!docs.some(d=>d.id===docId)||!isKind(kind))throw new Error('Nieprawidłowy dokument lub wybór.');
 const answers={...readScenarioAnswers(state),[docId]:kind};
 return {...state,simulator_attempts_v1:{scenario_id:SCENARIO_ID,answers}};
}
export function scenarioSummary(scenario,answers={}){
 const docs=readScenario(scenario).documents;
 let attempted=0,correct=0,bankIn=0,bankOut=0;
 for(const d of docs){
  if(answers[d.id]!==undefined){attempted++;if(checkScenarioAnswer(d,answers[d.id]).correct)correct++;}
  if(d.kind==='bank_in')bankIn+=d.amount_pln;
  if(d.kind==='bank_out')bankOut+=d.amount_pln;
 }
 return {total:36,attempted,correct,bankIn,bankOut,bankNet:bankIn-bankOut};
}


/**
 * Drugi etap D01–D36: samodzielne uzgodnienie przepływów bankowych.
 * Kwoty zapisujemy wyłącznie w groszach, a odpowiedzi liczymy z chronionego manifestu.
 * Ta próba NIE oznacza zaksięgowania wyciągu ani ukończenia symulatora.
 */
const BANK_KEYS=Object.freeze(['bank_in_cents','bank_out_cents','bank_net_cents']);
const isBankCents=value=>Number.isSafeInteger(value)&&Math.abs(value)<=100000000000;
function validBankExercise(x){
 return !!x&&BANK_KEYS.every(key=>isBankCents(x[key]))&&x.bank_in_cents>=0&&x.bank_out_cents>=0;
}
export function readBankExercise(state){
 const saved=state?.simulator_bank_exercise_v1;
 if(saved?.scenario_id!==SCENARIO_ID||!validBankExercise(saved))return null;
 return {bank_in_cents:saved.bank_in_cents,bank_out_cents:saved.bank_out_cents,
  bank_net_cents:saved.bank_net_cents,attempts:Number.isSafeInteger(saved.attempts)&&saved.attempts>0?saved.attempts:1};
}
export function withBankExercise(state,scenario,entry){
 readScenario(scenario);
 if(!validBankExercise(entry))throw new Error('Podaj trzy kwoty w PLN: wpływy i wypływy dodatnie oraz saldo netto ze znakiem.');
 const prev=readBankExercise(state);
 return {...state,simulator_bank_exercise_v1:{
  scenario_id:SCENARIO_ID,bank_in_cents:entry.bank_in_cents,bank_out_cents:entry.bank_out_cents,
  bank_net_cents:entry.bank_net_cents,attempts:Math.min(99999,(prev?.attempts||0)+1)}};
}
export function checkBankExercise(scenario,entry){
 const summary=scenarioSummary(scenario);
 if(!validBankExercise(entry))return {attempted:false,correct:false,consistent:false,checks:[]};
 const expected={bank_in_cents:summary.bankIn*100,bank_out_cents:summary.bankOut*100,
  bank_net_cents:summary.bankNet*100};
 const checks=BANK_KEYS.map(key=>({key,correct:entry[key]===expected[key]}));
 return {attempted:true,correct:checks.every(c=>c.correct),
  consistent:entry.bank_in_cents-entry.bank_out_cents===entry.bank_net_cents,checks};
}


/**
 * Etap 3 D01–D36: kursant samodzielnie dekretuje Wn/Ma.
 * Wzorcowe zapisy i plan kont są odczytywane wyłącznie z prywatnego manifestu
 * w Supabase. Ćwiczenie nie księguje dokumentów w rzeczywistym dzienniku,
 * nie oblicza VAT/ZUS/CIT i nie potwierdza końcowego odbioru kursu.
 */
const JOURNAL_KEY='simulator_journal_attempts_v1';
const isJournalCent=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000000;
const journalId=id=>/^D(?:0[1-9]|[12][0-9]|3[0-6])$/.test(id);
function validJournalLines(lines,accounts){
 if(!Array.isArray(lines)||lines.length>8)return false;
 return lines.every(x=>x&&typeof x.account==='string'&&Object.prototype.hasOwnProperty.call(accounts,x.account)&&
  isJournalCent(x.debit_cents)&&isJournalCent(x.credit_cents)&&
  ((x.debit_cents>0&&x.credit_cents===0)||(x.credit_cents>0&&x.debit_cents===0)));
}
function journalTotalsCents(lines){
 return {debit:lines.reduce((s,x)=>s+x.debit_cents,0),
  credit:lines.reduce((s,x)=>s+x.credit_cents,0)};
}
const lineSignature=lines=>lines.map(x=>x.account+':'+x.debit_cents+':'+x.credit_cents).sort().join('|');
export function readJournalPractice(scenario){
 const data=readScenario(scenario);
 const practice=data.journal_practice_v1;
 if(!practice||practice.version!==1||practice.currency!=='PLN'||!practice.accounts||
  typeof practice.accounts!=='object'||Array.isArray(practice.accounts)||
  !practice.entries||typeof practice.entries!=='object'||Array.isArray(practice.entries)||
  Object.keys(practice.entries).length!==36)throw new Error('Brak kompletnego, chronionego wzorca dekretacji.');
 const accounts=practice.accounts;
 if(Object.keys(accounts).length<3||Object.entries(accounts).some(([k,v])=>!/^\d{3}$/.test(k)||typeof v!=='string'||v.length<2||v.length>120))
  throw new Error('Niepoprawny ćwiczeniowy plan kont.');
 for(const doc of data.documents){
  const task=practice.entries[doc.id];
  if(!task||typeof task.explanation!=='string'||task.explanation.length<15||
   !validJournalLines(task.lines,accounts))throw new Error('Niekompletny wzorzec dla '+doc.id+'.');
  const totals=journalTotalsCents(task.lines);
  if(totals.debit!==totals.credit)throw new Error('Niezbilansowany wzorzec dla '+doc.id+'.');
 }
 return practice;
}
export function readJournalAttempts(state,scenario){
 const practice=readJournalPractice(scenario);
 const saved=state?.[JOURNAL_KEY];
 if(saved?.scenario_id!==SCENARIO_ID||!saved.entries||typeof saved.entries!=='object'||Array.isArray(saved.entries))return {};
 return Object.fromEntries(Object.entries(saved.entries).filter(([id,entry])=>
  journalId(id)&&practice.entries[id]&&entry&&validJournalLines(entry.lines,practice.accounts)&&
  Number.isSafeInteger(entry.tries)&&entry.tries>=1&&entry.tries<=99999));
}
export function withJournalAttempt(state,scenario,docId,lines){
 const practice=readJournalPractice(scenario);
 if(!journalId(docId)||!practice.entries[docId]||!validJournalLines(lines,practice.accounts))
  throw new Error('Uzupełnij poprawne konta i kwoty Wn/Ma; do 8 wierszy na dokument.');
 const prev=readJournalAttempts(state,scenario);
 const ownLines=lines.map(x=>({account:x.account,debit_cents:x.debit_cents,credit_cents:x.credit_cents}));
 return {...state,[JOURNAL_KEY]:{scenario_id:SCENARIO_ID,entries:{...prev,
  [docId]:{lines:ownLines,tries:Math.min(99999,(prev[docId]?.tries||0)+1)}}}};
}
export function checkJournalAttempt(scenario,docId,entry){
 const practice=readJournalPractice(scenario);
 const reference=practice.entries[docId];
 if(!reference||!entry||!validJournalLines(entry.lines,practice.accounts))
  return {attempted:false,correct:false,balanced:false,debit_cents:0,credit_cents:0};
 const {debit,credit}=journalTotalsCents(entry.lines);
 return {attempted:true,correct:lineSignature(entry.lines)===lineSignature(reference.lines),
  balanced:debit===credit,debit_cents:debit,credit_cents:credit,
  no_entry:entry.lines.length===0};
}
export function journalPracticeSummary(scenario,attempts){
 const practice=readJournalPractice(scenario);
 let attempted=0,correct=0;
 for(const id of Object.keys(practice.entries)){
  const result=checkJournalAttempt(scenario,id,attempts?.[id]);
  if(result.attempted){attempted++;if(result.correct)correct++;}
 }
 return {total:36,attempted,correct,reference_posts:Object.values(practice.entries).filter(x=>x.lines.length>0).length};
}


/**
 * Podgląd zamknięcia miesiąca z zapisów własnego ćwiczenia Wn/Ma.
 * Nie jest księgą rachunkową firmy i nie dokonuje zatwierdzenia E2E/podatków.
 */
export function journalClosingPreview(scenario,attempts={}){
 const model=readJournalPractice(scenario),progress=journalPracticeSummary(scenario,attempts);
 const signed=Object.create(null);
 let debit_cents=0,credit_cents=0;
 for(const id of Object.keys(model.entries)){
  const trial=attempts[id];
  if(!trial||!validJournalLines(trial.lines,model.accounts))continue;
  for(const row of trial.lines){
   signed[row.account]=(signed[row.account]||0)+row.debit_cents-row.credit_cents;
   debit_cents+=row.debit_cents;credit_cents+=row.credit_cents;
  }
 }
 const amt=key=>signed[key]||0;
 const actual={
  bank:amt('130'),receivables:amt('201'),inventory:amt('310'),
  machine:amt('010')+amt('070')+amt('079'),trade_payables:-amt('202'),
  loan:-amt('240'),profit:-amt('700')-amt('400')-amt('401')-amt('404')-amt('751')
 };
 for(const key of Object.keys(actual))if(Object.is(actual[key],-0))actual[key]=0;
 const assets_cents=actual.bank+actual.receivables+actual.inventory+actual.machine;
 const liabilities_cents=actual.trade_payables+actual.loan;
 const equity_cents=-amt('800')+actual.profit;
 const balance_diff_cents=assets_cents-liabilities_cents-equity_cents;
 const labels={bank:'Bank',receivables:'Należności handlowe',inventory:'Materiały w magazynie',
  machine:'Maszyna netto',trade_payables:'Zobowiązania wobec dostawców',
  loan:'Pozostały kapitał pożyczki',profit:'Wynik przed podatkiem (model)'};
 const checks=Object.entries(labels).map(([key,label])=>{
  const expected=model.reconciliation?.[key];
  // W tym modelu strata może być ujemnym wynikiem. Dla pozostałych pozycji
  // zachowujemy ograniczenie do nieujemnych sald ćwiczeniowych.
  const validExpected=Number.isSafeInteger(expected)&&expected<=1000000000&&
   (key==='profit'?expected>=-1000000000:expected>=0);
  return {key,label,actual_cents:actual[key],expected_cents:validExpected?expected*100:null,
   matches:validExpected&&actual[key]===expected*100};
 });
 const balanced=debit_cents===credit_cents&&balance_diff_cents===0;
 return {progress,checks,debit_cents,credit_cents,assets_cents,liabilities_cents,equity_cents,
  balance_diff_cents,balanced,
  model_reconciled:progress.correct===36&&balanced&&checks.every(x=>x.matches)};
}



/**
 * Niezależna bramka integralności szkoleniowego wzorca D01-D36.
 * Weryfikuje każdy dowód bankowy, nie tylko sumę miesiąca: źródło gotówki
 * musi odpowiadać ruchowi konta 130 w tym SAMYM dokumencie.
 * Nie ocenia prawa, podatków ani jakości pracy prawdziwego księgowego.
 */
export function inspectReferenceMonth(scenario){
 const data=readScenario(scenario),model=readJournalPractice(data);
 const issues=[];
 for(const doc of data.documents){
  const bankLines=model.entries[doc.id].lines.filter(line=>line.account==='130');
  const actual=bankLines.reduce((sum,line)=>sum+line.debit_cents-line.credit_cents,0);
  const expected=(doc.kind==='bank_in'?1:doc.kind==='bank_out'?-1:0)*doc.amount_pln*100;
  if(!Number.isSafeInteger(expected)||!Number.isSafeInteger(actual)){
   issues.push({code:'bank_amount_out_of_range',document_id:doc.id});
  }else if(actual!==expected){
   issues.push({code:'bank_source_mismatch',document_id:doc.id});
  }
  // Sama zgodność netto nie wystarcza: przeciwstawne ruchy konta 130
  // mogą znosić się arytmetycznie i ukryć nieistniejące wpływy/wypływy.
  // W tym konkretnym szkoleniowym wzorcu dowód bankowy ma dokładnie
  // jeden ruch 130, we właściwym kierunku i na pełną kwotę dowodu.
  if(doc.kind==='bank_in'||doc.kind==='bank_out'){
   const line=bankLines[0];
   if(bankLines.length!==1||
      line.debit_cents!==(doc.kind==='bank_in'?expected:0)||
      line.credit_cents!==(doc.kind==='bank_out'?-expected:0))
    issues.push({code:'bank_gross_direction_mismatch',document_id:doc.id});
  }else if(bankLines.length!==0){
   issues.push({code:'unexpected_bank_posting',document_id:doc.id});
  }
 }
 if(!model.reconciliation||typeof model.reconciliation!=='object'||Array.isArray(model.reconciliation)){
  issues.push({code:'missing_reference_reconciliation'});
 }else{
  const referenceAttempts=Object.fromEntries(data.documents.map(doc=>[doc.id,{
   lines:model.entries[doc.id].lines,tries:1
  }]));
  const closing=journalClosingPreview(data,referenceAttempts);
  if(closing.progress.correct!==36||!closing.balanced)issues.push({code:'reference_not_balanced'});
  for(const check of closing.checks)if(!check.matches)
   issues.push({code:'reference_reconciliation_mismatch',field:check.key});
 }
 return {ok:issues.length===0,issues,checked_documents:data.documents.length};
}

/**
 * Przekrojowa kontrola czterech ćwiczeń D01–D36.
 * Czyta tylko zapisane odpowiedzi ucznia i prywatny manifest; niczego nie zatwierdza.
 * Zgodność szkoleniowa NIE zastępuje pracy w rzeczywistym dzienniku, E2E ani podatków.
 */
export function auditMonthWorkflow(scenario,state={}){
 const data=readScenario(scenario);
 const classification=scenarioSummary(data,readScenarioAnswers(state));
 const bank=checkBankExercise(data,readBankExercise(state));
 const journal=journalClosingPreview(data,readJournalAttempts(state,data));
 const reference=inspectReferenceMonth(data);
 const completeJournal=journal.progress.attempted===36;
 const statementNetCents=scenarioSummary(data).bankNet*100;
 const journalBankCents=journal.checks.find(x=>x.key==='bank')?.actual_cents??null;
 const bankDifferenceCents=completeJournal&&journalBankCents!==null?journalBankCents-statementNetCents:null;
 const checks=[
  {key:'classification',label:'Rozpoznanie 36 dowodów',
   passed:classification.correct===36,
   detail:classification.correct+'/36 poprawnych; '+classification.attempted+'/36 zapisanych'},
  {key:'bank',label:'Wpływy, wypływy i zmiana banku',
   passed:bank.correct,detail:bank.attempted?(bank.correct?'Wyniki zgodne z dokumentami':'Sprawdź trzy kwoty i znaki'):'Brak zapisanej próby'},
  {key:'journal',label:'Dekretacja lub świadomy brak zapisu',
   passed:journal.progress.correct===36,
   detail:journal.progress.correct+'/36 poprawnych; '+journal.progress.attempted+'/36 zapisanych'},
  {key:'bank_vs_journal',label:'Rachunek bankowy z dziennika a dowody',
   passed:completeJournal&&bankDifferenceCents===0,
   detail:!completeJournal?'Najpierw zapisz wszystkie 36 decyzji Wn/Ma':
    bankDifferenceCents===0?'Zgodne':'Różnica '+(bankDifferenceCents/100).toFixed(2)+' PLN; zweryfikuj bank i podwójne księgowanie'},
  {key:'closing',label:'Bilans, rozrachunki i wynik fikcyjnego modelu',
   passed:journal.model_reconciled,
   detail:journal.model_reconciled?'Model uzgodniony':'Do uzgodnienia, nie jest to wynik podatkowy'}
 ];
 return {checks,passed:checks.filter(x=>x.passed).length,total:checks.length,
  training_consistent:checks.every(x=>x.passed)&&reference.ok,bank_difference_cents:bankDifferenceCents,
  reference_integrity:reference.ok?'passed':'blocked',reference_issues:reference.issues,
  legal_review:'pending',real_two_account_e2e:'not_tested',independent_restore:'not_tested'};
}

const validModelInvoice=(inv,doc)=>{
  if(!inv||inv.status!=='issued'||inv.kind!==doc.kind||inv.date!==doc.date||
    inv.gross_cents!==doc.amount_pln*100||inv.net_cents!==inv.gross_cents||inv.tax_cents!==0||
    !Array.isArray(inv.lines)||!inv.lines.length||inv.lines.length>20)return false;
  try{
   let total=0n;
   for(const l of inv.lines){
    if(!Number.isSafeInteger(l.qty_milli)||l.qty_milli<=0||l.qty_milli>1000000000||
       !Number.isSafeInteger(l.unit_cents)||l.unit_cents<0||l.unit_cents>1000000000||
       !['0','ZW','NP'].includes(l.tax_code))return false;
    total+=(BigInt(l.qty_milli)*BigInt(l.unit_cents)+500n)/1000n;
   }
   return total===BigInt(inv.gross_cents);
  }catch{return false;}
 };
/** D35 is a confirmation, not another posting. Recompute its balance from
 * the actual purchase and payment on every read; no answer amounts in client. */
export function supplierBalanceEvidence(rawScenario,state){
 const data=readScenario(rawScenario);
 if(data.tax_model!=='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending')return null;
 const byId=id=>data.documents.find(d=>d.id===id);
 const confirmation=byId('D35'),purchase=byId('D04'),payment=byId('D19');
 if(confirmation?.kind!=='reconciliation'||purchase?.kind!=='purchase'||payment?.kind!=='bank_out'||
    purchase.date>payment.date||payment.date>confirmation.date||
    !['invoices','bank','journals'].every(k=>Array.isArray(state?.[k])))return null;
 const links=state.scenario_invoice_links_v1;
 if(links?.scenario_id!==data.id||!links.links||typeof links.links!=='object'||Array.isArray(links.links))return null;
 const invoiceId=links.links[purchase.id];
 if(typeof invoiceId!=='string'||!invoiceId.trim()||Object.values(links.links).filter(id=>id===invoiceId).length!==1)return null;
 const invoices=state.invoices.filter(i=>i?.id===invoiceId),bank=state.bank.filter(b=>b?.id===payment.id);
 if(invoices.length!==1||!validModelInvoice(invoices[0],purchase)||bank.length!==1||
    bank[0].date!==payment.date||bank[0].amount_cents!==-payment.amount_pln*100)return null;
 const live=state.journals.filter(j=>j?.status==='posted'&&!j.reversal_of&&!state.journals.some(r=>r?.status==='posted'&&r.reversal_of===j.id));
 function posting(doc,type,id,refKey){
  const candidates=live.filter(j=>j.source_type===type&&j.source_id===id);
  if(candidates.length!==1)return null;
  const j=candidates[0],refs=['scenario_invoice_ref','scenario_bank_ref','scenario_correction_ref','scenario_other_ref'];
  if(typeof j.id!=='string'||!j.id.trim()||state.journals.filter(x=>x?.id===j.id).length!==1||j.date!==doc.date||
     !Array.isArray(j.lines)||refs.some(key=>j[key]&&(key!==refKey||j[key].doc_id!==doc.id))||
     live.some(x=>x!==j&&(x.source_id===id||x.source_id===doc.id||refs.some(key=>x[key]?.doc_id===doc.id))))return null;
  return checkJournalAttempt(data,doc.id,{lines:j.lines.map(l=>({account:l?.account,debit_cents:l?.debit,credit_cents:l?.credit}))}).correct?j:null;
 }
 const a=posting(purchase,'invoice',invoiceId,'scenario_invoice_ref'),b=posting(payment,'bank',payment.id,'scenario_bank_ref');
 if(!a||!b||a.id===b.id)return null;
 const net=j=>j.lines.filter(l=>l.account==='202').reduce((n,l)=>n+l.credit-l.debit,0);
 const liability=net(a),paid=-net(b),balance=liability-paid;
 if(!Number.isSafeInteger(balance)||liability!==purchase.amount_pln*100||paid!==payment.amount_pln*100||
    liability<=0||paid<=0||balance<0||balance!==confirmation.amount_pln*100)return null;
 return {purchase_doc_id:purchase.id,payment_doc_id:payment.id,invoice_id:invoiceId,
  purchase_journal_id:a.id,payment_journal_id:b.id,liability_cents:liability,paid_cents:paid,balance_cents:balance};
}
export function supplierBalanceRecordMatches(rawScenario,state,record){
 const proof=supplierBalanceEvidence(rawScenario,state);
 return !!proof&&!!record&&Object.keys(proof).every(key=>record[key]===proof[key]);
}

/** In the protected model, contractual sources are confirmations, not
 * additional postings. Each confirmation is invalidated by a missing,
 * replaced or reversed underlying posting. The manifest remains private. */
export function contractStageEvidence(rawScenario,state,docId){
 const data=readScenario(rawScenario);
 if(data.tax_model!=='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending'||!['D10','D12','D14'].includes(docId))return null;
 const by=id=>data.documents.find(d=>d.id===id);
 const contract=by('D10'),first=by('D12'),second=by('D14'),advance=by('D11'),invoice1=by('D13'),invoice2=by('D15');
 if(contract?.kind!=='contract'||first?.kind!=='acceptance'||second?.kind!=='acceptance'||advance?.kind!=='bank_in'||invoice1?.kind!=='sale'||invoice2?.kind!=='sale')return null;
 const values=[contract,first,second,advance,invoice1,invoice2].map(d=>d.amount_pln*100);
 if(values.some(n=>!Number.isSafeInteger(n)||n<=0)||values[0]!==values[1]+values[2]||values[1]!==values[4]||values[2]!==values[5]||values[3]>values[1]||
    !(contract.date<=advance.date&&advance.date<=first.date&&first.date<=invoice1.date&&invoice1.date<=second.date&&second.date<=invoice2.date)||
    !['invoices','bank','journals'].every(k=>Array.isArray(state?.[k])))return null;
 const links=state.scenario_invoice_links_v1;
 if(links?.scenario_id!==data.id||!links.links||typeof links.links!=='object'||Array.isArray(links.links))return null;
 const live=state.journals.filter(j=>j?.status==='posted'&&!j.reversal_of&&!state.journals.some(r=>r?.status==='posted'&&r.reversal_of===j.id));
 const refs=['scenario_invoice_ref','scenario_bank_ref','scenario_correction_ref','scenario_other_ref'];
 function posting(doc,type,id,refKey){
  const candidates=live.filter(j=>j.source_type===type&&j.source_id===id);
  if(candidates.length!==1)return null;
  const j=candidates[0];
  if(typeof j.id!=='string'||!j.id.trim()||state.journals.filter(x=>x?.id===j.id).length!==1||j.date!==doc.date||
     !Array.isArray(j.lines)||refs.some(key=>j[key]&&(key!==refKey||j[key].doc_id!==doc.id))||
     live.some(x=>x!==j&&(x.source_id===id||x.source_id===doc.id||refs.some(key=>x[key]?.doc_id===doc.id))))return null;
  return checkJournalAttempt(data,doc.id,{lines:j.lines.map(l=>({account:l?.account,debit_cents:l?.debit,credit_cents:l?.credit}))}).correct?j:null;
 }
 function invoice(doc){
  const id=links.links[doc.id];
  if(typeof id!=='string'||!id.trim()||Object.values(links.links).filter(x=>x===id).length!==1)return null;
  const rows=state.invoices.filter(x=>x?.id===id);
  if(rows.length!==1||!validModelInvoice(rows[0],doc))return null;
  const journal=posting(doc,'invoice',id,'scenario_invoice_ref');
  return journal?{id,journal}:null;
 }
 const net=(j,a)=>j.lines.filter(l=>l.account===a).reduce((n,l)=>n+l.debit-l.credit,0);
 const evidence={contract_doc_id:contract.id,contract_cents:values[0]};
 if(docId!=='D14'){
  const a=invoice(invoice1),rows=state.bank.filter(b=>b?.id===advance.id),b=posting(advance,'bank',advance.id,'scenario_bank_ref');
  if(!a||!b||a.journal.id===b.id||rows.length!==1||rows[0].date!==advance.date||rows[0].amount_cents!==values[3]||
     net(b,'130')!==values[3]||net(b,'840')!==-values[3]||net(a.journal,'840')!==values[3]||
     net(a.journal,'700')!==-values[1]||net(a.journal,'201')!==values[1]-values[3])return null;
  Object.assign(evidence,{first_protocol_doc_id:first.id,first_invoice_doc_id:invoice1.id,first_invoice_id:a.id,first_journal_id:a.journal.id,
   advance_doc_id:advance.id,advance_journal_id:b.id,advance_cents:values[3],first_stage_cents:values[1],first_receivable_cents:values[1]-values[3]});
 }
 if(docId!=='D12'){
  const a=invoice(invoice2);
  if(!a||net(a.journal,'700')!==-values[2]||net(a.journal,'201')!==values[2]||
     a.journal.id===evidence.first_journal_id||a.journal.id===evidence.advance_journal_id)return null;
  Object.assign(evidence,{second_protocol_doc_id:second.id,second_invoice_doc_id:invoice2.id,second_invoice_id:a.id,second_journal_id:a.journal.id,second_stage_cents:values[2]});
 }
 return evidence;
}
export function contractStageRecordMatches(rawScenario,state,docId,record){
 const proof=contractStageEvidence(rawScenario,state,docId);
 return !!proof&&!!record&&Object.keys(proof).every(key=>record[key]===proof[key]);
}

/** Independently verify the protected asset chain in the final month audit.
 * The same invoice and three live source records must survive reload and
 * reversals. Legacy invoice-backed D06 entries remain valid; if a journal
 * belongs to an asset card, that card and its source must still exist.
 */
export function protectedAssetEvidence(rawScenario,state,docId){
 const data=readScenario(rawScenario);
 if(data.tax_model!=='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending'||!['D06','D28','D29'].includes(docId)||
    !Array.isArray(state?.invoices)||!Array.isArray(state?.journals))return null;
 const docs=Object.fromEntries(data.documents.filter(d=>['D06','D28','D29'].includes(d.id)&&d.kind==='asset').map(d=>[d.id,d]));
 const source=state.scenario_other_sources_v1;
 if(!docs.D06||!docs[docId]||source?.scenario_id!==data.id||!source.records||typeof source.records!=='object'||Array.isArray(source.records))return null;
 const records=source.records,live=state.journals.filter(j=>j?.status==='posted'&&!j.reversal_of&&!state.journals.some(r=>r?.status==='posted'&&r.reversal_of===j.id));
 const links=state.scenario_invoice_links_v1?.links||{};
 const refs=['scenario_other_ref','scenario_invoice_ref','scenario_bank_ref','scenario_correction_ref'];
 function get(id){
  const d=docs[id],r=records[id];
  if(!d||r?.doc_id!==id||r.kind!==d.kind||r.date!==d.date||r.mode!=='journal'||typeof r.journal_id!=='string'||!r.journal_id.trim()||
     Object.values(records).filter(x=>x?.journal_id===r.journal_id).length!==1)return null;
  const matches=live.filter(j=>j.id===r.journal_id);
  if(matches.length!==1||state.journals.filter(j=>j?.id===r.journal_id).length!==1)return null;
  const j=matches[0];
  if(j.date!==d.date||!Array.isArray(j.lines)||!j.lines.length||
     j.lines.some(l=>!l||typeof l.account!=='string'||!Number.isSafeInteger(l.debit)||!Number.isSafeInteger(l.credit)||l.debit<0||l.credit<0)||
     refs.some(k=>j[k]&&(k!=='scenario_other_ref'||j[k].doc_id!==id||j[k].kind!==d.kind))||
     live.some(x=>x!==j&&(x.source_id===id||refs.some(k=>x[k]?.doc_id===id))))return null;
  if(!checkJournalAttempt(data,id,{lines:j.lines.map(l=>({account:l.account,debit_cents:l.debit,credit_cents:l.credit}))}).correct)return null;
  return j;
 }
 const net=(j,a)=>j.lines.filter(l=>l.account===a).reduce((n,l)=>n+l.debit-l.credit,0);
 const purchase=get('D06');
 if(!purchase||purchase.source_type!=='invoice'||typeof purchase.source_id!=='string'||!purchase.source_id.trim()||
    Object.values(links).includes(purchase.source_id)||live.filter(j=>j.source_id===purchase.source_id).length!==1)return null;
 const invoices=state.invoices.filter(i=>i?.id===purchase.source_id);
 if(invoices.length!==1||!validModelInvoice(invoices[0],{...docs.D06,kind:'purchase'}))return null;
 const cost=docs.D06.amount_pln*100;
 if(!Number.isSafeInteger(cost)||cost<=0||net(purchase,'010')!==cost||net(purchase,'202')!==-cost||
    purchase.lines.some(l=>!['010','202'].includes(l.account)||(l.account==='010'&&l.credit!==0)||(l.account==='202'&&l.debit!==0)))return null;
 if(purchase.asset_id!==undefined||purchase.asset_action!==undefined){
  const cards=Array.isArray(state.assets)?state.assets.filter(a=>a?.id===purchase.asset_id):[];
  if(typeof purchase.asset_id!=='string'||!purchase.asset_id.trim()||purchase.asset_action!=='acquire'||cards.length!==1||
     cards[0].status!=='active'||cards[0].invoice_id!==purchase.source_id||
     live.some(j=>j!==purchase&&j.asset_id===purchase.asset_id))return null;
 }
 const proof={cost_cents:cost,accumulated_cents:0,impairment_cents:0,carrying_cents:cost};
 if(docId==='D06')return proof;
 function internal(j,id,account){
  const d=docs[id];
  return !!j&&j.source_type==='manual'&&(!j.source_id||
   (!/^D(?:0[1-9]|[12][0-9]|3[0-6])$/.test(j.source_id)||j.source_id===id)&&
   !state.invoices.some(i=>i?.id===j.source_id)&&!(Array.isArray(state.bank)&&state.bank.some(b=>b?.id===j.source_id)))&&
   j.lines.every(l=>['400',account].includes(l.account)&&(l.account==='400'?l.credit===0:l.debit===0))&&
   net(j,'400')===d.amount_pln*100&&net(j,account)===-d.amount_pln*100&&Number.isSafeInteger(d.amount_pln*100)&&d.amount_pln>0;
 }
 const dep=get('D28');
 if(!docs.D28||docs.D06.date>docs.D28.date||!internal(dep,'D28','070')||-net(dep,'070')>cost)return null;
 proof.accumulated_cents=-net(dep,'070');proof.carrying_cents-=proof.accumulated_cents;
 if(docId==='D28')return proof;
 const loss=get('D29');
 if(docs.D28.date>docs.D29.date||!internal(loss,'D29','079')||-net(loss,'079')>proof.carrying_cents)return null;
 proof.impairment_cents=-net(loss,'079');proof.carrying_cents-=proof.impairment_cents;
 return proof;
}

/** Verify actual source records in the dedicated fictional month, not just saved quiz attempts. */
export function auditIntegratedMonth(scenario,state={}){
 const data=readScenario(scenario),model=readJournalPractice(data);
 const practice=auditMonthWorkflow(data,state);
 const period=data.month||'2026-01';
 const issues=[],records=[];
 const fail=(doc,code)=>issues.push({doc_id:doc.id,code});
 const shape=['invoices','bank','journals'].every(k=>Array.isArray(state[k]));
 const journals=shape?state.journals.filter(j=>j?.status==='posted'&&!j.reversal_of&&!state.journals.some(r=>r?.status==='posted'&&r.reversal_of===j.id)):[];
 const monthJournals=journals.filter(j=>typeof j.date==='string'&&j.date.slice(0,7)===period);
 const links=state.scenario_invoice_links_v1?.scenario_id===data.id?state.scenario_invoice_links_v1.links||{}:{};
 const other=state.scenario_other_sources_v1?.scenario_id===data.id?state.scenario_other_sources_v1.records||{}:{};
 const invoiceIds=new Set(),journalIds=new Set(),actual={};
 const signed=(doc)=>doc.amount_pln*100*(doc.kind==='bank_out'?-1:1);
 const validNote=v=>typeof v==='string'&&v.trim().length>=20&&v.trim().length<=300&&!/[\u0000-\u001f]/.test(v);
 const findInvoice=id=>shape?state.invoices.filter(x=>x?.id===id):[];
 if(!shape)issues.push({doc_id:null,code:'workspace_missing'});
 for(const doc of data.documents){
  const expected=model.entries[doc.id].lines;
  const before=issues.length;
  let candidates=[];
  if(doc.kind==='bank_in'||doc.kind==='bank_out'){
   const rows=shape?state.bank.filter(b=>b?.id===doc.id):[];
   if(rows.length!==1||rows[0].date!==doc.date||rows[0].amount_cents!==signed(doc))fail(doc,'bank_source_mismatch');
   candidates=journals.filter(j=>j.source_type==='bank'&&j.source_id===doc.id);
  }else if(doc.kind==='purchase'||doc.kind==='sale'){
   const id=links[doc.id],rows=findInvoice(id);
   if(typeof id!=='string'||!id||invoiceIds.has(id)||rows.length!==1||!validModelInvoice(rows[0],doc))fail(doc,'invoice_source_mismatch');
   else invoiceIds.add(id);
   candidates=journals.filter(j=>j.source_type==='invoice'&&j.source_id===id);
  }else if(doc.kind==='correction'){
   const original=data.documents.find(d=>d.id===doc.corrects_doc_id&&['purchase','sale'].includes(d.kind));
   const originalInvoiceId=links[doc.corrects_doc_id];
   if(!original||findInvoice(originalInvoiceId).length!==1||!validModelInvoice(findInvoice(originalInvoiceId)[0],original))fail(doc,'correction_original_missing');
   candidates=journals.filter(j=>j.source_type==='manual'&&j.source_id===doc.id&&j.scenario_correction_ref?.doc_id===doc.id);
   if(candidates.some(j=>j.scenario_correction_ref.original_doc_id!==doc.corrects_doc_id||j.scenario_correction_ref.original_invoice_id!==originalInvoiceId))fail(doc,'correction_link_mismatch');
  }else{
   const record=other[doc.id];
   const competing=journals.filter(j=>j.source_id===doc.id||[j.scenario_other_ref,j.scenario_invoice_ref,j.scenario_bank_ref,j.scenario_correction_ref].some(ref=>ref?.doc_id===doc.id));
   if(!record||record.doc_id!==doc.id||record.kind!==doc.kind||record.date!==doc.date)fail(doc,'other_source_missing');
   else if(expected.length===0){
    if(record.mode!=='no_entry'||record.journal_id||!validNote(record.note)||competing.length)fail(doc,'no_entry_reason_missing');
    if(data.tax_model==='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending'&&((doc.id==='D10'&&doc.kind==='contract')||(['D12','D14'].includes(doc.id)&&doc.kind==='acceptance'))&&!contractStageRecordMatches(data,state,doc.id,record.contract_stage))fail(doc,'contract_stage_source_mismatch');
    if(data.tax_model==='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending'&&doc.id==='D35'&&doc.kind==='reconciliation'&&!supplierBalanceRecordMatches(data,state,record.reconciliation))fail(doc,'supplier_balance_source_mismatch');
   }else{
    if(record.mode!=='journal'||typeof record.journal_id!=='string')fail(doc,'other_journal_missing');
    candidates=journals.filter(j=>j.id===record.journal_id);
    if(competing.some(j=>j.id!==record.journal_id)||candidates.some(j=>!['manual','invoice'].includes(j.source_type)||
     j.scenario_correction_ref||
     (j.scenario_other_ref&&(j.scenario_other_ref.doc_id!==doc.id||j.scenario_other_ref.kind!==doc.kind))||
     (j.source_type==='manual'&&/^D(?:0[1-9]|[12][0-9]|3[0-6])$/.test(j.source_id||'')&&j.source_id!==doc.id)||
     (j.source_type==='invoice'&&Object.values(links).includes(j.source_id))))fail(doc,'other_source_reused');
   }
  }
  if(data.tax_model==='exclusive_for_preliminary_training; VAT/CIT/PIT/ZUS legally_pending'&&doc.kind==='asset'&&['D06','D28','D29'].includes(doc.id)&&!protectedAssetEvidence(data,state,doc.id))fail(doc,'asset_source_chain_mismatch');
  if(expected.length){
   const j=candidates[0];
   if(candidates.length!==1||!j||typeof j.id!=='string'||!j.id||journalIds.has(j.id)||j.date!==doc.date||!Array.isArray(j.lines)){
    fail(doc,'journal_missing_duplicate_or_wrong_date');
   }else{
    const lines=j.lines.map(l=>({account:l.account,debit_cents:l.debit,credit_cents:l.credit}));
    if(!checkJournalAttempt(data,doc.id,{lines}).correct)fail(doc,'journal_accounts_or_amount_mismatch');
    else{journalIds.add(j.id);actual[doc.id]={lines,tries:1};}
   }
  }else{
   if(candidates.length)fail(doc,'unexpected_posting');
   if(issues.length===before)actual[doc.id]={lines:[],tries:1};
  }
  records.push({doc_id:doc.id,kind:doc.kind,passed:issues.length===before});
 }
 const extra=monthJournals.filter(j=>!journalIds.has(j.id)).length;
 if(extra)issues.push({doc_id:null,code:'unrelated_month_postings',count:extra});
 if(monthJournals.length!==journalIds.size)issues.push({doc_id:null,code:'month_journal_count_mismatch'});
 const bankDocs=data.documents.filter(d=>['bank_in','bank_out'].includes(d.kind));
 const monthBank=shape?state.bank.filter(b=>typeof b?.date==='string'&&b.date.slice(0,7)===period):[];
 if(monthBank.length!==bankDocs.length||monthBank.some(b=>!bankDocs.some(d=>d.id===b.id)))issues.push({doc_id:null,code:'unrelated_month_bank_rows'});
 const closing=journalClosingPreview(data,actual);
 return {complete:practice.training_consistent&&issues.length===0&&closing.model_reconciled,
  practice_complete:practice.training_consistent,documents_verified:records.filter(r=>r.passed).length,documents_total:records.length,
  postings_verified:journalIds.size,postings_total:data.documents.filter(d=>model.entries[d.id].lines.length>0).length,
  issues,records,closing};
}
