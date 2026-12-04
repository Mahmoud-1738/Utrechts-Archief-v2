# Testrapport: Ontmoet de Oudegracht

*Versie 0.5, 4 december 2026 (met de livetest op gluwebsite.nl, §13)*

| | |
|---|---|
| **Wat is getest** | Bezoekers-app, beheeromgeving (`cms/`), privacyverklaring, de PHP-API (`api.php`) en de MySQL-database |
| **Testomgeving** | PHP 8.3 met MariaDB 10.11 (zoals in XAMPP), de ingebouwde PHP-server en Apache 2.4, Chromium (Playwright) met profielen van telefoons, tablets, laptops en het digibord. Lighthouse 12.6, axe-core 4.10 en de W3C Nu HTML Checker |
| **Let op** | In de testomgeving zijn de kaarttegels uitgezet, omdat de tests zonder internet moeten werken. Op de screenshots is de kaart daarom effen. Route, nummers en boot zijn wel zichtbaar |

## 1. De checklist

| Checklist | Resultaat | Toelichting |
|---|---|---|
| **Responsiveness** | ✅ | 16 schermprofielen zonder horizontaal scrollen, zie §2 |
| – Test op iOS (browsers) | ✅ / ⏳ | iPhone SE, iPhone 14 (staand en liggend) en iPad nagebootst; nog testen in Safari op een echte iPhone of iPad (§10) |
| – Test op Android (browsers) | ✅ / ⏳ | Pixel 7, Galaxy S9+ en Galaxy Tab S4 nagebootst; nog testen op een echt toestel (§10) |
| – Test op Mac OSX | ✅ / ⏳ | Schermmaat MacBook Air 13" getest; nog testen in Safari (§10) |
| – Test op Windows | ✅ / ⏳ | 1366 × 768, 1920 × 1080 op 125% en het digibord getest; nog testen in Edge en Chrome op Windows (§10) |
| **Werken alle linkjes** | ✅ | Alle interne links geven 200. Alle 32 links naar de beeldbank van het archief geven 200 |
| **Komen alle afbeeldingen in beeld** | ✅ | 158 beelden gecontroleerd, alle 10 archiefbeelden ook groot bekeken; geen enkel kapot beeld |
| **Formulieren** | ✅ | Alle velden van het CMS, zie §3 |
| – alle input-velden testen | ✅ | Inloggen, teksten (NL/EN), nummer, soort, moment, coördinaten, beelden, links, film, instellingen, wachtwoord |
| – is het resultaat wat je verwacht | ✅ | Na opslaan staat het in de database én in de app |
| – lege velden | ✅ | Duidelijke melding; lege verplichte velden en lege getallen worden niet opgeslagen |
| – verkeerde input | ✅ | Tijd `abc`, coördinaat leeg, dubbel nummer, verkeerde link, verkeerd bestand: elk een eigen melding |
| – ‘rare’ tekens | ✅ | `é ß ç 🚤 中文 العربية` worden letterlijk bewaard en getoond (utf8mb4) |
| – quotes | ✅ | `"dubbel"` en `'enkel'` worden letterlijk bewaard en getoond |
| – HTML-invoer (`<script>alert("hoi, kan jij dit lezen!");</script>`) | ✅ | Wordt als gewone tekst bewaard en getoond; er verschijnt nergens een melding. Ook SQL-injectie (`' OR '1'='1`) bij het inloggen werkt niet |
| **SEO** | ✅ | Lighthouse SEO 100 voor de app en de privacyverklaring, zie §4 |
| – title tags | ✅ | Elke pagina heeft een eigen `<title>` |
| – meta tags | ✅ | `description`, `theme-color`, Open Graph; het CMS heeft `noindex` (hoort niet in Google) |
| – grootte afbeeldingen | ✅ | Archiefbeelden 960 px breed, gemiddeld 260 KB, en ze laden pas als ze nodig zijn (`loading="lazy"`) |
| – SEO-checker | ✅ | Lighthouse: zie §4 |
| **Console op foutmeldingen en 404’s** | ✅ | 0 fouten, 0 waarschuwingen en 0 keer 404 in een rondgang langs alle schermen en plekken, zie §5 |
| **Laadtijd onder de 4 seconden** | ✅ | Computer: 0,5 s. Telefoon op een (nagebootste) trage 4G-verbinding: 2,1 s, zie §4 |
| **Data van klanten** | ✅ | De app bewaart geen gegevens van bezoekers en plaatst bij hen geen cookies |
| – privacy statement-pagina | ✅ | `privacy.html`, plus een korte privacytekst in de pop-up ‘Over’ (NL en EN) |
| – werkende cookiemelding | ✅ | Bij het inloggen in het CMS staat een melding over het ene functionele cookie. Bezoekers krijgen geen cookies, dus daar is geen melding nodig |
| **Testdata verwijderd** | ✅ / ⏳ | Tests gebruiken een tijdelijke database en map en ruimen die zelf op. In de database staat alleen de echte content. Nog invullen: teamnaam en namen in het colofon |
| **User voor de klant aangemaakt** | ⏳ | Bij de oplevering: `php database/gebruiker.php <naam> <wachtwoord>` voor elke medewerker, en het standaardwachtwoord van `beheer` wijzigen (het CMS waarschuwt zolang dat niet is gedaan) |
| **Favicon toegevoegd** | ✅ | `favicon.svg`, `favicon.ico` en `apple-touch-icon.png` |
| **URL’s van het CMS afgeschermd** | ✅ | Alles wat iets wijzigt of laat zien uit het CMS vraagt een login (`401`); de mappen `app`, `data`, `database` en `tests` geven `403`; het CMS staat niet in zoekmachines |
| **Rechten voor de klant in het CMS** | ✅ | Eén rol: elke medewerker mag alles in het CMS. Medewerkers toevoegen kan alleen via de opdrachtregel, dus niet door iedereen |
| **W3C-validator** | ✅ | 0 fouten in alle pagina’s (ook zoals ze in de browser worden opgebouwd) en in alle CSS, zie §6 |
| **Security headers op A of A+** | ✅ / ⏳ | Alle headers staan goed, zie §7. securityheaders.com kan pas als de site online staat; verwacht A (A+ over https) |
| **WCAG 2.1 niveau AA** | ✅ | axe-core: 0 overtredingen op 13 schermen; ook 320 px breed en 200% en 400% zoom, zie §8 |

