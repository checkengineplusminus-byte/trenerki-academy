/** Student homework helpers. Submitting is evidence of work, NEVER a passing grade. */
export function homeworkCanSubmit(response){
 return typeof response==='string' && response.trim().length>=120 && response.length<=10000;
}
export function homeworkSubmitted(row){
 return !!row && Number.isSafeInteger(row.version) && row.version>=1 &&
  typeof row.submitted_at==='string' && !Number.isNaN(Date.parse(row.submitted_at)) &&
  homeworkCanSubmit(row.response);
}
export function homeworkVersion(row){
 return row&&Number.isSafeInteger(row.version)&&row.version>=1?row.version:null;
}
export function homeworkProgress(rows,expectedTopics){
 const allowed=Array.isArray(expectedTopics)?
  new Set(expectedTopics.filter(n=>Number.isInteger(n)&&n>=1&&n<=100)):null;
 const total=allowed?allowed.size:expectedTopics;
 if(!Array.isArray(rows)||!Number.isSafeInteger(total)||total<0)return null;
 const seen=new Set(),valid=[];
 for(const row of rows){
  if(!Number.isInteger(row?.topic_no)||row.topic_no<1||row.topic_no>100||seen.has(row.topic_no))continue;
  seen.add(row.topic_no);
  if((!allowed||allowed.has(row.topic_no))&&homeworkSubmitted(row))valid.push(row.topic_no);
 }
 return {submitted:valid.length,total,topics:valid.sort((a,b)=>a-b)};
}
export function firstUnfinishedPracticeTopic(quizProgress,homeworkSummary){
 if(quizProgress?.known!==true||!homeworkSummary||!Array.isArray(homeworkSummary.topics))return null;
 const submitted=new Set(homeworkSummary.topics);
 return Object.keys(quizProgress.byTopic).map(Number).sort((a,b)=>a-b)
  .find(n=>!quizProgress.byTopic[n].passed||!submitted.has(n))??null;
}

// Read-only course navigation; completion here refers only to exercises and submitted homework, never exam eligibility.
export function programLearningOverview(topics,visibleTopicIds,quizProgress,homeworkSummary){
 const valid=n=>Number.isInteger(n)&&n>=1&&n<=100;
 const list=Array.isArray(topics)?topics.filter(t=>valid(t?.topic_no)&&Number.isInteger(t.section_no)&&t.section_no>=1&&t.section_no<=10):[];
 const unique=[...new Map(list.map(t=>[t.topic_no,t])).values()].sort((a,b)=>a.topic_no-b.topic_no);
 const visible=new Set(Array.isArray(visibleTopicIds)?visibleTopicIds.filter(valid):[]);
 const known=quizProgress?.known===true&&!!quizProgress.byTopic&&Array.isArray(homeworkSummary?.topics);
 const submitted=new Set(known?homeworkSummary.topics:[]);
 const done=Object.fromEntries(unique.map(t=>[t.topic_no,known&&visible.has(t.topic_no)&&quizProgress.byTopic[t.topic_no]?.passed===true&&submitted.has(t.topic_no)]));
 const available=unique.filter(t=>visible.has(t.topic_no));
 const completed=known?available.filter(t=>done[t.topic_no]).length:null;
 const complete=known&&unique.length===100&&list.length===100&&available.length===100&&completed===100;
 const resumeTopic=(known?available.find(t=>!done[t.topic_no]):available[0])?.topic_no??null;
 const sections=Array.from({length:10},(_,i)=>{
  const items=unique.filter(t=>t.section_no===i+1),shown=items.filter(t=>visible.has(t.topic_no));
  return {section:i+1,total:items.length,available:shown.length,done:known?shown.filter(t=>done[t.topic_no]).length:null};
 });
 return {known,complete,resumeTopic,completed,available:available.length,sections,done};
}
