import { describe, expect, it } from 'vitest';
import type { LeaderboardEntry, UserProfile } from '../../types/index.ts';
import {
  buildMergedLeaderboardEntries,
  computePointsGapToTop3,
  filterAndRankLeaderboardEntries,
  getStudentInitial,
} from '../leaderboardUtils.ts';

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'stu_1',
    name: 'ด.ช. ภีมพัฒน์ ใจดี',
    nickname: 'ภีม',
    studentId: 'CK-2569-101',
    avatarId: 'avatar_cat',
    avatarEmoji: '🐱',
    school: 'โรงเรียนอนุบาลนราธิวาส',
    grade: 'ประถมศึกษาปีที่ 4/1',
    bio: '',
    joinedDate: '2026-11-01',
    streakDays: 3,
    unlockedRewardIds: [],
    selectedTitle: 'นักคิดรุ่นเยาว์',
    points: 120,
    completedModulesCount: 2,
    role: 'student',
    enrolledClassroomCode: 'COD-2026',
    ...overrides,
  };
}

describe('leaderboardUtils', () => {
  it('extracts student initial safely across Thai prefixes, short names, and empty values', () => {
    expect(getStudentInitial('ด.ช. กวินท์ แสนดี')).toBe('ก');
    expect(getStudentInitial('ด.ญ. นิชา พัฒน์')).toBe('น');
    expect(getStudentInitial('Alex')).toBe('A');
    expect(getStudentInitial('ก')).toBe('ก');
    expect(getStudentInitial('')).toBe('👤');
  });

  it('uses real profile points & completedModulesCount and deduplicates current user against sheet profiles', () => {
    const active = makeProfile({
      id: 'student_peem',
      studentId: 'CK-2569-101',
      name: 'ด.ช. ภีมพัฒน์ ใจดี',
      points: 120,
      completedModulesCount: 2,
    });

    const sheetDuplicate = makeProfile({
      id: 'sheet_stu_1_CK-2569-101',
      studentId: 'CK-2569-101',
      name: 'ด.ช. ภีมพัฒน์ ใจดี',
      points: 95,
      completedModulesCount: 1,
    });

    const peer1 = makeProfile({
      id: 'sheet_stu_2_CK-2569-102',
      studentId: 'CK-2569-102',
      name: 'ด.ญ. กานดา สุขใจ',
      points: 340,
      completedModulesCount: 4,
      streakDays: 5,
    });

    const peer2 = makeProfile({
      id: 'sheet_stu_3_CK-2569-103',
      studentId: 'CK-2569-103',
      name: 'ด.ช. ปกรณ์ กล้าหาญ',
      points: 0,
      completedModulesCount: 0,
      streakDays: 1,
    });

    const admin = makeProfile({
      id: 'admin_teacher',
      role: 'admin',
      name: 'ครูนุสรณ์',
      points: 9999,
    });

    const merged = buildMergedLeaderboardEntries({
      initialEntries: [],
      profile: active,
      profiles: [sheetDuplicate, peer1, peer2, admin],
      currentUserPoints: 250,
      completedModulesCount: 3,
      sortBy: 'points',
    });

    expect(merged).toHaveLength(3);
    expect(merged.map((m) => m.studentId)).toEqual(['CK-2569-102', 'CK-2569-101', 'CK-2569-103']);
    expect(merged[0].points).toBe(340);
    expect(merged[0].completedModules).toBe(4);
    expect(merged[1].points).toBe(250);
    expect(merged[1].isCurrentUser).toBe(true);
    expect(merged[2].points).toBe(0);
    expect(merged[2].completedModules).toBe(0);
  });

  it('merges Cloud Firestore publicLeaderboard entries without duplicating active user or Google Sheet peers', () => {
    const active = makeProfile({
      id: 'firebase_uid_peem',
      studentId: 'CK-2569-101',
      name: 'ด.ช. ภีมพัฒน์ ใจดี',
      points: 310,
      completedModulesCount: 3,
    });

    const cloudEntries: LeaderboardEntry[] = [
      {
        id: 'firebase_uid_peem',
        studentName: 'ด.ช. ภีมพัฒน์ ใจดี',
        nickname: 'ภีม',
        avatarColor: 'bg-indigo-500',
        avatarEmoji: '🐱',
        grade: 'ประถมศึกษาปีที่ 4/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        badgeTitle: 'นักคิดรุ่นเยาว์',
        points: 280,
        completedModules: 2,
        streakDays: 3,
        isCurrentUser: true,
      },
      {
        id: 'firebase_uid_kanda',
        studentName: 'ด.ญ. กานดา สุขใจ',
        nickname: 'กานดา',
        avatarColor: 'bg-emerald-500',
        avatarEmoji: '🦊',
        grade: 'ประถมศึกษาปีที่ 4/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        badgeTitle: 'ผู้พิทักษ์ไซเบอร์',
        points: 420,
        completedModules: 4,
        streakDays: 6,
        isCurrentUser: false,
      },
      {
        id: 'firebase_uid_new_peer',
        studentName: 'ด.ช. ธีรภัทร ข้ามอุปกรณ์',
        nickname: 'ธีร์',
        avatarColor: 'bg-amber-500',
        avatarEmoji: '🚀',
        grade: 'ประถมศึกษาปีที่ 5/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        badgeTitle: 'ดาวรุ่ง',
        points: 195,
        completedModules: 2,
        streakDays: 4,
        isCurrentUser: false,
      },
    ];

    const sheetPeerKanda = makeProfile({
      id: 'sheet_kanda',
      studentId: 'CK-2569-102',
      name: 'ด.ญ. กานดา สุขใจ',
      points: 340,
      completedModulesCount: 3,
      streakDays: 5,
    });

    const merged = buildMergedLeaderboardEntries({
      initialEntries: [],
      cloudEntries,
      profile: active,
      profiles: [sheetPeerKanda],
      currentUserPoints: 310,
      completedModulesCount: 3,
      sortBy: 'points',
    });

    expect(merged).toHaveLength(3);
    expect(merged.map((m) => m.studentName)).toEqual([
      'ด.ญ. กานดา สุขใจ',
      'ด.ช. ภีมพัฒน์ ใจดี',
      'ด.ช. ธีรภัทร ข้ามอุปกรณ์',
    ]);
    // Keeps highest score across Cloud + Sheet and preserves Sheet studentId
    expect(merged[0].points).toBe(420);
    expect(merged[0].studentId).toBe('CK-2569-102');
    // Active user retains live points and isCurrentUser flag without duplication
    expect(merged[1].points).toBe(310);
    expect(merged[1].isCurrentUser).toBe(true);
    // Cloud-only cross-device peer is included
    expect(merged[2].points).toBe(195);
  });

  it('displays and ranks all zero-PII Cloud Firestore classmates when profiles list is empty', () => {
    const verifiedStudent = makeProfile({
      id: 'student_10894',
      studentId: '10894',
      name: 'พณสร ไทยจินดา',
      grade: 'ป.5/5',
      points: 65,
      completedModulesCount: 0,
      streakDays: 1,
    });

    const cloudClassmates: LeaderboardEntry[] = [
      {
        id: 'uid_self',
        studentName: 'พณสร ไทยจินดา',
        nickname: 'พณสร',
        avatarColor: 'bg-indigo-500',
        avatarEmoji: '🐱',
        grade: 'ป.5/5',
        school: 'อนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        badgeTitle: 'นักประดิษฐ์รุ่นเยาว์',
        points: 65,
        completedModules: 0,
        streakDays: 1,
        isCurrentUser: true,
      },
      {
        id: 'uid_peer_1',
        studentName: 'ด.ญ. นารีรัตน์ วงศ์ดี',
        nickname: 'นารี',
        avatarColor: 'bg-emerald-500',
        avatarEmoji: '🦊',
        grade: 'ป.5/5',
        school: 'อนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        badgeTitle: 'นักคิดรุ่นเยาว์',
        points: 240,
        completedModules: 3,
        streakDays: 4,
        isCurrentUser: false,
      },
      {
        id: 'uid_peer_2',
        studentName: 'ด.ช. กิตติพงศ์ ใจกล้า',
        nickname: 'กิตติ',
        avatarColor: 'bg-amber-500',
        avatarEmoji: '🤖',
        grade: 'ป.4/2',
        school: 'อนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        badgeTitle: 'นักคิดรุ่นเยาว์',
        points: 180,
        completedModules: 2,
        streakDays: 2,
        isCurrentUser: false,
      },
      {
        id: 'uid_peer_3',
        studentName: 'ด.ญ. พิมพ์ชนก แสงใส',
        nickname: 'พิมพ์',
        avatarColor: 'bg-indigo-500',
        avatarEmoji: '🌟',
        grade: 'ป.6/1',
        school: 'อนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        badgeTitle: 'นักคิดรุ่นเยาว์',
        points: 30,
        completedModules: 0,
        streakDays: 1,
        isCurrentUser: false,
      },
    ];

    const merged = buildMergedLeaderboardEntries({
      initialEntries: [],
      cloudEntries: cloudClassmates,
      profile: verifiedStudent,
      profiles: [],
      currentUserPoints: 65,
      completedModulesCount: 0,
      sortBy: 'points',
    });

    expect(merged).toHaveLength(4);
    expect(merged.map((m) => m.studentName)).toEqual([
      'ด.ญ. นารีรัตน์ วงศ์ดี',
      'ด.ช. กิตติพงศ์ ใจกล้า',
      'พณสร ไทยจินดา',
      'ด.ญ. พิมพ์ชนก แสงใส',
    ]);
    expect(merged.filter((m) => m.isCurrentUser)).toHaveLength(1);
    expect(merged[2].isCurrentUser).toBe(true);
  });

  it('filters by period (weekly streak & school/grade room), grade level, classroom, and search query', () => {
    const entries: LeaderboardEntry[] = [
      {
        id: '1',
        studentName: 'ด.ญ. กานดา',
        studentId: '101',
        avatarColor: 'bg-indigo-500',
        grade: 'ประถมศึกษาปีที่ 4/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        badgeTitle: 'A',
        points: 300,
        completedModules: 4,
        streakDays: 4,
      },
      {
        id: '2',
        studentName: 'ด.ช. ธนา',
        studentId: '102',
        avatarColor: 'bg-indigo-500',
        grade: 'ประถมศึกษาปีที่ 5/2',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: 'CK-P4-02',
        badgeTitle: 'B',
        points: 200,
        completedModules: 2,
        streakDays: 1,
      },
      {
        id: '3',
        studentName: 'ด.ช. ภีม',
        studentId: '103',
        avatarColor: 'bg-indigo-600',
        grade: 'ป.4/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        classroomCode: 'COD-2026',
        badgeTitle: 'C',
        points: 150,
        completedModules: 2,
        streakDays: 1,
        isCurrentUser: true,
      },
    ];

    const weekly = filterAndRankLeaderboardEntries(entries, {
      selectedGrade: 'all',
      selectedClassroomCode: 'all',
      filterPeriod: 'weekly',
      searchQuery: '',
      currentUserGrade: 'ประถมศึกษาปีที่ 4/1',
      currentUserSchool: 'โรงเรียนอนุบาลนราธิวาส',
    });
    expect(weekly.map((e) => e.id)).toEqual(['1', '3']);
    expect(weekly.map((e) => e.rank)).toEqual([1, 2]);

    const sameRoom = filterAndRankLeaderboardEntries(entries, {
      selectedGrade: 'all',
      selectedClassroomCode: 'all',
      filterPeriod: 'school',
      searchQuery: '',
      currentUserGrade: 'ประถมศึกษาปีที่ 4/1',
      currentUserSchool: 'โรงเรียนอนุบาลนราธิวาส',
    });
    expect(sameRoom.map((e) => e.id)).toEqual(['1', '3']);

    const p5Only = filterAndRankLeaderboardEntries(entries, {
      selectedGrade: 'p5',
      selectedClassroomCode: 'all',
      filterPeriod: 'all',
      searchQuery: '',
    });
    expect(p5Only.map((e) => e.id)).toEqual(['2']);
  });

  it('computes exact points gap to pass Top 3 only when ranked > 3 and sorting by points', () => {
    const top3: LeaderboardEntry = {
      id: '3',
      studentName: 'Top3',
      avatarColor: 'bg-indigo-500',
      grade: 'ป.4/1',
      school: 'School',
      badgeTitle: 'B',
      points: 200,
      completedModules: 3,
    };

    expect(
      computePointsGapToTop3({
        userRank: 4,
        top3,
        currentUserPoints: 185,
        sortBy: 'points',
      })
    ).toBe(16);

    expect(
      computePointsGapToTop3({
        userRank: 4,
        top3: { ...top3, points: 0 },
        currentUserPoints: 0,
        sortBy: 'points',
      })
    ).toBe(1);

    expect(
      computePointsGapToTop3({
        userRank: 2,
        top3,
        currentUserPoints: 250,
        sortBy: 'points',
      })
    ).toBeNull();

    expect(
      computePointsGapToTop3({
        userRank: 4,
        top3,
        currentUserPoints: 185,
        sortBy: 'streak',
      })
    ).toBeNull();
  });

  it('merges Cloud Auth prefix (เด็กชาย) and Google Sheets prefix (ด.ช.) into a single Leaderboard entry', () => {
    const active = makeProfile({
      id: 'stu_me',
      studentId: '101',
      name: 'ด.ญ. นิชา พัฒน์',
      points: 100,
    });
    const sheetPeer = makeProfile({
      id: 'sheet_peer_1',
      studentId: '102',
      name: 'ด.ช. ธนากร ใจดี',
      points: 200,
      completedModulesCount: 1,
    });
    const cloudEntries: LeaderboardEntry[] = [
      {
        id: 'firebase_uid_thanakorn',
        studentName: 'เด็กชายธนากร ใจดี',
        nickname: 'กร',
        avatarColor: 'bg-indigo-500',
        grade: 'ประถมศึกษาปีที่ 5/1',
        school: 'โรงเรียนอนุบาลนราธิวาส',
        badgeTitle: 'ยอดนักคิด',
        points: 3900,
        completedModules: 2,
        streakDays: 4,
      },
    ];

    const merged = buildMergedLeaderboardEntries({
      initialEntries: [],
      cloudEntries,
      profile: active,
      profiles: [sheetPeer],
      currentUserPoints: 100,
      completedModulesCount: 1,
      sortBy: 'points',
    });

    expect(merged).toHaveLength(2);
    expect(merged[0].points).toBe(3900);
    expect(merged[0].studentId).toBe('102');
  });
});

