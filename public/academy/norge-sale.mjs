const copy={
 nb:{error:'Kunne ikke sjekke påmeldingen. Last inn siden på nytt.',buy:'Kjøp kurs',listing:'Du kan melde deg på kurs merket «Kjøp kurs».'},
 pl:{error:'Nie udało się sprawdzić dostępności. Odśwież stronę.',buy:'Kup kurs',listing:'Zapisy są otwarte na kursy z przyciskiem „Kup kurs”.'},
 en:{error:'Could not check availability. Reload the page.',buy:'Buy course',listing:'Enrolment is open for courses marked “Buy course”.'}
};
const labels=new WeakMap();
function rememberLabel(node){
 if(!labels.has(node))labels.set(node,node.textContent);
 return labels.get(node);
}
export function showOffers(rows,doc=document){
 const lang=Object.hasOwn(copy,doc.documentElement.lang)?doc.documentElement.lang:'nb';
 const available=new Map((Array.isArray(rows)?rows:[]).filter(o=>o?.currency==='NOK'&&Number.isInteger(o.amount)&&o.amount>0&&o.mode==='released').map(o=>[o.slug,o]));
 let visible=0;
 for(const slot of doc.querySelectorAll('[data-no-offer]')){
  const row=available.get(slot.dataset.noOffer);
  const closedLabel=slot.dataset.noClosed||rememberLabel(slot);
  if(!row||String(row.amount)!==slot.dataset.noAmount){
   slot.textContent=closedLabel;
   continue;
  }
  const a=doc.createElement('a');a.href='/norge-kjop?'+new URLSearchParams({kurs:row.slug,lang});
  a.textContent=copy[lang].buy+' · '+new Intl.NumberFormat(lang).format(row.amount/100)+' NOK';
  a.className='norway-buy';slot.replaceChildren(a);visible++;
 }
 const status=doc.getElementById('availability');
 if(status){
  const overview=rememberLabel(status);
  status.textContent=visible?copy[lang].listing:overview;
 }
 return visible;
}
if(typeof document!=='undefined'){
 fetch('https://kcvvixcjuwglfvdpypzs.supabase.co/rest/v1/rpc/ta_no_sale_offers',{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',apikey:'sb_publishable_wpRp2JuWNW_WcjZdWXwIRQ_HfCPlxrj'},body:'{}'})
 .then(r=>{if(!r.ok)throw Error();return r.json()}).then(rows=>showOffers(rows)).catch(()=>{
  const lang=document.documentElement.lang;
  for(const slot of document.querySelectorAll('[data-no-offer]')){
   if(!slot.querySelector('.norway-buy'))slot.textContent=(copy[lang]||copy.nb).error;
  }
 });
}
