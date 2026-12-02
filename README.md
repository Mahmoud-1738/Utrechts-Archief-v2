# Ontmoet de Oudegracht

Interactieve webapplicatie met beheeromgeving (CMS) voor de tentoonstelling **‘Ontmoet de Oudegracht’** van Het Utrechts Archief (maart 2027, 900 jaar Oudegracht).

Bezoekers varen mee met een film uit 1929, opgenomen vanaf een boot op de Oudegracht. Naast de film loopt een kaart live mee. Bij elke brug of plek verschijnt informatie met beelden uit het archief. Tik op een nummer op de kaart of de tijdlijn, en de boot ‘vaart’ erheen: de film spoelt vooruit of terug.

Gemaakt in **PHP** en JavaScript door studenten Web Development van het Grafisch Lyceum Utrecht, module 6.1.

---

## Wat zit erin

**Bezoekers-app**, gemaakt voor een groot touchscreen (digibord):

- Film en kaart lopen gelijk. De boot op de kaart volgt de film en de gevaren route kleurt goud.
- Tik op een nummer op de kaart of de tijdlijn, en de boot vaart erheen. Er klinkt dan een kort geluid; muziek is er niet.
- Per plek: titel, korte tekst, beelden uit het archief (groot te bekijken) en een **kijkvraag** voor kinderen.
- **Wachtscherm**: als niemand het scherm gebruikt, speelt de film schermvullend met grote titels. Zo valt het van een afstand op.
- Een korte **uitleg** bij de start, die je kunt wegtikken.
- **Ben je er nog?** Na een tijd zonder aanraking telt de app af en gaat dan terug naar het wachtscherm.
- **Nederlands en Engels**, geluid aan/uit, en een pop-up **Over** (colofon) met het logo van Het Utrechts Archief.
- Alleen aanraken, geen muis-hover nodig. Werkt ook op een tablet, laptop en telefoon.
- Toegankelijk volgens **WCAG 2.1 AA**: contrast, toetsenbord, schermlezer, grote raakvlakken en minder beweging als het apparaat daarom vraagt.

**Beheeromgeving** (`/cms/`), voor medewerkers zonder technische kennis:

- Teksten in het Nederlands en Engels aanpassen.
- Beelden uploaden. Een beschrijving (alt-tekst) is verplicht.
- Per plek het moment in de film kiezen: druk op **Gebruik dit moment** terwijl de film loopt.
- De plek op de kaart zetten door het vierkant te slepen.
- Plekken toevoegen of verwijderen, de film vervangen en de wachttijden instellen.
- Elke keer opslaan bewaart automatisch de vorige versie. Ging er iets mis? Zet dan een **eerdere versie** terug.

Alle content staat in een **MySQL-database** (MariaDB in XAMPP). Beelden en de film staan als bestand in `src/public/media/`.

---

## Snel starten (XAMPP)

