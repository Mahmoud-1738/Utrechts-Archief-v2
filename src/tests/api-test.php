<?php
/**
 * Tests voor de PHP-kant: content controleren, database, inloggen, opslaan, versies, uploads en de film.
 *
 * Draaien (in de map src, met MySQL aan in XAMPP):   php tests/api-test.php
 *
 * De tests maken een tijdelijke testdatabase (oudegracht_test_…) en een tijdelijke uploadmap,
 * en ruimen die na afloop weer op. Je echte database en uploads blijven onaangeroerd.
 */

declare(strict_types=1);

$src = dirname(__DIR__);
$suffix = bin2hex(random_bytes(4));
$dbName = 'oudegracht_test_' . $suffix;
$tmp = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'oudegracht-test-' . $suffix;
mkdir($tmp . '/uploads', 0777, true);

require $src . '/app/content.php';

$env = getenv();
$env['DB_NAME'] = $dbName;
$env['DATA_DIR'] = $tmp;
$env['UPLOAD_DIR'] = $tmp . '/uploads';
$null = PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null';

/* ------------------------------------------------------------------ */
/* Hulpjes                                                            */
/* ------------------------------------------------------------------ */

$results = ['pass' => 0, 'fail' => 0];

function test(string $name, callable $fn): void
{
    global $results;
    try {
        $fn();
        $results['pass']++;
        echo "  ✔ $name\n";
    } catch (Throwable $e) {
        $results['fail']++;
        echo "  ✘ $name\n      " . $e->getMessage() . "\n";
    }
}

function check(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

/** Een PHP-script uitvoeren met de testomgeving; geeft [exitcode, uitvoer]. */
function run_php(array $args, array $extraEnv = []): array
{
    global $src, $env, $null;
    $process = proc_open(array_merge([PHP_BINARY], $args), [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $src, $extraEnv + $env);
    fclose($pipes[0]);
    $out = stream_get_contents($pipes[1]) . stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    return [proc_close($process), $out];
}

/** Een ingebouwde PHP-server starten; geeft [proces, adres]. */
function start_server(array $extraEnv = []): array
{
    global $src, $env, $null;
    $socket = stream_socket_server('tcp://127.0.0.1:0');
    $port = (int) substr(strrchr(stream_socket_get_name($socket, false), ':'), 1);
    fclose($socket);
    $process = proc_open(
        [PHP_BINARY, '-S', "127.0.0.1:$port", '-t', $src . '/public', $src . '/router.php'],
        [0 => ['pipe', 'r'], 1 => ['file', $null, 'w'], 2 => ['file', $null, 'w']],
        $pipes,
        $src,
        $extraEnv + $env
    );
    for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $port); $i++) {
        usleep(100_000);
    }
    return [$process, "http://127.0.0.1:$port/"];
}

/** Klein HTTP-hulpje zonder extensies: geeft status, headers (kleine letters) en body terug. */
function http(string $method, string $path, mixed $body = null, array $headers = [], ?string $base = null): array
{
    global $cookie;
    $base ??= $GLOBALS['base'];
    if ($cookie) {
        $headers[] = 'Cookie: ' . $cookie;
    }
    if (is_array($body)) {
        $body = json_encode($body);
        $headers[] = 'Content-Type: application/json';
    }
    $context = stream_context_create(['http' => [
        'method' => $method,
        'header' => implode("\r\n", $headers),
        'content' => (string) $body,
        'ignore_errors' => true,
        'timeout' => 20,
    ]]);
    $raw = @file_get_contents($base . $path, false, $context);
    $lines = function_exists('http_get_last_response_headers') ? (http_get_last_response_headers() ?? []) : ($http_response_header ?? []);
    preg_match('#^HTTP/\S+\s+(\d+)#', $lines[0] ?? '', $m);
    $out = [];
    foreach (array_slice($lines, 1) as $line) {
        [$key, $value] = array_map('trim', explode(':', $line, 2)) + [1 => ''];
        $out[strtolower($key)][] = $value;
    }
    return ['status' => (int) ($m[1] ?? 0), 'headers' => $out, 'body' => (string) $raw, 'json' => json_decode((string) $raw, true)];
}

