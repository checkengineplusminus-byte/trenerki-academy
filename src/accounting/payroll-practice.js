/**
 * Fikcyjna lista płac: uzgodnienie wpisanego brutto, potrąceń i wypłaty.
 * Bez naliczania ustawowych składek, podatku, terminów ani wysyłek.
 * Oddzielny klucz zachowuje pełną zgodność ze starszą kartoteką pracowników.
 */
import {PERSONNEL_IDS,readPersonnelCases,personnelDraftReview,PERSONNEL_FLAGS} from './personnel-practice.js';
const STORE='simulator_payroll_v1',SCENARIO='core-v3-payroll-training-2026-01-v1';
import {SCENARIO_ID} from './simulator-core.js';
// A separate personnel practice must never add a second wage accrual to the
// protected month. Recognize its persisted source markers even before D24.
export function isProtectedPayrollOffice(state){
 if(!state||typeof state!=='object')return false;
 return ['simulator_attempts_v1','simulator_bank_exercise_v1','simulator_journal_attempts_v1',
  'scenario_invoice_links_v1','scenario_other_sources_v1'].some(k=>state[k]?.scenario_id===SCENARIO_ID)||
  (Array.isArray(state.journals)&&state.journals.some(j=>[j?.scenario_other_ref,j?.scenario_invoice_ref,j?.scenario_bank_ref,j?.scenario_correction_ref].some(r=>r?.scenario_id===SCENARIO_ID)));
}
export function assertSeparatePayrollOffice(state){
 if(isProtectedPayrollOffice(state))throw new Error('W biurze D01–D36 płace rozlicz przez D24–D26. P01/P02 wykonaj w osobnym fikcyjnym biurze, aby nie dublować kosztu ani przelewu.');
}
export const PAYROLL_FIELDS=Object.freeze({
 social_cents:'Składki społeczne pracownika – kwota z zadania',
 health_cents:'Składka zdrowotna – kwota z zadania',
 pit_cents:'Zaliczka PIT – kwota z zadania',
 other_cents:'Inne potrącenia – kwota z zadania',
 employer_extra_cents:'Dodatkowy koszt pracodawcy – kwota z zadania',
 paid_cents:'Kwota faktycznie oznaczona jako wypłacona w ćwiczeniu'
});
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;

/** Zestawienie jawnie wybranego wiersza FIKCYJNEGO wyciągu CSV.
 * Nie oznacza wykonania przelewu w banku ani powstania dekretu Wn/Ma.
 */
const BANK_ID=/^[A-Za-z0-9_/-]{1,100}$/;
const validBankId=id=>id===undefined||id===''||(typeof id==='string'&&BANK_ID.test(id));
function checkBankLink(state,c){
 const id=c?.bank_transaction_id||'';
 if(!id)return {status:'not_linked',actual_bank_verified:false};
 if(!validBankId(id)||!Number.isSafeInteger(c.paid_cents)||c.paid_cents<=0)
  return {status:'invalid_link',actual_bank_verified:false};
 const items=Array.isArray(state?.bank)?state.bank:[];
 const row=items.find(b=>b?.id===id);
 if(!row)return {status:'missing_bank_row',bank_id:id,actual_bank_verified:false};
 if(!Number.isSafeInteger(row.amount_cents)||row.amount_cents!==-c.paid_cents)
  return {status:'amount_mismatch',bank_id:id,actual_bank_verified:false};
 if(row.date!==c.paid_on)return {status:'date_mismatch',bank_id:id,actual_bank_verified:false};
 if(Array.isArray(state?.matches)&&state.matches.some(x=>x?.bank_id===id))
  return {status:'already_allocated_to_invoice',bank_id:id,actual_bank_verified:false};
 const raw=state?.[STORE]?.entries;
 if(raw&&typeof raw==='object'&&PERSONNEL_IDS.some(other=>other!==c.employee_id&&raw[other]?.bank_transaction_id===id))
  return {status:'duplicate_payroll_assignment',bank_id:id,actual_bank_verified:false};
 return {status:'matched_training_csv',bank_id:id,amount_cents:c.paid_cents,
  csv_row_date:row.date,actual_bank_verified:false,ledger_posted:false};
}
/**
 * Powiązanej pozycji CSV nie wolno następnie przypisać do faktury.
 * Kontrola jest symetryczna względem checkBankLink() w karcie płac.
 */
