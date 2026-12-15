import { describe, expect, it } from 'vitest';
import {
  computePorPor5AggregateStats,
  formatStudentDisplayName,
  getCompetencyQualityMeta,
  matchesFlexibleSearch,
  normalizeThaiSearchText,
  parseThaiGradeAndRoom,
  sanitizeStudentNickname,
  sortThaiRoomLabels,
} from '../studentSearchUtils.ts';
import { parseGradeAndRoom } from '../porPor5SyncStore.ts';
import {
  filterAndRankLeaderboardEntries,
  normalizeGradeBucket,
} from '../leaderboardUtils.ts';

describe('studentSearchUtils', () => {
  describe('normalizeThaiSearchText', () => {
    it('converts Thai numerals and normalizes grade prefixes and slashes', () => {
      expect(normalizeThaiSearchText('ประถมศึกษาปีที่ ๔ / ๒')).toBe('ป.4/2');
      expect(normalizeThaiSearchText('ป. 5 / 5')).toBe('ป.5/5');
      expect(normalizeThaiSearchText('  ๔/๒  ')).toBe('4/2');
    });
  });

  describe('parseThaiGradeAndRoom & parseGradeAndRoom', () => {
    it('does not confuse room numbers with grade levels (regression test for ป.4/5, ป.4/6, ป.5/6, ป.5/4, ป.6/4)', () => {
      expect(parseThaiGradeAndRoom('ป.4/5')).toEqual({
        gradeLevelTag: 'ป.4',
        gradeBucket: 'p4',
        room: '4/5',
        fullGradeText: 'ป.4/5',
      });
      expect(parseThaiGradeAndRoom('ป.4/6')).toEqual({
        gradeLevelTag: 'ป.4',
        gradeBucket: 'p4',
        room: '4/6',
        fullGradeText: 'ป.4/6',
      });
      expect(parseThaiGradeAndRoom('ป.5/4')).toEqual({
        gradeLevelTag: 'ป.5',
        gradeBucket: 'p5',
        room: '5/4',
        fullGradeText: 'ป.5/4',
      });
      expect(parseThaiGradeAndRoom('ป.5/6')).toEqual({
        gradeLevelTag: 'ป.5',
        gradeBucket: 'p5',
        room: '5/6',
        fullGradeText: 'ป.5/6',
      });
      expect(parseThaiGradeAndRoom('ป.6/4')).toEqual({
        gradeLevelTag: 'ป.6',
        gradeBucket: 'p6',
        room: '6/4',
        fullGradeText: 'ป.6/4',
      });

      // Verify porPor5SyncStore.parseGradeAndRoom uses the same accurate parser
      expect(parseGradeAndRoom('ป.4/5')).toEqual({
        gradeLevelTag: 'ป.4',
        room: '4/5',
        fullGradeText: 'ป.4/5',
      });
      expect(parseGradeAndRoom('ป.5/6')).toEqual({
        gradeLevelTag: 'ป.5',
        room: '5/6',
        fullGradeText: 'ป.5/6',
      });
    });

    it('supports Thai digits, hyphen notation, and full Thai wording', () => {
      expect(parseThaiGradeAndRoom('๔/๒')).toMatchObject({
        gradeLevelTag: 'ป.4',
        room: '4/2',
        fullGradeText: 'ป.4/2',
      });
      expect(parseThaiGradeAndRoom('4-2')).toMatchObject({
        gradeLevelTag: 'ป.4',
        room: '4/2',
        fullGradeText: 'ป.4/2',
      });
      expect(parseThaiGradeAndRoom('ประถมศึกษาปีที่ 5 ห้อง 3')).toMatchObject({
        gradeLevelTag: 'ป.5',
        room: '5/3',
        fullGradeText: 'ป.5/3',
      });
      expect(parseThaiGradeAndRoom('ป.6')).toMatchObject({
        gradeLevelTag: 'ป.6',
        room: '6/1',
        fullGradeText: 'ป.6/1',
      });
    });
  });

  describe('matchesFlexibleSearch', () => {
    it('matches flexible Thai grade/room queries and multi-token search', () => {
      const fields = ['พณสร ไทยจินดา', '10894', 'อนุบาลนราธิวาส'];
      const gradeFields = ['ป.5/5'];

      expect(matchesFlexibleSearch('5/5', fields, gradeFields)).toBe(true);
      expect(matchesFlexibleSearch('ป.5/5', fields, gradeFields)).toBe(true);
      expect(matchesFlexibleSearch('5-5', fields, gradeFields)).toBe(true);
      expect(matchesFlexibleSearch('๕/๕', fields, gradeFields)).toBe(true);
      expect(matchesFlexibleSearch('ห้อง 5', fields, gradeFields)).toBe(true);
      expect(matchesFlexibleSearch('ป.5 ไทยจินดา', fields, gradeFields)).toBe(true);
      expect(matchesFlexibleSearch('4/2', fields, gradeFields)).toBe(false);
    });

    it('matches 4/2 against ประถมศึกษาปีที่ 4/2 and ป.4 ห้อง 2', () => {
      expect(matchesFlexibleSearch('4/2', ['ด.ช. กิตติ'], ['ประถมศึกษาปีที่ 4/2'])).toBe(true);
      expect(matchesFlexibleSearch('4/2', ['ด.ช. กิตติ'], ['ป.4 ห้อง 2'])).toBe(true);
      expect(matchesFlexibleSearch('ประถมศึกษาปีที่ 4/2', ['ด.ช. กิตติ'], ['ป.4/2'])).toBe(true);
    });

    it('matches Thai student title aliases (ด.ช. <-> เด็กชาย, ด.ญ. <-> เด็กหญิง) and grades 1–6 rooms', () => {
      expect(matchesFlexibleSearch('ด.ช. พร', ['เด็กชาย พรชัย ใจดี'], ['ป.6/2'])).toBe(true);
      expect(matchesFlexibleSearch('ด.ช.พร', ['เด็กชาย พรชัย ใจดี'], ['ป.6/2'])).toBe(true);
      expect(matchesFlexibleSearch('เด็กหญิง กานดา', ['ด.ญ. กานดา รักธรรมชาติ'], ['ชั้นประถมศึกษาปีที่ 2/1'])).toBe(true);
      expect(matchesFlexibleSearch('2-1', ['ด.ญ. กานดา'], ['ชั้นประถมศึกษาปีที่ 2/1'])).toBe(true);
      expect(matchesFlexibleSearch('ป.2/1', ['ด.ญ. กานดา'], ['ชั้นประถมศึกษาปีที่ 2/1'])).toBe(true);
    });
  });

  describe('sortThaiRoomLabels', () => {
    it('sorts rooms naturally by numeric order', () => {
      expect(sortThaiRoomLabels(['ป.4/10', 'ป.5/1', 'ป.4/2', 'ป.4/1'])).toEqual([
        'ป.4/1',
        'ป.4/2',
        'ป.4/10',
        'ป.5/1',
      ]);
    });
  });

  describe('computePorPor5AggregateStats', () => {
    it('returns all zeros for an empty filtered list (never falls back to unfiltered counts)', () => {
      const stats = computePorPor5AggregateStats([]);
      expect(stats).toEqual({
        count: 0,
        averageScore: 0,
        passedCount: 0,
        passRate: 0,
        avgRubricScore: '0.00',
        countGrade4: 0,
        countGrade35: 0,
        countGrade2to3: 0,
        countGrade1: 0,
        pctGrade4: 0,
        pctGrade35: 0,
        pctGrade2to3: 0,
        pctGrade1: 0,
        avgPdpaPct: 0,
        avgLogicPct: 0,
        avgCodingPct: 0,
        avgShowcasePct: 0,
      });
    });

    it('accurately separates all 4 grade distribution buckets including <50 (ควรปรับปรุง)', () => {
      const stats = computePorPor5AggregateStats([
        {
          totalScore: 88,
          rubricAvg: 3.75,
          status: 'ผ่านเกณฑ์',
          pdpaScore: 22,
          logicScore: 22,
          codingScore: 26,
          showcaseScore: 18,
        },
        {
          totalScore: 76,
          rubricAvg: 3.0,
          status: 'ผ่านเกณฑ์',
          pdpaScore: 20,
          logicScore: 18,
          codingScore: 22,
          showcaseScore: 16,
        },
        {
          totalScore: 60,
          rubricAvg: 2.5,
          status: 'ผ่านเกณฑ์',
          pdpaScore: 15,
          logicScore: 15,
          codingScore: 18,
          showcaseScore: 12,
        },
        {
          totalScore: 20,
          rubricAvg: 1.0,
          status: 'ปรับปรุง',
          pdpaScore: 5,
          logicScore: 5,
          codingScore: 6,
          showcaseScore: 4,
        },
      ]);

      expect(stats.count).toBe(4);
      expect(stats.passedCount).toBe(3);
      expect(stats.passRate).toBe(75);
      expect(stats.averageScore).toBe(61);
      expect(stats.avgRubricScore).toBe('2.56');
      expect(stats.countGrade4).toBe(1);
      expect(stats.countGrade35).toBe(1);
      expect(stats.countGrade2to3).toBe(1);
      expect(stats.countGrade1).toBe(1);
      expect(stats.pctGrade4 + stats.pctGrade35 + stats.pctGrade2to3 + stats.pctGrade1).toBe(100);
    });
  });

  describe('getCompetencyQualityMeta', () => {
    it('returns honest quality labels based on student count and percentage', () => {
      expect(getCompetencyQualityMeta(0, 0).label).toBe('ไม่มีข้อมูล');
      expect(getCompetencyQualityMeta(0, 10).label).toBe('ควรปรับปรุง');
      expect(getCompetencyQualityMeta(55, 10).label).toBe('ผ่านเกณฑ์');
      expect(getCompetencyQualityMeta(74, 10).label).toBe('ดี');
      expect(getCompetencyQualityMeta(85, 10).label).toBe('ดีเยี่ยม');
    });
  });

  describe('leaderboardUtils grade bucket & search accuracy', () => {
    it('buckets ป.5/4 into p5, ป.6/4 into p6, and ป.4/5 into p4 without misclassification', () => {
      expect(normalizeGradeBucket('ป.5/4')).toBe('p5');
      expect(normalizeGradeBucket('ป.6/4')).toBe('p6');
      expect(normalizeGradeBucket('ป.4/5')).toBe('p4');
      expect(normalizeGradeBucket('ป.4/6')).toBe('p4');
    });

    it('matches room queries like 4/2 in leaderboard search', () => {
      const entries = [
        {
          id: 'u1',
          studentName: 'ด.ช. ภูมิ',
          nickname: 'ภูมิ',
          studentId: '10001',
          avatarColor: 'bg-indigo-500',
          avatarEmoji: '🐱',
          grade: 'ป.4/2',
          school: 'อนุบาลนราธิวาส',
          classroomCode: 'COD-2026',
          badgeTitle: 'นักคิดสร้างสรรค์',
          points: 320,
          completedModules: 2,
          streakDays: 3,
          isCurrentUser: false,
        },
        {
          id: 'u2',
          studentName: 'ด.ญ. น้ำใส',
          nickname: 'น้ำใส',
          studentId: '10002',
          avatarColor: 'bg-amber-500',
          avatarEmoji: '🦊',
          grade: 'ป.5/4',
          school: 'อนุบาลนราธิวาส',
          classroomCode: 'COD-2026',
          badgeTitle: 'ระดับผู้เชี่ยวชาญ',
          points: 450,
          completedModules: 3,
          streakDays: 5,
          isCurrentUser: false,
        },
      ];

      const res42 = filterAndRankLeaderboardEntries(entries, {
        selectedGrade: 'all',
        selectedClassroomCode: 'all',
        filterPeriod: 'all',
        searchQuery: '4/2',
      });
      expect(res42).toHaveLength(1);
      expect(res42[0].studentName).toBe('ด.ช. ภูมิ');

      const resP5 = filterAndRankLeaderboardEntries(entries, {
        selectedGrade: 'p5',
        selectedClassroomCode: 'all',
        filterPeriod: 'all',
        searchQuery: '',
      });
      expect(resP5).toHaveLength(1);
      expect(resP5[0].studentName).toBe('ด.ญ. น้ำใส');
    });
  });

  describe('sanitizeStudentNickname & formatStudentDisplayName', () => {
    it('strips Google-generated prefix+first-name nicknames that duplicate the student name', () => {
      expect(sanitizeStudentNickname('เด็กชาย นรบดี ขุนจันทร์', 'เด็กชายนรบดี')).toBe('');
      expect(sanitizeStudentNickname('เด็กชาย มูฮัมหมัดนาซรี อาแว', 'เด็กชายมูฮัมหมัดนาซรี')).toBe('');
      expect(sanitizeStudentNickname('เด็กหญิง กานดา รักดี', 'ด.ญ.กานดา')).toBe('');
      expect(sanitizeStudentNickname('เด็กชาย นรบดี ขุนจันทร์', 'นรบดี')).toBe('');
      expect(sanitizeStudentNickname('เด็กชาย นรบดี ขุนจันทร์', 'เด็กชาย นรบดี ขุนจันทร์')).toBe('');
      expect(formatStudentDisplayName('เด็กชาย นรบดี ขุนจันทร์', 'เด็กชายนรบดี')).toBe(
        'เด็กชาย นรบดี ขุนจันทร์'
      );
      expect(formatStudentDisplayName('เด็กชาย มูฮัมหมัดนาซรี อาแว', 'เด็กชายมูฮัมหมัดนาซรี')).toBe(
        'เด็กชาย มูฮัมหมัดนาซรี อาแว'
      );
    });

    it('strips placeholder labels and numeric student IDs', () => {
      expect(sanitizeStudentNickname('เด็กชาย นรบดี ขุนจันทร์', 'ผู้เรียนปัจจุบัน')).toBe('');
      expect(sanitizeStudentNickname('เด็กชาย นรบดี ขุนจันทร์', '11858')).toBe('');
    });

    it('preserves genuine distinct nicknames', () => {
      expect(sanitizeStudentNickname('เด็กชาย นรบดี ขุนจันทร์', 'ภีม')).toBe('ภีม');
      expect(sanitizeStudentNickname('ด.ช. ภัทรพล เจริญศิลป์', 'ภัทร')).toBe('ภัทร');
      expect(formatStudentDisplayName('ด.ช. ภัทรพล เจริญศิลป์', 'ภัทร')).toBe(
        'ด.ช. ภัทรพล เจริญศิลป์ (ภัทร)'
      );
    });
  });
});
