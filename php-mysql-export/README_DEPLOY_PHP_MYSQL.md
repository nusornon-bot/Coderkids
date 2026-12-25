# คู่มือการติดตั้ง Coder Kids บนเว็บโฮสติ้ง PHP + MySQL (Standalone 100% ไม่พึ่ง Firebase)

ชุดไฟล์ในโฟลเดอร์ `php-mysql-export/` ออกแบบมาเพื่อให้โรงเรียนหรือคุณครูสามารถนำแอป **Coder Kids** ไปติดตั้งบนเว็บโฮสติ้งมาตรฐานทั่วไป (เช่น cPanel, DirectAdmin, Plesk หรือเซิร์ฟเวอร์โรงเรียน) โดยใช้เพียง **PHP + MySQL / MariaDB** โดยไม่ต้องพึ่งบริการ Firebase หรือ Node.js Server

---

## 1. ความต้องการของระบบโฮสติ้ง (Hosting Requirements)

- **PHP 8.1 ขึ้นไป** พร้อม Extension มาตรฐาน: `pdo_mysql`, `curl`, `mbstring`, `json`
- **MySQL 8.0 ขึ้นไป** หรือ **MariaDB 10.6 ขึ้นไป** (รองรับ `utf8mb4` และชนิดข้อมูล `JSON`)
- **Apache Web Server** ที่เปิดใช้งาน `mod_rewrite` (รองรับไฟล์ `.htaccess`) และแนะนำให้เปิด **HTTPS (SSL)**

---

## 2. ขั้นตอนการเตรียมไฟล์หน้าเว็บ (Build สำหรับโหมด PHP + MySQL)

เปิด Terminal ในโฟลเดอร์โปรเจกต์ แล้วรันคำสั่ง:

```bash
npm install
npm run build:php
```

คำสั่ง `npm run build:php` จะสร้างโฟลเดอร์ `dist/` ที่ตั้งค่า `VITE_BACKEND_MODE=php` ให้อัตโนมัติ (หน้าเว็บจะเชื่อมต่อกับ `/api/*` ของ PHP + MySQL โดยตรง และแสดงหน้าเข้าสู่ระบบด้วยอีเมล/รหัสผ่านแทน Firebase)

> **หมายเหตุ:** หากคุณครูวาง API ไว้คนละพาธ (เช่น `/coderkids/api`) สามารถสร้างไฟล์ `.env.production` หรือระบุ `VITE_PHP_API_BASE=/coderkids/api` ก่อนรัน `npm run build:php`

---

## 3. ขั้นตอนการสร้างฐานข้อมูล MySQL

1. เข้าสู่ระบบจัดการโฮสติ้ง (cPanel / DirectAdmin / Plesk)
2. สร้างฐานข้อมูล MySQL ใหม่ (เช่น `school_coderkids`) และสร้างผู้ใช้งานฐานข้อมูลพร้อมกำหนดสิทธิ์ **ALL PRIVILEGES** ให้ฐานข้อมูลนั้น
3. เปิด **phpMyAdmin** เลือกฐานข้อมูลที่เพิ่งสร้าง แล้วไปที่แท็บ **Import (นำเข้า)**
4. เลือกไฟล์ `php-mysql-export/schema.sql` แล้วกด **Go / Import**
5. ตรวจสอบว่าตารางทั้ง **34 ตาราง** ถูกสร้างขึ้นครบถ้วน (เช่น `users`, `auth_tokens`, `showcase_projects`, `virtual_classrooms`, `virtual_classroom_poll_votes`, `live_quiz_rooms`, `classroom_policies`, `project2570_records`, `user_local_kv` ฯลฯ)

---

## 4. ขั้นตอนการตั้งค่าไฟล์ `config.php`

1. คัดลอกไฟล์ `php-mysql-export/config.example.php` แล้วเปลี่ยนชื่อเป็น **`config.php`**
2. เปิดแก้ไขไฟล์ `config.php` และกรอกข้อมูลโฮสติ้งจริงของคุณครู:

```php
return [
    // ข้อมูลเชื่อมต่อฐานข้อมูล MySQL / MariaDB
    'db_host' => '127.0.0.1',
    'db_port' => 3306,
    'db_name' => 'ชื่อฐานข้อมูลของคุณ',
    'db_user' => 'ชื่อผู้ใช้ฐานข้อมูลของคุณ',
    'db_pass' => 'รหัสผ่านฐานข้อมูลของคุณ',

    // (ทางเลือก) คีย์ Gemini API สำหรับฟีเจอร์ AI Tutor, สรุปหนังสือ และ AI Prompt Lab
    // เว้นว่างได้หากยังไม่ใช้ฟีเจอร์ AI ระบบการเรียนและการวัดผลทั้งหมดยังคงทำงานได้ 100%
    'gemini_api_key' => '',
    'gemini_model' => 'gemini-2.5-flash',

    // (ทางเลือก) อีเมลคุณครูผู้ดูแลระบบเพิ่มเติม (ตัวพิมพ์เล็ก)
    'admin_emails' => [
        // 'teacher@yourschool.ac.th',
    ],

    // โดเมนที่อนุญาต (เว้นว่างได้หากหน้าเว็บและ PHP API อยู่โดเมนเดียวกัน)
    'allowed_origins' => [
        // 'https://coderkids.yourschool.ac.th',
    ],

    // อายุของ Token การเข้าสู่ระบบ (วัน)
    'token_ttl_days' => 14,
];
```

