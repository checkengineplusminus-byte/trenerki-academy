# Przegląd zgodności Trenerki.com z obowiązującą checklistą

## 4 grudnia 2026 — narzędzie zdjęć i ponowna kontrola usterek technicznych

Adrian ponownie potwierdził obowiązującą zasadę: zdjęcia i okładki generujemy wyłącznie w ChatGPT przez `image_gen`. Wpisano ją do `AGENTS.md`, standardu v2.2 i norweskiej checklisty. Metryka „generated_inhouse” bez dowodu narzędzia nie zamyka odbioru. Pierwsza próba użycia innego generatora została odrzucona przed utworzeniem obrazu; nie stanowi materiału Trenerki. Produkcję nowych zdjęć wznowiono bezpośrednio w ChatGPT.

Usunięto rozbieżności trzech kontroli technicznych. Test eksportu obejmuje wszystkie 83 zwykłe oferty wraz z AI i księgowością, sprawdza unikatowość plików, zgodność SHA-256 z wcześniejszym odbiorem wizualnym oraz odnotowany brak twarzy. Uzupełniono brakujące przypisanie ikon zastępczych trzech kursów językowych. Menu administratora otrzymało jednoznaczne nazwy dostępności. Testy kart podarunkowych korzystają z tych nazw i uwzględniają zachowanie aktywnej zakładki konta. Test AutoCAD odróżnia bieżący komunikat od historii poleceń. Nie usuwano kontroli ani nie oznaczano ich jako pominiętych.

- Pełny test AutoCAD w Chromium przy 1440 i 390 px przeszedł 30 lekcji, błędne i poprawne odpowiedzi, warsztat geometrii, ponowne wejście, egzamin próbny i widok dyplomu. Konta, odpowiedzi API i dokument były testowe, więc wynik nie zamyka odbioru merytorycznego ani procesu rzeczywistego dyplomu.
- Przeglądarkowa próba kart podarunkowych przeszła wystawienie pakietu, blokadę dwukliku, błąd i ponowienie, zachowanie identyfikatora po przeładowaniu, pobranie PDF, ponowienie wysyłki, ekran mobilny, kody TA/TW oraz powrót po zalogowaniu bez automatycznego odebrania karty. Wszystkie karty, konta, API, PDF i wiadomości były symulowane.
- Zakończyły się poprawnie 73 kontrole źródłowe logowania, nawigacji, księgowości i gotowości egzaminu. Audyt zasobów potwierdził poprawność wszystkich 100 plików, w tym 83 okładek. Są to kontrole techniczne, a nie nowy odbiór treści zdjęć ani dowód ich generatora.
- W produkcyjnej bazie wykonano z wycofaniem transakcji testy zakupu wszystkich ośmiu kursów norweskich oraz formularzy i oceny praktyki. Potwierdzono NOK, błędną walutę i kupującego, ponowienia, duplikaty, dostęp po płatności, zwrot i ponowione zdarzenie. Sprawdzono wgranie do właściwego kursu, brak podpisu, niezgodną tożsamość, 64 kombinacje nieprawidłowych danych, prywatność i wydanie dokumentu dopiero po obu wymaganych częściach. Nie obciążono karty, nie wysłano wiadomości i nie zachowano danych prób.
- Po testach w bazie pozostało osiem zamkniętych norweskich ofert, zero zamówień norweskich oraz 40 istniejących zdjęć w dwóch lekcjach SJA. Polski sklep, wcześniejsze dostępy i postępy pozostają zachowane. Nie uruchamiano automatycznej produkcji treści.

Pełny odbiór pozostaje otwarty. Obrazy ChatGPT powstające w bieżącej pracy wymagają osobnego obejrzenia, przypisania do lekcji i zapisania w chronionej bazie. Samo wygenerowanie pliku nie zamyka lekcji ani kursu. Nadal brakuje pełnych mediów większości lekcji, indywidualnych pięciu rund oraz wszystkich końcowych prób wymaganych przez standard.

## 4 grudnia 2026 — wejścia do wszystkich kursów i utrata wyboru podczas logowania

Odtworzono utratę wyboru kursu na stronie konta. Kliknięcie aktywnej zakładki „Konto prywatne” zmieniało adres z `/konto?course=word-skroty&next=kup&ref=TA123456789ABC` na `/konto`. Po takim przejściu brakowało informacji potrzebnej do powrotu do wybranego zakupu. Poprawiono obsługę zakładek prywatnej i firmowej, zachowując identyfikator kursu, kod polecenia, język i kontekst praktyki. Rozszerzono istniejące pełne przejście przeglądarki na zakup i otwieranie wszystkich kupionych kursów, aby przy wejściu pobierać aktualną wersję strony po wdrożeniu.