export function bankRowAvailableForInvoice(state,bankId){
 if(typeof bankId!=='string'||!BANK_ID.test(bankId)||!Array.isArray(state?.bank)||
    !state.bank.some(row=>row?.id===bankId))return false;
 const stored=state?.[STORE];
 if(stored?.scenario_id!==SCENARIO||!stored.entries||
    typeof stored.entries!=='object'||Array.isArray(stored.entries))return true;
 return !PERSONNEL_IDS.some(id=>stored.entries[id]?.bank_transaction_id===bankId);
}
export function payrollBankMatch(state,id){
 const c=readPayrollPractices(state)[id];
 if(!c)return {status:'no_payroll',actual_bank_verified:false};
 if(!eligibleEmployee(readPersonnelCases(state)[id],c))
  return {status:'personnel_stale',actual_bank_verified:false};
 return checkBankLink(state,c);
}

const validDate=x=>{
 if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;
 const [y,m,d]=x.split('-').map(Number);
 if(y<2000||y>2100||m<1||m>12||d<1||d>31)return false;
 const v=new Date(Date.UTC(y,m-1,d));
 return v.getUTCFullYear()===y&&v.getUTCMonth()===m-1&&v.getUTCDate()===d;
};
const validPeriod=p=>typeof p==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(p)&&Number(p.slice(0,4))>=2000&&Number(p.slice(0,4))<=2100;
export function payrollMath(c){
 const deductions_cents=c.social_cents+c.health_cents+c.pit_cents+c.other_cents;
 return {deductions_cents,net_cents:c.gross_cents-deductions_cents,
   outstanding_cents:c.gross_cents-deductions_cents-c.paid_cents,
   total_employer_cost_cents:c.gross_cents+c.employer_extra_cents};
}
export function validPayrollPractice(c){
 if(!c||typeof c!=='object'||Array.isArray(c)||!PERSONNEL_IDS.includes(c.employee_id)||!validPeriod(c.period))return false;
 if(!nonnegative(c.gross_cents)||!c.gross_cents||
  !Object.keys(PAYROLL_FIELDS).every(k=>nonnegative(c[k])))return false;
 const m=payrollMath(c);
 return Number.isSafeInteger(m.total_employer_cost_cents)&&
  m.deductions_cents<=c.gross_cents&&c.paid_cents<=m.net_cents&&
  validBankId(c.bank_transaction_id)&&(!c.bank_transaction_id||c.paid_cents>0)&&
  typeof c.paid_on==='string'&&
  (c.paid_cents===0?c.paid_on==='':validDate(c.paid_on));
}
function eligibleEmployee(person,c){
 return person&&c.gross_cents===person.monthly_gross_cents&&
  c.period>=person.starts_on.slice(0,7)&&
  (!person.ends_on||c.period<=person.ends_on.slice(0,7))&&
  (!c.paid_on||c.paid_on>=person.starts_on);
}
export function readPayrollPractices(state){
 const v=state?.[STORE];if(!v||v.scenario_id!==SCENARIO||!v.entries||
  typeof v.entries!=='object'||Array.isArray(v.entries))return {};
 return Object.fromEntries(Object.entries(v.entries).filter(([id,c])=>
  PERSONNEL_IDS.includes(id)&&c?.employee_id===id&&validPayrollPractice(c))
  .map(([id,c])=>[id,{...c}]));
}
export function withPayrollPractice(state,c){
 assertSeparatePayrollOffice(state);
 if(!validPayrollPractice(c))throw new Error('Kwoty, daty i suma potrąceń są nieprawidłowe. Sprawdź brutto, netto, wypłatę i miesiąc.');
 const people=readPersonnelCases(state);
 if(!eligibleEmployee(people[c.employee_id],c))
  throw new Error('Najpierw zapisz osobę w Kadrach. Miesiąc musi obejmować czas umowy, a brutto odpowiadać kartotece.');
 if(c.bank_transaction_id&&checkBankLink(state,c).status!=='matched_training_csv')
  throw new Error('Wybierz inną pozycję fikcyjnego CSV: data, kwota i kierunek muszą być zgodne, a identyfikator niewykorzystany.');
 return {...state,[STORE]:{scenario_id:SCENARIO,
  entries:{...readPayrollPractices(state),[c.employee_id]:{...c}}}};
}
export function payrollReview(state,id){
 const c=readPayrollPractices(state)[id],person=readPersonnelCases(state)[id];
 if(!c)return {recorded:false,actual_bank_match:'not_tested',
   legal_rates:'not_verified',official_forms:'not_generated'};
 const m=payrollMath(c);
 const eligible=!!eligibleEmployee(person,c);
 return {...m,recorded:true,eligible,payroll_month:c.period,
  actual_bank_match:'not_tested',training_bank_match:payrollBankMatch(state,id).status,
  legal_rates:'not_verified',official_forms:'not_generated',approved_payroll:false,
  message:eligible?'Bilans zadania liczbowego. Kwoty składek/PIT wprowadzono ręcznie, nie wyliczono według prawa.':
    'Zmieniono kartotekę albo daty. Popraw kartę płac przed uznaniem jej za spójną.'};
}