> **สำคัญด้านความปลอดภัย:** ห้ามอัปโหลด `config.php` ที่มีรหัสผ่านจริงขึ้น Git สาธารณะ และควรเก็บไว้เฉพาะบนเซิร์ฟเวอร์จริงเท่านั้น

---

## 5. โครงสร้างการอัปโหลดไฟล์ขึ้น `public_html/`

อัปโหลดไฟล์จากทั้ง `dist/` และ `php-mysql-export/` ไปวางรวมกันในโฟลเดอร์เว็บหลัก (`public_html/` หรือโฟลเดอร์โดเมนย่อย) ให้มีโครงสร้างดังนี้:

```text
public_html/
├── index.html               (จาก dist/)
├── assets/                  (จาก dist/)
├── .htaccess                (จาก php-mysql-export/.htaccess)
├── config.php               (สร้างจาก config.example.php และกรอกรหัสจริง)
├── api/
│   ├── index.php            (จาก php-mysql-export/api/index.php)
│   └── handlers/
│       ├── auth.php
│       ├── learning.php
│       ├── classroom_showcase.php
│       ├── battles_project2570.php
│       └── ai.php
└── lib/
    └── bootstrap.php        (จาก php-mysql-export/lib/bootstrap.php)
```

> **ไม่ต้องอัปโหลด** ไฟล์ `schema.sql`, `config.example.php` และ `README_DEPLOY_PHP_MYSQL.md` ขึ้น `public_html/` (ทั้งนี้ไฟล์ `.htaccess` ได้ตั้งค่าบล็อกการเข้าถึงไฟล์ระบบและ `config.php` ผ่านเบราว์เซอร์ไว้ให้แล้วอีกชั้นหนึ่ง)

---

## 6. การตรวจสอบและตั้งค่าบัญชีคุณครูครั้งแรก (First-Run Setup)

1. ทดสอบเปิดลิงก์ `https://โดเมนของคุณ/api/health`
   - หากขึ้น `{"ok":true,"status":"ok","database":"connected",...}` แสดงว่า PHP เชื่อมต่อ MySQL สำเร็จแล้ว
2. เปิดหน้าเว็บหลัก `https://โดเมนของคุณ`
3. กดปุ่ม **เข้าสู่ระบบ** ระบบจะตรวจสอบอัตโนมัติว่ายังไม่มีบัญชีคุณครูในฐานข้อมูล และเปิดแท็บ **"ตั้งค่าคุณครูครั้งแรก"** ให้ทันที
4. กรอกชื่อคุณครู อีเมล และรหัสผ่าน (อย่างน้อย 8 ตัวอักษร) เพื่อสร้างบัญชี **คุณครูผู้ดูแลระบบ (Admin)** คนแรก
   - หลังจากสร้างบัญชีคุณครูคนแรกสำเร็จ ปุ่มตั้งค่าครั้งแรกจะถูกปิดล็อกถาวรโดยอัตโนมัติเพื่อความปลอดภัย
5. นักเรียนสามารถกดแท็บ **สมัครสมาชิกนักเรียน** เพื่อสร้างบัญชีและเข้าใช้งานได้ทันที

---

## 6.1 การพัฒนาและทดสอบบนเครื่องตัวเอง (Local PHP + MySQL Dev Workflow)

สำหรับนักพัฒนาที่ต้องการรันแก้ไขโค้ด React ร่วมกับ PHP & MySQL บนเครื่องตัวเอง:

1. คัดลอก `php-mysql-export/config.example.php` เป็น `php-mysql-export/config.php` และนำเข้า `php-mysql-export/schema.sql` ลงใน MySQL/MariaDB บนเครื่อง (เช่น XAMPP / MAMP / Docker / Laragon)
2. เปิด Terminal ที่ 1 รัน PHP Built-in Server พร้อม Router ที่เตรียมไว้ให้ (บล็อกการเข้าถึงไฟล์สำคัญและ Route `/api/*` อัตโนมัติ):

```bash
php -S 127.0.0.1:8080 -t php-mysql-export php-mysql-export/router.php
```

3. เปิด Terminal ที่ 2 รัน Vite Dev Server ในโหมด PHP พร้อม Proxy `/api/*`:

