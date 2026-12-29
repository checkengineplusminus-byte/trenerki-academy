import {supabase} from '../supabase';
import {editableAssignment} from './submittedWork';

export const sja='no-sja-risikovurdering';
export type Locale='nb'|'pl'|'en';
export const riskKeys=['step','hazard','people','before','control','owner','verify','after'] as const;
export const planKeys=['scope','participants','uncertainty','stop','emergency'] as const;
const stageEnds=[3,5,8,11,15,20,25,30];
const title={pl:'SJA i ocena ryzyka',nb:'SJA og risikovurdering',en:'Job safety analysis and risk assessment'};
async function api(action:string,locale:Locale,payload:Record<string,unknown>={}){
 const {data,error}=await supabase.functions.invoke('ta-sja-pilot',{body:{action,locale,payload}});
 if(error||!data?.ok){
  let code=data?.error;
  if(!code&&error?.context?.json){try{code=(await error.context.json())?.error}catch{}}
  throw Error(code||'pilot_unavailable');
 }
 return data;
}
async function study(action:string,locale:Locale,course?:string,arg:Record<string,unknown>={}){
 const {data,error}=await supabase.rpc('ta_no_study',{p_action:action,p_course:course??null,p_lang:locale,p_arg:arg});
 if(error)throw Error(error.message);
 return data;
}
// Only the service responsible for this course may confirm the absence of a grant.
export async function hasCheckoutAccess(locale:Locale,slug:string):Promise<boolean>{
 if(slug===sja){
  try{await api('state',locale);return true}
  catch(error){
   if(error instanceof Error&&error.message==='preview_only')return false;
   throw error;
  }
 }
 const rows=await study('courses',locale);
 if(!Array.isArray(rows))throw Error('access_unavailable');
 return rows.some(row=>row?.slug===slug);
}
export async function courses(locale:Locale){
 const [generic,special]=await Promise.all([study('courses',locale),api('state',locale).catch(e=>{if(e.message==='preview_only')return null;throw e})]);
 return [...(special?[{slug:sja,title:title[locale]}]:[]),...generic] as {slug:string;title:string}[];
}
export async function read(locale:Locale,course:string){
 if(course!==sja)return editableAssignment(await study('read',locale,course));
 const state=await api('state',locale);
 const stage=state.passedStage+1;
 if(stage===9){
  if(!state.examStatus)return {kind:'exam',status:'ready'};
  const exam=await api('exam_read',locale);
  return {...exam,id:exam.attempt,kind:'exam'};
 }
 if(state.nextLesson>stageEnds[stage-1]){
  const c=await api('checkpoint',locale,{stage});
  return {kind:'checkpoint',stage,number:stage,status:c.status||'open',stageQuestions:c.stageQuestions,stageResult:c.stageResult,response:c.response,feedback:c.feedback,material:{task:c.task}};
 }
 const {lesson:l}=await api('lesson',locale,{lesson:state.nextLesson});
 const cap=l.number===30;
 return {kind:cap?'capstone':'lesson',number:l.number,stage,status:(cap?l.capstoneStatus:l.submissionStatus)||'open',feedback:cap?l.capstoneFeedback:l.feedback,
  material:l,response:l.response,cases:l.assignedScenario?[l.assignedScenario]:[],question:l.question,options:l.options};
}
export async function startExam(locale:Locale,course:string){
 return course===sja?api('exam_start',locale):study('exam_start',locale,course);
}
export async function submit(locale:Locale,course:string,state:any,form:Record<string,string>,rows:number){
 if(state.kind==='exam'){
  if(course===sja)return api('exam_submit',locale,{attempt:state.id,answers:form});
  return study('exam_submit',locale,course,{revision:state.revision,id:state.id,answers:form});
 }
 const stageAnswers=state.kind==='checkpoint'?Object.fromEntries((state.stageQuestions??[]).map((q:{id:string})=>[q.id,form['stage-'+q.id]])):undefined;
 if(course!==sja){
  const payload:Record<string,unknown>={revision:state.revision,stageAnswers,exercise:form.exercise,homework:form.homework,answer:form.answer};
  if(state.caseForm){
   payload.sections=state.caseForm.fields.map((_:unknown,i:number)=>form['section-'+i]);
   payload.risks=Array.from({length:6},(_,i)=>form['risk-'+i]);
   payload.decision=form.decision;
  }
  return study('submit',locale,course,payload);
 }
 if(state.kind==='capstone'){
  const general=Object.fromEntries(planKeys.map(k=>[k,form[k]]));
  const entries=Array.from({length:rows},(_,i)=>Object.fromEntries(riskKeys.map(k=>[k,form[i+'-'+k]])));
  return api('submit_capstone',locale,{scenario:state.material.assignedScenario.id,decision:form.decision,general,rows:entries});
 }
 if(state.kind==='checkpoint')return api('submit_checkpoint',locale,{stage:state.stage,answer:form.answer,stageAnswers});
 if(state.options && (form.answer == null || !/^\d+$/.test(form.answer) || Number(form.answer)>=state.options.length))throw Error('answer_required');
 return api('submit_lesson',locale,{lesson:state.number,exercise:form.exercise,homework:form.homework,answer:state.options?Number(form.answer):form.answer});
}
