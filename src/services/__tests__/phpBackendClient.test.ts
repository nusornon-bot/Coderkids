import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearPhpSession,
  getCurrentPhpUser,
  getPhpApiBase,
  getPhpAuthHeaders,
  getPhpAuthToken,
  isPhpAuthenticated,
  isPhpTeacher,
  mapPhpUserToUserProfile,
  onPhpAuthStateChanged,
  phpGetBattleQuestionById,
  phpGetClassroomPolicy,
  phpHasParticipantJoinedLiveRoom,
  phpRemoveUnstartedLiveParticipant,
  phpRemoveUnstartedTeamParticipant,
  phpResetLiveRoomScores,
  phpSaveClassroomPolicy,
  phpSaveVirtualClassroomPollVote,
  phpSubscribeClassroomPolicy,
  phpSubscribeVirtualClassroomPollVotes,
  setPhpSession,
  type PhpAuthUser,
} from '../phpBackendClient.ts';

const SAMPLE_TEACHER: PhpAuthUser = {
  uid: 'usr_teacher_1',
  email: 'teacher@school.ac.th',
  role: 'teacher',
  displayName: 'ครูบูรณ์',
  nickname: 'ครูบูรณ์',
  avatarEmoji: '🦊',
  avatarId: 'avatar_fox',
  avatarColor: 'indigo',
  grade: 'ครูผู้สอน',
  school: 'โรงเรียนอนุบาลนราธิวาส',
  studentId: 'T001',
  bio: 'ครูผู้สอนวิทยาการคำนวณ',
  motto: 'เรียนรู้ผ่านการลงมือทำ',
  codingLevel: 'Advanced',
  selectedTitle: 'Teacher Mentor',
  themeColor: 'indigo',
  enrolledClassroomCode: 'COD-2026',
  points: 1200,
  streakDays: 14,
  completedModulesCount: 4,
};

const SAMPLE_STUDENT: PhpAuthUser = {
  ...SAMPLE_TEACHER,
  uid: 'usr_student_1',
  email: 'student@school.ac.th',
  role: 'student',
  displayName: 'ด.ช. กวิน',
  grade: 'ป.5/1',
  codingLevel: 'Beginner',
};