/**
 * Zestawienie środków potrzebnych do wypłat z zapisanych ćwiczeń.
 * Nie łączy różnych miesięcy, odrzuca rozrachunki niezgodne z kartoteką,
 * nie odczytuje banku ani nie udaje potwierdzenia wypłaty czy stawek.
 * Odczyt wyłącznie; nie modyfikuje istniejącego stanu użytkownika.
 */
export function payrollPeriodSummary(state){
 const cases=readPayrollPractices(state),people=readPersonnelCases(state);
 const groups=new Map(),excluded_employee_ids=[];
 for(const id of PERSONNEL_IDS){
  const c=cases[id];
  if(!c)continue;
  if(!eligibleEmployee(people[id],c)){excluded_employee_ids.push(id);continue;}
  if(!groups.has(c.period))groups.set(c.period,{
   period:c.period,employee_count:0,gross_cents:0,deductions_cents:0,
   net_cents:0,paid_cents:0,outstanding_cents:0,employer_extra_cents:0,
   training_csv_matched_cents:0,training_csv_unmatched_cents:0,
   total_employer_cost_cents:0
  });
  const x=groups.get(c.period),m=payrollMath(c);
  x.employee_count++;
  x.gross_cents+=c.gross_cents;
  x.deductions_cents+=m.deductions_cents;
  x.net_cents+=m.net_cents;
  x.paid_cents+=c.paid_cents;
  if(payrollBankMatch(state,id).status==='matched_training_csv')x.training_csv_matched_cents+=c.paid_cents;
  else x.training_csv_unmatched_cents+=c.paid_cents;
  x.outstanding_cents+=m.outstanding_cents;
  x.employer_extra_cents+=c.employer_extra_cents;
  x.total_employer_cost_cents+=m.total_employer_cost_cents;
 }
 return {periods:[...groups.values()].sort((a,b)=>a.period.localeCompare(b.period)),
  excluded_employee_ids,bank_match:'not_tested',legal_rates:'not_verified',
  cashflow_type:'declared_training_payments_not_bank_verified'};
}


/** Czytelny wzorzec dekretu miesięcznego do SAMODZIELNEJ pracy w dzienniku.
 * Brak automatycznego zapisu, brak naliczania prawa podatkowego i ZUS.
 * Przykładowy plan kont; indywidualny plan kont wymaga odrębnego uzgodnienia.
 * Inne potrącenia i dodatkowe koszty pracodawcy wymagają klasyfikacji źródeł.
 */
export function payrollJournalPreview(state,employeeId){
 const c=readPayrollPractices(state)[employeeId],person=readPersonnelCases(state)[employeeId];
 if(!c||!eligibleEmployee(person,c))
  return {ready:false,reason:'Brak spójnej kartoteki pracownika i karty płac; najpierw popraw daty i brutto.',
   ledger_posted:false,legal_verified:false};
 const m=payrollMath(c);
 const descriptions={
  '404':'Wynagrodzenia brutto — koszt modelu',
  '231':'Rozrachunki z tytułu wynagrodzeń — netto',
  '229':'Rozrachunki ze składek pracownika — uproszczony model',
  '220':'Zaliczka PIT — kwota ręcznie podana',
  '234':'Inne potrącenia — wymagają ustalenia odbiorcy',
  '130':'Rachunek bankowy — fikcyjny CSV'
 };
 const line=(account,side,amount)=>({
  account,label:descriptions[account],
  debit_cents:side==='debit'?amount:0,
  credit_cents:side==='credit'?amount:0
 });
 const accrual=[
  line('404','debit',c.gross_cents),
  ...(m.net_cents?[line('231','credit',m.net_cents)]:[]),
  ...(c.social_cents+c.health_cents?[line('229','credit',c.social_cents+c.health_cents)]:[]),
  ...(c.pit_cents?[line('220','credit',c.pit_cents)]:[]),
  ...(c.other_cents?[line('234','credit',c.other_cents)]:[])
 ];
 const totals=lines=>({
  lines,
  debit_cents:lines.reduce((n,x)=>n+x.debit_cents,0),
  credit_cents:lines.reduce((n,x)=>n+x.credit_cents,0)
 });
 const accrualSummary=totals(accrual);
 const match=payrollBankMatch(state,employeeId);
 const payment=match.status==='matched_training_csv'&&c.paid_cents>0
  ?totals([line('231','debit',c.paid_cents),line('130','credit',c.paid_cents)]):null;
 return {
  ready:true,employee_id:employeeId,period:c.period,
  accrual:{...accrualSummary,balanced:accrualSummary.debit_cents===accrualSummary.credit_cents},
  payment:payment?{...payment,balanced:payment.debit_cents===payment.credit_cents}:null,
  payment_status:match.status,
  net_cents:m.net_cents,
  outstanding_cents:m.outstanding_cents,
  unclassified_employer_cost_cents:c.employer_extra_cents,
  declared_other_deductions_cents:c.other_cents,
  ledger_posted:false,actual_bank_verified:false,legal_verified:false,
  disclaimer:'Propozycja kont do symulacji; klasyfikacja pozostałych potrąceń, dodatkowych kosztów pracodawcy i zgodność z prawem wymagają dokumentów i recenzji. Nie zapisano żadnego dekretu.'
 };
}