- W rzeczywistej przeglądarce Chrome otwarto wszystkie 84 publiczne strony programów w polskim katalogu. Na istniejącej zalogowanej sesji otwarto ekrany zakupu i nauki wszystkich 83 zwykłych kursów. Księgowość poprawnie prowadziła do własnego programu. Osobno sprawdzono publiczną stronę Driving Academy.
- Otworzono wszystkie 24 publiczne programy norweskie, osiem kursów w trzech językach. Wszystkie osiem ofert w bazie miało status `closed`, zgodny z wcześniejszym warunkiem pełnego odbioru przed sprzedażą.
- Produkcyjne zapytanie o cenę zwróciło poprawną kwotę dla wszystkich 83 opublikowanych polskich kursów, w tym 80 płatnych i trzech darmowych.
- Po poprawce lokalny eksport Expo przeszedł 166 prób przeglądarkowych, po 83 kursy w Chromium przy 1440 i 390 px. Każda próba obejmowała stronę programu, prywatną i firmową zakładkę konta, logowanie oraz powrót do tego samego kursu. W płatnych ofertach sprawdzono kwotę, wymagane potwierdzenia, błąd operatora płatności, ponowienie i przejście do zastępczego ekranu płatności. W darmowych ofertach sprawdzono odebranie kursu. Konta, API i płatności w tych 166 próbach były symulowane. Nie wykonano rzeczywistego obciążenia karty.
- Zakończyły się poprawnie 43 kontrole regresji wejścia do nauki, sesji i księgowości oraz kontrole nawigacji i wyszukiwania kursów. Nowy test powtarzalny jest w `scripts/test-course-purchase-entry-browser.mjs`.

Ten zapis dotyczy działania wejść i zakupu. Pozostałe wymagania odbioru treści, mediów i dyplomów zachowują stan opisany poniżej.

Stan kontroli z 3 grudnia 2026. Pełny odbiór wszystkich kursów pozostaje otwarty.

Poprawki menu i obrazów zostały opublikowane w wersji 509514f61eda071864257ede2e00865ee5eecccd. Wdrożenie Expo zakończyło się poprawnie. Odczyt z publicznej strony potwierdził zgodność sum SHA-256 wszystkich 100 sprawdzanych plików WebP z zatwierdzonymi plikami.

Zakres obejmuje 83 opublikowane oferty, 2525 lekcji zwykłych kursów, 100 tematów podstawowego programu księgowości oraz 8 norweskich programów po 30 lekcji w językach nb, pl i en. Encyklopedia księgowości ma oddzielnie 100000 rekordów, z których 99895 ma status outline. Te rekordy nie są doliczane do ukończonych lekcji programu.

| Kontrola | Wykonanie i wynik |
| --- | --- |
| Publiczne adresy | 140 adresów, 140 poprawnych odpowiedzi HTTP. Potwierdzono dostępność adresów. |
| Wejścia na istniejącym koncie | Otworzono rzeczywiste widoki 82 zwykłych kursów oraz podstawowy program i temat księgowości. Nie zmieniano zapisanych postępów tego konta. |
| Pierwsze lekcje i przejścia | 81 kursów na komputerze i 81 w widoku mobilnym przeszło pierwsze ćwiczenie, przejście do drugiej lekcji i powrót. Materiały pobrano z bazy. Warstwa konta i zapisu była symulowana w lokalnym teście przeglądarkowym. |
| Układ katalogu | Chromium, szerokości 390, 820, 1100, 1440, 1600 i 1920 px. To sześć rozmiarów okna jednego silnika przeglądarki. |
| Obrazy katalogu | Przygotowano 41 polskich i 8 norweskich okładek bez widocznych twarzy. Sprawdzono 83 polskie obrazy oraz 16 wariantów rozmiaru okładek norweskich. Przegląd wizualny wykonany modelowo jest powiązany z sumą SHA-256 pliku. |
| Zdjęcia wewnątrz SJA | Zastąpiono 16 obrazów zawierających twarze, także w tle. Ponowny odczyt z produkcyjnej bazy potwierdził dokładne sumy SHA-256 wszystkich 16 plików. Identyfikatory i liczba zdjęć pozostały zachowane. |
| Teoria jazdy — pierwsza pomoc | Zastąpiono zdjęcie z twarzami własnym obrazem dłoni ćwiczących na fantomie. Usunięto poprzedni plik, zachowano treść i pytania. Pozostałe 18 zdjęć tego programu pochodzi ze źródeł zewnętrznych i nie spełnia wymogu własnej produkcji. |
| Menu | Katalog otwiera się bez dużego banera. Jeden zestaw kategorii, wyszukiwarka i zwykła karta Driving Academy. Usunięto powielony skrót Driving Academy ze wspólnego menu. |
| Katalog na produkcji | Chromium, dwa rozmiary okna 390 i 1440 px. Poprawne wczytanie okładki Excel, wyszukanie Driving Academy, filtrowanie Budownictwa, rozwinięcie 84 kart i wejście na program Driving Academy. To testy widoków przeglądarki, nie fizycznych urządzeń. |
| Excel | Usunięto powieloną okładkę z pierwszego widoku nauki, w którym jest już interfejs programu. |
| Regresje | 44 testy postępów, gotowości egzaminu, księgowości, rynku norweskiego i praktyki SJA oraz 7 testów metodologii AutoCAD zakończone poprawnie. Dodatkowo 128 prób przeglądarkowych na danych ćwiczebnych, obejmujących 64 scenariusze w widoku komputerowym i mobilnym. |

W każdej z 2525 zwykłych lekcji sprawdzono strukturę danych, obecność wyjaśnień, ciekawostek, pracy domowej, klucza pytań i dostępnych referencji do mediów. Identyfikatory lekcji są ciągłe, a indeksy poprawnych odpowiedzi mieszczą się w wariantach. Pełna weryfikacja merytoryczna każdego zdania i wszystkich ćwiczeń pozostaje do wykonania.

W zapisanych materiałach zwykłych kursów nie ma kompletu 20 fotografii przypisanego do którejkolwiek lekcji. Takie zestawy istnieją w dwóch lekcjach norweskiego SJA. Pełny standard fotografii oraz realistycznych animacji wymaga dalszego opracowania. Schematy SVG i animacje izometryczne pozostają opisane zgodnie z ich rzeczywistym rodzajem.

