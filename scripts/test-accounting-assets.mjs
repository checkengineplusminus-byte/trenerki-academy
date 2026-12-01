import test from 'node:test';import assert from 'node:assert/strict';
import {monthIndex,monthAt,monthEnd,assetDate,assetFacts,normalizeAsset,schedule,acquisitionLines,assetPosition,validateAssets,planAcquisition,planDepreciation,planDisposal,planSale,validatedAssetSaleInvoice,assetsControl,activeJournals} from '../src/accounting/assets-core.js';
const base=()=>({schema_version:1,invoices:[{id:'I1',kind:'purchase',status:'issued',date:'2026-11-01',supply_date:'2026-11-01',number:'CW/ST/1',party:'Fikcyjny dostawca',seller:'Fikcyjna firma',due:'2026-11-15',net_cents:1200000,tax_cents:276000,gross_cents:1476000,lines:[{label:'Urządzenie',qty_milli:1000,unit_cents:1200000,tax_code:'23'}]}],bank:[],matches:[],journals:[]});
const card=()=>({id:'A1',inventory_no:'CW/ST/001',name:'Urządzenie ćwiczeniowe',category:'machine',invoice_id:'I1',in_service_date:'2026-11-02',start_month:'2026-11',months:48,residual_cents:0,deductible_bps:10000,status:'draft'});
const activated=()=>planAcquisition(base(),card(),'J1').state;
const reverse=(state,id,rid)=>{const j=state.journals.find(x=>x.id===id);return {...state,journals:[...state.journals,{id:rid,date:j.date,status:'posted',source_type:'manual',source_id:'',reversal_of:id,lines:j.lines.map(l=>({account:l.account,debit:l.credit,credit:l.debit}))}]};};
const copy=x=>JSON.parse(JSON.stringify(x));
test('Kolejność miesięcy przechodzi przez grudzień',()=>assert.equal(monthAt(monthIndex('2026-12')+1),'2027-01'));
test('Rzeczywista liczba dni w lutym',()=>{assert.equal(monthEnd('2028-02'),'2028-02-29');assert.equal(monthEnd('2026-02'),'2026-02-28');});
test('Nieprawidłowe miesiące i daty blokowane',()=>{for(const x of ['2026-13','2026-00','1999-12','2101-01'])assert.throws(()=>monthIndex(x));assert.throws(()=>assetDate('2026-02-30'));});
test('Pełne odliczenie daje wartość netto',()=>assert.equal(assetFacts(card(),base()).cost,1200000));
test('Założenie połowy odliczenia dolicza pozostałą połowę do wartości',()=>{const f=assetFacts({...card(),deductible_bps:5000},base());assert.equal(f.cost,1338000);assert.equal(f.deductible,138000);});
test('Brak odliczenia daje wartość brutto w modelu',()=>assert.equal(assetFacts({...card(),deductible_bps:0},base()).cost,1476000));
test('Stawka niezgodna z przyjętymi wariantami jest blokowana',()=>assert.throws(()=>normalizeAsset({...card(),deductible_bps:1234},base())));
test('Wartość końcowa nie może wyczerpać całej wartości początkowej',()=>assert.throws(()=>assetFacts({...card(),residual_cents:1200000},base())));
test('Start przed przyjęciem nie jest dozwolony',()=>assert.throws(()=>normalizeAsset({...card(),start_month:'2026-10'},base(),'active')));
test('Przyjęcie nie poprzedza nabycia w tym wariancie',()=>assert.throws(()=>normalizeAsset({...card(),in_service_date:'2026-10-31'},base(),'active')));
test('Brak faktury nie udaje zerowej wartości majątku',()=>assert.throws(()=>assetFacts({...card(),invoice_id:'missing'},base())));
test('Faktura sprzedaży nie jest zakupem do karty',()=>{const s=base();s.invoices[0].kind='sale';assert.throws(()=>assetFacts(card(),s));});
test('48 miesięcy po 250 zł uzgadnia 12000 zł',()=>{const rows=schedule(card(),base());assert.equal(rows.length,48);assert.equal(rows[0].amount_cents,25000);assert.equal(rows.reduce((t,x)=>t+x.amount_cents,0),1200000);assert.equal(rows.at(-1).carrying_cents,0);});
test('Podział groszy nie pozostawia zgubionej końcówki',()=>{const s=base();Object.assign(s.invoices[0],{net_cents:100000,tax_cents:0,gross_cents:100000,lines:[{label:'Urządzenie',qty_milli:1000,unit_cents:100000,tax_code:'0'}]});const rows=schedule({...card(),months:3},s);assert.deepEqual(rows.map(x=>x.amount_cents),[33333,33334,33333]);});
test('Wartość końcowa nie jest amortyzowana',()=>{const rows=schedule({...card(),residual_cents:240000},base());assert.equal(rows[0].amount_cents,20000);assert.equal(rows.at(-1).carrying_cents,240000);});
test('Zakres końca planu nie wychodzi poza 2100',()=>assert.throws(()=>normalizeAsset({...card(),start_month:'2100-12',months:2},base())));
test('Pola nieznane i liczbowe identyfikatory są odrzucane',()=>{assert.throws(()=>normalizeAsset({...card(),name:123},base()));assert.throws(()=>normalizeAsset({...card(),unexpected:true},base()));});
test('Szkic nie tworzy dziennika',()=>{const s={...base(),assets:[card()]};assert.equal(validateAssets(s).journals.length,0);});
test('Przyjęcie tworzy kartę i tylko jeden zbilansowany zapis',()=>{const p=planAcquisition(base(),card(),'J1');assert.equal(p.state.assets[0].status,'active');assert.equal(p.journal.lines.reduce((a,l)=>a+l.debit-l.credit,0),0);assert.deepEqual(p.journal.lines,acquisitionLines(card(),base()));});
test('Funkcja planowania nie zmienia wejściowego stanu',()=>{const s=base(),snapshot=JSON.stringify(s);planAcquisition(s,card(),'J1');assert.equal(JSON.stringify(s),snapshot);});
test('Już zaksięgowany zakup nie trafia drugi raz do aktywów',()=>{const s=base();s.journals.push({id:'old',status:'posted',source_type:'invoice',source_id:'I1',lines:[]});assert.throws(()=>planAcquisition(s,card(),'J1'));});
test('Pierwszy odpis zmniejsza wartość księgową, nie bank',()=>{const s=activated(),next=planDepreciation(s,'A1','D1').state,p=assetPosition(next.assets[0],next);assert.equal(p.accumulated,25000);assert.equal(p.carrying,1175000);assert.equal(next.bank.length,0);});
test('Drugi odpis jest kolejnym miesiącem',()=>{const first=planDepreciation(activated(),'A1','D1').state;const second=planDepreciation(first,'A1','D2');assert.equal(second.journal.asset_period,'2026-12');});
test('Duplikat miesiąca jest blokowany',()=>{const s=planDepreciation(activated(),'A1','D1').state,t=copy(s);t.journals.push({...t.journals[1],id:'D2'});assert.throws(()=>validateAssets(t,s));});
test('Pominięty miesiąc jest blokowany nawet przy zgodnych sumach',()=>{const s=activated(),t=planDepreciation(s,'A1','D1').state;t.journals[1].asset_period='2026-12';t.journals[1].date='2026-12-31';assert.throws(()=>validateAssets(t,s));});
test('Ręcznie zmieniona kwota odpisu nie przechodzi',()=>{const s=activated(),t=planDepreciation(s,'A1','D1').state;t.journals[1].lines[0].debit++;t.journals[1].lines[1].credit++;assert.throws(()=>validateAssets(t,s));});
test('Przyjętej karty nie można nadpisać nowym okresem',()=>{const s=activated(),t=copy(s);t.assets[0].months=60;assert.throws(()=>validateAssets(t,s));});
test('Starszy zapis nie usuwa kartoteki',()=>{const s=activated(),t=copy(s);delete t.assets;assert.throws(()=>validateAssets(t,s));});
test('Storno ostatniego odpisu zachowuje kartę i odtwarza saldo',()=>{const s=planDepreciation(activated(),'A1','D1').state,t=reverse(s,'D1','R1');validateAssets(t,s);assert.equal(assetPosition(t.assets[0],t).accumulated,0);assert.equal(planDepreciation(t,'A1','D2').journal.asset_period,'2026-11');});
test('Nie cofamy wcześniejszego odpisu przy późniejszym aktywnym',()=>{let s=planDepreciation(activated(),'A1','D1').state;s=planDepreciation(s,'A1','D2').state;assert.throws(()=>validateAssets(reverse(s,'D1','R1'),s));});
test('Nie cofamy przyjęcia przy aktywnej amortyzacji',()=>{const s=planDepreciation(activated(),'A1','D1').state;assert.throws(()=>validateAssets(reverse(s,'J1','R1'),s));});
test('Storno przyjęcia bez późniejszych operacji zachowuje historię',()=>{const s=activated(),t=reverse(s,'J1','R1');validateAssets(t,s);assert.equal(assetPosition(t.assets[0],t).carrying,0);});
test('Likwidacja po odpisie zamyka wartość i umorzenie',()=>{const s=planDepreciation(activated(),'A1','D1').state,t=planDisposal(s,'A1','2026-11-30','L1');assert.equal(t.journal.lines.reduce((n,l)=>n+l.debit-l.credit,0),0);assert.equal(t.journal.lines.find(l=>l.account==='761').debit,1175000);assert.equal(assetPosition(t.state.assets[0],t.state).carrying,0);assert.equal(assetsControl(t.state).length,0);});
test('Nie pomijamy poprzednich miesięcy przed likwidacją',()=>assert.throws(()=>planDisposal(activated(),'A1','2027-01-10','L1')));
test('Po likwidacji nie powstaje nowy odpis',()=>{const s=planDisposal(activated(),'A1','2026-11-10','L1').state;assert.throws(()=>planDepreciation(s,'A1','D1'));});
test('Storno likwidacji przywraca kartę do dalszego ćwiczenia',()=>{const s=planDisposal(activated(),'A1','2026-11-10','L1').state,t=reverse(s,'L1','RL');validateAssets(t,s);assert.equal(planDepreciation(t,'A1','D1').journal.lines[0].debit,25000);});
test('Zakończenie harmonogramu nie tworzy nadmiernego odpisu',()=>{let s=planAcquisition(base(),{...card(),months:1},'J1').state;s=planDepreciation(s,'A1','D1').state;assert.equal(assetPosition(s.assets[0],s).carrying,0);assert.throws(()=>planDepreciation(s,'A1','D2'));});
test('Likwidacja w pełni zamortyzowanego składnika ma dwa wiersze',()=>{let s=planAcquisition(base(),{...card(),months:1},'J1').state;s=planDepreciation(s,'A1','D1').state;const t=planDisposal(s,'A1','2026-11-30','L1');assert.equal(t.journal.lines.length,2);});
test('Kontrola wykrywa ręczny zapis majątku poza kartoteką',()=>{const s=activated();s.journals.push({id:'manual',status:'posted',source_type:'manual',lines:[{account:'010',debit:10000,credit:0},{account:'202',debit:0,credit:10000}]});assert.ok(assetsControl(s).some(x=>x.code==='asset_ledger_mismatch'));});
test('Nieistniejąca karta nie przyjmuje księgowania',()=>{const s=activated();s.journals[0].asset_id='missing';assert.throws(()=>validateAssets(s));});
test('Druga karta nie wykorzystuje ponownie aktywnego zakupu',()=>assert.throws(()=>planAcquisition(activated(),{...card(),id:'A2',inventory_no:'CW/ST/002'},'J2')));
test('Szkic zawiera wskazówkę, nie potwierdzenie majątku',()=>assert.equal(assetsControl({...base(),assets:[card()]})[0].code,'asset_draft'));