function content(): array
{
    return http('GET', 'api.php?action=content')['json'];
}

function login(string $username, string $password): array
{
    global $cookie;
    $cookie = '';
    $res = http('POST', 'api.php?action=login', ['username' => $username, 'password' => $password]);
    preg_match('/cms_session=[^;]+/', implode('; ', $res['headers']['set-cookie'] ?? []), $m);
    $cookie = $m[0] ?? '';
    return $res;
}

/* ------------------------------------------------------------------ */
/* Testdatabase en server                                             */
/* ------------------------------------------------------------------ */

echo "\nOntmoet de Oudegracht – tests\n";
[$code, $out] = run_php(['database/install.php', '--force']);
if ($code !== 0) {
    echo "\nDe testdatabase kon niet worden gemaakt. Staat MySQL aan in XAMPP?\n$out\n";
    exit(1);
}
[$server, $base] = start_server();
$cookie = '';

echo "\nContent controleren\n";

test('de content uit de database is geldig', function () {
    ['errors' => $errors, 'content' => $c] = normalize_content(content());
    check($errors === [], implode("\n", $errors));
    check(count($c['stops']) === 8, 'verwacht 8 plekken, kreeg ' . count($c['stops']));
    check($c['stops'][0]['time'] === 8 && is_float($c['stops'][0]['lat']), 'getallen komen niet goed uit de database');
    check($c['stops'][2]['title']['nl'] === 'Café De Postillon', 'tekens als é gaan mis: ' . $c['stops'][2]['title']['nl']);
});

test('plekken worden op tijd in de film gesorteerd', function () {
    $c = content();
    $c['stops'] = array_reverse($c['stops']);
    $times = array_column(normalize_content($c)['content']['stops'], 'time');
    $sorted = $times;
    sort($sorted);
    check($times === $sorted, 'niet gesorteerd');
});

test('een beeld zonder alt-tekst wordt geweigerd', function () {
    $c = content();
    $c['stops'][0]['images'][] = ['src' => 'media/uploads/test.jpg', 'alt' => ['nl' => '', 'en' => '']];
    check((bool) preg_grep('/alt-tekst/', normalize_content($c)['errors']), 'geen melding over alt-tekst');
});

test('dubbele nummers en ontbrekende titels worden gemeld', function () {
    $c = content();
    $c['stops'][1]['code'] = $c['stops'][0]['code'];
    $c['stops'][2]['title']['nl'] = ' ';
    $errors = normalize_content($c)['errors'];
    check((bool) preg_grep('/al gebruikt/', $errors), 'geen melding over dubbel nummer');
    check((bool) preg_grep('/titel is verplicht/', $errors), 'geen melding over titel');
});

test('onbekende velden vallen weg', function () {
    $c = content();
    $c['hack'] = '<script>';
    $c['stops'][0]['evil'] = true;
    $clean = normalize_content($c)['content'];
    check(!isset($clean['hack']) && !isset($clean['stops'][0]['evil']), 'onbekend veld bleef staan');
});

test('instellingen buiten de grenzen worden gemeld', function () {
    $c = content();
    $c['settings']['idleSeconds'] = 5;
    $c['settings']['idleCountdown'] = 10;
    $c['settings']['map']['tiles'] = 'https://example.org/tegel.png';
    $errors = normalize_content($c)['errors'];
    check((bool) preg_grep('/20 en 900/', $errors), 'geen melding over wachttijd');
    check((bool) preg_grep('/20 en 120/', $errors), 'geen melding over aftellen (WCAG 2.2.1)');
    check((bool) preg_grep('/\{z\}/', $errors), 'geen melding over kaarttegels');
});

