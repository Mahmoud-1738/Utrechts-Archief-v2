# Technisch ontwerp: Ontmoet de Oudegracht

*Versie 0.4 (PHP + MySQL), 4 december 2026*

## 1. Doel

Een interactieve webapplicatie voor de tentoonstelling ‘Ontmoet de Oudegracht’ van Het Utrechts Archief (maart 2027). Bezoekers, vooral gezinnen, kijken op een groot touchscreen naar een film uit 1929, opgenomen vanaf een boot op de Oudegracht. Naast de film loopt een kaart live mee. Bij elke plek verschijnt uitleg met beelden uit het archief. Medewerkers van het archief beheren alle content zelf in een eenvoudige beheeromgeving (CMS).

## 2. Architectuur

```mermaid
flowchart LR
  subgraph Museum["Computer bij het digibord"]
    S["PHP 8<br/>(XAMPP/Apache of php -S)"]
    D[("MySQL / MariaDB<br/>database oudegracht")]
    M[("media/<br/>film en beelden")]
    S -- "PDO" --- D
    S --- M
  end
  B["Digibord<br/>Chrome in kioskmodus<br/>bezoekers-app"] -- "api.php?action=content<br/>film, beelden" --> S
  C["Laptop medewerker<br/>beheeromgeving /cms/"] -- "inloggen, opslaan,<br/>uploaden, versies" --> S
  B -. "kaarttegels" .-> OSM["OpenStreetMap"]
  C -. "kaarttegels" .-> OSM
```

- **Eén server, twee schermen.** De server levert de bezoekers-app (`index.html`), de beheeromgeving (`cms/`) en een kleine JSON-API (`api.php`). Alles wat de browser mag zien staat in `src/public/`; de PHP-code (`src/app/`), de database-installatie (`src/database/`) en de sessies (`src/data/`) staan erbuiten.
- **Een MySQL-database** (MariaDB in XAMPP) met de content, eerdere versies en de medewerkers (zie §7). Beelden en de film staan als bestand op schijf; de database bewaart alleen hun adres. Bij elke keer opslaan wordt eerst de vorige versie bewaard; de laatste 30 blijven staan.
- **Geen build-stap en geen pakketten.** De front-end is gewone HTML, CSS en JavaScript; de server is gewone PHP zonder Composer. Het museum hoeft over vijf jaar niets te installeren of te compileren om een tekst of de film te vervangen.

## 3. Techniekkeuzes

| Onderdeel | Keuze | Waarom |
|---|---|---|
| Server | PHP 8.1+ zonder framework | Bekend in de opleiding en draait overal: XAMPP op het digibord, de ingebouwde server van PHP tijdens het ontwikkelen, of gewone PHP-hosting. Geen Composer nodig. |
| Opslag | MySQL / MariaDB via PDO | Zit in XAMPP en op vrijwel elke hosting. Met phpMyAdmin kan het museum de data bekijken en een reservekopie maken. Opslaan gebeurt in één transactie, dus nooit half. Alle query's gebruiken *prepared statements*. |
| Front-end | Vanilla JavaScript (ES2020), geen framework | Snel op het digibord (~45 KB eigen JavaScript), geen afhankelijkheid van een framework-versie, goed te volgen voor andere studenten. |
| Kaart | Leaflet 1.9 + OpenStreetMap | Gratis en zonder API-sleutel. Werkt goed met aanraken. De grijze stijl (CSS-filter) past bij de huisstijl. Google Maps 3D was optioneel: dat kost een API-sleutel en een betaalaccount en is voor kinderen minder overzichtelijk dan een platte kaart met grote nummers. |
| Lettertype | Archivo, lokaal meegeleverd (`public/vendor/archivo`) | Werkt zonder internet en zonder externe verzoeken. |
| Geluid | Web Audio API (gegenereerd) | Kabbelend water, een belletje bij een plek en een ‘whoosh’ bij varen. Geen muziek (eis) en geen geluidsbestanden nodig. Staat standaard uit. |

## 4. De film is de klok

Het belangrijkste mechanisme: **`video.currentTime` bepaalt alles.** Elke frame (`requestAnimationFrame`) leest de app de tijd van de film uit en werkt daarmee bij:

