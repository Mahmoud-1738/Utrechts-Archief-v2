# Testrapport: Ontmoet de Oudegracht

*Versie 0.3 (PHP + MySQL), 30 november 2026*

| | |
|---|---|
| **Wat is getest** | Bezoekers-app, beheeromgeving (`cms/`), de PHP-API (`api.php`) en de database |
| **Testomgeving** | PHP 8.3 met MariaDB 10.11 (zoals in XAMPP), de ingebouwde PHP-server en Apache 2.4, Chromium via Playwright (headless). Schermformaten: 1920 × 1080 (digibord), 1440 × 900 (laptop CMS) en 390 × 844 (telefoon); de schaling ook op 1366 × 768, 1280 × 1024, 1920 × 1200, 3840 × 2160 en 1024 × 1366 |
| **Let op** | In de testomgeving zijn de kaarttegels uitgezet, omdat de tests zonder internet moeten werken. Op de screenshots is de kaart daarom effen. Route, nummers en boot zijn wel zichtbaar |

## 1. Samenvatting

| Onderdeel | Resultaat |
|---|---|
| PHP, API en database: `php tests/api-test.php` | ✅ 25 van 25 geslaagd |
| In de browser: `tests/e2e` (`npm test`) | ✅ 4 van 4 geslaagd (digibord, telefoon, CMS, wachtwoord) |
| XAMPP-opstelling (Apache + MySQL, app in `htdocs/Web/…`) | ✅ werkt, beveiligde mappen geven `403` (zie §3) |
| WCAG 2.1 AA, automatisch (axe-core 4.10) | ✅ 0 overtredingen op 12 schermen |
| JavaScript-fouten in de console | ✅ geen |
| Telefoon (390 px): horizontaal scrollen | ✅ niet nodig |
| Andere schermformaten | ✅ de app schaalt mee en blijft in het midden |
| Test op het echte digibord | ⏳ nog uitvoeren (zie §5) |
| Gebruikerstest met families | ⏳ nog uitvoeren (zie §6) |

## 2. PHP, API en database (`php tests/api-test.php`)

De test maakt een tijdelijke testdatabase (`oudegracht_test_…`) uit `database/oudegracht.sql`, start de ingebouwde PHP-server en ruimt alles daarna weer op. De echte database en uploads veranderen niet.

| # | Test | Resultaat |
|---|---|---|
| 1 | De content uit de database is geldig (getallen en tekens als é komen goed terug) | ✅ |
| 2 | Plekken worden op tijd in de film gesorteerd | ✅ |
| 3 | Een beeld zonder alt-tekst wordt geweigerd | ✅ |
| 4 | Dubbele nummers en ontbrekende titels worden gemeld | ✅ |
| 5 | Onbekende velden vallen weg | ✅ |
| 6 | Instellingen buiten de grenzen worden gemeld (ook aftellen < 20 s, WCAG 2.2.1) | ✅ |
| 7 | Gevaarlijke adressen (`javascript:`, paden met `..`) worden weggefilterd | ✅ |
| 8 | De app kan de content ophalen zonder in te loggen | ✅ |
| 9 | Opslaan, versies, uploaden en wachtwoord wijzigen kan alleen ingelogd | ✅ |
| 10 | Een fout wachtwoord, een onbekende gebruiker of lege velden worden geweigerd | ✅ |
| 11 | Inloggen geeft een veilige sessiecookie (`HttpOnly`, `SameSite=Strict`) en meldt het standaardwachtwoord | ✅ |
| 12 | Een wijziging vanaf een andere website (`Origin`) wordt geweigerd | ✅ |
| 13 | Ongeldige content wordt niet opgeslagen en geeft uitleg | ✅ |
| 14 | Opslaan schrijft alle tabellen (titel, plek verwijderd, nieuw beeld, nieuwe tijd) en bewaart de vorige versie met de naam van de medewerker | ✅ |
| 15 | Een eerdere versie terugzetten (en dat bewaart zelf ook de versie ervoor) | ✅ |
| 16 | Een onbekende of ongeldige versie wordt geweigerd | ✅ |
| 17 | Wachtwoord wijzigen: fout huidig wachtwoord, te kort en het standaardwachtwoord worden geweigerd; daarna werkt alleen het nieuwe wachtwoord | ✅ |
| 18 | Een medewerker toevoegen met `database/gebruiker.php` | ✅ |
| 19 | Uploaden in delen (3 delen, 5 MB): het bestand komt byte voor byte heel aan | ✅ |
| 20 | Uploaden: verkeerde volgorde (`409`), verkeerd soort (`415`), leeg (`400`) en te groot (`413`) worden geweigerd | ✅ |
| 21 | De film kan in stukken worden opgevraagd (`206`, de juiste bytes) | ✅ |
| 22 | Verborgen bestanden zijn niet op te vragen | ✅ |
| 23 | Uitloggen beëindigt de sessie | ✅ |
| 24 | MySQL uit: `503` met *“Start MySQL in het XAMPP Control Panel”* | ✅ |
| 25 | Database niet geïmporteerd: `503` met de uitleg om `oudegracht.sql` te importeren | ✅ |