/**
 * Kontrola spójności cyklu fikcyjnego pracownika: umowa -> dokumenty ->
 * lista płac -> wypłata -> rozliczenie przy odejściu.
 *
 * Jest to nawigacja po zapisanych czynnościach ucznia, NIE kontrola:
 * ważności umowy, stawek ZUS/PIT, prawdziwego przelewu, dekretu księgowego,
 * deklaracji ani autoryzowanego testu E2E. Nie mutuje żadnych danych.
 */
export function payrollLifecycleChecklist(state,employeeId){
 if(!PERSONNEL_IDS.includes(employeeId))
  return {employee_id:employeeId,steps:[],next_action:'Wybierz fikcyjną osobę P01 lub P02.',
   ready_for_training_review:false,legal_review:'not_tested',real_bank:'not_verified',
   actual_documents:'not_verified',ledger_posted:false,real_e2e:'not_tested'};
 const person=readPersonnelCases(state)[employeeId];
 const wage=readPayrollPractices(state)[employeeId];
 const drafts=personnelDraftReview(person);
 const report=payrollReview(state,employeeId);
 const bank=payrollBankMatch(state,employeeId);
 const hasTermination=!!person?.ends_on;
 const requiredExit=['exit_notice_draft','final_settlement_draft','handover_draft'];
 const exitMissing=hasTermination?requiredExit.filter(key=>person.document_drafts[key]!==true):[];
 const prepMissing=person?['contract_draft','onboarding_draft','payroll_draft']
  .filter(key=>person.document_drafts[key]!==true):[];
 const eligible=!!(wage&&report.eligible);
 const settled=eligible&&report.outstanding_cents===0&&wage.paid_cents>0;
 const steps=[
  {key:'personnel',label:'Fikcyjna kartoteka i chronologia umowy',
   status:person?'recorded':'missing',
   detail:person?'Zapisano daty i miesięczne brutto. Nie zweryfikowano ważności umowy.':'Najpierw zapisz fikcyjną osobę w zakładce Kadry.'},
  {key:'documents',label:'Projekty dokumentów kadrowych',
   status:!person?'blocked':prepMissing.length?'pending':'marked_by_student',
   detail:!person?'Brak kartoteki.':prepMissing.length?
    'Oznacz projekty: '+prepMissing.map(k=>PERSONNEL_FLAGS[k]).join(', ')+'.':
    'Projekty oznaczone przez kursanta; treści dokumentów nie oceniono.'},
  {key:'payroll',label:'Fikcyjna lista płac i rachunek brutto/netto',
   status:!person?'blocked':!wage?'missing':eligible?'arithmetically_consistent':'stale',
   detail:!person?'Najpierw utwórz kartotekę.':!wage?
    'Wpisz kwoty z zadania i zapisz listę płac.':!eligible?
    'Karta płac jest niezgodna z datami lub brutto kartoteki.':
    'Uzgodniono ręcznie podane kwoty, nie naliczono podatków ani ZUS.'},
  {key:'bank',label:'Zgodność wypłaty z jedną pozycją fikcyjnego CSV',
   status:!eligible?'blocked':bank.status==='matched_training_csv'?'csv_matched':'pending',
   detail:!eligible?'Najpierw popraw listę płac.':bank.status==='matched_training_csv'?
    'Zgodne ID, data, kierunek i kwota fikcyjnego wyciągu. Nie potwierdza prawdziwego banku.':
    'Sprawdź CSV i powiązanie wypłaty: '+bank.status+'.'},
  {key:'settlement',label:'Rozliczenie całej należnej kwoty netto',
   status:!eligible?'blocked':settled?'amount_reconciled':'pending',
   detail:!eligible?'Brak spójnej karty płac.':settled?
    'Netto równe sumie deklarowanej wypłaty; zweryfikuj osobno dekret Wn/Ma.':
    'W ćwiczeniu pozostaje do rozliczenia '+(report.outstanding_cents/100).toFixed(2)+' PLN.'},
  {key:'exit',label:'Projekty przy zakończeniu zatrudnienia',
   status:!person?'blocked':!hasTermination?'not_applicable':exitMissing.length?'pending':'marked_by_student',
   detail:!person?'Brak kartoteki.':!hasTermination?'Nie wpisano daty odejścia w fikcyjnym przykładzie.':
    exitMissing.length?'Brakuje: '+exitMissing.map(k=>PERSONNEL_FLAGS[k]).join(', ')+'.':
    'Oznaczono trzy projekty, lecz nie oceniono odpraw, urlopu, terminów ani formularzy.'}
 ];
 const satisfactory=new Set(['recorded','marked_by_student','arithmetically_consistent','csv_matched','amount_reconciled','not_applicable']);
 const first=steps.find(step=>!satisfactory.has(step.status));
 return {employee_id:employeeId,steps,next_action:first?first.detail:
  'Przejdź do weryfikacji dekretów, dokumentów i przepisów; brak zaliczenia końcowego.',
  ready_for_training_review:steps.every(step=>satisfactory.has(step.status)),
  training_documents_marked:drafts.recorded&&drafts.missing.length===0,
  legal_review:'not_tested',real_bank:'not_verified',actual_documents:'not_verified',
  ledger_posted:false,real_e2e:'not_tested'};
}
/** Przeniesienie zapisanej fikcyjnej listy płac do NIEZATWIERDZONEGO szkicu.
 * Zachowuje odrębne koszty i wypłatę; nie oblicza stawek PIT/ZUS ani nie wysyła
 * przelewów. Uczeń świadomie weryfikuje i zatwierdza w istniejącym dzienniku. */
