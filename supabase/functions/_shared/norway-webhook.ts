import {orderTerms} from './order-terms-2026-11-11.ts';
import {offerText,practicalSlugs,type NoLang} from './norway-order.ts';
import type Stripe from 'npm:stripe@17.7.0';
import type {SupabaseClient} from 'npm:@supabase/supabase-js@2.86.0';

// The caller has already verified Stripe's signature and live mode.
export async function processNorwayPayment(event:Stripe.Event,db:SupabaseClient):Promise<boolean>{
 const obj=event.data.object as Stripe.Checkout.Session;
 if(obj.metadata?.ta_market!=='NO')return false;
 const id=obj.metadata.ta_no_order;
 if(!id||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(id))throw Error('invalid_order');
 async function record(action:string,options:Record<string,unknown>={}){
  const {data,error}=await db.rpc('ta_no_order_event',{p_id:id,p_action:action,p_payment:null,...options});
  if(error)throw Error('norway_order_unavailable');
  return data;
 }
 if(event.type==='charge.refunded'){
  const charge=event.data.object as Stripe.Charge;
  if(charge.amount_refunded===charge.amount)await record('refund',{p_payment:charge.payment_intent,p_currency:charge.currency,p_amount:charge.amount});
  return true;
 }
 if(event.type==='checkout.session.expired'){await record('expired');return true}
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)||obj.payment_status!=='paid')return true;
 if(obj.mode!=='payment'||obj.currency!=='nok'||typeof obj.payment_intent!=='string'||!obj.client_reference_id)throw Error('invalid_norway_session');
 const item=await record('paid',{p_session:obj.id,p_payment:obj.payment_intent,p_user:obj.client_reference_id,p_amount:obj.amount_total,p_currency:obj.currency,p_paid:new Date(event.created*1000).toISOString()});
 if(item.state!=='paid'||item.mailSent)return true;
 const {data:{user},error}=await db.auth.admin.getUserById(obj.client_reference_id);
 if(error||!user?.email)throw Error('norway_buyer_unavailable');
 const lang=item.lang as NoLang,t=offerText[lang];
 const site='https://trenerki.com',orderURL=site+'/norge-pilot?'+new URLSearchParams({kurs:item.slug,lang});
 const price=new Intl.NumberFormat(lang,{style:'currency',currency:'NOK'}).format(obj.amount_total!/100);
 const text=[t.subject+' · '+item.title,t.total+' '+price,obj.id,t.period,t.until+' '+item.until.slice(0,10),practicalSlugs.includes(item.slug)?t.practical:'',t.open+' '+orderURL,t.terms+' '+site+'/academy/regulamin.html','trenerki.pl@gmail.com'].filter(Boolean).join('\n\n');
 const bytes=new TextEncoder().encode(text+'\n\n'+orderTerms.replace('Ceny podajemy w złotych, brutto.','Dla tego zamówienia całkowita cena jest podana w NOK.'));
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+Deno.env.get('RESEND_API_KEY'),'Content-Type':'application/json','Idempotency-Key':'no-order-'+id},
 body:JSON.stringify({from:Deno.env.get('RESEND_FROM_EMAIL'),to:[user.email],subject:'TRENERKI Norge · '+t.subject,reply_to:'trenerki.pl@gmail.com',text,
  attachments:[{filename:'TRENERKI-Norge-order.txt',content:btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''))}]})});
 if(!response.ok)throw Error('norway_mail_unavailable');
 await record('mailed',{p_session:obj.id});
 return true;
}
