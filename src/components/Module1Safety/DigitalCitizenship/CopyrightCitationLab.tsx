import React, { useState, useMemo } from 'react';
import { Scale, CheckCircle2, XCircle, Copy, Check, FileText } from 'lucide-react';
import {
  buildThaiCitationText,
  type CreativeCommonsCode,
} from '../../../utils/digitalCitizenshipLogic.ts';
import { soundEffects } from '../../../utils/soundEffects.ts';

interface CopyrightCitationLabProps {
  isCompleted: boolean;
  onComplete: (xp: number, reason: string) => void;
}

interface LicenseQuizItem {
  id: string;
  situation: string;
  options: Array<{ code: string; label: string; isCorrect: boolean }>;
  explanation: string;
}

const LICENSE_QUIZ: LicenseQuizItem[] = [
  {
    id: 'cc_1',
    situation:
      'นักเรียนต้องการนำภาพถ่ายธรรมชาติจากเว็บไซต์มาใส่ในสไลด์นำเสนอโครงงานส่งครู โดยอยากปรับขนาดภาพได้และไม่ทำขาย ควรเลือกภาพที่มีสัญลักษณ์ใดและทำอย่างไร?',
    options: [
      { code: 'CC BY', label: 'CC BY — นำมาใช้ได้ฟรี แต่ต้องเขียนชื่อผู้ถ่ายภาพและแหล่งที่มาไว้ใต้ภาพ', isCorrect: true },
      { code: 'NoCredit', label: 'คัดลอกจาก Google รูปภาพใดก็ได้โดยไม่ต้องสนใจเจ้าของภาพ', isCorrect: false },
      { code: 'CC BY-ND', label: 'ตัดต่อแก้ไขภาพตามใจชอบได้แม้ติดป้าย ND (No Derivatives)', isCorrect: false },
    ],
    explanation:
      'CC BY (Attribution) อนุญาตให้นำไปใช้และดัดแปลงได้ โดยมีเงื่อนไขสำคัญคือต้องให้เครดิตเจ้าของผลงานเดิมเสมอ',
  },
  {
    id: 'cc_2',
    situation:
      'นักเรียนพบเพลงประกอบเกมที่มีสัญลักษณ์ CC BY-NC (NonCommercial) ข้อใดคือนำไปใช้ได้ถูกต้องตามเงื่อนไข?',
    options: [
      { code: 'SchoolProject', label: 'ใช้ประกอบเกม Scratch เพื่อส่งการบ้านในห้องเรียนพร้อมระบุเครดิตผู้แต่งเพลง', isCorrect: true },
      { code: 'SellGame', label: 'นำไปใส่ในคลิปหรือเกมที่เปิดขายหารายได้เชิงพาณิชย์โดยไม่ขออนุญาตเพิ่ม', isCorrect: false },
      { code: 'SpeedUp', label: 'เร่งความเร็วเพลง 1.2 เท่าเพื่อให้ไม่ต้องให้เครดิตเจ้าของเดิม', isCorrect: false },
    ],
    explanation:
      'NC (NonCommercial) แปลว่าห้ามนำไปใช้เพื่อแสวงหากำไร/การค้า การนำมาใช้ส่งการบ้านในห้องเรียนพร้อมระบุเครดิตทำได้อย่างถูกต้อง',
  },
  {
    id: 'cc_3',
    situation:
      'สัญลักษณ์ CC0 (Public Domain) บนภาพไอคอนหรือเสียงเอฟเฟกต์มีความหมายว่าอย่างไร?',
    options: [
      { code: 'PublicDomain', label: 'ผู้สร้างยกให้เป็นสาธารณสมบัติ นำไปใช้ ดัดแปลง และต่อยอดได้อย่างอิสระ', isCorrect: true },
      { code: 'ZeroUse', label: 'ห้ามทุกคนบนโลกนำไปใช้งานโดยเด็ดขาด (0% การใช้งาน)', isCorrect: false },
      { code: 'PaidOnly', label: 'ต้องเสียเงินซื้อลิขสิทธิ์ทุกครั้งก่อนดาวน์โหลด', isCorrect: false },
    ],
    explanation:
      'CC0 หมายถึงเจ้าของผลงานสละสิทธิ์ลิขสิทธิ์ให้เป็นสาธารณสมบัติ ทำให้เด็ก ๆ นำไปใช้ประกอบชิ้นงานได้อย่างสบายใจ (แต่การให้เครดิตเพิ่มเติมก็ยังเป็นมารยาทที่ดี)',
  },
];

const CC_GUIDE: Array<{ code: CreativeCommonsCode; name: string; summary: string }> = [
  { code: 'CC0', name: 'สาธารณสมบัติ', summary: 'ใช้งานและดัดแปลงได้อิสระ' },
  { code: 'CC BY', name: 'ระบุที่มา', summary: 'ใช้และดัดแปลงได้ ต้องใส่ชื่อผู้สร้าง' },
  { code: 'CC BY-NC', name: 'ไม่ใช้เพื่อการค้า', summary: 'ใช้เรียน/ส่งงานได้ ห้ามนำไปขายหารายได้' },
  { code: 'CC BY-ND', name: 'ห้ามดัดแปลง', summary: 'แชร์ต่อได้ทั้งชิ้น ห้ามตัดต่อหรือแก้ไขต้นฉบับ' },
];

