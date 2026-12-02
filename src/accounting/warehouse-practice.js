// D07/D27 additional inventory practice. Uses the actual reconciled opening
// balance, but never changes protected month journals or source documents.
// Monetary amounts in integer grosze; moving average rounded half up per issue.
const KEY='warehouse_practice_v1';
const locations=['A','B'];
const fail=m=>{throw new Error(m);};
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function openingKey(w){
 if(!w?.complete||!integer(w.balance_units,0,1000000)||!integer(w.balance_cents,0,1000000000000)||
   !integer(w.unit_cost_cents,1,1000000000000)||w.balance_units*w.unit_cost_cents!==w.balance_cents||
   typeof w.receipt_journal_id!=='string'||typeof w.issue_journal_id!=='string')fail('Najpierw uzgodnij ilości i wartości aktywnych D07/D27.');
 return JSON.stringify([w.receipt_journal_id,w.issue_journal_id,w.balance_units,w.balance_cents,w.unit_cost_cents]);
}
function normalize(m){
 if(!m||!['PZ','RW','WZ','MM'].includes(m.kind)||!locations.includes(m.location)||!integer(m.quantity,1,1000000))fail('Sprawdź rodzaj dokumentu, magazyn i dodatnią liczbę sztuk.');
 if(m.kind==='PZ'){
  if(!integer(m.unit_cents,1,100000000)||!integer(m.quantity*m.unit_cents,1,1000000000000))fail('Podaj dodatni koszt jednostkowy w pełnych groszach.');
  return {kind:m.kind,location:m.location,quantity:m.quantity,unit_cents:m.unit_cents};
 }
 if(m.kind==='MM'){
  if(!locations.includes(m.destination)||m.destination===m.location)fail('MM wymaga innego magazynu docelowego.');
  return {kind:m.kind,location:m.location,destination:m.destination,quantity:m.quantity};
 }
 return {kind:m.kind,location:m.location,quantity:m.quantity};
}
const total=lots=>lots.reduce((a,l)=>({quantity:a.quantity+l.quantity,value_cents:a.value_cents+l.value_cents}),{quantity:0,value_cents:0});
function add(lots,quantity,value,method){
 if(!integer(quantity,1,10000000)||!integer(value,0,1000000000000))fail('Wartość lub ilość poza zakresem.');
 lots.push({quantity,value_cents:value});
 if(method==='average')lots.splice(0,lots.length,total(lots));
 const t=total(lots);if(t.quantity>10000000||t.value_cents>1000000000000)fail('Przekroczono zakres kartoteki.');
}
// Proportional allocation using BigInt; last units take the remainder so no
// grosz is lost. FIFO retains transferred lot order at the receiving location.
function take(lots,quantity){
 if(total(lots).quantity<quantity)fail('Rozchód przekracza dostępny stan magazynu.');
 const removed=[];
 while(quantity){
  const lot=lots[0],q=Math.min(quantity,lot.quantity);
  const value=q===lot.quantity?lot.value_cents:Number((BigInt(lot.value_cents)*BigInt(q)*2n+BigInt(lot.quantity))/(2n*BigInt(lot.quantity)));
  removed.push({quantity:q,value_cents:value});
  lot.quantity-=q;lot.value_cents-=value;quantity-=q;
  if(!lot.quantity)lots.shift();
 }
 return removed;
}
function replay(w,movements,method){
 const bins={A:[],B:[]},rows=[];
 if(w.balance_units)add(bins.A,w.balance_units,w.balance_cents,method);
 let receipts=w.balance_cents,issues=0;
 for(const m of movements){
  let value;
  if(m.kind==='PZ'){value=m.quantity*m.unit_cents;add(bins[m.location],m.quantity,value,method);receipts+=value;}
  else{
   const removed=take(bins[m.location],m.quantity);value=total(removed).value_cents;
   if(m.kind==='MM')for(const l of removed)add(bins[m.destination],l.quantity,l.value_cents,method);
   else issues+=value;
  }
  const balances=Object.fromEntries(locations.map(k=>[k,total(bins[k])]));
  const sum=balances.A.value_cents+balances.B.value_cents;
  if(sum!==receipts-issues)fail('Niezgodność wartości kartoteki.');
  rows.push({value_cents:value,balances});
 }
 return {rows,balances:Object.fromEntries(locations.map(k=>[k,total(bins[k])])),receipts_cents:receipts,issues_cents:issues};
}
export function inspectWarehousePractice(state,w){
 const opening=openingKey(w),stored=state?.[KEY];
 if(stored&&(stored.opening!==opening||!Array.isArray(stored.movements)||stored.movements.length>100))fail('Źródło D07/D27 zmieniło się lub kartoteka jest niepoprawna. Zachowaj kopię i uzgodnij pierwotne źródło przed dalszą pracą.');
 const movements=(stored?.movements||[]).map(normalize);
 return {opening,movements,fifo:replay(w,movements,'fifo'),average:replay(w,movements,'average')};
}
export function appendWarehouseMovement(state,w,movement){
 const view=inspectWarehousePractice(state,w);
 if(view.movements.length>=100)fail('Limit 100 dokumentów w dodatkowym ćwiczeniu.');
 const movements=[...view.movements,normalize(movement)];
 // Reject a negative state under either valuation method before saving.
 replay(w,movements,'fifo');replay(w,movements,'average');
 return {...state,[KEY]:{opening:view.opening,movements}};
}
