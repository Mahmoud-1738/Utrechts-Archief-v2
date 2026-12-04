<?php
/**
 * Alleen voor de ingebouwde PHP-server (ontwikkelen en het digibord):
 *
 *     php -S localhost:8000 -t public router.php
 *
 * De ingebouwde server kan zelf geen beveiligingsheaders toevoegen en niet vooruit- en terugspoelen
 * in een film. Daarom verstuurt dit bestand de bestanden zelf. Apache (XAMPP) heeft het niet nodig.
 */

declare(strict_types=1);

require __DIR__ . '/app/security.php';

const STATIC_TYPES = [
    'html' => 'text/html; charset=utf-8',
    'css' => 'text/css; charset=utf-8',
    'js' => 'text/javascript; charset=utf-8',
    'json' => 'application/json; charset=utf-8',
    'txt' => 'text/plain; charset=utf-8',
    'svg' => 'image/svg+xml',
    'png' => 'image/png',
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'webp' => 'image/webp',
    'gif' => 'image/gif',
    'ico' => 'image/x-icon',
    'woff2' => 'font/woff2',
    'woff' => 'font/woff',
];

$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));

// Verborgen bestanden (zoals .htaccess of halve uploads) nooit laten zien.
if (preg_match('#(^|/)\.#', $path)) {
    security_headers();
    http_response_code(404);
    echo 'Niet gevonden';
    return true;
}

$root = realpath(__DIR__ . '/public');
$target = $root . str_replace('/', DIRECTORY_SEPARATOR, $path);
if (is_dir($target)) {
    if (!str_ends_with($path, '/')) { // /cms wordt /cms/
        header('Location: ' . $path . '/', true, 301);
        return true;
    }
    $target .= DIRECTORY_SEPARATOR . 'index.html';
}
$file = realpath($target);
if ($root === false || $file === false || !str_starts_with($file, $root . DIRECTORY_SEPARATOR) || !is_file($file)) {
    return false; // bestaat niet: de ingebouwde server geeft 404
}

$ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
if ($ext === 'php') {
    return false; // api.php: PHP voert het zelf uit (en zet zelf de headers)
}

security_headers();

// Film en geluid in stukken (range requests), zodat vooruit- en terugspoelen werkt.
if (in_array($ext, ['mp4', 'webm', 'mp3', 'ogg', 'wav'], true)) {
    require __DIR__ . '/app/stream.php';
    stream_media($file);
}

if (!isset(STATIC_TYPES[$ext])) {
    return false;
}

$modified = (int) filemtime($file);
header('Content-Type: ' . STATIC_TYPES[$ext]);
header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $modified) . ' GMT');
// Pagina's altijd vers; eigen CSS/JS een uur; lettertypen, beelden en bibliotheken (veranderen niet) 30 dagen
$longCache = str_starts_with($path, '/vendor/') || str_starts_with($path, '/media/') || in_array($ext, ['woff2', 'woff', 'ico', 'png', 'jpg', 'jpeg', 'webp', 'svg'], true);
header('Cache-Control: ' . ($ext === 'html' ? 'no-cache' : ($longCache ? 'public, max-age=2592000' : 'public, max-age=3600')));
$since = strtotime((string) ($_SERVER['HTTP_IF_MODIFIED_SINCE'] ?? ''));
if ($since !== false && $since >= $modified) {
    http_response_code(304);
    return true;
}
$body = (string) file_get_contents($file);
// Tekstbestanden ingepakt versturen (gzip), als de browser dat kan
if (in_array($ext, ['html', 'css', 'js', 'json', 'svg', 'txt'], true) && function_exists('gzencode')
    && str_contains((string) ($_SERVER['HTTP_ACCEPT_ENCODING'] ?? ''), 'gzip')) {
    $body = (string) gzencode($body, 6);
    header('Content-Encoding: gzip');
    header('Vary: Accept-Encoding');
}
header('Content-Length: ' . strlen($body));
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') {
    echo $body;
}
return true;
