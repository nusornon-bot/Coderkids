<?php
declare(strict_types=1);

/**
 * Coder Kids PHP + MySQL Core Bootstrap & Security Layer
 * - Strictly uses PDO prepared statements (ATTR_EMULATE_PREPARES = false)
 * - Bearer token auth stored as SHA-256 hash in MySQL `auth_tokens`
 * - Enforces server-side authentication, ownership, and teacher/admin RBAC
 */

if (!defined('CODERKIDS_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

$configPath = dirname(__DIR__) . '/config.php';
$examplePath = dirname(__DIR__) . '/config.example.php';
if (file_exists($configPath)) {
    $CONFIG = require $configPath;
} elseif (file_exists($examplePath)) {
    $CONFIG = require $examplePath;
} else {
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'ไม่พบไฟล์ config.php หรือ config.example.php'], JSON_UNESCAPED_UNICODE);
    exit;
}

function applyApiHeaders(array $config): void {
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store, no-cache, must-revalidate');

    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '') {
        $allowed = $config['allowed_origins'] ?? [];
        $host = $_SERVER['HTTP_HOST'] ?? '';
        $originHost = parse_url($origin, PHP_URL_HOST) ?: '';
        $originPort = parse_url($origin, PHP_URL_PORT);
        $originHostWithPort = $originPort ? ($originHost . ':' . $originPort) : $originHost;

        if ($originHostWithPort === $host || in_array($origin, $allowed, true)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
            header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
            header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        }
    }

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

