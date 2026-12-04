# Jasny Brzeg, 4 grudnia 2026, godz. 02:00

**20 000,897 m na liczniku, bez kolizji.** Z południowego wylotu Jasnego Brzegu Drogą Regionalną 4 przez połączenia z Szosą Łąkową i Drogą Polną. Samochód kategorii B był sterowany klawiaturą w nocnym Chromium z ruchem, kamerą i fizyką gry. To jeden ciągły przejazd na końcowej wersji gry. Zapis zawiera 332 próbki położenia na 57 odcinkach. Największa zmiana pozycji między odczytami wyniosła 4,42 m. Do bilansu nocy wchodzi tylko ten przejazd. [Ślad i zdarzenia](02-survey.json) · [Checkpoint](02-checkpoint.json) · [Meta](02-meta.png).

## Zachowanie na drodze

- W pierwszej jeździe przy 17,317 km auto testowe jechało 29 km/h, a pojazd ratunkowy zbliżał się od tyłu. W ostatniej próbce dzieliło je wzdłuż drogi 7 m, a pojazd ratunkowy nadal jechał 83 km/h. W próbie porównawczej na łączeniu odcinków pojazd ratunkowy zjeżdżał jednorazowo o 2,7 m w stronę zajętego pasa. Teraz utrzymuje odstęp boczny na kolejnych odcinkach i uwzględnia prędkość poprzedzającego pojazdu przy powrocie. Odtworzony manewr zakończył się bez kontaktu.
- Na liczonym przejeździe kierowca testowy dostał ostrzeżenia przy 5,030 km za odstęp od rowerzysty i przy 5,040 km za jazdę lewym pasem. W osobnym przejeździe uzyskał 20 000,900 m bez kolizji i naruszeń. Zaostrzono hamowanie przy rowerzyście, gdy samochód jeszcze nie uzyskał odstępu bocznego.
- W próbach dodatkowych kierowca wyjechał na pobocze przy Szosie Łąkowej. Przy obsłudze innego zdarzenia podjechał zbyt szybko do osoby zabezpieczającej miejsce. Jedna kolumna przez ponad trzy minuty czasu gry stała na otwartym objeździe. Po wznowieniu z zapisanych współrzędnych i odometru kierowca mógł kontynuować zwykłymi kontrolkami. Usprawniono śledzenie strzałek objazdu. Dwie serie wznowień dotarły do 20 km, z czterema i 7 kontaktami. Ich dystansu nie dodano do wyniku. Płynność przejazdu w gęstym ruchu i odstęp od ekipy nadal wymagają kontroli.
- W odrębnej próbie fizyki na tej samej drodze stały dwa wraki oddalone o 32 m. W 1500 kolejnych klatkach obie lawety były obecne, ich obrysy nie nałożyły się, a obie odjechały z załadowanymi samochodami. Przejścia tego scenariusza nie doliczono do odometru.

[Zapis kolizji i prób porównawczych](02-proby.json)

## Skrzyżowania i otoczenie

35 z 35 dodatkowych skrętów z różnych wlotów zakończyło się na wybranej jezdni bez zjazdu poza nią. W widoku kierowcy na Południowej widać wyspę ronda, linię ustąpienia i oznakowanie C-12 oraz A-7. Na wiejskim wylocie przy drodze stoi jeden piaskowcowy słup ze znakiem fali. Stoi 11 m od osi jezdni. [Nocny widok ronda](02-rondo.png) · [Kamień z samochodu](02-kamien.png).

W teście starych zapisów uwzględniono dalsze podziały ulic po wersji 5 mapy. Wszystkie 468 sprawdzonych migracji pozycji, celu misji i ruchu przeszło. [Wytyczne projektowania skrzyżowań i rond](https://www.gov.pl/web/infrastruktura/wrd-30-skrzyzowania-i-wezly) · [Znaki C-12 i A-7, § 36](https://eli.gov.pl/api/acts/DU/2019/2310/text.html).

## Publikacja

Wersja strony gry `6de611b2257f`, silnik `f39b2eeb9943`. Sprawdzono pliki pod publiczną domeną, odsyłacz na ekranie jazdy i przyspieszenie samochodu po dotknięciu gazu w mobilnym Chromium. Próby korzystały z odizolowanych zapisów. [Gra](https://trenerki.com/driving) · [Zmiana na main](https://github.com/checkengineplusminus-byte/trenerki-academy/commit/8023889132d6be800b0f677931b12eb40c59fadd).
