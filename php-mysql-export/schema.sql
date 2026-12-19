-- ============================================================================
-- Coder Kids (วิทยาการคำนวณ ป.4-6) — Full MySQL 8.0 / MariaDB 10.6+ Schema
-- Complete standalone relational database replacing Firebase Auth & Firestore
-- Charset: utf8mb4_unicode_ci (full Thai + Emoji support)
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. Users & Authentication (Replaces Firebase Auth + public/private profiles)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  uid VARCHAR(64) NOT NULL PRIMARY KEY,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'teacher', 'admin') NOT NULL DEFAULT 'student',
  display_name VARCHAR(120) NOT NULL,
  nickname VARCHAR(60) DEFAULT '',
  avatar_emoji VARCHAR(16) NOT NULL DEFAULT '🦊',
  avatar_id VARCHAR(64) DEFAULT '',
  avatar_color VARCHAR(40) DEFAULT 'bg-indigo-100',
  grade VARCHAR(60) NOT NULL DEFAULT 'ป.4/1',
  school VARCHAR(120) NOT NULL DEFAULT 'โรงเรียนในโครงการ Coder Kids',
  student_id VARCHAR(64) DEFAULT '',
  bio VARCHAR(400) DEFAULT '',
  motto VARCHAR(200) DEFAULT '',
  coding_level ENUM('Beginner', 'Intermediate', 'Advanced') NOT NULL DEFAULT 'Beginner',
  selected_title VARCHAR(100) DEFAULT '',
  theme_color VARCHAR(32) DEFAULT 'indigo',
  enrolled_classroom_code VARCHAR(20) DEFAULT '',
  points INT NOT NULL DEFAULT 0,
  streak_days INT NOT NULL DEFAULT 0,
  completed_modules_count INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_grade (grade),
  INDEX idx_users_classroom (enrolled_classroom_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  token_hash CHAR(64) NOT NULL UNIQUE,
  user_uid VARCHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_auth_tokens_uid (user_uid),
  INDEX idx_auth_tokens_exp (expires_at),
  CONSTRAINT fk_auth_tokens_user FOREIGN KEY (user_uid) REFERENCES users(uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Learner Progress, Leaderboard, Battle Stats & Exam History
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_progress (
  uid VARCHAR(64) NOT NULL PRIMARY KEY,
  points INT NOT NULL DEFAULT 0,
  module_progress JSON NOT NULL,
  unlocked_reward_ids JSON NOT NULL,
  claimed_activities JSON NOT NULL,
  unlocked_badge_ids JSON NOT NULL,
  enrolled_classroom_code VARCHAR(20) DEFAULT '',
  today_goal JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_progress_user FOREIGN KEY (uid) REFERENCES users(uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS public_leaderboard (
  uid VARCHAR(64) NOT NULL PRIMARY KEY,
  display_name VARCHAR(120) NOT NULL,
  nickname VARCHAR(60) DEFAULT '',
  avatar_emoji VARCHAR(16) NOT NULL DEFAULT '🦊',
  avatar_color VARCHAR(40) DEFAULT 'bg-indigo-100',
  grade VARCHAR(60) NOT NULL DEFAULT 'ป.4/1',
  school VARCHAR(120) NOT NULL DEFAULT '',
  classroom_code VARCHAR(20) DEFAULT '',
  badge_title VARCHAR(100) DEFAULT '',
  points INT NOT NULL DEFAULT 0,
  completed_modules_count INT NOT NULL DEFAULT 0,
  streak_days INT NOT NULL DEFAULT 0,
  skill_scores JSON NULL,
  status ENUM('active', 'hidden') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_leaderboard_points (status, points DESC),
  INDEX idx_leaderboard_classroom (classroom_code, points DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_battle_stats (
  uid VARCHAR(64) NOT NULL PRIMARY KEY,
  total_battle_points INT NOT NULL DEFAULT 0,
  coding_battle_points INT NOT NULL DEFAULT 0,
  onet_battle_points INT NOT NULL DEFAULT 0,
  team_battle_points INT NOT NULL DEFAULT 0,
  quick_battle_points INT NOT NULL DEFAULT 0,
  unlocked_reward_ids JSON NOT NULL,
  claimed_activities JSON NOT NULL,
  recent_logs JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_battle_stats_user FOREIGN KEY (uid) REFERENCES users(uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_history (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  uid VARCHAR(64) NOT NULL,
  exam_mode ENUM('mock_onet', 'exam_arena') NOT NULL,
  title VARCHAR(140) NOT NULL,
  score INT NOT NULL,
  max_score INT NOT NULL,
  percent INT NOT NULL,
  correct_count INT NOT NULL,
  total_questions INT NOT NULL,
  duration_seconds INT NOT NULL DEFAULT 0,
  tab_switch_count INT NOT NULL DEFAULT 0,
  weakest_indicator VARCHAR(120) DEFAULT '',
  indicator_summary JSON NULL,
  notes VARCHAR(300) DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_exam_history_uid (uid, created_at DESC),
  CONSTRAINT fk_exam_history_user FOREIGN KEY (uid) REFERENCES users(uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Saved Student Flowcharts & Coding Studio Projects
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS saved_flowcharts (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  title VARCHAR(140) NOT NULL,
  mission_id VARCHAR(64) DEFAULT '',
  template_id VARCHAR(64) DEFAULT '',
  display_mode ENUM('visual', 'text') NOT NULL DEFAULT 'visual',
  snap_to_grid TINYINT(1) NOT NULL DEFAULT 1,
  nodes_json JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_flowcharts_owner (owner_id, updated_at DESC),
  CONSTRAINT fk_flowcharts_user FOREIGN KEY (owner_id) REFERENCES users(uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS studio_projects (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  studio_type ENUM('scratch', 'microbit', 'python') NOT NULL,
  title VARCHAR(140) NOT NULL,
  preset_id VARCHAR(64) DEFAULT '',
  code_content MEDIUMTEXT NOT NULL,
  blocks_json MEDIUMTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_studio_owner (owner_id, studio_type, updated_at DESC),
  CONSTRAINT fk_studio_user FOREIGN KEY (owner_id) REFERENCES users(uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Creative Showcase Gallery, Peer Reviews & Homework Dropzone
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS showcase_projects (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  author_name VARCHAR(120) NOT NULL,
  author_avatar VARCHAR(16) DEFAULT '🦊',
  grade VARCHAR(40) DEFAULT 'ป.4/1',
  category ENUM('Scratch', 'Micro:bit', 'Python', 'Flowchart') NOT NULL DEFAULT 'Scratch',
  tool ENUM('Scratch', 'Micro:bit', 'Scratch & Micro:bit', 'Python', 'IoT') NOT NULL DEFAULT 'Scratch',
  title VARCHAR(140) NOT NULL,
  description TEXT NOT NULL,
  code_highlights TEXT NULL,
  reflection_note TEXT NULL,
  tags_json JSON NOT NULL,
  stage ENUM('idea', 'draft', 'review', 'final') NOT NULL DEFAULT 'final',
  project_url VARCHAR(400) DEFAULT '',
  thumbnail_url VARCHAR(500) DEFAULT '',
  images_json JSON NULL,
  likes_count INT NOT NULL DEFAULT 0,
  status ENUM('published', 'archived') NOT NULL DEFAULT 'published',
  rubric_evaluation JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_showcase_status (status, created_at DESC),
  INDEX idx_showcase_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS showcase_reviews (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  project_id VARCHAR(64) NOT NULL,
  reviewer_id VARCHAR(64) NOT NULL,
  reviewer_name VARCHAR(120) NOT NULL,
  star1 VARCHAR(300) NOT NULL,
  star2 VARCHAR(300) DEFAULT '',
  wish VARCHAR(300) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_reviews_project (project_id, created_at DESC),
  CONSTRAINT fk_reviews_project FOREIGN KEY (project_id) REFERENCES showcase_projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS homework_submissions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  student_class VARCHAR(60) NOT NULL,
  topic VARCHAR(200) NOT NULL,
  title VARCHAR(160) NOT NULL,
  project_url VARCHAR(400) DEFAULT '',
  reflection TEXT NOT NULL,
  status ENUM('pending', 'graded') NOT NULL DEFAULT 'pending',
  grade_score INT NULL,
  teacher_feedback VARCHAR(600) DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_hw_owner (owner_id, created_at DESC),
  INDEX idx_hw_status (status, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Virtual Classrooms (Members, Assignments, Submissions, Schedules, Materials, Posts, Attendance)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS virtual_classrooms (
  room_code VARCHAR(20) NOT NULL PRIMARY KEY,
  name VARCHAR(140) NOT NULL,
  teacher_name VARCHAR(120) NOT NULL,
  host_uid VARCHAR(64) NOT NULL,
  grade VARCHAR(80) NOT NULL,
  school VARCHAR(120) NOT NULL,
  description VARCHAR(500) DEFAULT '',
  students_count INT NOT NULL DEFAULT 0,
  status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_vc_host (host_uid),
  INDEX idx_vc_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS virtual_classroom_members (
  room_code VARCHAR(20) NOT NULL,
  member_id VARCHAR(64) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  avatar_emoji VARCHAR(16) NOT NULL DEFAULT '🦊',
  grade VARCHAR(80) DEFAULT '',
  role ENUM('student', 'teacher') NOT NULL DEFAULT 'student',
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (room_code, member_id),
  CONSTRAINT fk_vcm_room FOREIGN KEY (room_code) REFERENCES virtual_classrooms(room_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS virtual_classroom_assignments (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  title VARCHAR(200) NOT NULL,
  module_key ENUM('safety', 'thinking', 'codingLab', 'showcase', 'general') NOT NULL DEFAULT 'general',
  due_date VARCHAR(80) NOT NULL,
  teacher_note TEXT NOT NULL,
  reward_points INT NOT NULL DEFAULT 30,
  max_score INT NOT NULL DEFAULT 10,
  created_by_uid VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_vca_room (room_code, created_at DESC),
  CONSTRAINT fk_vca_room FOREIGN KEY (room_code) REFERENCES virtual_classrooms(room_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS virtual_classroom_submissions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  assignment_id VARCHAR(64) NOT NULL,
  student_member_id VARCHAR(64) NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  submission_text TEXT NOT NULL,
  submission_url VARCHAR(400) DEFAULT '',
  submission_file_name VARCHAR(200) DEFAULT '',
  status ENUM('submitted', 'graded') NOT NULL DEFAULT 'submitted',
  score INT NULL,
  teacher_feedback VARCHAR(600) DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_vcs_student_assign (room_code, assignment_id, student_member_id),
  INDEX idx_vcs_room (room_code, updated_at DESC),
  CONSTRAINT fk_vcs_room FOREIGN KEY (room_code) REFERENCES virtual_classrooms(room_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS virtual_classroom_schedules (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  day_of_week ENUM('monday', 'tuesday', 'wednesday', 'thursday', 'friday') NOT NULL,
  day_label VARCHAR(40) NOT NULL,
  start_time VARCHAR(20) NOT NULL,
  end_time VARCHAR(20) NOT NULL,
  period INT NOT NULL,
  subject_code VARCHAR(40) NOT NULL,
  subject_name VARCHAR(120) NOT NULL,
  topic VARCHAR(200) NOT NULL,
  unit_title VARCHAR(140) DEFAULT '',
  room_location VARCHAR(120) DEFAULT '',
  teacher_name VARCHAR(120) DEFAULT '',
  online_meet_url VARCHAR(400) DEFAULT '',
  color_theme VARCHAR(80) DEFAULT '',
  created_by_uid VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_vc_sched_room (room_code, day_of_week, period),
  CONSTRAINT fk_vc_sched_room FOREIGN KEY (room_code) REFERENCES virtual_classrooms(room_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS virtual_classroom_materials (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description VARCHAR(800) NOT NULL,
  file_type ENUM('pdf', 'slides', 'worksheet', 'code', 'video', 'link') NOT NULL DEFAULT 'pdf',
  file_type_label VARCHAR(80) NOT NULL,
  file_name VARCHAR(160) NOT NULL,
  file_size VARCHAR(40) DEFAULT '',
  external_url VARCHAR(400) DEFAULT '',
  uploaded_by VARCHAR(120) NOT NULL,
  unit_topic VARCHAR(160) DEFAULT '',
  tags_json JSON NULL,
  preview_snippet TEXT NULL,
  downloads_count INT NOT NULL DEFAULT 0,
  created_by_uid VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_vc_mat_room (room_code, created_at DESC),
  CONSTRAINT fk_vc_mat_room FOREIGN KEY (room_code) REFERENCES virtual_classrooms(room_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS virtual_classroom_posts (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  author_id VARCHAR(64) NOT NULL,
  author_name VARCHAR(120) NOT NULL,
  author_role ENUM('teacher', 'student') NOT NULL DEFAULT 'student',
  content TEXT NOT NULL,
  likes INT NOT NULL DEFAULT 0,
  badge VARCHAR(60) DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_vc_post_room (room_code, created_at DESC),
  CONSTRAINT fk_vc_post_room FOREIGN KEY (room_code) REFERENCES virtual_classrooms(room_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS virtual_classroom_attendance (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  student_id VARCHAR(64) NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  grade VARCHAR(40) NOT NULL,
  status ENUM('present', 'late', 'excused') NOT NULL DEFAULT 'present',
  method ENUM('qr_scan', 'manual_teacher') NOT NULL DEFAULT 'qr_scan',
  bonus_points INT NOT NULL DEFAULT 10,
  recorded_by_uid VARCHAR(64) NOT NULL,
  session_date VARCHAR(20) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_vc_att_room_date (room_code, session_date),
  CONSTRAINT fk_vc_att_room FOREIGN KEY (room_code) REFERENCES virtual_classrooms(room_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Live Quiz Battle Rooms, Battle Question Bank & Team Battle Rooms
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS live_quiz_rooms (
  room_code VARCHAR(12) NOT NULL PRIMARY KEY,
  host_uid VARCHAR(64) NOT NULL,
  host_name VARCHAR(120) NOT NULL,
  title VARCHAR(140) NOT NULL,
  stage ENUM('lobby', 'question', 'reveal', 'podium') NOT NULL DEFAULT 'lobby',
  current_question_index INT NOT NULL DEFAULT 0,
  status ENUM('active', 'closed') NOT NULL DEFAULT 'active',
  platform_set ENUM('Scratch', 'Micro:bit', 'mixed') NOT NULL DEFAULT 'mixed',
  difficulty ENUM('all', 'easy', 'medium', 'hard') NOT NULL DEFAULT 'all',
  question_count INT NOT NULL DEFAULT 5,
  question_ids_json JSON NULL,
  total_participants INT NOT NULL DEFAULT 0,
  final_top_winners_json JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS live_quiz_participants (
  room_code VARCHAR(12) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  avatar VARCHAR(16) NOT NULL DEFAULT '🚀',
  score INT NOT NULL DEFAULT 0,
  streak INT NOT NULL DEFAULT 0,
  last_answer_index INT NOT NULL DEFAULT -1,
  has_answered_first_question TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (room_code, user_id),
  CONSTRAINT fk_lqp_room FOREIGN KEY (room_code) REFERENCES live_quiz_rooms(room_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS battle_questions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  platform ENUM('Scratch', 'Micro:bit') NOT NULL,
  difficulty ENUM('easy', 'medium', 'hard') NOT NULL,
  title VARCHAR(200) NOT NULL,
  code_snippet TEXT NOT NULL,
  options_json JSON NOT NULL,
  correct_index INT NOT NULL,
  explanation VARCHAR(600) NOT NULL,
  status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  created_by_uid VARCHAR(64) NOT NULL,
  created_by_name VARCHAR(120) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_bq_status_plat (status, platform, difficulty)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS team_battle_rooms (
  room_code VARCHAR(12) NOT NULL PRIMARY KEY,
  host_uid VARCHAR(64) NOT NULL,
  host_name VARCHAR(120) NOT NULL,
  title VARCHAR(140) NOT NULL,
  stage ENUM('lobby', 'question', 'podium') NOT NULL DEFAULT 'lobby',
  current_question_index INT NOT NULL DEFAULT 0,
  current_phase ENUM('answering', 'buzzer', 'locked', 'revealed') NOT NULL DEFAULT 'answering',
  team_scores_json JSON NOT NULL,
  active_buzz_team_id VARCHAR(20) DEFAULT '',
  active_buzz_student_name VARCHAR(120) DEFAULT '',
  status ENUM('active', 'closed') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS team_battle_participants (
  room_code VARCHAR(12) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  team_id ENUM('red', 'blue', 'green', 'yellow') NOT NULL,
  buzz_count INT NOT NULL DEFAULT 0,
  has_answered_first_question TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (room_code, user_id),
  CONSTRAINT fk_tbp_room FOREIGN KEY (room_code) REFERENCES team_battle_rooms(room_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS team_battle_buzzes (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(12) NOT NULL,
  participant_id VARCHAR(64) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  team_id ENUM('red', 'blue', 'green', 'yellow') NOT NULL,
  question_index INT NOT NULL,
  buzz_order_ms BIGINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tbb_room_q (room_code, question_index, buzz_order_ms),
  CONSTRAINT fk_tbb_room FOREIGN KEY (room_code) REFERENCES team_battle_rooms(room_code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. OBEC PorPor 5 Gradebook & Coder Kids Project 2570 Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS porpor5_records (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  student_id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  grade_room VARCHAR(40) NOT NULL,
  pdpa_score INT NOT NULL DEFAULT 0,
  logic_score INT NOT NULL DEFAULT 0,
  coding_score INT NOT NULL DEFAULT 0,
  showcase_score INT NOT NULL DEFAULT 0,
  total_score INT NOT NULL DEFAULT 0,
  grade_level VARCHAR(40) DEFAULT '',
  status ENUM('ผ่านเกณฑ์', 'รอพัฒนา', 'ดีเยี่ยม', 'ปรับปรุง') NOT NULL DEFAULT 'ผ่านเกณฑ์',
  indicator1 INT NOT NULL DEFAULT 0,
  indicator2 INT NOT NULL DEFAULT 0,
  indicator3 INT NOT NULL DEFAULT 0,
  indicator4 INT NOT NULL DEFAULT 0,
  attendance_percent INT NOT NULL DEFAULT 100,
  notes VARCHAR(300) DEFAULT '',
  teacher_uid VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_pp5_grade (grade_room, student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project2570_records (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  record_type ENUM('practice_session', 'behavior_eval', 'contest_rubric', 'coding_artifact_eval', 'resource_skill_eval') NOT NULL,
  activity_no INT NOT NULL DEFAULT 1,
  title VARCHAR(200) NOT NULL,
  payload_json MEDIUMTEXT NOT NULL,
  status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  teacher_uid VARCHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_p2570_rec_type (record_type, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project2570_surveys (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  respondent_name VARCHAR(120) NOT NULL,
  grade_room VARCHAR(40) NOT NULL,
  q1_content TINYINT NOT NULL,
  q2_coding_fun TINYINT NOT NULL,
  q3_safety_aware TINYINT NOT NULL,
  q4_tools_media TINYINT NOT NULL,
  q5_overall TINYINT NOT NULL,
  q6_search_present TINYINT NOT NULL DEFAULT 5,
  q7_digital_resources TINYINT NOT NULL DEFAULT 5,
  q8_self_learning TINYINT NOT NULL DEFAULT 5,
  favorite_activity TINYINT NOT NULL DEFAULT 1,
  suggestion VARCHAR(400) DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_p2570_surv_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project2570_behavior_evals (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  evaluator_role ENUM('student') NOT NULL DEFAULT 'student',
  student_name VARCHAR(120) NOT NULL,
  grade_room VARCHAR(40) NOT NULL,
  activity_no TINYINT NOT NULL DEFAULT 1,
  date_text VARCHAR(40) NOT NULL,
  safe_usage TINYINT NOT NULL,
  ethics_copyright TINYINT NOT NULL,
  media_literacy TINYINT NOT NULL,
  digital_empathy TINYINT NOT NULL,
  discussion_participation TINYINT NOT NULL,
  discussion_reasoning TINYINT NOT NULL,
  notes VARCHAR(400) DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_p2570_beh_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project2570_resource_logs (
  owner_id VARCHAR(64) NOT NULL PRIMARY KEY,
  student_name VARCHAR(120) NOT NULL,
  grade_room VARCHAR(40) NOT NULL,
  total_visits INT NOT NULL DEFAULT 0,
  unique_resources_count INT NOT NULL DEFAULT 0,
  visited_resources_json JSON NOT NULL,
  last_resource_title VARCHAR(140) NOT NULL DEFAULT '',
  last_access_date_text VARCHAR(40) NOT NULL DEFAULT '',
  self_skill_access TINYINT NULL,
  self_skill_search TINYINT NULL,
  self_skill_apply TINYINT NULL,
  self_skill_self_learn TINYINT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Activity Logs (Replaces /api/logs/record & /api/logs/list)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_uid VARCHAR(64) DEFAULT '',
  student_name VARCHAR(120) NOT NULL,
  grade_room VARCHAR(60) DEFAULT '',
  action_type VARCHAR(80) NOT NULL,
  detail VARCHAR(500) NOT NULL,
  points_delta INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_logs_created (created_at DESC),
  INDEX idx_logs_uid (user_uid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
