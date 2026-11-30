/** Source traces for the fictional D01–D36 month.
 * These are model source records, not a substitute for detailed payroll, stock
 * cards or asset registers, nor a tax declaration. All edits go through the
 * existing owner/version checked workspace save RPC. */
import {readScenario,readScenarioAnswers,checkScenarioAnswer,readJournalAttempts,checkJournalAttempt} from './simulator-core.js';
import {livePostings} from './lab-core-base.js';
const dedicated=new Set(['sale','purchase','correction','bank_in','bank_out']);
const signature=lines=>Array.isArray(lines)?lines.map(l=>[l.account,l.debit,l.credit].join(':')).sort().join('|'):'invalid';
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
function eligibleJournal(state,j,doc){
 // A journal bearing another source ID is never a free candidate even
 // if the saved source-record map has been lost or edited.
 const declared=j.scenario_other_ref;
 if(declared&&(declared.doc_id!==doc.id||declared.kind!==doc.kind))return false;
 if(j.source_type==='manual')return !j.scenario_correction_ref&&
  (!/^D(?:0[1-9]|[12][0-9]|3[0-6])$/.test(j.source_id||'')||j.source_id===doc.id);
 if(j.source_type==='invoice')return !Object.values(state?.scenario_invoice_links_v1?.links||{}).includes(j.source_id);
 return false;
}
function compatible(state,doc,lines){
 return livePostings(state).filter(j=>j.date===doc.date&&signature(j.lines)===signature(lines)&&eligibleJournal(state,j,doc));
}
export function inspectOtherSourceLedger(state,rawScenario){
 const scenario=readScenario(rawScenario),saved=records(state,scenario),used=new Set();
 const docs=sourceDocs(scenario),live=Array.isArray(state?.journals)?livePostings(state):[];
 const rows=docs.map(doc=>{
  const attempt=ownAttempt(state,scenario,doc),record=saved[doc.id];
  let status='needs_attempt';
  if(attempt){
   status='needs_source';
   if(record?.doc_id===doc.id&&record.kind===doc.kind&&record.date===doc.date){
    if(attempt.length===0){
     if(record.mode==='no_entry'&&safeNote(record.note)&&
        !live.some(j=>j.source_id===doc.id||j.scenario_other_ref?.doc_id===doc.id))status='recorded_no_entry';
    }else if(record.mode==='journal'&&typeof record.journal_id==='string'&&!used.has(record.journal_id)){
     const j=live.find(j=>j.id===record.journal_id);
     const competing=live.filter(j=>j.source_id===doc.id||j.scenario_other_ref?.doc_id===doc.id);
     if(j&&j.date===doc.date&&signature(j.lines)===signature(attempt)&&
       eligibleJournal(state,j,doc)&&competing.every(x=>x.id===j.id)){
       status='recorded_journal';used.add(j.id);
     }
    }
   }
  }
  return {doc_id:doc.id,title:doc.title,kind:doc.kind,date:doc.date,status,
    requires_note:attempt?.length===0,solved:attempt!==null,
    matching_journals:attempt?.length&&Array.isArray(state?.journals)?
      compatible(state,doc,attempt).filter(j=>!Object.entries(saved).some(([id,r])=>id!==doc.id&&r?.journal_id===j.id)).map(j=>({id:j.id,memo:j.memo||j.id})):[]};
 });
 return {total:rows.length,recorded:rows.filter(r=>r.status.startsWith('recorded_')).length,rows};
}
export function withOtherSourceRecord(state,rawScenario,docId,{note='',journalId=''}={}){
 const scenario=readScenario(rawScenario),doc=sourceDocs(scenario).find(d=>d.id===docId);
 if(!doc||!Array.isArray(state?.journals))throw new Error('Wybierz dowód spoza faktur, banku i korekt.');
 const lines=ownAttempt(state,scenario,doc);
 if(!lines)throw new Error('Najpierw poprawnie rozpoznaj dowód i samodzielnie rozwiąż dekretację.');
 const previous=records(state,scenario),already=inspectOtherSourceLedger(state,scenario).rows.find(r=>r.doc_id===doc.id);
 if(already?.status.startsWith('recorded_'))throw new Error('Ten dowód ma już potwierdzone źródło.');
 let record,journals=state.journals;
 const competing=livePostings(state).filter(j=>j.source_id===doc.id||j.scenario_other_ref?.doc_id===doc.id);
 if(!lines.length){
  if(journalId||competing.length||!safeNote(note))throw new Error('Dowód bez księgowania: wpisz własne uzasadnienie (20–300 znaków), bez danych rzeczywistych.');
  record={doc_id:doc.id,kind:doc.kind,date:doc.date,mode:'no_entry',note:note.trim()};
 }else{
  const matches=compatible(state,doc,lines);
  if(journalId){
   if(!matches.some(j=>j.id===journalId)||competing.some(j=>j.id!==journalId)||
      Object.entries(previous).some(([id,r])=>id!==doc.id&&r?.journal_id===journalId))
    throw new Error('Wybierz jeden zgodny, aktywny dekret, niepowiązany z innym dowodem.');
  }else{
   if(matches.length||competing.length)throw new Error('Istnieje potencjalnie odpowiadający dekret. Powiąż go zamiast księgować drugi raz.');
   let n=1;while(journals.some(j=>j.id==='SC_OTHER_'+doc.id+'_'+n))n++;
   journalId='SC_OTHER_'+doc.id+'_'+n;
   journals=[...journals,{id:journalId,date:doc.date,status:'posted',source_type:'manual',source_id:doc.id,
     memo:'Fikcyjny dowód '+doc.id+' — własna dekretacja',scenario_other_ref:{doc_id:doc.id,kind:doc.kind},lines}];
  }
  record={doc_id:doc.id,kind:doc.kind,date:doc.date,mode:'journal',journal_id:journalId};
 }
 return {...state,journals,scenario_other_sources_v1:{scenario_id:scenario.id,records:{...previous,[doc.id]:record}}};
}
