-- ==========================================================================
--  Ontmoet de Oudegracht – database (MySQL / MariaDB)
--
--  Dit bestand maakt alle tabellen met de content in de database die je
--  in phpMyAdmin hebt geselecteerd. Het maakt zelf geen database aan, want
--  dat mag bij de meeste webhosts alleen via het controlepaneel.
--
--  XAMPP:    phpMyAdmin (http://localhost/phpmyadmin) → links op "Nieuw" →
--            naam  oudegracht  → "Aanmaken". Daarna "Importeren" → dit bestand.
--            (Of op de opdrachtregel, in de map src:  php database/install.php)
--  Webhost:  maak de database in het controlepaneel (zoals hPanel), klik in
--            phpMyAdmin links op die database en daarna op "Importeren".
--
--  Inloggen in de beheeromgeving: gebruiker  beheer  wachtwoord  oudegracht.
--  Kies daarna in het CMS meteen een eigen wachtwoord, zeker op een website!
--
--  LET OP: opnieuw importeren zet alles terug naar het begin.
-- ==========================================================================

SET NAMES utf8mb4;

DROP TABLE IF EXISTS `requested_images`;
DROP TABLE IF EXISTS `images`;
DROP TABLE IF EXISTS `stops`;
DROP TABLE IF EXISTS `content_versions`;
DROP TABLE IF EXISTS `settings`;
DROP TABLE IF EXISTS `users`;

-- Algemene instellingen en teksten (precies één rij, id = 1)
CREATE TABLE `settings` (
  `id` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `video` VARCHAR(500) NOT NULL,
  `video_is_placeholder` TINYINT(1) NOT NULL DEFAULT 0,
  `idle_seconds` SMALLINT UNSIGNED NOT NULL DEFAULT 90,
  `idle_countdown` SMALLINT UNSIGNED NOT NULL DEFAULT 20,
  `map_tiles` VARCHAR(500) NOT NULL DEFAULT '',
  `map_attribution` VARCHAR(300) NOT NULL DEFAULT '',
  `map_max_native_zoom` TINYINT UNSIGNED NOT NULL DEFAULT 19,
  `map_zoom` DECIMAL(5,2) NOT NULL DEFAULT 17.00,
  `route_start_lat` DECIMAL(9,6) NULL,
  `route_start_lng` DECIMAL(9,6) NULL,
  `route_end_lat` DECIMAL(9,6) NULL,
  `route_end_lng` DECIMAL(9,6) NULL,
  `intro_title_nl` VARCHAR(200) NOT NULL DEFAULT '',
  `intro_title_en` VARCHAR(200) NOT NULL DEFAULT '',
  `intro_text_nl` TEXT NOT NULL,
  `intro_text_en` TEXT NOT NULL,
  `about_makers_nl` VARCHAR(500) NOT NULL DEFAULT '',
  `about_makers_en` VARCHAR(500) NOT NULL DEFAULT '',
  `updated_at` VARCHAR(30) NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bruggen en plekken langs de route
CREATE TABLE `stops` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(80) NOT NULL,
  `code` VARCHAR(10) NOT NULL,
  `kind` ENUM('brug','plek') NOT NULL DEFAULT 'plek',
  `time_seconds` DECIMAL(8,2) NOT NULL,
  `lat` DECIMAL(9,6) NOT NULL,
  `lng` DECIMAL(9,6) NOT NULL,
  `title_nl` VARCHAR(200) NOT NULL,
  `title_en` VARCHAR(200) NOT NULL DEFAULT '',
  `text_nl` TEXT NOT NULL,
  `text_en` TEXT NOT NULL,
  `question_nl` VARCHAR(300) NOT NULL DEFAULT '',
  `question_en` VARCHAR(300) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_stops_slug` (`slug`),
  UNIQUE KEY `uniq_stops_code` (`code`),
  KEY `idx_stops_time` (`time_seconds`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Beelden uit het archief bij een plek (in volgorde)
CREATE TABLE `images` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `stop_id` INT UNSIGNED NOT NULL,
  `position` SMALLINT UNSIGNED NOT NULL,
  `src` VARCHAR(500) NOT NULL,
  `alt_nl` VARCHAR(300) NOT NULL,
  `alt_en` VARCHAR(300) NOT NULL DEFAULT '',
  `caption_nl` VARCHAR(300) NOT NULL DEFAULT '',
  `caption_en` VARCHAR(300) NOT NULL DEFAULT '',
  `credit` VARCHAR(200) NOT NULL DEFAULT '',
  `archive_url` VARCHAR(500) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  KEY `idx_images_stop` (`stop_id`, `position`),
  CONSTRAINT `fk_images_stop` FOREIGN KEY (`stop_id`) REFERENCES `stops` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Door het archief aangewezen beelden (links naar de beeldbank)
CREATE TABLE `requested_images` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `stop_id` INT UNSIGNED NOT NULL,
  `position` SMALLINT UNSIGNED NOT NULL,
  `url` VARCHAR(500) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_requested_stop` (`stop_id`, `position`),
  CONSTRAINT `fk_requested_stop` FOREIGN KEY (`stop_id`) REFERENCES `stops` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Eerdere versies: bij elke keer opslaan wordt de vorige versie hier bewaard (als JSON)
CREATE TABLE `content_versions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `saved_at` DATETIME(3) NOT NULL,
  `saved_by` VARCHAR(60) NOT NULL DEFAULT '',
  `data` LONGTEXT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Medewerkers die de beheeromgeving mogen gebruiken (wachtwoorden versleuteld met password_hash)
CREATE TABLE `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(60) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_users_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================================================
--  Content
-- ==========================================================================

INSERT INTO `settings` (`id`, `video`, `video_is_placeholder`, `idle_seconds`, `idle_countdown`, `map_tiles`, `map_attribution`, `map_max_native_zoom`, `map_zoom`, `route_start_lat`, `route_start_lng`, `route_end_lat`, `route_end_lng`, `intro_title_nl`, `intro_title_en`, `intro_text_nl`, `intro_text_en`, `about_makers_nl`, `about_makers_en`, `updated_at`) VALUES
  (1, 'media/video/oudegracht-1929.mp4', 1, 90, 20, 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© OpenStreetMap-bijdragers', 19, 17.5, 52.088565, 5.121109, 52.092045, 5.119264, 'Vaar mee over de Oudegracht', 'Sail along the Oudegracht', 'Tussen de Gaardbrug en de Bezembrug ligt een bijzonder stuk van de Utrechtse Oudegracht. Je vindt er historische bruggen, oude handelshuizen, werfkelders en sporen van het middeleeuwse handelsleven. Een aantal plekken worden tijdens het boottochtje uitgelicht.', 'Between the Gaardbrug and the Bezembrug lies a special stretch of Utrecht’s Oudegracht. You will find historic bridges, old merchant houses, wharf cellars and traces of medieval trade. Several places are highlighted during the boat trip.', '[Teamnaam] – [namen], studenten Web Development, Grafisch Lyceum Utrecht', '[Team name] – [names], Web Development students, Grafisch Lyceum Utrecht', NULL);

INSERT INTO `stops` (`id`, `slug`, `code`, `kind`, `time_seconds`, `lat`, `lng`, `title_nl`, `title_en`, `text_nl`, `text_en`, `question_nl`, `question_en`) VALUES
  (1, 'gaardbrug', '1', 'brug', 8, 52.089619, 5.120831, 'De Gaardbrug', 'The Gaardbrug', 'De Gaardbrug is een van de bruggen over de Utrechtse Oudegracht en ontleent haar naam aan de vroegere bisschoppelijke tuin, die ook wel de ‘gaard’ werd genoemd. Vanaf de brug is er zicht op de Oudegracht en de Domtoren, dit maakt het een populaire plek om foto’s te maken.', 'The Gaardbrug is one of the bridges over Utrecht’s Oudegracht. It is named after the former bishop’s garden, also called the ‘gaard’. From the bridge you can see the Oudegracht and the Dom Tower, which makes it a popular spot for taking photos.', 'Zie jij de Domtoren boven de huizen?', 'Can you spot the Dom Tower above the houses?'),
  (2, 'werven', '1a', 'plek', 22, 52.089883, 5.120734, 'De middeleeuwse werven en werfkelders', 'The medieval wharves and wharf cellars', 'Langs de gracht zie je de bijzondere combinatie van een hoger gelegen straat en een lager gelegen werf aan het water. Handelaren gebruikten de werfkelders om goederen op te slaan en rechtstreeks vanaf schepen aan te voeren. Zo groeide de Oudegracht uit tot een belangrijke handelsroute door de stad.', 'Along the canal you see a street up high and a wharf down by the water. Merchants used the wharf cellars to store goods and to unload them straight from the ships. This is how the Oudegracht grew into an important trade route through the city.', 'Zie jij de deuren onder de straat, vlak bij het water?', 'Can you see the doors below the street, right by the water?'),
  (3, 'postillon', '1b', 'plek', 34, 52.090147, 5.120637, 'Café De Postillon', 'Café De Postillon', '', '', 'Wat zie jij aan de kant: mensen, fietsen of boten?', 'What do you see on the side: people, bikes or boats?'),
  (4, 'lijnmarkt', '1c', 'plek', 48, 52.09041, 5.120541, 'Lijnmarkt en Lichte Gaard', 'Lijnmarkt and Lichte Gaard', '', '', 'Tel jij hoeveel boten er langs de kant liggen?', 'Can you count the boats moored along the side?'),
  (5, 'maartensbrug', '2', 'brug', 64, 52.090674, 5.120444, 'Maartensbrug', 'Maartensbrug', 'De Maartensbrug is de oudste brug over de Utrechtse Oudegracht. De brug werd oorspronkelijk de Borchbrug genoemd, omdat hij toegang gaf tot de bisschoppelijke burcht op de plek van het huidige Domplein. De eerste stenen brug werd in 1404 gebouwd en in 1906 verbreed om ruimte te maken voor het toenemende verkeer en de paardentram. De huidige naam verwijst naar Sint-Maarten, de beschermheilige van Utrecht.', 'The Maartensbrug is the oldest bridge over Utrecht’s Oudegracht. It was first called the Borchbrug, because it led to the bishop’s castle where the Domplein is today. The first stone bridge was built in 1404 and widened in 1906 to make room for more traffic and the horse-drawn tram. Its name refers to Saint Martin, the patron saint of Utrecht.', 'Hier lag al in 1404 een stenen brug. Zie jij hem?', 'There has been a stone bridge here since 1404. Can you see it?'),
  (6, 'vismarkt', '2a', 'plek', 82, 52.090938, 5.120337, 'Vismarkt', 'Vismarkt (Fish Market)', 'De Vismarkt is de oudste markt van Utrecht. Al eeuwenlang wordt op het gedeelte van de Oudegracht tussen de Stadhuisbrug en de Maartensbrug vis verhandeld. Dit deel van de gracht ontleent zijn naam dan ook aan de markt.', 'The Vismarkt is the oldest market in Utrecht. For centuries, fish has been traded on the part of the Oudegracht between the Stadhuisbrug and the Maartensbrug. This part of the canal is named after the market.', 'Stel je voor: hier rook het naar verse vis! Welke vis zou jij kopen?', 'Imagine: it smelled of fresh fish here! Which fish would you buy?'),
  (7, 'kalisbrug', '3', 'brug', 100, 52.091202, 5.12023, 'Kalisbrug', 'Kalisbrug', 'De Kalisbrug, ook wel Visbrug genoemd, vormde een belangrijk onderdeel van de Vismarkt en diende als visafslag. Wanneer er voldoende vis was aangevoerd, kondigde de stadsomroeper de verkoop aan. De vis werd vers gehouden in viskaren die in de gracht hingen en verkocht vanaf visbanken op de brug. De traditionele vismarkt verdween aan het begin van de 20e eeuw, maar in de winkels aan de Vismarkt bleven nog lange tijd visverkopers actief. De laatste traditionele viswinkel sloot in 1970.', 'The Kalisbrug, also called the Visbrug (Fish Bridge), was an important part of the fish market and served as the fish auction. When enough fish had come in, the town crier announced the sale. The fish was kept fresh in fish cages hanging in the canal and sold from fish stalls on the bridge. The traditional fish market disappeared in the early 20th century, but fishmongers stayed in the shops on the Vismarkt for a long time. The last traditional fish shop closed in 1970.', 'Ruik jij de vis al? Hier hingen manden met verse vis in het water.', 'Can you smell the fish? Baskets of fresh fish hung in the water here.'),
  (8, 'stadhuisbrug', '5', 'brug', 125, 52.091834, 5.119693, 'De Stadhuisbrug en het stadhuis', 'The Stadhuisbrug and the city hall', 'De Stadhuisbrug dankt haar naam aan het Utrechtse stadhuis dat direct aan de brug ligt. Op deze plek zetelde het stadsbestuur al vanaf de 14e eeuw. De brug ontstond in de 16e eeuw, toen twee bestaande bruggen, de Broodbrug en de Huidenbrug, met elkaar werden verbonden en overkluisd. Het plein dat hierdoor ontstond, werd gebruikt voor openbare afkondigingen van besluiten van het stadsbestuur en kreeg later de naam Stadhuisbrug.', 'The Stadhuisbrug is named after Utrecht’s city hall, right next to the bridge. The city council has met here since the 14th century. The bridge was made in the 16th century, when two existing bridges, the Broodbrug and the Huidenbrug, were joined and vaulted over. The square this created was used to announce the council’s decisions in public and was later named Stadhuisbrug.', 'Hier werd vroeger nieuws omgeroepen. Wat zou jij omroepen?', 'News used to be announced here. What would you announce?');

INSERT INTO `images` (`stop_id`, `position`, `src`, `alt_nl`, `alt_en`, `caption_nl`, `caption_en`, `credit`, `archive_url`) VALUES
  (1, 0, 'media/uploads/hua-37110-domtoren-gaardbrug-1910.jpg', 'Tekening van de Domtoren, gezien vanaf de Oudegracht, met de Gaardbrug.', 'Drawing of the Dom Tower seen from the Oudegracht, with the Gaardbrug.', 'De Domtoren vanaf de Oudegracht, met de Gaardbrug, ca. 1910', 'The Dom Tower from the Oudegracht, with the Gaardbrug, c. 1910', 'Het Utrechts Archief (CC BY 4.0)', 'https://hetutrechtsarchief.nl/beeld/4194C37BE4775C8AB8228F44D2B12AA3'),
  (2, 0, 'media/uploads/hua-35867-oudegracht-vanaf-de-werf-1925.jpg', 'Waterverftekening van de Oudegracht vanaf de werf, met bomen, boten en de Domtoren.', 'Watercolour of the Oudegracht from the wharf, with trees, boats and the Dom Tower.', 'De Oudegracht vanaf de werf, met de Domtoren, ca. 1925', 'The Oudegracht from the wharf, with the Dom Tower, c. 1925', 'Het Utrechts Archief (publiek domein)', 'https://hetutrechtsarchief.nl/beeld/160ADC2129F35817BDA6358C1D8F4C18'),
  (4, 0, 'media/uploads/hua-35862-gaardbrug-lijnmarkt-1920.jpg', 'Gekleurde prent van de Gaardbrug en het hoekhuis Lijnmarkt 50, met de Domtoren op de achtergrond.', 'Coloured print of the Gaardbrug and the corner house at Lijnmarkt 50, with the Dom Tower behind.', 'De Gaardbrug en het hoekhuis Lijnmarkt 50, ca. 1920', 'The Gaardbrug and the corner house at Lijnmarkt 50, c. 1920', 'Het Utrechts Archief (publiek domein)', 'https://hetutrechtsarchief.nl/beeld/D97C3D8F43BF524CA4D195A7C9268409'),
  (5, 0, 'media/uploads/hua-39844-opstand-maartensbrug-1842.jpg', 'Bouwtekening van de Maartensbrug van opzij, met een grote boog over het water.', 'Building drawing of the Maartensbrug from the side, with one large arch over the water.', 'Opstand van de Maartensbrug, 1842', 'Elevation of the Maartensbrug, 1842', 'Het Utrechts Archief (publiek domein)', 'https://hetutrechtsarchief.nl/beeld/C069A4ECEECF5A6793863DC64C44D622'),
  (5, 1, 'media/uploads/hua-30973-onder-de-kalisbrug-1925.jpg', 'Ets: onder de Kalisbrug door kijk je over het water naar de Maartensbrug.', 'Etching: looking from under the Kalisbrug across the water to the Maartensbrug.', 'Van onder de Kalisbrug naar de Maartensbrug, ca. 1925', 'From under the Kalisbrug towards the Maartensbrug, c. 1925', 'Het Utrechts Archief (publiek domein)', 'https://hetutrechtsarchief.nl/beeld/30CA03F5AED653AEA102669286141208'),
  (6, 0, 'media/uploads/hua-36045-vismarkt-kalisbrug-1883.jpg', 'Schilderij van de Vismarkt met winkels, kramen en de Kalisbrug, met de Domtoren op de achtergrond.', 'Painting of the Vismarkt with shops, stalls and the Kalisbrug, with the Dom Tower behind.', 'De Vismarkt met de Kalisbrug, ca. 1883', 'The Vismarkt with the Kalisbrug, c. 1883', 'Het Utrechts Archief (publiek domein)', 'https://hetutrechtsarchief.nl/beeld/25778591E97455398E960F4DCDD4D065'),
  (7, 0, 'media/uploads/hua-30562-visafslag-kalisbrug-1886.jpg', 'Prent van de drukke vismarkt op de Kalisbrug met vrouwen, manden en het visafslaghuisje.', 'Print of the busy fish market on the Kalisbrug with women, baskets and the fish auction house.', 'De Kalisbrug met het visafslaghuisje, ca. 1886', 'The Kalisbrug with the fish auction house, c. 1886', 'Het Utrechts Archief (publiek domein)', 'https://hetutrechtsarchief.nl/beeld/E81EF6EA36DF5D0C99D1CD4C34490FCC'),
  (7, 1, 'media/uploads/hua-167265-vismarkt-van-boven-1953.jpg', 'Luchtfoto van de daken rond de Vismarkt en de Kalisbrug.', 'Aerial photo of the rooftops around the Vismarkt and the Kalisbrug.', 'De Vismarkt en de Kalisbrug van bovenaf, 1953', 'The Vismarkt and the Kalisbrug from above, 1953', 'Het Utrechts Archief (CC BY 4.0)', 'https://hetutrechtsarchief.nl/beeld/B2B5FDF8F27A5A628FD8E681B1A5D587'),
  (8, 0, 'media/uploads/hua-37846-stadhuis-vanaf-kalisbrug.jpg', 'Het stadhuis aan de Stadhuisbrug, gezien over het water vanaf de Kalisbrug.', 'The city hall on the Stadhuisbrug, seen across the water from the Kalisbrug.', 'Het stadhuis, gezien vanaf de Kalisbrug', 'The city hall, seen from the Kalisbrug', 'Het Utrechts Archief (publiek domein)', 'https://hetutrechtsarchief.nl/beeld/3D29F0730D9C5A04992D53FE0E547F8A'),
  (8, 1, 'media/uploads/hua-38196-stadskraan-stadhuisbrug-1834.jpg', 'Potloodschets van de stadskraan op de werf bij de Stadhuisbrug.', 'Pencil sketch of the city crane on the wharf by the Stadhuisbrug.', 'De stadskraan op de werf bij de Stadhuisbrug, ca. 1834', 'The city crane on the wharf by the Stadhuisbrug, c. 1834', 'Het Utrechts Archief (publiek domein)', 'https://hetutrechtsarchief.nl/beeld/DC121CEAEB30573DA56760092A2C5348');

INSERT INTO `requested_images` (`stop_id`, `position`, `url`) VALUES
  (1, 0, 'https://hetutrechtsarchief.nl/beeld/E154E77CBAE1BBADE0538F04000A554F'),
  (1, 1, 'https://hetutrechtsarchief.nl/beeld/0B35692A2EFE5C49924AB82E3B6FEA43'),
  (2, 0, 'https://hetutrechtsarchief.nl/beeld/17304FEB14DD50B580B52031DBDAE08C'),
  (3, 0, 'https://hetutrechtsarchief.nl/beeld/FF48325FF02695B5E0538F04000A4889'),
  (4, 0, 'https://hetutrechtsarchief.nl/beeld/B92A187339A5B6C3E0534701000ABA07'),
  (4, 1, 'https://hetutrechtsarchief.nl/beeld/74208D558E535B50BA7C6690258D82BD'),
  (4, 2, 'https://hetutrechtsarchief.nl/beeld/FCC5D27D5122834BE0538F04000A363D'),
  (4, 3, 'https://hetutrechtsarchief.nl/beeld/914585185317B66CE0534701000A4FFB'),
  (4, 4, 'https://hetutrechtsarchief.nl/beeld/E7B5AE826B105025BA2D34396DA909A1'),
  (5, 0, 'https://hetutrechtsarchief.nl/beeld/C744769E072555D49E2E03E92DBCB604'),
  (5, 1, 'https://hetutrechtsarchief.nl/beeld/62665B8EA2525EC3A01EDA19075CF809'),
  (5, 2, 'https://hetutrechtsarchief.nl/beeld/B2BD88E3DE5B2173E0534701000A486F'),
  (5, 3, 'https://hetutrechtsarchief.nl/beeld/9196B3E9A5CA84CCE0534701000AE217'),
  (5, 4, 'https://hetutrechtsarchief.nl/beeld/40B5CB65EE7835E2E0638F04000A82E2'),
  (6, 0, 'https://hetutrechtsarchief.nl/beeld/72DD2DCB9BAC546FBBBCF5C1111CC735'),
  (7, 0, 'https://hetutrechtsarchief.nl/beeld/452C4EF2E0F15EDA9ACADF86F8E57F51'),
  (7, 1, 'https://hetutrechtsarchief.nl/beeld/B92F162A1FAB12C0E0534701000A2676'),
  (7, 2, 'https://hetutrechtsarchief.nl/beeld/B92C390A7BF7CB12E0534701000AB712'),
  (8, 0, 'https://hetutrechtsarchief.nl/beeld/AA8056D41AB75229B8D85A70192C714D'),
  (8, 1, 'https://hetutrechtsarchief.nl/beeld/E368FFAC3A8A51798AB601A94CEAB7AE'),
  (8, 2, 'https://hetutrechtsarchief.nl/beeld/DB73D181F47BBAE0E0538F04000AC07C'),
  (8, 3, 'https://hetutrechtsarchief.nl/beeld/B92BB223D89518E0E0534701000A7B09');

-- Standaardgebruiker: beheer / oudegracht (kies na het inloggen meteen een eigen wachtwoord)
INSERT INTO `users` (`username`, `password_hash`) VALUES
  ('beheer', '$2y$10$DgKN2GBKl1Q8E8VIXH1.xur0SaITu5K/DioEwH88fJu8Cy45iynTi');
