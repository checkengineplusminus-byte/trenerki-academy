import {processNorwayPayment} from '../_shared/norway-webhook.ts';
import {privacyNotice} from '../_shared/recipient-privacy.ts';
import {contractAttachments,termsVersion} from '../_shared/order-confirmation.ts';
import {giftCardMailContent,courseGiftMailContent,type GiftCardAttachment} from '../_shared/gift-card-mail.ts';
import {resolveGiftCode} from '../_shared/gift-code.ts';
import Stripe from 'npm:stripe@17.7.0';
import {createClient} from 'npm:@supabase/supabase-js@2.86.0';

const site='https://trenerki.com';
const reply=(status=200)=>new Response(null,{status});
const escape=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]??c));

async function sendMail(key:string,to:string,subject:string,html:string,version?:string,giftAttachments:GiftCardAttachment[]=[],text?:string){
 const api=Deno.env.get('RESEND_API_KEY'),from=Deno.env.get('RESEND_FROM_EMAIL');
 if(!api||!from)throw new Error('resend_not_configured');
 const attachments=[...(contractAttachments(version)||[]),...giftAttachments];
 const result=await fetch('https://api.resend.com/emails',{
  method:'POST',
  headers:{Authorization:'Bearer '+api,'content-type':'application/json','Idempotency-Key':key},
  body:JSON.stringify({from,to:[to],reply_to:'trenerki.pl@gmail.com',subject,html,text,attachments:attachments.length?attachments:undefined})
 });
 if(!result.ok)throw new Error('resend_http_'+result.status);
}

