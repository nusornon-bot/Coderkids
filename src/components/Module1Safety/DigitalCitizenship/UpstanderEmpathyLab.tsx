import React, { useState } from 'react';
import { HeartHandshake, CheckCircle2, XCircle, Shield, MessageCircle } from 'lucide-react';
import { soundEffects } from '../../../utils/soundEffects.ts';

interface UpstanderEmpathyLabProps {
  isCompleted: boolean;
  onComplete: (xp: number, reason: string) => void;
}

interface ChatEmpathyCase {
  id: string;
  title: string;
  context: string;
  chatLines: Array<{ sender: string; text: string; tone?: 'hurtful' | 'victim' | 'neutral' }>;
  isBullying: boolean;
  bullyingReason: string;
  roleChoices: Array<{
    roleName: string;
    messageText: string;
    isUpstander: boolean;
    feedback: string;
  }>;
}

const EMPATHY_CASES: ChatEmpathyCase[] = [
  {
    id: 'emp_1',
    title: 'กลุ่มแชทห้องเรียน: ล้อเลียนโค้ดที่มีบั๊ก',
    context: 'มินนี่ส่งภาพเกม Scratch ที่ยังเดินติดกำแพงเข้ามาขอความช่วยเหลือในกลุ่มห้องเรียน',
    chatLines: [
      { sender: 'มินนี่', text: 'เพื่อน ๆ ช่วยดูหน่อย ทำไมแมวในเกมเราเดินทะลุกำแพงตลอดเลย', tone: 'victim' },
      { sender: 'บอส', text: '555 โค้ดแค่นี้ยังทำไม่ได้ โง่จัง เลิกเรียนโค้ดดิ้งเถอะ', tone: 'hurtful' },
      { sender: 'กอล์ฟ', text: 'จริงด้วย ดูแล้วตลกมาก แคปไปลงกลุ่มอื่นดีกว่า', tone: 'hurtful' },
    ],
    isBullying: true,
    bullyingReason:
      'เป็นการกลั่นแกล้งทางไซเบอร์ (Cyberbullying) เพราะตั้งใจดูถูกเหยียดหยามซ้ำเติมและขู่จะนำไปประจาน ไม่ใช่การแซวเล่นที่ทั้งสองฝ่ายขำด้วยกัน',
    roleChoices: [
      {
        roleName: 'Reinforcer (ผู้ร่วมผสมโรง)',
        messageText: 'พิมพ์สติกเกอร์หัวเราะเยาะตามเพื่อนจะได้ไม่ตกกระแส',
        isUpstander: false,
        feedback: 'การผสมโรงยิ่งทำให้ผู้ถูกแกล้งรู้สึกโดดเดี่ยวและเจ็บปวดมากขึ้น',
      },
      {
        roleName: 'Silent Bystander (ผู้เพิกเฉย)',
        messageText: 'อ่านแล้วเงียบไว้ ไม่ทำอะไรเลยเพราะไม่ใช่เรื่องของเรา',
        isUpstander: false,
        feedback: 'การนิ่งเฉยอาจทำให้ผู้กลั่นแกล้งคิดว่าทุกคนเห็นด้วย ลองส่งข้อความให้กำลังใจเพื่อนหรือแจ้งครูจะช่วยได้มาก',
      },
      {
        roleName: 'Upstander (ผู้ยืนหยัดปกป้องอย่างสร้างสรรค์)',
        messageText: 'หยุดล้อกันเถอะทุกคน โค้ดมีบั๊กเป็นเรื่องปกติ มินนี่ลองเช็กบล็อก if touching color ดูนะ เดี๋ยวเราช่วยแก้ด้วยกัน!',
        isUpstander: true,
        feedback: 'ยอดเยี่ยมมาก! คุณสวมบทบาท Upstander ที่ช่วยหยุดการบูลลี่โดยไม่ด่าทอตอบโต้ และยังช่วยเหลือเพื่อนอย่างสร้างสรรค์',
      },
    ],
  },
  {
    id: 'emp_2',
    title: 'กลุ่มชมรมศิลปะ: กีดกันเพื่อนออกจากกลุ่ม',
    context: 'มีการสร้างแชทกลุ่มใหม่สำหรับทำโปสเตอร์วันวิทยาศาสตร์ แต่ตั้งใจไม่เชิญเพื่อนคนหนึ่งเข้ากลุ่มและนินทาในแชท',
    chatLines: [
      { sender: 'เจเจ', text: 'เราตั้งกลุ่มใหม่แล้วนะ อย่าดึงนุ่นเข้ามานะ นุ่นวาดรูปช้า น่ารำคาญ', tone: 'hurtful' },
      { sender: 'แพร', text: 'ปล่อยให้นุ่นรอเก้อไปเลย 555', tone: 'hurtful' },
    ],
    isBullying: true,
    bullyingReason:
      'การตั้งใจกีดกันออกจากกลุ่ม (Social Exclusion) และนินทาลับหลังในแชท เป็นรูปแบบหนึ่งของ Cyberbullying ที่ส่งผลต่อความมั่นใจของเพื่อน',
    roleChoices: [
      {
        roleName: 'Upstander (ผู้ยืนหยัดปกป้อง)',
        messageText: 'อย่าแกล้งกีดกันนุ่นเลย เราอยู่กลุ่มเดียวกัน นุ่นตั้งใจลงสีสวยมากนะ เดี๋ยวเราชวนนุ่นเข้ามาแบ่งหน้าที่กันดีกว่า',
        isUpstander: true,
        feedback: 'น่าชื่นชมมาก! การชวนเพื่อนกลับเข้ากลุ่มและมองเห็นจุดแข็งของเพื่อนช่วยสร้างสังคมออนไลน์ที่อบอุ่น',
      },
      {
        roleName: 'Retaliator (ด่าตอบโต้รุนแรง)',
        messageText: 'พิมพ์ด่าเจเจและแพรด้วยคำหยาบคายเพื่อให้ทะเลาะกันหนักขึ้น',
        isUpstander: false,
        feedback: 'การใช้คำหยาบตอบโต้ไม่ได้แก้ปัญหาและอาจทำให้เกิดความขัดแย้งบานปลาย ควรสื่อสารด้วยเหตุผลหรือปรึกษาครู',
      },
    ],
  },
  {
    id: 'emp_3',
    title: 'กลุ่มเพื่อนสนิท: ชื่นชมและแนะนำแบบ 2 Stars 1 Wish',
    context: 'เพื่อนส่งคลิปหุ่นยนต์ Micro:bit เดินตามเส้นมาอวดในกลุ่ม',
    chatLines: [
      { sender: 'ภูผา', text: 'เย้! หุ่นยนต์เราเดินตามเส้นได้แล้ว แต่ตอนเลี้ยวโค้งยังช้านิดหน่อย', tone: 'neutral' },
      { sender: 'น้ำใส', text: 'เก่งมากเลยภูผา! ถ้าลองลดความหน่วงเวลารอลงอีกนิดน่าจะเลี้ยวเนียนขึ้นนะ สู้ ๆ!', tone: 'neutral' },
    ],
    isBullying: false,
    bullyingReason:
      'ไม่ใช่การบูลลี่ แต่เป็นการสื่อสารเชิงบวก (Positive Digital Empathy) ที่ชื่นชมความพยายามและให้คำแนะนำอย่างสุภาพ',
    roleChoices: [
      {
        roleName: 'Upstander & Supportive Peer',
        messageText: 'กดชื่นชมและเสริมกำลังใจว่า "ไอเดียเจ๋งมาก รอดูเวอร์ชันอัปเกรดตอนเลี้ยวโค้งนะ!"',
        isUpstander: true,
        feedback: 'ถูกต้อง! การส่งต่อพลังบวกและคำแนะนำที่สร้างสรรค์คือหัวใจของพลเมืองดิจิทัลที่มีความเห็นอกเห็นใจ',
      },
      {
        roleName: 'Unkind Critic',
        messageText: 'พิมพ์ว่า "ช้าขนาดนี้เต่าเดินยังเร็วกว่า"',
        isUpstander: false,
        feedback: 'คำพูดประชดประชันทำให้เพื่อนหมดกำลังใจ ควรเปลี่ยนเป็นคำแนะนำที่ช่วยให้เพื่อนพัฒนาต่อได้',
      },
    ],
  },
];

