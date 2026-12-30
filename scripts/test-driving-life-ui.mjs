import fs from 'node:fs';
function runLifeUiRegression(source) {
 let checks=0;
 const check=(value,label)=>{if(!value)throw Error(label);checks++;};
 const nodes=[],workers=[],timers=new Map(),revoked=[];
 let clock=0,serial=0,offers=0,repairs=0,navigations=0,target=null;
 class Node {
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};nodes.push(this);}
  append(...children){this.children.push(...children);}
  insertBefore(child){this.append(child);}
  replaceChildren(...children){this.children=children;}
  setAttribute(){}
  addEventListener(){}
  focus(){document.activeElement=this;}
 }
 const document={createElement:tag=>new Node(tag),head:new Node('head'),body:new Node('body'),scripts:[{src:'https://example.test/driving-residents.abcdef012345.js'}],getElementById:id=>nodes.find(n=>n.id===id),querySelector:()=>null};
 const performance={now:()=>clock};
 const setTimeout=(callback,delay)=>{const id=++serial;timers.set(id,{callback,at:clock+delay});return id;};
 const clearTimeout=id=>timers.delete(id);
 const advance=dt=>{clock+=dt;for(const [id,t] of [...timers])if(t.at<=clock&&timers.has(id)){timers.delete(id);t.callback();}};
 class Worker {constructor(){this.terminated=0;workers.push(this);} postMessage(){} terminate(){this.terminated++;}}
 const URL={createObjectURL:()=> 'blob:'+workers.length,revokeObjectURL:url=>revoked.push(url)};
 class Blob {}
 const g={index:0,v:0};
 const E={SIZE:100000,R:{vehicles:[{cat:'B'}]},vehicle:()=>({cat:'B'}),hasDrivingLicence:()=>true,worldRegistry:()=>({})};
 const root={drivingCareers:{offers:()=>{offers++;return [{id:'one',title:'Zlecenie',pay:40}];},tick:()=>({changed:false}),target:()=>target,quoteRepair:()=>({ok:true,id:'quote1',amount:50}),repair:()=>{repairs++;return {ok:true};}}};
 new Function('globalThis','document','performance','Worker','URL','Blob','setTimeout','clearTimeout',source)(root,document,performance,Worker,URL,Blob,setTimeout,clearTimeout);
 const life=root.TrenerkiDrivingLife.create({E,getGame:()=>g,pause(){},save(){},status(){},navigate(){navigations++;}});
 const node=id=>document.getElementById(id);
 const close=()=>node('drive-life-close').onclick();
 life.show();advance(0);
 check(workers.length===1,'one registry worker');
 check(offers===1,'one offer search at open');
 const firstJob=node('drive-life-jobs').children[0];firstJob.focus();
 for(let i=0;i<20;i++)life.receive({state:'online',peers:[]});
 check(offers===1,'peer updates must not rebuild GPS offers');
 check(node('drive-life-jobs').children[0]===firstJob,'job DOM identity preserved');
 check(document.activeElement===firstJob,'job keyboard focus preserved');
 check(node('drive-life-online').textContent.includes('0 innych'),'peer status updated');
 const peer={id:'other',name:'Kierowca',vehicle:0,x:50,y:40,v:8,a:3.1,onFoot:false};
 life.receive({state:'online',peers:[peer]});
 advance(2000);life.receive({state:'online',peers:[{...peer,x:66,a:-3.1}]});
 check(life.nearby()[0].x===50,'packet does not teleport an existing driver');
 advance(1000);const mid=life.nearby()[0];
 check(mid.x===58&&Math.abs(mid.a-Math.PI)<1e-6,'smooth position and shortest-angle rotation');
 advance(1000);check(life.nearby()[0].x===66,'arrived at next network position');
 advance(2000);check(life.nearby()[0].opacity===0,'stale samples become markers');
 advance(2010);check(!life.nearby().length&&peer.x===50,'expired sample removed without mutating transport');
 life.receive({state:'online',peers:[]});
 const first=workers[0];first.onerror();
 check(first.terminated===1&&revoked.length===1,'failed worker cleaned');
 check(node('drive-life-world').textContent.includes('niedostępny'),'failure shown');
 close();life.show();advance(0);
 check(workers.length===1,'retry cooldown');
 close();advance(30000);life.show();advance(0);
 check(workers.length===2,'retry after cooldown');
 const second=workers[1];advance(30000);
 check(second.terminated===1&&revoked.length===2,'hung worker timed out');
 check(node('drive-life-world').textContent.includes('niedostępny'),'timeout shown');
 second.onmessage({data:{counts:{units:999,residents:999}}});
 check(node('drive-life-world').textContent.includes('niedostępny'),'late result ignored');
 close();advance(30000);life.show();advance(0);
 check(workers.length===3,'retry after timeout');
 const before=offers;workers[2].onmessage({data:{counts:{units:12,residents:34}}});
 check(offers===before,'registry success does not recalculate routes');
 check(node('drive-life-world').textContent.includes('12 lokali, 34 mieszkańców'),'counts rendered');
 check(workers[2].terminated===1&&revoked.length===3,'successful worker cleaned');
 close();life.show();advance(0);
 check(workers.length===3,'registry cached');
 node('drive-life-repair').onclick();
 check(repairs===0,'first click quotes only');
 close();life.show();node('drive-life-repair').onclick();
 check(repairs===0,'reopen requires a fresh confirmation');
 node('drive-life-repair').onclick();
 check(repairs===1,'second click confirms repair');
 target={road:1,u:10,label:'A'};life.tick(.05);life.tick(.05);
 check(navigations===1,'same target routed once');
 target=null;life.tick(.05);target={road:1,u:10,label:'A'};life.tick(.05);
 check(navigations===2,'identical target can be reused in a later job');
 return checks;
}
const source=fs.readFileSync(new URL('../public/academy/driving-life-ui.js',import.meta.url),'utf8');
console.log('Life UI regression: '+runLifeUiRegression(source)+' assertions passed');