test('gevaarlijke adressen (javascript:) worden weggefilterd', function () {
    $c = content();
    $c['stops'][0]['images'][0]['archiveUrl'] = 'javascript:alert(1)';
    $c['stops'][0]['requestedImages'] = ['javascript:alert(1)', 'https://hetutrechtsarchief.nl/beeld/1'];
    $c['stops'][0]['images'][0]['src'] = '../../config.php';
    $clean = normalize_content($c)['content'];
    check($clean['stops'][0]['requestedImages'] === ['https://hetutrechtsarchief.nl/beeld/1'], 'javascript:-link bleef staan');
    $c1 = content();
    $c1['stops'][0]['images'][0]['archiveUrl'] = 'javascript:alert(1)';
    check((bool) preg_grep('/beeldbank moet beginnen met https/', normalize_content($c1)['errors']), 'geen melding over de verkeerde link');
    $c2 = content();
    $c2['settings']['map']['tiles'] = 'javascript:{z}';
    $c2['settings']['video'] = '../../config.php';
    $errors = normalize_content($c2)['errors'];
    check((bool) preg_grep('/kaarttegels moet beginnen met https/', $errors), 'geen melding over de kaartlaag');
    check((bool) preg_grep('/film moet een bestand op deze website zijn/', $errors), 'geen melding over de film');
    check(!in_array('../../config.php', array_column(array_merge(...array_column($clean['stops'], 'images')), 'src'), true), 'pad met .. bleef staan');
});

echo "\nInloggen\n";

test('de app kan de content ophalen zonder in te loggen', function () {
    $res = http('GET', 'api.php?action=content');
    check($res['status'] === 200, 'status ' . $res['status']);
    check(($res['headers']['cache-control'][0] ?? '') === 'no-store', 'geen no-store');
});

test('opslaan, versies, uploaden en wachtwoord wijzigen kan alleen ingelogd', function () {
    check(http('PUT', 'api.php?action=content', content())['status'] === 401, 'opslaan zonder login');
    check(http('GET', 'api.php?action=backups')['status'] === 401, 'versies zonder login');
    check(http('POST', 'api.php?action=upload&name=a.jpg', 'x', ['Content-Type: image/jpeg'])['status'] === 401, 'upload zonder login');
    check(http('POST', 'api.php?action=password', ['current' => 'oudegracht', 'new' => 'nieuwwachtwoord'])['status'] === 401, 'wachtwoord zonder login');
});

test('een fout wachtwoord, onbekende gebruiker, SQL-injectie of script wordt geweigerd', function () {
    $sql = "' OR '1'='1";
    $xss = '<script>alert("hoi, kan jij dit lezen!");</script>';
    foreach ([['beheer', 'fout'], ['bestaatniet', 'oudegracht'], ['', ''], [$sql, $sql], ["beheer' --", 'x'], [$xss, $xss]] as [$user, $password]) {
        $res = login($user, $password);
        check($res['status'] === 401, "status {$res['status']} voor $user");
        check(!isset($res['headers']['set-cookie']), "toch een cookie voor $user");
    }
});

test('inloggen geeft een veilige sessiecookie en meldt het standaardwachtwoord', function () {
    $res = login('beheer', 'oudegracht');
    check($res['status'] === 200, 'status ' . $res['status'] . ' ' . $res['body']);
    $set = implode('; ', $res['headers']['set-cookie'] ?? []);
    check(stripos($set, 'HttpOnly') !== false, 'geen HttpOnly');
    check(stripos($set, 'SameSite=Strict') !== false, 'geen SameSite=Strict');
    $session = http('GET', 'api.php?action=session')['json'];
    check($session['loggedIn'] === true && $session['username'] === 'beheer', 'niet ingelogd');
    check($session['defaultPassword'] === true, 'melding standaardwachtwoord ontbreekt');
});