export const CopyrightCitationLab: React.FC<CopyrightCitationLabProps> = ({
  isCompleted,
  onComplete,
}) => {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  // Citation Builder State
  const [workTitle, setWorkTitle] = useState('เสียงดนตรีประกอบเกมเขาวงกต');
  const [creatorName, setCreatorName] = useState('ทีม Coder Kids Sound Archive');
  const [sourceUrl, setSourceUrl] = useState('https://scratch.mit.edu/projects/example');
  const [license, setLicense] = useState<CreativeCommonsCode>('CC BY');
  const [usedForNote, setUsedForNote] = useState('ใช้ประกอบโครงงานวิชาวิทยาการคำนวณ ป.5');
  const [copied, setCopied] = useState(false);

  const generatedCitation = useMemo(
    () =>
      buildThaiCitationText({
        workTitle,
        creatorName,
        sourceUrl,
        license,
        usedForNote,
      }),
    [workTitle, creatorName, sourceUrl, license, usedForNote]
  );

  const handleAnswer = (q: LicenseQuizItem, optIdx: number) => {
    setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
    const isCorrect = q.options[optIdx].isCorrect;
    if (isCorrect) {
      soundEffects.play('correct');
      setSolvedIds((prev) => {
        const next = prev.includes(q.id) ? prev : [...prev, q.id];
        if (next.length === LICENSE_QUIZ.length && !isCompleted) {
          onComplete(25, 'ผ่านภารกิจลิขสิทธิ์ Creative Commons และการเขียนอ้างอิง');
        }
        return next;
      });
    } else {
      soundEffects.play('error');
    }
  };

  const handleCopyCitation = async () => {
    try {
      await navigator.clipboard.writeText(generatedCitation);
      setCopied(true);
      soundEffects.play('click');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1 pb-4 border-b border-slate-200 dark:border-slate-800 max-w-3xl">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          ภารกิจที่ 4 · ลิขสิทธิ์ &amp; การอ้างอิง (Copyright &amp; Creative Commons) · ผ่านแบบฝึกแล้ว {solvedIds.length}/{LICENSE_QUIZ.length} ข้อ
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white">
          จับคู่สัญญาอนุญาต Creative Commons &amp; เครื่องมือสร้างเครดิตผลงาน
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          เรียนรู้การใช้ภาพ เพลง โค้ด และเครื่องมือ AI อย่างเคารพทรัพย์สินทางปัญญา พร้อมเครื่องมือสร้างบรรทัดอ้างอิงนำไปแปะท้ายโครงงานได้ทันที
        </p>
      </div>

      {/* Creative Commons Quick Reference Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {CC_GUIDE.map((item) => (
          <div
            key={item.code}
            className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-1"
          >
            <div className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">
              {item.code}
            </div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">{item.name}</div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{item.summary}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive CC License Matching Quiz */}
        <div className="lg:col-span-7 space-y-4">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>แบบฝึกสถานการณ์ลิขสิทธิ์ (ตอบถูกครบ 3 ข้อเพื่อผ่านภารกิจ)</span>
          </div>

          {LICENSE_QUIZ.map((q, qIdx) => {
            const picked = answers[q.id];
            return (
              <div
                key={q.id}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                  ข้อ {qIdx + 1}: {q.situation}
                </div>
                <div className="space-y-2">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = picked === oIdx;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => handleAnswer(q, oIdx)}
                        className={`w-full text-left p-3 rounded-xl border text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? opt.isCorrect
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-950 dark:text-emerald-100 font-semibold'
                              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 text-rose-950 dark:text-rose-100 font-semibold'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {picked !== undefined && (
                  <div className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 pt-1">
                    {q.options[picked].isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <span>{q.explanation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right: Citation & Credit Builder Tool */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              เครื่องมือสร้างข้อความให้เครดิต / อ้างอิง
            </h4>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ประเภทการอ้างอิง / สัญญาอนุญาต
              </label>
              <select
                value={license}
                onChange={(e) => setLicense(e.target.value as CreativeCommonsCode)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="CC BY">CC BY (ระบุที่มา)</option>
                <option value="CC BY-NC">CC BY-NC (ไม่ใช้เพื่อการค้า)</option>
                <option value="CC BY-ND">CC BY-ND (ห้ามดัดแปลง)</option>
                <option value="CC0">CC0 (สาธารณสมบัติ)</option>
                <option value="AI-Assisted">หมายเหตุการใช้ AI ช่วยเรียนรู้ (AI Attribution)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ชื่อภาพ / เพลง / โค้ด หรือชื่อชิ้นงาน
              </label>
              <input
                type="text"
                value={workTitle}
                onChange={(e) => setWorkTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {license === 'AI-Assisted' ? 'ชื่อเครื่องมือ AI ที่ใช้ช่วย' : 'ชื่อเจ้าของผลงาน / ผู้สร้าง'}
              </label>
              <input
                type="text"
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                ลิงก์แหล่งที่มา (ไม่บังคับ)
              </label>
              <input
                type="text"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {license === 'AI-Assisted' ? 'ใช้ AI ช่วยทำขั้นตอนใด' : 'หมายเหตุการใช้งาน'}
              </label>
              <input
                type="text"
                value={usedForNote}
                onChange={(e) => setUsedForNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              ตัวอย่างข้อความอ้างอิงพร้อมนำไปวางท้ายงาน
            </div>
            <p className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed break-words">
              {generatedCitation}
            </p>
            <button
              type="button"
              onClick={() => void handleCopyCitation()}
              className="w-full py-2 px-3 rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'คัดลอกข้อความอ้างอิงแล้ว' : 'คัดลอกข้อความอ้างอิง'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
