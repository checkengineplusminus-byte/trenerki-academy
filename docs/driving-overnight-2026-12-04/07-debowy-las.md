# Dębowy Las i bilans nocnych jazd, 4 grudnia 2026

**Osiem wyjazdów od 00:00 do 07:00 dało 160 004,405 m.** Z ręcznie zleconym przejazdem w Owidzu przed północą było to **180 005,190 m**. Do sumy weszła jedna zakończona jazda z każdej miejscowości. W Owidzu przyjęto ostatni udokumentowany przejazd przed północą, 20 000,785 m. Odcinki wznowione z checkpointów, manewry i powtórki diagnostyczne nie powiększają wyniku. [Zapis z Owidzu](owidz-trasa.json).

| Godzina | Start | Kierunek | Odometr w metrach | Wynik przejazdu zaliczonego do sumy |
|---|---|---|---:|---|
| 00 | [Wierzbica](00-wierzbica.md) | południe | 20 000,891 | Bez kolizji |
| 01 | [Zielone Wzgórza](01-zielone-wzgorza.md) | wschód | 20 000,497 | Bez kolizji |
| 02 | [Jasny Brzeg](02-jasny-brzeg.md) | południe | 20 000,897 | Bez kolizji, dwa naruszenia przy wyprzedzaniu |
| 03 | [Kalinów](03-kalinow.md) | wschód | 20 000,104 | Bez kolizji |
| 04 | [Borki](04-borki.md) | zachód | 20 000,290 | Jeden kontakt z Fiatem 125p |
| 05 | [Nowe Łąki](05-nowe-laki.md) | południe | 20 000,934 | Bez kolizji |
| 06 | [Sosnowe Pole](06-sosnowe-pole.md) | zachód | 20 000,235 | Bez kolizji |
| 07 | Dębowy Las | wschód | 20 000,557 | Bez kolizji i kar |

W Borkach Fiat nadjechał od tyłu. Zapis nie pozwala rozstrzygnąć, który pojazd zmienił tor w chwili kontaktu. W Jasnym Brzegu gra odnotowała zbyt mały odstęp od rowerzysty i jazdę lewym pasem. Powtórki po poprawkach w obu miejscowościach zakończyły się bez kolejnych naruszeń.

Na mapie po tej serii można rozpoznać Wierzbicę po kiosku Ruchu, Zielone Wzgórza po niewielkim cmentarzu, Jasny Brzeg po przydrożnym słupie z motywem fali, a Borki po tablicy szlaków. Kościoły w Kalinowie, Nowych Łąkach i Dębowym Lesie mają odpowiednio galerię dzwonnicy, rozetę i drewniane belkowanie. Przy Drodze Leśnej w Sosnowym Polu stoi malowany ul. Publiczny telefon pozostał w Owidzu.

## Przejazd o 07:00

Samochód kat. B pojechał Drogą Dolinną na wschód przez Sportową, Wschodnią i rondo obwodnicy, dalej przez połączenia z Szosą Żuławską i Drogą Żwirową. Sterowanie klawiaturą, ruch NPC, kamera i fizyka działały przez cały przejazd w jednej sesji Chromium. Licznik oraz końcowe współrzędne zgadzają się z checkpointem. Ślad zawiera 398 próbek i 104 odcinki drogi. Największa zmiana pozycji między pomiarami wyniosła 3,17 m. Rejestr błędów JavaScript jest pusty. [Ślad](07-survey.json) · [Checkpoint](07-checkpoint.json) · [Meta](07-meta.jpg) · [Zbliżenie z samochodu](07-kamera.jpg).

Na Sportowej pierwsze cztery nieudane skręty rozpoczęto na czerwonym świetle. Po rozpoczęciu manewrów na zielonym wszystkie 16 skrętów na Sportowej i Wschodniej zakończyło się na wybranej drodze. Kolejne 39 manewrów na pobliskich wlotach również przebiegło poprawnie. Te izolowane próby geometrii używały fizyki pojazdu bez losowego ruchu. Na dodatkowym podjeździe do ronda widoczne były wyspa, linia ustąpienia, znaki C-12, A-7 i ograniczenie do 30 km/h. [Widok ronda](07-rondo.jpg) · [Wytyczne projektowania skrzyżowań i rond](https://www.gov.pl/web/infrastruktura/wrd-30-skrzyzowania-i-wezly).

**Objazd i jednoślady.** Przy 1520,585 m kierowca testowy stał ponad trzy minuty czasu gry. Rowerzysta obok tylnego zderzaka znajdował się w buforze bezpieczeństwa, chociaż auto mogło oddalić się od niego do przodu. Zmieniono sprawdzanie odstępu na objeździe. Po wznowieniu od dokładnie tego samego miejsca samochód ruszył. W dalszej jeździe próbnej przy około 9422 m zarejestrowano dwa kontakty z tym samym motocyklem SHL. Przy pierwszym odległość boczna między środkami pojazdów zmalała z 2,3 do 1,5 m. Drugi kontakt nastąpił po obsłudze pierwszego zdarzenia. Kierowca sprawdza teraz również margines boczny motocykli i motorowerów. Powtórka z pierwotnego zapisu objazdu osiągnęła 20 000,009 m bez kontaktów i kar. W osobnej próbie dwie lawety zabrały oba wraki i przejechały po ponad 500 m. Ich obrysy nie zetknęły się przez 1500 wspólnych klatek. [Objazd](07-objazd.jpg) · [Zapis do wznowienia](07-objazd-checkpoint.json) · [Manewry i zapis kontaktów](07-manewry.json).

**Detal miejscowości.** Istniejąca wieża kościoła w Dębowym Lesie otrzymała jasne wypełnienie i ciemne, ukośne drewniane belki. Na mapie jest jedna wieża z tym wzorem. [Widok z dojazdu](07-kosciol.jpg).

**Publikacja potwierdzona.** Publiczny ekran jazdy wskazuje wydanie `5ad4a875f943` z silnikiem `b2d07798f728`. Pobrana strona i silnik odpowiadają przetestowanym plikom. Mobilne Chromium potwierdziło działanie gazu dotykowego, jedną wieżę z belkowaniem i zero błędów JavaScript. Wszystkie jazdy odbyły się na osobnych zapisach testowych. Nocny cykl zakończono po ósmej miejscowości. [Gra](https://trenerki.com/driving) · [Kod wydania](https://github.com/checkengineplusminus-byte/trenerki-academy/commit/9bb1675fa829f3bb92bb333e23606a5b107ba62d).
