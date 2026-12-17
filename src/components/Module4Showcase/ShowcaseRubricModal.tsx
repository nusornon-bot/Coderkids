import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, ClipboardCheck, ExternalLink, X } from 'lucide-react';
import type { ShowcaseProject, ShowcaseRubricEvaluation } from '../../types/index.ts';
import { buildShowcaseRubricEvaluation } from '../../utils/showcaseProjectSync.ts';
import { soundEffects } from '../../utils/soundEffects.ts';

export interface ShowcaseRubricCriterion {
  key: 'computationalThinking' | 'codingQuality' | 'creativityImpact' | 'presentationEthics';
  title: string;
  subtitle: string;
  levels: Record<1 | 2 | 3 | 4, string>;
}

export const SHOWCASE_RUBRIC_CRITERIA: ShowcaseRubricCriterion[] = [
  {
    key: 'computationalThinking',
    title: '1. การคิดเชิงคำนวณและขั้นตอนวิธี',
    subtitle: 'Computational Thinking & Algorithm',
    levels: {
      4: 'แยกย่อยปัญหาและออกแบบขั้นตอนวิธีชัดเจน มีประสิทธิภาพ',
      3: 'ออกแบบขั้นตอนวิธีเป็นระบบ แก้ไขข้อผิดพลาดได้เอง',
      2: 'เรียงลำดับขั้นตอนพื้นฐานได้ แต่ยังมีจุดติดขัดบางส่วน',
      1: 'ต้องมีครูชี้แนะในการวางแผนขั้นตอนการทำงาน',
    },
  },
  {
    key: 'codingQuality',
    title: '2. คุณภาพโค้ดและการทำงานของชิ้นงาน',
    subtitle: 'Coding & Functionality',
    levels: {
      4: 'ชิ้นงานทำงานสมบูรณ์ ไร้บั๊ก ใช้ลูป/เงื่อนไข/ตัวแปรคล่อง',
      3: 'ชิ้นงานทำงานตามเป้าหมายครบถ้วน มีจุดปรับปรุงเล็กน้อย',
      2: 'ชิ้นงานทำงานได้บางส่วน ยังขาดฟังก์ชันหลักบางอย่าง',
      1: 'อยู่ระหว่างประกอบคำสั่งเบื้องต้น ยังไม่สมบูรณ์',
    },
  },
  {
    key: 'creativityImpact',
    title: '3. ความคิดสร้างสรรค์และประโยชน์ใช้งาน',
    subtitle: 'Creativity & Real-World Impact',
    levels: {
      4: 'แนวคิดโดดเด่น แปลกใหม่ แก้ปัญหาจริงและเป็นประโยชน์มาก',
      3: 'มีความคิดริเริ่ม ต่อยอดจากตัวอย่างได้อย่างน่าสนใจ',
      2: 'ดัดแปลงชิ้นงานจากต้นแบบได้บางส่วน',
      1: 'ทำตามตัวอย่างพื้นฐาน ยังไม่มีการดัดแปลงเพิ่มเติม',
    },
  },
  {
    key: 'presentationEthics',
    title: '4. การนำเสนอ สะท้อนคิด และจริยธรรมดิจิทัล',
    subtitle: 'Presentation, Reflection & Digital Ethics',
    levels: {
      4: 'อธิบายแนวคิดและปัญหาที่พบได้ลึกซึ้ง ปลอดภัย ไม่ละเมิดลิขสิทธิ์',
      3: 'สื่อสารภาพรวมผลงานและบันทึกการเรียนรู้ได้ชัดเจนดี',
      2: 'อธิบายผลงานได้พอเข้าใจ แต่บันทึกสะท้อนคิดยังสั้น',
      1: 'ข้อมูลประกอบผลงานยังไม่ครบถ้วน ควรเพิ่มคำอธิบาย',
    },
  },
];

interface ShowcaseRubricModalProps {
  project: ShowcaseProject | null;
  teacherDisplayName: string;
  onClose: () => void;
  onSave: (projectId: string, evaluation: ShowcaseRubricEvaluation) => void;
}