1. **De plek**: de laatste plek waarvan het moment (`time`) voorbij is. Is dat een nieuwe plek, dan verschijnt de informatie, klinkt er een belletje en verschijnt de kijkvraag voor 12 seconden.
2. **De boot op de kaart**: de positie wordt berekend tussen de plekken in (lineaire interpolatie). De route begint bij `routeStart` (t = 0) en eindigt bij `routeEnd` (einde film).
3. **De gevaren route**: het deel van de route tot de boot wordt goud.
4. **De tijdlijn**: balk, tijd en de actieve plek.
5. **De kaart volgt de boot**: zodra de boot uit het midden van de kaart dreigt te gaan, schuift de kaart mee. Daarbij kijkt hij 15 seconden vooruit, zodat je ziet wat er aankomt. Verschuift een bezoeker zelf de kaart, dan wacht het volgen 15 seconden.

**Varen naar een plek** (tik op een nummer): de app pauzeert de film en spoelt in 0,8 tot 2,4 seconden naar het moment van die plek, met een vloeiende versnelling en vertraging. In beeld staat ‘▶▶ Vooruit naar…’ of ‘◀◀ Terug naar…’. Bij aankomst blijft de film staan en is de informatie te lezen. Met ‘afspelen’ vaart de boot verder. Als het apparaat om minder beweging vraagt (`prefers-reduced-motion`), springt de film direct.

Omdat alles uit de filmtijd volgt, hoeft het CMS maar één ding per plek te weten: **op welk moment in de film de boot er is.** Een medewerker kiest dat door de film af te spelen en op *Gebruik dit moment* te drukken.

## 5. Schermen en toestanden

```mermaid
stateDiagram-v2
  [*] --> Wachtscherm
  Wachtscherm --> Uitleg: aanraking
  Uitleg --> Varen: Start / sluiten
  Varen --> Varen: tik op nummer (vooruit/terug varen)
  Varen --> Foto: tik op beeld
  Foto --> Varen: sluiten
  Varen --> Over: knop Over
  Over --> Varen: sluiten
  Varen --> BenJeErNog: geen aanraking (instelbaar, standaard 90 s)
  BenJeErNog --> Varen: Ja, ik kijk nog
  BenJeErNog --> Wachtscherm: aftellen voorbij (standaard 20 s) / Opnieuw beginnen
  Varen --> Einde: film afgelopen
  Einde --> Varen: opnieuw / kies een plek
```

- **Wachtscherm** (*attract mode*): de film speelt schermvullend in een lus, met een grote titel, een oproep om het scherm aan te raken en een kleine kaart. Zo valt het van een afstand op.
- Bij de terugkeer naar het wachtscherm zet de app de taal terug op Nederlands en het geluid uit. Ook haalt hij de nieuwste content op, zodat wijzigingen uit het CMS vanzelf verschijnen.
- **Pop-ups** zijn echte modale dialogen: de focus blijft erin, Escape sluit ze en de rest van de pagina is `inert`. Bij de foto en Over pauzeert de film.

## 6. Schalen: van digibord tot telefoon

Het ontwerp is gemaakt op **1920 × 1080** (digibord). De app tekent op een ‘podium’ van precies die maat en schaalt dat met `transform: scale()` naar het scherm. Zo blijft alles op elk groot scherm op dezelfde plek.

Is het scherm smaller dan 1280 px of staand (breedte/hoogte < 1,25)? Dan schakelt de app naar een **compacte opmaak** die gewoon meeschaalt en scrolt. Vanaf 900 px breed (een tablet liggend, of een laptop die is ingezoomd) staan film en bediening links en kaart en informatie rechts; smaller staat alles onder elkaar. In de compacte tijdlijn staan alleen de bruggen, anders worden de raakvlakken te klein. Op telefoons tot 420 px worden ‘Vorige/Volgende plek’ ronde pijlknoppen; de tekst blijft er voor schermlezers.

Zo werkt inzoomen in de browser zoals het hoort: bij 200% wordt de tekst echt groter (WCAG 1.4.4), en tot 320 px breed hoeft niemand horizontaal te scrollen (WCAG 1.4.10).