const saleInvoiceReady=()=>{
 const s=activated();
 s.invoices.push({id:'S1',kind:'sale',status:'issued',date:'2026-11-30',supply_date:'2026-11-30',number:'CW/FV/ST/1',party:'Fikcyjny kupujący',seller:'Fikcyjna firma',
   net_cents:800000,tax_cents:184000,gross_cents:984000,
   lines:[{label:'Sprzedaż CW/ST/001 — urządzenie ćwiczeniowe',qty_milli:1000,unit_cents:800000,tax_code:'23'}]});
 s.journals.push({id:'SALE1',status:'posted',date:'2026-11-30',source_type:'invoice',source_id:'S1',
   lines:[{account:'201',debit:984000,credit:0},{account:'700',debit:0,credit:800000},{account:'222',debit:0,credit:184000}]});
 return s;
};
test('Sprzedaż środka wymaga uprzednio wystawionej i zaksięgowanej faktury',()=>{
 assert.throws(()=>planSale(activated(),'A1','S1','2026-11-30','AS1'),/fakturę/i);
 const noPosting=saleInvoiceReady();noPosting.journals.pop();
 assert.throws(()=>planSale(noPosting,'A1','S1','2026-11-30','AS1'),/zaksięguj/i);
});
test('Karta sprzedaży zdejmuje wartość księgową, nie zapisuje przychodu i VAT ponownie',()=>{
 const s=planDepreciation(saleInvoiceReady(),'A1','D1').state;
 const old=JSON.stringify(s),r=planSale(s,'A1','S1','2026-11-30','AS1'),p=assetPosition(r.state.assets[0],r.state);
 assert.equal(JSON.stringify(s),old);
 assert.equal(r.journal.source_type,'manual');assert.equal(r.journal.source_id,'S1');
 assert.deepEqual(r.journal.lines,[{account:'071',debit:25000,credit:0},{account:'761',debit:1175000,credit:0},{account:'010',debit:0,credit:1200000}]);
 assert.equal(r.journal.lines.reduce((n,l)=>n+l.debit-l.credit,0),0);
 assert.equal(r.journal.lines.some(l=>['201','700','222'].includes(l.account)),false);
 assert.equal(p.carrying,0);assert.deepEqual(assetsControl(r.state),[]);
 assert.equal(activeJournals(r.state).filter(j=>j.source_id==='S1'&&j.asset_action==='dispose').length,1);
});
test('Sprzedaż blokuje niezgodny numer składnika, datę oraz błędny dokument',()=>{
 for(const edit of [
  s=>{s.invoices[1].lines[0].label='Zwykła usługa bez numeru';},
  s=>{s.invoices[1].status='draft';},
  s=>{s.invoices[1].kind='purchase';},
  s=>{s.invoices[1].gross_cents++;},
  s=>{s.invoices[1].lines[0].unit_cents++;},
  s=>{s.invoices[1].lines[0].tax_code='ZW';},
  s=>{s.journals[1].lines[0].debit++;},
  s=>{s.journals.push({...s.journals[1],id:'SALE2'});}
 ]){
  const s=saleInvoiceReady();edit(s);assert.throws(()=>planSale(s,'A1','S1','2026-11-30','AS1'));
 }
 assert.throws(()=>planSale(saleInvoiceReady(),'A1','S1','2026-11-29','AS1'),/data/);
});
test('Po sprzedaży nie nalicza się amortyzacji ani nie sprzedaje ponownie; storno zachowuje historię',()=>{
 const s=planSale(saleInvoiceReady(),'A1','S1','2026-11-30','AS1').state;
 assert.throws(()=>planSale(s,'A1','S1','2026-11-30','AS2'));
 assert.throws(()=>planDepreciation(s,'A1','D1'));
 const back=reverse(s,'AS1','RSALE');validateAssets(back,s);
 assert.equal(assetPosition(back.assets[0],back).carrying,1200000);
 assert.equal(planDepreciation(back,'A1','D1').journal.asset_period,'2026-11');
});
test('Manipulacja powiązaniem faktury z wyksięgowaniem jest wykrywana',()=>{
 const s=planSale(saleInvoiceReady(),'A1','S1','2026-11-30','AS1').state,changed=copy(s);
 changed.journals.find(j=>j.id==='AS1').source_id='NIEZNANY';
 assert.throws(()=>validateAssets(changed,s));
});

