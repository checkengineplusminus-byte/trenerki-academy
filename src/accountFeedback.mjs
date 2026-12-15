// Only authored feedback may be shown verbatim. Provider errors are translated
// to safe, actionable messages instead of exposing raw service responses.
export class AccountFeedbackError extends Error {
 constructor(message){super(message);this.name='AccountFeedbackError';}
}

export function accountEmail(value){
 const email=String(value||'').trim().toLowerCase();
 if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  throw new AccountFeedbackError('Wpisz prawidłowy adres e-mail.');
 return email;
}

export function accountErrorMessage(error){
 if(error instanceof AccountFeedbackError)return error.message;
 const code=String(error?.code||'');
 const messages={
  invalid_credentials:'Nieprawidłowy e-mail lub hasło. Sprawdź wpisane dane lub wybierz „Nie pamiętam hasła”.',
  email_not_confirmed:'Potwierdź adres e-mail w wiadomości od TRENERKI Academy. Możesz wysłać potwierdzenie ponownie poniżej.',
  over_email_send_rate_limit:'Zbyt wiele prób wysłania wiadomości. Odczekaj chwilę i spróbuj ponownie.',
  over_request_rate_limit:'Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.',
  same_password:'Nowe hasło musi różnić się od poprzedniego.',
  weak_password:'Wybierz silniejsze hasło. Użyj co najmniej 8 znaków.',
  otp_expired:'Link wygasł lub został już użyty. Poproś o nową wiadomość.',
  invalid_link:'Nie udało się potwierdzić linku z wiadomości. Poproś o nowy link.',
  session_not_found:'Sesja wygasła. Zaloguj się ponownie lub poproś o nowy link zmiany hasła.',
  unexpected_failure:'Nie udało się wykonać operacji. Spróbuj ponownie za chwilę.',
 };
 if(messages[code])return messages[code];
 const raw=String(error?.message||'');
 const legacy={
  'Error sending recovery email':'Nie udało się wysłać wiadomości do zmiany hasła. Spróbuj ponownie za chwilę.',
  'Email rate limit exceeded':messages.over_email_send_rate_limit,
  'Invalid login credentials':messages.invalid_credentials,
  'New password should be different from the old password.':messages.same_password,
  'Auth session missing!':messages.session_not_found,
 };
 if(legacy[raw])return legacy[raw];
 if(error?.name==='AuthRetryableFetchError'||error?.name==='TypeError'&&/fetch|network|load failed/i.test(raw))
  return 'Nie udało się połączyć. Sprawdź internet i spróbuj ponownie. Wpisane dane pozostają w formularzu.';
 return 'Nie udało się wykonać operacji. Spróbuj ponownie. Jeśli problem się powtarza, otwórz Pomoc i wsparcie.';
}

