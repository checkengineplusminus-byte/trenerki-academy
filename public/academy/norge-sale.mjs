const copy={
 nb:{buy:'Kjøp kurs',listing:'Velg kurset du vil kjøpe.'},
 pl:{buy:'Kup kurs',listing:'Wybierz kurs, który chcesz kupić.'},
 en:{buy:'Buy course',listing:'Choose the course you want to buy.'}
};
export function showOffers(rows,doc=document){
 const lang=Object.hasOwn(copy,doc.documentElement.lang)?doc.documentElement.lang:'nb';
 const available=new Map((Array.isArray(rows)?rows:[]).filter(o=>o.currency==='NOK'&&Number.isInteger(o.amount)&&o.amount>0&&o.mode==='released').map(o=>[o.slug,o]));
 let visible=0;
 for(const slot of doc.querySelectorAll('[data-no-offer]')){
  const row=available.get(slot.dataset.noOffer);
  if(!row)continue;
  const a=doc.createElement('a');a.href='/norge-kjop?'+new URLSearchParams({kurs:row.slug,lang});
  a.textContent=copy[lang].buy+' · '+new Intl.NumberFormat(lang).format(row.amount/100)+' NOK';
  a.className='norway-buy';slot.replaceChildren(a);visible++;
 }
 const status=doc.getElementById('availability');if(visible&&status)status.textContent=copy[lang].listing;
}
if(typeof document!=='undefined'){
 fetch('https://kcvvixcjuwglfvdpypzs.supabase.co/rest/v1/rpc/ta_no_sale_offers',{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',apikey:'sb_publishable_wpRp2JuWNW_WcjZdWXwIRQ_HfCPlxrj'},body:'{}'})
 .then(r=>{if(!r.ok)throw Error();return r.json()}).then(rows=>showOffers(rows)).catch(()=>{});
}