export const ShowcaseRubricModal: React.FC<ShowcaseRubricModalProps> = ({
  project,
  teacherDisplayName,
  onClose,
  onSave,
}) => {
  const [scores, setScores] = useState<Record<ShowcaseRubricCriterion['key'], number>>({
    computationalThinking: 3,
    codingQuality: 3,
    creativityImpact: 3,
    presentationEthics: 3,
  });
  const [teacherFeedback, setTeacherFeedback] = useState<string>('');

  useEffect(() => {
    if (!project) return;
    if (project.rubricEvaluation) {
      setScores({
        computationalThinking: project.rubricEvaluation.computationalThinking,
        codingQuality: project.rubricEvaluation.codingQuality,
        creativityImpact: project.rubricEvaluation.creativityImpact,
        presentationEthics: project.rubricEvaluation.presentationEthics,
      });
      setTeacherFeedback(project.rubricEvaluation.teacherFeedback || '');
    } else {
      setScores({
        computationalThinking: 3,
        codingQuality: 3,
        creativityImpact: 3,
        presentationEthics: 3,
      });
      setTeacherFeedback('');
    }
  }, [project]);

  if (!project) return null;

  const previewEval = buildShowcaseRubricEvaluation({
    ...scores,
    teacherFeedback,
    gradedByName: teacherDisplayName || 'คุณครูผู้สอน',
  });
  const percent = Math.round((previewEval.totalScore / 16) * 100);

  const levelBadgeClass =
    previewEval.levelLabel === 'ดีเยี่ยม'
      ? 'bg-emerald-600 text-white'
      : previewEval.levelLabel === 'ดี'
      ? 'bg-indigo-600 text-white'
      : previewEval.levelLabel === 'ผ่านเกณฑ์'
      ? 'bg-amber-500 text-white'
      : 'bg-rose-600 text-white';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEffects.playSuccess();
    onSave(project.id, previewEval);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm overflow-y-auto animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="showcase-rubric-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-slate-200 max-w-3xl w-full p-6 sm:p-8 shadow-2xl my-8 space-y-6 max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-600 text-white shadow-sm shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-indigo-600 uppercase">โหมดคุณครู · ประเมินผลงาน</span>
                <span className="text-slate-300">·</span>
                <span className="text-slate-500 font-medium">เกณฑ์ Rubric สพฐ. / สสวท. ว 4.2</span>
              </div>
              <h3 id="showcase-rubric-modal-title" className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">
                ให้คะแนน Rubric โครงงาน
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                ผลงาน: <strong className="text-slate-900">{project.title}</strong> · โดย{' '}
                <strong className="text-slate-800">{project.studentName}</strong> ({project.grade})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างประเมิน Rubric"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Project Quick Context for Teacher */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-slate-800">ข้อมูลผลงานประกอบการพิจารณา ({project.tool})</span>
            {project.projectUrl && (
              <a
                href={project.projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>เปิดดูโครงงานจริง</span>
              </a>
            )}
          </div>
          <p className="text-slate-600 leading-relaxed">{project.description}</p>
          {project.codeHighlights && (
            <p className="text-indigo-800 bg-indigo-50/70 border border-indigo-100 rounded-xl px-3 py-2 font-mono text-[11px]">
              <strong>ไฮไลท์โค้ด:</strong> {project.codeHighlights}
            </p>
          )}
          {project.reflectionNote && (
            <p className="text-amber-900 bg-amber-50/70 border border-amber-100 rounded-xl px-3 py-2 text-[11px]">
              <strong>บันทึกการแก้ปัญหา:</strong> {project.reflectionNote}
            </p>
          )}
        </div>

        {/* Live Total Score Summary */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50/70 to-emerald-50/60 border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white border border-indigo-200 flex items-center justify-center text-indigo-600 shadow-xs">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-600">คะแนนรวมเกณฑ์ Rubric (4 ด้าน × 4 คะแนน)</div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-black text-slate-900 tabular-nums">
                  {previewEval.totalScore} / 16
                </span>
                <span className="text-xs font-bold text-indigo-700 tabular-nums">({percent}%)</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">ระดับคุณภาพ:</span>
            <span className={`px-3 py-1 rounded-xl text-xs font-black shadow-xs ${levelBadgeClass}`}>
              {previewEval.levelLabel}
            </span>
          </div>
        </div>

        {/* 4 Rubric Criteria */}
        <div className="space-y-4">
          {SHOWCASE_RUBRIC_CRITERIA.map((criterion) => {
            const currentVal = scores[criterion.key];
            return (
              <div
                key={criterion.key}
                className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{criterion.title}</h4>
                    <p className="text-[11px] text-slate-500">{criterion.subtitle}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-black text-xs tabular-nums">
                    {currentVal} / 4 คะแนน
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {([4, 3, 2, 1] as const).map((lvl) => {
                    const isPicked = currentVal === lvl;
                    const levelName =
                      lvl === 4 ? 'ดีเยี่ยม (4)' : lvl === 3 ? 'ดี (3)' : lvl === 2 ? 'พอใช้ (2)' : 'ปรับปรุง (1)';
                    return (
                      <button
                        key={lvl}
                        type="button"
                        aria-pressed={isPicked}
                        onClick={() => {
                          soundEffects.playClick();
                          setScores((prev) => ({ ...prev, [criterion.key]: lvl }));
                        }}
                        className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col gap-1 ${
                          isPicked
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm ring-2 ring-indigo-200'
                            : 'bg-slate-50/70 hover:bg-indigo-50/60 text-slate-700 border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-xs font-black">
                          <span>{levelName}</span>
                          {isPicked && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        </div>
                        <p
                          className={`text-[11px] leading-snug ${
                            isPicked ? 'text-indigo-50' : 'text-slate-500'
                          }`}
                        >
                          {criterion.levels[lvl]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Teacher Feedback */}
        <div className="space-y-1.5">
          <label
            htmlFor="showcase-rubric-feedback"
            className="block text-xs font-bold text-slate-800"
          >
            ข้อเสนอแนะและคำชมจากคุณครู (นักเรียนจะมองเห็นใต้ผลการประเมิน)
          </label>
          <textarea
            id="showcase-rubric-feedback"
            rows={3}
            maxLength={600}
            value={teacherFeedback}
            onChange={(e) => setTeacherFeedback(e.target.value)}
            placeholder="เช่น ออกแบบลูปและการตรวจสอบเงื่อนไขได้ชัดเจนมาก ลองเพิ่มเสียงประกอบหรือด่านใหม่ในเวอร์ชันถัดไปนะครับ"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-xs text-slate-800 resize-y"
          />
          <div className="flex justify-between text-[11px] text-slate-400">
            <span>ผู้ประเมิน: {teacherDisplayName || 'คุณครูผู้สอน'}</span>
            <span>{teacherFeedback.length}/600</span>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md hover:shadow-indigo-200 transition-all cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>บันทึกคะแนน Rubric ({previewEval.totalScore}/16)</span>
          </button>
        </div>
      </form>
    </div>
  );
};
