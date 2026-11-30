-- Expand the existing fictional journal account whitelist only. No grant, RLS or ownership changes.
CREATE OR REPLACE FUNCTION ta_accounting_internal.lab_validate(p jsonb, previous jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare k text; r jsonb; t jsonb; lines jsonb; docs jsonb:='[]'; net bigint; tax bigint; total_net bigint; total_tax bigint; q bigint; price bigint; d bigint; c bigint; sumd bigint; sumc bigint; inv jsonb; bankrow jsonb; orig jsonb; maxrows integer;
begin
 if p is null or jsonb_typeof(p)<>'object' or p->'schema_version' is distinct from '1'::jsonb or octet_length(p::text)>1500000 then raise exception 'Nieprawidłowy format lub zbyt duża baza ćwiczenia.'; end if;
 foreach k in array array['invoices','bank','journals','matches'] loop
  maxrows:=case when k='invoices' then 200 else 1000 end;
  if jsonb_typeof(p->k) is distinct from 'array' or jsonb_array_length(p->k)>maxrows then raise exception 'Nieprawidłowa lub zbyt długa lista: %',k; end if;
  if exists(select 1 from jsonb_array_elements(p->k) x where jsonb_typeof(x)<>'object' or coalesce(x->>'id','') !~ '^[A-Za-z0-9_/-]{1,100}$') or (select count(*) from jsonb_array_elements(p->k))<>(select count(distinct x->>'id') from jsonb_array_elements(p->k) x) then raise exception 'Brak identyfikatora lub powtórzony identyfikator na liście %.',k; end if;
 end loop;
 for r in select value from jsonb_array_elements(p->'invoices') loop
  if coalesce(r->>'kind','') not in('sale','purchase') or coalesce(r->>'status','') not in('draft','issued') or not ta_accounting_internal.lab_date(r->>'date') or not ta_accounting_internal.lab_date(r->>'due') or (r->>'due')<(r->>'date') or length(coalesce(r->>'party',''))>120 or length(coalesce(r->>'seller',''))>120 or coalesce(r->>'number','') !~ '^CW/[A-Za-z0-9_/-]{1,60}$' then raise exception 'Sprawdź daty, numer CW/, rodzaj i dane faktury.'; end if;
  if jsonb_typeof(r->'lines') is distinct from 'array' or jsonb_array_length(r->'lines') not between 1 and 20 then raise exception 'Faktura wymaga od 1 do 20 pozycji.'; end if;
  lines:='[]';total_net:=0;total_tax:=0;
  for t in select value from jsonb_array_elements(r->'lines') loop
   q:=ta_accounting_internal.lab_integer(t->'qty_milli',1,1000000000); price:=ta_accounting_internal.lab_integer(t->'unit_cents',0,1000000000);
   if coalesce(t->>'tax_code','') not in('23','8','5','0','ZW','NP') or length(coalesce(t->>'label',''))>200 then raise exception 'Nieprawidłowy opis lub kod VAT w ćwiczeniu.'; end if;
   net:=round(q::numeric*price/1000)::bigint;
   if net>100000000000 then raise exception 'Wartość pozycji jest za duża.'; end if;
   tax:=case when t->>'tax_code' in('ZW','NP') then 0 else round(net::numeric*(t->>'tax_code')::numeric/100)::bigint end;
   lines:=lines||jsonb_build_array(t||jsonb_build_object('net_cents',net,'tax_cents',tax));total_net:=total_net+net;total_tax:=total_tax+tax;
   if r->>'status'='issued' and length(btrim(coalesce(t->>'label','')))=0 then raise exception 'Uzupełnij opis pozycji faktury.'; end if;
  end loop;
  if total_net+total_tax>1000000000000 or (r->>'status'='issued' and (length(btrim(coalesce(r->>'party','')))<2 or length(btrim(coalesce(r->>'seller','')))<2 or total_net<=0)) then raise exception 'Uzupełnij strony i dodatnią wartość dokumentu ćwiczeniowego.'; end if;
  docs:=docs||jsonb_build_array(r||jsonb_build_object('lines',lines,'net_cents',total_net,'tax_cents',total_tax,'gross_cents',total_net+total_tax));
 end loop;
 p:=jsonb_set(p,'{invoices}',docs);
 if exists(
  select 1 from jsonb_array_elements(docs) x
  group by x->>'kind',lower(x->>'number'),
   case when x->>'kind'='purchase' then
    case when nullif(btrim(coalesce(x#>>'{counterparty_identity,nip}','')),'') is not null
      then 'nip:'||regexp_replace(regexp_replace(upper(x#>>'{counterparty_identity,nip}'),'^PL','',''), '[[:space:]-]','','g')
      else 'legacy-name:'||lower(regexp_replace(btrim(coalesce(x->>'party','')),'[[:space:]]+',' ','g')) end
    else 'own-sales-series' end
  having count(*)>1
 ) then raise exception 'Powtórzony numer faktury: sprawdź numer i wystawcę. Dwie faktury zakupowe różnych dostawców mogą mieć ten sam numer.'; end if;
 for r in select value from jsonb_array_elements(p->'bank') loop
  d:=ta_accounting_internal.lab_integer(r->'amount_cents',-1000000000000,1000000000000);
  if d=0 or not ta_accounting_internal.lab_date(r->>'date') or length(coalesce(r->>'description',''))>300 then raise exception 'Nieprawidłowa operacja bankowa.'; end if;
 end loop;
 for r in select value from jsonb_array_elements(p->'journals') loop
  if coalesce(r->>'status','') not in('draft','posted') or not ta_accounting_internal.lab_date(r->>'date') or length(coalesce(r->>'memo',''))>300 or coalesce(r->>'source_type','') not in('manual','invoice','bank') or jsonb_typeof(r->'lines') is distinct from 'array' or jsonb_array_length(r->'lines') not between 1 and 20 then raise exception 'Nieprawidłowy zapis dziennika.'; end if;
  if r->>'source_type'='invoice' and not exists(select 1 from jsonb_array_elements(docs) x where x->>'id'=r->>'source_id' and (r->>'status'='draft' or x->>'status'='issued')) then raise exception 'Nie odnaleziono dokumentu do księgowania.'; end if;
  if r->>'source_type'='bank' and not exists(select 1 from jsonb_array_elements(p->'bank') x where x->>'id'=r->>'source_id') then raise exception 'Nie odnaleziono operacji bankowej.'; end if;
  sumd:=0;sumc:=0;
  for t in select value from jsonb_array_elements(r->'lines') loop
   if coalesce(t->>'account','') not in('010','070','071','079','100','130','201','202','220','221','222','229','231','234','240','300','310','400','401','404','700','751','761','800','840') then raise exception 'Nieznane konto ćwiczeniowe.'; end if;
   d:=ta_accounting_internal.lab_integer(t->'debit',0,1000000000000); c:=ta_accounting_internal.lab_integer(t->'credit',0,1000000000000);
   if r->>'status'='posted' and not ((d>0 and c=0) or (c>0 and d=0)) then raise exception 'Zatwierdzony wiersz musi mieć dodatnią kwotę tylko po jednej stronie.'; end if;
   sumd:=sumd+d;sumc:=sumc+c;
  end loop;
  if r->>'status'='posted' and (sumd<>sumc or sumd=0 or jsonb_array_length(r->'lines')<2) then raise exception 'Nie można zatwierdzić: Wn i Ma muszą być równe i dodatnie. Zapisz jako szkic.'; end if;
  if coalesce(r->>'reversal_of','')<>'' then
   select x into orig from jsonb_array_elements(p->'journals') x where x->>'id'=r->>'reversal_of' and x->>'status'='posted' and coalesce(x->>'reversal_of','')='';
   if orig is null or r->>'status'<>'posted' or r->>'source_type'<>'manual' or r->>'id'=r->>'reversal_of' or r->>'date'<orig->>'date' or r->'lines' is distinct from (select jsonb_agg(jsonb_build_object('account',x->>'account','debit',x->'credit','credit',x->'debit')) from jsonb_array_elements(orig->'lines') x) then raise exception 'Storno musi odwracać strony niezmienionego, zatwierdzonego zapisu.'; end if;
  end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(p->'journals') x where coalesce(x->>'reversal_of','')<>'' group by x->>'reversal_of' having count(*)>1) then raise exception 'Ten zapis ma już storno.'; end if;
 if exists(select 1 from jsonb_array_elements(p->'journals') x where x->>'status'='posted' and x->>'source_type'<>'manual' and not exists(select 1 from jsonb_array_elements(p->'journals') z where z->>'reversal_of'=x->>'id') group by x->>'source_type',x->>'source_id' having count(*)>1) then raise exception 'Dokument ma już aktywne księgowanie. Najpierw zastosuj storno.'; end if;
 for r in select value from jsonb_array_elements(p->'matches') loop
  d:=ta_accounting_internal.lab_integer(r->'amount_cents',1,1000000000000);
  select x into inv from jsonb_array_elements(docs) x where x->>'id'=r->>'invoice_id' and x->>'status'='issued';
  select x into bankrow from jsonb_array_elements(p->'bank') x where x->>'id'=r->>'bank_id';
  if inv is null or bankrow is null or ((bankrow->>'amount_cents')::bigint>0)<>(inv->>'kind'='sale') then raise exception 'Powiązanie wymaga wystawionej faktury i zgodnego kierunku płatności.'; end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(p->'matches') m join jsonb_array_elements(docs) i on i->>'id'=m->>'invoice_id' group by i->>'id',i->>'gross_cents' having sum((m->>'amount_cents')::bigint)>(i->>'gross_cents')::bigint) or exists(select 1 from jsonb_array_elements(p->'matches') m join jsonb_array_elements(p->'bank') b on b->>'id'=m->>'bank_id' group by b->>'id',b->>'amount_cents' having sum((m->>'amount_cents')::bigint)>abs((b->>'amount_cents')::bigint)) then raise exception 'Przypisana kwota przekracza saldo faktury lub przelewu.'; end if;
 if previous is not null then
  foreach k in array array['invoices','journals'] loop
   if exists(select 1 from jsonb_array_elements(previous->k) o where o->>'status' in('issued','posted') and not exists(select 1 from jsonb_array_elements(p->k) n where n=o)) then raise exception 'Wystawionego dokumentu lub zatwierdzonego zapisu nie nadpisujemy. Zastosuj osobną korektę lub storno.'; end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(previous->'bank') o where not exists(select 1 from jsonb_array_elements(p->'bank') n where n=o)) then raise exception 'Zaimportowane operacje zachowujemy bez zmian. Dodaj nową operację korygującą.'; end if;
 end if;
 return p;
end $function$

