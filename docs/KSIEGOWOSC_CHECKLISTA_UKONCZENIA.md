# Księgowość od podstaw — checklista ukończenia kursu

Wersja startowa: 30.11.2026. Zakres: **200 samodzielnych punktów odbioru**. Źródło spisu tematów, dokumentów i otwartego QA: bieżący Supabase TRENERKI Academy. Lista jest roboczym planem odbioru, nie certyfikatem gotowości.

## Zasady pracy co godzinę

- Decyzja właściciela 01.12.2026: w każdym uruchomieniu celem jest co najmniej jeden pełny odbiór (najlepiej cały spójny etap). Odczytaj aktualny main, bazę i wyniki wdrożeń; wybierz jeden wykonalny punkt P0, a jeśli zablokowany, kolejny P0/P1. Wykonaj wszystkie brakujące działania, test pełnej ścieżki i publikację z weryfikacją, jeżeli wymagana. Nie kończ tury na pięciu częściowych poprawkach. Wykorzystuj już istniejące implementacje i dowody; nie powtarzaj drobnych walidacji zamiast domknąć kryterium. Jeśli nie można uzyskać pełnego odbioru, udokumentuj rzeczywistą blokadę i wybierz inny wykonalny punkt. Nie wysyłaj właścicielowi rutynowych raportów o częściowych zmianach; komunikuj ukończony etap lub blokadę wymagającą jego decyzji. Dziennik techniczny pozostaje obowiązkowy.
- Zaznacz `[x]` wyłącznie po spełnieniu kryterium odbioru i dopisz do punktu datę, SHA/identyfikator zmiany w bazie, wynik testu oraz status wdrożenia, jeśli dotyczy. Test syntetyczny nie zastępuje wymaganego testu rzeczywistej sesji. Przy częściowej naprawie pozostaw `[ ]` i zapisz dowód w dzienniku.
- Jeżeli punkt jest zależny od niedostępnego eksperta, konta lub narzędzia, zapisz blokadę i wybierz kolejny wykonalny punkt. Nie fałszuj zaliczeń. Nie licz drobnych poprawek ani commitów jako pełnego odbioru. Przy przeglądzie bez znalezionego błędu nie nazywaj go poprawką.
- Aktualizuj licznik na podstawie pól `[x]`, zachowuj ID, nie resetuj postępu, nie usuwaj pozycji. Nowe wykryte braki dodawaj jako nowe ID z kryterium odbioru.
- Cena katalogowa 999 PLN i status sprzedaży pozostają bez zmian. Nie dodawaj niepotrzebnych komunikatów, nie ukrywaj realnych ograniczeń produktu i nie obchodź wymagań egzaminu. Testy tylko na dedykowanych fikcyjnych danych, bez rzeczywistych wysyłek do urzędów, obciążeń kart ani ingerencji w konta klientów.
- Publikuj przez istniejący proces Expo bezpieczne zweryfikowane zmiany. Nie ogłaszaj publikacji przed potwierdzeniem. Gdy wszystkie punkty zostaną spełnione, zakończ automatyzację.

- Stała dyspozycja właściciela 01.12.2026: nie wymagaj ponawiania polecenia po wyczerpaniu limitu, przerwaniu sesji ani między uruchomieniami istniejącej automatyzacji. Na początku odczytaj ten plik, dziennik i aktualny main, wznów od ostatniego niezakończonego wykonalnego etapu bez powtarzania wykonanej pracy. Przed końcem każdej tury zapisz w dzienniku ID aktualnego etapu, wykonane kroki z dowodami, brakujące kryteria i dokładny następny krok, jeśli etap nie został domknięty. Nie proś o ponowne potwierdzenie wcześniej udzielonych instrukcji. W razie limitu lub braku dostępu nie obchodź ograniczeń; kontynuuj przy kolejnym dostępnym uruchomieniu istniejącej automatyzacji. Zgłaszaj właścicielowi tylko blokady rzeczywiście wymagające jego działania lub pełne ukończenie kursu. Nie twórz nowych automatyzacji, nie zmieniaj ceny ani sprzedaży.

## Stan początkowy

- 100 tematów istnieje, ale wszystkie wymagają recenzji według statusów bazy. Materiały i wcześniejsze poprawki nie są uznawane za nieistniejące: zero odhaczonych oznacza brak indywidualnie udokumentowanego odbioru według tej checklisty.
- 36 dokumentów istnieje w chronionym manifeście scenariusza. Istniejące funkcje należy wykorzystać i sprawdzić; nie przebudowywać ich bez potrzeby.
- Otwarte/zablokowane wpisy QA: 15. Patrz mapa na końcu. Nie zmieniaj statusu QA tylko dlatego, że utworzono plan.

## A. 100 tematów — odbiór indywidualny

