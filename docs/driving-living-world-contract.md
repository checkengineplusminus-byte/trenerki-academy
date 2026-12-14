# Driving Academy — trwały świat i jakość symulacji

Ustalenia właściciela z 14.12.2026, po odszukaniu wcześniejszej rozmowy z 04.12.2026 o żyjącym mieście. Ten dokument opisuje wymagania produktu i rozróżnia je od funkcji już dostępnych.

## Ciągłość wcześniejszych ustaleń

30.11.2026 ustalono logowanie, zapis punktów na koncie oraz dowolny kurs za 10 000 zweryfikowanych punktów. Saldo nagród i wymiana kursu wymagają kontroli serwera oraz jednej atomowej transakcji.

04.12.2026 opisano NPC z miejscem zamieszkania, pracą, kontem, wynagrodzeniem i pojazdem. Gospodarka obejmuje magazyny, warsztaty, targ i fizyczny transport towarów. Gracze mają spotykać się na mapie oraz przejmować zawody i przedsiębiorstwa NPC. Ówczesne deklaracje przygotowania 1000 mieszkańców dotyczyły nieopublikowanego prototypu. Nie są dowodem obecnego wdrożenia.

07.12.2026 ustalono polskie miasto lat 80., wspólną skalę obiektów i obsługę wszystkich 16 kategorii jazdy. 08.12.2026 wymagano jednej spójnej gry z rozbudową. W informacji z 13.12 egzamin praktyczny ze 120 trasami nadal był testowy.

## Wymagania jakościowe

Pojazdy, ludzie i budynki używają jednej skali świata w metrach. Model, kolor bazowy i tożsamość obiektu pozostają stałe między głównym widokiem, lusterkami, garażem oraz poziomami jakości. Odległość może ograniczać drobne detale. Widoczne sylwetki, rozmiary i ubrania pozostają zgodne.

Ruch wynika z prędkości i drogi: kontakt stóp z podłożem, rytm chodu, płynny skręt, obrót kół, koła skrętne i przegub przyczepy. Zatrzymanie nie zmienia ubioru ani modelu. Kolizja zależy od prędkości względnej, kierunku i masy; uszkodzenia pozostają zapisane i wpływają na dalszą obsługę auta. Odbicia i cienie są delikatne oraz dopasowane do oświetlenia. Wszystkie zmiany przechodzą kontrolę płynności na układzie PC i telefonu.

## Trwały rejestr świata

Każdy budynek, lokal, mieszkaniec i pojazd otrzymuje stały identyfikator. Rejestr łączy mieszkańca z domem/lokalem, gospodarstwem domowym, miejscem pracy, pojazdem, kontem i harmonogramem. Pojazd ma właściciela, rozmiary, miejsce postoju oraz trwały stan techniczny. Zmiana obszaru widoku i ponowne logowanie nie tworzą innych mieszkańców ani innego auta pod tym samym ID.

Świat ma ustaloną populację NPC i flotę. Liczba wynika z jawnego rejestru domów i mieszkań. Obecny wymóg przypisania mieszkańców do wszystkich lokali ma pierwszeństwo przed dawną roboczą liczbą 1000. Nowi użytkownicy serwisu dołączają jako osobne postacie. Jednocześnie renderuje się pobliskie obiekty, a stan pozostałych zachowuje wspólny zegar i rejestr.

## Prawo jazdy i praca

Uprawnienia są trwałym stanem przypisanym do konta i kategorii. Stan obejmuje naukę, zdane uprawnienia oraz ich utratę. Zaliczenie rzeczywistego egzaminu gry wyłącza automatyczne pytania na prawo jazdy dla zdobytej kategorii. Po utracie uprawnień za punkty wraca obowiązek nauki i ponownego zdawania. Zmiana pojazdu, odświeżenie strony i rozpoczęcie kolejnej sesji zachowują ten stan. Punkty karne, punkty treningowe, pieniądze gry i saldo nagród za kursy są osobnymi wartościami.

Praca dostępna po zdobyciu odpowiednich uprawnień ma konkretne zlecenie, wykonanie, wynagrodzenie i zapis rozliczenia. Warsztat przyjmuje konkretny uszkodzony pojazd z rejestru, wycenia naprawę i aktualizuje jego stan. Kolejne mechaniki obejmują zakupy, budowę, firmy i misje.

## Wspólna mapa

Zalogowani gracze widzą się i mijają w tym samym świecie. Wspólna sesja uzgadnia czas, tożsamość, pozycje, ruch NPC, zlecenia, kolizje i stan napraw. Rozliczenie zlecenia oraz przyznanie nagrody jest jednokrotne. Dane konta i saldo nagród podlegają kontroli serwera.

## Stan na 14.12.2026

W kodzie istnieją mapa, adresy i rejestr obiektów świata, ruch i procedury służb, misje szkoleniowe, garaż, zapis na koncie oraz oddzielny portfel nagród. Sam ten rejestr obiektów nie stanowi jeszcze kompletnego rejestru mieszkańców i gospodarstw domowych. W aktualnym produkcyjnym silniku brakuje pełnego cyklu uprawnień powiązanego z praktycznym egzaminem, wspólnej sesji graczy oraz kompletnej gospodarki pracy i warsztatów. Te elementy są zakresem dalszej implementacji zgodnie z tym dokumentem.

Zmiana bieżąca usuwa górny przycisk resetowania przejazdu. Wznowienie zapisanej jazdy ma zachowywać pozycję, punkty, mandaty, aktywną misję i wykonane misje. Przycisk zakończenia rundy pozostaje dostępny wyłącznie po faktycznym zakończeniu przejazdu. Odbiór wymaga testu ponownego wczytania na komputerze i w układzie dotykowym oraz zgodnego publicznego wydania.
