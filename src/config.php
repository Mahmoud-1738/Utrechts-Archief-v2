<?php
/**
 * Instellingen van Ontmoet de Oudegracht.
 *
 * Dit zijn de standaardinstellingen van XAMPP. Wijkt jouw database af (bijvoorbeeld op een
 * webserver)? Pas dit bestand dan niet aan, maar maak een kopie van config.local.example.php
 * met de naam config.local.php. Die staat in .gitignore en komt dus nooit in Git.
 * Omgevingsvariabelen (DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD) gaan voor alles.
 *
 * Wachtwoorden van de beheeromgeving staan niet hier, maar versleuteld in de database
 * (tabel users). Je wijzigt je wachtwoord in het CMS bij Algemeen.
 */
return [
    // MySQL / MariaDB (XAMPP: gebruiker root zonder wachtwoord)
    'db' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'oudegracht',
        'user' => 'root',
        'password' => '',
    ],

    // Hoe lang je ingelogd blijft in de beheeromgeving (uren)
    'session_hours' => 8,

    // Maximale grootte van één bestand. De film kan groot zijn, daarom 1 GB.
    'max_upload_bytes' => 1024 * 1024 * 1024,

    // Hoeveel eerdere versies van de content bewaard blijven
    'max_versions' => 30,
];