✅ = getest en in orde  ·  ⏳ = nog te doen door het team (op echte apparaten, of als de site online staat)

## 2. Responsiveness

Getest in Chromium met de schermmaat, aanraking en pixeldichtheid van elk apparaat. Bij elk profiel: wachtscherm, uitleg, varen naar een plek, foto en pop-ups.

| Apparaat | Scherm (CSS-pixels) | Opmaak | Tekstgrootte | Horizontaal scrollen | Pop-ups passen |
|---|---|---|---|---|---|
| iPhone SE (iOS) | 320 × 568 | compact, 1 kolom | 18 px | nee ✅ | ja ✅ |
| iPhone 14 (iOS) | 390 × 664 | compact, 1 kolom | 18 px | nee ✅ | ja ✅ |
| iPhone 14 liggend | 750 × 340 | compact, 1 kolom | 18 px | nee ✅ | ja ✅ |
| Pixel 7 (Android) | 412 × 839 | compact, 1 kolom | 18 px | nee ✅ | ja ✅ |
| Galaxy S9+ (Android) | 320 × 658 | compact, 1 kolom | 18 px | nee ✅ | ja ✅ |
| iPad (iOS) | 810 × 1080 | compact, 1 kolom | 18 px | nee ✅ | ja ✅ |
| iPad liggend | 1080 × 810 | compact, 2 kolommen | 18 px | nee ✅ | ja ✅ |
| Galaxy Tab S4 (Android) | 712 × 1138 | compact, 1 kolom | 18 px | nee ✅ | ja ✅ |
| MacBook Air 13" (macOS) | 1440 × 900 | groot scherm | 16,5 px | nee ✅ | ja ✅ |
| Windows-laptop | 1366 × 768 | groot scherm | 15,6 px | nee ✅ | ja ✅ |
| Windows, 1920 × 1080 op 125% | 1536 × 864 | groot scherm | 17,6 px | nee ✅ | ja ✅ |
| **Digibord** | 1920 × 1080 | groot scherm | 22 px | nee ✅ | ja ✅ |
| 4K-scherm | 3840 × 2160 | groot scherm | 44 px | nee ✅ | ja ✅ |
| 320 px breed (WCAG 1.4.10) | 320 × 568 | compact | 18 px | nee ✅ | ja ✅ |
| Laptop ingezoomd 200% | 960 × 470 | compact, 2 kolommen | 18 px (×2) | nee ✅ | ja ✅ |
| Laptop ingezoomd 400% | 480 × 235 | compact | 18 px (×4) | nee ✅ | ja ✅ |

