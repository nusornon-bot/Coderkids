import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  buildAdminBackupBundle,
  buildBatchQrPassSheetHtml,
  buildPorPor5RecordsFromParsedRows,
  executeAcademicYearRollover,
  generateStudentRosterCsvTemplate,
  loadAcademicYearArchives,
  parseStudentRosterCsv,
  previewAcademicYearRollover,
  restoreAdminBackupBundle,
  validateAdminBackupJson,
} from '../classroomOperations.ts';
import { getSavedPorPor5Map, savePorPor5Records } from '../porPor5SyncStore.ts';
import { loadClassroomPolicy, saveClassroomPolicyLocal, DEFAULT_CLASSROOM_POLICY } from '../classroomPolicyStore.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
}

describe('classroomOperations', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('generates UTF-8 BOM CSV template and parses Thai/English CSV rosters cleanly', () => {
    const template = generateStudentRosterCsvTemplate();
    expect(template.startsWith('\uFEFF')).toBe(true);

    const parsed = parseStudentRosterCsv(template);
    expect(parsed.students).toHaveLength(4);
    expect(parsed.students[0].studentId).toBe('6904101');
    expect(parsed.students[0].grade).toBe('ป.4');
    expect(parsed.students[0].room).toBe('4/1');
    expect(parsed.students[0].gradeRoom).toBe('ป.4/1');
    expect(parsed.students[3].grade).toBe('ป.6');
  });

  it('deduplicates duplicate student IDs and builds merged PorPor 5 records', () => {
    const csv = [
      'รหัสนักเรียน,ชื่อ-นามสกุล,ชื่อเล่น,ชั้น/ห้อง',
      'CK-401,ด.ช. กวินทร์ แสนดี,วิน,ป.4/2',
      'CK-401,ด.ช. ซ้ำ รหัส,ซ้ำ,ป.4/2',
      'CK-501,ด.ญ. นลิน วงศ์สว่าง,นลิน,ป.5/1',
    ].join('\n');

    const parsed = parseStudentRosterCsv(csv);
    expect(parsed.students).toHaveLength(2);
    expect(parsed.skippedRows).toBe(1);

    const firstMerge = buildPorPor5RecordsFromParsedRows(parsed.students, []);
    expect(firstMerge.addedCount).toBe(2);
    expect(firstMerge.updatedCount).toBe(0);
    expect(firstMerge.merged).toHaveLength(2);

    const secondMerge = buildPorPor5RecordsFromParsedRows(parsed.students, firstMerge.merged);
    expect(secondMerge.addedCount).toBe(0);
    expect(secondMerge.updatedCount).toBe(2);
  });

  it('builds printable A4 batch QR pass HTML with cut lines and QR images', async () => {
    const html = await buildBatchQrPassSheetHtml({
      students: [
        { studentId: '6904101', name: 'ด.ช. กวินทร์ แสนดี', gradeRoom: 'ป.4/1' },
        { studentId: '6905101', name: 'ด.ญ. นลินทิพย์ วงศ์สว่าง', gradeRoom: 'ป.5/1' },
      ],
      roomCode: 'COD-2026',
      academicYear: '2569',
    });

    expect(html).toContain('CODER KIDS');
    expect(html).toContain('6904101');
    expect(html).toContain('6905101');
    expect(html).toContain('data:image/png;base64,');
    expect(html).toContain('qr-grid');
  });

  it('previews and executes academic year rollover while archiving previous records', () => {
    const parsed = parseStudentRosterCsv(generateStudentRosterCsvTemplate());
    const { merged } = buildPorPor5RecordsFromParsedRows(parsed.students, []);

    const preview = previewAcademicYearRollover(merged, '2569', '2570');
    expect(preview.promoteP4ToP5).toBe(2);
    expect(preview.promoteP5ToP6).toBe(1);
    expect(preview.graduateP6ToAlumni).toBe(1);
    expect(preview.totalAffected).toBe(4);

    const result = executeAcademicYearRollover({
      records: merged,
      fromYear: '2569',
      toYear: '2570',
    });

    expect(result.promotedRecords).toHaveLength(3);
    expect(result.graduatedRecords).toHaveLength(1);
    expect(result.promotedRecords.filter((r) => r.gradeLevelTag === 'ป.5')).toHaveLength(2);
    expect(result.promotedRecords.filter((r) => r.gradeLevelTag === 'ป.6')).toHaveLength(1);

    const archives = loadAcademicYearArchives();
    expect(archives).toHaveLength(1);
    expect(archives[0].academicYear).toBe('2569');
    expect(archives[0].graduatedStudents).toHaveLength(1);
    expect(archives[0].allRecordsSnapshot).toHaveLength(4);
  });

  it('builds, validates, and restores an admin JSON backup bundle', () => {
    saveClassroomPolicyLocal({
      ...DEFAULT_CLASSROOM_POLICY,
      academicYear: '2570',
      lockedModules: ['examArena'],
      teacherNotice: 'สอบกลางภาค',
    });
    const parsed = parseStudentRosterCsv(generateStudentRosterCsvTemplate());
    const { merged } = buildPorPor5RecordsFromParsedRows(parsed.students, []);
    savePorPor5Records(merged);

    const bundle = buildAdminBackupBundle();
    const rawJson = JSON.stringify(bundle);

    expect(validateAdminBackupJson('{"bad":true}').valid).toBe(false);
    const validated = validateAdminBackupJson(rawJson);
    expect(validated.valid).toBe(true);
    expect(validated.summary?.academicYear).toBe('2570');
    expect(validated.summary?.porPor5Count).toBe(4);

    localStorage.clear();
    expect(getSavedPorPor5Map().size).toBe(0);

    const restoreRes = restoreAdminBackupBundle(validated.bundle!);
    expect(restoreRes.restoredPorPor5Count).toBe(4);
    expect(loadClassroomPolicy().academicYear).toBe('2570');
    expect(loadClassroomPolicy().lockedModules).toEqual(['examArena']);
    expect(getSavedPorPor5Map().size).toBe(4);
  });
});
