// Run the actual account screen with a local auth stub. No mail or payments.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as feedback from '../src/accountFeedback.mjs';

const result=ts.transpileModule(readFileSync('app/konto.tsx','utf8'),{
 compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true},
 fileName:'app/konto.tsx',reportDiagnostics:true
});
assert.deepEqual(result.diagnostics,[]);

async function screen(params,user=null){
 const state=[],effects=[],navigation=[],signups=[],urls=[];
 let index=0,tree;
 const react={
  createElement:(type,props,...children)=>({type,props:{...props,children}}),Fragment:'Fragment',
  useState(initial){const n=index++;if(!(n in state))state[n]=initial;return [state[n],value=>{state[n]=typeof value==='function'?value(state[n]):value}];},
  useRef(initial){const n=index++;return state[n]??={current:initial};},
  useEffect(cb){const n=index++;if(!state[n]){state[n]=true;effects.push(cb);}}
 };
 const auth={
  initialize:async()=>({}),getUser:async()=>({data:{user}}),
  onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
  signInWithPassword:async({password})=>password==='wrong'?{error:{code:'invalid_credentials'}}:{},
  signUp:async body=>{signups.push(body);return {data:{session:null}};},
  updateUser:async()=>({}),resetPasswordForEmail:async()=>({})
 };
 const api={
  react:{__esModule:true,default:react,...react},
  'react-native':{Text:'Text',Pressable:'Pressable',TextInput:'TextInput',View:'View',ScrollView:'ScrollView',Platform:{OS:'web'},useWindowDimensions:()=>({width:390}),Linking:{openURL:url=>urls.push(url)}},
  'expo-router':{useLocalSearchParams:()=>params,useRouter:()=>({replace:to=>navigation.push(JSON.parse(JSON.stringify(to))),push:to=>navigation.push(to)})},
  '../src/supabase':{supabase:{auth},getAuthRedirectError:()=>null,isPasswordRecoveryRedirect:()=>false,getInitialAuthCallbackHash:()=>user?'#type=signup':''},
  '../src/academyApi':{academyAction:async()=>({})},'../src/giftCode':{validGiftCode:()=>''},'../src/accountFeedback.mjs':feedback
 };
 const mod={exports:{}};
 vm.runInNewContext(result.outputText,{module:mod,exports:mod.exports,require:id=>api[id],setTimeout:()=>0,clearTimeout:()=>{}});
 async function render(){
  index=0;tree=mod.exports.default();
  if(effects.length){effects.splice(0).forEach(f=>f());await new Promise(resolve=>setImmediate(resolve));await render();}
 }
 const words=node=>Array.isArray(node)?node.map(words).join(''):typeof node==='string'||typeof node==='number'?String(node):node?.props?words(node.props.children):'';
 const walk=node=>Array.isArray(node)?node.flatMap(walk):node?.props?[node,...walk(node.props.children)]:[];
 await render();
 return {navigation,signups,urls,text:()=>words(tree),
  async press(label){const btn=walk(tree).find(n=>n.type==='Pressable'&&words(n)===label);assert.ok(btn,'Missing '+label);assert.ok(!btn.props.disabled);await btn.props.onPress();await new Promise(resolve=>setImmediate(resolve));await render();},
  async fill(label,value){const input=walk(tree).find(n=>n.type==='TextInput'&&n.props.placeholder===label);assert.ok(input,'Missing '+label);input.props.onChangeText(value);await render();}
 };
}
const course='no-grunnleggende-hms';
for(const [lang,email,passwd,login,signup,fullName,newPass,submit,error,reset,send,confirmed,back] of [
 ['nb','E-postadresse','Passord','Logg inn','Opprett ny konto','Fullt navn','Passord (minst 8 tegn)','Opprett konto','Feil e-postadresse','Glemt passord?','Send lenke','Åpne Mine kurs →','← Alle kurs'],
 ['en','Email address','Password','Sign in','Create a new account','Full name','Password (at least 8 characters)','Create account','Incorrect email','Forgot password?','Send link','Open My courses →','← All courses']
]){
 test(lang+' login and course return preserve language, course and lesson',async()=>{
  for(const next of ['norge-kjop','norge-pilot']){
   const page=await screen({lang,next,...(next==='norge-kjop'?{course}:{kurs:course,lekcja:'7'})});
   assert.doesNotMatch(page.text(),/hasło|Regulamin|Konto prywatne|Zaloguj|kursów|rejestracja/i);
   await page.press(back);assert.equal(page.urls[0],'https://trenerki.com/academy/norge.html?lang='+lang);
   await page.fill(email,'learner@example.invalid');await page.fill(passwd,'wrong');await page.press(login);assert.ok(page.text().includes(error));
   await page.fill(passwd,'correct123');await page.press(login);
   assert.deepEqual(page.navigation.at(-1),{pathname:'/'+next,params:{lang,kurs:course,...(next==='norge-pilot'?{lekcja:'7'}:{})}});
  }
 });
 test(lang+' registration, confirmation and password recovery',async()=>{
  const page=await screen({lang,next:'norge-kjop',course});
  await page.press(signup);await page.fill(fullName,'Test Learner');await page.fill(email,'learner@example.invalid');await page.fill(newPass,'testing123');await page.press(submit);
  assert.doesNotMatch(page.text(),/Konto utworzone|Wyślij ponownie|hasło|Mam już/);
  const metadata=page.signups[0].options.data;
  assert.equal(metadata.pending_no_language,lang);assert.equal(metadata.pending_course,course);assert.equal(metadata.pending_checkout,'norge-kjop');
  const returned=await screen({},{email:'learner@example.invalid',user_metadata:metadata});
  await returned.press(confirmed);assert.deepEqual(returned.navigation.at(-1),{pathname:'/norge-kjop',params:{lang,kurs:course}});
  const recovery=await screen({lang,next:'norge-kjop',course});
  await recovery.press(reset);await recovery.fill(email,'learner@example.invalid');await recovery.press(send);assert.match(recovery.text(),/inbox|innboksen/);
 });
}
test('Polish checkout, Norway in Polish and unrelated language parameters keep Polish form',async()=>{
 for(const params of [{},{next:'kup',lang:'en',course:'excel'},{lang:'nb'},{next:'norge-kjop',course,lang:'pl'}]){
  const page=await screen(params);assert.match(page.text(),/Zaloguj się/);await page.press('Utwórz nowe konto');assert.match(page.text(),/Załóż konto/);
 }
});