Het CMS is getest op 1440 × 900 en 390 × 844 (telefoon): geen horizontaal scrollen.

## 3. Formulieren

Automatisch getest in de browser (`tests/e2e`, test ‘formulieren’) en op de server (`php tests/api-test.php`, test 7, 10 en 13).

| Formulier / veld | Invoer | Verwacht | Resultaat |
|---|---|---|---|
| Inloggen | beide velden leeg | melding ‘Vul je gebruikersnaam en wachtwoord in’ | ✅ |
| Inloggen | `' OR '1'='1` (SQL-injectie) | geweigerd | ✅ |
| Inloggen | `<script>alert("hoi, kan jij dit lezen!");</script>` | geweigerd, geen alert | ✅ |
| Inloggen | fout wachtwoord / onbekende naam | ‘De gebruikersnaam of het wachtwoord klopt niet’ (na 0,6 s) | ✅ |
| Titel, tekst, kijkvraag, alt-tekst, bijschrift, bron, makers | `<script>alert("hoi, kan jij dit lezen!");</script>` | letterlijk bewaard en als tekst getoond, nergens een alert | ✅ |
| Bron van een beeld | `<img src=x onerror=alert(1)>` | als tekst getoond, geen beeld en geen alert | ✅ |
| Tekst en bijschrift | `Café "De Postillon" — 'enkel' & <b>vet</b> 🚤 ß ç 中文 العربية` | letterlijk, ook na opnieuw laden en in de app | ✅ |
| Titel (NL, verplicht) | leeg | veld rood, opslaan legt uit welk veld | ✅ |
| Moment in de film | `abc` | veld rood, niet overgenomen, melding bij opslaan | ✅ |
| Breedtegraad | leeg | **niet** 0 (dat werd het eerst, zie §9), veld rood | ✅ |
| Nummer | een nummer dat al bestaat (`2`) | ‘dit nummer wordt al gebruikt’ | ✅ |
| Link naar de beeldbank | `javascript:alert(1)` | ‘de link naar de beeldbank moet beginnen met https://’ | ✅ |
| Beelden toevoegen | een `.txt`-bestand | ‘Dit soort bestand kan niet worden toegevoegd’ | ✅ |
| Nieuwe film | een foto | ‘Dit soort bestand kan niet als film worden gebruikt’ | ✅ |
| Wachtwoord wijzigen | twee verschillende nieuwe wachtwoorden | ‘niet hetzelfde’ | ✅ |
| Wachtwoord wijzigen | te kort / fout huidig / `oudegracht` | geweigerd met uitleg | ✅ |
| Instellingen: aftellen | 5 seconden | ‘tussen 20 en 120 seconden’ (WCAG 2.2.1) | ✅ |
| Upload | 2 GB, leeg, verkeerde volgorde | `413`, `400`, `409` met uitleg | ✅ |

## 4. SEO en laadtijd (Lighthouse)

