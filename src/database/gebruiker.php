<?php
/**
 * Een medewerker toevoegen, of een vergeten wachtwoord opnieuw instellen.
 * Voer uit in de map src:
 *
 *     php database/gebruiker.php <gebruikersnaam> <wachtwoord>
 *
 * Bestaat de gebruiker al, dan krijgt die het nieuwe wachtwoord.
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

[, $username, $password] = $argv + [null, '', ''];
if ($username === '' || $password === '') {
    stop('Gebruik:  php database/gebruiker.php <gebruikersnaam> <wachtwoord>');
}
if (!preg_match('/^[A-Za-z0-9._-]{2,60}$/', $username)) {
    stop('Een gebruikersnaam bestaat uit 2 tot 60 letters, cijfers, punten of streepjes.');
}
if (preg_match_all('/./us', $password) < 8) {
    stop('Kies een wachtwoord van minimaal 8 tekens.');
}

try {
    $pdo = db();
    $user = find_user($pdo, $username);
    if ($user !== null) {
        set_password($pdo, (int) $user['id'], $password);
        echo "Het wachtwoord van '$username' is opnieuw ingesteld.\n";
    } else {
        $pdo->prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
            ->execute([$username, password_hash($password, PASSWORD_DEFAULT)]);
        echo "Medewerker '$username' is toegevoegd. Die kan nu inloggen in de beheeromgeving.\n";
    }
} catch (DatabaseError $e) {
    stop($e->getMessage());
} catch (PDOException $e) {
    stop(database_error($e)->getMessage());
}
