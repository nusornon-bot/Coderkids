import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  QrCode,
  Scan,
  Printer,
  X,
  CheckCircle2,
  Camera,
  Coins,
  Award,
  Clock,
  RefreshCw,
  VideoOff,
  UserPlus,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundEffects } from '../utils/soundEffects.ts';
import { QrCodeDisplay } from './QrCodeDisplay.tsx';
import { parseDeepLinkAction } from '../utils/urlRouter.ts';
import { isValidVirtualRoomCode, normalizeVirtualRoomCode } from '../utils/virtualClassroomSync.ts';
import {
  isCloudFirestoreReadyForUser,
  listClassroomAttendanceFromFirestore,
  recordClassroomAttendanceInFirestore,
} from '../services/firestoreService.ts';
import {
  buildOfficialSignatureHtml,
  escapePrintHtml,
  formatThaiPrintDate,
  printElementInIframe,
  printHtmlDocument,
} from '../utils/printDocument.ts';
import { buildBatchQrPassSheetHtml } from '../utils/classroomOperations.ts';
import { getImmediatePorPor5Roster } from '../utils/porPor5SyncStore.ts';
import { loadClassroomPolicy } from '../utils/classroomPolicyStore.ts';
import { enqueueOfflineSyncItem } from '../utils/offlineSyncQueue.ts';

interface StudentQRPassModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentStudentName?: string;
  currentStudentId?: string;
  currentGrade?: string;
  currentAvatar?: string;
  onRewardPoints?: (points: number, reason: string, options?: Record<string, unknown>) => void;
  isTeacher?: boolean;
}

interface StudentRosterItem {
  id: string;
  code: string;
  name: string;
  grade: string;
  room: string;
  avatar: string;
  points: number;
  attended: boolean;
  homeworkSubmitted: boolean;
}

interface ScanLogItem {
  name: string;
  action: string;
  time: string;
}

const SAMPLE_STUDENTS: StudentRosterItem[] = [
  { id: 'st_1', code: 'CK-04101', name: 'กวินทร์ แสนดี', grade: 'ป.4/1', room: 'COD-2026', avatar: '🐱', points: 145, attended: false, homeworkSubmitted: true },
  { id: 'st_2', code: 'CK-04102', name: 'นลินทิพย์ วงศ์สว่าง', grade: 'ป.4/1', room: 'COD-2026', avatar: '🦊', points: 120, attended: false, homeworkSubmitted: false },
  { id: 'st_3', code: 'CK-04103', name: 'ภัทรดนัย บุญชู', grade: 'ป.4/1', room: 'COD-2026', avatar: '🐼', points: 95, attended: false, homeworkSubmitted: false },
  { id: 'st_4', code: 'CK-04104', name: 'ฐิตาภา สุขสมบูรณ์', grade: 'ป.4/1', room: 'COD-2026', avatar: '🐰', points: 160, attended: false, homeworkSubmitted: true },
  { id: 'st_5', code: 'CK-05101', name: 'อิทธิกร วารินทร์', grade: 'ป.5/1', room: 'COD-2026', avatar: '🦁', points: 130, attended: false, homeworkSubmitted: false },
];

type BarcodeDetectorConstructor = new (opts?: { formats?: string[] }) => {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
};

