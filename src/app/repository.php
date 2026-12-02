<?php
/**
 * Alles wat de app in de database leest en schrijft.
 *
 * De app en het CMS werken met één content-object (instellingen, teksten en plekken).
 * In de database staat dat verdeeld over tabellen:
 *
 *   settings          instellingen en algemene teksten (één rij)
 *   stops             bruggen en plekken langs de route
 *   images            beelden bij een plek (in volgorde)
 *   requested_images  door het archief aangewezen beelden (links naar de beeldbank)
 *   content_versions  eerdere versies, om terug te kunnen zetten
 *   users             medewerkers die de beheeromgeving mogen gebruiken
 */

declare(strict_types=1);

/** "8.00" wordt 8 en "17.50" wordt 17.5 */
function num_out(string|int|float $value): int|float
{
    $f = (float) $value;
    return floor($f) === $f && abs($f) < PHP_INT_MAX ? (int) $f : $f;
}

/** Tijdstip in UTC voor een DATETIME(3)-kolom, bijvoorbeeld 2026-11-30 17:20:31.123 */
function utc_datetime(): string
{
    $t = microtime(true);
    return gmdate('Y-m-d H:i:s', (int) $t) . sprintf('.%03d', (int) (($t - floor($t)) * 1000));
}

/* ------------------------------------------------------------------ */
/* Content                                                            */
/* ------------------------------------------------------------------ */

/** Alle content uit de database, in de vorm die de app en het CMS gebruiken. */
function load_content(PDO $pdo): array
{
    $s = $pdo->query('SELECT * FROM settings WHERE id = 1')->fetch();
    if (!$s) {
        throw new DatabaseError('De database is leeg. Importeer src/database/oudegracht.sql opnieuw (zie de README).');
    }

    $images = [];
    foreach ($pdo->query('SELECT * FROM images ORDER BY stop_id, position, id') as $row) {
        $images[$row['stop_id']][] = [
            'src' => $row['src'],
            'alt' => ['nl' => $row['alt_nl'], 'en' => $row['alt_en']],
            'caption' => ['nl' => $row['caption_nl'], 'en' => $row['caption_en']],
            'credit' => $row['credit'],
            'archiveUrl' => $row['archive_url'],
        ];
    }

    $requested = [];
    foreach ($pdo->query('SELECT stop_id, url FROM requested_images ORDER BY stop_id, position, id') as $row) {
        $requested[$row['stop_id']][] = $row['url'];
    }

    $stops = [];
    foreach ($pdo->query('SELECT * FROM stops ORDER BY time_seconds, id') as $row) {
        $stops[] = [
            'id' => $row['slug'],
            'code' => $row['code'],
            'kind' => $row['kind'],
            'time' => num_out($row['time_seconds']),
            'lat' => (float) $row['lat'],
            'lng' => (float) $row['lng'],
            'title' => ['nl' => $row['title_nl'], 'en' => $row['title_en']],
            'text' => ['nl' => $row['text_nl'], 'en' => $row['text_en']],
            'question' => ['nl' => $row['question_nl'], 'en' => $row['question_en']],
            'images' => $images[$row['id']] ?? [],
            'requestedImages' => $requested[$row['id']] ?? [],
        ];
    }

    $point = static fn (mixed $lat, mixed $lng): ?array => $lat === null || $lng === null ? null : [(float) $lat, (float) $lng];

    return [
        'settings' => [
            'video' => $s['video'],
            'videoIsPlaceholder' => (bool) $s['video_is_placeholder'],
            'idleSeconds' => (int) $s['idle_seconds'],
            'idleCountdown' => (int) $s['idle_countdown'],
            'map' => [
                'tiles' => $s['map_tiles'],
                'attribution' => $s['map_attribution'],
                'maxNativeZoom' => (int) $s['map_max_native_zoom'],
                'zoom' => num_out($s['map_zoom']),
                'routeStart' => $point($s['route_start_lat'], $s['route_start_lng']),
                'routeEnd' => $point($s['route_end_lat'], $s['route_end_lng']),
            ],
        ],
        'intro' => [
            'title' => ['nl' => $s['intro_title_nl'], 'en' => $s['intro_title_en']],
            'text' => ['nl' => $s['intro_text_nl'], 'en' => $s['intro_text_en']],
        ],
        'about' => ['makers' => ['nl' => $s['about_makers_nl'], 'en' => $s['about_makers_en']]],
        'stops' => $stops,
        'updatedAt' => $s['updated_at'],
    ];
}

/**
 * Slaat (gecontroleerde) content op. Eerst wordt de huidige versie bewaard in content_versions.
 * Alles gebeurt in één transactie: gaat er iets mis, dan verandert er niets.
 */
