import QRCode from 'qrcode';
import {
  PorPor5StudentRecord,
  getSavedPorPor5Map,
  parseGradeAndRoom,
  recalculateFromIndicators,
  savePorPor5Records,
} from './porPor5SyncStore.ts';
import {
  ClassroomPolicyConfig,
  loadClassroomPolicy,
  normalizeClassroomPolicy,
  saveClassroomPolicyLocal,
} from './classroomPolicyStore.ts';
import { escapePrintHtml, formatThaiPrintDate } from './printDocument.ts';

// ---------------------------------------------------------------------------
// 1. Batch CSV / TSV Student Roster Import & Template Generator
// ---------------------------------------------------------------------------
export interface ParsedRosterStudentRow {
  studentId: string;
  name: string;
  nickname: string;
  grade: 'ป.4' | 'ป.5' | 'ป.6';
  room: string;
  gradeRoom: string;
}

export interface CsvRosterParseResult {
  students: ParsedRosterStudentRow[];
  skippedRows: number;
  warnings: string[];
}

export function generateStudentRosterCsvTemplate(): string {
  const header = 'รหัสนักเรียน,ชื่อ-นามสกุล,ชื่อเล่น,ชั้น/ห้อง';
  const rows = [
    '6904101,ด.ช. กวินทร์ แสนดี,วิน,ป.4/1',
    '6904102,ด.ญ. นลินทิพย์ วงศ์สว่าง,นลิน,ป.4/1',
    '6905101,ด.ช. อิทธิกร วารินทร์,อิฐ,ป.5/1',
    '6906101,ด.ญ. กานต์พิชชา สุขสมบูรณ์,กานต์,ป.6/1',
  ];
  return `\uFEFF${header}\n${rows.join('\n')}\n`;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cols: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cols.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cols.push(current.trim());
  return cols;
}

export function parseStudentRosterCsv(
  rawText: string,
  defaultGradeRoom: string = 'ป.4/1'
): CsvRosterParseResult {
  const cleaned = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { students: [], skippedRows: 0, warnings: ['ไม่พบข้อมูลรายชื่อในไฟล์หรือข้อความ'] };
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { students: [], skippedRows: 0, warnings: ['ไม่พบแถวข้อมูล'] };
  }

  const firstLine = lines[0];
  const delimiter = firstLine.includes('\t') ? '\t' : ',';
  const firstCols = splitCsvLine(firstLine, delimiter).map((c) => c.toLowerCase());

  const looksLikeHeader = firstCols.some(
    (c) =>
      c.includes('รหัส') ||
      c.includes('student') ||
      c.includes('ชื่อ') ||
      c.includes('name') ||
      c.includes('ชั้น') ||
      c.includes('grade')
  );

  let idCol = 0;
  let nameCol = 1;
  let nickCol = 2;
  let gradeCol = 3;
  let startIndex = 0;

  if (looksLikeHeader) {
    startIndex = 1;
    const findCol = (preds: string[], fallback: number) => {
      const idx = firstCols.findIndex((c) => preds.some((p) => c.includes(p)));
      return idx >= 0 ? idx : fallback;
    };
    idCol = findCol(['รหัส', 'studentid', 'student_id', 'code', 'id'], 0);
    nameCol = findCol(['ชื่อ-นามสกุล', 'ชื่อนามสกุล', 'fullname', 'full_name', 'ชื่อ', 'name'], 1);
    nickCol = findCol(['ชื่อเล่น', 'nickname', 'nick'], 2);
    gradeCol = findCol(['ชั้น', 'ห้อง', 'grade', 'class', 'room'], 3);
  }

  const seenIds = new Set<string>();
  const students: ParsedRosterStudentRow[] = [];
  const warnings: string[] = [];
  let skippedRows = 0;

  for (let i = startIndex; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i], delimiter);
    const rawId = (cols[idCol] || '').trim();
    const rawName = (cols[nameCol] || '').trim();
    const rawNick = (cols[nickCol] || '').trim();
    const rawGrade = (cols[gradeCol] || defaultGradeRoom).trim() || defaultGradeRoom;

    if (!rawName && !rawId) {
      skippedRows += 1;
      continue;
    }

    const name = rawName || `นักเรียน ${rawId}`;
    const parsedGrade = parseGradeAndRoom(rawGrade);
    const studentId = (
      rawId ||
      `CK-${parsedGrade.gradeLevelTag.replace('ป.', '')}${parsedGrade.room}${String(i + 1).padStart(2, '0')}`
    )
      .replace(/\s+/g, '')
      .slice(0, 32);

    const dedupeKey = studentId.toUpperCase();
    if (seenIds.has(dedupeKey)) {
      warnings.push(`ข้ามรหัสซ้ำ: ${studentId} (${name})`);
      skippedRows += 1;
      continue;
    }
    seenIds.add(dedupeKey);

    const nickname = rawNick || name.replace(/^(ด\.ช\.|ด\.ญ\.|เด็กชาย|เด็กหญิง)\s*/u, '').split(/\s+/)[0]?.slice(0, 24) || 'นักเรียน';
    students.push({
      studentId,
      name: name.slice(0, 120),
      nickname: nickname.slice(0, 40),
      grade: parsedGrade.gradeLevelTag,
      room: parsedGrade.room,
      gradeRoom: parsedGrade.fullGradeText,
    });
  }

  return { students, skippedRows, warnings };
}

