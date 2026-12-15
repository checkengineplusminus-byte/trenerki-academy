# Ukończenie ośmiu kursów norweskich

**Decyzja właściciela z 15.12.2026 — sprzedaż ciągła.** Wszystkie osiem istniejących ofert ma pozostać aktywnych przez cały czas dalszych prac. Adrian upoważnił asystenta do samodzielnych poprawek i publikacji po testach, bez ponownego pytania o zgodę. Braki odbioru redakcyjnego dokumentować oddzielnie od sprzedaży. Przy kolejnej kontroli potwierdzono 8/8 ofert released, zgodność wszystkich cen NOK z katalogiem, 24/24 odnośniki na żywo oraz formularz SJA 392 NOK, bez transakcji. Zasada obowiązuje także w AGENTS.md i aktywnej automatyzacji.


## 15 grudnia 2026 · wszystkie osiem kursów · płatny dostęp i obowiązkowa kolejność

Naprawiono wspólną lukę: biblioteka zwracała pełne 30 lekcji i pozwalała przeskakiwać działy niezależnie od ocenianego postępu. Wdrożona migracja Supabase `norway_sequential_paid_learning_access` ogranicza treść, galerie i czytnik do ważnej opłaconej oferty lub wcześniej jawnie przyznanego dostępu oraz bieżącej lub wcześniejszej lekcji. Samo otwarcie zamówienia, parametr powrotu z płatności i rola właściciela nie stanowią zakupu. Zachowano istniejące ręczne nadania, zamówienia i wszystkie odpowiedzi; nie dodano płatności. Przyszłe lekcje zwracają jedynie tytuł, etap, numer, blokadę i puste pola zgodności ze starszym czytnikiem. Ćwiczenia treningowe nie zaliczają egzaminów działów. W aplikacji blokady, przyciski powrotu do zadania, zakaz próbnego finału przed zaliczeniem ósmego działu oraz osobny komunikat o wcześniej przyznanym dostępie w NB/PL/EN.

Test produkcyjnej bazy `20261215-norway-sequential-access.sql` w transakcji ROLLBACK zakończony: 8 × 3 × 39 = 936 kombinacji pozycji i języków, anonimowy dostęp do funkcji biblioteki zabroniony, brak dostępu przy braku zamówienia, otwartym i wygasłym zamówieniu, dostęp po symulowanej zapłacie, blokady przyszłej treści/zdjęć, wcześniejsze lekcje dostępne. Symulowane pozycje, nie pomiar nauki. Testy jednostkowe 20/20, testy nawigacji i szkicu 30/30. Rozszerzono testy przeglądarkowe w istniejącym darmowym GitHub Actions; publikacja WWW wymaga ich zaliczenia. Wszystkie 8/8 ofert released po migracji, ceny NOK identyczne z katalogiem; brak zmian sprzedaży i danych uczestników. Następny krok: potwierdzić wynik automatycznego wdrożenia i widoczne blokady na żywo, potem kontynuować bieżącą redakcję kursów.

## 15 grudnia 2026 · uruchomienie sprzedaży

Właściciel zlecił jednoczesne otwarcie wszystkich ośmiu ofert na Trenerki.com. Włączono sprzedaż w istniejącym katalogu po zatwierdzonych cenach. Na stronie działają 24 odnośniki do zakupu i 24 formularze z ceną zgodną z katalogiem w NB, PL i EN. Dostęp jest imienny na 12 miesięcy. Stany redakcyjne materiałów pozostają niezależne od dostępności handlowej.

Próby techniczne w transakcjach z wycofaniem danych obejmowały cenę, ponowienie zamówienia, nadanie i cofnięcie dostępu, lekcje, osiem sprawdzianów, egzamin i zapis ukończenia teorii. Próbne zamówienia, oceny prac i płatności były symulowane. Nie obciążano karty. Potwierdzenie teorii nie dokumentuje praktyki, uprawnień zawodowych ani godzin nauki. SJA oraz HMS dla kierowników wymagają oceny pracy. W trzech programach z praktyką obowiązują dodatkowe warunki wspólnego zaświadczenia.

Nadal otwarte są niezależna ocena treści, próby na urządzeniach fizycznych, pomiar czasu nauki, pełne rundy redakcyjne i uzupełnienie zdjęć. Na dzień otwarcia było 1 248 zdjęć dla 240 lekcji. Testy funkcjonalne nie zastępują tych odbiorów. Zachować dotychczasowe zakupy i postępy przy dalszych zmianach.

## 15 grudnia 2026 · SJA · omówienia zadań pisemnych

Sprzedaż ciągła również podczas redakcji. Przed i po aktualizacji 8/8 aktywnych ofert zgodnych z katalogiem NOK, 24 przyciski i 24 formularze na stronie w NB, PL i EN, bez transakcji. W PL nazwa ochrony przed upadkiem ma różne dopiski w katalogu i formularzu, identyfikator, 552 NOK i 12 miesięcy zgodne. Zachowano draft i programme.published=false.

Wdrożono prywatnie 52 omówienia w 16 lekcjach, 156 wersji językowych. Porównano zdjęcia z zadaniami. Dwie transakcje po próbach z wycofaniem, kontrola wersji i obrazu, kopie przed/po, odczyt z funkcji czytnika, ponowienia 0 + 0 zmian. Test 20261215-sja-written-debrief.sql potwierdził 0 błędów. Bez zmian pytań, kluczy i rekordów uczestników. SHA-256 materiału `57bb99bb6a6f754ab9635f695a09b7b89f600459f754821950ec748fbe5b5c12`. Galerie 600 różnych zdjęć i 1800 zadań językowych, bez braków i powtórzonych pytań w lekcji. Historia pytań wyboru 564 wersje, 0 błędów. Sprawdzono zgodność 450 wcześniejszych przypadków modelowych, bez doliczania nowych rund.

Przed zmianą omówień sprawdzono lokalny eksport z aktualnym czytnikiem w 6 konfiguracjach (320 i 1365 px × PL/NB/EN), 30 lekcji, 8 działów, błędne próby i poprawki, finał, 6 jednostronicowych PDF. Symulowany transport i ocena. Osobny test SQL ścieżki w transakcjach wycofanych, także 64 niedozwolone próby i 48 błędnych wariantów na język. Nie jest to pełny odbiór. Pozostają rzeczywiste urządzenia, pięć pełnych rund, pomiar nauki, niezależna weryfikacja specjalisty i rzeczywisty odbiór dokumentu po ocenie. Nie ograniczać sprzedaży.

## 15 grudnia 2026 · Podesty ruchome · zadania i galeria lekcji 23

Wdrożenie w prywatnej bazie, bez zmiany aplikacji. Wersja `lift-photo-debrief-20261215-v1` uzupełnia brakujące zadania przy pierwszych zdjęciach lekcji 10 i 23 oraz poprawia opisy i omówienia w lekcjach 24–30. Zweryfikowano 9 zdjęć i 27 wersji językowych. Zachowano poprzednie wersje. Próba wycofana 9, zapis 9, ponowienie 0.

Lekcja 23 „Dojazd pomocy” zachowuje pierwsze zdjęcie. Dodano zdjęcia 2–20 z zadaniami i omówieniami w PL, NB i EN. Zestaw ma 11 zadań pisemnych i 9 wyboru. Obejrzano obrazy WebP, bez widocznych twarzy. Pochodzenie ChatGPT image_gen, sumy SHA-256, źródła, pliki i wersje prywatne `lift23-gallery-20261215-v1-2` do `-20`, stan początkowy i manifest `before-lift23-gallery-20261215-v1`. Kontrola wersji trzech materiałów i zdjęcia nr 1, próba wycofana 19, zapis atomowy 19, ponowienie 0. Zweryfikowano treść i bajty przez chronioną funkcję czytnika dla 20 × 3, bez animacji i bez ujawnienia metadanych. Łącznie 467 różnych plików WebP i 467 różnych źródeł w kursie.

Test techniczny SQL `database/tests/20261212-norway-lift-study-path.sql` (d9785280) po zmianach, transakcja wycofana. Każdy język przeszedł 30 lekcji, 8 etapów, 8 nieudanych prób etapów, egzamin 0/16 i poprawę 16/16, ponowny odczyt wyniku pilotażowego. Otwarte pozostają m.in. urządzenia fizyczne, rzeczywisty pomiar nauki, pełne rundy, praktyka, odbiór PDF po rzeczywistej ocenie i niezależna ocena specjalisty.

Przed i po zmianach 8/8 aktywnych ofert zgodnych z katalogiem i 24/24 przyciski oraz formularze w PL, NB, EN. Sprawdzono kwoty NOK i dostęp 12 miesięcy, bez płatności. Bez edycji stawek, trybu sprzedaży, zamówień ani danych uczestników. Pozostawiono draft i programme.published=false.

## 15 grudnia 2026 · Podesty ruchome · galeria lekcji 24

Wdrożono prywatnie lekcję 24 „Usterka w trakcie zadania”: zachowano nr 1, dodano 19 odrębnych zdjęć (WebP 1440×810, bez zmiany proporcji), 57 wersji językowych zadań wraz z omówieniami, PL/NB/EN. 13 nowych zadań pisemnych i 6 wyboru; łącznie z pierwszym zdjęciem 20 zadań. Obejrzano rzeczywiste fotografie, bez widocznych twarzy. Metryki ChatGPT image_gen, prompty, sumy SHA-256, cele i odnośniki do oficjalnych źródeł Arbeidstilsynet zachowano prywatnie pod wersjami `lift24-gallery-20261215-v1-2`–`-20`. Stan początkowy zabezpieczono w `before-lift24-gallery-20261215-v1`. Odrębne zadania ćwiczą obserwację, identyfikację, zgłoszenie, odstawienie, granice kompetencji, łączność, plan ratunkowy oraz kontrolowany powrót do użycia. Nie uczą samowolnej naprawy.

Próba transakcyjna z wycofaniem 19, atomowy zapis 19, ponowienie 0; kontrola nowszych wersji trzech materiałów, zdjęcia nr 1 i ofert. 60/60 odczytów etykiet i rzeczywistych bajtów fotografii przez chroniony interfejs czytnika, brak animacji i ujawnienia metryk. 486 różnych plików i 486 różnych źródeł w lift, pełne zestawy 1–24. SQL `database/tests/20261212-norway-lift-study-path.sql` (77afbfd0): 30 lekcji, 8 działów, 8 błędnych prób działów, finał 0/16 i poprawa 16/16 na każdy język, potwierdzenie odczytu wyniku pilotażowego. Dane testowe wycofane. Nie wykonano nowych testów urządzeń fizycznych ani odbioru rzeczywistej praktyki, pomiaru nauki, pełnych rund lub niezależnego specjalisty.

Sprzedaż bez przerwy: przed i po zmianie 8/8 ofert released i niezmienione ceny NOK. 24/24 odnośniki i formularze na żywo w NB/PL/EN z dostępem 12 miesięcy; bez rzeczywistej płatności. Dane zakupów, postępów, odpowiedzi i oceny bez zmian; utrzymano draft i programme.published=false. Nie zmieniano kodu WWW ani nie uruchamiano płatnej usługi.

Bieżący stan galerii: lift 486 (24/30 lekcji z 20 zdjęciami), SJA 600 (30/30), Verneombud 49 (1/30), rusztowania 30, fallsikring 30, podstawy HMS 31, HMS kierownicy 30, internkontroll 30. Łącznie 1 286 zdjęć z 4 800, 55 pełnych zestawów. Dalsze kryteria jakości pozostają otwarte, niezależnie od sprzedaży.

## 15 grudnia 2026 · ochrona sprzedaży i postęp przy aktualizacji

Klient korzysta z działającej wersji do zatwierdzenia całej zmiany. Prywatne archiwum `course_editorial_versions` przechowuje poprzednie programy i egzaminy. Wcześniejsze treści lekcji trafiają do `lesson_editorial_versions`. Reguły z `database/2026-12-15-norway-live-editions.sql` sprawdzają edytowany kurs przed zatwierdzeniem transakcji. Nie zmieniają dostępów, zamówień, cen ani ustawień sprzedaży. Nadal porównuj wersję sprzed modyfikacji, przeprowadzaj próbę z ROLLBACK i sprawdzaj osiem ofert przed i po każdej partii. Używaj `database/tests/20261215-norway-live-edits.sql` do kontroli archiwum i trzech odrzuceń. Sprawdzono 8 programów i komplet 720 wersji językowych lekcji.

[Wdrożenie czytnika](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49530295114) zakończone. Wybranie bieżącej lekcji z planu lub spisu prowadzi do zadania na ocenę. Powtórki są dostępne oddzielnie. Test `node --test scripts/test-norway-assignment-navigation.cjs` przeszedł 30 przypadków w symulacji przy szerokościach 390 i 1365 px w NB, PL i EN. Szkic przed wysłaniem pozostaje dostępny w tej samej karcie. Po wdrożeniu sprawdzono w przeglądarce 24 odnośniki zakupu i 24 widoki przed zalogowaniem, kwoty z katalogu oraz roczny dostęp. Bez obciążania kart i wysyłania wiadomości.

W SJA wdrożono jedną aktualizację całej puli 24 pytań końcowych z objaśnieniami (72 wersje językowe, 216 wariantów odpowiedzi). Zachowano klucze. Symulacja aktualizacji w trakcie egzaminu potwierdziła we wszystkich trzech językach, że próba rozpoczęta na wersji 2 zachowuje treść, a ponowne podejście korzysta z wersji 4. Osobno sprawdzono na wersji 4 przejście 30 lekcji i 8 działów, odesłanie pracy do poprawki, próbę 12/16, poprawę 13/16 i zapis ukończenia teorii. Każda z 64 niedozwolonych operacji w każdym języku zachowała zapis kursanta. Prace, oceny i zakup były symulowane, wszystkie dane próbne wycofano.

Źródła redakcyjne SJA sprawdzone 15.12.2026 obejmują [ocenę ryzyka](https://www.arbeidstilsynet.no/hms/risikovurdering/), [pomiary hałasu](https://www.arbeidstilsynet.no/risikofylt-arbeid/stoy/maling-av-stoy-og-malerapporter/), [analizę zdarzeń](https://www.arbeidstilsynet.no/hms/avvik-og-avvikshandtering/) i [arbeidsmiljøloven § 2-3](https://www.arbeidstilsynet.no/regelverk/lover/arbeidsmiljoloven--aml/).

## 15 grudnia 2026 · podesty ruchome · egzamin końcowy

Po SJA wdrożono aktualizację wszystkich 24 pytań w ośmiu działach kursu podestów. Każdy przypadek ma teraz trzy możliwości wyboru i omówienie w NB, PL i EN. Zachowano wcześniejsze próby. Baza nadal losuje po dwa pytania z każdego działu i kolejność odpowiedzi. W prywatnym archiwum pozostała poprzednia wersja. Podstawą przeglądu były materiały Arbeidstilsynet dotyczące [podestów ruchomych](https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/bruk-av-personlofter/) i [szkolenia](https://www.arbeidstilsynet.no/arbeidstid-og-organisering/opplaring/).

We wszystkich językach przetestowano transakcyjnie nadanie dostępu po symulacji płatności, 30 lekcji, 8 sprawdzianów z błędną próbą i poprawą, egzamin z wynikiem 0/16, poprawę 16/16 i zapis ukończenia teorii. Osobny test aktualizacji w trakcie otwartej próby potwierdził zachowanie zestawu pytań aż do oddania odpowiedzi i nowy zestaw na poprawie. Po wdrożeniu powtórzono ścieżkę zakupu i nauki na kontach tymczasowych w wycofanych transakcjach. Oferty 8/8, ceny bez zmian. Testy nie obejmowały rzeczywistego obciążenia karty, zaliczenia praktyki ani niezależnego odbioru treści.

## 15 grudnia 2026 · Podesty ruchome · galeria lekcji 25

Wdrożono do chronionego czytnika lekcję 25 „Omówienie ćwiczenia ratunkowego”: zachowano zdjęcie nr 1, dodano 19 nowych fotografii bez widocznych twarzy, z 57 wersjami językowymi zadań i omówień (PL/NB/EN). Zestaw ćwiczy m.in. kolejność obserwacji, jakość dowodów, zgłaszanie odchyleń i weryfikowanie działań naprawczych po fikcyjnej próbie. Obejrzano faktyczne obrazy; pochodzenie, SHA-256, prompt, wersje oraz źródła zapisano prywatnie jako `lift25-gallery-20261215-v1-2` do `-20`. Zachowano trzy poprzednie wersje materiałów bez modyfikacji i stan początkowy w `before-lift25-gallery-20261215-v1`. 

Kontrola wersji i transakcyjna próba ROLLBACK: 19; zapis: 19; ponowienie: 0. Chronione API: 60/60 odczytów etykiet i bajtów, zgodność z manifestem, brak animacji w galerii i metadanych redakcyjnych w odpowiedzi. Kurs ma 505 różnych źródeł i 505 różnych obrazów WebP. Po zmianie test `database/tests/20261212-norway-lift-study-path.sql` (77afbfd0) przeszedł w każdym języku: 30 lekcji, 8 etapów, 8 błędnych prób etapowych, finał 0/16 i poprawa 16/16, zapis wyniku. Test syntetyczny z wycofaniem, nie jest dowodem pomiaru nauki, fizycznego urządzenia, całości pięciu rund ani oceny niezależnego specjalisty; te kryteria pozostają otwarte.

Sprzedaż: 8/8 released, ceny NOK zgodne z katalogiem i identyczne przed/po. Na żywo 24/24 odnośniki katalogu i formularze przed zakupem w PL/NB/EN przed i po, 12 miesięcy dostępu i właściwe kwoty; bez wprowadzania płatności, akceptacji regulaminów, zmiany zamówień, postępów, odpowiedzi czy ocen. Stan draft i programme.published=false zachowany. Wdrożenie samych treści prywatnych, bez zmiany kodu WWW lub dodatkowych usług.

Galerie: SJA 600 (30/30 kompletnych lekcji), lift 505 (25/30), Verneombud 49 (1/30), rusztowania 30, fallsikring 30, podstawy HMS 31, HMS kierownicy 30, internkontroll 30. Łącznie 1305/4800, 56/240 pełnych zestawów. W SJA pozostały dwa rekordy ze starszym polem motion_mp4; nie modyfikowano ich przy redakcji lift. Zweryfikować ich niewidoczność i w razie potrzeby wycofać pola animacji w osobnej chronionej poprawce SJA, nie ingerując w sprzedaż.

## 15 grudnia 2026 · Podesty ruchome · lekcja 26 – przygotowana partia, oczekuje na zapis

Przygotowano 19 nowych fotografii ChatGPT image_gen do lekcji 26 „Co wpisuje instruktor?”, 57 wersji językowych zadań i omówień (PL/NB/EN; 9 zadań wyboru i 10 pisemnych). Obejrzano faktyczne zdjęcia, brak widocznych twarzy. Lokalnie sprawdzono 19 odrębnych plików WebP i SHA-256, 57 odrębnych pytań i format etykiet. Źródła merytoryczne: [Arbeidstilsynet, § 10-2 i § 10-4 oraz komentarz](https://www.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-utforelse-av-arbeid/), [szkolenie](https://www.arbeidstilsynet.no/arbeidstid-og-organisering/opplaring/) i [podesty](https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/bruk-av-personlofter/). Stan redakcyjny: nie wdrożono tej partii. Początkowy odczyt bazy 8/8 released i zgodność cen NOK, lekcja 26 posiadała zdjęcie nr 1; następnie po przygotowaniu zdjęć połączenie administracyjne Supabase zwracało błąd wewnętrzny (-32603) przy odczycie i próbach zapisu staging. Nie wykonywano transakcji publikującej. Na żywo wszystkie 24 odnośniki i formularze zakupu w NB/PL/EN, ceny i roczny dostęp prawidłowe. Nie wyłączano ofert ani nie modyfikowano danych uczestników.

Prywatna, lokalna partia robocza `lift26-private-20261215` poza repozytorium zawiera manifest wersji, 19 WebP, źródła, trzy wersje materiału początkowego, prywatne SQL staging i szablon zweryfikowanej w poprzedniej lekcji transakcji. Nie kopiować do publicznego repozytorium. Dane staging nie są potwierdzone w bazie, nie liczyć galerii jako wdrożonej. Stan ostatni potwierdzony: Lift 505 zdjęć (25/30 pełnych zestawów), SJA 600, pozostałe bez zadeklarowanej zmiany. Nie potwierdzono odbioru ludzkiego, urządzeń ani pełnej ścieżki po tej aktualizacji.

## 15 grudnia 2026 · Podesty ruchome · galeria lekcji 26 wdrożona

Przywrócono połączenie administracyjne. Zachowano poprzednio przygotowaną partię, bez ponownego generowania. Prywatny staging 19/19 zgodny z manifestem `lift26-gallery-20261215-v1-2`–`-20`: ChatGPT image_gen, osobne zdjęcia, obejrzane bez widocznych twarzy, źródła oraz sumy SHA-256, 57 zadań i omówień PL/NB/EN. Lekcja 26 „Co wpisuje instruktor?” ma 20 zdjęć, w tym niezmienione zdjęcie nr 1. Kontrola wersji trzech materiałów i pierwszego zdjęcia, kopia poprzedniego stanu, próba ROLLBACK 19, atomowy zapis 19, ponowienie 0, chroniony interfejs czytnika 60/60 odczytów etykiet i bajtów. Bez animacji ani ujawnienia metadanych. 524 różne pliki WebP i 524 różne źródła. Nie zmieniano kodu WWW.

Po zmianie test SQL `database/tests/20261212-norway-lift-study-path.sql` (77afbfd0) w PL/NB/EN: 30 lekcji, 8 działów, 8 błędnych prób działów, finał 0/16 i poprawa 16/16, zapis wyniku pilotażowego. Transakcja wycofana, żadnego rzeczywistego zamówienia, płatności, odpowiedzi ani oceny. Nie jest to niezależny odbiór specjalisty, praktyka, pomiar nauki ani test rzeczywistych urządzeń i pięciu pełnych rund.

**Sprzedaż:** 8/8 ofert released, identyczny odczyt `ta_no_sale_offers()` przed/po, zgodność kwot NOK z katalogiem. Przed i po wdrożeniu 24/24 odnośniki i 24/24 formularze zakupu na żywo w PL/NB/EN, cena i 12 miesięcy dostępu zgodne. Bez akceptowania regulaminów, płatności, zmian handlowych lub dodatkowych kosztów. Zachowano draft i programme.published=false.

Galerie: Lift 524 (26/30 pełnych zestawów), SJA 600 (30/30), Verneombud 49 (1/30), rusztowania 30, fallsikring 30, podstawy HMS 31, HMS kierownicy 30, internkontroll 30. Łącznie 1324/4800 zdjęć, 57/240 pełnych lekcji.

## 15 grudnia 2026 · Podesty ruchome · galeria lekcji 27

Wdrożono lekcję „Zmiana modelu po szkoleniu”. Zachowano niezmienione zdjęcie nr 1; dodano 19 nowych, różnych fotografii ChatGPT image_gen, 57 wersji językowych zadań z omówieniami (8 wyboru, 11 pisemnych), PL/NB/EN. Obejrzano rzeczywiste obrazy, bez widocznych twarzy. Ćwiczenia rozróżniają wygląd od potwierdzonej funkcjonalności, nieczytelne dane od zgodności, zakres kompetencji, plan od dokumentacji przeprowadzonego szkolenia i decyzję pracodawcy. Nie uczą prób na nieznanym sprzęcie ani samowolnych napraw. Zweryfikowano komentarz [Arbeidstilsynet do § 10-4](https://www.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-utforelse-av-arbeid/): odmienne sterowanie lub stabilizacja podestu zwykle wymagają nowego przygotowania, a decyzja o braku dodatkowego szkolenia wymaga oceny i pisemnego uzasadnienia. Źródła, prompty, SHA-256 i wersje zachowano prywatnie w `lift27-gallery-20261215-v1-2`–`-20`; lokalna partia `lift27-private-20261215`.

Kontrola wersji trzech materiałów i zdjęcia nr 1, prywatny stan początkowy `before-lift27-gallery-20261215-v1`. Staging 19, próba ROLLBACK 19, zapis atomowy 19, powtórzenie 0. Chronione API 60/60 odczytów etykiet i rzeczywistych bajtów, bez animacji i metadanych. 543 odrębne pliki WebP i 543 odrębne źródła w kursie. Test `database/tests/20261212-norway-lift-study-path.sql` (77afbfd0) po zmianie: w każdym języku 30 lekcji, 8 sprawdzianów, 8 nieudanych prób działów, finał 0/16 i poprawa 16/16, potwierdzony zapis wyniku pilotażowego, transakcja wycofana. Brak nowych dowodów fizycznych urządzeń, rzeczywistego czasu nauki, niezależnego odbioru specjalisty, praktyki i pełnych pięciu rund.

**Sprzedaż:** 8/8 aktywnych ofert, identyczne ceny i tryby przed/po, 24/24 odnośniki oraz formularze zakupu na żywo w PL/NB/EN, właściwe kwoty NOK i imienny dostęp 12 miesięcy. Nie zmieniano zamówień, płatności, postępów, ocen, odpowiedzi ani konfiguracji handlowej. Zachowano draft i programme.published=false. Brak realnych płatności, nowych kosztów i zmian kodu WWW.

Galerie: SJA 600 (30/30), lift 543 (27/30), Verneombud 49 (1/30), rusztowania 30, fallsikring 30, podstawy HMS 31, HMS kierownicy 30, internkontroll 30. Łącznie 1343/4800 zdjęć, 58/240 pełnych zestawów.

## 15 grudnia 2026 · Podesty ruchome · galeria lekcji 28

Wdrożono prywatnie lekcję „Przekazanie maszyny drugiej zmianie”. Zachowano niezmienione zdjęcie nr 1, dodano 19 różnych fotografii ChatGPT image_gen oraz 57 wersji językowych powiązanych z nimi zadań i omówień PL/NB/EN (9 wyboru, 10 pisemnych). Obejrzano rzeczywiste fotografie, brak widocznych twarzy. Zadania dotyczą aktualności planu, zmiany trasy, odpowiedzialności, komunikacji, stanu otwartych niezgodności, potwierdzenia zrozumienia i rozdzielenia wykonanego zakresu od planu. Zweryfikowano oficjalne źródła Arbeidstilsynet: [podesty](https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/bruk-av-personlofter/), [ocena ryzyka](https://www.arbeidstilsynet.no/hms/risikovurdering/) i [niezgodności](https://www.arbeidstilsynet.no/hms/avvik-og-avvikshandtering/). Prywatne wersje, prompty i SHA-256: `lift28-gallery-20261215-v1-2`–`-20`; stan początkowy `before-lift28-gallery-20261215-v1`.

Staging 19/19, kontrola wersji trzech materiałów oraz zdjęcia nr 1, próba ROLLBACK 19, zapis atomowy 19, ponowienie 0; 60/60 odczytów etykiet i rzeczywistych bajtów przez chronione API, bez animacji i metadanych. 562 różne pliki WebP i 562 różne źródła. Po zmianie test SQL `database/tests/20261212-norway-lift-study-path.sql` (77afbfd0) w każdym języku przeszedł 30 lekcji, 8 działów, 8 błędnych prób działowych, finał 0/16 i poprawa 16/16, odczyt wyniku pilotażowego. Transakcja wycofana. Nie wykonano odrębnych prób fizycznych urządzeń, rzeczywistego pomiaru nauki, praktyki, pięciu pełnych rund ani niezależnego odbioru specjalisty.

**Sprzedaż:** przed i po 8/8 released, identyczne ceny i tryby NOK zgodne z katalogiem, 24/24 odnośniki i formularze przedzakupowe na żywo PL/NB/EN, cena i 12 miesięcy dostępu prawidłowe. Bez rzeczywistej płatności, akceptowania regulaminów, zmian stawek, zamówień, postępów, ocen i odpowiedzi. Zachowano draft i programme.published=false. Nie zmieniano WWW.

Galerie: SJA 600 (30/30), lift 562 (28/30), Verneombud 49 (1/30), rusztowania 30, fallsikring 30, podstawy HMS 31, HMS kierownicy 30, internkontroll 30. Łącznie 1362/4800 zdjęć, 59/240 pełnych zestawów.

## 15 grudnia 2026 · Podesty ruchome · galeria lekcji 29

Wdrożono prywatnie lekcję „Pakiet dokumentów przed przydziałem”. Zachowano zdjęcie nr 1, dodano 19 różnych fotografii ChatGPT image_gen oraz 57 wersji językowych powiązanych z nimi zadań i omówień PL/NB/EN (8 wyboru i 11 pisemnych). Obejrzano obrazy, bez widocznych twarzy; jeden obraz odrzucono i zastąpiono z powodu nienaturalnej geometrii maszyny. Ćwiczenia rozdzielają identyfikację dokumentów, dowody kontroli i szkolenia, bilans ładunku i jego zmiany, otwarte punkty oraz warunki miejsca pracy. Rachunek przykładów 231 i 197 kg zweryfikowany, granica 230 kg jest fikcyjna, a fotografie nie potwierdzają dopuszczenia sprzętu. Źródła oficjalne: [podesty](https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/bruk-av-personlofter/), [ocena ryzyka](https://www.arbeidstilsynet.no/hms/risikovurdering/) i [przepisy o wykonywaniu pracy](https://www.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-utforelse-av-arbeid/). Prywatne wersje, prompty i SHA-256 `lift29-gallery-20261215-v1-2`–`-20`, stan początkowy `before-lift29-gallery-20261215-v1`.

Staging 19/19, próba ROLLBACK 19, zapis atomowy 19, ponowienie 0. Kontrola aktualności trzech materiałów i zdjęcia nr 1. Chroniony interfejs czytnika 60/60 odczytów etykiet i bajtów bez animacji/metadanych. W lift 581 różnych plików i 581 różnych źródeł. Test SQL `database/tests/20261212-norway-lift-study-path.sql` (77afbfd0) wersja po zmianie przeszedł w każdym języku 30 lekcji, 8 działów, 8 błędnych prób działów, finał 0/16 i poprawę 16/16, zapis i odczyt wyniku pilotażowego. Transakcja wycofana. Nie wykonano fizycznych testów urządzeń, rzeczywistego pomiaru nauki, pełnych pięciu rund, praktyki i niezależnego odbioru specjalisty.

**Sprzedaż**: przed/po 8/8 released, dokładnie identyczne ceny NOK i tryby sprzedaży, 24/24 odnośniki i formularze zakupu sprawdzone na żywo PL/NB/EN (kwota i 12 miesięcy dostępu). Bez rzeczywistej płatności, akceptowania regulaminów, zmian w zamówieniach, postępach, ocenach, odpowiedziach ani cenach. Draft i programme.published=false zachowane. Bez zmian kodu WWW.

Galerie: SJA 600 (30/30), lift 581 (29/30), Verneombud 49 (1/30), rusztowania 30, fallsikring 30, podstawy HMS 31, HMS kierownicy 30, internkontroll 30. Łącznie 1381/4800 zdjęć, 60/240 pełnych zestawów.

## 15 grudnia 2026 · Podesty ruchome · galeria lekcji 30

Wdrożono lekcję „Decyzja końcowa przed pracą”. Utrzymano zdjęcie nr 1, dodano 19 różnych obrazów ChatGPT image_gen z 57 wersjami językowymi zadań i omówień PL/NB/EN. Obejrzano rzeczywiste pliki; bez widocznych twarzy. Zadania rozdzielają dowody dotyczące maszyny, podłoża i pokrywy, szkolenia oraz planu awaryjnego, odpowiedzialność, warunki zamknięcia i zmianę zakresu decyzji. To scenariusze fikcyjne, nie instrukcja samodzielnego dopuszczenia do pracy. Oficjalne źródła: [podesty](https://www.arbeidstilsynet.no/risikofylt-arbeid/arbeid-i-hoyden/bruk-av-personlofter/), [ocena ryzyka](https://www.arbeidstilsynet.no/hms/risikovurdering/), [przepisy](https://www.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-utforelse-av-arbeid/). Prywatne wersje, prompty i SHA-256: `lift30-gallery-20261215-v1-2`–`-20`; stan początkowy `before-lift30-gallery-20261215-v1`.

Staging 19/19, próba ROLLBACK 19, zapis atomowy 19, ponowienie 0; 60/60 odczytów rzeczywistych bajtów i etykiet w chronionym API. Test SQL `database/tests/20261212-norway-lift-study-path.sql` (77afbfd0): 30 lekcji, 8 działów, 8 nieudanych prób, finał 0/16 i poprawa 16/16, zapis wyniku pilotażowego, w każdym języku; transakcja wycofana. Kontrola wszystkich 30 zestawów lift: 600/600 różnych źródeł i plików, 20 na lekcję, bez animacji, 1800/1800 etykiet i omówień zgodnych z API. Wykryto jednak powtarzalne sformułowania pytań w lekcjach 14–17 (532/600 różnych pytań w każdym języku, 26/30 lekcji z 20 różnymi pytaniami). Poprawa wskazana poniżej. W SJA stwierdzono dwie pozostałości zapisanych animacji (lekcja 1 zdjęcie 8, lekcja 2 zdjęcie 19); wymagają kontroli, czy czytnik je udostępnia, i ewentualnego wyłączenia z zachowaniem kopii prywatnej. Nie stanowi to powodu zamknięcia ofert.

**Sprzedaż:** 8/8 released, identyczne odczyty ofert, zgodność NOK; przed i po 24/24 odnośniki i formularze zakupu na żywo PL/NB/EN (12 miesięcy i cena prawidłowe). Bez transakcji, zgód regulaminowych, zmiany stawek, zamówień, ocen, odpowiedzi ani dostępu. Draft i programme.published=false zachowane. Bez zmian WWW, bez dodatkowych kosztów.

Galerie: SJA 600 (30/30), lift 600 (30/30), Verneombud 49 (1/30), rusztowania 30, fallsikring 30, podstawy HMS 31, HMS kierownicy 30, internkontroll 30. Łącznie 1400/4800 zdjęć, 61/240 zestawów. To nie jest pełny odbiór lift; rzeczywisty pomiar nauki, pięć pełnych rund, urządzenia fizyczne, praktyka, niezależna kontrola pozostają otwarte.

## 15 grudnia 2026 · SJA · wyłączenie pozostałych animacji po kontroli galerii lift

Kontrola wykazała, że choć etykiety animacji były puste i aktualny czytnik nie wyświetlał przycisków, historyczne RPC `ta_no_lesson_motion` nadal mogło zwrócić dwa pliki. Zabezpieczono ich bajty prywatnie pod wersjami `before-sja-motion-disable-20261215-photo-8` i `-19` przy lekcjach 1 i 2, sprawdzono SHA-256, atomowo wyzerowano jedynie pole motion_mp4 w dwóch wskazanych rekordach. Próba wycofana 2, zapis 2, ponowienie 0. Po 6/6 testach API w PL/NB/EN potwierdzono brak animacji, zachowanie fotografii (SHA-256) i metadanych. Wszystkie 8 kursów ma teraz 0 plików animacji w odczycie produkcyjnym. Bez zmian danych ucznia. Sprzedaż 8/8 released, identyczne ceny, 24/24 formularze zakupu przed i po, bez transakcji.

## 15 grudnia 2026 · Lift · bezpieczna aktualizacja pytań i zachowanie lokalnych odpowiedzi

Przygotowano 76 indywidualnych, związanych z konkretną sceną pytań, 228 wersji PL/NB/EN. W prywatnym katalogu redakcyjnym zapisano 4 wersje `lift-unique-prompts-20261215-v1` (lekcje 14, 15, 16, 17), każda zawiera poprzednie i nowo opracowane etykiety oraz skróty wersji i zdjęć. Nie zmieniono kluczy i opcji odpowiedzi, uzasadnień, identyfikatorów, fotografii ani danych uczestników. Próba stagingu wycofana, zapis 4 wersji, identyczne ponowienie. Próba wydania w transakcji ROLLBACK: 76/76 zmian, 228 wersji językowych, 1800/1800 różnych pytań w obrębie lekcji i 1800/1800 zgodności API, oferty bez zmian. Nowych pytań nie zastosowano jeszcze do odczytu klientów, ponieważ ich poprzednie odpowiedzi muszą być odzyskiwane przez kompatybilny frontend.

Kod `src/norway/liftPromptCompatibility.ts` i `usePracticeAnswer.tsx` zachowuje wcześniejszy wybór lub szkic pisemny wyłącznie dla dokładnie sprawdzonych, równoważnych zmian pytania w tym samym koncie, języku, lekcji i zdjęciu. W publicznym repo tylko skróty SHA-256, bez płatnej treści. Test prywatny 228/228 rzeczywistych par wersji (120 wyboru, 108 pisemnych) i 1368/1368 negatywnych prób izolacji konta, zdjęcia, języka, zmiany semantyki, nowszej odpowiedzi i błędnego klucza. TypeScript kontrola i transpilacja OK; istniejący test `scripts/test-norway-practice-quiz.mjs` z nową próbą syntetyczną 6/6. Kod zapisano na main w `c5a0368e2ca124a08f12bfe7280181817b40294f` i uruchomiono bezpłatny GitHub Actions publish production, run 49596067238. Przed opublikowaniem pytań obowiązkowo potwierdzić udane wdrożenie tego kodu lub potomka na żywo; kod jest w trakcie publikacji, nie oznaczać opublikowanego bez dowodu. Nie nadpisywać równoległych zmian. Test atomowy `database/tests/20261215-lift-prompt-release.sql` domyślnie ROLLBACK; zawiera tylko kod i skróty prywatnych wersji.

Dodatkowa próba uruchomienia lokalnego testu React w Chromium z syntetycznym magazynem odpowiedzi nie wystartowała — środowisko nie zawiera działającego pliku wykonywalnego Chromium. To nie jest negatywny wynik funkcjonalny ani dowód wdrożenia. Nie pomijać sprawdzenia rzeczywistego wydania WWW; pozostają udokumentowane testy jednostkowe i kontrola prywatnych par wersji.

Następne zadanie: **Lift, zakończyć aktualizację pytań 14–17**. Sprawdzić wynik GitHub Actions 49596067238 oraz live kompatybilność czytnika (stare odpowiedzi wyboru i pisemne, syntetyczne dane, bez wpisów klientów). Dopiero po potwierdzeniu wdrożenia odświeżyć rejestr i wersję DB, uruchomić ponownie `database/tests/20261215-lift-prompt-release.sql` z ROLLBACK, następnie COMMIT i powtórzenie 0, sprawdzić pełną ścieżkę lift i oferty przed/po. Jeżeli publikacja nie powiodła się, naprawić przyczynę bez omijania testów i bez wstrzymania sprzedaży. Potem Verneombud lekcja 1 „Rola i granice funkcji verneombud” (1/20 zdjęć). Pozostają otwarte rzeczywiste odbiory i późniejsze zróżnicowanie opcji odpowiedzi. Nie zmieniać przy tym danych uczestników.

## 15 grudnia 2026 · Podesty ruchome · wydanie 228 doprecyzowanych pytań

Wydano prywatne wersje pytań lekcji 14–17 `lift-unique-prompts-20261215-v1`. Zachowano dotychczasowe odpowiedzi, klucze, omówienia, identyfikatory i obrazy. Bezpłatny [GitHub Actions 49596067238](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49596067238) zakończył zadania publish i verify_live sukcesem, w tym eksport Expo, 6 prób jednostkowych (w tym migracja wyboru i pisemnego szkicu), 84 próby pamięci ćwiczeń na Chromium 390/1365 px w PL/NB/EN, etap 8 i powrót do quizu. Odczyt żywego czytnika potwierdził dokładnie pliki wydania z logu: `norge-pilot-d83a253ce98f68ea52a403d71593d5be.js`, `__common-6cc4bcf60bedb4200758982c53cc7769.js` i `entry-7bf8fac69197041b30d35f5825365746.js`. Próba odczytu treści statycznego JS w przeglądarce została zablokowana, nie modyfikowano odpowiedzi rzeczywistego konta. Dowód migracji: wcześniejszy test 228 rzeczywistych prywatnych par, 1368 negatywnych oraz aktualna publikacja kodu i testy syntetyczne. Nie jest to próba zachowania odpowiedzi konkretnych klientów w chmurze.

Po potwierdzeniu wersji: `database/tests/20261215-lift-prompt-release.sql` próba wycofana 76, atomowe wydanie 76, ponowienie 0; 228 wersji językowych, 1800/1800 różnych pytań w obrębie lekcji, 1800/1800 zgodności chronionego API; wcześniejsze etykiety pozostają w prywatnym archiwum. Test `database/tests/20261212-norway-lift-study-path.sql` (77afbfd0) w każdym języku: 30 lekcji, 8 działów, 8 błędnych sprawdzianów, finał 0/16 → 16/16 i zapis wyniku pilotażowego. Transakcje testowe wycofane. Nie zmieniono żadnych danych kupujących ani uczestników.

**Sprzedaż:** przed i po 8/8 released, ceny z katalogu bez zmian. 24/24 odnośniki i formularze na żywo PL/NB/EN, zgodność kwot i 12 miesięcy dostępu. Bez akceptowania regulaminów, wiadomości, rzeczywistej płatności lub zmian dostępu. Nie zamykano sprzedaży.

Lift i SJA: 600 różnych zdjęć na kurs, 30/30 kompletnych galerii (20 zdjęć na lekcję), bez animacji. Nie jest to pełny odbiór pedagogiczny ani specjalistyczny. Otwarte: różnicowanie opcji, fizyczne urządzenia, pomiar nauki, pięć rund, kontrola niezależna i praktyka. Kolejne bieżące zadanie: **Verneombud i AMU — lekcja 1, „Rola i granice funkcji verneombud”**. Odczytać bieżące liczby i zabezpieczyć istniejącą fotografię, uzupełnić do 20 obrazów z zadaniami i omówieniami PL/NB/EN; sprawdzić materiał w świetle norweskich przepisów i oficjalnych źródeł, testować wycofanie, wersję, API i sprzedaż. Kontynuować lekcje po kolei.

## 15 grudnia 2026 · Verneombud i AMU · galeria lekcji 1

Wdrożono prywatnie lekcję 1 „Rola i granice funkcji verneombud”: zachowano zdjęcie nr 1 bez zmian, pobrano i obejrzano jego rzeczywisty plik (zgodny SHA-256). Dodano 19 nowych odrębnych fotografii ChatGPT image_gen, 57 wersji językowych zadań i omówień PL/NB/EN, w tym 8 zadań pisemnych i 11 wyboru. Obejrzano wszystkie rzeczywiste WebP (1440×810), brak widocznych twarzy. Scenariusze ćwiczą rozgraniczanie odpowiedzialności, reprezentowanie pracowników, warunki przerwania pracy, udział innych zmian, rozróżnienie obserwacji od wniosków, poufność i sprawdzanie skuteczności środków. Zdjęcia nie dowodzą rzeczywistego stanu maszyny, przeszkolenia ani uprawnień. Oficjalne źródła sprawdzone: [verneombud](https://www.arbeidstilsynet.no/hms/roller-i-hms-arbeidet/verneombud/), [arbeidsmiljøloven §§ 3-3, 6-2, 6-3, 7-2](https://www.arbeidstilsynet.no/regelverk/lover/arbeidsmiljoloven--aml/), [AMU](https://www.arbeidstilsynet.no/hms/roller-i-hms-arbeidet/arbeidsmiljoutvalg-amu/) i [organizowanie pracy i współudział](https://prod.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-organisering-ledelse-og-medvirkning/). Pochodzenie, prompty, SHA-256 i treści w prywatnych wersjach `verne1-gallery-20261215-v1-2`–`-20`, wcześniejszy stan `before-verne1-gallery-20261215-v1`. Bez zmian tekstu lekcji i ocen.

Staging 19/19, kontrola wersji programu, trzech materiałów, pierwszego zdjęcia i ofert, próba ROLLBACK 19, zapis atomowy 19, ponowienie 0. Chronione API czytnika 60/60 odczytów etykiet oraz rzeczywistych bajtów, 20 różnych pytań w każdym języku; brak animacji, brak publicznych metadanych redakcyjnych. Kurs zawiera 68 różnych źródeł i 68 różnych plików WebP; 2/30 pełnych galerii (lekcje 1 i 23). W tym wydaniu nie wykonywano ponownie całości testów ścieżki nauki Verneombud, ponieważ zmiana ograniczała się do galerii. Pozostają otwarte pełna ścieżka po zmianach, fizyczne urządzenia, pomiar nauki, pięć pełnych rund i niezależny odbiór specjalistyczny.

**Sprzedaż:** 8/8 released przed i po, identyczny odczyt ofert i zgodność cen NOK z katalogiem. 24/24 odnośniki i formularze zakupowe sprawdzone na żywo PL/NB/EN (po zmianie ponowna kontrola kwoty, 12 miesięcy, niezaakceptowane zgody i nieaktywny przycisk płatności przed zgodą). Bez rzeczywistych transakcji, zmian dostępu, zamówień, cen, postępów, ocen, odpowiedzi ani konfiguracji handlowej. Draft i programme.published=false zachowane. Nie zmieniano WWW i nie dodawano kosztów. 

Galerie: SJA 600 (30/30), lift 600 (30/30), Verneombud 68 (2/30), rusztowania 30, fallsikring 30, podstawy HMS 31, HMS kierownicy 30, internkontroll 30; 1419/4800 zdjęć, 62/240 pełnych zestawów. **Następne zadanie: Verneombud i AMU — lekcja 2 „Obszary reprezentacji i wybory” (1/20 zdjęć).** Zachować nr 1, przygotować odrębne zdjęcia 2–20, zadania i omówienia PL/NB/EN, zweryfikować oficjalne źródła dotyczące wyboru i obszaru reprezentacji, sprawdzić staging, wersję programu/materiałów i zdjęcia, ROLLBACK/COMMIT/ponowienie oraz API i ciągłą sprzedaż; kontynuować kolejne niepełne lekcje.

## 15 grudnia 2026 · Verneombud i AMU · galeria lekcji 2

Wdrożono prywatnie lekcję 2 „Obszary reprezentacji i wybory”: zachowano nr 1, pobrano i obejrzano oryginalne bajty (SHA-256 a403d0980caa21b9ce423bd536667f334c5ffc23eb17a6f3ceeacfdf91ac1a4a), dodano 19 odrębnych fotografii ChatGPT image_gen; obejrzano wszystkie rzeczywiste pliki, bez widocznych twarzy. 57 wersji językowych zadań i uzasadnień PL/NB/EN, 10 pisemnych i 9 wyboru. Scenariusze oparte o [forskrift om organisering, ledelse og medvirkning §§ 3-1, 3-2](https://www.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-organisering-ledelse-og-medvirkning/) rozróżniają m.in. obszary reprezentacji, wybory, udział pracowników zmianowych i dokumentację. Nie traktują fotografii jako dowodu realnych wyborów czy wyniku. Prywatne wersje `verne2-gallery-20261215-v1-2`–`-20` z promptami, pochodzeniem i SHA-256; kopia `before-verne2-gallery-20261215-v1`.

19/19 staging i kontrola wersji, próbne wycofanie 19, zapis atomowy 19, ponowienie 0. Chronione API zwróciło 60/60 właściwych etykiet i dokładnych bajtów; bez animacji. Kurs zawiera 87 odrębnych obrazów i 3/30 pełnych galerii (1, 2, 23). Nie wykonano ponownie pełnej ścieżki nauki w ramach samego wydania galerii. Otwarte pozostają rzeczywisty pomiar nauki, pięć rund, fizyczne urządzenia, niezależna kontrola specjalisty i pełna weryfikacja ścieżki kursu.

**Sprzedaż:** 8/8 released przed i po, identyczne stawki NOK. Na żywo 24/24 linki i formularze PL/NB/EN przed i po; kwoty, 12 miesięcy, niezaakceptowane zgody i nieaktywny przycisk płatności przed zgodą. Nie wykonywano płatności, wiadomości, zmian cen, zamówień, uprawnień, odpowiedzi i ocen. Status draft/published=false zachowany. Bez zmiany WWW i dodatkowych kosztów.

Łącznie 1438/4800 zdjęć i 63/240 pełnych galerii (SJA 600, lift 600, Verneombud 87, rusztowania 30, fallsikring 30, podstawy HMS 31, HMS kierownicy 30, internkontroll 30). **Następne zadanie: Verneombud i AMU — lekcja 3 „Czas i warunki wykonywania funkcji” (1/20).** Zachować pierwszą fotografię, przygotować 19 odrębnych obrazów, zadania z omówieniami PL/NB/EN, zweryfikować aktualne źródła, testować wersje, atomowy zapis, wycofanie, powtórzenie i API oraz sprzedaż; przed kolejnymi wydaniami wykonać pełną próbę ścieżki syntetycznej Verneombud bez zapisu danych uczestników.

## 15 grudnia 2026 · Verneombud i AMU · naprawa brakujących zadań i test 30/8/finał

Podczas syntetycznej próby pełnej ścieżki wykryto brak `check` przy istniejącej fotografii nr 1 lekcji 7 i 13 we wszystkich trzech językach (pierwszy błąd lekcja 7, pozycja 9). Obejrzano rzeczywiste chronione pliki WebP, zweryfikowano ich SHA-256. Uzupełniono wyłącznie sześć brakujących zadań pisemnych z odpowiedziami i uzasadnieniami PL/NB/EN, bez zmiany istniejących identyfikatorów, bajtów zdjęć, tytułów ani opisów. Scenariusze: wolna droga ewakuacji i reprezentatywny pomiar narażenia na hałas, z weryfikacją źródeł [arbeidsplassforskriften § 2-21](https://www.arbeidstilsynet.no/regelverk/forskrifter/arbeidsplassforskriften/) oraz [Støy](https://www.arbeidstilsynet.no/risikofylt-arbeid/stoy/) i [Måling av støy](https://www.arbeidstilsynet.no/risikofylt-arbeid/stoy/maling-av-stoy-og-malerapporter/). Prywatna wersja `verne-baseline-check-20261215-v1`, kopia `before-verne-baseline-check-20261215-v1` dla obu lekcji. Próba ROLLBACK 2, COMMIT 2, ponowienie 0; dokładne API etykiet, bajtów i uzasadnień 6/6, bez animacji.

Nowy test `database/tests/20261215-norway-verneombud-study-path.sql` (24b56e7e) wykonano przed zastosowaniem w jednej wycofanej transakcji i po zastosowaniu: w każdym PL/NB/EN 30 lekcji, osiem sprawdzianów działu, osiem niezdanych prób z poprawkami, zablokowany wczesny finał, wynik finału 0/16 → 16/16, wynik pilotażu zapisany i poprawne liczniki, bez prawa do certyfikatu. Transakcje ucznia syntetycznego wycofano; nie jest to pomiar uczenia się ani kontrola człowieka/urządzeń.

**Sprzedaż:** 8/8 released przed i po, kwoty NOK identyczne z katalogiem; ponownie 24/24 na żywo formularze z właściwą ceną i 12 miesiącami, zgody niezaznaczone, przycisk płatności nieaktywny przed zgodą. Bez płatności ani ingerencji w klientów. Następne zadanie pozostaje **Verneombud lekcja 3 „Czas i warunki wykonywania funkcji”**: uzupełnić 19 obrazów z ćwiczeniami PL/NB/EN do istniejącego nr 1, zweryfikować i wydać atomowo, nie powtarzać całej ścieżki bez zmian w jej mechanice.

## 15 grudnia 2026 · Verneombud i AMU · galeria lekcji 3

Wydano prywatnie lekcję 3 „Czas i warunki wykonywania funkcji”. Zachowano pierwszą fotografię (pobrano i obejrzano, sprawdzony SHA-256 10bb5cc0dafe0f8833c6a406dd803b191ac00b2b12788cd3ed0de93e3bbfdee1). Dodano 19 odrębnych fotografii ChatGPT image_gen, 57 zadań i uzasadnień PL/NB/EN (10 pisemnych, 9 wyboru); obejrzano wszystkie rzeczywiste WebP, bez widocznych twarzy. Ćwiczenia dotyczą m.in. wyliczania potrzebnego czasu, dostępu obu zmian, reakcji pilnej, ochrony dochodu, szkolenia na koszt pracodawcy i weryfikacji skuteczności warunków. Aktualne źródła: [arbeidsmiljøloven §§ 6-3, 6-5](https://www.arbeidstilsynet.no/regelverk/lover/arbeidsmiljoloven--aml/), [Verneombud](https://www.arbeidstilsynet.no/hms/roller-i-hms-arbeidet/verneombud/), [forskrift om organisering, ledelse og medvirkning](https://www.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-organisering-ledelse-og-medvirkning/). Prywatne wersje `verne3-gallery-20261215-v1-2`–`-20`, kopia `before-verne3-gallery-20261215-v1`; źródła PNG, prompty, hasze plików źródłowych i wydanych oraz kontrola obrazu zapisane. Bez animacji.

Staging 19/19, test porównania wersji programu/lekcji i zdjęcia nr 1, ROLLBACK 19, COMMIT 19 i ponowienie 0. API chronione 60/60 dokładnych etykiet i bajtów; 106 różnych plików i 106 różnych źródeł, 4/30 pełnych galerii (1, 2, 3, 23). Nie powtarzano zakończonego przed chwilą testu całej ścieżki 30/8/finału (mechanika niezmieniona); nie jest to odbiór specjalisty, test fizycznych urządzeń ani pomiar nauki.

**Sprzedaż:** 8/8 released przed i po, identyczna konfiguracja i zgodność NOK z katalogiem; 24/24 odnośniki i formularze na żywo PL/NB/EN po aktualizacji, ceny, 12 miesięcy dostępu oraz brak zgód i nieaktywny przycisk przed zgodą. Bez wpływu na zakupy, cenę, dane uczestników, zamówienia, wyniki, status draft i programme.published=false. Bez płatności, zmian WWW i dodatkowych kosztów.

Łącznie 1457/4800 zdjęć i 64/240 pełnych galerii. **Następne zadanie: Verneombud i AMU — lekcja 4 „Szkolenie, kompetencje i dokumentacja” (1/20)**. Zachować oryginał nr 1, uzupełnić do 20 ilustracji i zadań PL/NB/EN, zweryfikować źródła §§ 3-18–3-21, zapisać atomowo po kontroli wersji i testach API/sprzedaży; kontynuować lekcję 5.

## 15 grudnia 2026 · Verneombud i AMU · lekcja 4, komplet galerii

Wdrożono do prywatnego materiału wersję `verne4-gallery-20261215-v1`. Zachowano oryginalne zdjęcie 1; dodano 19 odrębnych fotografii ChatGPT image_gen, 57 zadań PL/NB/EN (pisemne i wybór z omówieniem), powiązanych z ćwiczeniami o szkoleniu i weryfikacji umiejętności. Obejrzano wszystkie faktyczne WebP, odrzucono kandydat z manekinem i zastąpiono bezosobowym zdjęciem sali. Metadane, odciski źródeł, kopie i treści wyłącznie w chronionej bazie. Źródła oficjalne: forskrift om organisering, ledelse og medvirkning §§ 3-18–3-21, arbeidsmiljøloven § 6-5, Arbeidstilsynet – verneombud. Test atomowy: ROLLBACK 19 / COMMIT 19 / powtórzenie 0, 20 zdjęć / 60 zgodnych odczytów językowych. Verneombud: 125/600 zdjęć (5/30 pełnych galerii: 1–4 i 23); razem 1476/4800, 65/240 galerii. Stan handlowy: 8/8 ofert niezmienionych w SQL i 24/24 formularze PL/NB/EN na żywo po zmianie, ceny NOK, 12 miesięcy, niezaznaczone warunki i zablokowane płacenie przed zgodą; bez płatności, zamówień i ingerencji w dane uczniów. Otwarte rzeczywiste testy urządzeń, pomiary nauki, niezależny ekspert i rundy jakościowe. Następne zadanie: lekcja 5 AMU, zachować obraz 1, uzupełnić 2–20 i powiązane zadania; zastosować tylko po oględzinach i transakcyjnym teście.

## 15 grudnia 2026 · Verneombud i AMU · lekcja 5, komplet galerii

Wdrożono prywatną wersję `verne5-gallery-20261215-v1`: zachowano zdjęcie 1, dodano 19 indywidualnych fotografii ChatGPT image_gen i 57 nowych zadań oraz omówień PL/NB/EN dotyczących działania AMU. Wszystkie faktyczne pliki obejrzane; brak widocznych rysów twarzy; źródłowe PNG, skróty i opisy pochodzenia w chronionym rejestrze. Oficjalne źródła: arbeidsmiljøloven §§ 7-1, 7-2, 6-3, forskrift om organisering, ledelse og medvirkning §§ 3-16–3-17. Test ROLLBACK 19, COMMIT 19, powtórzenie 0; 20 zdjęć, 60 dokładnych odczytów językowych i bajtów przez funkcję chronioną, bez animacji. Verneombud: 144/600 zdjęć, 6/30 kompletnych galerii (1–5,23). Razem 1495/4800 zdjęć, 66/240 galerii. Stan handlowy oddzielnie: wszystkie 8/8 ofert SQL niezmienione, 24/24 formularze na żywo poprawne w PL/NB/EN – NOK zgodne, 12 miesięcy, zgody niezaznaczone i płatność przed zgodą nieaktywna. Nie wykonano rzeczywistej płatności; żadnych zmian zakupów, postępów ani ocen. Wymagane niezależne odbiory, rzeczywiste urządzenia, pomiar nauki i pełne rundy pozostają otwarte. Następne zadanie: Verneombud lekcja 6, zachować zdjęcie 1, przygotować komplet 2–20 i zadania w trzech językach; przetestować i atomowo wdrożyć, pilnując bieżącego rejestru i równoległych prac.

## 15 grudnia 2026 · Verneombud i AMU · lekcja 6, komplet galerii BHT

Wdrożono prywatną wersję `verne6-gallery-20261215-v2`: zachowano zdjęcie 1, dodano 19 odrębnych fotografii ChatGPT image_gen i 57 nowych zadań z omówieniem PL/NB/EN (ocena narażenia, współpraca z BHT, konsultowanie zmian, poufność, dobór środków oraz weryfikacja efektu). Obejrzano rzeczywiste pliki obrazów; brak widocznych twarzy. Odciski źródeł i gotowych WebP, pochodzenie, prompty oraz kopia `before-verne6-gallery-20261215-v2` zapisane w chronionej bazie. Wersja staging v1 zachowana; przed publikacją poprawiono adres źródła i informację o zgodzie pracodawcy na dodatkowe koszty BHT. Źródła: [BHT](https://www.arbeidstilsynet.no/hms/roller-i-hms-arbeidet/bht/), [Verneombud](https://www.arbeidstilsynet.no/hms/roller-i-hms-arbeidet/verneombud/), arbeidsmiljøloven § 3-3, forskrift om organisering, ledelse og medvirkning § 13-2.

Test staging 19/19; ROLLBACK 19, COMMIT 19, idempotentne powtórzenie 0; chronione API 60/60 zgodnych etykiet, odpowiedzi, uzasadnień i dokładnych bajtów. Bez animacji. Verneombud: 163/600 zdjęć, 7/30 pełnych galerii (1–6,23); razem 1514/4800 zdjęć, 67/240 galerii. Nie jest to pomiar nauki, niezależny odbiór specjalisty ani test fizycznych urządzeń; pięć pełnych rund pozostaje otwarte. Mechaniki ścieżki nie zmieniano, nie powtarzano zakończonego testu syntetycznego.

**Stan handlowy:** 8/8 ofert released, identyczne stawki NOK z katalogiem przed i po. 24/24 rzeczywiste linki i formularze PL/NB/EN zweryfikowane na żywo przed i po – właściwa kwota, 12 miesięcy, obie zgody niezaznaczone, przycisk płatności nieaktywny. Żadnych rzeczywistych płatności, zmian stawek, zamówień, uprawnień, postępów, ocen ani odpowiedzi. Status draft i programme.published=false zachowany. Bez zmian WWW i dodatkowych kosztów.

**Następne zadanie:** Verneombud i AMU — lekcja 7 „Kontrola wewnętrzna jako żywy system” (1/20). Zachować istniejące zdjęcie nr 1 z poprawionym wcześniej zadaniem, przygotować zdjęcia 2–20 i zadania PL/NB/EN, przetestować wersję i idempotencję, chronione API oraz działanie sprzedaży; następnie lekcja 8.

## 15 grudnia 2026 · Verneombud i AMU · lekcja 7, komplet galerii internkontroll

Wdrożono prywatną wersję `verne7-gallery-20261215-v1`: zachowano istniejące zdjęcie 1 i jego poprawione zadanie; dodano 19 odrębnych fotografii ChatGPT image_gen oraz 57 zadań z omówieniem PL/NB/EN (działający system, zgłoszenie i trwałe usunięcie odchyleń, udokumentowanie kontroli, uczestnictwo, odpowiedzialność oraz przegląd). Obejrzano rzeczywiste pliki, bez widocznych twarzy; zapisano prywatnie pochodzenie, dopasowanie do scen i kolejności generacji, prompty, SHA-256 plików oraz kopię `before-verne7-gallery-20261215-v1`. Źródła: [Internkontroll](https://www.arbeidstilsynet.no/hms/internkontroll/), internkontrollforskriften §§ 4–5 i arbeidsmiljøloven § 3-1. Ilustracje nie są dowodem zgodności faktycznych stanowisk.

Staging 19/19; ROLLBACK 19, COMMIT 19, powtórzenie 0; 60/60 odczytów API etykiet, uzasadnień i dokładnych bajtów, bez animacji. Verneombud: 182/600 różnych zdjęć, 8/30 pełnych galerii (1–7,23). Łącznie 1533/4800 zdjęć, 68/240 pełnych galerii. Nie wykonano nowych testów fizycznych urządzeń, pomiaru uczenia się, pięciu pełnych rund ani niezależnego odbioru specjalisty; nie zmieniano mechaniki pełnej ścieżki 30/8/finału.

**Stan handlowy:** 8/8 released przed i po; konfiguracja i ceny NOK identyczne i zgodne z katalogiem. 24/24 formularze PL/NB/EN na żywo przed i po: linki, ceny, 12 miesięcy, niezaznaczone zgody i nieaktywny przycisk płatności. Bez transakcji, zamówień, zmian cen, postępów, ocen, uprawnień klientów i odpowiedzi. Nie zmieniano WWW, draft/published=false ani kosztów.

**Następne zadanie:** Verneombud i AMU — lekcja 8 „Cele HMS i jasna odpowiedzialność” (1/20). Zachować pierwszą fotografię i zadanie, opracować 19 fotografii i powiązanych ćwiczeń PL/NB/EN, zweryfikować źródła § 5 internkontrollforskriften, testować i wdrożyć atomowo; potem lekcja 9.

### 15.12.2026 – Verneombud i AMU: lekcja 8, cele HMS i jasna odpowiedzialność
- Wdrożono prywatną wersję `verne8-gallery-20261215-v1` w działającym czytniku: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen, obejrzane rzeczywiste WebP bez widocznych twarzy), 57 nowych ćwiczeń i omówień NB/PL/EN. Tematy: mierzalne cele, odpowiedzialność, zasoby, wskaźniki, kontrola skuteczności. Źródła: Arbeidstilsynet/Internkontrollforskriften §5, AML §3-1; metadane i pochodzenie w chronionej bazie.
- Test atomowy z kontrolą wersji i niezmienności ofert: rollback 19, commit 19, ponowienie 0; dokładnie 60/60 lokalizacji z chronionego API, 201/201 różnych skrótów WebP i źródeł. Nie zmieniano programu, materiałów podstawowych, odpowiedzi, zakupów ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian oraz **24/24** formularzy na żywo (NB/PL/EN, zgodność cen i NOK, 12 miesięcy, brak wysyłki formularzy i płatności). Stan redakcyjny draft i programme.published=false zachowany.
- Licznik: Verneombud 201/600 fotografii, 9/30 pełnych galerii (1–8,23); globalnie 1552/4800 i 69/240. To odbiór techniczny partii, nie zamknięcie kursu; pozostałe rzeczywiste dowody nauki, urządzeń i niezależnej kontroli eksperckiej nadal otwarte.
- Następne konkretne zadanie: lekcja 9 Verneombud „Udział pracowników przed podjęciem decyzji” – zachować zdjęcie 1, uzupełnić 2–20 z ćwiczeniami NB/PL/EN, test i wdrożenie atomowe bez ingerencji w sprzedaż.

### 15.12.2026 – Verneombud i AMU: lekcja 9, udział pracowników przed podjęciem decyzji
- Wdrożono `verne9-gallery-20261215-v1`: 20 zdjęć (zachowane zdjęcie 1, 19 nowych ChatGPT image_gen z kontrolą rzeczywistych WebP, bez widocznych twarzy) oraz 57 nowych powiązanych ćwiczeń i omówień NB/PL/EN. Tematy: wpływ przed decyzją, różne zmiany i role, język, próby rozwiązań, informacja zwrotna; oficjalne źródła Arbeidstilsynet, AML §§3-1,4-2,6-2, Internkontroll §§4–5, pochodzenie prywatne.
- Test z kontrolą aktualnej wersji: rollback 19, commit 19, powtórzenie 0; chronione API 60/60 lokalizacji, 220/220 unikalnych skrótów plików i źródeł. Bez zmian materiałów podstawowych, programu, zamówień i danych uczestników.
- Sprzedaż: **8/8** ofert RPC niezmienione, **24/24** formularze na żywo NB/PL/EN potwierdzone (ceny NOK, 12 miesięcy); brak zgłoszeń klientów i prawdziwej płatności.
- Licznik: Verneombud 220/600 fotografii, 10/30 pełnych galerii (1–9,23); globalnie 1571/4800 i 70/240. To odbiór techniczny partii, rzeczywiste dowody pomiaru nauki, urządzeń i niezależnej kontroli eksperckiej nadal otwarte.
- Następne konkretne zadanie: lekcja 10 Verneombud „Niezgodność od zgłoszenia do potwierdzonego zamknięcia” – zachować zdjęcie 1, uzupełnić 2–20, ćwiczenia NB/PL/EN, test i wdrożenie atomowe bez ingerencji w sprzedaż.

### 15.12.2026 – Verneombud i AMU: lekcja 10, niezgodność od zgłoszenia do potwierdzonego zamknięcia
- Wdrożono `verne10-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen, wszystkie obejrzane po konwersji bez twarzy), 57 nowych zadań i omówień NB/PL/EN. Tematy: obserwacja, zabezpieczenie doraźne, analiza przyczyny, właściciel i termin, weryfikacja i powtórki; źródła Arbeidstilsynet Avvik og avvikshandtering oraz Internkontroll §5 pkt 7–8, pochodzenie i wersja prywatne.
- Test atomowy: rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 239/239 unikalnych skrótów plików oraz źródeł, niezmienność programu i ofert. Nie zmieniano danych uczestników ani zamówień.
- Sprzedaż **8/8** ofert RPC niezmienione, **24/24** formularzy NB/PL/EN na żywo potwierdziło zgodność NOK i 12 miesięcy; żadnych płatności i wysyłek.
- Licznik: Verneombud 239/600 fotografii, 11/30 pełnych galerii (1–10,23); globalnie 1590/4800 i 71/240. Odbiór techniczny tej partii, bez przypisywania rzeczywistych niewykonanych testów nauki, urządzeń i niezależnego eksperta.
- Następne konkretne zadanie: lekcja 11 Verneombud „Przegląd HMS z doborem próbki i dowodami” – zachować zdjęcie 1, dodać 2–20 z zadaniami NB/PL/EN, test i wdrożenie atomowe z ciągłą sprzedażą.

### 15.12.2026 – Verneombud i AMU: lekcja 11, przegląd HMS z doborem próbki i dowodami
- Wdrożono `verne11-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez twarzy), 57 zadań i omówień NB/PL/EN: dobór ryzyka i zmian, dokumenty, obserwacje, rozmowy, ograniczenia próbki, rejestr dowodów i skuteczność. Źródła: Arbeidstilsynet Internkontroll oraz Avvik, Internkontrollforskriften §5 pkt 8; metadane prywatne.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 258/258 różnych skrótów WebP oraz źródeł. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Licznik: Verneombud 258/600 fotografii, 12/30 pełnych galerii (1–11,23); globalnie 1609/4800 i 72/240. To odbiór techniczny partii, pozostałe rzeczywiste dowody nauki, urządzeń i niezależnego eksperta otwarte.
- Następne konkretne zadanie: lekcja 12 Verneombud „Obciążenie ergonomiczne i projektowanie pracy” – zachować zdjęcie 1, uzupełnić 2–20, zadania NB/PL/EN, test i wdrożenie atomowe bez wpływu na sprzedaż.

### 15.12.2026 – Verneombud i AMU: lekcja 12, obciążenie ergonomiczne i projektowanie pracy
- Wdrożono `verne12-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez twarzy), 57 ćwiczeń i omówień NB/PL/EN: wysokość i zasięg stanowiska, transport, powtarzalność, zmiana zadań, udział pracowników i kontrola skuteczności. Źródła Arbeidstilsynet: ergonomi, manuelt arbeid, kartleggingsverktøy oraz forskrift om organisering, ledelse og medvirkning §§ 2-1, 7-1. Metadane i materiały prywatne.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 277/277 różnych skrótów WebP i pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 277/600 zdjęć, 13/30 pełnych galerii (1–12,23); osiem kursów 1628/4800, 73/240 pełnych galerii. To odbiór techniczny partii, nie zastępuje dowodów rzeczywistej nauki, urządzeń, pełnych rund i niezależnego eksperta.
- Następne konkretne zadanie: lekcja 13 „Hałas: narażenie, pomiary i udział pracowników” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży.

### 15.12.2026 – Verneombud i AMU: lekcja 13, hałas i narażenie
- Wdrożono `verne13-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez twarzy), 57 ćwiczeń i omówień NB/PL/EN dotyczących źródeł hałasu, reprezentatywności pomiaru, kontroli u źródła, ochrony słuchu i udziału pracowników. Źródła: Arbeidstilsynet Støy, Måling av støy og målerapporter, Hørselskontroll oraz forskrift om utførelse av arbeid rozdz. 14. Pochodzenie prywatne; zdjęcia nie są dowodem pomiarów.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 296/296 różnych skrótów WebP i pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 296/600 zdjęć, 14/30 pełnych galerii (1–13,23); osiem kursów 1647/4800, 74/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 14 „Drgania narzędzi i pojazdów” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży.

### 15.12.2026 – Verneombud i AMU: lekcja 14, drgania narzędzi i pojazdów
- Wdrożono `verne14-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez twarzy), 57 ćwiczeń i omówień NB/PL/EN dotyczących drgań ręka–ramię, całego ciała, danych i czasu ekspozycji, utrzymania oraz kontroli skuteczności. Źródła: Arbeidstilsynet Vibrasjoner, Helseundersøkelse i forskrift om utførelse av arbeid rozdz. 14. Pochodzenie prywatne; zdjęcia ilustracyjne.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 315/315 różnych skrótów WebP i pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 315/600 zdjęć, 15/30 pełnych galerii (1–14,23); osiem kursów 1666/4800, 75/240 pełnych galerii. Odbiór techniczny partii, nie pełny odbiór jakościowy; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta pozostają otwarte.
- Następne konkretne zadanie: lekcja 15 „Zagrożenia chemiczne i rejestr substancji” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży.

### 15.12.2026 – Verneombud i AMU: lekcja 15, zagrożenia chemiczne i rejestr substancji
- Wdrożono `verne15-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez twarzy), 57 ćwiczeń i omówień NB/PL/EN: stoffkartotek, SDS, substytucja, odciąg, magazynowanie, higiena, szkolenie, awarie i odpady. Źródła: Arbeidstilsynet Kjemikalier, Stoffkartotek, Sikkerhetsdatablad, Ventilasjon ved forurensninger og bruk av kjemikalier oraz forskrift om utførelse av arbeid. Zdjęcia ilustracyjne, nie dane produktów lub dowód zgodności; pochodzenie prywatne.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 334/334 różnych skrótów WebP i pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 334/600 zdjęć, 16/30 pełnych galerii (1–15,23); osiem kursów 1685/4800, 76/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 16 „Czynniki biologiczne i nieoczekiwane narażenie” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży.

### 15.12.2026 – Verneombud i AMU: lekcja 16, czynniki biologiczne i nieoczekiwane narażenie
- Wdrożono `verne16-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez twarzy), 57 ćwiczeń i omówień NB/PL/EN: drogi narażenia, prace porządkowe, odpady, higiena, nieoczekiwane zdarzenia, dokumentacja, udział pracowników i poufność. Źródła: Arbeidstilsynet Biologiske faktorer, Helseundersøkelse, forskrift om utførelse av arbeid rozdz. 6 oraz arbeidsplassforskriften rozdz. 8. Pochodzenie prywatne; ilustracje nie są identyfikacją czynnika ani pomiarem.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 353/353 różnych skrótów WebP i pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 353/600 zdjęć, 17/30 pełnych galerii (1–16,23); osiem kursów 1704/4800, 77/240 pełnych galerii. Bieżący przebieg wdrożył lekcje 6–16: 209 nowych fotografii i 627 ćwiczeń/omówień w trzech lokalizacjach. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 17 „Jasność ról i sprzeczne wymagania” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 17, jasność ról i sprzeczne wymagania
- Wdrożono `verne17-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: sprzeczne priorytety, odpowiedzialność, koordynacja, eskalacja, udział pracowników i sprawdzenie zrozumienia. Źródła: Arbeidstilsynet Psykososialt arbeidsmiljø, arbeidsmiljøloven § 4-3 i forskrift om utførelse av arbeid rozdz. 1A. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 372/372 różnych skrótów WebP i 372/372 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 372/600 zdjęć, 18/30 pełnych galerii; osiem kursów 1723/4800, 78/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 18 „Wymagania emocjonalne, wsparcie i regeneracja” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 18, wymagania emocjonalne, wsparcie i regeneracja
- Wdrożono `verne18-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: obsługa klienta, wsparcie praktyczne i emocjonalne, regeneracja, poufność, zmiany, ocena organizacji i działania. Źródła: Arbeidstilsynet Psykososialt arbeidsmiljø, arbeidsmiljøloven § 4-3 i forskrift om utførelse av arbeid rozdz. 1A. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 391/391 różnych skrótów WebP i 391/391 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 391/600 zdjęć, 19/30 pełnych galerii; osiem kursów 1742/4800, 79/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 19 „Obciążenie pracą, presja czasu i dostępne zasoby” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 19, obciążenie pracą, presja czasu i dostępne zasoby
- Wdrożono `verne19-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: realny czas i zasoby, priorytety, przerwy, planowanie, pomiar, działania organizacyjne i udział pracowników. Źródła: Arbeidstilsynet Psykososialt arbeidsmiljø, arbeidsmiljøloven § 4-3 i forskrift om utførelse av arbeid rozdz. 1A. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 410/410 różnych skrótów WebP i 410/410 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 410/600 zdjęć, 20/30 pełnych galerii; osiem kursów 1761/4800, 80/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 20 „Nękanie i właściwe postępowanie po zgłoszeniu” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 20, nękanie i właściwe postępowanie po zgłoszeniu
- Wdrożono `verne20-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: rozróżnianie sygnału i ustaleń, poufność, ochrona przed odwetem, rozmowy i działania organizacyjne. Źródła: Arbeidstilsynet Trakassering; Slik bør arbeidsgiver håndtere varsling; arbeidsmiljøloven §§ 2 A-3, 2 A-4 i 4-3. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 429/429 różnych skrótów WebP i 429/429 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 429/600 zdjęć, 21/30 pełnych galerii; osiem kursów 1780/4800, 81/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 21 „Przemoc, groźby i samotna praca” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 21, przemoc, groźby i samotna praca
- Wdrożono `verne21-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: warunki samotnej pracy, dostęp do pomocy, zapobieganie przemocy, komunikacja, szkolenie, organizacja i działania po incydencie. Źródła: forskrift om utførelse av arbeid rozdz. 3A; arbeidsmiljøloven §§ 4-1 i 4-3. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 448/448 różnych skrótów WebP i 448/448 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 448/600 zdjęć, 22/30 pełnych galerii; osiem kursów 1799/4800, 82/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 22 „Ocena ryzyka z rzeczywistym udziałem pracowników” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 22, ocena ryzyka z rzeczywistym udziałem pracowników
- Wdrożono `verne22-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: zagrożenie, narażenie, konsekwencja, niepewność, priorytety, dane, głos pracowników, kontrola i ponowna ocena. Źródła: Arbeidstilsynet Risikovurdering; forskrift om organisering, ledelse og medvirkning §7-1. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 467/467 różnych skrótów WebP i 467/467 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 467/600 zdjęć, 23/30 pełnych galerii; osiem kursów 1818/4800, 83/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 24 „Kontrola zmian i aktualizacja oceny ryzyka” (23 kompletna wcześniej) – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 24, kontrola zmian i aktualizacja oceny ryzyka
- Wdrożono `verne24-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: nowa maszyna, trasa, pogoda, substancja, organizacja, udział, ryzyko resztkowe i sprawdzenie po zmianie. Źródła: Arbeidstilsynet Risikovurdering; forskrift om organisering, ledelse og medvirkning §7-1. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 486/486 różnych skrótów WebP i 486/486 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 486/600 zdjęć, 24/30 pełnych galerii; osiem kursów 1837/4800, 84/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 25 „Prawo wstrzymania pracy i bezpieczne wznowienie” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 25, prawo wstrzymania pracy i bezpieczne wznowienie
- Wdrożono `verne25-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: bezpośrednie zagrożenie, proporcjonalny zakres, pilne powiadomienie, uzgodnienie rozwiązań, spór z Arbeidstilsynet, dowód usunięcia przyczyny. Źródła: arbeidsmiljøloven §6-3; Arbeidstilsynet Verneombud – stansingsrett. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 505/505 różnych skrótów WebP i 505/505 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 505/600 zdjęć, 25/30 pełnych galerii; osiem kursów 1856/4800, 85/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 26 „Wypadki przy pracy, zgłoszenie i wnioski” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 26, wypadki przy pracy, zgłoszenie i wnioski
- Wdrożono `verne26-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: pierwsza pomoc, zgłoszenie ciężkich zdarzeń, dokumentacja, hipotezy systemowe, środki techniczne, kontrola skuteczności. Źródła: arbeidsmiljøloven §§5-1,5-2; Arbeidstilsynet Varsle om arbeidsulykke. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 524/524 różnych skrótów WebP i 524/524 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 524/600 zdjęć, 26/30 pełnych galerii; osiem kursów 1875/4800, 86/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 27 „Zgłaszanie nieprawidłowości i ochrona przed odwetem” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 27, zgłaszanie nieprawidłowości i ochrona przed odwetem
- Wdrożono `verne27-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: kanały, bezstronność, ochrona informacji, prawa stron, ocena ryzyka odwetu, kontakt oraz działania organizacyjne. Źródła: arbeidsmiljøloven rozdz. 2 A; Arbeidstilsynet Slik bør arbeidsgiver håndtere varsling. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 543/543 różnych skrótów WebP i 543/543 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 543/600 zdjęć, 27/30 pełnych galerii; osiem kursów 1894/4800, 87/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 28 „Kontrola urzędowa, nakaz i sprawdzalne działania” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 28, kontrola urzędowa, nakaz i sprawdzalne działania
- Wdrożono `verne28-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: zakres, zabezpieczenie, zawiadomienie i decyzja, termin, dokumentacja i sprawdzenie skuteczności; fikcyjne dokumenty i pomiary wyraźnie odróżnione od urzędowych. Źródła: Arbeidstilsynet Tilsyn; arbeidsmiljøloven rozdz. 18. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 562/562 różnych skrótów WebP i 562/562 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 562/600 zdjęć, 28/30 pełnych galerii; osiem kursów 1913/4800, 88/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 29 „Raport roczny AMU i program doskonalenia” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 29, raport roczny AMU i program doskonalenia
- Wdrożono `verne29-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: skład, równa reprezentacja i BHT, raportowanie, spotkania, odbiorcy, status działań, mierzalne cele, bez fikcyjnych dowodów. Źródła: arbeidsmiljøloven §7-2 ust.6; forskrift om organisering, ledelse og medvirkning §3-7; Arbeidstilsynet Arbeidsmiljøutvalg. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 581/581 różnych skrótów WebP i 581/581 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 581/600 zdjęć, 29/30 pełnych galerii; osiem kursów 1932/4800, 89/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: lekcja 30 „Zintegrowany projekt zakładu: od sygnału do poprawy” – zachować zdjęcie 1, dodać 2–20 i zadania w trzech językach po testach atomowo, kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – Verneombud i AMU: lekcja 30, zintegrowany projekt zakładu od sygnału do poprawy
- Wdrożono `verne30-gallery-20261215-v1`: 20 zdjęć (zachowane 1, 19 nowych ChatGPT image_gen sprawdzonych na faktycznych WebP, bez widocznych twarzy), 57 ćwiczeń i omówień NB/PL/EN: sygnał, udział, ocena ryzyka, warianty techniczne, projekt, działania doraźne i trwałe, udział AMU, weryfikacja, ryzyko resztkowe oraz dokumentowanie. Źródła: Arbeidstilsynet Risikovurdering i Arbeidsmiljøutvalg; arbeidsmiljøloven §7-2. Pochodzenie prywatne; zdjęcia ilustracyjne, nie dowód rzeczywistego zdarzenia lub pomiaru.
- Test atomowy rollback 19, commit 19, ponowienie 0; chronione API 60/60 lokalizacji, 600/600 różnych skrótów WebP i 600/600 skrótów pochodzenia. Nie zmieniano programu, odpowiedzi, zamówień ani zaliczeń.
- Sprzedaż: **8/8** ofert RPC bez zmian, **24/24** formularzy NB/PL/EN na żywo z ceną NOK i okresem 12 miesięcy; bez płatności lub wysyłki formularzy.
- Verneombud 600/600 zdjęć, 30/30 pełnych galerii; osiem kursów 1951/4800, 90/240 pełnych galerii. Odbiór techniczny partii; rzeczywiste dowody nauki, urządzeń, pełnych rund i niezależnego eksperta nadal otwarte.
- Następne konkretne zadanie: Verneombud – odbiór techniczny wszystkich 30 galerii i egzamin końcowy – sprawdzić pełną ścieżkę z dokładnie 20 fotografiami na lekcję; potem dopracować pulę 24 pytań końcowych do trzech odpowiedzi z omówieniem bez zmiany identyfikatorów i kluczy; kontrola sprzedaży. Wszystkie oferty pozostają aktywne.

### 15.12.2026 – osiem kursów, płatność i plan jak w AutoCAD

- Wersja serwera i czytnika `f266ee54` przeszła publikację i kontrolę na żywo w GitHub Actions 49661069173. Osiem ofert NOK ma tryb released. Nie zmieniano cen ani przydziałów. Automatyzacja redakcyjna pozostaje wstrzymana na polecenie Adriana.
- Kolejna wersja WWW oddziela zakup od wcześniej nadanego dostępu. Powrót ze Stripe bez potwierdzenia nie otwiera kursu. Spis w czytniku ma 30 numerowanych lekcji, 8 egzaminów i finał, zaznaczenia zaliczeń, złoty wybór i blokady. Po zdaniu egzaminu uczeń widzi wynik i sam wybiera „Dalej”. Po błędzie może poprawić odpowiedzi. Publiczne programy nie prowadzą już bezpośrednio do poszczególnych lekcji.
- Próba w bazie z wycofaniem zmian na koncie QA przeszła 24/24 ścieżki (8 kursów × NB/PL/EN), po 30 lekcji, 8 niezdanych i 8 poprawionych egzaminów działowych i finał 0/16 następnie 16/16. Sprawdzone bajty 1951 WebP i ich opisy w 3 językach, w tym 30 × 20 zdjęć w Verneombud. Oceny przypadków SJA i HMS kierowników symulowano. Test nie wystawił dyplomu.
- Lokalny Chromium z atrapami usług przeszedł 24 warianty koszyka, 48 widoków planu i po jednej pełnej ścieżce PL dla wszystkich ośmiu kursów, 64 ekranów kontynuacji i 8 plików PDF. 46 testów Node oraz lokalna kontrola wszystkich 24 publicznych programów przeszły. Bez płatności i wiadomości. Wynik publikacji WWW sprawdzić w Actions dla tego commita oraz na stronie.
- Nie zastępuje odbioru eksperckiego, fizycznych urządzeń, pięciu rund ani pomiaru czasu. Pozostało 2849 zdjęć. Następny krok po kontroli WWW to wdrożenie sprawdzonej aktualizacji 24 pytań finałowych Verneombud i AMU w trzech językach, z zachowaniem kluczy i dotychczasowych prób.

## Archiwum wcześniejszych ustaleń i testów

Poniższe wpisy są historyczne. Wzmianki o zamknięciu sprzedaży, poprzednim priorytecie SJA i ograniczeniach związanych ze sprzedażą zostały zastąpione decyzją z 15.12.2026 opisaną na początku dokumentu.

Aktualizacja 15 grudnia 2026. Najnowsza decyzja właściciela: kończyć jeden kurs od początku do pełnego odbioru, uruchomić jego sprzedaż dopiero po spełnieniu wszystkich wymaganych bram i dopiero wtedy przejść do następnego. Bieżącym jedynym priorytetem jest `no-sja-risikovurdering`. Układ nadal ma być wzorowany na kursie Excel. Po każdym przebiegu zapisujemy wynik i jedno konkretne następne zadanie. Automatyzacja ma kontynuować pracę co godzinę w strefie Europe/Oslo.

SJA ma pełne zestawy fotografii w lekcjach 1–30. Sprzedaż zamknięta. Następne konkretne zadanie — SJA — sprawdzić, czy wszystkie 64 odrzucenia w teście ścieżki PL/NB/EN zachowują poprzedni zapis pracy i wynik ucznia.

Bieżący kurs to `no-sja-risikovurdering`. Kurs `no-lift-teori` został bezpiecznie zatrzymany po ukończeniu sprawdzalnego zestawu lekcji 22. Wzorem układu są `app/nauka.tsx` dla `excel-skroty` oraz `src/ExcelAcademyLibrary.tsx`.

Układ kursu podestów przeszedł 180 prób odczytu, po 30 lekcji w PL, NB i EN przy szerokościach 390 i 1365 px. Materiał pobrano funkcją czytnika na zarezerwowanym koncie QA w transakcji wycofanej po odczycie. Próby w Chromium używały lokalnego transportu z tym samym materiałem oraz rzeczywistych plików zdjęć. Osobno sprawdzono całą galerię 20 zdjęć lekcji 7 w obu kierunkach, klawiaturę, zmianę lekcji podczas testu treningowego i odświeżenie strony. Dodatkowe zmiany rozmiaru obejmowały 320, 820, 1100 i 1920 px. Obsłużono opóźnione wczytanie planu, błąd pobrania bazy wiedzy oraz ponowną próbę. Odpowiednie testy nie zapisywały zaliczeń uczestników.

Plan całego kursu jest stały po lewej na komputerze. Telefon korzysta ze zwijanego spisu. Wprowadzenie, przykład z fotografią, ćwiczenia, ciekawostki, wskazówki i zadania są w jednym pionowym toku. Licznik rozróżnia etap i lekcję. Testy zachowania ósmego działu, końcowego egzaminu, błędnej odpowiedzi i powrotu do czytania przeszły przy 390 i 1365 px. Są to próby przeglądarkowe na Linuxie. Testy na wymaganych fizycznych urządzeniach pozostają do wykonania.

| Kolejność | Kurs | Układ | Treść | Fotografie w bazie | Testy | Blokady odbioru | Następna praca |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Podesty ruchome · `no-lift-teori` | 30 lekcji w PL/NB/EN, pamięć lekcji i wznowienie treningu wdrożone oraz potwierdzone live | 30 odrębnych celów, główne opisy 30 lekcji rozbudowane w PL/NB/EN; pełny odbiór treści otwarty | 448, lekcje 1–22 mają po 20 | 48 przejść działów + 6 treningów całości, 84 próby pamięci; backend: 30 lekcji + 8 działów + finał w PL/NB/EN, wycofane QA; lekcje 1–22 mają kontrolę galerii; lekcja 22: 120 przypadków zdjęć, 120 prób wyboru, 54 pisemne i wszystkie odświeżenia z pamięcią; 60/60 metadanych i 60/60 plików zgodnych; pełna regresja: 720 wersji lekcji, 192 pytania banku, 64 egzaminy działów | Dalsze fotografie, pięć pełnych rund bez klucza, urządzenia, ekspert i pomiar rzeczywistej nauki otwarte | Wstrzymany zgodnie z nowym priorytetem; wrócić dopiero po pełnym odbiorze i uruchomieniu sprzedaży SJA |
| 2 | SJA · `no-sja-risikovurdering` | Ścieżka ucznia w Chromium przy 320, 390, 820, 1365 i 1920 px, pamięć galerii i poprawionych wierszy | 30 lekcji PL/NB/EN. Odbiór treści otwarty | 600/600, po 20 w każdej z 30 lekcji | 132 przejścia w Chromium. Po korektach 450 prób modelowych PL/NB/EN w lekcjach 1–30. Wcześniejsze 150 prób PL liczone osobno. | Otwarta kontrola językowa PL/NB/EN. Brak pełnego potwierdzenia 10 środowisk, 480 minut rzeczywistej nauki i niezależnego odbioru eksperckiego. Odbiór końcowy i sprzedaż otwarte. | SJA — sprawdzić, czy wszystkie 64 odrzucenia w teście ścieżki PL/NB/EN zachowują poprzedni zapis pracy i wynik ucznia. |
| 3 | Verneombud i AMU · `no-verneombud-40` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 49 | Ścieżka serwerowa PL/NB/EN z wycofaniem danych QA. Odbiór treści i testy użytkowe otwarte | Treści, fotografie, rundy, urządzenia, ekspert i pomiar czasu otwarte | Po SJA przejść cały kurs i poprawić jego materiały |
| 4 | Rusztowania i drabiny · `no-stillas-stiger-bruker` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 30 | Ścieżka serwerowa PL/NB/EN z wycofaniem danych QA. Odbiór treści i testy użytkowe otwarte | Treści, fotografie, rundy, urządzenia, ekspert i pomiar czasu otwarte | Po Verneombud przejść cały kurs i poprawić jego materiały |
| 5 | Ochrona przed upadkiem · `no-fallsikring-teori` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 30 | Ścieżka serwerowa PL/NB/EN z wycofaniem danych QA. Odbiór treści i testy użytkowe otwarte | Treści, fotografie, rundy, urządzenia, ekspert i pomiar czasu otwarte | Po rusztowaniach przejść cały kurs i poprawić jego materiały |
| 6 | Podstawowe HMS · `no-grunnleggende-hms` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 31 | Ścieżka serwerowa PL/NB/EN z wycofaniem danych QA. Odbiór treści i testy użytkowe otwarte | Treści, fotografie, rundy, urządzenia, ekspert i pomiar czasu otwarte | Po ochronie przed upadkiem przejść cały kurs i poprawić jego materiały |
| 7 | HMS dla kierowników · `no-hms-for-ledere` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 30 | Ścieżka serwerowa PL/NB/EN z wycofaniem danych QA. Odbiór treści i testy użytkowe otwarte | Treści, fotografie, rundy, urządzenia, ekspert i pomiar czasu otwarte | Po podstawowym HMS przejść cały kurs i poprawić jego materiały |
| 8 | Internkontroll · `no-internkontroll` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 30 | Ścieżka serwerowa PL/NB/EN z wycofaniem danych QA. Odbiór treści i testy użytkowe otwarte | Treści, fotografie, rundy, urządzenia, ekspert i pomiar czasu otwarte | Po HMS dla kierowników przejść cały kurs i poprawić jego materiały |

Stan fotografii pochodzi z prywatnej bazy. Łącznie 1248 z wymaganych 4800. Każda z 240 lekcji ma fotografię. Co najmniej 20 zdjęć ma 53 lekcji (22 podestów, 30 SJA i 1 Verneombud). Liczba lekcji z brakami wynosi 187. Pozostaje 3552 zdjęć. Pełny odbiór kursów 0/8. Kolejne uruchomienia pracują wyłącznie nad SJA aż do pełnego odbioru i sprzedaży tego kursu.

Kod i ten rejestr zapisujemy w GitHub. Treść płatnych lekcji, pliki zdjęć i ich metryki pozostają w chronionej bazie. Przed redakcją lekcji zapisujemy jej wersję, a po zmianie sprawdzamy odczyt uczestnika. Odbiory wymagające człowieka mają osobny, jawny stan. Obowiązują AGENTS.md, COURSE_QUALITY_STANDARD.md oraz COURSE_REFERENCE_STILLAS.md, z uwzględnieniem późniejszych decyzji właściciela. Materiały norweskie korzystają z fotografii i zadań zgodnie z decyzją o wyłączeniu dotychczasowych animacji.

Pełny odbiór obejmuje rozwinięte treści, zestawy fotografii, pięć rund uczeń–nauczyciel–krytyk, faktyczny czas nauki, wymagane testy urządzeń i niezależną kontrolę ekspercką. Najnowsza decyzja właściciela dopuszcza uruchamianie sprzedaży kurs po kursie, ale dopiero po pełnym wymaganym odbiorze danego kursu. SJA pozostaje zamknięty do spełnienia tych bram.

Powtarzalne kontrole są w `scripts/test-norway-course-layout-browser.mjs`, `scripts/test-norway-stage-eight-browser.mjs` i testach SQL w `database/tests/20261211-norway-course-media.sql`. Prywatne pliki wejściowe do prób przeglądarkowych pobiera się ponownie z bazy po zmianie treści. Rejestr opisuje sprawdzone wyniki i otwarte zadania dla aktualnej wersji.

W opisie podestów zastąpiono 19 powtarzających się lub niedopasowanych celów w trzech językach. Baza potwierdza 30 różnych celów dla każdego języka. Siódma lekcja ma sześć rozwiniętych części wyjaśnienia, pełny przykład identyfikacji, omówienie rozbieżności, trzy ciekawostki i dwie konkretne wskazówki. Poprzednie i nowe wersje są w prywatnym rejestrze lesson_editorial_versions, odpowiednio pod rewizjami before/after-lift-goals-20261212-v1 oraz before/after-lift7-explained-20261212-v1 i before/after-lift8-explained-20261212-v1. Ósma lekcja ma siedem części z pełnymi obliczeniami dwóch bilansów, obciążenia części wysuwanej i niewiadomej masy paczki. Kontrole transakcyjne potwierdziły zakres zmian. Ponowny odczyt w trzech językach potwierdził nowe cele i oba rozwinięte opisy. W zalogowanej sesji na trenerki.com sprawdzono nowy plan 30 lekcji, przewijanie galerii, informację po błędnej odpowiedzi, poprawę odpowiedzi i przejście między lekcjami 7 oraz 8. Bieżące zadanie zaliczeniowe zachowało swoją pozycję. Wersja układu 17001622fb6e5d97d43fbb2ea02ca86297332eb9 została opublikowana i potwierdzona na żywo. Dodatkowa etykieta części wewnątrz lekcji rozróżnia licznik części od licznika całego kursu.

## Lekcja 6 — dobór sprzętu do całego zadania · 12 grudnia 2026

Zapisano 19 nowych, odrębnych fotografii ChatGPT image_gen, 1536×1024 px, numery 2–20. Pierwszy plik i jego etykiety zachowano. Lekcja ma 20 zdjęć. Zestaw obejmuje alternatywną metodę z ziemi, balkon i wysięg poziomy, otwór i dalszy zakręt, regał, pokrywę posadzki, odwodnienie, osoby i wyposażenie, nieznaną masę paczki, porównanie ofert, przeszkodę nad trasą, warunki hali, pogodę, utrudniony dostęp do dolnego panelu, łączność, pełny obrys maszyny, dostawę zmieniającą dojazd, rejestr brakujących danych i decyzję o całości zadania.

Dziesięć nowych zadań wyboru i dziewięć pisemnych ma cele, tytuły, opisy alternatywne i omówienia w PL/NB/EN. Dane scenariuszy są jawnie fikcyjne. Nie odczytujemy nośności z wyglądu pokrywy, dopuszczalnej masy z koloru urządzenia, warunków powietrza z obecności kanałów ani limitu wiatru z rękawa. Bariera przy pokrywie nie oznacza pełnego zabezpieczenia. Skrzynki przy panelu są przykładem przeszkody; ćwiczenie nie uczy manewru ratunkowego. Nie zmieniono głównego opisu lekcji ani ocenianego banku pytań.

Obejrzano 19 pełnych źródeł i 38 rzeczywistych ramek czytnika przy 390 i 1365 px. Szczegóły potrzebne do zadań pozostają widoczne. Sprawdzono sprzęt, przedmioty, tło, szyby i odbicia; twarzy nie stwierdzono. Nie użyto kolaży, wycinków ani klatek filmu. Wykonano wyłącznie konwersję PNG do WebP. Pełne prompty, pliki źródłowe, sumy SHA-256 źródeł i WebP, cele i zakres oględzin zapisano prywatnie pod wersją lift6-photos-2-20-20261212-v1. To kontrola modelowa; odbiór niezależnego człowieka pozostaje otwarty.

12 grudnia 2026 odczytano źródła pierwotne Arbeidstilsynet dotyczące personløfter, IPAF Site Assessment for MEWP Selection i IPAF Assessment of Ground Conditions. Prywatna metryka oddziela zakres tych źródeł od autorskich scenariuszy. Nie deklarujemy kontroli konkretnego modelu ani aktualnej pełnej normy EN280.

Istniejący scripts/test-norway-lift-one-photo-browser.mjs z NORWAY_PHOTO_LESSON=6 i NORWAY_PHOTO_FIRST_NEW=2 przeszedł 120 odczytów galerii, 120 prób wyboru i 120 odświeżeń wyniku oraz 54 próby pisemne, 54 odświeżenia szkicu i 54 odświeżenia odsłoniętego omówienia. Sprawdzono pusty wpis, reset, ukrycie odpowiedzi, proporcje i brak poziomego przepełnienia. Test obejmuje PL/NB/EN i 390/1365 px w Chromium Linux. Nie wywołano zapisu ocenianego zadania. Syntetyczne notatki badały pamięć interfejsu, nie naukę człowieka. Lokalny transport kandydatów korzystał z chronionych książek z licznikiem lekcji 6 ustawionym lokalnie na 20; nie był podglądem transakcyjnym całej nowej partii.

Pięć transakcji używało blokady, kontroli niezmienionego pierwszego rekordu i porównania dokładnych etykiet, źródeł, WebP oraz wymiarów. Po zapisie funkcja uczestnika potwierdziła 60 zgodności metadanych i 60 sum rzeczywistych plików. Trzy książki zmieniły wyłącznie licznik zdjęć lekcji 6 z 1 na 20. Metryki redakcyjne nie są zwracane uczniowi. Ponowienie wszystkich transakcji zachowało identyczny zestaw i 20 rekordów. Pełna regresja chronionego czytnika przeszła dla 452 plików i 720 wersji językowych lekcji. Anonimowa rola nie ma odczytu tabeli ani wykonania funkcji zdjęć.

Lekcja 9 kursu lift ma teraz 20 odrębnych fotografii: istniejące zdjęcie 1 zachowano, a zdjęcia 2–20 wygenerowano wyłącznie przez ChatGPT image_gen i zapisano jako rewizję `lift9-photos-2-20-20261213-v1`. Dziesięć ujęć ma zadania wyboru, dziewięć odpowiedzi pisemne, każde w PL/NB/EN z uzasadnieniem. Obejrano 19 pełnych plików i 38 rzeczywistych zrzutów czytnika. Pierwszy kandydat zdjęcia 19 odrzucono, ponieważ karta przedstawiała szafę zamiast szerokiej płyty; zaakceptowana wersja pokazuje właściwy materiał. Fotografie nie przypisują rękawom wiatrowym prędkości ani nie tworzą uniwersalnego limitu.

Test lekcji 9 objął 120 odczytów galerii, 120 prób wyboru i odświeżenia wyniku, 54 przypadki pisemne, 54 odświeżenia szkicu i 54 odświeżenia omówienia w PL/NB/EN przy 390 i 1365 px. Nie wykonano zapisu ocenianego zadania. Chroniony odczyt potwierdził 60/60 metadanych i sum plików. Siedem transakcji ponowiono bez duplikatów; digest pozostał `421caf25266f5f50329f99fa9a4b323c`. Pełna regresja potwierdziła 490 zdjęć i 720 wersji lekcji. Materiały lekcji 9 pozostały bez zmian: EN `b9ed1dafde97e153ef6a48be9685d775`, NB `735258fcd3224c71417f21b2ff6ad978`, PL `0fda71a1001b4d0ec45275ea3b298819`. Rola anonimowa nadal nie wykonuje funkcji zdjęć i nie ma dostępu do prywatnego schematu.

Lekcja 8 kursu lift ma teraz 20 odrębnych fotografii: istniejące zdjęcie 1 zachowano, a zdjęcia 2–20 wygenerowano wyłącznie przez ChatGPT image_gen i zapisano jako rewizję `lift8-photos-2-20-20261213-v1`. Dziesięć ujęć ma zadania wyboru, dziewięć odpowiedzi pisemne, każde w PL/NB/EN z uzasadnieniem. Obejrano 19 pełnych plików i 38 rzeczywistych zrzutów czytnika. Pierwszy kandydat zdjęcia 13 odrzucono, ponieważ dublował zestaw materiałów; zastąpiła go wersja pokazująca jeden zestaw rozdzielony między podest i wózek. Pliki nie mają twarzy, a konwersja PNG→WebP nie zmieniała kadru.

Test lekcji 8 objął 120 odczytów galerii, 120 prób wyboru i odświeżenia wyniku, 54 przypadki pisemne, 54 odświeżenia szkicu oraz 54 odświeżenia odsłoniętego omówienia w PL/NB/EN przy 390 i 1365 px. Nie wykonano zapisu ocenianego zadania. Chroniony odczyt potwierdził po 30 lekcji, 8 etapów, 20 metadanych i 20 plików dla każdego języka; 60/60 sum plików zgadza się z bazą. Pięć transakcji ponowiono bez duplikatów i za każdym razem zachowały 20 rekordów oraz digest `93eb9a1149a7fdaedd9c27877c541afd`. Pełna regresja potwierdziła 471 zdjęć i 720 wersji językowych lekcji. Materiały lekcji 8 pozostały bez zmian: EN `ee564b7cc26c8e150b29a535490d8c84`, NB `46a10f8f62e9cd807e1d3631afdb18c5`, PL `7ff440eb91eb308d8b22757ca804a69b`. Rola anonimowa nadal nie wykonuje funkcji zdjęć i nie ma dostępu do prywatnego schematu.

W poprzedniej sesji zapisano kolejno lekcje 4, 5 i 6: 57 nowych zdjęć, 171 wersji językowych nowych zadań i trzy zestawy po 20 zdjęć z zachowaniem wcześniejszych plików. Łączne testy tych trzech galerii: 360 odczytów, 360 prób wyboru z odświeżeniem, 162 próby pisemne, 162 odświeżenia szkiców i 162 omówień. Kontrola po zapisach objęła 180 metadanych i 180 sum plików. Każdą partię ponowiono bez duplikatów. To ukończony fragment produkcji materiałów i sprawdzania czytnika, bez pełnego odbioru etapu lub kursu.

## Lekcja 10 — nośność podłoża i ukryte pustki · 13 grudnia 2026

Zachowano istniejące zdjęcie 1 i zapisano fotografie 2–20 wygenerowane wyłącznie przez ChatGPT image_gen jako rewizję `lift10-photos-2-20-20261213-v1`. Zestaw pokazuje między innymi naprawiony pas asfaltu, strop garażu, cztery punkty kół, pokrywy i odwodnienie, dawny wykop, płyty podpierające, miękkie pobocze, podłoże po deszczu, zmianę nawierzchni przy wykopie, odsłonięte instalacje oraz komorę ukrytą pod nawierzchnią. Dziesięć zdjęć ma zadania wyboru, dziewięć odpowiedzi pisemne, każde w PL/NB/EN z uzasadnieniem. Fotografie nie uczą wnioskowania o nośności z wyglądu nawierzchni.

Obejrzano 19 pełnych plików 1536×1024 px i 38 rzeczywistych ramek czytnika przy 390 i 1365 px. Wszystkie ujęcia odpowiadają konkretnym ćwiczeniom, nie mają widocznych twarzy ani znaków firmowych. Nie użyto animacji, kolaży ani wycinków. Konwersja PNG→WebP nie zmieniała kadru. Pełne prompty, sumy SHA-256, cele, źródła pierwotne i zakres oględzin zapisano w prywatnej metryce. Odbiór niezależnego człowieka oraz test fizycznych urządzeń pozostają otwarte.

Test lekcji 10 objął 120 odczytów galerii, 120 prób wyboru z odświeżeniem wyniku, 54 przypadki pisemne, 54 odświeżenia szkicu i 54 odświeżenia odsłoniętego omówienia w PL/NB/EN przy 390 i 1365 px. Nie wykonano zapisu ocenianego zadania. Pierwszy przebieg ujawnił wyłącznie kolizję tekstu syntetycznej odpowiedzi z modelem w teście; dane testowe rozdzielono i pełny przebieg powtórzono pomyślnie.

Chroniony czytnik potwierdził po 30 lekcji, 8 etapów oraz 20 zdjęć lekcji 10 w każdym języku. Zgodnych jest 60/60 sum rzeczywistych plików. Siedem transakcji zapisano i ponowiono bez duplikatów; digest lekcji pozostał `6466aece56fa850cd2bc6b70484c1484`. Pełna regresja potwierdziła 509 zdjęć i 720 wersji językowych lekcji. Materiały lekcji 10 pozostały bez zmian: EN `a09759ea061afb61b82985300afebf5b`, NB `c485c9c895eaee8304da4e97aae21d74`, PL `bb42f107792ee80cd8cd961e5556aed1`. Rola anonimowa nadal nie wykonuje funkcji kursu ani galerii.

Zakupów, postępów, oddanych odpowiedzi, formalnych pytań i kodu produkcyjnego nie zmieniano. Animacje pozostają wyłączone; dwa istniejące pliki ruchome nie zostały zmienione ani włączone w tej partii. Wszystkie osiem kursów nadal ma status draft, więc sprzedaż pozostaje zamknięta. Pięć pełnych rund bez klucza, wymagane fizyczne urządzenia, niezależny ekspert i pomiar rzeczywistej nauki są otwarte. Bieżąca automatyzacja pozostaje aktywna; nie utworzono drugiej i nie uruchomiono płatnej usługi. Następne konkretne zadanie: lekcja 12 kursu lift od zdjęcia 2; lekcje 1–11 mają już po 20 ujęć.

## Lekcja 11 — obszar pracy i równoczesne operacje · 13 grudnia 2026

Zachowano istniejące zdjęcie 1 i zapisano fotografie 2–20 wygenerowane wyłącznie przez ChatGPT image_gen jako rewizję `lift11-photos-2-20-20261213-v1`. Zestaw pokazuje pełną strefę pracy podestu, osobne trasy pieszych i dostaw, dostępne wyjście ewakuacyjne, martwy narożnik, wczesną dostawę, przekazanie zmiany, kontrolowany dostęp, rozdzielenie operacji w czasie oraz zmianę warunków po ustawieniu palety. Pierwszy kandydat zdjęcia 10 odrzucono jako makietę; zastąpiło go pełnowymiarowe stanowisko planowania przy rzeczywistej hali. Dziesięć ujęć ma pytania wyboru, dziewięć odpowiedzi pisemne, każde w PL/NB/EN z uzasadnieniem.

Obejrzano 19 zaakceptowanych pełnych plików 1536×1024 px oraz zachowane zdjęcie 1. Odrzucony plik i przyczynę odrzucenia zapisano w prywatnej metryce. Wszystkie zaakceptowane sceny odpowiadają konkretnym zadaniom i nie mają widocznych twarzy. Obejrzenie 38 rzeczywistych ramek czytnika przy 390 i 1365 px potwierdziło czytelność kadrów. Konwersja PNG→WebP nie zmieniała kadru; animacji nie tworzono.

Test lekcji 11 objął 120 przypadków zdjęć, 120 prób wyboru z odświeżeniem wyniku, 54 przypadki pisemne, 54 odświeżenia szkicu i 54 odświeżenia odsłoniętego omówienia w PL/NB/EN przy 390 i 1365 px. Nie wykonano zapisu ocenianego zadania. Chroniony czytnik zwrócił po 30 lekcji, 8 etapów, 20 dokładnych metadanych oraz 20 plików w każdym języku; zgodnych jest 60/60 sum plików. Pełna regresja przeszła dla 528 zdjęć i 720 wersji językowych lekcji.

Zapis ponowiono bez duplikatów: liczba nowych rekordów przy powtórzeniu wyniosła 0, a digest przed i po pozostał `60e49b7522c5cd1e017751be8d97d259953a4b002d28864d564a2324104abf97`. Materiały lekcji 11 pozostały bez zmian: EN `d65f5a7a34410bf752294b97a69829a0`, NB `5a40a7dd162223173de57aa57fcb0490`, PL `bf68dbaa2d5271113eed088822fb7890`. Rola anonimowa nadal nie wykonuje funkcji kursu ani galerii. Sprzedaż pozostaje zamknięta. Odbiór człowieka, wymagane urządzenia, pięć pełnych rund uczeń–nauczyciel–krytyk i pomiar rzeczywistej nauki pozostają jawnie otwarte.

## Lekcja 12 — historia kontroli i protokół jednostki uprawnionej · 13 grudnia 2026

Zachowano istniejące zdjęcie 1 i zapisano fotografie 2–20 wygenerowane wyłącznie przez ChatGPT image_gen jako rewizję `lift12-photos-2-20-20261213-v1`. Zestaw rozróżnia protokół kontroli specjalistycznej, historię konserwacji i listę przed użyciem. Obejmuje dopasowanie identyfikatora maszyny, trzy przykładowe teczki, zasadę 12 miesięcy i dodatkowe kontrole po przeciążeniu, większej naprawie, długim postoju oraz pracy w wymagającym środowisku. Pokazuje również braki przy przekazaniu najmu, ciągłość dokumentacji przy zmianie właściciela, uszkodzony protokół, dokument elektroniczny, zakres kontroli, wymianę części, dowód zamknięcia uwagi i końcową decyzję odbioru.

Dziesięć fotografii ma zadania wyboru, dziewięć odpowiedzi pisemne, każde w PL/NB/EN z uzasadnieniem. Obejrzano zachowane zdjęcie 1, 19 zaakceptowanych źródeł 1536×1024 px i 38 rzeczywistych ramek czytnika przy 390 i 1365 px. Pierwszy kandydat zdjęcia 2 odrzucono z powodu sztucznych nakładek graficznych, a pierwszy kandydat zdjęcia 16 z powodu czytelnego syntetycznego tekstu. Oba zastąpiono nowymi plikami. Zaakceptowane kadry nie mają widocznych ludzi ani twarzy. Konwersja PNG→WebP nie zmieniała kadru. Animacji nie tworzono.

Test przeglądarkowy objął 120 przypadków zdjęć, 120 prób wyboru i 120 odświeżeń wyniku, 54 odpowiedzi pisemne, 54 odświeżenia szkicu oraz 54 odświeżenia odsłoniętego omówienia w PL/NB/EN przy 390 i 1365 px. Nie zapisano ocenianego zadania. Chroniony czytnik potwierdził 60/60 dokładnych metadanych, 60/60 sum rzeczywistych plików i zgodny tytuł oraz opis lekcji we wszystkich trzech językach. Ponowienie zapisu dodało 0 rekordów i zachowało digest `2cfb7af07188c5aed768679940b062c8b1f5164db1c9dd729ae2529e62beea87`. Pełna regresja potwierdziła 547 zdjęć oraz 720 wersji językowych lekcji.

Materiał lekcji nie był zmieniany: EN `0bac7e529373dae2ec2286e3f6f6053e`, NB `b8ddbc7417aed7826308a02d408f1de8`, PL `b84c6a46f311930991ed9747857e7ee7`. Metryka prywatna zawiera źródłowe i podawane sumy SHA-256, prompty, źródła Arbeidstilsynet oraz przyczyny dwóch odrzuceń. Rola anonimowa nadal nie wykonuje funkcji kursu ani galerii i nie ma odczytu prywatnej tabeli. Zakupów, postępów, odpowiedzi uczestników, pytań formalnych ani kodu produkcyjnego nie zmieniano.

Sprzedaż pozostaje zamknięta. Odbiór człowieka, wymagane fizyczne urządzenia, pięć pełnych rund uczeń–nauczyciel–krytyk oraz pomiar rzeczywistej nauki są jawnie otwarte. Ten następny fragment został wykonany: lekcje 1–13 mają po 20 fotografii. Aktualne następne zadanie jest zapisane w tabeli i w sekcji lekcji 13 poniżej.


## Lekcja 13 — oględziny i oznaki uszkodzenia · 13 grudnia 2026

Zachowano istniejące zdjęcie 1 i zapisano fotografie 2–20 wygenerowane wyłącznie przez ChatGPT image_gen jako rewizję `lift13-photos-2-20-20261213-v1`. Zestaw pokazuje między innymi przetarty przewód hydrauliczny, uszkodzoną bramkę i poręcz, pęknięcie przy spoinie, korozję akumulatora, brak mocowania koła, uszkodzone sterowanie, zgnieciony przewód, wgniecenie przy punkcie obrotu, nieczytelne oznaczenie, korozję podłogi platformy, uszkodzoną stopę stabilizatora, odkształcony punkt kotwienia, nieszczelną skrzynkę elektryczną, opuszczanie awaryjne, układ kierowniczy oraz końcowy zapis czterech stref. Pierwszy kandydat zdjęcia 2 odrzucono, ponieważ był złożonym kadrem zamiast pojedynczej fotografii. Zaakceptowana wersja pokazuje jedno ciągłe ujęcie.

Dziesięć fotografii ma zadania wyboru, dziewięć odpowiedzi pisemne, każde w PL/NB/EN z uzasadnieniem. Zadania uczą oddzielania obserwowanego objawu od niepotwierdzonej diagnozy, jawnego statusu „nie sprawdzono”, wstrzymania użycia oraz przekazania do fachowej oceny. Nie uczą dotykania wycieków, wchodzenia pod podniesioną konstrukcję, samodzielnego otwierania osłon ani potwierdzania nośności na podstawie zdjęcia.

Obejrzano zachowane zdjęcie 1, 19 zaakceptowanych źródeł 1536×1024 px i 38 rzeczywistych ramek czytnika przy 390 i 1365 px. Zaakceptowane kadry są pojedynczymi fotografiami bez widocznych osób i twarzy. Konwersja PNG→WebP nie zmieniała kadru. Animacji nie tworzono. Pełne prompty, pliki źródłowe, sumy SHA-256, źródła Arbeidstilsynet, zakres oględzin i przyczynę odrzucenia zapisano w prywatnej metryce.

Test przeglądarkowy objął 120 przypadków zdjęć, 120 prób wyboru i 120 odświeżeń wyniku, 54 odpowiedzi pisemne, 54 odświeżenia szkicu oraz 54 odświeżenia odsłoniętego omówienia w PL/NB/EN przy 390 i 1365 px. Nie zapisano ocenianego zadania ani postępu uczestnika. Chroniony czytnik potwierdził 60/60 dokładnych metadanych i 60/60 sum rzeczywistych plików. Tytuł, opis i licznik 20 zdjęć są dokładnie zgodne z prywatnym materiałem, a każda wersja językowa nadal zawiera 30 lekcji. Ponowienie zapisu dodało 0 rekordów i zachowało digest `2b63bfc6f21078b18bbcffc3c5bbe3025d5caaaf200c80fd2dd7a0dc87889145`. Pełna regresja potwierdziła 566 zdjęć oraz 720 wersji językowych lekcji.

Materiał lekcji nie był zmieniany: EN `81ec02d11fd94644978f8b3d8fc8cb80d400a4699bbe3059ae06c2175448e807`, NB `b55b429a2f5d8d85cacdd6ccf801102dc8122a51b8a5340087775ec87b872cec`, PL `3bfe511810a3c5016fa0b2999956ba7531130c740f5e03d95d418869e6bfde71`. Rola anonimowa nadal nie wykonuje funkcji kursu ani galerii. Zakupów, postępów i odpowiedzi uczestników nie zmieniano.

Sprzedaż pozostaje zamknięta. Odbiór niezależnego człowieka, testy na wymaganych fizycznych urządzeniach, pięć pełnych rund uczeń–nauczyciel–krytyk oraz pomiar rzeczywistej nauki pozostają jawnie otwarte. Następne konkretne zadanie: lekcja 14 „Kontrola funkcjonalna i systemy bezpieczeństwa”, od zdjęcia 2; lekcje 1–13 mają już po 20 fotografii.

## Lekcja 14 — kontrola funkcjonalna i systemy bezpieczeństwa · 13 grudnia 2026

Zachowano istniejące zdjęcie 1 i zapisano fotografie 2–20 wygenerowane wyłącznie przez ChatGPT image_gen jako rewizję `lift14-photos-2-20-20261213-v1`. Zestaw obejmuje przygotowanie strefy, osobny zapis oczekiwania i obserwacji, jawny status próby niewykonanej, oba stanowiska sterowania, odniesienie do instrukcji modelu, bramkę i czujnik, wyłącznik krańcowy, sygnały ostrzegawcze, trasę kierowania i hamowania, opuszczanie awaryjne, dodatkowe zabezpieczenie kosza, zabezpieczenie przed ubytkiem podłoża, cztery stabilizatory, kontrolę po wymianie elementu, trzy statusy wyniku, przekazanie otwartych punktów, dziesięć zgodności z jednym odchyleniem, brak bezpiecznych warunków i końcową kartę przekazania.

Dziesięć fotografii ma zadania wyboru, dziewięć odpowiedzi pisemne, każde w PL/NB/EN z uzasadnieniem. Zadania oddzielają wygląd od działania, wymaganie od obserwacji oraz zgodność od niezgodności i braku próby. Nie uczą obchodzenia blokad, improwizowania testów ani automatycznego przenoszenia starego wyniku po naprawie. Obejrzano zachowane zdjęcie 1, 19 pełnych źródeł 1536×1024 px i 38 rzeczywistych ramek czytnika przy 390 i 1365 px. Wszystkie zaakceptowane kadry są pojedynczymi fotografiami bez widocznych osób i twarzy; nie odrzucono żadnego z 19 kandydatów. Konwersja PNG→WebP nie zmieniała kadru. Animacji nie tworzono.

Test przeglądarkowy objął 120 przypadków zdjęć, 120 prób wyboru i 120 odświeżeń wyniku, 54 odpowiedzi pisemne, 54 odświeżenia szkicu oraz 54 odświeżenia odsłoniętego omówienia w PL/NB/EN przy 390 i 1365 px. Nie zapisano ocenianego zadania, postępu ani odpowiedzi uczestnika. Chroniony czytnik potwierdził 60/60 kompletnych metadanych i 60/60 sum rzeczywistych plików. Tytuł, opis i licznik 20 zdjęć są dokładnie zgodne z prywatnym materiałem, a każda wersja językowa nadal zawiera 30 lekcji. Ponowienie zapisu dodało 0 rekordów. Digest zestawu lekcji wynosi `2a83fd8c6506e566589ce1df78470a3dc5020c6d9e5cf811584024488c14a2dd`, a digest wszystkich 585 fotografii `2e2b9eee868392425e3412996f025f1d8dfc737bcc49afc01a99099f0bb089f9`.

Pełna regresja odczytała 720 lokalizowanych lekcji, sprawdziła 192 pozycje banku i 64 egzaminy działów. Materiał lekcji nie był zmieniany: EN `c47d6aee089233937e45ff9e0350063919e0addaeea2ab417624add40c7e78e6`, NB `ed83d1766a6c1803d4762bee9de5379260c4f12338bdd8d9464af9e350ac9003`, PL `be862ebd92e30476d8ca22d77b4adc8643b4ce9a3ddc90f8c5a0607a2b0ef243`. Rola anonimowa nadal nie wykonuje funkcji kursu ani galerii. Zakupów, postępów, odpowiedzi uczestników, banku pytań i kodu produkcyjnego nie zmieniano.

Sprzedaż pozostaje zamknięta. Odbiór niezależnego człowieka, testy na wymaganych fizycznych urządzeniach, pięć pełnych rund uczeń–nauczyciel–krytyk oraz pomiar rzeczywistej nauki pozostają jawnie otwarte. Następne konkretne zadanie: lekcja 15 „Niezgodności, wycofanie i przywrócenie do użycia”, od zdjęcia 2; lekcje 1–14 mają już po 20 fotografii.

## Lekcja 15 — niezgodności, wycofanie i przywrócenie do użycia · 13 grudnia 2026

Zachowano istniejące zdjęcie 1 i zapisano fotografie 2–20 wygenerowane wyłącznie przez ChatGPT image_gen jako rewizję `lift15-photos-2-20-20261213-v1`. Zestaw pokazuje pierwsze zgłoszenie usterki, kontrolę klucza głównego i zapasowego, jednoznaczną identyfikację maszyny, przekazanie stanu i odpowiedzialności, strefę kwarantanny, bezpieczne przygotowanie utrzymania, identyfikowalność wymienionej części, naprawę funkcji bezpieczeństwa, kontrolę po naprawie, naprawę jedynie kosmetyczną, jeden nierozwiązany punkt, dowód wykonania naprawy, dopasowanie zwolnienia do konkretnej maszyny, sprzeczne przekazanie, zakończoną naprawę bez kontroli, niepełną tablicę zwolnienia, przeciwne statusy oraz pełny łańcuch od zgłoszenia do formalnego dopuszczenia.

Dziesięć fotografii ma zadania wyboru, dziewięć odpowiedzi pisemne, każde w PL/NB/EN z uzasadnieniem. Zadania wymagają dokładnego faktu i miejsca usterki, wycofania z użycia, kontroli dostępu, powiązania dokumentów z maszyną, odpowiedzialnego i następnego działania. Rozróżniają dowód naprawy, kontrolę po naprawie oraz formalne zwolnienie. Przy sprzecznych statusach obowiązuje bezpieczniejszy stan. Kurs nie uczy diagnozowania ze zdjęcia, obchodzenia blokady ani uznawania zakończonej naprawy za automatyczną zgodę na użytkowanie.

Obejrzano zachowane zdjęcie 1, 19 zaakceptowanych źródeł 1536×1024 px i 38 rzeczywistych ramek czytnika przy 390 i 1365 px. Zaakceptowane kadry są pojedynczymi fotografiami bez widocznych osób, twarzy, marek i czytelnego syntetycznego tekstu. Odrzucono pięciu kandydatów: zdjęcia 6 i 11 za czytelne napisy, zdjęcia 16 i 20 za niepożądane piktogramy oraz pierwszą wersję zdjęcia 18 za czytelne angielskie etykiety. Każdy został zastąpiony nowym, obejrzanym plikiem. Konwersja PNG→WebP nie zmieniała kadru. Animacji nie tworzono.

Test przeglądarkowy objął 120 przypadków zdjęć, 120 prób wyboru i 120 odświeżeń wyniku, 54 odpowiedzi pisemne, 54 odświeżenia szkicu oraz 54 odświeżenia odsłoniętego omówienia w PL/NB/EN przy 390 i 1365 px. Nie zapisano ocenianego zadania, postępu ani odpowiedzi uczestnika. Chroniony czytnik potwierdził 60/60 dokładnych metadanych, 60/60 sum rzeczywistych plików oraz trzy książki po 30 lekcji z licznikiem 20 zdjęć. Ponowienie ośmiu partii zapisu dodało 0 rekordów. Digest zestawu lekcji wynosi `ac4c9186ee50475179a528653efbe26cc7134ea20868301a0f7042d408084bfb`, digest 315 fotografii kursu lift `8d75c54304ab1d9bae175ee41c3d15516e8b2a57a83bf3d156d14eb70d445a89`, a digest wszystkich 604 fotografii `3050be910456f0329cf00db306b72646829ee425620eeb312f3cb17c3aa824e8`.

Pełna regresja odczytała 720 lokalizowanych lekcji, sprawdziła 192 pozycje banku i 64 egzaminy działów. Materiał lekcji nie był zmieniany: EN `158ecb076860bc294c8a307bd36d1b0425688cfe29c7dcbfc5171a0fc5b918df`, NB `9fdc4226145489c67eaa457c25741c0769eb1a9abd07999ea113fcce9cd202a6`, PL `e2912966d06b661cc8562aaad367848b211dc240851cfdc5ac78125c4fffb4b5`. Pełne prompty, sumy źródeł i WebP, odrzucone pliki, przyczyny odrzucenia i źródła Arbeidstilsynet zapisano w chronionym rejestrze pod rewizją `photo-editorial-lift15-photos-2-20-20261213-v1` (MD5 `8156969d9df31633bf0c782fcfbee810`). Rola anonimowa nie wykonuje funkcji kursu ani galerii i nie ma dostępu do prywatnej tabeli. Zakupów, postępów, odpowiedzi uczestników, banku pytań i kodu produkcyjnego nie zmieniano.

Sprzedaż pozostaje zamknięta. Odbiór niezależnego człowieka, testy na wymaganych fizycznych urządzeniach, pięć pełnych rund uczeń–nauczyciel–krytyk oraz pomiar rzeczywistej nauki pozostają jawnie otwarte. Następne konkretne zadanie: lekcja 16 „Zapobieganie upadkom: poręcze i zabezpieczenie osobiste”, od zdjęcia 2; lekcje 1–15 mają już po 20 fotografii.

## Lekcja 16 — zapobieganie upadkom: poręcze i zabezpieczenie osobiste · 13 grudnia 2026

Zachowano istniejące zdjęcie 1 i zapisano fotografie 2–20 wygenerowane wyłącznie przez ChatGPT image_gen jako rewizję `lift16-photos-2-20-20261213-v1`. Zestaw pokazuje kompletną zamkniętą ochronę zbiorową, planowanie pracy z podłogi kosza, punkt poza bezpiecznym zasięgiem, niedopuszczalną drabinę i skrzynkę w koszu, krótki system ograniczenia zasięgu, dwa systemy o odmiennym celu, punkt kotwiczenia konkretnej maszyny, improwizowane mocowanie do poręczy, planowanie dla każdego użytkownika, równoległą kontrolę spadających przedmiotów, uszkodzoną poręcz, przetarte szelki, kompatybilność całego systemu, plan ratunkowy, nieznany prześwit, długość linki, niedopuszczalny uchwyt narzędziowy, sprzeczne instrukcje i końcową hierarchię środków.

Dziesięć fotografii ma zadania wyboru, dziewięć odpowiedzi pisemne, każde w PL/NB/EN z uzasadnieniem. Zadania wymagają pierwszeństwa ochrony zbiorowej, pracy obiema stopami na podłodze kosza, rozróżnienia ograniczenia zasięgu od powstrzymywania upadku oraz potwierdzenia funkcji punktu i systemu w instrukcji dokładnego modelu. Nie uczą wspinania, doboru sprzętu po wyglądzie, improwizowanych punktów ani uznawania szelek za zgodę na nieprawidłowe użycie platformy. Powstrzymywanie upadku jest łączone z prześwitem i wykonalnym ratunkiem, a nie z samym posiadaniem zestawu.

Obejrzano zachowane zdjęcie 1, 19 zaakceptowanych źródeł 1536×1024 px i 38 rzeczywistych ramek czytnika przy 390 i 1365 px. Wszystkie zaakceptowane kadry są pojedynczymi fotografiami z opuszczoną, wyłączoną maszyną, bez widocznych osób, twarzy, rąk, odbić ludzi, marek i czytelnego syntetycznego tekstu. Nie pokazują podniesionej platformy ani aktywnego użycia wyposażenia. Nie odrzucono żadnego z 19 kandydatów. Konwersja PNG→WebP nie zmieniała kadru. Animacji nie tworzono.

Test przeglądarkowy objął 120 przypadków zdjęć, 120 prób wyboru i 120 odświeżeń wyniku, 54 odpowiedzi pisemne, 54 odświeżenia szkicu oraz 54 odświeżenia odsłoniętego omówienia w PL/NB/EN przy 390 i 1365 px. Nie zapisano ocenianego zadania, postępu ani odpowiedzi uczestnika. Chroniony czytnik potwierdził 60/60 dokładnych metadanych, 60/60 sum rzeczywistych plików oraz trzy książki po 30 lekcji z licznikiem 20 zdjęć. Ponowienie ośmiu partii zapisu dodało 0 rekordów. Digest zestawu lekcji wynosi `1a224613194fd11edfdfb6f24a5d890a0be472885c97a6fdddd09bdb1d2cb9b0`, digest 334 fotografii kursu lift `4e6418b501aab3cfd8976fe93e46a04a2812b126632ebe912262ff3b17e3c261`, a digest wszystkich 623 fotografii `bb5196c8618ae4e01b714db792c15cc9f9d01ce8a55e70eae5aac2b8f2bc5437`.

Pełna regresja odczytała 720 lokalizowanych lekcji, sprawdziła 192 pozycje banku i 64 egzaminy działów. Materiał lekcji nie był zmieniany: EN `f2b341ad9047125403159f4a55144fb4d31c73db9f231f4eaf08322131162785`, NB `fc58320f73ee0b7d7e83cc81866544526f2a562157541344cc01c4d0f8938de0`, PL `aede2a20ceac493a3efe76d4c5d6fed84f73dfb5ce264a87e27ffa38a7483214`. Pełne prompty, sumy źródeł i WebP, zakres oględzin oraz bieżące źródła Arbeidstilsynet zapisano w chronionym rejestrze pod rewizją `photo-editorial-lift16-photos-2-20-20261213-v1` (MD5 `a3ede22cba3718d42870a5e47bbf421d`). Rola anonimowa nie wykonuje funkcji kursu ani galerii. Zakupów, postępów, odpowiedzi uczestników, banku pytań i kodu produkcyjnego nie zmieniano.

Sprzedaż pozostaje zamknięta. Odbiór niezależnego człowieka, testy na wymaganych fizycznych urządzeniach, pięć pełnych rund uczeń–nauczyciel–krytyk oraz pomiar rzeczywistej nauki pozostają jawnie otwarte. Lekcje 1–16 mają już po 20 fotografii; następne zadanie tego fragmentu wykonano w opisanej niżej lekcji 17.

## Lekcja 17 — ruch pod koszem · 13 grudnia 2026

Zachowano istniejące zdjęcie 1 i zapisano 19 nowych, odrębnych fotografii ChatGPT image_gen jako rewizję `lift17-photos-2-20-20261213-v1`. Lekcja ma 20 zdjęć. Zestaw pokazuje pełny obrys pracy zamiast samego podwozia, otwarte wejście boczne, dostawę blokującą trasę pieszą, wspólny punkt ruchu pieszego i pojazdów, ślepy narożnik, zablokowane obejście, kontrolę spadających przedmiotów, nakładanie stref dwóch maszyn, obejście bez blokowania ratunku, przerwę w barierze, zachowaną drogę awaryjną, barierę zasłoniętą przez dostawę, utrwalony skrót po odjeździe pojazdu, widoczność o zmierzchu, role przy bramce, cztery kierunki dojścia, rozdział ruchu pieszego i dostaw, różnicę między planem i obserwacją oraz końcowe zwolnienie całego układu.

Dziesięć fotografii ma zadania wyboru, dziewięć odpowiedzi pisemne; każde zadanie ma odrębny tytuł, opis i uzasadnienie w PL/NB/EN. Scenariusze wymagają kontroli wszystkich planowanych pozycji kosza, wejść, rzeczywistej trasy użytkownika i punktu, w którym można jeszcze zatrzymać wejście. Nie wprowadzają uniwersalnej odległości strefy i nie uznają samej bariery, karty ani braku ludzi na zdjęciu za dowód gotowości. Odjazd pojazdu nie zamyka problemu bez potwierdzenia rzeczywistego zachowania pieszych.

Obejrzano 19 pełnych źródeł 1536×1024 px, wspólną planszę porównawczą i 38 rzeczywistych ramek czytnika przy 390 i 1365 px. Wszystkie zaakceptowane kadry są pojedynczymi fotografiami z opuszczoną, wyłączoną maszyną; nie pokazują widocznych osób, twarzy, rąk ani odbić ludzi. Nie użyto animacji, kolaży, podniesionych platform, marek ani czytelnych instrukcji syntetycznych. Nie odrzucono żadnego kandydata. Konwersja PNG→WebP nie zmieniała kadru.

Test czytnika objął 120 przypadków zdjęć, 120 prób wyboru, 120 odświeżeń wyniku, 54 przypadki pisemne, 54 odświeżenia szkicu i 54 odświeżenia odsłoniętego omówienia w PL/NB/EN przy 390 i 1365 px. Nie zapisano ocenianego zadania, postępu ani odpowiedzi uczestnika. Chroniony odczyt potwierdził 60/60 metadanych, 60/60 sum plików oraz trzy książki po 30 lekcji z licznikiem 20 zdjęć. Powtórzenie wszystkich partii zapisu dodało 0 rekordów.

Lekcja ma digest `43fb06e14c43ce7b65146c6a4c32b4443fc8a4a643e900ba9957049ce0254e9f`; digest 353 fotografii kursu lift to `2e96d800557d1d71adb48372b6c314d3b1e81d7931fb3b97328729f9645cd536`, a digest wszystkich 642 fotografii to `e0d3efee1a1cfa0118e9a8edf1326c8fb1493a41d822f1e71b1791fee0455a41`. Materiał lekcji pozostał bez zmian: EN `26fa777dbc4be54f1d27dded8d27deccbf7225cfe365c000f830e8b8020bb20b`, NB `f12930737ad67a74cfd73db5bc8b82db81042d732d287aae6fa7df0a81ef84b5`, PL `46b07ef520dcc986bae9d5f04f6ce155df4c922dc4c068eb7d2544b3cb5e402b`. Prywatny zapis pochodzenia ma MD5 `a736659dcf18bd2177dc855e32c39f78`.

Pełna regresja odczytała 720 lokalizowanych lekcji, sprawdziła 192 pozycje banku i 64 egzaminy działów. Rola anonimowa nadal nie wykonuje funkcji kursu ani galerii. Zakupów, postępów, odpowiedzi uczestników, banku pytań i kodu produkcyjnego nie zmieniano. Odbiór niezależnego człowieka, testy na fizycznych urządzeniach, pięć pełnych rund uczeń–nauczyciel–krytyk i pomiar rzeczywistej nauki pozostają otwarte; sprzedaż pozostaje zamknięta.

Następne konkretne zadanie: lekcja 18 „Zasięg a pozycja ciała” / „Rekkevidde og arbeidsstilling” / “Reach and body position”. Zachować zdjęcie 1, a od zdjęcia 2 przygotować odrębne sceny bezpiecznej pozycji ciała, ponownego ustawienia maszyny i kontroli przed kontynuacją. Lekcje 1–17 mają już po 20 fotografii.

## Lekcja 18 — zasięg a pozycja ciała · 13 grudnia 2026

Zachowano zdjęcie 1. Do chronionej bazy dodano fotografie 2–20 oraz po 19 odrębnych zadań w PL/NB/EN (10 wyboru i 9 pisemnych), rewizja `lift18-photos-2-20-20261213-v1`. Zestaw obejmuje obie stopy na podłodze, brak dostępu do punktu, rurę między koszem a pracą, odrzucenie drabiny i skrzynki, dobór do geometrii zadania, kanał pod nowym stanowiskiem, belkę nad koszem, dokumenty nowej lokalizacji, ruch przy drzwiach, neutralną pozycję w ćwiczeniu przy ziemi, rozmieszczenie narzędzi, szeroki element, przeciwwagę, oddzielną ocenę dostępu i podparcia, alternatywę z ziemi, trasę przemieszczenia, identyfikację instrukcji oraz porównanie wariantów A/B/C. Pytania i omówienia są różne dla każdego ujęcia. Kolor karty, wygląd pokrywy i obecność teczki nie są uznawane za potwierdzenie gotowości.

Wszystkie 19 źródeł obejrzano w pełnym rozmiarze oraz w 38 faktycznych kadrach czytnika. Trzy zdjęcia przedstawiają ćwiczenie na opuszczonej platformie z osobą wykadrowaną poniżej głowy; na żadnym nie stwierdzono widocznej twarzy, także w tle i odbiciach. Pozostałe sceny są puste. Maszyny są nieruchome i opuszczone; nie powstały animacje ani kolaże. Konwersja PNG→WebP nie zmieniła kadru. Nie odrzucono kandydata.

Test Chromium Linux przy 390 i 1365 px w PL/NB/EN: 120 odczytów zdjęć, 120 prób wyboru z odświeżeniem wyniku, 54 odpowiedzi pisemne, 54 odświeżenia szkicu i 54 odświeżenia omówienia. To syntetyczne sprawdzenie interfejsu, bez zapisu ocenianej pracy i bez pomiaru nauki człowieka. Chroniony czytnik potwierdził 60/60 dokładnych metadanych, wraz z pytaniami, 60/60 sum plików oraz trzy książki po 30 lekcji z licznikiem 20 zdjęć. Materiał główny, zakupów, postępów, odpowiedzi i banku egzaminacyjnego nie zmieniano.

Zapis 12 partii ponowiono — 0 nowych rekordów, 0 konfliktów. Negatywna próba błędnego hasha zachowanego zdjęcia dała guard=false i 0 zapisów; próba odmiennej treści istniejącego rekordu wykazała 1 konflikt i 0 zapisów. Nowy `scripts/build-norway-photo-workpack.mjs` zapisany w GitHub (`e8550a62ec4110ba9922b0b1765a473c52b0092e`) przygotowuje prywatne partie poniżej limitu transportu, sprawdza różne źródła i wymagane opisy oraz blokuje nadpisanie zachowanej fotografii i konfliktujących rekordów. Pierwszy większy transport przerwał się bez zapisu; limit partii zmniejszono i cały właściwy zapis przeszedł. Narzędzie nie łączy się samodzielnie z bazą.

Digest lekcji: `15a839c40723d630ccb2801161c3318db31e562c212fc5f8ea5ac00c732824af` (SHA-256 połączonych źródeł, plików i etykiet); digest wszystkich 661 fotografii: `8d9d97c0c5c5ce5407045a239c0946d44cb6dd90e0637b8f8823ae5859462db3`. Materiał lekcji pozostał bez zmian: EN `1c90160cb525a4d1e39e3f51cbf5b74d3d71b7db9895df50fffd3c7b2a103124`, NB `2c181ce4658290e9e90cd7fc5c1525aef43821189c0a32f1f0fc0bcecc3d2d48`, PL `fe92f7ff3bc61fe40ff31afb74272c2e39d15cc6799454c272a812e3cfba8972`. Pełne prompty, przeznaczenie każdego kadru, sumy i obserwacje plików oraz wyniki testów zachowano w prywatnej rewizji `photo-editorial-lift18-photos-2-20-20261213-v1`, MD5 `2d006b63e52a66fbaf8efb7f7783a4bb`.

Odbiór człowieka, fizyczne urządzenia, pięć pełnych rund bez klucza i pomiar rzeczywistej nauki pozostają otwarte. Sprzedaż pozostaje zamknięta. Następne konkretne zadanie tego fragmentu: lekcja 19 „Martwe pole przy bramie”, gotowa partia w testach tego samego przebiegu.

## Lekcja 19 — martwe pole przy bramie · 13 grudnia 2026

Zachowano zdjęcie 1 i zapisano 19 odrębnych fotografii ChatGPT image_gen, rewizja `lift19-photos-2-20-20261213-v1`. Każde nowe ujęcie ma własne pytanie i omówienie w PL/NB/EN: 10 zadań wyboru i 9 pisemnych na język. Sceny dotyczą widoczności podwozia i kosza, spojrzenia pieszego i operatora wózka, ruchu po obu stronach bramy, ograniczeń lustra, zasłonięcia przez ładunek, jednostronnego zamknięcia, dostawy zmieniającej warunki, przeciwwagi, bocznego wejścia, drogi wyjścia, zmierzchu, przesłony paskowej, łączności i koordynowanego zwolnienia miejsca. Nie wprowadzono uniwersalnej prędkości ani odległości. Kolor kart, puste dokumenty i brak ludzi w kadrze nie stanowią dowodu gotowości.

Obejrzano zachowane zdjęcie 1, wszystkie 19 źródeł w pełnym rozmiarze 1536×1024 px oraz 38 rzeczywistych ramek czytnika. Sceny są nieruchome, platformy opuszczone, bez widocznych twarzy, osób i odbić ludzi, także w lustrach. Nie odrzucono kandydata; konwersja PNG→WebP nie zmieniła kadru. Animacje pozostają wyłączone.

Chromium Linux przy 390 i 1365 px w PL/NB/EN: 120 odczytów zdjęć, 120 prób wyboru i odświeżeń wyniku, 54 odpowiedzi pisemne, 54 odświeżenia szkicu i 54 odświeżenia omówienia. Chroniony czytnik potwierdził 60/60 dokładnych metadanych wraz z pytaniami, 60/60 sum plików i trzy książki po 30 lekcji z licznikiem 20 zdjęć. Ponowienie dziewięciu partii zapisu dodało 0 rekordów, bez konfliktów i przy zgodnym zabezpieczeniu zdjęcia 1. Syntetyczne teksty testowały pamięć interfejsu; nie są pomiarem nauki człowieka. Nie zapisano ocenianej pracy uczestnika.

Digest lekcji: `dcceaf52223e63bae938169858957d58da0a29d48c3a760ac110283ad6f8ebc7` (SHA-256 połączonych źródeł, plików i etykiet); digest wszystkich 680 fotografii: `da6c916d2aa050e5d68d3291e2031762d006abe07c148bf0b5f75e4d8af73d04`. Materiał główny pozostał bez zmian: EN `bc4a9a6679465b0ca6c99b44120d08b28bff18a2d0aae19fb00afc7e1715b545`, NB `e0244087c73c58411ad587992569b910d1a272256a5847458b680fe64e4dd861`, PL `88d8e059a352cfcb4312c66fc45341368c1f012c69102ce71413f8779581d15a`. Pełne prompty, przeznaczenie kadrów, oględziny i wyniki testów zachowano w prywatnej rewizji `photo-editorial-lift19-photos-2-20-20261213-v1`, MD5 `7ff1a9633fa8d169c096bd19410399fd`. Ponowienie zapisu dokumentacji dodało 0 wersji, a zapisany obiekt i jego hash są zgodne z oczekiwanym.

Zakupów, postępów, odpowiedzi uczestników, banku egzaminacyjnego i kodu produkcyjnego nie zmieniano. Odbiór człowieka, fizyczne urządzenia, pięć pełnych rund bez klucza i pomiar rzeczywistej nauki pozostają otwarte; sprzedaż pozostaje zamknięta. Następne konkretne zadanie: testy i zapis przygotowanego zestawu lekcji 20 „Kto jest przy sterowaniu naziemnym?” w tym samym przebiegu.

## Lekcja 20 — kto jest przy sterowaniu naziemnym? · 13 grudnia 2026

Zachowano zdjęcie 1 i dodano 19 fotografii ChatGPT image_gen, rewizja `lift20-photos-2-20-20261213-v1`. Każde ujęcie otrzymało odrębny tytuł, opis, pytanie i omówienie w PL/NB/EN: 10 zadań wyboru i 9 pisemnych na język. Zestaw rozróżnia widoczny panel i faktyczny dostęp, zamkniętą furtkę, osobę w innym budynku, znajomość innego modelu, przygotowanie na poziomie gruntu, działającą łączność, dostawę na dojściu, drogę wyjścia, samą obecność pracownika, oblodzenie, identyfikację instrukcji, niedostępność podczas spotkania, przekazanie roli, osłonę i klucz, oddzielenie od ruchu, przerwę bez zastępstwa, wyposażenie i cztery warunki gotowości.

Zadania wymagają potwierdzonej osoby, przygotowania do konkretnej maszyny, dostępu i łączności według planu zadania. Nie podają sekwencji ratunkowej, kolejności przycisków, dopuszczalnego czasu nieobecności ani uniwersalnego czasu dotarcia. Obecność osoby przy koszu, radio, klucz, teczka i torba nie są dowodem kompetencji ani zgody na całą pracę. Informacje scenariusza są oddzielone od tego, co rzeczywiście pokazuje fotografia; czarny ekran nie jest diagnozą braku zasięgu, a pusta sala nie dowodzi nieobecności pomocnika.

Obejrzano zachowaną fotografię 1, wszystkie 19 źródeł 1536×1024 px w pełnym rozmiarze oraz 38 faktycznych ramek czytnika. Trzy nowe ujęcia zawierają pracowników z całą głową poza kadrem; nie stwierdzono widocznych twarzy ani odbić ludzi. Maszyny są opuszczone i nieruchome, dłonie nie obsługują przycisków. Nie odrzucono kandydata. Konwersja PNG→WebP nie zmieniła kadru; animacje pozostają wyłączone.

Chromium Linux przy 390 i 1365 px w PL/NB/EN: 120 odczytów zdjęć, 120 prób wyboru z odświeżeniem wyniku, 54 odpowiedzi pisemne, 54 odświeżenia szkicu i 54 odświeżenia omówienia. Chroniony czytnik potwierdził 60/60 dokładnych metadanych, 60/60 sum plików oraz trzy książki po 30 lekcji z licznikiem 20 zdjęć. Anonimowy użytkownik nie wykonuje funkcji galerii ani książki. Ponowienie 11 partii zapisu dodało 0 rekordów, przy zgodnym zabezpieczeniu fotografii 1 i bez konfliktów. Syntetyczne testy interfejsu nie zapisują ocenianych prac i nie mierzą nauki człowieka.

Digest lekcji: `303219ddcd0a9152067e6039100126ee3637356f7b494858a9621a0e1c68c10d`; digest wszystkich 699 fotografii: `e3903adcdb6693ac3e014d64a14e3f4c01572d404429bc9e0bb75a0db4133223`. Materiał główny pozostał bez zmian: EN `0cf9297fe9bf2a9629625a753de9eeeac8ed02e93e0b7e48e3aeeeab2cc6ed00`, NB `99ca10cfd58f0d728f4c826d64df2395136791e0f11c74b81f16aeb28b79bb11`, PL `7039aff1c135696de386b5a7b992c73190f812e121552ef9f4e6012d5fc34b02`. Pełne prompty, przeznaczenie, sumy źródeł i WebP, oględziny, źródła i wyniki testów zapisano w prywatnej rewizji `photo-editorial-lift20-photos-2-20-20261213-v1`, MD5 `e2b4d5bc1abcadf9ae8a69021b0fac03`. Ponowienie dokumentacji dodało 0 wersji; zapisany obiekt i jego hash odpowiadają oczekiwanemu.

Pełna regresja po zapisie odczytała 720 lokalizowanych lekcji, sprawdziła 192 pozycje banku i 64 egzaminy działów. Końcowy audyt potwierdził 699 różnych sum źródeł i 699 różnych sum plików, 240 lekcji z fotografią, 24 lekcje z minimum 20 i brak brakujących lub niespójnych sum w nowej partii 57 zdjęć lekcji 18–20. Dział 6, lekcje 17–19, ma łącznie 60 fotografii; to odbiór tego fragmentu fotografii i ćwiczeń, nie pełny odbiór działu. Wszystkie dziewięć wersji materiału głównego lekcji 18–20 zachowało sumy sprzed pracy. Osiem kursów ma nadal status draft, bez opublikowanych ofert w katalogu.

Kod przygotowania bezpiecznych partii i rejestr są utrwalone w GitHub; fotografie i płatne zadania pozostają w chronionej bazie. Zakupów, postępów, odpowiedzi uczestników i banku egzaminacyjnego nie zmieniano. Nie uruchomiono nowych usług ani płatnych procesów publikacji.

Odbiór człowieka, fizyczne urządzenia, pięć pełnych rund bez klucza i pomiar rzeczywistej nauki pozostają otwarte; sprzedaż pozostaje zamknięta. Następne konkretne zadanie: lekcja 21 „Utrata łączności” / „Bortfall av samband” / “Loss of communication”, od zdjęcia 2, z zachowaniem zdjęcia 1. Lekcje 1–20 kursu lift mają po 20 fotografii. Nie ma aktywnej rezerwacji tego fragmentu.

## Lekcja 21 — utrata łączności · 13 grudnia 2026

Zachowano zdjęcie 1 i dodano 19 odrębnych fotografii ChatGPT image_gen, rewizja `lift21-photos-2-20-20261213-v1`. Każde nowe ujęcie ma własny tytuł, opis, pytanie i omówienie w PL/NB/EN: 10 zadań wyboru i 9 pisemnych na język. Sceny rozróżniają łączność jednokierunkową od dwukierunkowej, test przy bramie od testu za regałem, zasilanie radia od potwierdzonego zasięgu, telefon zapasowy od sprawdzonej metody, wpływ ochronników słuchu i deszczu, potwierdzenie odbioru, przekazanie roli, konkurujące kanały, obserwowane fakty i niewiadome oraz dowody wymagane przed wznowieniem.

Zadania nie uznają włączonego radia, nowej baterii, telefonu, teczki ani obecności sprzętu za dowód działającej łączności. Nie wprowadzają uniwersalnego czasu utraty kontaktu ani ogólnej sekwencji sterowania awaryjnego. Wynik jest ograniczony do rzeczywiście sprawdzonych pozycji, obu kierunków i potwierdzenia odbioru. Pierwszy kandydat zdjęcia 4 został odrzucony, ponieważ oba radia leżały po tej samej stronie regału; zastąpił go kadr z oddzielnymi stanowiskami po obu stronach pełnej przeszkody.

Obejrzano zachowaną fotografię 1, wszystkie 19 zaakceptowanych źródeł w pełnym rozmiarze oraz 38 rzeczywistych ramek czytnika przy 390 i 1365 px. Nie stwierdzono widocznych twarzy ani czytelnych instrukcji operacyjnych. Maszyny są opuszczone i nieruchome. Nie użyto animacji ani kolaży; konwersja PNG→WebP nie zmieniła kadru.

Chromium Linux przy 390 i 1365 px w PL/NB/EN: 120 przypadków zdjęć, 120 prób wyboru, 120 odświeżeń wyniku, 54 odpowiedzi pisemne, 54 odświeżenia szkicu i 54 odświeżenia omówienia. Test nie zapisał ocenianej pracy, postępu ani odpowiedzi uczestnika. Chroniony czytnik potwierdził 60/60 dokładnych metadanych, 60/60 sum rzeczywistych plików oraz trzy książki po 30 lekcji z licznikiem 20 zdjęć. Anonimowa rola nie wykonuje funkcji galerii ani książki.

Dziewięć partii zapisano i bezpiecznie ponowiono: przy powtórzeniu dodano 0 rekordów, bez konfliktów i przy zgodnym zabezpieczeniu zdjęcia 1. Digest lekcji wynosi `08e3b00a487577ea6e3b89adc14a9a09658d66763f2d19f99c024104647f812b`, a digest wszystkich 718 fotografii `8de0d4bee85bdd74447264ffd0b0ee19eb52e70335488fc734aec88c407263fe`. Materiały główne pozostały bez zmian: EN `eb17bf8ac03a4083c87e1642876c5e405d896ee44fba4526e4fca4d8d6fd769d`, NB `e1ef99968a3fb7f6d25e4e46f4ded592bb66dda92f4c4b33f58b8ed2255a0075`, PL `9942e637b318e6eecbae32c1b271924e79dd06ba40e429bd751a440b3dbf20e1`. Pełne prompty, sumy źródeł i WebP, odrzucony kadr, źródła i wyniki testów zapisano w chronionej rewizji `photo-editorial-lift21-photos-2-20-20261213-v1`; ponowienie dodało 0 wersji, a zapisany obiekt i hash są zgodne.

Pełna regresja odczytała 720 lokalizowanych lekcji, sprawdziła 192 pozycje banku i 64 egzaminy działów. Audyt potwierdził 718 różnych źródeł, 8 kursów w statusie draft oraz 0 ofert udostępnionych publicznie. Zakupów, postępów, odpowiedzi uczestników, materiału głównego, banku egzaminacyjnego i kodu produkcyjnego nie zmieniano.

Odbiór niezależnego człowieka, testy na fizycznych urządzeniach, pięć pełnych rund uczeń–nauczyciel–krytyk oraz pomiar rzeczywistej nauki pozostają otwarte; sprzedaż pozostaje zamknięta. Następne konkretne zadanie: lekcja 22 „Instrukcja awaryjna konkretnej maszyny” / „Nødinstruks for riktig maskin” / “Emergency instructions for this machine”, od zdjęcia 2, z zachowaniem zdjęcia 1. Lekcje 1–21 kursu lift mają po 20 fotografii. Nie ma aktywnej rezerwacji tego fragmentu.

## Lekcja 22 lift — instrukcja awaryjna konkretnej maszyny · 13 grudnia 2026

Przed zmianą priorytetu na SJA bezpiecznie zakończono rozpoczęty fragment. Zachowano zdjęcie 1 i dodano 19 odrębnych fotografii ChatGPT image_gen, numery 2–20, z własnymi zadaniami i omówieniami w PL/NB/EN: 10 wyboru i 9 pisemnych na język. Kadry rozróżniają tożsamość maszyny, zakres i wersję dokumentu, osprzęt, specyfikację od pełnej instrukcji, dostęp papierowy i cyfrowy, dostęp obu ról, brakujące strony, uszkodzenie pogodowe, przygotowanie praktyczne i czteroczęściowy zapis końcowy. Nie uczą uniwersalnej sekwencji awaryjnej ani kolejności przycisków.

Obejrzano zachowany plik 1 oraz wszystkie 19 nowych źródeł w pełnym rozmiarze i 38 ramek czytnika. Nie stwierdzono widocznych twarzy ani czytelnych instrukcji operacyjnych w nowych kadrach. Maszyny są opuszczone i nieruchome; animacje pozostają wyłączone. Zapis ośmiu partii dodał 19 rekordów, a ponowienie dodało 0, bez konfliktów i przy zgodnym zabezpieczeniu zdjęcia 1. Lekcja ma 20 zdjęć i digest `3e78ed34cf8a6172a424585e77717561191d7dff0d4de1f8877a4a1fe68730bc`.

Chromium Linux przy 390 i 1365 px w PL/NB/EN wykonał 120 przypadków zdjęć, 120 prób wyboru i 120 odświeżeń wyniku, 54 odpowiedzi pisemne, 54 odświeżenia szkicu i 54 odświeżenia omówienia. Chroniony czytnik potwierdził 60/60 metadanych, 60/60 plików oraz trzy książki po 30 lekcji. Materiał główny pozostał bez zmian: EN `06725071e27e505a97e9fc31cc6b77dcc7c202190982c8fc2bda86e5ec8ec56f`, NB `b1cbca99155b45fe04b1443c400f431156aaf19cdae66530f301e2da8f0ca3b0`, PL `f6c1768e8f6eba4657be1d1f9a8df6dfaad2633e9f96a7d15f9a14983c207a2d`. Pełne prompty, źródła, oględziny i testy zapisano w prywatnej rewizji `photo-editorial-lift22-photos-2-20-20261213-v1`, MD5 `6cccfecad0bf55c96b425853be17fe95`; ponowienie dokumentacji dodało 0 wersji.

Pełna regresja potwierdziła 720 lokalizowanych lekcji, 192 pozycje banku końcowego i 64 egzaminy działów. Osiem kursów nadal ma status draft, a wszystkie oferty są zamknięte. Zakupów, postępów i odpowiedzi uczestników nie zmieniano. Odbiór człowieka, urządzenia fizyczne, pięć pełnych rund i pomiar rzeczywistej nauki pozostają otwarte. Zgodnie z najnowszą decyzją właściciela dalsza praca nad lift została zatrzymana.

Następne konkretne zadanie: SJA, lekcja 4 „Wyznacz zakres pracy przed analizą” / „Avgrens jobben før analysen” / “Define the job before analysing it”. Zachować fotografie 1–3, przygotować fotografie 4–20 z odrębnymi zadaniami i omówieniami, przetestować i zapisać bez naruszania danych uczestników.

Szczegółową wcześniejszą historię, w tym zapisy i testy lekcji 4 i 5, zachowano bez zmian w [NORWAY_COURSE_PROGRESS_HISTORY_20261212.md](NORWAY_COURSE_PROGRESS_HISTORY_20261212.md). Dawne następne zadania w historii nie zastępują aktualnego stanu powyżej.


## SJA, lekcja 4 — wyznacz zakres pracy przed analizą · 13 grudnia 2026

Zachowano fotografie 1–3 z identycznymi bajtami, etykietami i wymiarami. Dodano 17 różnych fotografii ChatGPT image_gen, numery 4–20, i 51 lokalizowanych zadań z omówieniami PL/NB/EN: po 9 wyboru i 8 pisemnych. Zestaw uczy granic przygotowania, odbioru i transportu, współdzielenia korytarza ze sprzątaniem, okna dostępu szkoły, oględzin niewidocznej trasy, składowania tymczasowego, stanu podczas przerwy, koordynacji wykonawców, utrzymania wyjścia, sprawdzenia funkcji drzwi, zmiany dostawy, wywozu odpadów i przekazania użytkownikom. Opisy odpowiadają faktycznej zawartości zdjęć: paczki, pojemniki i drewno są opisane jako takie, a nie jako drzwi. Fikcyjna godzina 07.40 pochodzi ze scenariusza. Fotografia nie jest uznawana za dowód zgody na pracę.

Obejrzano trzy zachowane pliki i wszystkie 17 nowych źródeł w pełnym rozmiarze oraz 34 kadry czytnika przy 390 i 1365 px. Nie ma widocznych twarzy, osób ani ich odbić. Brak animacji. Konwersja PNG→WebP zachowała kadr. Bieżące wytyczne Arbeidstilsynet dotyczące oceny ryzyka sprawdzono 13 grudnia 2026; zapis źródła i dokładne prompty są prywatne.

Test rzeczywistego interfejsu w Chromium Linux, z prywatnym materiałem transportowanym lokalnie, przeszedł w trzech językach i dwóch szerokościach: 120 przypadków zdjęć, 108 prób wyboru i odświeżeń wyniku, 48 odpowiedzi pisemnych oraz po 48 odświeżeń szkicu i omówienia. Nie zapisano ocenianej pracy ani postępu uczestnika. To test pamięci i interfejsu, a nie pomiar nauki człowieka. Chroniony czytnik potwierdził 60/60 metadanych, 60/60 rzeczywistych plików i 3/3 książki po 30 lekcji z licznikiem 20 zdjęć. Anonimowa rola nie wykonuje funkcji galerii ani książki.

Sześć partii dodało 17 rekordów. Ponowienie dodało 0, bez konfliktów. Zmieniony hash trzeciego zachowanego zdjęcia prawidłowo zatrzymał zapis (guard=false, inserted=0). Digest lekcji: `88d592b73af78ac9da7f74f72c71c16b0a39503b70774d114d3e1a49b751a942`. Narzędzie przygotowania partii obsługuje teraz dowolny zachowany początek zestawu, kontroluje hash, etykiety, wymiary i brak animacji każdego zachowanego zdjęcia; porównanie czytnika uwzględnia brak pytania w dawnych metadanych. Test przeglądarkowy przyjmuje identyfikator kursu. Kod zapisano w GitHub, ostatni commit `de5fdc7c3458655f19a57c17f0e314dbd1dc7203`.

Materiał główny pozostał bez zmian: EN `4e6e91e9fe641dfcc2a019ab58993e95414dec1e580f37b48c03bc90c1b12e27`, NB `9cf53a14f2839b76a670ff571f5f1eaf65351c43a0eac9c61c946d784efb9dac`, PL `e713240d8e1c6b414517c0ee711a131b6539b1677f4e1d3146d66892626bbee3`. Prywatna dokumentacja `photo-editorial-sja4-photos-4-20-20261213-v1` ma MD5 `2db09f3de2f37569b3366abc9e9479f7`; zapis 1, ponowienie 0, odczyt dokładnie zgodny. Baza ma 754 różne źródła zdjęć; SJA 106 zdjęć, lekcje 1–4 po 20. Osiem kursów nadal jest draft, osiem ofert closed. Zakupy, postępy i odpowiedzi uczestników zachowano.

To ukończony zestaw fotografii i ćwiczeń lekcji 4. Pełny odbiór lekcji, pięć rund bez klucza, człowiek, fizyczne urządzenia i pomiar nauki pozostają otwarte; sprzedaż SJA jest zamknięta. Następne konkretne zadanie: zestaw fotografii 2–20 i zadań lekcji 5 SJA „Uczestnicy, język i rzeczywisty udział”, z zachowaniem zdjęcia 1.


## SJA, lekcja 5 — uczestnicy, język i rzeczywisty udział · 13 grudnia 2026

Zachowano zdjęcie 1 z identycznymi bajtami, opisami i wymiarami. Zapisano 19 odrębnych fotografii ChatGPT image_gen 1536×1024 px, numery 2–20, oraz 57 lokalizowanych ćwiczeń PL/NB/EN: po 10 wyboru i 9 pisemnych. Zestaw dotyczy doboru uczestników, pokazania trasy własnymi słowami, różnicy między podpisem a zrozumieniem, wieloznaczności słów, udziału podwykonawcy, pomocy tłumaczącej, pytań otwartych, spokojnego zgłaszania wątpliwości, zachowania zastrzeżeń, odpowiedzialności za wyjaśnienie, rozróżnienia ról, powtórnej próby, późnego dołączenia, zmiany granicy po dostawie, słyszalności, wpływu wiedzy wykonawcy na plan, pytania do specjalisty i przekazania otwartej kwestii. Puste dokumenty oraz gesty nie są przedstawiane jako dowód rozstrzygnięcia lub zgody na start.

Obejrzano zachowane zdjęcie 1, wszystkie 19 źródeł w pełnym rozmiarze i 38 docelowych kadrów przy 390 i 1365 px. Nie stwierdzono widocznych twarzy, głów ani odbić osób. Ujęcia z ludźmi są wykadrowane poniżej głowy; prace operacyjne nie są wykonywane. Konwersja PNG→WebP zachowała kadry. Nie odrzucono kandydata. Animacje pozostają wyłączone.

Chromium Linux, rzeczywisty interfejs z lokalnym transportem prywatnego materiału, PL/NB/EN i szerokości 390/1365 px: 120 przypadków zdjęć, 120 prób wyboru, 120 odświeżeń wyniku, 54 odpowiedzi pisemne oraz po 54 odświeżenia szkicu i omówienia. Zapis ocenianych prac wyniósł 0. Próby mierzą działanie i pamięć interfejsu, nie naukę człowieka. Chroniony czytnik potwierdził 60/60 dokładnych metadanych, 60/60 sum plików oraz trzy książki po 30 lekcji z licznikiem 20 zdjęć. Anonimowa rola nie wykonuje funkcji galerii ani książki.

Osiem partii dodało 19 rekordów; ponowienie wszystkich dodało 0, bez konfliktów i przy zgodnym zabezpieczeniu fotografii 1. Digest lekcji: `e440f673bb44d28cddc11a7692fd823e98abfba23df9c8eb6e7e05c0d7912e8c`. Materiał główny pozostał bez zmian: EN `0ed395f399f3d6140e835d9d76101106f1374f86bc1b8b4c9a46b6fe6c69a04a`, NB `34b8f9769880e5874d8d1b9efe7938fda75dc3b009be185ae4e0af71b0e5ba25`, PL `c5e23b80c2b94f6e98a00f7ebe636735a370e5ed66fd9c0b14e0e131c936ceb4`.

Sprawdzono bieżące wytyczne Arbeidstilsynet i § 7-1, § 8-1, § 9-1 rozporządzenia o organizacji, kierowaniu i współudziale (13 grudnia 2026). Przepisy wspierają współudział, aktualizację po zmianie oraz zrozumiały język i treść informacji. Teach-back jest metodą dydaktyczną, a nie przedstawionym tu obowiązkowym ustawowym formatem. Pełne prompty, pochodzenie źródeł i plików WebP, oględziny oraz testy są w prywatnej rewizji `photo-editorial-sja5-photos-2-20-20261213-v1`, MD5 `93a5eb2daf5e5bc16f750c9bf766bca0`. Zapis dokumentacji dodał 1 wersję, ponowienie 0; odczyt obiektu i sumy są zgodne.

Baza ma 773 różne źródła fotografii; SJA 125 zdjęć, lekcje 1–5 po 20. Lekcje 4–5 etapu 2 mają łącznie 40 fotografii; jest to pokrycie fotograficzne, a nie pełny odbiór etapu. Wszystkie osiem kursów nadal jest draft, a osiem ofert closed. Zakupów, postępów i odpowiedzi uczestników nie zmieniano. Pełny odbiór treści, pięć rund uczeń–nauczyciel–krytyk bez klucza, niezależny człowiek, fizyczne urządzenia i pomiar rzeczywistej nauki pozostają otwarte. Sprzedaż SJA pozostaje zamknięta.

Następne konkretne zadanie: lekcja 6 SJA „Identyfikuj narażenie także poza ekipą” / „Kartlegg eksponering – også utenfor laget” / “Map exposure beyond the immediate team”, fotografie 2–20 i zadania PL/NB/EN, z zachowaniem zdjęcia 1.

## SJA — pełna ścieżka techniczna i zachowanie oddanej pracy · 13 grudnia 2026

Na polecenie właściciela sprawdzono całą drogę uczestnika, zamiast uznawać gotowy zestaw zdjęć za ukończenie kursu. Poprzedni przebieg automatyzacji był zakończony; przed zmianami założono rezerwację w aktualnym main. Nie rozpoczęto innego kursu.

Wykryto usterkę odtwarzania oddanej SJA: czytnik nie zwracał zapisanych pól, adapter gubił odpowiedź, a formularz odtwarzał wyłącznie trzy zwykłe pola tekstowe. Uczestnik po zwrocie końcowej pracy do poprawy otrzymywał pusty formularz. Migracja `2026-12-13-sja-submitted-work.sql` dodaje do odpowiedzi czytnika wyłącznie własne pola uczestnika. Nie zmienia zakupów, odpowiedzi, ocen ani postępu. `submittedWork.ts` odtwarza zakres, uczestników, niewiadome, warunki zatrzymania, plan awaryjny, decyzję oraz wszystkie 5–12 wierszy zagrożeń. Pierwsza odpowiedź wyboru, oznaczona zerem, także jest zachowana. Dane recenzenta i rubryka ocen nie trafiają do formularza.

Nowy test `database/tests/20261213-sja-student-path.sql` przed naprawą zatrzymał się na brakującej oddanej odpowiedzi. Po migracji przeszedł osobno w PL, NB i EN: 30 lekcji, osiem egzaminów działów, odrzucenie błędnych odpowiedzi, końcowa praca z siedmioma wierszami, syntetyczny zwrot do poprawy i ponowne oddanie, finał 12/16 niezdany oraz 13/16 zdany, zapis wyniku i dokument części teoretycznej. W każdej transakcji użyto wyłącznie nieużywanego konta QA, izolowanego zamówienia i syntetycznych decyzji recenzenta. Całość wycofano. To test aplikacji, nie realny zakup, nauka człowieka ani odbiór eksperta. Ponowne zastosowanie migracji zakończyło się bez zmian danych.

`scripts/test-sja-student-path-browser.mjs` używa rzeczywistych odpowiedzi tych funkcji, 30 rzeczywistych plików pierwszych fotografii i metadanych 125 zdjęć. Płatne pliki wejściowe pozostają poza repozytorium. Sześć pełnych ścieżek Chromium Linux (PL/NB/EN × 390/1365 px) przeszło przez 180 lekcji i 48 egzaminów działów bez ręcznego wychodzenia z kursu. Sprawdzono 48 niezdanych egzaminów działów, 144 błędne wybory lekcyjne, odświeżenia szkiców lekcji, każdego działu i obu podejść finału. Siedem wierszy i wszystkie pola końcowej SJA zachowały się po odświeżeniu, zwrocie do poprawy i ponownym wejściu. Po wyniku 13/16 pobrano sześć rzeczywistych plików PDF; obejrzano ekran telefonu i komputera oraz tekst dokumentów PL/NB/EN z licznikami 30 lekcji, 8 etapów i 16 pytań. Przeglądarka nie zapisywała prawdziwych ocen ani postępu. Lokalne 20 testów pamięci, treningu i walidacji SJA przeszło. Test odtwarzania pracy dodano do istniejącej darmowej ścieżki publikacji, przed `eas deploy`.

Kontrola głębokości przed redakcją lekcji 6 wykazała 30 różnych celów w każdym języku, ale opisy główne miały od 695 do 2363 znaków i nadal wymagały rozwinięcia oraz odbioru. Suma wpisanych oszacowań wynosi 894 minuty na język; nie jest pomiarem faktycznej nauki. Żaden z 90 materiałów nie ma potwierdzenia niezależnego eksperta. Pozostało 456 fotografii do wymaganego minimum 600. Pięć pełnych rund uczeń–nauczyciel–krytyk, 64 odrębne scenariusze adversarialne, wymagane środowiska i rzeczywisty pomiar nauki pozostają otwarte. Sześć symulowanych szerokości nie oznacza sześciu fizycznych urządzeń ani zaliczenia matrycy 10 środowisk.

Sprzedaż SJA pozostaje zamknięta. Zaliczenie ścieżki technicznej nie jest pełnym odbiorem kursu. Kod `b28fb52b56b108a70ff49325bf885bd1e9b9e6a7` opublikowano zatwierdzoną ścieżką [GitHub Actions run 49110707594](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49110707594) i bezpośrednim `eas deploy`. Zarówno publish, jak i verify_live zakończyły się success. Publiczne HTML i moduł czytnika zwracają HTTP 200; aktualny plik `norge-pilot-a004bc5a352b99fb990a8125a3252438.js` zawiera odtwarzanie pracy oraz przekazanie zapisanej odpowiedzi. To potwierdzenie wydanego kodu, nie pełnego przejścia prawdziwego uczestnika w produkcji. Wszystkie pełne przejścia oceniane opisane powyżej wykonano w wycofanym QA i lokalnej przeglądarce.

Pierwszy przebieg niezależnego `eas_parity_checks` w run 49110707506 nie przeszedł istniejącej kontroli ikony pojazdu w `test-driving-world.mjs:1222`. Te pliki nie zostały zmienione w tej pracy. Identyczny test przeszedł w ścieżce publikacji; źródło rozbieżności nie jest jeszcze rozstrzygnięte. Uruchomiono jedno ponowienie tylko tego zadania. Nie pominięto kontroli ani nie uznano oczekującego wyniku za zaliczony. Stan ponowienia należy odczytać z GitHub przed ewentualnymi dalszymi działaniami.

## SJA, lekcja 6 — rozwinięcie nauki od podstaw · 13 grudnia 2026

Rozwinięto materiał główny PL/NB/EN do sześciu osobnych części: znaczenie narażenia, rzeczywiści użytkownicy miejsca, przeprowadzony przykład remontu przy recepcji, sprawdzalne zestawienie, zmiana warunków i pomoc fachowa oraz samodzielna kontrola. Opis ma 3990 znaków PL, 4042 NB i 4054 EN, odpowiednio 537/597/629 słów. Dodano sześć kroków, trzy praktyczne wskazówki, trzy ciekawostki, typowe błędy, ćwiczenie czterech ról ze zmianą dostawy 11.30→18.00 oraz zadanie domowe z jawnymi kryteriami samokontroli. Przykład i godziny są fikcyjne; zdjęcie nie dowodzi skuteczności kurtyny ani poziomu hałasu lub pyłu.

Zachowano cel, oceniany bank, studyChecks, wersję oceniania i zdjęcie 1. Prywatne wersje `before-sja6-explanation-20261213-v1` i `after-sja6-explanation-20261213-v1` mają po trzy zapisy językowe. Guard sprawdził poprzednie pełne sumy materiałów; ponowienie nie zmieniło wynikowych danych. Sumy nowych materiałów: EN `46916f408cab14223188da4edefc4b47d1e7c6308d1e819abcc94932134c994c`, NB `2af38bde226e7b45a130348912acbbf70b589d440d3355939194adf86a834535`, PL `e59eb3ba0e83f5a09bc70adac8189675c7f92979bb8ce6cb5d6916ebe7d59372`. Porównanie skrótów potwierdziło zachowanie całego programu i banku SJA, postępów SJA, zakupów oraz wszystkich pozostałych lekcji.

Sprawdzono aktualne źródła Arbeidstilsynet: Risikovurdering, Samordning av HMS-arbeid oraz § 7-1 i § 10-1 rozporządzenia o organizacji, kierowaniu i współudziale. Dokładne źródła, zakres wsparcia, sumy wersji, prób i kadrów zapisano prywatnie w `sja6-explanation-editorial-20261213-v1`. To redakcja i kontrola modelowa, nie niezależny odbiór ekspercki.

Po zmianie ponownie pobrano wszystkie dane z rzeczywistych funkcji w trzech wycofanych transakcjach i wykonano sześć pełnych ścieżek przeglądarkowych do PDF: 180 lekcji, 48 działów, 48 błędnych działów, 144 odrzucone wybory i 6 pobranych dokumentów. Osobna kontrola czytnika potwierdziła sześć sekcji opisu i brak przewijania poziomego w PL/NB/EN przy 390 i 1365 px. Obejrzano rzeczywiste kadry wprowadzenia oraz przykładu. Dowody aktualnej wersji są w prywatnej rewizji `sja-full-technical-path-20261213-v2`, z 29 sumami plików i wynikami sześciu ścieżek. Dokumentacja została zapisana idempotentnie: zapis dwóch wersji, ponowienie 0, zgodność 2/2. Fotografie nadal: 125 w SJA; lekcja 6 ma zachowane zdjęcie 1.

Nie jest to pełny odbiór kursu. Fotografie 2–20 i zadania lekcji 6 ukończono w osobnej partii opisanej poniżej. Pięć rund, odbiory człowieka i pomiar rzeczywistej nauki pozostają otwarte. Automatyzacja SJA pozostaje aktywna. Następne konkretne zadanie: rozwinąć treść lekcji 7 PL/NB/EN, zachowując zdjęcie 1 i oceniany bank, a następnie przygotować fotografie 2–20.


## SJA, lekcja 6 — fotografie 2–20 i zadania · 13 grudnia 2026

Zachowano zdjęcie 1 i rozwinięty materiał główny. Wygenerowano wyłącznie przez ChatGPT image_gen dziewiętnaście różnych fotografii 1536×1024 px, numery 2–20, bez widocznych osób i twarzy. Zestaw obejmuje recepcję i sprzątanie, dostawę przecinającą strefę, użytkowników holu, odwiedzających i wózki, poczekalnię, wentylację, drogę ewakuacyjną, dostawę nocną, mokre wejście, równoczesne firmy, salę spotkań, windy, ochronę nocną, wywóz odpadów, dostęp awaryjny, materiały przy kuchni, odbiór po sprzątaniu i wspólny plan ról. Fotografie są scenariuszami do weryfikacji; nie przedstawiono ich jako pomiaru, dowodu zgodności ani zgody na start.

Dodano dziesięć zadań wyboru i dziewięć pisemnych, każde w PL/NB/EN z odrębnym omówieniem. Obejrzano pełne źródła, tła, szyby i odbicia. Rzeczywisty czytnik w Chromium Linux przeszedł PL/NB/EN przy 390 i 1365 px: 120 przypadków zdjęć, 120 prób wyboru, 120 odświeżeń wyniku, 54 odpowiedzi pisemne oraz po 54 odświeżenia szkicu i omówienia. Powstało 38 ramek telefonu i komputera. Zapis ocenianych odpowiedzi wyniósł 0; test sprawdza działanie interfejsu, a nie wiedzę człowieka.

Dziewięć transakcji dodało 19 rekordów. Pełne ponowienie dodało 0, przy zgodnym zabezpieczeniu zdjęcia 1 i bez konfliktów. Chroniony czytnik potwierdził 60/60 metadanych, 60/60 sum plików i trzy książki po 30 lekcji z licznikiem 20 zdjęć. Digest lekcji: `a1a80e09f131515e9ee7df3bee82f1e409f144fbcbdf38becfc6f53feb8a5e8a`. Materiał SJA, zakupy i postępy mają identyczne skróty przed i po zapisie. Prywatna rewizja `photo-editorial-sja6-photos-2-20-20261213-v1` zapisała się raz, ponowienie 0, zgodność 1/1, MD5 `bfb964254a394676b633604ddf9d0e54`.

Ten punkt historyczny zakończył lekcję 6. Jego zapisane następne zadanie — rozwinięcie i fotografie lekcji 7 — wykonano w kolejnych partiach opisanych poniżej.


## SJA, lekcja 7 — systematyczna identyfikacja zagrożeń nagłych · 13 grudnia 2026

Rozwinięto materiał główny od 1149–1224 do 2472 znaków NB, 2556 EN i 2716 PL. Każdy język ma sześć części: przejście od ogólnego hasła do konkretnego zdarzenia, łańcuch przyczynowy, przeprowadzony przykład wymiany panelu nad recepcją, odchylenia od planu, krytyczne warunki i niewiadome oraz samokontrolę. Dodano sześć kroków, trzy wskazówki, ciekawostkę, typowe błędy, ćwiczenie ośmiu wierszy ze zmianą dostawy na 18:10 oraz pracę domową z jawnymi kryteriami.

Przykład jest fikcyjny i nie zastępuje instrukcji elektrycznej ani pracy na wysokości. Uczy rozdzielenia źródła, przyczyny, zdarzenia, osób narażonych i skutku; fotografia jest wyłącznie sygnałem do sprawdzenia, nie dowodem masy, energii, nośności ani skuteczności środka. Zachowano cel, oceniany bank, studyChecks, editorialVersion, źródło i zdjęcie 1 we wszystkich językach.

Prywatne rewizje before-sja7-explanation-20261213-v1 i after-sja7-explanation-20261213-v1 mają po trzy dokładne zapisy. Ponowienie zachowało te same pełne sumy: EN 9eafd25eeb341f6eab410461ff68c694f9211347709f03073bab287eddc94980, NB 640f7b1ed17196a4f535f253277c02d8ee9988fff0ea7ba2075bb910393ab3a0, PL 7f9aec414af6dddddbdacb48f539455e7ff54d4d1b6c3be5e6d9aa19664ebb3c. Chroniony czytnik potwierdził 30 lekcji, 8 etapów, sześć sekcji i jedno zachowane zdjęcie lekcji 7 w PL/NB/EN. Skróty postępów i zamówień pozostały identyczne; sprzedaż nadal jest closed.

Nie był to jeszcze pełny odbiór lekcji ani kursu. Zapisane w tym punkcie fotografie 2–20 i zadania PL/NB/EN wykonano w następnej partii.

## SJA, lekcja 7 — fotografie 2–20 i zadania · 13 grudnia 2026

Zachowano zdjęcie 1 i rozwinięty materiał główny. Wygenerowano wyłącznie przez ChatGPT image_gen dziewiętnaście różnych fotografii 1536×1024 px, numery 2–20, bez widocznych osób i twarzy. Jeden spójny przypadek wymiany panelu nad recepcją obejmuje: nieznane mocowanie i instalacje, odłączenie energii, dostawę i ustawienie, stabilność dostępu, kontrolowane opuszczanie, ostrą krawędź, energię zmagazynowaną, zakleszczenie, konflikt harmonogramu, uszkodzenie narzędzia, zmianę trasy, brak odpowiedzialnego, strefę pod pracą, nocną ochronę, odciąg pyłu, niestabilny transport, instalacje budynku, odbiór przed otwarciem i pełny rejestr zdarzeń. Każde źródło obejrzano w pełnej rozdzielczości, wraz z tłem, szybami i odbiciami. Fotografie są sygnałem do weryfikacji, nie dowodem masy, energii, nośności, odłączenia, zgodności ani zgody na start.

Dodano dziesięć zadań wyboru i dziewięć pisemnych, każde w PL/NB/EN z odrębnym omówieniem. Rzeczywisty czytnik w Chromium Linux przeszedł PL/NB/EN przy 390 i 1365 px: 120 przypadków zdjęć, 120 prób wyboru, 120 odtworzeń omówienia, 54 odpowiedzi pisemne oraz po 54 odtworzenia szkicu i omówienia. Powstało 38 ramek telefonu i komputera. Zapis ocenianych odpowiedzi wyniósł 0; test sprawdza działanie interfejsu, a nie wiedzę człowieka.

Dziesięć transakcji dodało 19 rekordów. Pełne ponowienie dodało 0 przy zgodnym zabezpieczeniu zdjęcia 1 i bez konfliktów. W bazie jest dokładnie 20 zdjęć lekcji, 0 rozbieżności; digest lekcji: `cb91bc150a6410e49a23cb792505e80818fc1d1a9235071761109993fcbb0740`. Chroniony czytnik potwierdził 60/60 metadanych, 60/60 sum plików i 3/3 książki po 30 lekcji z licznikiem 20 zdjęć. Anonimowe wykonanie obu funkcji pozostaje wyłączone. Pełne sumy materiałów pozostają: EN `9eafd25eeb341f6eab410461ff68c694f9211347709f03073bab287eddc94980`, NB `640f7b1ed17196a4f535f253277c02d8ee9988fff0ea7ba2075bb910393ab3a0`, PL `7f9aec414af6dddddbdacb48f539455e7ff54d4d1b6c3be5e6d9aa19664ebb3c`. Zakupy i postępy zachowano. Prywatna rewizja `photo-editorial-sja7-photos-2-20-20261213-v1` zapisała się raz, ponowienie 0, zgodność 1/1, MD5 `5414cce504307947170f4b458a40a08b`.

SJA ma teraz 163/600 fotografii; lekcje 1–7 mają po 20, a 437 pozostaje do minimum. Kurs i oferta pozostają `draft` / `closed`, ponieważ treść lekcji 8–30, pięć pełnych rund, testy fizycznych urządzeń, rzeczywisty pomiar nauki i niezależny ekspert są nadal otwarte. Zapisane w tym punkcie rozwinięcie materiału lekcji 8 wykonano w następnej partii.

## SJA, lekcja 8 — rozwinięty materiał główny PL/NB/EN · 13 grudnia 2026

Rozwinięto materiał „Narażenie długotrwałe i ukryte zagrożenia zdrowotne” bez zmiany ocenianego banku. Każdy język ma sześć części: ukryte i kumulujące się narażenie; łańcuch źródło–droga–osoba–czas; przykład warsztatu od podstaw; rozdzielenie obserwacji, dokumentacji i pomiaru; hierarchię zabezpieczeń; decyzję SJA i warunki zatrzymania. Dodano sześć kroków, trzy wskazówki, bezpieczne ćwiczenie modelowe z omówieniem oraz zadanie domowe z mierzalną listą samokontroli. Długość głównego materiału wynosi EN 3295, NB 3295 i PL 3228 znaków.

Treść sprawdzono względem aktualnych materiałów Arbeidstilsynet: kartlegging og vurdering av eksponering for kjemikalier, planlegging og utføring av målinger, sikkerhetsdatablad oraz støy. Lekcja nie podaje wymyślonych wartości. Wyjaśnia, że typ, poziom, czas, częstotliwość i drogi narażenia muszą być ocenione, a fotografia, zapach i subiektywna głośność nie zastępują dowodu ani właściwego pomiaru. Zapisano prywatne wersje `before-sja8-explanation-20261213-v1` i `after-sja8-explanation-20261213-v1`, po trzy rekordy. Pełne sumy materiałów po zapisie: EN `c455a96a2139d515d021efdccc0c5232a2529e6261cc3dab824810a1681e2695`, NB `0ff53a66657182439e557c3a78b4c26eac859bd59b50cfb86c76772bfb2d76a1`, PL `a774afaa11106717e609d9840bd34abe7a39ee4019992ac141a6524cae4aae9b`. Ponowienie dodało 0 wersji i zmieniło 0 materiałów.

Porównanie z wersją „przed” potwierdziło bez zmian: `assessment`, `studyChecks`, ilustrację, źródło i wszystkie pola poza siedmioma rozwijanymi polami redakcyjnymi. Zdjęcie 1 pozostało jedynym zdjęciem lekcji: source SHA-256 `07559334cd6ef55af6bad19c58049f3c0ecc1cb307345197d5d9770e68450115`, served SHA-256 `7175c0a1cd2f0d0fc0bce0a4247f9302f068bd0caa24e3eba988a23c0fb46df2`, komplet etykiet PL/NB/EN i prywatna metryka pochodzenia. Chroniony czytnik jako właściciel potwierdził w PL/NB/EN po 30 lekcji, 8 etapów, sześć kroków, zgodność treści z wersją prywatną i zgodność pliku zdjęcia 1. Rola anonimowa nadal nie wykonuje funkcji książki ani zdjęć.

Transakcje dotyczyły wyłącznie prywatnego szkicu lekcji i jego wersji redakcyjnych; nie wykonywano zapisu do zakupów, postępów ani odpowiedzi uczestników. Kurs i oferta pozostają `draft` / `closed`. Otwarte są fotografie 2–20 lekcji 8, treści lekcji 9–30, pięć pełnych rund uczeń–nauczyciel–krytyk, testy fizycznych urządzeń, rzeczywisty pomiar nauki i niezależny odbiór ekspercki. Następne konkretne zadanie: lekcja 8 — zachować zdjęcie 1 i rozwinięty materiał, przygotować fotografie 2–20 wyłącznie przez ChatGPT image_gen bez widocznych twarzy, obejrzeć każdy plik, dopisać zadania i omówienia PL/NB/EN, przetestować galerię oraz pamięć odpowiedzi i wykonać idempotentny zapis.

## SJA, lekcja 8 — fotografie 2–20 i zadania · 13 grudnia 2026

Zachowano zdjęcie 1 oraz pełne materiały PL/NB/EN. Wygenerowano wyłącznie przez ChatGPT image_gen dziewiętnaście różnych, realistycznych fotografii 1536×1024 px bez widocznych osób i twarzy. Sceny obejmują: odciąg przy pile, nieznany materiał, szlifowanie, chemikalia, mieszanie farby, sprężarkę, szlifierkę, narzędzia wibracyjne, podnoszenie pudeł, transport płyt, odzież roboczą, strefę przerw, wlot wentylacji, wymianę filtra, sprzątanie pyłu, barierę podciśnieniową, pojemnik na tacy, harmonogram ekspozycji i kontrolę końca zmiany. Fotografia stanowi wskazówkę do sprawdzenia; nie jest pomiarem pyłu, hałasu, drgań, przepływu, masy ani składu produktu.

Każdy plik ma odrębne zadanie i omówienie w PL/NB/EN. Test rzeczywistego czytnika wykrył początkowo wspólną strukturę pól dla dwóch typów zadań. Została poprawiona i ponownie sprawdzona: fotografie parzyste 2–20 tworzą 10 zadań wyboru, a nieparzyste 3–19 tworzą 9 zadań pisemnych w każdym języku. W przeglądarce potwierdzono dwa warianty kontrolek, dojście galerii do zdjęcia 20 i odtworzenie szkicu odpowiedzi zdjęcia 19 po odświeżeniu; znacznik testowy został usunięty, zapisów ocenianych nie wykonano.

Baza ma dokładnie 20 zdjęć lekcji, 20 różnych sum źródłowych i 20 różnych sum plików, bez animacji. Digest źródeł i plików lekcji: `7c5a2b615619146082489c17bdba89c66c6d501dd68749a83663d68c8da1ccbf`. Chroniony czytnik potwierdził 60/60 plików, 20/20 kompletów metadanych, 10 zadań wyboru i 9 pisemnych oraz 3/3 książki po 30 lekcji i 8 etapów. Rola anonimowa nadal nie wykonuje funkcji książki ani zdjęć. Ponowienie zdjęć dodało 0 rekordów. Rewizja końcowa `photo-editorial-sja8-photos-2-20-20261213-v2` zapisała się raz, ponowienie 0, zgodność MD5 1/1, MD5 `662f0761f81640f149482b8c7a0071c4`.

SJA ma teraz 182/600 fotografii; lekcje 1–8 mają po 20, a 418 pozostaje do minimum. Zakupów ani zaliczeń uczestników nie zmieniono: zamówienia SJA 0, wpisy `ta_learning_progress` SJA 0, trzy istniejące rekordy pilota zachowano. Kurs i oferta pozostają `draft` / `closed`. Otwarte są treści lekcji 9–30, fotografie 9–30, pięć pełnych rund uczeń–nauczyciel–krytyk, fizyczne urządzenia, rzeczywisty pomiar nauki i niezależny ekspert. Następne konkretne zadanie: rozwinąć treść lekcji 9 w PL/NB/EN, zachowując zdjęcie 1, oceniany bank i metadane; dopiero potem przygotować zdjęcia 2–20.


## SJA, lekcja 9 — rozwinięty materiał główny PL/NB/EN · 13 grudnia 2026

Rozwinięto materiał „Prawdopodobieństwo: częstotliwość i warunki” w PL/NB/EN. Każda wersja wyjaśnia od podstaw różnicę między prawdopodobieństwem i skutkiem, wspólną jednostkę ekspozycji i horyzont oceny, dobór danych, wpływ zmiennych warunków, jakościową skalę z jawną niepewnością oraz osobną ocenę przed i po wdrożeniu środka. Dodano przeprowadzony przykład bramy dostaw, decyzję z omówieniem, sześć kroków, trzy wskazówki, bezpieczne ćwiczenie tabelaryczne i zadanie domowe z listą samokontroli 8/8. Materiał nie wylicza fikcyjnych procentów i nie przedstawia przykładowej skali jako obowiązkowej w Norwegii.

Treść zweryfikowano względem aktualnej strony Arbeidstilsynet „Risikovurdering” oraz obowiązku kartowania zagrożeń, oceny ryzyka i pisemnej dokumentacji z arbeidsmiljøloven § 3-1 i internkontrollforskriften § 5. Wersje końcowe mają 4052 znaki głównego opisu EN, 3883 NB i 3910 PL. Pełne sumy MD5 materiałów: EN `8abcabdc2a4ae8419c47919e796cda97`, NB `3bade24e89c58d7d5b3c7530315c6acb`, PL `ac4542fdf2460dba17b6177dfc23841f`.

Prywatne rewizje `before-sja9-explanation-20261213-v1` i `after-sja9-explanation-20261213-v1` mają po trzy zapisy. Porównanie przed/po potwierdziło bez zmian: tytuł, cel, `assessment`, `studyChecks`, ilustrację, źródło i `editorialVersion`. Zdjęcie 1 zachowano z source SHA-256 `eceddbb011ff41c71a73ebfee195fb1cda067380c86495e6c0e7286dfbf7df0e`; lekcja nadal ma jedno zdjęcie i zero animacji. Próba ponowienia po starych sumach znalazła 0 rekordów do zmiany.

Chroniony czytnik jako właściciel potwierdził PL/NB/EN, po 30 lekcji i 8 etapów, tytuł lekcji 9, sześć kroków i pełny nowy opis. Rola anonimowa nadal nie wykonuje funkcji książki. Nie zmieniono zakupów ani zaliczeń: zamówienia SJA 0 i wpisy `ta_learning_progress` SJA 0. Kurs pozostaje `draft`, a sprzedaż zamknięta. Otwarte są zdjęcia 2–20 lekcji 9, treści lekcji 10–30, pozostałe fotografie, pięć pełnych rund, fizyczne urządzenia, rzeczywisty pomiar nauki i niezależny ekspert.

Następne konkretne zadanie: lekcja 9 — zachować zdjęcie 1 i rozwinięty materiał, przygotować fotografie 2–20 wyłącznie przez ChatGPT image_gen bez widocznych twarzy, obejrzeć każdy plik, dopisać zadania i omówienia PL/NB/EN, przetestować galerię i pamięć odpowiedzi oraz wykonać idempotentny zapis.

## 13.12.2026 · SJA, rozszerzenie 25 lekcji i galeria lekcji 9

W prywatnych rewizjach `before-sja-cases-20261213-v1` i `after-sja-cases-20261213-v1` zachowano 75 par wersji. W lekcjach 2–5 i 10–30 dodano rozwiązywane przypadki, uzasadnienia, zmianę warunków i uzupełniono brakujące kroki. Pozostałe pola, w tym oceniane banki pytań, pozostały zgodne. Zachowano oddzielną redakcję lekcji 9. Chroniony odczyt potwierdził 30 lekcji i 8 etapów w każdym języku. Kontrola źródeł obejmowała [ocenę ryzyka](https://www.arbeidstilsynet.no/hms/risikovurdering/), [internkontrollforskriften](https://www.arbeidstilsynet.no/regelverk/forskrifter/internkontrollforskriften/), [arbeidsmiljøloven](https://www.arbeidstilsynet.no/regelverk/lover/arbeidsmiljoloven--aml/) i [środowisko psychospołeczne](https://www.arbeidstilsynet.no/arbeidsmiljo/psykososialt-arbeidsmiljo/).

Lekcja 9 zachowała fotografię 1. Doszło 19 odrębnych ujęć oraz 10 zadań wyboru i 9 pisemnych w każdym języku. Oględziny obejmowały 19 przyjętych oryginałów i 38 kadrów w czytniku. Odrzucono jeden wcześniejszy wariant z niejednoznacznym odbiciem. Prywatny zapis `sja9-photos-2-20-20261213-v1` przechowuje dowody pochodzenia. Powtórzenie zapisu nie dodało duplikatów. Wszystkie 201 plików SJA i ich źródła mają odrębne skróty. Chroniony odczyt lekcji 9 potwierdził 60/60 plików i etykiet bez metadanych redakcyjnych. Na Trenerki.com w trybie biblioteki sprawdzono licznik 20 zdjęć, przejście na drugie zdjęcie po polsku, przełączenie na norweski, przejście 9 → 10, dodatkowy przykład i powrót do 9. Nie oddawano ocenianych prac na koncie użytkownika.

Regresja serwerowa objęła 8 kursów × 3 języki. W wycofanych transakcjach QA sprawdzono przejście 30 lekcji, 8 etapów, błędy i poprawki, finał 12/16 oraz 13/16, dokument ukończenia teorii i cofnięcie dostępu. SJA uwzględniała poprawę pracy i zachowanie 7 wierszy. Użyto danych i odpowiedzi kontrolnych oraz symulowanego dostępu. Oddzielnie sprawdzono 720 wersji materiałów, 849 fotografii, 192 warianty egzaminów etapowych, 576 tłumaczeń pytań finałowych oraz 1536 błędnych zestawów i 192 poprawne powtórki. Wygenerowano 16 lokalnych próbek PDF NB/EN. Wyniki dotyczą testów technicznych. Do odbioru pozostają m.in. pięć rund dydaktycznych bez klucza, niezależna ocena eksperta, pomiar faktycznej nauki, pełne testy urządzeń i scenariuszy. Wszystkie osiem kursów pozostaje w wersji roboczej.

Zapisane w tym punkcie zadanie lekcji 10 zostało wykonane w następnej sekcji. Aktualne następne zadanie: lekcja 11 „Macierz ryzyka, niepewność i decyzje” — zachować zdjęcie 1, materiały PL/NB/EN i oceniany bank, przygotować zdjęcia 2–20 z zadaniami i omówieniami w trzech językach, obejrzeć pliki i zapisać je idempotentnie.


## SJA, lekcja 10 — fotografie 2–20 i zadania · 13 grudnia 2026

Zachowano fotografię 1, rozwinięty materiał główny i oceniany bank lekcji „Skutki: od drobnego urazu do trwałego uszczerbku”. Wygenerowano wyłącznie przez ChatGPT image_gen dziewiętnaście różnych fotografii, numery 2–20, bez widocznych osób i twarzy. Ujęcia pokazują między innymi narzędzie przy krawędzi stołu, ciężkie elementy na regale, stanowisko chemiczne, pilarkę po odłączeniu, sprężarkownię, narzędzia wibracyjne, ręczne przenoszenie, uszkodzony przewód przy mokrym progu, instalację procesową, butle, zwężoną drogę ewakuacyjną, martwe pole magazynu, drabinę i rusztowanie, otwór antresoli, rozlew, ładowanie akumulatorów, stojak szkła, utrudniony dostęp awaryjny i końcowy przegląd skutków. Fotografie są dowodem do analizy scenariusza, a nie potwierdzeniem kategorii urazu, parametrów sprzętu ani zgody na rozpoczęcie pracy.

Każdy nowy plik obejrzano w pełnym kadrze oraz na arkuszu kontaktowym, z kontrolą tła, szyb i odbić. Nie stwierdzono ludzi ani twarzy. Konwersja PNG→WebP nie zmieniała treści kadru. Prywatna metryka rewizji `sja10-photos-2-20-20261213-v1` zawiera źródłowy plik, prompt, sumy SHA-256 źródła i pliku podawanego uczniowi, zakres oględzin i źródło merytoryczne.

Dodano dziesięć zadań wyboru i dziewięć pisemnych, każde z odrębnym tytułem, opisem alternatywnym, pytaniem i omówieniem w PL/NB/EN. Baza zawiera dokładnie 20 fotografii lekcji, 20 różnych skrótów źródłowych i 20 różnych skrótów WebP, bez animacji. Digest zestawu: `1a407f49ec1cfc11812f1a98f1c0563d`. Pełne ponowienie zapisu dodało 0 rekordów.

Chroniony czytnik właściciela potwierdził po 30 lekcji, 8 etapów i licznik 20 zdjęć lekcji 10 w każdym języku. Odczytano 20/20 plików, wszystkie mają różne skróty i dokładnie odpowiadają prywatnym plikom; lista metadanych ma 20 pozycji. Rola anonimowa nie ma prawa wykonania funkcji książki ani zdjęć. Materiały lekcji nie zmieniły się: EN `13b2d646ce8e9b2dd72de7f1f1edd024`, NB `0d16606b73c628ba510c027f18cacfc5`, PL `70803ba8655cd075a5a7492a741472ad`.

Zakupy i zaliczenia SJA pozostały bez zmian: publiczne i prywatne zamówienia 0, wpisy `ta_learning_progress` 0. Zachowano trzech uczestników pilota, trzy rekordy ich postępu i jednego recenzenta; skróty kontrolne nie zmieniły się podczas tej partii. Kurs pozostaje `draft`, oferta `closed`, a publicznego rekordu sprzedażowego nie ma. SJA ma teraz 220/600 fotografii; lekcje 1–10 mają po 20, a do minimum pozostaje 380. Pięć pełnych rund dydaktycznych, fizyczne urządzenia, rzeczywisty pomiar nauki i niezależny ekspert nadal są otwarte.

Zapisane w tym punkcie zadanie lekcji 11 wykonano w kolejnej sekcji. Aktualne następne zadanie: lekcja 12 „Hierarchia środków ochrony” — zachować zdjęcie 1, materiały PL/NB/EN i oceniany bank, przygotować zdjęcia 2–20 z zadaniami i omówieniami w trzech językach, obejrzeć pliki oraz wykonać chroniony i idempotentny zapis.


## SJA, lekcja 11 — fotografie 2–20 i zadania · 13 grudnia 2026

Zachowano fotografię 1, rozwinięte materiały PL/NB/EN i oceniany bank lekcji „Macierz ryzyka, niepewność i decyzje”. Wygenerowano wyłącznie przez ChatGPT image_gen dziewiętnaście różnych fotografii 1536×1024 px, numery 2–20, bez widocznych osób i twarzy. Zestaw obejmuje: fizyczną macierz bez opisanych osi, pokrywę bez danych nośności, porównanie suchej i zwężonej mokrej trasy, sprzeczne wskazania przyrządów, zmianę pogody, barierę oddzielającą ruch, osłonę maszyny, martwe skrzyżowanie, rzadki lecz poważny scenariusz z butlami, skalę jakościową, nieznaną masę elementu, kryteria start/stop, dwa warianty ekspozycji, ryzyko resztkowe, ślad korozji, niepełną gotowość ratunkową, wcześniejszą dostawę, stół dowodów i końcową decyzję przy otwartej niewiadomej.

Obejrzano każdy pełny oryginał i kompletny arkusz kontaktowy, w tym tło, szyby, lustra i odbicia. Nie stwierdzono ludzi ani twarzy. Fotografie są fikcyjnymi dowodami do analizy; nie potwierdzają kategorii macierzy, nośności, temperatury, masy, sprawności zabezpieczenia ani zgody na rozpoczęcie pracy. Konwersja PNG→WebP nie zmieniała kadru. Prywatna metryka rewizji `sja11-photos-2-20-20261213-v1` przechowuje prompt, plik źródłowy, sumy SHA-256 źródła i WebP, cel zadania, źródło merytoryczne i zakres oględzin.

Dodano dziesięć nowych zadań wyboru i dziewięć pisemnych w każdym języku. Każde ma odrębny tytuł, opis alternatywny, pytanie, odpowiedź wzorcową lub warianty oraz omówienie. Baza zawiera dokładnie 20 zdjęć lekcji, 20 różnych skrótów źródłowych i 20 różnych skrótów WebP, bez animacji. Digest zestawu: `dfaa677fdeac389f6f3fdd0a3a4d1f90`. Pierwsza próba zapisu została w całości wycofana z powodu niejednoznacznego typu pustego pola animacji; po jawnym rzutowaniu pięć chronionych transakcji zapisało 19 rekordów. Pełne ponowienie dodało 0.

Chroniony czytnik właściciela zwrócił 20/20 plików; wszystkie są różne i dokładnie odpowiadają prywatnym skrótom. W PL/NB/EN potwierdzono po 30 lekcji, 8 etapów, licznik 20 zdjęć lekcji 11 i komplet 20 metadanych. Nowa partia ma w każdym języku 10 zadań wyboru i 9 pisemnych; istniejące zdjęcie 1 zachowało własne pytania. Rola anonimowa nadal nie wykonuje funkcji książki ani zdjęć.

Materiały lekcji pozostały bez zmian: EN `9103546f5e9fa8d5b5c17dc0d19e1bf2`, NB `baa254f93b88ebe79db1891813b12e00`, PL `51aef569a0c0f3a74870825e97cbb036`. Publiczne i prywatne zamówienia SJA nadal wynoszą 0, wpisy `ta_learning_progress` 0. Zachowano trzech uczestników pilota, trzy rekordy postępu i jednego recenzenta z identycznymi skrótami kontrolnymi jak przed partią. Kurs pozostaje `draft`, oferta `closed`, a publicznego rekordu sprzedażowego nie ma.

SJA ma teraz 239/600 fotografii; lekcje 1–11 mają po 20, a do minimum pozostaje 361. Pięć pełnych rund dydaktycznych, testy fizycznych urządzeń, rzeczywisty pomiar nauki i niezależny ekspert nadal są otwarte. Następne konkretne zadanie: lekcja 12 „Hierarchia środków ochrony” — zachować zdjęcie 1, rozwinięte materiały PL/NB/EN i oceniany bank, przygotować fotografie 2–20 wyłącznie przez ChatGPT image_gen bez widocznych twarzy, obejrzeć każdy plik, dodać zadania oraz omówienia PL/NB/EN, sprawdzić chroniony odczyt i wykonać idempotentny zapis.

## SJA, lekcja 12 — hierarchia środków ochrony · 13 grudnia 2026

Zachowano fotografię 1, rozwinięte materiały PL/NB/EN oraz oceniany bank lekcji „Hierarchia środków ochrony”. Wygenerowano wyłącznie przez ChatGPT image_gen dziewiętnaście różnych fotografii 1536×1024 px, numery 2–20, bez widocznych osób i twarzy. Zestaw prowadzi od eliminacji pracy na wysokości i zamiany materiału przez osłony, odciąg, mechanizację, obudowę akustyczną, fizyczne rozdzielenie ruchu, izolację energii, sterowanie zdalne i tłumienie pyłu wodą, aż po środki organizacyjne, ŚOI, warstwy zabezpieczeń, przywrócenie osłony po serwisie, rolę zatrzymania awaryjnego, pomiar skuteczności i końcowy wybór zgodny z hierarchią.

Obejrzano wszystkie 19 pełnych oryginałów i wspólny arkusz kontaktowy, w tym tła, szyby i odbicia. Nie stwierdzono ludzi ani twarzy. Fotografie są fikcyjnymi scenami do analizy i nie dowodzą skuteczności, klasy urządzenia ani zgody na uruchomienie. Konwersja PNG→WebP nie zmieniała kadru. Prywatna metryka rewizji `sja12-photos-2-20-20261213-v1` przechowuje pełny plik źródłowy, prompt, sumy SHA-256 źródła i WebP, cel ćwiczenia, źródło merytoryczne i zakres oględzin.

Dodano dziesięć zadań wyboru i dziewięć pisemnych w każdym z języków PL/NB/EN. Każde ma odrębny tytuł, opis alternatywny, pytanie, prawidłową odpowiedź lub wzorzec odpowiedzi oraz omówienie. Baza zawiera dokładnie 20 zdjęć lekcji, 20 różnych skrótów źródłowych i 20 różnych skrótów WebP, bez animacji. Digest zestawu: `6bcd3a24e2f4f73aeb4da652b197e293`. Pełne ponowienie zapisu dodało 0 rekordów.

Chroniony odczyt właściciela zwrócił 60/60 plików zgodnych z prywatnymi sumami: po 20 w PL, NB i EN. Książki uczestnika zwracają w każdym języku 30 lekcji, 8 etapów oraz licznik 20 zdjęć dla lekcji 12. Materiały lekcji pozostały bez zmian: EN `e507146eb23d9fc6d831f1589154652c`, NB `80741b0c704bb7d42623ac651bcac7ee`, PL `cb82ad008c67e468a6aea97eeadccbed`. Rola anonimowa nadal nie wykonuje funkcji książki ani zdjęć.

Publiczne i prywatne zamówienia SJA wynoszą 0, wpisy `ta_learning_progress` 0. Zachowano trzech uczestników pilota, trzy rekordy postępu i jednego recenzenta. Kurs pozostaje `draft`, oferta `closed`, a publicznego rekordu sprzedażowego nie ma. SJA ma teraz 258/600 fotografii; lekcje 1–12 mają po 20, a do minimum pozostają 342. Pięć pełnych rund dydaktycznych, testy fizycznych urządzeń, rzeczywisty pomiar nauki i niezależny ekspert nadal są otwarte. Następne konkretne zadanie: lekcja 13 „Bariery i wspólne przyczyny niesprawności” / „Barrierer og felles svikt” / “Barriers and common failure” — zachować zdjęcie 1, materiały PL/NB/EN i oceniany bank, przygotować fotografie 2–20 z odrębnymi zadaniami i omówieniami, obejrzeć każdy plik, sprawdzić chroniony odczyt i wykonać idempotentny zapis.

## SJA, lekcja 13 — bariery i wspólne przyczyny niesprawności · 13 grudnia 2026

Zachowano fotografię 1, rozwinięte materiały PL/NB/EN oraz oceniany bank lekcji. Wygenerowano wyłącznie przez ChatGPT image_gen dziewiętnaście różnych fotografii 1536×1024 px, numery 2–20, bez widocznych osób i twarzy. Zestaw pokazuje wspólne zasilanie bramy i kołowrotu, kilka funkcji zależnych od jednego stanowiska, zużyte mocowanie bariery, dwie kamery na jednym łączu, śnieg osłabiający widoczność i przejście, wodę przy wspólnym przepuście czujników, zablokowane drzwi, dwa odciągi za jednym tłumikiem, dwa sygnały na jednym przedłużaczu, uszkodzony obwód blokady, pojedyncze źródło danych, obejście bariery po zmianie składowania, niedostępny krytyczny panel, niezależne warstwy, wpływ wiatru, zasłoniętą kamerę, bezpieczne wstrzymanie ruchu bez dyżurnego, kontrolowaną próbę i końcową mapę wspólnej zależności.

Obejrzano każdy pełny oryginał i kompletny arkusz kontaktowy, w tym tło, szyby, ekrany i odbicia. Nie stwierdzono ludzi ani twarzy. Fotografie są fikcyjnym materiałem do analizy i nie dowodzą sprawności, niezależności barier ani zgody na wznowienie pracy. Konwersja PNG→WebP nie zmieniła kadru. Prywatna metryka rewizji `sja13-photos-2-20-20261213-v1` przechowuje prompty, nazwy plików źródłowych, sumy SHA-256 źródeł i WebP, cele, źródło merytoryczne i zakres oględzin.

Dodano dziesięć zadań wyboru i dziewięć pisemnych w każdym z języków PL/NB/EN. Każde ma odrębny tytuł, opis alternatywny, pytanie, prawidłową odpowiedź lub wzorzec odpowiedzi oraz omówienie. Baza zawiera dokładnie 20 zdjęć lekcji, 20 różnych skrótów źródłowych i 20 różnych skrótów WebP, bez animacji. Digest zestawu: `6ecbfc9835396933ea2a9574a832d373`. Pełne ponowienie zapisu dodało 0 rekordów.

Chroniony odczyt właściciela zwrócił 60/60 plików zgodnych z prywatnymi sumami: po 20 w PL, NB i EN. Książki uczestnika zwracają w każdym języku 30 lekcji, 8 etapów oraz licznik 20 zdjęć dla lekcji 13. Materiały lekcji pozostały bez zmian: EN `4f51352d43e0627f07096e3cfc8264fa`, NB `8ed73deecb6e00dfe2ee6625eb6816d6`, PL `6d16eac924f0269c53b49aadf69749f2`. Rola anonimowa nadal nie wykonuje funkcji książki ani zdjęć.

Publiczne i prywatne zamówienia SJA wynoszą 0, wpisy `ta_learning_progress` 0. Zachowano trzech uczestników pilota, trzy rekordy postępu i jednego recenzenta. Kurs pozostaje `draft`, oferta `closed`, a publicznego rekordu sprzedażowego nie ma. SJA ma teraz 277/600 fotografii; lekcje 1–13 mają po 20, a do minimum pozostają 323. Pięć pełnych rund dydaktycznych, testy fizycznych urządzeń, rzeczywisty pomiar nauki i niezależny ekspert nadal są otwarte. Następne konkretne zadanie: lekcja 14 „Plan działań i odpowiedzialność” / „Handlingsplan og ansvar” / “Action plan and ownership” — zachować zdjęcie 1, materiały PL/NB/EN i oceniany bank, przygotować fotografie 2–20 z odrębnymi zadaniami i omówieniami, obejrzeć każdy plik, sprawdzić chroniony odczyt i wykonać idempotentny zapis.

## SJA lekcja 14 — plan działań i odpowiedzialność · 13 grudnia 2026

Zachowano istniejące zdjęcie 1 i niezmienione materiały lekcji: EN `a70204cadb071e1a53cfa8e4c4af1dd0`, NB `ebca6ce48f9c4d114b3586aeae10bcce`, PL `3c400c69bdedc43cae898a8444e8bf7a`. Obejrzano pełne oryginały i dwie plansze kontrolne. Zapisano 19 nowych, odrębnych fotografii ChatGPT image_gen bez widocznych osób i twarzy, czytelnych napisów zakładowych, logotypów i animacji. Kadry uczą zamiany środka na działanie z właścicielem, terminem, krytycznym warunkiem startu i dowodem, rozdzielają wykonawcę od weryfikatora, pokazują odpowiedzialność na styku firm, kompetencje specjalisty, ponowne otwarcie działania po zmianie warunków oraz zachowanie odpowiedzialności pracodawcy mimo delegowania. Pochodzenie, pełne prompty, sumy źródeł i plików oraz wynik oględzin zapisano przy każdej fotografii w prywatnej rewizji `sja14-photos-2-20-20261213-v1`.

Lekcja ma dokładnie 20 fotografii, 20 różnych sum źródłowych i 20 różnych sum WebP, bez motion. Digest numeru, źródła i pliku całego zestawu: `d9cac81a9279dc0ba81d373b5e9eeab8f0e805b95587a6fb34e393baa45d9086`. Nowe zdjęcia 2–20 mają w każdym języku 10 zadań wyboru i 9 odpowiedzi pisemnych z uzasadnieniem. Sekwencyjny zapis chronił zdjęcie 1 i zamkniętą sprzedaż; pełne ponowienie dodało 0 rekordów.

Chroniony odczyt właściciela zwrócił 60/60 plików zgodnych bitowo z oczekiwanymi sumami, 20 różnych obrazów i 0 pustych wyników. Książka kursu w PL/NB/EN ma po 30 lekcji i 8 etapów, a lekcja 14 zgłasza `photoCount: 20`. Następny tytuł z aktualnej książki to „Kontrola skuteczności” / „Kontroll av virkning” / “Effectiveness verification”. Anonimowe wykonanie funkcji książki i zdjęć pozostaje wyłączone.

Publiczne i prywatne zamówienia SJA wynoszą 0, wpisy `ta_learning_progress` 0. Zachowano trzech aktywnych uczestników pilota, trzy rekordy ich postępu i jednego aktywnego recenzenta. Kurs pozostaje `draft`, publicznego rekordu sprzedażowego nie ma i sprzedaż pozostaje zamknięta. SJA ma teraz 296/600 fotografii; lekcje 1–14 mają po 20, a do minimum pozostają 304. Pięć pełnych rund dydaktycznych, testy fizycznych urządzeń, rzeczywisty pomiar nauki i niezależny ekspert nadal są otwarte.

Następne konkretne zadanie: lekcja 15 „Kontrola skuteczności” / „Kontroll av virkning” / “Effectiveness verification” — zachować zdjęcie 1, materiały PL/NB/EN i oceniany bank, przygotować fotografie 2–20 z odrębnymi zadaniami i omówieniami, obejrzeć każdy plik, sprawdzić chroniony odczyt i wykonać idempotentny zapis.

## SJA, lekcja 15 — kontrola skuteczności · 14 grudnia 2026

Zachowano fotografię 1, rozwinięte materiały PL/NB/EN oraz oceniany bank lekcji. Wygenerowano wyłącznie przez ChatGPT image_gen dziewiętnaście różnych fotografii 1536×1024 px, numery 2–20, bez widocznych osób i twarzy. Zestaw pokazuje: lukę przy barierze, objazd kończący się zamkniętymi drzwiami, kontrolę całej trasy, przesunięte wygrodzenie, nowe zagrożenie przy wyjściu, obciążenie szczytowe, różnicę między instrukcją a zrozumieniem, pomiary odciągu, oświetlenia, hałasu i właściwości posadzki, kompetencję zamiast samej obecności, zatkany filtr, sprawdzenie trasy w obu kierunkach, przejazd reprezentatywnego wózka, zmianę pogody, ograniczenie dowodu fotograficznego, niezależną kompetentną weryfikację oraz pełny plan kontroli skuteczności.

Obejrzano wszystkie pełne oryginały i dwie kompletne plansze kontaktowe, w tym tła, szyby, ekrany i odbicia. Nie stwierdzono ludzi ani twarzy, logotypów ani instrukcji zakładowych. Fotografie są fikcyjnymi dowodami do analizy; nie potwierdzają samodzielnie skuteczności, kompetencji, wyniku pomiaru ani zgody na rozpoczęcie pracy. Konwersja PNG→WebP nie zmieniała znaczenia kadru. Prywatna metryka rewizji `sja15-photos-2-20-20261214-v1` przechowuje prompt, plik źródłowy, sumy SHA-256 źródła i WebP, cel, źródło merytoryczne oraz zakres oględzin.

Dodano dziesięć zadań wyboru i dziewięć pisemnych w każdym języku PL/NB/EN. Każde ma odrębny tytuł, opis alternatywny, pytanie, prawidłową odpowiedź albo wzorzec odpowiedzi oraz omówienie. Zadania wymagają zdefiniowania zamierzonego skutku i kryterium, sprawdzenia w reprezentatywnych warunkach, kontroli nowych zagrożeń, zapisu wyniku, czasu i roli oraz ponownego otwarcia działania, gdy skuteczność nie jest potwierdzona. Nie zalecają niebezpiecznych eksperymentów; pomiary specjalistyczne przypisują osobie kompetentnej lub dokumentacji odbiorowej dostawcy.

Baza zawiera dokładnie 20 fotografii lekcji, 20 różnych sum źródłowych i 20 różnych sum WebP, bez animacji. Digest numeru, źródła i pliku zestawu: `88fd683a865f84a4c640698d56f77d1d011323e6c794f038c2f23c1bc54f9ff3`. Sekwencyjny zapis używał blokady kursu, sprawdzał kolejność i zamkniętą sprzedaż. Kontrola ponowienia zachowała 20 rekordów.

Chroniony odczyt uczestnika zwrócił 60/60 plików zgodnych bitowo z oczekiwanymi sumami, 20 różnych obrazów i 0 pustych wyników. Książka kursu w PL/NB/EN ma po 30 lekcji i 8 etapów, a lekcja 15 zgłasza `photoCount: 20`. Następny tytuł to „Ryzyko resztkowe i niepewność” / „Restrisiko og usikkerhet” / “Residual risk and uncertainty”. Anonimowe wykonanie funkcji książki i zdjęć pozostaje wyłączone.

Publiczne i prywatne zamówienia SJA wynoszą 0, wpisy `ta_learning_progress` 0. Zachowano trzech aktywnych uczestników pilota, trzy rekordy ich postępu i jednego aktywnego recenzenta. Kurs pozostaje `draft`, publicznego rekordu sprzedażowego nie ma, a oferta ma stan `closed`. SJA ma teraz 315/600 fotografii; lekcje 1–15 mają po 20, a do minimum pozostaje 285. Pięć pełnych rund dydaktycznych, testy fizycznych urządzeń, rzeczywisty pomiar nauki i niezależny ekspert nadal są otwarte.

Następne konkretne zadanie: lekcja 16 „Ryzyko resztkowe i niepewność” / „Restrisiko og usikkerhet” / “Residual risk and uncertainty” — zachować zdjęcie 1, materiały PL/NB/EN i oceniany bank, przygotować fotografie 2–20 z odrębnymi zadaniami i omówieniami, obejrzeć każdy plik, sprawdzić chroniony odczyt i wykonać idempotentny zapis.

## Egzaminy ośmiu kursów norweskich · 13 grudnia 2026

W drugim dziale SJA i działach 2–8 HMS dla kierowników system uzupełniał krótki zestaw pytaniami z wcześniejszych działów. Dodano 13 autorskich sytuacji z uzasadnieniami w PL, NB i EN. Łącznie zmieniono 39 wersji lekcji. Prywatna historia redakcyjna zawiera stan przed zmianą i po niej pod oznaczeniem `stage-native-20261213-v1`. Zachowano istniejące pytania, reguły zaliczania, prace uczestników, ceny oraz stan sprzedaży. Dla wszystkich 64 działów czytnik zwraca teraz od 3 do 7 pytań z danego działu.

| Zakres | Wynik po zmianie |
| --- | --- |
| Banki działowe | 192/192 wersji, 723 wystąpienia pytań w trzech językach. Każda poprawna odpowiedź ma odrębny wariant błędny i omówienie. |
| Błędy w odpowiedziach | 3660/3660 spodziewanych odmów. Dla każdego pytania sprawdzono pominięcie, błędny wybór, pustą wartość i nieznaną opcję. Dla całych zestawów sprawdzono brak odpowiedzi, komplet błędów, dodatkowe pole i błędny format. |
| Finały | 192 pytania w bankach, 576 wersji językowych. Losowanie 16 pytań. W 24 ścieżkach wynik 12/16 wymagał poprawki, 13/16 pozwolił pobrać potwierdzenie teorii. |
| Zapis i przejścia | 8 kursów w PL, NB i EN. Każda ścieżka serwerowa obejmowała 30 lekcji i 8 egzaminów działowych. Sprawdzono ponowienie finału i odczyt wyniku. SJA obejmowało też zwrot pracy do poprawy i odtworzenie siedmiu wierszy. |
| Czytnik i dokumenty | Chroniony odczyt 720 wersji lekcji i 887 plików zdjęć. Z odpowiedzi serwera wygenerowano lokalnie 24 testowe PDF-y, sprawdzono liczbę stron, tytuły, liczniki, identyfikatory prób, wynik i zakres potwierdzenia. |
| Przeglądarka | Chromium na Linuksie, symulowane szerokości 390 i 1365 px. 48 przejść treningowych i 6 egzaminów próbnych. Pełna ścieżka SJA w sześciu wariantach z danymi sprzed uzupełnienia pytań zakończyła się pobraniem i kontrolą PDF. Po zmianie w sześciu wariantach działu 2 SJA sprawdzono błąd, omówienie, odświeżenie, poprawkę i automatyczne przejście do lekcji 6. |

Testy wywoływały funkcje bazy na zarezerwowanym koncie QA. Transakcje z oddaniem prac, symulacją oceny, zamówienia i zwrotu wycofano. Sprawdzono rozdzielenie kursów przy przesyłaniu dokumentów praktyki oraz blokadę potwierdzenia przed ukończeniem teorii. Przeglądarka korzystała z lokalnego eksportu strony i izolowanych odpowiedzi. Nie przeprowadzano rzeczywistych płatności. Zmianę treści zapisano niezależnie od prób QA.

Test `database/tests/20261213-norway-stage-coverage.sql` wykrywa m.in. ponowne dobieranie pytań z wcześniejszych etapów. Test `scripts/test-norway-study-pilot.sql` obsługuje teraz `test.norway_locale` tak jak `database/tests/20261213-sja-student-path.sql`. Uruchomiono go w każdym z trzech języków w trybach pilota i symulacji zakupu. Zmiana języka podczas finału zachowała identyfikator i kolejność pytań.

Podstawy doboru sytuacji sprawdzone 13 grudnia 2026 w Arbeidstilsynet obejmują [ocenę ryzyka](https://www.arbeidstilsynet.no/hms/risikovurdering/), [udział pracowników](https://www.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-organisering-ledelse-og-medvirkning/), [szkolenie](https://www.arbeidstilsynet.no/arbeidstid-og-organisering/generelle-krav-til-opplaring), [pomiar hałasu](https://www.arbeidstilsynet.no/risikofylt-arbeid/stoy/maling-av-stoy-og-malerapporter/), [narażenie chemiczne](https://www.arbeidstilsynet.no/risikofylt-arbeid/kjemikalier/kartlegging-eksponering-for-kjemikalier/), [zgłoszenia](https://www.arbeidstilsynet.no/arbeidsmiljo/varsling/slik-bor-arbeidsgiver-handtere-varsling/) i [organizację czasu pracy](https://www.arbeidstilsynet.no/arbeidstid-og-organisering/arbeidstid/er-arbeidstidsordningen-forsvarlig/).

Zakończono kontrolę mechanizmu oceniania w opisanym zakresie. Próby z kluczem i symulacją recenzenta nie stanowią oceny niezależnego eksperta, pięciu rund dydaktycznych ani pomiaru czasu nauki. Pozostają też wymagane urządzenia fizyczne i zdjęcia. Sprzedaż 8 kursów pozostaje zamknięta. Dalszy etap produkcji SJA zgodnie z bieżącym zadaniem na początku rejestru.

## Testy interfejsu i niezależne zapisy na kursy · 14 grudnia 2026

Zakończono pozostałe testy przeglądarkowe na lokalnym eksporcie w Chromium na Linuksie. Serwer testowy podstawiał dane do ćwiczeń.

| Test | Sprawdzone warianty | Wynik |
| --- | --- | --- |
| Egzamin końcowy | 8 kursów × 3 języki × 2 szerokości. Błąd, omówienie, ponowienie, zaliczenie i odświeżenie | 48/48 |
| Ćwiczenia | 3 języki × 10 szerokości od 360 do 1920 px. Zaznaczenie brakujących i nadmiarowych opcji, poprawa, kolejność, odczyt tabeli i wznowienie | 30/30 |
| Układ czytnika | 30 przykładowych lekcji × 3 języki × 2 szerokości. Plan, nawigacja, klawiatura i powrót po odświeżeniu | 180/180 |
| Zapisy | Jedyna oferta SJA za 392 NOK, przejście do logowania i zamknięcie oferty. PL, NB, EN przy 390 i 1365 px | 6/6 |

Wdrożono zmianę funkcji bazy danych. Lista ofert i tworzenie zamówienia sprawdzają stan i zatwierdzoną cenę wybranego kursu. Każda oferta pozostaje zamknięta do osobnej decyzji o wydaniu. Reguła wymagająca jednoczesnej sprzedaży całej ósemki jest historyczna. Stan sprzedaży i uprawnienia uczestników nie uległy zmianie. Po wdrożeniu zweryfikowano pustą listę, osiem zamkniętych ofert i uprawnienia obu funkcji. W izolowanym PostgreSQL z definicjami funkcji produkcyjnych odtworzono poprzednią blokadę, następnie sprawdzono katalogi z 0, 1, 7 i 8 ofertami, 56 prób zakupu zamkniętych kursów, zmianę ceny, powtórzoną płatność i zwrot. To symulacje. Nie wykonano rzeczywistej transakcji. Ponowny test zamówień w środowisku docelowym nie zwrócił potwierdzenia.

Każdy język SJA zawiera 30 odrębnych tekstów z ćwiczeniami, pracą domową i odniesieniami do źródeł. Suma przewidywanych czasów wynosi 911 minut, w tym 157 czytania, 388 ćwiczeń, 107 sprawdzania i 259 pracy własnej. To szacunki redakcyjne. Do pełnego odbioru pozostają m.in. pomiar na uczestnikach, pięć rund dydaktycznych, fizyczne urządzenia, niezależny ekspert oraz brakujące zdjęcia. Bieżąca lekcja do uzupełnienia jest wskazana na początku pliku.

## SJA · Lekcja 16 „Ryzyko resztkowe i niepewność” · 14 grudnia 2026, Oslo

W prywatnej bazie zachowano zdjęcie 1 i dodano fotografie 2–20 z ChatGPT image_gen. Każda ma zapis pochodzenia, osobne zadanie, opis alternatywny i omówienie po polsku, norwesku i angielsku. W każdym języku doszło 10 pytań wyboru i 9 prac pisemnych. Sprawdzono 19 oryginałów i 38 kadrów w polskim czytniku. Nie stwierdzono widocznych twarzy, również w tle i odbiciach, ani ucięcia istotnych szczegółów.

Ponowienie 14 partii zapisu nie dodało rekordów. Lekcja ma 20 różnych fotografii. Suma kontrolna zestawu wynosi `9d9a32b6087468ef917af5c01209e8738708fce5e97913ce8c4525d4173cfd69`. Chroniony odczyt zwrócił 60/60 zgodnych opisów i 60/60 zgodnych plików oraz 3/3 książki z prawidłową liczbą zdjęć. Odczyt książki i zdjęć dla anonimowych użytkowników jest wyłączony.

W lokalnym eksporcie Chromium przy 390 i 1365 px z prywatnymi materiałami i symulowanym połączeniem sprawdzono 120 wyświetleń zdjęć, 120 odpowiedzi wyboru z ponownym odczytem omówienia i 54 odpowiedzi pisemne. Każdą odpowiedź pisemną odtworzono po odświeżeniu przed porównaniem z przykładem oraz po porównaniu. Nie wysłano prac do oceny. Wspólny skrypt testowy obsługuje teraz także wejście przez pilota SJA.

Poprawiono 15 omówień po odpowiedziach pisemnych w lekcjach 2–6. Ścieżka serwerowa po zapisie lekcji 16 przeszła w PL/NB/EN przez 30 lekcji, osiem etapów, poprawę pracy i finał. W każdym języku przeszły 64 przypadki negatywne, w tym odmowa zaliczenia 12/16. Wynik 13/16 pozwolił wygenerować dokument. Użyto syntetycznych uczestników w transakcjach zakończonych wycofaniem.

Po publikacji zmiany #143 na Trenerki.com sprawdzono 24 strony programów, katalog i moduł sprzedaży. W 6/6 symulacjach zalogowanego kupującego sprawdzono obie zgody, kwotę 392 NOK, odrzucenie zmiany ceny i zachowanie dla osoby z dostępem. Nie wykonano rzeczywistej płatności. Osiem ofert pozostaje zamkniętych, lista publiczna jest pusta, liczba zamówień wynosi zero. Zachowano trzy wpisy postępu pilota.

SJA ma 334 różne fotografie z 600. Lekcje 1–16 mają po 20, a 17–30 po jednej. Do odbioru pozostają 266 zdjęć z zadaniami, pięć rund dydaktycznych, pomiar czasu nauki uczestników, testy fizycznych urządzeń i niezależna ocena eksperta.

Następnym zadaniem jest uzupełnienie lekcji 17 „Warunki rozpoczęcia i punkty wstrzymania”. Zachować zdjęcie 1 i oceniany bank. Dodać fotografie 2–20 z zadaniami i omówieniami PL/NB/EN, skontrolować kadry, ponowienie zapisu, chroniony odczyt i galerię.

## SJA · Lekcja 17 „Warunki rozpoczęcia i punkty wstrzymania” · 14 grudnia 2026, Oslo

Zachowano fotografię 1, rozwinięte materiały PL/NB/EN oraz oceniany bank lekcji. Wygenerowano wyłącznie przez ChatGPT image_gen dziewiętnaście różnych fotografii, numery 2–20, bez widocznych osób, twarzy, części ciała, logotypów i instrukcji zakładowych. Pliki podano jako WebP 1536×1024 px. Zestaw obejmuje: niepełną strefę wyłączenia, brak wymaganej zgody, niepotwierdzony odbiór sprzętu, zablokowaną drogę ewakuacyjną, osobne pozwolenie na prace gorące, styk dwóch firm, okno pogodowe, łączność, gotowość ratunkową, oświetlenie, porządek i przejście, wersję dokumentu, kompetencję, separację ruchu, czas pozwolenia, status warunku, nową osobę, zmianę po zwolnieniu i końcową decyzję startową.

Obejrzano wszystkie pełne oryginały i dwie kompletne plansze kontaktowe, w tym tła, szyby, wyposażenie i odbicia. Nie stwierdzono twarzy ani osób. Fotografie są fikcyjnymi przykładami do analizy i nie potwierdzają samodzielnie kompetencji, pozwolenia, gotowości lub zgody na rozpoczęcie. Prywatna rewizja `sja17-photos-2-20-20261214-v1` zapisuje pełne prompty, nazwy źródeł, sumy SHA-256 oryginałów i WebP, cele zadań, źródło merytoryczne oraz zakres oględzin.

Dodano dziesięć zadań wyboru i dziewięć pisemnych w każdym języku PL/NB/EN. Omówienia rozróżniają warunek potwierdzony, nierozstrzygnięty i uzasadnione „nie dotyczy”, nie pozwalają zastępować dowodu podpisem lub presją terminu, wymagają pełnego zakresu miejsca i czasu oraz wskazują rolę odpowiedzialną za zwolnienie. Krytyczny brak wstrzymuje czynność zależną; niezależna praca może ruszyć wyłącznie po własnym potwierdzeniu braku wpływu. Nowa osoba lub zmiana warunków uruchamia ponowną odprawę. Zadania nie zalecają prób niebezpiecznych.

Wykonano pięć wewnętrznych rund kontroli zestawu: perspektywa początkującego ucznia, spójność nauczycielska z materiałem lekcji, krytyka fałszywych zgód startowych, zgodność znaczenia PL/NB/EN oraz kontrola dowodów i dostępu. Skorygowano rozróżnienie zakresu czynności zależnej i niezależnej oraz pełnego okna pozwolenia. Te kontrole modelowe nie zastępują wymaganych pięciu pełnych rund całego kursu z rzeczywistymi odbiorcami ani niezależnego eksperta.

Baza zawiera dokładnie 20 zdjęć lekcji, 20 różnych sum źródłowych i 20 różnych sum WebP, bez animacji. Digest numeru, źródła i pliku zestawu: `cc9f7ecaef865811ad7f01cc8221853b6cbf9e1e384cfcdc485bd7cbf1a08237`. Sekwencyjny zapis sprawdzał stan `draft`, zamkniętą ofertę i kolejność rekordów. Próba idempotentnego ponowienia dodała 0 rekordów.

Chroniony odczyt uczestnika zwrócił 60/60 plików, 20 różnych obrazów i 0 pustych wyników. Listy metadanych PL/NB/EN mają po 20 pozycji. Książka kursu w każdym języku zwraca 30 lekcji, 8 etapów i `photoCount: 20` dla lekcji 17. Następny tytuł jest zgodny w książkach: „Odprawa i sprawdzanie zrozumienia” / „Forståelseskontroll i oppstartsbrief” / “Briefing and comprehension checks”. Anonimowa rola nadal nie wykonuje funkcji książki ani zdjęć.

Zachowano trzech aktywnych uczestników pilota, trzy rekordy ich postępu i jednego aktywnego recenzenta. Kurs pozostaje `draft`, oferta `closed`, a prywatne zamówienia SJA wynoszą 0. SJA ma teraz 353/600 fotografii; lekcje 1–17 mają po 20, a do minimum pozostaje 247. Sprzedaży nie otwarto, ponieważ nie są ukończone fotografie 18–30, pełne rundy dydaktyczne kursu, fizyczne urządzenia, pomiar rzeczywistej nauki i niezależny odbiór ekspercki.

Następne konkretne zadanie: lekcja 18 „Odprawa i sprawdzanie zrozumienia” / „Forståelseskontroll i oppstartsbrief” / “Briefing and comprehension checks” — zachować zdjęcie 1, materiały PL/NB/EN i oceniany bank, przygotować fotografie 2–20 z odrębnymi zadaniami i omówieniami, obejrzeć każdy plik, sprawdzić chroniony odczyt i wykonać idempotentny zapis.

## SJA · Lekcja 18 „Odprawa i sprawdzanie zrozumienia” · 14 grudnia 2026, Oslo

Zachowano fotografię 1, rozwinięte materiały PL/NB/EN oraz oceniany bank lekcji. Wygenerowano wyłącznie przez ChatGPT image_gen dziewiętnaście różnych fotografii, numery 2–20, bez widocznych osób, twarzy, części ciała, logotypów i instrukcji zakładowych. Pliki podano jako WebP 1536×1024 px. Zestaw obejmuje: sprzeczne role zwalniające dostęp, dobór języka i formy, teach-back na modelu, próbę rozmowy, utratę kontaktu, jedną rolę zwalniającą, styk ekip, nową osobę, wersję SJA, pytania z właścicielem, wsparcie tłumacza, żargon, wyjaśnienie własnymi słowami, sekwencję sygnałów, reakcję awaryjną, kolejność zadania, nierozstrzygnięty warunek mimo podpisu, zmianę kierowcy i końcowe zwolnienie odprawy.

Obejrzano wszystkie pełne oryginały i dwie kompletne plansze kontaktowe, w tym tła, szyby, wyposażenie i odbicia. Nie stwierdzono osób ani twarzy. Fotografie są fikcyjnymi przykładami do analizy i nie potwierdzają samodzielnie obecności, kompetencji, uprawnienia lub zgody na rozpoczęcie. Prywatna rewizja `sja18-photos-2-20-20261214-v1` przechowuje prompty, nazwy źródeł, sumy SHA-256 oryginałów i WebP, cele zadań, źródło merytoryczne oraz zakres oględzin.

Dodano dziesięć zadań wyboru i dziewięć pisemnych w każdym języku PL/NB/EN. Zadania odróżniają listę obecności od dowodu zrozumienia, wymagają wyjaśnienia własnymi słowami albo bezpiecznego pokazu, sprawdzają role, granice, sekwencję, sygnały i reakcję na odstępstwo. Wsparcie językowe jest narzędziem przekazu, lecz nie zastępuje kontroli rozumienia. Nowa osoba lub kierowca otrzymuje odprawę przed wejściem. Nierozstrzygnięte krytyczne pytanie ma właściciela, dowód i termin, a zależna praca pozostaje wstrzymana.

Wykonano pięć wewnętrznych rund kontroli zestawu: perspektywa początkującego ucznia, spójność nauczycielska z treścią lekcji, krytyka pozornych potwierdzeń podpisem, zgodność znaczenia PL/NB/EN oraz kontrola bezpiecznej weryfikacji bez uruchamiania ruchu. Kontrole modelowe nie zastępują wymaganych pięciu pełnych rund całego kursu z rzeczywistymi odbiorcami, pomiaru nauki ani niezależnego eksperta.

Baza zawiera dokładnie 20 zdjęć lekcji, 20 różnych sum źródłowych i 20 różnych sum WebP, bez animacji. Digest numeru, źródła i pliku zestawu: `7f30dcc23e26d0d9a22f59f09bca74b840d5421200925757babda22447566de5`. Sekwencyjny zapis sprawdzał stan `draft`, zamkniętą ofertę i kolejność rekordów. Próba idempotentnego ponowienia dodała 0 rekordów.

Chroniony odczyt uczestnika zwrócił 60/60 plików, 20 różnych obrazów i 0 pustych wyników. Listy metadanych PL/NB/EN mają po 20 pozycji. Książka kursu w każdym języku zwraca 30 lekcji, 8 etapów i `photoCount: 20` dla lekcji 18. Następny tytuł jest zgodny w książkach: „Gotowość awaryjna przed startem” / „Beredskap før oppstart” / “Emergency readiness before starting”. Anonimowa rola nadal nie wykonuje funkcji książki ani zdjęć.

Zachowano trzech aktywnych uczestników pilota, trzy rekordy ich postępu i jednego aktywnego recenzenta. Kurs pozostaje `draft`, oferta `closed`, a prywatne zamówienia SJA wynoszą 0. SJA ma teraz 372/600 fotografii; lekcje 1–18 mają po 20, a do minimum pozostaje 228. Sprzedaży nie otwarto, ponieważ nie są ukończone fotografie 19–30, pełne rundy dydaktyczne kursu, fizyczne urządzenia, pomiar rzeczywistej nauki i niezależny odbiór ekspercki.

Następne konkretne zadanie: lekcja 19 „Gotowość awaryjna przed startem” / „Beredskap før oppstart” / “Emergency readiness before starting” — zachować zdjęcie 1, materiały PL/NB/EN i oceniany bank, przygotować fotografie 2–20 z odrębnymi zadaniami i omówieniami, obejrzeć każdy plik, sprawdzić chroniony odczyt i wykonać idempotentny zapis.


## SJA, lekcja 19 — gotowość awaryjna przed startem · 14 grudnia 2026

Dodano 19 odrębnych fotografii ChatGPT image_gen (2–20) i 57 wersji zadań z omówieniami PL/NB/EN: 10 wyboru i 9 pisemnych na język. Obejrzano każdy pełny oryginał, tło i odbicia; brak widocznych osób i twarzy. Konwersja do WebP zachowała pełny kadr. Pełne zlecenia generatora, nazwy źródeł, sumy źródłowe i WebP oraz zakres oględzin są prywatnie przy rekordach pod rewizją `sja19-photos-2-20-20261214-v1`. Zdjęcie 1, materiały lekcji, bank oceniany, zakupy i postępy nie były edytowane.

Zestaw uczy rozróżnienia adresu, miejsca zdarzenia i spotkania służb; sprawdzenia dojazdu, kluczy, wycofania, obecności, łączności z miejsca pracy, zasobów, zastępstwa i zmiany warunków. Ćwiczenie alarmowania wykonuje się na papierze, bez próbnego telefonowania do służb. Specjalistyczna gotowość wymaga właściwych kompetencji; sceny nie są instruktażem improwizowanej akcji ratowniczej. Źródło pierwotne Arbeidstilsynet o ocenie ryzyka odczytano 14.12.2026; scenariusze są autorskimi fikcyjnymi przykładami.

Potwierdzono 20 rekordów, 20 odrębnych sum źródeł, 20 odrębnych WebP i brak animacji. Chroniony odczyt zwrócił 60/60 plików zgodnych bitowo z bazą, bez pustych wyników. Próba ponowienia dodała 0 rekordów. Digest zestawu `ba2b7e5e9febcb4ba0b75cd67419dbd85a33f652bea754c7bf294541dd6d7ab1`. Test `database/tests/20261214-sja19-media-regression.sql` uruchomiono w bazie w transakcji zakończonej ROLLBACK: potwierdza galerie, 30 lekcji / 8 etapów, lokalizację opisów i uzasadnień, zgodność chronionych plików oraz brak anonimowego wykonania funkcji.

Nie wykonano w tej partii testu galerii w przeglądarce, kontroli docelowych kadrów ani pięciu pełnych rund uczeń–nauczyciel–krytyk. Wcześniejsze opisy pięciu wewnętrznych kontroli zestawów 17–18 nie stanowią dowodu piętnastu przejść ról na lekcję. Te bramki pozostają otwarte. W bazie zachowano trzy rekordy postępu pilota; oferta pozostaje `closed`. Kurs nadal nie ma pełnego odbioru ani uruchomionej sprzedaży.

Najnowsza decyzja właściciela z 14.12.2026 rozszerza cel na wszystkie osiem kursów z oczekiwanym terminem tego dnia. Nie uchyla wymogów jakości i rzeczywistych odbiorów. Zaktualizowano istniejące zadanie, bez tworzenia drugiego. Rejestr nie potwierdza osiągalności terminu: nadal brakuje 3761 fotografii łącznie oraz pełnych odbiorów.

Następne konkretne zadanie: uruchomić test rzeczywistego czytnika `scripts/test-norway-lift-one-photo-browser.mjs` dla SJA, lekcji 17–19, PL/NB/EN i szerokości 390/1365 px, z prywatnym eksportem materiałów i plików; obejrzeć docelowe kadry, sprawdzić wybór, omówienia i pamięć odpowiedzi. Dopiero po tym kontynuować zdjęcia 2–20 lekcji 20 „SJA, instrukcje i pozwolenie na pracę”.


## Galerie SJA 17–19 i sprzedaż kurs po kursie · 14 grudnia 2026

Wykonano `scripts/test-norway-lift-one-photo-browser.mjs` dla lekcji 17, 18 i 19 w PL/NB/EN przy 390 i 1365 px. Każda lekcja: 120 wyświetleń, 120 odpowiedzi wyboru z odtworzeniem omówienia po odświeżeniu, 54 odpowiedzi pisemne z odtworzeniem szkicu i modelowej odpowiedzi. Łącznie: 360 wyświetleń, 360 prób wyboru i 162 próby pisemne. Wszystkie trzy procesy zakończyły się kodem 0. Sprawdzono wyłączenie porównania dla pustej odpowiedzi, ukrywanie wzorca, ponawianie wyboru i brak poziomego przepełnienia.

Użyto lokalnego eksportu rzeczywistego czytnika, aktualnych prywatnych książek i plików z bazy oraz izolowanego transportu. 60/60 plików wejściowych zgadzało się bitowo z bazą. Źródła `app/norge-pilot.tsx`, `StudyLibrary.tsx`, `LessonWorkspace.tsx` i `LessonPhotos.tsx` w użytym checkoutcie porównano z aktualnym main; wszystkie cztery sumy blobów zgodne. Obejrzano 114 rzeczywistych kadrów PL telefonu/komputera w planszach kontrolnych. Nie zapisano ocenianych prac ani zaliczeń. To Chromium Linux ze zmienianą szerokością, nie fizyczne testy iPhone/Android/Windows/macOS ani pomiar nauki człowieka.

Podczas przeglądu kadrów ujawniono problem merytorycznego odbioru fotografii lekcji 18: ujęcia 4 i 14 przedstawiają modele stanowiska jako główny temat. Standard wyłącza makiety z minimum fotograficznego; wymagają wymiany. Ujęcie 13 ma model obok podręcznika i wymaga odrębnej oceny lub wymiany. Wcześniejsze informacje o 20 plikach pozostają prawdziwe jako liczba rekordów, nie jako pełny odbiór jakościowy. Test działania interfejsu nie zamyka tej usterki.

Adrian potwierdził kontynuowanie aż do ukończenia wszystkich ośmiu kursów oraz uruchamianie sprzedaży każdego kursu natychmiast po jego pełnym wymaganym odbiorze. Zaktualizowano istniejącą aktywną automatyzację, zachowując cykl godzinowy. Po kompletnych dowodach odbioru nie jest wymagane kolejne potwierdzenie właściciela samego uruchomienia oferty. Należy użyć zatwierdzonej ceny, zweryfikować ofertę i zakup bez rzeczywistej płatności, zapisać wynik i powiadomić Adriana. Zadanie wyłącza się po ukończeniu i uruchomieniu sprzedaży całej ósemki. Odbiór ekspercki, pięć pełnych rund, urządzenia i pomiar nauki nadal pozostają otwarte.

Następne konkretne zadanie: zastąpić fotografie 4 i 14 lekcji 18 (makiety jako główny temat) pełnowymiarowymi scenami odprawy i teach-back; skontrolować także fotografię 13 z modelem obok podręcznika i zastąpić ją, jeśli nie spełnia minimum. Użyć wyłącznie ChatGPT image_gen, bez widocznych twarzy, zaktualizować zadania PL/NB/EN, zachować prywatną historię poprzednich wersji i ponowić odpowiednie testy. Potem kontynuować fotografie 2–20 lekcji 20 „SJA, instrukcje i pozwolenie na pracę”.


## Zamknięcie usterki makiet SJA 18 · 14 grudnia 2026

Zastąpiono fotografie 4, 13 i 14 pełnowymiarowymi scenami bramy, miejsca oczekiwania, rzeczywistego punktu wstrzymania i wyjaśnienia przy wyposażeniu. Każdy nowy plik wygenerowano w ChatGPT image_gen. Obejrzano wszystkie pełne oryginały i sześć rzeczywistych kadrów czytnika przy 390/1365 px; brak widocznych ludzi i twarzy również w tle i odbiciach, bez makiet. Zachowano pełne kadry przy konwersji PNG do WebP 1536×1024. Opisy, tytuły oraz odpowiedzi odnoszące się do modeli poprawiono w PL/NB/EN.

Prywatna rewizja `sja18-fullscale-replacement-20261214-v1` przechowuje pełne prompty, pliki źródłowe, sumy SHA-256 oryginałów i WebP, przyczynę wymiany oraz zakres oględzin. Poprzednie obrazy, wszystkie etykiety i wymiary są odtwarzalne z trzech wpisów `lesson_editorial_versions` oznaczonych `sja18-photo-{4,13,14}-before-fullscale-20261214-v1`. Kontrola sum archiwum potwierdziła zgodność każdego poprzedniego pliku i integralność JSON. Części nowych plików zostały przygotowane w prywatnej historii i scalone dopiero po sprawdzeniu SHA-256. Zapis chroniono blokadą lekcji i kontrolą poprzedniego źródła. Nie zmieniono numerów fotografii, ocenianego banku, zakupów ani postępów.

Baza potwierdza 20/20 rekordów lekcji 18, 20 różnych źródeł i 60/60 zgodnych bitowo chronionych odczytów PL/NB/EN. Pozostały trzy rekordy postępu pilota, a oferta ma stan `closed`. Nowy digest zestawu: `5b6fb220cdadbeac2985012b5cf727372724c4ad40a7098f99bc52b26d7f1d6b`. SJA nadal ma 391/600 plików; to trzy wymiany, nie zwiększenie licznika.

Powtórzono test zmienionych fotografii 4, 13 i 14 przez rzeczywisty czytnik z prywatnymi plikami i izolowanym transportem, PL/NB/EN, 390 i 1365 px. Wynik: 18 wyświetleń, 24 próby wyboru z ponownym odczytem wyniku i omówienia, 6 odpowiedzi pisemnych z odtworzeniem szkicu oraz wzorca po odświeżeniu. Proces zakończył się kodem 0. Obejrzano sześć kadrów PL. Skrypt ma teraz opcjonalny `NORWAY_PHOTO_SELECTED`, aby powtarzać właściwy zakres po wymianie zdjęć; pełna domyślna ścieżka pozostała bez zmian. To Chromium Linux, nie testy fizycznych urządzeń ani pomiar nauki człowieka.

Adrian potwierdził, że asystent samodzielnie podejmuje decyzje w ramach zlecenia i publikuje bez dalszego pytania o zgody. Końcowy odbiór redakcyjny wykonuje asystent; akceptacja Adriana nie jest bramką. Decyzję zapisano w istniejącym zadaniu. Nadal wymagane są dowody testów, pięciu pełnych rund, pomiaru nauki i niezależnej kontroli eksperckiej. Kurs pozostaje draft do ich zebrania. Automatyzacja pozostaje aktywna aż do ukończenia i sprzedaży wszystkich ośmiu kursów.

Następne konkretne zadanie: lekcja 20 „SJA, instrukcje i pozwolenie na pracę” / „SJA, instrukser og arbeidstillatelse” / “JSA, instructions and permits” — zachować zdjęcie 1, materiał PL/NB/EN i oceniany bank, przygotować fotografie 2–20 wyłącznie ChatGPT image_gen, odrębne zadania z omówieniami, oględziny pełnych plików oraz kadrów i test czytnika, następnie idempotentny zapis i kontrola chronionego odczytu.

## 15 grudnia 2026 — SJA, galeria 20 i sześć przejść QA

Odtworzono 19 wcześniej przygotowanych plików z prywatnej rewizji `sja20-photos-2-20-20261214-v1`. Obejrzano zestaw i 40 kadrów z czytnika. W każdym języku dodano 10 zadań wyboru i 9 pisemnych z omówieniami. Bez zmian zdjęcia 1, treści lekcji, banku ocenianego i danych uczestników. Test SQL `database/tests/20261215-sja-photo-batch.sql` sprawdza stan początkowy, konflikt wersji, trzy języki, brak animacji i identyczność 60 odczytów. Zapis 19, powtórka 0. SHA-256 zestawu `b3fa03274344811713948236326a245a939dcb30a45ab08371cf4ff658ef17e5`.

Eksport web i Chromium 138 na Linuksie z izolowanym transportem, prawdziwymi materiałami i syntetycznymi odpowiedziami. PL/NB/EN × 390/1365 px. Test galerii przechodzi przez wszystkie zdjęcia w obu kierunkach. 120 wyświetleń, odtworzenie 120 wyników wyboru z uzasadnieniami i 60 szkiców pisemnych z przykładami po 12 przeładowaniach. Bez zapisów ocen.

Oddzielnie przed podłączeniem galerii przeprowadzono test funkcji serwera w wycofanych transakcjach z danymi QA. 64 odrzucenia na każdy z trzech języków. W każdym z sześciu przejść przeglądarki na tych odpowiedziach wykonano 30 lekcji z pierwszym zdjęciem, 24 błędne wybory, osiem niezdanych i poprawionych egzaminów działów, zwrot pracy z zachowaniem siedmiu wierszy, finał 12/16 i 13/16 oraz odczyt PDF z wynikiem 13/16. Prywatne dowody w `sja20-qa-20261215-v1`. Symulacja ucznia i recenzenta nie potwierdza oceny przez człowieka ani czasu nauki.

Otwarte pozostają fotografie lekcji 21–30, pełne rundy uczeń–nauczyciel–krytyk, 480 minut faktycznej nauki, testy fizycznych urządzeń i komplet 10 środowisk, pięć perspektyw i niezależna kontrola ekspercka, końcowa regresja oraz kontrola zakupu przy uruchomieniu. Sprzedaż zamknięta. Decyzja końcowa należy do asystenta.

Następne konkretne zadanie — Lekcja 21 „Zmiany wymagające ponownej oceny”. Zachować zdjęcie 1, treść i oceniany bank. Przygotować 2–20 z zadaniami i omówieniami PL/NB/EN, sprawdzić kadry i pamięć czytnika, zapisać bez duplikatów i zweryfikować chroniony odczyt.

## 15 grudnia 2026 — SJA, galeria 21

Dodano 19 osobnych fotografii, 10 zadań wyboru i 9 pisemnych z omówieniami w każdym języku. Zachowano pierwszy plik i jego etykiety oraz trzy wersje lekcji. Sprawdzono sceny i 40 kadrów z czytnika. Pochodzenie i materiały zapisano prywatnie w rewizji `sja21-photos-2-20-20261215-v1`, dane testowe w `sja21-qa-20261215-v1`. Zestaw ma SHA-256 `a3e6352a2137d83a127725374d7e80ada8e737f5d2a9a0b049258337cb344dd6`. Test SQL z parametrem lekcji 21 dał 60 zgodnych odczytów PL/NB/EN, 19 nowych rekordów i 0 przy powtórzeniu. Ponownie sprawdzono też lekcję 20. SJA ma 429 różnych źródeł i 429 różnych plików WebP. Skrót postępów pilota bez zmian.

Test czytnika obejmował 120 wyświetleń, 120 odtworzonych wyników wyboru i 60 szkiców wraz z przykładami po przeładowaniu. W próbach z sześcioma procesami Chromium zdarzało się puste pierwsze pole. W 2 z 6 prób diagnostycznych pole otrzymało fokus, ale nie wystąpiło zdarzenie wprowadzania tekstu. Test sprawdza teraz wpisanie odpowiedzi znak po znaku. Zaliczone cztery przebiegi równoległe i powtórki PL/EN 1365 px osobno. Odtwarzanie na urządzeniach pozostaje do kontroli. Dwie dawne animacje w prywatnych rekordach 1 i 2 pozostają wyłączone w czytniku.

Otwarte pozostają wymagania z poprzedniego wpisu, w tym 171 fotografii w lekcjach 22–30, pełne rundy, pomiar nauki, środowiska, weryfikacja ekspercka oraz końcowa regresja. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 22 „Przerwanie pracy, zgłoszenie i rola verneombud”. Zachować zdjęcie 1, treść i oceniany bank. Przygotować fotografie 2–20 z zadaniami i omówieniami PL/NB/EN, sprawdzić kadry i pamięć czytnika, zapisać bez duplikatów i zweryfikować chroniony odczyt.

## 15.12.2026 — SJA, lekcja 22

Zachowano zdjęcie 1 i jego etykiety oraz treść lekcji w trzech językach. Dodano 19 scen bez widocznych twarzy, w tym 10 ćwiczeń wyboru i 9 pisemnych z omówieniami PL/NB/EN. Sprawdzono pliki i 40 kadrów z czytnika. Wersja prywatna `sja22-photos-2-20-20261215-v1`, dowody `sja22-qa-20261215-v1`. Test SQL z parametrem 22 dał 60 zgodnych chronionych odczytów, 19 nowych rekordów i 0 przy powtórzeniu. SHA-256 zestawu `ed41d58689212edceb336f6b4f5aeeb42abc9b035b23f8202c3ce76d294bc07c`. Łącznie 448 różnych źródeł i 448 różnych WebP. Skrót postępów pilota bez zmian.

Chromium Linux, izolowany transport, 390 i 1365 px, PL/NB/EN. W sześciu ukończonych przebiegach po 2 przeładowaniach odtworzono 120 wyników wyboru, 60 szkiców i 60 przykładów. Otwarte ryzyko pierwszego pola pisemnego także przy pojedynczym procesie. W niektórych próbach pole było aktywne bez kursora i nie przyjmowało znaków. W PL oba przejścia ukończono z dodatkowym Tab i Shift+Tab, w NB i EN po kliknięciu. Nie zaliczać niezawodności pierwszego wpisu. Do sprawdzenia także na urządzeniach.

Sprzedaż zamknięta. Brakuje 152 zdjęć w lekcjach 23–30. Otwarte pełne rundy dydaktyczne, czas nauki, urządzenia, niezależny odbiór ekspercki i końcowa regresja.

Następne konkretne zadanie — Lekcja 23 „Niezgodności i zdarzenia potencjalnie wypadkowe”. Zachować zdjęcie 1, treść i oceniany bank. Przygotować fotografie 2–20 z zadaniami i omówieniami PL/NB/EN, sprawdzić kadry i pamięć czytnika, zapisać bez duplikatów i zweryfikować chroniony odczyt.

## 15.12.2026 — SJA, lekcja 23

Dodano 10 zadań wyboru i 9 pisemnych w każdym języku. Wersje czterech ćwiczeń po korekcie zachowano obok pierwotnych. Test SQL sprawdza teraz także wersje i sumy kontrolne wszystkich nowych opisów i ćwiczeń. Próba z błędną sumą ostatniego wpisu wycofała cały zestaw. Pozostało tylko oryginalne zdjęcie 1.

Powtórzono również 6 przejść galerii 22 w Chromium 158 bez dodatkowych klawiszy, z powodzeniem (prywatny zapis `sja22-qa-20261215-v2`). To nie zamyka problemu z pierwszym polem w Chromium 138.

Zachowano pierwsze zdjęcie i wszystkie trzy wersje lekcji. Sprawdzono 19 nowych plików i 40 kadrów czytnika. Prywatne wersje `sja23-photos-2-20-20261215-v1` oraz `sja23-qa-20261215-v1`. Zestaw SHA-256 `acb08effe78363944ac09ecee8aafddb8fe943a187d1bc8579fcee2b8d089371`. Transakcja zapisała 19 rekordów, ponowienie 0. Zgodnych 60 chronionych odczytów. SJA ma 467 różnych źródeł i tyle samo różnych WebP. Skrót postępów pilota bez zmian.

Chromium 158 w Linuksie z izolowanym transportem, 390 i 1365 px, PL/NB/EN. W 6 przejściach galerii 120 wyświetleń, 120 odtworzonych wyników wyboru oraz 60 odtworzonych szkiców z przykładami po 12 przeładowaniach. Nadal otwarte rundy, pomiar nauki, urządzenia, kontrola ekspercka i końcowa regresja. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 24 „Prace równoczesne i koordynacja”. Zachować zdjęcie 1, treść i oceniany bank. Przygotować fotografie 2–20 z zadaniami i omówieniami PL/NB/EN, sprawdzić kadry i pamięć czytnika, zapisać bez duplikatów i zweryfikować chroniony odczyt.

## 15.12.2026 — SJA, lekcja 24

Dodano 10 zadań wyboru oraz 9 pisemnych w każdym języku. Sprawdzono odrzucenie błędnego skrótu ostatniego zadania i wycofanie wcześniejszych wierszy w tej samej transakcji. Regresja zapisu galerii 22 i 23 dała identyczne skróty bez nowych rekordów.

Test czytnika sprawdza pierwszy znak przed resztą odpowiedzi, aktywne pole i widoczność pola po wpisaniu. W Chromium 158 przeszło łącznie 180 prób klawiatury w galeriach 22–24. Prywatne dowody dodatkowych prób w `sja22-keyboard-20261215-v1` i `sja23-keyboard-20261215-v1`. To zmiana testu. Niestabilne wprowadzanie w Chromium 138 nadal wymaga rozstrzygnięcia.

Zachowano pierwsze zdjęcie i wszystkie trzy wersje lekcji. Sprawdzono 19 nowych plików i 40 kadrów czytnika. Prywatne wersje `sja24-photos-2-20-20261215-v1` oraz `sja24-qa-20261215-v1`. Zestaw SHA-256 `373886344bcf9872ffff1d27745ba0b8499aa06415769843357ba613eb348406`. Transakcja zapisała 19 rekordów, ponowienie 0. Zgodnych 60 chronionych odczytów. SJA ma 486 różnych źródeł i tyle samo różnych WebP. Skrót postępów pilota bez zmian.

Chromium 158 w Linuksie z izolowanym transportem, 390 i 1365 px, PL/NB/EN. W 6 przejściach galerii 120 wyświetleń, 120 odtworzonych wyników wyboru oraz 60 odtworzonych szkiców z przykładami po 12 przeładowaniach. Nadal otwarte rundy, pomiar nauki, urządzenia, kontrola ekspercka i końcowa regresja. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 25 „Przekazanie zmiany i kontrola wersji”. Zachować zdjęcie 1, treść i oceniany bank. Przygotować fotografie 2–20 z zadaniami i omówieniami PL/NB/EN, sprawdzić kadry i pamięć czytnika, zapisać bez duplikatów i zweryfikować chroniony odczyt.

## 15.12.2026 — SJA, lekcja 25

W każdym języku dodano 10 zadań wyboru i 10 pisemnych. Pierwsza fotografia miała wyłącznie tytuł i tekst alternatywny. Zachowano oba pola i plik. Dodanie zadania do niej jest zabezpieczone prywatną wersją `sja25-primary-check-20261215-v2` z porównaniem stanu przed i po. Próba z niepełną metryką v1 została odrzucona i nie zmieniła galerii. Sprawdzono 60 prób wpisania pierwszego znaku, odtworzenie odpowiedzi oraz wycofanie całej partii po podaniu nieprawidłowego skrótu ostatniego zadania.

Po galerii 24, przed dodaniem galerii 25, wykonano 9 pełnych przejść PL/NB/EN po 320, 820 i 1920 px w Chromium 158 na Linuksie. Lokalny eksport i odizolowane dane z chronionego odczytu, z pierwszą fotografią każdej lekcji. W każdej próbie przeszło 30 lekcji, 24 błędne odpowiedzi, 8 nieudanych i poprawionych egzaminów działów, zachowanie 7 wierszy po zwrocie pracy do poprawy i finał od 12/16 do 13/16. Tekst 9 plików PDF potwierdza 13/16. SQL po 64 testy negatywne na język z wycofaniem zmian. Prywatny zapis `sja-path-after24-20261215-v1` ma MD5 `3f427cf3af6ed15b0cc37eeaf628edc4`. Wcześniejsze 6 przejść dotyczyło wersji sprzed galerii 20. Obie serie są symulacjami QA, bez pomiaru nauki uczestnika.

Zachowano pierwsze zdjęcie i wszystkie trzy wersje lekcji. Sprawdzono 19 nowych plików i 40 kadrów czytnika. Prywatne wersje `sja25-photos-2-20-20261215-v1` oraz `sja25-qa-20261215-v1`. Zestaw SHA-256 `15b4140981fe6ab4d17344b00d65d20b441b79c7e116949632814d6dedc58117`. Transakcja zapisała 19 rekordów, ponowienie 0. Zgodnych 60 chronionych odczytów. SJA ma 505 różnych źródeł i tyle samo różnych WebP. Skrót postępów pilota bez zmian.

Chromium 158 w Linuksie z izolowanym transportem, 390 i 1365 px, PL/NB/EN. W 6 przejściach galerii 120 wyświetleń, 120 odtworzonych wyników wyboru oraz 60 odtworzonych szkiców z przykładami po 12 przeładowaniach. Nadal otwarte rundy, pomiar nauki, urządzenia, kontrola ekspercka i końcowa regresja. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 26 „Studium przypadku: logistyka magazynu”. Zachować zdjęcie 1, treść i oceniany bank. Przygotować fotografie 2–20 z zadaniami i omówieniami PL/NB/EN, sprawdzić kadry i pamięć czytnika, zapisać bez duplikatów i zweryfikować chroniony odczyt.

## 15.12.2026 — SJA, lekcja 26

Dodano 10 zadań wyboru i 9 pisemnych na język. W zadaniu 1 zastąpiono powtórzenie wzorcowej odpowiedzi omówieniem. Zachowano pytanie, odpowiedzi oraz ich identyfikatory. Metryka zmiany `sja26-primary-feedback-20261215-v1`. Przed zapisem sprawdzono widok na 40 kadrach, 60 prób pierwszego znaku i wycofanie zmian po błędzie ostatniego rekordu. Ponowna próba dla lekcji 25 zwróciła poprzedni skrót i zero dopisanych wierszy. Test odrzucił brak zadania oraz omówienie równe odpowiedzi w danych testowych odczytu.

Nowy test `database/tests/20261215-sja-photo-coverage.sql` sprawdza osobno zdjęcia i ćwiczenia w czytniku. Prawidłowy zestaw syntetyczny przeszedł. Przy identycznych opcjach w co dwudziestym zadaniu wykryto 30 błędów na język. W dotychczasowych galeriach 64 zdjęcia mają opis bez zadania wprost pod zdjęciem (1–3 wszystkie, 4 numery 1–3, 17 numer 1). Zachować istniejące ćwiczenia w treści lekcji. Do kontroli redakcyjnej także powtórzone pytania w PL 7.10 i 13.6, NB 6.14 i 13.14, EN 7.6 i 13.14. Tych braków nie zamyka licznik zdjęć.

Zachowano pierwsze zdjęcie i wszystkie trzy wersje lekcji. Sprawdzono 19 nowych plików i 40 kadrów czytnika. Prywatne wersje `sja26-photos-2-20-20261215-v1` oraz `sja26-qa-20261215-v1`. Zestaw SHA-256 `8034e810f6a7a4f1ae4949ef1eb32957b38211b411e742aea70b6a6985270a51`. Transakcja zapisała 19 rekordów, ponowienie 0. Zgodnych 60 chronionych odczytów. SJA ma 524 różnych źródeł i tyle samo różnych WebP. Skrót postępów pilota bez zmian.

Chromium 158 w Linuksie z izolowanym transportem, 390 i 1365 px, PL/NB/EN. W 6 przejściach galerii 120 wyświetleń, 120 odtworzonych wyników wyboru oraz 60 odtworzonych szkiców z przykładami po 12 przeładowaniach. Nadal otwarte rundy, pomiar nauki, urządzenia, kontrola ekspercka i końcowa regresja. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 27 „Studium: ryzyko organizacyjne i psychospołeczne”. Zachować zdjęcie 1, treść i oceniany bank. Przygotować fotografie 2–20 z zadaniami i omówieniami PL/NB/EN, sprawdzić kadry i pamięć czytnika, zapisać bez duplikatów i zweryfikować chroniony odczyt.

## 15.12.2026 — SJA, punkt wznowienia w trakcie lekcji 27

W czasie kontroli istniało 7 roboczych wersji zdjęć i zadań, tylko w prywatnym archiwum. Przed wznowieniem sprawdzić aktualną liczbę i dostępność materiałów z tej samej partii. Projekt 19 ćwiczeń w PL/NB/EN zachowano jako `sja27-task-drafts-20261215-v1`. Wersje `sja27-brief-20261215-v1` i `sja27-primary-feedback-20261215-v1` zawierają stan wejściowy i propozycję uzupełnienia omówienia. Zapis próbny SQL dla 27 przygotowany. Na tym etapie brak odbioru galerii. Weryfikacja merytoryczna oparta o § 4-3 arbeidsmiljøloven i przepisy o wykonywaniu pracy nie zastępuje niezależnego odbioru. Nie zmieniono ocenianych odpowiedzi.

## 15.12.2026 — SJA, lekcja 27

Dziesięć zadań wyboru i dziewięć pisemnych na język. Przy pierwszej fotografii zachowano pytanie i wzór odpowiedzi, zastępując powtórzenie samodzielnym omówieniem. Wersje robocze porównano z faktycznymi kadrami przed użyciem. Kontrola klawiatury objęła 60 prób. Uszkodzony skrót ostatniego elementu zatrzymał próbę zapisu. Zweryfikowane źródła dla tej lekcji obejmują § 4-3 arbeidsmiljøloven, przepisy o wykonywaniu pracy i wytyczne dotyczące oceny ryzyka. Niezależna ocena merytoryczna pozostaje otwarta.

Zachowano pierwsze zdjęcie i wszystkie trzy wersje lekcji. Sprawdzono 19 nowych plików i 40 kadrów czytnika. Prywatne wersje `sja27-photos-2-20-20261215-v1` oraz `sja27-qa-20261215-v1`. Zestaw SHA-256 `0a8f654b293bf313305c64889df62dca0b5d89777c86e6fbd271b644ea7f8d4e`. Transakcja zapisała 19 rekordów, ponowienie 0. Zgodnych 60 chronionych odczytów. SJA ma 543 różnych źródeł i tyle samo różnych WebP. Skrót postępów pilota bez zmian.

Chromium 158 w Linuksie z izolowanym transportem, 390 i 1365 px, PL/NB/EN. W 6 przejściach galerii 120 wyświetleń, 120 odtworzonych wyników wyboru oraz 60 odtworzonych szkiców z przykładami po 12 przeładowaniach. Nadal otwarte rundy, pomiar nauki, urządzenia, kontrola ekspercka i końcowa regresja. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 28 „Studium: planowane utrzymanie techniczne”. Zachować zdjęcie 1, treść i oceniany bank. Przygotować fotografie 2–20 z zadaniami i omówieniami PL/NB/EN, sprawdzić kadry i pamięć czytnika, zapisać bez duplikatów i zweryfikować chroniony odczyt.

## 15.12.2026 — SJA, lekcja 28

Dodano 10 zadań wyboru i 9 pisemnych o planowaniu utrzymania technicznego. Przy zdjęciu 1 zastąpiono powtórzenie odpowiedzi uzasadnieniem w trzech językach. Bez zmiany klucza. Zaliczone 60 prób pierwszego znaku z klawiatury. Odrzucono próbę ze złym skrótem pozycji 20 i zweryfikowano wycofanie.

W trzech rekordach pilota nie ma dowodu ukończenia ośmiu etapów i finału. Dodano scripts/check-sja-observation.mjs do rozliczania udokumentowanych przedziałów aktywności pojedynczego uczestnika. Test syntetyczny scripts/test-sja-observation.mjs sprawdza m.in. próg 480 minut, przerwy, konflikty, mieszanie osób i wersji. Czas rzeczywistej nauki nadal niepotwierdzony.

Zachowano pierwsze zdjęcie i wszystkie trzy wersje lekcji. Sprawdzono 19 nowych plików i 40 kadrów czytnika. Prywatne wersje `sja28-photos-2-20-20261215-v1` oraz `sja28-qa-20261215-v1`. Zestaw SHA-256 `a43150a6aee42c5b34aa505272e6f7347c613f9cfe6f43acaec8e09031658597`. Transakcja zapisała 19 rekordów, ponowienie 0. Zgodnych 60 chronionych odczytów. SJA ma 562 różnych źródeł i tyle samo różnych WebP. Skrót postępów pilota bez zmian.

Chromium 158 w Linuksie z izolowanym transportem, 390 i 1365 px, PL/NB/EN. W 6 przejściach galerii 120 wyświetleń, 120 odtworzonych wyników wyboru oraz 60 odtworzonych szkiców z przykładami po 12 przeładowaniach. Nadal otwarte rundy, pomiar nauki, urządzenia, kontrola ekspercka i końcowa regresja. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 29 „Kontrola jakości gotowej SJA”. Zachować zdjęcie 1, treść i oceniany bank. Przygotować fotografie 2–20 z zadaniami i omówieniami PL/NB/EN, sprawdzić kadry i pamięć czytnika, zapisać bez duplikatów i zweryfikować chroniony odczyt.

## 15.12.2026 — SJA, lekcja 29

Kontrola jakości gotowej analizy. Dodano 10 zadań wyboru i 9 pisemnych, poprawiono omówienie przy zdjęciu 1 bez zmiany wzorca odpowiedzi. W zadaniu 10 po obejrzeniu pliku skorygowano opis przedmiotów na stole i uzasadnienie we wszystkich trzech językach. Przeszło 60 prób wpisania pierwszego znaku. Wycofanie błędnej paczki sprawdzone.

Dodano test chronionego uzupełniania omówień w starszych galeriach. W próbie wycofanej na materiale lekcji 28 test odrzucił brak uzasadnienia, odtworzył w osobnej próbie 19 brakujących zadań i zwrócił ten sam skrót przy zerze zmian dla kompletu.

Zachowano pierwsze zdjęcie i wszystkie trzy wersje lekcji. Sprawdzono 19 nowych plików i 40 kadrów czytnika. Prywatne wersje `sja29-photos-2-20-20261215-v1` oraz `sja29-qa-20261215-v1`. Zestaw SHA-256 `8b57159a118d01624c01e51f7eece633f43bfac60b8211af016dfd957550cf48`. Transakcja zapisała 19 rekordów, ponowienie 0. Zgodnych 60 chronionych odczytów. SJA ma 581 różnych źródeł i tyle samo różnych WebP. Skrót postępów pilota bez zmian.

Chromium 158 w Linuksie z izolowanym transportem, 390 i 1365 px, PL/NB/EN. W 6 przejściach galerii 120 wyświetleń, 120 odtworzonych wyników wyboru oraz 60 odtworzonych szkiców z przykładami po 12 przeładowaniach. Nadal otwarte rundy, pomiar nauki, urządzenia, kontrola ekspercka i końcowa regresja. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 30 „Egzamin praktyczny – napisz własną SJA”. Zachować zdjęcie 1, treść i oceniany bank. Przygotować fotografie 2–20 z zadaniami i omówieniami PL/NB/EN, sprawdzić kadry i pamięć czytnika, zapisać bez duplikatów i zweryfikować chroniony odczyt.

## 15.12.2026 — SJA, lekcja 30

Zamknięto kompletowanie plików zdjęciowych SJA. Dodano 10 zadań wyboru i 9 pisemnych o samodzielnym uzasadnianiu decyzji, niezależnych od ocenianej pracy. Przy zdjęciu 1 poprawiono uzasadnienie. Po oględzinach dopasowano teksty dotyczące narożnika, dwóch wejść i słupków. Wszystkie 60 prób klawiatury poprawne. Odrzucono błędny skrót ostatniego pliku.

Komplet zdjęć nie stanowi odbioru kursu. W starszych galeriach brakuje zadań przy zdjęciach 1–20 w lekcjach 1–3, 1–3 w lekcji 4 oraz 1 w lekcji 17. Osobno do sprawdzenia omówienia powtarzające odpowiedź oraz zbieżne pytania.

Zachowano pierwsze zdjęcie i wszystkie trzy wersje lekcji. Sprawdzono 19 nowych plików i 40 kadrów czytnika. Prywatne wersje `sja30-photos-2-20-20261215-v1` oraz `sja30-qa-20261215-v1`. Zestaw SHA-256 `827ba62ea79f683c752ec49860167ef1340ef7a66a5e54cd8093de3952fb1062`. Transakcja zapisała 19 rekordów, ponowienie 0. Zgodnych 60 chronionych odczytów. SJA ma 600 różnych źródeł i tyle samo różnych WebP. Skrót postępów pilota bez zmian.

Chromium 158 w Linuksie z izolowanym transportem, 390 i 1365 px, PL/NB/EN. W 6 przejściach galerii 120 wyświetleń, 120 odtworzonych wyników wyboru oraz 60 odtworzonych szkiców z przykładami po 12 przeładowaniach. Nadal otwarte rundy, pomiar nauki, urządzenia, kontrola ekspercka i końcowa regresja. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 1 — powiązać 20 istniejących zdjęć z interaktywnymi zadaniami i uzasadnieniami PL/NB/EN, sprawdzić na dwóch szerokościach i potwierdzić bezpieczny zapis.

## 15.12.2026 — SJA, weryfikacja ćwiczeń galerii 1

Po komplecie 600 plików, przed korektą galerii 1, porównano metadane 600 zdjęć w trzech językach. Wykonano 6 pełnych przejść na szerokościach 390 i 1365 px, PL/NB/EN. Każde obejmowało 30 lekcji i ich zdjęcia główne, poprawy 8 egzaminów, 7 zachowanych wierszy pracy, finał 12/16 i ponowienie 13/16. Potwierdzono 6 jednostronicowych PDF z 30 lekcjami i 8 etapami. Próby serwerowe po 64 przypadki na język w transakcji wycofanej. Dowód `sja-path-after30-20261215-v1`.

Do lekcji 1 dodano 10 ćwiczeń pisemnych i 10 z wyborem w PL/NB/EN. Sprawdzono 20 plików, 40 kadrów i 60 chronionych odczytów. Zachowano zdjęcia, istniejące odpowiedzi oraz wersje lekcji. Zapisano 20 zmian metadanych, ponowienie 0. Odrzucono błędne źródło pozycji 20. Prywatna wersja `sja-gallery-review-1-20261215-v1`, dowód `sja-gallery-review-1-20261215-v1-qa`, zestaw SHA-256 `e572cfab94119c6c679020fd7492169312a8763270d1ee0b0858e3ba07b90725`.

Chromium na Linuksie, transport izolowany, 390 i 1365 px, PL/NB/EN. W 120 próbach wyświetlenia i po 12 przeładowaniach odtworzono 60 szkiców wraz z przykładami oraz 120 wyników wyboru. To nie jest badanie czasu nauki ani odbiór urządzeń. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 2 — dodać i sprawdzić zadania do 20 istniejących zdjęć w PL/NB/EN.

## 15.12.2026 — SJA, weryfikacja ćwiczeń galerii 2

Zadania w trzech językach rozdzielają obserwację, zdarzenie i skutek oraz pytają o narażenie. Dodano 10 pisemnych i 10 z wyborem. Sprawdzono 20 plików, 40 kadrów i 60 chronionych odczytów. Zachowano zdjęcia, istniejące odpowiedzi oraz wersje lekcji. Zapisano 20 zmian metadanych, ponowienie 0. Odrzucono błędne źródło pozycji 20. Prywatna wersja `sja-gallery-review-2-20261215-v1`, dowód `sja-gallery-review-2-20261215-v1-qa`, zestaw SHA-256 `803256958ade354aff4700c15b32850dd340b796eb6cc87dffa0d7dc702fa78f`.

Chromium na Linuksie, transport izolowany, 390 i 1365 px, PL/NB/EN. W 120 próbach wyświetlenia i po 12 przeładowaniach odtworzono 60 szkiców wraz z przykładami oraz 120 wyników wyboru. To nie jest badanie czasu nauki ani odbiór urządzeń. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 3 — dodać i sprawdzić zadania do 20 istniejących zdjęć w PL/NB/EN.

## 15.12.2026 — SJA, weryfikacja ćwiczeń galerii 3

Dodano 10 zadań wyboru i 10 pisemnych o zakresie oceny firmowej, obiektowej i zadaniowej. Osobno sprawdzono tło zdjęcia 11. Sprawdzono 20 plików, 40 kadrów i 60 chronionych odczytów. Zachowano zdjęcia, istniejące odpowiedzi oraz wersje lekcji. Zapisano 20 zmian metadanych, ponowienie 0. Odrzucono błędne źródło pozycji 20. Prywatna wersja `sja-gallery-review-3-20261215-v1`, dowód `sja-gallery-review-3-20261215-v1-qa`, zestaw SHA-256 `f155712072ee59f8c30ca4b5b98fbc58c79c330c1914cdad4b65132647965ae8`.

Chromium na Linuksie, transport izolowany, 390 i 1365 px, PL/NB/EN. W 120 próbach wyświetlenia i po 12 przeładowaniach odtworzono 60 szkiców wraz z przykładami oraz 120 wyników wyboru. To nie jest badanie czasu nauki ani odbiór urządzeń. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 4 — uzupełnić zadania przy zdjęciach 1–3 w PL/NB/EN i przetestować galerię.

## 15.12.2026 — SJA, weryfikacja ćwiczeń galerii 4

Dodano dwa zadania pisemne i jedno z wyborem. Zachowano zadania 4–20. Sprawdzono 20 plików, 40 kadrów i 60 chronionych odczytów. Zachowano zdjęcia, istniejące odpowiedzi oraz wersje lekcji. Zapisano 3 zmian metadanych, ponowienie 0. Odrzucono błędne źródło pozycji 20. Prywatna wersja `sja-gallery-review-4-20261215-v1`, dowód `sja-gallery-review-4-20261215-v1-qa`, zestaw SHA-256 `3b5925cca1d60cccec6ea92b58a368be711b42b0f4f301664e2dadc4a914cba9`.

Chromium na Linuksie, transport izolowany, 390 i 1365 px, PL/NB/EN. W 120 próbach wyświetlenia i po 12 przeładowaniach odtworzono 60 szkiców wraz z przykładami oraz 120 wyników wyboru. To nie jest badanie czasu nauki ani odbiór urządzeń. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 17 — uzupełnić ostatni brak ćwiczenia przy zdjęciu 1 w PL/NB/EN i sprawdzić galerię.

## 15.12.2026 — SJA, weryfikacja ćwiczeń galerii 17

Uzupełniono ostatnie brakujące zadanie przy zdjęciu. Teraz przy każdym z 600 zdjęć jest pytanie i odpowiedź lub wybór w trzech językach. Jakość uzasadnień i powtórzone pytania wymagają dalszej pracy. Sprawdzono 20 plików, 40 kadrów i 60 chronionych odczytów. Zachowano zdjęcia, istniejące odpowiedzi oraz wersje lekcji. Zapisano 1 zmian metadanych, ponowienie 0. Odrzucono błędne źródło pozycji 20. Prywatna wersja `sja-gallery-review-17-20261215-v1`, dowód `sja-gallery-review-17-20261215-v1-qa`, zestaw SHA-256 `80d2efc79107e1ec1dbba3398656b3272f6b649e55405c6eda9eb9b72e486841`.

Chromium na Linuksie, transport izolowany, 390 i 1365 px, PL/NB/EN. W 120 próbach wyświetlenia i po 12 przeładowaniach odtworzono 60 szkiców wraz z przykładami oraz 120 wyników wyboru. To nie jest badanie czasu nauki ani odbiór urządzeń. Sprzedaż zamknięta.

Następne konkretne zadanie — Zastąpić 19 omówień powtarzających odpowiedź przy zdjęciu 1 w lekcjach 5–16 i 18–24 oraz rozróżnić pytania w lekcji 13. Sprawdzić PL/NB/EN i pamięć odpowiedzi.

## 15.12.2026 — SJA, omówienia i pytania galerii

W lekcjach 5–16 i 18–24 zmieniono 19 omówień w każdym języku. W lekcji 13 doprecyzowano pytanie przy zdjęciu 6 po polsku i 14 po norwesku i angielsku. Bez zmiany kluczy. 21 zmienionych rekordów. Wersje prywatne `sja-gallery-review-{nr}-20261215-v1` i dowody `-qa`. Próby przed zapisem i odczyty po nim dały zgodne skróty, 19 ponowień bez zmian. 1140 chronionych odczytów obrazów i etykiet. Kontrola `database/tests/20261215-sja-photo-coverage.sql` obejmuje 600 pozycji × 3 języki. Zero braków, identycznych pytań w obrębie języka i dosłownych kopii odpowiedzi w uzasadnieniu. Audyt struktury nie ocenia równoważności znaczeń.

Przejrzano 21 źródeł i 42 kadry. Chromium 158 Linux, izolowany czytnik, 390 i 1365 px w PL/NB/EN. 126 wyświetleń, 228 przeładowań, odtworzono 114 szkiców i przykładów oraz 24 wyników wyboru. Skrót postępów pilota bez zmian. W pozycji 13.14 pozostała nielogiczna fraza w jednej z opcji. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 13, zdjęcie 14 — skorygować błędne sformułowanie o widoczności zapachu w trzech językach i sprawdzić powrót do wyboru.

## 15.12.2026 — SJA, korekta 13.14 i odtwarzanie starszych odpowiedzi

Poprawiono błędny wariant wyboru PL/NB/EN bez zmiany klucza, 1 zapis, 0 przy ponowieniu. Kontrola wszystkich 1800 zadań fotograficznych ponownie bez braków i identycznych pytań w obrębie języka. Kod `e2382bfea6e1fed09a26ee39c7385818f6ee60a6` obsługuje starsze szkice po rozwinięciu omówienia i konkretne zgodne wersje opcji w obrębie konta, języka, lekcji i zdjęcia. Dla wyborów wymagane Web Crypto. Kod wysłany na main, publikacja web wymaga osobnego potwierdzenia wyniku GitHub Actions. Test `8c8d033cde11cf2c7c438e6e1be032c17ca1c0a9`. Zapis na wersji przed zmianą i odczyt po zmianie na zdjęciach 1, 6 i 14 w PL/NB/EN, 390 i 1365 px. Dowód `sja-gallery-review-13-20261215-v2-qa`. Zaliczone również 10 testów Node, 84 przypadki pamięci, przejście końca działu 8 w obu szerokościach, 48 ścieżek powtórkowych działów i 6 próbnych finałów.

Czwarta seria, dowód `sja-path-after-13-v2-20261215`. Chromium 158 Linux i izolowane odpowiedzi API z wcześniejszej transakcji QA. Sześć pełnych przejść po 30 lekcji, 8 nieudanych i poprawionych egzaminów działu, korekta 7 wierszy i finał z powtórką. Pobrano 6 jednostronicowych PDF i obejrzano ekrany wyniku. To nie jest test fizycznego urządzenia, realnej płatności ani pomiar dydaktyczny. Stan pilota bez zmian. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 1 — przeprowadzić i zapisać pięć modelowych rund uczeń–nauczyciel–krytyk na zadaniach otwartych, sprawdzić informację zwrotną po błędzie.

## 15.12.2026 — SJA, pięć prób modelowych lekcji 1 i naprawa instrukcji

W polskiej lekcji 1 przeprowadzono pięć rund w rolach ucznia, nauczyciela i krytyka. Wersja `sja-roles-pl-1-da0487fbe393`, 15 przejść. Odpowiedzi otwarte formułowane bez podglądania klucza w trakcie próby, w rundzie 3 celowo błędny wybór. Jeden model w trzech rolach. To nie jest niezależny odbiór ani pomiar z udziałem uczestnika.

W rundzie 3 podpowiedź nie wyjaśniała błędnego założenia, w rundzie 4 polecenie wymagało wyłączonej animacji. Poprawiono wskazówkę i zastąpiono niewykonalne polecenie pracą na zdjęciu 8. Omówienie sprawdzone z rzeczywistym kadrem. Wersja prywatna `sja-intro-20261215-v3`, 3 wersje językowe, ponowienie 0. Zero odwołań do animacji wykrytych w 90 materiałach. Ponowiono dotknięte próby. Sześć kontroli czytnika PL/NB/EN przy 390 i 1365 px potwierdziło wyświetlenie poprawionej instrukcji i wskazówki po błędzie oraz przejście do lekcji 2 po poprawie. Regresja serwera z wycofaniem transakcji obejmuje 38 pozycji, finał, 64 odrzucenia na język i dwa odczyty poprawionych kroków. Test struktury 10/10. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 2 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 2

Sprawdzono wykonalność ćwiczenia na trzech wskazanych typach miejsc. W ponownej próbie rozdzielono obserwacje i hipotezy oraz sprawdzono, czy zmiana organizacji usuwa przyczynę kontaktu. Prywatny zapis `sja-roles-pl-2-3184de41fbe2`, kontrola MD5 `7f5ec81ce3846efdedd8d194d1a51fa8`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 3 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 3

Zakres ćwiczenia porównano z kadrami 3, 5, 15 i 16. Przetestowano różnicę między zadaniem, obiektem i całą firmą. W próbie zmiany wykorzystano zdjęcia 8 i 9. Prywatny zapis `sja-roles-pl-3-05f5679b94a4`, kontrola MD5 `ca727e1256793cea7979e6e8a8a5f23a`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 4 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 4

Na zdjęciach sprawdzono granice pracy, odpowiedzialność przy odbiorze i zmianę warunków w razie opóźnienia. Prywatny zapis `sja-roles-pl-4-6ee0ecdc626a`, kontrola MD5 `0f4715813abc981ee80156e9ca04b8d5`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 5 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 5

Sprawdzono odprawę, zmianę wejścia i protokół blokady, wykorzystując zdjęcie 1. Rozdzielono sprawdzenie rozumienia od sprawdzenia warunków na miejscu. Prywatny zapis `sja-roles-pl-5-828e6bae0664`, kontrola MD5 `888305b33265c583726753747cdc4d7c`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 6 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 6

Na zdjęciu 1 oddzielono obserwację od hipotezy. Wykonano tabelę czterech ról, zmianę pory, celowy błąd z niepotwierdzoną wartością i zadanie domowe z pięcioma wierszami. Prywatny zapis `sja-roles-pl-6-2d8862403f33`, kontrola MD5 `185769806812e923fd64187f4fcd266e`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 7 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 7

Sprawdzono osiem faz i dziesięć zdarzeń. Po błędzie dodano pytanie o rzeczywisty stan zabezpieczenia, zachowując dotychczasowe wskazówki. Ponowna próba odróżnia zamówienie od wdrożenia. Wersja podpowiedzi PL/NB/EN `sja-feedback-7-20261215-v1`, 3 zmiany i 0 przy ponowieniu. Transakcyjny test ścieżki po 64 odrzucenia na język, sprawdzono wskazówkę w danych czytnika i przejście przez finał. Prywatny zapis `sja-roles-pl-7-d0abe8e80a32`, kontrola MD5 `eb0e36c57f06d8e58e4763704078cd5a`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 8 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 8

Rozpisano sześć bloków zmiany i tygodniową mapę narażenia. Sprawdzono sumy, zmianę materiału i czasu. Modelowe 480 minut w ćwiczeniu nie jest pomiarem nauki uczestnika. Prywatny zapis `sja-roles-pl-8-bdfc97a20997`, kontrola MD5 `6caf76b4aa6996057d853f96935c9476`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 9 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 9

Porównano dwa półgodzinne okna z dwoma wariantami obsady i trzy przypadki warsztatowe. Rozdzielono dane obserwacyjne od założeń i warunkowej oceny. Prywatny zapis `sja-roles-pl-9-ac4542fdf246`, kontrola MD5 `b5243a90dfeb3ca1d8253800d68a7cf2`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 10 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 10

Przeanalizowano trzy zdarzenia po dwa następstwa i ćwiczeniową skalę czterech poziomów. Sprawdzono kryterium rozróżnienia poważnego urazu i trwałej utraty funkcji. Prywatny zapis `sja-roles-pl-10-70803ba8655c`, kontrola MD5 `03a417fe8b591747d8643ffe0ca91f8f`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 11 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 11

W pierwotnym poleceniu znajdowały się wyniki. Tę próbę odrzucono. Rozwiązanie przeniesiono do rozwijanego omówienia w PL/NB/EN i dodano porównanie dwóch przypadków. Zapis `sja-matrix-20261215-v2`, ponowienie 0. Próbę samodzielną wykonano z innymi danymi. W teście początkowo błędnie oczekiwano po lekcji 11 lekcji 12. Po poprawie oczekiwania na egzamin działu 4 sześć przebiegów czytnika potwierdziło ukrycie, rozwinięcie, zachowanie szkicu i przejście do egzaminu. Regresja z wycofaniem transakcji przeszła 64 kontrole na język i finał. [Wdrożenie poprawki czytnika oraz kontrola live](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49445006841) zakończyły się sukcesem dla `e2382bf`. Bez otwarcia oferty. Prywatny zapis `sja-roles-pl-11-8e03e20a2aba`, kontrola MD5 `4f61baf9c38c3d64a82f3a767dc75789`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 12 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 12

Wykonano porównanie czterech środków i rejestr zmian w strefie pakowania. Po zmianie wejścia sprawdzono, czy rozwiązanie nie przenosi konfliktu w inne miejsce. Prywatny zapis `sja-roles-pl-12-cb82ad008c67`, kontrola MD5 `59d606d2f3875660098709584c7cd52f`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 13 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 13

Po zamierzonej pomyłce sprawdzono dwie funkcje zależne od jednej osoby. Dodano ćwiczenie na papierze do informacji po błędzie. W próbie zmiany uwzględniono zdjęcie 6. Wersja podpowiedzi PL/NB/EN `sja-feedback-13-20261215-v1`, 3 zmiany i 0 przy ponowieniu. Transakcyjny test ścieżki po 64 odrzucenia na język, sprawdzono wskazówkę w danych czytnika i przejście przez finał. Prywatny zapis `sja-roles-pl-13-9bb8cbb48a94`, kontrola MD5 `d4c321daf59d5ef3594c3133701e0daf`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 14 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 14

Sprawdzono kolejność kontroli, zależny termin startu i rozróżnienie wysłania dokumentu od sprawdzenia wyniku. Prywatny zapis `sja-roles-pl-14-3c400c69bded`, kontrola MD5 `6645c621d801c1a62f3750c70dd6f3af`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 15 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 15

Oceniono skuteczność wygrodzenia na całej trasie oraz dobór metod do trzech różnych kontroli. Prywatny zapis `sja-roles-pl-15-93ab2a52f95d`, kontrola MD5 `f4e1e3911459162cf5033e5765a227eb`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 16 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 16

Rozdzielono stan bieżący, prognozę i wynik kontroli w trzech przykładach. Sprawdzono niepewność po zmianie. Prywatny zapis `sja-roles-pl-16-7f62bbd3f69a`, kontrola MD5 `88980dc2ba4f3f75bb2a56c274d88a3d`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 17 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 17

Zweryfikowano sześć warunków, zmianę dostępu i wygaśnięcie zgody w trakcie planowanej pracy. Prywatny zapis `sja-roles-pl-17-c950f852386f`, kontrola MD5 `35ef6b6fed12e0f10704dce398c93a0f`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 18 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 18

Sprawdzono odprawę wielojęzyczną, niejednoznaczną odpowiedź i dołączenie nowego uczestnika. Prywatny zapis `sja-roles-pl-18-6390aa113a61`, kontrola MD5 `570f30b36c2721ddfadfbdc15d196beb`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 19 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 19

Zbadano utratę jednej osoby z obsady, rozdzielenie funkcji przy alarmie oraz odrębność trzech miejsc. Próba wyłącznie na papierze. Prywatny zapis `sja-roles-pl-19-8d982107eb8b`, kontrola MD5 `0b82996d6c951bf6fa493ee419f7a259`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 20 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 20

Porównano cztery dokumenty oraz skutki oddzielnych rozbieżności miejsca, urządzenia i czasu. Prywatny zapis `sja-roles-pl-20-0d9253d754bf`, kontrola MD5 `86c52e76b50b586dde722ad84caeeca0`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 21 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 21

Przetestowano zmianę grupy narażonej i cztery kolejne wersje rejestru. Prywatny zapis `sja-roles-pl-21-f2d49b321dcd`, kontrola MD5 `3d08f633790c01dbc8184073eeef3d7d`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 22 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 22

Porównano role, przesłanki i adresatów zgłoszenia z aktualnym tekstem §§ 2-3 i 6-3 Arbeidsmiljøloven. Przegląd redakcyjny bez opinii eksperta. Prywatny zapis `sja-roles-pl-22-b5f90709d280`, kontrola MD5 `2ae57ae9e5f7144ddbda2560c4af6aff`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 23 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 23

Rozdzielono obserwacje z kadru i hipotezy o przebiegu zdarzenia. Sprawdzono reakcję przy nawrocie. Prywatny zapis `sja-roles-pl-23-f24033e05694`, kontrola MD5 `723cd520e402c8656c377616c0b207b8`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 24 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 24

Sprawdzono oś czasu w zapisie tekstowym, sześć par ekip i opóźnienie. Do doprecyzowania możliwość wpisania przedziałów zamiast rysunku. Prywatny zapis `sja-roles-pl-24-750f1b179d6b`, kontrola MD5 `c71f5eb355c041f142e1d96527b022d7`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 25 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 25

Sprawdzono utratę dostępu do aktualnej wersji i odtworzenie trasy przez następną zmianę. Prywatny zapis `sja-roles-pl-25-8defc2d5f78a`, kontrola MD5 `5c5cb7e3c4ea3933dc05fa33153be9dc`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 26 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 26

Sprawdzono dwa punkty wstrzymania, opóźnienie dostawy, sześć ocen i opis przestrzenny w formularzu tekstowym. Prywatny zapis `sja-roles-pl-26-99383c3efa42`, kontrola MD5 `07b12e65a646bf4befd75e881a211eff`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 27 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 27

Sprawdzono możliwość przenoszenia obciążenia pomiędzy zespołami i dobór anonimowych wskaźników. Prywatny zapis `sja-roles-pl-27-c79d702f1182`, kontrola MD5 `b28e4dc37fa3efc196987e5d1942f0f2`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 28 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 28

Sprawdzono planowanie bez ingerencji, potwierdzenie tożsamości urządzenia i odrębność przekazania od dopuszczenia. Prywatny zapis `sja-roles-pl-28-747f4ed4ca46`, kontrola MD5 `3254f22509ce639ba02b2f160ff33873`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 29 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 29

Przeprowadzono powtórną ocenę pracy z lekcji 26 według ośmiu kryteriów i zakwestionowano dowód z innej strefy. Prywatny zapis `sja-roles-pl-29-b6051acccf37`, kontrola MD5 `01a848d5bcb5771908f31189e4dafa1c`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 30 — wykonać pięć modelowych rund uczeń–nauczyciel–krytyk, sprawdzić zadania z właściwymi zdjęciami i poprawić wykryte braki.

## 15.12.2026 — SJA, pięć rund modelowych lekcji 30

Na przydzielonym przypadku odróżniono kadr poglądowy od faktów, sprawdzono pięć wierszy, trzy korekty i zależne decyzje. Łącznie 150 prób modelowych PL dla 30 lekcji przed kolejnymi poprawkami. Kontrola kolejności opcji dla 100 syntetycznych identyfikatorów wykazała rozkład 796/784/820. Przy wyborze wyłącznie najdłuższego tekstu jednoznacznie poprawne było 21 z 24 odpowiedzi PL, 19 NB i 20 EN. Prywatny zapis `sja-roles-pl-30-b0f2ebad54f3`, kontrola MD5 `56b0cf0ed5962f0aa2533a010a1f75c8`. Zapisano pięć kolejnych prób w języku polskim, po trzy role, w tym zamierzony błąd i ponowną próbę. Ten sam model, bez udziału człowieka. Ocena treści otwartych nie wynika z przyjęcia formularza. Pozostałe języki i odbiór niezależny otwarte. Sprzedaż zamknięta.

Następne konkretne zadanie — Usunąć wskazówki wynikające z długości odpowiedzi i doprecyzować zapis szkiców w polach tekstowych SJA w PL/NB/EN. Sprawdzić zachowanie odpowiedzi i ponowić próby po zmianie.

## 15.12.2026 — SJA, warianty odpowiedzi, polecenia tekstowe i dostępność

Zapisano prywatnie `sja-choices-text-20261215-v1` w 72 wersjach językowych lekcji. Odczyt 72/72, ponowienie 0 zmian. W każdej wersji językowej 8 poprawnych odpowiedzi najkrótszych, 8 pośrednich i 8 najdłuższych. Bez zmian pytań, kluczy i indeksów. W siedmiu lekcjach dopuszczono tekstowy zapis tabel, harmonogramu i szkiców. Próby 216 odtworzeń szkicu i 216 odpowiedzi w danych syntetycznych. Test wykrył brak stanu przycisku dla technologii asystujących. Poprawiono i zweryfikowano 144 odtworzenia wyboru oraz 348 wyświetleń poleceń. Po 30 lekcji, 8 działów, finał i jednostronicowy PDF na 320 i 1365 px w PL/NB/EN, Chromium Linux, z odpowiedziami funkcji w transakcji wycofanej. 21 testów Node. Dowód `sja-choices-retest-20261215-v1` MD5 `cdf7a6e51994a33ee6bd4d8e91d61aa5`. [Wdrożenie czytnika](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49449244949) w toku. Osobno wykryto wskazówkę długości w 33/33 pytaniach działów i przewagę długich odpowiedzi w próbce finału. Sprzedaż zamknięta.

Następne konkretne zadanie — Zrównoważyć długości opcji w 33 pytaniach ośmiu egzaminów działów PL/NB/EN z zachowaniem zapisanych identyfikatorów i sprawdzić ponownie ścieżkę.

## 15.12.2026 — SJA, osiem egzaminów działów

Zmiana wyłącznie etykiet odpowiedzi do 33 pytań w trzech językach. Zachowane wszystkie 198 identyfikatorów i kolejność w obrębie danego pytania. Wybór dłuższego wariantu to teraz 16/33 zamiast 33/33 na język. Niezmienione treningi biblioteki. Zapis 90/90 wersji materiału, ponowienie 0 zmian. Test zgodności w `database/tests/20261215-sja-stage-labels.sql`. Ponowne 6 przejść w Chromium na symulowanych 390 i 1365 px, PL/NB/EN, z odmową przejścia po błędach każdego działu, korektą i wynikiem w PDF. Dane syntetyczne, SQL wycofany. Prywatny dowód `sja-stage-labels-retest-20261215-v1`, MD5 `adf70bce5138696e25fc2dbe1a5b0f65`. Dla finału sprawdzono pełny bank i wykryto zależność od długości oraz powtarzalny identyfikator. Wersja robocza, bez sprzedaży.

Następne konkretne zadanie — Zrewidować 24 pytania finału SJA w PL/NB/EN dla nowych losowań, usunąć wskazówki długości i stałego identyfikatora, zachować wcześniejsze próby i ponownie sprawdzić ocenianie.

## 15.12.2026 — SJA, wersja 2 egzaminu końcowego

Prywatnie zapisano i odczytano nową wersję dla przyszłych losowań. Poprzednia pozostaje w archiwum. Ponowienie 0 zmian. W każdym z ośmiu działów i w każdym języku odpowiedź poprawna występuje raz jako najkrótsza, raz średnia i raz najdłuższa. Każda opcja ma odrębny identyfikator zgodny między językami. Sprawdzono 24 pytania i 72 wersje językowe, test `database/tests/20261215-sja-answer-cues.sql`. W trzech transakcjach próbnych zmiana banku po rozpoczęciu egzaminu zachowała pierwszy zestaw, wynik 12/16 niezaliczony, nowe podejście 13/16 zaliczone. Dodatkowo 6 przejść w Chromium na 320 i 1365 px PL/NB/EN po zmianie banku. Kontrola struktury 10/10, w tym 20 losowań. Dowód `sja-final-retest-20261215-v2`, MD5 `bd62f413e66069bdea5f062cf85d409f`. Skrót postępów bez zmian. Wdrożenie web zakończone, trwa kontrola live. Brak odbioru do sprzedaży.

Następne konkretne zadanie — Przetestować w PL/NB/EN odzyskanie odpowiedzi i wybór z klawiatury po przerwanym wysłaniu zadania przy opóźnionym połączeniu na małym ekranie.

## 15.12.2026 — SJA, komunikaty przy wysyłaniu i odzyskanie pracy

W próbach z przerwanym żądaniem komunikat był poza widokiem, w PL na szerokości 320 px ponad 6 tys. pikseli nad ekranem. Błąd widać teraz przy przycisku wysłania. Dziewięć prób po 450 ms opóźnienia w izolowanym transporcie PL/NB/EN, 320, 390 i 1365 px. Tab, spacja, Enter, przerwanie przed przyjęciem, odtworzenie pól i wyboru po przeładowaniu, jedna skuteczna próba. Dodatkowo 6 pełnych przejść 30 lekcji, 8 działów i finału z PDF w Chromium Linux 320 i 1365 px oraz widoczność komunikatów po 144 błędnych wyborach. Dane syntetyczne, odpowiedzi funkcji z transakcji wycofanej. Dowód `sja-recovery-inline-20261215-v1` MD5 `330ae5169703ec6465fd34760d349a1b`. Poprzednia kontrola live zakończona powodzeniem. [Publikacja poprawki](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49451084793) w toku. Bez potwierdzenia testów fizycznych ani odbioru ekspertów. Sprzedaż zamknięta.

Następne konkretne zadanie — Sprawdzić odzyskanie aktualnego kroku po utracie potwierdzenia już przyjętej odpowiedzi bez ponownego zapisu, w lekcji, na granicy działu i w finale PL/NB/EN.

## 15.12.2026 — SJA, utracone potwierdzenie, blokada zamówień

W 6 pełnych przejściach po 13 przerw po symulowanym przyjęciu pracy. Odświeżenie odzyskało stan bez ponownego wysłania w lekcji, 8 działach, przy obu oddaniach pracy końcowej i obu wynikach finału. 78/78, Chromium Linux, 320 i 1365 px, PL/NB/EN. Sprawdzono usunięcie nieaktualnego szkicu. Test `database/tests/20261215-sja-closed-order.sql` w transakcji wycofanej potwierdził brak widocznej oferty, 6 odmów zamówień PL/NB/EN i brak zamówienia lub dostępu dla konta próbnego. Bez płatności i bez otwierania sprzedaży. To nie jest test zakupu po wydaniu. Dowód `sja-recovery-reply-20261215-v1` MD5 `fb46770cd946dc3abe31bf37f384b3d4`. Przy kontroli języków wykryto podpowiedzi przez schemat tak/nie w pytaniach lekcji.

Następne konkretne zadanie — Zastąpić podpowiedzi wynikające z początków opcji tak/nie w 11 pytaniach lekcji SJA wariantami opisowymi PL/NB/EN. Zachować indeksy oraz równowagę długości i sprawdzić ponownie zapisy.

## 15.12.2026 — SJA, warianty opisowe w lekcjach

Poprawiono 11 pytań w PL/NB/EN. Prywatna wersja `sja-descriptive-20261215-v2`, 33 zapisy, ponowienie 0 zmian. Sprawdzono indeksy i zachowanie 216 szkiców oraz 216 odpowiedzi syntetycznych, pozycje opcji dla 100 próbnych identyfikatorów, 8/8/8 dla długości odpowiedzi na język. Test podpowiedzi wykrywa poprzednią wersję, po zmianie 4/4. Sześć pełnych przejść z utratą potwierdzeń oraz dziewięć prób przerwanej wysyłki na pierwszej lekcji, SQL 64 przypadki na język, 16 testów Node. Prywatny dowód `sja-descriptive-test-20261215-v2`, MD5 `774436a21a8121219bf9c5289f0734f1`. Odbiór rzeczywisty pozostaje otwarty.

Następne konkretne zadanie — Doprecyzować zadania lekcji 2 i 3 PL/NB/EN przy zdjęciach, podać sześć konkretnych okoliczności do przypisania i porównać widok zadania z biblioteką.

## 15.12.2026 — SJA, zadania w lekcjach 2 i 3, porównanie z biblioteką

Porównano osiem zdjęć oraz polecenia. Lekcja 2 rozróżnia obserwację, zdarzenie i skutek na wskazanych zdjęciach. W lekcji 3 podano wszystkie sześć sytuacji do klasyfikacji. Prywatna wersja `sja-photo-assignments-02-03-20261215-v1`, 6/6 odczytów, powtórzenie 0 zmian. Po jednej dodatkowej korekcie modelowej PL w obu lekcjach. Dowody `sja-23-photo-retest-20261215-v1`, MD5 `4151554d89c99bb94065576af621c5e9` i `447c0fa0c0658fc9398875546745ff89`. Test SJA_PATH_LIBRARY sprawdził 360 wyświetleń ćwiczeń i prac domowych bez wyjścia tekstu poza ekran oraz wstecz i dalej na przejściu 2–3. Sześć pełnych przejść z PDF, szerokości 320 i 1365, Chromium Linux w PL/NB/EN. 21 testów Node. Na stronie produkcyjnej rozwinięto osiem etapów, w każdej wersji zweryfikowano kolejność adresów 1–30, cenę brutto 392 NOK i zamknięte zapisy. Sprawdzenie publicznego programu, bez zakupu. Wdrożenie czytnika zakończone, w toku sprawdzanie zasobów live. Skrót postępów bez zmian.

Następne konkretne zadanie — Powiązać zapis pomiaru nauki SJA z wersją czytnika, treści, banku pytań i zdjęć. Sprawdzić odrzucenie pomiaru z innej wersji bez użycia danych uczestników.

## 15.12.2026 — SJA, kontrola wersji pomiaru i potwierdzone wdrożenie czytnika

[Wdrożenie czytnika i weryfikacja live](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49451084793) zakończone powodzeniem. Wersja web `b1134125fd93bc1f347731ecd94e5ff9003bb794`. Weryfikacja `database/tests/20261215-sja-observation-build.sql` obejmuje 90 materiałów, 600 odrębnych plików WebP, opisy i zadania, bank i sprawdziany. Dwa zgodne odczyty, pięć odrzuconych rozbieżności w próbach syntetycznych. Do pomiaru użyć `scripts/check-sja-observation.mjs --build` oraz `--verify` ze wskazanym wdrożeniem i aktualnym skrótem treści. Brak danych z rzeczywistej obserwacji. Prywatna kontrola `sja-observation-check-20261215-v1`, MD5 `74673fa3410aa3a8ef7d84bf995994c6`. Stan na 15.12.2026 — 90 wersji roboczych i 0 z potwierdzoną akceptacją ekspercką. Nie ukończono odbioru dokumentu końcowego ani zakupów po wydaniu. Sprzedaż zamknięta. Nie jest wymagana dodatkowa zgoda Adriana.

Następne konkretne zadanie — Powtórzyć dla lekcji 1 SJA pięć rund uczeń–nauczyciel–krytyk w PL/NB/EN na zmienionych wariantach odpowiedzi, z dowodem powiązanym z aktualną wersją materiału.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 1

Sprawdzono 20 zdjęć i pięć prób w każdym języku. Rozwinięto przykład komunikacji i wyjaśnienie po wyborze. Sprawdzono obie błędne opcje oraz poprawną w PL/NB/EN w transakcjach wycofanych. Dowód dotyczy zmienionego scenariusza i pierwotnych zadań. Klucze i numery odpowiedzi bez zmian. Powtórzenie 0 zapisów. 6 przejść 30 lekcji, 8 działów i finału z PDF w Chromium Linux przy 320 i 1365 px na izolowanych danych, 64 przypadki negatywne na język. Nowy test `database/tests/20261215-sja-role-retest.sql` sprawdza zgodność materiału oraz 20 zdjęć i zadań z wersją prób. Po korekcie wymagany nowy skrót do pomiaru nauki. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — abf152bc73baac7a5d7fc046dafcf1ec, 78df8c901eeb4640b6acb77f5dbafc05, bb1fc607c54e5f67bd65e9605a247e42. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 2 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 2

Sprawdzono 20 plików i wykonano po pięć prób w trzech językach. Poprawiono rozumowanie o zakresie ochrony, polu widzenia i drożności trasy po dostawie. W powtórce pracy domowej rozdzielono trzy źródła, zdarzenia, szkody i działania. Bez zmiany kluczy. Ponowny zapis 0 zmian. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — a9a26b6d8172cc4bf3628e0e1ec2fee8, f5646fbb88841d671f5baa33a2f02ca7, 68be5bec501c825fe86a9ab50e9b5256. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 3 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 3

Obejrzano 20 zdjęć. W 15 próbach rozdzielono odczyt planu i kontrolę na miejscu. Po błędnym odroczeniu reakcji ponowiono ocenę przy zmienionym dojściu. Sprawdzono kompletność pracy na trzech poziomach organizacji. Powtórzenie nie dodało wersji. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 7a9aa144c19cac7b28d87aaf533372fe, 986bd83cd0fcfea408458e3db83ef0e6, 69de8524de7df89d3744792ecd7fbaf4. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 4 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 4

Przejrzano 20 zdjęć i wykonano 15 prób. Skorygowano ocenę odcinka niewidocznego zza drzwi i ponowiono ją dla innej dostawy. Sprawdzono pięcioetapowe zadanie z kryterium zakończenia i osobnym warunkiem na czas przerwy. Drugi zapis bez zmian. 21 testów lokalnych Node zakończonych powodzeniem. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — a0030c58fbc810eec45c219bba79e06c, b45a6c13937de48b230fd32a0419def1, 4d5a1a8e7102688a200079678c2ffb38. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 5 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 5

Potwierdzono zgodność 20 plików z bazą i sprawdzono ich treść. Dodano do lekcji przykład sprawdzania zrozumienia na nowej trasie i rozwinięto omówienie w PL/NB/EN. Zachowano poprzednią wersję. W teście usług z wycofaniem zapisu potwierdzono treść w lekcji, bibliotece i odpowiedzi po oddaniu pracy oraz 64 przypadki odrzuceń w każdym języku. Po 5 prób modelowych na język. Drugie wykonanie 0 zmian i 0 nowych wersji. Po zmianie treści trzeba ponownie wyznaczyć skrót pomiaru. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — e8c98242a041d88d67fe3d581e838125, 1cd4bb5c6e89ffa2b3c27c0468792512, a53c288bc01fe2ec2e5ab6af52cf8b82. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 6 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 6

Zweryfikowano 20 zdjęć i wykonano 15 prób modelowych. Po korekcie rozróżniono koniec zmiany i warunki ponownego wejścia. Zadanie końcowe sprawdzono pod kątem pięciu grup osób, źródeł danych i terminów wyjaśnień. Drugi zapis bez zmian. Po zmianie lekcji 5 dodatkowe 6 pełnych przejść w Chromium Linux, 320 i 1365 px, PL/NB/EN, od lekcji 1 do PDF na danych syntetycznych. W każdym 8 niezaliczonych prób egzaminu działu z późniejszą poprawą i 24 przywrócone wybory. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — f0ae3502c14e982112c323763c2f30af, 6a22cf10f38bcbaff5b02f386d842326, 61f9e77b48dfd6e70e899a83e2778f1b. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 7 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 7

Obejrzano zestaw 20 zdjęć, wykonano 15 prób i dodano w trzech językach przykład pojedynczego wiersza oraz informację zwrotną odnoszącą się do obu błędnych wyborów. Sprawdzono po 10 wierszy w powtórce zadania. Test usług z wycofaniem zapisów potwierdził nowe treści, w tym w bibliotece, i po 64 odrzucenia. Powtórzenie zmiany 0 zapisów. W GitHub `0be107ec` dodano kontrolę scenariuszy i omówień w czytniku oraz odtworzenia odpowiedzi w lekcji 5. Zestaw po zmianie lekcji 5 przeszedł dodatkowo 6 pełnych prób Chromium 320 i 1365 px PL/NB/EN z tą kontrolą, każda objęła 29 zwykłych lekcji z omówieniami, projekt, 8 etapów, finał i PDF. Dane syntetyczne. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 5d9679c5101df25c9a1f444bd3445a42, 4b3f9f0deb1f0867d0ea658ad19014d5, bf706e00950752920b0b4cf0008e5635. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 8 SJA — sprawdzić wynik wdrożenia 49462215933, po sukcesie zastosować zweryfikowaną korektę 19 omówień z prywatnego zapisu, potwierdzić odczyt i dopiero wtedy powiązać 15 prób z aktualną wersją.

## 15.12.2026 — SJA, korekta powtarzalnych omówień w lekcji 8, test przed zapisem

Przy 19 zdjęciach powtarzało się jedno ogólne omówienie. Przygotowano i sprawdzono 57 indywidualnych wyjaśnień w PL/NB/EN. Zachowano oryginalne pliki, pytania i odpowiedzi. [Wdrożenie kompatybilności zapisów](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49462215933) dla wersji `350a8059fe90d79e38127243777a799103d5df28` w toku. Na lokalnym eksporcie Chromium Linux 390 i 1365 px w trzech językach odtworzono 120 wyników wyboru i 54 szkice oraz 54 otwarte przykłady po odświeżeniu. Sprawdzono odrzucenie zmian pytania lub klucza dla 57 wariantów. Transakcja próbna wycofana po sprawdzeniu 60 odczytów chronionych. Dane i instrukcja odtworzenia wyłącznie w prywatnym `sja-8-feedback-preflight-20261215-v2`, MD5 `05fd8e3d34eeeca4981e57b83102b217`. Nie należy ponownie tworzyć omówień. Przed wykonaniem sprawdzić wersję, treść i zakres transakcji próbnej.

Dalszych 12 pełnych prób aplikacji z testem scenariuszy i omówień, w tym 6 po zmianie lekcji 7 i 6 na czytniku po zmianie pamięci. Łącznie w tym przebiegu 30 przejść syntetycznych z odczytem 30 jednostronicowych potwierdzeń PDF. Test serwerowy po zmianie `b84a58a8` odrzuca obie niepoprawne opcje na każdej z 24 lekcji z wyborem, 48 na język, oraz weryfikuje po 64 przypadki negatywne w każdym języku. Test zgodności dowodów odrzucił zmieniony materiał, obraz, brak ponownej odpowiedzi oraz niewłaściwe odniesienie nauczyciela. Prywatne wyniki i 15 prób na propozycji lekcji 8 w `sja-8-retest-preview-20261215-v2`, MD5 `d1b482f8b9f15c4eda9fa6fc9eb29d91`. Do czasu potwierdzenia zapisu nie liczyć ich jako prób na aktualnej galerii. Brak kompletu urządzeń, pomiaru 480 min, odbioru eksperckiego i dyplomu końcowego. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 8 SJA — sprawdzić wynik wdrożenia 49462215933, po sukcesie zastosować zweryfikowaną korektę 19 omówień z prywatnego zapisu, potwierdzić odczyt i dopiero wtedy powiązać 15 prób z aktualną wersją.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 8

Wdrożenie czytnika `350a8059fe90d79e38127243777a799103d5df28` i [kontrola live](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49462215933) zakończone powodzeniem. Wersja `sja-gallery-8-explanations-20261215-r2` zapisana po weryfikacji wdrożenia. 19 zmienionych opisów na język, 20 różnych omówień na język. Zachowano pytania, klucze, pliki, pochodzenie i pierwsze omówienie. Odczyt 60 zdjęć i etykiet przez chronioną funkcję, ponowienie 0 zmian, skróty zgodne z testem. 15 prób modelowych potwierdzono po porównaniu z zapisaną wersją. Pole reader w tych 15 próbach wskazuje wcześniejszą wersję ścieżki bazowej. Dowód przywracania odpowiedzi dla wdrożonej wersji w prywatnym preflight powyżej. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 4d39d219e21267d09b874675ca9d2502, 2ec96c02a1d79ab2ca64d88c319785fb, 802a62144000851122e8fcd18e85ec2b. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 9 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 9

Sprawdzono 20 zdjęć. Dodano przykład porównania obserwacji po zmianie liczby dostaw i czasu rejestracji oraz wyjaśnienie obu błędnych wyborów w trzech językach. Powtórzono 15 prób, m.in. obliczenie okresu wspólnego i ocenę trzech prac w tym samym horyzoncie. W usługach sprawdzono oba błędne warianty, zapis prawidłowy, materiał w bibliotece i zwracane wyjaśnienie. Powtórzenie bez zmian. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — e4b4c1f60adc7714d43b3eef4202701f, 2885c355429fc893b670298ebb0d87b8, 2a3662376aee64b43b60f7a46c7ce4f6. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 10 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 10

Sprawdzono 20 plików. W trzech językach dodano porównanie dwóch wariantów dostępu i omówienie wyborów z rozdzieleniem prawdopodobieństwa i ciężkości skutku. W 15 próbach sprawdzono przeniesienie rozumowania na inną sytuację oraz fikcyjną czterostopniową skalę z trzema ocenami i niewiadomą. W próbie usług po 64 odrzucenia na język i dodatkowo obie błędne opcje każdej lekcji z wyborem, następnie prawidłowa. Ponowienie 0 zmian. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 517e1aac8cfd19e48c327a8e6cc1a5df, e18434f44d63e71b79a480d662bc16ed, e2de4263041ff4458e5b7e8256b4d2e6. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 11 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 11

Obejrzano 20 zdjęć i wykonano 15 prób. Sprawdzono po pięć wierszy rejestru i obliczenia w trzech językach, z odrębnym warunkiem wstrzymania oraz rozróżnieniem prognozy i stanu obecnego. Powtórzenie 0 zmian. Po zmianie lekcji 9 i po zmianie 10 po 6 dodatkowych pełnych przejść do PDF w Chromium Linux, PL/NB/EN, 320 i 1365 px, z 29 sprawdzonymi omówieniami w każdej próbie. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — e825ab3b748a1f9dc2bb3755694c1454, d57804da80c7d7b14059f5248ff83769, daf03b56cca8d93804cb654077fda924. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 12 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 12

Obejrzano 20 zdjęć, sprawdzono 15 prób. Do scenariusza dodano porównanie tras na własnym szkicu. Omówienie wyjaśnia, jak sprawdzić efekt zmiany miejsca odbioru i ograniczenia dodatkowych środków. Powtórzono czterowierszowy plan z odbiorem każdego środka. Próby usług potwierdziły aktualną wersję we wszystkich językach, 64 przypadki negatywne w każdym i poprawną obsługę wariantów. Ponowienie zapisu bez duplikatów. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — c4078f1369e229a294d0a421b17b70a8, a7ee0129e2819cacdbacd42e9834a04c, 15b437203a72817c5249339eff0246c7. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 13 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 13

Po zmianach lekcji 12 zaliczono 6 przejść 30+8+1 PL/NB/EN w Chromium Linux 320 i 1365 px w izolacji, z poprawkami i powrotem do zadania. Zweryfikowano 18 jednostronicowych PDF z serii 9, 10 i 12. To wyniki testowe, bez wydania dyplomu. Dla lekcji 13 sprawdzono 20 fotografii, zależności wspólne i odpowiedzialność w pięciu rundach na język. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 635234af676ab43ad6b7f056ba241cf6, fe25265c04d939ef6f8b803556f9c3ef, 8c5bbb46e9a80405e50b4f1847ef0e36. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 14 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 14

Sprawdzono 20 zdjęć i 15 prób. Po błędnej akceptacji montażu powtórka wymagała porównania pomiaru z kryterium oraz zapisu wyniku i osoby sprawdzającej. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — de704ddb6ba845107f102d52b7bc026a, 6b37281a4ee8dd3fd85ee72ecad15350, 7f3e528b63ec415c568f5486c81d747f. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 15 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 15

20 zdjęć i 15 prób z oceną sposobu odbioru. W powtórce rozdzielono kontrolę fizyczną, wyjaśnienie uczestnika i pomiar techniczny. To symulacja bez wykonania pomiarów na stanowisku. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — e9b872f7a3cdb05785e1c941886e5517, b4fa456614393e65f0bdc318559791df, 0ab7f5eb63e14bc6a3c0d1fcd4d909d0. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 16 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 16

20 zdjęć, 15 prób. Sprawdzono oddzielne uzasadnienia prawdopodobieństwa i skutku oraz reakcję na brak wyniku i zmianę po odbiorze. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 62dd568599cb6f151bbab19af2944532, a3e91d18f12eb44aa612e12db9af181f, 05a598cf0cf7fc8ce728334d785fb5f6. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 17 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 17

20 zdjęć, 15 prób. Test zmiany decyzji bez kasowania wcześniejszego wpisu oraz odprawa z sześcioma warunkami i dowodami w trzech językach. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — f3e742792e4d184e76d1e26f63478728, 54309a2524bb3ac084e6f8c071c25b5a, f9d8972d3935a076c60113674062e690. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 18 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 18

Przejrzano 20 zdjęć. Przećwiczono dobór języka, reakcję na brak odpowiedzi i oddzielną odprawę po zmianie kierowcy, 15 prób. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — f2164a11f3ce1e66ed5bff55bfc5da10, b264948451acc8b38d8741e67e92909a, 41d5893eed6431b01e82c647b530f622. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 19 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 19

20 fotografii, 15 prób modelowych. Powtórki obejmowały zmianę dojazdu, obecność gości i zastępstwo. Nie angażowano służb. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — a2040c9c73d1d94e8fe543f206f21e7c, e37d677460dde45304b268f596775f2a, 12f12a6c0ed2f38cfa6d3c2ed94e531d. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 20 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 20

20 zdjęć i 15 prób. Odczyt zegara sprawdzono dodatkowo na pełnym obrazie. Powtórnie przeliczono dostępny czas z uwzględnieniem zakończenia i sprawdzono przekazanie między zmianami. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 03c5cb27ca1c17a46b72948d69ba4293, 1f0b2df41c860b345f6d8a90806f8621, 9ba09c505728bb74d450dbb5eb6c3f36. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 21 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 21

20 fotografii, 15 prób. Sprawdzono czterowierszowy rejestr zmian oraz różnicę między sygnałem odebranym a potwierdzonym w obie strony. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — bd6e371d408e7b62f48101222efbf398, 6d1cef4a772df03672e5510ffa4e1466, e509496c427f6614efcc3f8897ab08eb. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 22 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 22

20 fotografii i 15 prób. Przykłady rozdzielenia ról porównano z arbeidsmiljøloven §§ 2-3 i 6-3 oraz z objaśnieniem Arbeidstilsynet o zatrzymaniu pracy. To sprawdzenie redakcyjne. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 699dfb8d8aa036d993c229846e02bce7, 8ac945e9e4c65cf8857908dae3e94dca, ebb37e7a19f069efcb4d26c851140252. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 23 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 23

20 zdjęć, 15 prób. Zweryfikowano częstości na wspólnym mianowniku i ograniczenia wnioskowania przy małej liczbie zgłoszeń. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — f6d564f3b78bf89d152887642cf71a70, d75654d9d1fe7000e3f9c72d67d206c9, 68d45cb47ba6953443aa8cafec70eba8. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 24 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 24

Sprawdzono 20 zdjęć i 15 prób. Powtórnie policzono dwa konflikty przedziałów i zachowanie czasu pracy. Dla czterech ekip oceniono wszystkie sześć par. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 6cd7a278b48bdccba69656a773a9187d, 0c611e2070d5e07f9e3469cf2980718b, a4c8493fbd6a5a06abd9b37c923d8082. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 25 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 25

20 zdjęć i 15 prób. Powtórka objęła obieg dwóch wersji, potwierdzenie odbioru i rozwiązanie na wypadek braku dostępu do systemu. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 963bf9816ed2d9fcd1bca9f0af799681, 12b2741a72c77e4df2debd73d36833d4, 17554939a5e76123eb89bf36568d54cb. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 26 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 26

Dla 20 zdjęć sprawdzono zgodność wersji, wykonano 15 prób. W trzech odpowiedziach końcowych rozdzielono ocenę sześciu zagrożeń i decyzję z kontrolą zmiany. Próba treści, bez oceny rzeczywistego uczestnika. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 6332869daf77f30ae909299332c3de75, 0ee1a5f813fcab297bb184be84968a59, 5afa1da365acbe10465d1a364aba9a1e. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 27 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 27

20 zdjęć, 15 prób. Sprawdzono bilans kolejki, rozróżnienie między zaległością a przyrostem i ryzyko rozpoznania autora po treści uwagi. Bez ankiet pracowników. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — ecb5406d6fd81a09b6c24578f97ccf53, 3c24479d6d8f85da9d17ed4b40684435, e5472fcd35acacae2e802cc0833f4fe4. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 28 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 28

20 zdjęć, 15 prób. Skorygowano wnioskowanie o stanie urządzenia z samego obrazu. Próbny pakiet dotyczył wyłącznie oględzin z zewnątrz. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — c35001078dd61cf2acb9f6e6e9fba15a, 48091a8ceb1938925d1a27877d60d468, 0c94b7bef468c5fbeeb515185e995d75. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 29 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 29

20 zdjęć i 15 prób. Wrócono do modelowej analizy z lekcji 26, sprawdzono osiem kryteriów i doprecyzowano cztery ustalenia. Dokumentacja bez weryfikacji terenowej nie stanowi odbioru. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 153398f34ee706f5d9f2700de6807de6, ad60f7d36e0a79dc06dc314e7cd58923, f3ae2aafc2db396418a6c59570991aba. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — Lekcja 30 SJA — wykonać pięć ponownych rund uczeń–nauczyciel–krytyk w PL/NB/EN z aktualnymi zadaniami i zdjęciami, sprawdzić korekty i zapisać wynik dla tej wersji.

## 15.12.2026 — SJA, ponowne próby po zmianach, lekcja 30

W lekcji 30 sprawdzono 20 zdjęć i 15 prób z uzasadnieniem trzech korekt analizy. Kontrola SHA-256 potwierdziła zgodność 450 prób modelowych w 90 wersjach z materiałami i zdjęciami. Każda z trzech symulacji (pusta powtórka, zmiana fotografii, zmiana lekcji) obniżyła liczbę uznanych prób do zera. Bez zmian w skrócie postępów, 0 zamówień SJA. Potwierdzone [wdrożenie czytnika](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49462215933). Identyfikator do pomiaru dla obecnych materiałów i tego czytnika `9f14945e55dd392dd53481f0d7005c86996146e0cc5b1a2aef85e4cd198d2ee1`. Ponownie obliczyć po zmianie wersji. Łącznie w tym przebiegu 48 ścieżek w Chromium na syntetycznych danych z wycofaniem zapisów i 48 jednostronicowych PDF wyników. Brak potwierdzenia wydania rzeczywistego dyplomu. Dowody w chronionych wersjach sja-role-audit-v2, MD5 w kolejności EN, NB, PL — 1ffe65abc433b8ba448f47d9d751662e, 2de862b8c6bea03ae63da8d38e7fccbf, 16f83890de3df96449739097444fbde9. Wyniki modelowe. Brak pełnego odbioru na urządzeniach, pomiaru 480 minut nauki i niezależnej opinii eksperckiej. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — sprawdzić zgodność terminologii PL/NB/EN i skorygować polską nazwę elementu wentylacji w lekcji 13, zdjęcie 9, z zachowaniem szkiców oraz ponowną próbą dla poprawionej wersji.

## 15.12.2026 — SJA, zgodność szkiców i kontrola wersji

[Wdrożenie czytnika 03977838](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49467012800) w toku. Do czasu potwierdzenia wdrożenia nie zmieniać aktywnej treści. Zachowano w prywatnej tabeli lesson_editorial_versions dla 13 PL wersję sja-13-recheck-candidate-20261215-03977838 z docelowym opisem i omówieniem PL/NB/EN, skrótami wejścia i wyjścia, pięcioma powtórkami na język po korekcie i wynikami testów. Powtórzenie zapisu nie dodało rekordu. W transakcji próbnej zweryfikowano 60 odczytów zdjęć, zapis wersji i korekty oraz wycofano zmiany.

Na eksporcie lokalnym Chromium 158 Linux, przy szerokościach 320 i 1365 px w PL, NB i EN, zachowano 6 szkiców i omówień przez 12 przeładowań przy zmianie wersji. Odrzucono 10 niezgodnych przypadków. Wykonano kolejnych 6 pełnych ścieżek przez 30 lekcji, 8 działów i finał z danymi syntetycznymi. Zweryfikowano 6 jednostronicowych PDF z wynikami. Łącznie w tym przebiegu 54 pełne ścieżki. 17 testów Node zaliczonych. Sprawdzono blokadę sprzedaży w wycofanej transakcji, 6 odrzuceń i brak zamówień. Zmiana 9876dc63 wykrywa powtórzenia odpowiedzi w próbach i brak wersji czytnika. Prawidłowa seria dała 450, trzy uszkodzone warianty po 0. W galeriach wykryto po 300 zadań pisemnych, 300 wyboru i 600 różnych omówień w każdym języku. To kontrola strukturalna, ocena języka pozostaje otwarta. Brak pełnego odbioru na 10 środowiskach, 480 minut rzeczywistej nauki, niezależnej kontroli i rzeczywistego dyplomu. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — potwierdzić wynik wdrożenia 49467012800 i po sukcesie zastosować prywatną korektę 13.9 z sja-13-recheck-candidate-20261215-03977838 wraz z powtórką kontroli 450 prób.

## 15.12.2026 — SJA, wdrożenie czytnika i ponowna kontrola galerii

Potwierdzono [wdrożenie czytnika 03977838 oraz testy publicznej strony](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49467012800). Korekta 13.9 w PL/NB/EN oddziela założenie ćwiczenia od obserwacji, poprawiono też termin w PL. Prywatna wersja sja-vent-20261215-v1. Potwierdzono 60 odczytów galerii, 1 zmieniony rekord i 3 nowe wersje prób. Ponowienie 0/0. Po korekcie wykonano 15 powtórek modelowych. Starsze nie zwiększają wyniku 450 dla bieżącego materiału. MD5 prób EN, NB, PL — 9f292aa4ee46a90ccda9765554316b70, 9ff443e648933397d245a1404eaee83d, 455f83a125a69863afbbbbfcc19fbd0a.

Porównano polecenia, odpowiedzi i omówienia 20 zdjęć lekcji 1 w PL/NB/EN. Dla zdjęć 12 i 13 ponownie obejrzano oryginalne pliki i przygotowano poprawki do sześciu podpisów. Uściślono kontekst ćwiczenia, pozostawiając znaczenie gestu do sprawdzenia. W prywatnym archiwum lesson_editorial_versions jest kandydat sja-language-1-candidate-20261215-v1 (lekcja 1, PL, MD5 4a19947d51d9a0045152d4baa65e240b). Zapis i ponowienie zgodne, aktywne podpisy lekcji 1 na razie bez zmian. Na lokalnym eksporcie czytnika Chromium 158 Linux z transportem testowym 320 i 1365 px w PL/NB/EN potwierdzono 12 przypadków zdjęć, 12 zachowanych wyników wyboru, 6 szkiców z przykładem, 12 przeładowań i 6 kontroli klawiatury. Potrzebna dalsza redakcja, w szczególności ocena błędnych opcji przy 1 i 7 oraz precyzji pytań NB 3 i EN 11. Nadal otwarte są kontrole w 10 środowiskach, 480 minut faktycznej nauki, niezależny odbiór ekspercki oraz rzeczywisty dyplom. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — zastosować przygotowaną korektę 1.12 i 1.13 z wersji sja-language-1-candidate-20261215-v1 po kontroli zgodności oraz powtórzyć 15 prób modelowych lekcji 1 i test całej serii.

## 15.12.2026 — SJA, poprawione podpisy w pierwszej lekcji

Zastosowano prywatną wersję sja-language-1-20261215-v1 dla zdjęć 12 i 13 po próbnym wycofaniu. Zmieniono dwa rekordy opisów w PL/NB/EN bez zmian kluczy i pytań. Porównano 60 odczytów z plikami oraz treść zwracaną przez czytnik. Ponowienie bez zmian. Skrót galerii efc3fa41ae0935338b12a099048ebf2d. Oceniono ponownie 15 prób modelowych i zapisano trzy wersje dowodów z uwzględnieniem wcześniejszej znajomości klucza. Całość 450 aktualnych prób. Kontrole po usunięciu poprawionej odpowiedzi, podmianie pliku lub treści dały po 0. Skrót postępów bez zmian, zamówień 0. Sprzedaż zamknięta. Nadal brak pełnego odbioru językowego, testów sprzętowych, rzeczywistego pomiaru, weryfikacji dyplomu i niezależnego eksperta.

Następne konkretne zadanie — SJA — dopracować zadania wyboru 1, 3, 7 i 11 w galerii pierwszej lekcji z zachowaniem wcześniejszych odpowiedzi i miejsca nauki.

## 15.12.2026 — SJA, wznowienie pracy w galerii

Czytnik zapamiętuje ostatnie zdjęcie przy wejściu do lekcji, z pierwszeństwem bezpośredniego linku, oddzielnie dla każdego konta, języka i lekcji. Starsze odpowiedzi pozostają przy pierwotnych pytaniach i są dostępne do rozwinięcia. [Wdrożenie 499841d7](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49476829263) w toku. Równoległa kontrola zgodności 49476829386 wykazała błąd testu symulatora jazdy. 21 testów Node zaliczonych, kontrola typów zmienionych komponentów czysta. W Chromium 158 Linux, PL/NB/EN 320 i 1365 px z transportem lokalnym, potwierdzono 24 pary wersji w lekcji 1 i 18 w lekcji 2, także zmianę konta, odświeżenie, strzałki i link do zdjęcia 1. Sześć przejść z symulowanymi odpowiedziami usług przez 30 lekcji, 8 etapów i finał, 6 jednostronicowych PDF wyników. Razem 129 przejść. Nie jest to prawdziwy dyplom. Poprawki 4 zadań w lekcji 1 i 3 w lekcji 2 z powtórkami w prywatnym archiwum (PL, trzy języki wewnątrz). Zapis w próbie wycofanej bez zmian aktywnych pytań do czasu weryfikacji wdrożenia. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — sprawdzić wynik wspólnego testu symulatora i wdrożenia 49476829263 przed zastosowaniem kandydatów sja-choice-1-candidate-20261215-v2 i sja-choice-2-candidate-20261215-v2 w kolejności.

## 15.12.2026 — SJA, nowa wersja czytnika i zadania 1–5

[Wdrożenie czytnika 499841d7 i kontrola live](https://github.com/checkengineplusminus-byte/trenerki-academy/actions/runs/49476829263) zakończone sukcesem, również etap testu symulatora. Powtórzono cały test świata lokalnie bez zmian w symulatorze. Osobny przebieg kontroli zgodności 49476829386 pozostaje niezaliczony.

W prywatnej bazie SJA zapisano kolejno wersje sja-choice-{1..5}-20261215-v2 z historią i kontrolą oryginałów. Lekcje 1–5 odpowiednio 4, 3, 6, 5, 10 zadań w PL/NB/EN. Bez zmian plików, ćwiczeń pisemnych i ocen. 168 par poprzedniej i nowej wersji sprawdzonych w Chromium 158 Linux 320 i 1365 px na danych kursu z symulowanym transportem, w tym 42 opisane powyżej. Odczyty 5 × 60 po zapisach i próby ponowienia bez zmian. Skróty galerii 96e9633bfdb77dc2a8ca42a40a5d05ab, 91f5044750325e33eaf90de340aa3e3f, ecf594abe074a6597e647adef6204bcb, 8afd81280a1c4393cf4965b70513e2eb, a30e42dead1c3cd9554744bca765fe78. Po ponowieniu prób 450 aktualnych rund modelowych, każda z trzech celowych podmian w zapytaniu kontrolnym dała 0. Skrót postępów 7c365f5823ba08753578fc2849b95567 bez zmian, zamówień 0. Nadal otwarte urządzenia, rzeczywista nauka, dyplom, niezależny ekspert i końcowa redakcja. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — zakończyć korektę pytań wyboru w lekcji 6 oraz sprawdzić opis kratki na zdjęciu 8.

## 15.12.2026 — SJA, korekta zadań 6–7 i test historii

W prywatnym materiale zastosowano sja-choice-6-20261215-v2 i sja-choice-7-20261215-v2. Poprawiono odpowiednio 10 i 5 zadań PL/NB/EN, w tym opis kratki na zdjęciu 6.8, który wcześniej sugerował działanie urządzenia na podstawie fotografii. Galerie 45c1ed3f160f1e6c663abdeb7fac26f4 i 73eb0718b29f44e3ec83d71f439118f3. Ponowienie w obu przypadkach 0 zmian. Odczyty 2 × 60, 30 zaktualizowanych prób modelowych, 90 par wersji w Chromium 158 w trzech językach na 320 i 1365 px, transport lokalny. Test 659255f5 odróżnia odpowiedź w historii od identycznej przy bieżącym pytaniu. Łącznie w tym przebiegu dla lekcji 1–7 poprawiono 43 zadania wyboru i sprawdzono 258 par wersji. W lekcji 8 znaleziono ten sam zły wariant przy wszystkich dziesięciu pytaniach wyboru w każdym języku. Nadal otwarte końcowa redakcja, fizyczne urządzenia, pomiar 480 min, dyplom i niezależny ekspert. Sprzedaż zamknięta. Po korekcie powtórzono kontrolę 450 prób modelowych. Trzy celowe zmiany w zapytaniu kontrolnym unieważniają wszystkie próby. Identyfikator zestawu do obserwacji 4d5abf928330aa769665a07e3caf28bd6447d4b099eda89da45df1d1055d60f3. Suma kontrolna postępów bez zmian, zamówienia 0, status closed.

Następne konkretne zadanie — SJA — zastąpić powielony błędny wariant i szablonowe pytania wyboru w galerii lekcji 8 indywidualnymi scenariuszami PL/NB/EN, z próbą historii.

## 15.12.2026 — SJA, korekta lekcji 8 i kontrola powtórzeń

Wersja sja-choice-8-20261215-v2, galeria 639cc8bd5d3f38a3e97236afdc83401f. Dziesięć nowych scenariuszy wyboru PL/NB/EN i korekta opisu ukośnicy. W Chromium 158 sprawdzono 60 par starej i nowej wersji w trzech językach przy 320 i 1365 px, transport lokalny. Razem 53 zadania wyboru w lekcjach 1–8 i 318 par wersji. Sprawdzono 60 odczytów w RPC i odnowiono 15 prób modelowych lekcji 8. Powtórny zapis 0 zmian. W 90 zestawach lekcja × język każdy ma 10 różnych błędnych opcji w 10 zadaniach wyboru. Poprzedni identyfikator do obserwacji jest nieaktualny. Pozostają testy fizyczne, pomiar nauki, dyplom, niezależna kontrola i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — w lekcji 9 sprawdzić, czy na podstawie długości odpowiedzi i powtarzalnych zwrotów da się odgadnąć wynik bez zdjęcia, i poprawić wykryte podpowiedzi PL/NB/EN.

## 15.12.2026 — SJA, SJA 9 i kontrola długości odpowiedzi

Lekcja 9, sja-choice-9-20261215-v2, galeria c5d90882cd392655d0028098c5d817c9. Siedem przeredagowanych pytań, w tym przykład porównania częstości. W Chromium 158 na 320 i 1365 px lokalnie sprawdzono 42 pary wersji PL/NB/EN. 60 odczytów RPC, 15 prób modelowych, ponowienie 0 zmian. Wybór dłuższej odpowiedzi w PL/NB/EN trafiał 9/8/9 razy na 10, teraz 5/4/5 z jednym remisem PL. Nowe zapytanie 6bdc9ed7 w 90 zestawach wykrywa 78 do analizy długości (ponad 6 trafień na 10 jako wskazówka dla redakcji). Bez braków i powtórzonych dystraktorów w ramach zestawu. Próby negatywne wykrywają brak zdjęcia w 90 zestawach, brak lekcji w 3 oraz powtórkę w 90. To test redakcyjny. Nadal otwarte urządzenia, rzeczywista nauka, kontrola ekspercka, dyplom, odbiór końcowy. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — poprawić podpowiedzi wynikające z długości opcji w lekcji 2, pierwszej wskazanej przez nową kontrolę galerii, i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 2

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 2 (5/5/4). Archiwum 12 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 24 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 75 z 90 zestawów.  Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — zrównoważyć długości opcji galerii lekcji 3 i ponownie sprawdzić historię w PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 3

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 3 (5/4/4). Archiwum 12 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 24 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 72 z 90 zestawów. Skrypty df778a3e i 1313c769 zwracają czas na jednostkę oraz brakujące typy aktywności. Sprawdzono syntetyczne zapisy po 480 min, samo rozwiązywanie testów nie przechodzi kontroli. To nie był pomiar uczestnika. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — zrównoważyć opcje w galerii lekcji 4 i sprawdzić ich historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 4

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 4 (5/4/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 69 z 90 zestawów. W lekcji 5 wybór dłuższej opcji dał 5/6/3, krótszej 5/4/5. Nie wykryto tam dominacji długości według tego kryterium. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — sprawdzić podpowiedzi w galerii lekcji 6 i przetestować zmienione opcje w PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 6

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 6 (6/5/4). Archiwum 12 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 24 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 66 z 90 zestawów. Dodatkowe trzy pełne przejścia Chromium 158 na 390 px PL/NB/EN w lokalnej symulacji utraty potwierdzenia po przyjęciu zapisu. W każdym 30 lekcji, 8 egzaminów działowych, finał, odzyskanie po 13 utratach odpowiedzi bez ponownego wysłania, 24 odtworzone wybory, 7 zachowanych wierszy pracy, 30 fotografii głównych, potwierdzenie wyniku PDF po 1 stronie. Stan sprzed korekty 6 v3. Bez rzeczywistych ocen i dyplomu. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — usunąć wskazówki długości w galerii lekcji 7 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 7

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 7 (5/4/4). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 64 z 90 zestawów. W osobnej próbie cd4ef255 dla czterech zdjęć lekcji 6 użyto trzech kolejnych wersji z prywatnego archiwum. 24 przypadki w Chromium 158 w PL/NB/EN przy 320 i 1365 px. Poprzednie dwa wybory widoczne przy swoich pytaniach po odświeżeniu, bez zaznaczenia nowego pytania i bez wglądu drugiego konta. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — wyrównać długość opcji w galerii lekcji 8 i ponownie sprawdzić historię wcześniejszych odpowiedzi.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 8

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 8 (5/4/6). Archiwum 6 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 12 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 63 z 90 zestawów. Lekcja 9 po poprzedniej korekcie ma wynik 5/4/5. Ponowiono kontrolę zamkniętej oferty SJA na syntetycznym koncie. 6 odrzuconych prób utworzenia zamówienia w transakcji wycofanej, brak nadania dostępu, brak wywołań płatności. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — zrównoważyć opcje galerii lekcji 10 i sprawdzić historię w PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 10

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 10 (5/5/5). Archiwum 30 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 60 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 60 z 90 zestawów. Przed korektą wynik wynosił 10/10/10. Dodatkowa lokalna kontrola wyglądu 3 przykładowych dyplomów SJA PL/NB/EN, pojedyncza strona, widoczny znak nieważności i odpowiednie tytuły z katalogu. Wykorzystano Node, pdf-lib 1.17.1 oraz lokalny fontkit 2.0.4 z adapterem strumienia zamiast środowiska produkcyjnego Deno. Nie potwierdza wydania dyplomu. W polskim podglądzie brak linii zakresu teoretycznego. Do ustalenia faktyczne wersje językowe wydawane dla SJA. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru galerii lekcji 11 zgodnie ze zdjęciami i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 11

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 11 (5/5/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 57 z 90 zestawów. Skorygowano również opis zdjęcia 8. Weryfikacja zakresu dokumentu. CourseReader oraz ta-no-diploma-preview oferują wyłącznie podgląd NB i EN, więc polski plik z próby lokalnej nie jest elementem tej oferty. W lokalnym renderze NB i EN z opisem zakresu przypisanym do SJA sprawdzono po jednej stronie, oznaczenia DEMO, tytuły i widoczne ograniczenie do teorii i zadań pisemnych. Brak dowodu imiennego wydania po zakupie i ukończeniu. Test podglądu w Node z adapterem nie zastępuje funkcji produkcyjnej. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 12 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 12

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 12 (5/5/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 54 z 90 zestawów. W opisie zdjęcia 6 usunięto nieweryfikowalną informację o napędzie stołu. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 13 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 13

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 13 (5/5/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 51 z 90 zestawów. W dwóch zadaniach oddzielono założenia o zasilaniu i sterowaniu od obserwacji. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 14 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 14

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 14 (5/5/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 48 z 90 zestawów. Opis 16 nie sugeruje, że z samego widoku sprzętu wynika aktualna kalibracja. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 15 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 15

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 15 (5/5/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 45 z 90 zestawów. Kontrola historii d238c7b5 wykazała przed tym zapisem 327 wersji bez błędów. W pięciu symulacjach tylko do odczytu wykryła nieciągłość 24 wersji pośrednich, brak 303 końcowych, wadliwą sumę 327 wpisów, brak PL w 109 zmianach oraz rozbieżność 327 sum zdjęć. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 16 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 16

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 16 (5/5/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 42 z 90 zestawów. Opis zdjęcia 12 odpowiada widocznemu składowi drewna. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 17 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 17

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 17 (5/5/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 39 z 90 zestawów. W 17.16 dodano zadanie z obliczeniem czasu całej operacji. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 18 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 18

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 18 (5/5/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 36 z 90 zestawów. Poprawiono opis szkicu oraz sprawdzenie zrozumienia ustaleń. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 19 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 19

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 19 (5/5/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 33 z 90 zestawów. Przećwiczono także przekazanie dyżuru przy wjeździe. Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 20 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 20

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 20 (4/5/4). Archiwum 9 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 18 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 30 z 90 zestawów.  Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 21 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 21

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 21 (5/5/5). Archiwum 12 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 24 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 27 z 90 zestawów.  Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 22 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 22

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 22 (5/4/5). Archiwum 15 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 30 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 24 z 90 zestawów. Sprawdzono 15.12.2026 z [arbeidsmiljøloven §§ 2-3 i 6-3](https://www.arbeidstilsynet.no/regelverk/lover/arbeidsmiljoloven--aml/) i [objaśnieniami Arbeidstilsynet](https://www.arbeidstilsynet.no/hms/roller-i-hms-arbeidet/verneombud/). Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 23 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, kontrola wskazówek w odpowiedziach, lekcje 23

Prywatna wersja sja-choice-…-20261215-v3. Liczba trafień na 10 po wybraniu dłuższej opcji w PL/NB/EN, według lekcji — 23 (5/5/5). Archiwum 12 wersji językowych. Test historii w Chromium 158 na 320 i 1365 px z lokalnym transportem, 24 par wersji. Sprawdzono 60 odczytów RPC. Ponowny zapis bez zmian. Ponownie porównano wcześniejsze przypadki modelowe z aktualną wersją. Do oceny długości pozostało 21 z 90 zestawów.  Nadal otwarte testy urządzeń, rzeczywiste 480 minut, dyplom, niezależny ekspert i końcowy odbiór. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 24 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, regresja wersji galerii i identyfikator pomiaru

Na aktualnym materiale w trzech językach sprawdzono 90 zestawów po 20 zadań, w tym po 10 pisemnych i 10 wyboru z różnymi błędnymi opcjami. W lekcjach 1–23 reguła wybierania dłuższej ani krótszej odpowiedzi nie przekracza 6/10. Pozostało 21 zestawów do przeglądu pod tym kątem. Kontrola archiwum v2 i v3 z 15.12 — 147 różnych pytań, 155 zmian, 465 wersji językowych, 24 pośrednich, 0 rozbieżności. Testy historii obu wersji w Chromium 158 na 320 i 1365 px objęły łącznie 930 par. Sprawdzono też spójność opcji egzaminu i lekcji. Na dwóch prywatnych zestawach danych testowych potwierdzono 216 odtworzeń wersji roboczych i 216 odpowiedzi po wysłaniu (po ponowieniu z wymaganymi argumentami). Test arytmetyki pomiaru na danych syntetycznych przeszedł. Oddzielny przebieg CI 49476829386 nadal niezaliczony, kontrola wydania czytnika 49476829263 przeszła. Dopasowanie 450 prób modelowych do materiału, po symulacji utraty ponownej odpowiedzi, zmiany obrazu albo lekcji odpowiednio 0/0/0. Nie oznacza to pięciu niezależnych prób bez znajomości odpowiedzi. Suma kontrolna postępów bez zmian, 0 zamówień SJA. Bieżący identyfikator pomiaru dla czytnika 499841d7 i zawartości z chwili kontroli — `ecba5d8e6541e7d01fa86f8cb7beb3675ee331a2dbdcd3233107175d91db33b9`. Po zmianie ponownie przeliczyć. Otwarte m.in. przegląd językowy, dowody pełnych rund, 10 środowisk, 5 perspektyw, pełny zestaw 64 scenariuszy, 480 min rzeczywistej nauki, imienny dyplom, niezależna opinia ekspercka i odbiór końcowy. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 24 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, lekcja 24 — korekta odpowiedzi i test historii

Wersja prywatna sja-choice-24-20261215-v3 obejmuje 5 pytań w PL/NB/EN. Wybór dłuższej opcji daje odpowiednio 6/6/5 trafień na 10. Chromium 158, lokalny transport, 320 i 1365 px — 30 par wersji z kontrolą wznowienia, historii, nawigacji i rozdzielenia kont. 60 odczytów zdjęć przez RPC w transakcji kontrolnej, ponowienie zapisu bez zmian. Zgodność wcześniejszych prób modelowych sprawdzona bez zaliczania nowych rund. Otwarte m.in. urządzenia, pomiar 480 minut, dyplom i niezależny ekspert. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 25 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, lekcja 25 — korekta odpowiedzi i test historii

Wersja prywatna sja-choice-25-20261215-v3 obejmuje 5 pytań w PL/NB/EN. Wybór dłuższej opcji daje odpowiednio 4/5/5 trafień na 10. Chromium 158, lokalny transport, 320 i 1365 px — 30 par wersji z kontrolą wznowienia, historii, nawigacji i rozdzielenia kont. 60 odczytów zdjęć przez RPC w transakcji kontrolnej, ponowienie zapisu bez zmian. Zgodność wcześniejszych prób modelowych sprawdzona bez zaliczania nowych rund. Otwarte m.in. urządzenia, pomiar 480 minut, dyplom i niezależny ekspert. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 26 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, lekcja 26 — korekta odpowiedzi i test historii

Wersja prywatna sja-choice-26-20261215-v3 obejmuje 4 pytań w PL/NB/EN. Wybór dłuższej opcji daje odpowiednio 7/6/5 trafień na 10. Chromium 158, lokalny transport, 320 i 1365 px — 24 par wersji z kontrolą wznowienia, historii, nawigacji i rozdzielenia kont. 60 odczytów zdjęć przez RPC w transakcji kontrolnej, ponowienie zapisu bez zmian. Zgodność wcześniejszych prób modelowych sprawdzona bez zaliczania nowych rund. Otwarte m.in. urządzenia, pomiar 480 minut, dyplom i niezależny ekspert. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 27 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, lekcja 27 — korekta odpowiedzi i test historii

Wersja prywatna sja-choice-27-20261215-v3 obejmuje 4 pytań w PL/NB/EN. Wybór dłuższej opcji daje odpowiednio 6/6/5 trafień na 10. Chromium 158, lokalny transport, 320 i 1365 px — 24 par wersji z kontrolą wznowienia, historii, nawigacji i rozdzielenia kont. 60 odczytów zdjęć przez RPC w transakcji kontrolnej, ponowienie zapisu bez zmian. Zgodność wcześniejszych prób modelowych sprawdzona bez zaliczania nowych rund. Otwarte m.in. urządzenia, pomiar 480 minut, dyplom i niezależny ekspert. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 28 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, lekcja 28 — korekta odpowiedzi i test historii

Wersja prywatna sja-choice-28-20261215-v3 obejmuje 5 pytań w PL/NB/EN. Wybór dłuższej opcji daje odpowiednio 6/5/5 trafień na 10. Chromium 158, lokalny transport, 320 i 1365 px — 30 par wersji z kontrolą wznowienia, historii, nawigacji i rozdzielenia kont. 60 odczytów zdjęć przez RPC w transakcji kontrolnej, ponowienie zapisu bez zmian. Zgodność wcześniejszych prób modelowych sprawdzona bez zaliczania nowych rund. Otwarte m.in. urządzenia, pomiar 480 minut, dyplom i niezależny ekspert. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 29 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, lekcja 29 — korekta odpowiedzi i test historii

Wersja prywatna sja-choice-29-20261215-v3 obejmuje 5 pytań w PL/NB/EN. Wybór dłuższej opcji daje odpowiednio 6/5/6 trafień na 10. Chromium 158, lokalny transport, 320 i 1365 px — 30 par wersji z kontrolą wznowienia, historii, nawigacji i rozdzielenia kont. 60 odczytów zdjęć przez RPC w transakcji kontrolnej, ponowienie zapisu bez zmian. Zgodność wcześniejszych prób modelowych sprawdzona bez zaliczania nowych rund. Otwarte m.in. urządzenia, pomiar 480 minut, dyplom i niezależny ekspert. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — przeredagować pytania wyboru w galerii lekcji 30 i sprawdzić historię PL/NB/EN.

## 15.12.2026 — SJA, lekcja 30 — korekta odpowiedzi i test historii

Wersja prywatna sja-choice-30-20261215-v3 obejmuje 5 pytań w PL/NB/EN. Wybór dłuższej opcji daje odpowiednio 5/7/6 trafień na 10. Chromium 158, lokalny transport, 320 i 1365 px — 30 par wersji z kontrolą wznowienia, historii, nawigacji i rozdzielenia kont. 60 odczytów zdjęć przez RPC w transakcji kontrolnej, ponowienie zapisu bez zmian. Zgodność wcześniejszych prób modelowych sprawdzona bez zaliczania nowych rund. Otwarte m.in. urządzenia, pomiar 480 minut, dyplom i niezależny ekspert. Sprzedaż zamknięta.

Następne konkretne zadanie — SJA — sprawdzić, czy wszystkie 64 odrzucenia w teście ścieżki PL/NB/EN zachowują poprzedni zapis pracy i wynik ucznia.
