# Rejestr mieszkańców — API integracji

Moduł `public/academy/driving-residents.js` buduje skończoną, deterministyczną populację na podstawie `E.worldRegistry()`. Nie zawiera prawdziwych osób, kont graczy, haseł ani połączenia z bazą. Sam moduł nie uruchamia rysowania, nie modyfikuje fizyki ani HTML. Wspólny serwer, fizyczne trasy do pracy i wypłaty pozostają zadaniem integracji.

## Utworzenie i odczyt

W przeglądarce, po wczytaniu skryptu:

```js
// Twórz dopiero przy pierwszym otwarciu panelu świata. Zachowaj instancję.
const registry = TrenerkiDrivingResidents.create(E);
registry.metadata.counts; // residential_buildings, units, households, residents,
                          // workplaces, jobs, accounts, vehicles
registry.get(id);          // stały obiekt lub null
registry.units;            // lokale: building_id, household_id, adres, pozycja
registry.households;       // member_ids, vehicle_ids, unit_id, address
registry.residents;        // household_id, account_id, job_id, workplace_id,
                          // school_id, vehicle_id, appearance_seed, schedule
```

Node: `const Residents = require('./public/academy/driving-residents.js'); Residents.create(E)`. Można też przekazać już odczytaną tablicę `worldRegistry`, np. do diagnostyki bez powtórnego wykonywania kosztownego rejestru świata. Przy samej tablicy niedostępne specyfikacje pojazdów otrzymują oznaczone przybliżenia; produkcja powinna przekazywać silnik.

Tablice i rekordy bazowe są zamrożone. ID lokalu, gospodarstwa i mieszkańca wynika z istniejącego ID budynku oraz numeru lokalu/członka rodziny, bez globalnego losowania ani zależności od kolejności wejścia. Ubiór należy wyprowadzać z `appearance_seed` również w lusterkach i odległych poziomach jakości. Ruch kamery nie tworzy nowych postaci. Dodanie odległego domu zachowuje istniejące tożsamości.

## Jawne założenia dotyczące mieszkań

Silnik nie ma jeszcze rzeczywistych planów lokali. Rejestr wypełnia **każdy mieszkalny budynek** typu `gable`/`apartments` na działkach `home`, `farmstead`, `village`, `estate`, `centre` i `panel-estate`:

| Źródło | Przyjęta liczba lokali |
|---|---|
| `data.residential_units` w rejestrze świata | Wprost podana liczba, 1–1000 |
| Dom `gable` | 1 |
| Autorski pięciopiętrowy blok `panel-house` | 60: 6 klatek × 2 lokale × 5 kondygnacji |
| Pozostałe bloki `apartments` | 2–8 kondygnacji z wysokości / 3,1 m; 72% rzutu / 62 m², 2–24 lokale na kondygnację |

To parametry fikcyjnego świata, nie spis ludności ani udokumentowane rzuty budowlane. Każdy lokal ma jedno gospodarstwo 1–5 osób; starsze robocze ograniczenie 1000 NPC nie jest stosowane. `capacity_basis` na lokalu pozwala odróżnić plany jawne od założeń. Zmiana polityki generacji wymaga zmiany `generation_version` i jawnej migracji zapisów.

Praca jest przypisana do rzeczywiście zarejestrowanego obiektu usługowego, szkoły, sklepu, magazynu, stacji lub gospodarstwa. Są to symulowane stanowiska przypisane mieszkańcom, bez twierdzenia o liczbie faktycznych wakatów. Uczniowie mają szkołę, emeryci i osoby prowadzące dom mogą nie mieć pracy. Gospodarstwo może nie posiadać auta. **Nie tworzymy dodatkowych samochodów poza fizyczną flotą świata**, nie ustawiamy ich na drogach ani chodnikach. Pojazdy istniejącej floty otrzymują właściciela, model, kolor, wymiary w metrach i stan techniczny. Pozycje autobusów/ciężarówek to oznaczone referencje, nie bieżąca telemetria.

## Harmonogram i pobliscy mieszkańcy

```js
const pose = registry.atTime(residentId, worldSeconds);
const nearby = registry.near(x, y, 180, {
  time: worldSeconds, limit: 64, max_candidates: 2048
});
// nearby.residents: [{ resident, pose, distance }]
// nearby.truncated, examined, cells_visited
```

`worldSeconds` jest wspólnym czasem symulacji od poniedziałku, nie czasem urządzenia. Tydzień obejmuje dom, naukę/pracę i dwa okresy dojazdu z deterministycznymi przesunięciami. Harmonogram liczy się bez odtwarzania wszystkich pominiętych klatek i bez samoczynnego naliczania wypłat.

