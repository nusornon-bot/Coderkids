<?php
declare(strict_types=1);

/**
 * Coder Kids PHP + MySQL REST API Front Controller
 * Receives all /api/* traffic via .htaccess RewriteRule
 */

define('CODERKIDS_API_ENTRY', true);

require_once dirname(__DIR__) . '/lib/bootstrap.php';
require_once __DIR__ . '/handlers/auth.php';
require_once __DIR__ . '/handlers/learning.php';
require_once __DIR__ . '/handlers/classroom_showcase.php';
require_once __DIR__ . '/handlers/battles_project2570.php';
require_once __DIR__ . '/handlers/ai.php';

applyApiHeaders($CONFIG);

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$route = trim((string)($_GET['route'] ?? ''), '/');

if ($route === '') {
    $reqUri = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: '';
    $route = trim((string)preg_replace('#^.*/api/?#', '', $reqUri), '/');
}

$segments = $route === '' ? [] : explode('/', $route);
$resource = $segments[0] ?? '';

try {
    if ($resource === 'health' && $method === 'GET') {
        $pdo = getDb($CONFIG);
        $pdo->query('SELECT 1');
        jsonResponse([
            'ok' => true,
            'status' => 'ok',
            'database' => 'connected',
            'backend' => 'php-mysql',
            'phpVersion' => PHP_VERSION,
            'timestamp' => gmdate('c'),
        ]);
    }

    $pdo = getDb($CONFIG);

    switch ($resource) {
        case 'auth':
            handleAuthRoutes($pdo, $CONFIG, $method, $segments);
            break;

        case 'users':
        case 'leaderboard':
        case 'flowcharts':
        case 'studio-projects':
        case 'exam-history':
        case 'battle-stats':
        case 'students':
        case 'porpor5':
        case 'logs':
        case 'classroom-policy':
            handleLearningRoutes($pdo, $method, $segments);
            break;

        case 'showcase':
        case 'homework':
        case 'classrooms':
            handleClassroomShowcaseRoutes($pdo, $method, $segments);
            break;

        case 'live-rooms':
        case 'battle-questions':
        case 'team-battles':
        case 'project2570':
            handleBattlesProject2570Routes($pdo, $method, $segments);
            break;

        case 'tutor':
        case 'books':
        case 'prompt-lab':
            handleAiRoutes($pdo, $CONFIG, $method, $segments);
            break;

        default:
            jsonResponse(['error' => 'ไม่พบเส้นทาง API ที่ร้องขอ: /api/' . $route], 404);
    }
} catch (Throwable $e) {
    error_log('[CoderKids API Error] ' . $e->getMessage());
    jsonResponse(['error' => 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์ กรุณาลองใหม่อีกครั้ง'], 500);
}
