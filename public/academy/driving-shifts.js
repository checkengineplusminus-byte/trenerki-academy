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
 // The junior and 16+ collections share the simulation, never a storyline.
 // Keep the neighbourhood party last so its guest list includes every earlier visit.
 const task=(person,button,text,prop,extra={})=>({...visit(person,button,text),prop,sex:["Marek","Tomek","Olek","Leon","Julian","Stefan","Konrad","Rafał","Jan","Adam","Karol","Dawid","Bruno","Piotr","Filip"].includes(person)?"male":"female",...extra});
 const puzzle=(question,a,b,answer,hint)=>pick(question,[a,b],answer,hint);
 const test=(...rows)=>({rounds:[rows,rows]});
 const collect=(activity,extra={})=>({gift:"pickup",activity,...extra});
 const give={gift:"deliver"};
 neighbours.splice(neighbours.length-1,0,
  {id:"lantern",art:"star",title:"Światło w oknie",sender:"Hania",type:"Wzory",pay:65,stamp:"Lampion z bibuły",
   intro:"Babcia patrzy wieczorem na nasze podwórko. Ułożymy dla niej na oknie tajny znak z papierowych gwiazdek?",
   replies:["Zróbmy z gwiazd mały domek.","Ułóżmy drogę na księżyc."],routes:[["meet"],["meet"]],
   scenes:[task("Hania","Ułóż znak",["Będę trzymać papier. Pokaż mi dach i ściany.","Zostawię na niebie ślad dla naszego statku."],"star",{activity:"star"})],
   endings:["Babcia od razu zgadła, gdzie jest nasz dom. W jej oknie też pojawiła się gwiazdka.","Babcia odpowiedziała papierową rakietą. Jutro zrobimy całą flotę!"]},
  {id:"seeds",art:"flowers",title:"Ogródek w kubku",sender:"Lila",type:"Przyroda",pay:80,stamp:"Listek fasoli",
   intro:"W naszym kąciku przyrody stoją puste kubki. Zasiejmy coś i pokażmy małym dzieciom, jak rośnie roślina.",
   replies:["Sprawdźmy, co lubi fasolka.","Zrobimy zieloną grzywę z rzeżuchy."],routes:[["meet","school"],["meet","garden"]],
   scenes:[task("Lila","Przygotuj kubek",["Fasolkę kładziemy na wilgotnej wacie.","Na kubeczku jest wesoła buzia. Tylko czupryny brakuje!"],"flowers",{...test(puzzle("Czego potrzebuje nasionko?","Odrobiny wody","Suchego piasku bez wody",0,"Woda pomaga mu zacząć rosnąć.")),gift:"pickup"}),
    task("Ola","Znajdź miejsce","Mamy już pierwsze zielone listki. Gdzie ustawimy kubek?","flowers",{...give,...test(puzzle("Wybierz miejsce dla listków.","W zamkniętej szafce","W jasnym miejscu przy oknie",1,"Zielonym listkom potrzebne jest światło."))})],
   endings:["Mija tydzień. Nasza fasolka jest już wyższa niż kubeczek! Na miarce dopisaliśmy twoje imię.","Po kilku dniach nasza buzia dostała zieloną fryzurę. Dzieci nazwały ją Jeżyk."]},
  {id:"rhyme",art:"music",title:"Echo z podwórka",sender:"Bruno",type:"Zabawa",pay:70,stamp:"Karta dyrygenta",
   intro:"Ćwiczę zabawę na przerwę. Jedna osoba pokazuje rytm, reszta go powtarza. Zrobisz ze mną próbę?",
   replies:["Wymyślmy kroki robota.","Niech to będzie taniec słoni."],routes:[["sports"],["park"]],
   scenes:[task("Bruno","Pokaż rytm",["Robot najpierw nasłuchuje, a potem naśladuje.","Słonie potrafią tupać, ale umieją też klaskać uszami!"],"music",{activity:"music"})],
   endings:["Wyszła nam cała fabryka tańczących robotów. Pani Ela chciała być kierowniczką zmiany!","Wszystkie słonie ruszyły w jednej linii. Najmniejszy został przewodnikiem stada."]},
  {id:"kites",art:"library",title:"Latawiec ma wiadomość",sender:"Leon",type:"Zagadka",pay:80,stamp:"Wstążka z ogona",
   intro:"Po pokazie znalazłem w trawie kartkę z rysunkiem latawca. Do kogo należy? Pani od plastyki pomoże nam szukać.",
   replies:["Sprawdźmy kolor kokard.","Policzmy wzorki na ogonie."],routes:[["meet","school"],["meet","park"]],
   scenes:[task("Leon","Zbadaj rysunek",["Dwie kokardy są w kolorze słońca.","Na ogonie widać kółko, gwiazdkę i serduszko."],"library",{gift:"pickup",rounds:[
    [puzzle("Jakich kokard szukamy?","Żółtych","Niebieskich",0,"Takiego koloru jak cytryna.")],
    [puzzle("Ile znaków było razem?","Dwa","Trzy",1,"Policz po kolei kółko, gwiazdkę i serce.")]
   ]}),task("Ewa","Oddaj rysunek",["Już wiem. To praca Hani z żółtymi kokardami!","Tylko Bruno narysował trzy różne znaczki."],"library",give)],
   endings:["Hania odzyskała obrazek. Nowy latawiec będzie miał jeszcze jedną kokardkę dla ciebie.","Bruno dodał do rysunku czwarty znak. To mały samochód na pamiątkę naszej wyprawy."]}
 );
 const adults=[
  {id:"return",art:"key",title:"Klucze po zamknięciu",sender:"Nina",type:"Biuro rzeczy znalezionych",pay:115,stamp:"Brelok nr 47",
   intro:"Zamykam biuro. Zgubę z numerem 47 zgłaszają dwie osoby. Jedna ma dziś nocny dyżur. Pomożesz oddać klucze właściwej osobie?",
   replies:["Porównam opisy przedmiotów.","Sprawdzę pokwitowanie z szatni."],routes:[["meet","home"],["meet","station"]],
   scenes:[task("Nina","Porównaj zgłoszenia",["Zguba ma wyszczerbiony brzeg i dwie zielone kropki. Tylko właściciel zna ten szczegół.","Na kopercie jest numer 047, seria C. Sprawdź także literę serii."],"key",{gift:"pickup",rounds:[
    [puzzle("Wybierz opis zgodny z wpisem.","Piotr · dwa zielone punkty i ubytek","Ala · jedna zielona kreska",0,"Zgadzają się dwa punkty i uszkodzenie.")],
    [puzzle("Który kwit pasuje?","Piotr · 047 B","Ala · 047 C",1,"Numer to za mało. Porównaj też serię.")]
   ]}),
   [task("Piotr","Wydaj za pokwitowaniem","Mam dokument i drugą połowę breloka. Pokwituję odbiór na miejscu.","key",give),task("Ala","Potwierdź odbiór","Tu jest oryginał kwitu. Dobrze, że ktoś spojrzał też na literę.","key",give)]],
   endings:["Piotr zdążył na nocną zmianę. Drugi komplet znalazł się w kieszeni płaszcza Ali.","Ala otworzyła rano świetlicę zgodnie z planem. Piotr odebrał swój komplet z drugiej szatni."]},
  {id:"outage",art:"tools",title:"Miasto po zmierzchu",sender:"Konrad",type:"Pracownia makiet",pay:110,stamp:"Miniaturowy neon",
   intro:"Na naszej makiecie nie świeci połowa ulic. Za chwilę przyjdą zwiedzający. Ułożysz trasę dla światła?",
   replies:["Spróbuję uruchomić pokaz nocny.","Przeróbmy awarię na zadanie dla gości."],routes:[["meet"],["meet"]],
   scenes:[task("Konrad","Ustaw model",["W tej układance wystarczy obrócić elementy makiety. Mamy tylko jedną trasę do neonu.","Sprawdzimy rozwiązanie, a potem damy szansę zwiedzającym."],"tools",{activity:"power"})],
   endings:["Kiedy zgasło główne światło, w miniaturowym mieście zapaliły się okna. Ktoś na widowni rozpoznał nawet swój blok.","Do naszego stanowiska ustawiła się kolejka. Od dziś zwiedzający sami włączają nocny pokaz."]},
  {id:"sorting",art:"parcel",title:"Dwie ulice Lipowe",sender:"Rafał",type:"Sortownia",pay:155,stamp:"Pierwszy list przewozowy",
   intro:"Kurierzy zamienili etykiety dwóch worków. W obu rejonach jest Lipowa. Jedna przesyłka musi trafić na próbę generalną.",
   replies:["Zajmę się częścią do projektora.","Wezmę paczkę z kostiumami."],routes:[["workshop","stage"],["market","school"]],
   scenes:[task("Rafał","Rozdziel paczki","Liczy się numer rejonu na naklejce. Posortuj trzy paczki. Pozostałe dwie zabiorą kierowcy z drugiej zmiany.","parcel",collect("sort")),
    [task("Aneta","Przekaż obiektyw","Zabezpieczenia są całe. Po próbie prześlę ci pierwsze zdjęcie.","parcel",give),task("Jan","Oddaj kostiumy","Zgadza się liczba strojów. Aktor grający króla wreszcie może zdjąć dres.","parcel",give)]],
   endings:["Obraz wrócił na ekran. W napisach końcowych pojawiło się specjalne podziękowanie dla sortowni.","Aktorzy zdążyli na próbę. Od dziś każda etykieta ma duży numer rejonu przy nazwie ulicy."]},
  {id:"photo",art:"camera",title:"Latarnia w pudełku",sender:"Tamara",type:"Fotografia",pay:100,stamp:"Odbitka próbna",
   intro:"Do katalogu wystawy brakuje jednego zdjęcia. Model latarni ma zaledwie kilkanaście centymetrów. Ustawisz kadr?",
   replies:["Zróbmy zdjęcie na okładkę.","Przygotujmy pocztówkę dla modelarzy."],routes:[["meet"],["meet"]],
   scenes:[task("Tamara","Zrób zdjęcie",["Wydawca zaznaczył wymagany kadr na wyświetlaczu.","Postawiliśmy makietę na tle nieba. Ustaw środek i skalę według szablonu."],"camera",{activity:"photo"})],
   endings:["Wydawca chciał poznać adres latarni. Oddałam mu pudełko po butach, w którym przyjechała.","Pocztówki rozdaliśmy twórcom makiety. Pierwszą podpisała osoba, która przez tydzień malowała cegiełki."]},
  {id:"water",art:"water",title:"Ostatni punkt na trasie",sender:"Karol",type:"Zaplecze biegu",pay:170,stamp:"Numer startowy 001",
   intro:"Na końcu biegu brakuje wody dla wolontariuszy. Dwie ekipy mają zapas. Z którą połączysz dostawę?",
   replies:["Z ekipą z mety.","Z obsługą drugiej pętli."],routes:[["sports","park"],["market","sports"]],
   scenes:[task("Karol","Rozłóż zapasy","Cztery pojemniki na wózku dostawczym mają różną masę. Rozłóż ciężar po równo i zabezpiecz ładunek.","water",collect("load")),
    task("Nina","Przekaż wodę",["Wolontariusze z mety już napełniają kubki.","Druga pętla zamknięta. Dołączą do nas jeszcze porządkowi."],"water",give)],
   endings:["Wszyscy z mety zdążyli podziękować ostatniemu uczestnikowi. Pokonał swój pierwszy bieg z córką.","Na zdjęciu z drugiej pętli są też osoby sprzątające trasę. Tym razem ktoś pamiętał o nich do końca."]},
  {id:"archives",art:"documents",title:"Kino bez nazwy",sender:"Ada",type:"Archiwum miasta",pay:185,stamp:"Replika starego biletu",
   intro:"W starym albumie jest zdjęcie kina bez podpisu. Jutro otwarcie wystawy. Został bilet i notatka dawnej bileterki.",
   replies:["Pojadę śladem biletu.","Sprawdzę notatkę i dawny repertuar."],routes:[["library","home","stage"],["library","market","stage"]],
   scenes:[task("Ada","Odczytaj ślad",["Na bilecie jest rząd 12. Kino Fala miało osiem rzędów, Jutrzenka szesnaście.","W notatce widzę wtorkowy seans. Fala grała wyłącznie w weekendy."],"documents",{gift:"pickup",...test(puzzle("Które kino pasuje?","Fala","Jutrzenka",1,"Porównaj ograniczenia Fali z informacją na papierze."))}),
    task("Jan","Porównaj kopie","Prowadziłem kronikę Jutrzenki. Na odwrocie odbitki jest ten sam numer, ale brakuje roku. Nie dopisujmy go z pamięci.","documents",{...give,...test(puzzle("Jak opisać fotografię?","Jutrzenka · rok nieustalony","Jutrzenka · około 1970, bo zdjęcie jest czarno-białe",0,"Kolor odbitki nie potwierdza roku."))}),
    task("Ada","Zatwierdź podpis","Kopię ma Jan. Oryginał czeka w archiwum. Dodajmy nazwę kina do wystawy.","documents")],
   endings:["Po otwarciu widz rozpoznał numer biletu. W przyszłym tygodniu przyniesie kolejny album.","Dawna bileterka przyszła na wystawę ze swoim zeszytem. Teraz możemy osobno potwierdzić datę seansu."]},
  {id:"tuning",art:"radio",title:"Dziesięć sekund ciszy",sender:"Sara",type:"Radio lokalne",pay:105,stamp:"Karta realizatora",
   intro:"Pierwsza audycja znad rynku. W słuchawkach szum. Ustaw odbiornik w naszej grze i potwierdź, że słyszysz studio.",
   replies:["Zacznijmy od relacji z rynku.","Oddajmy głos słuchaczom."],routes:[["meet"],["meet"]],
   scenes:[task("Sara","Dostrój odbiornik",["Kiedy wskaźniki się zgodzą, odbierz sygnał. Wchodzę z mikrofonem.","Bez połączenia ze studiem nie odbierzemy żadnej wiadomości."],"radio",{activity:"radio"})],
   endings:["Na antenę trafił odgłos otwieranych straganów. Dla naszych słuchaczy za granicą to dźwięk soboty w domu.","Pierwszy zadzwonił były realizator radia. Rozpoznał swój stary odbiornik po charakterystycznym trzasku."]},
  {id:"sets",art:"crate",title:"Scena w czterech skrzynkach",sender:"Dawid",type:"Teatr objazdowy",pay:190,stamp:"Fragment scenografii",
   intro:"Scena mieści się na jednym wózku. Brakuje nam osoby do ustawienia dekoracji przed występem. Gdzie zagramy?",
   replies:["Kameralnie w klubie seniora.","Na dziedzińcu dla całej okolicy."],routes:[["workshop","home"],["workshop","stage"]],
   scenes:[task("Dawid","Zrównoważ skrzynki","Sprawdź ciężar skrzynek i przygotuj wózek. Zespół przewiezie dekoracje, ty dowieź pudełko z rekwizytami.","crate",collect("load")),
    task("Zofia","Wybierz ustawienie",["Sala jest mała. Ostatni rząd źle słyszy.","Na dziedzińcu wiatr podrywa kartki scenariusza."],"crate",{...give,rounds:[
      [puzzle("Jak poprawić odbiór?","Dosunąć widownię do sceny z wolnym przejściem","Odsunąć aktorów w głąb sceny",0,"Skróć odległość od aktorów.")],
      [puzzle("Co dać suflerowi?","Luźne kartki","Teczki z klipsami",1,"Kartki muszą pozostać w ustalonej kolejności.")]
    ]})],
   endings:["Po spektaklu widownia odmówiła wyjścia. Zofia urządziła spotkanie z aktorami tuż przy scenie.","Wiatr przewrócił kapelusz na głowie króla. Publiczność uznała, że to najlepszy żart wieczoru."]},
  {id:"shelter",art:"parcel",title:"Cicha dostawa",sender:"Ola",type:"Domy tymczasowe",pay:145,stamp:"Kartka od opiekunów",
   intro:"Dwa domy tymczasowe czekają na wyprawki. Jedna rodzina opiekuje się starszym psem, druga ma pod opieką kocięta.",
   replies:["Dostarczę posłanie dla psa.","Zawiozę pakiet dla kociąt."],routes:[["shelter","home"],["shelter","clinic"]],
   scenes:[task("Ola","Oznacz pakiety","Najpierw rozdziel trzy przesyłki według rejonów. Opiekun czeka z potwierdzeniem. Nie musisz wchodzić do środka.","parcel",collect("sort")),
    task("Piotr","Ustal odbiór","Zwierzęta dopiero zasnęły. Widzisz mnie przy wejściu. Zostańmy przy cichym odbiorze.","parcel",{...give,...test(puzzle("Jak potwierdzisz przekazanie?","Dwa sygnały klaksonem","Podpis opiekuna przy wejściu",1,"Opiekun jest już na miejscu."))})],
   endings:["Stary Borys przeniósł na posłanie swoją ulubioną skarpetę. To u niego najwyższy wyraz uznania.","Miękkie ręczniki wystarczyły dla całej gromadki. Opiekunowie zostawili kartkę z odciskami małych łap."]},
  {id:"marketday",art:"crate",title:"Skrzynki po targu",sender:"Filip",type:"Ratowanie żywności",pay:180,stamp:"Przepis z jadłodzielni",
   intro:"Zostało osiem małych skrzynek jabłek. Część odbierze jadłodzielnia. Z pozostałych zrobimy sok albo mus. Pomożesz w rozliczeniu?",
   replies:["Pięć do jadłodzielni, reszta na sok.","Połowa do jadłodzielni, reszta na mus."],routes:[["market","cafe","garden"],["market","school","garden"]],
   scenes:[task("Filip","Przelicz skrzynki",["Mamy osiem skrzynek, rezerwacja na pięć.","Z ośmiu skrzynek połowa już czeka na odbiór."],"crate",{rounds:[
    [puzzle("Ile zostanie na sok?","Trzy","Pięć",0,"Od ośmiu odejmij pięć.")],[puzzle("Ile zostanie na mus?","Dwie","Cztery",1,"Rozdziel osiem na dwie równe grupy.")]]}),
    task("Ola","Odbierz potwierdzenie","Przyjęłam ustaloną partię. Proszę o dostarczenie potwierdzenia ekipie sadowników.","documents",{gift:"pickup"}),
    task("Filip","Zamknij zbiórkę","Transport owoców właśnie dotarł. Porównuję ilości z pokwitowaniem.","documents",give)],
   endings:["Z sokiem z naszego sadu ruszył pierwszy sąsiedzki piknik. Udało się wykorzystać wszystkie jabłka.","Na warsztatach zrobiliśmy mus do naleśników. Do następnej zbiórki zgłosiło się kolejnych dwóch sadowników."]},
  {id:"orchestra",art:"radio",title:"Drugi mikrofon",sender:"Aneta",type:"Realizacja koncertu",pay:165,stamp:"Karnet za kulisy",
   intro:"Realizator i prowadząca mają różne wersje programu. Potrzebuję kogoś, kto uzgodni kolejność wejść i sprawdzi łączność.",
   replies:["Proponuję zacząć od rozmowy z dyrygentem.","Najpierw wpuścimy orkiestrę."],routes:[["stage","cafe"],["stage","sports"]],
   scenes:[task("Aneta","Odbierz sygnał","Ustaw odbiornik na częstotliwość ekipy i potwierdź łączność. Plan przekaż osobiście koordynatorowi.","radio",{activity:"radio"}),
    task("Rafał","Zapisz plan",["Dyrygent ma najpierw powitać publiczność. Co wpiszę w pierwszej rubryce?","Pierwsze dwie minuty są dla muzyków. Kto otwiera koncert?"],"documents",{rounds:[
     [puzzle("Pierwsze wejście","Mikrofon prowadzącej","Finał orkiestry",0,"Zacznij od rozmowy z dyrygentem.")],[puzzle("Pierwsze wejście","Prowadząca","Orkiestra",1,"Pierwsze dwie minuty zarezerwowano dla muzyków.")]
    ]})],
   endings:["Wywiad zaczął się od pytania o pierwszą próbę orkiestry. W pierwszym rzędzie siedział jej dawny nauczyciel.","Zespół zaczął grać jeszcze przed zapowiedzią. Na końcu dyrygent oddał swój mikrofon publiczności."]},
  {id:"keys",art:"tools",title:"Ślad po warsztacie",sender:"Jan",type:"Renowacja",pay:170,stamp:"Mosiężna tabliczka",
   intro:"Z warsztatu dziadka ocalała mała makieta. Przywracamy jej oświetlenie. Później trzeba zdecydować, komu ją powierzyć.",
   replies:["Przekażmy ją do szkoły zawodowej.","Oddajmy ją do zbiorów sąsiedzkich."],routes:[["workshop","school"],["workshop","library"]],
   scenes:[task("Jan","Uruchom makietę","Obróć elementy układanki, aż w miniaturowym warsztacie zapali się światło. Do zestawu dołączę instrukcję.","tools",{activity:"power"}),
    task("Ada","Zatwierdź przekazanie",["Uczniowie zbudują wokół warsztatu całe miasteczko.","Opiszemy narzędzia i nazwiska pracowników z pomocą rodzin."],"documents")],
   endings:["Pierwsza klasa dopisała do planu zakład introligatorski. Jan poprowadzi z uczniami sobotnie zajęcia.","Zgłosiła się uczennica dziadka. Przyniosła mosiężną tabliczkę, którą kiedyś zrobiła pod jego okiem."]},
  {id:"fair",art:"camera",title:"Dokąd prowadzi światło?",sender:"Sara",type:"Reportaż",pay:195,stamp:"Legitymacja wystawcy",
   intro:"Ktoś podpisał zdjęcie modelu jako prawdziwy widok miasta. Przed drukiem folderu musimy wymienić kadr i opis.",
   replies:["Przygotuję sprostowanie do folderu.","Zaproponuję zagadkę na stoisku."],routes:[["library","workshop","market"],["library","school","stage"]],
   scenes:[task("Sara","Sprawdź podpis","Na zdjęciu widać szew w tle. Autorka potwierdziła, że fotografowała makietę.","documents",test(puzzle("Co wiemy na pewno?","To model latarni","Miasto leży nad morzem",0,"Autorka wskazała przedmiot na zdjęciu."))),
    task("Tamara","Ustaw kadr","Przygotuj nowe ujęcie modelu do wybranego materiału.","camera",{activity:"photo"}),
    task("Sara","Oddaj projekt",["W podpisie jest już skala i nazwisko autorki. Możemy drukować.","Pod klapką z odpowiedzią pokażemy całe stanowisko modelarskie."],"documents")],
   endings:["Do druku poszła poprawiona wersja. Pierwsze zamówienie na makietę przyniósł właśnie nowy folder.","Na stoisku wygrała siedmiolatka. Zauważyła ślad po kleju, którego nikt z nas wcześniej nie widział."]},
  {id:"premiere",art:"radio",title:"Wieczór otwarty",sender:"Nina",type:"Finał sezonu",pay:240,stamp:"Identyfikator koordynatora",
   intro:"Jednego wieczoru spotkają się ekipy, którym pomagaliśmy. Weźmiesz na siebie zaplecze wystawy czy transmisję otwarcia?",
   replies:["Koordynuję transport i instalację.","Prowadzę ekipę transmisyjną."],routes:[["market","workshop","stage"],["station","library","stage"]],
   scenes:[
    [task("Dawid","Rozdziel ładunek","Przed pokazem musimy zapakować podesty. Wyrównaj obciążenie wózka.","crate",{activity:"load"}),task("Sara","Sprawdź nasłuch","Studio czeka na sygnał gotowości. Potwierdź połączenie.","radio",{activity:"radio"})],
    [task("Konrad","Uruchom światła","Została ostatnia makieta. Przygotuj pokaz dla pierwszej grupy.","tools",{activity:"power"}),task("Tamara","Przygotuj ujęcie","Do zapowiedzi potrzebujemy jeszcze jednego zdjęcia modelu latarni.","camera",{activity:"photo"})],
    task("Nina","Otwórz wieczór",["Wszystkie modele świecą. Zaproszę mistrzów i ich uczniów.","Studio potwierdziło gotowość. Włączamy transmisję dla sąsiadów, którzy zostali w domach."],"radio")],
   endings:["Kiedy otworzyliśmy drzwi, Jan wypatrywał swojej starej ulicy wśród makiet. Ktoś ustawił w niej jego pierwszy rower.","Zakończyliśmy audycję słowami słuchaczki z drugiego końca kraju. Po trzydziestu latach rozpoznała głos kolegi z pracy."]}
 ];
 const available=g=>g.kidsMode?neighbours:adults;
 const catalogue=[...neighbours,...adults];
 const finale=id=>id==="festival"||id==="premiere";
 const collection=id=>neighbours.some(h=>h.id===id)?neighbours:adults;
 const favour=id=>catalogue.find(h=>h.id===id);
 function memories(c){return c.memories??={};}
 function postcard(c,id){
  const h=favour(id),m=memories(c)[id];if(!h||!m)return "";
  let note=h.endings[m.reply];
  if(id==="picnic")note+=m.smooth?" Kompot dojechał bez jednej rozlanej kropli. Dodatkowy deser jest twój!":" Trochę kompotu się wylało. Dobrze, że zabraliśmy serwetki!";
  if(finale(id)){
   const friends=collection(id).filter(n=>n.id!==id&&m.guests.includes(n.id));
   const names=[...new Set(friends.map(n=>n.sender))].filter(n=>n!==h.sender&&n!==(m.reply?"Ewa":"Tomek"));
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
 const schoolTrips=[
  ["Wyprawa tropicieli","Ela · Zabieramy drużyny na dzień przyrody. Zatrzymaj się przy wiacie.","Leon · Szukamy ptaków. Ja mam lornetkę!","Pola · Wzięłam atlas. Rozpoznamy po kolei każdy ślad.","Hania · Mam kredki. Narysuję to, co znajdziemy.","Ela · Wszyscy wysiadamy, policzę nas przed wyjściem.","Drużyny znalazły tropy sarny i pióro sójki. Rysunki można obejrzeć w świetlicy."],
  ["Na zawody z klasą","Ewa · Każda grupa ma inny kolor koszulek.","Tomek · Zieloni w komplecie!","Ola · A my kibicujemy niebieskim.","Bruno · Będziemy się ścigać w parach.","Ewa · Dojechaliśmy. Ustawiamy się z opiekunami.","Każda para ukończyła bieg. Ostatnia drużyna dostała największe brawa!"]
 ];
 const schoolOrders=[
  ["Wieczór gier","Lena · Trzy drużyny grają dziś w planszówki. Każdej zawieziemy pizzę.","Bruno · Mam pionki, ale nasza kostka jest pod stołem.","Ola · Właśnie otworzyliśmy nowe pudełko!","Leon · Zostało wolne miejsce. Grasz z nami?","Każda drużyna wymyśliła po jednej zasadzie. W nowej grze wygrywacie razem!"],
  ["Trzy podziękowania","Lena · Sąsiedzi przygotowali plac zabaw. Podziękujmy im kolacją.","Ela · Zasadziliśmy obok kwiaty.","Tomek · Naprawiliśmy ławki. Teraz pora na przerwę!","Iga · Posprzątaliśmy, a pizza już czeka.","Na pamiątkę dzieci namalowały dla całej ekipy wielki rysunek."]
 ];
 const shiftTale=(kind,seed,junior)=>{const all=junior?(kind==="bus"?schoolTrips:schoolOrders):kind==="bus"?rides:orders;return all[seed%all.length];};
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
  const point=(t,g)=>V.point(E,t,g);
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
    const h=available(g).find(n=>n.id===mode.slice(5));if(!h||!bounded(reply,1))return null;
    const prior=memories(city(g))[h.id],prefs=h.routes[reply];
    return {kind:"help",junior:!!g.kidsMode,theme:h.id,reply,round:0,title:h.title,pay:h.pay,chapter:-1,prefs,count:prefs.length,
     seed:available(g).indexOf(h)*7+reply+(prior?.runs||0)*5};
   }
   if(g.kidsMode&&mode==="story")return null;
   const c=city(g),chapter=mode==="story"?c.chapter:-1,ep=chapters[chapter],kind=ep?.kind||mode;
   if(!ep&&!["pizza","bus"].includes(mode))return null;
   const seed=(c[g.kidsMode?"kids"+kind:kind]||0)+Math.max(0,chapter)*3;
   const prefs=ep?.scenes?.map(x=>x[0]);
   if(chapter===4&&c.ally===0)prefs[0]="retail";
   return {chapter,kind,junior:!!g.kidsMode,seed,prefs,count:prefs?.length||(kind==="pizza"?4:5),
    title:ep?.title||shiftTale(kind,seed,g.kidsMode)[0],pay:ep?.pay||(kind==="bus"?125:95)};
  }
  const sample=g=>({x:g.x,y:g.y,v:g.v,dist:g.dist,t:g.worldT});
  function start(g,mode,reply){
   const s=C.state(g),spec=profile(g,mode,reply);
   if(!spec)return failed("Wybierz misję dostępną w tym profilu.");
   if(s.active)return failed("Najpierw zakończ bieżące zlecenie.");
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
    return {...x,action:"doors",button:"Otwórz drzwi",text:ep?.chatter[i]||shiftTale(j.kind,j.seed,j.junior)[i+1]};
   }
   if(j.kind==="pizza"){
    const line=shiftTale(j.kind,j.seed,j.junior)[i+1];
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
    theme:s.prop||j.theme,person:s.person,sex:s.sex,seed:j.seed,final:j.step===j.stops.length-1,gift:s.gift,
    progress:j.open?Math.min(1,j.dwell/(s.duration||5)):0,line:target.line||"17",id:j.instance+"-"+j.step};
  }
  function clearHandoff(g,p,mark){
   if(E.propertySegmentClear?.(p,mark,null,.12,false)===false)return false;
   // A short Euclidean distance alone also reaches through a fence or car.
   const bodies=E.pedestrianSceneBodies?.(g,p.x,p.y,4)||[];
   const steps=Math.ceil(meter(p,mark)/.1);
   for(let i=1;i<steps;i++){
    const q={x:p.x+(mark.x-p.x)*i/steps,y:p.y+(mark.y-p.y)*i/steps};
    if(bodies.some(b=>!b.person&&E.pedestrianClearance(q,b)<.08))return false;
   }
   return true;
  }
  function inspect(g){
   const j=live(g);if(!j)return null;
   const t=j.stops[j.step],s=scene(g,j),p=g.playerAvatar?.outside?g.playerAvatar:null;
   const d=meter(g,t),bus=j.kind==="bus",stationary=Math.abs(g.v)<=.05;
   const stopRadius=bus?12:s.action==="walk"?23:11,close=d<=stopRadius;
   const loc=close?E.locate(g.x,g.y,g.a):null;
   const at=close&&(!bus||loc?.r.id===t.road&&(!t.dir||loc.dir===t.dir));
   const mark=s.action==="walk"&&at?point(t,g):null,walk=mark&&p?meter(mark,p):Infinity;
   const eligible=j.junior===!!g.kidsMode&&j.index===g.index&&!g.streetCar&&!blocked(g)&&permits(g,g.index,j.kind);
   const progress=j.step===0||j.leg>=Math.min(35,Math.max(0,(j.span||0)-stopRadius-10)*.6);
   const obstructed=j.kind==="help"&&walk<=2.65&&!clearHandoff(g,p,mark);
   const ready=eligible&&at&&stationary&&progress&&!obstructed&&(s.action==="walk"?walk<=2.65:!p);
   return {j,t,s,p,d,at,walk,mark,ready,eligible,stationary,progress,obstructed};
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
    const guests=finale(j.theme)?available(g).filter(n=>n.id!==j.theme&&album[n.id]).map(n=>n.id):[];
    album[j.theme]={reply:j.reply,runs:Math.min(1e6,(prior?.runs||0)+1),smooth:j.comfort>=80,guests};
    return {ok:true,changed:true,finished:true,receipt:row,bonus,message:"+"+row.amount+" TR · "+j.title,
     note:postcard(c,j.theme),theme:j.theme,first:!prior};
   }
   if(bus){if(j.junior)c.kidsbus=(c.kidsbus||0)+1;else c.bus++;c.riders+=total;}
   if(pizza){if(j.junior)c.kidspizza=(c.kidspizza||0)+1;else c.pizza++;c.hot+=j.hot;}
   if(story){
    if(j.chapter===2)c.ally=j.choice;
    if(j.chapter===5)c.ending=j.choice;
    c.chapter++;
   }
   const note=story?chapters[j.chapter].end||ending(c):shiftTale(j.kind,j.seed,j.junior).at(-1)+(bus?" Przewiezione osoby · "+total+". Komfort jazdy "+Math.round(j.comfort)+"%.":" Napiwki za temperaturę i stan zamówień wyniosły "+j.tips+" TR.");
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
   if(frozen||j.junior!==!!g.kidsMode||blocked(g)||g.streetCar||g.index!==j.index||!permits(g,g.index,j.kind))return;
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
   for(const key of ["bus","pizza","riders","hot","kidsbus","kidspizza"])if(bounded(a[key],1e7))c[key]=a[key];
   if(bounded(a.chapter,chapters.length))c.chapter=a.chapter;
   if(c.chapter>=3&&bounded(a.ally,1))c.ally=a.ally;
   if(c.chapter===chapters.length&&bounded(a.ending,1))c.ending=a.ending;
   if(Array.isArray(a.found))c.found=cacheList().filter(t=>a.found.includes(t.id)).map(t=>t.id);
   if(Array.isArray(a.gear))c.gear=extras.map(x=>x[0]).filter(k=>a.gear.includes(k));
   if(a.memories&&typeof a.memories==="object"){
    for(const {id} of catalogue){
     const m=a.memories[id];if(!m||!bounded(m.reply,1)||!bounded(m.runs,1e6)||m.runs===0)continue;
     memories(c)[id]={reply:m.reply,runs:m.runs,smooth:m.smooth===true,
      guests:finale(id)&&Array.isArray(m.guests)?collection(id).filter(h=>h.id!==id&&memories(c)[h.id]&&m.guests.includes(h.id)).map(h=>h.id):[]};
    }
   }
   // Validate both slots through the same route, ledger and content checks.
   if(a.held)for(const key of ["kids","adults"]){
    const item=a.held[key];
    const parked=key==="adults"&&item?.role!=="shift"?C.restoreContract(E,g,s,item,true):readJob(g,s,item,true);
    if(parked&&!!parked.junior===(key==="kids")&&parked.instance!==raw.active?.instance)(c.held??={})[key]=parked;
   }
   const j=readJob(g,s,raw.active,false);
   if(j)s.active=j;
   if(!raw.active||raw.active.role==="shift")syncAge(g);
  }
  function readJob(g,s,j,held){
   if(!j||j.role!=="shift"||typeof j.instance!=="string"||!/^work:[1-9][0-9]{0,8}$/.test(j.instance)||
     (held?Number(j.instance.slice(5))>s.sequence:j.instance!=="work:"+s.sequence)||s.history.some(h=>h.id===j.instance))return;
   const help=j.kind==="help";
   if(help&&(!favour(j.theme)||!bounded(j.reply,1)))return;
   const junior=help?neighbours.includes(favour(j.theme)):j.chapter>=0?false:typeof j.junior==="boolean"?j.junior:!!g.kidsMode;
   if(typeof j.junior==="boolean"&&j.junior!==junior)return;
   const profileGame=Object.assign(Object.create(g),{kidsMode:junior});
   const spec=profile(profileGame,help?"help:"+j.theme:j.chapter===-1?j.kind:"story",j.reply);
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
   return {...spec,role:"shift",stops,choice,index:j.index,vehicleId:j.vehicleId,instance:j.instance,step:j.step,
    span:j.step?meter(stops[j.step-1],stops[j.step]):0,leg:clamp(j.leg,1e7),dist:clamp(j.dist,1e7),
    heat:clamp(j.heat,100),comfort:clamp(j.comfort,100),hot:Math.floor(clamp(j.hot,3)),tips:Math.floor(clamp(j.tips,75)),
    elapsed:clamp(j.elapsed,1e7),open:false,horns:0,dwell:0,last:sample(g),startDamage:clamp(j.startDamage,1)};
  }
  function syncAge(g){
   const s=C.state(g),c=city(g),j=s.active,key=g.kidsMode?"kids":"adults";
   if(g.kidsMode)E.pauseMission(g);
   if(j&&!!j.junior!==!!g.kidsMode){
    (c.held??={})[j.junior?"kids":"adults"]=j;
    j.open=false;j.dwell=0;s.active=null;
   }
   if(!s.active&&c.held?.[key]){
    const kept=c.held[key];delete c.held[key];
    if(kept.instance!=="work:"+s.sequence)kept.instance="work:"+(++s.sequence);
    kept.last=kept.role==="shift"?sample(g):{x:g.x,y:g.y,dist:g.dist,time:g.worldT};s.active=kept;
   }
   if(live(g))E.pauseMission(g);
   return j!==s.active;
  }
  return {restore,syncAge,inspect,scene,visual,start,act,tick,search,nearby,profile,cacheList,recommended,permits};
 }
 return {attach,chapters,city,ending,live,extras,buy,exchange,neighbours,adults,available,favour,postcard,memories};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=drivingShifts;
