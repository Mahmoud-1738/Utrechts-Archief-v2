<?php
/**
 * Film en geluid versturen met ondersteuning voor 'Range'-verzoeken.
 *
 * De browser vraagt een film in stukken op (bijvoorbeeld "bytes=5000000-"). Dat is nodig om
 * vooruit en terug te kunnen spoelen. De ingebouwde PHP-server kan dat zelf niet; Apache wel.
 * Open stukken worden beperkt tot 4 MB, zodat de server (die maar één verzoek tegelijk doet)
 * snel weer vrij is voor andere verzoeken, zoals de beelden en de content.
 */

declare(strict_types=1);

const MEDIA_TYPES = [
    'mp4' => 'video/mp4',
    'webm' => 'video/webm',
    'mp3' => 'audio/mpeg',
    'ogg' => 'audio/ogg',
    'wav' => 'audio/wav',
];
const MAX_SLICE_BYTES = 4 * 1024 * 1024;

function stream_media(string $file): never
{
    $size = (int) filesize($file);
    $type = MEDIA_TYPES[strtolower(pathinfo($file, PATHINFO_EXTENSION))] ?? 'application/octet-stream';
    $start = 0;
    $end = $size - 1;
    $partial = false;

    $range = trim((string) ($_SERVER['HTTP_RANGE'] ?? ''));
    if ($range !== '') {
        if (!preg_match('/^bytes=(\d*)-(\d*)$/', $range, $m) || ($m[1] === '' && $m[2] === '')) {
            range_not_satisfiable($size);
        }
        if ($m[1] === '') {                       // "bytes=-500": de laatste 500 bytes
            $start = max(0, $size - (int) $m[2]);
        } else {
            $start = (int) $m[1];
            if ($m[2] !== '') {
                $end = min((int) $m[2], $size - 1);
            }
        }
        if ($start >= $size || $start > $end) {
            range_not_satisfiable($size);
        }
        $end = min($end, $start + MAX_SLICE_BYTES - 1);
        $partial = true;
    }

    header('Accept-Ranges: bytes');
    header('Content-Type: ' . $type);
    header('Cache-Control: public, max-age=3600');
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', (int) filemtime($file)) . ' GMT');
    if ($partial) {
        http_response_code(206);
        header("Content-Range: bytes $start-$end/$size");
    }
    header('Content-Length: ' . ($end - $start + 1));
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD') {
        exit;
    }

    $fp = fopen($file, 'rb');
    fseek($fp, $start);
    $left = $end - $start + 1;
    while ($left > 0 && !feof($fp) && !connection_aborted()) {
        $buffer = (string) fread($fp, min(65536, $left));
        echo $buffer;
        flush();
        $left -= strlen($buffer);
    }
    fclose($fp);
    exit;
}

function range_not_satisfiable(int $size): never
{
    http_response_code(416);
    header("Content-Range: bytes */$size");
    exit;
}
