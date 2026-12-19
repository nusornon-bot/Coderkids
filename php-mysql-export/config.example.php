<?php
/**
 * Coder Kids PHP + MySQL Configuration Template
 * ----------------------------------------------------------------------------
 * คัดลอกไฟล์นี้เป็น config.php บนเซิร์ฟเวอร์จริงแล้วกรอกค่าของโฮสติ้งคุณครู
 * ห้ามนำไฟล์ config.php ที่มีรหัสผ่านจริงขึ้น Git หรือเปิดให้บุคคลภายนอกดาวน์โหลด
 */

return [
    // 1. การตั้งค่าฐานข้อมูล MySQL / MariaDB
    'db_host' => getenv('DB_HOST') ?: '127.0.0.1',
    'db_port' => (int)(getenv('DB_PORT') ?: 3306),
    'db_name' => getenv('DB_NAME') ?: 'coderkids_db',
    'db_user' => getenv('DB_USER') ?: 'coderkids_user',
    'db_pass' => getenv('DB_PASS') ?: '',

    // 2. คีย์ Gemini API (เก็บไว้ฝั่งเซิร์ฟเวอร์ PHP เท่านั้น — สำหรับ AI Tutor, สรุปหนังสือ, AI Prompt Lab)
    // เว้นว่างได้หากไม่ต้องการใช้ฟีเจอร์ AI (ระบบบทเรียนและฐานข้อมูลจะยังทำงานได้ปกติ)
    'gemini_api_key' => getenv('GEMINI_API_KEY') ?: '',
    'gemini_model' => getenv('GEMINI_MODEL') ?: 'gemini-2.5-flash',

    // 3. อีเมลคุณครูผู้ดูแลระบบ (Admin) เริ่มต้น (ตัวพิมพ์เล็กทั้งหมด)
    'admin_emails' => [
        // 'teacher@yourschool.ac.th',
    ],

    // 4. โดเมนที่อนุญาตให้เรียก API (เว้นว่างไว้หากหน้าเว็บและ PHP API อยู่โดเมนเดียวกัน)
    'allowed_origins' => [
        // 'https://coderkids.yourschool.ac.th',
    ],

    // 5. อายุของ Token การเข้าสู่ระบบ (วัน)
    'token_ttl_days' => 14,
];