test('Majątek: niejednoznaczny identyfikator faktury zakupu lub sprzedaży nie tworzy zapisu',()=>{
 const s=base();s.invoices.push({...s.invoices[0],status:'draft'});
 assert.throws(()=>planAcquisition(s,card(),'NEW'),/niejednoznaczny/);
 const sale=saleInvoiceReady();sale.invoices.push({...sale.invoices[1],status:'draft'});
 assert.throws(()=>planSale(sale,'A1','S1','2026-11-30','AS1'),/niejednoznaczny/);
});
test('Majątek: ID dekretu nie można użyć ponownie nawet po stornie',()=>{
 const s=activated(),reversed=reverse(s,'J1','REV');
 assert.throws(()=>planAcquisition(reversed,{...card(),id:'A2',inventory_no:'CW/ST/002'},'J1'),/niepowtarzalny/);
 assert.throws(()=>planDepreciation(s,'A1','J1'),/niepowtarzalny/);
 assert.throws(()=>planDisposal(s,'A1','2026-11-30','J1'),/niepowtarzalny/);
 assert.throws(()=>planAcquisition(base(),card(),''),/niepowtarzalny/);
 assert.throws(()=>planSale(saleInvoiceReady(),'A1','S1','2026-11-30','SALE1'),/niepowtarzalny/);
 assert.equal(planDepreciation(s,'A1','UNIQUE').journal.id,'UNIQUE');
});
test('Sprzedaż majątku: jedna sztuka oraz pełny numer inwentarzowy, nie prefiks',()=>{
 const pref=saleInvoiceReady();pref.invoices[1].lines[0].label='Sprzedaż CW/ST/0010';
 assert.throws(()=>planSale(pref,'A1','S1','2026-11-30','AS1'),/pełny numer/);
 const two=saleInvoiceReady();Object.assign(two.invoices[1].lines[0],{qty_milli:2000,unit_cents:400000});
 assert.throws(()=>planSale(two,'A1','S1','2026-11-30','AS1'),/jedną sztukę/);
 assert.equal(planSale(saleInvoiceReady(),'A1','S1','2026-11-30','AS1').journal.source_id,'S1');
});
test('Sprzedaż majątku: zgodny dekret przychodu w innym dniu nie potwierdza sprzedaży',()=>{
 const s=saleInvoiceReady();s.journals.find(j=>j.id==='SALE1').date='2026-12-01';
 assert.throws(()=>planSale(s,'A1','S1','2026-11-30','AS1'),/zaksięguj/);
});

