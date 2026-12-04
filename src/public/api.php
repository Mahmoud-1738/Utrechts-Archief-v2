<?php
/**
 * Ontmoet de Oudegracht: API voor de app en de beheeromgeving.
 * De content staat in de database (MySQL/MariaDB); beelden en de film staan als bestand in media/.
 *
 *   GET  api.php?action=content                 alle content (openbaar, gebruikt door de app)
 *   PUT  api.php?action=content                 content opslaan (ingelogd; bewaart eerst de vorige versie)
 *   POST api.php?action=upload&name=…           bestand uploaden, in delen (ingelogd)
 *   GET  api.php?action=backups                 eerdere versies (ingelogd)
 *   POST api.php?action=restore&name=<id>       eerdere versie terugzetten (ingelogd)
 *   POST api.php?action=password                eigen wachtwoord wijzigen (ingelogd)
 *   POST api.php?action=login | logout,  GET api.php?action=session
 */

declare(strict_types=1);

// De map van de website, hoe die ook heet (public, public_html, www …)
define('PUBLIC_DIR', __DIR__);
require __DIR__ . '/../app/bootstrap.php';

const ALLOWED_UPLOADS = [
    'image/jpeg' => '.jpg',
    'image/png' => '.png',
    'image/webp' => '.webp',
    'video/mp4' => '.mp4',
    'video/webm' => '.webm',
    'audio/mpeg' => '.mp3',
    'audio/wav' => '.wav',
    'audio/x-wav' => '.wav',
    'audio/ogg' => '.ogg',
];
const MAX_CHUNK_BYTES = 8 * 1024 * 1024; // de beheeromgeving stuurt delen van 2 MB
const MAX_JSON_BYTES = 2 * 1024 * 1024;
// Een geldige maar onbruikbare hash: bij een onbekende gebruiker duurt controleren even lang.
const DUMMY_HASH = '$2y$10$UF4ugLioqq.d0sVOAcn80Oz35/mtQe3fhco9Lrqs.7lDcUdUUsCPW';

/** Een tekst uit het adres (?naam=waarde); geen tekst (bijvoorbeeld een lijst) wordt een lege tekst. */
function qs(string $key): string
{
    $value = $_GET[$key] ?? '';
    return is_string($value) ? $value : '';
}

$action = qs('action');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($method !== 'GET') {
        require_same_origin();
    }
    match ("$method $action") {
        'GET content' => action_get_content(),
        'PUT content' => action_save_content(),
        'POST upload' => action_upload(),
        'GET backups' => action_versions(),
        'POST restore' => action_restore(),
        'POST password' => action_password(),
        'POST login' => action_login(),
        'POST logout' => action_logout(),
        'GET session' => action_session(),
        default => json_out(['error' => 'Onbekend adres.'], 404),
    };
} catch (DatabaseError $e) {
    error_log('Ontmoet de Oudegracht (database): ' . ($e->getPrevious() ?? $e)->getMessage());
    json_out(['error' => $e->getMessage()], 503);
} catch (PDOException $e) {
    error_log('Ontmoet de Oudegracht (database): ' . $e->getMessage());
    json_out(['error' => database_error($e)->getMessage()], 503);
} catch (Throwable $e) {
    error_log('Ontmoet de Oudegracht: ' . $e);
    json_out(['error' => 'Er ging iets mis op de server. Probeer het opnieuw.'], 500);
}

/* ------------------------------------------------------------------ */
/* Content en eerdere versies                                         */
/* ------------------------------------------------------------------ */

function action_get_content(): never
{
    json_out(load_content(db()));
}

function action_save_content(): never
{
    $username = require_auth();
    $input = json_decode(read_body(MAX_JSON_BYTES), true);
    if (!is_array($input)) {
        json_out(['error' => 'De gegevens konden niet worden gelezen. Probeer het opnieuw.'], 400);
    }
    ['errors' => $errors, 'content' => $content] = normalize_content($input);
    if ($errors) {
        json_out(['error' => 'Er zijn nog een paar dingen niet goed ingevuld.', 'details' => $errors], 400);
    }
    $content['updatedAt'] = iso_now();
    save_content(db(), $content, $username);
    json_out(['ok' => true, 'updatedAt' => $content['updatedAt'], 'content' => load_content(db())]);
}