describe('phpBackendClient session & API client helpers', () => {
  beforeEach(() => {
    clearPhpSession();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    clearPhpSession();
    vi.restoreAllMocks();
  });

  it('keeps auth session strictly in memory and never persists tokens in web storage', () => {
    const events: Array<string | null> = [];
    const unsub = onPhpAuthStateChanged((user) => events.push(user?.uid ?? null));

    expect(isPhpAuthenticated()).toBe(false);
    expect(getPhpAuthToken()).toBeNull();
    expect(getPhpAuthHeaders()).toEqual({});

    setPhpSession('tok_secret_123', SAMPLE_TEACHER);
    expect(isPhpAuthenticated()).toBe(true);
    expect(isPhpTeacher()).toBe(true);
    expect(getCurrentPhpUser()?.uid).toBe('usr_teacher_1');
    expect(getPhpAuthToken()).toBe('tok_secret_123');
    expect(getPhpAuthHeaders()).toEqual({ Authorization: 'Bearer tok_secret_123' });

    if (typeof localStorage !== 'undefined') {
      expect(JSON.stringify(localStorage)).not.toContain('tok_secret_123');
    }
    if (typeof sessionStorage !== 'undefined') {
      expect(JSON.stringify(sessionStorage)).not.toContain('tok_secret_123');
    }

    clearPhpSession();
    expect(isPhpAuthenticated()).toBe(false);
    expect(isPhpTeacher()).toBe(false);
    expect(events).toEqual([null, 'usr_teacher_1', null]);
    unsub();
  });

  it('maps PhpAuthUser into UserProfile with normalized teacher/student role', () => {
    const teacherProfile = mapPhpUserToUserProfile(SAMPLE_TEACHER);
    expect(teacherProfile.role).toBe('teacher');
    expect(teacherProfile.name).toBe('ครูบูรณ์');
    expect(teacherProfile.enrolledClassroomCode).toBe('COD-2026');

    const studentProfile = mapPhpUserToUserProfile(SAMPLE_STUDENT);
    expect(studentProfile.role).toBe('student');
    expect(studentProfile.grade).toBe('ป.5/1');
  });

  it('resolves default API base cleanly', () => {
    expect(getPhpApiBase()).toBe('/api');
  });

  it('calls new PHP endpoints with Bearer token for live battles, classroom policy, and poll votes', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/reset-scores')) {
        return new Response(JSON.stringify({ ok: true, resetCount: 12 }), { status: 200 });
      }
      if (url.includes('/participants/me')) {
        return new Response(JSON.stringify({ ok: true, joined: true, removed: true }), { status: 200 });
      }
      if (url.includes('/battle-questions/bq_1')) {
        return new Response(
          JSON.stringify({
            ok: true,
            question: {
              id: 'bq_1',
              platform: 'Scratch',
              difficulty: 'easy',
              title: 'Loop test',
              codeSnippet: 'repeat 4',
              options: ['A', 'B', 'C', 'D'],
              correctIndex: 1,
              explanation: '4 times',
              createdByName: 'ครูบูรณ์',
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('/classroom-policy')) {
        return new Response(
          JSON.stringify({
            ok: true,
            policy: {
              academicYear: '2569',
              guidedStudentModeDefault: true,
              lockedModules: ['module4'],
              hiddenLabs: [],
              teacherNotice: 'ส่งงานก่อนวันศุกร์',
              pacingLabel: 'สัปดาห์ที่ 4',
              status: 'active',
              updatedByUid: 'usr_teacher_1',
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('/poll-votes')) {
        return new Response(
          JSON.stringify({
            ok: true,
            votes: [
              {
                id: 'poll_1_usr_teacher_1',
                roomCode: 'COD-2026',
                pollId: 'poll_1',
                optionId: 'opt_a',
                voterUid: 'usr_teacher_1',
                voterName: 'ครูบูรณ์',
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    setPhpSession('tok_teacher_xyz', SAMPLE_TEACHER);

    expect(await phpResetLiveRoomScores('ab12')).toEqual({ ok: true, resetCount: 12 });
    expect(await phpHasParticipantJoinedLiveRoom('ab12')).toBe(true);
    expect(await phpRemoveUnstartedLiveParticipant('ab12')).toBe(true);
    expect(await phpRemoveUnstartedTeamParticipant('ab12')).toBe(true);

    const q = await phpGetBattleQuestionById('bq_1');
    expect(q?.title).toBe('Loop test');

    expect(
      await phpSaveClassroomPolicy({
        academicYear: '2569',
        guidedStudentModeDefault: true,
        lockedModules: ['module4'],
        hiddenLabs: [],
        teacherNotice: 'ส่งงานก่อนวันศุกร์',
        pacingLabel: 'สัปดาห์ที่ 4',
      })
    ).toBe(true);
    const policy = await phpGetClassroomPolicy();
    expect(policy?.academicYear).toBe('2569');

    let latestPolicy: any = null;
    const unsubPolicy = phpSubscribeClassroomPolicy((p) => {
      latestPolicy = p;
    });
    await new Promise((r) => setTimeout(r, 10));
    unsubPolicy();
    expect(latestPolicy?.teacherNotice).toBe('ส่งงานก่อนวันศุกร์');

    expect(
      await phpSaveVirtualClassroomPollVote({
        roomCode: 'cod-2026',
        pollId: 'poll_1',
        optionId: 'opt_a',
        voterName: 'ครูบูรณ์',
      })
    ).toBe(true);

    let latestVotes: any[] = [];
    const unsubVotes = phpSubscribeVirtualClassroomPollVotes('COD-2026', 'poll_1', (v) => {
      latestVotes = v;
    });
    await new Promise((r) => setTimeout(r, 10));
    unsubVotes();
    expect(latestVotes).toHaveLength(1);
    expect(latestVotes[0].optionId).toBe('opt_a');

    // Verify Bearer header was included
    const firstCallHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(firstCallHeaders?.Authorization).toBe('Bearer tok_teacher_xyz');
  });
});

describe('PHP + MySQL export package integrity contract', () => {
  const rootDir = path.resolve(__dirname, '../../..');
  const exportDir = path.join(rootDir, 'php-mysql-export');

  it('contains all required PHP + MySQL deployment and local development files', () => {
    const requiredFiles = [
      'config.example.php',
      'schema.sql',
      'router.php',
      '.htaccess',
      'README_DEPLOY_PHP_MYSQL.md',
      'lib/bootstrap.php',
      'api/index.php',
      'api/handlers/auth.php',
      'api/handlers/learning.php',
      'api/handlers/classroom_showcase.php',
      'api/handlers/battles_project2570.php',
      'api/handlers/ai.php',
    ];
    for (const rel of requiredFiles) {
      expect(fs.existsSync(path.join(exportDir, rel)), `Missing ${rel}`).toBe(true);
    }

    const configExample = fs.readFileSync(path.join(exportDir, 'config.example.php'), 'utf8');
    expect(configExample).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
  });

  it('defines every SQL table referenced by PHP handlers in schema.sql', () => {
    const schemaSql = fs.readFileSync(path.join(exportDir, 'schema.sql'), 'utf8');
    const definedTables = new Set(
      Array.from(schemaSql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-zA-Z0-9_]+)/gi)).map(
        (m) => m[1]
      )
    );
    expect(definedTables.size).toBe(34);

    const phpFiles = [
      'lib/bootstrap.php',
      'api/index.php',
      'api/handlers/auth.php',
      'api/handlers/learning.php',
      'api/handlers/classroom_showcase.php',
      'api/handlers/battles_project2570.php',
      'api/handlers/ai.php',
    ];
    const sqlPatterns = [
      /\bINSERT\s+INTO\s+([a-z][a-z0-9_]*)\b/gi,
      /\bDELETE\s+FROM\s+([a-z][a-z0-9_]*)\b/gi,
      /\bUPDATE\s+([a-z][a-z0-9_]*)\s+SET\b/gi,
      /\b(?:LEFT\s+|INNER\s+)?JOIN\s+([a-z][a-z0-9_]*)\b/gi,
      /\bSELECT\b[\s\S]{1,400}?\bFROM\s+([a-z][a-z0-9_]*)\b/gi,
    ];

    for (const rel of phpFiles) {
      const content = fs.readFileSync(path.join(exportDir, rel), 'utf8');
      for (const regex of sqlPatterns) {
        for (const match of content.matchAll(regex)) {
          const tbl = match[1].toLowerCase();
          expect(
            definedTables.has(tbl),
            `Table "${tbl}" referenced in ${rel} is missing from schema.sql`
          ).toBe(true);
        }
      }
    }
  });

  it('routes every Firestore service data function through isPhpBackendMode()', () => {
    const serviceSrc = fs.readFileSync(
      path.join(rootDir, 'src/services/firestoreService.ts'),
      'utf8'
    );
    const matches = Array.from(
      serviceSrc.matchAll(/export\s+(?:async\s+)?function\s+([a-zA-Z0-9_]+)\s*\(/g)
    );

    const utilityAllowList = new Set([
      'invalidateStudentsTelemetryCache',
      'isSafeUid',
      'getFirebaseAuthHeaders',
      'handleFirestoreError',
    ]);

    for (let i = 0; i < matches.length; i++) {
      const fnName = matches[i][1];
      if (utilityAllowList.has(fnName)) continue;
      const start = matches[i].index ?? 0;
      const end = matches[i + 1]?.index ?? serviceSrc.length;
      const body = serviceSrc.slice(start, end);
      expect(
        body.includes('isPhpBackendMode()'),
        `firestoreService.ts export "${fnName}" is missing an isPhpBackendMode() branch`
      ).toBe(true);
    }
  });
});