Pozostają do wykonania pełne przejścia wszystkich lekcji i egzaminów, pięć rund uczeń → nauczyciel → krytyk na lekcję, kontrole merytoryczne oraz testy na dziesięciu wymaganych środowiskach. Testy fizycznych urządzeń i pozostałych silników przeglądarek pozostają otwarte.

| Kurs | Lekcje programu | Zestawy ≥20 zdjęć w lekcjach | Zapisany szacunek nauki | Obowiązkowe końce etapów w metadanych |
| --- | --- | --- | --- | --- |
| AI bez tajemnic — od pierwszego pytania do samodzielności | 32 | 0/32 | 600 min, szacunek | 8 |
| Angielski na budowie — od zera, krok po kroku | 30 | 0/30 | 1050 min, szacunek | 0 |
| Obsługa apartamentów premium | 30 | 0/30 | 1060 min, szacunek | 0 |
| Consafe Astro WMS — magazyn i automatyka | 30 | 0/30 | 650 min, szacunek | 0 |
| AutoCAD — skróty i komendy w praktyce | 30 | 0/30 | 650 min, szacunek | 0 |
| Axapta (Dynamics AX) i Dynamics 365 SCM — magazyn od zera | 30 | 0/30 | 650 min, szacunek | 0 |
| BDO dla małego e-commerce | 30 | 0/30 | 1090 min, szacunek | 0 |
| Bednarstwo od podstaw — beczki i drewniane naczynia | 30 | 0/30 | 810 min, szacunek | 0 |
| Bądź bliżej swojego dziecka | 30 | 0/30 | 1150 min, szacunek | 0 |
| Blue Yonder WMS — magazyn, ludzie i automatyzacja | 30 | 0/30 | 650 min, szacunek | 0 |
| Lepszy brygadzista — zespół, tempo i jakość | 30 | 0/30 | 680 min, szacunek | 0 |
| Ciesielstwo — przygotowanie teoretyczne do egzaminu czeladniczego | 63 | 0/63 | 485 min, szacunek | 0 |
| Dostępne PDF i materiały cyfrowe | 30 | 0/30 | 1150 min, szacunek | 0 |
| Organizacja małego hoteliku dla kotów | 30 | 0/30 | 1060 min, szacunek | 0 |
| Ekonomia domowa — budżet, wydatki i zadłużenie | 30 | 0/30 | 1150 min, szacunek | 0 |
| Excel — kompletny kurs od podstaw do eksperta | 30 | 0/30 | 650 min, szacunek | 0 |
| Promocja firmy w Facebook Ads i Instagramie | 30 | 0/30 | 920 min, szacunek | 0 |
| Organizacja stoiska na festynie | 30 | 0/30 | 1090 min, szacunek | 0 |
| Garncarstwo od podstaw — glina i koło garncarskie | 30 | 0/30 | 1050 min, szacunek | 0 |
| Gontarstwo od podstaw — drewniane pokrycia dachowe | 30 | 0/30 | 1050 min, szacunek | 0 |
| Promocja firmy w Google Ads od podstaw | 30 | 0/30 | 920 min, szacunek | 0 |
| GPSR dla rękodzielników | 30 | 0/30 | 1090 min, szacunek | 0 |
| Infor CloudSuite WMS — profesjonalna gospodarka magazynowa | 30 | 0/30 | 650 min, szacunek | 0 |
| Introligatorstwo od podstaw — ręczna oprawa książek | 30 | 0/30 | 1050 min, szacunek | 0 |
| Jak kupić samochód i nie żałować | 30 | 0/30 | 730 min, szacunek | 0 |
| JESTEM EKO — żyj świadomie, segreguj mądrze | 30 | 0/30 | 650 min, szacunek | 0 |
| Kaletnictwo od podstaw — torby, paski i portfele | 30 | 0/30 | 980 min, szacunek | 0 |
| Dotacje i rozliczenia KGW | 30 | 0/30 | 1090 min, szacunek | 0 |
| Organizacja budowy — decyzje, zespół i harmonogram | 30 | 0/30 | 1060 min, szacunek | 0 |
| Kołodziejstwo od podstaw — drewniane koła dawnych wozów | 30 | 0/30 | 760 min, szacunek | 0 |
| Pierwsze zlecenie w małej firmie sprzątającej | 30 | 0/30 | 1150 min, szacunek | 0 |
| Kowalstwo od podstaw — ogień, stal i tradycja kuźni | 30 | 0/30 | 650 min, szacunek | 0 |
| Kryzys po czterdziestce — finanse w okresie zmian | 30 | 0/30 | 1150 min, szacunek | 0 |
| Księgowość od podstaw | 100 | 0/100 | Osobny program | 10 działów, odbiór etapów otwarty |
| Bądź lepszą mamą — bliskość, spokój i zaufanie | 30 | 0/30 | 1150 min, szacunek | 0 |
| Bądź lepszym cukiernikiem | 50 | 0/50 | 2200 min, szacunek | 0 |
| Bądź lepszym kucharzem | 30 | 0/30 | 1050 min, szacunek | 0 |
| Bądź lepszym szefem — codzienna praktyka | 30 | 0/30 | 1150 min, szacunek | 0 |
| Bądź lepszym tatą — obecność, rozmowa i zaufanie | 30 | 0/30 | 730 min, szacunek | 0 |
| Ludwisarstwo od podstaw — dzwony i tradycyjne odlewnictwo | 30 | 0/30 | 980 min, szacunek | 0 |
| Manhattan Active Warehouse Management — procesy magazynowe | 30 | 0/30 | 650 min, szacunek | 0 |
| Zawsze mierz ponad swoje siły — nawet bez szkoły | 30 | 0/30 | 1050 min, szacunek | 0 |
| Młynarstwo od podstaw — od ziarna do mąki | 30 | 0/30 | 980 min, szacunek | 0 |
| Wybuduj mocny charakter i bądź stanowczy | 30 | 0/30 | 1050 min, szacunek | 0 |
| Nie lubię ludzi — jak to zmienić? | 30 | 0/30 | 1050 min, szacunek | 0 |
| Nie wyrzucaj jedzenia — gotuj z tego, co masz | 30 | 0/30 | 1150 min, szacunek | 0 |
| Niemiecki na budowie — od pierwszego słowa | 30 | 0/30 | 980 min, szacunek | 0 |
| Norweski na budowie — od zera do pierwszego dnia pracy | 30 | 0/30 | 1500 min, szacunek | 0 |
| Obowiązki domowe — dom, który działa | 30 | 0/30 | 730 min, szacunek | 0 |
| Dokumentowanie usterek mieszkań | 30 | 0/30 | 1150 min, szacunek | 0 |
| Ongoing WMS — magazyn, e-commerce i 3PL w Skandynawii | 30 | 0/30 | 650 min, szacunek | 0 |
| Codzienne wsparcie osób starszych | 30 | 0/30 | 980 min, szacunek | 0 |
| Oracle Warehouse Management Cloud — procesy magazynowe | 30 | 0/30 | 650 min, szacunek | 0 |
| Uzależnienie bliskiej osoby — wsparcie i ochrona siebie | 30 | 0/30 | 1150 min, szacunek | 0 |
| Pierwsza pasieka — plan sezonu | 30 | 0/30 | 1150 min, szacunek | 0 |
| Petsitter kotów — odpowiedzialna opieka | 30 | 0/30 | 1060 min, szacunek | 0 |
| Plecionkarstwo od podstaw — kosze z wikliny | 30 | 0/30 | 760 min, szacunek | 0 |
| Jak wspierać dziecko w nauce i odrabianiu lekcji | 30 | 0/30 | 1150 min, szacunek | 0 |
| Powroźnictwo od podstaw — tradycyjne liny i powrozy | 30 | 0/30 | 980 min, szacunek | 0 |
| Poznaj siebie — odkryj swoje mocne strony | 30 | 0/30 | 1050 min, szacunek | 0 |
| Rodzice na 50 procent — dobra opieka naprzemienna | 30 | 0/30 | 1060 min, szacunek | 0 |
| Rymarstwo od podstaw — uprzęże i wyroby skórzane | 30 | 0/30 | 980 min, szacunek | 0 |
| SAP EWM — od pierwszego skanu do obsługi procesów magazynowych | 30 | 0/30 | 650 min, szacunek | 0 |
| SAP Transportation Management — planowanie transportu TMS | 30 | 0/30 | 650 min, szacunek | 0 |
| Sitarstwo od podstaw — ręczne wykonywanie sit | 30 | 0/30 | 1150 min, szacunek | 0 |
| Snycerstwo od podstaw — ornament i rzeźba w drewnie | 30 | 0/30 | 1150 min, szacunek | 0 |
| Bądź lepszym Świętym Mikołajem | 30 | 0/30 | 730 min, szacunek | 0 |
| Podstawy szewstwa — ocena i naprawa obuwia | 30 | 0/30 | 1150 min, szacunek | 0 |
| Tkactwo ręczne od podstaw — krosno i dawne tkaniny | 30 | 0/30 | 1150 min, szacunek | 0 |
| Transport i logistyka — zostań dobry w planowaniu dostaw | 30 | 0/30 | 1060 min, szacunek | 0 |
| Trawnik — jestem swoim ogrodnikiem | 30 | 0/30 | 1150 min, szacunek | 0 |
| Windows od zera — historia, pliki i bezpieczna praca | 30 | 0/30 | 746 min, szacunek | 0 |
| Word — skróty klawiaturowe od podstaw | 30 | 0/30 | 650 min, szacunek | 0 |
| Powożenie zaprzęgiem — podstawy teoretyczne | 30 | 0/30 | 1150 min, szacunek | 0 |
| Codzienne wsparcie osób z ADHD | 30 | 0/30 | 980 min, szacunek | 0 |
| Zarząd małej wspólnoty mieszkaniowej | 30 | 0/30 | 1060 min, szacunek | 0 |
| Trudna relacja — granice, bezpieczeństwo i wsparcie | 30 | 0/30 | 1150 min, szacunek | 0 |
| Zaczynam od zera po utracie majątku | 30 | 0/30 | 1050 min, szacunek | 0 |
| Zaufany wolontariusz | 40 | 0/40 | Brak policzonego szacunku w sprawdzonych polach | 0 |
| Zduństwo od podstaw — budowa i działanie pieców kaflowych | 30 | 0/30 | 1060 min, szacunek | 0 |
| Zecerstwo od podstaw — ręczny skład drukarski | 30 | 0/30 | 1060 min, szacunek | 0 |
| Zegarmistrzostwo od podstaw — mechanizmy zegarków | 30 | 0/30 | 1060 min, szacunek | 0 |
| Związek to rozmowa | 30 | 0/30 | 1060 min, szacunek | 0 |