| Pagina | Performance | Toegankelijkheid | Best practices | SEO | Eerste beeld (FCP) | Grootste beeld (LCP) | Verspringen (CLS) |
|---|---|---|---|---|---|---|---|
| App, computer | **100** | **100** | **100** | **100** | 0,4 s | 0,5 s | 0,003 |
| App, telefoon (trage 4G) | **98** | **100** | **100** | **100** | 1,9 s | 2,1 s | 0,03 |
| CMS, computer | 100 | 100 | 100 | 63 * | 0,7 s | 0,7 s | – |
| Privacyverklaring, telefoon | 100 | 100 | 100 | 100 | 1,4 s | 1,4 s | – |

\* Het CMS heeft bewust `noindex`: de beheeromgeving hoort niet in zoekmachines. Dat is de enige SEO-opmerking.

Voor de verbeteringen (zie §9) scoorde de app op een telefoon 66 voor Performance, met CLS 0,58 en LCP 3,3 s.

Bewust niet gedaan: CSS en JavaScript verkleinen (*minify*). Dat scheelt na gzip maar een paar KB, en zonder build-stap blijft de code leesbaar en makkelijk aan te passen.

## 5. Links, afbeeldingen, console en 404’s

Een automatische rondgang langs alle schermen van de app (alle 8 plekken, alle 10 foto’s, Engels, Over, Uitleg, Ben je er nog?, Einde) en alle pagina’s van het CMS:

| | Resultaat |
|---|---|
| Antwoorden met een fout (404, 500 …) | 0 |
| Fouten of waarschuwingen in de console | 0 |
| JavaScript-fouten | 0 |
| Beelden gecontroleerd | 158, geen kapot |
| Bestanden uit de database die niet bestaan | 0 |
| Interne links | allemaal 200 |
| Links naar de beeldbank (32) | allemaal 200 |
| Overtredingen van de Content-Security-Policy | 0 |

## 6. W3C-validatie (Nu HTML Checker)

| Bestand | Fouten | Waarschuwingen |
|---|---|---|
| `index.html` (app) | 0 | 0 |
| `cms/index.html` | 0 | 0 |
| `privacy.html` | 0 | 0 |
| App zoals de browser hem opbouwt (hoofdscherm) | 0 | 0 |
| CMS zoals de browser hem opbouwt (Algemeen, Plek) | 0 | 1 * |
| `css/app.css`, `cms/cms.css`, `vendor/archivo/archivo.css` | 0 | 0 |

\* `inputmode` wordt niet door alle browsers ondersteund. Dit attribuut zorgt op een telefoon voor het cijfertoetsenbord bij het moment in de film; alle huidige browsers ondersteunen het.

## 7. Security headers

Op elke pagina, elk bestand en elk API-antwoord (Apache via `public/.htaccess`, de ingebouwde server via `router.php`, de API via PHP):

| Header | Waarde | Waarom |
|---|---|---|
| Content-Security-Policy | alleen scripts, stijlen, lettertypen en film van de eigen site; beelden ook via https (kaarttegels); geen inline code; niet in een frame | beschermt tegen XSS en clickjacking |
| X-Frame-Options | `DENY` | niet in een frame van een andere site |
| X-Content-Type-Options | `nosniff` | browser raadt het bestandstype niet |
| Referrer-Policy | `strict-origin-when-cross-origin` | geen volledige adressen naar andere sites |
| Permissions-Policy | camera, microfoon, locatie, betalen, usb uit | de app heeft ze niet nodig |
| Cross-Origin-Opener-Policy | `same-origin` | isoleert het venster |
| Strict-Transport-Security | `max-age=31536000` | alleen over https |

De PHP-versie staat niet in de headers (`X-Powered-By` is verwijderd). Apache toont standaard zijn eigen versie in de header `Server`; dat zet je uit in de serverinstellingen (XAMPP: `ServerTokens Prod` in `apache\conf\extra\httpd-default.conf`).

## 8. Toegankelijkheid (WCAG 2.1 AA)

Automatisch gecontroleerd met axe-core, regels `wcag2a`, `wcag2aa`, `wcag21a` en `wcag21aa`: **0 overtredingen** op 13 schermen. Dat zijn het wachtscherm, de uitleg, het hoofdscherm (NL en EN), een foto, Over, Ben je er nog?, het einde, en in het CMS: inloggen, Algemeen, een plek, meldingen en wachtwoord.

