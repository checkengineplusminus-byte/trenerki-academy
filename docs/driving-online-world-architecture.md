# TRENERKI DRIVE — kierunek rozwoju: żywy świat szkoleniowy online

Status: decyzja architektoniczna właściciela projektu, 7 grudnia 2026. Nie oznacza wydania multiplayera. Zachować obecny działający tryb offline/single-player.

## Niezmienne założenia

- Polska, stylistyka lat 80. i początku 90.; polska motoryzacja, ubrania, architektura, infrastruktura i obyczaje. Przepisy i treści szkoleniowe mają odpowiadać aktualnym polskim wymogom, a nie historycznym przepisom.
- Jedna logiczna mapa 100 × 100 km, wspólny czas, pogoda, ruch i zdarzenia. Świat nie resetuje się przy logowaniu; stabilne identyfikatory encji, geometrii i stanu.
- Rzeczywiści gracze współdzielą przestrzeń z NPC. Nie przedstawiać NPC jako prawdziwych graczy.
- Gracz posiada awatar, może wysiąść, chodzić, wrócić do pojazdu, wchodzić w dozwolone interakcje, zmieniać odzież i wykonywać czynności poza autem.
- Celem jest nauka bezpiecznej jazdy, odpowiedzialności i ratowania życia, nie nagradzanie niebezpiecznych zachowań.
- Wirtualne prawo jazdy, egzamin, zawody i certyfikaty są wewnątrz gry; nie są państwowymi uprawnieniami ani kwalifikacjami medycznymi.

## Wersjonowanie i ochrona zasobów

Supabase, migracja 20261207151429, ma osobny katalog:
- ta_drive_asset_releases — historia commitów;
- ta_drive_asset_blobs — deduplikowane treści UTF-8 i sprawdzane sumy Git SHA-1/SHA-256;
- ta_drive_asset_release_files — przypisanie plików do wersji;
- ta_drive_model_versions — stabilny identyfikator logiczny, wersja, typ, specyfikacja i źródło.

Pierwszy snapshot: 6da9c1ab0a04036ea9b916dc5b787d1b07f2a2b0, pięć plików, 55 wariantów pojazdów, rodziny proceduralne ludzi i zwierząt. Sprawdzono integralność wszystkich pięciu plików oraz brak odczytu i zapisu przez użytkowników aplikacji. Nie nadpisywać starych wersji. Identyfikatory istniejących pojazdów i indeksy legacy pozostają zgodne; przed zmianą kolejności nadać i zmigrować jawne stabilne ID. Nowe zasoby otrzymują osobny model_id, wersję, wymiary i metadane. Przy większych binarnych modelach/teksturach używać wersjonowanego Storage z manifestem, sumą kontrolną i politykami, a nie wielkich blobów SQL.

Dalszy proces: przed publikacją zmian modeli utrwalić źródła w Git i dodać nową wersję do archiwum. Generator SQL: node scripts/drive-archive-sql.mjs TRUSTED_COMMIT > drive-archive.sql; zatwierdzony operator wykonuje SQL w docelowym Supabase, następnie weryfikuje liczby plików, sumy kontrolne i zgodność katalogu. Nigdy nie przekazywać klucza service_role do przeglądarki. Migracja schematu: database/patches/20261207_drive_asset_archive.sql. Generator nie łączy się z bazą. Automatyczne połączenie archiwizacji z CI/wydaniem i archiwum wszystkich tekstur oraz danych binarnych pozostają do wdrożenia. Zachować kopie Git oraz niezależną kopię bazy; wykonać próbę odtworzenia przed uznaniem pełnego backupu za gotowy.

## Etapy realizacji

1. Stabilne zasoby: dopracowanie modeli samochodów, pieszych i zwierząt, realna skala, oddzielne elementy (koła, drzwi, szyby, wnętrze), ubrania i animacje. Każdy model ma stabilne ID, wersję i zgodne kolizje.
2. Awatar poza autem: wejście i wyjście z zatrzymanego pojazdu, animacje drzwi, chodzenie, kamera, kolizje, inwentarz, interakcje. Zachowanie pozycji auta i gracza przy ponownym logowaniu.
3. Multiplayer: konto i awatar, serwer autorytatywny, strefy przestrzenne i filtrowanie pobliskich encji; Realtime jako warstwa komunikacji, nie baza zapisywana w każdej klatce. PostgreSQL przechowuje trwałe checkpointy, misje, własność i historię zdarzeń. Ruch NPC i zdarzenia liczone raz przez właściciela strefy. Synchronizacja czasu, ponowne połączenie, ochrona przed duplikacją encji, oszustwami i utratą postępu. Widoczność ograniczona do obszaru gry; nie transmitować realnej lokalizacji graczy.
4. Życie codzienne: warsztat, wulkanizacja, przebite koło, bezpieczne zatrzymanie, oznakowanie miejsca awarii, wymiana koła jako szkoleniowa interakcja, tankowanie, parking, stacje, zakupy, prace i komunikacja. Realistyczne konsekwencje i bezpieczne scenariusze.
5. Ratowanie życia: rozpoznanie zagrożenia, zabezpieczenie miejsca, wezwanie pomocy, ćwiczenia oceny stanu poszkodowanego, RKO/AED, pomoc w oczekiwaniu na służby, bezpieczny trening. Scenariusze i oceny po weryfikacji medycznej według aktualnych wytycznych, z odpowiednimi informacjami o ograniczeniach symulacji. Nie pozycjonować gry jako zamiennika praktycznego kursu.
6. Kariery: wirtualny egzamin i kategorie, pracownik warsztatu, kierowca autobusu, ciężarówki, taksówki, lawety, karetki i pojazdów służb. Warunki dostępu wynikające z ukończonych szkoleń w grze. Misje wieloosobowe, np. świadek zdarzenia zgłasza potrzebę pomocy, gracz-służba przyjmuje zlecenie, inni bezpiecznie udostępniają drogę.
7. Bezpieczna społeczność: pseudonimy, zgłaszanie i blokowanie, moderacja, ograniczenia spamu i nękania, prywatność, kontrole uprawnień, bezpieczny tryb dla młodszych graczy. Zasady interakcji z graczami i pojazdami ograniczają celowe utrudnianie nauki.
8. Odbiór: regresja single-player i multiplayer, zgodność modelu z katalogiem, test dwóch i większej liczby klientów, synchronizacja zdarzeń, utrata połączenia, ponowne logowanie, bezpieczeństwo RLS, wydajność telefon/PC, weryfikacja scenariuszy edukacyjnych oraz publicznej wersji. Nie oznaczać etapów jako wykonanych przed testem.

## Granice obecnego etapu

Zapisano schemat i pierwsze archiwum źródeł. Nie zmieniano postępu użytkowników, ich portfeli ani kont. Nie utworzono jeszcze tabel sesji multiplayer, autorytatywnego serwera, systemu chodzenia ani systemu zawodów. Zapis proceduralnych generatorów nie jest tym samym co osobny binarny mesh każdego wariantu postaci; istniejąca geometria pozostaje odtwarzalna z utrwalonego kodu. 