| Kurs norweski | Lekcje na język | Języki | Zestawy ≥20 zdjęć | Stan |
| --- | --- | --- | --- | --- |
| no-lift-teori | 30 | nb, pl, en | 0/30 | Odbiór otwarty, sprzedaż zamknięta |
| no-verneombud-40 | 30 | nb, pl, en | 0/30 | Odbiór otwarty, sprzedaż zamknięta |
| no-fallsikring-teori | 30 | nb, pl, en | 0/30 | Odbiór otwarty, sprzedaż zamknięta |
| no-hms-for-ledere | 30 | nb, pl, en | 0/30 | Odbiór otwarty, sprzedaż zamknięta |
| no-sja-risikovurdering | 30 | nb, pl, en | 2/30 | Odbiór otwarty, sprzedaż zamknięta |
| no-grunnleggende-hms | 30 | nb, pl, en | 0/30 | Odbiór otwarty, sprzedaż zamknięta |
| no-stillas-stiger-bruker | 30 | nb, pl, en | 0/30 | Odbiór otwarty, sprzedaż zamknięta |
| no-internkontroll | 30 | nb, pl, en | 0/30 | Odbiór otwarty, sprzedaż zamknięta |

Przeszły wszystkie 42 grupy kontroli używane przed wdrożeniem. Pierwszy lokalny przebieg kontroli krótkich adresów wymagał zwykłego przygotowania plików przez generator; powtórzenie po przygotowaniu zakończyło się poprawnie. Te kontrole regresji nie zastępują odbioru treści, fotografii, animacji i pełnych ścieżek wszystkich kursów.