export const StudentQRPassModal: React.FC<StudentQRPassModalProps> = ({
  isOpen,
  onClose,
  currentStudentName = 'ผู้เรียน Coder Kids',
  currentStudentId = 'CK-04101',
  currentGrade = 'ป.4/1',
  currentAvatar = '🐱',
  onRewardPoints,
  isTeacher = false,
}) => {
  const [activeTab, setActiveTab] = useState<'myPass' | 'teacherScanner'>('myPass');
  const [roomCodeInput, setRoomCodeInput] = useState<string>('COD-2026');
  const [students, setStudents] = useState<StudentRosterItem[]>([]);
  const [scannedStudent, setScannedStudent] = useState<StudentRosterItem | null>(null);
  const [scanLog, setScanLog] = useState<ScanLogItem[]>([]);
  const [manualInput, setManualInput] = useState<string>('');
  const [scannerMessage, setScannerMessage] = useState<string>('');
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);

  // Camera QR Scanner state
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedValueRef = useRef<{ value: string; at: number }>({ value: '', at: 0 });

  const cleanRoomCode = useMemo(() => {
    const norm = normalizeVirtualRoomCode(roomCodeInput);
    return isValidVirtualRoomCode(norm) ? norm : 'COD-2026';
  }, [roomCodeInput]);

  const cleanStudentCode = (currentStudentId || 'CK-04101').trim() || 'CK-04101';
  const cleanGrade = (currentGrade || 'ป.4/1').trim() || 'ป.4/1';

  const qrCheckinUrl = useMemo(() => {
    const base =
      typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin}${window.location.pathname || '/'}`
        : 'https://coderkids.app/';
    const payload = `${cleanRoomCode}|${cleanStudentCode}|${currentStudentName}|${cleanGrade}`;
    return `${base}?qrCheckin=${encodeURIComponent(payload)}`;
  }, [cleanRoomCode, cleanStudentCode, currentStudentName, cleanGrade]);

  const stopCameraScanner = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  const syncAttendanceFromCloud = useCallback(async () => {
    if (!isCloudFirestoreReadyForUser()) return;
    setIsSyncingCloud(true);
    try {
      const records = await listClassroomAttendanceFromFirestore(cleanRoomCode);
      if (records.length > 0) {
        setStudents((prev) => {
          const map = new Map<string, StudentRosterItem>();
          for (const item of prev) {
            map.set(item.code.toUpperCase(), item);
          }
          for (const rec of records) {
            const key = rec.studentId.toUpperCase();
            const existing = map.get(key);
            map.set(key, {
              id: existing?.id || rec.id,
              code: rec.studentId,
              name: rec.studentName || existing?.name || 'นักเรียน',
              grade: rec.grade || existing?.grade || cleanGrade,
              room: cleanRoomCode,
              avatar: existing?.avatar || '🐱',
              points: existing?.points ?? rec.bonusPoints ?? 10,
              attended: rec.status === 'present' || rec.status === 'late',
              homeworkSubmitted: existing?.homeworkSubmitted ?? false,
            });
          }
          return Array.from(map.values());
        });

        setScanLog(
          records.slice(0, 12).map((r) => ({
            name: r.studentName || r.studentId,
            action: `เช็คชื่อ (${r.method === 'qr_scan' ? 'สแกน QR' : 'ครูบันทึก'}) ห้อง ${r.roomCode}`,
            time: r.sessionDate || 'วันนี้',
          }))
        );
      }
    } catch {
      // Offline mode keeps local session records
    } finally {
      setIsSyncingCloud(false);
    }
  }, [cleanRoomCode, cleanGrade]);

  useEffect(() => {
    if (!isTeacher && activeTab !== 'myPass') {
      setActiveTab('myPass');
    }
  }, [isTeacher, activeTab]);

  useEffect(() => {
    if (!isOpen) {
      stopCameraScanner();
      return;
    }
    void syncAttendanceFromCloud();
    return () => {
      stopCameraScanner();
    };
  }, [isOpen, syncAttendanceFromCloud, stopCameraScanner]);

  const appendScanLog = useCallback((name: string, action: string) => {
    const nowTime =
      new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
    setScanLog((prev) => [{ name, action, time: nowTime }, ...prev].slice(0, 20));
  }, []);

  const checkInStudentRecord = useCallback(
    async (candidate: {
      studentId: string;
      studentName: string;
      grade: string;
      avatar?: string;
      method: 'qr_scan' | 'manual_teacher';
    }) => {
      soundEffects.play('correct');
      const normCode = candidate.studentId.trim().toUpperCase();
      let matchedOrCreated: StudentRosterItem | null = null;

      setStudents((prev) => {
        const idx = prev.findIndex(
          (s) =>
            s.code.toUpperCase() === normCode ||
            s.name.trim().toLowerCase() === candidate.studentName.trim().toLowerCase()
        );
        if (idx >= 0) {
          const updated = prev.map((s, i) =>
            i === idx ? { ...s, attended: true, points: s.points + 10 } : s
          );
          matchedOrCreated = updated[idx];
          return updated;
        }
        const created: StudentRosterItem = {
          id: `st_${Date.now()}`,
          code: candidate.studentId,
          name: candidate.studentName,
          grade: candidate.grade || cleanGrade,
          room: cleanRoomCode,
          avatar: candidate.avatar || '🐱',
          points: 10,
          attended: true,
          homeworkSubmitted: false,
        };
        matchedOrCreated = created;
        return [created, ...prev];
      });

      if (matchedOrCreated) {
        setScannedStudent(matchedOrCreated);
      }

      appendScanLog(
        candidate.studentName,
        `เช็คชื่อสำเร็จ (${candidate.method === 'qr_scan' ? 'สแกน QR' : 'กรอกรหัส'}) ห้อง ${cleanRoomCode}`
      );
      setScannerMessage(`✓ เช็คชื่อ ${candidate.studentName} (${candidate.studentId}) สำเร็จ!`);

      const attendancePayload = {
        roomCode: cleanRoomCode,
        studentId: candidate.studentId,
        studentName: candidate.studentName,
        grade: candidate.grade || cleanGrade,
        status: 'present' as const,
        method: candidate.method,
        bonusPoints: 10,
      };
      if (isCloudFirestoreReadyForUser() && navigator.onLine) {
        try {
          const ok = await recordClassroomAttendanceInFirestore(attendancePayload);
          if (!ok) {
            enqueueOfflineSyncItem({
              type: 'classroom_attendance',
              dedupeKey: `att_${cleanRoomCode}_${candidate.studentId}`,
              label: `เช็คชื่อ ${candidate.studentName}`,
              payload: attendancePayload as unknown as Record<string, unknown>,
            });
          }
        } catch {
          enqueueOfflineSyncItem({
            type: 'classroom_attendance',
            dedupeKey: `att_${cleanRoomCode}_${candidate.studentId}`,
            label: `เช็คชื่อ ${candidate.studentName}`,
            payload: attendancePayload as unknown as Record<string, unknown>,
          });
        }
      } else {
        enqueueOfflineSyncItem({
          type: 'classroom_attendance',
          dedupeKey: `att_${cleanRoomCode}_${candidate.studentId}`,
          label: `เช็คชื่อ ${candidate.studentName}`,
          payload: attendancePayload as unknown as Record<string, unknown>,
        });
      }
    },
    [appendScanLog, cleanGrade, cleanRoomCode]
  );

  const handleParsedQrValue = useCallback(
    async (rawText: string, method: 'qr_scan' | 'manual_teacher') => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      // Support full URL with ?qrCheckin= or bare query string
      let queryPortion = '';
      if (trimmed.includes('?')) {
        queryPortion = trimmed.slice(trimmed.indexOf('?'));
      } else if (trimmed.includes('qrCheckin=')) {
        queryPortion = `?${trimmed.replace(/^\?/, '')}`;
      }

      if (queryPortion) {
        const deepLink = parseDeepLinkAction(queryPortion);
        if (deepLink?.qrCheckin) {
          const sid = deepLink.qrCheckin.studentId || 'CK-STU';
          const sname = deepLink.qrCheckin.studentName || `นักเรียน (${sid})`;
          const sgrade = deepLink.qrCheckin.grade || cleanGrade;
          await checkInStudentRecord({
            studentId: sid,
            studentName: sname,
            grade: sgrade,
            method,
          });
          return;
        }
      }

      // Raw pipe payload ROOM|ID|NAME|GRADE
      if (trimmed.includes('|')) {
        const [rawRoom, sid, sname, sgrade] = trimmed.split('|').map((x) => x.trim());
        if (sid || sname) {
          await checkInStudentRecord({
            studentId: sid || 'CK-STU',
            studentName: sname || `นักเรียน (${sid})`,
            grade: sgrade || cleanGrade,
            method,
          });
          if (rawRoom && isValidVirtualRoomCode(rawRoom)) {
            setRoomCodeInput(normalizeVirtualRoomCode(rawRoom));
          }
          return;
        }
      }

      // Raw student code lookup in roster or ad-hoc check-in
      const existing = students.find(
        (s) =>
          s.code.toLowerCase() === trimmed.toLowerCase() ||
          s.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) {
        await checkInStudentRecord({
          studentId: existing.code,
          studentName: existing.name,
          grade: existing.grade,
          avatar: existing.avatar,
          method,
        });
      } else {
        await checkInStudentRecord({
          studentId: trimmed.toUpperCase().slice(0, 32),
          studentName: `นักเรียนรหัส ${trimmed.toUpperCase().slice(0, 20)}`,
          grade: cleanGrade,
          method,
        });
      }
    },
    [checkInStudentRecord, cleanGrade, students]
  );

  const startCameraScanner = async () => {
    setCameraError(null);
    const DetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง กรุณาใช้ช่องกรอกรหัสหรือลิงก์ QR ด้านล่างแทน');
      return;
    }

    if (!DetectorCtor) {
      setCameraError(
        'เบราว์เซอร์นี้ยังไม่มี BarcodeDetector ในตัว กรุณาใช้ Chrome/Edge หรือใช้ช่องกรอกรหัสนักเรียนด้านล่างแทน'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraActive(true);

      await new Promise((r) => setTimeout(r, 80));
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      const detector = new DetectorCtor({ formats: ['qr_code'] });

      const scanFrame = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          if (videoRef.current.readyState >= 2) {
            const barcodes = await detector.detect(videoRef.current);
            const first = barcodes.find((b) => Boolean(b.rawValue));
            if (first?.rawValue) {
              const now = Date.now();
              if (
                lastScannedValueRef.current.value !== first.rawValue ||
                now - lastScannedValueRef.current.at > 2500
              ) {
                lastScannedValueRef.current = { value: first.rawValue, at: now };
                await handleParsedQrValue(first.rawValue, 'qr_scan');
              }
            }
          }
        } catch {
          // Ignore single frame detection error
        }
        if (streamRef.current) {
          rafRef.current = window.requestAnimationFrame(() => {
            void scanFrame();
          });
        }
      };

      rafRef.current = window.requestAnimationFrame(() => {
        void scanFrame();
      });
    } catch {
      stopCameraScanner();
      setCameraError('ไม่สามารถเข้าถึงกล้องได้ (กรุณาอนุญาตสิทธิ์กล้อง หรือใช้การกรอกรหัสแทน)');
    }
  };

  if (!isOpen) return null;

  const handleSelectRosterStudent = (student: StudentRosterItem) => {
    soundEffects.play('click');
    setScannedStudent(student);
  };

  const handleMarkAttendance = async (student: StudentRosterItem) => {
    if (!isTeacher) return;
    await checkInStudentRecord({
      studentId: student.code,
      studentName: student.name,
      grade: student.grade,
      avatar: student.avatar,
      method: 'manual_teacher',
    });
  };

  const handleAwardBonusPoints = (id: string, amount: number) => {
    if (!isTeacher) return;
    soundEffects.play('victory');
    confetti({ particleCount: 50, spread: 50, origin: { y: 0.6 } });
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, points: s.points + amount } : s))
    );
    if (scannedStudent && scannedStudent.id === id) {
      const next = { ...scannedStudent, points: scannedStudent.points + amount };
      setScannedStudent(next);
      appendScanLog(scannedStudent.name, `ได้รับโบนัส +${amount} แต้ม`);
    }
    if (onRewardPoints) {
      onRewardPoints(amount, 'รับแต้มพิเศษผ่านการสแกน QR Code', {
        maxPerDay: 5,
        cooldownMs: 5000,
      });
    }
  };

  const handleLoadSampleRoster = () => {
    soundEffects.play('click');
    setStudents(SAMPLE_STUDENTS);
    setScannerMessage('โหลดรายชื่อห้องเรียนตัวอย่าง (5 คน) เรียบร้อยแล้ว');
  };

  const handleManualCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    await handleParsedQrValue(manualInput.trim(), 'manual_teacher');
    setManualInput('');
  };

  const handlePrintBatchQrSheet = async () => {
    soundEffects.play('click');
    const sourceList =
      students.length > 0
        ? students.map((s) => ({
            studentId: s.code,
            name: s.name,
            gradeRoom: s.grade,
            avatar: s.avatar,
          }))
        : getImmediatePorPor5Roster({}).map((s) => ({
            studentId: s.studentId,
            name: s.name,
            gradeRoom: s.fullGradeText,
            avatar: s.avatarEmoji,
          }));

    const finalList =
      sourceList.length > 0
        ? sourceList
        : SAMPLE_STUDENTS.map((s) => ({
            studentId: s.code,
            name: s.name,
            gradeRoom: s.grade,
            avatar: s.avatar,
          }));

    const policy = loadClassroomPolicy();
    const html = await buildBatchQrPassSheetHtml({
      students: finalList,
      roomCode: cleanRoomCode,
      academicYear: policy.academicYear,
    });
    printHtmlDocument({
      title: `บัตร QR Pass นักเรียนทั้งห้อง ${cleanRoomCode}`,
      orientation: 'portrait',
      marginMm: 10,
      html,
    });
  };

  const handlePrint = () => {
    soundEffects.play('click');
    if (!isTeacher || activeTab === 'myPass') {
      const cardEl = document.getElementById('student-qr-pass-card-sheet');
      if (cardEl) {
        printElementInIframe(cardEl, {
          title: `บัตรประจำตัวนักเรียน QR Pass - ${currentStudentName}`,
          orientation: 'portrait',
          marginMm: 12,
          preserveColors: true,
        });
        return;
      }
    }

    const attendedCount = students.filter((s) => s.attended).length;
    const hwCount = students.filter((s) => s.homeworkSubmitted).length;
    const rowsHtml = students
      .map(
        (s, idx) => `
        <tr>
          <td class="c">${idx + 1}</td>
          <td class="c mono">${escapePrintHtml(s.code)}</td>
          <td><strong>${escapePrintHtml(s.name)}</strong></td>
          <td class="c">${escapePrintHtml(s.grade)}</td>
          <td class="c">${s.attended ? '<span class="badge-pass">มาเรียน (เช็คชื่อแล้ว)</span>' : '<span class="badge-muted">ยังไม่เช็คชื่อ</span>'}</td>
          <td class="c">${s.homeworkSubmitted ? '<span class="badge-pass">ส่งแล้ว</span>' : '<span class="badge-muted">รอส่ง</span>'}</td>
          <td class="c mono">${s.points}</td>
        </tr>`
      )
      .join('');

    printHtmlDocument({
      title: `ใบลงชื่อเข้าเรียน QR Pass ห้อง ${cleanRoomCode}`,
      orientation: 'portrait',
      marginMm: 10,
      html: `
        <div class="doc-header">
          <h1>ใบเช็คชื่อเข้าห้องเรียนและส่งการบ้าน (QR Pass Attendance)</h1>
          <div class="doc-sub">รหัสห้องเรียน: ${escapePrintHtml(cleanRoomCode)} · วันที่ ${escapePrintHtml(formatThaiPrintDate())}</div>
          <div class="doc-meta">มาเรียนแล้ว ${attendedCount}/${students.length} คน · ส่งการบ้านแล้ว ${hwCount}/${students.length} คน</div>
        </div>
        <table>
          <thead>
            <tr>
              <th class="c" style="width:36px">ที่</th>
              <th class="c" style="width:90px">รหัส</th>
              <th>ชื่อ - นามสกุล</th>
              <th class="c" style="width:64px">ชั้น</th>
              <th class="c" style="width:125px">สถานะเช็คชื่อ</th>
              <th class="c" style="width:90px">การบ้าน</th>
              <th class="c" style="width:64px">แต้ม XP</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="7" class="c">ยังไม่มีรายชื่อนักเรียนในห้องนี้</td></tr>'}
          </tbody>
        </table>
        ${buildOfficialSignatureHtml()}
      `,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-3xl bg-slate-900 border border-indigo-500/30 text-white shadow-2xl flex flex-col my-auto overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-teal-950 via-slate-900 to-indigo-950 border-b border-indigo-500/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-teal-600/30 border border-teal-400/40 text-teal-300">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold bg-gradient-to-r from-teal-300 via-cyan-200 to-indigo-300 bg-clip-text text-transparent">
                  บัตรประจำตัวนักเรียน QR Pass &amp; สแกนเนอร์ห้องเรียน 📷
                </h2>
                <span className="px-2.5 py-0.5 text-[10px] rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 font-bold">
                  Real QR Check-in
                </span>
              </div>
              <p className="text-xs text-slate-400">
                สร้าง QR Code จริงสำหรับเช็คชื่อเข้าห้องเรียน ส่งการบ้าน และบันทึกข้อมูลลง Cloud Firestore
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition flex items-center gap-1.5 border border-slate-700 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-cyan-400" />
              <span>พิมพ์บัตร A4</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Switcher + Room Code */}
        <div className="px-6 py-2.5 bg-slate-950/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setActiveTab('myPass');
                stopCameraScanner();
                soundEffects.play('click');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'myPass'
                  ? 'bg-teal-600 text-white shadow-md'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>บัตรประจำตัวของฉัน (My Student Pass)</span>
            </button>
            {isTeacher && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('teacherScanner');
                  soundEffects.play('click');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'teacherScanner'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Scan className="w-3.5 h-3.5" />
                <span>ระบบสแกนเนอร์ครูผู้สอน (Classroom Scanner)</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label className="text-slate-400 font-semibold">รหัสห้อง:</label>
            <input
              type="text"
              value={roomCodeInput}
              onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
              placeholder="COD-2026"
              className="w-28 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-cyan-300 font-mono font-bold text-xs focus:outline-none focus:border-teal-400"
            />
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto max-h-[70vh]">
          {(!isTeacher || activeTab === 'myPass') ? (
            /* My Student Pass View */
            <div className="flex flex-col items-center justify-center space-y-5 py-2">
              <div
                id="student-qr-pass-card-sheet"
                data-print-container="true"
                className="w-full max-w-sm rounded-3xl p-1 bg-gradient-to-tr from-teal-500 via-indigo-600 to-pink-500 shadow-2xl"
              >
                <div className="rounded-[22px] bg-slate-950 p-6 space-y-4 text-center border border-white/10 relative overflow-hidden">
                  <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2">
                    <span className="font-bold text-teal-400">CODER KIDS ID PASS</span>
                    <span className="font-mono text-cyan-300">ห้อง {cleanRoomCode}</span>
                  </div>

                  <div className="w-16 h-16 rounded-full bg-slate-800 border-2 border-teal-400 mx-auto flex items-center justify-center text-3xl shadow-md">
                    {currentAvatar}
                  </div>

                  <div>
                    <h3 className="text-lg font-black text-white">{currentStudentName}</h3>
                    <p className="text-xs text-slate-400">
                      {cleanGrade} • รหัส: {cleanStudentCode}
                    </p>
                  </div>

                  {/* Real QR Code generated with qrcode */}
                  <div className="flex justify-center">
                    <QrCodeDisplay
                      value={qrCheckinUrl}
                      size={144}
                      alt={`QR Check-in ของ ${currentStudentName}`}
                    />
                  </div>

                  <div className="text-[11px] text-teal-300 font-mono">
                    สแกนเพื่อเช็คชื่อเข้าห้อง {cleanRoomCode} • ส่งการบ้าน • รับแต้ม
                  </div>
                </div>
              </div>

              <div className="text-center text-xs text-slate-400 max-w-md space-y-1">
                <p>
                  💡 QR Code นี้เข้ารหัสลิงก์เช็คอินจริงสำหรับห้อง <strong className="text-cyan-300">{cleanRoomCode}</strong> ครูผู้สอนสามารถใช้กล้องหรือมือถือสแกนเพื่อเช็คชื่อได้ทันที
                </p>
              </div>
            </div>
          ) : (
            /* Teacher Live QR Scanner & Attendance View */
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Left: Live Camera Scanner + Manual Check-in + Attendance Roster */}
              <div className="md:col-span-7 space-y-4">
                {/* Live Camera QR Scanner Card */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-indigo-500/30 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                      <Camera className="w-4 h-4" />
                      <span>สแกน QR Code จากกล้องจริง (Classroom Scanner)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void syncAttendanceFromCloud()}
                        disabled={isSyncingCloud}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${isSyncingCloud ? 'animate-spin' : ''}`} />
                        <span>รีเฟรช Cloud</span>
                      </button>
                      {isCameraActive ? (
                        <button
                          type="button"
                          onClick={stopCameraScanner}
                          className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <VideoOff className="w-3.5 h-3.5" />
                          <span>ปิดกล้อง</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void startCameraScanner()}
                          className="px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>เปิดกล้องสแกน QR</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isCameraActive && (
                    <div className="rounded-xl overflow-hidden bg-black border border-teal-500/40 relative">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full max-h-52 object-cover"
                      />
                      <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-black/70 text-[10px] text-teal-300 font-mono">
                        เล็งกล้องไปที่บัตร QR Code ของนักเรียน...
                      </div>
                    </div>
                  )}

                  {cameraError && (
                    <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-[11px] text-amber-200">
                      {cameraError}
                    </div>
                  )}

                  {scannerMessage && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-[11px] text-emerald-200 font-semibold">
                      {scannerMessage}
                    </div>
                  )}

                  {/* Manual Check-in / Paste ?qrCheckin= URL */}
                  <form onSubmit={(e) => void handleManualCheckInSubmit(e)} className="flex gap-2">
                    <input
                      type="text"
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      placeholder="พิมพ์รหัสนักเรียน (เช่น CK-04101) หรือวางลิงก์ ?qrCheckin=..."
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>เช็คชื่อ</span>
                    </button>
                  </form>
                </div>

                {/* Attendance Roster */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-bold text-white">
                    รายชื่อการเช็คชื่อห้อง {cleanRoomCode} ({students.length} คน)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handlePrintBatchQrSheet()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>พิมพ์บัตร QR ทั้งห้อง (8 ใบ/หน้า A4)</span>
                  </button>
                </div>

                {students.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-slate-950 border border-dashed border-slate-700 text-center space-y-3">
                    <p className="text-xs text-slate-300 font-semibold">
                      ยังไม่มีรายชื่อเช็คชื่อในห้อง {cleanRoomCode} วันนี้
                    </p>
                    <p className="text-[11px] text-slate-400">
                      สแกนบัตร QR ของนักเรียนด้วยกล้องหรือกรอกรหัสด้านบน หรือโหลดรายชื่อตัวอย่างเพื่อทดสอบ
                    </p>
                    <button
                      type="button"
                      onClick={handleLoadSampleRoster}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      โหลดรายชื่อห้องเรียนตัวอย่าง
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {students.map((st) => (
                      <div
                        key={st.id}
                        onClick={() => handleSelectRosterStudent(st)}
                        className="p-3 rounded-2xl bg-slate-950 border border-slate-800 hover:border-cyan-500 transition cursor-pointer flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-xl">
                            {st.avatar}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-white group-hover:text-cyan-300 transition-colors">
                              {st.name}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {st.code} • {st.grade}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {st.attended ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                              มาเรียนแล้ว
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400">
                              รอสแกน
                            </span>
                          )}
                          <span className="text-xs font-mono font-bold text-amber-400">
                            {st.points} แต้ม
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Selected/Scanned Student Result & Scan Activity Log */}
              <div className="md:col-span-5 space-y-4">
                {scannedStudent ? (
                  <div className="p-5 rounded-2xl bg-slate-950 border border-teal-500/40 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center text-2xl">
                        {scannedStudent.avatar}
                      </div>
                      <div>
                        <h4 className="font-bold text-white text-sm">{scannedStudent.name}</h4>
                        <p className="text-[11px] text-slate-400">
                          {scannedStudent.code} • {scannedStudent.grade}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2">
                      <button
                        type="button"
                        onClick={() => void handleMarkAttendance(scannedStudent)}
                        className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {scannedStudent.attended
                            ? 'เช็คชื่อเรียบร้อยแล้ว ✓'
                            : 'เช็คชื่อเข้าเรียน (+10 แต้ม)'}
                        </span>
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleAwardBonusPoints(scannedStudent.id, 20)}
                          className="py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>+20 ตอบคำถาม</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAwardBonusPoints(scannedStudent.id, 50)}
                          className="py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>+50 ส่งโครงงาน</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 text-center space-y-2">
                    <Scan className="w-9 h-9 text-slate-600 mx-auto" />
                    <p className="text-xs text-slate-400">
                      สแกน QR ของนักเรียน กรอกรหัส หรือคลิกชื่อนักเรียนเพื่อบันทึกคะแนน
                    </p>
                  </div>
                )}

                {/* Scan Activity Log */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    <span>บันทึกการเช็คชื่อล่าสุด:</span>
                  </div>
                  {scanLog.length === 0 ? (
                    <p className="text-[11px] text-slate-500">ยังไม่มีประวัติการเช็คชื่อในรอบนี้</p>
                  ) : (
                    <div className="space-y-1.5 text-[11px] text-slate-400 max-h-48 overflow-y-auto">
                      {scanLog.map((log, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-slate-900"
                        >
                          <span className="truncate">
                            <strong className="text-slate-200">{log.name}:</strong> {log.action}
                          </span>
                          <span className="font-mono text-slate-500 shrink-0">{log.time}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>💡 สามารถพิมพ์ใส่กระดาษการ์ดเคลือบพลาสติกเป็นบัตรประจำตัวนักเรียนจริงได้</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
