# AGENTS.md — TRENERKI Academy

**Nadrzędne, obowiązkowe kryteria dla wszystkich kursów Trenerki.com, nowych i istniejących** znajdują się w [docs/COURSE_QUALITY_STANDARD.md](docs/COURSE_QUALITY_STANDARD.md). Traktuj je jako warunek przyjęcia pracy, a nie sugestię.

Stosuj też [wzorzec dydaktyczny Stillas potwierdzony przez Adriana 11.12.2026](docs/COURSE_REFERENCE_STILLAS.md): rozbudowana baza wiedzy, własne obrazy powiązane z pytaniami, zadania SJT, omówienia i ciąg egzaminów działów zakończony egzaminem końcowym. To odniesienie dla wszystkich kursów, a nie potwierdzenie odbioru.

**Zdjęcia i okładki dla Trenerki generujemy wyłącznie w ChatGPT, narzędziem `image_gen`.** Decyzja Adriana ponownie potwierdzona 04.12.2026. Nie korzystaj do generowania zdjęć z fal.ai, Runway, vidIQ ani innych zewnętrznych programów, modeli czy usług. Nie zmieniaj tego narzędzia ani nie kieruj Adriana do doładowania innego generatora bez jego wyraźnej zmiany tej zasady. Dotyczy to wszystkich krajów, języków, kursów i elementów strony. Pochodzenie i dowód wygenerowania zapisuj wyłącznie w dokumentacji redakcyjnej. Sam napis „generated_inhouse” nie potwierdza zgodności.

Przed każdą pracą nad stroną, katalogiem, kursem lub symulatorem sprawdź także rozdział „Zasady całej strony i odbiór materiałów wizualnych” w tym samym standardzie. Wszystkie obrazy, okładki, filmy, miniatury i animacje muszą być bez widocznych ludzkich twarzy, również w tle i odbiciach. Sprawdź gotowy materiał przed wydaniem. W głównym katalogu Driving Academy jest zwykłą kartą bez dodatkowego banera i skrótu do symulatora. Nowe elementy spoza zlecenia wymagają uzgodnienia.

Podczas pisania, aktualizacji i przeglądu każdej lekcji zastosuj stałą checklistę z tego standardu. Ucz od podstaw na różnorodnych przykładach z życia. Wymagane są fotorealistyczne zdjęcia wygenerowane dla Trenerki (minimum 20 różnych na lekcję oraz 20 na etap), realistyczne animacje i pięć pełnych rund uczeń → nauczyciel → krytyk przed oficjalnym wydaniem lekcji. Sprawdzaj faktyczne media i dowody przejścia, nie tylko liczniki. Dane o produkcji zapisuj po stronie redakcji.

Nie wolno opublikować nowego płatnego kursu bez minimum 8 godzin faktycznej nauki, 30 dopracowanych lekcji, 8 etapów ze sprawdzeniem wiedzy, ciekawostek i zadania domowego na każdej lekcji, realnej praktyki, przetestowanych pytań i kompletnego procesu dyplomu.

**Na końcu każdej realizacji zastosuj standardowe testy:** 10 środowisk, 5 perspektyw eksperckich, 64 scenariusze adversarialne, pełne przejście od startu do certyfikatu, testy bezpieczeństwa i regresji. W raporcie odróżniaj testy faktycznie wykonane od symulowanych. Jeśli nie są zaliczone, kurs pozostaje draft / published=false.

Chroń dotychczasowe postępy i zakupy, nie uruchamiaj automatycznych migracji niszczących dane, nie wynoś płatnych materiałów do publicznego repozytorium. W sprawach AI, prawnych, podatkowych i innych dynamicznych sprawdzaj aktualne źródła, unikaj obietnic „uprawnień”. Polska i PLN są rynkiem startowym.


## Koszty publikacji — decyzja Adriana 10.12.2026

Expo Starter 19 USD/miesiąc. Nie uruchamiać płatnych Expo Workflows (`eas workflow:run`, `.eas/workflows`), dodatkowo płatnych runnerów, buildów poza limitem ani innych płatnych usług bez uprzedniej zgody Adriana. Publikacja web wyłącznie bezpośrednim `eas deploy` po lokalnym eksporcie na standardowym, bezpłatnym runnerze GitHub Actions publicznego repozytorium. Nie omijać testów ani braku EXPO_TOKEN płatnym mechanizmem. Nie umieszczać tokenów w kodzie lub logach. Brak autoryzacji, niezaliczone testy lub ryzyko opłat zatrzymują publikację; zgłosić konkretną blokadę i nie raportować wydania bez weryfikacji live.