function getDb(array $config): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $config['db_host'],
        (int)$config['db_port'],
        $config['db_name']
    );

    try {
        $pdo = new PDO($dsn, $config['db_user'], $config['db_pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        return $pdo;
    } catch (Throwable $e) {
        error_log('[CoderKids DB] Connection failed: ' . $e->getMessage());
        jsonResponse(['error' => 'ไม่สามารถเชื่อมต่อฐานข้อมูล MySQL ได้ กรุณาตรวจสอบ config.php'], 503);
    }
}

function jsonResponse(array $payload, int $status = 200): never {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function readJsonBody(int $maxBytes = 1048576): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    if (strlen($raw) > $maxBytes) {
        jsonResponse(['error' => 'ขนาดข้อมูลใหญ่เกินกำหนด'], 413);
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        jsonResponse(['error' => 'รูปแบบ JSON ไม่ถูกต้อง'], 400);
    }
    return $decoded;
}

function generateId(string $prefix = 'id'): string {
    return $prefix . '_' . bin2hex(random_bytes(8));
}

function hashToken(string $rawToken): string {
    return hash('sha256', $rawToken);
}

function extractBearerToken(): ?string {
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($header === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $header = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    }
    if (preg_match('/^\s*Bearer\s+([A-Za-z0-9\-_]{24,128})\s*$/i', $header, $matches)) {
        return $matches[1];
    }
    return null;
}

function getAuthenticatedUser(PDO $pdo): ?array {
    $rawToken = extractBearerToken();
    if ($rawToken === null) {
        return null;
    }
    $tokenHash = hashToken($rawToken);
    $stmt = $pdo->prepare(
        'SELECT u.uid, u.email, u.role, u.display_name, u.nickname, u.avatar_emoji,
                u.avatar_id, u.avatar_color, u.grade, u.school, u.student_id,
                u.bio, u.motto, u.coding_level, u.selected_title, u.theme_color,
                u.enrolled_classroom_code, u.points, u.streak_days, u.completed_modules_count
         FROM auth_tokens t
         INNER JOIN users u ON u.uid = t.user_uid
         WHERE t.token_hash = :token_hash AND t.expires_at > NOW()
         LIMIT 1'
    );
    $stmt->execute([':token_hash' => $tokenHash]);
    $row = $stmt->fetch();
    return $row ?: null;
}

function requireAuth(PDO $pdo): array {
    $user = getAuthenticatedUser($pdo);
    if ($user === null) {
        jsonResponse(['error' => 'กรุณาเข้าสู่ระบบก่อนดำเนินการ'], 401);
    }
    return $user;
}

function isTeacherRole(?array $user): bool {
    if ($user === null) {
        return false;
    }
    return in_array($user['role'] ?? 'student', ['teacher', 'admin'], true);
}

function requireTeacher(PDO $pdo): array {
    $user = requireAuth($pdo);
    if (!isTeacherRole($user)) {
        jsonResponse(['error' => 'สิทธิ์เฉพาะคุณครูหรือผู้ดูแลระบบเท่านั้น'], 403);
    }
    return $user;
}

function sanitizeText(mixed $value, int $maxLen = 200): string {
    $str = trim((string)($value ?? ''));
    if (mb_strlen($str, 'UTF-8') > $maxLen) {
        $str = mb_substr($str, 0, $maxLen, 'UTF-8');
    }
    return $str;
}

function sanitizeId(mixed $value, int $maxLen = 64): string {
    $str = trim((string)($value ?? ''));
    $clean = preg_replace('/[^a-zA-Z0-9_\-]/', '', $str) ?? '';
    return substr($clean, 0, $maxLen);
}

function sanitizeSafeUrl(mixed $value, int $maxLen = 400): string {
    $url = trim((string)($value ?? ''));
    if ($url === '') {
        return '';
    }
    $url = substr($url, 0, $maxLen);
    if (str_starts_with($url, '/')) {
        return $url;
    }
    $scheme = strtolower((string)parse_url($url, PHP_URL_SCHEME));
    if (!in_array($scheme, ['http', 'https'], true)) {
        return '';
    }
    return $url;
}

function decodeJsonColumn(?string $raw, mixed $fallback = []): mixed {
    if ($raw === null || $raw === '') {
        return $fallback;
    }
    $decoded = json_decode($raw, true);
    return json_last_error() === JSON_ERROR_NONE ? $decoded : $fallback;
}

function createAuthToken(PDO $pdo, string $uid, int $ttlDays = 14): string {
    $rawToken = bin2hex(random_bytes(32));
    $tokenHash = hashToken($rawToken);
    $expiresAt = (new DateTimeImmutable('now'))->modify('+' . max(1, $ttlDays) . ' days')->format('Y-m-d H:i:s');

    // Clean up expired tokens occasionally
    $pdo->prepare('DELETE FROM auth_tokens WHERE expires_at < NOW()')->execute();

    $stmt = $pdo->prepare(
        'INSERT INTO auth_tokens (token_hash, user_uid, expires_at) VALUES (:token_hash, :user_uid, :expires_at)'
    );
    $stmt->execute([
        ':token_hash' => $tokenHash,
        ':user_uid' => $uid,
        ':expires_at' => $expiresAt,
    ]);
    return $rawToken;
}

function formatUserForClient(array $user): array {
    return [
        'uid' => $user['uid'],
        'email' => $user['email'],
        'role' => $user['role'],
        'isAdmin' => in_array($user['role'], ['teacher', 'admin'], true),
        'displayName' => $user['display_name'],
        'nickname' => $user['nickname'] ?? '',
        'avatarEmoji' => $user['avatar_emoji'] ?? '🦊',
        'avatarId' => $user['avatar_id'] ?? '',
        'avatarColor' => $user['avatar_color'] ?? 'bg-indigo-100',
        'grade' => $user['grade'] ?? 'ป.4/1',
        'school' => $user['school'] ?? '',
        'studentId' => $user['student_id'] ?? '',
        'bio' => $user['bio'] ?? '',
        'motto' => $user['motto'] ?? '',
        'codingLevel' => $user['coding_level'] ?? 'Beginner',
        'selectedTitle' => $user['selected_title'] ?? '',
        'themeColor' => $user['theme_color'] ?? 'indigo',
        'enrolledClassroomCode' => $user['enrolled_classroom_code'] ?? '',
        'points' => (int)($user['points'] ?? 0),
        'streakDays' => (int)($user['streak_days'] ?? 0),
        'completedModulesCount' => (int)($user['completed_modules_count'] ?? 0),
    ];
}
