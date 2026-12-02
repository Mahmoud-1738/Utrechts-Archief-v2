<?php
/**
 * Verbinding met de database (MySQL of MariaDB, zoals in XAMPP) via PDO.
 */

declare(strict_types=1);

/** Een fout met de database, met een uitleg die een medewerker begrijpt. */
final class DatabaseError extends RuntimeException
{
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $c = config('db');
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'], (int) $c['port'], $c['name']);
    try {
        $pdo = new PDO($dsn, (string) $c['user'], (string) $c['password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5,
        ]);
    } catch (PDOException $e) {
        throw database_error($e);
    }
    return $pdo;
}

/** Vertaalt een technische databasefout naar een begrijpelijke melding. */
function database_error(PDOException $e): DatabaseError
{
    $code = (int) ($e->errorInfo[1] ?? $e->getCode());
    $message = match (true) {
        in_array($code, [2002, 2003, 2005, 2006], true)
            => 'De database is niet bereikbaar. Start MySQL in het XAMPP Control Panel en probeer het opnieuw.',
        in_array($code, [1049, 1146], true)
            => 'De database is nog niet geïnstalleerd. Importeer src/database/oudegracht.sql in phpMyAdmin (zie de README).',
        in_array($code, [1044, 1045, 1698], true)
            => 'De database weigert de verbinding. Controleer de gebruiker en het wachtwoord van de database in config.local.php.',
        default => 'Er ging iets mis met de database. Probeer het opnieuw.',
    };
    return new DatabaseError($message, $code, $e);
}
