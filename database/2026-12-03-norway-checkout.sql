-- Norwegian commerce is independent of the PLN course catalogue, gift cards and wallet.
create table ta_norway_private.sale_offers (
 slug text primary key references ta_norway_private.course_drafts(slug),
 sale_mode text not null default 'closed' check(sale_mode in ('closed','pilot','released'))
);
insert into ta_norway_private.sale_offers(slug) select slug from ta_norway_private.course_drafts where programme->>'market'='NO';
create table ta_norway_private.sale_orders (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 course_slug text not null references ta_norway_private.sale_offers(slug), locale text not null check(locale in ('nb','pl','en')),
 amount_ore integer not null check(amount_ore>0), title text not null, sale_mode text not null check(sale_mode in ('pilot','released')),
 terms_version text not null, created_at timestamptz not null default now(), checkout_until timestamptz not null default now()+interval '2 hours',
 state text not null default 'open' check(state in ('open','expired','paid','refunded')), paid_at timestamptz,
 session_id text unique, payment_id text unique, access_until timestamptz, mail_sent_at timestamptz
);
create index norway_orders_buyer on ta_norway_private.sale_orders(user_id,course_slug);
create index norway_orders_expiry on ta_norway_private.sale_orders(access_until) where state='paid';
alter table ta_norway_private.study_seats add column sale_managed boolean not null default false;
alter table ta_norway_private.sja_pilot_learners add column sale_managed boolean not null default false;
alter table ta_norway_private.sale_offers enable row level security;
alter table ta_norway_private.sale_orders enable row level security;
revoke all on ta_norway_private.sale_offers,ta_norway_private.sale_orders from public,anon,authenticated;

create function public.ta_no_sale_offers() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('slug',o.slug,'mode',o.sale_mode,'title',d.programme->'title','amount',d.planned_price_ore,'currency','NOK') order by o.slug),'[]'::jsonb)
 from ta_norway_private.sale_offers o join ta_norway_private.course_drafts d using(slug)
 where o.sale_mode<>'closed' and d.programme->>'approvedPriceCurrency'='NOK' and (d.programme->>'approvedPriceNok')::int*100=d.planned_price_ore
$$;
revoke all on function public.ta_no_sale_offers() from public;
grant execute on function public.ta_no_sale_offers() to anon,authenticated,service_role;

create function public.ta_no_begin_order(p_user uuid,p_slug text,p_lang text,p_amount integer,p_mode text,p_terms text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare offer record; item ta_norway_private.sale_orders%rowtype; moment timestamptz:=clock_timestamp();
begin
 if p_lang is null or p_lang not in ('nb','pl','en') or p_terms is distinct from 'NO-2026-12-03' then raise exception 'quote_changed';end if;
 if not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null and deleted_at is null) then raise exception 'confirmed_login_required'; end if;
 select o.sale_mode,d.planned_price_ore,d.programme->'title'->>p_lang as title into offer from ta_norway_private.sale_offers o
 join ta_norway_private.course_drafts d using(slug) where o.slug=p_slug and o.sale_mode<>'closed' and d.programme->>'approvedPriceCurrency'='NOK'
 and (d.programme->>'approvedPriceNok')::int*100=d.planned_price_ore for share of o,d;
 if not found then raise exception 'sales_closed';end if;
 if p_mode is distinct from offer.sale_mode or p_amount is distinct from offer.planned_price_ore then raise exception 'quote_changed';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text||p_slug,0));
 if exists(select 1 from ta_norway_private.sale_orders where user_id=p_user and course_slug=p_slug and state='paid' and access_until>moment)
 or (p_slug='no-sja-risikovurdering' and exists(select 1 from ta_norway_private.sja_pilot_learners where user_id=p_user and active and not sale_managed))
 or exists(select 1 from ta_norway_private.study_seats where user_id=p_user and course_slug=p_slug and active and not sale_managed)
 then raise exception 'already_owned';end if;
 select * into item from ta_norway_private.sale_orders where user_id=p_user and course_slug=p_slug and state='open' and checkout_until>moment order by created_at desc limit 1;
 if not found then
  insert into ta_norway_private.sale_orders(user_id,course_slug,locale,amount_ore,title,sale_mode,terms_version)
  values(p_user,p_slug,p_lang,p_amount,offer.title,offer.sale_mode,p_terms) returning * into item;
 elsif item.amount_ore<>p_amount or item.sale_mode<>p_mode then raise exception 'order_in_progress';
 end if;
 return jsonb_build_object('id',item.id,'amount',item.amount_ore,'title',item.title,'lang',item.locale,'mode',item.sale_mode,'until',floor(extract(epoch from item.checkout_until)));
end $$;

