# Debriefing: notities en open vragen

*Input voor de debriefing van het team. Bijgewerkt op 30 november 2026.*

## Opdracht in het kort

| | |
|---|---|
| **Opdrachtgever** | Het Utrechts Archief (HUA), contactpersoon Ellen Blom (educator) |
| **Aanleiding** | Tentoonstelling ‘Ontmoet de Oudegracht’, maart 2027: de Oudegracht bestaat 900 jaar |
| **Product** | Een informatieve website: de film uit 1929, opgenomen vanaf een varende boot, met daarnaast een interactieve kaart en informatie en bronnen uit het archief |
| **Doelgroep** | Families: bezoekers van verschillende leeftijden en achtergronden die samen de tentoonstelling bezoeken |
| **Waar** | Een groot digibord met aanraakbediening in de tentoonstelling |
| **Oplevering** | Maandag 7 december 2026, 10:00–12:00, Het Utrechts Archief, Hamburgerstraat 28, Utrecht. Presentatie voor een jury in het auditorium |

## Eisen uit de briefing

| Eis | Hoe opgelost |
|---|---|
| De video staat in beeld en krijgt informatie en bronnen uit het archief over punten langs de gracht | De film staat links groot in beeld. Rechts staat per plek de tekst uit het bronmateriaal, met beelden uit het archief (groot te bekijken, met bron) |
| Een interactieve kaart naast de video die live meeloopt | Leaflet-kaart: de boot beweegt mee met de film, de gevaren route kleurt goud en de kaart schuift mee |
| Info bij punten op basis van waar je vaart | De informatie wisselt vanzelf zodra de boot bij een plek komt, met een belletje en een kijkvraag voor kinderen |
| Punten aanklikken op de kaart, waarna de boot erheen ‘vaart’ (vooruit of achteruit) | Tik op een nummer op de kaart of de tijdlijn. De film spoelt vloeiend vooruit of terug, met ‘▶▶ Vooruit naar…’ / ‘◀◀ Terug naar…’ in beeld |
| Optie: Google Maps in 3D | Bewust niet gebruikt: dat vraagt een API-sleutel en een betaalaccount, en een platte kaart met grote nummers is voor kinderen duidelijker. Zie het technisch ontwerp, §3 |
| Groot digibord met touch: schaal en bediening | Ontworpen op 1920 × 1080 en meegeschaald. Knoppen zijn minimaal 80 px hoog, nummers hebben een extra grote raakrand en hover is nergens nodig. Kioskmodus via `start-digibord.bat` |
| Aansluiten bij families | Korte teksten en een kijkvraag per plek (*“Zie jij de Domtoren?”*). Wachtscherm dat opvalt, uitleg in drie stappen en Nederlands/Engels |

## Eisen uit Notion en de opleiding

| Eis | Hoe opgelost |
|---|---|
| CMS dat medewerkers zonder technische kennis kunnen gebruiken | `/cms/`, volledig in het Nederlands. Elke medewerker logt in met een eigen naam en wachtwoord. Moment in de film kiezen met één knop, plek op de kaart slepen, beelden uploaden. Duidelijke foutmeldingen en eerdere versies terugzetten. De content staat in een MySQL-database |
| Logo van HUA en een pop-up (colofon) over HUA, de app en de makers | Het logo staat linksboven. De knop **Over** toont HUA, de app en de makers; de namen zijn aan te passen in het CMS |
| Taalkeuze NL/EN (wens) | Knop **English/Nederlands**. Alle teksten in het CMS hebben een Nederlands en een Engels veld |
| Geluid, geen muziek | Water, een belletje en een ‘whoosh’ (Web Audio). Staat standaard uit en is aan te zetten met een knop |
| WCAG 2.1 AA | Zie het technisch ontwerp, §10. Met axe-core zijn 0 overtredingen gevonden op alle schermen |
| Korte startuitleg die je kunt wegklikken | Pop-up met drie stappen bij de eerste aanraking, later te openen via **Uitleg** |
| Ook zonder interactie aantrekkelijk op afstand | Wachtscherm: de film schermvullend, een grote titel, ‘Tik op het scherm’ en een minikaart met de boot |
| Touch-bediening (geen mouseover) | Alles werkt met tikken en vegen (foto’s). Hover wordt nergens gebruikt voor informatie |
| Responsive | Compacte opmaak voor tablet en telefoon, zonder horizontaal scrollen (getest op 390 px breed) |
| Webtechniek vrij; AI mag | PHP 8 met een MySQL-database (XAMPP), zonder framework, en vanilla JavaScript. AI gebruikt bij code en vertalingen; zie de README |

## Aannames

1. De app draait op een Windows-computer met Chrome en XAMPP (PHP en MySQL) die aan het digibord vastzit, met internet voor de kaart.
2. Medewerkers beheren de content vanaf een eigen laptop in hetzelfde netwerk.
3. De film krijgen we als MP4. Hij is stom, dus ondertiteling is niet nodig.
4. Na een tijd zonder aanraking mag de app terug naar het begin. De standaard is 90 seconden en 20 seconden aftellen, allebei instelbaar.

## Open vragen voor Het Utrechts Archief

1. **De film.** Wanneer en hoe krijgen we de film uit 1929, in welk formaat en welke resolutie? Mogen we hem inkorten tot het fragment Gaardbrug – Stadhuisbrug?
2. **Bezembrug of Stadhuisbrug?** In de briefing loopt de film tot de Bezembrug, en de starttekst noemt ‘tussen de Gaardbrug en de Bezembrug’. Volgens het bronmateriaal eindigt het fragment bij de Stadhuisbrug. Moet de starttekst daarop aangepast worden?
3. **Nummer 4 ontbreekt.** De lijst gaat van 3 (Kalisbrug) naar 5 (Stadhuisbrug). Hoort er een plek 4 bij, of klopt de nummering zo?
4. **Teksten voor 1b en 1c.** Bij Café De Postillon (1b) en Lijnmarkt / Lichte Gaard (1c) staan alleen beelden en geen tekst. Krijgen we daar nog tekst voor, of mogen we die zelf schrijven?
5. **Dubbel beeld bij de Kalisbrug.** Bij de Kalisbrug staat één link twee keer (`…/452C4EF2E0F15EDA9ACADF86F8E57F51`). Moest daar een ander beeld staan?
6. **Beelden in hoge resolutie.** Mogen we de beelden uit de beeldbank downloaden en in de app gebruiken, en welke bronvermelding wil het archief zien?
7. **Engelse teksten en kijkvragen.** Wie controleert de vertalingen en de kijkvragen voor kinderen?
8. **Logo.** Kunnen we het logo als vectorbestand (SVG) krijgen, in een witte en een donkere versie?
9. **De opstelling.** Welke computer en welk digibord (formaat en resolutie)? Is er internet? Wie zet de app aan in de ochtend?
10. **Geluid.** Heeft het digibord speakers, en mag er geluid klinken in de zaal?
