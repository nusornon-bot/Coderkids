<?php
declare(strict_types=1);

/**
 * Coder Kids PHP + MySQL Live Battles, Team Battles, Question Bank & Project 2570 Handler
 */

if (!defined('CODERKIDS_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

function handleBattlesProject2570Routes(PDO $pdo, string $method, array $segments): void {
    $resource = $segments[0] ?? '';
    $idOrCode = sanitizeId($segments[1] ?? '', 64);
    $sub = $segments[2] ?? '';
    $subAction = sanitizeId($segments[3] ?? '', 32);

    // ========================================================================
    // 1. LIVE QUIZ BATTLE ROOMS (/api/live-rooms/*)
    // ========================================================================
    if ($resource === 'live-rooms') {
        $user = requireAuth($pdo);
        $roomCode = strtoupper($idOrCode);

        if ($roomCode === '' && $method === 'POST') {
            requireTeacher($pdo);
            $b = readJsonBody();
            $code = strtoupper(sanitizeId($b['roomCode'] ?? '', 12));
            if (strlen($code) < 4) {
                jsonResponse(['error' => 'รหัสห้องประลองต้องมี 4-12 ตัวอักษร'], 400);
            }
            $stages = ['lobby', 'question', 'reveal', 'podium'];
            $plats = ['Scratch', 'Micro:bit', 'mixed'];
            $diffs = ['all', 'easy', 'medium', 'hard'];
            $stmt = $pdo->prepare(
                'INSERT INTO live_quiz_rooms
                    (room_code, host_uid, host_name, title, stage, current_question_index, status, platform_set, difficulty, question_count, question_ids_json)
                 VALUES (:rc, :huid, :hname, :title, :st, :qidx, :status, :plat, :diff, :qcnt, :qids)
                 ON DUPLICATE KEY UPDATE
                    title = VALUES(title), stage = VALUES(stage),
                    current_question_index = VALUES(current_question_index),
                    status = VALUES(status), platform_set = VALUES(platform_set),
                    difficulty = VALUES(difficulty), question_count = VALUES(question_count),
                    question_ids_json = VALUES(question_ids_json)'
            );
            $stmt->execute([
                ':rc' => $code,
                ':huid' => $user['uid'],
                ':hname' => sanitizeText($b['hostName'] ?? $user['display_name'], 120),
                ':title' => sanitizeText($b['title'] ?? 'Live Coding Battle', 140),
                ':st' => in_array($b['stage'] ?? '', $stages, true) ? $b['stage'] : 'lobby',
                ':qidx' => max(0, (int)($b['currentQuestionIndex'] ?? 0)),
                ':status' => ($b['status'] ?? 'active') === 'closed' ? 'closed' : 'active',
                ':plat' => in_array($b['platformSet'] ?? '', $plats, true) ? $b['platformSet'] : 'mixed',
                ':diff' => in_array($b['difficulty'] ?? '', $diffs, true) ? $b['difficulty'] : 'all',
                ':qcnt' => max(1, (int)($b['questionCount'] ?? 5)),
                ':qids' => json_encode(is_array($b['questionIds'] ?? null) ? $b['questionIds'] : [], JSON_UNESCAPED_UNICODE),
            ]);
            jsonResponse(['ok' => true, 'roomCode' => $code], 201);
        }

        if ($roomCode !== '' && $sub === '' && $method === 'GET') {
            $stmt = $pdo->prepare('SELECT * FROM live_quiz_rooms WHERE room_code = :rc LIMIT 1');
            $stmt->execute([':rc' => $roomCode]);
            $room = $stmt->fetch();
            if (!$room) {
                jsonResponse(['error' => 'ไม่พบห้องประลองรหัสนี้'], 404);
            }
            $room['questionIds'] = decodeJsonColumn($room['question_ids_json'], []);
            $room['finalTopWinners'] = decodeJsonColumn($room['final_top_winners_json'], []);
            jsonResponse(['ok' => true, 'room' => $room]);
        }

        if ($roomCode !== '' && $sub === 'participants') {
            if ($subAction === 'me' && $method === 'GET') {
                $stmt = $pdo->prepare(
                    'SELECT score, last_answer_index, has_answered_first_question
                     FROM live_quiz_participants WHERE room_code = :rc AND user_id = :uid LIMIT 1'
                );
                $stmt->execute([':rc' => $roomCode, ':uid' => $user['uid']]);
                $row = $stmt->fetch();
                $joined = $row && (
                    !empty($row['has_answered_first_question']) ||
                    (int)$row['score'] > 0 ||
                    (int)$row['last_answer_index'] >= 0
                );
                jsonResponse(['ok' => true, 'joined' => (bool)$joined]);
            }
            if ($subAction === 'me' && $method === 'DELETE') {
                $stmt = $pdo->prepare(
                    'DELETE FROM live_quiz_participants
                     WHERE room_code = :rc AND user_id = :uid
                       AND has_answered_first_question = 0 AND score = 0 AND last_answer_index < 0'
                );
                $stmt->execute([':rc' => $roomCode, ':uid' => $user['uid']]);
                jsonResponse(['ok' => true, 'removed' => $stmt->rowCount() > 0]);
            }
            if ($method === 'GET') {
                $stmt = $pdo->prepare('SELECT * FROM live_quiz_participants WHERE room_code = :rc ORDER BY score DESC, updated_at ASC');
                $stmt->execute([':rc' => $roomCode]);
                jsonResponse(['ok' => true, 'participants' => $stmt->fetchAll()]);
            }
            if ($method === 'POST') {
                $b = readJsonBody();
                $stmt = $pdo->prepare(
                    'INSERT INTO live_quiz_participants (room_code, user_id, display_name, avatar, score, streak, last_answer_index, has_answered_first_question)
                     VALUES (:rc, :uid, :dn, :ava, :sc, :str, :lai, :haf)
                     ON DUPLICATE KEY UPDATE
                        display_name = VALUES(display_name), avatar = VALUES(avatar),
                        score = VALUES(score), streak = VALUES(streak),
                        last_answer_index = VALUES(last_answer_index),
                        has_answered_first_question = GREATEST(has_answered_first_question, VALUES(has_answered_first_question))'
                );
                $stmt->execute([
                    ':rc' => $roomCode,
                    ':uid' => $user['uid'],
                    ':dn' => sanitizeText($b['displayName'] ?? $user['display_name'], 120),
                    ':ava' => sanitizeText($b['avatar'] ?? $user['avatar_emoji'], 16),
                    ':sc' => max(0, (int)($b['score'] ?? 0)),
                    ':str' => max(0, (int)($b['streak'] ?? 0)),
                    ':lai' => (int)($b['lastAnswerIndex'] ?? -1),
                    ':haf' => !empty($b['hasAnsweredFirstQuestion']) ? 1 : 0,
                ]);
                jsonResponse(['ok' => true]);
            }
            if ($method === 'DELETE') {
                if (isTeacherRole($user)) {
                    $pdo->prepare('DELETE FROM live_quiz_participants WHERE room_code = :rc')->execute([':rc' => $roomCode]);
                } else {
                    $pdo->prepare('DELETE FROM live_quiz_participants WHERE room_code = :rc AND user_id = :uid AND has_answered_first_question = 0')
                        ->execute([':rc' => $roomCode, ':uid' => $user['uid']]);
                }
                jsonResponse(['ok' => true]);
            }
        }

        if ($roomCode !== '' && $sub === 'reset-scores' && $method === 'POST') {
            requireTeacher($pdo);
            $stmt = $pdo->prepare(
                'UPDATE live_quiz_participants
                 SET score = 0, streak = 0, last_answer_index = -1, has_answered_first_question = 0
                 WHERE room_code = :rc'
            );
            $stmt->execute([':rc' => $roomCode]);
            jsonResponse(['ok' => true, 'resetCount' => $stmt->rowCount()]);
        }

        if ($roomCode !== '' && $sub === 'close' && $method === 'POST') {
            requireTeacher($pdo);
            $b = readJsonBody();
            $stmt = $pdo->prepare(
                "UPDATE live_quiz_rooms SET status = 'closed', stage = 'podium', total_participants = :tp, final_top_winners_json = :fw WHERE room_code = :rc"
            );
            $stmt->execute([
                ':tp' => max(0, (int)($b['totalParticipants'] ?? 0)),
                ':fw' => json_encode(is_array($b['finalTopWinners'] ?? null) ? array_slice($b['finalTopWinners'], 0, 3) : [], JSON_UNESCAPED_UNICODE),
                ':rc' => $roomCode,
            ]);
            $pdo->prepare('DELETE FROM live_quiz_participants WHERE room_code = :rc')->execute([':rc' => $roomCode]);
            jsonResponse(['ok' => true]);
        }
    }

    // ========================================================================
    // 2. BATTLE QUESTION BANK (/api/battle-questions/*)
    // ========================================================================
    if ($resource === 'battle-questions') {
        $user = requireAuth($pdo);

        if ($idOrCode === '' && $method === 'GET') {
            $rows = $pdo->query("SELECT * FROM battle_questions WHERE status = 'active' ORDER BY created_at DESC LIMIT 300")->fetchAll();
            $mapped = array_map(static fn(array $r) => [
                'id' => $r['id'],
                'platform' => $r['platform'],
                'difficulty' => $r['difficulty'],
                'title' => $r['title'],
                'codeSnippet' => $r['code_snippet'],
                'options' => decodeJsonColumn($r['options_json'], []),
                'correctIndex' => (int)$r['correct_index'],
                'explanation' => $r['explanation'],
                'createdByUid' => $r['created_by_uid'],
                'createdByName' => $r['created_by_name'],
            ], $rows);
            jsonResponse(['ok' => true, 'questions' => $mapped]);
        }

        if ($idOrCode === '' && $method === 'POST') {
            requireTeacher($pdo);
            $b = readJsonBody();
            $id = sanitizeId($b['id'] ?? '', 64) ?: generateId('bq');
            $plat = ($b['platform'] ?? 'Scratch') === 'Micro:bit' ? 'Micro:bit' : 'Scratch';
            $diff = in_array($b['difficulty'] ?? '', ['easy', 'medium', 'hard'], true) ? $b['difficulty'] : 'easy';
            $stmt = $pdo->prepare(
                'INSERT INTO battle_questions (id, platform, difficulty, title, code_snippet, options_json, correct_index, explanation, created_by_uid, created_by_name)
                 VALUES (:id, :pl, :df, :t, :cs, :opt, :ci, :exp, :uid, :uname)
                 ON DUPLICATE KEY UPDATE platform = VALUES(platform), difficulty = VALUES(difficulty), title = VALUES(title), code_snippet = VALUES(code_snippet), options_json = VALUES(options_json), correct_index = VALUES(correct_index), explanation = VALUES(explanation)'
            );
            $stmt->execute([
                ':id' => $id, ':pl' => $plat, ':df' => $diff,
                ':t' => sanitizeText($b['title'] ?? '', 200),
                ':cs' => sanitizeText($b['codeSnippet'] ?? '', 1500),
                ':opt' => json_encode(is_array($b['options'] ?? null) ? array_slice($b['options'], 0, 6) : [], JSON_UNESCAPED_UNICODE),
                ':ci' => max(0, (int)($b['correctIndex'] ?? 0)),
                ':exp' => sanitizeText($b['explanation'] ?? '', 600),
                ':uid' => $user['uid'],
                ':uname' => $user['display_name'],
            ]);
            jsonResponse(['ok' => true, 'id' => $id], 201);
        }

        if ($idOrCode !== '' && $method === 'GET') {
            $stmt = $pdo->prepare("SELECT * FROM battle_questions WHERE id = :id AND status = 'active' LIMIT 1");
            $stmt->execute([':id' => $idOrCode]);
            $r = $stmt->fetch();
            if (!$r) {
                jsonResponse(['error' => 'ไม่พบข้อคำถามที่ต้องการ'], 404);
            }
            jsonResponse([
                'ok' => true,
                'question' => [
                    'id' => $r['id'],
                    'platform' => $r['platform'],
                    'difficulty' => $r['difficulty'],
                    'title' => $r['title'],
                    'codeSnippet' => $r['code_snippet'],
                    'options' => decodeJsonColumn($r['options_json'], []),
                    'correctIndex' => (int)$r['correct_index'],
                    'explanation' => $r['explanation'],
                    'createdByUid' => $r['created_by_uid'],
                    'createdByName' => $r['created_by_name'],
                ],
            ]);
        }

        if ($idOrCode !== '' && $method === 'DELETE') {
            requireTeacher($pdo);
            $pdo->prepare('DELETE FROM battle_questions WHERE id = :id')->execute([':id' => $idOrCode]);
            jsonResponse(['ok' => true]);
        }
    }

    // ========================================================================
    // 3. TEAM BATTLE ROOMS (/api/team-battles/*)
    // ========================================================================
    if ($resource === 'team-battles') {
        $user = requireAuth($pdo);
        $roomCode = strtoupper($idOrCode);

        if ($roomCode === '' && $method === 'POST') {
            requireTeacher($pdo);
            $b = readJsonBody();
            $code = strtoupper(sanitizeId($b['roomCode'] ?? '', 12));
            if (strlen($code) < 4) {
                jsonResponse(['error' => 'รหัสห้องแข่งขันทีมต้องมี 4-12 ตัวอักษร'], 400);
            }
            $stages = ['lobby', 'question', 'podium'];
            $phases = ['answering', 'buzzer', 'locked', 'revealed'];
            $stmt = $pdo->prepare(
                'INSERT INTO team_battle_rooms
                    (room_code, host_uid, host_name, title, stage, current_question_index, current_phase, team_scores_json, active_buzz_team_id, active_buzz_student_name, status)
                 VALUES (:rc, :huid, :hname, :t, :st, :qi, :ph, :ts, :abt, :abs, :status)
                 ON DUPLICATE KEY UPDATE
                    stage = VALUES(stage), current_question_index = VALUES(current_question_index),
                    current_phase = VALUES(current_phase), team_scores_json = VALUES(team_scores_json),
                    active_buzz_team_id = VALUES(active_buzz_team_id),
                    active_buzz_student_name = VALUES(active_buzz_student_name), status = VALUES(status)'
            );
            $stmt->execute([
                ':rc' => $code, ':huid' => $user['uid'],
                ':hname' => sanitizeText($b['hostName'] ?? $user['display_name'], 120),
                ':t' => sanitizeText($b['title'] ?? 'Team Battle Arena', 140),
                ':st' => in_array($b['stage'] ?? '', $stages, true) ? $b['stage'] : 'lobby',
                ':qi' => max(0, (int)($b['currentQuestionIndex'] ?? 0)),
                ':ph' => in_array($b['currentPhase'] ?? '', $phases, true) ? $b['currentPhase'] : 'answering',
                ':ts' => json_encode(is_array($b['teamScores'] ?? null) ? $b['teamScores'] : ['red' => 0, 'blue' => 0, 'green' => 0, 'yellow' => 0]),
                ':abt' => sanitizeId($b['activeBuzzTeamId'] ?? '', 20),
                ':abs' => sanitizeText($b['activeBuzzStudentName'] ?? '', 120),
                ':status' => ($b['status'] ?? 'active') === 'closed' ? 'closed' : 'active',
            ]);
            jsonResponse(['ok' => true, 'roomCode' => $code], 201);
        }

        if ($roomCode !== '' && $sub === '' && $method === 'GET') {
            $stmt = $pdo->prepare('SELECT * FROM team_battle_rooms WHERE room_code = :rc LIMIT 1');
            $stmt->execute([':rc' => $roomCode]);
            $room = $stmt->fetch();
            if (!$room) {
                jsonResponse(['error' => 'ไม่พบห้องแข่งขันทีม'], 404);
            }
            $room['teamScores'] = decodeJsonColumn($room['team_scores_json'], ['red' => 0, 'blue' => 0, 'green' => 0, 'yellow' => 0]);
            jsonResponse(['ok' => true, 'room' => $room]);
        }

        if ($roomCode !== '' && $sub === 'participants') {
            if ($subAction === 'me' && $method === 'DELETE') {
                $stmt = $pdo->prepare(
                    'DELETE FROM team_battle_participants
                     WHERE room_code = :rc AND user_id = :uid
                       AND has_answered_first_question = 0 AND buzz_count = 0'
                );
                $stmt->execute([':rc' => $roomCode, ':uid' => $user['uid']]);
                jsonResponse(['ok' => true, 'removed' => $stmt->rowCount() > 0]);
            }
            if ($method === 'GET') {
                $stmt = $pdo->prepare('SELECT * FROM team_battle_participants WHERE room_code = :rc ORDER BY created_at ASC');
                $stmt->execute([':rc' => $roomCode]);
                jsonResponse(['ok' => true, 'participants' => $stmt->fetchAll()]);
            }
            if ($method === 'POST') {
                $b = readJsonBody();
                $teams = ['red', 'blue', 'green', 'yellow'];
                $team = in_array($b['teamId'] ?? '', $teams, true) ? $b['teamId'] : 'red';
                $stmt = $pdo->prepare(
                    'INSERT INTO team_battle_participants (room_code, user_id, display_name, team_id, buzz_count, has_answered_first_question)
                     VALUES (:rc, :uid, :dn, :tid, :bc, :haf)
                     ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), team_id = VALUES(team_id), buzz_count = VALUES(buzz_count), has_answered_first_question = GREATEST(has_answered_first_question, VALUES(has_answered_first_question))'
                );
                $stmt->execute([
                    ':rc' => $roomCode, ':uid' => $user['uid'],
                    ':dn' => sanitizeText($b['displayName'] ?? $user['display_name'], 120),
                    ':tid' => $team, ':bc' => max(0, (int)($b['buzzCount'] ?? 0)),
                    ':haf' => !empty($b['hasAnsweredFirstQuestion']) ? 1 : 0,
                ]);
                jsonResponse(['ok' => true]);
            }
        }

        if ($roomCode !== '' && $sub === 'buzzes') {
            if ($method === 'GET') {
                $stmt = $pdo->prepare('SELECT * FROM team_battle_buzzes WHERE room_code = :rc ORDER BY buzz_order_ms ASC LIMIT 50');
                $stmt->execute([':rc' => $roomCode]);
                jsonResponse(['ok' => true, 'buzzes' => $stmt->fetchAll()]);
            }
            if ($method === 'POST') {
                $b = readJsonBody();
                $teams = ['red', 'blue', 'green', 'yellow'];
                $team = in_array($b['teamId'] ?? '', $teams, true) ? $b['teamId'] : 'red';
                $id = generateId('bz');
                $stmt = $pdo->prepare(
                    'INSERT INTO team_battle_buzzes (id, room_code, participant_id, display_name, team_id, question_index, buzz_order_ms)
                     VALUES (:id, :rc, :pid, :dn, :tid, :qi, :ms)'
                );
                $stmt->execute([
                    ':id' => $id, ':rc' => $roomCode, ':pid' => $user['uid'],
                    ':dn' => sanitizeText($b['displayName'] ?? $user['display_name'], 120),
                    ':tid' => $team, ':qi' => max(0, (int)($b['questionIndex'] ?? 0)),
                    ':ms' => (int)round(microtime(true) * 1000),
                ]);
                jsonResponse(['ok' => true, 'id' => $id], 201);
            }
            if ($method === 'DELETE') {
                requireTeacher($pdo);
                $pdo->prepare('DELETE FROM team_battle_buzzes WHERE room_code = :rc')->execute([':rc' => $roomCode]);
                jsonResponse(['ok' => true]);
            }
        }
    }

    // ========================================================================
    // 4. CODER KIDS PROJECT 2570 (/api/project2570/*)
    // ========================================================================
    if ($resource === 'project2570') {
        $user = requireAuth($pdo);
        $entity = $segments[1] ?? '';
        $entityId = sanitizeId($segments[2] ?? '', 64);

        // Teacher-managed records (practice_session, behavior_eval, contest_rubric, etc.)
        if ($entity === 'records') {
            if ($method === 'GET') {
                $rows = $pdo->query("SELECT * FROM project2570_records WHERE status = 'active' ORDER BY created_at DESC LIMIT 300")->fetchAll();
                jsonResponse(['ok' => true, 'records' => $rows]);
            }
            if ($method === 'POST') {
                requireTeacher($pdo);
                $b = readJsonBody();
                $id = sanitizeId($b['id'] ?? '', 64) ?: generateId('p2570');
                $types = ['practice_session', 'behavior_eval', 'contest_rubric', 'coding_artifact_eval', 'resource_skill_eval'];
                $rt = in_array($b['recordType'] ?? '', $types, true) ? $b['recordType'] : 'practice_session';
                $stmt = $pdo->prepare(
                    'INSERT INTO project2570_records (id, record_type, activity_no, title, payload_json, status, teacher_uid)
                     VALUES (:id, :rt, :ano, :t, :pj, :st, :tuid)
                     ON DUPLICATE KEY UPDATE title = VALUES(title), payload_json = VALUES(payload_json), status = VALUES(status)'
                );
                $stmt->execute([
                    ':id' => $id, ':rt' => $rt,
                    ':ano' => max(1, min(4, (int)($b['activityNo'] ?? 1))),
                    ':t' => sanitizeText($b['title'] ?? '', 200),
                    ':pj' => is_string($b['payloadJson'] ?? null) ? substr($b['payloadJson'], 0, 8000) : json_encode($b['payloadJson'] ?? [], JSON_UNESCAPED_UNICODE),
                    ':st' => ($b['status'] ?? 'active') === 'archived' ? 'archived' : 'active',
                    ':tuid' => $user['uid'],
                ]);
                jsonResponse(['ok' => true, 'id' => $id], 201);
            }
            if ($method === 'DELETE' && $entityId !== '') {
                requireTeacher($pdo);
                $pdo->prepare('DELETE FROM project2570_records WHERE id = :id')->execute([':id' => $entityId]);
                jsonResponse(['ok' => true]);
            }
        }

        // Satisfaction Surveys
        if ($entity === 'surveys') {
            if ($method === 'GET') {
                if (isTeacherRole($user)) {
                    $rows = $pdo->query('SELECT * FROM project2570_surveys ORDER BY created_at DESC LIMIT 300')->fetchAll();
                } else {
                    $stmt = $pdo->prepare('SELECT * FROM project2570_surveys WHERE owner_id = :uid ORDER BY created_at DESC');
                    $stmt->execute([':uid' => $user['uid']]);
                    $rows = $stmt->fetchAll();
                }
                jsonResponse(['ok' => true, 'surveys' => $rows]);
            }
            if ($method === 'POST') {
                $b = readJsonBody();
                $id = sanitizeId($b['id'] ?? '', 64) ?: generateId('surv');
                $clamp5 = static fn($v) => max(1, min(5, (int)($v ?? 5)));
                $stmt = $pdo->prepare(
                    'INSERT INTO project2570_surveys
                        (id, owner_id, respondent_name, grade_room, q1_content, q2_coding_fun, q3_safety_aware,
                         q4_tools_media, q5_overall, q6_search_present, q7_digital_resources, q8_self_learning, favorite_activity, suggestion)
                     VALUES (:id, :uid, :rn, :gr, :q1, :q2, :q3, :q4, :q5, :q6, :q7, :q8, :fav, :sug)
                     ON DUPLICATE KEY UPDATE
                        q1_content = VALUES(q1_content), q2_coding_fun = VALUES(q2_coding_fun),
                        q3_safety_aware = VALUES(q3_safety_aware), q4_tools_media = VALUES(q4_tools_media),
                        q5_overall = VALUES(q5_overall), q6_search_present = VALUES(q6_search_present),
                        q7_digital_resources = VALUES(q7_digital_resources), q8_self_learning = VALUES(q8_self_learning),
                        favorite_activity = VALUES(favorite_activity), suggestion = VALUES(suggestion)'
                );
                $stmt->execute([
                    ':id' => $id, ':uid' => $user['uid'],
                    ':rn' => sanitizeText($b['respondentName'] ?? $user['display_name'], 120),
                    ':gr' => sanitizeText($b['gradeRoom'] ?? $user['grade'], 40),
                    ':q1' => $clamp5($b['q1Content'] ?? 5), ':q2' => $clamp5($b['q2CodingFun'] ?? 5),
                    ':q3' => $clamp5($b['q3SafetyAware'] ?? 5), ':q4' => $clamp5($b['q4ToolsMedia'] ?? 5),
                    ':q5' => $clamp5($b['q5Overall'] ?? 5), ':q6' => $clamp5($b['q6SearchPresent'] ?? 5),
                    ':q7' => $clamp5($b['q7DigitalResources'] ?? 5), ':q8' => $clamp5($b['q8SelfLearning'] ?? 5),
                    ':fav' => max(1, min(4, (int)($b['favoriteActivity'] ?? 1))),
                    ':sug' => sanitizeText($b['suggestion'] ?? '', 400),
                ]);
                jsonResponse(['ok' => true, 'id' => $id], 201);
            }
            if ($method === 'DELETE' && $entityId !== '') {
                $chk = $pdo->prepare('SELECT owner_id FROM project2570_surveys WHERE id = :id LIMIT 1');
                $chk->execute([':id' => $entityId]);
                $r = $chk->fetch();
                if ($r && ($r['owner_id'] === $user['uid'] || isTeacherRole($user))) {
                    $pdo->prepare('DELETE FROM project2570_surveys WHERE id = :id')->execute([':id' => $entityId]);
                    jsonResponse(['ok' => true]);
                }
                jsonResponse(['error' => 'ไม่มีสิทธิ์ลบแบบสอบถามนี้'], 403);
            }
        }

        // Student Behavior Self-Evaluations
        if ($entity === 'behavior-evals') {
            if ($method === 'GET') {
                if (isTeacherRole($user)) {
                    $rows = $pdo->query('SELECT * FROM project2570_behavior_evals ORDER BY created_at DESC LIMIT 300')->fetchAll();
                } else {
                    $stmt = $pdo->prepare('SELECT * FROM project2570_behavior_evals WHERE owner_id = :uid ORDER BY created_at DESC');
                    $stmt->execute([':uid' => $user['uid']]);
                    $rows = $stmt->fetchAll();
                }
                jsonResponse(['ok' => true, 'evals' => $rows]);
            }
            if ($method === 'POST') {
                $b = readJsonBody();
                $id = sanitizeId($b['id'] ?? '', 64) ?: generateId('beh');
                $clamp4 = static fn($v) => max(1, min(4, (int)($v ?? 4)));
                $stmt = $pdo->prepare(
                    "INSERT INTO project2570_behavior_evals
                        (id, owner_id, evaluator_role, student_name, grade_room, activity_no, date_text,
                         safe_usage, ethics_copyright, media_literacy, digital_empathy, discussion_participation, discussion_reasoning, notes)
                     VALUES (:id, :uid, 'student', :sn, :gr, :ano, :dt, :su, :ec, :ml, :de, :dp, :dr, :notes)
                     ON DUPLICATE KEY UPDATE
                        safe_usage = VALUES(safe_usage), ethics_copyright = VALUES(ethics_copyright),
                        media_literacy = VALUES(media_literacy), digital_empathy = VALUES(digital_empathy),
                        discussion_participation = VALUES(discussion_participation),
                        discussion_reasoning = VALUES(discussion_reasoning), notes = VALUES(notes)"
                );
                $stmt->execute([
                    ':id' => $id, ':uid' => $user['uid'],
                    ':sn' => sanitizeText($b['studentName'] ?? $user['display_name'], 120),
                    ':gr' => sanitizeText($b['gradeRoom'] ?? $user['grade'], 40),
                    ':ano' => max(1, min(4, (int)($b['activityNo'] ?? 1))),
                    ':dt' => sanitizeText($b['dateText'] ?? gmdate('Y-m-d'), 40),
                    ':su' => $clamp4($b['safeUsage'] ?? 4), ':ec' => $clamp4($b['ethicsCopyright'] ?? 4),
                    ':ml' => $clamp4($b['mediaLiteracy'] ?? 4), ':de' => $clamp4($b['digitalEmpathy'] ?? 4),
                    ':dp' => $clamp4($b['discussionParticipation'] ?? 4), ':dr' => $clamp4($b['discussionReasoning'] ?? 4),
                    ':notes' => sanitizeText($b['notes'] ?? '', 400),
                ]);
                jsonResponse(['ok' => true, 'id' => $id], 201);
            }
            if ($method === 'DELETE' && $entityId !== '') {
                $chk = $pdo->prepare('SELECT owner_id FROM project2570_behavior_evals WHERE id = :id LIMIT 1');
                $chk->execute([':id' => $entityId]);
                $r = $chk->fetch();
                if ($r && ($r['owner_id'] === $user['uid'] || isTeacherRole($user))) {
                    $pdo->prepare('DELETE FROM project2570_behavior_evals WHERE id = :id')->execute([':id' => $entityId]);
                    jsonResponse(['ok' => true]);
                }
                jsonResponse(['error' => 'ไม่มีสิทธิ์ลบรายการประเมินนี้'], 403);
            }
        }

        // Digital Resource Access Logs
        if ($entity === 'resource-logs') {
            if ($method === 'GET') {
                if (isTeacherRole($user)) {
                    $rows = $pdo->query('SELECT * FROM project2570_resource_logs ORDER BY updated_at DESC LIMIT 300')->fetchAll();
                } else {
                    $stmt = $pdo->prepare('SELECT * FROM project2570_resource_logs WHERE owner_id = :uid');
                    $stmt->execute([':uid' => $user['uid']]);
                    $rows = $stmt->fetchAll();
                }
                foreach ($rows as &$r) {
                    $r['visitedResources'] = decodeJsonColumn($r['visited_resources_json'], []);
                }
                jsonResponse(['ok' => true, 'logs' => $rows]);
            }
            if ($method === 'POST') {
                $b = readJsonBody();
                $visited = is_array($b['visitedResources'] ?? null) ? array_slice($b['visitedResources'], 0, 50) : [];
                $stmt = $pdo->prepare(
                    'INSERT INTO project2570_resource_logs
                        (owner_id, student_name, grade_room, total_visits, unique_resources_count, visited_resources_json,
                         last_resource_title, last_access_date_text, self_skill_access, self_skill_search, self_skill_apply, self_skill_self_learn)
                     VALUES (:uid, :sn, :gr, :tv, :urc, :vr, :lrt, :lad, :s1, :s2, :s3, :s4)
                     ON DUPLICATE KEY UPDATE
                        student_name = VALUES(student_name), grade_room = VALUES(grade_room),
                        total_visits = VALUES(total_visits), unique_resources_count = VALUES(unique_resources_count),
                        visited_resources_json = VALUES(visited_resources_json),
                        last_resource_title = VALUES(last_resource_title),
                        last_access_date_text = VALUES(last_access_date_text),
                        self_skill_access = VALUES(self_skill_access), self_skill_search = VALUES(self_skill_search),
                        self_skill_apply = VALUES(self_skill_apply), self_skill_self_learn = VALUES(self_skill_self_learn)'
                );
                $stmt->execute([
                    ':uid' => $user['uid'],
                    ':sn' => sanitizeText($b['studentName'] ?? $user['display_name'], 120),
                    ':gr' => sanitizeText($b['gradeRoom'] ?? $user['grade'], 40),
                    ':tv' => max(0, (int)($b['totalVisits'] ?? 0)),
                    ':urc' => max(0, (int)($b['uniqueResourcesCount'] ?? count($visited))),
                    ':vr' => json_encode($visited, JSON_UNESCAPED_UNICODE),
                    ':lrt' => sanitizeText($b['lastResourceTitle'] ?? '', 140),
                    ':lad' => sanitizeText($b['lastAccessDateText'] ?? gmdate('Y-m-d'), 40),
                    ':s1' => isset($b['selfSkillAccess']) ? max(1, min(4, (int)$b['selfSkillAccess'])) : null,
                    ':s2' => isset($b['selfSkillSearch']) ? max(1, min(4, (int)$b['selfSkillSearch'])) : null,
                    ':s3' => isset($b['selfSkillApply']) ? max(1, min(4, (int)$b['selfSkillApply'])) : null,
                    ':s4' => isset($b['selfSkillSelfLearn']) ? max(1, min(4, (int)$b['selfSkillSelfLearn'])) : null,
                ]);
                jsonResponse(['ok' => true]);
            }
        }
    }

    jsonResponse(['error' => 'ไม่พบเส้นทาง Battles / Project 2570 API ที่ร้องขอ'], 404);
}
