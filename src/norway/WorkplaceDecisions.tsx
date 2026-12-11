import React from 'react';
import LessonActivities from './LessonActivities';
import type {Locale} from './studyClient';

export type WorkplaceCheck={q:string;yes:string;no:string;why:string};
export const decisionsLabel={pl:'Co zrobisz w tej sytuacji?',nb:'Hva gjør du i denne situasjonen?',en:'What would you do in this situation?'};
export default function WorkplaceDecisions({checks,locale}:{checks:WorkplaceCheck[];locale:Locale}){
 const activities=checks.map(check=>({
  id:check.q,kind:'choice' as const,title:check.q,
  options:[{id:'yes',text:check.yes},{id:'no',text:check.no}],
  correct:['yes'],explanation:check.why
 }));
 return <LessonActivities activities={activities} locale={locale}/>;
}
