# Ukończenie ośmiu kursów norweskich

Aktualizacja 12 grudnia 2026. Właściciel ustalił kolejność pracy nad każdym kursem — układ wzorowany na jego kursie Excel, opisy i ćwiczenia, fotografie, odbiór. Po każdym przebiegu zapisujemy wynik i konkretne następne zadanie. Automatyzacja ma kontynuować pracę co godzinę w strefie Europe/Oslo.

Bieżący kurs to `no-lift-teori`. Wzorem układu są `app/nauka.tsx` dla `excel-skroty` oraz `src/ExcelAcademyLibrary.tsx`.

Układ kursu podestów przeszedł 180 prób odczytu, po 30 lekcji w PL, NB i EN przy szerokościach 390 i 1365 px. Materiał pobrano funkcją czytnika na zarezerwowanym koncie QA w transakcji wycofanej po odczycie. Próby w Chromium używały lokalnego transportu z tym samym materiałem oraz rzeczywistych plików zdjęć. Osobno sprawdzono całą galerię 20 zdjęć lekcji 7 w obu kierunkach, klawiaturę, zmianę lekcji podczas testu treningowego i odświeżenie strony. Dodatkowe zmiany rozmiaru obejmowały 320, 820, 1100 i 1920 px. Obsłużono opóźnione wczytanie planu, błąd pobrania bazy wiedzy oraz ponowną próbę. Odpowiednie testy nie zapisywały zaliczeń uczestników.

Plan całego kursu jest stały po lewej na komputerze. Telefon korzysta ze zwijanego spisu. Wprowadzenie, przykład z fotografią, ćwiczenia, ciekawostki, wskazówki i zadania są w jednym pionowym toku. Licznik rozróżnia etap i lekcję. Testy zachowania ósmego działu, końcowego egzaminu, błędnej odpowiedzi i powrotu do czytania przeszły przy 390 i 1365 px. Są to próby przeglądarkowe na Linuxie. Testy na wymaganych fizycznych urządzeniach pozostają do wykonania.

| Kolejność | Kurs | Układ | Treść | Fotografie w bazie | Następna praca |
| --- | --- | --- | --- | --- | --- |
| 1 | Podesty ruchome · `no-lift-teori` | 30 lekcji sprawdzonych w trzech językach | 30 odrębnych celów w każdym języku, lekcje 7–11 rozbudowane | 50, wszystkie lekcje zilustrowane, lekcja 7 ma 20 zdjęć | Rozwinąć wyjaśnienia i ćwiczenia lekcji 12–16, potem pozostałe lekcje oraz zestawy fotografii |
| 2 | SJA · `no-sja-risikovurdering` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 89 | Po podestach przejść cały kurs i poprawić jego materiały |
| 3 | Verneombud i AMU · `no-verneombud-40` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 49 | Po SJA przejść cały kurs i poprawić jego materiały |
| 4 | Rusztowania i drabiny · `no-stillas-stiger-bruker` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 30 | Po Verneombud przejść cały kurs i poprawić jego materiały |
| 5 | Ochrona przed upadkiem · `no-fallsikring-teori` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 30 | Po rusztowaniach przejść cały kurs i poprawić jego materiały |
| 6 | Podstawowe HMS · `no-grunnleggende-hms` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 31 | Po ochronie przed upadkiem przejść cały kurs i poprawić jego materiały |
| 7 | HMS dla kierowników · `no-hms-for-ledere` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 30 | Po podstawowym HMS przejść cały kurs i poprawić jego materiały |
| 8 | Internkontroll · `no-internkontroll` | Wspólny czytnik, odbiór kursu otwarty | Dalsza redakcja | 30 | Po HMS dla kierowników przejść cały kurs i poprawić jego materiały |

Stan fotografii pochodzi z prywatnej bazy. Łącznie jest 339 zdjęć. Każda z 240 lekcji ma fotografię, a pięć lekcji osiąga minimum 20. Do minimum fotograficznego wszystkich lekcji brakuje 4461 odrębnych obrazów. Każde ujęcie ma odpowiadać konkretnej czynności lub pytaniu. Prace nad jednym kursem trwają przez kolejne uruchomienia aż do ukończenia zadań możliwych do samodzielnego wykonania.

Kod i ten rejestr zapisujemy w GitHub. Treść płatnych lekcji, pliki zdjęć i ich metryki pozostają w chronionej bazie. Przed redakcją lekcji zapisujemy jej wersję, a po zmianie sprawdzamy odczyt uczestnika. Odbiory wymagające człowieka mają osobny, jawny stan. Obowiązują AGENTS.md, COURSE_QUALITY_STANDARD.md oraz COURSE_REFERENCE_STILLAS.md, z uwzględnieniem późniejszych decyzji właściciela. Materiały norweskie korzystają z fotografii i zadań zgodnie z decyzją o wyłączeniu dotychczasowych animacji.