function action_versions(): never
{
    require_auth();
    json_out(['backups' => list_versions(db(), 15)]);
}

function action_restore(): never
{
    $username = require_auth();
    $id = filter_var(qs('name'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($id === false) {
        json_out(['error' => 'Onbekende versie.'], 400);
    }
    $version = find_version(db(), $id);
    if ($version === null) {
        json_out(['error' => 'Deze versie bestaat niet meer.'], 404);
    }
    ['errors' => $errors, 'content' => $content] = normalize_content($version);
    if ($content === null) {
        json_out(['error' => 'Deze versie kan niet worden teruggezet.', 'details' => $errors], 400);
    }
    $content['updatedAt'] = iso_now();
    save_content(db(), $content, $username);
    json_out(['ok' => true, 'content' => load_content(db())]);
}

/* ------------------------------------------------------------------ */
/* Uploaden                                                           */
/* ------------------------------------------------------------------ */

/**
 * Uploaden in delen: de beheeromgeving stuurt het bestand in stukken van 2 MB.
 * Zo werkt ook een grote film, zonder de PHP-instellingen (post_max_size) aan te passen.
 *
 *   ?name=film.mp4  &id=<willekeurig>  &offset=<al verstuurde bytes>  &total=<grootte van het bestand>
 *
 * Zonder id/total is het één los bestand in één keer.
 */
function action_upload(): never
{
    require_auth();
    $type = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
    $ext = ALLOWED_UPLOADS[$type] ?? null;
    if ($ext === null) {
        json_out(['error' => 'Dit soort bestand kan niet worden geüpload. Gebruik JPG, PNG of WEBP voor beelden, MP4 of WEBM voor de film.'], 415);
    }

    $maxBytes = (int) config('max_upload_bytes');
    $chunked = qs('id') !== '' && qs('total') !== '';
    $id = $chunked ? qs('id') : bin2hex(random_bytes(8));
    $offset = $chunked ? filter_var(qs('offset') ?: '0', FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]) : 0;
    $total = $chunked ? filter_var(qs('total'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) : null;
    if (!preg_match('/^[a-z0-9]{8,64}$/', $id) || $offset === false || $total === false) {
        json_out(['error' => 'Ongeldig uploadverzoek.'], 400);
    }
    if ($total !== null && $total > $maxBytes) {
        json_out(['error' => 'Het bestand is te groot (maximaal 1 GB).'], 413);
    }

    ensure_dir(UPLOAD_DIR);
    $part = UPLOAD_DIR . '/.part-' . $id;
    if ($offset === 0) {
        remove_old_parts();
    } else {
        clearstatcache(true, $part);
        if (!is_file($part) || filesize($part) !== $offset) {
            @unlink($part);
            json_out(['error' => 'Het uploaden is onderbroken. Probeer het opnieuw.'], 409);
        }
    }

    $in = fopen('php://input', 'rb');
    $out = fopen($part, $offset === 0 ? 'wb' : 'ab');
    $limit = $chunked ? MAX_CHUNK_BYTES : $maxBytes;
    $bytes = stream_copy_to_stream($in, $out, $limit + 1);
    fclose($in);
    fclose($out);
    $size = $offset + (int) $bytes;
    if ($bytes === false || $bytes > $limit || $size > $maxBytes || ($total !== null && $size > $total)) {
        @unlink($part);
        json_out(['error' => 'Het bestand is te groot of het uploaden ging mis.'], 413);
    }
    if ($total !== null && $size < $total) {
        json_out(['ok' => true, 'received' => $size]); // wacht op het volgende deel
    }
    if ($size === 0) {
        @unlink($part);
        json_out(['error' => 'Het bestand is leeg.'], 400);
    }

    $filename = sprintf('%d-%s%s', (int) round(microtime(true) * 1000), safe_base(qs('name')), $ext);
    rename($part, UPLOAD_DIR . '/' . $filename);
    json_out(['ok' => true, 'url' => 'media/uploads/' . $filename, 'bytes' => $size]);
}

/** Veilige bestandsnaam: "Mijn foto (1).JPG" wordt "mijn-foto-1". */
function safe_base(string $name): string
{
    $base = preg_replace('/\.[^.]+$/', '', $name);
    if (class_exists('Normalizer')) {
        $base = Normalizer::normalize($base, Normalizer::FORM_KD) ?: $base;
    }
    $base = strtolower(trim((string) preg_replace('/[^A-Za-z0-9_-]+/', '-', $base), '-'));
    return substr($base, 0, 60) ?: 'bestand';
}

/** Halve uploads van meer dan een dag oud opruimen. */
function remove_old_parts(): void
{
    foreach (glob(UPLOAD_DIR . '/.part-*') ?: [] as $file) {
        if (filemtime($file) < time() - 86400) {
            @unlink($file);
        }
    }
}

/* ------------------------------------------------------------------ */
/* Inloggen en wachtwoord                                             */
/* ------------------------------------------------------------------ */

function action_login(): never
{
    $body = json_decode(read_body(10_000), true);
    $username = is_array($body) && is_string($body['username'] ?? null) ? trim($body['username']) : '';
    $password = is_array($body) && is_string($body['password'] ?? null) ? $body['password'] : '';

    $user = $username !== '' ? find_user(db(), $username) : null;
    $hash = $user['password_hash'] ?? DUMMY_HASH;
    if (!password_verify($password, $hash) || $user === null || $password === '') {
        usleep(600_000); // raden vertragen
        json_out(['error' => 'De gebruikersnaam of het wachtwoord klopt niet.'], 401);
    }
    if (password_needs_rehash($hash, PASSWORD_DEFAULT)) {
        set_password(db(), (int) $user['id'], $password);
    }

    start_session();
    session_regenerate_id(true); // nieuw sessie-id na inloggen
    $_SESSION = [
        'user_id' => (int) $user['id'],
        'username' => $user['username'],
        'expires' => time() + (int) config('session_hours') * 3600,
        'default_password' => hash_equals($password, DEFAULT_PASSWORD),
    ];
    json_out(['ok' => true, 'username' => $user['username'], 'defaultPassword' => $_SESSION['default_password']]);
}

function action_session(): never
{
    $loggedIn = is_logged_in();
    json_out([
        'loggedIn' => $loggedIn,
        'username' => $loggedIn ? $_SESSION['username'] : null,
        'defaultPassword' => $loggedIn && !empty($_SESSION['default_password']),
    ]);
}

function action_password(): never
{
    require_auth(true);
    $body = json_decode(read_body(10_000), true);
    $current = is_array($body) && is_string($body['current'] ?? null) ? $body['current'] : '';
    $new = is_array($body) && is_string($body['new'] ?? null) ? $body['new'] : '';

    $user = find_user_by_id(db(), (int) $_SESSION['user_id']);
    if ($user === null || !password_verify($current, $user['password_hash'])) {
        usleep(600_000);
        json_out(['error' => 'Je huidige wachtwoord klopt niet.'], 400);
    }
    if (preg_match_all('/./us', $new) < 8) {
        json_out(['error' => 'Kies een nieuw wachtwoord van minimaal 8 tekens.'], 400);
    }
    if (hash_equals($new, DEFAULT_PASSWORD)) {
        json_out(['error' => 'Kies een ander wachtwoord dan het standaardwachtwoord.'], 400);
    }
    set_password(db(), (int) $user['id'], $new);
    $_SESSION['default_password'] = false;
    session_write_close();
    json_out(['ok' => true]);
}

function action_logout(): never
{
    if (!empty($_COOKIE[SESSION_NAME])) {
        start_session();
        $_SESSION = [];
        session_destroy();
    }
    setcookie(SESSION_NAME, '', [
        'expires' => time() - 3600,
        'path' => cookie_path(),
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    json_out(['ok' => true]);
}
