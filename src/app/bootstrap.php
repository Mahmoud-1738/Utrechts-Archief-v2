<?php
/**
 * Ontmoet de Oudegracht: basis voor alle PHP-code.
 * Paden, instellingen, JSON-antwoorden en sessies. De database staat in db.php en repository.php.
 */

declare(strict_types=1);

if (PHP_VERSION_ID < 80100) {
    http_response_code(500);
    exit('Ontmoet de Oudegracht heeft PHP 8.1 of hoger nodig.');
}

ini_set('display_errors', '0'); // fouten nooit tussen de JSON zetten

define('APP_ROOT', dirname(__DIR__));                    // de map src/
if (!defined('PUBLIC_DIR')) {
    define('PUBLIC_DIR', APP_ROOT . '/public');
}
// DATA_DIR (sessies) en UPLOAD_DIR zijn aan te passen met omgevingsvariabelen (bijvoorbeeld voor de tests).
define('DATA_DIR', rtrim(getenv('DATA_DIR') ?: APP_ROOT . '/data', '/\\'));
define('SESSION_DIR', DATA_DIR . '/sessions');
define('UPLOAD_DIR', rtrim(getenv('UPLOAD_DIR') ?: PUBLIC_DIR . '/media/uploads', '/\\'));

// Het wachtwoord waarmee de database wordt geleverd. Het CMS waarschuwt zolang het in gebruik is.
const DEFAULT_PASSWORD = 'oudegracht';

require_once __DIR__ . '/security.php';
require_once __DIR__ . '/content.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/repository.php';

// Waarschuwingen (bijvoorbeeld een map die niet beschrijfbaar is) worden echte fouten.
set_error_handler(static function (int $level, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $level)) {
        return false;
    }
    throw new ErrorException($message, 0, $level, $file, $line);
});

/* ------------------------------------------------------------------ */
/* Instellingen                                                       */
/* ------------------------------------------------------------------ */

function config(string $key): mixed
{
    static $config = null;
    if ($config === null) {
        $config = require APP_ROOT . '/config.php';
        $local = APP_ROOT . '/config.local.php';
        if (is_file($local)) {
            $config = array_replace_recursive($config, require $local);
        }
        $env = ['DB_HOST' => 'host', 'DB_PORT' => 'port', 'DB_NAME' => 'name', 'DB_USER' => 'user', 'DB_PASSWORD' => 'password'];
        foreach ($env as $variable => $field) {
            $value = getenv($variable);
            if (is_string($value) && ($value !== '' || $variable === 'DB_PASSWORD')) {
                $config['db'][$field] = $value;
            }
        }
    }
    return $config[$key] ?? null;
}

/* ------------------------------------------------------------------ */
/* Antwoorden                                                         */
/* ------------------------------------------------------------------ */

function json_out(array $data, int $status = 200): never
{
    http_response_code($status);
    security_headers();
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    if (function_exists('ob_gzhandler') && !ini_get('zlib.output_compression')) {
        ob_start('ob_gzhandler'); // ingepakt (gzip) als de browser dat kan
    }
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Leest de body van het verzoek, met een maximale grootte. */
function read_body(int $maxBytes): string
{
    $body = (string) file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if (strlen($body) > $maxBytes) {
        json_out(['error' => 'Er zijn te veel gegevens verstuurd.'], 413);
    }
    return $body;
}

/** Wijzigingen mogen alleen vanaf dezelfde website komen (extra bescherming naast de cookie). */
function require_same_origin(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === '') {
        return; // oudere browsers en tools sturen geen Origin mee
    }
    $host = parse_url($origin, PHP_URL_HOST);
    $port = parse_url($origin, PHP_URL_PORT);
    $originHost = $host ? $host . ($port ? ':' . $port : '') : '';
    if ($originHost === '' || strcasecmp($originHost, (string) ($_SERVER['HTTP_HOST'] ?? '')) !== 0) {
        json_out(['error' => 'Dit verzoek komt niet van deze website en is geweigerd.'], 403);
    }
}

function ensure_dir(string $dir): void
{
    if (!is_dir($dir)) {
        mkdir($dir, 0775, true);
    }
}

/** Tijdstip als 2026-11-30T17:20:31.123Z (zoals JavaScript dat ook schrijft). */
function iso_now(): string
{
    $t = microtime(true);
    return gmdate('Y-m-d\TH:i:s', (int) $t) . sprintf('.%03dZ', (int) (($t - floor($t)) * 1000));
}

/* ------------------------------------------------------------------ */
/* Sessies (inloggen in de beheeromgeving)                            */
/* ------------------------------------------------------------------ */

const SESSION_NAME = 'cms_session';

function is_https(): bool
{
    return request_is_https();
}

/** Het cookie geldt alleen voor deze app, ook als hij in een submap staat (bijvoorbeeld in XAMPP). */
function cookie_path(): string
{
    $dir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/'));
    return rtrim($dir, '/') . '/';
}

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    ensure_dir(SESSION_DIR);
    $lifetime = (int) config('session_hours') * 3600;
    // Sessies in een eigen map, zodat andere PHP-apps ze niet te vroeg opruimen.
    ini_set('session.save_path', SESSION_DIR);
    ini_set('session.gc_maxlifetime', (string) $lifetime);
    ini_set('session.gc_probability', '1');
    ini_set('session.gc_divisor', '100');
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name(SESSION_NAME);
    session_set_cookie_params([
        'lifetime' => $lifetime,
        'path' => cookie_path(),
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
}

function is_logged_in(): bool
{
    if (empty($_COOKIE[SESSION_NAME])) {
        return false; // geen cookie: geen sessie aanmaken
    }
    start_session();
    $expires = (int) ($_SESSION['expires'] ?? 0);
    if ($expires > 0 && $expires < time()) {
        $_SESSION = [];
    }
    return !empty($_SESSION['user_id']) && $expires >= time();
}

/**
 * Stopt met 401 als niemand is ingelogd. Geeft de gebruikersnaam terug.
 * De sessie wordt daarna vrijgegeven, zodat lange uploads andere verzoeken niet blokkeren.
 */
function require_auth(bool $keepSessionOpen = false): string
{
    if (!is_logged_in()) {
        json_out(['error' => 'Je bent niet (meer) ingelogd. Log opnieuw in.'], 401);
    }
    $username = (string) ($_SESSION['username'] ?? '');
    if (!$keepSessionOpen) {
        session_write_close();
    }
    return $username;
}
