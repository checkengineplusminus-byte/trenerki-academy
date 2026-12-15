# Wirtualne uprawnienia Drive Academy — 14.12.2026

Sprawdzian gry jest dostępny z przycisku „Prawo jazdy”. Obejmuje dwa zadania techniczne na schemacie pojazdu, obowiązkową listę przygotowania, rzeczywiste stanowiska placu oraz losowaną połączoną trasę. Bank ma 120 odrębnych tras dla 16 kategorii i jest sprawdzany względem bieżącej geometrii nr 8. Kolejność odcinków, długość przejazdu, ukończenie placu, wymagany czas i zatrzymanie końcowe są warunkami zaliczenia. Ukryta karta i przerwy w zegarze powyżej 250 ms nie powiększają czasu. Powtórzenie błędu, istotny błąd drogowy, mandat lub wypadek przerywają próbę.

To sprawdzian wewnątrz gry, nie odwzorowanie wszystkich kryteriów państwowego egzaminu. Schematy są oryginalnymi rysunkami kontrolnymi, nie fotografiami każdego modelu. Wynik nie jest państwowym dokumentem, uprawnieniem ani kwalifikacją. Nie przyznaje punktów wymienialnych na kursy.

Zaliczenie zapisuje `game.licences[category]` w istniejącym zapisie konta: `status`, `testVersion`, `routeId`, `awardedAt`, `penaltyBaseline`, opcjonalnie `revokedAt`. Obecne API: `drivingLicence`, `hasDrivingLicence`, `drivingLicenceLabel`, `restoreDrivingLicences`, `awardDrivingLicence`. Statusy to `learning`, `licensed`, `revoked`. Zapis jest ograniczany do znanych kategorii i weryfikowanych pól. Automatyczne pytania kategorii są wyłączane po zaliczeniu. Zebranie 24 kolejnych punktów karnych po uzyskaniu danej kategorii odbiera ją w grze i przywraca naukę. Jest to jawna reguła gry; nie przedstawia procedury utraty rzeczywistego prawa jazdy.

Próba egzaminacyjna jest odizolowana od bieżącego przejazdu: nie zmienia jego pojazdu, współrzędnych, paliwa, misji, punktów ani mandatów. Wynik zapisuje się już po zaliczeniu, przed zamknięciem okna wyników. Przerwanie lub odświeżenie podczas niedokończonej próby wczytuje zachowany przejazd; samej niedokończonej próby nie wznawia. Powrót i rozpoczęcie nowej rundy zachowują zdobyte oraz odebrane kategorie.

Zapis klienta jest wystarczający do lokalnej progresji gry, lecz nie stanowi uprawnienia serwerowego do wypłat, portfela nagród ani wspólnych rozliczeń multiplayer. Takie decyzje nadal wymagają niezależnej weryfikacji serwera.

## Weryfikacja

`test-driving-practical-exam.mjs` wykonuje modelowo wszystkie 120 tras, kontrolę ciągłości i przekroju zadań, odmowę zaliczenia zbyt krótkiej próby, timeout i błędy techniczne, krytyczne błędy, pełną ścieżkę zdobycia uprawnień 16 kategorii, odtworzenie zapisu, utratę, ponowny egzamin, powrót pytań, odrzucenie uszkodzonego zapisu i izolację walut. Osobno prowadzi faktyczny oceniający kod placu przez wszystkie stanowiska 16 kategorii, w tym cofanie i ruszenie na wzniesieniu.

`test-driving-practical-browser.mjs` sprawdza prawdziwe kliknięcia i dotyk w Chromium na 390 i 1280 px: wejście, dwa trafienia, zakaz pominięcia przygotowania, plac, przerwanie i dokładny powrót do przejazdu. Odtworzenie zaliczenia, zapis przed zamknięciem wyniku, reload, wyłączenie pytań i odebranie kategorii mają osobny scenariusz przeglądarkowy. Tylko ten scenariusz używa jawnego modelowego wyniku przez most testowy w przechwyconym HTML. Most nie trafia do kodu produkcyjnego. Test interfejsu wyłącza pętlę rysowania gry w swojej kopii HTML, zachowując prawdziwe zdarzenia i natywne klatki przeglądarki. Nie mierzy FPS ani nie udaje fizycznego egzaminu trwającego 40 minut. Renderowanie i wydajność należą do oddzielnych testów gry.

Istniejący `test-driving-saved-journey.mjs` przeszedł po integracji zmian. Testów fizycznego telefonu i państwowego odbioru egzaminu nie wykonano.