export const UpstanderEmpathyLab: React.FC<UpstanderEmpathyLabProps> = ({
  isCompleted,
  onComplete,
}) => {
  const [caseIdx, setCaseIdx] = useState(0);
  const [classification, setClassification] = useState<Record<string, boolean>>({});
  const [roleChoice, setRoleChoice] = useState<Record<string, number>>({});
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  const current = EMPATHY_CASES[caseIdx];
  const chosenClass = classification[current.id];
  const chosenRole = roleChoice[current.id];

  const evaluateCaseCompletion = (
    caseId: string,
    classAns: boolean | undefined,
    roleAns: number | undefined
  ) => {
    const target = EMPATHY_CASES.find((c) => c.id === caseId);
    if (!target || classAns === undefined || roleAns === undefined) return;
    const isClassRight = classAns === target.isBullying;
    const isRoleRight = target.roleChoices[roleAns]?.isUpstander === true;
    if (isClassRight && isRoleRight) {
      soundEffects.play('correct');
      setSolvedIds((prev) => {
        const next = prev.includes(caseId) ? prev : [...prev, caseId];
        if (next.length === EMPATHY_CASES.length && !isCompleted) {
          onComplete(25, 'ผ่านภารกิจความเห็นอกเห็นใจและผู้ยืนหยัดปกป้อง (Upstander Lab)');
        }
        return next;
      });
    }
  };

  const handleClassify = (isBullyingChoice: boolean) => {
    setClassification((prev) => ({ ...prev, [current.id]: isBullyingChoice }));
    if (isBullyingChoice === current.isBullying) {
      soundEffects.play('click');
    } else {
      soundEffects.play('error');
    }
    evaluateCaseCompletion(current.id, isBullyingChoice, roleChoice[current.id]);
  };

  const handleSelectRole = (idx: number) => {
    setRoleChoice((prev) => ({ ...prev, [current.id]: idx }));
    if (!current.roleChoices[idx].isUpstander) {
      soundEffects.play('error');
    }
    evaluateCaseCompletion(current.id, classification[current.id], idx);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1 max-w-2xl">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            ภารกิจที่ 3 · ความเห็นอกเห็นใจดิจิทัล (Digital Empathy &amp; Upstander) · ผ่านแล้ว {solvedIds.length}/{EMPATHY_CASES.length} เคส
          </div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            จำลองห้องแชทกลุ่ม: แยกแยะการบูลลี่ &amp; สวมบทบาทผู้ยืนหยัดปกป้อง (Upstander)
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            ฝึกประเมินบรรยากาศในกลุ่มแชทว่าเป็นการกลั่นแกล้งหรือไม่ แล้วเลือกสวมบทบาท Upstander ที่ช่วยหยุดความรุนแรงด้วยถ้อยคำสร้างสรรค์
          </p>
        </div>
      </div>

      {/* Case Switcher */}
      <div className="flex flex-wrap gap-2">
        {EMPATHY_CASES.map((c, idx) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCaseIdx(idx)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              caseIdx === idx
                ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <span>เคส {idx + 1}: {c.title.split(':')[0]}</span>
            {solvedIds.includes(c.id) && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Mock Group Chat */}
        <div className="lg:col-span-6 p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="space-y-1 pb-3 border-b border-slate-200 dark:border-slate-700">
            <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>{current.title}</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{current.context}</p>
          </div>

          <div className="space-y-2.5">
            {current.chatLines.map((line, i) => (
              <div
                key={i}
                className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1"
              >
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {line.sender}
                </div>
                <div className="text-sm text-slate-800 dark:text-slate-100">{line.text}</div>
              </div>
            ))}
          </div>

          {/* Step 1: Classify Teasing vs Bullying */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              ขั้นที่ 1: เหตุการณ์นี้เข้าข่ายการกลั่นแกล้งบนโลกไซเบอร์ (Cyberbullying) หรือไม่?
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleClassify(true)}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  chosenClass === true
                    ? current.isBullying
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-900 dark:text-emerald-100'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-900 dark:text-rose-100'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                ใช่ · เป็นการกลั่นแกล้ง
              </button>
              <button
                type="button"
                onClick={() => handleClassify(false)}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  chosenClass === false
                    ? !current.isBullying
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-900 dark:text-emerald-100'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-900 dark:text-rose-100'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                ไม่ใช่ · เป็นคำแนะนำเชิงบวก
              </button>
            </div>
            {chosenClass !== undefined && (
              <p className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                <strong>คำอธิบาย:</strong> {current.bullyingReason}
              </p>
            )}
          </div>
        </div>

        {/* Right: Step 2 Role Response & Stop-Block-Save-Tell */}
        <div className="lg:col-span-6 space-y-4">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            ขั้นที่ 2: หากคุณอยู่ในแชทกลุ่มนี้ จะเลือกสวมบทบาทและตอบอย่างไร?
          </div>

          <div className="space-y-2.5">
            {current.roleChoices.map((rc, idx) => {
              const isSelected = chosenRole === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectRole(idx)}
                  className={`w-full text-left p-4 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer space-y-1 ${
                    isSelected
                      ? rc.isUpstander
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100'
                        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-400 dark:border-rose-700 text-rose-950 dark:text-rose-100'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {rc.roleName}
                  </div>
                  <div className="font-medium">{rc.messageText}</div>
                </button>
              );
            })}
          </div>

          {chosenRole !== undefined && (
            <div
              className={`p-4 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${
                current.roleChoices[chosenRole].isUpstander
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100'
              }`}
            >
              {current.roleChoices[chosenRole].isUpstander ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              )}
              <div>{current.roleChoices[chosenRole].feedback}</div>
            </div>
          )}

          {/* Stop-Block-Save-Tell Playbook */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>คู่มือ 4 ขั้นตอนเมื่อถูกกลั่นแกล้ง (Stop · Block · Save · Tell)</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-300">
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <strong>1. Stop</strong> — หยุดพิมพ์ด่าตอบโต้
              </div>
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <strong>2. Block</strong> — บล็อกและรายงานบัญชี
              </div>
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <strong>3. Save</strong> — แคปหน้าจอเก็บหลักฐาน
              </div>
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <strong>4. Tell</strong> — บอกพ่อแม่หรือคุณครูทันที
              </div>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 pt-1">
              <HeartHandshake className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>เคล็ดลับ Empathy: คิดเสมอว่าหลังหน้าจอนั้นคือคนที่มีความรู้สึกเหมือนกับเรา</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
