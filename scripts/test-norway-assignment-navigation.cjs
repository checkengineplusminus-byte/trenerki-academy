// Exercise the actual Expo route and its library with simulated hooks, storage and RPCs.
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const sources=new Map();
function compile(path){
 const result=ts.transpileModule(fs.readFileSync(path,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022},
  fileName:path,reportDiagnostics:true
 });
 assert.deepEqual(result.diagnostics,[]);
 return new vm.Script(result.outputText,{filename:path});
}
function screen(width,lang,work,initial={},storageEnabled=true){
 const storage=new Map(), route={kurs:'no-sja-risikovurdering',lang,...initial};
 const router={setParams:next=>Object.assign(route,next)};
 const browser={sessionStorage:{
  setItem(k,v){if(!storageEnabled)throw Error('disabled');storage.set(k,v)},
  getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)
 }};
 function load(path,modules={}){
  if(!sources.has(path))sources.set(path,compile(path));
  const out={};
  sources.get(path).runInNewContext({exports:out,require:id=>modules[id]??{},window:browser,Error});
  return out;
 }
 let hooks,index,effects;
 function state(value){
  const i=index++,bucket=hooks;
  if(!(i in bucket))bucket[i]=typeof value==='function'?value():value;
  return [bucket[i],v=>{bucket[i]=typeof v==='function'?v(bucket[i]):v}];
 }
 const react={
  createElement:(type,props,...children)=>({type,props:props??{},children}),
  useRef:initial=>state(()=>({current:initial}))[0],useState:state,
  useEffect(fn,deps){
   const [previous,set]=state(null);
   if(!previous||previous.some((v,i)=>v!==deps[i])){set(deps);effects.push(fn)}
  }
 };
 const book={title:'Course',stages:Array.from({length:8},(_,i)=>'Stage '+(i+1)),
  lessons:Array.from({length:30},(_,i)=>({n:i+1,stage:Math.ceil((i+1)/4),checks:[],title:'Unit '+(i+1)}))};
 const common={react:{default:react,...react},'react-native':{
  Platform:{OS:'web'},StyleSheet:{create:x=>x},useWindowDimensions:()=>({width}),View:'view',Text:'text',Pressable:'press',TextInput:'input'
 }};
 const courseOutline=load('src/norway/CourseOutline.tsx',common);
 const library=load('src/norway/StudyLibrary.tsx',{...common,'./CourseOutline':courseOutline});
 const client=load('src/norway/studyClient.ts');
 const labels=load('src/norway/studyLabels.ts').labels;
 const supabase={
  auth:{onAuthStateChange:cb=>{cb('INITIAL_SESSION',{user:{id:'test'}});return {data:{subscription:{unsubscribe(){}}}}}},
  rpc:async method=>{assert.equal(method,'ta_no_course_library');return {data:book}}
 };
 const pilot=load('app/norge-pilot.tsx',{...common,
  'expo-router':{useRouter:()=>router,useLocalSearchParams:()=>route},'../src/supabase':{supabase},
  '../public/academy/norge-practice.mjs':{workplaceCourse:()=>null},
  '../src/norway/studyClient':{...client,read:async()=>work,courses:async()=>[]},
  '../src/norway/finalExamLabels':{finalExamLabels:{[lang]:{}}},'../src/norway/studyLabels':{labels:{[lang]:{...labels[lang],send:'SUBMIT',draft:'UNSAVED'}}},
  '../src/norway/useReadingPosition':{default:()=>({remember:()=>{}})},'../src/norway/CourseOutline':courseOutline,
  '../src/norway/StudyLibrary':library,'../src/norway/sequentialAccess.mjs':require('../src/norway/sequentialAccess.mjs'),'../src/norway/submittedWork':{submittedWork:()=>({form:{},rows:5})},
  '../src/norway/pilotDraft':load('src/norway/pilotDraft.ts')
 });
 const collect=v=>Array.isArray(v)?v.flatMap(collect):v&&typeof v==='object'?[v,...collect(v.children)]:[v];
 const rootHooks=[],outlineHooks=[];
 let libraryHooks=[];
 return {route,async render(){
  let nodes;
  for(let pass=0;pass<6;pass++){
   index=0;hooks=rootHooks;effects=[];
   nodes=collect(pilot.default());
   const lib=nodes.find(n=>n?.type===library.default);
   if(lib){index=0;hooks=libraryHooks;nodes.push(...collect(library.default(lib.props)))}
   else libraryHooks=[];
   const outline=nodes.find(n=>n?.type===courseOutline.default);
   if(outline){index=0;hooks=outlineHooks;nodes.push(...collect(courseOutline.default(outline.props)))}
   if(!effects.length)break;
   effects.forEach(fn=>fn());
   await new Promise(resolve=>setImmediate(resolve));
  }
  const controls=nodes.filter(n=>n?.props).map(n=>n.props);
  return {alert:controls.find(c=>c.message)?.message,lib:controls.find(c=>c.onChooseLesson),text:nodes.filter(n=>typeof n==='string').join(' '),
   inputs:controls.filter(c=>c.onChangeText),action:s=>controls.find(c=>c.label===s),input:controls.find(c=>c.onChangeText),
   choose(n){
    const choice=controls.find(c=>c.testID==='norway-lesson-'+n);
    assert.ok(choice,'Lesson '+n+' is missing from the outline');
    assert.ok(choice.accessibilityLabel.includes(' '+n+'. Unit '+n));
    assert.equal(choice.disabled,false,'Lesson '+n+' should be enabled');
    choice.onPress();
   }
  };
 }};
}
const lesson={kind:'lesson',number:7,stage:3,status:'open',material:{title:'Current work'}};
for(const [lang,practice,toc,contents] of [
 ['pl','Powtórka i ćwiczenia z tej lekcji','Spis 30 lekcji','Spis lekcji'],
 ['nb','Repetisjon og øvelser for denne leksjonen','Oversikt over 30 leksjoner','Leksjonsoversikt'],
 ['en','Review and practise this lesson','Contents of all 30 lessons','Lesson contents']
])for(const width of [390,1365]){
 const name=lang+' '+width+'px';
 test(name+' outline opens current submission and restores its draft',async()=>{
  const app=screen(width,lang,lesson);
  let page=await app.render();
  page.input.onChangeText('Draft 7');
  page=await app.render();
  if(width===390){page.action(toc).fn();page=await app.render()}
  page.choose(6);
  page=await app.render();assert.equal(page.lib.start,6);assert(!page.action('SUBMIT'));
  if(width===390){page.action(contents).click();page=await app.render()}
  page.choose(7);
  page=await app.render();
  assert(!page.lib);assert(page.action('SUBMIT'));assert.equal(page.input.value,'Draft 7');
  page.action(practice).fn();page=await app.render();assert.equal(page.lib.start,7);assert(!page.action('SUBMIT'));
  page.lib.onExit();page=await app.render();assert.equal(page.input.value,'Draft 7');
 });
 test(name+' explicit review, forward reading and direct assignment links remain distinct',async()=>{
  const review=screen(width,lang,lesson,{biblioteka:'1',lekcja:'6'});
  const prior=await review.render();prior.lib.onLesson(7);
  assert.equal((await review.render()).lib.start,7);
  const direct=screen(width,lang,lesson,{lekcja:'7'});
  assert((await direct.render()).action('SUBMIT'));
 });
 test(name+' a stage exam is not mistaken for a lesson with the same number',async()=>{
  const app=screen(width,lang,{kind:'checkpoint',number:7,stage:7,status:'open',material:{}});
  let page=await app.render();assert(!page.action(practice));
  if(width===390){page.action(toc).fn();page=await app.render()}
  page.choose(7);assert.equal((await app.render()).lib.start,7);
 });
 test(name+' disabled storage prevents leaving an unsaved response',async()=>{
  const app=screen(width,lang,lesson,{},false);
  let page=await app.render();page.input.onChangeText('Private draft');
  page=await app.render();page.action(practice).fn();page=await app.render();
  assert(!page.lib);assert.equal(page.alert,'UNSAVED');assert.equal(page.input.value,'Private draft');
 });
 test(name+' capstone opens from the outline and clears practice mode',async()=>{
  const app=screen(width,lang,{kind:'capstone',number:30,stage:8,status:'open',material:{}},{lekcja:'28',biblioteka:'1',spis:'1'});
  let page=await app.render();page.choose(30);page=await app.render();
  assert(!page.lib);assert(page.action('SUBMIT'));assert.equal(app.route.biblioteka,undefined);
 });
}
for (const lang of ['pl','nb','en']) {
 const words=({pl:['Wstrzymać do wyjaśnienia','Przejdź do pola','Opisz inne zagrożenie'],nb:['Avvent avklaring','Gå til feltet','Beskriv en annen fare'],en:['Hold pending verification','Go to field','Describe a different hazard']})[lang];
 for(const manager of [false,true])test(lang+' identifies the missing field and duplicate hazard in '+(manager?'management case':'SJA'),async()=>{
  const work={kind:manager?'checkpoint':'capstone',stage:8,number:manager?8:30,material:{},status:'open',
   ...(manager?{caseForm:{scenario:{title:'Test',description:'Test'},fields:['Section A','Section B']}}:{})};
  const app=screen(390,lang,work,manager?{kurs:'no-hms-for-ledere'}:{});
  let page=await app.render();
  const risk=manager?3:6,repeat=risk+(manager?1:8);
  const label=page.inputs[repeat].accessibilityLabel;
  assert.equal(page.inputs.length,manager?9:45);
  page.inputs.forEach((field,i)=>field.onChangeText('A sufficiently long separate description '+i));
  page.inputs[1].onChangeText('x'.repeat(manager?19:11));
  page.inputs[repeat].onChangeText(manager?'A SUFFICIENTLY LONG SEPARATE DESCRIPTION 3':'A   sufficiently long separate description 6');
  page=await app.render();
  assert.equal(page.action('SUBMIT').disabled,true);
  assert(page.action(words[1]+' · '+page.inputs[1].accessibilityLabel));
  page.inputs[1].onChangeText('x'.repeat(manager?20:12));
  page=await app.render();
  assert(page.text.includes(words[2]));
  assert(page.action(words[1]+' · '+label));
  assert.equal(page.action('SUBMIT').disabled,true);
  page.inputs[repeat].onChangeText('y'.repeat(manager?20:3));
  page=await app.render();
  assert.equal(page.action('SUBMIT').disabled,true);
  page.action(words[0]).fn();
  page=await app.render();
  assert.equal(page.action('SUBMIT').disabled,false);
 });
}
