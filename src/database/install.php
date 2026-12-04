<?php
/**
 * De database installeren vanaf de opdrachtregel (in plaats van importeren in phpMyAdmin).
 * Voer uit in de map src:
 *
 *     php database/install.php            maakt de database met alle tabellen en de content
 *     php database/install.php --force    zet een bestaande database terug naar het begin (alle wijzigingen gaan verloren!)
 *
 * Gebruikt de database-instellingen uit config.php / config.local.php (XAMPP: root zonder wachtwoord).
 * Bestaat de database nog niet, dan maakt dit script hem aan (lukt alleen met voldoende rechten, zoals in XAMPP).
 * Op een webhost maak je de database in het controlepaneel en importeer je oudegracht.sql in phpMyAdmin.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/../app/bootstrap.php';

function stop(string $message): never
{
    fwrite(STDERR, $message . "\n");
    exit(1);
}

$args = array_slice($argv, 1);
$force = in_array('--force', $args, true);
$drop = in_array('--drop', $args, true);

$c = config('db');
$name = (string) $c['name'];
if (!preg_match('/^[A-Za-z0-9_]{1,64}$/', $name)) {
    stop("Ongeldige databasenaam: $name");
}

try {
    $pdo = new PDO(
        sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $c['host'], (int) $c['port']),
        (string) $c['user'],
        (string) $c['password'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 5]
    );
} catch (PDOException $e) {
    stop(database_error($e)->getMessage() . "\n(" . $e->getMessage() . ')');
}

// Alleen voor de automatische tests: een tijdelijke testdatabase weer opruimen.
if ($drop) {
    if (!preg_match('/_(test|e2e)_[a-z0-9]+$/', $name)) {
        stop('--drop werkt alleen voor tijdelijke testdatabases.');
    }
    $pdo->exec("DROP DATABASE IF EXISTS `$name`");
    echo "Testdatabase $name is verwijderd.\n";
    exit(0);
}

$pdo->exec("CREATE DATABASE IF NOT EXISTS `$name` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$pdo->exec("USE `$name`");
if ($pdo->query("SHOW TABLES LIKE 'stops'")->fetch() && !$force) {
    stop("De database `$name` bestaat al. Wil je alles terugzetten naar het begin? Dan gaan alle wijzigingen verloren:\n    php database/install.php --force");
}

$sql = (string) file_get_contents(__DIR__ . '/oudegracht.sql');
$sql = (string) preg_replace('/^--.*$/m', '', $sql);                          // commentaar weg
$sql = (string) preg_replace('/^\s*(CREATE DATABASE|USE)\b[^;]*;/mi', '', $sql); // de database uit de instellingen gebruiken
$count = 0;
foreach (preg_split('/;\s*\n/', $sql) as $statement) {
    if (trim($statement) !== '') {
        $pdo->exec($statement);
        $count++;
    }
}

echo "Klaar: database `$name` is geïnstalleerd ($count opdrachten).\n";
echo "Log in op de beheeromgeving met gebruiker 'beheer' en wachtwoord 'oudegracht', en kies meteen een eigen wachtwoord.\n";
