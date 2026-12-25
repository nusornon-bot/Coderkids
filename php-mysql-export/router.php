<?php
declare(strict_types=1);

/**
 * Coder Kids Local PHP Built-in Server Router
 * Usage for local development:
 *   php -S 127.0.0.1:8080 -t php-mysql-export php-mysql-export/router.php
 * Mirrors Apache .htaccess rules: blocks private files & routes /api/* to api/index.php.
 */

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$trimmed = ltrim($path, '/');

// Block direct HTTP access to sensitive server files and internal PHP directories
if (
    preg_match('#^(config\.php|config\.example\.php|schema\.sql|README_DEPLOY_PHP_MYSQL\.md|\.htaccess|router\.php)$#i', $trimmed) ||
    preg_match('#^(lib|api/handlers)(/|$)#i', $trimmed)
) {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Forbidden';
    exit;
}

// Route /api/* requests to PHP API front controller
if (preg_match('#^api(?:/(.*))?$#', $trimmed, $matches)) {
    $_GET['route'] = $matches[1] ?? '';
    require __DIR__ . '/api/index.php';
    exit;
}

// Serve static assets from ../dist if present (for testing full production build locally)
$distFile = realpath(dirname(__DIR__) . '/dist/' . $trimmed);
$distRoot = realpath(dirname(__DIR__) . '/dist');
if ($distRoot !== false && $distFile !== false && str_starts_with($distFile, $distRoot . DIRECTORY_SEPARATOR) && is_file($distFile)) {
    return false;
}

if ($distRoot !== false && is_file($distRoot . '/index.html')) {
    header('Content-Type: text/html; charset=utf-8');
    readfile($distRoot . '/index.html');
    exit;
}

http_response_code(404);
header('Content-Type: application/json; charset=utf-8');
echo json_encode([
    'error' => 'Coder Kids PHP API Dev Server is running. Run "npm run build:php" or proxy Vite /api requests to this server.',
    'health' => '/api/health',
], JSON_UNESCAPED_UNICODE);