Odbiór wszystkich kursów następuje według COURSE_QUALITY_STANDARD.md po zamknięciu pozostałych punktów.

## Kontynuacja 4 grudnia 2026 — katalog i kurs „Obowiązki domowe”

Wybór Polski prowadził bezpośrednio do katalogu. Poprawiono przejście przez wybór dostępnego języka. W lokalnej przeglądarce Chromium przy szerokościach 390 i 1440 px sprawdzono Polskę po polsku oraz Norwegię po norwesku, polsku i angielsku, powrót do wyboru kraju i zachowanie parametrów kampanii. Na publicznym katalogu sprawdzono wyszukiwarkę, filtry, wczytanie zdjęcia i jedną kartę Driving Academy. Na publicznej stronie istniejącej polskiej oferty przetestowano wejście do logowania z zachowaniem kursu oraz przekierowanie gościa próbującego otworzyć lekcję. To próby bez transakcji.

Prywatna wersja redakcyjna kursu ma identyfikator `draft-20261204-domestic-v2` w `ta_private.lesson_content_snapshots`. Obejmuje 30 lekcji, 30 odrębnych wstępów i osiem sprawdzianów. Pierwsza lekcja ma zweryfikowane w bazie 20 osobnych plików WebP oraz opisy po polsku. Poprawiono siedem opisów po porównaniu ich z obrazem. Do przykładu obliczeniowego dodano nagranie rzeczywistego przebiegu pracy we własnym arkuszu szkoleniowym, 22,12 s. Wersje H.264 i VP9 mają tę samą treść. Nagranie pokazuje pracę w arkuszu. Odbiór animacji fizycznej czynności domowej jest otwarty. Próba wygenerowania ujęcia odkładania naczynia nie wystartowała z powodu braku środków w fal. Nie ponawiać tej samej próby bez zmiany dostępności.

W każdym z dwóch widoków Chromium przeprowadzono wszystkie 30 lekcji do ekranu egzaminu. Sprawdzono 20 zdjęć, polskie opisy, proporcje kadru, osiem obowiązkowych sprawdzianów, informację zwrotną dla wszystkich 24 błędnych wariantów, powrót po odświeżeniu oraz uruchomienie, pauzę i odtworzenie filmu do końca. Przycisk na końcu lekcji przenosi do brakującego sprawdzianu. Próba korzystała z rzeczywistych materiałów redakcyjnych, z symulowanym kontem i zapisem. Dane uczniów, zakupy, dyplomy i opublikowane treści kursu nie były modyfikowane. Źródła testów: `scripts/review-course-candidate.mjs`, `scripts/test-country-language-browser.mjs`, `scripts/test-lesson-revisions.mjs`.

**Następna praca:** odczytać chronioną wersję v2, zamknąć pięć rund pierwszej lekcji i pogłębić jej praktykę; przygotować pierwszą partię własnych, różnych zdjęć dla lekcji 2 z celami i opisami przy każdej czynności. Sprawdzić pełny egzamin, rzeczywiste odtworzenie zapisu konta i wydanie dyplomu na koncie testowym. Zakończenie testu na ekranie egzaminu nie jest wydaniem dokumentu. W pozostałych 29 lekcjach tego kursu nadal brakuje pełnych zestawów zdjęć. Stan pozostałych kursów opisuje wcześniejszy audyt; brak podstaw do pełnego odbioru całej strony lub uruchomienia nowej sprzedaży.

### 4 grudnia, drugi przebieg — lekcja „Lista zadań w całym domu”

