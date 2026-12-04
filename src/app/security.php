<?php
/**
 * Beveiligingsheaders voor elke pagina, elk bestand en elk API-antwoord.
 * (Apache zet dezelfde headers via public/.htaccess; de ingebouwde server via router.php.)
 *
 * Content-Security-Policy: alleen scripts, stijlen, lettertypen en film van deze website.
 * Afbeeldingen mogen ook van https (de kaarttegels van OpenStreetMap of een andere kaartlaag).
 */

declare(strict_types=1);

const CONTENT_SECURITY_POLICY = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https:; "
    . "media-src 'self' blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; "
    . "form-action 'self'; frame-ancestors 'none'";

function request_is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (string) ($_SERVER['SERVER_PORT'] ?? '') === '443'
        || strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
}

function security_headers(): void
{
    header('Content-Security-Policy: ' . CONTENT_SECURITY_POLICY);
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    header('Cross-Origin-Opener-Policy: same-origin');
    if (request_is_https()) {
        header('Strict-Transport-Security: max-age=31536000');
    }
    header_remove('X-Powered-By');
}