Los getest: `database/install.php` maakt de database, weigert een bestaande database te overschrijven zonder `--force` en geeft een duidelijke melding als MySQL uit staat.

## 3. In de browser (`src/tests/e2e`, Playwright)

**Bezoekers-app op het digibord (1920 × 1080)**: ✅

- De app start op het wachtscherm. Een aanraking opent de uitleg; ‘Start’ begint de vaartocht.
- Tik op nummer 2 in de tijdlijn: de boot vaart naar de Maartensbrug, de film staat stil, de informatie klopt en nummer 2 is actief op de kaart.
- Tik op de balk tussen de nummers: de film springt naar dat moment (90% = 2:15).
- Tik op ‘2a’ op de kaart: de boot vaart naar de Vismarkt.
- Een foto openen en met Escape sluiten. Engels aan en uit (`lang` wisselt mee). ‘Over’ openen en sluiten.
- De film tot het eind: het eindscherm verschijnt.
- ‘Ben je er nog?’ verschijnt, en ‘Opnieuw beginnen’ gaat terug naar het wachtscherm.
- Op elk scherm een WCAG-controle, en geen fouten in de console.

**Bezoekers-app op een telefoon (390 × 844)**: ✅ compacte opmaak, geen horizontaal scrollen.

**Beheeromgeving (1440 × 900)**: ✅

- Een fout wachtwoord geeft een melding; gebruiker `beheer` met het goede wachtwoord geeft toegang.
- ‘Opslaan’ is pas actief als er iets is veranderd. Een gewijzigde titel staat na opslaan in de database.
- Plek Kalisbrug: moment op 1:41 gezet en een beeld geüpload. Opslaan **zonder alt-tekst wordt geweigerd** met een duidelijke melding. Met alt-tekst lukt het, en tijd, beeld en volgorde zijn bewaard.
- Een eerdere versie terugzetten (twee keer klikken) werkt: het nieuwe beeld is weer weg.
- Uitloggen werkt.

**Eigen wachtwoord wijzigen**: ✅ de waarschuwing over het standaardwachtwoord leidt naar het formulier. Twee verschillende nieuwe wachtwoorden geven een melding. Na het wijzigen verdwijnt de waarschuwing; daarna werkt alleen het nieuwe wachtwoord.

**XAMPP-opstelling: Apache 2.4 + MariaDB, app in `htdocs/Web/ontmoet-de-oudegracht/`, database geïmporteerd uit `oudegracht.sql`**: ✅

- `/Web/ontmoet-de-oudegracht/` stuurt door naar de app. App, CMS, API, lettertypen en beelden laden.
- `src/database/`, `src/data/`, `src/app/` en `src/tests/` geven `403`. `config.php` geeft een lege pagina, dus er lekt niets uit.
- De film geeft `206` op een range request (vooruit- en terugspoelen werkt).
- In de browser: inloggen (‘Ingelogd als beheer’, met de waarschuwing over het standaardwachtwoord), opslaan, een beeld uploaden, een nieuwe film (12 MB, 6 delen) uploaden en opslaan. De lijst met eerdere versies toont wie elke versie heeft vervangen. De bezoekers-app speelt daarna de nieuwe film, zonder de melding ‘Voorbeeldbeeld’.

Daarnaast los getest (niet in de automatische set): het moment kiezen met ‘Gebruik dit moment’ tijdens het afspelen (gaf 1:41.3), een plek verplaatsen door op de kaart te tikken, een plek toevoegen en verwijderen (twee stappen), en het CMS op een telefoon.

## 4. Toegankelijkheid (WCAG 2.1 AA)

Automatisch gecontroleerd met axe-core, regels `wcag2a`, `wcag2aa`, `wcag21a` en `wcag21aa`:

| Scherm | Overtredingen | Handmatig na te kijken (door axe gemeld) |
|---|---|---|
| App: wachtscherm | 0 | contrast van tekst over de film; ondertiteling film |
| App: uitleg | 0 | contrast |
| App: hoofdscherm (NL en EN) | 0 | contrast; ondertiteling film |
| App: foto groot | 0 | contrast |
| App: over | 0 | contrast |
| App: ben je er nog? | 0 | contrast |
| App: einde | 0 | – |
| CMS: inloggen | 0 | – |
| CMS: algemeen | 0 | contrast; ondertiteling film |
| CMS: plek | 0 | contrast; link in tekst |
| CMS: wachtwoord gewijzigd | 0 | – |

**Beoordeling van de handmatige punten**

