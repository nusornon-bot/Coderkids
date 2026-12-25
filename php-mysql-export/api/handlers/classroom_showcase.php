<?php
declare(strict_types=1);

/**
 * Coder Kids PHP + MySQL Showcase Gallery, Homework Dropzone & Virtual Classroom Handler
 * Enforces ownership & teacher RBAC on every edit, delete, and grading action.
 */

if (!defined('CODERKIDS_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

function handleClassroomShowcaseRoutes(PDO $pdo, string $method, array $segments): void {
    $resource = $segments[0] ?? '';
    $idOrCode = sanitizeId($segments[1] ?? '', 64);
    $sub = $segments[2] ?? '';
    $subId = sanitizeId($segments[3] ?? '', 64);

    // ========================================================================
    // 1. CREATIVE SHOWCASE GALLERY (/api/showcase/*)
    // ========================================================================
    if ($resource === 'showcase') {
        if ($idOrCode === '' && $method === 'GET') {
            $rows = $pdo->query(
                "SELECT * FROM showcase_projects WHERE status = 'published' ORDER BY created_at DESC LIMIT 200"
            )->fetchAll();
            $projects = array_map(static fn(array $r) => [
                'id' => $r['id'],
                'ownerId' => $r['owner_id'],
                'studentName' => $r['author_name'],
                'authorAvatar' => $r['author_avatar'],
                'grade' => $r['grade'],
                'category' => $r['category'],
                'tool' => $r['tool'],
                'title' => $r['title'],
                'description' => $r['description'],
                'codeHighlights' => $r['code_highlights'] ?? '',
                'reflectionNote' => $r['reflection_note'] ?? '',
                'tags' => decodeJsonColumn($r['tags_json'], []),
                'stage' => $r['stage'],
                'projectUrl' => $r['project_url'] ?? '',
                'thumbnailUrl' => $r['thumbnail_url'] ?? '',
                'images' => decodeJsonColumn($r['images_json'], []),
                'likes' => (int)$r['likes_count'],
                'rubricEvaluation' => decodeJsonColumn($r['rubric_evaluation'], null),
                'createdAt' => $r['created_at'],
                'updatedAt' => $r['updated_at'],
            ], $rows);
            jsonResponse(['ok' => true, 'projects' => $projects]);
        }

        if ($idOrCode === '' && $method === 'POST') {
            $user = requireAuth($pdo);
            $b = readJsonBody();
            $id = generateId('proj');
            $validCats = ['Scratch', 'Micro:bit', 'Python', 'Flowchart'];
            $validTools = ['Scratch', 'Micro:bit', 'Scratch & Micro:bit', 'Python', 'IoT'];
            $validStages = ['idea', 'draft', 'review', 'final'];
            $category = in_array($b['category'] ?? '', $validCats, true) ? $b['category'] : 'Scratch';
            $tool = in_array($b['tool'] ?? '', $validTools, true) ? $b['tool'] : 'Scratch';
            $stage = in_array($b['stage'] ?? '', $validStages, true) ? $b['stage'] : 'final';

            $stmt = $pdo->prepare(
                'INSERT INTO showcase_projects
                    (id, owner_id, author_name, author_avatar, grade, category, tool, title, description,
                     code_highlights, reflection_note, tags_json, stage, project_url, thumbnail_url, images_json)
                 VALUES
                    (:id, :uid, :aname, :aava, :grade, :cat, :tool, :title, :desc,
                     :code, :ref, :tags, :stage, :purl, :turl, :imgs)'
            );
            $stmt->execute([
                ':id' => $id,
                ':uid' => $user['uid'],
                ':aname' => sanitizeText($b['authorName'] ?? $b['studentName'] ?? $user['display_name'], 120),
                ':aava' => sanitizeText($b['authorAvatar'] ?? $user['avatar_emoji'], 16),
                ':grade' => sanitizeText($b['grade'] ?? $user['grade'], 40),
                ':cat' => $category,
                ':tool' => $tool,
                ':title' => sanitizeText($b['title'] ?? 'โครงงานของฉัน', 140),
                ':desc' => sanitizeText($b['description'] ?? '', 1000),
                ':code' => sanitizeText($b['codeHighlights'] ?? '', 1500),
                ':ref' => sanitizeText($b['reflectionNote'] ?? '', 1000),
                ':tags' => json_encode(is_array($b['tags'] ?? null) ? array_slice($b['tags'], 0, 12) : [], JSON_UNESCAPED_UNICODE),
                ':stage' => $stage,
                ':purl' => sanitizeSafeUrl($b['projectUrl'] ?? '', 400),
                ':turl' => sanitizeSafeUrl($b['thumbnailUrl'] ?? '', 500),
                ':imgs' => json_encode(is_array($b['images'] ?? null) ? array_slice($b['images'], 0, 6) : [], JSON_UNESCAPED_UNICODE),
            ]);
            jsonResponse(['ok' => true, 'id' => $id], 201);
        }

        if ($idOrCode !== '' && $sub === '' && in_array($method, ['PUT', 'PATCH'], true)) {
            $user = requireAuth($pdo);
            $existing = $pdo->prepare('SELECT owner_id FROM showcase_projects WHERE id = :id LIMIT 1');
            $existing->execute([':id' => $idOrCode]);
            $row = $existing->fetch();
            if (!$row) {
                jsonResponse(['error' => 'ไม่พบผลงานที่ต้องการแก้ไข'], 404);
            }
            if ($row['owner_id'] !== $user['uid'] && !isTeacherRole($user)) {
                jsonResponse(['error' => 'ไม่มีสิทธิ์แก้ไขผลงานของผู้อื่น'], 403);
            }

            $b = readJsonBody();
            $validTools = ['Scratch', 'Micro:bit', 'Scratch & Micro:bit', 'Python', 'IoT'];
            $validStages = ['idea', 'draft', 'review', 'final'];
            $stmt = $pdo->prepare(
                'UPDATE showcase_projects SET
                    title = COALESCE(:title, title),
                    description = COALESCE(:desc, description),
                    tool = COALESCE(:tool, tool),
                    stage = COALESCE(:stage, stage),
                    project_url = COALESCE(:purl, project_url),
                    code_highlights = COALESCE(:code, code_highlights),
                    reflection_note = COALESCE(:ref, reflection_note),
                    tags_json = COALESCE(:tags, tags_json)
                 WHERE id = :id'
            );
            $stmt->execute([
                ':title' => isset($b['title']) ? sanitizeText($b['title'], 140) : null,
                ':desc' => isset($b['description']) ? sanitizeText($b['description'], 1000) : null,
                ':tool' => isset($b['tool']) && in_array($b['tool'], $validTools, true) ? $b['tool'] : null,
                ':stage' => isset($b['stage']) && in_array($b['stage'], $validStages, true) ? $b['stage'] : null,
                ':purl' => isset($b['projectUrl']) ? sanitizeSafeUrl($b['projectUrl'], 400) : null,
                ':code' => isset($b['codeHighlights']) ? sanitizeText($b['codeHighlights'], 1500) : null,
                ':ref' => isset($b['reflectionNote']) ? sanitizeText($b['reflectionNote'], 1000) : null,
                ':tags' => isset($b['tags']) && is_array($b['tags']) ? json_encode(array_slice($b['tags'], 0, 12), JSON_UNESCAPED_UNICODE) : null,
                ':id' => $idOrCode,
            ]);
            jsonResponse(['ok' => true]);
        }

        if ($idOrCode !== '' && $sub === '' && $method === 'DELETE') {
            $user = requireAuth($pdo);
            $existing = $pdo->prepare('SELECT owner_id FROM showcase_projects WHERE id = :id LIMIT 1');
            $existing->execute([':id' => $idOrCode]);
            $row = $existing->fetch();
            if (!$row) {
                jsonResponse(['error' => 'ไม่พบผลงาน'], 404);
            }
            if ($row['owner_id'] !== $user['uid'] && !isTeacherRole($user)) {
                jsonResponse(['error' => 'ไม่มีสิทธิ์ลบผลงานของผู้อื่น'], 403);
            }
            $pdo->prepare('DELETE FROM showcase_projects WHERE id = :id')->execute([':id' => $idOrCode]);
            jsonResponse(['ok' => true]);
        }

        if ($idOrCode !== '' && $sub === 'like' && $method === 'POST') {
            requireAuth($pdo);
            $pdo->prepare('UPDATE showcase_projects SET likes_count = likes_count + 1 WHERE id = :id')
                ->execute([':id' => $idOrCode]);
            jsonResponse(['ok' => true]);
        }

        if ($idOrCode !== '' && $sub === 'rubric' && in_array($method, ['POST', 'PUT'], true)) {
            $teacher = requireTeacher($pdo);
            $b = readJsonBody();
            $ct = max(1, min(4, (int)($b['computationalThinking'] ?? 3)));
            $cq = max(1, min(4, (int)($b['codingQuality'] ?? 3)));
            $ci = max(1, min(4, (int)($b['creativityImpact'] ?? 3)));
            $pe = max(1, min(4, (int)($b['presentationEthics'] ?? 3)));
            $totalScore = $ct + $cq + $ci + $pe;
            $levelLabel = $totalScore >= 14 ? 'ดีเยี่ยม' : ($totalScore >= 10 ? 'ดี' : ($totalScore >= 7 ? 'ผ่านเกณฑ์' : 'ควรพัฒนา'));

            $rubricPayload = [
                'computationalThinking' => $ct,
                'codingQuality' => $cq,
                'creativityImpact' => $ci,
                'presentationEthics' => $pe,
                'totalScore' => $totalScore,
                'levelLabel' => $levelLabel,
                'teacherFeedback' => sanitizeText($b['teacherFeedback'] ?? '', 600),
                'gradedByName' => $teacher['display_name'],
                'gradedAt' => gmdate('c'),
            ];
            $pdo->prepare('UPDATE showcase_projects SET rubric_evaluation = :r WHERE id = :id')
                ->execute([':r' => json_encode($rubricPayload, JSON_UNESCAPED_UNICODE), ':id' => $idOrCode]);
            jsonResponse(['ok' => true, 'rubricEvaluation' => $rubricPayload]);
        }

        if ($idOrCode !== '' && $sub === 'reviews') {
            if ($method === 'GET') {
                $stmt = $pdo->prepare('SELECT * FROM showcase_reviews WHERE project_id = :pid ORDER BY created_at DESC LIMIT 100');
                $stmt->execute([':pid' => $idOrCode]);
                jsonResponse(['ok' => true, 'reviews' => $stmt->fetchAll()]);
            }
            if ($method === 'POST') {
                $user = requireAuth($pdo);
                $b = readJsonBody();
                $rid = generateId('rev');
                $stmt = $pdo->prepare(
                    'INSERT INTO showcase_reviews (id, project_id, reviewer_id, reviewer_name, star1, star2, wish)
                     VALUES (:id, :pid, :uid, :rname, :s1, :s2, :wish)'
                );
                $stmt->execute([
                    ':id' => $rid,
                    ':pid' => $idOrCode,
                    ':uid' => $user['uid'],
                    ':rname' => sanitizeText($b['reviewerName'] ?? $user['display_name'], 120),
                    ':s1' => sanitizeText($b['star1'] ?? '', 300),
                    ':s2' => sanitizeText($b['star2'] ?? '', 300),
                    ':wish' => sanitizeText($b['wish'] ?? '', 300),
                ]);
                jsonResponse(['ok' => true, 'id' => $rid], 201);
            }
        }
    }

    // ========================================================================
    // 2. HOMEWORK DROPZONE (/api/homework/*)
    // ========================================================================
    if ($resource === 'homework') {
        $user = requireAuth($pdo);

        if ($idOrCode === '' && $method === 'GET') {
            if (isTeacherRole($user)) {
                $rows = $pdo->query('SELECT * FROM homework_submissions ORDER BY created_at DESC LIMIT 300')->fetchAll();
            } else {
                $stmt = $pdo->prepare('SELECT * FROM homework_submissions WHERE owner_id = :uid ORDER BY created_at DESC LIMIT 100');
                $stmt->execute([':uid' => $user['uid']]);
                $rows = $stmt->fetchAll();
            }
            $mapped = array_map(static fn(array $r) => [
                'id' => $r['id'],
                'ownerId' => $r['owner_id'],
                'studentName' => $r['student_name'],
                'studentClass' => $r['student_class'],
                'topic' => $r['topic'],
                'title' => $r['title'],
                'projectUrl' => $r['project_url'],
                'reflection' => $r['reflection'],
                'status' => $r['status'],
                'gradeScore' => $r['grade_score'] !== null ? (int)$r['grade_score'] : null,
                'teacherFeedback' => $r['teacher_feedback'],
                'createdAt' => $r['created_at'],
                'updatedAt' => $r['updated_at'],
            ], $rows);
            jsonResponse(['ok' => true, 'submissions' => $mapped]);
        }

        if ($idOrCode === '' && $method === 'POST') {
            $b = readJsonBody();
            $id = generateId('hw');
            $stmt = $pdo->prepare(
                'INSERT INTO homework_submissions (id, owner_id, student_name, student_class, topic, title, project_url, reflection, status)
                 VALUES (:id, :uid, :sname, :scls, :topic, :title, :purl, :ref, :st)'
            );
            $stmt->execute([
                ':id' => $id,
                ':uid' => $user['uid'],
                ':sname' => sanitizeText($b['studentName'] ?? $user['display_name'], 120),
                ':scls' => sanitizeText($b['studentClass'] ?? $user['grade'], 60),
                ':topic' => sanitizeText($b['topic'] ?? 'การบ้านวิทยาการคำนวณ', 200),
                ':title' => sanitizeText($b['title'] ?? 'ผลงานของฉัน', 160),
                ':purl' => sanitizeSafeUrl($b['projectUrl'] ?? '', 400),
                ':ref' => sanitizeText($b['reflection'] ?? '', 1000),
                ':st' => 'pending',
            ]);
            jsonResponse(['ok' => true, 'id' => $id], 201);
        }

        if ($idOrCode !== '' && $sub === 'grade' && in_array($method, ['POST', 'PUT'], true)) {
            requireTeacher($pdo);
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                "UPDATE homework_submissions SET status = 'graded', grade_score = :sc, teacher_feedback = :fb WHERE id = :id"
            );
            $stmt->execute([
                ':sc' => max(0, min(100, (int)($b['gradeScore'] ?? 10))),
                ':fb' => sanitizeText($b['teacherFeedback'] ?? '', 600),
                ':id' => $idOrCode,
            ]);
            jsonResponse(['ok' => true]);
        }
    }

    // ========================================================================
    // 3. VIRTUAL CLASSROOMS (/api/classrooms/*)
    // ========================================================================
    if ($resource === 'classrooms') {
        $user = requireAuth($pdo);

        if ($idOrCode === '' && $method === 'GET') {
            $rows = $pdo->query("SELECT * FROM virtual_classrooms WHERE status = 'active' ORDER BY updated_at DESC LIMIT 100")->fetchAll();
            jsonResponse(['ok' => true, 'classrooms' => $rows]);
        }

        if ($idOrCode === '' && $method === 'POST') {
            requireTeacher($pdo);
            $b = readJsonBody();
            $code = strtoupper(sanitizeId($b['roomCode'] ?? '', 20));
            if (strlen($code) < 3) {
                jsonResponse(['error' => 'รหัสห้องเรียนต้องมีอย่างน้อย 3 ตัวอักษร'], 400);
            }
            $stmt = $pdo->prepare(
                'INSERT INTO virtual_classrooms (room_code, name, teacher_name, host_uid, grade, school, description, status)
                 VALUES (:rc, :name, :tname, :huid, :grade, :school, :desc, :st)
                 ON DUPLICATE KEY UPDATE name = VALUES(name), grade = VALUES(grade), school = VALUES(school), description = VALUES(description)'
            );
            $stmt->execute([
                ':rc' => $code,
                ':name' => sanitizeText($b['name'] ?? 'ห้องเรียน Coder Kids', 140),
                ':tname' => sanitizeText($b['teacherName'] ?? $user['display_name'], 120),
                ':huid' => $user['uid'],
                ':grade' => sanitizeText($b['grade'] ?? 'ป.4', 80),
                ':school' => sanitizeText($b['school'] ?? $user['school'], 120),
                ':desc' => sanitizeText($b['description'] ?? '', 500),
                ':st' => 'active',
            ]);
            jsonResponse(['ok' => true, 'roomCode' => $code], 201);
        }

        if ($idOrCode !== '' && $sub === '' && $method === 'GET') {
            $stmt = $pdo->prepare('SELECT * FROM virtual_classrooms WHERE room_code = :rc LIMIT 1');
            $stmt->execute([':rc' => strtoupper($idOrCode)]);
            $room = $stmt->fetch();
            if (!$room) {
                jsonResponse(['error' => 'ไม่พบห้องเรียนรหัสนี้'], 404);
            }
            jsonResponse(['ok' => true, 'classroom' => $room]);
        }

        $roomCode = strtoupper($idOrCode);

        // Members
        if ($roomCode !== '' && $sub === 'members') {
            if ($method === 'GET') {
                $stmt = $pdo->prepare('SELECT * FROM virtual_classroom_members WHERE room_code = :rc ORDER BY joined_at ASC');
                $stmt->execute([':rc' => $roomCode]);
                jsonResponse(['ok' => true, 'members' => $stmt->fetchAll()]);
            }
            if ($method === 'POST') {
                $b = readJsonBody();
                $memberId = (isTeacherRole($user) && !empty($b['memberId'])) ? sanitizeId($b['memberId'], 64) : $user['uid'];
                $role = ($memberId === $user['uid'] && isTeacherRole($user)) ? 'teacher' : 'student';
                $stmt = $pdo->prepare(
                    'INSERT INTO virtual_classroom_members (room_code, member_id, display_name, avatar_emoji, grade, role)
                     VALUES (:rc, :mid, :dname, :ava, :gr, :role)
                     ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), avatar_emoji = VALUES(avatar_emoji), grade = VALUES(grade)'
                );
                $stmt->execute([
                    ':rc' => $roomCode,
                    ':mid' => $memberId,
                    ':dname' => sanitizeText($b['displayName'] ?? $user['display_name'], 120),
                    ':ava' => sanitizeText($b['avatarEmoji'] ?? $user['avatar_emoji'], 16),
                    ':gr' => sanitizeText($b['grade'] ?? $user['grade'], 80),
                    ':role' => $role,
                ]);
                $pdo->prepare('UPDATE virtual_classrooms SET students_count = (SELECT COUNT(*) FROM virtual_classroom_members WHERE room_code = :rc1 AND role = \'student\') WHERE room_code = :rc2')
                    ->execute([':rc1' => $roomCode, ':rc2' => $roomCode]);
                jsonResponse(['ok' => true], 201);
            }
            if ($method === 'DELETE' && $subId !== '') {
                if ($subId !== $user['uid'] && !isTeacherRole($user)) {
                    jsonResponse(['error' => 'ไม่มีสิทธิ์ลบสมาชิก'], 403);
                }
                $pdo->prepare('DELETE FROM virtual_classroom_members WHERE room_code = :rc AND member_id = :mid')
                    ->execute([':rc' => $roomCode, ':mid' => $subId]);
                jsonResponse(['ok' => true]);
            }
        }

        // Assignments
        if ($roomCode !== '' && $sub === 'assignments') {
            if ($method === 'GET') {
                $stmt = $pdo->prepare('SELECT * FROM virtual_classroom_assignments WHERE room_code = :rc ORDER BY created_at DESC');
                $stmt->execute([':rc' => $roomCode]);
                jsonResponse(['ok' => true, 'assignments' => $stmt->fetchAll()]);
            }
            if ($method === 'POST') {
                requireTeacher($pdo);
                $b = readJsonBody();
                $aid = generateId('asg');
                $validMod = ['safety', 'thinking', 'codingLab', 'showcase', 'general'];
                $mod = in_array($b['moduleKey'] ?? '', $validMod, true) ? $b['moduleKey'] : 'general';
                $stmt = $pdo->prepare(
                    'INSERT INTO virtual_classroom_assignments (id, room_code, title, module_key, due_date, teacher_note, reward_points, max_score, created_by_uid)
                     VALUES (:id, :rc, :t, :mk, :due, :note, :pts, :ms, :uid)'
                );
                $stmt->execute([
                    ':id' => $aid,
                    ':rc' => $roomCode,
                    ':t' => sanitizeText($b['title'] ?? 'ภารกิจใหม่', 200),
                    ':mk' => $mod,
                    ':due' => sanitizeText($b['dueDate'] ?? '', 80),
                    ':note' => sanitizeText($b['teacherNote'] ?? '', 1000),
                    ':pts' => max(0, (int)($b['rewardPoints'] ?? 30)),
                    ':ms' => max(1, (int)($b['maxScore'] ?? 10)),
                    ':uid' => $user['uid'],
                ]);
                jsonResponse(['ok' => true, 'id' => $aid], 201);
            }
        }

        // Submissions (students can submit & resubmit before graded; teacher grades)
        if ($roomCode !== '' && $sub === 'submissions') {
            if ($method === 'GET') {
                if (isTeacherRole($user)) {
                    $stmt = $pdo->prepare('SELECT * FROM virtual_classroom_submissions WHERE room_code = :rc ORDER BY updated_at DESC');
                    $stmt->execute([':rc' => $roomCode]);
                } else {
                    $stmt = $pdo->prepare('SELECT * FROM virtual_classroom_submissions WHERE room_code = :rc AND student_member_id = :uid ORDER BY updated_at DESC');
                    $stmt->execute([':rc' => $roomCode, ':uid' => $user['uid']]);
                }
                jsonResponse(['ok' => true, 'submissions' => $stmt->fetchAll()]);
            }
            if ($method === 'POST' && $subId === '') {
                $b = readJsonBody();
                $assignId = sanitizeId($b['assignmentId'] ?? '', 64);
                if ($assignId === '') {
                    jsonResponse(['error' => 'กรุณาระบุรหัสงาน'], 400);
                }
                // Check if already graded — lock student resubmission once graded
                $chk = $pdo->prepare('SELECT id, status FROM virtual_classroom_submissions WHERE room_code = :rc AND assignment_id = :aid AND student_member_id = :uid LIMIT 1');
                $chk->execute([':rc' => $roomCode, ':aid' => $assignId, ':uid' => $user['uid']]);
                $prev = $chk->fetch();
                if ($prev && $prev['status'] === 'graded' && !isTeacherRole($user)) {
                    jsonResponse(['error' => 'งานนี้ได้รับการตรวจให้คะแนนแล้ว ไม่สามารถแก้ไขซ้ำได้'], 409);
                }
                $sid = $prev ? $prev['id'] : generateId('sub');
                $stmt = $pdo->prepare(
                    "INSERT INTO virtual_classroom_submissions
                        (id, room_code, assignment_id, student_member_id, student_name, submission_text, submission_url, submission_file_name, status)
                     VALUES (:id, :rc, :aid, :uid, :sname, :txt, :url, :fname, 'submitted')
                     ON DUPLICATE KEY UPDATE
                        submission_text = VALUES(submission_text),
                        submission_url = VALUES(submission_url),
                        submission_file_name = VALUES(submission_file_name)"
                );
                $stmt->execute([
                    ':id' => $sid,
                    ':rc' => $roomCode,
                    ':aid' => $assignId,
                    ':uid' => $user['uid'],
                    ':sname' => sanitizeText($b['studentName'] ?? $user['display_name'], 120),
                    ':txt' => sanitizeText($b['submissionText'] ?? '', 1000),
                    ':url' => sanitizeSafeUrl($b['submissionUrl'] ?? '', 400),
                    ':fname' => sanitizeText($b['submissionFileName'] ?? '', 200),
                ]);
                jsonResponse(['ok' => true, 'id' => $sid], 201);
            }
            if (in_array($method, ['PUT', 'POST'], true) && $subId !== '') {
                requireTeacher($pdo);
                $b = readJsonBody();
                $stmt = $pdo->prepare(
                    "UPDATE virtual_classroom_submissions SET status = 'graded', score = :sc, teacher_feedback = :fb WHERE id = :id AND room_code = :rc"
                );
                $stmt->execute([
                    ':sc' => max(0, (int)($b['score'] ?? 10)),
                    ':fb' => sanitizeText($b['teacherFeedback'] ?? '', 600),
                    ':id' => $subId,
                    ':rc' => $roomCode,
                ]);
                jsonResponse(['ok' => true]);
            }
        }

        // Schedules, Materials, Posts, Attendance
        if ($roomCode !== '' && $sub === 'schedules') {
            if ($method === 'GET') {
                $stmt = $pdo->prepare('SELECT * FROM virtual_classroom_schedules WHERE room_code = :rc ORDER BY period ASC');
                $stmt->execute([':rc' => $roomCode]);
                jsonResponse(['ok' => true, 'schedules' => $stmt->fetchAll()]);
            }
            if ($method === 'POST') {
                requireTeacher($pdo);
                $b = readJsonBody();
                $id = generateId('sch');
                $days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
                $day = in_array($b['dayOfWeek'] ?? '', $days, true) ? $b['dayOfWeek'] : 'monday';
                $stmt = $pdo->prepare(
                    'INSERT INTO virtual_classroom_schedules
                        (id, room_code, day_of_week, day_label, start_time, end_time, period, subject_code, subject_name, topic, unit_title, room_location, teacher_name, online_meet_url, color_theme, created_by_uid)
                     VALUES (:id, :rc, :dow, :dl, :st, :et, :p, :sc, :sn, :tp, :ut, :rl, :tn, :url, :ct, :uid)'
                );
                $stmt->execute([
                    ':id' => $id, ':rc' => $roomCode, ':dow' => $day,
                    ':dl' => sanitizeText($b['dayLabel'] ?? 'วันจันทร์', 40),
                    ':st' => sanitizeText($b['startTime'] ?? '09:00', 20),
                    ':et' => sanitizeText($b['endTime'] ?? '10:00', 20),
                    ':p' => max(1, (int)($b['period'] ?? 1)),
                    ':sc' => sanitizeText($b['subjectCode'] ?? 'ว14101', 40),
                    ':sn' => sanitizeText($b['subjectName'] ?? 'วิทยาการคำนวณ', 120),
                    ':tp' => sanitizeText($b['topic'] ?? '', 200),
                    ':ut' => sanitizeText($b['unitTitle'] ?? '', 140),
                    ':rl' => sanitizeText($b['roomLocation'] ?? '', 120),
                    ':tn' => sanitizeText($b['teacherName'] ?? $user['display_name'], 120),
                    ':url' => sanitizeSafeUrl($b['onlineMeetUrl'] ?? '', 400),
                    ':ct' => sanitizeText($b['colorTheme'] ?? '', 80),
                    ':uid' => $user['uid'],
                ]);
                jsonResponse(['ok' => true, 'id' => $id], 201);
            }
        }

        if ($roomCode !== '' && $sub === 'materials') {
            if ($method === 'GET') {
                $stmt = $pdo->prepare('SELECT * FROM virtual_classroom_materials WHERE room_code = :rc ORDER BY created_at DESC');
                $stmt->execute([':rc' => $roomCode]);
                jsonResponse(['ok' => true, 'materials' => $stmt->fetchAll()]);
            }
            if ($method === 'POST' && $subId === '') {
                requireTeacher($pdo);
                $b = readJsonBody();
                $id = generateId('mat');
                $types = ['pdf', 'slides', 'worksheet', 'code', 'video', 'link'];
                $ft = in_array($b['fileType'] ?? '', $types, true) ? $b['fileType'] : 'pdf';
                $stmt = $pdo->prepare(
                    'INSERT INTO virtual_classroom_materials
                        (id, room_code, title, description, file_type, file_type_label, file_name, file_size, external_url, uploaded_by, unit_topic, tags_json, preview_snippet, created_by_uid)
                     VALUES (:id, :rc, :t, :d, :ft, :ftl, :fn, :fs, :url, :ub, :ut, :tags, :prev, :uid)'
                );
                $stmt->execute([
                    ':id' => $id, ':rc' => $roomCode,
                    ':t' => sanitizeText($b['title'] ?? '', 200),
                    ':d' => sanitizeText($b['description'] ?? '', 800),
                    ':ft' => $ft,
                    ':ftl' => sanitizeText($b['fileTypeLabel'] ?? strtoupper($ft), 80),
                    ':fn' => sanitizeText($b['fileName'] ?? 'document', 160),
                    ':fs' => sanitizeText($b['fileSize'] ?? '', 40),
                    ':url' => sanitizeSafeUrl($b['externalUrl'] ?? '', 400),
                    ':ub' => sanitizeText($b['uploadedBy'] ?? $user['display_name'], 120),
                    ':ut' => sanitizeText($b['unitTopic'] ?? '', 160),
                    ':tags' => json_encode(is_array($b['tags'] ?? null) ? $b['tags'] : [], JSON_UNESCAPED_UNICODE),
                    ':prev' => sanitizeText($b['previewSnippet'] ?? '', 2000),
                    ':uid' => $user['uid'],
                ]);
                jsonResponse(['ok' => true, 'id' => $id], 201);
            }
            if ($method === 'DELETE' && $subId !== '') {
                requireTeacher($pdo);
                $pdo->prepare('DELETE FROM virtual_classroom_materials WHERE id = :id AND room_code = :rc')
                    ->execute([':id' => $subId, ':rc' => $roomCode]);
                jsonResponse(['ok' => true]);
            }
            if ($method === 'POST' && $subId !== '') {
                $pdo->prepare('UPDATE virtual_classroom_materials SET downloads_count = downloads_count + 1 WHERE id = :id AND room_code = :rc')
                    ->execute([':id' => $subId, ':rc' => $roomCode]);
                jsonResponse(['ok' => true]);
            }
        }

        if ($roomCode !== '' && $sub === 'posts') {
            if ($method === 'GET') {
                $stmt = $pdo->prepare('SELECT * FROM virtual_classroom_posts WHERE room_code = :rc ORDER BY created_at DESC LIMIT 100');
                $stmt->execute([':rc' => $roomCode]);
                jsonResponse(['ok' => true, 'posts' => $stmt->fetchAll()]);
            }
            if ($method === 'POST' && $subId === '') {
                $b = readJsonBody();
                $id = generateId('post');
                $stmt = $pdo->prepare(
                    'INSERT INTO virtual_classroom_posts (id, room_code, author_id, author_name, author_role, content, badge)
                     VALUES (:id, :rc, :uid, :aname, :arole, :content, :badge)'
                );
                $stmt->execute([
                    ':id' => $id, ':rc' => $roomCode, ':uid' => $user['uid'],
                    ':aname' => sanitizeText($b['authorName'] ?? $user['display_name'], 120),
                    ':arole' => isTeacherRole($user) ? 'teacher' : 'student',
                    ':content' => sanitizeText($b['content'] ?? '', 1000),
                    ':badge' => sanitizeText($b['badge'] ?? '', 60),
                ]);
                jsonResponse(['ok' => true, 'id' => $id], 201);
            }
            if ($method === 'POST' && $subId !== '') {
                $pdo->prepare('UPDATE virtual_classroom_posts SET likes = likes + 1 WHERE id = :id AND room_code = :rc')
                    ->execute([':id' => $subId, ':rc' => $roomCode]);
                jsonResponse(['ok' => true]);
            }
        }

        if ($roomCode !== '' && $sub === 'attendance') {
            if ($method === 'GET') {
                $stmt = $pdo->prepare('SELECT * FROM virtual_classroom_attendance WHERE room_code = :rc ORDER BY created_at DESC LIMIT 200');
                $stmt->execute([':rc' => $roomCode]);
                jsonResponse(['ok' => true, 'attendance' => $stmt->fetchAll()]);
            }
            if ($method === 'POST') {
                requireTeacher($pdo);
                $b = readJsonBody();
                $id = generateId('att');
                $st = in_array($b['status'] ?? '', ['present', 'late', 'excused'], true) ? $b['status'] : 'present';
                $mt = ($b['method'] ?? 'qr_scan') === 'manual_teacher' ? 'manual_teacher' : 'qr_scan';
                $stmt = $pdo->prepare(
                    'INSERT INTO virtual_classroom_attendance
                        (id, room_code, student_id, student_name, grade, status, method, bonus_points, recorded_by_uid, session_date)
                     VALUES (:id, :rc, :sid, :sname, :gr, :st, :mt, :bp, :uid, :sdate)'
                );
                $stmt->execute([
                    ':id' => $id, ':rc' => $roomCode,
                    ':sid' => sanitizeText($b['studentId'] ?? '', 64),
                    ':sname' => sanitizeText($b['studentName'] ?? '', 120),
                    ':gr' => sanitizeText($b['grade'] ?? 'ป.4/1', 40),
                    ':st' => $st, ':mt' => $mt,
                    ':bp' => max(0, (int)($b['bonusPoints'] ?? 10)),
                    ':uid' => $user['uid'],
                    ':sdate' => sanitizeText($b['sessionDate'] ?? gmdate('Y-m-d'), 20),
                ]);
                jsonResponse(['ok' => true, 'id' => $id], 201);
            }
        }

        if ($roomCode !== '' && $sub === 'poll-votes') {
            if ($method === 'GET') {
                $pollId = sanitizeId($_GET['pollId'] ?? '', 64);
                if ($pollId !== '') {
                    $stmt = $pdo->prepare(
                        'SELECT id, room_code, poll_id, option_id, voter_uid, voter_name
                         FROM virtual_classroom_poll_votes
                         WHERE room_code = :rc AND poll_id = :pid
                         ORDER BY updated_at DESC LIMIT 200'
                    );
                    $stmt->execute([':rc' => $roomCode, ':pid' => $pollId]);
                } else {
                    $stmt = $pdo->prepare(
                        'SELECT id, room_code, poll_id, option_id, voter_uid, voter_name
                         FROM virtual_classroom_poll_votes
                         WHERE room_code = :rc
                         ORDER BY updated_at DESC LIMIT 200'
                    );
                    $stmt->execute([':rc' => $roomCode]);
                }
                $votes = array_map(static fn(array $r) => [
                    'id' => $r['id'],
                    'roomCode' => $r['room_code'],
                    'pollId' => $r['poll_id'],
                    'optionId' => $r['option_id'],
                    'voterUid' => $r['voter_uid'],
                    'voterName' => $r['voter_name'],
                ], $stmt->fetchAll());
                jsonResponse(['ok' => true, 'votes' => $votes]);
            }

            if ($method === 'POST') {
                $b = readJsonBody();
                $pollId = sanitizeId($b['pollId'] ?? '', 64);
                $optionId = sanitizeId($b['optionId'] ?? '', 64);
                if ($pollId === '' || $optionId === '') {
                    jsonResponse(['error' => 'กรุณาระบุ pollId และ optionId ให้ครบถ้วน'], 400);
                }
                $voteId = substr($pollId . '_' . $user['uid'], 0, 128);
                $stmt = $pdo->prepare(
                    'INSERT INTO virtual_classroom_poll_votes (id, room_code, poll_id, option_id, voter_uid, voter_name)
                     VALUES (:id, :rc, :pid, :oid, :uid, :vname)
                     ON DUPLICATE KEY UPDATE
                        option_id = VALUES(option_id),
                        voter_name = VALUES(voter_name)'
                );
                $stmt->execute([
                    ':id' => $voteId,
                    ':rc' => $roomCode,
                    ':pid' => $pollId,
                    ':oid' => $optionId,
                    ':uid' => $user['uid'],
                    ':vname' => sanitizeText($b['voterName'] ?? $user['display_name'], 120),
                ]);
                jsonResponse(['ok' => true, 'id' => $voteId]);
            }
        }
    }

    jsonResponse(['error' => 'ไม่พบเส้นทาง Showcase / Classroom API ที่ร้องขอ'], 404);
}