function save_content(PDO $pdo, array $content, string $savedBy): void
{
    $pdo->beginTransaction();
    try {
        $pdo->query('SELECT id FROM settings WHERE id = 1 FOR UPDATE'); // twee keer tegelijk opslaan kan niet

        $previous = load_content($pdo);
        $pdo->prepare('INSERT INTO content_versions (saved_at, saved_by, data) VALUES (?, ?, ?)')->execute([
            utc_datetime(),
            $savedBy,
            json_encode($previous, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
        ]);
        prune_versions($pdo);

        $s = $content['settings'];
        $m = $s['map'];
        $pdo->prepare(
            'UPDATE settings SET video = ?, video_is_placeholder = ?, idle_seconds = ?, idle_countdown = ?,
                map_tiles = ?, map_attribution = ?, map_max_native_zoom = ?, map_zoom = ?,
                route_start_lat = ?, route_start_lng = ?, route_end_lat = ?, route_end_lng = ?,
                intro_title_nl = ?, intro_title_en = ?, intro_text_nl = ?, intro_text_en = ?,
                about_makers_nl = ?, about_makers_en = ?, updated_at = ?
             WHERE id = 1'
        )->execute([
            $s['video'], (int) $s['videoIsPlaceholder'], $s['idleSeconds'], $s['idleCountdown'],
            $m['tiles'], $m['attribution'], $m['maxNativeZoom'], $m['zoom'],
            $m['routeStart'][0] ?? null, $m['routeStart'][1] ?? null, $m['routeEnd'][0] ?? null, $m['routeEnd'][1] ?? null,
            $content['intro']['title']['nl'], $content['intro']['title']['en'],
            $content['intro']['text']['nl'], $content['intro']['text']['en'],
            $content['about']['makers']['nl'], $content['about']['makers']['en'],
            $content['updatedAt'] ?? null,
        ]);

        // Plekken opnieuw opbouwen; beelden en links gaan mee weg (ON DELETE CASCADE).
        $pdo->exec('DELETE FROM stops');
        $insertStop = $pdo->prepare(
            'INSERT INTO stops (slug, code, kind, time_seconds, lat, lng, title_nl, title_en, text_nl, text_en, question_nl, question_en)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $insertImage = $pdo->prepare(
            'INSERT INTO images (stop_id, position, src, alt_nl, alt_en, caption_nl, caption_en, credit, archive_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $insertRequested = $pdo->prepare('INSERT INTO requested_images (stop_id, position, url) VALUES (?, ?, ?)');

        foreach ($content['stops'] as $stop) {
            $insertStop->execute([
                $stop['id'], $stop['code'], $stop['kind'], $stop['time'], $stop['lat'], $stop['lng'],
                $stop['title']['nl'], $stop['title']['en'], $stop['text']['nl'], $stop['text']['en'],
                $stop['question']['nl'], $stop['question']['en'],
            ]);
            $stopId = (int) $pdo->lastInsertId();
            foreach ($stop['images'] as $position => $im) {
                $insertImage->execute([
                    $stopId, $position, $im['src'], $im['alt']['nl'], $im['alt']['en'],
                    $im['caption']['nl'], $im['caption']['en'], $im['credit'], $im['archiveUrl'],
                ]);
            }
            foreach ($stop['requestedImages'] as $position => $url) {
                $insertRequested->execute([$stopId, $position, $url]);
            }
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

/* ------------------------------------------------------------------ */
/* Eerdere versies                                                    */
/* ------------------------------------------------------------------ */

function prune_versions(PDO $pdo): void
{
    $keep = max(1, (int) config('max_versions'));
    $oldestKept = $pdo->query('SELECT id FROM content_versions ORDER BY id DESC LIMIT 1 OFFSET ' . ($keep - 1))->fetchColumn();
    if ($oldestKept !== false) {
        $pdo->prepare('DELETE FROM content_versions WHERE id < ?')->execute([(int) $oldestKept]);
    }
}

/** De nieuwste eerdere versies (zonder de inhoud). */
function list_versions(PDO $pdo, int $limit = 15): array
{
    $rows = $pdo->query('SELECT id, saved_at, saved_by FROM content_versions ORDER BY id DESC LIMIT ' . max(1, $limit))->fetchAll();
    return array_map(static fn (array $row): array => [
        'name' => (string) $row['id'],
        'savedAt' => str_replace(' ', 'T', (string) $row['saved_at']) . 'Z',
        'savedBy' => $row['saved_by'],
    ], $rows);
}

/** De inhoud van één eerdere versie, of null. */
function find_version(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare('SELECT data FROM content_versions WHERE id = ?');
    $stmt->execute([$id]);
    $data = $stmt->fetchColumn();
    $decoded = $data === false ? null : json_decode((string) $data, true);
    return is_array($decoded) ? $decoded : null;
}

/* ------------------------------------------------------------------ */
/* Gebruikers                                                         */
/* ------------------------------------------------------------------ */

function find_user(PDO $pdo, string $username): ?array
{
    $stmt = $pdo->prepare('SELECT id, username, password_hash FROM users WHERE username = ?');
    $stmt->execute([$username]);
    return $stmt->fetch() ?: null;
}

function find_user_by_id(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare('SELECT id, username, password_hash FROM users WHERE id = ?');
    $stmt->execute([$id]);
    return $stmt->fetch() ?: null;
}

function set_password(PDO $pdo, int $userId, string $password): void
{
    $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
        ->execute([password_hash($password, PASSWORD_DEFAULT), $userId]);
}
