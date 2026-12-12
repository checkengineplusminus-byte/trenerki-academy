export type PracticeQuestion={q:string;answer:string;why:string;options?:string[]};
export type PracticeUnit={n:number;stage:number;checks:{q:string;yes:string;no:string;why:string}[];selfCheck?:{q:string;answer:string;why:string}};
export type PracticeAttempt={questions:PracticeQuestion[];answers:Record<string,string>;done:boolean};
function shuffled<T>(array:T[]){
 const result=array.slice();
 for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
 return result;
}
function questionBank(lessons:PracticeUnit[]):PracticeQuestion[]{
 const questions=lessons.flatMap(l=>[
  ...l.checks.map(c=>({q:c.q,answer:c.yes,why:c.why,options:[c.yes,c.no]})),
  ...(l.selfCheck?.q&&l.selfCheck.answer?[l.selfCheck]:[])
 ]);
 return [...new Map(questions.map(q=>[q.q,q])).values()];
}
export function drawQuestions(lessons:PracticeUnit[],mock:boolean):PracticeQuestion[]{
 const result:PracticeQuestion[]=[];
 for(const stage of new Set(lessons.map(l=>l.stage))){
  const units=lessons.filter(l=>l.stage===stage);
  const bank=questionBank(units);
  const choices=shuffled(bank.filter(q=>q.options)).map(q=>({...q,options:shuffled(q.options!)}));
  const written=shuffled(bank.filter(q=>!q.options));
  result.push(...(mock?choices.slice(0,1):choices),...(mock?written.slice(0,1):written));
 }
 return shuffled([...new Map(result.map(item=>[item.q,item])).values()]);
}
export function quizRevision(lessons:PracticeUnit[],mock:boolean){
 return JSON.stringify({mock,units:lessons.map(l=>({n:l.n,stage:l.stage,checks:l.checks,selfCheck:l.selfCheck}))});
}
function equivalent(a:PracticeQuestion,b:PracticeQuestion){
 return a.q===b.q&&a.answer===b.answer&&a.why===b.why&&
  JSON.stringify(a.options?.slice().sort())===JSON.stringify(b.options?.slice().sort());
}
export function validPracticeAttempt(value:unknown,lessons:PracticeUnit[],mock:boolean):value is PracticeAttempt{
 if(!value||typeof value!=='object')return false;
 const v=value as PracticeAttempt;
 if(!Array.isArray(v.questions)||!v.answers||typeof v.answers!=='object'||Array.isArray(v.answers)||typeof v.done!=='boolean')return false;
 const bank=questionBank(lessons),byQuestion=new Map(bank.map(q=>[q.q,q]));
 if(v.questions.some(q=>!q||typeof q.q!=='string'||typeof q.answer!=='string'||typeof q.why!=='string'||q.options!==undefined&&(!Array.isArray(q.options)||q.options.some(o=>typeof o!=='string'))))return false;
 if(new Set(v.questions.map(q=>q.q)).size!==v.questions.length||v.questions.some(q=>!byQuestion.has(q.q)||!equivalent(q,byQuestion.get(q.q)!)))return false;
 if(!mock&&v.questions.length!==bank.length)return false;
 if(mock){
  let expected=0;
  for(const stage of new Set(lessons.map(l=>l.stage))){
   const units=lessons.filter(l=>l.stage===stage);
   const stageBank=questionBank(units);
   for(const choice of [true,false]){
    const available=stageBank.filter(q=>!!q.options===choice);
    const drawn=v.questions.filter(q=>!!q.options===choice&&available.some(a=>a.q===q.q));
    if(drawn.length!==(available.length?1:0))return false;
    if(available.length)expected++;
   }
  }
  if(v.questions.length!==expected)return false;
 }
 const drawn=new Map(v.questions.map(q=>[q.q,q]));
 if(Object.entries(v.answers).some(([key,answer])=>!drawn.has(key)||typeof answer!=='string'||answer.length>20000||!!drawn.get(key)?.options&&!drawn.get(key)!.options!.includes(answer)))return false;
 return !v.done||v.questions.every(q=>!!v.answers[q.q]?.trim());
}