Każdy temat Txxx: sprawdź i popraw wyjaśnienie od podstaw, przykłady, 8 ćwiczeń (liczby przelicz niezależnie, wybór i klucz sprawdź merytorycznie), samodzielność pytań, pracę domową z kryteriami, źródła i datę prawa w sprawach prawnych; powiązanie z praktyką, zapis i czytelność. Nie przepisuj bez powodu dobrego materiału. Zachowaj historię zmian. Recenzja eksperta jest odrębnym warunkiem odbioru końcowego.
- [ ] `T001` P1 — Kto prowadzi księgi? JDG, spółka i organizacja pozarządowa
- [ ] `T002` P1 — Od zdarzenia do księgi: dokument, daty, okres i chronologia
- [ ] `T003` P1 — Aktywa, pasywa i równanie bilansowe na prostych przykładach
- [ ] `T004` P1 — Przychód, wpływ, koszt, wydatek, dochód i wynik finansowy
- [ ] `T005` P1 — Zasada podwójnego zapisu i strony Wn/Ma
- [ ] `T006` P1 — Plan kont, konto analityczne, obroty i saldo
- [ ] `T007` P1 — Dokumenty źródłowe, ich opis, obieg i archiwizacja
- [ ] `T008` P1 — Matematyka księgowego: procenty, netto, brutto, marża i narzut
- [ ] `T009` P1 — Kontrola wewnętrzna, uprawnienia, poufność i dokumentacja
- [ ] `T010` P1 — Wykrywanie błędów, korekta zapisu i ślad audytowy
- [ ] `T011` P1 — Faktura sprzedażowa: elementy, daty, strony i kontrola poprawności
- [ ] `T012` P1 — KSeF: wystawianie, odbiór, identyfikatory, tryby i wyjątki
- [ ] `T013` P1 — Faktura zaliczkowa, końcowa i rozliczenie otrzymanej zaliczki
- [ ] `T014` P1 — Faktura korygująca, nota, anulowanie i odróżnienie duplikatu
- [ ] `T015` P1 — Paragony, kasa fiskalna, raport dobowy i sprzedaż detaliczna
- [ ] `T016` P1 — Dokumenty magazynowe PZ, WZ, MM, zwroty i przyjęcie towaru
- [ ] `T017` P1 — Faktura zakupu, koszty, materiały i kontrola uprawnienia do odliczenia
- [ ] `T018` P1 — Dowody zapłaty: przelewy, KP/KW, płatności kartą i gotówka
- [ ] `T019` P1 — Wyciągi bankowe: import, uzgadnianie i rozliczanie płatności
- [ ] `T020` P1 — Należności i zobowiązania: terminy, wezwania, kompensaty, przedpłaty
- [ ] `T021` P1 — VAT: zakres opodatkowania, podatnik i podstawowe stawki
- [ ] `T022` P1 — VAT: zwolnienie podmiotowe i przedmiotowe a niepodleganie
- [ ] `T023` P1 — VAT naliczony i należny, proporcja, korekty i dokumenty
- [ ] `T024` P1 — VAT-R, JPK_V7 i podstawowa procedura rozliczenia VAT
- [ ] `T025` P1 — PIT działalności: skala, podatek liniowy, ryczałt — porównanie
- [ ] `T026` P1 — KPiR, ewidencja przychodów i najważniejsze różnice zasad
- [ ] `T027` P1 — PIT-28, PIT-36, PIT-36L i zaliczki osoby prowadzącej działalność
- [ ] `T028` P1 — CIT: przychody, koszty, wynik podatkowy i obowiązki spółki
- [ ] `T029` P1 — Terminy podatkowe, mikrorachunek, korekta, nadpłata i zaległość
- [ ] `T030` P1 — Podatki majątkowe: PCC, spadki, darowizny i podatek od nieruchomości
- [ ] `T031` P1 — Podstawy transakcji zagranicznych: kontrahent, kraj i dokument
- [ ] `T032` P1 — WDT: wewnątrzwspólnotowa dostawa towarów i warunki rozliczenia
- [ ] `T033` P1 — WNT: wewnątrzwspólnotowe nabycie towarów i kontrola faktury
- [ ] `T034` P1 — Usługi transgraniczne: ustalanie miejsca świadczenia
- [ ] `T035` P1 — Import usług i mechanizm odwrotnego obciążenia
- [ ] `T036` P1 — Eksport towarów: dokumenty i potwierdzenie wywozu
- [ ] `T037` P1 — Import towarów: odprawa celna, cło i podatek importowy
- [ ] `T038` P1 — OSS i IOSS w e-commerce i sprzedaży konsumentom
- [ ] `T039` P1 — Waluty i różnice kursowe od faktury do płatności
- [ ] `T040` P1 — VAT-UE, Intrastat i ewidencja dokumentów międzynarodowych
- [ ] `T041` P1 — Umowa o pracę, zlecenie i B2B: różnice i obowiązki
- [ ] `T042` P1 — Przyjęcie pracownika, dane osobowe i akta pracownicze
- [ ] `T043` P1 — Czas pracy, nadgodziny, urlopy i nieobecności
- [ ] `T044` P1 — Lista płac: wynagrodzenie brutto, netto i koszt pracodawcy
- [ ] `T045` P1 — Zaliczka PIT pracownika i podstawowe ulgi płacowe
- [ ] `T046` P1 — Ubezpieczenia społeczne i zdrowotne, płatnik oraz składki ZUS
- [ ] `T047` P1 — ZUS ZUA, ZZA, ZWUA, ZCNA i ZIUA — cel formularzy
- [ ] `T048` P1 — ZUS DRA, RCA i RSA — raportowanie i korekty
- [ ] `T049` P1 — PIT-11 i roczne dokumenty pracownika
- [ ] `T050` P1 — Zakończenie zatrudnienia: rozliczenie, ekwiwalent i świadectwo
- [ ] `T051` P1 — Dziennik księgowań i księga główna w pełnej rachunkowości
- [ ] `T052` P1 — Zestawienie obrotów i sald oraz uzgodnienie ksiąg
- [ ] `T053` P1 — Rozliczenia międzyokresowe, rezerwy i rozrachunki
- [ ] `T054` P1 — Środki trwałe: zakup, OT, klasyfikacja i ewidencja
- [ ] `T055` P1 — Amortyzacja bilansowa i podatkowa — różnice i obliczenia
- [ ] `T056` P1 — Zapasy: FIFO, średnia ważona i wycena magazynu
- [ ] `T057` P1 — Inwentaryzacja, niedobór, szkoda i rozliczenie różnicy
- [ ] `T058` P1 — Odpisy aktualizujące, utrata wartości i strata okresu
- [ ] `T059` P1 — Zamknięcie miesiąca i roku: uzgodnienia i korekty
- [ ] `T060` P1 — Sprawozdanie: bilans, rachunek zysków i strat, cash flow, KRS/RDF
- [ ] `T061` P1 — JDG w CEIDG: założenie, zmiana i zakończenie
- [ ] `T062` P1 — Spółka z o.o. w KRS: reprezentacja, kapitał i pełne księgi
- [ ] `T063` P1 — Fundacja i stowarzyszenie: cele, ewidencja i ograniczenia
- [ ] `T064` P1 — NIP i REGON: nadanie, weryfikacja formalna i źródła danych
- [ ] `T065` P1 — CRBR: beneficjent rzeczywisty i obowiązki zgłoszeniowe
- [ ] `T066` P1 — NIP-8 i VAT-R: dane rejestrowe oraz zmiana informacji
- [ ] `T067` P1 — Zmiana nazwy, adresu, zarządu i reprezentacji jednostki
- [ ] `T068` P1 — Zmiana wspólników i akcjonariuszy: uchwały, rejestry i dokumenty
- [ ] `T069` P1 — Sprzedaż istniejących udziałów i akcji a objęcie nowych
- [ ] `T070` P1 — Sprzedaż przedsiębiorstwa i składników majątku, sukcesja dokumentacji
- [ ] `T071` P1 — Sklep stacjonarny i internetowy: sprzedaż, zwroty, magazyn
- [ ] `T072` P1 — Handel hurtowy: rabaty, reklamacje i wycena towarów
- [ ] `T073` P1 — Produkcja: surowce, półprodukty, rozliczanie kosztów
- [ ] `T074` P1 — Rolnictwo: przychody, gospodarstwo, dotacje i wydatki
- [ ] `T075` P1 — Budownictwo: kontrakty, etapy, zaliczki, retencje i rozliczenie
- [ ] `T076` P1 — Transport: paliwo, diety, pojazdy i zlecenia
- [ ] `T077` P1 — Nieruchomości: najem, zakup, sprzedaż i ulga mieszkaniowa
- [ ] `T078` P1 — Usługi profesjonalne: projekty, czas pracy i fakturowanie
- [ ] `T079` P1 — NGO: darowizny, dotacje, budżet projektu i sprawozdawczość
- [ ] `T080` P1 — Jednostki publiczne: szkoły, ochrona zdrowia, policja i kultura
- [ ] `T081` P1 — YouTube i AdSense: przychód z platformy, prowizje, wypłata
- [ ] `T082` P1 — Reklamy Meta/Facebook/Instagram i Google Ads: faktury i rozliczenie
- [ ] `T083` P1 — Influencerzy: sponsoring, barter, świadczenia i dowody
- [ ] `T084` P1 — Afiliacja i prowizje partnerskie: raporty i podatki
- [ ] `T085` P1 — Kursy internetowe, licencje i subskrypcje: sprzedaż i zwroty
- [ ] `T086` P1 — Bramki płatnicze, prowizje, chargeback i uzgadnianie wpłat
- [ ] `T087` P1 — Kredyt, pożyczka i odsetki: raty i przepływy
- [ ] `T088` P1 — Leasing operacyjny i finansowy: ewidencja, wykup, limity i sprzedaż samochodu
- [ ] `T089` P1 — Faktoring: finansowanie faktur i rozliczenie cesji
- [ ] `T090` P1 — Gwarancje, kaucje, retencje i zabezpieczenia umów — dokumenty, kwoty i zwroty
- [ ] `T091` P1 — Excel księgowego: import CSV, sumy warunkowe, duplikaty i uzgodnienie banku
- [ ] `T092` P1 — Tabele przestawne księgowego: źródło, filtry, odświeżanie i kontrola sum
- [ ] `T093` P1 — Budżet i plan przepływów pieniężnych: wpływy, raty, płynność i opóźnienia
- [ ] `T094` P1 — Rentowność, marża pokrycia i próg opłacalności — policz warianty przed decyzją
- [ ] `T095` P1 — Kontroling: analiza plan–wykonanie, odchylenia projektów i raport dla zarządu
- [ ] `T096` P1 — Symulator firmy — rejestracja, kapitał, umowa, zaliczka i pierwsza faktura
- [ ] `T097` P1 — Symulator: zakupy, magazyn, bank, zaliczki i pierwsza lista płac
- [ ] `T098` P1 — Symulator: środek trwały, RW, utrata wartości, pożyczka i wynik
- [ ] `T099` P1 — Symulator: zamknięcie miesiąca, korekta, uzgodnienia i pakiet sprawozdawczy
- [ ] `T100` P1 — Kontrola końcowa: etyka, audyt, dokumenty, majątek i sprawdzian praktyczny

## B. 36 dokumentów — test źródła w symulatorze

Każdy dowód ma własne ID, rzeczywistą operację albo uzasadniony brak operacji, dowód zapisu i odczytu w prywatnym biurze. Sam poprawny quiz nie zalicza tego punktu.