| Ook gecontroleerd | Resultaat |
|---|---|
| 320 px breed zonder horizontaal scrollen (1.4.10) | ✅ |
| Inzoomen tot 200% maakt de tekst groter (1.4.4) | ✅ (dat werkte eerst niet, zie §9) |
| Contrast: wit op donkerblauw 19,4 : 1, donkerblauw op goud 6,4 : 1, grijs op papier 5,3 : 1 (1.4.3) | ✅ |
| Bruggen en plekken verschillen in vorm én kleur (1.4.1) | ✅ |
| Alles met toetsenbord: tijdlijn met pijltjes, Escape sluit pop-ups, focus zichtbaar (2.1.1, 2.4.7) | ✅ |
| ‘Ben je er nog?’ telt minimaal 20 seconden af (2.2.1) | ✅ |
| Alt-tekst verplicht bij elk beeld (1.1.1) | ✅ |
| Kleine telefoons: pijlknoppen hebben hun tekst nog voor schermlezers (4.1.2) | ✅ |

## 9. Bevindingen en oplossingen

| # | Bevinding | Oplossing |
|---|---|---|
| 1 | De tijdlijn was een schuifregelaar met knoppen erin (axe: *nested-interactive*) | Nummers als losse laag over de schuifregelaar |
| 2 | Het aftellen bij ‘Ben je er nog?’ kon korter dan 20 seconden (WCAG 2.2.1) | Minimum 20 seconden, gecontroleerd door de server |
| 3 | Kaartknoppen en -tegels lagen boven de pop-ups | De kaart heeft een eigen stapelvolgorde |
| 4 | Bij het opstarten kon een fout ontstaan | Volgorde van opstarten aangepast |
| 5 | De kaart liet vooral zien waar de boot al was geweest | De kaart kijkt 15 seconden vooruit |
| 6 | Twee versies in dezelfde minuut waren niet uit elkaar te houden | Tijd met seconden, nieuwste gemarkeerd |
| 7 | Op schermen die niet precies 1920 × 1080 zijn, viel de app deels buiten beeld | De app staat altijd in het midden en schaalt mee |
| 8 | De ingebouwde PHP-server kan niet spoelen in een film | `router.php` stuurt film in stukken (`206`) |
| 9 | Een grote film past niet door de standaardlimiet van PHP | Uploaden in delen van 2 MB |
| 10 | Na opslaan werd de lijst met eerdere versies niet bijgewerkt | Lijst wordt opnieuw geladen |
| 11 | Alle knoppen waren vierkant (feedback) | Knoppen als pil, ronde afspeelknop; bruggen afgeronde vierkantjes en plekken rondjes |
| 12 | Op 320 px (iPhone SE) pasten ‘Vorige/Volgende plek’, de taalkeuze en het label ‘Voorbeeldbeeld’ niet | Ronde pijlknoppen (tekst blijft voor schermlezers), compactere taalkeuze, label loopt door |
| 13 | Op het wachtscherm van een kleine telefoon bedekte tekst de knop ‘Tik op het scherm’ | Nieuwe indeling; de knop is vrij |
| 14 | Inzoomen (200%) maakte de tekst niet groter, want het ontwerp schaalde mee (WCAG 1.4.4) | Onder 1280 px breed de meeschalende opmaak; tablets liggend met twee kolommen |
| 15 | Op een iPad liggend kwam de tweekoloms-opmaak niet door (volgorde in de CSS) | Volgorde aangepast |
| 16 | De uitleg bij de kaart bedekte op kleine schermen de bronvermelding | Rechtsboven gezet |
| 17 | Een leeg getalveld (bijvoorbeeld de breedtegraad) werd 0: de plek sprong naar de evenaar | Leeg of geen getal wordt niet overgenomen; veld rood met melding |
| 18 | Bij een ongeldige waarde bleef de knop ‘Alles opgeslagen’ staan | Knop wordt ‘Wijzigingen opslaan’ en opslaan zegt welk veld niet klopt; waarschuwing bij weggaan |
| 19 | Snel wisselen tussen pagina’s in het CMS gaf een JavaScript-fout van de kaart | Kaart wordt netjes gestopt |
| 20 | Een verkeerde link naar de beeldbank werd stilletjes weggelaten | Duidelijke melding |
| 21 | Geen favicon (een 404 bij elk bezoek) | Favicon toegevoegd |
| 22 | Op een telefoon versprong de opmaak bij het laden (CLS 0,58) | De opmaak wordt gekozen vóór het tekenen (`js/fit-early.js`) |
| 23 | Tekst werd niet ingepakt verstuurd; lettertypen in 5 bestanden | gzip en één lettertypebestand: mobiele score van 66 naar 98 |
| 24 | Geen beveiligingsheaders | Headers toegevoegd; inline stijlen uit het CMS gehaald, zodat de CSP streng kan blijven |
| 25 | W3C: `<img>` zonder `src`, onbekend attribuut `disablepictureinpicture`, `env()` in de CSS | Opgelost: 0 fouten |
| 26 | Live: `http://` ging niet door naar `https://` (Lighthouse Best Practices 75) | `public/.htaccess` stuurt door naar https, behalve op localhost en IP-adressen, zodat XAMPP blijft werken. Getest met Apache over http en https: geen doorstuurlus |
| 27 | Na het uploaden van een andere film kunnen plekken een moment na het einde van de film hebben; de markering stond dan buiten de tijdlijn | Het CMS waarschuwt in rood bij het veld en in de lijst; in de app blijft de markering op de tijdlijn. Nieuwe browsertest |
| 28 | Live: het standaardwachtwoord van `beheer` werkt nog, het colofon zegt nog `[Teamnaam] – [namen]` en de momenten zijn nog die van de voorbeeldfilm | Te doen door het team in het CMS (§10) |
| 29 | Live: op antwoorden van de API staan de beveiligingsheaders twee keer (van PHP en van `.htaccess`), met dezelfde waarde | Geen gevolg in browsers; de pagina's zelf hebben ze één keer. Zo gelaten |