De keuze tussen de twee opmaken gebeurt al vóór de pagina getekend wordt, met het kleine script `js/fit-early.js` in de `<head>`. Zo verspringt er niets tijdens het laden.

**Vormen.** Knoppen zijn pillen, de afspeelknop is rond, en panelen en pop-ups hebben ronde hoeken. Bruggen zijn afgeronde vierkantjes en plekken onderweg rondjes, op de tijdlijn, op de kaart en in de informatie. Zo zie je het verschil ook zonder kleur (WCAG 1.4.1). Alle vormen staan samen in het blok ‘Vormen’ onderaan `css/app.css`.

## 7. Datamodel (database `oudegracht`)

```mermaid
erDiagram
  stops ||--o{ images : "heeft"
  stops ||--o{ requested_images : "heeft"
  settings {
    tinyint id PK "altijd 1"
    varchar video "pad naar de film"
    tinyint video_is_placeholder
    smallint idle_seconds "20-900"
    smallint idle_countdown "20-120 (WCAG 2.2.1)"
    varchar map_tiles
    decimal map_zoom
    decimal route_start_lat "waar de boot op t = 0 is"
    decimal route_end_lat "waar de boot aan het eind is"
    varchar intro_title_nl
    text intro_text_nl
    varchar about_makers_nl
    varchar updated_at
  }
  stops {
    int id PK
    varchar slug UK "vaste naam, zoals kalisbrug"
    varchar code UK "nummer uit de bronlijst, zoals 2a"
    enum kind "brug of plek"
    decimal time_seconds "moment in de film"
    decimal lat
    decimal lng
    varchar title_nl
    text text_nl
    varchar question_nl "kijkvraag"
  }
  images {
    int id PK
    int stop_id FK
    smallint position "volgorde"
    varchar src
    varchar alt_nl "verplicht"
    varchar caption_nl
    varchar credit
    varchar archive_url
  }
  requested_images {
    int id PK
    int stop_id FK
    smallint position
    varchar url "link naar de beeldbank"
  }
  content_versions {
    int id PK
    datetime saved_at
    varchar saved_by "gebruikersnaam"
    longtext data "de vorige versie als JSON"
  }
  users {
    int id PK
    varchar username UK
    varchar password_hash "bcrypt, via password_hash()"
    datetime created_at
  }
```

*Alle teksten hebben een kolom `_nl` en `_en`. Voor het overzicht staan hier alleen de `_nl`-kolommen. Het volledige schema staat in `src/database/oudegracht.sql`.*

- **Tabellen**: InnoDB en `utf8mb4` (ook é, ë en emoji). Beelden en links hangen met een *foreign key* aan een plek (`ON DELETE CASCADE`): verwijder je een plek, dan gaan die mee.
- **Unieke sleutels**: `slug` en `code` per plek (geen twee keer ‘2a’) en `username`.
- **Eerdere versies** staan als één JSON-document in `content_versions`. Terugzetten is dan één handeling, ook als er sindsdien plekken zijn bijgekomen of verwijderd.
- **Opslaan** (`save_content()` in `src/app/repository.php`) gebeurt in één transactie. Eerst wordt de huidige versie bewaard, daarna worden de instellingen bijgewerkt en de plekken met hun beelden opnieuw geschreven. Gaat er iets mis, dan wordt alles teruggedraaid (*rollback*). Een rij-slot (`SELECT … FOR UPDATE`) voorkomt dat twee medewerkers tegelijk opslaan.

De API geeft de content als één JSON-object aan de app en het CMS:

```jsonc
{
  "settings": { "video": "media/video/oudegracht-1929.mp4", "videoIsPlaceholder": true, "idleSeconds": 90, "idleCountdown": 20,
                "map": { "tiles": "https://tile.openstreetmap.org/{z}/{x}/{y}.png", "zoom": 17.5, "routeStart": [52.088565, 5.121109], "routeEnd": [52.092045, 5.119264] } },
  "intro": { "title": { "nl": "…", "en": "…" }, "text": { "nl": "…", "en": "…" } },
  "about": { "makers": { "nl": "…", "en": "…" } },
  "stops": [{
    "id": "kalisbrug", "code": "3", "kind": "brug", "time": 100, "lat": 52.091202, "lng": 5.12023,
    "title": { "nl": "Kalisbrug", "en": "Kalisbrug" }, "text": { "nl": "…", "en": "…" }, "question": { "nl": "…", "en": "…" },
    "images": [{ "src": "media/uploads/….jpg", "alt": { "nl": "…", "en": "…" }, "caption": { "nl": "…", "en": "…" },
                 "credit": "Het Utrechts Archief (publiek domein)", "archiveUrl": "https://hetutrechtsarchief.nl/beeld/…" }],
    "requestedImages": ["https://hetutrechtsarchief.nl/beeld/…"]
  }],
  "updatedAt": "2026-11-30T12:00:00.000Z"
}
```

Bij elke keer opslaan bouwt de server een **schoon** object op (`normalize_content()` in `src/app/content.php`): onbekende velden vallen weg, teksten krijgen een maximale lengte, adressen moeten `http(s)` of een pad binnen de site zijn, en de plekken worden op tijd gesorteerd. Fouten komen terug als begrijpelijke Nederlandse zinnen, bijvoorbeeld: *“Plek 3, afbeelding 3: schrijf een korte beschrijving (alt-tekst).”*

## 8. API (`public/api.php`)

Eén PHP-bestand met de actie in het adres. Dat werkt overal: in XAMPP, op gewone PHP-hosting en met de ingebouwde server, zonder herschrijfregels.

| Methode | Adres | Inloggen | Wat |
|---|---|---|---|
| GET | `api.php?action=content` | nee | Alle content (`Cache-Control: no-store`) |
| PUT | `api.php?action=content` | ja | Content controleren, vorige versie bewaren, opslaan. Bij fouten: `400` + `details[]` |
| POST | `api.php?action=upload&name=…&id=…&offset=…&total=…` | ja | Bestand uploaden in delen van 2 MB (zie hieronder). Geeft bij het laatste deel `{ url }` terug |
| GET | `api.php?action=backups` | ja | De 15 nieuwste eerdere versies (`name` = id, `savedAt`, `savedBy`) |
| POST | `api.php?action=restore&name=<id>` | ja | Eerdere versie terugzetten (bewaart zelf ook eerst de huidige versie) |
| POST | `api.php?action=password` | ja | `{ current, new }`: eigen wachtwoord wijzigen (minimaal 8 tekens) |
| POST | `api.php?action=login` | – | `{ username, password }` → sessiecookie |
| POST | `api.php?action=logout` | – | Sessie beëindigen |
| GET | `api.php?action=session` | – | `{ loggedIn, username, defaultPassword }` |

Is de database niet bereikbaar of nog niet geïmporteerd? Dan geeft de API `503` met een melding die zegt wat je moet doen, bijvoorbeeld *“Start MySQL in het XAMPP Control Panel”*.

**Uploaden in delen.** PHP accepteert standaard maar 8 MB per verzoek (`post_max_size`), en de film is groter. De beheeromgeving knipt een bestand daarom in delen van 2 MB. De server plakt die achter elkaar in een verborgen bestand `.part-<id>` en controleert bij elk deel of het op de goede plek komt (`offset`). Pas bij het laatste deel krijgt het bestand zijn definitieve naam. Zo hoeft niemand de PHP-instellingen aan te passen.

**Vooruit- en terugspoelen in de film** vraagt *range requests*: de browser vraagt steeds een stuk van het bestand op. Apache kan dat zelf. De ingebouwde server van PHP kan het niet, daarom stuurt `router.php` film en geluid via `app/stream.php`, met `206 Partial Content` en stukken van maximaal 4 MB. Zo blijft die server, die maar één verzoek tegelijk afhandelt, vrij voor de beelden en de content.

## 9. Beveiliging

