import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Database,
  Download,
  FileCode,
  FileJson,
  FileSpreadsheet,
  HardDriveDownload,
  HardDriveUpload,
  Lock,
  Printer,
  QrCode,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  ClassroomPolicyConfig,
  LOCKABLE_CLASSROOM_AREAS,
  LockableAreaKey,
  TOGGLEABLE_CLASSROOM_LABS,
  loadClassroomPolicy,
  saveClassroomPolicyLocal,
} from '../utils/classroomPolicyStore.ts';
import {
  ArchivedAcademicYearSnapshot,
  BackupValidationResult,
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
} from '../utils/classroomOperations.ts';
import { PorPor5StudentRecord, savePorPor5Records } from '../utils/porPor5SyncStore.ts';
import {
  isCloudFirestoreReadyForUser,
  saveClassroomPolicyToFirestore,
  savePorPor5RecordsToFirestore,
} from '../services/firestoreService.ts';
import { enqueueOfflineSyncItem } from '../utils/offlineSyncQueue.ts';
import { printHtmlDocument } from '../utils/printDocument.ts';
import { soundEffects } from '../utils/soundEffects.ts';
import {
  exportFullDatabaseForAdmin,
  type DatabaseExportProgress,
} from '../services/databaseExportService.ts';
import {
  MIGRATION_TABLE_SPECS,
  buildMigrationJsonExport,
  buildMigrationSqlExport,
  type MigrationExportSnapshot,
} from '../utils/databaseMigrationExport.ts';

interface TeacherOperationsPanelProps {
  students: PorPor5StudentRecord[];
  onStudentsChange: (next: PorPor5StudentRecord[]) => void;
  classroomPolicy?: ClassroomPolicyConfig;
  onPolicyChange?: (next: ClassroomPolicyConfig) => void;
  defaultRoomCode?: string;
}

