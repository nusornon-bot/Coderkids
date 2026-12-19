<?php
declare(strict_types=1);

/**
 * Coder Kids PHP + MySQL Authentication Handler
 * Routes:
 *   GET  /api/auth/status           -> Check if system needs first-run Teacher Admin setup
 *   POST /api/auth/bootstrap-admin  -> One-time creation of initial Teacher/Admin account (locks automatically once claimed)
 *   POST /api/auth/register         -> Student registration (or teacher if email is in config admin_emails)
 *   POST /api/auth/login            -> Email + Password login returning Bearer token
 *   POST /api/auth/logout           -> Revoke current Bearer token
 *   GET  /api/auth/me               -> Fetch authenticated user profile
 */

if (!defined('CODERKIDS_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

function handleAuthRoutes(PDO $pdo, array $config, string $method, array $segments): void {
    $action = $segments[1] ?? '';

    if ($action === 'status' && $method === 'GET') {
        $stmt = $pdo->query("SELECT COUNT(*) AS cnt FROM users WHERE role IN ('teacher', 'admin')");
        $adminCount = (int)($stmt->fetch()['cnt'] ?? 0);
        jsonResponse([
            'needsAdminBootstrap' => $adminCount === 0,
            'backendMode' => 'php-mysql',
        ]);
    }

    if ($action === 'bootstrap-admin' && $method === 'POST') {
        $body = readJsonBody();
        $email = strtolower(sanitizeText($body['email'] ?? '', 160));
        $password = (string)($body['password'] ?? '');
        $displayName = sanitizeText($body['displayName'] ?? 'คุณครูผู้ดูแลระบบ', 120);
        $school = sanitizeText($body['school'] ?? 'โรงเรียนในโครงการ Coder Kids', 120);

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonResponse(['error' => 'กรุณากรอกอีเมลคุณครูให้ถูกต้อง'], 400);
        }
        if (strlen($password) < 8) {
            jsonResponse(['error' => 'รหัสผ่านคุณครูต้องมีอย่างน้อย 8 ตัวอักษร'], 400);
        }

        // Atomic check inside transaction so bootstrap can only be claimed once
        $pdo->beginTransaction();
        try {
            $countStmt = $pdo->query("SELECT COUNT(*) AS cnt FROM users WHERE role IN ('teacher', 'admin') FOR UPDATE");
            $existingAdmins = (int)($countStmt->fetch()['cnt'] ?? 0);
            if ($existingAdmins > 0) {
                $pdo->rollBack();
                jsonResponse(['error' => 'บัญชีคุณครูผู้ดูแลระบบถูกตั้งค่าไว้แล้ว กรุณาเข้าสู่ระบบปกติ'], 409);
            }

            $uid = generateId('usr');
            $passwordHash = password_hash($password, PASSWORD_DEFAULT);

            $insert = $pdo->prepare(
                'INSERT INTO users (uid, email, password_hash, role, display_name, avatar_emoji, grade, school)
                 VALUES (:uid, :email, :password_hash, :role, :display_name, :avatar_emoji, :grade, :school)'
            );
            $insert->execute([
                ':uid' => $uid,
                ':email' => $email,
                ':password_hash' => $passwordHash,
                ':role' => 'admin',
                ':display_name' => $displayName !== '' ? $displayName : 'คุณครูผู้ดูแลระบบ',
                ':avatar_emoji' => '👩‍🏫',
                ':grade' => 'คุณครูผู้สอน',
                ':school' => $school,
            ]);

            $pdo->commit();
            $token = createAuthToken($pdo, $uid, (int)($config['token_ttl_days'] ?? 14));
            $userStmt = $pdo->prepare('SELECT * FROM users WHERE uid = :uid LIMIT 1');
            $userStmt->execute([':uid' => $uid]);
            $user = $userStmt->fetch();

            jsonResponse([
                'ok' => true,
                'token' => $token,
                'user' => formatUserForClient($user),
            ], 201);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            error_log('[CoderKids Auth] bootstrap-admin failed: ' . $e->getMessage());
            jsonResponse(['error' => 'ไม่สามารถสร้างบัญชีผู้ดูแลระบบเริ่มต้นได้'], 500);
        }
    }

    if ($action === 'register' && $method === 'POST') {
        $body = readJsonBody();
        $email = strtolower(sanitizeText($body['email'] ?? '', 160));
        $password = (string)($body['password'] ?? '');
        $displayName = sanitizeText($body['displayName'] ?? '', 120);
        $nickname = sanitizeText($body['nickname'] ?? '', 60);
        $grade = sanitizeText($body['grade'] ?? 'ป.4/1', 60);
        $school = sanitizeText($body['school'] ?? 'โรงเรียนในโครงการ Coder Kids', 120);
        $studentId = sanitizeText($body['studentId'] ?? '', 64);
        $avatarEmoji = sanitizeText($body['avatarEmoji'] ?? '🦊', 16);

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonResponse(['error' => 'รูปแบบอีเมลไม่ถูกต้อง'], 400);
        }
        if (strlen($password) < 6) {
            jsonResponse(['error' => 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'], 400);
        }
        if ($displayName === '') {
            jsonResponse(['error' => 'กรุณากรอกชื่อ-นามสกุล'], 400);
        }

        $check = $pdo->prepare('SELECT uid FROM users WHERE email = :email LIMIT 1');
        $check->execute([':email' => $email]);
        if ($check->fetch()) {
            jsonResponse(['error' => 'อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบ'], 409);
        }

        $adminEmails = array_map('strtolower', $config['admin_emails'] ?? []);
        $role = in_array($email, $adminEmails, true) ? 'admin' : 'student';
        $uid = generateId('usr');
        $passwordHash = password_hash($password, PASSWORD_DEFAULT);

        $stmt = $pdo->prepare(
            'INSERT INTO users (uid, email, password_hash, role, display_name, nickname, avatar_emoji, grade, school, student_id)
             VALUES (:uid, :email, :password_hash, :role, :display_name, :nickname, :avatar_emoji, :grade, :school, :student_id)'
        );
        $stmt->execute([
            ':uid' => $uid,
            ':email' => $email,
            ':password_hash' => $passwordHash,
            ':role' => $role,
            ':display_name' => $displayName,
            ':nickname' => $nickname,
            ':avatar_emoji' => $avatarEmoji !== '' ? $avatarEmoji : '🦊',
            ':grade' => $grade !== '' ? $grade : 'ป.4/1',
            ':school' => $school,
            ':student_id' => $studentId,
        ]);

        // Initialize empty progress row
        $prog = $pdo->prepare(
            'INSERT INTO user_progress (uid, points, module_progress, unlocked_reward_ids, claimed_activities, unlocked_badge_ids)
             VALUES (:uid, 0, :module_progress, :empty1, :empty2, :empty3)'
        );
        $prog->execute([
            ':uid' => $uid,
            ':module_progress' => json_encode(['safety' => false, 'thinking' => false, 'codingLab' => false, 'showcase' => false]),
            ':empty1' => '[]',
            ':empty2' => '[]',
            ':empty3' => '[]',
        ]);

        $token = createAuthToken($pdo, $uid, (int)($config['token_ttl_days'] ?? 14));
        $userStmt = $pdo->prepare('SELECT * FROM users WHERE uid = :uid LIMIT 1');
        $userStmt->execute([':uid' => $uid]);
        $user = $userStmt->fetch();

        jsonResponse([
            'ok' => true,
            'token' => $token,
            'user' => formatUserForClient($user),
        ], 201);
    }

    if ($action === 'login' && $method === 'POST') {
        $body = readJsonBody();
        $email = strtolower(sanitizeText($body['email'] ?? '', 160));
        $password = (string)($body['password'] ?? '');

        if ($email === '' || $password === '') {
            jsonResponse(['error' => 'กรุณากรอกอีเมลและรหัสผ่าน'], 400);
        }

        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = :email LIMIT 1');
        $stmt->execute([':email' => $email]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password_hash'])) {
            jsonResponse(['error' => 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'], 401);
        }

        $token = createAuthToken($pdo, $user['uid'], (int)($config['token_ttl_days'] ?? 14));
        jsonResponse([
            'ok' => true,
            'token' => $token,
            'user' => formatUserForClient($user),
        ]);
    }

    if ($action === 'logout' && $method === 'POST') {
        $rawToken = extractBearerToken();
        if ($rawToken !== null) {
            $stmt = $pdo->prepare('DELETE FROM auth_tokens WHERE token_hash = :token_hash');
            $stmt->execute([':token_hash' => hashToken($rawToken)]);
        }
        jsonResponse(['ok' => true]);
    }

    if ($action === 'me' && $method === 'GET') {
        $user = requireAuth($pdo);
        jsonResponse(['ok' => true, 'user' => formatUserForClient($user)]);
    }

    jsonResponse(['error' => 'ไม่พบเส้นทาง Auth ที่ร้องขอ'], 404);
}
