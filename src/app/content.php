<?php
/**
 * Content controleren en opschonen.
 *
 * normalize_content() bouwt een schoon content-object op uit de invoer:
 * onbekende velden vallen weg, teksten krijgen een maximale lengte en de
 * plekken worden op tijd gesorteerd. Fouten komen terug als begrijpelijke
 * Nederlandse zinnen, zodat medewerkers weten wat ze moeten aanpassen.
 */

declare(strict_types=1);

/** Een JSON-object (geen lijst) of een lege array. */
function n_obj(mixed $value): array
{
    return is_array($value) && !array_is_list($value) ? $value : [];
}

/** Tekst met een maximale lengte in tekens (werkt ook zonder de mbstring-extensie). */
function n_str(mixed $value, int $max = 5000): string
{
    if (!is_string($value)) {
        return '';
    }
    if (strlen($value) <= $max) {
        return $value;
    }
    return preg_match('/^.{0,' . $max . '}/us', $value, $m) ? $m[0] : '';
}

/** Tekst in het Nederlands en het Engels. */
function n_text(mixed $value, int $max = 5000): array
{
    $obj = n_obj($value);
    return ['nl' => n_str($obj['nl'] ?? null, $max), 'en' => n_str($obj['en'] ?? null, $max)];
}

/** Een eindig getal, of null. */
function n_num(mixed $value): int|float|null
{
    return (is_int($value) || is_float($value)) && is_finite((float) $value) ? $value : null;
}

/** Een punt op de kaart [breedtegraad, lengtegraad], of null. */
function n_point(mixed $value): ?array
{
    if (!is_array($value) || !array_is_list($value) || count($value) < 2) {
        return null;
    }
    $lat = n_num($value[0]);
    $lng = n_num($value[1]);
    return $lat === null || $lng === null ? null : [$lat, $lng];
}

/**
 * Een adres: http(s) of (als dat mag) een pad binnen de site, zoals media/uploads/foto.jpg.
 * Andere soorten adressen (zoals javascript:) worden geweigerd.
 */
function n_url(mixed $value, bool $allowRelative, int $max = 500): string
{
    $url = trim(n_str($value, $max));
    if ($url === '') {
        return '';
    }
    if (preg_match('#^https?://[^\s<>"]+$#i', $url)) {
        return $url;
    }
    if ($allowRelative && preg_match('#^[A-Za-z0-9_./-]+$#', $url) && !str_contains($url, '..') && !str_starts_with($url, '//')) {
        return $url;
    }
    return '';
}

/**
 * @return array{errors: string[], content: ?array}
 */
