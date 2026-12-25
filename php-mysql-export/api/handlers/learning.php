<?php
declare(strict_types=1);

/**
 * Coder Kids PHP + MySQL Learning, Profile, Progress, Leaderboard,
 * Flowcharts, Studio Projects, Exam History, PorPor 5 & Activity Logs Handler
 */

if (!defined('CODERKIDS_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

function handleLearningRoutes(PDO $pdo, string $method, array $segments): void {
    $resource = $segments[0] ?? '';
    $sub = $segments[1] ?? '';

    // ------------------------------------------------------------------------
    // /api/users/state (GET), /api/users/profile (PUT), /api/users/progress (PUT)
    // ------------------------------------------------------------------------
    if ($resource === 'users') {
        $user = requireAuth($pdo);
        $uid = $user['uid'];

        if ($sub === 'state' && $method === 'GET') {
            $progStmt = $pdo->prepare('SELECT * FROM user_progress WHERE uid = :uid LIMIT 1');
            $progStmt->execute([':uid' => $uid]);
            $prog = $progStmt->fetch();

            jsonResponse([
                'ok' => true,
                'profile' => formatUserForClient($user),
                'progress' => $prog ? [
                    'points' => (int)$prog['points'],
                    'moduleProgress' => decodeJsonColumn($prog['module_progress'], [
                        'safety' => false, 'thinking' => false, 'codingLab' => false, 'showcase' => false,
                    ]),
                    'unlockedRewardIds' => decodeJsonColumn($prog['unlocked_reward_ids'], []),
                    'claimedActivities' => decodeJsonColumn($prog['claimed_activities'], []),
                    'unlockedBadgeIds' => decodeJsonColumn($prog['unlocked_badge_ids'], []),
                    'enrolledClassroomCode' => $prog['enrolled_classroom_code'] ?? '',
                    'todayGoal' => decodeJsonColumn($prog['today_goal'], null),
                    'updatedAt' => $prog['updated_at'],
                ] : null,
            ]);
        }

        if ($sub === 'profile' && in_array($method, ['PUT', 'POST'], true)) {
            $b = readJsonBody();
            $displayName = sanitizeText($b['displayName'] ?? $b['name'] ?? $user['display_name'], 120);
            $nickname = sanitizeText($b['nickname'] ?? $user['nickname'], 60);
            $avatarEmoji = sanitizeText($b['avatarEmoji'] ?? $b['avatar'] ?? $user['avatar_emoji'], 16);
            $avatarId = sanitizeText($b['avatarId'] ?? $user['avatar_id'], 64);
            $avatarColor = sanitizeText($b['avatarColor'] ?? $user['avatar_color'], 40);
            $grade = sanitizeText($b['grade'] ?? $user['grade'], 60);
            $school = sanitizeText($b['school'] ?? $user['school'], 120);
            $studentId = sanitizeText($b['studentId'] ?? $user['student_id'], 64);
            $bio = sanitizeText($b['bio'] ?? $user['bio'], 400);
            $motto = sanitizeText($b['motto'] ?? $user['motto'], 200);
            $codingLevel = in_array($b['codingLevel'] ?? '', ['Beginner', 'Intermediate', 'Advanced'], true)
                ? $b['codingLevel']
                : $user['coding_level'];
            $selectedTitle = sanitizeText($b['selectedTitle'] ?? $user['selected_title'], 100);
            $themeColor = sanitizeText($b['themeColor'] ?? $user['theme_color'], 32);
            $classroomCode = sanitizeId($b['enrolledClassroomCode'] ?? $user['enrolled_classroom_code'], 20);
            $points = isset($b['points']) ? max(0, (int)$b['points']) : (int)$user['points'];
            $streakDays = isset($b['streakDays']) ? max(0, (int)$b['streakDays']) : (int)$user['streak_days'];
            $completedModules = isset($b['completedModulesCount'])
                ? max(0, min(4, (int)$b['completedModulesCount']))
                : (int)$user['completed_modules_count'];

            $stmt = $pdo->prepare(
                'UPDATE users SET
                    display_name = :display_name, nickname = :nickname, avatar_emoji = :avatar_emoji,
                    avatar_id = :avatar_id, avatar_color = :avatar_color, grade = :grade, school = :school,
                    student_id = :student_id, bio = :bio, motto = :motto, coding_level = :coding_level,
                    selected_title = :selected_title, theme_color = :theme_color,
                    enrolled_classroom_code = :classroom_code, points = :points,
                    streak_days = :streak_days, completed_modules_count = :completed_modules
                 WHERE uid = :uid'
            );
            $stmt->execute([
                ':display_name' => $displayName,
                ':nickname' => $nickname,
                ':avatar_emoji' => $avatarEmoji,
                ':avatar_id' => $avatarId,
                ':avatar_color' => $avatarColor,
                ':grade' => $grade,
                ':school' => $school,
                ':student_id' => $studentId,
                ':bio' => $bio,
                ':motto' => $motto,
                ':coding_level' => $codingLevel,
                ':selected_title' => $selectedTitle,
                ':theme_color' => $themeColor,
                ':classroom_code' => $classroomCode,
                ':points' => $points,
                ':streak_days' => $streakDays,
                ':completed_modules' => $completedModules,
                ':uid' => $uid,
            ]);

            jsonResponse(['ok' => true]);
        }

        if ($sub === 'progress' && in_array($method, ['PUT', 'POST'], true)) {
            $b = readJsonBody();
            $points = max(0, (int)($b['points'] ?? 0));
            $mp = is_array($b['moduleProgress'] ?? null) ? $b['moduleProgress'] : [
                'safety' => false, 'thinking' => false, 'codingLab' => false, 'showcase' => false,
            ];
            $moduleProgress = [
                'safety' => !empty($mp['safety']),
                'thinking' => !empty($mp['thinking']),
                'codingLab' => !empty($mp['codingLab']),
                'showcase' => !empty($mp['showcase']),
            ];
            $completedCount = (int)$moduleProgress['safety'] + (int)$moduleProgress['thinking']
                + (int)$moduleProgress['codingLab'] + (int)$moduleProgress['showcase'];

            $rewards = is_array($b['unlockedRewardIds'] ?? null) ? array_values($b['unlockedRewardIds']) : [];
            $claimed = is_array($b['claimedActivities'] ?? null) ? array_values($b['claimedActivities']) : [];
            $badges = is_array($b['unlockedBadgeIds'] ?? null) ? array_values($b['unlockedBadgeIds']) : [];
            $classroomCode = sanitizeId($b['enrolledClassroomCode'] ?? '', 20);
            $todayGoal = isset($b['todayGoal']) ? json_encode($b['todayGoal'], JSON_UNESCAPED_UNICODE) : null;

            $stmt = $pdo->prepare(
                'INSERT INTO user_progress (uid, points, module_progress, unlocked_reward_ids, claimed_activities, unlocked_badge_ids, enrolled_classroom_code, today_goal)
                 VALUES (:uid, :points, :mp, :rewards, :claimed, :badges, :classroom_code, :today_goal)
                 ON DUPLICATE KEY UPDATE
                    points = VALUES(points),
                    module_progress = VALUES(module_progress),
                    unlocked_reward_ids = VALUES(unlocked_reward_ids),
                    claimed_activities = VALUES(claimed_activities),
                    unlocked_badge_ids = VALUES(unlocked_badge_ids),
                    enrolled_classroom_code = VALUES(enrolled_classroom_code),
                    today_goal = VALUES(today_goal)'
            );
            $stmt->execute([
                ':uid' => $uid,
                ':points' => $points,
                ':mp' => json_encode($moduleProgress),
                ':rewards' => json_encode($rewards, JSON_UNESCAPED_UNICODE),
                ':claimed' => json_encode($claimed, JSON_UNESCAPED_UNICODE),
                ':badges' => json_encode($badges, JSON_UNESCAPED_UNICODE),
                ':classroom_code' => $classroomCode,
                ':today_goal' => $todayGoal,
            ]);

            $pdo->prepare('UPDATE users SET points = :p, completed_modules_count = :c, enrolled_classroom_code = :rc WHERE uid = :uid')
                ->execute([':p' => $points, ':c' => $completedCount, ':rc' => $classroomCode, ':uid' => $uid]);

            jsonResponse(['ok' => true]);
        }

        if ($sub === 'telemetry' && $method === 'GET') {
            requireTeacher($pdo);
            $rows = $pdo->query(
                "SELECT u.uid, u.display_name, u.nickname, u.avatar_emoji, u.grade, u.school,
                        u.student_id, u.points, u.streak_days, u.completed_modules_count,
                        u.enrolled_classroom_code, u.updated_at,
                        p.module_progress, p.claimed_activities, p.unlocked_badge_ids
                 FROM users u
                 LEFT JOIN user_progress p ON p.uid = u.uid
                 WHERE u.role = 'student'
                 ORDER BY u.points DESC, u.updated_at DESC
                 LIMIT 500"
            )->fetchAll();

            $formatted = array_map(static fn(array $r) => [
                'uid' => $r['uid'],
                'name' => $r['display_name'],
                'nickname' => $r['nickname'] ?? '',
                'avatar' => $r['avatar_emoji'] ?? '🦊',
                'grade' => $r['grade'] ?? 'ป.4/1',
                'school' => $r['school'] ?? '',
                'studentId' => $r['student_id'] ?? '',
                'points' => (int)$r['points'],
                'streakDays' => (int)$r['streak_days'],
                'completedModulesCount' => (int)$r['completed_modules_count'],
                'enrolledClassroomCode' => $r['enrolled_classroom_code'] ?? '',
                'moduleProgress' => decodeJsonColumn($r['module_progress'], [
                    'safety' => false, 'thinking' => false, 'codingLab' => false, 'showcase' => false,
                ]),
                'claimedActivities' => decodeJsonColumn($r['claimed_activities'], []),
                'unlockedBadgeIds' => decodeJsonColumn($r['unlocked_badge_ids'], []),
                'updatedAt' => $r['updated_at'],
            ], $rows);

            jsonResponse(['ok' => true, 'students' => $formatted]);
        }

        if ($sub === 'local-sync') {
            $allowedStudentKeys = [
                'coderkids_transactions',
                'coderkids_daily_journals',
                'coderkids_digital_citizenship_progress_v1',
                'coderkids_help_seeking_card_v1',
                'coderkids_library_progress',
                'coderkids_library_ai_summaries',
                'coderkids_onet_mistake_bank_v1',
                'coderkids_onet69_set_results',
                'coderkids_onet69_student_diagnostics',
                'coderkids_music_quests',
                'coderkids_custom_music_library',
                'coderkids_claimed_gallery_rewards',
                'coderkids_claimed_battle_close_xp_v1',
                'coderkids_battle_joined_rooms_v1',
                'coderkids_selected_stem_pack',
                'coderkids_selected_stem_project',
                'coderkids_liked_projects',
                'coderkids_points_integrity_v1',
                'coderkids_daily_earned_v1',
                'coderkids_daily_checkin_date_v2',
                'coderkids_theme',
                'coderkids_theme_mode',
                'coderkids_color_tone',
                'coderkids_sound_muted',
                'coderkids_speech_rate_v1',
                'coderkids_student_guided_pref_v1',
                'coderkids_onboarding_done_v1',
            ];
            $allowedTeacherKeys = [
                'coderkids_academic_year_archives_v1',
                'coderkids_teacher_realtime_notifications_v1',
            ];
            $allowedKeys = isTeacherRole($user)
                ? array_merge($allowedStudentKeys, $allowedTeacherKeys)
                : $allowedStudentKeys;
            $allowedKeyMap = array_fill_keys($allowedKeys, true);

            if ($method === 'GET') {
                $stmt = $pdo->prepare(
                    'SELECT storage_key, storage_value, updated_at
                     FROM user_local_kv
                     WHERE uid = :uid
                     ORDER BY updated_at DESC
                     LIMIT 60'
                );
                $stmt->execute([':uid' => $uid]);
                $rows = $stmt->fetchAll();

                $items = [];
                $timestamps = [];
                foreach ($rows as $row) {
                    $k = (string)($row['storage_key'] ?? '');
                    if ($k !== '' && isset($allowedKeyMap[$k])) {
                        $items[$k] = (string)($row['storage_value'] ?? '');
                        $timestamps[$k] = (string)($row['updated_at'] ?? '');
                    }
                }

                jsonResponse([
                    'ok' => true,
                    'items' => (object)$items,
                    'timestamps' => (object)$timestamps,
                ]);
            }

            if (in_array($method, ['PUT', 'POST'], true)) {
                $b = readJsonBody(2097152); // 2 MB max batch payload
                $rawItems = $b['items'] ?? null;
                if (!is_array($rawItems)) {
                    jsonResponse(['error' => 'รูปแบบข้อมูล items ไม่ถูกต้อง'], 400);
                }

                if (count($rawItems) > 40) {
                    jsonResponse(['error' => 'จำนวนรายการซิงก์ต่อครั้งเกินกำหนด (สูงสุด 40 รายการ)'], 400);
                }

                $upsertStmt = $pdo->prepare(
                    'INSERT INTO user_local_kv (uid, storage_key, storage_value)
                     VALUES (:uid, :storage_key, :storage_value)
                     ON DUPLICATE KEY UPDATE storage_value = VALUES(storage_value)'
                );
                $deleteStmt = $pdo->prepare(
                    'DELETE FROM user_local_kv WHERE uid = :uid AND storage_key = :storage_key'
                );

                $savedKeys = [];
                $deletedKeys = [];
                $skippedKeys = [];
                $maxValueBytes = 262144; // 256 KB per key

                $pdo->beginTransaction();
                try {
                    foreach ($rawItems as $rawKey => $rawVal) {
                        $key = is_string($rawKey) ? trim($rawKey) : '';
                        if ($key === '' || !isset($allowedKeyMap[$key])) {
                            if ($key !== '') {
                                $skippedKeys[] = $key;
                            }
                            continue;
                        }

                        if ($rawVal === null) {
                            $deleteStmt->execute([
                                ':uid' => $uid,
                                ':storage_key' => $key,
                            ]);
                            $deletedKeys[] = $key;
                            continue;
                        }

                        $strVal = is_string($rawVal)
                            ? $rawVal
                            : json_encode($rawVal, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

                        if (!is_string($strVal) || strlen($strVal) > $maxValueBytes) {
                            $skippedKeys[] = $key;
                            continue;
                        }

                        $upsertStmt->execute([
                            ':uid' => $uid,
                            ':storage_key' => $key,
                            ':storage_value' => $strVal,
                        ]);
                        $savedKeys[] = $key;
                    }
                    $pdo->commit();
                } catch (Throwable $txErr) {
                    if ($pdo->inTransaction()) {
                        $pdo->rollBack();
                    }
                    throw $txErr;
                }

                jsonResponse([
                    'ok' => true,
                    'savedCount' => count($savedKeys),
                    'deletedCount' => count($deletedKeys),
                    'skippedCount' => count($skippedKeys),
                    'syncedAt' => gmdate('c'),
                ]);
            }
        }
    }

    // ------------------------------------------------------------------------
    // /api/leaderboard (GET public/auth, POST upsert own entry)
    // ------------------------------------------------------------------------
    if ($resource === 'leaderboard') {
        if ($method === 'GET') {
            $rows = $pdo->query(
                "SELECT uid, display_name, nickname, avatar_emoji, avatar_color, grade, school,
                        classroom_code, badge_title, points, completed_modules_count,
                        streak_days, skill_scores, updated_at
                 FROM public_leaderboard
                 WHERE status = 'active'
                 ORDER BY points DESC, updated_at DESC
                 LIMIT 200"
            )->fetchAll();

            $entries = array_map(static fn(array $r) => [
                'id' => $r['uid'],
                'uid' => $r['uid'],
                'name' => $r['display_name'],
                'nickname' => $r['nickname'] ?? '',
                'avatar' => $r['avatar_emoji'],
                'avatarColor' => $r['avatar_color'],
                'grade' => $r['grade'],
                'school' => $r['school'],
                'classroomCode' => $r['classroom_code'] ?? '',
                'badgeTitle' => $r['badge_title'] ?? '',
                'points' => (int)$r['points'],
                'completedModulesCount' => (int)$r['completed_modules_count'],
                'streakDays' => (int)$r['streak_days'],
                'skillScores' => decodeJsonColumn($r['skill_scores'], null),
                'updatedAt' => $r['updated_at'],
            ], $rows);

            jsonResponse(['ok' => true, 'entries' => $entries]);
        }

        if (in_array($method, ['POST', 'PUT'], true)) {
            $user = requireAuth($pdo);
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                'INSERT INTO public_leaderboard
                    (uid, display_name, nickname, avatar_emoji, avatar_color, grade, school,
                     classroom_code, badge_title, points, completed_modules_count, streak_days, skill_scores, status)
                 VALUES
                    (:uid, :display_name, :nickname, :avatar_emoji, :avatar_color, :grade, :school,
                     :classroom_code, :badge_title, :points, :completed, :streak, :skills, :status)
                 ON DUPLICATE KEY UPDATE
                    display_name = VALUES(display_name), nickname = VALUES(nickname),
                    avatar_emoji = VALUES(avatar_emoji), avatar_color = VALUES(avatar_color),
                    grade = VALUES(grade), school = VALUES(school),
                    classroom_code = VALUES(classroom_code), badge_title = VALUES(badge_title),
                    points = VALUES(points), completed_modules_count = VALUES(completed_modules_count),
                    streak_days = VALUES(streak_days), skill_scores = VALUES(skill_scores),
                    status = VALUES(status)'
            );
            $stmt->execute([
                ':uid' => $user['uid'],
                ':display_name' => sanitizeText($b['displayName'] ?? $user['display_name'], 120),
                ':nickname' => sanitizeText($b['nickname'] ?? $user['nickname'], 60),
                ':avatar_emoji' => sanitizeText($b['avatarEmoji'] ?? $user['avatar_emoji'], 16),
                ':avatar_color' => sanitizeText($b['avatarColor'] ?? $user['avatar_color'], 40),
                ':grade' => sanitizeText($b['grade'] ?? $user['grade'], 60),
                ':school' => sanitizeText($b['school'] ?? $user['school'], 120),
                ':classroom_code' => sanitizeId($b['classroomCode'] ?? $user['enrolled_classroom_code'], 20),
                ':badge_title' => sanitizeText($b['badgeTitle'] ?? $user['selected_title'], 100),
                ':points' => max(0, (int)($b['points'] ?? $user['points'])),
                ':completed' => max(0, min(4, (int)($b['completedModulesCount'] ?? 0))),
                ':streak' => max(0, (int)($b['streakDays'] ?? 0)),
                ':skills' => isset($b['skillScores']) ? json_encode($b['skillScores']) : null,
                ':status' => ($b['status'] ?? 'active') === 'hidden' ? 'hidden' : 'active',
            ]);
            jsonResponse(['ok' => true]);
        }
    }

    // ------------------------------------------------------------------------
    // /api/flowcharts (GET, POST)
    // ------------------------------------------------------------------------
    if ($resource === 'flowcharts') {
        $user = requireAuth($pdo);
        if ($method === 'GET') {
            $stmt = $pdo->prepare('SELECT * FROM saved_flowcharts WHERE owner_id = :uid ORDER BY updated_at DESC LIMIT 50');
            $stmt->execute([':uid' => $user['uid']]);
            $rows = array_map(static fn(array $r) => [
                'id' => $r['id'],
                'ownerId' => $r['owner_id'],
                'title' => $r['title'],
                'missionId' => $r['mission_id'],
                'templateId' => $r['template_id'],
                'displayMode' => $r['display_mode'],
                'snapToGrid' => (bool)$r['snap_to_grid'],
                'nodes' => decodeJsonColumn($r['nodes_json'], []),
                'createdAt' => $r['created_at'],
                'updatedAt' => $r['updated_at'],
            ], $stmt->fetchAll());
            jsonResponse(['ok' => true, 'flowcharts' => $rows]);
        }

        if ($method === 'POST') {
            $b = readJsonBody();
            $id = sanitizeId($b['id'] ?? '', 64) ?: generateId('fc');
            $stmt = $pdo->prepare(
                'INSERT INTO saved_flowcharts (id, owner_id, title, mission_id, template_id, display_mode, snap_to_grid, nodes_json)
                 VALUES (:id, :owner_id, :title, :mission_id, :template_id, :display_mode, :snap, :nodes)
                 ON DUPLICATE KEY UPDATE
                    title = VALUES(title), display_mode = VALUES(display_mode),
                    snap_to_grid = VALUES(snap_to_grid), nodes_json = VALUES(nodes_json)'
            );
            $stmt->execute([
                ':id' => $id,
                ':owner_id' => $user['uid'],
                ':title' => sanitizeText($b['title'] ?? 'ผังงานของฉัน', 140),
                ':mission_id' => sanitizeId($b['missionId'] ?? '', 64),
                ':template_id' => sanitizeId($b['templateId'] ?? '', 64),
                ':display_mode' => ($b['displayMode'] ?? 'visual') === 'text' ? 'text' : 'visual',
                ':snap' => !empty($b['snapToGrid']) ? 1 : 0,
                ':nodes' => json_encode(is_array($b['nodes'] ?? null) ? $b['nodes'] : [], JSON_UNESCAPED_UNICODE),
            ]);
            jsonResponse(['ok' => true, 'id' => $id], 201);
        }
    }

    // ------------------------------------------------------------------------
    // /api/studio-projects (GET, POST, DELETE /:id)
    // ------------------------------------------------------------------------
    if ($resource === 'studio-projects') {
        $user = requireAuth($pdo);
        if ($method === 'GET') {
            $type = $_GET['studioType'] ?? '';
            if (in_array($type, ['scratch', 'microbit', 'python'], true)) {
                $stmt = $pdo->prepare('SELECT * FROM studio_projects WHERE owner_id = :uid AND studio_type = :t ORDER BY updated_at DESC LIMIT 60');
                $stmt->execute([':uid' => $user['uid'], ':t' => $type]);
            } else {
                $stmt = $pdo->prepare('SELECT * FROM studio_projects WHERE owner_id = :uid ORDER BY updated_at DESC LIMIT 60');
                $stmt->execute([':uid' => $user['uid']]);
            }
            $rows = array_map(static fn(array $r) => [
                'id' => $r['id'],
                'ownerId' => $r['owner_id'],
                'studioType' => $r['studio_type'],
                'title' => $r['title'],
                'presetId' => $r['preset_id'],
                'codeContent' => $r['code_content'],
                'blocksJson' => $r['blocks_json'],
                'createdAt' => $r['created_at'],
                'updatedAt' => $r['updated_at'],
            ], $stmt->fetchAll());
            jsonResponse(['ok' => true, 'projects' => $rows]);
        }

        if ($method === 'POST') {
            $b = readJsonBody();
            $id = sanitizeId($b['id'] ?? '', 64) ?: generateId('sp');
            $studioType = in_array($b['studioType'] ?? '', ['scratch', 'microbit', 'python'], true) ? $b['studioType'] : 'scratch';
            $stmt = $pdo->prepare(
                'INSERT INTO studio_projects (id, owner_id, studio_type, title, preset_id, code_content, blocks_json)
                 VALUES (:id, :uid, :st, :title, :preset, :code, :blocks)
                 ON DUPLICATE KEY UPDATE title = VALUES(title), code_content = VALUES(code_content), blocks_json = VALUES(blocks_json)'
            );
            $stmt->execute([
                ':id' => $id,
                ':uid' => $user['uid'],
                ':st' => $studioType,
                ':title' => sanitizeText($b['title'] ?? 'โปรเจกต์ของฉัน', 140),
                ':preset' => sanitizeId($b['presetId'] ?? '', 64),
                ':code' => substr((string)($b['codeContent'] ?? ''), 0, 20000),
                ':blocks' => isset($b['blocksJson']) ? substr((string)$b['blocksJson'], 0, 30000) : null,
            ]);
            jsonResponse(['ok' => true, 'id' => $id], 201);
        }

        if ($method === 'DELETE' && $sub !== '') {
            $id = sanitizeId($sub, 64);
            $stmt = $pdo->prepare('DELETE FROM studio_projects WHERE id = :id AND owner_id = :uid');
            $stmt->execute([':id' => $id, ':uid' => $user['uid']]);
            jsonResponse(['ok' => true]);
        }
    }

    // ------------------------------------------------------------------------
    // /api/exam-history (GET, POST)
    // ------------------------------------------------------------------------
    if ($resource === 'exam-history') {
        $user = requireAuth($pdo);
        if ($method === 'GET') {
            $targetUid = $user['uid'];
            if (!empty($_GET['uid']) && isTeacherRole($user)) {
                $targetUid = sanitizeId($_GET['uid'], 64);
            }
            $stmt = $pdo->prepare('SELECT * FROM exam_history WHERE uid = :uid ORDER BY created_at DESC LIMIT 80');
            $stmt->execute([':uid' => $targetUid]);
            $rows = array_map(static fn(array $r) => [
                'id' => $r['id'],
                'uid' => $r['uid'],
                'examMode' => $r['exam_mode'],
                'title' => $r['title'],
                'score' => (int)$r['score'],
                'maxScore' => (int)$r['max_score'],
                'percent' => (int)$r['percent'],
                'correctCount' => (int)$r['correct_count'],
                'totalQuestions' => (int)$r['total_questions'],
                'durationSeconds' => (int)$r['duration_seconds'],
                'tabSwitchCount' => (int)$r['tab_switch_count'],
                'weakestIndicator' => $r['weakest_indicator'],
                'indicatorSummary' => decodeJsonColumn($r['indicator_summary'], []),
                'notes' => $r['notes'],
                'createdAt' => $r['created_at'],
            ], $stmt->fetchAll());
            jsonResponse(['ok' => true, 'attempts' => $rows]);
        }

        if ($method === 'POST') {
            $b = readJsonBody();
            $id = generateId('ex');
            $mode = ($b['examMode'] ?? 'exam_arena') === 'mock_onet' ? 'mock_onet' : 'exam_arena';
            $stmt = $pdo->prepare(
                'INSERT INTO exam_history
                    (id, uid, exam_mode, title, score, max_score, percent, correct_count, total_questions,
                     duration_seconds, tab_switch_count, weakest_indicator, indicator_summary, notes)
                 VALUES
                    (:id, :uid, :mode, :title, :score, :max_score, :percent, :correct, :total,
                     :dur, :tabs, :weak, :ind, :notes)'
            );
            $stmt->execute([
                ':id' => $id,
                ':uid' => $user['uid'],
                ':mode' => $mode,
                ':title' => sanitizeText($b['title'] ?? 'แบบทดสอบ O-NET', 140),
                ':score' => (int)($b['score'] ?? 0),
                ':max_score' => max(1, (int)($b['maxScore'] ?? 10)),
                ':percent' => max(0, min(100, (int)($b['percent'] ?? 0))),
                ':correct' => (int)($b['correctCount'] ?? 0),
                ':total' => (int)($b['totalQuestions'] ?? 0),
                ':dur' => max(0, (int)($b['durationSeconds'] ?? 0)),
                ':tabs' => max(0, (int)($b['tabSwitchCount'] ?? 0)),
                ':weak' => sanitizeText($b['weakestIndicator'] ?? '', 120),
                ':ind' => json_encode(is_array($b['indicatorSummary'] ?? null) ? $b['indicatorSummary'] : [], JSON_UNESCAPED_UNICODE),
                ':notes' => sanitizeText($b['notes'] ?? '', 300),
            ]);
            jsonResponse(['ok' => true, 'id' => $id], 201);
        }
    }

    // ------------------------------------------------------------------------
    // /api/battle-stats (GET, PUT/POST)
    // ------------------------------------------------------------------------
    if ($resource === 'battle-stats') {
        $user = requireAuth($pdo);
        if ($method === 'GET') {
            $stmt = $pdo->prepare('SELECT * FROM user_battle_stats WHERE uid = :uid LIMIT 1');
            $stmt->execute([':uid' => $user['uid']]);
            $r = $stmt->fetch();
            jsonResponse([
                'ok' => true,
                'stats' => $r ? [
                    'uid' => $r['uid'],
                    'totalBattlePoints' => (int)$r['total_battle_points'],
                    'codingBattlePoints' => (int)$r['coding_battle_points'],
                    'onetBattlePoints' => (int)$r['onet_battle_points'],
                    'teamBattlePoints' => (int)$r['team_battle_points'],
                    'quickBattlePoints' => (int)$r['quick_battle_points'],
                    'unlockedRewardIds' => decodeJsonColumn($r['unlocked_reward_ids'], []),
                    'claimedActivities' => decodeJsonColumn($r['claimed_activities'], []),
                    'recentLogs' => decodeJsonColumn($r['recent_logs'], []),
                ] : null,
            ]);
        }

        if (in_array($method, ['POST', 'PUT'], true)) {
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                'INSERT INTO user_battle_stats
                    (uid, total_battle_points, coding_battle_points, onet_battle_points, team_battle_points,
                     quick_battle_points, unlocked_reward_ids, claimed_activities, recent_logs)
                 VALUES (:uid, :tot, :cod, :onet, :team, :quick, :rew, :clm, :logs)
                 ON DUPLICATE KEY UPDATE
                    total_battle_points = VALUES(total_battle_points),
                    coding_battle_points = VALUES(coding_battle_points),
                    onet_battle_points = VALUES(onet_battle_points),
                    team_battle_points = VALUES(team_battle_points),
                    quick_battle_points = VALUES(quick_battle_points),
                    unlocked_reward_ids = VALUES(unlocked_reward_ids),
                    claimed_activities = VALUES(claimed_activities),
                    recent_logs = VALUES(recent_logs)'
            );
            $stmt->execute([
                ':uid' => $user['uid'],
                ':tot' => max(0, (int)($b['totalBattlePoints'] ?? 0)),
                ':cod' => max(0, (int)($b['codingBattlePoints'] ?? 0)),
                ':onet' => max(0, (int)($b['onetBattlePoints'] ?? 0)),
                ':team' => max(0, (int)($b['teamBattlePoints'] ?? 0)),
                ':quick' => max(0, (int)($b['quickBattlePoints'] ?? 0)),
                ':rew' => json_encode(is_array($b['unlockedRewardIds'] ?? null) ? $b['unlockedRewardIds'] : [], JSON_UNESCAPED_UNICODE),
                ':clm' => json_encode(is_array($b['claimedActivities'] ?? null) ? $b['claimedActivities'] : [], JSON_UNESCAPED_UNICODE),
                ':logs' => json_encode(is_array($b['recentLogs'] ?? null) ? array_slice($b['recentLogs'], 0, 50) : [], JSON_UNESCAPED_UNICODE),
            ]);
            jsonResponse(['ok' => true]);
        }
    }

    // ------------------------------------------------------------------------
    // /api/students/list & /api/students/register (Teacher-compatible endpoints)
    // ------------------------------------------------------------------------
    if ($resource === 'students') {
        if ($sub === 'list' && $method === 'GET') {
            requireTeacher($pdo);
            $rows = $pdo->query(
                "SELECT uid, display_name, nickname, grade, school, student_id, points, completed_modules_count, streak_days, updated_at
                 FROM users WHERE role = 'student' ORDER BY grade ASC, display_name ASC"
            )->fetchAll();
            jsonResponse(['ok' => true, 'students' => $rows]);
        }

        if ($sub === 'register' && $method === 'POST') {
            $user = requireAuth($pdo);
            $b = readJsonBody();
            // Student updates own roster metadata or teacher updates specified student
            $targetUid = (isTeacherRole($user) && !empty($b['uid'])) ? sanitizeId($b['uid'], 64) : $user['uid'];
            $stmt = $pdo->prepare(
                'UPDATE users SET display_name = :n, grade = :g, school = :s, student_id = :sid WHERE uid = :uid'
            );
            $stmt->execute([
                ':n' => sanitizeText($b['name'] ?? $user['display_name'], 120),
                ':g' => sanitizeText($b['grade'] ?? $user['grade'], 60),
                ':s' => sanitizeText($b['school'] ?? $user['school'], 120),
                ':sid' => sanitizeText($b['studentId'] ?? $user['student_id'], 64),
                ':uid' => $targetUid,
            ]);
            jsonResponse(['ok' => true]);
        }
    }

    // ------------------------------------------------------------------------
    // /api/porpor5/list & /api/porpor5/save (Teacher-only OBEC Gradebook)
    // ------------------------------------------------------------------------
    if ($resource === 'porpor5') {
        $teacher = requireTeacher($pdo);
        if ($sub === 'list' && $method === 'GET') {
            $rows = $pdo->query('SELECT * FROM porpor5_records ORDER BY grade_room ASC, student_id ASC')->fetchAll();
            $mapped = array_map(static fn(array $r) => [
                'id' => $r['id'],
                'studentId' => $r['student_id'],
                'name' => $r['name'],
                'gradeRoom' => $r['grade_room'],
                'pdpaScore' => (int)$r['pdpa_score'],
                'logicScore' => (int)$r['logic_score'],
                'codingScore' => (int)$r['coding_score'],
                'showcaseScore' => (int)$r['showcase_score'],
                'totalScore' => (int)$r['total_score'],
                'gradeLevel' => $r['grade_level'],
                'status' => $r['status'],
                'indicator1' => (int)$r['indicator1'],
                'indicator2' => (int)$r['indicator2'],
                'indicator3' => (int)$r['indicator3'],
                'indicator4' => (int)$r['indicator4'],
                'attendancePercent' => (int)$r['attendance_percent'],
                'notes' => $r['notes'],
            ], $rows);
            jsonResponse(['ok' => true, 'records' => $mapped]);
        }

        if ($sub === 'save' && $method === 'POST') {
            $b = readJsonBody();
            $records = is_array($b['records'] ?? null) ? $b['records'] : [];
            $stmt = $pdo->prepare(
                'INSERT INTO porpor5_records
                    (id, student_id, name, grade_room, pdpa_score, logic_score, coding_score, showcase_score,
                     total_score, grade_level, status, indicator1, indicator2, indicator3, indicator4,
                     attendance_percent, notes, teacher_uid)
                 VALUES
                    (:id, :sid, :name, :gr, :pdpa, :logic, :coding, :show,
                     :tot, :gl, :st, :i1, :i2, :i3, :i4, :att, :notes, :tuid)
                 ON DUPLICATE KEY UPDATE
                    name = VALUES(name), grade_room = VALUES(grade_room),
                    pdpa_score = VALUES(pdpa_score), logic_score = VALUES(logic_score),
                    coding_score = VALUES(coding_score), showcase_score = VALUES(showcase_score),
                    total_score = VALUES(total_score), grade_level = VALUES(grade_level),
                    status = VALUES(status), indicator1 = VALUES(indicator1), indicator2 = VALUES(indicator2),
                    indicator3 = VALUES(indicator3), indicator4 = VALUES(indicator4),
                    attendance_percent = VALUES(attendance_percent), notes = VALUES(notes),
                    teacher_uid = VALUES(teacher_uid)'
            );
            $validStatus = ['ผ่านเกณฑ์', 'รอพัฒนา', 'ดีเยี่ยม', 'ปรับปรุง'];
            foreach ($records as $rec) {
                $id = sanitizeId($rec['id'] ?? $rec['studentId'] ?? '', 64) ?: generateId('pp5');
                $status = in_array($rec['status'] ?? '', $validStatus, true) ? $rec['status'] : 'ผ่านเกณฑ์';
                $stmt->execute([
                    ':id' => $id,
                    ':sid' => sanitizeText($rec['studentId'] ?? $id, 64),
                    ':name' => sanitizeText($rec['name'] ?? '', 120),
                    ':gr' => sanitizeText($rec['gradeRoom'] ?? 'ป.4/1', 40),
                    ':pdpa' => (int)($rec['pdpaScore'] ?? 0),
                    ':logic' => (int)($rec['logicScore'] ?? 0),
                    ':coding' => (int)($rec['codingScore'] ?? 0),
                    ':show' => (int)($rec['showcaseScore'] ?? 0),
                    ':tot' => (int)($rec['totalScore'] ?? 0),
                    ':gl' => sanitizeText($rec['gradeLevel'] ?? '', 40),
                    ':st' => $status,
                    ':i1' => (int)($rec['indicator1'] ?? 0),
                    ':i2' => (int)($rec['indicator2'] ?? 0),
                    ':i3' => (int)($rec['indicator3'] ?? 0),
                    ':i4' => (int)($rec['indicator4'] ?? 0),
                    ':att' => (int)($rec['attendancePercent'] ?? 100),
                    ':notes' => sanitizeText($rec['notes'] ?? '', 300),
                    ':tuid' => $teacher['uid'],
                ]);
            }
            jsonResponse(['ok' => true, 'savedCount' => count($records)]);
        }
    }

    // ------------------------------------------------------------------------
    // /api/logs/record & /api/logs/list
    // ------------------------------------------------------------------------
    if ($resource === 'logs') {
        if ($sub === 'record' && $method === 'POST') {
            $user = requireAuth($pdo);
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                'INSERT INTO activity_logs (user_uid, student_name, grade_room, action_type, detail, points_delta)
                 VALUES (:uid, :name, :gr, :act, :det, :pts)'
            );
            $stmt->execute([
                ':uid' => $user['uid'],
                ':name' => sanitizeText($b['studentName'] ?? $user['display_name'], 120),
                ':gr' => sanitizeText($b['grade'] ?? $user['grade'], 60),
                ':act' => sanitizeText($b['actionType'] ?? 'activity', 80),
                ':det' => sanitizeText($b['detail'] ?? '', 500),
                ':pts' => (int)($b['pointsDelta'] ?? 0),
            ]);
            jsonResponse(['ok' => true], 201);
        }

        if ($sub === 'list' && $method === 'GET') {
            requireTeacher($pdo);
            $rows = $pdo->query('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 200')->fetchAll();
            jsonResponse(['ok' => true, 'logs' => $rows]);
        }
    }

    // ------------------------------------------------------------------------
    // /api/classroom-policy (GET auth, POST/PUT teacher)
    // ------------------------------------------------------------------------
    if ($resource === 'classroom-policy') {
        $user = requireAuth($pdo);
        if ($method === 'GET') {
            $stmt = $pdo->prepare("SELECT * FROM classroom_policies WHERE id = 'default' LIMIT 1");
            $stmt->execute();
            $r = $stmt->fetch();
            jsonResponse([
                'ok' => true,
                'policy' => $r ? [
                    'academicYear' => $r['academic_year'],
                    'guidedStudentModeDefault' => (bool)$r['guided_student_mode_default'],
                    'lockedModules' => decodeJsonColumn($r['locked_modules_json'], []),
                    'hiddenLabs' => decodeJsonColumn($r['hidden_labs_json'], []),
                    'teacherNotice' => $r['teacher_notice'],
                    'pacingLabel' => $r['pacing_label'],
                    'status' => $r['status'],
                    'updatedByUid' => $r['updated_by_uid'],
                ] : null,
            ]);
        }

        if (in_array($method, ['POST', 'PUT'], true)) {
            $teacher = requireTeacher($pdo);
            $b = readJsonBody();
            $lockedModules = is_array($b['lockedModules'] ?? null)
                ? array_values(array_slice(array_filter(array_map(static fn($x) => sanitizeText((string)$x, 40), $b['lockedModules'])), 0, 12))
                : [];
            $hiddenLabs = is_array($b['hiddenLabs'] ?? null)
                ? array_values(array_slice(array_filter(array_map(static fn($x) => sanitizeText((string)$x, 50), $b['hiddenLabs'])), 0, 35))
                : [];

            $stmt = $pdo->prepare(
                "INSERT INTO classroom_policies
                    (id, academic_year, guided_student_mode_default, locked_modules_json, hidden_labs_json,
                     teacher_notice, pacing_label, status, updated_by_uid)
                 VALUES
                    ('default', :ay, :gsm, :lm, :hl, :tn, :pl, 'active', :uid)
                 ON DUPLICATE KEY UPDATE
                    academic_year = VALUES(academic_year),
                    guided_student_mode_default = VALUES(guided_student_mode_default),
                    locked_modules_json = VALUES(locked_modules_json),
                    hidden_labs_json = VALUES(hidden_labs_json),
                    teacher_notice = VALUES(teacher_notice),
                    pacing_label = VALUES(pacing_label),
                    status = 'active',
                    updated_by_uid = VALUES(updated_by_uid)"
            );
            $stmt->execute([
                ':ay' => sanitizeText($b['academicYear'] ?? '2569', 10) ?: '2569',
                ':gsm' => !empty($b['guidedStudentModeDefault']) ? 1 : 0,
                ':lm' => json_encode($lockedModules, JSON_UNESCAPED_UNICODE),
                ':hl' => json_encode($hiddenLabs, JSON_UNESCAPED_UNICODE),
                ':tn' => sanitizeText($b['teacherNotice'] ?? '', 300),
                ':pl' => sanitizeText($b['pacingLabel'] ?? '', 120),
                ':uid' => $teacher['uid'],
            ]);
            jsonResponse(['ok' => true]);
        }
    }

    jsonResponse(['error' => 'ไม่พบเส้นทาง Learning API ที่ร้องขอ'], 404);
}