export function payrollJournalDraft(state,employeeId,stage,journalId){
 assertSeparatePayrollOffice(state);
 if(!PERSONNEL_IDS.includes(employeeId)||!['accrual','payment'].includes(stage)||
   typeof journalId!=='string'||!/^[A-Za-z0-9_/-]{1,100}$/.test(journalId))
  throw new Error('Wybierz pracownika, etap i identyfikator szkicu.');
 const c=readPayrollPractices(state)[employeeId],preview=payrollJournalPreview(state,employeeId);
 if(!c||!preview.ready)throw new Error('Najpierw popraw i zapisz fikcyjną kartę płac.');
 const plan=stage==='accrual'?preview.accrual:preview.payment;
 if(!plan||!plan.balanced||plan.lines.length<2)
  throw new Error('Brak zgodnego planu Wn/Ma; wypłata wymaga fikcyjnego CSV z poprawną datą i kwotą.');
 const all=Array.isArray(state?.journals)?state.journals:[];
 const live=all.filter(j=>j.status==='posted'&&!j.reversal_of&&!all.some(r=>r.status==='posted'&&r.reversal_of===j.id));
 if(live.some(j=>j.payroll_ref?.employee_id===employeeId&&j.payroll_ref?.period===c.period&&j.payroll_ref?.stage===stage)||
    (stage==='payment'&&live.some(j=>j.source_type==='bank'&&j.source_id===c.bank_transaction_id)))
  throw new Error('Ten etap lub przelew już zaksięgowano; w razie błędu zastosuj storno, nie duplikuj kosztu.');
 const end=new Date(Date.UTC(Number(c.period.slice(0,4)),Number(c.period.slice(5)),0)).toISOString().slice(0,10);
 return {id:journalId,status:'draft',date:stage==='accrual'?end:c.paid_on,
  memo:(stage==='accrual'?'Lista płac':'Wypłata listy płac')+' — '+employeeId+' / '+c.period+' (fikcyjna)',
  source_type:stage==='payment'?'bank':'manual',
  source_id:stage==='payment'?c.bank_transaction_id:'',
  payroll_ref:{employee_id:employeeId,period:c.period,stage},
  lines:plan.lines.map(l=>({account:l.account,debit:l.debit_cents,credit:l.credit_cents}))};
}