test('S05: zakup majątku wymaga zgodności kwot nagłówka z pozycjami',()=>{
 const s=base();s.invoices[0].lines[0].unit_cents++;
 assert.throws(()=>planAcquisition(s,card(),'J1'),/nie uzgadniają/);
 assert.equal(planAcquisition(base(),card(),'J1').journal.lines[0].debit,1200000);
});
test('S05: nieprawidłowa data faktury lub dostawy nie jest dowodem nabycia',()=>{
 for(const key of ['date','supply_date']){
  const s=base();s.invoices[0][key]='2026-11-31';
  assert.throws(()=>planAcquisition(s,card(),'J1'),/data/i);
 }
 assert.equal(planAcquisition(base(),card(),'J1').journal.date,'2026-11-02');
});
test('S05: dodatkowy aktywny zwykły dekret tej samej faktury nie przechodzi kontroli kartoteki',()=>{
 const s=activated(),t=copy(s);t.journals.push({id:'OTHER',status:'posted',date:'2026-11-02',source_type:'invoice',source_id:'I1',lines:t.journals[0].lines});
 assert.throws(()=>validateAssets(t,s),/więcej niż jeden aktywny dekret/);
 assert.throws(()=>planDepreciation(t,'A1','D1'),/więcej niż jeden aktywny dekret/);
 const back=reverse(t,'OTHER','REV');assert.equal(planDepreciation(back,'A1','D1').journal.asset_period,'2026-11');
});