## 10. Nog te doen door het team

**Op echte apparaten** (de tests hierboven bootsen apparaten na in Chromium; Safari en Firefox waren niet beschikbaar):

| # | Apparaat en browser | Testen | Resultaat |
|---|---|---|---|
| 1 | iPhone, Safari | wachtscherm, starten, varen, foto, Engels, geen horizontaal scrollen | |
| 2 | iPad, Safari, staand en liggend | idem, twee kolommen liggend | |
| 3 | Android-telefoon, Chrome | idem | |
| 4 | Mac, Safari | app en CMS, film spoelen, beelden uploaden | |
| 5 | Windows, Edge en Chrome | app en CMS | |
| 6 | Windows, Firefox | app en CMS | |

**Op het digibord in Het Utrechts Archief**:

| # | Test | Verwacht | Resultaat |
|---|---|---|---|
| 1 | Computer aanzetten | App start vanzelf schermvullend op het wachtscherm | |
| 2 | Van 5 meter afstand kijken | Titel en ‘Tik op het scherm’ goed leesbaar, film valt op | |
| 3 | Tikken met een vinger, ook door een kind (lage hoogte) | Alle knoppen te raken | |
| 4 | Met twee vingers knijpen of vegen | Pagina zoomt of verschuift niet; alleen de kaart reageert | |
| 5 | Tik op elk nummer op de kaart en de tijdlijn | De boot vaart erheen, de informatie klopt | |
| 6 | Geluid aanzetten | Water, belletje en whoosh hoorbaar en niet te hard | |
| 7 | 90 seconden niets doen | ‘Ben je er nog?’ verschijnt en telt 20 seconden af | |
| 8 | Film tot het eind laten lopen | Eindscherm met keuzes | |
| 9 | Een uur laten draaien | Geen vertraging of haperingen | |
| 10 | Wijziging in het CMS (andere laptop) opslaan | Zichtbaar zodra de app terug is op het wachtscherm | |
| 11 | Internet uit | App werkt, alleen de kaartachtergrond ontbreekt | |