// Check bounded discovery and revalidate the encounter on each action.
{
 const root={};
 new Function('globalThis',source)(root);
 const car={id:'park-0-0-0',site:0,x:30,y:10},avatar={x:12,y:10,outside:true};
 let reads=0,cars=[car],clear=true;
 const E={parkedNear(){reads++;return cars;},urbanSites:[{label:'Sklep'}],propertySegmentClear:()=>clear,accidentActive:g=>g.accident};
 const g={worldT:0,v:0,x:10,y:10,bank:45,career:{balance:10},playerAvatar:avatar};
 const a=root.TrenerkiDrivingLife.createAssistance(E);
 const expect=(ok,msg)=>{if(!ok)throw Error(msg);};
 for(let i=0;i<4;i++){g.worldT=i*86400;if(a.scan(g,0,true))break;}
 const event=a.scan(g,0,true),count=reads;
 expect(event&&!event.near&&event.place==='Sklep','distant car at actual site');
 for(let i=0;i<16;i++)a.scan(g,.025);
 expect(count===reads,'no parking query on every tick');
 expect(a.actor(car).hazardLights&&!car.hazardLights,'visible lamps without mutating the global template');
 expect(!a.assist(g,event),'must be close on foot');
 avatar.x=28;
 for(const key of ['practicalExamActive','practiceExam','accident','roadQuiz','fuelQuiz','done']){
  g[key]=true;expect(!a.scan(g,0,true)&&!a.assist(g,event),'blocked by '+key);delete g[key];
 }
 clear=false;expect(!a.assist(g,event),'not through a wall');clear=true;
 cars=[];expect(!a.assist(g,event),'car left before confirmation');cars=[car];
 expect(!a.assist(g,{...event,id:'wrong-car'}),'no stale confirmation');
 avatar.outside=false;expect(!a.assist(g,event),'no service from vehicle');avatar.outside=true;
 expect(a.assist(g,event)===event.call[3],'help completed');
 expect(g.bank===45&&g.career.balance===10,'no wallet mutations');
 const copy={...g};delete copy.assistedDay;
 a.restore(copy,JSON.parse(JSON.stringify(g)));
 expect(!a.scan(copy,0,true)&&!a.assist(copy,event)&&a.actor(car)===car,'no duplicate after reload');
 a.restore(copy,{assistedDay:'invalid'});expect(a.scan(copy,0,true)?.near,'ignore invalid snapshot');
 console.log('PASS parking assistance, distance, occlusion, modal locks, revalidation, cooldown, save and template safety');
}
