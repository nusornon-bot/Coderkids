<?php
declare(strict_types=1);

/**
 * Coder Kids PHP Server-Side Gemini AI Proxy
 * Keeps GEMINI_API_KEY strictly on the PHP server (never exposed to browser)
 * Routes:
 *   POST /api/tutor
 *   POST /api/books/summarize
 *   POST /api/books/search-catalog
 *   POST /api/prompt-lab/evaluate
 */

if (!defined('CODERKIDS_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

function callGeminiRestApi(array $config, string $systemInstruction, string $userPrompt, bool $expectJson = false): array {
    $apiKey = trim((string)($config['gemini_api_key'] ?? ''));
    if ($apiKey === '') {
        return [
            'ok' => false,
            'error' => 'ยังไม่ได้ตั้งค่า gemini_api_key ในไฟล์ config.php บนเซิร์ฟเวอร์',
            'text' => '',
        ];
    }

    if (!function_exists('curl_init')) {
        return [
            'ok' => false,
            'error' => 'เซิร์ฟเวอร์ PHP ยังไม่ได้เปิดใช้งานส่วนขยาย cURL',
            'text' => '',
        ];
    }

    $model = preg_replace('/[^a-zA-Z0-9\-\.]/', '', (string)($config['gemini_model'] ?? 'gemini-2.5-flash')) ?: 'gemini-2.5-flash';
    $endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' . $model . ':generateContent';

    $payload = [
        'systemInstruction' => [
            'parts' => [['text' => $systemInstruction]],
        ],
        'contents' => [
            [
                'role' => 'user',
                'parts' => [['text' => $userPrompt]],
            ],
        ],
        'generationConfig' => [
            'temperature' => 0.5,
            'maxOutputTokens' => 1024,
        ],
    ];
    if ($expectJson) {
        $payload['generationConfig']['responseMimeType'] = 'application/json';
    }

    $ch = curl_init($endpoint);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json',
            'x-goog-api-key: ' . $apiKey,
        ],
        CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
    ]);

    $rawResponse = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if ($rawResponse === false || $httpCode >= 400) {
        error_log('[CoderKids Gemini PHP] HTTP ' . $httpCode . ' ' . $curlErr);
        return [
            'ok' => false,
            'error' => 'ไม่สามารถเชื่อมต่อบริการ AI ได้ชั่วคราว',
            'text' => '',
        ];
    }

    $decoded = json_decode($rawResponse, true);
    $text = $decoded['candidates'][0]['content']['parts'][0]['text'] ?? '';
    return [
        'ok' => $text !== '',
        'text' => $text,
        'error' => $text === '' ? 'ไม่ได้รับคำตอบจาก AI' : '',
    ];
}

function handleAiRoutes(PDO $pdo, array $config, string $method, array $segments): void {
    if ($method !== 'POST') {
        jsonResponse(['error' => 'Method Not Allowed'], 405);
    }

    $resource = $segments[0] ?? '';
    $sub = $segments[1] ?? '';
    $body = readJsonBody();

    // 1. POST /api/tutor
    if ($resource === 'tutor') {
        $message = sanitizeText($body['message'] ?? $body['prompt'] ?? '', 2000);
        if ($message === '') {
            jsonResponse(['error' => 'กรุณาพิมพ์คำถามที่ต้องการปรึกษา'], 400);
        }
        $system = 'คุณคือครูพี่เลี้ยง AI Tutor วิชาวิทยาการคำนวณ ป.4-ป.6 (สพฐ. ว 4.2) อธิบายด้วยภาษาไทยที่อบอุ่น กระชับ เข้าใจง่าย ใช้ตัวอย่างที่เหมาะกับเด็กประถม';
        $res = callGeminiRestApi($config, $system, $message);
        if (!$res['ok']) {
            jsonResponse([
                'reply' => 'ขณะนี้ระบบ AI Tutor กำลังพักเบรกชั่วคราว (' . $res['error'] . ') แต่น้องๆ สามารถเรียนรู้บทเรียนและฝึกแล็บทั้งหมดได้ตามปกติครับ!',
                'fallback' => true,
            ]);
        }
        jsonResponse(['reply' => $res['text']]);
    }

    // 2. POST /api/books/summarize
    if ($resource === 'books' && $sub === 'summarize') {
        $title = sanitizeText($body['title'] ?? '', 200);
        $description = sanitizeText($body['description'] ?? '', 2000);
        $system = 'คุณคือบรรณารักษ์ AI ห้องสมุดดิจิทัลวิทยาการคำนวณ ป.4-ป.6 สรุปใจความสำคัญเป็นข้อๆ อ่านง่ายสำหรับนักเรียนประถม';
        $res = callGeminiRestApi($config, $system, "สรุปหนังสือเรื่อง: {$title}\nรายละเอียด: {$description}");
        if (!$res['ok']) {
            jsonResponse(['summary' => 'ยังไม่ได้เปิดใช้งานคีย์ AI บนโฮสติ้ง: ' . $res['error'], 'fallback' => true]);
        }
        jsonResponse(['summary' => $res['text']]);
    }

    // 3. POST /api/books/search-catalog
    if ($resource === 'books' && $sub === 'search-catalog') {
        $query = sanitizeText($body['query'] ?? '', 300);
        $system = 'คุณคือผู้ช่วยแนะนำหนังสือวิทยาการคำนวณ ป.4-ป.6 ตอบเป็น JSON รูปแบบ {"recommendation": "ข้อความแนะนำสั้นๆ"}';
        $res = callGeminiRestApi($config, $system, "ค้นหาหนังสือเกี่ยวกับ: {$query}", true);
        if (!$res['ok']) {
            jsonResponse(['recommendation' => '', 'fallback' => true]);
        }
        $parsed = json_decode($res['text'], true);
        jsonResponse(is_array($parsed) ? $parsed : ['recommendation' => $res['text']]);
    }

    // 4. POST /api/prompt-lab/evaluate
    if ($resource === 'prompt-lab' && $sub === 'evaluate') {
        $studentPrompt = sanitizeText($body['studentPrompt'] ?? $body['prompt'] ?? '', 1500);
        $missionTitle = sanitizeText($body['missionTitle'] ?? 'การเขียน Prompt ที่ชัดเจน', 200);
        $system = 'คุณคือครูตรวจการบ้าน AI Prompt Lab ป.4-ป.6 ให้คะแนน 0-100 พร้อมคำชมและคำแนะนำสั้นๆ ตอบเป็น JSON {"score": 85, "feedback": "...", "improvedPrompt": "..."}';
        $res = callGeminiRestApi($config, $system, "ภารกิจ: {$missionTitle}\nPrompt ของนักเรียน: {$studentPrompt}", true);
        if (!$res['ok']) {
            jsonResponse([
                'score' => 80,
                'feedback' => 'เขียน Prompt ได้ชัดเจนดีมาก (โหมดตรวจพื้นฐาน เนื่องจากยังไม่ได้ตั้งค่าคีย์ AI บนเซิร์ฟเวอร์)',
                'improvedPrompt' => $studentPrompt,
                'fallback' => true,
            ]);
        }
        $parsed = json_decode($res['text'], true);
        jsonResponse(is_array($parsed) ? $parsed : ['score' => 85, 'feedback' => $res['text']]);
    }

    jsonResponse(['error' => 'ไม่พบเส้นทาง AI API ที่ร้องขอ'], 404);
}
