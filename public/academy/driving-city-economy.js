/* © 2026 TRENERKI. Experimental virtual economy; no real payments. */
const CityEconomy=(function cityEconomyModule(){
 "use strict";
 const categories=[
 ["housing","Mieszkania","Dom jednorodzinny|Dom bliźniaczy|Dom szeregowy|Blok mieszkalny|Apartamentowiec|Kamienica|Osiedle domków|Gospodarstwo mieszkalne|Hotel|Motel|Hostel|Akademik|Dom seniora|Mieszkania komunalne|Dom opieki|Schronisko dla bezdomnych"],
 ["government","Administracja","Ratusz i urząd miasta|Urząd skarbowy|Urząd pracy|Urząd stanu cywilnego|Urząd komunikacji|Urząd geodezji|Urząd budowlany|Inspektorat nadzoru budowlanego|Urząd ubezpieczeń społecznych|Sąd|Prokuratura|Więzienie|Urząd celny|Poczta|Ambasada|Parlament|Bank centralny"],
 ["safety","Ratownictwo","Komisariat policji|Komenda policji|Remiza strażacka|Centrum ratownictwa medycznego|Centrum zarządzania kryzysowego|Baza wojskowa|Stacja ratownictwa wodnego|Baza ratownictwa drogowego|Schron przeciwkryzysowy|Centrum monitoringu"],
 ["education","Edukacja","Żłobek|Przedszkole|Szkoła podstawowa|Liceum|Technikum|Szkoła zawodowa|Uniwersytet|Szkoła nauki jazdy|Ośrodek egzaminacyjny|Biblioteka|Centrum szkoleniowe|Szkoła muzyczna|Centrum badań naukowych"],
 ["health","Zdrowie","Szpital|Przychodnia|Gabinet dentystyczny|Apteka|Laboratorium medyczne|Centrum rehabilitacji|Gabinet psychologiczny|Klinika prywatna|Przychodnia weterynaryjna|Stacja krwiodawstwa|Pogotowie ratunkowe"],
 ["utilities","Infrastruktura techniczna","Elektrownia|Farma fotowoltaiczna|Farma wiatrowa|Stacja transformatorowa|Magazyn energii|Ciepłownia|Stacja uzdatniania wody|Ujęcie wody|Wieża ciśnień|Przepompownia|Oczyszczalnia ścieków|Stacja gazowa|Sortownia odpadów|Zakład recyklingu|Składowisko odpadów|Spalarnia odpadów|Kompostownia|Maszt telefonii komórkowej|Centrum danych|Stacja meteorologiczna"],
 ["industry","Przemysł","Cementownia|Betoniarnia|Fabryka prefabrykatów betonowych|Cegielnia|Huta stali|Tartak|Fabryka okien i drzwi|Fabryka izolacji|Fabryka farb|Fabryka szkła|Wytwórnia asfaltu|Zakład konstrukcji stalowych|Mleczarnia|Piekarnia przemysłowa|Młyn|Cukrownia|Rzeźnia|Zakład przetwórstwa mięsnego|Fabryka makaronu|Rozlewnia wody|Fabryka napojów|Przetwórnia owoców i warzyw|Przetwórnia ryb|Fabryka dań gotowych|Fabryka samochodów|Fabryka części samochodowych|Fabryka opon|Fabryka maszyn|Fabryka elektroniki|Fabryka mebli|Fabryka odzieży|Fabryka papieru|Fabryka tworzyw sztucznych|Fabryka kosmetyków|Fabryka leków|Rafineria paliw|Fabryka akumulatorów|Fabryka opakowań|Drukarnia"],
 ["mining","Surowce","Kopalnia węgla|Kopalnia rud żelaza|Kopalnia miedzi|Kopalnia soli|Żwirownia|Piaskownia|Kamieniołom|Kopalnia gliny|Szyb naftowy|Odwiert gazowy|Zakład gospodarki leśnej"],
 ["farm","Rolnictwo","Pole pszenicy|Pole kukurydzy|Pole ziemniaków|Pole rzepaku|Pole buraków|Sad owocowy|Plantacja truskawek|Szklarnia|Ferma kur|Hodowla bydła|Hodowla świń|Hodowla owiec|Pasieka|Hodowla ryb|Stadnina koni|Silos zbożowy|Magazyn płodów rolnych|Gospodarstwo rolne"],
 ["logistics","Logistyka","Centralne centrum logistyczne|Magazyn materiałów budowlanych|Magazyn stali|Magazyn drewna|Magazyn żywności|Chłodnia|Magazyn odzieży|Magazyn elektroniki|Magazyn części samochodowych|Magazyn paliw|Magazyn leków|Magazyn celny|Centrum dystrybucji przesyłek|Hurtownia spożywcza|Terminal kontenerowy|Terminal kolejowy towarowy|Firma transportowa|Firma kurierska|Firma przeprowadzkowa"],
 ["retail","Handel","Supermarket|Sklep osiedlowy|Hipermarket|Centrum handlowe|Targ miejski|Sklep warzywny|Sklep mięsny|Piekarnia|Cukiernia|Sklep rybny|Sklep odzieżowy|Sklep obuwniczy|Sklep sportowy|Sklep elektroniczny|Sklep meblowy|Sklep budowlany|Sklep ogrodniczy|Sklep zoologiczny|Sklep motoryzacyjny|Sklep rowerowy|Sklep z zabawkami|Księgarnia|Kwiaciarnia|Jubiler|Drogeria|Komis samochodowy|Salon samochodowy|Salon motocyklowy|Lombard|Sklep z używanymi rzeczami"],
 ["services","Usługi","Fryzjer|Barber|Salon kosmetyczny|Warsztat samochodowy|Warsztat motocyklowy|Wulkanizacja|Myjnia samochodowa|Stacja kontroli pojazdów|Serwis elektroniki|Serwis komputerowy|Zakład krawiecki|Pralnia|Zakład ślusarski|Zakład stolarski|Biuro rachunkowe|Kancelaria prawna|Biuro architektoniczne|Biuro nieruchomości|Firma sprzątająca|Firma ochroniarska|Firma elektryczna|Firma hydrauliczna|Wypożyczalnia sprzętu|Wypożyczalnia samochodów|Biuro podróży|Zakład pogrzebowy"],
 ["food","Gastronomia","Restauracja|Bar|Pizzeria|Kawiarnia|Fast food|Food truck|Stołówka pracownicza|Restauracja hotelowa|Lodziarnia|Pub|Firma cateringowa"],
 ["finance","Finanse","Bank komercyjny|Bank spółdzielczy|Firma ubezpieczeniowa|Kantor|Giełda papierów wartościowych|Firma leasingowa|Biuro kredytowe|Bankomat|Giełda surowców|Biuro inwestycyjne"],
 ["transport","Transport","Dworzec kolejowy|Dworzec autobusowy|Zajezdnia autobusowa|Zajezdnia tramwajowa|Stacja metra|Lotnisko|Port morski|Marina|Stacja paliw|Stacja ładowania samochodów|Parking wielopoziomowy|Postój taksówek|Baza utrzymania dróg"],
 ["leisure","Sport i rekreacja","Kino|Teatr|Muzeum|Stadion piłkarski|Boisko|Basen|Aquapark|Siłownia|Hala sportowa|Kort tenisowy|Lodowisko|Skatepark|Plac zabaw|Wesołe miasteczko|Zoo|Ogród botaniczny|Park miejski|Pole golfowe|Pole namiotowe|Kemping|Klub muzyczny|Tor kartingowy|Tor wyścigowy|Tor motocrossowy|Centrum wystawiennicze|Plaża i kąpielisko|Promenada nadmorska"],
 ["public","Obiekty publiczne","Kościół|Kaplica|Cmentarz|Krematorium|Dom kultury|Organizacja charytatywna|Schronisko dla zwierząt|Publiczne toalety|Budka telefoniczna|Kiosk|Fontanna|Pomnik|Rynek miejski|Plac ratuszowy|Stacja telewizyjna|Stacja radiowa|Redakcja gazety"],
 ["construction","Firmy budowlane","Bud-Dom · mieszkania|Drogbud · infrastruktura|Industria · przemysł|Komunal-Bud · obiekty publiczne|Remont-Pro · handel i usługi"]
 ];
 const catalog=Object.freeze(categories.flatMap(([group,category,names])=>names.split("|").map((name,i)=>Object.freeze({id:group+"-"+i,group,category,name}))));
 const byName=Object.fromEntries(catalog.map(x=>[x.name,x]));
 const firms=catalog.filter(x=>x.group==="construction");
 const prices={grain:3,flour:5,bread:9,milkRaw:4,milk:8,veg:6,eggs:8,stone:4,cement:14,ore:5,steel:23,timber:8,lumber:16,sand:3,concrete:26,power:2,water:2};
 // [product, quantity, inputs]; amounts are illustrative game units, not real industrial specifications.
 const production={
  "Pole pszenicy":["grain",600,{water:45}],"Pole ziemniaków":["veg",450,{water:35}],"Ferma kur":["eggs",340,{grain:70,water:15}],"Hodowla bydła":["milkRaw",500,{grain:100,water:40}],
  "Młyn":["flour",450,{grain:500,power:25}],"Piekarnia przemysłowa":["bread",550,{flour:400,power:35,water:20}],"Mleczarnia":["milk",440,{milkRaw:470,power:30}],
  "Kamieniołom":["stone",500,{power:30}],"Piaskownia":["sand",500,{power:20}],"Kopalnia rud żelaza":["ore",420,{power:40}],"Zakład gospodarki leśnej":["timber",350,{power:20}],
  "Cementownia":["cement",320,{stone:430,power:40}],"Huta stali":["steel",260,{ore:400,power:70}],"Tartak":["lumber",280,{timber:340,power:30}],"Betoniarnia":["concrete",350,{cement:120,sand:200,water:35,power:20}],
  "Elektrownia":["power",1500,{}],"Farma fotowoltaiczna":["power",300,{}],"Farma wiatrowa":["power",300,{}],"Ujęcie wody":["water",1500,{}]
 };
 production["Szklarnia"]=["veg",320,{water:25,power:12}];
 production["Piekarnia"]=["bread",240,{flour:175,power:15,water:8}];
 Object.assign(prices,{"coal":7,"copper":24,"salt":3,"gravel":4,"clay":3,"oil":10,"gas":6,"oilseed":5,"beet":4,"fruit":8,"livestock":30,"wool":16,"honey":18,"fish":18,"precast":45,"brick":9,"windows":85,"insulation":26,"paint":25,"glass":15,"asphalt":23,"structure":45,"sugar":7,"meatRaw":35,"meat":45,"pasta":13,"bottledWater":5,"drinks":8,"preserves":16,"fishFood":25,"meal":28,"cars":12000,"parts":180,"tyres":170,"machines":4000,"electronics":280,"furniture":450,"clothes":100,"paper":8,"plastic":16,"cosmetics":24,"medicine":40,"fuel":12,"battery":200,"packaging":5,"print":12});
 Object.assign(production,{"Kopalnia węgla":["coal",600,{"power":30}],"Kopalnia miedzi":["copper",220,{"power":30}],"Kopalnia soli":["salt",160,{"power":15}],"Żwirownia":["gravel",400,{"power":20}],"Kopalnia gliny":["clay",240,{"power":20}],"Szyb naftowy":["oil",500,{"power":25}],"Odwiert gazowy":["gas",450,{"power":20}],"Pole kukurydzy":["grain",280,{"water":30}],"Pole rzepaku":["oilseed",200,{"water":30}],"Pole buraków":["beet",300,{"water":30}],"Sad owocowy":["fruit",230,{"water":30}],"Plantacja truskawek":["fruit",150,{"water":25}],"Hodowla świń":["livestock",100,{"grain":150,"water":30}],"Hodowla owiec":["wool",90,{"grain":45,"water":15}],"Pasieka":["honey",50,{}],"Hodowla ryb":["fish",150,{"grain":45,"water":50}],"Gospodarstwo rolne":["veg",150,{"water":30}],"Fabryka prefabrykatów betonowych":["precast",120,{"concrete":160,"steel":20,"power":10}],"Cegielnia":["brick",160,{"clay":180,"coal":25,"power":20}],"Fabryka okien i drzwi":["windows",80,{"glass":50,"lumber":60,"steel":10}],"Fabryka izolacji":["insulation",100,{"oil":30,"glass":30,"power":20}],"Fabryka farb":["paint",100,{"oil":35,"water":30,"power":15}],"Fabryka szkła":["glass",120,{"sand":180,"gas":45,"power":20}],"Wytwórnia asfaltu":["asphalt",150,{"gravel":100,"oil":40,"power":20}],"Zakład konstrukcji stalowych":["structure",90,{"steel":100,"power":15}],"Cukrownia":["sugar",150,{"beet":220,"power":20}],"Rzeźnia":["meatRaw",100,{"livestock":100,"power":15,"water":20}],"Zakład przetwórstwa mięsnego":["meat",90,{"meatRaw":100,"salt":5,"power":10}],"Fabryka makaronu":["pasta",130,{"flour":100,"eggs":25,"water":20}],"Rozlewnia wody":["bottledWater",200,{"water":120,"packaging":20}],"Fabryka napojów":["drinks",130,{"water":100,"sugar":30,"packaging":10}],"Przetwórnia owoców i warzyw":["preserves",130,{"fruit":70,"veg":60,"packaging":15}],"Przetwórnia ryb":["fishFood",120,{"fish":130,"salt":4}],"Fabryka dań gotowych":["meal",80,{"veg":40,"meat":25,"pasta":25}],"Fabryka samochodów":["cars",12,{"parts":20,"steel":60,"tyres":48,"battery":12,"electronics":12}],"Fabryka części samochodowych":["parts",70,{"steel":60,"plastic":20,"power":20}],"Fabryka opon":["tyres",80,{"oil":65,"power":20}],"Fabryka maszyn":["machines",15,{"steel":50,"parts":20,"power":15}],"Fabryka elektroniki":["electronics",50,{"copper":45,"plastic":15,"power":15}],"Fabryka mebli":["furniture",35,{"lumber":70,"steel":8}],"Fabryka odzieży":["clothes",90,{"wool":60,"plastic":15}],"Fabryka papieru":["paper",130,{"timber":140,"water":40,"power":20}],"Fabryka tworzyw sztucznych":["plastic",150,{"oil":120,"power":20}],"Fabryka kosmetyków":["cosmetics",80,{"oilseed":40,"water":20,"packaging":10}],"Fabryka leków":["medicine",70,{"oil":25,"water":20,"packaging":10}],"Rafineria paliw":["fuel",300,{"oil":340,"power":30}],"Fabryka akumulatorów":["battery",50,{"copper":25,"plastic":20,"power":10}],"Fabryka opakowań":["packaging",180,{"paper":60,"plastic":70}],"Drukarnia":["print",120,{"paper":100,"paint":10}]});
 const retailerNames=new Set(["Supermarket","Sklep osiedlowy","Hipermarket","Targ miejski"]);
 const retailers=[...retailerNames].map(n=>byName[n].id),food=["bread","milk","veg","eggs","fruit","meat","fishFood","pasta","honey","meal","bottledWater","drinks","preserves"];
 const essentials=["bread","milk","veg","eggs"];
 const goodsNames={bread:"Chleb",milk:"Mleko",veg:"Warzywa",eggs:"Jajka",fruit:"Owoce",meat:"Mięso",fishFood:"Ryby",pasta:"Makaron",honey:"Miód",meal:"Danie gotowe",bottledWater:"Woda butelkowana",drinks:"Napoje",preserves:"Przetwory"};
 const shopGoods={"Sklep odzieżowy":["clothes"],"Sklep elektroniczny":["electronics"],"Sklep meblowy":["furniture"],"Apteka":["medicine"],"Drogeria":["cosmetics"],"Stacja paliw":["fuel"],"Księgarnia":["print"],"Sklep motoryzacyjny":["parts","tyres","battery"],"Sklep budowlany":["cement","concrete","steel","lumber","brick","windows","insulation","paint"],"Salon samochodowy":["cars"]};
 function assortment(name){return retailerNames.has(name)?food:shopGoods[name]||[];}
 const sellNames={...goodsNames,clothes:"Odzież",electronics:"Elektronika",furniture:"Meble",medicine:"Leki (wirtualne)",cosmetics:"Kosmetyki",fuel:"Paliwo",print:"Prasa",parts:"Części",tyres:"Opony",battery:"Akumulatory",cement:"Cement",concrete:"Beton",steel:"Stal",lumber:"Drewno",brick:"Cegły",windows:"Okna",insulation:"Izolacja",paint:"Farba",cars:"Samochód (towar wirtualny)"};
 const actorSpecs=s=>catalog.concat(s.projects.filter(p=>done(p)&&s.actors["project-"+p.id]).map(p=>({...catalog.find(c=>c.id===p.type),id:"project-"+p.id})));
 const shops=s=>actorSpecs(s).filter(c=>retailerNames.has(c.name)).map(c=>c.id);
 const retailPrice=(a,g)=>prices[g]+1+Math.max(0,Math.min(4,Math.floor((300-qty(a,g))/90)));
 const stages=["Projekt i finansowanie","Pozwolenie","Przygotowanie terenu","Roboty ziemne","Fundamenty","Konstrukcja","Ściany","Dach","Instalacje","Wykończenie","Kontrola techniczna","Odbiór"];
 const initialTargets=["Mieszkania komunalne","Baza utrzymania dróg","Piekarnia przemysłowa","Przychodnia","Sklep osiedlowy"];
 const constructionDays={housing:90,transport:45,industry:120,health:120,education:120,retail:30,farm:60,public:60,utilities:150,logistics:75};
 const projectDays=p=>p.duration||12;
 const done=p=>p.progress>=projectDays(p);
 const newProject=(id,firm,type,day)=>({id,firm,type,progress:0,duration:constructionDays[catalog.find(c=>c.id===type).group]||60,escrow:100000,started:day});
 const blankPlayer=()=>({active:false,home:null,job:null,started:null,lastPaid:null,goods:{}});

 const dayMs=86400000, stamp=t=>Math.floor(t/dayMs);
 function seed(now=Date.now()){
  const actors={};
  for(const spec of catalog){
   const stock={},recipe=production[spec.name];
   if(recipe){stock[recipe[0]]=recipe[1]*2;for(const [g,n] of Object.entries(recipe[2]))stock[g]=n*2;}
   for(const g of assortment(spec.name))stock[g]=essentials.includes(g)?250:Math.max(2,Math.floor(1000/prices[g]));
   if(spec.group==="construction")Object.assign(stock,{concrete:120,steel:60,lumber:80});
   actors[spec.id]={cash:spec.group==="construction"?600000:150000,stock,workers:0};
  }
  const jobs=[...firms,...catalog.filter(s=>production[s.name]||retailerNames.has(s.name)),...catalog.filter(s=>s.group!=="housing"&&s.group!=="construction"&&!production[s.name]&&!retailerNames.has(s.name))];
  const homes=catalog.filter(c=>c.group==="housing");
  const households=Array.from({length:250},(_,i)=>({id:i,people:4,cash:6000,job:jobs[i%jobs.length].id,home:homes[i%homes.length].id}));
  for(const h of households)actors[h.job].workers++;
  const projects=firms.map((f,i)=>newProject(i,f.id,byName[initialTargets[i]].id,stamp(now)));
  return {version:1,day:stamp(now),actors,households,treasury:7500000,shipments:[],projects,shortage:{},spent:0,tax:0,events:projects.map((p,i)=>({day:stamp(now),msg:"Zatwierdzono inwestycję: "+initialTargets[i]})),externalCash:0,player:blankPlayer()};
 }
 function restore(raw,now=Date.now(),strict=false){
  const invalid=()=>{if(strict)throw Error("Nieprawidłowy zapis miasta");return seed(now);};
  if(!raw||raw.version!==1||!Number.isInteger(raw.day)||raw.day>stamp(now)+36500||!raw.actors||!Array.isArray(raw.households)||raw.households.length!==250)return invalid();
  if(!catalog.every(s=>raw.actors[s.id]&&Number.isFinite(raw.actors[s.id].cash)&&raw.actors[s.id].cash>=0&&raw.actors[s.id].stock&&Object.values(raw.actors[s.id].stock).every(n=>Number.isFinite(n)&&n>=0)))return invalid();
  if(!raw.households.every(h=>Number.isFinite(h.cash)&&h.cash>=0&&h.people===4&&raw.actors[h.job])||!Number.isFinite(raw.treasury)||raw.treasury<0||!Array.isArray(raw.shipments)||!Array.isArray(raw.projects))return invalid();
  if(!raw.shipments.every(s=>raw.actors[s.to]&&prices[s.good]&&Number.isFinite(s.qty)&&s.qty>0&&Number.isInteger(s.arrival))||!raw.projects.every(p=>firms.some(f=>f.id===p.firm)&&catalog.some(c=>c.id===p.type)&&Number.isInteger(p.id)&&p.id>=0&&Number.isInteger(p.progress)&&p.progress>=0&&p.progress<=projectDays(p)&&Number.isInteger(projectDays(p))&&projectDays(p)>=12&&projectDays(p)<=365&&Number.isFinite(p.escrow)&&p.escrow>=0))return invalid();
  if(Object.values(raw.actors).some(a=>!a||!Number.isFinite(a.cash)||a.cash<0||!a.stock||Object.values(a.stock).some(n=>!Number.isFinite(n)||n<0)))return invalid();
  for(const p of raw.projects)if(done(p)&&!raw.actors["project-"+p.id])raw.actors["project-"+p.id]={cash:0,stock:{},workers:0};
  const p=raw.player;if(!p||typeof p.active!=="boolean"||p.job!==null&&!raw.actors[p.job]||p.home!==null&&!raw.actors[p.home]||p.started!==null&&(!Number.isFinite(p.started)||p.started>now+36500*86400000)||!p.goods||Object.values(p.goods).some(n=>!Number.isFinite(n)||n<0))raw.player=blankPlayer();
  const homes=catalog.filter(c=>c.group==="housing");for(const [i,h] of raw.households.entries())if(!homes.some(c=>c.id===h.home))h.home=homes[i%homes.length].id;
  raw.events=Array.isArray(raw.events)?raw.events.slice(-25):[];raw.shortage=raw.shortage||{};return raw;
 }
 function note(s,msg){s.events.push({day:s.day,msg});if(s.events.length>25)s.events.shift();}
 const qty=(a,g)=>a.stock[g]||0;
 const add=(a,g,n)=>{a.stock[g]=qty(a,g)+n;};
 function order(s,to,g,wanted){
  const buyer=s.actors[to];if(!buyer||!prices[g]||wanted<=0)return 0;
  let remaining=Math.floor(wanted);
  const sellers=actorSpecs(s).filter(x=>x.id!==to&&production[x.name]?.[0]===g);
  for(const spec of sellers){
   const id=spec.id,seller=s.actors[id],reserve=production[spec.name][1]*.1;
   const n=Math.max(0,Math.min(remaining,Math.floor(qty(seller,g)-reserve),Math.floor(buyer.cash/prices[g])));
   if(!n)continue;const paid=n*prices[g];buyer.cash-=paid;seller.cash+=paid;add(seller,g,-n);
   s.shipments.push({to,from:id,good:g,qty:n,arrival:s.day+1});remaining-=n;if(!remaining)break;
  }
  return wanted-remaining;
 }
 function replenish(s,id,g,target){const a=s.actors[id],incoming=s.shipments.filter(z=>z.to===id&&z.good===g).reduce((n,z)=>n+z.qty,0);return order(s,id,g,Math.max(0,target-qty(a,g)-incoming));}
 function daily(s){
  s.day++;s.shortage={};s.spent=0;
  const pending=[];for(const z of s.shipments){if(z.arrival<=s.day)add(s.actors[z.to],z.good,z.qty);else pending.push(z);}s.shipments=pending;
  const publicGroups=new Set(["government","safety","education","health","public"]);
  const specs=actorSpecs(s),storeIds=shops(s);
  for(const h of s.households){
   if(h.id===0&&s.player.active)continue;
   const a=s.actors[h.job],spec=specs.find(c=>c.id===h.job);
   if(publicGroups.has(spec.group)&&s.treasury>=180){s.treasury-=180;a.cash+=180;}
   if(a.cash>=180){a.cash-=180;h.cash+=150;s.treasury+=30;s.tax+=30;}
  }
  for(const spec of specs){
   const recipe=production[spec.name];if(!recipe)continue;
   const a=s.actors[spec.id],[good,max,inputs]=recipe;
   const cap=Object.entries(inputs).reduce((r,[g,n])=>Math.min(r,qty(a,g)/n),1);
   const fraction=Math.max(0,Math.min(cap,(max*5-qty(a,good))/max));
   const out=Math.floor(max*fraction);
   if(out>0&&a.workers>0){for(const [g,n] of Object.entries(inputs))add(a,g,-Math.min(qty(a,g),Math.ceil(n*out/max)));add(a,good,out);}
   for(const [g,n] of Object.entries(inputs))replenish(s,spec.id,g,n*3);
  }
  for(const h of s.households)for(const good of food){
   if(!essentials.includes(good)&&(s.day+h.id+food.indexOf(good))%7!==0)continue;
   if(h.id===0&&s.player.active)continue;
   let need=good==="bread"||good==="milk"?2:1;
   for(const id of storeIds){
    const a=s.actors[id],unit=retailPrice(a,good),n=Math.min(need,Math.floor(qty(a,good)),Math.floor(h.cash/unit));
    if(n<=0)continue;
    h.cash-=n*unit;a.cash+=n*(unit-1);s.treasury+=n;s.tax+=n;s.spent+=n*unit;add(a,good,-n);need-=n;if(!need)break;
   }
   if(need)s.shortage[good]=(s.shortage[good]||0)+need;
  }
  for(const spec of specs)for(const g of assortment(spec.name))replenish(s,spec.id,g,essentials.includes(g)?(g==="bread"||g==="milk"?400:200):Math.max(2,Math.floor(2000/prices[g])));
  const durable=Object.entries(shopGoods).flatMap(([name,goods])=>goods.filter(g=>g!=="cars").map(g=>[byName[name].id,g]));
  for(const hh of s.households){if(hh.id===0&&s.player.active)continue;if((s.day+hh.id)%14!==0)continue;const [id,g]=durable[(hh.id+Math.floor(s.day/14))%durable.length],a=s.actors[id],price=retailPrice(a,g);
   if(qty(a,g)>=1&&hh.cash>=price+1000){hh.cash-=price;a.cash+=price-1;s.treasury++;s.tax++;s.spent+=price;add(a,g,-1);}
  }
  if(s.player.active&&s.player.home&&s.actors[s.player.home]&&s.households[0].cash>=20){s.households[0].cash-=20;s.actors[s.player.home].cash+=20;}
  const active=s.projects.filter(p=>!done(p));
  for(const p of active){
   const a=s.actors[p.firm],material={concrete:12,steel:5,lumber:8};
   if(Object.entries(material).every(([g,n])=>qty(a,g)>=n)&&a.cash>=220){
    for(const [g,n] of Object.entries(material))add(a,g,-n);
    const worker=s.households.find(h=>h.job===p.firm)||s.households[p.id%s.households.length];
    a.cash-=220;worker.cash+=180;s.treasury+=40;s.tax+=40;p.progress++;
    if(done(p)){
     a.cash+=p.escrow;p.escrow=0;
     const spec=catalog.find(c=>c.id===p.type),key="project-"+p.id,capital=Math.min(30000,s.treasury);s.treasury-=capital;s.actors[key]={cash:capital,stock:{},workers:0};
     const employee=s.households.find(h=>h.id!==0&&specs.some(c=>c.id===h.job&&!production[c.name]&&!retailerNames.has(c.name)&&["services","leisure","food","finance"].includes(c.group)));
     if(employee){s.actors[employee.job].workers=Math.max(0,s.actors[employee.job].workers-1);employee.job=key;s.actors[key].workers++;}
     note(s,"Odbiór i otwarcie: "+spec.name);
    }
   }
   for(const [g,n] of Object.entries(material))replenish(s,p.firm,g,n*10);
  }
  // A documented shortage creates a funded order; at most one active project
  // per contractor. The treasury cannot spend more than its virtual balance.
  const triggers=[["bread","Piekarnia",2],["milk","Mleczarnia",2],["veg","Szklarnia",2],["eggs","Ferma kur",2],["bread","Supermarket",4],["milk","Targ miejski",4]];
  for(const [good,name,i] of triggers){
   if((s.shortage[good]||0)<50||s.treasury<100000||s.projects.length>=40)continue;
   const firm=firms[i].id;if(s.projects.some(p=>p.firm===firm&&!done(p))||s.projects.filter(p=>p.type===byName[name].id).length>=2)continue;
   s.treasury-=100000;s.projects.push(newProject(s.projects.length,firm,byName[name].id,s.day));
   note(s,"Zlecenie budowlane: "+name);
  }
  // The fifth company receives a public infrastructure order after a week of operation.
  if(!s.projects.some(p=>p.firm===firms[4].id)&&s.treasury>=100000&&s.day%7===0){
   s.treasury-=100000;s.projects.push(newProject(s.projects.length,firms[4].id,byName["Rynek miejski"].id,s.day));note(s,"Zlecenie: rozbudowa rynku");
  }
 }
 function advance(s,now=Date.now(),limit=7){const target=stamp(now);let n=0;while(s.day<target&&n<limit){daily(s);n++;}return n;}
 function playerAction(s,action,id,good,now=Date.now()){
  const p=s.player,hh=s.households[0],a=s.actors[id],spec=actorSpecs(s).find(x=>x.id===id);
  if(action==="enable"){if(p.active)return "Tryb życia jest aktywny.";p.active=true;p.job=hh.job;return "Tryb życia włączony. Pieniądze wirtualne są oddzielone od punktów kursu.";}
  if(!p.active)return "Najpierw włącz tryb życia.";
  if(!a||!spec)return "Podjedź pod właściwy obiekt i zatrzymaj się.";
  if(action==="job"){if(spec.group==="housing"||p.started!==null)return "Nie można zmienić pracy w tym miejscu lub podczas zmiany.";if(hh.job!==id){s.actors[hh.job].workers=Math.max(0,s.actors[hh.job].workers-1);hh.job=id;a.workers++;}p.job=id;return "Zatrudnienie: "+spec.name;}
  if(action==="home"){if(spec.group!=="housing")return "To nie jest budynek mieszkalny.";p.home=id;return "Nowe miejsce zamieszkania: "+spec.name+". Czynsz 20 wirtualnych PLN dziennie.";}
  if(action==="start"){if(id!==p.job||p.started!==null||p.lastPaid===stamp(now))return "Zmień miejsce lub poczekaj na kolejną zmianę.";p.started=now;return "Rozpoczęto zmianę. Pełna zmiana trwa osiem rzeczywistych godzin.";}
  if(action==="finish"){if(id!==p.job||p.started===null)return "Nie ma tu otwartej zmiany.";const elapsed=Math.max(0,now-p.started);if(elapsed<60000)return "Minimalna zmiana trwa minutę.";const gross=Math.min(a.cash,Math.floor(180*Math.min(1,elapsed/(8*3600000))));if(gross<1)return "Za krótka zmiana lub brak środków u pracodawcy.";const tax=Math.floor(gross/6);a.cash-=gross;hh.cash+=gross-tax;s.treasury+=tax;s.tax+=tax;p.started=null;p.lastPaid=stamp(now);return "Zakończono zmianę. Wynagrodzenie: "+(gross-tax)+" wirtualnych PLN.";}
  if(action==="buy"){if(!assortment(spec.name).includes(good))return "Ten sklep nie sprzedaje wybranego produktu.";const price=retailPrice(a,good);if(qty(a,good)<1||hh.cash<price)return "Brak towaru albo pieniędzy.";add(a,good,-1);hh.cash-=price;a.cash+=price-1;s.treasury++;s.tax++;p.goods[good]=(p.goods[good]||0)+1;return "Kupiono: "+(sellNames[good]||good)+" za "+price+" wirtualnych PLN.";}
  return "Wybierz dostępną czynność.";
 }
 const first=["Anna","Jan","Marta","Piotr","Katarzyna","Tomasz","Ewa","Michał","Julia","Adam","Zofia","Paweł","Natalia","Jakub","Maria","Mateusz","Alicja","Karol","Oliwia","Filip"];
 const last=["Nowak","Kowal","Mazur","Król","Lis","Wójcik","Wilk","Kaczmarek","Dudek","Kurek","Wrona","Czajka","Kubiak"];
 function residents(s,now=Date.now()){
  const date=new Date(now),hour=date.getUTCHours(),weekday=date.getUTCDay(),school=byName["Szkoła podstawowa"].id,market=byName["Targ miejski"].id;
  return s.households.flatMap(h=>Array.from({length:4},(_,i)=>{const id=h.id*4+i,age=i<2?25+(h.id*7+i*9)%38:6+(h.id*3+i*5)%12,home=h.home,job=i===0?h.job:i>=2?school:null,start=6+h.id%3,end=start+8,weekend=weekday===0||weekday===6;
   const activity=hour>=22||hour<6?"sen":!weekend&&i===0&&hour>=start&&hour<end?"praca":!weekend&&i>=2&&hour>=8&&hour<14?"szkoła":hour===17&&i<2?"zakupy":"dom";
   return {id,name:first[(h.id*3+i*7)%first.length]+" "+last[h.id%last.length],age,household:h.id,home,job,activity,destination:activity==="praca"||activity==="szkoła"?job:activity==="zakupy"?market:home};}));
 }
 function summary(s){return {residents:s.households.reduce((n,h)=>n+h.people,0),facilities:catalog.length,contractors:firms.length,treasury:s.treasury,shipments:s.shipments.length,active:s.projects.filter(p=>!done(p)).length,completed:s.projects.filter(p=>done(p)).length,shortage:s.shortage,day:s.day,events:s.events.slice(-6)};}
 const SAVE_KEY="trenerki-city-economy-v1",BACKUP_KEY=SAVE_KEY+"-backup";
 function install(E,storage=null,now=Date.now()){
  const keys=[SAVE_KEY,BACKUP_KEY],expected=keys.map(k=>storage?.getItem(k)??null);
  const candidates=expected.map(raw=>{if(raw===null)return null;try{const s=restore(JSON.parse(raw),now,true);if(s.saveRevision!==undefined&&(!Number.isSafeInteger(s.saveRevision)||s.saveRevision<0))return null;return s;}catch{return null;}}).filter(Boolean).sort((a,b)=>(b.saveRevision||0)-(a.saveRevision||0)||b.day-a.day);
  if(!candidates.length&&expected.some(x=>x!==null))throw Error("Obie kopie zapisu miasta są uszkodzone. Zachowano dane bez nadpisywania.");
  const state=candidates[0]||seed(now),placed=new Map();let revision=state.saveRevision||0,saveStatus=storage?"saved":"unavailable";
  function canSave(){if(!storage){saveStatus="unavailable";return true;}try{if(keys.some((k,i)=>(storage.getItem(k)??null)!==expected[i])){saveStatus="conflict";return false;}return true;}catch{saveStatus="unavailable";return false;}}
  function persist(){if(!storage||!canSave())return false;try{
   const next=JSON.stringify({...state,saveRevision:revision+1});
   storage.setItem(BACKUP_KEY,next);expected[1]=next;state.saveRevision=++revision;
   try{storage.setItem(SAVE_KEY,next);expected[0]=next;saveStatus="saved";}catch{saveStatus="backup";}
   return true;
  }catch{saveStatus="unavailable";return false;}}
  for(const spec of catalog){const site=E.economyPlace(spec);if(site)placed.set(spec.id,site);}
  function sync(){
   let changed=false;
   for(const p of state.projects){const spec=catalog.find(c=>c.id===p.type),key="project-"+p.id;let site=placed.get(key);
    if(!site){site=E.economyPlace({...spec,id:key,name:"Budowa · "+spec.name});if(!site)continue;placed.set(key,site);changed=true;}
    const phase=Math.min(11,Math.floor(p.progress/projectDays(p)*12));
    const stage=done(p)?spec.name:"Budowa · "+spec.name+" ("+Math.floor(p.progress/projectDays(p)*100)+"%: "+stages[phase]+")";
    if(site.label!==stage){site.label=stage;site.short=stage;site.buildings[0].label=stage;site.buildings[0].height=done(p)?site.economyHeight:Math.max(1,site.economyHeight*p.progress/projectDays(p));changed=true;}
   }
   return changed;
  }
  advance(state,now);sync();
  persist();
  function nearby(x,y){let best=null,d=100;for(const [id,site] of placed){if(!state.actors[id])continue;const gap=Math.hypot(site.targetX-x,site.targetY-y);if(gap<d){best={id,site,actor:state.actors[id],spec:actorSpecs(state).find(c=>c.id===id)};d=gap;}}return best;}
  return {state,placed,nearby,residents:(now)=>residents(state,now),saveStatus:()=>saveStatus,summary:()=>({...summary(state),placed:catalog.filter(s=>placed.has(s.id)).length}),action(action,id,good,now){if(!canSave())return "Zapis niedostępny lub nowszy w innej karcie. Odśwież stronę.";const result=playerAction(state,action,id,good,now);persist();return result;},update(t=Date.now()){if(!canSave())return false;const days=advance(state,t);const changed=sync();if(days||changed)persist();return changed;}};
 }
 return {catalog,categories,firms,prices,production,seed,restore,advance,daily,summary,install,actorSpecs,playerAction,retailPrice,stages,assortment,sellNames,residents,done,projectDays};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CityEconomy;