Zapisano chronioną wersję `draft-20261204-domestic-v3`. Lekcja 2 zawiera 20 nowych fotografii przygotowanych dla tej lekcji. Przy każdej są polski tekst alternatywny i zadanie obserwacyjne. Sprawdzono kompozycję, powiększony fragment tła lub przedmiotu oraz zgodność podpisu z obrazem. Po obejrzeniu ujęć poprawiono m.in. opisy szuflady lodówki, zapasu ręczników, pojemnika z kartonami i torby obok pudła. Wszystkie 20 sum SHA-256 i podpisy odczytane z prywatnej bazy zgadzają się z obejrzanymi materiałami. Łącznie pierwsze dwie lekcje mają 40 odrębnych plików. Zdjęcia, treści i klucze odpowiedzi pozostają w środowisku chronionym.

Przeredagowano drugą lekcję. Uczeń przeprowadza obchód domu, rozróżnia czynność powtarzalną, warunkową i jednorazową, liczy osobno własną pracę i oczekiwanie oraz przekazuje zadanie następnej osobie. Nowe ćwiczenie i praca domowa mają sprawdzalne wyniki. Test czytnika załadował i przeszedł 40 zdjęć z właściwych lekcji przy 390 i 1440 px. W każdej szerokości sprawdził polski opis i zadanie, pełne proporcje obrazu, 30 lekcji, wszystkie osiem sprawdzianów, 24 błędne warianty, wznowienie po przeładowaniu i ekran egzaminu. Przeglądarka Chromium, dwa rozmiary okna, konto i zapis symulowane. W rzeczywistej bazie bank tego kursu zawiera 150 odrębnych pytań z poprawnie zbudowanymi kluczami. W tym przebiegu kupujący nie dokonywał płatności ani nie otrzymał dyplomu.

Wdrożenie Expo dla zmiany menu `82424f3` zwróciło błąd. Publiczne wejście dla Polski w sprawdzonym HTML nadal prowadziło od razu do katalogu. Wersja lokalna przeszła 47 grup kontroli wdrożeniowych. Stan produkcji pozostaje otwarty. Następny przebieg powinien sprawdzić wdrożenie i cztery publiczne przejścia kraj–język, następnie przetestować na dedykowanym koncie zapis po wylogowaniu, egzamin i dyplom testowy. W materiałach kontynuować odbiór animacji i pięć rund pierwszej lekcji oraz zdjęcia dla lekcji 3. Pełnego zestawu zdjęć brakuje w 28 z 30 lekcji prywatnej wersji tego kursu. Pełny odbiór wszystkich kursów i nowa sprzedaż pozostają otwarte.

### 4 grudnia, trzeci przebieg — produkcyjne menu i odbiór pierwszej lekcji

Wdrożenie zawierające wybór kraju i języka zostało ponownie uruchomione po naprawie niezależnego błędu symulatora i zakończyło się powodzeniem. Na produkcji, w Chromium przy 390 i 1440 px, sprawdzono wszystkie cztery dostępne ścieżki: Polska → polski oraz Norwegia → norweski, polski i angielski. Sprawdzono powrót, przeniesienie parametru kampanii, obsługę samą klawiaturą i właściwy fokus nagłówka. W widoku 390 px próbę klawiaturową powtórzono przy symulowanym opóźnieniu 200 ms i ograniczonym transferze. Katalog pokazał 84 karty, jedną kartę Driving Academy, wyszukiwanie i jeden zestaw filtrów przy obu szerokościach. Usunięto trzy promocyjne kafle „Jak uczymy” ze zwykłego widoku katalogu. Krótka instrukcja pozostaje dostępna tylko po użyciu istniejącego odsyłacza „Jak to działa”.

Na zalogowanym koncie produkcyjnym odczytano 83 kursy i 82 wcześniejsze ukończenia. Otworzono istniejący dyplom kursu „Obowiązki domowe” o numerze TRE-00000005. To potwierdza odczyt istniejących zakupów, postępów i dokumentu. Nie wykonano nowej płatności, nie ukończono ponownie kursu i nie wydano nowego dyplomu.

Chroniona wersja `draft-20261204-domestic-v4` ma 30 lekcji. W lekcji 2 dodano własną animację wysuwania dolnego kosza zmywarki, przygotowaną w Blenderze i przechowywaną prywatnie razem z kodem źródłowym. Pliki H.264 i VP9 mają po 6,73 s, 960 × 540 px i różne sprawdzone sumy SHA-256. Obejrzano wszystkie 29 odrębnych pozycji kosza, pełny kadr, przystanki oraz powrót. Nie występują ludzie, twarze, ekrany ani odbicia twarzy. W testowym czytniku przy 390 i 1440 px odtworzono do końca obie animacje kursu, sprawdzono pauzę oraz 40 właściwych zdjęć. Test przeszedł 30 lekcji, osiem sprawdzianów, 24 błędne warianty, przeładowanie i ekran egzaminu. Konto i zapis w tej próbie były symulowane.

Pierwsza lekcja otrzymała wersję `draft-20261204-domestic-v5` i pięć pełnych, zapisanych rund modelowych uczeń → nauczyciel → krytyk. Dotyczyły pierwszego kontaktu, zwykłego przypadku z pralką, błędnego obliczenia, zmiany warunków oraz samodzielnego zadania. Każda runda zawiera odpowiedź bez klucza, obserwację, usterkę, poprawkę i ponowną próbę. Poprawiono założenie o stanie prania, informację zwrotną 5 × 4 = 20, wariant z osobą wracającą po terminie, schemat odpowiedzialności po zakończeniu programu i układ pracy domowej na trzy zadania w pięciu nazwanych kolumnach. Są to rundy modelowe. Rund z udziałem człowieka nie wykonano.