Pełny odbiór obejmuje rozwinięte treści, zestawy fotografii, pięć rund uczeń–nauczyciel–krytyk, faktyczny czas nauki, wymagane testy urządzeń i niezależną kontrolę ekspercką. Osiem ofert ma zamkniętą sprzedaż do pełnego odbioru. Po ukończeniu ośmiu kursów trzeba zapisać końcowy odbiór i zakończyć automatyzację.

Powtarzalne kontrole są w `scripts/test-norway-course-layout-browser.mjs`, `scripts/test-norway-stage-eight-browser.mjs` i testach SQL w `database/tests/20261211-norway-course-media.sql`. Prywatne pliki wejściowe do prób przeglądarkowych pobiera się ponownie z bazy po zmianie treści. Rejestr opisuje sprawdzone wyniki i otwarte zadania dla aktualnej wersji.

W opisie podestów zastąpiono 19 powtarzających się lub niedopasowanych celów w trzech językach. Baza potwierdza 30 różnych celów dla każdego języka. Siódma lekcja ma sześć rozwiniętych części wyjaśnienia, pełny przykład identyfikacji, omówienie rozbieżności, trzy ciekawostki i dwie konkretne wskazówki. Poprzednie i nowe wersje są w prywatnym rejestrze lesson_editorial_versions, odpowiednio pod rewizjami before/after-lift-goals-20261212-v1 oraz before/after-lift7-explained-20261212-v1 i before/after-lift8-explained-20261212-v1. Ósma lekcja ma siedem części z pełnymi obliczeniami dwóch bilansów, obciążenia części wysuwanej i niewiadomej masy paczki. Kontrole transakcyjne potwierdziły zakres zmian. Ponowny odczyt w trzech językach potwierdził nowe cele i oba rozwinięte opisy. W zalogowanej sesji na trenerki.com sprawdzono nowy plan 30 lekcji, przewijanie galerii, informację po błędnej odpowiedzi, poprawę odpowiedzi i przejście między lekcjami 7 oraz 8. Bieżące zadanie zaliczeniowe zachowało swoją pozycję. Wersja układu 17001622fb6e5d97d43fbb2ea02ca86297332eb9 została opublikowana i potwierdzona na żywo. Dodatkowa etykieta części wewnątrz lekcji rozróżnia licznik części od licznika całego kursu.

## Redakcja lekcji 9–11 · 12 grudnia 2026

Rozbudowano trzy lekcje podestów w PL, NB i EN. Każda wersja ma sześć części wyjaśnienia, pełny przykład, omówienie zmiany warunków, cztery kroki postępowania, trzy ciekawostki i dwie wskazówki. W lekcji 10 dodano ćwiczenie porządkowania czynności, a w lekcji 11 ćwiczenie wielokrotnego wyboru. Łącznie zapisano dziewięć wersji językowych i sześć nowych ćwiczeń. Treści są dostępne przez istniejący chroniony czytnik.

Przed zapisem sprawdzono rejestr wersji i aktualny main. Zapisu dokonano z blokadą transakcyjną oraz kontrolą aktualności rekordów. Poprzednie i nowe materiały są w prywatnym rejestrze pod rewizjami before-lift-9-11-depth-20261212-v1 i after-lift-9-11-depth-20261212-v1. Kontrola transakcyjna potwierdziła zakres zmienionych pól. Ponowienie zapisu ma zachować te same rewizje.

Odczyt na zarezerwowanym koncie QA w transakcji z wycofaniem potwierdził dziewięć wersji materiału i 45 kontroli zgodności pól. Test właściwego wyrażenia walidacji z komponentu LessonActivities objął 180 przypadków kolejności, niepełnych odpowiedzi i zestawów wyboru. Pełna kontrola chronionych mediów przeszła dla 339 fotografii oraz 720 wersji lekcji. Są to kontrole odczytu i logiki, a interakcje w przeglądarce dla tej redakcji pozostają do sprawdzenia. Pięć pełnych rund dydaktycznych, niezależny odbiór przez człowieka i pomiar czasu nadal mają stan otwarty.

Aktualne źródło bezpieczeństwa zweryfikowano 12 grudnia 2026 na stronie Arbeidstilsynet poświęconej użyciu personløfter. Materiały robocze i dane testowe pozostają po stronie prywatnej. Następne zadanie dotyczy lekcji 12–16 kursu podestów i kontroli nowych ćwiczeń w widoku kursanta.
