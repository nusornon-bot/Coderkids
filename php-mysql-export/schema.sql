-- ============================================================================
-- Coder Kids PHP 8 + MySQL / MariaDB Complete Database Schema (33 Tables)
-- Compatible with MySQL 8.0+ and MariaDB 10.6+ (InnoDB / utf8mb4_unicode_ci)
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Users & Role-Based Access Control
CREATE TABLE IF NOT EXISTS users (
  uid VARCHAR(64) NOT NULL PRIMARY KEY,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'teacher', 'admin') NOT NULL DEFAULT 'student',
  display_name VARCHAR(120) NOT NULL,
  nickname VARCHAR(60) NOT NULL DEFAULT '',
  avatar_emoji VARCHAR(16) NOT NULL DEFAULT '🦊',
  avatar_id VARCHAR(64) NOT NULL DEFAULT 'avatar_cat',
  avatar_color VARCHAR(40) NOT NULL DEFAULT 'bg-indigo-100',
  grade VARCHAR(60) NOT NULL DEFAULT 'ป.4/1',
  school VARCHAR(120) NOT NULL DEFAULT '',
  student_id VARCHAR(64) NOT NULL DEFAULT '',
  bio VARCHAR(400) NOT NULL DEFAULT '',
  motto VARCHAR(200) NOT NULL DEFAULT '',
  coding_level ENUM('Beginner', 'Intermediate', 'Advanced') NOT NULL DEFAULT 'Beginner',
  selected_title VARCHAR(100) NOT NULL DEFAULT 'นักประดิษฐ์รุ่นเยาว์',
  theme_color VARCHAR(32) NOT NULL DEFAULT 'indigo',
  enrolled_classroom_code VARCHAR(20) NOT NULL DEFAULT '',
  points INT NOT NULL DEFAULT 0,
  streak_days INT NOT NULL DEFAULT 1,
  completed_modules_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role_points (role, points DESC),
  INDEX idx_users_classroom (enrolled_classroom_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Hashed Bearer Auth Tokens
CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_uid VARCHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_auth_tokens_user (user_uid),
  INDEX idx_auth_tokens_expires (expires_at),
  CONSTRAINT fk_auth_tokens_user FOREIGN KEY (user_uid) REFERENCES users(uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Cumulative Learning Progress (Modules 1-4, Badges, Daily Goal)
CREATE TABLE IF NOT EXISTS user_progress (
  uid VARCHAR(64) NOT NULL PRIMARY KEY,
  points INT NOT NULL DEFAULT 0,
  module_progress TEXT NOT NULL,
  unlocked_reward_ids TEXT NOT NULL,
  claimed_activities TEXT NOT NULL,
  unlocked_badge_ids TEXT NOT NULL,
  enrolled_classroom_code VARCHAR(20) NOT NULL DEFAULT '',
  today_goal TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_progress_user FOREIGN KEY (uid) REFERENCES users(uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Public Leaderboard
CREATE TABLE IF NOT EXISTS public_leaderboard (
  uid VARCHAR(64) NOT NULL PRIMARY KEY,
  display_name VARCHAR(120) NOT NULL,
  nickname VARCHAR(60) NOT NULL DEFAULT '',
  avatar_emoji VARCHAR(16) NOT NULL DEFAULT '🦊',
  avatar_color VARCHAR(40) NOT NULL DEFAULT 'bg-indigo-100',
  grade VARCHAR(60) NOT NULL DEFAULT 'ป.4/1',
  school VARCHAR(120) NOT NULL DEFAULT '',
  classroom_code VARCHAR(20) NOT NULL DEFAULT '',
  badge_title VARCHAR(100) NOT NULL DEFAULT '',
  points INT NOT NULL DEFAULT 0,
  completed_modules_count INT NOT NULL DEFAULT 0,
  streak_days INT NOT NULL DEFAULT 1,
  skill_scores TEXT NULL,
  status ENUM('active', 'hidden') NOT NULL DEFAULT 'active',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_leaderboard_rank (status, points DESC, updated_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Module 2 Saved Flowcharts
CREATE TABLE IF NOT EXISTS saved_flowcharts (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  title VARCHAR(140) NOT NULL,
  mission_id VARCHAR(64) NOT NULL DEFAULT '',
  template_id VARCHAR(64) NOT NULL DEFAULT '',
  display_mode ENUM('visual', 'text') NOT NULL DEFAULT 'visual',
  snap_to_grid TINYINT(1) NOT NULL DEFAULT 1,
  nodes_json LONGTEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_flowcharts_owner (owner_id, updated_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Module 3 Studio Projects (Scratch / Micro:bit / Python)
CREATE TABLE IF NOT EXISTS studio_projects (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  studio_type ENUM('scratch', 'microbit', 'python') NOT NULL DEFAULT 'scratch',
  title VARCHAR(140) NOT NULL,
  preset_id VARCHAR(64) NOT NULL DEFAULT '',
  code_content MEDIUMTEXT NOT NULL,
  blocks_json LONGTEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_studio_owner_type (owner_id, studio_type, updated_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Exam & O-NET Assessment History
CREATE TABLE IF NOT EXISTS exam_history (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  uid VARCHAR(64) NOT NULL,
  exam_mode ENUM('exam_arena', 'mock_onet') NOT NULL DEFAULT 'exam_arena',
  title VARCHAR(140) NOT NULL,
  score INT NOT NULL DEFAULT 0,
  max_score INT NOT NULL DEFAULT 10,
  percent INT NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  total_questions INT NOT NULL DEFAULT 0,
  duration_seconds INT NOT NULL DEFAULT 0,
  tab_switch_count INT NOT NULL DEFAULT 0,
  weakest_indicator VARCHAR(120) NOT NULL DEFAULT '',
  indicator_summary TEXT NULL,
  notes VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_exam_history_uid (uid, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Independent Battle Arena Points & Rewards
CREATE TABLE IF NOT EXISTS user_battle_stats (
  uid VARCHAR(64) NOT NULL PRIMARY KEY,
  total_battle_points INT NOT NULL DEFAULT 0,
  coding_battle_points INT NOT NULL DEFAULT 0,
  onet_battle_points INT NOT NULL DEFAULT 0,
  team_battle_points INT NOT NULL DEFAULT 0,
  quick_battle_points INT NOT NULL DEFAULT 0,
  unlocked_reward_ids TEXT NOT NULL,
  claimed_activities TEXT NOT NULL,
  recent_logs MEDIUMTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. OBEC PorPor 5 Gradebook Records (Teacher-Only)
CREATE TABLE IF NOT EXISTS porpor5_records (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  student_id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  grade_room VARCHAR(40) NOT NULL DEFAULT 'ป.4/1',
  pdpa_score INT NOT NULL DEFAULT 0,
  logic_score INT NOT NULL DEFAULT 0,
  coding_score INT NOT NULL DEFAULT 0,
  showcase_score INT NOT NULL DEFAULT 0,
  total_score INT NOT NULL DEFAULT 0,
  grade_level VARCHAR(40) NOT NULL DEFAULT '',
  status VARCHAR(32) NOT NULL DEFAULT 'ผ่านเกณฑ์',
  indicator1 INT NOT NULL DEFAULT 0,
  indicator2 INT NOT NULL DEFAULT 0,
  indicator3 INT NOT NULL DEFAULT 0,
  indicator4 INT NOT NULL DEFAULT 0,
  attendance_percent INT NOT NULL DEFAULT 100,
  notes VARCHAR(300) NOT NULL DEFAULT '',
  teacher_uid VARCHAR(64) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_porpor5_grade_student (grade_room, student_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Activity & Sync Audit Logs
CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_uid VARCHAR(64) NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  grade_room VARCHAR(60) NOT NULL DEFAULT '',
  action_type VARCHAR(80) NOT NULL,
  detail VARCHAR(500) NOT NULL DEFAULT '',
  points_delta INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_activity_logs_created (created_at DESC),
  INDEX idx_activity_logs_uid (user_uid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Creative Showcase Gallery Projects
CREATE TABLE IF NOT EXISTS showcase_projects (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  author_name VARCHAR(120) NOT NULL,
  author_avatar VARCHAR(16) NOT NULL DEFAULT '🦊',
  grade VARCHAR(40) NOT NULL DEFAULT 'ป.4/1',
  category VARCHAR(40) NOT NULL DEFAULT 'Scratch',
  tool VARCHAR(40) NOT NULL DEFAULT 'Scratch',
  title VARCHAR(140) NOT NULL,
  description VARCHAR(1000) NOT NULL DEFAULT '',
  code_highlights VARCHAR(1500) NOT NULL DEFAULT '',
  reflection_note VARCHAR(1000) NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL,
  stage ENUM('idea', 'draft', 'review', 'final') NOT NULL DEFAULT 'final',
  project_url VARCHAR(400) NOT NULL DEFAULT '',
  thumbnail_url VARCHAR(500) NOT NULL DEFAULT '',
  images_json TEXT NOT NULL,
  likes_count INT NOT NULL DEFAULT 0,
  rubric_evaluation TEXT NULL,
  status ENUM('published', 'archived') NOT NULL DEFAULT 'published',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_showcase_status_created (status, created_at DESC),
  INDEX idx_showcase_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Showcase 2 Stars & 1 Wish Peer Reviews
CREATE TABLE IF NOT EXISTS showcase_reviews (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  project_id VARCHAR(64) NOT NULL,
  reviewer_id VARCHAR(64) NOT NULL,
  reviewer_name VARCHAR(120) NOT NULL,
  star1 VARCHAR(300) NOT NULL DEFAULT '',
  star2 VARCHAR(300) NOT NULL DEFAULT '',
  wish VARCHAR(300) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_showcase_reviews_project (project_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Homework Dropzone Submissions
CREATE TABLE IF NOT EXISTS homework_submissions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  student_class VARCHAR(60) NOT NULL DEFAULT '',
  topic VARCHAR(200) NOT NULL,
  title VARCHAR(160) NOT NULL,
  project_url VARCHAR(400) NOT NULL DEFAULT '',
  reflection VARCHAR(1000) NOT NULL DEFAULT '',
  status ENUM('pending', 'graded') NOT NULL DEFAULT 'pending',
  grade_score INT NULL,
  teacher_feedback VARCHAR(600) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_homework_owner (owner_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Virtual Classrooms
CREATE TABLE IF NOT EXISTS virtual_classrooms (
  room_code VARCHAR(20) NOT NULL PRIMARY KEY,
  name VARCHAR(140) NOT NULL,
  teacher_name VARCHAR(120) NOT NULL,
  host_uid VARCHAR(64) NOT NULL,
  grade VARCHAR(80) NOT NULL DEFAULT 'ป.4',
  school VARCHAR(120) NOT NULL DEFAULT '',
  description VARCHAR(500) NOT NULL DEFAULT '',
  students_count INT NOT NULL DEFAULT 0,
  status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Virtual Classroom Members
CREATE TABLE IF NOT EXISTS virtual_classroom_members (
  room_code VARCHAR(20) NOT NULL,
  member_id VARCHAR(64) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  avatar_emoji VARCHAR(16) NOT NULL DEFAULT '🦊',
  grade VARCHAR(80) NOT NULL DEFAULT 'ป.4/1',
  role ENUM('student', 'teacher') NOT NULL DEFAULT 'student',
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (room_code, member_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Virtual Classroom Assignments
CREATE TABLE IF NOT EXISTS virtual_classroom_assignments (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  title VARCHAR(200) NOT NULL,
  module_key VARCHAR(32) NOT NULL DEFAULT 'general',
  due_date VARCHAR(80) NOT NULL DEFAULT '',
  teacher_note VARCHAR(1000) NOT NULL DEFAULT '',
  reward_points INT NOT NULL DEFAULT 30,
  max_score INT NOT NULL DEFAULT 10,
  created_by_uid VARCHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_vc_assignments_room (room_code, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Virtual Classroom Submissions
CREATE TABLE IF NOT EXISTS virtual_classroom_submissions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  assignment_id VARCHAR(64) NOT NULL,
  student_member_id VARCHAR(64) NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  submission_text VARCHAR(1000) NOT NULL DEFAULT '',
  submission_url VARCHAR(400) NOT NULL DEFAULT '',
  submission_file_name VARCHAR(200) NOT NULL DEFAULT '',
  status ENUM('submitted', 'graded') NOT NULL DEFAULT 'submitted',
  score INT NULL,
  teacher_feedback VARCHAR(600) NOT NULL DEFAULT '',
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_vc_submission (room_code, assignment_id, student_member_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Virtual Classroom Schedules
CREATE TABLE IF NOT EXISTS virtual_classroom_schedules (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  day_of_week VARCHAR(20) NOT NULL DEFAULT 'monday',
  day_label VARCHAR(40) NOT NULL DEFAULT 'วันจันทร์',
  start_time VARCHAR(20) NOT NULL DEFAULT '09:00',
  end_time VARCHAR(20) NOT NULL DEFAULT '10:00',
  period INT NOT NULL DEFAULT 1,
  subject_code VARCHAR(40) NOT NULL DEFAULT 'ว14101',
  subject_name VARCHAR(120) NOT NULL DEFAULT 'วิทยาการคำนวณ',
  topic VARCHAR(200) NOT NULL DEFAULT '',
  unit_title VARCHAR(140) NOT NULL DEFAULT '',
  room_location VARCHAR(120) NOT NULL DEFAULT '',
  teacher_name VARCHAR(120) NOT NULL DEFAULT '',
  online_meet_url VARCHAR(400) NOT NULL DEFAULT '',
  color_theme VARCHAR(80) NOT NULL DEFAULT 'indigo',
  created_by_uid VARCHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_vc_schedules_room (room_code, period ASC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. Virtual Classroom Digital Materials
CREATE TABLE IF NOT EXISTS virtual_classroom_materials (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description VARCHAR(800) NOT NULL DEFAULT '',
  file_type VARCHAR(24) NOT NULL DEFAULT 'pdf',
  file_type_label VARCHAR(80) NOT NULL DEFAULT 'PDF',
  file_name VARCHAR(160) NOT NULL DEFAULT 'document',
  file_size VARCHAR(40) NOT NULL DEFAULT '',
  external_url VARCHAR(400) NOT NULL DEFAULT '',
  uploaded_by VARCHAR(120) NOT NULL DEFAULT '',
  unit_topic VARCHAR(160) NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL,
  preview_snippet VARCHAR(2000) NOT NULL DEFAULT '',
  downloads_count INT NOT NULL DEFAULT 0,
  created_by_uid VARCHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_vc_materials_room (room_code, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. Virtual Classroom Posts & Announcements
CREATE TABLE IF NOT EXISTS virtual_classroom_posts (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  author_id VARCHAR(64) NOT NULL,
  author_name VARCHAR(120) NOT NULL,
  author_role ENUM('student', 'teacher') NOT NULL DEFAULT 'student',
  content VARCHAR(1000) NOT NULL,
  badge VARCHAR(60) NOT NULL DEFAULT '',
  likes INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_vc_posts_room (room_code, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. Virtual Classroom Attendance
CREATE TABLE IF NOT EXISTS virtual_classroom_attendance (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  student_id VARCHAR(64) NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  grade VARCHAR(40) NOT NULL DEFAULT 'ป.4/1',
  status ENUM('present', 'late', 'excused') NOT NULL DEFAULT 'present',
  method ENUM('qr_scan', 'manual_teacher') NOT NULL DEFAULT 'qr_scan',
  bonus_points INT NOT NULL DEFAULT 10,
  recorded_by_uid VARCHAR(64) NOT NULL,
  session_date VARCHAR(20) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_vc_attendance_room (room_code, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. Virtual Classroom Live Poll Votes
CREATE TABLE IF NOT EXISTS virtual_classroom_poll_votes (
  id VARCHAR(128) NOT NULL PRIMARY KEY,
  room_code VARCHAR(20) NOT NULL,
  poll_id VARCHAR(64) NOT NULL,
  option_id VARCHAR(64) NOT NULL,
  voter_uid VARCHAR(64) NOT NULL,
  voter_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_vc_poll_voter (room_code, poll_id, voter_uid),
  INDEX idx_vc_poll_room (room_code, poll_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. Live Quiz & O-NET Battle Rooms
CREATE TABLE IF NOT EXISTS live_quiz_rooms (
  room_code VARCHAR(12) NOT NULL PRIMARY KEY,
  host_uid VARCHAR(64) NOT NULL,
  host_name VARCHAR(120) NOT NULL,
  title VARCHAR(140) NOT NULL,
  stage ENUM('lobby', 'question', 'reveal', 'podium') NOT NULL DEFAULT 'lobby',
  current_question_index INT NOT NULL DEFAULT 0,
  status ENUM('active', 'closed') NOT NULL DEFAULT 'active',
  platform_set VARCHAR(32) NOT NULL DEFAULT 'mixed',
  difficulty VARCHAR(24) NOT NULL DEFAULT 'all',
  question_count INT NOT NULL DEFAULT 5,
  question_ids_json TEXT NOT NULL,
  total_participants INT NOT NULL DEFAULT 0,
  final_top_winners_json TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 24. Live Quiz Participants
CREATE TABLE IF NOT EXISTS live_quiz_participants (
  room_code VARCHAR(12) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  avatar VARCHAR(16) NOT NULL DEFAULT '⚡',
  score INT NOT NULL DEFAULT 0,
  streak INT NOT NULL DEFAULT 0,
  last_answer_index INT NOT NULL DEFAULT -1,
  has_answered_first_question TINYINT(1) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (room_code, user_id),
  INDEX idx_live_part_score (room_code, score DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 25. Teacher Custom Battle Question Bank
CREATE TABLE IF NOT EXISTS battle_questions (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  platform ENUM('Scratch', 'Micro:bit') NOT NULL DEFAULT 'Scratch',
  difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'easy',
  title VARCHAR(200) NOT NULL,
  code_snippet VARCHAR(1500) NOT NULL DEFAULT '',
  options_json TEXT NOT NULL,
  correct_index INT NOT NULL DEFAULT 0,
  explanation VARCHAR(600) NOT NULL DEFAULT '',
  status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  created_by_uid VARCHAR(64) NOT NULL,
  created_by_name VARCHAR(120) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_battle_q_status (status, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 26. Team Battle Rooms
CREATE TABLE IF NOT EXISTS team_battle_rooms (
  room_code VARCHAR(12) NOT NULL PRIMARY KEY,
  host_uid VARCHAR(64) NOT NULL,
  host_name VARCHAR(120) NOT NULL,
  title VARCHAR(140) NOT NULL,
  stage ENUM('lobby', 'question', 'podium') NOT NULL DEFAULT 'lobby',
  current_question_index INT NOT NULL DEFAULT 0,
  current_phase ENUM('answering', 'buzzer', 'locked', 'revealed') NOT NULL DEFAULT 'answering',
  team_scores_json TEXT NOT NULL,
  active_buzz_team_id VARCHAR(20) NOT NULL DEFAULT '',
  active_buzz_student_name VARCHAR(120) NOT NULL DEFAULT '',
  status ENUM('active', 'closed') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 27. Team Battle Participants
CREATE TABLE IF NOT EXISTS team_battle_participants (
  room_code VARCHAR(12) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  team_id ENUM('red', 'blue', 'green', 'yellow') NOT NULL DEFAULT 'red',
  buzz_count INT NOT NULL DEFAULT 0,
  has_answered_first_question TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (room_code, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 28. Team Battle Fast-Buzzer Queue
CREATE TABLE IF NOT EXISTS team_battle_buzzes (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  room_code VARCHAR(12) NOT NULL,
  participant_id VARCHAR(64) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  team_id ENUM('red', 'blue', 'green', 'yellow') NOT NULL DEFAULT 'red',
  question_index INT NOT NULL DEFAULT 0,
  buzz_order_ms BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_team_buzzes_room (room_code, buzz_order_ms ASC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 29. Coder Kids Project 2570 Records
CREATE TABLE IF NOT EXISTS project2570_records (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  record_type VARCHAR(48) NOT NULL,
  activity_no TINYINT NOT NULL DEFAULT 1,
  title VARCHAR(200) NOT NULL,
  payload_json MEDIUMTEXT NOT NULL,
  status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  teacher_uid VARCHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_p2570_records_status (status, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 30. Coder Kids Project 2570 Satisfaction Surveys
CREATE TABLE IF NOT EXISTS project2570_surveys (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  respondent_name VARCHAR(120) NOT NULL,
  grade_room VARCHAR(40) NOT NULL DEFAULT 'ป.4/1',
  q1_content TINYINT NOT NULL DEFAULT 5,
  q2_coding_fun TINYINT NOT NULL DEFAULT 5,
  q3_safety_aware TINYINT NOT NULL DEFAULT 5,
  q4_tools_media TINYINT NOT NULL DEFAULT 5,
  q5_overall TINYINT NOT NULL DEFAULT 5,
  q6_search_present TINYINT NOT NULL DEFAULT 5,
  q7_digital_resources TINYINT NOT NULL DEFAULT 5,
  q8_self_learning TINYINT NOT NULL DEFAULT 5,
  favorite_activity TINYINT NOT NULL DEFAULT 1,
  suggestion VARCHAR(400) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_p2570_surveys_owner (owner_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 31. Coder Kids Project 2570 Student Behavior Self-Evaluations
CREATE TABLE IF NOT EXISTS project2570_behavior_evals (
  id VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  evaluator_role VARCHAR(24) NOT NULL DEFAULT 'student',
  student_name VARCHAR(120) NOT NULL,
  grade_room VARCHAR(40) NOT NULL DEFAULT 'ป.4/1',
  activity_no TINYINT NOT NULL DEFAULT 1,
  date_text VARCHAR(40) NOT NULL DEFAULT '',
  safe_usage TINYINT NOT NULL DEFAULT 4,
  ethics_copyright TINYINT NOT NULL DEFAULT 4,
  media_literacy TINYINT NOT NULL DEFAULT 4,
  digital_empathy TINYINT NOT NULL DEFAULT 4,
  discussion_participation TINYINT NOT NULL DEFAULT 4,
  discussion_reasoning TINYINT NOT NULL DEFAULT 4,
  notes VARCHAR(400) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_p2570_behavior_owner (owner_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 32. Coder Kids Project 2570 Digital Resource Access Logs
CREATE TABLE IF NOT EXISTS project2570_resource_logs (
  owner_id VARCHAR(64) NOT NULL PRIMARY KEY,
  student_name VARCHAR(120) NOT NULL,
  grade_room VARCHAR(40) NOT NULL DEFAULT 'ป.4/1',
  total_visits INT NOT NULL DEFAULT 0,
  unique_resources_count INT NOT NULL DEFAULT 0,
  visited_resources_json MEDIUMTEXT NOT NULL,
  last_resource_title VARCHAR(140) NOT NULL DEFAULT '',
  last_access_date_text VARCHAR(40) NOT NULL DEFAULT '',
  self_skill_access TINYINT NULL,
  self_skill_search TINYINT NULL,
  self_skill_apply TINYINT NULL,
  self_skill_self_learn TINYINT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 33. Global Classroom Policy (Teacher Controls & Pacing Notice)
CREATE TABLE IF NOT EXISTS classroom_policies (
  id VARCHAR(32) NOT NULL PRIMARY KEY,
  academic_year VARCHAR(10) NOT NULL DEFAULT '2569',
  guided_student_mode_default TINYINT(1) NOT NULL DEFAULT 0,
  locked_modules_json TEXT NOT NULL,
  hidden_labs_json TEXT NOT NULL,
  teacher_notice VARCHAR(300) NOT NULL DEFAULT '',
  pacing_label VARCHAR(120) NOT NULL DEFAULT '',
  status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  updated_by_uid VARCHAR(64) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 34. Automatic Browser/Device Local Storage Sync (Per-User Key-Value Backup)
CREATE TABLE IF NOT EXISTS user_local_kv (
  uid VARCHAR(64) NOT NULL,
  storage_key VARCHAR(120) NOT NULL,
  storage_value MEDIUMTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (uid, storage_key),
  INDEX idx_user_local_kv_updated (uid, updated_at DESC),
  CONSTRAINT fk_user_local_kv_user FOREIGN KEY (uid) REFERENCES users(uid) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
