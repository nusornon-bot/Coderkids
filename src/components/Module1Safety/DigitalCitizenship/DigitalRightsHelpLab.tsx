import React, { useState } from 'react';
import {
  Scale,
  PhoneCall,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Save,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import {
  loadHelpSeekingCard,
  saveHelpSeekingCard,
  type HelpSeekingCardData,
} from '../../../utils/digitalCitizenshipLogic.ts';
import { soundEffects } from '../../../utils/soundEffects.ts';
import { escapePrintHtml, formatThaiPrintDate, printHtmlDocument } from '../../../utils/printDocument.ts';

interface DigitalRightsHelpLabProps {
  isCompleted: boolean;
  onComplete: (xp: number, reason: string) => void;
}

interface LawCase {
  id: string;
  title: string;
  situation: string;
  isIllegal: boolean;
  legalNote: string;
}

const LAW_CASES: LawCase[] = [
  {
    id: 'law-edit-photo',
    title: 'กรณีที่ 1: ตัดต่อภาพเพื่อนให้เสียหายแล้วโพสต์',
    situation: 'นำภาพเพื่อนไปตัดต่อล้อเลียนให้อับอายแล้วโพสต์ลงโซเชียลสาธารณะ โดยอ้างว่าแค่ล้อเล่น',
    isIllegal: true,
    legalNote:
      'ผิดกฎหมาย! เข้าข่าย พ.ร.บ. คอมพิวเตอร์ฯ มาตรา 16 (ตัดต่อ/ดัดแปลงภาพผู้อื่นให้เสียชื่อเสียงหรือถูกดูหมิ่นเกลียดชัง) รวมถึงอาจละเมิดกฎหมายหมิ่นประมาทและ PDPA',
  },
  {
    id: 'law-fake-news',
    title: 'กรณีที่ 2: แชร์ข่าวปลอมสร้างความตื่นตระหนก',
    situation: 'ส่งต่อข้อความเท็จในกลุ่มไลน์ว่า "พรุ่งนี้โรงเรียนปิดฉุกเฉินเพราะพายุใหญ่" ทั้งที่ไม่ได้ตรวจสอบกับโรงเรียน',
    isIllegal: true,
    legalNote:
      'ผิดกฎหมายและสร้างความเสียหาย! การนำเข้าหรือส่งต่อข้อมูลเท็จที่ทำให้ผู้อื่นเสียหายหรือตื่นตระหนกอาจเข้าข่ายความผิดตาม พ.ร.บ. คอมพิวเตอร์ฯ มาตรา 14 ต้องเช็กแหล่งข่าวทางการก่อนแชร์เสมอ',
  },
  {
    id: 'law-hack-account',
    title: 'กรณีที่ 3: แอบใช้รหัสผ่านเพื่อนเข้าบัญชีเกม/แชท',
    situation: 'รู้รหัสผ่านของเพื่อนโดยบังเอิญ จึงแอบล็อกอินเข้าไปอ่านแชทส่วนตัวหรือโอนไอเทมเกมโดยไม่บอกเพื่อน',
    isIllegal: true,
    legalNote:
      'ผิดกฎหมาย! เข้าข่าย พ.ร.บ. คอมพิวเตอร์ฯ มาตรา 5 และ 7 (เข้าถึงระบบหรือข้อมูลคอมพิวเตอร์ที่มีมาตรการป้องกันโดยมิชอบ) แม้จะเป็นเพื่อนกันก็ห้ามแอบเข้าบัญชีผู้อื่น',
  },
  {
    id: 'law-report-bully',
    title: 'กรณีที่ 4: แคปหน้าจอหลักฐานการถูกข่มขู่ส่งให้ผู้ปกครองและครู',
    situation: 'เมื่อมีบัญชีแปลกหน้าส่งข้อความข่มขู่ จึงไม่ตอบโต้ แต่แคปหน้าจอเก็บลิงก์โปรไฟล์แล้วรีบแจ้งคุณพ่อคุณแม่และคุณครู',
    isIllegal: false,
    legalNote:
      'ทำได้และถูกต้องตามสิทธิ! การเก็บพยานหลักฐานเพื่อส่งให้ผู้ปกครอง คุณครู หรือเจ้าหน้าที่ตำรวจดำเนินคดี เป็นการปกป้องสิทธิและความปลอดภัยของตนเองอย่างถูกวิธี',
  },
];

const EMERGENCY_HOTLINES = [
  {
    number: '1441',
    name: 'สายด่วนศูนย์ AOC (ตำรวจไซเบอร์)',
    detail: 'แจ้งเหตุภัยออนไลน์ มิจฉาชีพ การถูกหลอกลวง หรือบัญชีถูกแฮ็ก ตลอด 24 ชม.',
  },
  {
    number: '1300',
    name: 'ศูนย์ช่วยเหลือสังคม',
    detail: 'ขอความช่วยเหลือกรณีเด็กและเยาวชนถูกคุกคาม ล่อลวง หรือไม่ปลอดภัย',
  },
  {
    number: '1323',
    name: 'สายด่วนสุขภาพจิต',
    detail: 'ปรึกษาความเครียด กังวล หรือผลกระทบทางใจจากการถูกกลั่นแกล้งออนไลน์',
  },
];

export const DigitalRightsHelpLab: React.FC<DigitalRightsHelpLabProps> = ({
  isCompleted,
  onComplete,
}) => {
  const [lawAnswers, setLawAnswers] = useState<Record<string, 'illegal' | 'legal'>>({});
  const [card, setCard] = useState<HelpSeekingCardData>(() => loadHelpSeekingCard());
  const [savedNotice, setSavedNotice] = useState<boolean>(
    () => loadHelpSeekingCard().trustedAdult1Name.trim().length > 0
  );
  const [evidenceChecks, setEvidenceChecks] = useState<Record<string, boolean>>({
    screenshot: false,
    profileUrl: false,
    tellAdult: false,
  });

  const lawCorrectCount = LAW_CASES.filter((item) => {
    const ans = lawAnswers[item.id];
    if (!ans) return false;
    return item.isIllegal ? ans === 'illegal' : ans === 'legal';
  }).length;

  const hasTrustedAdult = card.trustedAdult1Name.trim().length > 0 && savedNotice;
  const canComplete = lawCorrectCount === LAW_CASES.length && hasTrustedAdult;

  const handleSaveCard = () => {
    if (!card.trustedAdult1Name.trim()) return;
    soundEffects.play('correct');
    saveHelpSeekingCard(card);
    setSavedNotice(true);
  };

  const handlePrintCard = () => {
    soundEffects.play('click');
    const hotlinesHtml = EMERGENCY_HOTLINES.map(
      (h) => `
      <tr>
        <td class="c mono"><strong>${escapePrintHtml(h.number)}</strong></td>
        <td><strong>${escapePrintHtml(h.name)}</strong></td>
        <td>${escapePrintHtml(h.detail)}</td>
      </tr>`
    ).join('');

    printHtmlDocument({
      title: 'การ์ดขอความช่วยเหลือฉุกเฉินทางดิจิทัล',
      orientation: 'portrait',
      marginMm: 12,
      html: `
        <div class="doc-header">
          <h1>การ์ดขอความช่วยเหลือฉุกเฉินเมื่อพบภัยออนไลน์</h1>
          <div class="doc-sub">บทเรียนพลเมืองดิจิทัลและ พ.ร.บ. คอมพิวเตอร์ฯ · พิมพ์เมื่อ ${escapePrintHtml(formatThaiPrintDate())}</div>
          <div class="doc-meta">เก็บไว้ในกระเป๋านักเรียนหรือติดไว้ใกล้โต๊ะคอมพิวเตอร์ที่บ้าน</div>
        </div>
        <div class="summary-grid" style="grid-template-columns: repeat(2, 1fr);">
          <div class="summary-card">
            <div class="label">ผู้ใหญ่ที่ไว้ใจคนที่ 1 (ที่บ้าน)</div>
            <div class="value" style="font-size:15px;">${escapePrintHtml(card.trustedAdult1Name || '........................................')}</div>
            <div class="doc-meta">${escapePrintHtml(card.trustedAdult1Role || 'ผู้ปกครอง')}</div>
          </div>
          <div class="summary-card">
            <div class="label">ผู้ใหญ่ที่ไว้ใจคนที่ 2 (ที่โรงเรียน)</div>
            <div class="value" style="font-size:15px;">${escapePrintHtml(card.trustedAdult2Name || '........................................')}</div>
            <div class="doc-meta">ครูประจำชั้น / ครูแนะแนว</div>
          </div>
        </div>
        <div class="callout-box">
          <strong>รหัสลับครอบครัว (ใช้ยืนยันตัวตนเมื่อมีคนแอบอ้าง):</strong>
          ${escapePrintHtml(card.familySecretWord || '................................................')}
        </div>
        <div class="section-title">3 ขั้นตอนเก็บหลักฐานเมื่อเจอภัยออนไลน์</div>
        <div class="card">
          <div>1. แคปหน้าจอข้อความ ภาพ และเวลาที่เกิดเหตุ (อย่าเพิ่งลบแชท)</div>
          <div>2. บันทึกชื่อบัญชี (Username) และลิงก์โปรไฟล์ของผู้ก่อเหตุ</div>
          <div>3. กดบล็อก-รายงานบัญชี และรีบเล่าให้ผู้ใหญ่ที่ไว้ใจฟังทันที</div>
        </div>
        <div class="section-title">สายด่วนช่วยเหลือภัยออนไลน์ในประเทศไทย</div>
        <table>
          <thead>
            <tr>
              <th class="c" style="width:72px">เบอร์โทร</th>
              <th style="width:210px">หน่วยงาน</th>
              <th>รายละเอียดการช่วยเหลือ</th>
            </tr>
          </thead>
          <tbody>${hotlinesHtml}</tbody>
        </table>
      `,
    });
  };

  const handleClaimCompletion = () => {
    if (!canComplete) return;
    soundEffects.play('victory');
    onComplete(25, 'เรียนรู้ พ.ร.บ. คอมพิวเตอร์ฯ ฉบับเด็กประถม และสร้างการ์ดขอความช่วยเหลือสำเร็จ');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-1">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          ภารกิจที่ 8 · สิทธิและกฎหมายดิจิทัล &amp; ช่องทางขอความช่วยเหลือ (Digital Rights &amp; Help-Seeking)
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white">
          พ.ร.บ. คอมพิวเตอร์ฯ ฉบับเด็กประถม &amp; การ์ดขอความช่วยเหลือฉุกเฉิน
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          เรียนรู้ขอบเขตสิทธิและกฎหมายดิจิทัลจาก 4 กรณีศึกษา จากนั้นบันทึกชื่อผู้ใหญ่ที่ไว้ใจได้ไว้ในการ์ดฉุกเฉินประจำตัว
        </p>
      </div>

      {/* Two-zone interactive layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Computer Crime Act Scenarios */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>ส่วนที่ 1: เช็กสิทธิและ พ.ร.บ. คอมพิวเตอร์ฯ (4 กรณี)</span>
            </span>
            <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
              ถูก {lawCorrectCount} / {LAW_CASES.length}
            </span>
          </div>

          {LAW_CASES.map((item) => {
            const ans = lawAnswers[item.id];
            const isCorrect = ans ? (item.isIllegal ? ans === 'illegal' : ans === 'legal') : false;
            return (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
              >
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.situation}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play(item.isIllegal ? 'correct' : 'error');
                      setLawAnswers((prev) => ({ ...prev, [item.id]: 'illegal' }));
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      ans === 'illegal'
                        ? item.isIllegal
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    เสี่ยงผิดกฎหมาย / ละเมิดสิทธิ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play(!item.isIllegal ? 'correct' : 'error');
                      setLawAnswers((prev) => ({ ...prev, [item.id]: 'legal' }));
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      ans === 'legal'
                        ? !item.isIllegal
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    ทำได้ ถูกต้องตามสิทธิ
                  </button>
                </div>

                {ans && (
                  <div
                    className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                      isCorrect
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <span>{item.legalNote}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right Zone: Trusted Adults Help-Seeking Card & Hotlines */}
        <div className="lg:col-span-6 space-y-4">
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  ส่วนที่ 2: การ์ดขอความช่วยเหลือประจำตัว
                </h4>
              </div>
              <button
                type="button"
                onClick={handlePrintCard}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>พิมพ์การ์ด</span>
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              บันทึกชื่อเล่นหรือชื่อเรียกของผู้ใหญ่ที่ไว้ใจได้ (ข้อมูลเก็บเฉพาะในเครื่องของคุณ ไม่ส่งออกสาธารณะ) เพื่อนึกออกทันทีเมื่อเจอภัยออนไลน์
            </p>

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    ผู้ใหญ่ที่ไว้ใจคนที่ 1 (จำเป็น)
                  </label>
                  <input
                    type="text"
                    value={card.trustedAdult1Name}
                    onChange={(e) => {
                      setSavedNotice(false);
                      setCard((prev) => ({ ...prev, trustedAdult1Name: e.target.value }));
                    }}
                    placeholder="เช่น คุณแม่ส้ม / คุณพ่อเอก"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    บทบาทความสัมพันธ์
                  </label>
                  <input
                    type="text"
                    value={card.trustedAdult1Role}
                    onChange={(e) => {
                      setSavedNotice(false);
                      setCard((prev) => ({ ...prev, trustedAdult1Role: e.target.value }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    ผู้ใหญ่ที่ไว้ใจคนที่ 2 (ที่โรงเรียน)
                  </label>
                  <input
                    type="text"
                    value={card.trustedAdult2Name}
                    onChange={(e) => {
                      setSavedNotice(false);
                      setCard((prev) => ({ ...prev, trustedAdult2Name: e.target.value }));
                    }}
                    placeholder="เช่น ครูเมย์ / ครูแนะแนว"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    รหัสลับครอบครัว (เมื่อมีคนแอบอ้าง)
                  </label>
                  <input
                    type="text"
                    value={card.familySecretWord}
                    onChange={(e) => {
                      setSavedNotice(false);
                      setCard((prev) => ({ ...prev, familySecretWord: e.target.value }));
                    }}
                    placeholder="เช่น มะม่วงสีทอง (ตกลงกันในบ้าน)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={!card.trustedAdult1Name.trim()}
                onClick={handleSaveCard}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  card.trustedAdult1Name.trim()
                    ? 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white cursor-pointer'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savedNotice ? 'บันทึกการ์ดฉุกเฉินลงเครื่องแล้ว' : 'บันทึกการ์ดฉุกเฉิน'}</span>
              </button>
            </div>

            {/* 3-Step Evidence Preservation Checklist */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                3 ขั้นตอนเก็บหลักฐานเมื่อเจอภัยออนไลน์
              </div>
              {[
                { id: 'screenshot', label: '1. แคปหน้าจอข้อความ ภาพ และเวลาที่เกิดเหตุ (อย่าเพิ่งลบแชท)' },
                { id: 'profileUrl', label: '2. บันทึกชื่อบัญชี (Username) และลิงก์โปรไฟล์ของผู้ก่อเหตุ' },
                { id: 'tellAdult', label: '3. กดบล็อก-รายงานบัญชี และรีบเล่าให้ผู้ใหญ่ที่ไว้ใจฟังทันที' },
              ].map((step) => (
                <label
                  key={step.id}
                  className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(evidenceChecks[step.id])}
                    onChange={(e) =>
                      setEvidenceChecks((prev) => ({ ...prev, [step.id]: e.target.checked }))
                    }
                    className="mt-0.5 rounded accent-emerald-600"
                  />
                  <span>{step.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Thai Official Hotlines */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                สายด่วนช่วยเหลือภัยออนไลน์ในประเทศไทย
              </h4>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {EMERGENCY_HOTLINES.map((h) => (
                <div key={h.number} className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-3">
                  <div className="font-mono tabular-nums text-base font-extrabold text-sky-700 dark:text-sky-400 min-w-[48px]">
                    {h.number}
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{h.name}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">{h.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={!canComplete}
              onClick={handleClaimCompletion}
              className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors mt-2 ${
                canComplete
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isCompleted
                  ? 'ผ่านภารกิจที่ 8 แล้ว'
                  : canComplete
                  ? 'ยืนยันผ่านภารกิจ (+25 XP)'
                  : `ตอบกฎหมายครบ 4 ข้อ (${lawCorrectCount}/4) และบันทึกผู้ใหญ่ที่ไว้ใจ 1 คน`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
