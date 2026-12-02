<?php
/**
 * Alleen voor de ingebouwde PHP-server (ontwikkelen en het digibord):
 *
 *     php -S localhost:8000 -t public router.php
 *
 * Apache (bijvoorbeeld XAMPP) heeft dit bestand niet nodig.
 */

declare(strict_types=1);

$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));

// Verborgen bestanden (zoals .htaccess of halve uploads) nooit laten zien.
if (preg_match('#(^|/)\.#', $path)) {
    http_response_code(404);
    echo 'Niet gevonden';
    return true;
}

// Film en geluid zelf versturen, met 'Range', zodat vooruit- en terugspoelen werkt.
if (preg_match('/\.(mp4|webm|mp3|ogg|wav)$/i', $path)) {
    $root = realpath(__DIR__ . '/public');
    $file = realpath($root . $path);
    if ($root !== false && $file !== false && str_starts_with($file, $root . DIRECTORY_SEPARATOR) && is_file($file)) {
        require __DIR__ . '/app/stream.php';
        stream_media($file);
    }
}

return false; // al het andere verstuurt de ingebouwde server zelf
