// Read only the current participant's records. The course reader fetches full lessons individually.
import {readPages} from '../learning/course-progress.js';
import {buildCorePracticeProgress} from './core-progress.js';
import {homeworkProgress} from './homework-core.js';

export async function readAccountingRecords(client,userId,editor=false){
 const projection=editor?'topic_no,editorial_status,material':'topic_no,editorial_status,exercises:material->exercises';
 const [materials,answers,homework]=await Promise.all([
  client.from('ta_accounting_core_materials_v3').select(projection).order('topic_no'),
  readPages(()=>client.from('ta_accounting_core_answers_v3').select('topic_no,exercise_id,answer',{count:'exact'})
   .eq('user_id',userId).order('topic_no').order('exercise_id')).then(data=>({data,error:null}),error=>({data:null,error})),
  client.from('ta_accounting_core_homework_v3').select('topic_no,response,version,submitted_at').eq('user_id',userId)
 ]);
 const rows=materials.data?.map(row=>editor?row:{...row,material:{exercises:row.exercises}})??[];
 return {material:{data:rows,error:materials.error},saved:answers,homework};
}

export function accountingCardProgress({material,saved,homework}){
 const rows=material.data;
 const result=buildCorePracticeProgress(rows,rows,saved.data,{materialsReady:!material.error,answersReady:!saved.error});
 const written=!homework.error&&result.known?homeworkProgress(homework.data,Object.keys(result.byTopic).map(Number)):null;
 const lessonCount=100;
 const completedCount=written?written.topics.filter(n=>result.byTopic[n]?.passed).length:0;
 return {lessonCount,completedCount,progress:completedCount,progressAvailable:!!written,
  programTopics:material.error?null:rows.length,
  started:!!(saved.data?.length||homework.data?.length)};
}
