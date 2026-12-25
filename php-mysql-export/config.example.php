<?php
declare(strict_types=1);

/**
 * Coder Kids PHP 8 + MySQL Configuration Template
 * Copy this file to `config.php` and fill in your real MySQL & server settings.
 * NEVER commit `config.php` containing real database credentials or API keys.
 */

return [
    // MySQL / MariaDB Connection
    'db_host' => getenv('CODERKIDS_DB_HOST') ?: '127.0.0.1',
    'db_port' => (int)(getenv('CODERKIDS_DB_PORT') ?: 3306),
    'db_name' => getenv('CODERKIDS_DB_NAME') ?: 'coderkids_db',
    'db_user' => getenv('CODERKIDS_DB_USER') ?: 'coderkids_user',
    'db_pass' => getenv('CODERKIDS_DB_PASS') ?: '',

    // Optional: Server-side Gemini API Key (kept strictly on PHP server, never exposed to browser)
    // Leave blank if AI Tutor / Book Summary features are not needed on self-hosted PHP.
    'gemini_api_key' => getenv('GEMINI_API_KEY') ?: '',
    'gemini_model' => getenv('GEMINI_MODEL') ?: 'gemini-2.5-flash',

    // Optional: Additional pre-authorized teacher/admin emails (lowercase)
    // Note: First teacher admin can also be claimed once via the in-app first-run setup tab.
    'admin_emails' => [
        // 'teacher@yourschool.ac.th',
    ],

    // Optional: Extra allowed CORS origins (leave empty when frontend & /api share the same domain)
    'allowed_origins' => [
        // 'http://localhost:3000',
        // 'http://127.0.0.1:3000',
    ],

    // Bearer session token lifetime in days
    'token_ttl_days' => 14,
];