export const TeacherOperationsPanel: React.FC<TeacherOperationsPanelProps> = ({
  students,
  onStudentsChange,
  classroomPolicy,
  onPolicyChange,
  defaultRoomCode = 'COD-2026',
}) => {
  // 1. Pacing Policy state
  const [draftPolicy, setDraftPolicy] = useState<ClassroomPolicyConfig>(
    () => classroomPolicy || loadClassroomPolicy()
  );
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);
  const [policyStatus, setPolicyStatus] = useState<string>('');

  // 2. CSV Import & Batch QR Pass state
  const [csvRawText, setCsvRawText] = useState('');
  const [csvDefaultGrade, setCsvDefaultGrade] = useState('ป.4/1');
  const [csvImportStatus, setCsvImportStatus] = useState('');
  const [isImportingCsv, setIsImportingCsv] = useState(false);
  const [qrRoomCode, setQrRoomCode] = useState(defaultRoomCode || 'COD-2026');
  const [qrGradeFilter, setQrGradeFilter] = useState<'all' | 'ป.4' | 'ป.5' | 'ป.6'>('all');
  const [isBuildingQrSheet, setIsBuildingQrSheet] = useState(false);
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);

  // 3. Academic Year Rollover state
  const [rolloverFromYear, setRolloverFromYear] = useState(draftPolicy.academicYear || '2569');
  const [rolloverToYear, setRolloverToYear] = useState(() => {
    const parsed = parseInt(draftPolicy.academicYear || '2569', 10);
    return Number.isFinite(parsed) ? String(parsed + 1) : '2570';
  });
  const [confirmRolloverStep, setConfirmRolloverStep] = useState(false);
  const [rolloverStatus, setRolloverStatus] = useState('');
  const [archives, setArchives] = useState<ArchivedAcademicYearSnapshot[]>(() =>
    loadAcademicYearArchives()
  );

  // 4. Backup & Restore state
  const [backupValidation, setBackupValidation] = useState<BackupValidationResult | null>(null);
  const [confirmRestoreStep, setConfirmRestoreStep] = useState(false);
  const [backupStatus, setBackupStatus] = useState('');
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  // 5. Full Cloud Database Export (JSON / MySQL .sql without Service Account Key)
  const [dbExportSnapshot, setDbExportSnapshot] = useState<MigrationExportSnapshot | null>(null);
  const [dbExportProgress, setDbExportProgress] = useState<DatabaseExportProgress | null>(null);
  const [isExportingDb, setIsExportingDb] = useState(false);
  const [dbExportError, setDbExportError] = useState('');
  const [dbExportSuccess, setDbExportSuccess] = useState('');
  const [sqlIncludeTruncate, setSqlIncludeTruncate] = useState(false);

  const parsedCsv = useMemo(
    () => (csvRawText.trim() ? parseStudentRosterCsv(csvRawText, csvDefaultGrade) : null),
    [csvRawText, csvDefaultGrade]
  );

  const rolloverPreview = useMemo(
    () => previewAcademicYearRollover(students, rolloverFromYear, rolloverToYear),
    [students, rolloverFromYear, rolloverToYear]
  );

  const qrStudents = useMemo(
    () =>
      students.filter((s) => qrGradeFilter === 'all' || s.gradeLevelTag === qrGradeFilter),
    [students, qrGradeFilter]
  );

  // --- Handlers: 1. Policy ---
  const toggleLockArea = (key: LockableAreaKey) => {
    soundEffects.play('click');
    setDraftPolicy((prev) => {
      const exists = prev.lockedModules.includes(key);
      return {
        ...prev,
        lockedModules: exists
          ? prev.lockedModules.filter((k) => k !== key)
          : [...prev.lockedModules, key],
      };
    });
  };

  const toggleHiddenLab = (key: string) => {
    soundEffects.play('click');
    setDraftPolicy((prev) => {
      const exists = prev.hiddenLabs.includes(key);
      return {
        ...prev,
        hiddenLabs: exists
          ? prev.hiddenLabs.filter((k) => k !== key)
          : [...prev.hiddenLabs, key],
      };
    });
  };

  const handleSavePolicy = async () => {
    soundEffects.play('click');
    setIsSavingPolicy(true);
    setPolicyStatus('');
    const savedLocal = saveClassroomPolicyLocal(draftPolicy);
    setDraftPolicy(savedLocal);
    onPolicyChange?.(savedLocal);

    const cloudPayload = {
      academicYear: savedLocal.academicYear,
      guidedStudentModeDefault: savedLocal.guidedStudentModeDefault,
      lockedModules: savedLocal.lockedModules,
      hiddenLabs: savedLocal.hiddenLabs,
      teacherNotice: savedLocal.teacherNotice,
      pacingLabel: savedLocal.pacingLabel,
    };

    try {
      if (isCloudFirestoreReadyForUser() && navigator.onLine) {
        const ok = await saveClassroomPolicyToFirestore(cloudPayload);
        if (ok) {
          soundEffects.play('correct');
          setPolicyStatus('บันทึกและซิงก์จังหวะการเรียนไปยังเครื่องนักเรียนทุกเครื่องเรียบร้อยแล้ว');
        } else {
          enqueueOfflineSyncItem({
            type: 'classroom_policy',
            dedupeKey: 'classroom_policy_default',
            label: 'นโยบายจังหวะการเรียนของครู',
            payload: cloudPayload,
          });
          setPolicyStatus('บันทึกในเครื่องแล้ว และจัดคิวซิงก์ Cloud อัตโนมัติเมื่อพร้อม');
        }
      } else {
        enqueueOfflineSyncItem({
          type: 'classroom_policy',
          dedupeKey: 'classroom_policy_default',
          label: 'นโยบายจังหวะการเรียนของครู',
          payload: cloudPayload,
        });
        setPolicyStatus('บันทึกในเครื่องแล้ว (ออฟไลน์) — จะซิงก์ขึ้น Cloud อัตโนมัติเมื่อต่อเน็ต');
      }
    } catch {
      enqueueOfflineSyncItem({
        type: 'classroom_policy',
        dedupeKey: 'classroom_policy_default',
        label: 'นโยบายจังหวะการเรียนของครู',
        payload: cloudPayload,
      });
      setPolicyStatus('บันทึกในเครื่องแล้ว และเพิ่มเข้าคิวรอซิงก์ Cloud');
    } finally {
      setIsSavingPolicy(false);
    }
  };

  // --- Handlers: 2. CSV Import & Batch QR ---
  const handleDownloadCsvTemplate = () => {
    soundEffects.play('click');
    const csv = generateStudentRosterCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `coderkids-roster-template-${draftPolicy.academicYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvRawText(String(reader.result || ''));
      setCsvImportStatus('');
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleImportCsvRoster = async () => {
    if (!parsedCsv || parsedCsv.students.length === 0) return;
    soundEffects.play('click');
    setIsImportingCsv(true);
    setCsvImportStatus('');

    const { merged, addedCount, updatedCount } = buildPorPor5RecordsFromParsedRows(
      parsedCsv.students,
      students
    );
    savePorPor5Records(merged);
    onStudentsChange(merged);

    const cloudInputs = merged.map((r) => ({
      studentId: r.studentId,
      name: r.name,
      gradeRoom: r.fullGradeText,
      pdpaScore: r.pdpaScore,
      logicScore: r.logicScore,
      codingScore: r.codingScore,
      showcaseScore: r.showcaseScore,
      totalScore: r.totalScore,
      gradeLevel: r.gradeLevel,
      status: r.status,
      indicator1: r.indicator1,
      indicator2: r.indicator2,
      indicator3: r.indicator3,
      indicator4: r.indicator4,
      attendancePercent: r.attendancePercent,
      notes: r.notes,
    }));

    try {
      if (isCloudFirestoreReadyForUser() && navigator.onLine) {
        await savePorPor5RecordsToFirestore(cloudInputs);
        soundEffects.play('correct');
        setCsvImportStatus(
          `นำเข้าสำเร็จ: เพิ่มใหม่ ${addedCount} คน · อัปเดต ${updatedCount} คน และซิงก์ลง Cloud แล้ว`
        );
      } else {
        enqueueOfflineSyncItem({
          type: 'porpor5_records',
          dedupeKey: 'porpor5_batch_csv',
          label: `นำเข้ารายชื่อ ปพ.5 (${merged.length} คน)`,
          payload: { records: cloudInputs },
        });
        setCsvImportStatus(
          `นำเข้าในเครื่องสำเร็จ (เพิ่ม ${addedCount} · อัปเดต ${updatedCount}) — จัดคิวซิงก์ Cloud แล้ว`
        );
      }
      setCsvRawText('');
    } catch {
      enqueueOfflineSyncItem({
        type: 'porpor5_records',
        dedupeKey: 'porpor5_batch_csv',
        label: `นำเข้ารายชื่อ ปพ.5 (${merged.length} คน)`,
        payload: { records: cloudInputs },
      });
      setCsvImportStatus(
        `นำเข้าในเครื่องสำเร็จ (เพิ่ม ${addedCount} · อัปเดต ${updatedCount}) — รอซิงก์ Cloud`
      );
    } finally {
      setIsImportingCsv(false);
    }
  };

  const handlePrintBatchQrSheet = async () => {
    if (qrStudents.length === 0) return;
    soundEffects.play('click');
    setIsBuildingQrSheet(true);
    try {
      const html = await buildBatchQrPassSheetHtml({
        students: qrStudents.map((s) => ({
          studentId: s.studentId,
          name: s.name,
          gradeRoom: s.fullGradeText,
          avatar: s.avatarEmoji,
        })),
        roomCode: qrRoomCode,
        academicYear: draftPolicy.academicYear,
      });
      printHtmlDocument({
        title: `บัตร QR Pass นักเรียนทั้งห้อง (${qrGradeFilter === 'all' ? 'ป.4-ป.6' : qrGradeFilter})`,
        orientation: 'portrait',
        marginMm: 10,
        html,
      });
    } finally {
      setIsBuildingQrSheet(false);
    }
  };

  // --- Handlers: 3. Academic Year Rollover ---
  const handleConfirmRollover = async () => {
    soundEffects.play('victory');
    const result = executeAcademicYearRollover({
      records: students,
      fromYear: rolloverFromYear,
      toYear: rolloverToYear,
    });
    onStudentsChange(result.promotedRecords);
    setArchives(loadAcademicYearArchives());
    setConfirmRolloverStep(false);

    const nextPolicy = saveClassroomPolicyLocal({
      ...draftPolicy,
      academicYear: rolloverToYear,
    });
    setDraftPolicy(nextPolicy);
    onPolicyChange?.(nextPolicy);

    if (isCloudFirestoreReadyForUser() && navigator.onLine) {
      await saveClassroomPolicyToFirestore({
        academicYear: nextPolicy.academicYear,
        guidedStudentModeDefault: nextPolicy.guidedStudentModeDefault,
        lockedModules: nextPolicy.lockedModules,
        hiddenLabs: nextPolicy.hiddenLabs,
        teacherNotice: nextPolicy.teacherNotice,
        pacingLabel: nextPolicy.pacingLabel,
      }).catch(() => {});
    }

    setRolloverStatus(
      `เลื่อนชั้นสู่ปีการศึกษา ${rolloverToYear} เรียบร้อย! เก็บสำเนาปี ${rolloverFromYear} และศิษย์เก่า ป.6 (${result.graduatedRecords.length} คน) ไว้ในคลังประวัติแล้ว`
    );
  };

  // --- Handlers: 4. Backup & Restore ---
  const handleDownloadBackupJson = () => {
    soundEffects.play('click');
    const bundle = buildAdminBackupBundle();
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.download = `coderkids-admin-backup-${bundle.academicYear}-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupStatus(
      `ดาวน์โหลดไฟล์สำรองเรียบร้อย (ปพ.5: ${bundle.porPor5Records.length} คน · ประวัติปีการศึกษา: ${bundle.academicYearArchives.length} ปี)`
    );
  };

  const handleBackupFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const validation = validateAdminBackupJson(String(reader.result || ''));
      setBackupValidation(validation);
      setConfirmRestoreStep(false);
      setBackupStatus('');
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleExecuteRestore = () => {
    if (!backupValidation?.valid || !backupValidation.bundle) return;
    soundEffects.play('correct');
    const res = restoreAdminBackupBundle(backupValidation.bundle);
    setDraftPolicy(backupValidation.bundle.classroomPolicy);
    onPolicyChange?.(backupValidation.bundle.classroomPolicy);
    if (backupValidation.bundle.porPor5Records.length > 0) {
      onStudentsChange(backupValidation.bundle.porPor5Records);
    }
    setArchives(loadAcademicYearArchives());
    setConfirmRestoreStep(false);
    setBackupValidation(null);
    setBackupStatus(
      `กู้คืนข้อมูลเรียบร้อยแล้ว (ปพ.5: ${res.restoredPorPor5Count} รายการ · ชุดข้อมูลระบบ: ${res.restoredKeysCount} ชุด)`
    );
  };

  // --- Handlers: 5. Full Cloud Database Export (JSON / MySQL .sql) ---
  const triggerTextFileDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ensureCloudSnapshot = async (forceRefresh = false): Promise<MigrationExportSnapshot | null> => {
    if (dbExportSnapshot && !forceRefresh) {
      return dbExportSnapshot;
    }
    setIsExportingDb(true);
    setDbExportError('');
    setDbExportSuccess('');
    setDbExportProgress({ completedSteps: 0, totalSteps: 13, currentLabel: 'กำลังเตรียมดึงข้อมูลจาก Cloud...' });
    try {
      const snap = await exportFullDatabaseForAdmin((prog) => setDbExportProgress(prog));
      setDbExportSnapshot(snap);
      return snap;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจากฐานข้อมูลได้';
      setDbExportError(msg);
      return null;
    } finally {
      setIsExportingDb(false);
    }
  };

  const handleRefreshCloudSnapshot = async () => {
    soundEffects.play('click');
    const snap = await ensureCloudSnapshot(true);
    if (snap) {
      soundEffects.play('correct');
      const nonEmptyTables = MIGRATION_TABLE_SPECS.filter(
        (s) => (snap.tableCounts[s.table] || 0) > 0
      ).length;
      setDbExportSuccess(
        `ดึงข้อมูลสำเร็จ: พบ ${snap.totalRows.toLocaleString()} แถว จาก ${nonEmptyTables} ตาราง พร้อมส่งออกเป็น JSON หรือ MySQL (.sql) แล้ว`
      );
    }
  };

  const handleDownloadCloudSql = async () => {
    soundEffects.play('click');
    const snap = await ensureCloudSnapshot(false);
    if (!snap) return;
    const sql = buildMigrationSqlExport(snap, { includeTruncate: sqlIncludeTruncate });
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerTextFileDownload(
      sql,
      `coderkids-mysql-data-${dateStamp}.sql`,
      'application/sql;charset=utf-8;'
    );
    soundEffects.play('correct');
    setDbExportSuccess(
      `ดาวน์โหลดไฟล์ MySQL (.sql) เรียบร้อย (${snap.totalRows.toLocaleString()} แถว) — นำเข้าต่อจาก php-mysql-export/schema.sql ใน phpMyAdmin ได้ทันที`
    );
  };

  const handleDownloadCloudJson = async () => {
    soundEffects.play('click');
    const snap = await ensureCloudSnapshot(false);
    if (!snap) return;
    const json = buildMigrationJsonExport(snap);
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerTextFileDownload(
      json,
      `coderkids-database-export-${dateStamp}.json`,
      'application/json;charset=utf-8;'
    );
    soundEffects.play('correct');
    setDbExportSuccess(
      `ดาวน์โหลดไฟล์ JSON เรียบร้อย (${snap.totalRows.toLocaleString()} แถว ครบทุกคอลเลกชัน)`
    );
  };

  return (
    <div className="space-y-6">
      {/* ==================== SECTION 1: Teacher Pacing & Classroom Locks ==================== */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-0.5">
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>1. ควบคุมจังหวะเรียน โหมดโฟกัสนักเรียน &amp; ล็อกบทเรียนประจำคาบ</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ล็อกโมดูลหรือซ่อนแล็บเสริมชั่วคราวเพื่อให้ทั้งห้องโฟกัสบทเรียนเดียวกัน (ซิงก์สดไปยังเครื่องนักเรียนอัตโนมัติ)
            </p>
          </div>
          <button
            type="button"
            onClick={handleSavePolicy}
            disabled={isSavingPolicy}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSavingPolicy ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Save className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>บันทึกและซิงก์ทั้งห้อง</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1 text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-300">ปีการศึกษาปัจจุบัน</span>
            <input
              type="text"
              value={draftPolicy.academicYear}
              onChange={(e) =>
                setDraftPolicy((p) => ({ ...p, academicYear: e.target.value.slice(0, 10) }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs"
              placeholder="2569"
            />
          </label>
          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              หัวข้อประจำคาบเรียน (แสดงบนหน้า Dashboard นักเรียน)
            </span>
            <input
              type="text"
              value={draftPolicy.pacingLabel}
              onChange={(e) =>
                setDraftPolicy((p) => ({ ...p, pacingLabel: e.target.value.slice(0, 120) }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
              placeholder="เช่น สัปดาห์ที่ 4 · ฝึกเขียนผังงาน Flowchart และแก้บั๊กเบื้องต้น"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
          <label className="space-y-1 text-xs lg:col-span-2">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              ประกาศสั้นจากคุณครู (นักเรียนกดฟังเสียงอ่านไทยได้)
            </span>
            <input
              type="text"
              value={draftPolicy.teacherNotice}
              onChange={(e) =>
                setDraftPolicy((p) => ({ ...p, teacherNotice: e.target.value.slice(0, 300) }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
              placeholder="เช่น วันนี้ให้ทุกคนทำโมดูล 2 ให้ครบก่อน แล้วค่อยเปิดห้องแล็บ Scratch นะครับ"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 cursor-pointer mt-5">
            <div className="text-xs">
              <div className="font-bold text-slate-900 dark:text-white">
                เปิดโหมดโฟกัสเป็นค่าเริ่มต้น
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                ลดเมนูเสริมหน้าแรกให้นักเรียน
              </div>
            </div>
            <input
              type="checkbox"
              checked={draftPolicy.guidedStudentModeDefault}
              onChange={(e) =>
                setDraftPolicy((p) => ({ ...p, guidedStudentModeDefault: e.target.checked }))
              }
              className="w-4 h-4 accent-indigo-600 cursor-pointer shrink-0"
            />
          </label>
        </div>

        {/* Lockable Modules & Assessments */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
            ล็อก/ปลดล็อก โมดูลหลักและสนามสอบ ({draftPolicy.lockedModules.length} ส่วนที่ล็อกอยู่)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {LOCKABLE_CLASSROOM_AREAS.map((area) => {
              const isLocked = draftPolicy.lockedModules.includes(area.key);
              return (
                <button
                  key={area.key}
                  type="button"
                  onClick={() => toggleLockArea(area.key)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-2 ${
                    isLocked
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                      {area.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {area.description}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold shrink-0 whitespace-nowrap ${
                      isLocked
                        ? 'bg-amber-600 text-white'
                        : 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    <span>{isLocked ? 'ล็อก' : 'เปิด'}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Hide/Show Optional Labs */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              ซ่อนห้องแล็บเสริมชั่วคราว ({draftPolicy.hiddenLabs.length} รายการที่ซ่อนอยู่)
            </span>
            {draftPolicy.hiddenLabs.length > 0 && (
              <button
                type="button"
                onClick={() => setDraftPolicy((p) => ({ ...p, hiddenLabs: [] }))}
                className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                เปิดแสดงครบทุกแล็บ
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {TOGGLEABLE_CLASSROOM_LABS.map((lab) => {
              const hidden = draftPolicy.hiddenLabs.includes(lab.key);
              return (
                <label
                  key={lab.key}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                    hidden
                      ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span className="truncate font-medium">{lab.label}</span>
                  <input
                    type="checkbox"
                    checked={!hidden}
                    onChange={() => toggleHiddenLab(lab.key)}
                    className="w-4 h-4 accent-indigo-600 cursor-pointer shrink-0"
                  />
                </label>
              );
            })}
          </div>
        </div>

        {policyStatus && (
          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{policyStatus}</span>
          </div>
        )}
      </section>

      {/* ==================== SECTION 2: Batch CSV Import & A4 QR Pass Sheets ==================== */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Batch CSV Import */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>2. นำเข้ารายชื่อนักเรียนทั้งห้อง (CSV / Excel)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                รองรับไฟล์ CSV จาก Excel หรือคัดลอกวางคอลัมน์ รหัส · ชื่อ-นามสกุล · ชื่อเล่น · ชั้น/ห้อง
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>โหลดไฟล์ตัวอย่าง CSV</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={csvFileInputRef}
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleCsvFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => csvFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>เลือกไฟล์ CSV / TSV</span>
            </button>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400">ชั้นเริ่มต้นหากไม่ระบุ:</span>
              <input
                type="text"
                value={csvDefaultGrade}
                onChange={(e) => setCsvDefaultGrade(e.target.value)}
                className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs"
              />
            </div>
          </div>

          <textarea
            rows={4}
            value={csvRawText}
            onChange={(e) => setCsvRawText(e.target.value)}
            placeholder={'รหัสนักเรียน,ชื่อ-นามสกุล,ชื่อเล่น,ชั้น/ห้อง\n6904101,ด.ช. กวินทร์ แสนดี,วิน,ป.4/1\n6904102,ด.ญ. นลินทิพย์ วงศ์สว่าง,นลิน,ป.4/1'}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs"
          />

          {parsedCsv && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  พบรายชื่อพร้อมนำเข้า {parsedCsv.students.length} คน
                  {parsedCsv.skippedRows > 0 ? ` · ข้าม ${parsedCsv.skippedRows} แถว` : ''}
                </span>
                <button
                  type="button"
                  disabled={parsedCsv.students.length === 0 || isImportingCsv}
                  onClick={handleImportCsvRoster}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {isImportingCsv ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>นำเข้าสู่ ปพ.5 และซิงก์ Cloud</span>
                </button>
              </div>
              {parsedCsv.students.length > 0 && (
                <div className="max-h-32 overflow-y-auto text-[11px] divide-y divide-slate-200/70 dark:divide-slate-700/70">
                  {parsedCsv.students.slice(0, 8).map((st) => (
                    <div key={st.studentId} className="py-1 flex items-center justify-between gap-2">
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">
                        {st.studentId}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 flex-1 truncate">
                        {st.name} ({st.nickname})
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {st.gradeRoom}
                      </span>
                    </div>
                  ))}
                  {parsedCsv.students.length > 8 && (
                    <div className="pt-1 text-slate-500 dark:text-slate-400">
                      และอีก {parsedCsv.students.length - 8} คน...
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {csvImportStatus && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
              {csvImportStatus}
            </div>
          )}
        </div>

        {/* Right: Batch Printable A4 QR Pass Sheets */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <QrCode className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>3. พิมพ์บัตร QR Pass รวมแผ่น A4</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                จัดเรียง 8 บัตร/หน้า A4 พร้อมเส้นประสำหรับตัดแจกนักเรียนสแกนเช็คชื่อหน้าห้อง
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-300">รหัสห้องเรียน</span>
                <input
                  type="text"
                  value={qrRoomCode}
                  onChange={(e) => setQrRoomCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-300">เลือกชั้นเรียน</span>
                <select
                  value={qrGradeFilter}
                  onChange={(e) => setQrGradeFilter(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="all">ทั้งหมด ({students.length} คน)</option>
                  <option value="ป.4">เฉพาะชั้น ป.4</option>
                  <option value="ป.5">เฉพาะชั้น ป.5</option>
                  <option value="ป.6">เฉพาะชั้น ป.6</option>
                </select>
              </label>
            </div>

            <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 text-xs text-sky-900 dark:text-sky-200 tabular-nums">
              พร้อมพิมพ์บัตร QR จริงจำนวน <strong>{qrStudents.length}</strong> ใบ (ประมาณ{' '}
              <strong>{Math.max(1, Math.ceil(qrStudents.length / 8))}</strong> แผ่น A4)
            </div>
          </div>

          <button
            type="button"
            disabled={qrStudents.length === 0 || isBuildingQrSheet}
            onClick={handlePrintBatchQrSheet}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            {isBuildingQrSheet ? (
              <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Printer className="w-4 h-4 shrink-0" />
            )}
            <span>พิมพ์แผ่นบัตร QR Pass ทั้งห้อง (8 ใบ/หน้า A4)</span>
          </button>
        </div>
      </section>

      {/* ==================== SECTION 3: Academic Year Rollover & Admin JSON Backup ==================== */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Academic Year Rollover */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Archive className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>4. เลื่อนชั้นประจำปีการศึกษาใหม่ (ป.4 → ป.5 → ป.6 → ศิษย์เก่า)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ระบบจะเก็บสำเนาคะแนนเดิมและรายชื่อผู้จบ ป.6 ไว้ในคลังประวัติโดยอัตโนมัติก่อนเลื่อนชั้น
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-slate-700 dark:text-slate-300">จากปีการศึกษา</span>
              <input
                type="text"
                value={rolloverFromYear}
                onChange={(e) => setRolloverFromYear(e.target.value.slice(0, 10))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700 dark:text-slate-300">สู่ปีการศึกษาใหม่</span>
              <input
                type="text"
                value={rolloverToYear}
                onChange={(e) => setRolloverToYear(e.target.value.slice(0, 10))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono tabular-nums">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
              <div className="text-lg font-black text-indigo-600 dark:text-indigo-400">
                {rolloverPreview.promoteP4ToP5}
              </div>
              <div className="text-[11px] font-sans text-slate-600 dark:text-slate-300">ป.4 → ป.5</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
              <div className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                {rolloverPreview.promoteP5ToP6}
              </div>
              <div className="text-[11px] font-sans text-slate-600 dark:text-slate-300">ป.5 → ป.6</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
              <div className="text-lg font-black text-amber-600 dark:text-amber-400">
                {rolloverPreview.graduateP6ToAlumni}
              </div>
              <div className="text-[11px] font-sans text-slate-600 dark:text-slate-300">ป.6 → ศิษย์เก่า</div>
            </div>
          </div>

          {!confirmRolloverStep ? (
            <button
              type="button"
              disabled={rolloverPreview.totalAffected === 0}
              onClick={() => setConfirmRolloverStep(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Archive className="w-4 h-4 shrink-0" />
              <span>ดำเนินการเลื่อนชั้นสู่ปีการศึกษา {rolloverToYear}</span>
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 space-y-2.5">
              <div className="text-xs font-bold text-amber-900 dark:text-amber-100 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>ยืนยันเลื่อนชั้น {rolloverPreview.totalAffected} คน และเก็บสำเนาปี {rolloverFromYear}?</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmRollover}
                  className="flex-1 py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  ยืนยันเลื่อนชั้นทันที
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRolloverStep(false)}
                  className="py-2 px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
            </div>
          )}

          {rolloverStatus && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
              {rolloverStatus}
            </div>
          )}

          {archives.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                คลังประวัติปีการศึกษาที่เก็บสำเนาไว้ ({archives.length})
              </div>
              <div className="space-y-1">
                {archives.slice(0, 3).map((arc) => (
                  <div
                    key={arc.academicYear}
                    className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 font-mono tabular-nums"
                  >
                    <span>ปีการศึกษา {arc.academicYear}</span>
                    <span>
                      รวม {arc.allRecordsSnapshot.length} คน · จบ ป.6 {arc.graduatedStudents.length} คน
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Admin Full JSON Backup & Validated Restore */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <HardDriveDownload className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                <span>5. สำรองและกู้คืนข้อมูลทั้งระบบ (Admin JSON Backup)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                ดาวน์โหลดข้อมูล ปพ.5 นโยบายห้องเรียน โครงงาน ประวัติข้อสอบ และประวัติปีการศึกษาเป็นไฟล์เดียว
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadBackupJson}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <HardDriveDownload className="w-4 h-4 shrink-0" />
                <span>ดาวน์โหลดไฟล์สำรอง JSON</span>
              </button>

              <input
                ref={backupFileInputRef}
                type="file"
                accept=".json"
                onChange={handleBackupFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => backupFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <HardDriveUpload className="w-4 h-4 shrink-0" />
                <span>เลือกไฟล์เพื่อกู้คืน</span>
              </button>
            </div>

            {backupValidation && !backupValidation.valid && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {backupValidation.error}
              </div>
            )}

            {backupValidation?.valid && backupValidation.summary && (
              <div className="p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/35 border border-purple-200 dark:border-purple-800 space-y-2.5 text-xs">
                <div className="font-bold text-purple-900 dark:text-purple-100">
                  ตรวจสอบไฟล์สำรองผ่านแล้ว · ปีการศึกษา {backupValidation.summary.academicYear}
                </div>
                <div className="text-purple-800 dark:text-purple-200 font-mono tabular-nums">
                  ปพ.5: {backupValidation.summary.porPor5Count} คน · คลังปีเก่า:{' '}
                  {backupValidation.summary.archiveCount} ปี · ข้อมูลระบบ:{' '}
                  {backupValidation.summary.snapshotKeysCount} ชุด
                </div>
                {!confirmRestoreStep ? (
                  <button
                    type="button"
                    onClick={() => setConfirmRestoreStep(true)}
                    className="px-3.5 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold cursor-pointer"
                  >
                    เตรียมกู้คืนข้อมูลจากไฟล์นี้
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExecuteRestore}
                      className="flex-1 py-2 px-3 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold cursor-pointer"
                    >
                      ยืนยันกู้คืนทับข้อมูลปัจจุบัน
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRestoreStep(false)}
                      className="py-2 px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                  </div>
                )}
              </div>
            )}

            {backupStatus && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                {backupStatus}
              </div>
            )}
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800">
            แนะนำให้ครูแอดมินกดสำรองไฟล์ JSON เก็บไว้ใน Google Drive อย่างน้อยภาคเรียนละ 1 ครั้งก่อนเลื่อนชั้น
          </div>
        </div>
      </section>

      {/* ==================== SECTION 6: Full Cloud Database Export (JSON & MySQL .sql) ==================== */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-1">
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>6. ส่งออกฐานข้อมูล Cloud ทั้งระบบสำหรับย้ายสู่ PHP &amp; MySQL (Export JSON / .sql)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ดึงข้อมูลจาก Firestore ทั้งหมดด้วยสิทธิ์บัญชีแอดมินที่เข้าสู่ระบบอยู่ตอนนี้โดยตรง (ไม่ต้องใช้ Firebase Service Account Key) และแปลงเป็นคำสั่ง MySQL ที่ตรงกับ <code className="font-mono text-slate-700 dark:text-slate-300">php-mysql-export/schema.sql</code> ครบทั้ง 31 ตารางข้อมูล
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold whitespace-nowrap shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>ไม่ต้องใช้ Service Account Key</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadCloudSql}
            disabled={isExportingDb}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            {isExportingDb ? (
              <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <FileCode className="w-4 h-4 shrink-0" />
            )}
            <span>ส่งออกไฟล์ MySQL (.sql)</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCloudJson}
            disabled={isExportingDb}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileJson className="w-4 h-4 shrink-0" />
            <span>ส่งออกไฟล์ JSON (.json)</span>
          </button>

          <button
            type="button"
            onClick={handleRefreshCloudSnapshot}
            disabled={isExportingDb}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-60 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isExportingDb ? 'animate-spin' : ''}`} />
            <span>{dbExportSnapshot ? 'ดึงข้อมูลล่าสุดใหม่' : 'สแกนตรวจสอบจำนวนข้อมูลก่อน'}</span>
          </button>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 ml-auto cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sqlIncludeTruncate}
              onChange={(e) => setSqlIncludeTruncate(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
            />
            <span>เพิ่มคำสั่งล้างตารางก่อนนำเข้า (<code className="font-mono">TRUNCATE</code>)</span>
          </label>
        </div>

        {isExportingDb && dbExportProgress && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>{dbExportProgress.currentLabel}</span>
              <span className="font-mono tabular-nums">
                {Math.min(100, Math.round((dbExportProgress.completedSteps / Math.max(1, dbExportProgress.totalSteps)) * 100))}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round((dbExportProgress.completedSteps / Math.max(1, dbExportProgress.totalSteps)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {dbExportError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{dbExportError}</span>
          </div>
        )}

        {dbExportSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{dbExportSuccess}</span>
          </div>
        )}

        {dbExportSnapshot && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                สรุปข้อมูลที่ดึงได้ล่าสุด: {dbExportSnapshot.totalRows.toLocaleString()} แถว
              </span>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                อัปเดตเมื่อ {new Date(dbExportSnapshot.metadata.exportedAt).toLocaleString('th-TH')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {MIGRATION_TABLE_SPECS.filter(
                (spec) => (dbExportSnapshot.tableCounts[spec.table] || 0) > 0
              ).map((spec) => (
                <div
                  key={spec.table}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-xs"
                >
                  <span className="text-slate-700 dark:text-slate-200 truncate" title={spec.labelTh}>
                    {spec.labelTh}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300 shrink-0">
                    {dbExportSnapshot.tableCounts[spec.table]}
                  </span>
                </div>
              ))}
              {dbExportSnapshot.totalRows === 0 && (
                <div className="col-span-full text-xs text-slate-500 dark:text-slate-400 py-2">
                  ไม่พบเอกสารในฐานข้อมูล Cloud ณ ขณะนี้ (หรือข้อมูลยังเก็บอยู่เฉพาะในเครื่อง)
                </div>
              )}
            </div>

            {dbExportSnapshot.metadata.warnings.length > 0 && (
              <details className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3">
                <summary className="font-bold cursor-pointer">
                  หมายเหตุระหว่างดึงข้อมูล ({dbExportSnapshot.metadata.warnings.length} รายการ)
                </summary>
                <ul className="mt-2 list-disc pl-4 space-y-1 font-mono">
                  {dbExportSnapshot.metadata.warnings.slice(0, 15).map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}

        <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
          <div>
            <strong>วิธีนำเข้าสู่ MySQL:</strong> นำเข้าไฟล์ <code className="font-mono">php-mysql-export/schema.sql</code> ใน phpMyAdmin ก่อน จากนั้นนำเข้าไฟล์ <code className="font-mono">.sql</code> ที่ส่งออกจากปุ่มด้านบน (คำสั่งเป็นแบบ <code className="font-mono">ON DUPLICATE KEY UPDATE</code> สามารถนำเข้าซ้ำได้อย่างปลอดภัย)
          </div>
          <div>
            <strong>ด้านความปลอดภัย:</strong> เครื่องมือนี้ไม่ส่งออกรหัสผ่านหรือคีย์ลับใดๆ บัญชีผู้ใช้ที่ย้ายมาจาก Firebase จะถูกใส่ค่าล็อกรหัสผ่านไว้เพื่อให้ตั้งรหัสผ่านใหม่บนระบบ PHP อย่างปลอดภัย
          </div>
        </div>
      </section>
    </div>
  );
};