test('een wijziging vanaf een andere website wordt geweigerd', function () {
    $res = http('PUT', 'api.php?action=content', content(), ['Origin: https://evil.example']);
    check($res['status'] === 403, 'status ' . $res['status']);
});

echo "\nOpslaan en eerdere versies\n";

test('script, aanhalingstekens en rare tekens worden letterlijk bewaard', function () {
    $c = content();
    $raw = '<script>alert("hoi, kan jij dit lezen!");</script> \'enkel\' "dubbel" & 🚤 ß 中文 العربية';
    $c['stops'][0]['title']['nl'] = $raw;
    $c['stops'][0]['text']['nl'] = $raw;
    $res = http('PUT', 'api.php?action=content', $c);
    check($res['status'] === 200, 'status ' . $res['status']);
    check(content()['stops'][0]['title']['nl'] === $raw, 'tekst veranderd: ' . content()['stops'][0]['title']['nl']);
    check(str_contains(http('GET', 'api.php?action=content')['body'], '\u003C') || str_contains(http('GET', 'api.php?action=content')['body'], '<script>'), 'JSON onleesbaar');
    check(http('GET', 'api.php?action=content')['headers']['content-type'][0] === 'application/json; charset=utf-8', 'geen JSON-type');
});

test('ongeldige content wordt niet opgeslagen en geeft uitleg', function () {
    $c = content();
    $c['intro']['title']['nl'] = '';
    $res = http('PUT', 'api.php?action=content', $c);
    check($res['status'] === 400, 'status ' . $res['status']);
    check(count($res['json']['details'] ?? []) > 0, 'geen uitleg');
    check(content()['intro']['title']['nl'] !== '', 'toch opgeslagen');
});