- [ ] `D01` P0 — Fikcyjny wpis spółki do rejestru. Odbiór: zachować źródło i sprawdzić jego rolę oraz ewentualny brak samodzielnego księgowania
- [ ] `D02` P0 — Uchwała o wniesieniu kapitału. Odbiór: zachować źródło i sprawdzić jego rolę oraz ewentualny brak samodzielnego księgowania
- [ ] `D03` P0 — Wyciąg: wpływ kapitału od wspólnika. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D04` P0 — Faktura materiałów do magazynu. Odbiór: utworzyć własną fakturę i aktywny dekret zgodny z manifestem; sprawdzić rozrachunek
- [ ] `D05` P0 — Faktura usługi dystrybucji do klientów. Odbiór: utworzyć własną fakturę i aktywny dekret zgodny z manifestem; sprawdzić rozrachunek
- [ ] `D06` P0 — Faktura maszyny. Odbiór: powiązać dokument z kartoteką majątku i właściwym zapisem; uzgodnić wartość
- [ ] `D07` P0 — Przyjęcie materiałów PZ. Odbiór: powiązać dokument z kartoteką magazynu, ilością/wartością i zapisem
- [ ] `D08` P0 — Faktura najmu biura. Odbiór: utworzyć własną fakturę i aktywny dekret zgodny z manifestem; sprawdzić rozrachunek
- [ ] `D09` P0 — Faktura podwykonawcy. Odbiór: utworzyć własną fakturę i aktywny dekret zgodny z manifestem; sprawdzić rozrachunek
- [ ] `D10` P0 — Umowa z klientem, dwa etapy. Odbiór: powiązać warunki umowy z fakturami, etapami i zaliczką; sprawdzić decyzję Wn/Ma
- [ ] `D11` P0 — Wyciąg: zaliczka klienta. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D12` P0 — Protokół etapu pierwszego. Odbiór: powiązać protokół z właściwym etapem i fakturą bez powtórzenia księgowania
- [ ] `D13` P0 — Faktura etap 1, rozliczenie zaliczki. Odbiór: utworzyć fakturę, powiązać właściwy etap i rozliczenie oraz zweryfikować dekret i saldo
- [ ] `D14` P0 — Protokół etapu drugiego. Odbiór: powiązać protokół z właściwym etapem i fakturą bez powtórzenia księgowania
- [ ] `D15` P0 — Faktura etap 2. Odbiór: utworzyć fakturę, powiązać właściwy etap i rozliczenie oraz zweryfikować dekret i saldo
- [ ] `D16` P0 — Korekta etapu 2. Odbiór: powiązać fakturę pierwotną, sprawdzić kwotę korekty, dekret oraz saldo
- [ ] `D17` P0 — Wyciąg: wpłata do faktury etapu 1. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D18` P0 — Wyciąg: wpłata do faktury etapu 2. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D19` P0 — Wyciąg: zapłata dostawcy materiałów. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D20` P0 — Wyciąg: zapłata za dystrybucję. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D21` P0 — Wyciąg: zapłata za maszynę. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D22` P0 — Wyciąg: najem. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D23` P0 — Wyciąg: podwykonawca. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D24` P0 — Lista płac — kwota edukacyjna brutto. Odbiór: powiązać listę płac z kartoteką, dekretem i rozrachunkiem wypłaty
- [ ] `D25` P0 — Wyciąg: przelew wynagrodzenia netto. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D26` P0 — Wyciąg: umowne rozliczenie potrąceń — bez stawek prawnych. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D27` P0 — RW — rozchód materiałów do zlecenia. Odbiór: powiązać dokument z kartoteką magazynu, ilością/wartością i zapisem
- [ ] `D28` P0 — Odpis amortyzacyjny modelowy maszyny. Odbiór: powiązać dokument z kartoteką majątku i właściwym zapisem; uzgodnić wartość
- [ ] `D29` P0 — Protokół utraty wartości maszyny. Odbiór: powiązać dokument z kartoteką majątku i właściwym zapisem; uzgodnić wartość
- [ ] `D30` P0 — Polisa i przelew ubezpieczenia za jeden miesiąc. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D31` P0 — Wyciąg: wypłata pożyczki. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D32` P0 — Wyciąg: spłata kapitału pożyczki. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D33` P0 — Wyciąg: odsetki. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D34` P0 — Wyciąg: opłata bankowa. Odbiór: zaimportować zgodny wiersz CSV, powiązać źródło i prawidłowy dekret; wykryć duplikat
- [ ] `D35` P0 — Potwierdzenie salda dostawcy. Odbiór: uzgodnić faktyczne saldo z księgą oraz dokumentem potwierdzającym
- [ ] `D36` P0 — Zestawienie bilansowe miesiąca, model dydaktyczny. Odbiór: uzgodnić bilans, wynik, bank i wszystkie źródła miesiąca przed zaliczeniem

## C. Integracja silnika i funkcji (24)

- [ ] `S01` P0 — Ujednolicić model stycznia i powiązania między dokumentami, zamiast dwóch równoległych ćwiczeń. Odbiór: Weryfikacja manifestu i mapy zależności każdego D01–D36; żadnego zastępczego miesiąca; test brakującego źródła.
- [x] `S02` P0 — Doprowadzić most faktur zakupowych do zgodności z kontami rzeczywistego manifestu. Odbiór: Faktura materiałów nie jest kosztem usługi; test D04 z właściwą dekretacją, zły dekret odrzucony. Odbiór techniczny 2026-12-01: rzeczywisty manifest tematu 96 (MD5 `d7dabc550d49d9ab85972058509a451c`), 11/11 testów pełnej ścieżki mostu zakupowego D04/D05/D08/D09, w tym prawidłowe powiązanie/dekret D04, odrzucenie kosztu usługi w odpowiedzi, wzorcu i audycie, duplikatu i braku źródła. Dowód Supabase `core-v3-s02-real-manifest-acceptance-20261201-d7dabc55`; cztery bloby identyczne w main i wdrożonym `853e666a3988475698a3ec7980b0a87e65a9a5f5` (Expo success). Odbiór dotyczy kryterium S02, nie testów sesji kursanta, całej regresji Node ani strony publicznej (odrębne Q01–Q04/Q23; odczyt strony niedostępny).
  - Częściowo 30.11: odrzucenie niejednoznacznego ID faktury przy powiązaniu, księgowaniu, kontroli i korekcie (`fb7dbdf`). Test lokalny izolowany 1/1; pełny odbiór D04 i rozrachunku nadal do wykonania.
- [x] `S03` P0 — Rozliczyć zaliczkę i fakturę końcową w jednym modelu. Odbiór: D11 i D13 połączone; brak podwójnego przychodu, prawidłowe saldo należności; test korekty. Odbiór techniczny 2026-12-01: rzeczywisty manifest tematu 96 (MD5 `d7dabc550d49d9ab85972058509a451c`), 13/13 testów ścieżki D11→D13→D15→D16→D17: zaliczka bez przychodu, pełny przychód tylko raz, prawidłowa należność i wyzerowanie zaliczki, korekta rzeczywistej faktury D15, częściowa wpłata, blokady duplikatu, brakującego lub wystornowanego źródła. Dowód Supabase `core-v3-s03-real-manifest-acceptance-20261201-d7dabc55`. 15/15 blobów porównanych z main i wdrożonym `e526457982d465ace89f15972b868d0c3865cfa3` (Expo success). Test JS w pamięci z adapterem ESM i deterministycznym UUID; nie pełny Node, sesja kursanta ani publiczny interfejs (odrębne Q).
  - Częściowo 30.11: D13 wymaga aktywnego, zgodnego zapisu i wiersza CSV zaliczki D11; storno zaliczki unieważnia zgodność (`fb7dbdf`). Test lokalny izolowany 1/1; pozostaje pełna kontrola salda należności i korekty D16.
- [ ] `S04` P0 — Sprawdzić rzeczywisty most pozostałych źródeł i podłączyć go do audytu miesiąca. Odbiór: Dane z dziennika, dokumentu i kartoteki zweryfikowane niezależnie, a nie sam quiz lub notatka; test storna i ponownego użycia źródła.
  - Częściowo 30.11: ponowne księgowanie korekty po stornie z zachowaniem historii (`4ed2e1b`); zakaz użycia dekretu oznaczonego innym Dxx także po utracie mapy (`42a3d48`, `1a1fb31`). Dwa testy lokalne izolowane 2/2; pełna integracja kartotek nadal otwarta.
- [ ] `S05` P0 — Ujednolicić kartotekę majątku z planem kont D01–D36. Odbiór: Zakup, umorzenie, utrata wartości, wartość bilansowa oraz brak podwójnego księgowania; test D06/D28/D29.
- [x] `S06` P0 — Zweryfikować wszystkie przelewy scenariusza i pełny eksport/import CSV. Odbiór: Zgodność ID, dat, kwot i dekretów, odrzucenie duplikatów i błędnego źródła; test storna. Odbiór techniczny 2026-12-01: 16/16 operacji bankowych z rzeczywistego chronionego manifestu tematu 96 (`d7dabc550d49d9ab85972058509a451c`), 11/11 testów całej ścieżki eksport CSV → import → własna próba dekretacji → aktywne księgowanie → audyt → storno → ponowne księgowanie. Odrzucono konflikty ID/kwot, brak źródła, błędne daty/konta, obce powiązania oraz podwójne księgowanie. Dowód Supabase `core-v3-s06-real-manifest-acceptance-20261201-d7dabc55`. Trzy użyte moduły zgodne z odczytanym main i wdrożonym `a730f01553280777f29ee40a92c3c0d5fea9fe02` (Expo success). Test JS w pamięci, nie pełna regresja Node ani zalogowany/publiczny interfejs (odrębne Q).
  - Częściowo 30.11: import CSV odrzuca konflikt powtórzonego ID w zapisanym banku, zamiast uznać go za prawidłowo pominięty (`29b124a`). Test lokalny izolowany 1/1; pozostaje pełny cykl wszystkich źródeł.
- [ ] `S07` P0 — Naprawić rozrachunki częściowe, zaliczki i korekty sald. Odbiór: Zgodne salda faktur i kont 201/202; możliwość niedopłaty i nadpłaty; brak podwójnego ujęcia.
- [ ] `S08` P0 — Przywrócić pełny model magazynu w tym samym biurze. Odbiór: PZ, RW, WZ, MM, stan ilościowy i wartościowy, brak ujemnych stanów bez uzasadnienia, test FIFO/średniej ważonej.
- [ ] `S09` P0 — Zintegrować listę płac z kartoteką i dziennikiem. Odbiór: Płaca brutto, netto, potrącenia i koszt; uzgodnienie z wypłatą i modelem D24–D26 bez udawania ustawowych stawek.
- [ ] `S10` P1 — Dokończyć zatrudnienie, czas pracy i dokumentację pracownika. Odbiór: Dwie fikcyjne osoby, umowy, ewidencja czasu, nieobecności i potrzebne formularze; poprawne walidacje.
- [ ] `S11` P1 — Dokończyć zakończenie zatrudnienia. Odbiór: Rozliczenie ostatniej płacy, urlopu, dokumentów i wyrejestrowania w ćwiczeniu; poprawne daty.
- [ ] `S12` P1 — Rozwinąć kartotekę środków trwałych o wiele składników z jednej faktury. Odbiór: Suma wartości kart odpowiada źródłu, brak podwójnej kapitalizacji; test błędnego podziału.
- [ ] `S13` P1 — Rozróżnić amortyzację bilansową i podatkową. Odbiór: Odrębne harmonogramy i uzasadnienia; aktualne oficjalne źródła, test początku i końca okresu.
- [ ] `S14` P1 — Dodać przypadki ulepszenia, likwidacji i sprzedaży majątku. Odbiór: Dokumenty i wyksięgowania, wynik i przepływ; test pełnego cyklu.
- [ ] `S15` P1 — Uzupełnić pojazdy, leasing i ograniczenia podatkowe. Odbiór: Aktualne na datę zasady, różne typy pojazdów i okresy; test rozliczenia faktury i wykupu.
- [ ] `S16` P1 — Rozbudować scenariusz pożyczki, odsetek i opłat. Odbiór: Kapitał nie jest kosztem ani przychodem, koszty finansowe i saldo długu uzgodnione; test rat.
- [ ] `S17` P1 — Dokończyć wariant straty, inwentaryzacji i niedoboru. Odbiór: Przyczyna, dokument, korekta, konsekwencje dla magazynu i wyniku; test ujemnego wyniku.
- [ ] `S18` P1 — Dokończyć rejestr VAT dla zwykłych i nietypowych dokumentów. Odbiór: Zakup/sprzedaż, korekty, zwolnienie, proporcja i import usług, kontrola z dziennikiem; oddzielić model bez VAT.
- [ ] `S19` P1 — Dodać praktyczne rozliczenie PIT/JDG i KPiR lub ryczałtu. Odbiór: Właściwa ewidencja, dochód/przychód, zaliczki oraz roczne uzgodnienie; zweryfikowane reguły dla roku.
- [ ] `S20` P1 — Dodać praktyczne rozliczenie CIT i różnic bilansowo-podatkowych. Odbiór: Wynik podatkowy odrębny od bilansowego, źródła i kontrola sum; test wariantów.
- [ ] `S21` P0 — Zamknąć cały fikcyjny miesiąc po wszystkich powiązaniach źródłowych. Odbiór: Zestawienie Wn/Ma, kontrola banku, rozrachunków, majątku, zapasów, wyniku i bilansu z manifestem; odmowa zaliczenia po usunięciu dowodu.
- [ ] `S22` P1 — Zamknięcie roku i przeniesienie sald. Odbiór: Korekty, rozliczenia międzyokresowe, inwentaryzacja, wynik, BO następnego roku; test przejścia okresu.
- [ ] `S23` P1 — Sprawozdania i raporty do pobrania. Odbiór: Bilans, RZiS, przepływy, zestawienie sald i źródła w spójnym modelu; poprawny eksport i druk.
- [ ] `S24` P1 — Szkoleniowy pakiet KSeF/JPK/UPO i kontrola rozliczeń. Odbiór: Właściwe wersje schematów i walidacja plików ćwiczeniowych, jednoznacznie fikcyjny UPO; żadnych rzeczywistych wysyłek.

## D. Formularze (16)

Każdy pakiet: aktualne oficjalne źródło i wersja dla okresu, pełny wymagany zakres pól, instrukcja i poprawny wypełniony przykład, ćwiczenie, klucz, walidacja, zapis/odczyt/druk jeżeli funkcja istnieje; tylko model edukacyjny. Istniejące karty rozbudować, nie dublować.

- [ ] `F01` P1 — VAT-R. Odbiór: Wszystkie aktualne strony/pola, rejestracja i aktualizacja, w tym brakujące strony 2–3.
- [ ] `F02` P1 — JPK_V7M/JPK_V7K. Odbiór: Wersje właściwe dla okresu, pola ewidencji/deklaracji, korekty i walidacja pliku.
- [ ] `F03` P1 — VAT-UE. Odbiór: Warianty transakcji i korekty oraz zgodność z rejestrem.
- [ ] `F04` P1 — KSeF. Odbiór: Aktualna struktura faktury, korekty, identyfikatory, tryby i przykładowe potwierdzenia.
- [ ] `F05` P1 — PIT-28. Odbiór: Aktualny wzór, przychód, stawki, odliczenia i kontrola sum.
- [ ] `F06` P1 — PIT-36. Odbiór: Aktualny wzór, dochód, zaliczki, załączniki i kontrola sum.
- [ ] `F07` P1 — PIT-36L. Odbiór: Aktualny wzór, dochód, zaliczki, załączniki i kontrola sum.
- [ ] `F08` P1 — PIT-11 i dokumenty płatnika. Odbiór: Aktualne wzory, źródła przychodów, kwoty płatnika i uzgodnienie listy płac.
- [ ] `F09` P1 — CIT-8 i potrzebne załączniki. Odbiór: Aktualny wzór, przejście od wyniku do podstawy, zaliczki i kontrola.
- [ ] `F10` P1 — ZUS ZUA/ZZA/ZWUA. Odbiór: Aktualne wzory, daty i kody, zgłoszenie oraz wyrejestrowanie.
- [ ] `F11` P1 — ZUS ZCNA/ZIUA. Odbiór: Aktualne wzory, komplet pól, zgłoszenie członka rodziny oraz poprawa identyfikatora.
- [ ] `F12` P1 — ZUS DRA/RCA/RSA. Odbiór: Aktualne wzory, wszystkie sekcje, raporty miesięczne, korekta i uzgodnienie.
- [ ] `F13` P1 — PCC-3, SD-Z2. Odbiór: Właściwe wersje, pola, terminy, przypadki wyjątków i fikcyjne wypełnienie.
- [ ] `F14` P1 — CEIDG-1, NIP-8, REGON, CRBR. Odbiór: Aktualne oficjalne formularze/procedury, zmiana danych i kontrola reprezentacji.
- [ ] `F15` P1 — PIT-38. Odbiór: Właściwy rok i wersja, koszty, przychody, przeniesienie strat i kontrola.
- [ ] `F16` P1 — OSS/IOSS, Intrastat i dokumenty celne. Odbiór: Właściwy okres, przykłady danych, warunki raportowania i walidacja; bez wysyłki.

## E. Testy i odbiór (24)

- [ ] `Q01` P0 — Sprawdzić dostęp zwykłego kursanta do wszystkich 100 tematów. Odbiór: Autoryzowane konto, 100/100 rzeczywistych odczytów i poprawne RLS.
- [ ] `Q02` P0 — Sprawdzić poprawność przejścia po zadaniach i pracy domowej. Odbiór: Błędna odpowiedź lub pusty szkic nie przepuszcza dalej; poprawne rozwiązanie zapisane i odczytane.
- [ ] `Q03` P0 — Przetestować tematy 1, 2 i 4 w rzeczywistym biurze. Odbiór: Uczeń wykonuje zadania w interfejsie, wynik utrzymuje się po odświeżeniu.
- [ ] `Q04` P0 — Przeprowadzić pełny praktyczny cykl D01–D36 na uprawnionym koncie. Odbiór: Rzeczywisty zapis przez RPC, wszystkie źródła, odczyt i zamknięcie bez ręcznego fałszowania postępu.
- [ ] `Q05` P0 — Sprawdzić izolację dwóch dedykowanych kont. Odbiór: A nie odczyta ani nie nadpisze B; kontrola uprawnień w bazie i interfejsie.
- [ ] `Q06` P0 — Sprawdzić wersjonowanie zapisu i konflikty dwóch sesji. Odbiór: Konflikt nie nadpisuje nowszej wersji; możliwość odzyskania szkicu.
- [ ] `Q07` P0 — Przetestować pełną drogę egzaminu. Odbiór: Egzamin dostępny dopiero po wymaganych 100 tematach i praktyce; zdanie i niezdanie, zapis wyniku.
- [ ] `Q08` P0 — Przetestować wydanie zwykłego autorskiego dyplomu. Odbiór: Dedykowany uprawniony test, prawidłowe dane, pobranie i wysyłka; bez fikcyjnego zaliczania rzeczywistego klienta.
- [ ] `Q09` P1 — Sprawdzić powtarzalność egzaminu i bank pytań. Odbiór: Losowanie, brak powtarzania w jednej próbie, jednoznaczne opcje, brak wycieku klucza w API egzaminu.
- [ ] `Q10` P1 — Sprawdzić formularze na dwóch kontach i konflikty zapisu. Odbiór: Poprawne wersje, zapis i odczyt, odrzucone nieuprawnione próby.
- [ ] `Q11` P1 — Przetestować Anielkę: Google Ads/Meta/AdSense. Odbiór: Pięć przypadków z istniejącego QA; wyjaśnienia i źródła, rozpoznawanie niejednoznaczności.
- [ ] `Q12` P1 — Przetestować Anielkę: majątek, płace, magazyn i zamknięcie. Odbiór: Rzeczywista odpowiedź na uprawnionej sesji, poprawna rachunkowość, bez samodzielnej zmiany danych.
- [ ] `Q13` P1 — Sprawdzić mobilny czytnik wszystkich 10 działów. Odbiór: Telefon: dostępne przyciski, tekst, przewijanie, odpowiedzi i prace domowe; bez poziomego overflow.
- [ ] `Q14` P1 — Sprawdzić mobilny symulator i formularze. Odbiór: Dotyk, klawiatura, tabele, eksport i obsługa błędów na małym ekranie.
- [ ] `Q15` P1 — Sprawdzić na komputerze program, biuro, formularze i dyplom. Odbiór: Chrome/Edge i inna dostępna przeglądarka; brak błędów konsoli blokujących naukę.
- [ ] `Q16` P1 — Sprawdzić bezpośrednie stare linki i Moje kursy. Odbiór: Wszystkie ścieżki prowadzą do aktualnego programu/tematu, bez zmiany innych kursów.
- [ ] `Q17` P0 — Sprawdzić ofertę, koszyk, cenę i uprawnienia do nauki. Odbiór: Publiczna oferta i checkout są zgodne z rzeczywistą zawartością; cena katalogowa 999 PLN i sprzedaż pozostają aktywne; bez realnych obciążeń testowych.
- [ ] `Q18` P1 — Sprawdzić potwierdzenia zamówienia, zwrot, fakturę i wiadomości. Odbiór: Sandbox/syntetyczne testy płatności i e-maili; trwałe potwierdzenie, brak duplikatów.
- [ ] `Q19` P1 — Sprawdzić prywatność, retencję, eksport i usunięcie danych. Odbiór: Kontrole tylko na dedykowanych danych i uprawnieniach; bez naruszania kont klientów.
- [ ] `Q20` P1 — Odtworzyć niezależną kopię bazy i materiałów. Odbiór: Test w osobnym bezpiecznym środowisku; odczyt i porównanie kontrolne, nie nadpisywać produkcji.
- [ ] `Q21` P1 — Recenzja merytoryczna przez kompetentnego księgowego. Odbiór: Udokumentowana rzeczywista recenzja zakresu; korekta błędów i aktualizacja źródeł; nie podszywać się pod eksperta.
- [ ] `Q22` P1 — Test nauki z początkującą osobą i odroczony sprawdzian. Odbiór: Rzeczywisty uczestnik, wyniki i poprawki materiałów; bez wymyślania opinii.
- [ ] `Q23` P0 — Uruchomić komplet regresji i zweryfikować publiczne wdrożenie Expo. Odbiór: Zielone odpowiednie testy, status deployment success, kontrola strony publicznej i zalogowanej.
- [ ] `Q24` P0 — Odbiór końcowy wszystkich punktów i zamknięcie QA. Odbiór: Wszystkie pozycje z dowodami, brak otwartych krytycznych usterek, raport i zatrzymanie automatyzacji po ukończeniu.

## Mapa istniejących otwartych wpisów QA (nie liczyć ich drugi raz)

- `launch-audit-promised-scope` — critical, open (stan startowy; sprawdzać aktualny stan w bazie).
- `anielka-ads-real-question-e2e` — high, blocked (stan startowy; sprawdzać aktualny stan w bazie).
- `assets-real-account-and-tax-scope` — high, open (stan startowy; sprawdzać aktualny stan w bazie).
- `core-v3-new-program-real-session` — high, blocked (stan startowy; sprawdzać aktualny stan w bazie).
- `core-v3-practice-1-2-4-runtime` — high, blocked (stan startowy; sprawdzać aktualny stan w bazie).
- `forms-full-coverage-pending` — high, open (stan startowy; sprawdzać aktualny stan w bazie).
- `forms-live-account-tests` — high, blocked (stan startowy; sprawdzać aktualny stan w bazie).
- `launch-audit-curriculum-progression` — high, open (stan startowy; sprawdzać aktualny stan w bazie).
- `launch-audit-independent-restore` — high, blocked (stan startowy; sprawdzać aktualny stan w bazie).
- `launch-audit-learning-outcome` — high, blocked (stan startowy; sprawdzać aktualny stan w bazie).
- `launch-audit-offer-legal-runtime` — high, open (stan startowy; sprawdzać aktualny stan w bazie).
- `simulator-complete-lifecycle-pending` — high, open (stan startowy; sprawdzać aktualny stan w bazie).
- `assets-coach-answer-verification` — medium, blocked (stan startowy; sprawdzać aktualny stan w bazie).
- `identity-family-vat-visual-completion-pending` — medium, open (stan startowy; sprawdzać aktualny stan w bazie).
- `launch-audit-legacy-direct-links` — medium, open (stan startowy; sprawdzać aktualny stan w bazie).

## Dziennik uruchomień

| Data | Punkty | Faktyczna poprawka / dowód | Test | Expo / blokada |
|---|---|---|---|---|
| 2026-11-30 | PLAN | Utworzono listę z bieżącego programu i manifestu; nie zaliczono punktów samym utworzeniem planu. | Odczyt bazy | Nie dotyczy |

| 2026-11-30 23:20 | S02, S03, S04 (2), S06 | Pięć poprawek kodu: `fb7dbdf`, `4ed2e1b`, `42a3d48`, `29b124a`, `1a1fb31`; pięć testów regresji w `271d90ae7d65b49c1f3c5026ad16a4a54e96e05d`. | 5/5 testów w izolowanym JS na dokładnym kodzie commitu 1a1fb31; uproszczona niezależna fikcyjna konfiguracja korekty. Pełny Node/E2E jeszcze niepotwierdzony. | Expo SUCCESS dla 271d90a (5 poprawek i testy); późniejsze wzmocnienie audytu 1a1fb31 oczekuje na potwierdzenie. Publiczny adres nieczytelny przez dostępne narzędzie; brak autoryzowanego E2E. S05 nadal otwarty. | 

| 2026-12-01 00:19 | S05 (2), S14 (2), S07 | 5 poprawek: jednoznaczność faktur zakupu/sprzedaży majątku, unikatowy ID dekretu również po stornie, dokładnie jedna sztuka i pełny numer inwentarzowy, zgodna data dekretu sprzedaży (kod `8f49c0c4bad9f5c46e94db53ffab7f980b84d961`, regresja `0e94b26150c036bca5cea6a0f070728d8afd64b1`); niejednoznaczny ID przelewu lub faktury nie pozwala zapisać rozrachunku (kod `1fc4b6198002ebc1968e756b723ae8924631a05c`, regresja `6af2f8a1630068ac9f6c13c9a4e9b8ac34b71f54`). | 52/52 izolowanych testów JS (51 testów majątku i 1 nowy rozrachunków, rzeczywiste moduły zależne, nie pełny Node/Expo E2E). | Expo pending dla `6af2f8a1630068ac9f6c13c9a4e9b8ac34b71f54`; publiczna oferta i /majatek-ksiegowy niedostępne dla narzędzia odczytu, brak autoryzowanej sesji. Poprzedni head 55f8cbb miał status error. D06/D28/D29: w chronionym modelu D28 używa innych kont i daty niż standardowa amortyzacja karty; integracja i utrata wartości pozostają otwarte, nie zmieniono wzorca. |

| 2026-12-01 01:17 | S05 (3), S07 (2) | 5 poprawek: kontrola pozycji i kwot faktury zakupowej majątku, rzeczywista data wystawienia/dostawy, zakaz dodatkowego aktywnego dekretu tej samej faktury (kod `f5f6959c56199610dc8f2a963837e31539e5472f`, regresje `da649c79904a518ef0fa0e55551f7997aca5287f`); kontrola zapisanych sum faktury przy rozrachunku i blokada niejednoznacznego ID wcześniejszego przypisania (kod `161495b6537bd4e0408ead160e7c494e649bb655`, regresje `0fd8dae238dbbe1890e24f15b1bd74897006992c`). | 60/60 izolowanych testów JS na zmienionych modułach (w tym 5 nowych; testy majątku i wybrany podzbiór rozrachunków, własny prosty adapter asercji JS, nie cały Node/E2E); zgodność 4 blobów z main potwierdzona. | Expo pending dla `0fd8dae`; wcześniejsze `6af2f8a` oraz `2e96584` mają status error. Nie udało się odczytać publicznej oferty ani /majatek-ksiegowy; brak autoryzowanej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, cena 999 PLN, published=true. D06/D28/D29 i pełna integracja S05/S07 nadal nieodebrane. |

| 2026-12-01 02:23 | S02 (2), S03, S04, S06 | Pięć niezależnych zabezpieczeń: zapis i kontrola faktury odrzucają powtórzone powiązanie Dxx (również z błędnym typem dowodu); kontrola faktury odrzuca nieunikatowy ID dekretu; D13 nie wykorzysta zaliczki D11 o nieunikatowym ID dekretu (kod `3defbbeca80d773d2722716424618a3554c25b98`); kontrola korekty odrzuca nieunikatowy ID również w historii (`6a28052720d2da22ec8b709ddd6b3f045a8c95ff`); kontrola mostu CSV odrzuca nieunikatowy ID dekretu bankowego (`8f6ccdfc54a6ac6faa40dad57bd3b228139dc250`). Pięć testów regresji `d59b0e093181d11e197ea00febb63e191df4cc01`. | 5/5 nowych izolowanych testów JS na faktycznych 15 modułach, z poprawnym i błędnym stanem syntetycznym; 4/4 blobów zgodnych z main. Nie pełny Node/Expo E2E. | Expo pending dla `d59b0e0`; wcześniejsze wdrożenia `0fd8dae` i `c10c7a8` error. Publicznej oferty i /majatek-ksiegowy nie można odczytać dostępnym narzędziem; brak autoryzowanej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, 999 PLN, published=true. Wszystkie pełne kryteria pozostają otwarte. |

| 2026-12-01 03:18 | S04 (3), D02, S05 | Pięć częściowych poprawek mostu pozostałych dowodów: unikatowy ID dekretu także w historii i brak drugiego zapisu przy konflikcie; odrzucenie obu powtórzonych powiązań; dowód bez księgowania nie może wskazywać dekretu; zakaz przejęcia dekretu oznaczonego mostem faktury/banku/korekty; powiązanie faktury majątku tylko z rzeczywistą jednoznaczną wystawioną fakturą zakupu o zgodnej dacie i kwocie. Kod `f297fe51d2bf185238d0a4d18fa954fc4372c79d`, testy `d83e3ec715eaa637767201708d6e2fe6291c379e`. | 7/7 izolowanych testów JS (5 nowych + 2 wcześniejsze), prawdziwe moduły, adapter asercji JS; nie pełny Node/E2E. Bloby main: 2/2 zgodne. | Expo pending dla `d83e3ec`; poprzedni `d59b0e0` i `4294486` error. Publiczna oferta i /majatek-ksiegowy niedostępne dla narzędzia odczytu, brak uprawnionej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, cena 999 PLN, published=true. Pełne kryteria pozostają otwarte. |

| 2026-12-01 04:22 | S02, S04, S03, S06, S05 | Pięć częściowych poprawek: zmiana faktury przypisanej do zaksięgowanego Dxx wymaga storna; odrzucenie sprzecznych deklaracji pochodzenia dekretu; D13 nie rozliczy D11 przejętego przez inny most (kod `d332be2c8734aadf5f88e55c887cac6c8b85d9e5`); konflikt nowych wierszy CSV usuwa cały konfliktowy ID z importu (`49a2897df645c30272a5dfcd797c3adf0adaa1dd`); D06 zgodne z modelem bez VAT, D28/D29 nie przyjmują faktury zakupu jako dowodu (`0110838d82c5de73f544217f2cab8074f6230ffb`). Testy `2c75ac32fb795eda77d2304d3c7d084dd957edd1`. | 5/5 nowych izolowanych regresji JS na dokładnych modułach z poprawnymi i błędnymi przypadkami; bloby main 4/4. Nie pełny Node/E2E. | Expo pending dla commitu testów; poprzednie d83e3ec i 08ff49f miały status error. Publiczna oferta oraz /majatek-ksiegowy niedostępne w narzędziu odczytu; brak uprawnionej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, cena 999 PLN, published=true. Nadal brak pełnego mostu kartotek D06/D28/D29 i pełnego odbioru kryteriów. |

| 2026-12-01 05:20 | D06, D28, D29, D07, D27 (S05, S08) | Pięć poprawek zależności rzeczywistych dowodów w chronionym modelu: D06 wymaga aktywnego dekretu wystawionej faktury zakupu, bez zastępczego zapisu ręcznego; D28 wymaga potwierdzonego nabycia i odpisu nie większego niż wartość początkowa; D29 wymaga potwierdzonego nabycia i amortyzacji oraz mieści się w wartości bilansowej; D07 wymaga zweryfikowanej faktury materiałów D04 i zgodnego przeniesienia 300→310; D27 wymaga aktywnego PZ i rozchodu nieprzekraczającego wartości przyjęcia. Kontrola ponownie ocenia powiązane źródła po stornie. Kod `6390cdbbeca0c473cd25b16877fc73645612ee15`, testy `391b1c19bc6ad911f953da4adb4145bcdf79b065`. | 5/5 izolowanych regresji JS na 5 rzeczywistych modułach, z niezależnymi fikcyjnymi kwotami, poprawnymi przypadkami i błędami; 2/2 bloby main zgodne. Nie pełny Node/E2E. | Expo pending dla commitu testów, poprzedni `2c75ac32` i head `2365b9ec` error. Publiczna oferta i logi Expo niedostępne przez narzędzie odczytu. Brak rzeczywistej sesji kursanta, pełnej integracji kartotek i ilościowego magazynu. 100 materiałów, 15 otwartych/zablokowanych QA, 999 PLN i published=true. Punkty pozostają otwarte. |

| 2026-12-01 06:23 | S06 (3), S04/S06, S21 | Pięć częściowych poprawek mostu bankowego: odrzucenie dekretu z obcym znacznikiem źródła, blokada drugiego aktywnego dekretu także ręcznego lub oznaczonego innym mostem, walidacja zakresu kwoty, jawny znacznik pochodzenia nowego dekretu i kontrola sprzecznego Dxx, odrzucenie uszkodzonych wierszy zamiast wyjątku w inspekcji mostu. Kod `14aad7a197cc64c542bd79058b62de48ee53a2b6`, testy `3d5263bf2c5b53b5a6b389ea9795e21cf34cb751`. | 5/5 nowych izolowanych regresji JS wykonanych na dokładnym kodzie mostu oraz rzeczywistych modułach simulator-core i lab-core-base; nie pełny Node/E2E. | Expo pending dla commitu testów; poprzedni `391b1c19` error. Publiczne adresy oferty i programu niedostępne dla narzędzia odczytu. Brak uprawnionej sesji i pełnego odbioru. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, 999 PLN, published=true. |

| 2026-12-01 — przebieg poranny | S21 (3), S06, S02 | Pięć częściowych poprawek zamknięcia: unikalny ID dekretu również w historii i szkicach; ograniczenie kwot wierszy i bezpieczne sumy groszy; unikalny ID CSV również poza bieżącym miesiącem; obowiązkowa identyfikacja dostawcy faktury zakupu; wstrzymanie wyniku i sum faktur przy konflikcie źródeł miesiąca/roku. Kod `086dda723557786d1ed8501441a6b58db1a80de8`, regresje `4df22b2d3886e6e1486c779f962aa7ed54cd4958`. | 5/5 nowych izolowanych regresji JS na rzeczywistych modułach i syntetycznym biurze: przed poprawką 0/5, po 5/5; potwierdzono 2/2 blobów w main. Nie pełny Node/E2E. | Expo pending dla commitu testów, poprzedni `3d5263bf` error. Adresy publiczne i logi Expo niedostępne dla narzędzia odczytu; brak autoryzowanej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, 999 PLN, published=true. Wszystkie pełne kryteria pozostają otwarte. |

| 2026-12-01 09:16 | S02, S03, S04 (3) | Pięć częściowych poprawek: faktury odrzucają nieliczbowe kwoty i brakujące wiersze dekretu; D13 odrzuca nieoznaczony konkurencyjny dekret D11 (`63f15e3d8bf893ef02865e9cc163e62a43035f55`); zapis korekty odrzuca zajęte źródło przez inny most, inspekcja korekty odrzuca obce znaczniki i konkurencyjne zapisy, inspekcja nie konwertuje tekstu na grosze i odrzuca brakujące wiersze (`f0d966d31f67d9ee82f4f12c1b7f8c37052da74a`). Testy `ce589a0e1ae16fa9cc1ead76ca148813eda16155`. | Przed zmianami 0/5, po 5/5 nowych izolowanych regresji JS na pięciu rzeczywistych modułach i dwóch fikcyjnych konfiguracjach; 3/3 blobów zgodnych z main. Pełny Node/E2E niepotwierdzony. | Poprzedni aktualny head `c2140960` Expo success; nowy commit testów Expo pending. Publiczna strona i /majatek-ksiegowy niedostępne dla narzędzia odczytu; brak autoryzowanej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, cena 999 PLN, published=true. Pełny odbiór S02/S03/S04 pozostaje otwarty. |

| 2026-12-01 10:17 | S02, S03, S04, S05, S06 | Pięć częściowych napraw: odrzucenie nieoznaczonego ręcznego dekretu przypisanego do źródła faktury; D13 wymaga wykorzystania zaliczki D11 i zgodnego salda 201 (`205ed13599e6b5072ba39c7f17c8c33b5d927c07`); pozostałe dowody odrzucają tekstowe kwoty i uszkodzone wiersze, D06 nie przejdzie przy konkurencyjnym roszczeniu innego mostu (`18cf8d30abf7a9f534e9735ab2dc6b6e243e16b8`); eksport CSV odrzuca kwoty przekraczające zakres importera (`8b50fade751fc5914ad1d1467d9b5b4700ed5598`). Regresje `5bb0574768a0a362ca572edb7a42096de32e6f22`. | 0/5 przed i 5/5 po zmianach w izolowanym JS na pięciu rzeczywistych modułach; potwierdzono 4/4 blobów na main. Pełna regresja Node i sesja kursanta niepotwierdzone. | Poprzedni `ce589a0` i zastany head `6225095` Expo success; commit testów `5bb0574` pending. Publiczna strona i /majatek-ksiegowy niedostępne dla narzędzia odczytu. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, cena 999 PLN, published=true. Wszystkie pełne kryteria pozostają otwarte. |

| 2026-12-01 11:18 | S02, S03, S04, S05, S06 | Pięć częściowych napraw: model faktury odrzuca nieaktualną kopię przy sprzecznym zapisanym źródle; D13 kontroluje pełny przychód na 700 (`2596248fc07593610b3fac59f019e9e3ad69f007`); lista dekretów nie sugeruje źródła przy konkurencyjnym roszczeniu; zakup majątku odrzuca drugi aktywny dekret z tym samym ID faktury również innego typu (`11c2743f1471e913d3a6611e883888a8b28b9832`); import CSV jawnie odrzuca uszkodzone ID istniejącego wyciągu (`d550de1a7c80866a3b5f6c4fe4c7c4deced55eaf`). Regresje `80fd8957e0ed551aef48ffac82767cf4229c752b`. | Przed 0/5, po 5/5 izolowanych testów JS na pięciu rzeczywistych modułach i fikcyjnych danych; 4/4 blobów zgodnych z main. Nie pełny Node/Expo E2E. | Poprzedni `5bb0574` Expo success; nowy commit testów Expo pending. Publiczna strona i /majatek-ksiegowy niedostępne w narzędziu odczytu; brak autoryzowanej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, cena 999 PLN, published=true. Pełne kryteria nadal otwarte. |

| 2026-12-01 12:24 | S02, S03, S04, S05, S06 | Pięć częściowych napraw: inny aktywny dekret z rzeczywistym ID faktury blokuje księgowanie, zmianę powiązania i audyt; D11 wymaga zgodnego wpływu na konto 130, nie tylko kredytu 840; suma aktywnych korekt zmniejszających nie może przekroczyć faktury pierwotnej, po stornie można ponownie rozliczyć; D06 wymaga kapitalizacji pełnej wartości zakupu na 010 i zobowiązania 202; błędny wiersz CSV z poprawnym, powielonym ID wyklucza cały konflikt zamiast częściowego importu. Kod i pięć regresji `2b972d858b20646654b6ef5f003a58f3fbece95d`. | Przed 0/5, po 5/5 izolowanych regresji JS na sześciu rzeczywistych modułach i fikcyjnych danych; 5/5 blobów zgodnych z main. Nie pełny Node/Expo E2E. | Poprzedni `80fd8957` Expo success; nowy commit Expo pending. Publiczna strona i /majatek-ksiegowy niedostępne w narzędziu odczytu; brak autoryzowanej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, 999 PLN, published=true. Pełne kryteria nadal otwarte. |

| 2026-12-01 13:19 | S02, S03, S04, S05, S06 | Pięć częściowych napraw: niezależna walidacja kont 300/202 faktury materiałów D04 i zakaz obcych kont w D13 (`e6826b479a8e3d9aa281a66f3820f548c2827074`); bezpieczne wyszukiwanie faktury pierwotnej przy pustym elemencie listy (`5095f3a8b299d96577e8467e9a15af34bf4e342f`); D28 wymaga zgodności kwoty amortyzacji z dowodem (`eb0e9b09354ca5034788dbd116ca985776354f36`); nieprawidłowa liczba kolumn CSV nie ukrywa powielonego ID (`5ec6859912555030ed40dd39b837121ffeaf2c14`); regresje `5da8096c1ec4c17370c7f3e0d5e24d7bc69dd014`. | 0/5 przed, 5/5 po zmianach w izolowanym JS na sześciu rzeczywistych modułach i fikcyjnych danych; 5/5 blobów zweryfikowanych na main. Pełny Node/E2E niepotwierdzony. | Poprzedni `2b972d85` i zastany head `3b9c419` Expo success; nowy commit Expo pending. Publiczne trenerki.com i oferta niedostępne dla narzędzia odczytu; brak autoryzowanej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, 999 PLN, published=true. Pełne kryteria nadal otwarte. |

| 2026-12-01 14:21 | S02, S03, S04, S05, S06 | Pięć częściowych napraw: D04 nie dopuszcza przeciwstawnych obrotów na 300 i 202; D11 odrzuca obce konta i przeciwstawne obroty 130/840 (`33744efa711d02d528446c3eb19891aabe6f8534`); korekta zmniejszająca odrzuca przeciwny zapis na koncie rozrachunkowym (`a0099bd331fb924e81ec1ec2cb4a976e929853ae`); D29 wymaga zgodności kwoty odpisu z dokumentem (`9000deeae4172f63f0ac8988064972a0e880af57`); import CSV odrzuca niekanoniczne ID istniejącego wyciągu (`09caad687aa6fcdfbaebf06866d476f41ed15c16`); regresje `a4a86b07e4f2e11647df7439919c1e545230d5f3`. | Przed 0/5, po 5/5 nowych izolowanych regresji JS na sześciu rzeczywistych modułach i fikcyjnych danych; 5/5 blobów zweryfikowanych na main. Nie pełny Node/E2E. | Poprzedni `5da8096c` i zastany head `741d079` Expo success; nowy commit Expo pending. Publiczny trenerki.com i oferta niedostępne dla narzędzia odczytu; brak autoryzowanej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, 999 PLN, published=true. Pełne kryteria nadal otwarte. |

| 2026-12-01 15:23 | S02, S03, S04, S05, S06 | Pięć częściowych napraw: aktywne bezpośrednie roszczenie Dxx blokuje zmianę powiązania faktury; D13 odrzuca przeciwstawne obroty przychodu 700 i zaliczek 840 (`702111983acc6fc742fadc08ad1e17cf93bdff45`); uszkodzony element listy dekretów blokuje korektę z kodem błędu, zamiast awarii (`ba1f74b1854a56f7b53d5b4fe0d99e646a366221`); D28 nie dopuszcza przeciwstawnego obrotu 070 (`a672015de7e4991768e1548f91b9272dfcc1a830`); import CSV odrzuca nieprawidłowe daty i kwoty zapisanych pozycji bankowych (`a851ca6b639b5f4dd86326cb0ffdf7eb44f9587c`). Testy `8369e03c25d0a09952d5e4dc8d95116e8906531e`. | Przed 0/5, po 5/5 nowych izolowanych regresji JS na sześciu rzeczywistych modułach z fikcyjnymi danymi; 5/5 blobów zgodnych z main. Pełny Node/E2E niepotwierdzony. | Poprzedni `a4a86b07` i zastany head `f02a5a02` Expo success; nowy commit Expo pending. Publiczna strona i adres oferty nieczytelne w narzędziu odczytu; brak autoryzowanej sesji kursanta. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, 999 PLN, published=true; bez zmian w bazie. Pełne kryteria pozostają otwarte. |

| 2026-12-01 16:21 | S02, S03, S04, S05, S06 | Pięć częściowych napraw: uszkodzony dziennik blokuje powiązanie, księgowanie i audyt faktur; D13 odrzuca sztuczne przeciwstawne obroty należności 201 ponad wartość faktury i zaliczki (`563858137bb6b9a510842ee898e3f8a58588a4e1`); uszkodzony dziennik blokuje zapis i listę kandydatów pozostałych źródeł; D29 odrzuca przeciwstawny obrót 079 (`47fd202d29f0adf902a38e1a3fc0c0e497b6828b`); CSV odrzuca nieprawidłowy opis zapisanej operacji (`e8558ed507634311f6c1fb6838b60102886aa374`). Regresje `a9700b768351adc3e7bbd87c2b3cf479bbf06c70`. | Przed 0/5, po 5/5 izolowanych regresji JS na rzeczywistych modułach, fikcyjnych danych i adapterze asercji; 4/4 blobów zgodnych z main. Pełna regresja Node/E2E i zgodność D13 z chronionym manifestem niepotwierdzone. | Poprzedni `8369e03c` Expo success; nowy commit Expo pending. Publiczne trenerki.com oraz adres kursu niedostępne dla narzędzia odczytu, brak autoryzowanej sesji. Baza odczyt: 100 materiałów, 15 otwartych/zablokowanych QA, 999 PLN, published=true. Brak zmian w bazie; pełne kryteria nadal otwarte. |

| 2026-12-01 17:19 | S02, S03, S04, S05, S06 | Pięć częściowych napraw: odczyt modelu faktury odrzuca uszkodzony dziennik, D13 bez zaliczki wymaga dokładnych obrotów 201 (`882c51b457cc1a4a3690b7a359370bfbedd3a29f`); ręczny dekret z ID rzeczywistej faktury lub banku nie jest kandydatem innego źródła, D06 odrzuca obce konta i przeciwstawne obroty 010/202 (`142253d182dc995d064fdad40b2bccc3d2a23132`); spójna walidacja znaków sterujących opisu CSV przed importem i eksportem (`f2d08682fb459bc139aa241efbf77fe824216464`, `e4194780e83437a97a354e90acba5196a0116a64`). Regresje `cdd7c71e4e1f110fdc32096a75a7201ba545f140`. | Przed 0/5, po 5/5 izolowanych regresji JS na pięciu rzeczywistych modułach, fikcyjnych danych i adapterze asercji; 5/5 blobów potwierdzonych na main. Pełny Node/E2E i zgodność z chronionym manifestem niepotwierdzone. | Poprzedni `a9700b76` Expo success, nowy commit: pending. Publiczny trenerki.com i strona workflow nieczytelne w narzędziu odczytu; brak autoryzowanej sesji. Baza: 100 materiałów, 15 otwartych/zablokowanych QA, 999 PLN, published=true. Bez zmian w bazie; kryteria pełnego odbioru pozostają otwarte. |

| 2026-12-01 17:54 | T003 | Porządkowanie pełnego materiału: poprawione odwołanie do tematów 4 i 5, usunięta wewnętrzna instrukcja QA z warsztatu dla kursanta, doprecyzowane kryteria dwóch prac domowych. Kopia całego poprzedniego wiersza: `core-v3-t003-20261201-owner-acceptance-cleanup-b4c126a3`. | Odczyt po zapisie: MD5 materiału `dcc6e676112aa3e902eb847d6571563d`, 8/8 oryginalnych ćwiczeń zachowane, 4 prace domowe, wszystkie 4 zmiany potwierdzone; 8/8 pytań nie ma identycznych odpowiedników w innych tematach. Brak testu sesji kursanta i pełnego odbioru. | Zmiana treści w produkcyjnym Supabase, niepotwierdzona w publicznym interfejsie. Cena, sprzedaż i dane klientów niezmieniane. Reguły odbioru etapowego zapisane w `b4c126a34b4674e8f7f66bb0e10ddcb57cc24619`. |

| 2026-12-01 18:45 | S02 | Zamknięto kryterium techniczne mostu faktur zakupowych po wcześniejszych naprawach, bez zbędnego ponownego przepisywania kodu. Wykorzystano rzeczywisty chroniony manifest (bez ujawniania jego wartości) i aktualne moduły JS. Dowód `core-v3-s02-real-manifest-acceptance-20261201-d7dabc55`. | 11/11 testów: 36 dokumentów/pozycji wzorca, D04 poprawne powiązanie i zapis, audyt, odrzucenie duplikatu, błędnego konta we wzorcu, dzienniku i odpowiedzi, braku źródła; D05/D08/D09 poprawny zapis i audyt. Testy w pamięci z adapterem import/export, bez rzeczywistych kont. 4/4 blobów zgodne z wdrożonym SHA. | Expo success dla `853e666a3988475698a3ec7980b0a87e65a9a5f5`; bez nowej zmiany logiki. Strona publiczna nieczytelna dla narzędzia, pełny Node i zalogowane E2E pozostają otwarte. Zapisano wyłącznie dowód QA, nie zmieniano ceny, sprzedaży ani danych klientów. |

| 2026-12-01 | S03 | Odbiór techniczny istniejącego mostu zaliczki i faktury końcowej z korektą i wpłatą; rzeczywisty chroniony manifest tematu 96, bez ujawniania kluczy. Dowód `core-v3-s03-real-manifest-acceptance-20261201-d7dabc55`. | 13/13 po dodaniu deterministycznego adaptera UUID do środowiska testowego (pierwszy przebieg 12/13 z brakiem crypto w adapterze). D11/D13: salda 130/840/700/201, brak podwójnego przychodu; D16 powiązany z D15, D17 częściowa zapłata; brak źródła, storno i duplikaty odrzucone. 15/15 blobów zgodnych z main. | Expo success `e526457982d465ace89f15972b868d0c3865cfa3`. Bez nowej zmiany logiki, zapis dowodu QA. Pełny Node, sesja i publiczny interfejs niepotwierdzone. Nie zmieniano ceny, sprzedaży, płatności ani danych klientów. |

| 2026-12-01 | S06 | Pełny odbiór techniczny banku: 16/16 wierszy rzeczywistego manifestu, eksport/import oraz księgowanie i kontrola każdego przelewu. Wykorzystano wcześniejsze poprawki bez zbędnej zmiany kodu. Dowód `core-v3-s06-real-manifest-acceptance-20261201-d7dabc55`. | 11/11 testów JS: zgodność ID/dat/kwot, brak podwójnego importu i księgowania, odrzucone błędne źródła i konta, storno unieważnia dowód, ponowny dekret zachowuje historię. Trzy bloby porównane z aktualnym main. | Expo success dla `a730f01553280777f29ee40a92c3c0d5fea9fe02`; bez zmian logiki, wyłącznie zapis dowodu QA. Brak pełnej regresji Node i rzeczywistej sesji/publicznego UI, odrębne punkty pozostają otwarte. Cena, sprzedaż i dane klientów niezmieniane. |

**Licznik bieżący:** 3/200 punktów odebranych wg pełnych kryteriów; 90 częściowych poprawek technicznych udokumentowanych w tym pliku. Nie zaliczać częściowej poprawki jako całej pozycji.
