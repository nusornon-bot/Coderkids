import React, { useEffect, useMemo, useRef } from 'react';
import { Award, CheckCircle2, Lock, Printer, X, Sparkles, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { printElementInIframe } from '../../utils/printDocument.ts';
import {
  type CurriculumGradeLevel,
  computeAllGradesCertificateStatus,
} from '../../utils/missionNavigation.ts';

export type CertificateTrackId = 'core' | 'microbit' | 'master' | 'bebras' | 'coderKids2570';

export const PROJECT_2570_AWARD_OPTIONS = [
  'รางวัลชนะเลิศ',
  'รางวัลรองชนะเลิศอันดับ 1',
  'รางวัลรองชนะเลิศอันดับ 2',
  'รางวัลชมเชย',
  'ผู้ผ่านการอบรมและนำเสนอโครงงานสร้างสรรค์ดิจิทัล',
] as const;

interface CertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentName: string;
  schoolName: string;
  points: number;
  completedCount: number;
  initialTrack?: CertificateTrackId;
  initialAwardTitle?: string;
  initialProjectTitle?: string;
  studentGrade?: CurriculumGradeLevel;
  claimedActivities?: readonly string[];
  isTeacherAdmin?: boolean;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  isOpen,
  onClose,
  studentName,
  schoolName,
  points,
  initialTrack,
  initialAwardTitle,
  initialProjectTitle,
  studentGrade = 'ป.4',
  claimedActivities = [],
  isTeacherAdmin = false,
}) => {
  const certRef = useRef<HTMLDivElement | null>(null);

  const defaultTrackForGrade: CertificateTrackId =
    studentGrade === 'ป.6' ? 'master' : studentGrade === 'ป.5' ? 'microbit' : 'core';

  const gradeCertStatus = useMemo(
    () => computeAllGradesCertificateStatus(claimedActivities, studentGrade, Boolean(isTeacherAdmin)),
    [claimedActivities, studentGrade, isTeacherAdmin]
  );

  const [selectedTrack, setSelectedTrack] = React.useState<CertificateTrackId>(
    initialTrack || defaultTrackForGrade
  );
  const [customStudentName, setCustomStudentName] = React.useState<string>(studentName);
  const [customSchoolName, setCustomSchoolName] = React.useState<string>(
    schoolName || 'โรงเรียนอนุบาลนราธิวาส'
  );
  const [teacherName, setTeacherName] = React.useState<string>('นายนุสรณ์ อ่อนทอง และคณะ');
  const [directorName, setDirectorName] = React.useState<string>('นางสาววันเพ็ญ นุ้ยสกุล');
  const [awardTitle, setAwardTitle] = React.useState<string>(
    initialAwardTitle || PROJECT_2570_AWARD_OPTIONS[0]
  );
  const [projectTitle, setProjectTitle] = React.useState<string>(
    initialProjectTitle || 'โครงงานสร้างสรรค์ดิจิทัลเพื่อแก้ปัญหาในชีวิตประจำวัน'
  );
  const [emailStatus, setEmailStatus] = React.useState<{ text: string; success: boolean } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedTrack(initialTrack || defaultTrackForGrade);
    setCustomStudentName(studentName);
    setCustomSchoolName(
      initialTrack === 'coderKids2570'
        ? 'โรงเรียนอนุบาลนราธิวาส'
        : schoolName || 'โรงเรียนอนุบาลนราธิวาส'
    );
    if (initialAwardTitle) setAwardTitle(initialAwardTitle);
    if (initialProjectTitle) setProjectTitle(initialProjectTitle);
    setEmailStatus(null);
  }, [
    isOpen,
    initialTrack,
    defaultTrackForGrade,
    studentName,
    schoolName,
    initialAwardTitle,
    initialProjectTitle,
  ]);

  const certNumber = useMemo(() => {
    const prefix = selectedTrack === 'coderKids2570' ? 'CK2570-ANB' : 'CH-2026';
    const seed = Math.abs(
      `${studentName}-${selectedTrack}-${projectTitle}`
        .split('')
        .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 900000, 100000)
    );
    return `${prefix}-${String(100000 + (seed % 899999))}`;
  }, [studentName, selectedTrack, projectTitle]);

  if (!isOpen) return null;

  const isProject2570 = selectedTrack === 'coderKids2570';

  const tracks: Record<
    CertificateTrackId,
    {
      titleEn: string;
      titleTh: string;
      curriculum: string;
      desc: string;
      badgeColor: string;
    }
  > = {
    core: {
      titleEn: 'COMPUTATIONAL THINKING EXPLORER',
      titleTh: 'เกียรติบัตรวิทยาการคำนวณขั้นพื้นฐาน (ป.4)',
      curriculum:
        'หลักสูตรวิทยาการคำนวณและเทคโนโลยีดิจิทัลสร้างสรรค์ (Computing Science & Digital Literacy)',
      desc: 'ได้ผ่านการเรียนรู้ ปฏิบัติการแก้ปัญหา และพัฒนาผลงานครบทั้ง 4 ด้าน: ความปลอดภัยดิจิทัลและการปกป้องข้อมูลส่วนบุคคล (PDPA), การคิดเป็นลำดับขั้นและออกแบบอัลกอริทึม, ปฏิบัติการเขียนโค้ด Scratch ตลอดจนการสะท้อนผลการเรียนรู้เชิงสร้างสรรค์',
      badgeColor: 'from-amber-400 to-amber-600',
    },
    microbit: {
      titleEn: 'MICRO:BIT & IOT ROBOTICS MAKER',
      titleTh: 'เกียรติบัตรนักประดิษฐ์สมองกลและ IoT (ป.5)',
      curriculum:
        'หลักสูตรระบบสมองกลฝังตัวและการเชื่อมต่อข้อมูลเซนเซอร์ (Embedded Systems & IoT Data Logging)',
      desc: 'มีความเชี่ยวชาญในการเขียนโปรแกรมควบคุมบอร์ด Micro:bit V2, การต่อวงจรเซนเซอร์อุณหภูมิ แสง ความชื้น และการพัฒนาโครงงาน STEM เพื่อแก้ปัญหาในชุมชนและสิ่งแวดล้อม',
      badgeColor: 'from-teal-500 to-emerald-600',
    },
    master: {
      titleEn: 'ADVANCED CODING & ALGORITHMIC MASTER',
      titleTh: 'เกียรติบัตรการเขียนโปรแกรมและการคิดขั้นสูง (ป.6)',
      curriculum:
        'หลักสูตรการคิดเชิงนามธรรมและการเขียนโปรแกรมข้อความ (Text-based & Junior Python Programming)',
      desc: 'ผ่านการทดสอบสมรรถนะการเขียนโปรแกรมระดับสูง การแก้จุดบกพร่อง (Debugging), การออกแบบอัลกอริทึมค้นหาและเรียงลำดับ ตลอดจนความปลอดภัยและการใช้ AI อย่างมีจริยธรรม',
      badgeColor: 'from-indigo-600 to-purple-600',
    },
    bebras: {
      titleEn: 'BEBRAS COMPUTATIONAL CHALLENGE 2026',
      titleTh: 'เกียรติบัตรผู้พิชิตการคิดเชิงคำนวณนานาชาติ Bebras',
      curriculum:
        'การทดสอบสมรรถนะการคิดเชิงคำนวณตามมาตรฐานสากล (Bebras International Challenge Standard)',
      desc: 'ผ่านเกณฑ์ประเมิน 4 เสาหลักการคิดเชิงคำนวณ: การแยกย่อยปัญหา (Decomposition), การจดจำรูปแบบ (Pattern Recognition), การคิดเชิงนามธรรม (Abstraction) และการออกแบบอัลกอริทึม (Algorithm Design)',
      badgeColor: 'from-amber-500 to-rose-600',
    },
    coderKids2570: {
      titleEn: 'CODER KIDS 2570 · DIGITAL CREATOR AWARD',
      titleTh: 'เกียรติบัตรกิจกรรม "สุดยอดนักสร้างสรรค์ดิจิทัล"',
      curriculum:
        'โครงการ Coder Kids โปรแกรมเมอร์รุ่นจิ๋ว ประจำปีงบประมาณ 2570 · ฝ่ายบริหารงานวิชาการ โรงเรียนอนุบาลนราธิวาส',
      desc: 'ได้เข้าร่วมกิจกรรมฝึกปฏิบัติการคิดเชิงคำนวณ การเขียนโปรแกรมเชิงสร้างสรรค์ และการใช้งานเทคโนโลยีสารสนเทศอย่างปลอดภัยและมีจริยธรรม พร้อมส่งผลงานเข้าร่วมประกวดและนำเสนอโครงงานดิจิทัลได้อย่างยอดเยี่ยม',
      badgeColor: 'from-amber-500 to-indigo-700',
    },
  };

  const currentTrack = tracks[selectedTrack];
  const trackGradeMap: Partial<Record<CertificateTrackId, CurriculumGradeLevel>> = {
    core: 'ป.4',
    microbit: 'ป.5',
    master: 'ป.6',
  };
  const selectedTrackGrade = trackGradeMap[selectedTrack];
  const selectedEligibility = selectedTrackGrade ? gradeCertStatus[selectedTrackGrade] : null;
  const isTrackLocked = Boolean(selectedEligibility && !selectedEligibility.unlocked);

  const displayName =
    customStudentName.trim() || studentName.trim() || 'ผู้เรียนคนเก่ง วิทยาการคำนวณ';
  const displaySchool =
    customSchoolName.trim() || schoolName.trim() || 'โรงเรียนอนุบาลนราธิวาส';
  const certDate = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handlePrint = () => {
    if (isTrackLocked) return;
    printElementInIframe(certRef.current, {
      title: `${currentTrack.titleTh} - ${displayName}`,
      orientation: 'landscape',
      marginMm: 8,
      preserveColors: true,
    });
  };

  const handleTriggerConfetti = () => {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto print:static print:bg-white print:p-0">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 max-w-4xl w-full p-6 sm:p-8 shadow-2xl my-8 print:shadow-none print:border-0 print:my-0 print:p-0">
        {/* Top Modal Controls */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-5 print:hidden">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              เกียรติบัตรมาตรฐานรับรองการเรียนรู้และรางวัลประกวดโครงงาน
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleTriggerConfetti}
              className="p-2 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors cursor-pointer"
              title="ฉลองความสำเร็จ!"
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              aria-label="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Track Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4 print:hidden">
          {(
            [
              { id: 'coderKids2570', label: '🏆 โครงการ Coder Kids 2570', grade: null },
              { id: 'core', label: '1. วิทยาการคำนวณ ป.4', grade: 'ป.4' as CurriculumGradeLevel },
              { id: 'microbit', label: '2. Micro:bit & IoT ป.5', grade: 'ป.5' as CurriculumGradeLevel },
              { id: 'master', label: '3. Coding Master ป.6', grade: 'ป.6' as CurriculumGradeLevel },
              { id: 'bebras', label: '4. Bebras Challenge', grade: null },
            ] as const
          ).map((t) => {
            const elig = t.grade ? gradeCertStatus[t.grade] : null;
            const statusLine = elig
              ? isTeacherAdmin
                ? `พรีวิวครู · ${elig.completedMissions}/${elig.requiredMissions}`
                : elig.unlocked
                ? `✓ ปลดล็อก · ${elig.completedMissions}/${elig.requiredMissions}`
                : elig.isGradeLockedOut
                ? `🔒 เฉพาะชั้น ${t.grade}+`
                : `🔒 ${elig.percent}% (${elig.completedMissions}/${elig.requiredMissions})`
              : 'พร้อมออกเกียรติบัตร';
            return (
              <button
                key={t.id}
                onClick={() => setSelectedTrack(t.id)}
                className={`p-2.5 rounded-xl text-xs font-bold transition-all text-left border cursor-pointer flex flex-col gap-0.5 ${
                  selectedTrack === t.id
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-900 dark:text-indigo-200 ring-2 ring-indigo-200 dark:ring-indigo-900 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span className="truncate">{t.label}</span>
                <span
                  className={`text-[10px] font-mono tabular-nums truncate ${
                    elig && !elig.unlocked
                      ? 'text-amber-700 dark:text-amber-400'
                      : elig && elig.unlocked
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-400'
                  }`}
                >
                  {statusLine}
                </span>
              </button>
            );
          })}
        </div>

        {/* Grade Certificate Eligibility Banner */}
        {selectedEligibility && (
          <div
            className={`mb-5 p-3.5 rounded-2xl border text-xs print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isTrackLocked
                ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                : 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            <div className="space-y-1">
              <div className="font-extrabold flex items-center gap-1.5">
                {isTrackLocked ? (
                  <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <span>
                  {isTrackLocked
                    ? `เกียรติบัตรระดับชั้น ${selectedEligibility.gradeLevel} ยังไม่ปลดล็อก`
                    : isTeacherAdmin
                    ? `โหมดคุณครู · ดูตัวอย่างและพิมพ์เกียรติบัตรระดับชั้น ${selectedEligibility.gradeLevel}`
                    : `ปลดล็อกเกียรติบัตรระดับชั้น ${selectedEligibility.gradeLevel} เรียบร้อยแล้ว!`}
                </span>
              </div>
              <div className="text-[11px] opacity-90">
                {selectedEligibility.missingSummaryText} · {selectedEligibility.tierBreakdownText}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-28 h-2 rounded-full bg-white/70 dark:bg-slate-900 overflow-hidden border border-black/10">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isTrackLocked ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${selectedEligibility.percent}%` }}
                />
              </div>
              <span className="font-mono font-black tabular-nums">
                {selectedEligibility.percent}%
              </span>
            </div>
          </div>
        )}

        {/* Editable Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5 p-3.5 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs print:hidden">
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
              ชื่อนักเรียนผู้รับเกียรติบัตร:
            </label>
            <input
              type="text"
              value={customStudentName}
              onChange={(e) => setCustomStudentName(e.target.value)}
              className="w-full p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-bold focus:border-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
              โรงเรียน / สถาบัน:
            </label>
            <input
              type="text"
              value={customSchoolName}
              onChange={(e) => setCustomSchoolName(e.target.value)}
              className="w-full p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-bold focus:border-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
              {isProject2570 ? 'ผู้รับผิดชอบโครงการ:' : 'ชื่อครูผู้รับรอง:'}
            </label>
            <input
              type="text"
              value={teacherName}
              onChange={(e) => setTeacherName(e.target.value)}
              className="w-full p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-bold focus:border-indigo-500 outline-none"
            />
          </div>

          {isProject2570 && (
            <>
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  ระดับรางวัลประกวด:
                </label>
                <select
                  value={awardTitle}
                  onChange={(e) => setAwardTitle(e.target.value)}
                  className="w-full p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-bold focus:border-indigo-500 outline-none"
                >
                  {PROJECT_2570_AWARD_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  ชื่อผลงาน / โครงงานดิจิทัล:
                </label>
                <input
                  type="text"
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  className="w-full p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-bold focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">
                  ผู้อำนวยการสถานศึกษา:
                </label>
                <input
                  type="text"
                  value={directorName}
                  onChange={(e) => setDirectorName(e.target.value)}
                  className="w-full p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 font-bold focus:border-indigo-500 outline-none"
                />
              </div>
            </>
          )}
        </div>

        {/* The Printable Certificate Design */}
        <div
          ref={certRef}
          className="relative bg-gradient-to-br from-amber-50/60 via-white to-indigo-50/50 border-8 border-double border-amber-600/50 rounded-2xl p-8 sm:p-12 text-center shadow-inner text-slate-900 overflow-hidden"
        >
          {isTrackLocked && (
            <div className="mb-4 mx-auto max-w-md py-1.5 px-4 rounded-xl bg-amber-100/90 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-center gap-1.5 print:hidden">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                ตัวอย่างก่อนปลดล็อก · ความก้าวหน้า {selectedEligibility?.percent}% ({selectedEligibility?.completedMissions}/{selectedEligibility?.requiredMissions} ภารกิจ)
              </span>
            </div>
          )}

          {/* Certificate Header Emblem */}
          <div
            className={`mx-auto w-16 h-16 rounded-full bg-gradient-to-br ${currentTrack.badgeColor} text-white flex items-center justify-center shadow-md mb-4`}
          >
            {isProject2570 ? <Trophy className="w-8 h-8" /> : <Award className="w-9 h-9" />}
          </div>

          <div className="text-xs font-semibold text-amber-700 uppercase tracking-widest mb-1">
            {currentTrack.titleEn}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
            {currentTrack.titleTh}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto mb-5">
            {currentTrack.curriculum}
          </p>

          <div className="my-5">
            <span className="text-xs text-slate-500">ขอมอบเกียรติบัตรฉบับนี้เพื่อแสดงว่า</span>
            <div className="text-xl sm:text-2xl font-bold text-indigo-900 underline decoration-indigo-400 decoration-2 underline-offset-8 my-2">
              {displayName}
            </div>
            <div className="text-xs font-medium text-slate-600">{displaySchool}</div>
          </div>

          {isProject2570 && (
            <div className="my-4 py-3 px-4 rounded-xl bg-amber-50/80 border border-amber-200/80 max-w-xl mx-auto">
              <div className="text-sm sm:text-base font-extrabold text-amber-900">
                ได้รับ {awardTitle}
              </div>
              <div className="text-xs sm:text-sm text-slate-700 mt-1">
                ผลงานโครงงานดิจิทัล: <span className="font-semibold text-slate-900">“{projectTitle}”</span>
              </div>
            </div>
          )}

          <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed mb-6">
            {currentTrack.desc}
          </p>

          {/* Metadata strip (zero static pills) */}
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500 pt-4 border-t border-slate-200">
            {isProject2570 ? (
              <span>
                ปีงบประมาณ: <strong className="text-indigo-800 tabular-nums">พ.ศ. 2570</strong>
              </span>
            ) : selectedEligibility ? (
              <>
                <span>
                  เกณฑ์ระดับชั้น:{' '}
                  <strong className="text-indigo-800">
                    {selectedEligibility.gradeLevel} ({selectedEligibility.tierBreakdownText})
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  คะแนนสะสม: <strong className="text-indigo-700 tabular-nums">{points} แต้ม</strong>
                </span>
              </>
            ) : (
              <span>
                คะแนนสะสม: <strong className="text-indigo-700 tabular-nums">{points} แต้ม</strong>
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span>
              วันที่ออกเอกสาร: <strong className="text-slate-700">{certDate}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              เลขที่เกียรติบัตร: <strong className="font-mono text-slate-700 tabular-nums">{certNumber}</strong>
            </span>
          </div>

          {/* Signatures */}
          <div className="mt-8 pt-6 border-t border-slate-100 grid grid-cols-2 gap-8 max-w-lg mx-auto text-xs text-slate-500">
            <div>
              <div className="font-serif italic font-bold text-slate-800 text-sm mb-1">
                {teacherName}
              </div>
              <div className="border-t border-slate-300 pt-1">
                {isProject2570
                  ? 'ผู้รับผิดชอบโครงการ Coder Kids โปรแกรมเมอร์รุ่นจิ๋ว'
                  : 'ครูผู้สอน / ผู้ประเมินการเรียนรู้'}
              </div>
            </div>
            <div>
              <div className="font-serif italic font-bold text-indigo-800 text-sm mb-1">
                {isProject2570 ? directorName : 'สพฐ. & สสวท. Standard'}
              </div>
              <div className="border-t border-slate-300 pt-1">
                {isProject2570
                  ? `ผู้อำนวยการ${displaySchool}`
                  : 'มาตรฐานหลักสูตรแกนกลาง ว 4.2'}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons & Gmail Dispatch */}
        <div className="mt-6 space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800 print:hidden">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                อีเมลรับเกียรติบัตร:
              </span>
              <input
                type="email"
                placeholder="เช่น student@school.ac.th"
                defaultValue="nusorn.ont@thaimooc.ac.th"
                id="cert-email-input"
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <button
              disabled={isTrackLocked}
              onClick={() => {
                if (isTrackLocked) return;
                const emailInput =
                  (document.getElementById('cert-email-input') as HTMLInputElement)?.value ||
                  'nusorn.ont@thaimooc.ac.th';
                const win = window as unknown as {
                  google?: {
                    script?: {
                      run?: {
                        withSuccessHandler: (cb: () => void) => {
                          withFailureHandler: (cb: (err: { message?: string }) => void) => {
                            sendCertificateEmail: (
                              name: string,
                              school: string,
                              pts: number,
                              email: string
                            ) => void;
                          };
                        };
                      };
                    };
                  };
                };
                if (win.google?.script?.run) {
                  win.google.script.run
                    .withSuccessHandler(() => {
                      setEmailStatus({
                        text: `ส่งเกียรติบัตรไปยัง ${emailInput} สำเร็จเรียบร้อยผ่าน Gmail`,
                        success: true,
                      });
                    })
                    .withFailureHandler((err) => {
                      setEmailStatus({
                        text: `เกิดข้อผิดพลาดในการส่งอีเมล: ${err?.message || 'ไม่สามารถส่งได้'}`,
                        success: false,
                      });
                    })
                    .sendCertificateEmail(displayName, displaySchool, points, emailInput);
                } else {
                  setEmailStatus({
                    text: `เตรียมข้อมูลส่งเกียรติบัตรไปยัง ${emailInput} เรียบร้อยแล้ว (สามารถพิมพ์หรือบันทึกเป็น PDF ได้ทันที)`,
                    success: true,
                  });
                }
                confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 font-semibold rounded-xl text-xs shadow-sm transition-all ${
                isTrackLocked
                  ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                  : 'bg-rose-600 hover:bg-rose-700 text-white active:scale-95 cursor-pointer'
              }`}
            >
              <span>{isTrackLocked ? '🔒 ยังไม่ปลดล็อก' : 'ส่งเกียรติบัตรเข้า Gmail'}</span>
            </button>
          </div>

          {emailStatus && (
            <div
              className={`p-2.5 rounded-lg text-xs flex items-center justify-between ${
                emailStatus.success
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                  : 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
              }`}
            >
              <span>{emailStatus.text}</span>
              <button
                onClick={() => setEmailStatus(null)}
                className="ml-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {isTrackLocked ? (
                <>
                  <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {selectedEligibility?.missingSummaryText} เพื่อปลดล็อกการพิมพ์เกียรติบัตร
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {isProject2570
                      ? 'รูปแบบเกียรติบัตรเฉพาะโครงการ Coder Kids 2570 โรงเรียนอนุบาลนราธิวาส'
                      : selectedEligibility
                      ? `ผ่านเกณฑ์หลักสูตรชั้น ${selectedEligibility.gradeLevel} (${selectedEligibility.completedMissions}/${selectedEligibility.requiredMissions} ภารกิจ) ตามมาตรฐาน สพฐ.`
                      : 'ผ่านเกณฑ์การเรียนรู้ครบถ้วนตามหลักสูตร สพฐ.'}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                disabled={isTrackLocked}
                onClick={handlePrint}
                className={`inline-flex items-center gap-2 px-5 py-2.5 font-semibold rounded-xl text-xs sm:text-sm shadow-sm transition-all ${
                  isTrackLocked
                    ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white active:scale-95 cursor-pointer'
                }`}
              >
                {isTrackLocked ? <Lock className="w-4 h-4" /> : <Printer className="w-4 h-4" />}
                <span>{isTrackLocked ? 'ยังไม่ปลดล็อกการพิมพ์ PDF' : 'พิมพ์หรือบันทึกเป็น PDF'}</span>
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
