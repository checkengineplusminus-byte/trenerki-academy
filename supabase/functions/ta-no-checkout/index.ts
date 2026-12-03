import {createClient} from 'npm:@supabase/supabase-js@2.86.0';
import {noTerms} from '../_shared/norway-order.ts';

const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return reply({});
 if(req.method!=='POST')return reply({error:'method'},405);
 try{
  const url=Deno.env.get('SUPABASE_URL')!,auth=req.headers.get('authorization')||'';
  if(!/^Bearer \S+$/i.test(auth))return reply({error:'login'},401);
  const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
  const {data:{user},error}=await db.auth.getUser(auth.slice(7));
  if(error||!user?.email_confirmed_at||!user.email)return reply({error:'login'},401);
  const b=await req.json();
  if(!/^no-[a-z0-9-]{2,72}$/.test(b.slug)||!['nb','pl','en'].includes(b.lang)||!Number.isSafeInteger(b.amount)||b.mode!=='released')return reply({error:'input'},400);
  if(b.terms!==noTerms||b.accepted!==true||b.immediate!==true)return reply({error:'consent'},400);
  const key=Deno.env.get('STRIPE_SECRET_KEY')||'';
  if(!/^(sk|rk)_live_/.test(key)||Deno.env.get('TA_SALES_ENABLED')!=='true'||!Deno.env.get('STRIPE_WEBHOOK_SECRET')||!Deno.env.get('RESEND_API_KEY')||!Deno.env.get('RESEND_FROM_EMAIL'))return reply({error:'payments_unavailable'},503);
  const {data:o,error:orderError}=await db.rpc('ta_no_begin_order',{p_user:user.id,p_slug:b.slug,p_lang:b.lang,p_amount:b.amount,p_mode:b.mode,p_terms:b.terms});
  if(orderError){
   const safe=['sales_closed','already_owned','quote_changed','order_in_progress'];
   return reply({error:safe.includes(orderError.message)?orderError.message:'order_unavailable'},safe.includes(orderError.message)?409:503);
  }
  const site='https://trenerki.com',params=new URLSearchParams({kurs:b.slug,lang:o.lang});
  const p=new URLSearchParams({mode:'payment',locale:o.lang==='nb'?'nb':o.lang,'payment_method_types[0]':'card',submit_type:'pay',
   success_url:site+'/norge-kjop?'+params+'&paid=1',cancel_url:site+'/norge-kjop?'+params,
   expires_at:String(o.until),client_reference_id:user.id,customer_email:user.email,
   'metadata[ta_market]':'NO','metadata[ta_no_order]':o.id,'payment_intent_data[metadata][ta_market]':'NO','payment_intent_data[metadata][ta_no_order]':o.id,
   'line_items[0][price_data][currency]':'nok','line_items[0][price_data][unit_amount]':String(o.amount),'line_items[0][price_data][product_data][name]':o.title,
   'line_items[0][quantity]':'1','adaptive_pricing[enabled]':'false'});
  const result=await fetch('https://api.stripe.com/v1/checkout/sessions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':'ta-norge-'+o.id},body:p});
  if(!result.ok)return reply({error:'payment_provider_unavailable'},502);
  const session=await result.json();
  if(typeof session.url!=='string'||new URL(session.url).origin!=='https://checkout.stripe.com'||session.currency!=='nok'||session.amount_total!==o.amount)return reply({error:'payment_provider_unavailable'},502);
  return reply({url:session.url});
 }catch{return reply({error:'order_unavailable'},503)}
});