// Localize the existing safe, authored form copy only on Norway routes.
// Default Polish strings stay unchanged, including password and gift flows.
const norwayLabels = new Map([
 ["← Wszystkie kursy", ["← Alle kurs", "← All courses"]],
 ["Konto prywatne", ["Privatkonto", "Personal account"]],
 ["Dla firm", ["For bedrifter", "For businesses"]],
 ["TRENERKI ACADEMY · TWOJE KONTO", ["TRENERKI ACADEMY · DIN KONTO", "TRENERKI ACADEMY · YOUR ACCOUNT"]],
 ["Twój profil", ["Din profil", "Your profile"]],
 ["Rozpocznij naukę.", ["Opprett konto", "Create an account"]],
 ["Witaj ponownie!", ["Velkommen tilbake!", "Welcome back!"]],
 ["Odzyskaj konto", ["Tilbakestill passordet", "Reset your password"]],
 ["Ustaw nowe hasło", ["Velg et nytt passord", "Set a new password"]],
 ["Jesteś zalogowany", ["Du er logget inn", "You’re signed in"]],
 ["Kontynuuj do kursu →", ["Fortsett til kurset →", "Continue to course →"]],
 ["Otwórz Moje kursy →", ["Åpne Mine kurs →", "Open My courses →"]],
 ["Moje kursy →", ["Mine kurs →", "My courses →"]],
 ["Ustawienia profilu →", ["Profilinnstillinger →", "Profile settings →"]],
 ["Moje dyplomy →", ["Mine kursbevis →", "My certificates →"]],
 ["Przeglądaj kursy →", ["Se alle kurs →", "Browse courses →"]],
 ["Wyloguj się", ["Logg ut", "Sign out"]],
 ["Zmień hasło bez ponownego logowania", ["Endre passord uten å logge inn på nytt", "Change password without signing in again"]],
 ["Ustaw nowe hasło, powtórz je w drugim polu i zapisz. Następnie zalogujesz się ponownie.", ["Skriv inn det nye passordet i begge feltene og lagre. Logg deretter inn på nytt.", "Enter your new password in both fields and save it. Then sign in again."]],
 ["Wpisz adres e-mail użyty przy zakładaniu konta. Wyślemy instrukcję zmiany hasła. Sprawdź również folder SPAM.", ["Skriv inn e-postadressen du brukte da du opprettet kontoen. Vi sender deg en lenke for å endre passordet. Sjekk også søppelpost.", "Enter the email address you used to create your account. We’ll send you a password reset link. Check your spam folder too."]],
 ["Zaloguj się lub utwórz konto. Po zalogowaniu wrócisz do wybranego kursu i zobaczysz jego cenę oraz przycisk zakupu.", ["Logg inn eller opprett en konto. Du kommer tilbake til det valgte kurset og kan se prisen før du betaler.", "Sign in or create an account. You’ll return to the course you selected and see the price before paying."]],
 ["Zaloguj się, aby wrócić do swoich kursów norweskich.", ["Logg inn for å fortsette på dine norske kurs.", "Sign in to continue your Norwegian courses."]],
 ["Imię i nazwisko", ["Fullt navn", "Full name"]],
 ["Adres e-mail", ["E-postadresse", "Email address"]],
 ["Nowe hasło", ["Nytt passord", "New password"]],
 ["Hasło", ["Passord", "Password"]],
 ["Hasło (minimum 8 znaków)", ["Passord (minst 8 tegn)", "Password (at least 8 characters)"]],
 ["Nowe hasło (min. 8 znaków)", ["Nytt passord (minst 8 tegn)", "New password (at least 8 characters)"]],
 ["Ukryj hasło", ["Skjul passord", "Hide password"]],
 ["Pokaż hasło", ["Vis passord", "Show password"]],
 ["Powtórz nowe hasło", ["Gjenta det nye passordet", "Confirm new password"]],
 ["Sprawdź link ponownie", ["Sjekk lenken på nytt", "Check link again"]],
 ["Przetwarzanie…", ["Vent litt…", "Please wait…"]],
 ["Załóż konto", ["Opprett konto", "Create account"]],
 ["Zaloguj się", ["Logg inn", "Sign in"]],
 ["Wyślij link", ["Send lenke", "Send link"]],
 ["Zmień hasło", ["Endre passord", "Change password"]],
 ["Wyślij ponownie za ", ["Send på nytt om ", "Resend in "]],
 ["Wyślij ponownie potwierdzenie e-mail", ["Send bekreftelsesmeldingen på nytt", "Resend confirmation email"]],
 ["Wróć do profilu", ["Tilbake til profilen", "Back to profile"]],
 ["Wróć do logowania", ["Tilbake til innlogging", "Back to sign-in"]],
 ["Mam już konto — zaloguj", ["Har du allerede en konto? Logg inn", "Already have an account? Sign in"]],
 ["Utwórz nowe konto", ["Opprett ny konto", "Create a new account"]],
 ["Nie pamiętam hasła", ["Glemt passord?", "Forgot password?"]],
 ["TRENERKI oferuje autorskie kursy i autorskie dyplomy potwierdzające naukę. Dyplom można wpisać do CV jako szkolenie dodatkowe; nie jest kwalifikacją zawodową ani oficjalnym uprawnieniem.", ["TRENERKI tilbyr egne kurs og kursbevis. Du kan føre kurset på CV-en som tilleggsopplæring. Kursbeviset gir ingen formell yrkeskvalifikasjon eller offentlig godkjenning.", "TRENERKI offers its own courses and certificates. You can list the course on your CV as additional training. The certificate does not confer a professional qualification or official licence."]],
 ["Regulamin", ["Vilkår", "Terms"]],
 ["Polityka prywatności", ["Personvern", "Privacy policy"]],
 ["Zasady dyplomów", ["Regler for kursbevis", "Certificate policy"]],
 ["Ustawienia plików cookie", ["Innstillinger for informasjonskapsler", "Cookie settings"]],
 ["Ustawienia cookies", ["Innstillinger for informasjonskapsler", "Cookie settings"]],
 ["Rejestracja jest bezpłatna. Dostęp do płatnego kursu jest nadawany dopiero po potwierdzeniu zapłaty Stripe i obowiązuje przez 12 miesięcy. Darmowy kurs można odebrać po zalogowaniu.", ["Det er gratis å opprette konto. Du får tilgang til kurset i 12 måneder fra Stripe bekrefter betalingen.", "Registration is free. You’ll have access to your course for 12 months from the date Stripe confirms payment."]],
 ["Wpisz prawidłowy adres e-mail.", ["Skriv inn en gyldig e-postadresse.", "Enter a valid email address."]],
 ["Nieprawidłowy e-mail lub hasło. Sprawdź wpisane dane lub wybierz „Nie pamiętam hasła”.", ["Feil e-postadresse eller passord. Sjekk opplysningene eller velg «Glemt passord?».", "Incorrect email or password. Check your details or select “Forgot password?”."]],
 ["Potwierdź adres e-mail w wiadomości od TRENERKI Academy. Możesz wysłać potwierdzenie ponownie poniżej.", ["Bekreft e-postadressen i meldingen fra TRENERKI Academy. Du kan be om en ny melding nedenfor.", "Confirm your email address using the message from TRENERKI Academy. You can request another email below."]],
 ["Zbyt wiele prób wysłania wiadomości. Odczekaj chwilę i spróbuj ponownie.", ["Du har bedt om for mange e-poster. Vent litt og prøv igjen.", "Too many email requests. Wait a moment and try again."]],
 ["Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.", ["For mange forsøk. Vent litt og prøv igjen.", "Too many attempts. Wait a moment and try again."]],
 ["Nowe hasło musi różnić się od poprzedniego.", ["Det nye passordet må være forskjellig fra det gamle.", "Your new password must be different from your previous password."]],
 ["Wybierz silniejsze hasło. Użyj co najmniej 8 znaków.", ["Velg et sikrere passord med minst 8 tegn.", "Choose a stronger password with at least 8 characters."]],
 ["Link wygasł lub został już użyty. Poproś o nową wiadomość.", ["Lenken er utløpt eller allerede brukt. Be om en ny e-post.", "This link has expired or has already been used. Request a new email."]],
 ["Nie udało się potwierdzić linku z wiadomości. Poproś o nowy link.", ["Vi kunne ikke bekrefte lenken i e-posten. Be om en ny lenke.", "We couldn’t verify the email link. Request a new one."]],
 ["Sesja wygasła. Zaloguj się ponownie lub poproś o nowy link zmiany hasła.", ["Økten er utløpt. Logg inn på nytt eller be om en ny lenke for å endre passordet.", "Your session has expired. Sign in again or request a new password reset link."]],
 ["Nie udało się wykonać operacji. Spróbuj ponownie za chwilę.", ["Handlingen mislyktes. Prøv igjen om litt.", "We couldn’t complete your request. Try again shortly."]],
 ["Nie udało się wysłać wiadomości do zmiany hasła. Spróbuj ponownie za chwilę.", ["Vi kunne ikke sende e-posten for å endre passordet. Prøv igjen om litt.", "We couldn’t send the password reset email. Try again shortly."]],
 ["Nie udało się połączyć. Sprawdź internet i spróbuj ponownie. Wpisane dane pozostają w formularzu.", ["Kunne ikke koble til. Sjekk internettforbindelsen og prøv igjen. Det du har skrevet, står fortsatt i skjemaet.", "Connection failed. Check your internet connection and try again. Your entries are still in the form."]],
 ["Nie udało się wykonać operacji. Spróbuj ponownie. Jeśli problem się powtarza, otwórz Pomoc i wsparcie.", ["Handlingen mislyktes. Prøv igjen. Hvis problemet vedvarer, åpne Hjelp og støtte.", "We couldn’t complete your request. Try again. If the problem continues, open Help and support."]],
 [" Wpisz swój e-mail, aby otrzymać nowy link do hasła.", [" Skriv inn e-postadressen din for å få en ny lenke.", " Enter your email address to get a new reset link."]],
 [" Wpisz swój e-mail i wyślij ponownie potwierdzenie albo wybierz „Nie pamiętam hasła”.", [" Skriv inn e-postadressen og be om ny bekreftelse eller velg «Glemt passord?».", " Enter your email address and request a new confirmation email or select “Forgot password?”."]],
 ["Link potwierdzony. Ustaw nowe hasło do swojego konta.", ["Lenken er bekreftet. Velg et nytt passord.", "Link confirmed. Set a new password for your account."]],
 ["Nie udało się sprawdzić linku przez problem z połączeniem. Sprawdź internet i wybierz „Sprawdź link ponownie”.", ["Vi kunne ikke sjekke lenken. Sjekk internettforbindelsen og velg «Sjekk lenken på nytt».", "We couldn’t verify the link. Check your internet connection and select “Check link again”."]],
 ["Link odzyskiwania wygasł lub jest nieważny. Poproś o nową wiadomość.", ["Lenken for å endre passordet er utløpt eller ugyldig. Be om en ny e-post.", "The reset link has expired or is invalid. Request a new email."]],
 ["Wylogowano pomyślnie.", ["Du er logget ut.", "You’re signed out."]],
 ["Nie udało się wylogować. Spróbuj ponownie.", ["Kunne ikke logge deg ut. Prøv igjen.", "We couldn’t sign you out. Try again."]],
 ["Nowe hasło musi mieć co najmniej 8 znaków.", ["Det nye passordet må ha minst 8 tegn.", "Your new password must have at least 8 characters."]],
 ["Podane hasła różnią się.", ["Passordene er ikke like.", "The passwords don’t match."]],
 ["Hasło zostało zmienione. Nie udało się zakończyć sesji. Użyj przycisku „Wyloguj się” w profilu i zaloguj się nowym hasłem.", ["Passordet er endret. Vi kunne ikke avslutte økten. Velg «Logg ut» i profilen og logg inn med det nye passordet.", "Your password was changed. We couldn’t end the session. Select “Sign out” in your profile, then sign in with your new password."]],
 ["Hasło zostało zmienione. Zaloguj się teraz nowym hasłem.", ["Passordet er endret. Logg inn med det nye passordet.", "Password changed. Sign in with your new password."]],
 ["Sprawdź pocztę e-mail i folder SPAM.", ["Sjekk innboksen og søppelposten.", "Check your inbox and spam folder."]],
 ["Wpisz hasło do swojego konta.", ["Skriv inn passordet ditt.", "Enter your password."]],
 ["Hasło powinno mieć minimum 8 znaków.", ["Passordet må ha minst 8 tegn.", "Your password must have at least 8 characters."]],
 ["Wpisz swoje imię i nazwisko.", ["Skriv inn fullt navn.", "Enter your full name."]],
 ["Konto utworzone. Potwierdź e-mail (również w SPAM), następnie zaloguj się. Wybrany kurs będzie czekał w koszyku.", ["Kontoen er opprettet. Bekreft e-postadressen og logg inn. Sjekk også søppelpost. Du kan deretter fortsette kjøpet.", "Account created. Confirm your email address and sign in. Check your spam folder too. You can then continue with your purchase."]],
 ["Sesja zmiany hasła wygasła. Wpisz adres e-mail i poproś o nowy link.", ["Økten for å endre passordet er utløpt. Skriv inn e-postadressen og be om en ny lenke.", "The password reset session has expired. Enter your email address and request a new link."]],
 ["Jeśli ten adres czeka na potwierdzenie, wysłaliśmy nowy link. Sprawdź odebrane wiadomości i SPAM.", ["Hvis e-postadressen venter på bekreftelse, har vi sendt en ny lenke. Sjekk innboksen og søppelposten.", "If this email address is awaiting confirmation, we’ve sent a new link. Check your inbox and spam folder."]],
 ["Możesz zmienić hasło w zalogowanym koncie.", ["Du kan endre passordet mens du er logget inn.", "You can change your password while signed in."]],
]);
export function accountText(value, lang) {
 if (lang !== "nb" && lang !== "en") return value;
 return norwayLabels.get(value)?.[lang === "nb" ? 0 : 1] ?? value;
}