Nodig: [XAMPP](https://www.apachefriends.org) met **PHP 8.1 of hoger** (Apache, MySQL en phpMyAdmin zitten erin).

1. Zet de map `ontmoet-de-oudegracht` in `C:\xampp\htdocs\` (of in een submap, zoals `htdocs\Web\`).
2. Start **Apache** en **MySQL** in het XAMPP Control Panel.
3. **Database maken**: open http://localhost/phpmyadmin, klik bovenaan op **Importeren**, kies het bestand `src/database/oudegracht.sql` en klik onderaan op **Importeren**. Dit maakt de database `oudegracht` met alle tabellen en de content.
   Liever de opdrachtregel? In de map `src`: `php database/install.php` (met XAMPP: `C:\xampp\php\php.exe database/install.php`).
4. Open de app: http://localhost/ontmoet-de-oudegracht/ (in een submap: http://localhost/Web/ontmoet-de-oudegracht/). Je gaat vanzelf door naar de app.
5. Beheeromgeving: dezelfde map met `/src/public/cms/` erachter, bijvoorbeeld http://localhost/Web/ontmoet-de-oudegracht/src/public/cms/.
   Log in met gebruiker **`beheer`** en wachtwoord **`oudegracht`**, en kies meteen een eigen wachtwoord (Algemeen → *Je wachtwoord wijzigen*). Zolang het standaardwachtwoord in gebruik is, toont het CMS een waarschuwing.

Lukt het laden niet? De app en het CMS zeggen wat er mis is, bijvoorbeeld *“Start MySQL in het XAMPP Control Panel”* of *“Importeer src/database/oudegracht.sql”*.

**Zonder Apache**, met de ingebouwde server van PHP (MySQL moet wel aan staan):

```bash
cd src
php -S localhost:8000 -t public router.php
```

Open dan http://localhost:8000/ en http://localhost:8000/cms/. `router.php` zorgt ervoor dat je in de film kunt vooruit- en terugspoelen; dat kan de ingebouwde server anders niet.

### Medewerkers en wachtwoorden

- Je eigen wachtwoord wijzig je in het CMS: Algemeen → *Je wachtwoord wijzigen*.
- Een collega toevoegen, of een vergeten wachtwoord opnieuw instellen (in de map `src`):

  ```bash
  php database/gebruiker.php naam nieuw-wachtwoord
  ```

- Wachtwoorden staan versleuteld in de tabel `users` (`password_hash`), nooit leesbaar.

### Database-instellingen

Standaard verbindt de app met de database van XAMPP: `127.0.0.1`, gebruiker `root`, geen wachtwoord, database `oudegracht` (zie `src/config.php`). Is dat bij jou anders, bijvoorbeeld op een webserver? Kopieer dan `src/config.local.example.php` naar `src/config.local.php` en vul je eigen gegevens in. Dat bestand staat in `.gitignore`, dus wachtwoorden komen nooit in Git.

### Op een webserver zetten

- Laat de *document root* (webmap) naar `src/public` wijzen. Dan staan `app/`, `data/` en `database/` buiten de website.
- Importeer `src/database/oudegracht.sql` in de database van de server en zet de gegevens in `config.local.php`.
- De webserver moet kunnen schrijven in `src/data/` (sessies) en `src/public/media/uploads/`.
- Gebruik je nginx in plaats van Apache? Die leest geen `.htaccess`; met de document root op `src/public` is dat geen probleem.

---

## In het museum: het digibord

1. Installeer XAMPP op de computer van het digibord, zet de projectmap erop en importeer de database (zie hierboven).
2. Kies een eigen wachtwoord in het CMS.
3. Start met **`start-digibord.bat`**. Dat start MySQL (als die nog niet draait) en PHP, en opent Chrome schermvullend in kioskmodus, zonder adresbalk en zonder knijpzoom.
   Of laat XAMPP Apache en MySQL zelf starten (XAMPP Control Panel → *Config* → *Autostart of modules*) en open Chrome in kioskmodus op de app.
   Zet een snelkoppeling naar dit bestand in de map *Opstarten* (`Win + R` → `shell:startup`), dan start alles mee met de computer.
4. Zet slaapstand en schermbeveiliging van de computer uit.
5. Beheren vanaf een andere computer in hetzelfde netwerk kan via XAMPP (Apache): `http://<ip-adres-van-de-digibord-pc>/ontmoet-de-oudegracht/src/public/cms/`. De ingebouwde server van PHP is alleen bereikbaar op de computer zelf.

De app haalt na elke ronde (bij het teruggaan naar het wachtscherm) de nieuwste content op. Wijzigingen uit het CMS verschijnen dus vanzelf, zonder herstart.

---

## Nog doen vóór de oplevering

| # | Wat | Hoe |
|---|---|---|
| 1 | **De echte film uit 1929** plaatsen (nu staat er een voorbeeldfilm van archiefbeelden) | CMS → Algemeen → *Nieuwe film uploaden* (MP4). Vink daarna *voorbeeldfilm* uit en kies bij elke plek opnieuw het juiste moment. |
| 2 | **Het officiële logo** van Het Utrechts Archief gebruiken | Het logo is nu nagebouwd met tekst (`.logo` in `public/index.html` en `public/cms/index.html`). Vervang het door het logobestand uit de huisstijlmanual. |
| 3 | **De beelden die het archief heeft uitgekozen** toevoegen | In het CMS staan per plek de links naar die beelden in de beeldbank. Download ze en voeg ze toe. Er staan nu al vergelijkbare beelden uit dezelfde collectie in. |
| 4 | **Teamnaam en namen** invullen | CMS → Algemeen → *Colofon: gemaakt door* |
| 5 | **Teksten voor 1b (Café De Postillon) en 1c (Lijnmarkt)**: in het bronmateriaal staat geen tekst | Navragen bij het archief (zie `docs/debriefing-notities.md`) en invullen in het CMS. |

---

## De kaart

De kaart gebruikt [OpenStreetMap](https://www.openstreetmap.org) en heeft internet nodig. Het grijze kaartbeeld komt uit de CSS, zodat de kaart in de huisstijl past. Een andere kaartlaag kies je in CMS → Algemeen → Kaart → *Geavanceerd*.

OpenStreetMap is gratis voor licht gebruik, zoals één digibord. Zie het [gebruiksbeleid](https://operations.osmfoundation.org/policies/tiles/). Moet de app zonder internet werken? Dan kun je kaarttegels zelf aanbieden (bijvoorbeeld een map met tegels in `public/`) en het adres in het CMS aanpassen.

De plekken op de kaart zijn met de hand op de gracht gezet. Controleer ze in het CMS voor de oplevering.

---

## Testen

MySQL moet aan staan. In de map `src`:

```bash
php tests/api-test.php
```

Dit zijn 25 tests voor de PHP-kant: controle van de content, de database, inloggen, wachtwoorden, opslaan, eerdere versies, uploaden in delen en de film. De test maakt een tijdelijke testdatabase en ruimt die daarna op, dus je echte database blijft onaangeroerd.

**Optioneel**: tests in een echte browser plus een WCAG 2.1 AA-controle (axe-core). Hiervoor heb je ook Node.js nodig:

```bash
cd src/tests/e2e
npm install
npx playwright install chromium
npm test
```

Uitkomsten staan in [`docs/testrapport.md`](docs/testrapport.md).

---

## Projectstructuur

```
├── README.md
├── index.php                    stuurt door naar de app (handig in XAMPP)
├── start-digibord.bat           start PHP + Chrome in kioskmodus (Windows)
├── docs/
│   ├── debriefing-notities.md   eisen uit briefing en Notion + open vragen aan het archief
│   ├── technisch-ontwerp.md     architectuur, datamodel, API, keuzes
│   ├── testrapport.md           automatische tests, WCAG-controle, testplan digibord
│   ├── screenshots/             schermafbeeldingen van de werkende app
│   └── ontwerp/                 de ontwerpversies (A gekozen, B als klikbaar prototype)
└── src/
    ├── config.php               instellingen (eigen database-gegevens in config.local.php)
    ├── router.php               alleen voor de ingebouwde PHP-server
    ├── app/                     PHP: basis, database, content controleren, film versturen
    ├── database/                oudegracht.sql (tabellen + content), install.php, gebruiker.php
    ├── data/                    sessies van de beheeromgeving (niet via de browser bereikbaar)
    ├── public/                  de website
    │   ├── index.html           bezoekers-app
    │   ├── api.php              de API voor app en CMS
    │   ├── css/app.css
    │   ├── js/app.js            film ↔ kaart, varen, pop-ups, wachtscherm, talen
    │   ├── js/sound.js          geluiden (gemaakt met de Web Audio API, geen bestanden)
    │   ├── cms/                 beheeromgeving (index.html, cms.css, cms.js)
    │   ├── media/               film en geüploade beelden
    │   └── vendor/              Leaflet (kaart) en het lettertype Archivo
    └── tests/                   api-test.php en de optionele browsertests (e2e/)
```

Er is geen build-stap en er zijn geen pakketten nodig (geen Composer of npm): wat in `public/` staat, gaat zo naar de browser. Meer over de opbouw staat in [`docs/technisch-ontwerp.md`](docs/technisch-ontwerp.md).

---

## Bronnen en licenties

- **Beelden**: collectie Het Utrechts Archief, via Wikimedia Commons. Publiek domein, behalve *Domtoren vanaf de Gaardbrug (ca. 1910)* en *Vismarkt van boven (1953)*: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), Het Utrechts Archief. De bron staat bij elk beeld in de app.
- **Voorbeeldfilm**: zelf gemaakt van de beelden hierboven. Wordt vervangen door de film uit 1929.
- **Kaartgegevens**: © OpenStreetMap-bijdragers ([ODbL](https://www.openstreetmap.org/copyright)).
- **Software**: [Leaflet](https://leafletjs.com) 1.9.4 (BSD-2), lettertype [Archivo](https://fonts.google.com/specimen/Archivo) (SIL Open Font License). De licenties staan in `src/public/vendor/`.
- **Teksten**: bronmateriaal van Het Utrechts Archief. De Engelse vertalingen en kijkvragen zijn door het team gemaakt, met hulp van AI. Laat ze voor de oplevering controleren door het archief.
