/* Trenerki Drive — local story, shifts and exploration. Only the career ledger uses TR. */
var drivingShifts=(function(){
 "use strict";
 const chapters=[
  {title:"Puste pudełko",kind:"story",pay:105,
   intro:"Lena z Pieca 7 dostaje opłacone zamówienie. Jeden pusty karton, bez pizzy. Klient podpisał się numerem autobusu, który od miesiąca nie jeździ.",
   scenes:[
    ["retail","take","Lena · W podwójnym dnie coś grzechocze. Nie otwieraj po drodze.","Odbierz karton"],
    ["market","horn","Lena · Daj dwa krótkie sygnały na postoju. Ktoś podejdzie.","Dwa sygnały"],
    ["estate","walk","Iga · Jestem pod latarnią. Przynieś mi karton pieszo.","Przekaż karton"]],
   end:"W środku był kasownik. Ostatni bilet sprzedał o 23.17, trzy tygodnie po likwidacji linii. Iga ma dla ciebie zmianę za kierownicą."},
  {title:"Ostatni kurs",kind:"bus",pay:165,
   intro:"Iga · Dyspozytor twierdzi, że po zmroku autobusy wożą powietrze. Zastąp mnie dziś na trasie. Policz pasażerów i posłuchaj, co mówią.",
   chatter:["Iga · Zatrzymaj się po stronie wiaty. Otwórz drzwi.","Pielęgniarka · Bez tego kursu idę po dyżurze sześć kilometrów.","Pasażer · Widzisz mój bilet? Na wydruku jest inny numer wozu.","Mechanik · Ktoś założył drugi kasownik. Widziałem go w magazynie.","Iga · Wysadź wszystkich. Zostawiłam ci kluczyk pod fotelem."],
   end:"Kluczyk ma blaszkę z numerem 317. Za ten sam kurs dwie firmy pobierały zapłatę. Jedna z nich należy do brata Leny."},
  {title:"Druga zmiana",kind:"story",pay:150,
   intro:"Bartek · Drugi kasownik był w moim aucie. Zamontowałem go na polecenie szefa. Zanim mnie osądzisz, znajdź oryginał zlecenia.",
   scenes:[
    ["warehouse","walk","Bartek · Podejdź z kluczem do skrytki 317. Weź kopię faktury.","Otwórz skrytkę"],
    ["centre","listen","Iga · Stań. Potrzebuję pięciu sekund, żeby zgrać nagranie z radia.","Nagraj rozmowę"],
    ["mall","choice","Lena · Nagranie obciąża Bartka. Komu dajesz jedyną kopię?","Wybierz kontakt"]],
   options:["Lenie · sprawdź alibi Bartka","Idze · śledź pieniądze"],end:"Na taśmie słychać głos dyspozytora. „Dajcie spokój z tymi biletami. Jutro zniknie całe archiwum”."},
  {title:"Trzy adresy",kind:"pizza",pay:180,
   intro:"Lena · Trzy osoby z nocnej zmiany schowały kopie list przewozowych. Rozwieź im zamówienia. Kto odbierze pizzę osobiście, odda ci swój odcinek.",
   end:"Po złożeniu odcinków widać podpis dyspozytora i kod do szafki w zajezdni. Zapamiętaj godzinę z biletu. To cztery cyfry bez kropki."},
  {title:"Cztery cyfry",kind:"story",pay:220,
   intro:"Iga · Ktoś wyczyścił serwer. Mamy jedną szansę na odzyskanie papierowego rozkładu. Sprawdź, dokąd prowadzi twój trop.",
   scenes:[
    ["clinic","walk","Odbierz od świadka awaryjny klucz do biura.","Odbierz klucz"],
    ["warehouse","code","Otwórz szafkę. Wpisz godzinę z pierwszego biletu.","Wpisz kod"],
    ["market","listen","Zatrzymaj się w zasięgu nadajnika. Prześlij skan do radia.","Nadaj skan"]],
   end:"Na odwrocie rozkładu jest lista nazwisk. Gdy puścisz ją w eter, wszyscy usłyszą, kto zgłosił sprawę. Możesz jeszcze zmienić plan."},
  {title:"Linia widmo",kind:"story",pay:280,
   intro:"Lena · Dziennikarka czeka przy radiu. Pasażerowie zebrali się w centrum. Zdecyduj, kto pierwszy pozna prawdę i co stanie się z nocnym kursem.",
   scenes:[
    ["estate","walk","Bartek · Oddaję ci oryginał. Na tej kopii zakryłem nazwiska.","Weź dokumenty"],
    ["centre","choice","Iga · Radio czeka na sygnał. Albo jedziemy do ludzi. Ty wybierasz.","Zdecyduj o finale"],
    ["mall","walk","Dostarcz dokumenty osobiście.","Oddaj dokumenty"]],
   options:["Radio · ujawnij nagranie","Mieszkańcy · chroń świadków"]}
 ];
 // Each reply selects a version of the outing. Meeting spots adapt to the
 // current town. Only ids and decisions are persisted, never authored prose.
 const visit=(person,button,text,extra={})=>({person,button,text,sex:["Marek","Tomek","Olek","Leon","Julian","Stefan"].includes(person)?"male":"female",action:"walk",gift:"show",...extra});
 const pick=(prompt,options,correct,hint)=>({prompt,options,correct,hint});
 const neighbours=[
  {id:"bike",title:"Jeszcze jedno kółko",type:"Warsztat",pay:60,stamp:"Dzwonek z jaskółką",sender:"Pola",
   intro:"Właśnie nauczyłam się ruszać bez podpierania nogą. I wtedy rower powiedział „psss…”. Pomożesz mi go naprawić?",
   replies:["Naprawimy go razem. Ty prowadzisz!","Zawołam tatę na twój pierwszy przejazd."],
   routes:[["meet"],["meet"]],
   scenes:[visit("Pola","Napraw rower",["Dobra, ja mówię, co robić, a ty masz narzędzia. Potem zamiana!","Tata już idzie. Powiedziałam mu, że dzisiaj może puścić siodełko."],{activity:"bike"})],
   endings:["Teraz umiem dwie rzeczy. Jeździć i naprawiać. Jutro pokażę młodszemu bratu obie.","Tata biegł za mną aż do końca alejki. Dopiero tam zauważył, że od startu trzymał w ręku tylko moją czapkę."]},
  {id:"dog",title:"Kto zgubił Biszkopta?",type:"Tropy",pay:95,stamp:"Odcisk łapy",sender:"Iga",
   intro:"Po ostatnim kursie został mi jeden pasażer. Cztery łapy, zero biletu. Wiesz, jak znajdziemy jego rodzinę?",
   replies:["Sprawdzę zawieszkę na obroży.","Porozmawiam z ludźmi z autobusu."],
   routes:[["meet","home"],["meet","station"]],
   scenes:[visit("Iga","Sprawdź trop",["Na zawieszce widać łódkę i litery BIS. Są dwa zgłoszenia. Kto opisał tę samą zawieszkę?","Pasażerka pamięta psa. Miał jedno czarne ucho i wysiadł za nią, kiedy upuściła rękawiczkę."],{rounds:[
    [pick("Które zgłoszenie pasuje?",["Figa · okrągły medal","Biszkopt · srebrny żagiel"],1,"Poszukaj łódki. Żagiel to dobry trop.")],
    [pick("Kto opisał tego psa?",["Olek · czarne lewe ucho","Maja · oba uszy białe"],0,"Wróć do słów pasażerki. Tylko jedno ucho jest ciemne.")]
   ]}),
   visit("Olek","Połącz rodzinę",["Pokaż mi zdjęcie. To moja łódka! Wygrawerowałem ją na obroży. Zadzwonimy razem do Igi?","To on! A rękawiczka jest moja. Iga czeka z nim w bezpiecznym miejscu. Pokażesz mi drogę?" ])],
   endings:["Olek przyszedł z drugim żagielkiem, tym od breloka. Biszkopt poznał brzęk kluczy, zanim jeszcze otworzyłam drzwi.","Olek zdążył na postój. Biszkopt oddał mu rękawiczkę, wybrał miejsce przy oknie i tym razem wysiedli razem."]},
  {id:"cake",title:"Sto lat po cichu",type:"Cukiernia",pay:115,stamp:"Papierowa korona",sender:"Lena",
   intro:"Dziadek Stefan kończy 80 lat. Nie znosi, kiedy mu śpiewamy. Uwielbia za to tort i dobre żarty. Masz pomysł?",
   replies:["Zróbmy z niego króla podwórka.","Dajmy mu wolne od zmywania na rok."],
   routes:[["cafe","home"],["cafe","garden"]],
   scenes:[visit("Lena","Udekoruj tort",["Składam złotą koronę z papieru. Ty zajmij się tortem. Tylko uważaj na zakrętach!","Mam już podpisy całej rodziny pod umową o zmywaniu. Brakuje nam tylko tortu."],{activity:"cake",gift:"pickup"}),
    visit("Stefan","Wręcz niespodziankę",["Korona? Chwileczkę, założę do niej mój najlepszy dres.","Co to za dokument pod pudełkiem? Przyniosę okulary."],{gift:"deliver"})],
   endings:["Dziadek rozkroił tort i wydał pierwszy dekret. Od dziś kawałki z największą ilością kremu dostają kierowcy.","Dziadek doczytał drobny druk. Od jutra każdy z nas ma dyżur przy zlewie. A on już planuje następne urodziny."]},
  {id:"kitten",title:"Mruczek spod schodów",type:"Opieka",pay:65,stamp:"Pierwsze mruczenie",sender:"Maja",
   intro:"W domu tymczasowym jest nowy kotek. Na razie zna tylko spód schodów. Usiądziesz tu ze mną na chwilę?",
   replies:["Wezmę jego ulubiony kocyk.","Przyniosę wędkę z piórkiem."],
   routes:[["meet"],["meet"]],
   scenes:[visit("Maja","Zdobądź zaufanie","Widzę dwa oczy. Poczekajmy, aż sam zdecyduje się wyjść.",{rounds:[
     [pick("Koc pachnie jego domem. Gdzie go położymy?",["Na kolanach","Obok kryjówki"],1,"Na kolana jeszcze się nie odważy. Zacznij bliżej niego."),
      pick("Wyszedł i zwija się w kulkę.",["Posiedźmy cichutko","Zawołajmy wszystkich"],0,"Przy dużej grupie znowu się chowa. Potrzebuje ciszy.")],
     [pick("Jak zacząć zabawę?",["Poruszam piórkiem po podłodze","Macham wysoko nad głową"],0,"Kotek patrzy na podłogę. Niech piórko na chwilę stanie się myszką."),
      pick("Łapka złapała piórko!",["Zabieram od razu","Daję mu nacieszyć się zdobyczą"],1,"To jego pierwsze udane polowanie. Niech chwilę potrzyma zdobycz.")]
   ]})],
   endings:["Godzinę później zasnął mi na bucie. Nie ruszam się. Chyba dziś zostanę w jednym bucie.","Mamy mistrza polowania! Schowałam już zabawkę, a on pierwszy raz sam podszedł do mnie po głaskanie."]},
  {id:"music",title:"Próba na cztery ręce",type:"Pamięć",pay:70,stamp:"Pierwszy bilet",sender:"Tomek",
   intro:"Przed ludźmi gubię rytm. Zagram ci początek. Odpowiesz mi tym samym, zanim wyjdziemy na scenę?",
   replies:["Zagram z tobą w duecie.","Będę w pierwszym rzędzie i dam ci znak."],
   routes:[["stage"],["school"]],
   scenes:[visit("Tomek","Powtórz rytm",["Tobie oddaję drugą połowę. Obserwuj, co naciskam.","Przećwiczymy znaki. Jeśli utknę, pokaż mi kolejność."],{activity:"music"})],
   endings:["Kiedy weszła twoja część, przestały mi drżeć ręce. Na bis zagraliśmy już bez liczenia.","Przy trzecim dźwięku spojrzałem w pierwszy rząd. Twój znak wystarczył. Pierwszy raz dokończyłem utwór sam."]},
  {id:"library",title:"Książka na odwagę",type:"Wymiana",pay:85,stamp:"Zakładka z mapą",sender:"Ewa",
   intro:"W mojej biblioteczce ktoś zostawił list. „Jutro pierwszy dzień w nowej klasie. Macie coś dla mnie?” Co dołożymy do książki?",
   replies:["Zaproszenie do klubu odkrywców.","Pusty pasek komiksu do dorysowania."],
   routes:[["library","sports"],["library","school"]],
   scenes:[visit("Ewa","Wybierz książkę",["Leon uwielbia zagadki i zbiera mapy. Wybierz coś na pierwszą wyprawę.","Leon rysuje smoki. Marzy, żeby ktoś dopisał do jego rysunków zabawne rozmowy."],{gift:"pickup",rounds:[
    [pick("Co zapakujesz?",["Atlas ukrytych ścieżek","Sto przepisów na zupy"],0,"Zajrzyj do atlasu. W środku jest prawdziwa mapa skarbów.")],
    [pick("Co zapakujesz?",["Podstawy ogrodnictwa","Smok, który zgubił dymki"],1,"Szukaj historii z pustymi dymkami.")]
   ]}),visit("Leon","Przekaż książkę",["Mogę zaprosić na wyprawę kogoś z nowej klasy?","Zostawię jeden pusty dymek dla osoby, która usiądzie obok mnie."],{gift:"deliver"})],
   endings:["Leon wrócił z całą drużyną. Narysowali własną mapę. Pierwszy skarb schowali między półkami z atlasami.","Dostałam od Leona komiks podpisany przez dwie osoby. Smok ma teraz przyjaciela i naprawdę okropne dowcipy."]},
  {id:"flowers",title:"Za wszystkie poniedziałki",type:"Bukiet",pay:105,stamp:"Suszony kwiat",sender:"Pola",
   intro:"Pani Ela od lat otwiera świetlicę przed pierwszym autobusem, żebyśmy nie marzli. Dzisiaj to my poczekamy na nią.",
   replies:["Zbierzmy podpisy pod podziękowaniem.","Dodajmy zaproszenie na śniadanie."],
   routes:[["garden","school"],["garden","cafe"]],
   scenes:[visit("Pola","Ułóż bukiet",["Mamy już dwadzieścia trzy podpisy. Zostało miejsce na twój!","Stefan piecze bułki. Uszykuj kwiaty, a ja nakryję do stołu."],{activity:"flowers",gift:"pickup"}),
    visit("Ela","Podziękuj Eli",["Czy ja dobrze widzę? Podpisał się nawet mój pierwszy wychowanek!","Dla mnie? Nigdy jeszcze nie przyszłam do gotowego stołu."],{gift:"deliver"})],
   endings:["Ela rozpoznała każde imię. Kartkę oprawiła w ramkę i powiesiła zaraz przy drzwiach do świetlicy.","Ela pierwszy raz dopiła herbatę, zanim wystygła. Umówiliśmy się na takie śniadanie co miesiąc."]},
  {id:"picnic",title:"Miejsce na kocu",type:"Spokojna jazda",pay:100,stamp:"Przepis Stefana",sender:"Stefan",
   intro:"Zawsze gotowałem dla dwojga. Nadal robię o jedną porcję za dużo. Może znajdziemy kogoś do towarzystwa?",
   replies:["Zaproszę Igę po ostatnim kursie.","Zaproszę Juliana, nowego sąsiada."],
   routes:[["meet","station"],["meet","picnic"]],
   scenes:[visit("Stefan","Zabezpiecz koszyk","Mam koszyk i dwa słoiki z kompotem. Załaduj je tak, żeby nie stukały. Jedź łagodnie, a podzielimy się deserem.",{gift:"pickup",rounds:[
    [pick("Czym oddzielisz słoiki?",["Zwiniętym ręcznikiem","Łyżeczką"],0,"Coś miękkiego między słoikami zamortyzuje wstrząsy.")],
    [pick("Gdzie ustawisz koszyk?",["Na brzegu siedzenia","W stabilnym miejscu przy podłodze"],1,"Wybierz niskie miejsce, w którym koszyk się nie przesunie.")]
   ]}),
   [visit("Iga","Rozłóż koc","Czy ja czuję kompot z wiśni? Mój tata robił taki sam. Usiądź z nami!",{gift:"deliver"}),
    visit("Julian","Rozłóż koc","Mieszkam tu od tygodnia i znam tylko listonosza. Mogę jutro odwdzięczyć się naleśnikami?",{gift:"deliver"})]],
   endings:["Iga przyniosła zdjęcia swojego taty. Okazało się, że razem zdawaliśmy egzamin na autobus!","Julian przyniósł ciasto na naleśniki i wszystkie swoje patelnie. Na następny piknik szykuję już cztery porcje."]},
  {id:"star",title:"Niebo dla dwóch miast",type:"Gwiazdy",pay:80,stamp:"Mapa nocnego nieba",sender:"Olek",
   intro:"Moja siostra się przeprowadziła. Umówiliśmy się, że wieczorem spojrzymy na te same gwiazdy. Pomożesz mi zrobić mapę?",
   replies:["Narysujmy mapę na pocztówce.","Zróbmy dwa takie same rysunki."],
   routes:[["meet"],["meet"]],
   scenes:[visit("Olek","Połącz gwiazdy",["Zostawię miejsce na znaczek. Pokaż mi, jak połączyć punkty.","Kopiuję każdy twój ruch na drugiej kartce."],{activity:"star"})],
   endings:["W skrzynce była odpowiedź! Siostra dorysowała na mapie nasze dwa okna. Z nieba naprawdę jest do niej blisko.","Powieśliśmy rysunki nad łóżkami. Teraz nawet gdy pada, oboje widzimy ten sam kawałek nieba."]},
  {id:"festival",title:"Cała ulica przy stole",type:"Spotkanie",pay:135,stamp:"Klucz do świetlicy",sender:"Ela",
   intro:"Został nam jeden pusty stół na święcie ulicy. Od ciebie zależy, co się przy nim wydarzy. Kogo zapraszamy?",
   replies:["Tomek poprowadzi wspólne granie.","Ewa otworzy wymianę książek."],
   routes:[["stage","picnic"],["library","market"]],
   scenes:[
    [visit("Tomek","Zrób próbę","Nauczymy całą ulicę jednego rytmu. Ty pokażesz go pierwszej grupie.",{activity:"music"}),
     visit("Ewa","Przygotuj wymianę","Chcemy, żeby każdy mógł zabrać książkę, nawet jeśli dziś nic nie przyniósł.",{rounds:[[ ],[pick("Jaki napis powiesisz?",["Weź dziś, oddaj kiedy chcesz","Jedna za jedną"],0,"Zostaw miejsce dla kogoś, kto dopiero zakłada biblioteczkę.")]]})],
    visit("Ela","Otwórz spotkanie",["Dzieci siedzą po jednej stronie stołu, dorośli po drugiej. Dasz im wspólny znak?","Pierwsza czytelniczka szuka historii z obrazkami. Pomożesz jej zacząć?"],{rounds:[
     [pick("Kto zaczyna?",["Tomek gra, reszta powtarza","Każdy gra co innego"],0,"Niech jedna osoba pokaże rytm, który już znacie.")],
     [pick("Co otworzycie?",["Spis ulic","Ilustrowane baśnie"],1,"Szukamy obrazków, które można wspólnie oglądać.")]
    ]})],
   endings:["Zaczęliśmy od jednego stołu. Po kilku minutach nawet kierowcy czekający na zmianę wystukiwali ten sam rytm na kolanach.","Kiedy złożyliśmy stolik, ludzie nadal czytali sobie na głos. Od dziś w świetlicy zostaje stała półka wymiany."]}
 ];
 const favour=id=>neighbours.find(h=>h.id===id);
 function memories(c){return c.memories??={};}
 function postcard(c,id){
  const h=favour(id),m=memories(c)[id];if(!h||!m)return "";
  let note=h.endings[m.reply];
  if(id==="picnic")note+=m.smooth?" Kompot dojechał bez jednej rozlanej kropli. Dodatkowy deser jest twój!":" Trochę kompotu się wylało. Dobrze, że zabraliśmy serwetki!";
  if(id==="festival"){
   const friends=neighbours.filter(n=>n.id!=="festival"&&m.guests.includes(n.id));
   const names=[...new Set(friends.map(n=>n.sender))].filter(n=>n!==(m.reply?"Ewa":"Tomek"));
   if(names.length)note+=" Przy stole jest jeszcze ktoś z poprzednich spotkań. "+(names.length===1?names[0]+" macha":names.slice(0,-1).join(", ")+" i "+names.at(-1)+" machają")+" do ciebie.";
   if(m.guests.includes("dog"))note+=" Biszkopt pilnuje okruszków.";
  }
  return note;
 }
 function neighbourScene(j){
  const h=favour(j.theme),branch=v=>Array.isArray(v)?v[j.reply]:v,s=branch(h.scenes[j.step]);
  const rounds=s.rounds?.[j.reply],r=rounds?.[j.round];
  return {...s,text:branch(s.text),rounds,r};
 }
 const extras=[
  ["bag","Torba termiczna",90,"Pizza zachowuje temperaturę dwa razy dłużej."],
  ["scanner","Odbiornik radiowy",135,"Na piechotę wykrywa ukrytą gotówkę z 55 m zamiast 12 m."],
  ["pad","Amortyzowane siedzenia",225,"Pasażerowie lepiej znoszą nagłe hamowanie."] ];
 const pies=["Margherita","Capricciosa","Funghi","Salami","Wiejska","Cztery sery","Diavola","Wegetariańska"];
 const calls=["Kuba · Będę przy bramie.","Pani Ela · Proszę nie dzwonić. Mały śpi.","Zuza · Zamówiłam dla całej zmiany!","Leon · Mieszkam tu od wczoraj. Też szukałem numeru.","Adam · Tylko ostrożnie z sosem.","Anka · Dziś odbieram na dworze."];
 // Regular shifts have a different cast on the next run. The same seed
 // drives the schedule and conversation when restoring a saved game.
 const rides=[
  ["Autobus wspomnień","Iga · To ostatnia zmiana Stefana przed emeryturą. Zachowajmy niespodziankę do pętli.",
   "Ela · Pamiętam, jak woził nas na basen. Podpiszesz kartkę na postoju?",
   "Ewa · Mam jego zdjęcie z pierwszego kursu. Ależ miał wąsy!",
   "Tomek · Na pętli czeka cała załoga. Dam im znać, że jedziemy.",
   "Stefan · Dlaczego wszyscy mają takie same wąsy jak ja?",
   "Stefan śmiał się tak, że odpadły mu doklejone wąsy. Cała załoga podpisała się pod wspólnym zdjęciem."],
  ["Zguba na siedzeniu","Pola · Pod siedzeniem jest zeszyt. Na okładce smok w okularach.",
   "Ewa · Znam tego smoka! Leon rysował go w bibliotece.",
   "Ela · Leon szuka zeszytu od rana. Poproszę, żeby zaczekał na końcu trasy.",
   "Iga · Włóż do środka ten bilet. Może przyda się jako zakładka.",
   "Leon · Mój smok! Narysuję mu teraz autobus.",
   "Leon oddał do biblioteki nową historyjkę. Smok z okładki prowadzi autobus, a w kieszeni ma prawdziwy bilet."],
  ["Wyjazd na finał","Iga · Wieziemy kibiców szkolnej drużyny. Zaczynają od nauki okrzyku.",
   "Julian · Mam dwie flagi, ale brakuje mi kogoś do drugiej.",
   "Maja · Potrzymam flagę. Jak się nazywa nasza drużyna?",
   "Tomek · Jaskółki! Spróbujmy razem. Raz, dwa…",
   "Pola · Trener już macha. Rozpoznaliśmy go po szaliku.",
   "Jaskółki zremisowały po dogrywce. Kibice obu drużyn wrócili do domu, skandując ten sam okrzyk."]
 ];
 const orders=[
  ["Kolacja po próbie","Lena · Trzy miejsca prób, jeden zespół. Pod każdym wieczkiem jest część plakatu.",
   "Tomek · Mam już datę koncertu. Ciekawe, gdzie zagramy.",
   "Pola · Na moim jest adres świetlicy. Brakuje tylko nazwy.",
   "Ela · „Trzy kawałki”! Przecież to idealna nazwa dla tej trójki.",
   "Plakat wisi w oknie świetlicy. Na odwrocie masz od całej trójki zaproszenie na próbę."],
  ["Pierwsza kolacja w mieście","Lena · Nowi mieszkańcy poznają dziś sąsiadów. Każdy zaprasza kogoś na pizzę.",
   "Julian · Ja zaprosiłem listonosza. Prawie codziennie u mnie bywa.",
   "Leon · U nas jest cała klatka. Dobrze, że kroimy na osiem.",
   "Maja · A ja zaprosiłam Lenę. Przecież też musi kiedyś zjeść.",
   "Po raz pierwszy od otwarcia Pieca 7 ktoś przyniósł Lenie ciepłą kolację. Zapisała wszystkie imiona na pudełku."],
  ["Nocna zmiana","Lena · Dzisiaj funduję kolację ludziom, którzy pracują, kiedy miasto śpi.",
   "Iga · Ciepła kolacja po kursie? Pierwszy raz w tym tygodniu!",
   "Olek · Zostawię połowę dla drugiego opiekuna zwierząt.",
   "Ewa · Książki po przeprowadzce już na półkach. Teraz pora na przerwę.",
   "Rano przed piecem czekała torba z bułkami i liścik od nocnej zmiany. „Dzisiaj my stawiamy śniadanie”."]
 ];
 const shiftTale=(kind,seed)=>{const all=kind==="bus"?rides:orders;return all[seed%all.length];};
 const bounded=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
 const clamp=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(n,max)):0;
 const meter=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const failed=reason=>({ok:false,reason});
 const live=g=>g.career?.active?.role==="shift"?g.career.active:null;
 function city(g){return g.career.city??={chapter:0,ally:-1,ending:-1,found:[],gear:[],bus:0,pizza:0,riders:0,hot:0};}
 function ending(c){
  return (c.ending===0?"Radio nadało taśmę. Po kontroli miasto przywróciło nocną linię. Za mikrofonem po raz pierwszy usiadła Iga.":"Na spotkaniu pasażerowie rozpoznali fałszywe kursy. Nazwiska świadków zostały w sejfie. Nocną linię przejęła spółdzielnia kierowców.")+
   (c.ally===0?" Dzięki alibi Bartek wrócił do warsztatu. W piątki dowozi pizzę siostrze.":" Iga odzyskała pieniądze z podwójnych biletów. Przez rok nocny kurs będzie bezpłatny.");
 }
 function record(g,id,title,amount,type="job",distance=0){
  const s=g.career;
  if(s.history.some(h=>h.id===id))return null;
  const actual=Math.min(amount,10000000-s.balance);
  const row={id,title,amount:actual,type,at:g.worldT||0,distance:Math.round(distance)};
  s.balance+=actual;s.history.push(row);if(s.history.length>48)s.history.shift();return row;
 }
 function buy(g,key){
  const c=city(g),item=extras.find(([id])=>id===key);
  if(!item||c.gear.includes(key))return failed("Ten dodatek już masz.");
  if(g.career.balance<item[2])return failed("Brakuje "+(item[2]-g.career.balance)+" TR.");
  if(!record(g,"gear:"+key,item[1],-item[2],"gear"))return failed("Zakup jest już w portfelu.");
  c.gear.push(key);return {ok:true,message:item[1]+" · kupiono"};
 }
  function exchange(j,i){
   let on=0,total=0,boarding=0,alighting=0;
   for(let k=0;k<=i;k++){
    alighting=k===j.stops.length-1?on:k===0?0:Math.min(on,1+(j.seed+k)%3);
    boarding=k===j.stops.length-1?0:2+(j.seed*3+k*7)%4;
    on+=boarding-alighting;total+=boarding;
   }
   return {boarding,alighting,on,total,duration:2.2+.5*Math.max(boarding,alighting)};
  }
 function attach(E,C,D,V){
  const point=t=>V.point(E,t);
  const blocked=g=>g.done||g.pursuit||g.practiceExam||g.practicalExamActive||g.roadQuiz||g.fuelQuiz||g.wordQuiz||g.mission?.phase==="quiz"||E.policeHold(g)||E.accidentActive(g);
  const cacheList=()=>D.caches(E);
  function nearby(g,radius){
   const p=g.playerAvatar?.outside?g.playerAvatar:g,found=g.career?.city?.found;
   return cacheList().filter(t=>Math.abs(t.x-p.x)<radius&&meter(p,t)<=radius&&!found?.includes(t.id));
  }
  function search(g){
   if(blocked(g)||!g.playerAvatar?.outside)return null;
   const c=city(g),p=g.playerAvatar,t=nearby(g,c.gear.includes("scanner")?55:12).sort((a,b)=>meter(a,p)-meter(b,p))[0];
   if(!t)return null;
   const d=meter(t,p);
   if(d>1.95||E.propertySegmentClear?.(p,t,null,.14,false)===false)return {t,d};
   const n=c.found.length+1,bonus=n===cacheList().length?500:n%5===0?80:0;
   const row=record(g,"stash:"+t.id,"Skrytka · "+t.label,25+((t.id*37+13)%91)+bonus,"stash");
   c.found.push(t.id);
   if(!row)return null;
   return {t,d,changed:true,message:"Skrytka "+n+"/"+cacheList().length+" · +"+row.amount+" TR"+(bonus?" · premia za kolekcję!":"")};
  }
  function recommended(g,kind){
   const v=E.vehicle(g.index),ok=i=>g.freeDrive||g.kidsMode||E.hasDrivingLicence(g,E.vehicle(i).cat);
   if(kind==="bus"){
    if(v.type==="bus"&&!v.trailer)return g.index;
    const buses=E.R.vehicles.map((q,i)=>[q,i]).filter(([q,i])=>q.type==="bus"&&!q.trailer&&E.ownsVehicle(g,i)&&ok(i));
    return (buses.find(([q])=>q.cat==="D")||buses[0])?.[1]??-1;
   }
   if(!v.trailer&&["motorcycle","motorcar","quad","moped"].includes(v.type))return g.index;
   return ok(E.defaultVehicle)?E.defaultVehicle:-1;
  }
  function permits(g,index,kind){
   return g.freeDrive||g.kidsMode||kind==="help"&&index===E.defaultVehicle||E.hasDrivingLicence(g,E.vehicle(index).cat);
  }
  function profile(g,mode,reply=0){
   if(typeof mode==="string"&&mode.startsWith("help:")){
    const h=favour(mode.slice(5));if(!h||!bounded(reply,1))return null;
    const prior=memories(city(g))[h.id],prefs=h.routes[reply];
    return {kind:"help",theme:h.id,reply,round:0,title:h.title,pay:h.pay,chapter:-1,prefs,count:prefs.length,
     seed:neighbours.indexOf(h)*7+reply+(prior?.runs||0)*5};
   }
   const c=city(g),chapter=mode==="story"?c.chapter:-1,ep=chapters[chapter],kind=ep?.kind||mode;
   if(!ep&&!["pizza","bus"].includes(mode))return null;
   const seed=(c[kind]||0)+Math.max(0,chapter)*3;
   const prefs=ep?.scenes?.map(x=>x[0]);
   if(chapter===4&&c.ally===0)prefs[0]="retail";
   return {chapter,kind,seed,prefs,count:prefs?.length||(kind==="pizza"?4:5),
    title:ep?.title||shiftTale(kind,seed)[0],pay:ep?.pay||(kind==="bus"?125:95)};
  }
  const sample=g=>({x:g.x,y:g.y,v:g.v,dist:g.dist,t:g.worldT});
  function start(g,mode,reply){
   const s=C.state(g),spec=profile(g,mode,reply);
   if(!spec||s.active)return failed("Najpierw zakończ bieżące zlecenie.");
   if(blocked(g)||g.streetCar||g.playerAvatar?.outside&&spec.kind!=="help"||Math.abs(g.v)>.05)return failed("Zatrzymaj się w swoim pojeździe i dokończ bieżącą czynność.");
   const index=spec.kind==="help"?g.index:recommended(g,spec.kind);
   if(index<0||!permits(g,index,spec.kind))return failed("Wybierz swobodną jazdę lub zdobądź prawo jazdy gry dla odpowiedniej kategorii.");
   const stops=spec.kind==="help"?D.neighbourhood(E,g,spec.prefs,spec.seed):D.plan(E,{...g,index},spec.kind,spec.seed,spec.count,spec.prefs);
   if(stops?.length!==spec.count||!stops.every(t=>D.valid(E,t,index)))return failed(spec.kind==="help"?"W pobliżu brakuje bezpiecznego miejsca na spotkanie. Wróć na ulicę w mieście lub we wsi i wybierz historię ponownie.":"GPS nie znalazł pełnej trasy. Podjedź do centrum miejscowości i spróbuj ponownie.");
   if(g.index!==index){
    C.captureVehicle(E,g);
    if(!E.switchVehicle(g,index))return failed("Za mało miejsca na zmianę pojazdu. Zatrzymaj się na wolnym odcinku drogi.");
    C.restoreVehicle(E,g);
   }
   E.pauseMission(g);
   const j=s.active={...spec,role:"shift",index,vehicleId:C.vehicleId(E,g),instance:"work:"+(++s.sequence),
    stops,step:0,choice:-1,dist:0,leg:0,heat:100,comfort:100,tips:0,hot:0,elapsed:0,dwell:0,open:false,horns:0,
    last:sample(g),startDamage:g.damage?.severity||0};
   return {ok:true,target:stops[0],message:spec.kind==="help"?scene(g,j).person+" · "+stops[0].label:j.title+" · "+stops[0].label};
  }
  function scene(g,j){
   const i=j.step,t=j.stops[i],ep=chapters[j.chapter];
   if(j.kind==="help")return neighbourScene(j);
   if(j.kind==="bus"){
    const x=exchange(j,i);
    return {...x,action:"doors",button:"Otwórz drzwi",text:ep?.chatter[i]||rides[j.seed%rides.length][i+1]};
   }
   if(j.kind==="pizza"){
    const line=orders[j.seed%orders.length][i+1];
    if(!i)return {action:"take",button:"Odbierz 3 pizze",text:ep?"Lena · Odbierz zamówienia dla trzech świadków.":line};
    const name=pies[(j.seed+t.road+i)%pies.length];
    const call=ep?calls[(j.seed+i-1)%calls.length]:line;
    return {action:"walk",button:"Wręcz · "+name,text:call+" · "+name,person:call.split(" · ")[0]};
   }
   const [,action,text,button]=ep.scenes[i];
   if(j.chapter===4&&!i)return {action,text:city(g).ally===0?"Lena · Kasjer pamięta Bartka. Przyjdź po klucz i paragon z godziną.":"Iga · Pielęgniarka rozpoznała dyspozytora. Odbierz od niej klucz.",button};
   if(j.chapter===5&&i===2)return {action,button,text:j.choice===0?"Radio · Przekaż nagranie reporterce.":"Rada osiedla · Przekaż kopię bez nazwisk."};
   return {action,text,button};
  }
  function visual(g){
   const j=live(g);if(!j)return null;
   const target=j.stops[j.step],s=scene(g,j);
   return {kind:j.kind,target,action:s.action,chapter:j.chapter,step:j.step,pickup:j.step===0,boarding:s.boarding||0,alighting:s.alighting||0,
    theme:j.theme,person:s.person,sex:s.sex,seed:j.seed,final:j.step===j.stops.length-1,gift:s.gift,
    progress:j.open?Math.min(1,j.dwell/(s.duration||5)):0,line:target.line||"17",id:j.instance+"-"+j.step};
  }
  function inspect(g){
   const j=live(g);if(!j)return null;
   const t=j.stops[j.step],s=scene(g,j),p=g.playerAvatar?.outside?g.playerAvatar:null;
   const d=meter(g,t),bus=j.kind==="bus",stationary=Math.abs(g.v)<=.05;
   const stopRadius=bus?12:s.action==="walk"?23:11,close=d<=stopRadius;
   const loc=close?E.locate(g.x,g.y,g.a):null;
   const at=close&&(!bus||loc?.r.id===t.road&&(!t.dir||loc.dir===t.dir));
   const mark=s.action==="walk"&&at?point(t):null,walk=mark&&p?meter(mark,p):Infinity;
   const eligible=j.index===g.index&&!g.streetCar&&!blocked(g)&&permits(g,g.index,j.kind);
   const progress=j.step===0||j.leg>=Math.min(35,Math.max(0,(j.span||0)-stopRadius-10)*.6);
   const ready=eligible&&at&&stationary&&progress&&(s.action==="walk"?walk<=2.65:!p);
   return {j,t,s,p,d,at,walk,mark,ready,eligible,stationary,progress};
  }
  function finish(g,j){
   const c=city(g),bus=j.kind==="bus",pizza=j.kind==="pizza",story=j.chapter>=0;
   const total=bus?exchange(j,j.step).total:0;
   const bonus=j.kind==="help"?(j.theme==="picnic"&&j.comfort>=80?40:0):bus?total*3+Math.round(j.comfort*.55):pizza?j.tips:Math.max(0,Math.round(j.comfort*.3));
   const row=record(g,j.instance,j.title,j.pay+bonus,"job",j.dist);
   g.career.active=null;
   if(!row)return failed("Już rozliczono.");
   if(j.kind==="help"){
    const album=memories(c),prior=album[j.theme];
    const guests=j.theme==="festival"?neighbours.filter(n=>n.id!=="festival"&&album[n.id]).map(n=>n.id):[];
    album[j.theme]={reply:j.reply,runs:Math.min(1e6,(prior?.runs||0)+1),smooth:j.comfort>=80,guests};
    return {ok:true,changed:true,finished:true,receipt:row,bonus,message:"+"+row.amount+" TR · "+j.title,
     note:postcard(c,j.theme),theme:j.theme,first:!prior};
   }
   if(bus){c.bus++;c.riders+=total;}
   if(pizza){c.pizza++;c.hot+=j.hot;}
   if(story){
    if(j.chapter===2)c.ally=j.choice;
    if(j.chapter===5)c.ending=j.choice;
    c.chapter++;
   }
   const note=story?chapters[j.chapter].end||ending(c):shiftTale(j.kind,j.seed).at(-1)+(bus?" Przewiezione osoby · "+total+". Komfort jazdy "+Math.round(j.comfort)+"%.":" Napiwki za temperaturę i stan zamówień wyniosły "+j.tips+" TR.");
   return {ok:true,changed:true,finished:true,receipt:row,bonus,message:"+"+row.amount+" TR · "+j.title,note};
  }
  function advance(g,j){
   const prev=j.stops[j.step];
   if(j.kind==="pizza"&&j.step){
    j.tips+=Math.round(j.heat*.25*j.comfort/100);if(j.heat>=65)j.hot++;
   }
   if(j.step===j.stops.length-1)return finish(g,j);
   const target=j.stops[++j.step];
   if(j.kind==="help")j.round=0;
   j.span=meter(prev,target);j.leg=0;j.dwell=0;j.open=false;j.last=sample(g);j.horns=0;
   const next=scene(g,j);
   return {ok:true,changed:true,target,message:j.kind==="help"?"Wróć do pojazdu · "+next.person+" czeka · "+target.label:next.text};
  }
  function act(g,cmd="interact",arg){
   const x=inspect(g);if(!x?.ready)return failed("Zatrzymaj się przy celu i sprawdź wskazówkę na GPS.");
   const {j,s}=x;
   if(j.open)return failed("Poczekaj chwilę.");
   if(j.kind==="help"){
    if(s.r){
     if(cmd!=="reply"||!bounded(arg,s.r.options.length-1)||arg!==s.r.correct)return failed(s.r.hint);
     if(j.round+1<s.rounds.length){j.round++;return {ok:true,changed:true,continue:true};}
    }else if(s.activity){
     if(cmd!=="activity"||arg!==s.activity)return failed("Dokończ zadanie razem z sąsiadem.");
    }else if(cmd!=="interact")return failed("Porozmawiaj z mieszkańcem.");
    return advance(g,j);
   }
   if(s.action==="horn"){
    if(cmd!=="horn")return failed("Użyj klaksonu dwa razy.");
    if(!j.horns++){return {ok:true,changed:true,message:"Jeszcze jeden sygnał."};}
   }else if(s.action==="choice"){
    if(cmd!=="choice"||![0,1].includes(arg))return failed("Wybierz dalszą drogę.");
    if(j.chapter===5){
     const dest=D.plan(E,g,"story",j.seed+arg,1,[arg?"estate":"mall"])?.[0];
     if(!dest||!D.valid(E,dest,g.index)||meter(dest,g)<35)return failed("Brak dojazdu. Podjedź kilka metrów i ponów wybór.");
     j.stops[2]=dest;
    }
    j.choice=arg;
   }else if(s.action==="code"){
    if(cmd!=="code"||arg!=="2317")return failed("Zamek nie puścił. Na bilecie była godzina 23.17.");
   }else if(cmd!=="interact")return failed("Niewłaściwa czynność.");
   if(["doors","listen"].includes(s.action)){
    j.open=true;j.dwell=0;g.handbrake=true;
    return {ok:true,changed:true,message:s.action==="doors"?"Drzwi otwarte · poczekaj na pasażerów.":"Trwa transmisja · zostań na miejscu."};
   }
   return advance(g,j);
  }
  function tick(g,dt,frozen){
   const j=live(g);if(!j||!Number.isFinite(dt)||dt<=0||dt>.25)return;
   const last=j.last;j.last=sample(g);
   if(frozen||blocked(g)||g.streetCar||g.index!==j.index||!permits(g,g.index,j.kind))return;
   if(!last||g.worldT<=last.t||g.worldT-last.t>dt+.06)return;
   const dx=meter(last,g),odo=g.dist-last.dist;
   if(!g.playerAvatar?.outside&&dx<=Math.max(2,Math.abs(g.v)*dt*2+1)&&odo>=0&&odo<Math.max(3,dx+1)){
    j.leg+=Math.min(dx,odo);j.dist+=Math.min(dx,odo);
    const decel=Math.max(0,(Math.abs(last.v)-Math.abs(g.v))/dt-5.5);
    if(Math.abs(last.v)>2&&decel>0)j.comfort=Math.max(0,j.comfort-Math.min(8,decel*dt*2)*(city(g).gear.includes("pad")&&j.kind==="bus"?.5:1));
   }
   const damage=g.damage?.severity||0;
   if(damage>j.startDamage){j.comfort=Math.max(0,j.comfort-(damage-j.startDamage)*130);j.startDamage=damage;}
   j.elapsed+=dt;
   if(j.kind==="pizza"&&j.step>0)j.heat=Math.max(0,j.heat-dt*(city(g).gear.includes("bag")?.095:.19));
   if(!j.open)return;
   const x=inspect(g);
   if(!x.ready){j.dwell=0;j.open=false;return {changed:true,message:"Postój przerwany. Powtórz czynność."};}
   j.dwell+=dt;if(j.dwell+1e-6>=(x.s.duration||5))return advance(g,j);
  }
  function restore(g,s,raw){
   const c=city(g),a=raw.city||{};
   for(const key of ["bus","pizza","riders","hot"])if(bounded(a[key],1e7))c[key]=a[key];
   if(bounded(a.chapter,chapters.length))c.chapter=a.chapter;
   if(c.chapter>=3&&bounded(a.ally,1))c.ally=a.ally;
   if(c.chapter===chapters.length&&bounded(a.ending,1))c.ending=a.ending;
   if(Array.isArray(a.found))c.found=cacheList().filter(t=>a.found.includes(t.id)).map(t=>t.id);
   if(Array.isArray(a.gear))c.gear=extras.map(x=>x[0]).filter(k=>a.gear.includes(k));
   if(a.memories&&typeof a.memories==="object"){
    for(const {id} of neighbours){
     const m=a.memories[id];if(!m||!bounded(m.reply,1)||!bounded(m.runs,1e6)||m.runs===0)continue;
     memories(c)[id]={reply:m.reply,runs:m.runs,smooth:m.smooth===true,
      guests:id==="festival"&&Array.isArray(m.guests)?neighbours.filter(h=>h.id!==id&&memories(c)[h.id]&&m.guests.includes(h.id)).map(h=>h.id):[]};
    }
   }
   const j=raw.active;
   if(!j||j.role!=="shift"||j.instance!=="work:"+s.sequence||s.history.some(h=>h.id===j.instance))return;
   const help=j.kind==="help";
   if(help&&(!favour(j.theme)||!bounded(j.reply,1)))return;
   const spec=profile(g,help?"help:"+j.theme:j.chapter===-1?j.kind:"story",j.reply);
   if(!spec||j.chapter!==spec.chapter||j.kind!==spec.kind||!bounded(j.index,E.R.vehicles.length-1)||
      !E.ownsVehicle(g,j.index)||C.vehicleId(E,j)!==j.vehicleId||!Array.isArray(j.stops)||j.stops.length!==spec.count||
      !bounded(j.step,spec.count-1)||!j.stops.every((t,i)=>t&&E.roads[t.road]&&D.valid(E,t,j.index)&&
      (help?!t.food&&!t.depot&&t.kind!=="bus":j.kind==="bus"?t.kind==="bus":j.kind==="pizza"?(i===0?t.food===true:t.kind==="home"):!t.food&&t.kind!=="home"&&t.kind!=="bus")))return;
   if(help){
    if(!bounded(j.round,(neighbourScene({...spec,step:j.step}).rounds?.length||1)-1))return;
    spec.round=j.round;
   }
   const choice=j.chapter===5&&j.step===2?j.choice:-1;
   if(choice!==-1&&!bounded(choice,1)||j.chapter===5&&j.step===2&&choice===-1)return;
   const stops=j.stops.map(t=>Object.fromEntries(Object.entries(t).filter(([k])=>["x","y","u","road","side","kind","dir","site","label","busId","line","homeId","food","depot","meters"].includes(k))));
   s.active={...spec,role:"shift",stops,choice,index:j.index,vehicleId:j.vehicleId,instance:j.instance,step:j.step,
    span:j.step?meter(stops[j.step-1],stops[j.step]):0,leg:clamp(j.leg,1e7),dist:clamp(j.dist,1e7),
    heat:clamp(j.heat,100),comfort:clamp(j.comfort,100),hot:Math.floor(clamp(j.hot,3)),tips:Math.floor(clamp(j.tips,75)),
    elapsed:clamp(j.elapsed,1e7),open:false,horns:0,dwell:0,last:sample(g),startDamage:clamp(j.startDamage,1)};
   E.pauseMission(g);
  }
  return {restore,inspect,scene,visual,start,act,tick,search,nearby,profile,cacheList,recommended,permits};
 }
 return {attach,chapters,city,ending,live,extras,buy,exchange,neighbours,favour,postcard,memories};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=drivingShifts;