**Bij de oplevering**: teamnaam en namen in het colofon, een eigen wachtwoord voor `beheer`, bij elke plek het moment in de echte film (*Gebruik dit moment*), de update van 4 december op de server (§13), een gebruiker per medewerker (`php database/gebruiker.php`), en securityheaders.com op `https://u240407.gluwebsite.nl/oudegracht/public/`.

**Gebruikerstest met families**: 3 tot 5 groepjes (bijvoorbeeld een ouder met een kind van 8–12 jaar, grootouders met kleinkinderen, tieners). Opdrachten zonder uitleg vooraf: begin de vaartocht; vaar naar de Kalisbrug; bekijk een oude foto groot; wat is er bijzonder aan de Maartensbrug?; zet de app in het Engels. Let op waar ze twijfelen, wat ze missen en of kinderen reageren op de kijkvragen.

## 11. Automatische tests

**PHP, API en database** (`php tests/api-test.php`): 27 van 27 geslaagd. De test maakt een tijdelijke testdatabase uit `database/oudegracht.sql`, start de ingebouwde PHP-server en ruimt alles daarna op.

1. de content uit de database is geldig
2. plekken worden op tijd in de film gesorteerd
3. een beeld zonder alt-tekst wordt geweigerd
4. dubbele nummers en ontbrekende titels worden gemeld
5. onbekende velden vallen weg
6. instellingen buiten de grenzen worden gemeld
7. gevaarlijke adressen (`javascript:`) worden weggefilterd en gemeld
8. de app kan de content ophalen zonder in te loggen
9. opslaan, versies, uploaden en wachtwoord wijzigen kan alleen ingelogd
10. een fout wachtwoord, onbekende gebruiker, SQL-injectie of script wordt geweigerd
11. inloggen geeft een veilige sessiecookie en meldt het standaardwachtwoord
12. een wijziging vanaf een andere website wordt geweigerd
13. script, aanhalingstekens en rare tekens worden letterlijk bewaard
14. ongeldige content wordt niet opgeslagen en geeft uitleg
15. opslaan schrijft alle tabellen en bewaart de vorige versie
16. een eerdere versie terugzetten
17. een onbekende of ongeldige versie wordt geweigerd
18. wachtwoord wijzigen controleert het huidige en het nieuwe wachtwoord
19. een medewerker toevoegen met `database/gebruiker.php`
20. uploaden in delen: het bestand komt heel aan
21. uploaden: verkeerde volgorde, verkeerd soort, leeg en te groot worden geweigerd
22. de film kan in stukken worden opgevraagd (vooruit en terug spoelen)
23. beveiligingsheaders op pagina’s, bestanden en de API
24. verborgen bestanden zijn niet op te vragen
25. uitloggen beëindigt de sessie
26. MySQL uit: een duidelijke melding in plaats van een fout
27. database niet geïmporteerd: de melding zegt wat je moet doen

**In de browser** (`src/tests/e2e`, `npm test`): 6 van 6 geslaagd, met de Content-Security-Policy aan.

1. Bezoekers-app op het digibord (1920 × 1080): wachtscherm, uitleg, varen via tijdlijn en kaart, foto, Engels, Over, einde, Ben je er nog?, met een WCAG-controle op elk scherm
2. Bezoekers-app op een telefoon (390 × 844): geen horizontaal scrollen
3. Beheeromgeving: inloggen, bewerken, uploaden, opslaan zonder en met alt-tekst, een eerdere versie terugzetten
4. Formulieren: lege, verkeerde, rare en gevaarlijke invoer (§3), en daarna in de app controleren dat alles als tekst staat
5. Beheeromgeving: waarschuwing als een moment na het einde van de film ligt; in de app blijft de plek op de tijdlijn
6. Beheeromgeving: eigen wachtwoord wijzigen

**XAMPP-opstelling** (Apache 2.4 + MariaDB, app in `htdocs/Web/ontmoet-de-oudegracht/`): alles werkt in een submap. De mappen `database`, `data`, `app` en `tests` geven `403`, en de headers komen precies één keer mee.