Deno.serve(async req=>{
 if(req.method!=='POST')return reply(405);
 const key=Deno.env.get('STRIPE_SECRET_KEY'),signing=Deno.env.get('STRIPE_WEBHOOK_SECRET');
 const url=Deno.env.get('SUPABASE_URL'),role=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!key||!signing||!url||!role)return reply(503);
 const stripe=new Stripe(key);
 let event:Stripe.Event;
 try{
  event=await stripe.webhooks.constructEventAsync(await req.text(),req.headers.get('stripe-signature')||'',signing,undefined,Stripe.createSubtleCryptoProvider());
 }catch{return reply(400)}
 if(!event.livemode)return reply();
 const db=createClient(url,role,{auth:{persistSession:false}});
 try{
  if(await processNorwayPayment(event,db))return reply();
  if(event.type==='charge.refunded'){
   const charge=event.data.object as Stripe.Charge;
   if(typeof charge.payment_intent==='string'){
    const isFullRefund=charge.amount_refunded>=charge.amount;
    const {data:commissions,error:ce}=await db.from('ta_affiliate_commissions').select('id,status,partner_id')
      .eq('stripe_payment_intent_id',charge.payment_intent);
    if(ce)throw ce;
    for(const commission of commissions||[]){
     if(commission.status==='void')continue;
     const review=['transferred','in_payout'].includes(commission.status)||!isFullRefund;
     const {error:ue}=await db.from('ta_affiliate_commissions').update({
      status:review?'requires_review':'void',
      void_reason:isFullRefund?'full_stripe_refund':'partial_stripe_refund_review',
      updated_at:new Date().toISOString()
     }).eq('id',commission.id);
     if(ue)throw ue;
     await db.from('ta_affiliate_audit').insert({partner_id:commission.partner_id,event_type:'stripe_refund_affiliate_reconciliation',
       related_id:charge.payment_intent,info:{full:isFullRefund,needs_review:review}});
    }
   }
   if(charge.amount_refunded>=charge.amount&&typeof charge.payment_intent==='string'){
    const {error}=await db.rpc('ta_refund_stripe_payment',{p_payment:charge.payment_intent});
    if(error)throw error;
    const [{error:splitError},{error:voucherError}]=await Promise.all([
     db.rpc('ta_credit_refund_split',{p_payment:charge.payment_intent}),
     db.rpc('ta_credit_refund_voucher',{p_payment:charge.payment_intent})
    ]);
    if(splitError||voucherError)throw splitError||voucherError;
   }
   return reply();
  }
  if(event.type==='checkout.session.expired'){
   const id=event.data.object.metadata?.gift_id;
   if(id){
    const {error}=await db.from('ta_gift_cards').update({status:'cancelled'}).eq('id',id).eq('status','pending');
    if(error)throw error;
   }
   const creditHoldId=event.data.object.metadata?.ta_credit_hold_id;
   if(creditHoldId){
    const {error:holdError}=await db.rpc('ta_credit_cancel_hold',{p_hold:creditHoldId,p_session:event.data.object.id});
    if(holdError)throw holdError;
   }
   const creditVoucherId=event.data.object.metadata?.ta_credit_voucher_id;
   if(creditVoucherId){
    const {error:cancelError}=await db.from('ta_credit_vouchers').update({status:'cancelled'})
      .eq('id',creditVoucherId).eq('status','pending');
    if(cancelError)throw cancelError;
   }
   return reply();
  }
  if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type))return reply();
  const s=event.data.object as Stripe.Checkout.Session;
  if(s.payment_status!=='paid'||s.mode!=='payment'||!s.id)return reply();
  const version=s.metadata?.terms_version;
 const newTerms=version===termsVersion;
 const termsNotice=newTerms?'<p>W załączniku znajduje się wersja warunków zamówienia, dane kontaktowe spółki i instrukcja odstąpienia.</p>':'';
 const purchaseDate=new Intl.DateTimeFormat('pl-PL',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Warsaw'}).format(new Date(event.created*1000));
 const earlyAccess='<p>Potwierdzamy oświadczenie o rozpoczęciu dostarczania treści przed upływem 14 dni i przyjęcie informacji o możliwej utracie prawa odstąpienia, gdy spełniono warunki ustawowe.</p>';
 const voucherId=s.metadata?.ta_credit_voucher_id;
  if(voucherId){
   const uid=s.metadata?.user_id||'',amount=Number(s.metadata?.credit_amount_grosze);
   const payment=s.payment_intent;
   if(!uid||s.client_reference_id!==uid||!Number.isSafeInteger(amount)||amount<2500||amount>100000||
    s.amount_total!==amount||s.currency!=='pln'||typeof payment!=='string')return reply(400);
   const {data:issued,error:issueError}=await db.rpc('ta_credit_issue_voucher',{
    p_id:voucherId,p_user:uid,p_session:s.id,p_payment:payment,p_amount:amount,p_paid_at:new Date(event.created*1000).toISOString()
   });
   if(issueError||issued?.error)throw new Error('value_gift_confirmation_failed');
   const {data:gift,error:giftError}=await db.from('ta_credit_vouchers')
    .select('status,code_hash,recipient_email,gift_message,buyer_email_sent_at,recipient_email_sent_at,created_at,expires_at,transferable')
    .eq('id',voucherId).eq('stripe_checkout_session_id',s.id).single();
   if(giftError)throw giftError;
   const {data:refunded,error:re}=await db.from('ta_stripe_refunds').select('payment_id').eq('payment_id',payment).maybeSingle();
   if(re)throw re;
   if(refunded){await db.rpc('ta_credit_refund_voucher',{p_payment:payment});return reply();}
   if(gift.status!=='issued')return reply();
   const {data:{user},error:userError}=await db.auth.admin.getUserById(uid);
   if(userError||!user?.email)return reply(500);
   const amountStr=new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(amount/100);
   const giftCode=await resolveGiftCode('TW',voucherId,gift.code_hash);
   if(!giftCode)throw new Error('value_gift_code_unavailable');
   const printableMail=(!gift.buyer_email_sent_at||!gift.recipient_email_sent_at)
    ?await giftCardMailContent([{...gift,id:voucherId,code:giftCode,amount_grosze:amount,transferable:false}]):null;
   if(!gift.buyer_email_sent_at){
    await sendMail('trenerki-value-buyer-pdf-v2-'+s.id,user.email,'TRENERKI Academy — karta podarunkowa '+amountStr,
     '<p>Zakupiono kartę podarunkową o wartości <strong>'+escape(amountStr)+'</strong>.</p>'+
     '<p>Odbiorca: '+escape(gift.recipient_email)+'. Kod odbioru: <strong>'+escape(giftCode)+'</strong>.</p>'+
     '<p>W załączniku znajduje się karta PDF do wydruku. Po odebraniu kodu saldo pojawi się na koncie odbiorcy.</p>'+(newTerms?'<p>Numer zamówienia '+escape(s.id)+'. Data '+purchaseDate+'.</p>'+termsNotice:''),version,printableMail?.attachments);
    const {error}=await db.from('ta_credit_vouchers').update({buyer_email_sent_at:new Date().toISOString()}).eq('id',voucherId);
    if(error)throw error;
   }
   if(!gift.recipient_email_sent_at){
    await sendMail('trenerki-value-recipient-pdf-v2-'+s.id,gift.recipient_email,'TRENERKI Academy — otrzymujesz '+amountStr+' na kursy',
     printableMail!.html,undefined,printableMail!.attachments,printableMail!.text);
    const {error}=await db.from('ta_credit_vouchers').update({recipient_email_sent_at:new Date().toISOString()}).eq('id',voucherId);
    if(error)throw error;
   }
   return reply();
  }
  const slug=s.metadata?.course_slug||'',uid=s.metadata?.user_id||'';

  if(!slug||!uid)return reply(); // Other Checkout integrations may share this Stripe account.
  const paymentId=s.payment_intent;
  if(!/^[a-z0-9][a-z0-9_-]{1,79}$/.test(slug)||s.client_reference_id!==uid||s.currency!=='pln'||typeof paymentId!=='string')return reply(400);
  const amount=Number(s.metadata?.unit_amount_grosze);
  if(!Number.isSafeInteger(amount)||amount<=0||amount!==s.amount_total)return reply(400);
  const {data:course,error:courseError}=await db.from('ta_courses').select('title_pl').eq('slug',slug).single();
  if(courseError)throw courseError;
  const {data:{user},error:userError}=await db.auth.admin.getUserById(uid);
  if(userError||!user?.email_confirmed_at)throw new Error('buyer_lookup_failed');
  const email=s.customer_email||user.email;
  if(!email)throw new Error('buyer_email_missing');
  const title=escape(s.metadata?.course_title||course.title_pl),paid=new Date(event.created*1000);
  const cost=new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(amount/100);
  const orderInfo='<p>Zapłacono '+escape(cost)+'. Numer zamówienia: '+escape(s.id)+'.'+(newTerms?' Data zawarcia umowy '+purchaseDate+'.':'')+'</p>';
  async function wasRefunded(){
   const {data,error}=await db.from('ta_stripe_refunds').select('payment_id').eq('payment_id',paymentId).maybeSingle();
   if(error)throw error;
   if(!data)return false;
   const {error:refundError}=await db.rpc('ta_refund_stripe_payment',{p_payment:paymentId});
   if(refundError)throw refundError;
   return true;
  }
  const splitHoldId=s.metadata?.ta_credit_hold_id;
  if(splitHoldId){
   const {data:applied,error:finalizeError}=await db.rpc('ta_credit_finalize_split',{
    p_hold:splitHoldId,p_user:uid,p_course:slug,p_session:s.id,p_payment:paymentId,p_paid:amount
   });
   if(finalizeError||applied?.error)throw new Error('split_course_payment_not_finalized');
   const {data:refunded,error:re}=await db.from('ta_stripe_refunds').select('payment_id').eq('payment_id',paymentId).maybeSingle();
   if(re)throw re;
   if(refunded){
    const {error:refundEnrollment}=await db.rpc('ta_refund_stripe_payment',{p_payment:paymentId});
    const {error:refundWallet}=await db.rpc('ta_credit_refund_split',{p_payment:paymentId});
    if(refundEnrollment||refundWallet)throw refundEnrollment||refundWallet;
    return reply();
   }
   const {data:order,error:orderError}=await db.from('ta_enrollments')
    .select('buyer_email_sent_at').eq('stripe_checkout_session_id',s.id).single();
   if(orderError)throw orderError;
   if(!order.buyer_email_sent_at){
    const walletUsed=Number(s.metadata?.course_price_grosze)-amount;
    const walletStr=new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(walletUsed/100);
    await sendMail('trenerki-split-buyer-'+s.id,email,'TRENERKI Academy — zakup kursu',
     '<p>Odblokowano kurs <strong>'+title+'</strong>.</p>'+
     '<p>Wykorzystane saldo karty: '+escape(walletStr)+'. Dopłata Stripe: '+escape(cost)+'.</p>'+
     '<p><a href="'+site+'/moje-kursy">Otwórz kurs</a></p>'+(newTerms?orderInfo+termsNotice+earlyAccess:''),version);
    const {error}=await db.from('ta_enrollments').update({buyer_email_sent_at:new Date().toISOString()}).eq('stripe_checkout_session_id',s.id);
    if(error)throw error;
   }
   return reply();
  }
  const giftId=s.metadata?.gift_id;
  if(giftId){
   const {error:issueError}=await db.from('ta_gift_cards').update({
    status:'issued',paid_at:paid.toISOString(),stripe_checkout_session_id:s.id,stripe_payment_intent_id:paymentId
   }).eq('id',giftId).eq('created_by',uid).eq('course_slug',slug).eq('amount_grosze',amount).eq('mode','stripe').eq('status','pending');
   if(issueError)throw issueError;
   const {data:gift,error:giftError}=await db.from('ta_gift_cards')
    .select('status,code_hash,recipient_email,gift_message,recipient_email_sent_at,buyer_email_sent_at,created_at,expires_at')
    .eq('id',giftId).eq('stripe_checkout_session_id',s.id).single();
   if(giftError)throw giftError;
   if(gift.status==='cancelled'||await wasRefunded())return reply();
   const code=await resolveGiftCode('TA',giftId,gift.code_hash);
   if(!code)throw new Error('course_gift_code_unavailable');
   const giftLink=site+'/prezent?code='+code;
   const courseCard=(!gift.buyer_email_sent_at||!gift.recipient_email_sent_at)
    ?await courseGiftMailContent([{...gift,id:giftId,code,course_title:course.title_pl,is_demo:false}]):null;
   if(!gift.buyer_email_sent_at){
    await sendMail('trenerki-gift-buyer-pdf-v2-'+s.id,email,'TRENERKI Academy — zakup karty podarunkowej',
     '<p>Kupiono kartę podarunkową na kurs <strong>'+title+'</strong>.</p>'+orderInfo+
     '<p>Odbiorca: '+escape(gift.recipient_email)+'.</p><p><a href="'+giftLink+'">Link do karty podarunkowej</a></p><p>W załączniku karta PDF do wydruku.</p>'+termsNotice,version,courseCard?.attachments);
    const {error}=await db.from('ta_gift_cards').update({buyer_email_sent_at:new Date().toISOString()}).eq('id',giftId);
    if(error)throw error;
   }
   if(!gift.recipient_email_sent_at){
    await sendMail('trenerki-gift-pdf-v2-'+s.id,gift.recipient_email,'TRENERKI Academy — masz prezent',
     courseCard!.html,undefined,courseCard!.attachments,courseCard!.text);
    const {error}=await db.from('ta_gift_cards').update({recipient_email_sent_at:new Date().toISOString()}).eq('id',giftId);
    if(error)throw error;
   }
   return reply();
  }
  const end=new Date(paid);
  end.setUTCFullYear(end.getUTCFullYear()+1);
  const {error:saveError}=await db.from('ta_enrollments').upsert({
   user_id:uid,course_slug:slug,stripe_checkout_session_id:s.id,stripe_payment_intent_id:paymentId,
   amount_grosze:amount,currency:'PLN',status:'active',purchased_at:paid.toISOString(),expires_at:end.toISOString()
  },{onConflict:'stripe_checkout_session_id',ignoreDuplicates:true});
  if(saveError)throw saveError;
  // A verified Stripe checkout referral earns 10% only after payment, never on a click.
  // Gift cards and wallet-split transactions are excluded until separately verified.
  if(s.metadata?.ta_affiliate_partner_id&&s.metadata?.ta_affiliate_code){
   const {data:attr,error:atErr}=await db.from('ta_affiliate_attributions')
     .select('id,partner_id,buyer_user_id,course_slug')
     .eq('stripe_session_id',s.id).maybeSingle();
   if(atErr)throw atErr;
   const {data:partner,error:paErr}=attr?await db.from('ta_affiliate_partners')
    .select('id,user_id,status,code').eq('id',attr.partner_id).single():{data:null,error:null};
   if(paErr)throw paErr;
   if(attr&&partner&&partner.status==='active'&&partner.user_id!==uid&&
      attr.buyer_user_id===uid&&attr.course_slug===slug&&
      partner.id===s.metadata.ta_affiliate_partner_id&&partner.code===s.metadata.ta_affiliate_code){
    const {data:cfg,error:cfgErr}=await db.from('ta_affiliate_config').select('program_enabled,commission_percent,hold_days')
      .eq('singleton',true).single();
    if(cfgErr)throw cfgErr;
    const {data:refunded,error:re}=await db.from('ta_stripe_refunds').select('payment_id')
      .eq('payment_id',paymentId).maybeSingle();
    if(re)throw re;
    if(cfg?.program_enabled&&!refunded){
     const commission=Math.round(amount*cfg.commission_percent/100);
     const {error:comErr}=await db.from('ta_affiliate_commissions').upsert({
       attribution_id:attr.id,partner_id:attr.partner_id,buyer_user_id:uid,course_slug:slug,
       stripe_session_id:s.id,stripe_payment_intent_id:paymentId,
       base_amount_grosze:amount,commission_grosze:commission,
       commission_percent:cfg.commission_percent,currency:'PLN',
       purchased_at:paid.toISOString(),
       eligible_at:new Date(paid.getTime()+cfg.hold_days*86400000).toISOString(),
       status:'pending'
      },{onConflict:'stripe_session_id',ignoreDuplicates:true});
     if(comErr)throw comErr;
    }
   }
  }
  const {data:order,error:orderError}=await db.from('ta_enrollments').select('buyer_email_sent_at,status').eq('stripe_checkout_session_id',s.id).single();
  if(orderError)throw orderError;
  if(order.status==='refunded'||await wasRefunded()||order.buyer_email_sent_at)return reply();
  await sendMail('trenerki-buyer-'+s.id,email,'TRENERKI Academy — potwierdzenie zakupu',
   '<p>Kupiono kurs <strong>'+title+'</strong> z dostępem na 12 miesięcy.</p>'+orderInfo+
   (newTerms?earlyAccess+termsNotice:'<p>Potwierdzamy Twoją zgodę na dostarczenie treści cyfrowych przed upływem 14 dni i przyjęcie do wiadomości utraty prawa odstąpienia po rozpoczęciu dostarczania.</p>')+
   '<p><a href="'+site+'/moje-kursy">Otwórz kurs</a> · <a href="'+site+'/academy/regulamin.html">Regulamin</a></p>',version);
  const {error}=await db.from('ta_enrollments').update({buyer_email_sent_at:new Date().toISOString()}).eq('stripe_checkout_session_id',s.id);
  if(error)throw error;
  return reply();
 }catch(error){
  console.error('ta-stripe-webhook',event.type,error instanceof Error?error.message:'database_operation_failed');
  return reply(500);
 }
});