```bash
VITE_BACKEND_MODE=php VITE_PHP_PROXY_TARGET=http://127.0.0.1:8080 npm run dev
```

> **หมายเหตุ:** `router.php` ใช้สำหรับรันทดสอบในเครื่องด้วย `php -S` เท่านั้น ไม่จำเป็นต้องอัปโหลดขึ้น `public_html/` บน Apache จริง (ไฟล์ `.htaccess` บล็อกการเข้าถึงตรงไว้อยู่แล้วเช่นกัน)

---

## 7. ฟีเจอร์ทั้งหมดที่รองรับบน PHP + MySQL

- **ระบบบัญชีผู้ใช้และสิทธิ์การเข้าถึง:** เข้าสู่ระบบ/สมัครสมาชิกด้วยรหัสผ่านที่เข้ารหัสอย่างปลอดภัย แยกสิทธิ์คุณครู/แอดมินและนักเรียนชัดเจนบนฝั่งเซิร์ฟเวอร์
- **บทเรียนหลัก, ความก้าวหน้า, แต้ม XP, เหรียญ, กระดานผู้นำ (Leaderboard) และสถิติผู้เรียน**
- **คลังผลงานสร้างสรรค์ (Creative Showcase Gallery):** ส่งผลงาน, แก้ไข/ลบ, กดถูกใจ, รีวิว 2 Stars & Wish และระบบ **ให้คะแนน Rubric 4 ด้าน** สำหรับคุณครู
- **ห้องเรียนเสมือนจริง (Virtual Classroom):** สร้างห้องเรียนด้วยรหัสห้อง, สมาชิกห้องเรียน, การบ้าน/ใบงานและการตรวจให้คะแนน, ตารางเรียน, สื่อการสอนดิจิทัล, บอร์ดประกาศ และเช็กชื่อเข้าเรียน
- **เกมแข่งขันสด & คลังข้อสอบ:** Live Quiz Room, คลังคำถาม Battle, Team Battle และประวัติการสอบ O-NET
- **งานวัดผลและโครงการ:** แบบบันทึก ปพ.5 (OBEC PorPor 5) และโครงการ Coder Kids 2570 ครบทั้ง 4 ตัวชี้วัด
- **ระบบซิงก์ข้อมูลในเครื่อง/เบราว์เซอร์สู่ MySQL อัตโนมัติ:** ข้อมูลที่บันทึกในเบราว์เซอร์ (`localStorage`) เช่น สมุดบันทึกการเรียนรู้รายวัน, ประวัติแต้ม, ความก้าวหน้าห้องสมุดดิจิทัล, พลเมืองดิจิทัล, คลังข้อผิดพลาด O-NET, เพลง Micro:bit, การบ้านที่บันทึกไว้ในเครื่อง และคิวออฟไลน์ จะถูกส่งไปเก็บลงฐานข้อมูล MySQL (`user_local_kv` และตารางที่เกี่ยวข้อง) โดยอัตโนมัติเมื่อออนไลน์และเข้าสู่ระบบ พร้อมกู้คืนข้ามเครื่องได้อย่างปลอดภัย
- **ฟีเจอร์ AI (ทางเลือก):** เชื่อมต่อ Gemini API ผ่าน PHP ฝั่งเซิร์ฟเวอร์ (AI Tutor, สรุปหนังสือ, ค้นหาหนังสือ, ประเมิน AI Prompt Lab) โดยไม่เปิดเผย API Key บนหน้าเว็บ

---

## 8. การแก้ไขปัญหาเบื้องต้น (Troubleshooting)

- **เข้า `/api/health` แล้วขึ้น 404 Not Found:** ตรวจสอบว่าอัปโหลดไฟล์ `.htaccess` (ไฟล์ซ่อนที่มีจุดนำหน้า) ขึ้นไปครบ และโฮสติ้งเปิดใช้งาน `mod_rewrite` แล้ว
- **เข้าสู่ระบบแล้วขึ้น Error 401 Unauthorized บนโฮสติ้งแบบ CGI/FastCGI:** ไฟล์ `.htaccess` ได้เพิ่มคำสั่งส่งต่อ `HTTP_AUTHORIZATION` ไว้แล้ว หากโฮสติ้งบางแห่งยังตัด Header ให้ตรวจสอบการตั้งค่า Apache/Nginx ของผู้ให้บริการโฮสติ้ง
- **เปิด AI Tutor ไม่ตอบกลับ:** ตรวจสอบว่ากรอก `gemini_api_key` ใน `config.php` ถูกต้อง และเซิร์ฟเวอร์โฮสติ้งเปิดใช้งาน PHP `curl` Extension รวมถึงอนุญาตการเชื่อมต่อขาออกไปยัง `generativelanguage.googleapis.com`
