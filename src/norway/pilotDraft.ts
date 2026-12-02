// Browser drafts last for this tab and belong to one participant and one assignment.
export type DraftData={form:Record<string,string>;rows:number};
const prefix='ta:norge-pilot:draft:';
const canWrite=(state:any)=>state?.status==='open'||state?.status==='revise';
function identity(state:any){
 return [state.kind,state.number??'',state.id??'',state.revision??'',state.status,
  state.material?.assignedScenario?.id??'',state.question??'',state.feedback??''];
}
export function draftKey(user:string,course:string,locale:string){
 return prefix+user+':'+course+':'+locale;
}
export function loadDraft(key:string,state:any):DraftData|null {
 try{
  const raw=window.sessionStorage.getItem(key);
  if(!raw)return null;
  const value=JSON.parse(raw);
  if(!canWrite(state)||JSON.stringify(value.assignment)!==JSON.stringify(identity(state))){
   window.sessionStorage.removeItem(key);
   return null;
  }
  if(!value.form||Array.isArray(value.form)||typeof value.form!=='object'||
    Object.values(value.form).some(x=>typeof x!=='string')||!Number.isInteger(value.rows)||value.rows<5||value.rows>12)return null;
  return {form:value.form,rows:value.rows};
 }catch{return null}
}
export function writeDraft(key:string,state:any,data:DraftData):boolean {
 if(!canWrite(state))return false;
 try{window.sessionStorage.setItem(key,JSON.stringify({assignment:identity(state),...data}));return true}catch{return false}
}
export function clearDraft(key:string){
 try{window.sessionStorage.removeItem(key)}catch{}
}
export function clearAccountDrafts(user:string){
 try{const storage=window.sessionStorage;for(let i=storage.length-1;i>=0;i--){
  const key=storage.key(i);if(key?.startsWith(prefix+user+':'))storage.removeItem(key);
 }}catch{}
}