function normalize_content(mixed $input): array
{
    $errors = [];
    if (!is_array($input) || ($input !== [] && array_is_list($input))) {
        return ['errors' => ['De content is geen geldig object.'], 'content' => null];
    }

    $s = n_obj($input['settings'] ?? null);
    $m = n_obj($s['map'] ?? null);
    $idleSeconds = n_num($s['idleSeconds'] ?? null);
    $idleCountdown = n_num($s['idleCountdown'] ?? null);
    $maxNativeZoom = n_num($m['maxNativeZoom'] ?? null);
    $zoom = n_num($m['zoom'] ?? null);
    $settings = [
        'video' => n_url($s['video'] ?? null, true),
        'videoIsPlaceholder' => (bool) ($s['videoIsPlaceholder'] ?? false),
        'idleSeconds' => $idleSeconds === null ? null : (int) round($idleSeconds),
        'idleCountdown' => $idleCountdown === null ? null : (int) round($idleCountdown),
        'map' => [
            'tiles' => n_str($m['tiles'] ?? null, 500),
            'attribution' => n_str($m['attribution'] ?? null, 300),
            'maxNativeZoom' => $maxNativeZoom ? max(1, min(22, (int) round($maxNativeZoom))) : 19,
            'zoom' => $zoom ? max(1, min(22, $zoom)) : 17,
            'routeStart' => n_point($m['routeStart'] ?? null),
            'routeEnd' => n_point($m['routeEnd'] ?? null),
        ],
    ];
    if ($settings['video'] === '' && trim(n_str($s['video'] ?? null)) !== '') {
        $errors[] = 'Instellingen: de film moet een bestand op deze website zijn (bijvoorbeeld media/uploads/film.mp4).';
    } elseif ($settings['video'] === '') {
        $errors[] = 'Instellingen: er is geen film gekozen.';
    }
    if (!($settings['idleSeconds'] !== null && $settings['idleSeconds'] >= 20 && $settings['idleSeconds'] <= 900)) {
        $errors[] = 'Instellingen: "Na hoeveel seconden zonder aanraking" moet tussen 20 en 900 liggen.';
    }
    // WCAG 2.2.1: bezoekers krijgen minimaal 20 seconden om aan te geven dat ze er nog zijn.
    if (!($settings['idleCountdown'] !== null && $settings['idleCountdown'] >= 20 && $settings['idleCountdown'] <= 120)) {
        $errors[] = 'Instellingen: het aftellen moet tussen 20 en 120 seconden liggen (minimaal 20 voor toegankelijkheid).';
    }
    if ($settings['map']['tiles'] !== '' && !str_contains($settings['map']['tiles'], '{z}')) {
        $errors[] = 'Instellingen: het adres van de kaarttegels moet {z}, {x} en {y} bevatten.';
    }
    if ($settings['map']['tiles'] !== '' && !preg_match('#^https?://#i', $settings['map']['tiles'])) {
        $errors[] = 'Instellingen: het adres van de kaarttegels moet beginnen met https://';
    }

    $intro = n_obj($input['intro'] ?? null);
    $about = n_obj($input['about'] ?? null);
    $content = [
        'settings' => $settings,
        'intro' => ['title' => n_text($intro['title'] ?? null, 200), 'text' => n_text($intro['text'] ?? null)],
        'about' => ['makers' => n_text($about['makers'] ?? null, 500)],
        'stops' => [],
    ];
    if (trim($content['intro']['title']['nl']) === '') {
        $errors[] = 'Algemeen: de Nederlandse titel van de introductie is verplicht.';
    }

    $stops = $input['stops'] ?? null;
    if (!is_array($stops) || !array_is_list($stops)) {
        $errors[] = 'Er is geen lijst met plekken.';
        return ['errors' => $errors, 'content' => null];
    }

    $ids = [];
    $codes = [];
    foreach ($stops as $i => $raw) {
        $stop = n_obj($raw);
        $code = trim(n_str($stop['code'] ?? null, 10));
        $label = 'Plek ' . ($code !== '' ? $code : $i + 1);
        $id = n_str($stop['id'] ?? null, 80);
        $clean = [
            'id' => preg_match('/^[A-Za-z0-9_-]+$/', $id) ? $id : 'plek-' . bin2hex(random_bytes(4)),
            'code' => $code,
            'kind' => ($stop['kind'] ?? null) === 'brug' ? 'brug' : 'plek',
            'time' => n_num($stop['time'] ?? null),
            'lat' => n_num($stop['lat'] ?? null),
            'lng' => n_num($stop['lng'] ?? null),
            'title' => n_text($stop['title'] ?? null, 200),
            'text' => n_text($stop['text'] ?? null),
            'question' => n_text($stop['question'] ?? null, 300),
            'images' => [],
            'requestedImages' => [],
        ];

        if ($code === '') {
            $errors[] = "$label: het nummer is verplicht (bijvoorbeeld 2 of 2a).";
        } elseif (isset($codes[strtolower($code)])) {
            $errors[] = "$label: dit nummer wordt al gebruikt door een andere plek.";
        }
        $codes[strtolower($code)] = true;
        if (isset($ids[$clean['id']])) {
            $clean['id'] .= '-' . $i;
        }
        $ids[$clean['id']] = true;
        if (trim($clean['title']['nl']) === '') {
            $errors[] = "$label: de Nederlandse titel is verplicht.";
        }
        if (!($clean['time'] !== null && $clean['time'] >= 0 && $clean['time'] <= 86400)) {
            $errors[] = "$label: kies het moment in de film waarop de boot hier is.";
        }
        if (!($clean['lat'] !== null && $clean['lng'] !== null
            && $clean['lat'] >= -90 && $clean['lat'] <= 90 && $clean['lng'] >= -180 && $clean['lng'] <= 180)) {
            $errors[] = "$label: zet de plek op de kaart.";
        }

        $images = $stop['images'] ?? [];
        foreach (is_array($images) && array_is_list($images) ? $images : [] as $j => $rawImage) {
            $im = n_obj($rawImage);
            $image = [
                'src' => n_url($im['src'] ?? null, true),
                'alt' => n_text($im['alt'] ?? null, 300),
                'caption' => n_text($im['caption'] ?? null, 300),
                'credit' => n_str($im['credit'] ?? null, 200),
                'archiveUrl' => n_url($im['archiveUrl'] ?? null, false),
            ];
            if ($image['src'] === '') {
                continue; // lege regel overslaan
            }
            if ($image['archiveUrl'] === '' && trim(n_str($im['archiveUrl'] ?? null)) !== '') {
                $errors[] = "$label, afbeelding " . ($j + 1) . ': de link naar de beeldbank moet beginnen met https://';
            }
            if (trim($image['alt']['nl']) === '') {
                $errors[] = "$label, afbeelding " . ($j + 1) . ': schrijf een korte beschrijving (alt-tekst). Die is nodig voor bezoekers die slecht zien.';
            }
            $clean['images'][] = $image;
        }

        $requested = $stop['requestedImages'] ?? [];
        foreach (is_array($requested) && array_is_list($requested) ? $requested : [] as $url) {
            $url = n_url($url, false);
            if ($url !== '') {
                $clean['requestedImages'][] = $url;
            }
        }

        $content['stops'][] = $clean;
    }

    usort($content['stops'], static fn (array $a, array $b): int => ($a['time'] ?? 0) <=> ($b['time'] ?? 0));
    return ['errors' => $errors, 'content' => $content];
}