export function buildPorPor5RecordsFromParsedRows(
  rows: ParsedRosterStudentRow[],
  existingRecords: PorPor5StudentRecord[]
): { merged: PorPor5StudentRecord[]; addedCount: number; updatedCount: number } {
  const byId = new Map<string, PorPor5StudentRecord>();
  for (const rec of existingRecords) {
    byId.set(String(rec.studentId || rec.id).trim().toUpperCase(), rec);
  }

  let addedCount = 0;
  let updatedCount = 0;
  const nowStr = new Date().toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  });

  for (const row of rows) {
    const key = row.studentId.trim().toUpperCase();
    const prev = byId.get(key);
    if (prev) {
      updatedCount += 1;
      byId.set(key, {
        ...prev,
        studentId: row.studentId,
        name: row.name,
        nickname: row.nickname || prev.nickname,
        gradeLevelTag: row.grade,
        room: row.room,
        fullGradeText: row.gradeRoom,
        lastUpdated: nowStr,
      });
    } else {
      addedCount += 1;
      const baseRec: PorPor5StudentRecord = {
        id: `csv_${row.studentId.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
        studentId: row.studentId,
        name: row.name,
        nickname: row.nickname,
        gradeLevelTag: row.grade,
        room: row.room,
        fullGradeText: row.gradeRoom,
        school: 'โรงเรียนอนุบาลนราธิวาส',
        avatarEmoji: '🐱',
        email: '',
        points: 0,
        indicator1: 1,
        indicator2: 1,
        indicator3: 1,
        indicator4: 1,
        pdpaScore: 11,
        logicScore: 11,
        codingScore: 13,
        showcaseScore: 9,
        totalScore: 44,
        rubricAvg: 1,
        gradeLevel: 'ควรปรับปรุง (1)',
        status: 'ปรับปรุง',
        attendancePercent: 100,
        notes: 'นำเข้าจากไฟล์รายชื่อ CSV (รอทำภารกิจสะสม)',
        isRealStudent: true,
        isCurrentActiveUser: false,
        sourceLabel: 'นำเข้า CSV',
        lastUpdated: nowStr,
      };
      byId.set(key, recalculateFromIndicators(baseRec, {}));
    }
  }

  return {
    merged: Array.from(byId.values()),
    addedCount,
    updatedCount,
  };
}

// ---------------------------------------------------------------------------
// 2. Batch Multi-Card A4 Printable QR Pass Sheet (8 cards / A4 page)
// ---------------------------------------------------------------------------
export interface BatchQrPassStudent {
  studentId: string;
  name: string;
  gradeRoom: string;
  avatar?: string;
}

export async function buildBatchQrPassSheetHtml(params: {
  students: BatchQrPassStudent[];
  roomCode: string;
  academicYear?: string;
  baseUrl?: string;
  schoolName?: string;
}): Promise<string> {
  const cleanRoom = (params.roomCode || 'COD-2026').trim().toUpperCase();
  const year = (params.academicYear || '2569').trim();
  const school = params.schoolName || 'โรงเรียนอนุบาลนราธิวาส';
  const baseUrl =
    params.baseUrl ||
    (typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}${window.location.pathname || '/'}`
      : 'https://coderkids.app/');

  const cardsHtml: string[] = [];
  for (const stu of params.students) {
    const payload = `${cleanRoom}|${stu.studentId}|${stu.name}|${stu.gradeRoom}`;
    const checkinUrl = `${baseUrl}?qrCheckin=${encodeURIComponent(payload)}`;
    let qrDataUrl = '';
    try {
      qrDataUrl = await QRCode.toDataURL(checkinUrl, {
        width: 148,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#0f172a', light: '#ffffff' },
      });
    } catch {
      qrDataUrl = '';
    }

    cardsHtml.push(`
      <div class="qr-card">
        <div class="qr-card-top">
          <span class="qr-brand">CODER KIDS · ปีการศึกษา ${escapePrintHtml(year)}</span>
          <span class="qr-room">ห้อง ${escapePrintHtml(cleanRoom)}</span>
        </div>
        <div class="qr-card-body">
          <div class="qr-img-box">
            ${
              qrDataUrl
                ? `<img src="${qrDataUrl}" alt="QR ${escapePrintHtml(stu.studentId)}" width="92" height="92" />`
                : `<div class="qr-fallback">${escapePrintHtml(stu.studentId)}</div>`
            }
          </div>
          <div class="qr-info">
            <div class="qr-name">${escapePrintHtml(stu.name)}</div>
            <div class="qr-meta">ชั้น ${escapePrintHtml(stu.gradeRoom)}</div>
            <div class="qr-id">รหัส: ${escapePrintHtml(stu.studentId)}</div>
            <div class="qr-hint">สแกนเพื่อเช็คชื่อ / เข้าเรียน</div>
          </div>
        </div>
      </div>
    `);
  }

  return `
    <style>
      .qr-sheet-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        border-bottom: 1.5px solid #cbd5e1;
        padding-bottom: 6px;
        margin-bottom: 10px;
      }
      .qr-sheet-header h1 {
        font-size: 14px;
        margin: 0;
        color: #0f172a;
      }
      .qr-sheet-sub {
        font-size: 10px;
        color: #475569;
      }
      .qr-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 8mm;
      }
      .qr-card {
        border: 1.5px dashed #64748b;
        border-radius: 10px;
        padding: 8px 10px;
        background: #ffffff;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      .qr-card-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid #e2e8f0;
        padding-bottom: 4px;
        margin-bottom: 7px;
        font-size: 9px;
      }
      .qr-brand {
        font-weight: 700;
        color: #3730a3;
      }
      .qr-room {
        font-family: monospace;
        font-weight: 700;
        color: #0f766e;
      }
      .qr-card-body {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .qr-img-box {
        width: 96px;
        height: 96px;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        background: #ffffff;
      }
      .qr-fallback {
        font-family: monospace;
        font-size: 10px;
        color: #334155;
        text-align: center;
        padding: 4px;
      }
      .qr-info {
        min-width: 0;
        flex: 1;
      }
      .qr-name {
        font-size: 12px;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: 3px;
        word-break: break-word;
      }
      .qr-meta {
        font-size: 10.5px;
        font-weight: 600;
        color: #334155;
        margin-bottom: 2px;
      }
      .qr-id {
        font-family: monospace;
        font-size: 10px;
        color: #4f46e5;
        margin-bottom: 5px;
      }
      .qr-hint {
        font-size: 9px;
        color: #64748b;
      }
    </style>
    <div class="qr-sheet-header">
      <h1>บัตรประจำตัวนักเรียน QR Pass (ตัดตามเส้นประ) · ${escapePrintHtml(school)}</h1>
      <div class="qr-sheet-sub">ห้อง ${escapePrintHtml(cleanRoom)} · จำนวน ${params.students.length} ใบ · พิมพ์เมื่อ ${escapePrintHtml(formatThaiPrintDate())}</div>
    </div>
    <div class="qr-grid">
      ${cardsHtml.join('')}
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 3. Academic Year Rollover Engine (ป.4 -> ป.5 -> ป.6 -> ศิษย์เก่า)
// ---------------------------------------------------------------------------
export interface RolloverPreviewSummary {
  fromYear: string;
  toYear: string;
  promoteP4ToP5: number;
  promoteP5ToP6: number;
  graduateP6ToAlumni: number;
  totalAffected: number;
}

export interface ArchivedAcademicYearSnapshot {
  academicYear: string;
  archivedAtIso: string;
  graduatedStudents: PorPor5StudentRecord[];
  allRecordsSnapshot: PorPor5StudentRecord[];
}

const ARCHIVE_STORAGE_KEY = 'coderkids_academic_year_archives_v1';

export function loadAcademicYearArchives(): ArchivedAcademicYearSnapshot[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function previewAcademicYearRollover(
  records: PorPor5StudentRecord[],
  fromYear: string,
  toYear: string
): RolloverPreviewSummary {
  let promoteP4ToP5 = 0;
  let promoteP5ToP6 = 0;
  let graduateP6ToAlumni = 0;

  for (const r of records) {
    if (r.gradeLevelTag === 'ป.4') promoteP4ToP5 += 1;
    else if (r.gradeLevelTag === 'ป.5') promoteP5ToP6 += 1;
    else if (r.gradeLevelTag === 'ป.6') graduateP6ToAlumni += 1;
  }

  return {
    fromYear,
    toYear,
    promoteP4ToP5,
    promoteP5ToP6,
    graduateP6ToAlumni,
    totalAffected: promoteP4ToP5 + promoteP5ToP6 + graduateP6ToAlumni,
  };
}

export function executeAcademicYearRollover(params: {
  records: PorPor5StudentRecord[];
  fromYear: string;
  toYear: string;
}): {
  promotedRecords: PorPor5StudentRecord[];
  graduatedRecords: PorPor5StudentRecord[];
  archive: ArchivedAcademicYearSnapshot;
} {
  const { records, fromYear, toYear } = params;
  const nowStr = new Date().toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  });

  const graduatedRecords: PorPor5StudentRecord[] = [];
  const promotedRecords: PorPor5StudentRecord[] = [];

  for (const rec of records) {
    const roomSuffix = rec.room.includes('/') ? rec.room.split('/').pop() || '1' : rec.room || '1';
    if (rec.gradeLevelTag === 'ป.6') {
      graduatedRecords.push({
        ...rec,
        notes: `สำเร็จการศึกษาชั้น ป.6 ปีการศึกษา ${fromYear} (${rec.totalScore}/100) · ${rec.notes || ''}`.trim().slice(0, 260),
        lastUpdated: nowStr,
      });
    } else if (rec.gradeLevelTag === 'ป.5') {
      promotedRecords.push({
        ...rec,
        gradeLevelTag: 'ป.6',
        room: `6/${roomSuffix}`,
        fullGradeText: `ป.6/${roomSuffix}`,
        notes: `เลื่อนชั้นจาก ป.5/${roomSuffix} (ปี ${fromYear}) สู่ ป.6/${roomSuffix} ปีการศึกษา ${toYear}`,
        lastUpdated: nowStr,
      });
    } else {
      promotedRecords.push({
        ...rec,
        gradeLevelTag: 'ป.5',
        room: `5/${roomSuffix}`,
        fullGradeText: `ป.5/${roomSuffix}`,
        notes: `เลื่อนชั้นจาก ป.4/${roomSuffix} (ปี ${fromYear}) สู่ ป.5/${roomSuffix} ปีการศึกษา ${toYear}`,
        lastUpdated: nowStr,
      });
    }
  }

  const archive: ArchivedAcademicYearSnapshot = {
    academicYear: fromYear,
    archivedAtIso: new Date().toISOString(),
    graduatedStudents: graduatedRecords,
    allRecordsSnapshot: records,
  };

  try {
    if (typeof localStorage !== 'undefined') {
      const existing = loadAcademicYearArchives().filter((a) => a.academicYear !== fromYear);
      localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify([archive, ...existing].slice(0, 10)));
    }
  } catch {
    // Ignore storage quota errors
  }

  savePorPor5Records(promotedRecords);

  // Also promote local profile records stored on device if present
  try {
    if (typeof localStorage !== 'undefined') {
      const rawProfiles = localStorage.getItem('coderkids_profiles');
      if (rawProfiles) {
        const parsed = JSON.parse(rawProfiles);
        if (Array.isArray(parsed)) {
          const updatedProfiles = parsed.map((p: Record<string, unknown>) => {
            if (!p || p.role === 'admin' || p.role === 'teacher') return p;
            const g = String(p.grade || '');
            if (g.includes('ป.4')) return { ...p, grade: g.replace('ป.4', 'ป.5') };
            if (g.includes('ป.5')) return { ...p, grade: g.replace('ป.5', 'ป.6') };
            if (g.includes('ป.6')) return { ...p, grade: `ศิษย์เก่า ป.6 (${fromYear})` };
            return p;
          });
          localStorage.setItem('coderkids_profiles', JSON.stringify(updatedProfiles));
        }
      }
    }
  } catch {
    // Keep non-fatal
  }

  return { promotedRecords, graduatedRecords, archive };
}

// ---------------------------------------------------------------------------
// 4. Admin Full Backup & Validated Restore (JSON Bundle)
// ---------------------------------------------------------------------------
export interface AdminBackupBundle {
  schemaVersion: 1;
  app: 'coder-kids-thailand';
  exportedAtIso: string;
  academicYear: string;
  classroomPolicy: ClassroomPolicyConfig;
  porPor5Records: PorPor5StudentRecord[];
  academicYearArchives: ArchivedAcademicYearSnapshot[];
  localStorageSnapshot: Record<string, unknown>;
}

const BACKUP_LOCAL_STORAGE_KEYS = [
  'coderkids_profiles',
  'coderkids_projects',
  'coderkids_exam_history_v1',
  'coderkids_project_2570_state_v1',
  'coderkids_virtual_classrooms',
  'coderkids_classroom_assignments',
  'coderkids_classroom_schedule',
  'coderkids_digital_materials',
  'coderkids_teachers_list',
] as const;

export function buildAdminBackupBundle(): AdminBackupBundle {
  const policy = loadClassroomPolicy();
  const porPor5Records = Array.from(getSavedPorPor5Map().values());
  const academicYearArchives = loadAcademicYearArchives();
  const localStorageSnapshot: Record<string, unknown> = {};

  if (typeof localStorage !== 'undefined') {
    for (const key of BACKUP_LOCAL_STORAGE_KEYS) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          localStorageSnapshot[key] = JSON.parse(raw);
        }
      } catch {
        // Ignore unparseable entries
      }
    }
  }

  return {
    schemaVersion: 1,
    app: 'coder-kids-thailand',
    exportedAtIso: new Date().toISOString(),
    academicYear: policy.academicYear,
    classroomPolicy: policy,
    porPor5Records,
    academicYearArchives,
    localStorageSnapshot,
  };
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  bundle?: AdminBackupBundle;
  summary?: {
    exportedAtIso: string;
    academicYear: string;
    porPor5Count: number;
    archiveCount: number;
    snapshotKeysCount: number;
  };
}

export function validateAdminBackupJson(rawJson: string): BackupValidationResult {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'ไฟล์ไม่ใช่รูปแบบ JSON Object ที่ถูกต้อง' };
    }
    if (parsed.app !== 'coder-kids-thailand' || parsed.schemaVersion !== 1) {
      return { valid: false, error: 'ไฟล์นี้ไม่ใช่ไฟล์สำรองข้อมูลของระบบ Coder Kids เวอร์ชันที่รองรับ' };
    }
    const bundle: AdminBackupBundle = {
      schemaVersion: 1,
      app: 'coder-kids-thailand',
      exportedAtIso: String(parsed.exportedAtIso || ''),
      academicYear: String(parsed.academicYear || '2569'),
      classroomPolicy: normalizeClassroomPolicy(parsed.classroomPolicy),
      porPor5Records: Array.isArray(parsed.porPor5Records) ? parsed.porPor5Records : [],
      academicYearArchives: Array.isArray(parsed.academicYearArchives) ? parsed.academicYearArchives : [],
      localStorageSnapshot:
        parsed.localStorageSnapshot && typeof parsed.localStorageSnapshot === 'object'
          ? (parsed.localStorageSnapshot as Record<string, unknown>)
          : {},
    };

    return {
      valid: true,
      bundle,
      summary: {
        exportedAtIso: bundle.exportedAtIso,
        academicYear: bundle.academicYear,
        porPor5Count: bundle.porPor5Records.length,
        archiveCount: bundle.academicYearArchives.length,
        snapshotKeysCount: Object.keys(bundle.localStorageSnapshot).length,
      },
    };
  } catch {
    return { valid: false, error: 'ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบว่าไฟล์ไม่เสียหาย' };
  }
}

export function restoreAdminBackupBundle(bundle: AdminBackupBundle): {
  restoredPorPor5Count: number;
  restoredKeysCount: number;
} {
  saveClassroomPolicyLocal(bundle.classroomPolicy);
  if (bundle.porPor5Records.length > 0) {
    savePorPor5Records(bundle.porPor5Records);
  }
  if (typeof localStorage !== 'undefined') {
    if (bundle.academicYearArchives.length > 0) {
      localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(bundle.academicYearArchives));
    }
    let restoredKeysCount = 0;
    const allowedKeys = new Set<string>(BACKUP_LOCAL_STORAGE_KEYS);
    for (const [key, value] of Object.entries(bundle.localStorageSnapshot || {})) {
      if (!allowedKeys.has(key)) continue;
      try {
        localStorage.setItem(key, JSON.stringify(value));
        restoredKeysCount += 1;
      } catch {
        // Ignore storage limits
      }
    }
    return {
      restoredPorPor5Count: bundle.porPor5Records.length,
      restoredKeysCount,
    };
  }
  return {
    restoredPorPor5Count: bundle.porPor5Records.length,
    restoredKeysCount: 0,
  };
}