## 12. Schermafbeeldingen

| | |
|---|---|
| ![Wachtscherm](screenshots/app-wachtscherm.jpg) Wachtscherm | ![Hoofdscherm](screenshots/app-hoofdscherm.jpg) Hoofdscherm |
| ![iPad liggend](screenshots/app-ipad-liggend.jpg) iPad liggend: twee kolommen | ![CMS-melding](screenshots/cms-melding-alt-tekst.jpg) CMS: opslaan zonder alt-tekst wordt geweigerd |

| | |
|---|---|
| ![Telefoon](screenshots/app-telefoon.jpg) Telefoon | ![iPhone SE](screenshots/app-iphone-se-wachtscherm.jpg) iPhone SE, wachtscherm |

## 13. Livetest op gluwebsite.nl (4 december 2026)

Adres: https://u240407.gluwebsite.nl/oudegracht/public/ (Apache, MariaDB, DirectAdmin). Getest met curl, Chromium (Playwright), axe-core en Lighthouse vanuit een testomgeving in de cloud. Die kon de site alleen over **http** bereiken: https en het filmbestand liepen vast op de netwerkproxy van de testomgeving, niet op de server. De film en https zijn daarom met de hand te controleren (§10). Er is niets opgeslagen of gewijzigd: alleen ingelogd, gekeken en uitgelogd.

| Onderdeel | Resultaat |
|---|---|
| App, CMS, privacyverklaring, `robots.txt`, favicons | ✅ `200` |
| Zijn de bestanden de laatste versie? | ✅ 53 van 53 openbare bestanden zijn gelijk aan de projectmap |
| Database | ✅ De API geeft de content: 8 plekken en de film die op 4 december via het CMS is geüpload |
| `config.local.php`, `config.php`, `router.php`, `.htaccess`, `app/`, `data/`, `data/sessions/`, `database/` en `oudegracht.sql` | ✅ `403` |
| Mapinhoud van `media/`, `js/`, `css/`, `vendor/` | ✅ `403`, geen lijst met bestanden |
| Beveiligingsheaders | ✅ CSP, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy en COOP. HSTS alleen over https (niet te zien over http) |
| gzip | ✅ HTML, CSS, JavaScript en JSON worden ingepakt verstuurd |
| Bezoekers-app: wachtscherm, starten, plek 2 via de tijdlijn, foto groot, Engels, Over | ✅ Op digibord (1920 × 1080), laptop (1366 × 768), iPad Mini en iPhone 13 |
| WCAG 2.1 AA (axe-core) | ✅ 0 overtredingen op 6 schermen (app, telefoon, privacy, CMS-login, CMS) |
| Console | ✅ Geen fouten van de app zelf (alleen de bewust geblokkeerde kaarttegels en de test met een fout wachtwoord) |
| CMS: fout wachtwoord | ✅ Geweigerd met melding |
| CMS: standaardwachtwoord `oudegracht` | ⚠️ Werkt nog; het CMS waarschuwt. Wijzigen vóór de presentatie |
| CMS: inloggen, eerdere versies bekijken, uitloggen | ✅ Werkt; sessies worden bewaard in `data/sessions` |
| Colofon | ⚠️ Nog `[Teamnaam] – [namen]` |
| Momenten van de plekken | ⚠️ Nog die van de voorbeeldfilm (0:08 tot 2:05); opnieuw zetten voor de echte film |
| Laadtijd | ✅ Server antwoordt in 0,27–0,29 s. Lighthouse: computer LCP 0,7 s, telefoon (nagebootst 4G) LCP 2,5 s |
| Lighthouse (over http, kaart en film uitgezet) | Computer 99 / 100 / 75 / 100, telefoon 97 / 100 / 76 / 100 (prestaties / toegankelijkheid / best practices / SEO). Best practices laag door http zonder doorsturen: opgelost (#26) |
| `http://` naar `https://` | ❌ → ✅ Opgelost in `public/.htaccess` (#26). Na het uploaden controleren |
| Film afspelen en spoelen | ⏳ Met de hand: open de app via https en tik op een plek |