- *Contrast over de film*: axe kan tekst op video niet meten. Alle tekst in en over de film staat op een eigen effen vlak (donkerblauw of goud), dus het contrast hangt niet af van het beeld. Berekend: wit op donkerblauw 19,4 : 1, donkerblauw op goud 6,4 : 1, grijze tekst (#636275) op papier 5,3 : 1. Alle drie boven de 4,5 : 1 van AA.
- *Ondertiteling*: de film uit 1929 is een stomme film zonder gesproken tekst. Ondertiteling is niet nodig (1.2.1).
- *Link in tekst* (CMS): de links naar de beeldbank zijn onderstreept.

**Bevindingen tijdens het testen (opgelost)**

| # | Bevinding | Oplossing |
|---|---|---|
| 1 | De tijdlijn was een schuifregelaar met knoppen erin (axe: *nested-interactive*) | Nummers als losse laag over de schuifregelaar gelegd |
| 2 | Het aftellen bij ‘Ben je er nog?’ kon in het CMS korter dan 20 seconden (WCAG 2.2.1) | Minimum is nu 20 seconden, gecontroleerd door de server |
| 3 | Kaartknoppen en -tegels lagen boven de pop-ups | De kaart heeft een eigen stapelvolgorde (`isolation: isolate`) |
| 4 | Bij het opstarten kon een fout ontstaan (kaart nog niet klaar bij het schalen) | Volgorde van opstarten aangepast |
| 5 | De kaart liet vooral zien waar de boot al was geweest | De kaart kijkt nu 15 seconden vooruit |
| 6 | Twee backups in dezelfde minuut waren niet uit elkaar te houden | Tijd met seconden, en de nieuwste is gemarkeerd |
| 7 | Op schermen die niet precies 1920 × 1080 zijn, viel de app deels buiten beeld | De app staat nu altijd in het midden en schaalt mee |
| 8 | De ingebouwde PHP-server stuurt de film altijd helemaal (geen range requests), dus spoelen werkte niet | `router.php` stuurt film en geluid in stukken met `206` |
| 9 | Een grote film past niet door de standaardlimiet van PHP (8 MB per verzoek) | Uploaden in delen van 2 MB |
| 10 | Na opslaan werd de lijst met eerdere versies niet bijgewerkt | De lijst wordt na elke keer opslaan opnieuw geladen |

## 5. Testplan op het digibord (nog uit te voeren)

Uit te voeren op het echte digibord in Het Utrechts Archief, met `start-digibord.bat` (of XAMPP).

| # | Test | Verwacht | Resultaat |
|---|---|---|---|
| 1 | Computer aanzetten | App start vanzelf schermvullend op het wachtscherm | |
| 2 | Van 5 meter afstand kijken | Titel en ‘Tik op het scherm’ goed leesbaar, film valt op | |
| 3 | Tikken met een vinger, ook door een kind (lage hoogte) | Alle knoppen te raken; tijdlijn en knoppen ook laag bereikbaar | |
| 4 | Met twee vingers knijpen of vegen | Pagina zoomt of verschuift niet; alleen de kaart reageert | |
| 5 | Tik op elk nummer op de kaart en de tijdlijn | De boot vaart erheen, de informatie klopt | |
| 6 | Geluid aanzetten | Water, belletje en whoosh hoorbaar en niet te hard | |
| 7 | 90 seconden niets doen | ‘Ben je er nog?’ verschijnt en telt 20 seconden af | |
| 8 | Film tot het eind laten lopen | Eindscherm met keuzes | |
| 9 | Een uur laten draaien | Geen vertraging of haperingen, geheugen stabiel | |
| 10 | Wijziging in het CMS (andere laptop) opslaan | Zichtbaar zodra de app terug is op het wachtscherm | |
| 11 | Internet uit | App werkt, alleen de kaartachtergrond ontbreekt | |

## 6. Gebruikerstest met families (plan)

- **Wie**: 3 tot 5 groepjes, bijvoorbeeld een ouder met een kind van 8–12 jaar, grootouders met kleinkinderen en een groepje tieners.
- **Opdrachten** (zonder uitleg vooraf):
  1. Begin de vaartocht.
  2. Vaar naar de Kalisbrug.
  3. Bekijk een oude foto groot.
  4. Wat is er bijzonder aan de Maartensbrug?
  5. Zet de app in het Engels.
- **Observeren**: waar twijfelen ze, wat zien ze over het hoofd, lezen ze de teksten, en reageren kinderen op de kijkvragen?
- **Vragen na afloop**: wat vond je het leukst, wat was lastig, en wat zou je nog willen zien?
- Noteer de bevindingen in dit document en pas het ontwerp aan.

## 7. Schermafbeeldingen

| | |
|---|---|
| ![Wachtscherm](screenshots/app-wachtscherm.jpg) Wachtscherm | ![Hoofdscherm](screenshots/app-hoofdscherm.jpg) Hoofdscherm bij de Maartensbrug |
| ![CMS-melding](screenshots/cms-melding-alt-tekst.jpg) CMS: opslaan zonder alt-tekst wordt geweigerd | ![CMS](screenshots/cms-algemeen.jpg) CMS: eerdere versie teruggezet |

![Telefoon](screenshots/app-telefoon.jpg)
