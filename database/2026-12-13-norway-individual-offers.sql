-- A course is listed and sold only after its own explicit release at its approved price.
-- Deploying this change does not publish courses or change offer states.
-- Keep both existing RPCs, their ACLs, participant access, terms and order idempotency.
do $patch$
declare
 listing text := pg_get_functiondef('public.ta_no_sale_offers()'::regprocedure);
 checkout text := pg_get_functiondef('public.ta_no_begin_order(uuid,text,text,integer,text,text)'::regprocedure);
 previous_lock text := $old$ -- Hold all eight quotes through this transaction so a concurrent closure cannot open a partial catalogue.
 perform d.slug from ta_norway_private.sale_offers o join ta_norway_private.course_drafts d using(slug) order by d.slug for share of o,d;
 if not ta_norway_private.catalogue_released() then raise exception 'sales_closed';end if;
$old$;
 previous_filter text := $old$o.sale_mode='released' and d.programme->>'approvedPriceCurrency'='NOK' and (d.programme->>'approvedPriceNok')::int*100=d.planned_price_ore$old$;
 previous_checkout_filter text := $old$o.sale_mode<>'closed' and d.programme->>'approvedPriceCurrency'='NOK'
 and (d.programme->>'approvedPriceNok')::int*100=d.planned_price_ore$old$;
 eligible text := $filter$o.sale_mode='released'
 and o.slug in ('no-fallsikring-teori','no-grunnleggende-hms','no-hms-for-ledere','no-internkontroll',
                'no-lift-teori','no-sja-risikovurdering','no-stillas-stiger-bruker','no-verneombud-40')
 and d.planned_price_ore>0
 and d.programme->>'approvedPriceCurrency'='NOK'
 and d.programme->>'approvedPriceNok'=(d.planned_price_ore/100)::text
 and d.planned_price_ore%100=0$filter$;
begin
 if strpos(listing,eligible)>0 and strpos(checkout,eligible)>0 then return; end if;
 if strpos(listing,'ta_norway_private.catalogue_released() and '||previous_filter)=0
    or strpos(checkout,previous_lock)=0 or strpos(checkout,previous_checkout_filter||' for share of o,d;')=0
    or strpos(checkout,'where o.slug=p_slug and '||previous_checkout_filter)=0 then
   raise exception 'Review the current offer and checkout definitions before updating';
 end if;
 -- Do not expose an existing staged partial release on rollout.
 lock table ta_norway_private.sale_offers in share mode;
 if exists(select from ta_norway_private.sale_offers where sale_mode<>'closed') then
   raise exception 'Offer state changed during rollout';
 end if;
 execute replace(listing,'ta_norway_private.catalogue_released() and '||previous_filter,eligible);
 -- The selected offer and its price stay locked until the order transaction ends.
 execute replace(replace(checkout,previous_lock,''),previous_checkout_filter,eligible);
end $patch$;