**Następna praca:** sprawdzić wersję v5 w testowym czytniku po ostatnich poprawkach tekstu; przeprowadzić na dedykowanym koncie nowy zapis po ponownym zalogowaniu, pełny losowany egzamin i wydanie nowego dyplomu testowego. Dla lekcji 2 wykonać pięć rund, a następnie przygotować i odebrać zdjęcia oraz animację lekcji 3. Pełnych zestawów zdjęć nadal brakuje w 28 z 30 lekcji tego kursu. Pozostałe kursy pozostają w stanie z wcześniejszej tabeli. Całość i nowa sprzedaż pozostają otwarte.


### 4 grudnia, czwarty przebieg — powtórna kontrola produkcji i zapisu konta

Po zakończonym wdrożeniu ponownie sprawdzono publiczną produkcję. Chromium przy 390 i 1440 px przeszło wszystkie cztery ścieżki kraj–język, powrót, zachowanie parametru kampanii, nawigację samą klawiaturą oraz fokus. Próbę 390 px wykonano także z opóźnieniem 200 ms i ograniczonym transferem. W katalogu odczytano 84 kursy. Każdą z 84 okładek przewinięto do widoku i dopiero po rzeczywistym załadowaniu sprawdzono jej stan. Obie szerokości przeszły wyszukiwanie księgowości, filtr „Biznes i praca”, dokładnie jeden widoczny zestaw kategorii, jedną darmową kartę Driving Academy oraz brak promocyjnego hasła i kafli w zwykłym widoku. Instrukcja „Jak to działa” pozostała dostępna wyłącznie pod jej odsyłaczem.

Na rzeczywiście zalogowanym koncie produkcyjnym otwarto kurs księgowości. Widok pokazał wcześniejszy zapis `4/800` poprawnych odpowiedzi i `0/100` ukończonych tematów. Po przeładowaniu strony te same wartości pozostały. Jest to odczyt istniejącego zapisu po ponownym wejściu, bez zmiany zakupów i postępów. Konto ma już dokumenty dla wszystkich wcześniej ukończonych kursów; jedyny nieukończony kurs używa odrębnego programu tematów zamiast standardowych rekordów lekcji. Nie usuwano postępu ani dyplomu w celu wymuszenia nowej próby. Dlatego nowy losowany egzamin i wydanie nowego dyplomu na świeżym koncie nadal nie są potwierdzone.

Chroniona wersja `draft-20261204-domestic-v5` po ostatnich poprawkach przeszła test czytnika przy 390 i 1440 px. W obu widokach ukończono 30 lekcji, odczytano 40 różnych zdjęć, wykonano osiem sprawdzianów i wszystkie 24 błędne warianty odpowiedzi, przeładowano zapis oraz uruchomiono, wstrzymano i zakończono dwie animacje. Próba doszła do ekranu egzaminu. Konto i postęp tego testu były symulowane; wynik nie potwierdza nowego dokumentu ani sprzedaży.

**Następna praca:** wykonać pięć rund lekcji 2, następnie zamknąć 20 własnych zdjęć, lokalne opisy i realistyczną animację lekcji 3. Równolegle przygotować świeże, odizolowane konto testowe bez istniejących ukończeń do rzeczywistego testu losowania egzaminu, ponownego logowania i nowego dyplomu bez naruszania danych klientów. Pełnych zestawów zdjęć i animacji nadal brakuje w 28 z 30 lekcji tego kursu. Pozostałe kursy pozostają otwarte zgodnie z tabelą. Nowa sprzedaż pozostaje zamknięta.


### 4 grudnia, piąty przebieg — pięć rund drugiej lekcji

Utworzono chronioną wersję `draft-20261204-domestic-v6` z 30 lekcjami. Zachowano pięć rund pierwszej lekcji i zapisano pięć rund modelowych dla lekcji 2 „Lista zadań w całym domu”. Rundy objęły pierwszy kontakt z samymi nazwami pomieszczeń, otwartą zmywarkę bez potwierdzenia stanu programu, błędne zaliczenie czasu pracy urządzenia jako czasu domownika, próbę przekazania zadania bez zgody oraz samodzielne wykonanie pracy domowej. Wszystkie dziesięć zapisanych rund obu lekcji ma wynik ponownej próby `passed`. Rund z udziałem człowieka nadal nie wykonano.

Na podstawie krytyki dodano jednolity szablon wpisu: sygnał → osoba, która przyjęła zadanie → czas własnej pracy → sprawdzalny wynik. Dopisano, że brak odpowiedzi nie oznacza przyjęcia obowiązku. Czas pracy i czas oczekiwania są wymagane osobno. Poprawiono informację zwrotną dla błędnej odpowiedzi o zakończeniu prania. Praca domowa odsyła teraz wprost do wcześniejszej listy 12 czynności, wymaga oznaczenia rodzaju terminu oraz zapisania stanu przed i po.

Po zmianach test czytnika ponownie przeszedł przy 390 i 1440 px: 30 ukończonych lekcji, 40 różnych zdjęć, osiem sprawdzianów, 24 błędne warianty, przeładowanie, ekran egzaminu oraz uruchomienie, pauza i zakończenie dwóch animacji. Konto i zapis pozostawały symulowane. Materiały wersji v6 nie zostały otwarte do sprzedaży.

