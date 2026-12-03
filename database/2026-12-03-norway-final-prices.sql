-- Fixed price per course, in øre. Re-applying this list never compounds the 20% reduction.
do $prices$
declare changed integer;
begin
 update ta_norway_private.course_drafts d
 set planned_price_ore=p.nok*100,programme=d.programme||jsonb_build_object('plannedPriceNok',p.nok,'approvedPriceNok',p.nok,'approvedPriceCurrency','NOK'),updated_at=now()
 from (values ('no-sja-risikovurdering',392),('no-grunnleggende-hms',392),('no-fallsikring-teori',552),
 ('no-stillas-stiger-bruker',552),('no-lift-teori',632),('no-internkontroll',632),('no-hms-for-ledere',792),('no-verneombud-40',3192)) p(slug,nok)
 where p.slug=d.slug and (d.planned_price_ore=p.nok*125 or d.planned_price_ore=p.nok*100);
 get diagnostics changed=row_count;
 if changed<>8 then raise exception 'The current prices differ from the approved price register';end if;
end $prices$;
-- Only fully accepted editions may be offered for purchase.
alter table ta_norway_private.sale_offers add constraint no_paid_pilot check (sale_mode in ('closed','released'));
