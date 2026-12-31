// Exercise the actual programme route using synthetic records and a local hook harness.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import vm from 'node:vm';
const filename=new URL('../app/program-ksiegowosci.tsx',import.meta.url);
const load=createRequire(filename);
const route=new vm.Script(ts.transpileModule(readFileSync(filename,'utf8'),{
 fileName:filename.pathname,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}
}).outputText);
const all=Array.from({length:100},(_,i)=>({topic_no:i+1,section_no:1+Math.floor(i/10),title_pl:i===36?'Środki trwałe':'Lekcja testowa '+(i+1)}));
const exercise={id:'example',type:'number',expected:21};
const attempt=(n,answer='21')=>({topic_no:n,exercise_id:exercise.id,answer});
const written=n=>({topic_no:n,version:1,submitted_at:'2026-12-01T10:00:00Z',
 response:'Porównałam dwie pozycje testowe z dokumentem zakupu. Po dodaniu 10 i 11 otrzymałam 21. Sprawdziłam sumę jeszcze raz, odejmując od niej drugą kwotę.'});
async function open({width=390,section,answers=[],homework=[],offline=false,topics=all}={}){
 let index=0,first=true;
 const hooks=[],effects=[],exports={};
 function useState(value){
  const key=index++;
  if(!(key in hooks))hooks[key]=value;
  return [hooks[key],next=>{hooks[key]=typeof next==='function'?next(hooks[key]):next;}];
 }
 function onMount(fn){if(first)effects.push(fn)}
 const react={createElement:(type,props,...children)=>({type,props:props||{},children}),useState,useEffect:onMount,
  useRef:value=>useState({current:value})[0],useCallback:fn=>fn};
 const modules={
  react:{default:react,...react},
  'react-native':{StyleSheet:{create:s=>s},useWindowDimensions:()=>({width}),View:'view',Text:'text',TextInput:'input'},
  'expo-router':{useLocalSearchParams:()=>({section}),useRouter:()=>({}),Link:'link',useFocusEffect:onMount},
  '../src/supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:'fixture'}}})},rpc:async()=>({data:{is_editor:false}}),
   from:()=>({select:()=>({order:async()=>({data:topics})})})}},
  '../src/accounting/program-records.js':{readAccountingRecords:async()=>({
    material:{data:topics.map(t=>({topic_no:t.topic_no,material:{exercises:[exercise]}}))},
    saved:{data:answers,error:offline},homework:{data:homework}})},
  '../src/FinalExam':{default:'exam'}
 };
 route.runInNewContext({exports,require:id=>modules[id]??(id.endsWith('.webp')?'fixture':load(id))});
 const collect=v=>v&&typeof v==='object'?Array.isArray(v)?v.flatMap(collect):[v,...collect(v.children)]:[v];
 const words=n=>collect(n).filter(x=>typeof x==='string'||typeof x==='number').join('');
 function render(){
  index=0;
  const nodes=collect(exports.default()).filter(x=>x?.props);
  const text=words(nodes[0]);
  return {text,links:nodes.filter(n=>n.type==='link').map(n=>n.props.href),exam:nodes.find(n=>n.type==='exam'),
   toggle:label=>nodes.find(n=>n.props.onPress&&words(n).includes(label)).props.onPress(),
   search:q=>nodes.find(n=>n.type==='input').props.onChangeText(q)};
 }
 render();first=false;effects.forEach(fn=>fn());await new Promise(resolve=>setImmediate(resolve));
 return render;
}
for(const width of [320,1365]){
 test(width+' · lesson first, tools on request and exact search',async()=>{
  const view=await open({width});
  assert.match(view().text,/Czym jest księgowość\?.*historię księgowości.*Rozpocznij pierwszą lekcję/);
  assert.equal(view().links.find(h=>h?.params?.temat)?.params.temat,'1');
  assert(!view().text.includes('RLS'));
  assert(!view().links.includes('/majatek-ksiegowy'));
  assert.equal(view().exam.props.courseSlug,'ksiegowosc-od-podstaw');
  view().toggle('Narzędzia księgowego');
  assert(view().links.includes('/majatek-ksiegowy'));
  assert(view().links.some(h=>h?.params?.tab==='simulator'));
  view().search('srodki trwale');
  assert.match(view().text,/Środki trwałe/);
  view().search('01');
  assert.match(view().text,/Liczba wyników · 1Znalezione tematy/);
 });
 test(width+' · distinguish a saved mistake, a draft and a submitted homework',async()=>{
  const wrong=await open({width,answers:[attempt(1,'70')],section:'4'});
  assert.match(wrong().text,/Wróć do pierwszej pomyłki/);
  assert.match(wrong().text,/Środki trwałe/);
  const draft=await open({width,answers:[attempt(1)],homework:[{...written(1),submitted_at:null}]});
  assert.match(draft().text,/Dokończ pracę domową/);
  const next=await open({width,answers:[attempt(1)],homework:[written(1)]});
  assert.equal(next().links.find(h=>h?.params?.temat)?.params.temat,'2');
 });
 test(width+' · unknown results never claim completion or overwrite progress',async()=>{
  const offline=await open({width,offline:true});
  assert.match(offline().text,/Nie udało się ustalić miejsca powrotu/);
  assert.doesNotMatch(offline().text,/0 \/ 100|Rozpocznij pierwszą lekcję/);
  const complete=await open({width,answers:all.map(t=>attempt(t.topic_no)),homework:all.map(t=>written(t.topic_no))});
  assert.match(complete().text,/Sprawdź gotowość do egzaminu/);
  const lessonLinks=complete().links.filter(h=>h?.params?.temat);
  assert.equal(lessonLinks.length,1,'Przy zakończonym kursie zostaje tylko świadomy powrót do wstępu');
  assert.equal(lessonLinks[0].params.temat,'1');
  assert.equal(lessonLinks[0].params.start,'wstep');
  assert.doesNotMatch(complete().text,/Rozpocznij pierwszą lekcję|Dokończ pracę domową/);
 });
}