**Następna praca:** przygotować, obejrzeć i odebrać 20 własnych zdjęć z lokalnymi opisami oraz realistyczną animację dla lekcji 3. Następnie przeprowadzić jej pięć rund. Równolegle pozostaje rzeczywisty nowy egzamin i nowy dyplom na świeżym, odizolowanym koncie testowym. Pełnych zestawów zdjęć i animacji nadal brakuje w 28 z 30 lekcji tego kursu, a pozostałe kursy pozostają otwarte zgodnie z tabelą. Nowa sprzedaż pozostaje zamknięta.


### 4 grudnia, szósty przebieg — pełny odbiór trzeciej lekcji

Utworzono chronioną wersję `draft-20261204-domestic-v7` z 30 lekcjami. Trzecia lekcja „Równy podział odpowiedzialności” została przebudowana do 11 odrębnych sekcji. Dodano rachunek 3 × 5 = 15 i 3 × 15 = 45, przeniesienie jednego 15-minutowego zadania do wyniku 30/30, pełny cykl odpowiedzialności, warunki bezpieczeństwa i zgody, pracę niewidzialną, sześciostopniową praktykę oraz mierzalne zadanie domowe na siedem dni. Zachowano sprawdzian pierwszego etapu i doprecyzowano informację zwrotną zależnie od wybranej odpowiedzi.

Dla lekcji zapisano w prywatnym schemacie projektu 20 różnych plików WebP, każdy 1600 × 900 px, z osobnym polskim tekstem alternatywnym i celem obserwacyjnym. Wszystkie 20 sum SHA-256 odpowiada bajtom zapisanym w bazie; jest 20 unikalnych skrótów, 20 opisów i 20 celów. Każdy kadr obejrzano w pełnym rozmiarze i w arkuszu kontaktowym. Dwa ujęcia odrzucono przed zapisem: jedno z czytelnym napisem i jedno ze sztuczną ikoną. Zastąpiły je nowe kadry. W zatwierdzonym zestawie nie ma ludzi, twarzy, sylwetek, twarzy na ekranach ani odbić ludzi. Obrazy i ich bajty nie zostały zapisane w publicznym repozytorium.

Przygotowano własną animację w Blenderze: trzy małe żetony po 5 minut po lewej, trzy duże po 15 minut po prawej i przeniesienie jednego żetonu do układu 30/30. Pliki H.264 i VP9 mają 4,00 s i 960 × 540 px. Prywatna baza potwierdziła 833142 bajty MP4, 93910 bajtów WebM, poprawny skrót MP4 `81af3da4a9a3ed0970f02d0f38aa2047d65bf9712a64840fa8914b588e71c034` oraz skrót WebM `c6004e592a1283c07a92fa49bd55075f15762ec1a64fae81c5e3c0828eca54b2`. Źródło animacji jest przechowywane razem z materiałem w chronionym środowisku. Całą oś czasu obejrzano; nie występują ludzie, twarze, ekrany ani odbicia.

Wykonano i zapisano pięć rund modelowych uczeń → nauczyciel → krytyk dla trzeciej lekcji. Dotyczyły one różnicy między liczbą zadań a czasem, niewidzialnej pracy, możliwości i zgody domowników, mierzalnej pracy domowej oraz odbioru materiałów wizualnych. Każda runda zawiera wykrytą usterkę, zastosowaną poprawkę i ponowną próbę zakończoną wynikiem `passed`. W wersji v7 są po pięć rund dla każdej z pierwszych trzech lekcji; nie są to rundy z udziałem człowieka.

Test prywatnego czytnika przeszedł w Chromium przy 390 i 1440 px. W każdym widoku ukończono 30 lekcji, rzeczywiście wyświetlono 60 różnych zdjęć z trzech właściwych lekcji, sprawdzono lokalne opisy i cele, wykonano osiem sprawdzianów oraz wszystkie 24 błędne warianty, przeładowano zapis, doszło do ekranu egzaminu i uruchomiono, wstrzymano oraz odtworzono do końca trzy filmy. Konto i zapis były w tej próbie symulowane. Test wykorzystał rzeczywiste prywatne materiały v7. Skrypt odbioru przewija teraz każdą galerię do widoku przed kontrolą obrazu i kadru. Produkcyjne zakupy, postępy i dyplomy nie zostały zmienione.

**Stan po przebiegu:** trzy z 30 lekcji kursu „Obowiązki domowe” mają po 20 własnych zdjęć, realistyczny film procesu i pięć zapisanych rund modelowych. W 27 lekcjach nadal brakuje pełnego zestawu zdjęć, filmu i indywidualnego odbioru. Rzeczywisty nowy losowany egzamin, ponowne logowanie na świeżym odizolowanym koncie i wydanie nowego dyplomu testowego pozostają otwarte. Fizyczny telefon i drugi silnik przeglądarki nie były używane. Pozostałe kursy pozostają w stanie otwartym opisanym wcześniej. Całość nie jest zielona i nowa sprzedaż pozostaje zamknięta.

**Następna praca:** zamknąć lekcję 4 kursu „Obowiązki domowe” — pogłębić treść, przygotować i obejrzeć 20 własnych zdjęć bez twarzy, zbudować realistyczną animację, wykonać pięć rund i powtórzyć pełny test 390/1440 px. Równolegle użyć wyłącznie świeżego odizolowanego konta testowego do rzeczywistego zapisu po ponownym logowaniu, losowania egzaminu i nowego dyplomu, bez naruszania kont klientów.