test('opslaan schrijft alle tabellen en bewaart de vorige versie', function () {
    $before = count(http('GET', 'api.php?action=backups')['json']['backups'] ?? []);
    $c = content();
    $c['intro']['title']['nl'] = 'Nieuwe titel';
    $c['stops'][6]['images'][] = ['src' => 'media/uploads/x.jpg', 'alt' => ['nl' => 'Testbeeld', 'en' => 'Test image'], 'caption' => ['nl' => '', 'en' => ''], 'credit' => '', 'archiveUrl' => ''];
    $c['stops'][6]['time'] = 101.5;
    unset($c['stops'][1]); // een plek verwijderen
    $c['stops'] = array_values($c['stops']);
    $res = http('PUT', 'api.php?action=content', $c);
    check($res['status'] === 200, 'opslaan: status ' . $res['status'] . ' ' . $res['body']);
    $saved = content();
    check($saved['intro']['title']['nl'] === 'Nieuwe titel', 'titel niet opgeslagen');
    check(count($saved['stops']) === 7, 'plek niet verwijderd');
    $kalis = array_values(array_filter($saved['stops'], fn ($s) => $s['id'] === 'kalisbrug'))[0];
    check($kalis['time'] === 101.5 && count($kalis['images']) === 3 && $kalis['images'][2]['alt']['nl'] === 'Testbeeld', 'plek niet goed opgeslagen');
    check(is_string($saved['updatedAt']), 'updatedAt ontbreekt');
    $versions = http('GET', 'api.php?action=backups')['json']['backups'] ?? [];
    check(count($versions) === $before + 1 && $versions[0]['savedBy'] === 'beheer', 'vorige versie niet bewaard');
    check((bool) preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/', $versions[0]['savedAt']), 'datum onleesbaar: ' . $versions[0]['savedAt']);
});

test('een eerdere versie terugzetten', function () {
    $versions = http('GET', 'api.php?action=backups')['json']['backups'];
    $before = count($versions);
    $res = http('POST', 'api.php?action=restore&name=' . $versions[0]['name']);
    check($res['status'] === 200, 'status ' . $res['status'] . ' ' . $res['body']);
    $c = content();
    check($c['intro']['title']['nl'] !== 'Nieuwe titel' && count($c['stops']) === 8, 'niet teruggezet');
    check(count(http('GET', 'api.php?action=backups')['json']['backups']) === $before + 1, 'terugzetten bewaart zelf ook de versie ervoor');
});

test('een onbekende of ongeldige versie wordt geweigerd', function () {
    check(http('POST', 'api.php?action=restore&name=abc')['status'] === 400, 'ongeldige naam');
    check(http('POST', 'api.php?action=restore&name=' . urlencode('../content.json'))['status'] === 400, 'pad als naam');
    check(http('POST', 'api.php?action=restore&name=999999')['status'] === 404, 'onbekende versie');
});

echo "\nWachtwoord en medewerkers\n";

test('wachtwoord wijzigen controleert het huidige en het nieuwe wachtwoord', function () {
    check(http('POST', 'api.php?action=password', ['current' => 'fout', 'new' => 'nieuwwachtwoord'])['status'] === 400, 'fout huidig wachtwoord');
    check(http('POST', 'api.php?action=password', ['current' => 'oudegracht', 'new' => 'kort'])['status'] === 400, 'te kort');
    check(http('POST', 'api.php?action=password', ['current' => 'oudegracht', 'new' => 'oudegracht'])['status'] === 400, 'standaardwachtwoord');
    $res = http('POST', 'api.php?action=password', ['current' => 'oudegracht', 'new' => 'grachtenvaart2027']);
    check($res['status'] === 200, 'wijzigen: ' . $res['status'] . ' ' . $res['body']);
    check(http('GET', 'api.php?action=session')['json']['defaultPassword'] === false, 'melding blijft staan');
    check(login('beheer', 'oudegracht')['status'] === 401, 'oude wachtwoord werkt nog');
    check(login('beheer', 'grachtenvaart2027')['status'] === 200, 'nieuwe wachtwoord werkt niet');
});

test('een medewerker toevoegen met database/gebruiker.php', function () {
    [$code, $out] = run_php(['database/gebruiker.php', 'collega', 'welkom12345']);
    check($code === 0, $out);
    check(login('collega', 'welkom12345')['status'] === 200, 'nieuwe medewerker kan niet inloggen');
    check(http('GET', 'api.php?action=session')['json']['defaultPassword'] === false, 'onterechte melding');
});

echo "\nUploaden en de film\n";

test('uploaden in delen: het bestand komt heel aan', function () {
    global $tmp;
    $data = random_bytes(5 * 1024 * 1024 + 123); // 3 delen van max. 2 MB
    $id = bin2hex(random_bytes(8));
    $chunk = 2 * 1024 * 1024;
    $last = null;
    for ($offset = 0; $offset < strlen($data); $offset += $chunk) {
        $part = substr($data, $offset, $chunk);
        $last = http('POST', 'api.php?action=upload&name=' . urlencode('Mijn film (1).mp4') . "&id=$id&offset=$offset&total=" . strlen($data), $part, ['Content-Type: video/mp4']);
        check($last['status'] === 200, "deel op $offset: status " . $last['status'] . ' ' . $last['body']);
    }
    check((bool) preg_match('#^media/uploads/\d+-mijn-film-1\.mp4$#', $last['json']['url'] ?? ''), 'rare naam: ' . ($last['json']['url'] ?? ''));
    $file = $tmp . '/uploads/' . basename($last['json']['url']);
    check(is_file($file) && hash_file('sha256', $file) === hash('sha256', $data), 'bestand beschadigd');
    check(glob($tmp . '/uploads/.part-*') === [], 'halve upload bleef liggen');
});

test('uploaden: verkeerde volgorde, verkeerd soort, leeg en te groot worden geweigerd', function () {
    $id = bin2hex(random_bytes(8));
    check(http('POST', "api.php?action=upload&name=a.jpg&id=$id&offset=500&total=1000", 'x', ['Content-Type: image/jpeg'])['status'] === 409, 'verkeerde volgorde');
    check(http('POST', 'api.php?action=upload&name=script.html', '<script>', ['Content-Type: text/html'])['status'] === 415, 'HTML toegestaan');
    check(http('POST', 'api.php?action=upload&name=leeg.png', '', ['Content-Type: image/png'])['status'] === 400, 'leeg bestand toegestaan');
    check(http('POST', 'api.php?action=upload&name=groot.mp4&id=' . $id . '&offset=0&total=' . (2 * 1024 ** 3), 'x', ['Content-Type: video/mp4'])['status'] === 413, 'te groot bestand toegestaan');
});

test('de film kan in stukken worden opgevraagd (vooruit en terug spoelen)', function () {
    global $src;
    $res = http('GET', 'media/video/oudegracht-1929.mp4', null, ['Range: bytes=1000-1999']);
    check($res['status'] === 206, 'status ' . $res['status']);
    check($res['body'] === file_get_contents($src . '/public/media/video/oudegracht-1929.mp4', false, null, 1000, 1000), 'verkeerde bytes');
});

test('beveiligingsheaders op pagina’s, bestanden en de API', function () {
    foreach (['', 'cms/', 'css/app.css', 'privacy.html', 'favicon.ico', 'api.php?action=content'] as $path) {
        $res = http('GET', $path);
        check($res['status'] === 200, "$path: status {$res['status']}");
        foreach (['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy'] as $name) {
            check(isset($res['headers'][$name]), "$path: $name ontbreekt");
        }
        check(!isset($res['headers']['x-powered-by']), "$path: PHP-versie zichtbaar");
        check(!str_contains($res['headers']['content-security-policy'][0], 'unsafe-inline'), "$path: CSP staat inline code toe");
    }
    check(http('GET', 'robots.txt')['status'] === 200, 'robots.txt ontbreekt');
});

test('verborgen bestanden zijn niet op te vragen', function () {
    check(http('GET', '.htaccess')['status'] === 404, '.htaccess zichtbaar');
});

test('uitloggen beëindigt de sessie', function () {
    http('POST', 'api.php?action=logout');
    check(http('GET', 'api.php?action=session')['json']['loggedIn'] === false, 'nog ingelogd');
    check(http('GET', 'api.php?action=backups')['status'] === 401, 'versies nog bereikbaar');
});

echo "\nAls de database er niet is\n";

test('MySQL uit: een duidelijke melding in plaats van een fout', function () {
    [$process, $other] = start_server(['DB_PORT' => '1']);
    $res = http('GET', 'api.php?action=content', null, [], $other);
    proc_terminate($process);
    proc_close($process);
    check($res['status'] === 503, 'status ' . $res['status']);
    check(str_contains($res['json']['error'] ?? '', 'Start MySQL'), 'melding: ' . $res['body']);
});

test('database niet geïmporteerd: de melding zegt wat je moet doen', function () {
    [$process, $other] = start_server(['DB_NAME' => 'oudegracht_test_bestaatniet']);
    $res = http('GET', 'api.php?action=content', null, [], $other);
    proc_terminate($process);
    proc_close($process);
    check($res['status'] === 503, 'status ' . $res['status']);
    check(str_contains($res['json']['error'] ?? '', 'oudegracht.sql'), 'melding: ' . $res['body']);
});

/* ------------------------------------------------------------------ */
/* Opruimen                                                           */
/* ------------------------------------------------------------------ */

proc_terminate($server);
proc_close($server);
run_php(['database/install.php', '--drop']);
$items = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmp, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
foreach ($items as $item) {
    $item->isDir() ? rmdir($item->getPathname()) : unlink($item->getPathname());
}
rmdir($tmp);

echo "\n{$results['pass']} geslaagd, {$results['fail']} mislukt\n\n";
exit($results['fail'] > 0 ? 1 : 0);