create function ta_norway_private.sync_paid_seat(p_user uuid,p_slug text) returns void language plpgsql security definer set search_path='' as $$
declare enabled boolean;
begin
 select exists(select 1 from ta_norway_private.sale_orders where user_id=p_user and course_slug=p_slug and state='paid' and access_until>now()) into enabled;
 if p_slug='no-sja-risikovurdering' then
  if enabled then insert into ta_norway_private.sja_pilot_learners(user_id,active,sale_managed) values(p_user,true,true)
   on conflict(user_id) do update set active=true,sale_managed=true where ta_norway_private.sja_pilot_learners.sale_managed or not ta_norway_private.sja_pilot_learners.active;
  else update ta_norway_private.sja_pilot_learners set active=false where user_id=p_user and sale_managed and active;end if;
 else
  if enabled then insert into ta_norway_private.study_seats(user_id,course_slug,active,sale_managed) values(p_user,p_slug,true,true)
   on conflict(user_id,course_slug) do update set active=true,sale_managed=true where ta_norway_private.study_seats.sale_managed or not ta_norway_private.study_seats.active;
  else update ta_norway_private.study_seats set active=false where user_id=p_user and course_slug=p_slug and sale_managed and active;end if;
 end if;
end $$;
revoke all on function ta_norway_private.sync_paid_seat(uuid,text) from public,anon,authenticated;

create function public.ta_no_order_event(p_id uuid,p_action text,p_payment text,p_session text default null,p_user uuid default null,p_amount integer default null,p_currency text default null,p_paid timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item ta_norway_private.sale_orders%rowtype;
begin
 select * into strict item from ta_norway_private.sale_orders where id=p_id for update;
 perform pg_advisory_xact_lock(hashtextextended(item.user_id::text||item.course_slug,0));
 if p_action in ('paid','refund') and (p_payment is null or p_payment!~'^pi_[a-zA-Z0-9]+$' or (item.payment_id is not null and item.payment_id<>p_payment)
   or p_currency is distinct from 'nok' or item.amount_ore is distinct from p_amount) then raise exception 'order_mismatch';end if;
 if p_action='refund' then
  update ta_norway_private.sale_orders set state='refunded',payment_id=p_payment where id=p_id;
 elsif p_action='expired' then
  update ta_norway_private.sale_orders set state='expired' where id=p_id and state='open';
 elsif p_action='paid' then
  if p_user is distinct from item.user_id or p_session is null or p_session!~'^cs_live_[A-Za-z0-9]+$' or p_paid is null
   or (item.session_id is not null and item.session_id<>p_session) then raise exception 'order_mismatch';end if;
  if item.state in ('open','expired') then
   update ta_norway_private.sale_orders set state='paid',session_id=p_session,payment_id=p_payment,paid_at=p_paid,access_until=p_paid+interval '1 year' where id=p_id;
  end if;
 elsif p_action='mailed' then
  update ta_norway_private.sale_orders set mail_sent_at=coalesce(mail_sent_at,now()) where id=p_id and session_id=p_session and state='paid';
 else raise exception 'unknown_order_event';end if;
 perform ta_norway_private.sync_paid_seat(item.user_id,item.course_slug);
 select * into strict item from ta_norway_private.sale_orders where id=p_id;
 return jsonb_build_object('state',item.state,'mailSent',item.mail_sent_at is not null,'lang',item.locale,'title',item.title,'slug',item.course_slug,'until',item.access_until,'mode',item.sale_mode);
end $$;
revoke all on function public.ta_no_begin_order(uuid,text,text,integer,text,text),public.ta_no_order_event(uuid,text,text,text,uuid,integer,text,timestamptz) from public,anon,authenticated;
grant execute on function public.ta_no_begin_order(uuid,text,text,integer,text,text),public.ta_no_order_event(uuid,text,text,text,uuid,integer,text,timestamptz) to service_role;

create function public.ta_no_my_purchases() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('slug',o.course_slug,'title',o.title,'lang',o.locale,'until',o.access_until) order by o.paid_at desc),'[]'::jsonb)
 from ta_norway_private.sale_orders o where o.user_id=auth.uid() and o.state='paid' and o.access_until>now()
$$;
revoke all on function public.ta_no_my_purchases() from public,anon;
grant execute on function public.ta_no_my_purchases() to authenticated;
select cron.schedule('ta-no-paid-seat-expiry','* * * * *',$job$
 select ta_norway_private.sync_paid_seat(s.user_id,s.course_slug) from (
 select user_id,course_slug from ta_norway_private.study_seats where sale_managed and active
 union all select user_id,'no-sja-risikovurdering' from ta_norway_private.sja_pilot_learners where sale_managed and active) s
 where not exists(select 1 from ta_norway_private.sale_orders o where o.user_id=s.user_id and o.course_slug=s.course_slug and o.state='paid' and o.access_until>now())
$job$);
notify pgrst,'reload schema';