Podczas dojazdu `requires_route=true`, `position_basis='departure-endpoint'`: zwracana jest pozycja wyjściowa. To **nie jest** liniowy ruch przez budynki ani potwierdzona przejezdna trasa. Adapter musi zapewnić rzeczywistą trasę silnika, zanim zacznie animować przemieszczenie. Poza okresem dojazdu jest to zaplanowana pozycja budynku, nie widoczny pieszy na chodniku. Do renderowania należy użyć istniejących podejść i ścieżek.

Zapytania używają gotowej siatki położeń domu/pracy/szkoły. Maksymalny promień wynosi 1024 m, liczba wyników 256, a liczba sprawdzonych kandydatów 8192. Domyślnie 64 wyniki i 4096 kandydatów. Po przekroczeniu budżetu/limitu wyników `truncated=true`; kolejność wyniku jest deterministyczna według odległości i ID. Przy wyczerpanym budżecie nie obiecujemy globalnie najbliższych NPC. Nie wywołuj budowania populacji ani zapytania o całym świecie w każdej klatce. Do panelu wystarczy odświeżenie co kilka sekund albo po zmianie widocznego obszaru.

## Trwałość i oddzielne salda

```js
registry.setVehicleState(vehicleId, {
  damage: 0.6, fuel_litres: 12, odometer_km: 2500,
  condition: 'in_workshop' // operational | damaged | in_workshop
});
registry.vehicleTechnical(vehicleId);
registry.setAccountBalance(npcAccountId, 125000);
registry.accountBalance(npcAccountId);
const checkpoint = registry.snapshot();
const sameWorld = TrenerkiDrivingResidents.create(E, {snapshot: checkpoint});
// lub registry.restore(checkpoint)
```

Zapis zawiera tylko zmienione salda NPC i stan techniczny pojazdów, wersje oraz fingerprint katalogu; bez całej populacji. Pusty zapis ma poniżej 200 bajtów, jedna zmieniona osoba i auto poniżej 600. Integrator ma istniejący limit zapisu przejazdu (60 KB): kontroluj rozmiar i przy większym świecie przechowuj te delty osobno, zamiast po cichu ucinać stan. Sam moduł nie zapisuje do `localStorage` ani Supabase.

`game-credit` to fikcyjna jednostka gry, wartości są całkowitymi setnymi częściami. Nie są to historyczne płace w złotówkach, pieniądze gracza, punkty karne/treningowe ani portfel nagród za kursy. API salda dotyczy wyłącznie `npc_simulated_account`. Zlecenia i nagrody gracza wymagają niezależnej autoryzacji serwera. Moduł nie wypłaca wynagrodzeń za samo przesunięcie zegara i nie oferuje zabezpieczeń multiplayer.

Restore jest atomowy: waliduje strukturę, zakresy i duplikaty, odrzuca nieobsługiwaną wersję, a po błędzie zachowuje poprzedni stan. Znane identyfikatory zachowują delty po dodaniu domów; usunięte ID są pomijane i raportowane. `catalog_changed` informuje o zmianie katalogu. Techniczne uszkodzenia bazowe są początkowo symulowane jako zero; adapter musi wczytać rzeczywiste `parkedDamage` i aktualizować rejestr po kolizji/naprawie. Nie zastępuj istniejącego stanu szkód zerami.

## Weryfikacja

`node scripts/test-driving-residents.mjs` sprawdza wszystkie mieszkalne budynki aktualnej mapy, spójność dom–lokal–rodzina–konto–praca–pojazd, pełną flotę, deterministyczność po ponownym utworzeniu i przestawieniu wejścia, dojazdy/weekend, ograniczone zapytania, zapis/restore uszkodzeń i salda oraz odrzucenie uszkodzonych zapisów bez częściowej zmiany stanu. Są to testy symulacji/Node oraz interfejsu przeglądarkowego w VM; nie potwierdzają jeszcze widocznego ruchu NPC, urządzeń fizycznych, serwera ani publikacji.

Wykonane 14.12.2026 na bazie `0b52b987`: PASS; 5266 budynków mieszkalnych, 21208 lokali i gospodarstw, 63616 mieszkańców/kont, 1050 miejsc pracy, 32790 przypisanych stanowisk i 2977 pojazdów. 64 zapytania z limitem 2048 kandydatów sprawdziły łącznie 80667 kandydatów, bez przekroczenia limitu w żadnym zapytaniu. Pojedyncza zmiana salda i auta: 292 bajty zapisu. Tworzenie katalogu jest kosztowne (około 7–10 sekund na współdzielonym runnerze), dlatego musi być leniwe, jednorazowe i poza pętlą renderowania; pomiar nie jest testem płynności fizycznego telefonu. Szybkie sprawdzenie małych scenariuszy: `node scripts/test-driving-residents.mjs --fixtures-only`, również PASS po poprawce migracji ze zmniejszonego katalogu.
