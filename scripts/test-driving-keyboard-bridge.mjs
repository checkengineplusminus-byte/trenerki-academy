import assert from 'node:assert/strict';
import {installDrivingKeyboardBridge} from '../src/drivingKeyboardBridge.mjs';
const handlers=new Map(),docHandlers=new Map(),sent=[];
const host={addEventListener:(k,f)=>handlers.set(k,f),removeEventListener:(k)=>handlers.delete(k)};
const document={hidden:false,addEventListener:(k,f)=>docHandlers.set(k,f),removeEventListener:(k)=>docHandlers.delete(k)};
const origin='https://trenerki.com',frame={contentWindow:{postMessage:(data,to)=>sent.push({data,to})}};
const cleanup=installDrivingKeyboardBridge({host,document,getFrame:()=>frame,origin});
let prevented=0;
const key=(code,target={tagName:'BODY'},extras={})=>({code,target,repeat:false,preventDefault(){prevented++;},...extras});
handlers.get('blur')();assert.equal(sent.length,0,'focus entering iframe must not cancel its native pedal');
handlers.get('keydown')(key('ArrowUp'));handlers.get('keydown')(key('KeyD',{tagName:'BUTTON'}));
assert.deepEqual(sent.map(s=>s.data.code),['ArrowUp','KeyD']);assert.ok(sent.every(s=>s.to===origin&&s.data.type==='trenerki-driving-key'));
handlers.get('keyup')(key('KeyD'));handlers.get('keyup')(key('ArrowUp'));assert.deepEqual(sent.slice(-2).map(s=>s.data.action),['up','up']);
handlers.get('keydown')(key('KeyK'));handlers.get('keyup')(key('KeyK'));
assert.deepEqual(sent.slice(-2).map(s=>[s.data.code,s.data.action]),[['KeyK','down'],['KeyK','up']]);
handlers.get('keydown')(key('KeyP'));handlers.get('keyup')(key('KeyP'));
assert.deepEqual(sent.slice(-2).map(s=>[s.data.code,s.data.action]),[['KeyP','down'],['KeyP','up']]);
for(const tagName of ['INPUT','TEXTAREA','SELECT'])for(const code of ['ArrowUp','KeyW','Space','KeyP','KeyK']){const n=sent.length;handlers.get('keydown')(key(code,{tagName}));assert.equal(sent.length,n);}
for(const target of [{tagName:'DIV',isContentEditable:true},{tagName:'SPAN',closest:()=>({})}]){const n=sent.length;handlers.get('keydown')(key('KeyW',target));assert.equal(sent.length,n);}
for(const extras of [{ctrlKey:true},{metaKey:true},{altKey:true},{isComposing:true}]){const n=sent.length;handlers.get('keydown')(key('KeyW',undefined,extras));assert.equal(sent.length,n);}
for(const tagName of ['BUTTON','A']){const n=sent.length;handlers.get('keydown')(key('Space',{tagName}));assert.equal(sent.length,n,'Space keeps native toolbar activation');}
handlers.get('keydown')(key('KeyW'));document.activeElement={tagName:'INPUT'};docHandlers.get('focusin')({target:document.activeElement});assert.equal(sent.at(-1).data.action,'clear','focus into an editor releases driving keys');const before=sent.length;handlers.get('keydown')(key('KeyB'));assert.equal(sent.length,before,'focused editor blocks even if event target is body');delete document.activeElement;
handlers.get('keydown')(key('KeyW'));handlers.get('blur')();assert.equal(sent.at(-1).data.action,'clear');
handlers.get('keydown')(key('ArrowLeft'));document.hidden=true;docHandlers.get('visibilitychange')();assert.equal(sent.at(-1).data.action,'clear');
cleanup();assert.equal(handlers.size,0);assert.equal(docHandlers.size,0);
console.log('PASS host keyboard relay: toolbar/body, simultaneous movement, release, blur, editors, modifiers and cleanup');
