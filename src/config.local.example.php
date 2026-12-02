<?php
/**
 * Alleen nodig als je database anders is ingesteld dan in XAMPP (bijvoorbeeld op een webserver).
 * Kopieer dit bestand naar config.local.php en vul de gegevens van je database in.
 * Alles wat hier staat, gaat voor de instellingen in config.php.
 * config.local.php staat in .gitignore en komt dus niet in Git.
 */
return [
    'db' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'oudegracht',
        'user' => 'oudegracht',
        'password' => 'kies-een-sterk-wachtwoord',
    ],
];