- **Medewerkers** staan in de tabel `users`, met hun wachtwoord versleuteld via `password_hash()` (bcrypt) en gecontroleerd met `password_verify()`. Bij een onbekende gebruikersnaam controleert de server toch een (nep-)hash, zodat je aan de tijd niet kunt zien of een naam bestaat. Een fout wachtwoord geeft 600 ms vertraging tegen raden. Zolang het standaardwachtwoord in gebruik is, waarschuwt het CMS. Wachtwoord wijzigen kan in het CMS, een collega toevoegen met `database/gebruiker.php`.
- **SQL-injectie**: alle query's met invoer gebruiken *prepared statements* (PDO, `ATTR_EMULATE_PREPARES = false`).
- **Database-gegevens** staan in `config.local.php` (staat in `.gitignore`) of in omgevingsvariabelen, dus nooit in de repository.
- **Sessie**: PHP-sessies in een eigen map (`data/sessions`), met een cookie met `HttpOnly` en `SameSite=Strict` (beschermt tegen CSRF), alleen geldig voor de map van de app. Na het inloggen krijgt de sessie een nieuw id (`session_regenerate_id`), en hij verloopt na 8 uur.
- **Herkomst**: wijzigingen (PUT/POST) met een `Origin` van een andere website worden geweigerd (`403`).
- **Uploads**: alleen JPG, PNG, WEBP, MP4, WEBM, MP3, WAV en OGG, op basis van een witte lijst. De server maakt zelf een veilige bestandsnaam, dus er is geen pad uit de invoer. Maximaal 1 GB, en lege bestanden worden geweigerd. Er wordt gestreamd naar schijf, zodat er geen groot bestand in het geheugen staat. Halve uploads ouder dan een dag worden opgeruimd.
- **Invoer**: de server controleert en schoont alle content op (zie §7). De front-end zet tekst altijd ge-escaped of via `textContent` in de pagina, nooit als HTML.
- **Mappen**: `app/`, `data/`, `database/` en `tests/` hebben een `.htaccess` met `Require all denied`, en verborgen bestanden (zoals `.part-…`) zijn niet op te vragen. Op een echte server staat de document root op `src/public`, dan liggen die mappen sowieso buiten de website.
- **Eerdere versies**: alleen op nummer (id) terug te zetten; elke andere invoer wordt geweigerd.
- **Security headers** op elke pagina, elk bestand en elk API-antwoord (`app/security.php`, `public/.htaccess` en `router.php`): een strenge Content-Security-Policy (alleen eigen scripts en stijlen, geen inline code, niet in een frame), `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, en over https `Strict-Transport-Security`. De PHP-versie wordt niet getoond.
- **Privacy**: bezoekers laten geen gegevens achter en krijgen geen cookies. Medewerkers krijgen één functioneel sessiecookie. Zie `public/privacy.html` en de pop-up ‘Over’.
- Bedoeld voor een **intern museumnetwerk**. Moet het CMS via internet bereikbaar zijn? Gebruik dan HTTPS; het cookie krijgt daar vanzelf `Secure` en de browser krijgt HSTS.

## 10. Toegankelijkheid (WCAG 2.1 AA)

| Maatregel | Succescriterium |
|---|---|
| Kleuren uit de huisstijl getest op contrast. Goud alleen als vlak of op donkerblauw, nooit als kleine tekst op wit | 1.4.3, 1.4.11 |
| Alles te bedienen met aanraken én toetsenbord; zichtbare focusrand (wit + donkerblauw) | 2.1.1, 2.4.7 |
| Raakvlakken minimaal 44 × 44 px (nummers op de tijdlijn hebben een onzichtbare rand erbij); knoppen op het digibord 80 px of hoger | 2.5.5 (AAA, extra) |
| Pop-ups: focus vasthouden, Escape sluit, focus terug naar de knop | 2.1.2, 2.4.3 |
| Tijdlijn als schuifregelaar (`role="slider"`, pijltjestoetsen, Home/End) | 4.1.2 |
| Wisselingen van plek worden voorgelezen (`aria-live`) | 4.1.3 |
| Alt-tekst verplicht bij elk beeld (CMS weigert opslaan zonder) | 1.1.1 |
| ‘Ben je er nog?’ waarschuwt en telt minimaal 20 seconden af, met de knop ‘Ja, ik kijk nog’ | 2.2.1 |
| Minder beweging bij `prefers-reduced-motion` | 2.3.3 (AAA, extra) |
| Taal van de pagina wisselt mee (`lang="nl"`/`"en"`) | 3.1.1, 3.1.2 |
| Geen informatie alleen via kleur: de actieve plek is goud **én** groter, bruggen zijn afgeronde vierkantjes en plekken onderweg rondjes | 1.4.1 |
| Inzoomen tot 200% maakt de tekst groter; tot 320 px breed niet horizontaal scrollen | 1.4.4, 1.4.10 |

Automatisch gecontroleerd met axe-core op alle schermen. Zie het [testrapport](testrapport.md).

> **Let op:** de film uit 1929 is een stomme film. Er is dus geen ondertiteling nodig (1.2.1). De informatie bij de film staat als tekst naast de film.

## 11. Prestaties

- Eigen code: ~45 KB JavaScript en ~30 KB CSS, plus Leaflet (~150 KB). Geen framework, geen build-stap.
- Tekstbestanden worden ingepakt verstuurd (gzip, via `router.php` of `mod_deflate`), de lettertypen staan in één bestand, en lettertypen, beelden en bibliotheken blijven 30 dagen in de browser.
- Lighthouse: Performance 100 op een computer (alles staat er na 0,5 s) en 98 op een telefoon met een trage 4G-verbinding (2,1 s). Toegankelijkheid, best practices en SEO: 100. Zie het testrapport.
- De film wordt gestreamd met *range requests* (Apache, of `router.php` bij de ingebouwde server). Vooruit en terug springen is daardoor direct.
- Eén `requestAnimationFrame`-lus voor alles. De DOM wordt alleen bijgewerkt bij een echte wijziging. Kaart volgen: hooguit 4× per seconde.
- Getest op 16 schermformaten, van 320 px tot 4K: geen fouten in de console, geen horizontaal scrollen.

## 12. Beheer en onderhoud

- **Content wijzigen**: via `/cms/`. De app pakt de wijziging op bij de volgende ronde.
- **Film vervangen**: uploaden in het CMS (MP4, H.264, liefst 1920 × 1080 of 1440 × 1080). Daarna bij elke plek opnieuw het moment kiezen.
- **Reservekopie**: in phpMyAdmin de database `oudegracht` → *Exporteren*, plus een kopie van de map `src/public/media/uploads/` (de beelden en de film). Terugzetten: de export importeren en de map terugzetten.
- **Opnieuw beginnen**: `src/database/oudegracht.sql` opnieuw importeren in de geselecteerde database (of `php database/install.php --force`). Let op: dan gaan alle wijzigingen verloren.
- **Webhost**: het SQL-bestand maakt zelf geen database aan (`CREATE DATABASE` is bij webhosts niet toegestaan). Je maakt de database in het controlepaneel en importeert het bestand in die database. De gegevens komen in `config.local.php`; `localhost` als host gebruikt de socket van de server.
- **Updaten**: er zijn geen pakketten om bij te werken. Na een nieuwe PHP-versie: `php tests/api-test.php` (en eventueel de browsertests in `tests/e2e/`).
- **Webserver**: PHP 8.1 of hoger met `pdo_mysql`, en MySQL 5.7+ of MariaDB 10.3+. De webserver moet kunnen schrijven in `src/data/` (sessies) en `src/public/media/uploads/`.

## 13. Bekende beperkingen en ideeën voor later

- De kaart heeft internet nodig (OpenStreetMap). Voor een offline opstelling kun je eigen kaarttegels gebruiken.
- De route tussen de plekken is een rechte lijn per stuk. Meer tussenpunten (de bocht bij de Gaardbrug) kunnen later als extra punten in `routeStart`/`routeEnd` of als aparte routepunten.
- Alle medewerkers hebben dezelfde rechten; er zijn geen rollen (zoals ‘alleen lezen’). Medewerkers toevoegen gaat via de opdrachtregel (`database/gebruiker.php`), nog niet via het CMS.
- De ingebouwde server van PHP (`php -S`) is prima voor één digibord, maar handelt één verzoek tegelijk af. Voor meer gebruikers tegelijk: Apache (XAMPP) of gewone PHP-hosting.
- Google Maps 3D (optioneel in de briefing) is niet gebruikt; zie §3.
