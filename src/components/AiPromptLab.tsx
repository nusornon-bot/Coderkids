import React, { useState } from 'react';
import {
  Sparkles,
  Bot,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  RefreshCw,
  Search,
  Eye,
  Award,
  Zap,
  HelpCircle,
  Lock,
} from 'lucide-react';
import { AudioReaderButton } from './AudioReaderButton.tsx';
import type { PointAwardOptions } from '../utils/antiCheatGuard.ts';

interface AiPromptLabProps {
  onBack: () => void;
  addPoints: (amount: number, reason: string, category: 'thinking', options?: PointAwardOptions) => void;
  onCelebrate: (type: 'badge' | 'module_completed' | 'points_milestone' | 'quiz_perfect', title: string, desc: string, icon: string) => void;
}

interface PromptEvalRubric {
  roleScore: number;
  taskScore: number;
  styleScore: number;
  constraintScore: number;
  totalScore: number;
  strength: string;
  improvementTip: string;
}

interface PromptEvalResult {
  aiReply: string;
  rubric: PromptEvalRubric;
}

function renderScenarioForensicSvg(scenarioId: number, showClueOverlay: boolean) {
  switch (scenarioId) {
    case 1:
      return (
        <svg viewBox="0 0 360 150" className="w-full h-36 rounded-2xl bg-sky-50 border border-slate-200" role="img" aria-label="ภาพจำลองบุคคลในสวนสาธารณะพร้อมจุดสังเกตนิ้วมือและป้าย">
          <rect x="0" y="95" width="360" height="55" fill="#bbf7d0" />
          <circle cx="52" cy="34" r="16" fill="#fde047" />
          {/* Park sign with garbled AI text */}
          <rect x="230" y="34" width="102" height="44" rx="6" fill="#fef3c7" stroke="#b45309" strokeWidth="2" />
          <rect x="276" y="78" width="10" height="32" fill="#92400e" />
          <text x="281" y="54" textAnchor="middle" fill="#78350f" fontSize="10" fontWeight="bold" fontFamily="monospace">P@RK_X9#?</text>
          <text x="281" y="68" textAnchor="middle" fill="#92400e" fontSize="9" fontFamily="monospace">W3LCoM~</text>
          {/* Person figure + magnified 6-finger anomaly */}
          <circle cx="115" cy="46" r="18" fill="#fed7aa" />
          <rect x="97" y="64" width="36" height="44" rx="10" fill="#6366f1" />
          {/* Hand zoomed circle */}
          <circle cx="182" cy="72" r="30" fill="#fff7ed" stroke="#94a3b8" strokeWidth="2" />
          <ellipse cx="182" cy="82" rx="11" ry="10" fill="#fdba74" />
          {[168, 173, 178, 184, 189, 195].map((xPos, idx) => (
            <rect key={idx} x={xPos} y="56" width="3.5" height="19" rx="1.5" fill="#fb923c" />
          ))}
          {showClueOverlay && (
            <g>
              <circle cx="182" cy="72" r="34" fill="none" stroke="#e11d48" strokeWidth="3" strokeDasharray="5 3" />
              <rect x="224" y="28" width="114" height="56" rx="8" fill="none" stroke="#e11d48" strokeWidth="3" strokeDasharray="5 3" />
              <text x="182" y="122" textAnchor="middle" fill="#be123c" fontSize="10" fontWeight="bold">จุดผิดปกติ: 6 นิ้ว + ป้ายตัวอักษรเพี้ยน</text>
            </g>
          )}
        </svg>
      );
    case 2:
      return (
        <svg viewBox="0 0 360 150" className="w-full h-36 rounded-2xl bg-slate-100 border border-slate-200" role="img" aria-label="ภาพจำลองข้อความ SMS หลอกลวงกดลิงก์">
          <rect x="65" y="14" width="230" height="122" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
          <rect x="78" y="26" width="204" height="22" rx="6" fill="#0f172a" />
          <text x="180" y="41" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">SMS: BANK-BONUS999</text>
          <text x="86" y="66" fill="#334155" fontSize="10" fontWeight="bold">ยินดีด้วย! รับเงิน 5,000 บาท ทันที</text>
          <rect x="86" y="76" width="188" height="22" rx="5" fill="#fef2f2" stroke="#fca5a5" />
          <text x="180" y="90" textAnchor="middle" fill="#b91c1c" fontSize="9.5" fontFamily="monospace">bank-bonus999.xyz/claim</text>
          <text x="86" y="114" fill="#64748b" fontSize="9">กรอกรหัสผ่าน + OTP ภายใน 10 นาที</text>
          {showClueOverlay && (
            <g>
              <rect x="82" y="72" width="196" height="30" rx="6" fill="none" stroke="#e11d48" strokeWidth="2.5" strokeDasharray="4 3" />
              <text x="180" y="129" textAnchor="middle" fill="#be123c" fontSize="9.5" fontWeight="bold">สัญญาณอันตราย: โดเมน .xyz + ขอ OTP</text>
            </g>
          )}
        </svg>
      );
    case 3:
      return (
        <svg viewBox="0 0 360 150" className="w-full h-36 rounded-2xl bg-emerald-50/70 border border-slate-200" role="img" aria-label="ภาพบอร์ด Micro:bit จริงพร้อมพินทองแดงและสายไฟ">
          <rect x="95" y="20" width="170" height="110" rx="14" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
          <text x="180" y="38" textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="bold">BBC micro:bit V2</text>
          {[0, 1, 2, 3, 4].map((r) =>
            [0, 1, 2, 3, 4].map((c) => (
              <circle key={`${r}-${c}`} cx={154 + c * 13} cy={50 + r * 10} r="2.6" fill={r === 2 && c === 2 ? '#ef4444' : '#475569'} />
            ))
          )}
          {[0, 1, 2, 3, 4].map((p) => (
            <rect key={p} x={112 + p * 30} y="112" width="16" height="18" rx="3" fill="#eab308" />
          ))}
          <path d="M 210 128 Q 250 140 285 118" fill="none" stroke="#ef4444" strokeWidth="3.5" />
          <path d="M 240 128 Q 280 142 308 118" fill="none" stroke="#0f172a" strokeWidth="3.5" />
          {showClueOverlay && (
            <g>
              <rect x="108" y="108" width="144" height="25" rx="6" fill="none" stroke="#059669" strokeWidth="2.5" strokeDasharray="4 3" />
              <text x="180" y="14" textAnchor="middle" fill="#047857" fontSize="9.5" fontWeight="bold">ตรวจสอบจริง: โลโก้ชัด พินทองแดง 0-3V-GND ถูกต้อง</text>
            </g>
          )}
        </svg>
      );
    case 4:
      return (
        <svg viewBox="0 0 360 150" className="w-full h-36 rounded-2xl bg-indigo-50 border border-slate-200" role="img" aria-label="ภาพจำลองคลิป Deepfake เสียงไม่ตรงปาก">
          <rect x="36" y="16" width="136" height="118" rx="12" fill="#0f172a" />
          <circle cx="104" cy="64" r="28" fill="#fed7aa" />
          <circle cx="94" cy="58" r="3" fill="#1e293b" />
          <circle cx="114" cy="58" r="3" fill="#1e293b" />
          <ellipse cx="104" cy="76" rx="9" ry="4" fill="#e11d48" />
          <rect x="190" y="26" width="140" height="96" rx="10" fill="#ffffff" stroke="#cbd5e1" />
          <text x="202" y="46" fill="#334155" fontSize="10" fontWeight="bold">AI Voice Spectrum</text>
          <polyline fill="none" stroke="#6366f1" strokeWidth="2.5" points="200,82 214,62 226,95 240,68 255,92 272,66 288,88 308,78 320,82" />
          <text x="202" y="110" fill="#dc2626" fontSize="9.5" fontWeight="bold">Delay +380ms (ไม่ซิงค์)</text>
          {showClueOverlay && (
            <g>
              <rect x="88" y="67" width="32" height="18" rx="6" fill="none" stroke="#e11d48" strokeWidth="2.5" />
              <text x="180" y="144" textAnchor="middle" fill="#be123c" fontSize="9.5" fontWeight="bold">จุดสังเกต: ริมฝีปากขยับไม่ตรงคลื่นเสียง (Lip-Sync Error)</text>
            </g>
          )}
        </svg>
      );
    case 5:
      return (
        <svg viewBox="0 0 360 150" className="w-full h-36 rounded-2xl bg-amber-50 border border-slate-200" role="img" aria-label="ภาพจำลองข่าวปลอมสัตว์ 3 หัวและรถยนต์ 5 ล้อ">
          <rect x="0" y="106" width="360" height="44" fill="#cbd5e1" />
          {/* 3-headed plastic-gloss creature */}
          <ellipse cx="110" cy="88" rx="34" ry="20" fill="#7c3aed" />
          {[78, 108, 138].map((hx, idx) => (
            <circle key={idx} cx={hx} cy={52 - (idx === 1 ? 8 : 0)} r="12" fill="#8b5cf6" stroke="#ddd6fe" strokeWidth="2" />
          ))}
          {/* Distorted 5-wheel car */}
          <rect x="205" y="72" width="122" height="30" rx="8" fill="#ef4444" />
          {[218, 240, 265, 290, 314].map((wx, idx) => (
            <circle key={idx} cx={wx} cy="104" r="9" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
          ))}
          {showClueOverlay && (
            <g>
              <rect x="206" y="92" width="119" height="24" rx="8" fill="none" stroke="#e11d48" strokeWidth="2.5" strokeDasharray="4 3" />
              <text x="180" y="22" textAnchor="middle" fill="#be123c" fontSize="10" fontWeight="bold">จุดผิดธรรมชาติ: พื้นผิวคล้าย 3D + รถมี 5 ล้อผิดฟิสิกส์</text>
            </g>
          )}
        </svg>
      );
    case 6:
      return (
        <svg viewBox="0 0 360 150" className="w-full h-36 rounded-2xl bg-rose-50 border border-slate-200" role="img" aria-label="ภาพจำลองการปลอมเสียงทางโทรศัพท์">
          <rect x="115" y="12" width="130" height="126" rx="16" fill="#0f172a" />
          <circle cx="180" cy="48" r="18" fill="#475569" />
          <text x="180" y="82" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">สายเรียกเข้า: เสียงเพื่อน</text>
          <text x="180" y="98" textAnchor="middle" fill="#fda4af" fontSize="9">"โอนบัญชีคนอื่นด่วน ห้ามบอกใคร!"</text>
          <rect x="142" y="108" width="76" height="18" rx="9" fill="#e11d48" />
          <text x="180" y="120" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="bold">AI Voice Clone</text>
          {showClueOverlay && (
            <text x="180" y="146" textAnchor="middle" fill="#be123c" fontSize="9.5" fontWeight="bold">ต้องวางสายแล้วโทรเช็กเบอร์จริงหรือถามรหัสลับครอบครัว!</text>
          )}
        </svg>
      );
    case 7:
      return (
        <svg viewBox="0 0 360 150" className="w-full h-36 rounded-2xl bg-sky-900 border border-slate-700" role="img" aria-label="ภาพถ่ายดาวเทียมกรมอุตุนิยมวิทยาทางการ">
          <circle cx="165" cy="76" r="56" fill="#0284c7" stroke="#38bdf8" strokeWidth="2" />
          <path d="M 135 65 Q 155 45 182 60 Q 198 76 176 94 Q 145 90 135 65 Z" fill="#4ade80" opacity="0.85" />
          <ellipse cx="180" cy="60" rx="28" ry="12" fill="#f8fafc" opacity="0.8" />
          <rect x="236" y="24" width="106" height="44" rx="8" fill="#0f172a" stroke="#38bdf8" />
          <text x="289" y="42" textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontWeight="bold">tmd.go.th</text>
          <text x="289" y="57" textAnchor="middle" fill="#e2e8f0" fontSize="8.5">แหล่งอ้างอิง .go.th</text>
          {showClueOverlay && (
            <text x="180" y="142" textAnchor="middle" fill="#bae6fd" fontSize="9.5" fontWeight="bold">แหล่งทางการ (.go.th) มีเวลาและที่มาตรวจสอบได้ ✓</text>
          )}
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 360 150" className="w-full h-36 rounded-2xl bg-slate-100 border border-slate-200" role="img" aria-label="ภาพจำลองอีเมลปลอมขอรหัสผ่านบัญชีเกม">
          <rect x="34" y="16" width="292" height="118" rx="12" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
          <text x="50" y="38" fill="#475569" fontSize="9.5" fontWeight="bold">จาก: support-game-security99@gmail.com</text>
          <line x1="48" y1="46" x2="310" y2="46" stroke="#e2e8f0" />
          <text x="50" y="68" fill="#dc2626" fontSize="11" fontWeight="bold">ด่วน! บัญชีเกมถูกแฮ็ก ยืนยันรหัสผ่านใน 1 ชม.</text>
          <rect x="50" y="84" width="150" height="28" rx="8" fill="#2563eb" />
          <text x="125" y="102" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="bold">คลิกรีเซ็ตรหัสผ่านที่นี่</text>
          {showClueOverlay && (
            <g>
              <rect x="74" y="25" width="222" height="18" rx="4" fill="none" stroke="#e11d48" strokeWidth="2" />
              <text x="180" y="128" textAnchor="middle" fill="#be123c" fontSize="9.5" fontWeight="bold">จุดจับโป๊ะ: ใช้อีเมล @gmail.com ฟรี + ขู่ให้รีบกดลิงก์</text>
            </g>
          )}
        </svg>
      );
  }
}

export const AiPromptLab: React.FC<AiPromptLabProps> = ({ onBack, addPoints, onCelebrate }) => {
  const [activeTab, setActiveTab] = useState<'promptBuilder' | 'deepfakeBuster' | 'digitalFootprint'>('promptBuilder');

  // 1. Prompt Builder State (Real Gemini API evaluation)
  const [role, setRole] = useState<string>('นักวิทยาศาสตร์อวกาศใจดี');
  const [task, setTask] = useState<string>('อธิบายว่าทำไมดาวอังคารถึงมีสีแดงให้เด็ก ป.4 ฟัง');
  const [style, setStyle] = useState<string>('ภาษาเข้าใจง่าย มีมุกตลก และใช้อิโมจิ');
  const [constraint, setConstraint] = useState<string>('ความยาวไม่เกิน 3 ย่อหน้าสั้นๆ');
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [isEvaluatingPrompt, setIsEvaluatingPrompt] = useState<boolean>(false);
  const [promptEvalError, setPromptEvalError] = useState<string | null>(null);
  const [aiEvalResult, setAiEvalResult] = useState<PromptEvalResult | null>(null);
  const [promptBuilderClaimed, setPromptBuilderClaimed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('coderkids_ai_prompt_builder_claimed') === 'true';
    } catch {
      return false;
    }
  });

  // 2. Deepfake Buster State
  const [currentScenarioIndex, setCurrentScenarioIndex] = useState<number>(0);
  const [scenarioAnswers, setScenarioAnswers] = useState<Record<number, boolean>>({});
  const [revealedClues, setRevealedClues] = useState<Record<number, boolean>>({});

  // 3. Digital Footprint State
  const [selectedSafetyItems, setSelectedSafetyItems] = useState<string[]>([]);
  const [footprintSubmitted, setFootprintSubmitted] = useState<boolean>(false);

  const fullPrompt = `คุณคือ ${role} กรุณา ${task} โดยใช้รูปแบบ ${style} และมีเงื่อนไขคือ ${constraint}`;

  const handleEvaluatePromptWithGemini = async () => {
    if (isEvaluatingPrompt) return;
    setIsEvaluatingPrompt(true);
    setPromptEvalError(null);

    try {
      const response = await fetch('/api/prompt-lab/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          task,
          style,
          constraint,
          missionTitle: 'Kids AI & Safe Prompting Lab',
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.success || !data?.aiReply || !data?.rubric) {
        const msg =
          data?.errorCode === 'GEMINI_KEY_MISSING'
            ? 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์ — ให้คุณครูเปิด Settings > Secrets เพื่อเพิ่มคีย์ก่อนใช้งาน AI จริง'
            : data?.error || `ไม่สามารถประเมิน Prompt ได้ในขณะนี้ (HTTP ${response.status})`;
        setPromptEvalError(msg);
        return;
      }

      setAiEvalResult({
        aiReply: String(data.aiReply),
        rubric: {
          roleScore: Number(data.rubric.roleScore || 0),
          taskScore: Number(data.rubric.taskScore || 0),
          styleScore: Number(data.rubric.styleScore || 0),
          constraintScore: Number(data.rubric.constraintScore || 0),
          totalScore: Number(data.rubric.totalScore || 0),
          strength: String(data.rubric.strength || ''),
          improvementTip: String(data.rubric.improvementTip || ''),
        },
      });
    } catch {
      setPromptEvalError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ AI ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่ครับ');
    } finally {
      setIsEvaluatingPrompt(false);
    }
  };

  // Scenarios for Deepfake Buster
  const busterScenarios = [
    {
      id: 1,
      title: 'สถานการณ์ที่ 1: ภาพบุคคลปริศนาในข่าวออนไลน์',
      description: 'ภาพเด็กหญิงยืนเล่นกับสุนัขในสวนสาธารณะ แต่ลองสังเกตบริเวณนิ้วมือ แว่นตา และตัวหนังสือที่ป้ายด้านหลัง',
      isAiGenerated: true,
      clue: '🔍 ข้อสังเกต AI: นิ้วมือมี 6 นิ้วอย่างผิดธรรมชาติ และตัวหนังสือบนป้ายข้างหลังสะกดไม่เป็นภาษาที่อ่านได้',
      explanation: 'ภาพนี้สร้างโดย AI (Generative Image Model) รุ่นแรกๆ มักจะมีปัญหาเรื่องการวาดโครงสร้างนิ้วมือและตัวอักษร',
    },
    {
      id: 2,
      title: 'สถานการณ์ที่ 2: ข้อความ SMS "ธนาคารแจกเงิน 5,000 บาท รีบกดรับใน 10 นาที"',
      description: 'ได้รับข้อความพร้อมลิงก์: www.bank-thailand-free-bonus999.xyz/claim กรุณากรอกรหัสผ่านและเลข OTP',
      isAiGenerated: false, // Phishing scam
      isScam: true,
      clue: '🔍 ข้อสังเกตมิจฉาชีพ: ธนาคารจริงจะไม่มีการส่งลิงก์ขอ OTP หรือรหัสผ่าน และชื่อโดเมนเป็น .xyz ไม่ใช่ของทางการ',
      explanation: 'นี่คือ Phishing (การหลอกเอาข้อมูล) ห้ามกดเด็ดขาด และห้ามให้รหัสผ่านหรือ OTP แก่ผู้อื่นเป็นอันขาด',
    },
    {
      id: 3,
      title: 'สถานการณ์ที่ 3: ภาพถ่ายบอร์ดทดลอง Micro:bit ในห้องเรียนวิทยาศาสตร์',
      description: 'ภาพถ่ายบอร์ด Micro:bit V2 มีสายไฟสีแดง-ดำเสียบเข้าช่อง 3V และ GND มีเงาตกกระทบสมจริงและตัวหนังสือชัดเจน',
      isAiGenerated: false,
      clue: '🔍 ข้อสังเกตภาพจริง: แสงและเงาตกกระทบถูกต้อง ตัวอักษรบนชิปและพินทองแดงตรงตามมาตรฐานโรงงาน',
      explanation: 'ภาพนี้เป็นภาพถ่ายอุปกรณ์จริงในห้องปฏิบัติการ STEM สำหรับการเรียนรู้',
    },
    {
      id: 4,
      title: 'สถานการณ์ที่ 4: เสียงคลิปดาราชื่อดังชวนนำเงินเก็บมาลงทุนบิตคอยน์',
      description: 'วิดีโอมีภาพดาราพูด แต่สังเกตว่าริมฝีปากขยับไม่ตรงกับจังหวะเสียง และโทนเสียงมีความแปร่งเป็นโลหะ',
      isAiGenerated: true,
      clue: '🔍 ข้อสังเกต AI: ปากไม่ซิงค์กับเสียง (Lip-sync error) และเสียงมีความสั่นผิดธรรมชาติจากการสังเคราะห์ Deepfake',
      explanation: 'นี่คือ Deepfake Audio/Video มิจฉาชีพใช้ AI เลียนแบบหน้าและเสียงดาราเพื่อหลอกลวงประชาชน',
    },
    {
      id: 5,
      title: 'สถานการณ์ที่ 5: ภาพข่าว "พบสัตว์ประหลาดยักษ์ 3 หัวเดินกลางถนนในเมือง"',
      description: 'ภาพมีความคมชัดผิดปกติ ผิวหนังสัตว์เรียบเนียนมันวาวเหมือนภาพเรนเดอร์ 3 มิติ และรถที่จอดข้างทางมีล้อ 5 ล้อ',
      isAiGenerated: true,
      clue: '🔍 ข้อสังเกต AI: แสงสะท้อนเหมือนภาพพลาสติกเรนเดอร์ และวัตถุพื้นหลัง (ล้อรถยนต์) บิดเบี้ยวไม่สมจริงตามฟิสิกส์',
      explanation: 'ภาพข่าวไวรัลที่เกินจริงมักสร้างจาก AI Image Generator ควรตรวจสอบจากสำนักข่าวทางการก่อนแชร์เสมอ',
    },
    {
      id: 6,
      title: 'สถานการณ์ที่ 6: โทรศัพท์เสียงเหมือนเพื่อนสนิทโทรขอยืมเงินด่วน',
      description: 'ปลายสายเสียงคล้ายเพื่อนเป๊ะๆ แต่พูดซ้ำประโยคเดิม น้ำเสียงไม่มีอารมณ์ และสั่งให้โอนเข้าบัญชีคนแปลกหน้าห้ามบอกใคร',
      isAiGenerated: false,
      isScam: true,
      clue: '🔍 ข้อสังเกตมิจฉาชีพ (Voice Cloning Scam): มิจฉาชีพใช้ AI เลียนแบบเสียงคนใกล้ชิด วิธีแก้คือวางสายแล้วโทรเช็กที่เบอร์จริงหรือถามรหัสลับครอบครัว!',
      explanation: 'ปัจจุบัน AI Voice Cloning สามารถเลียนแบบเสียงคนได้จากคลิปเสียงสั้นๆ เพียง 3 วินาที ต้องตั้งสติและยืนยันตัวตนทางช่องทางอื่นเสมอ',
    },
    {
      id: 7,
      title: 'สถานการณ์ที่ 7: ภาพถ่ายดาวเทียมพยากรณ์อากาศจากกรมอุตุนิยมวิทยา',
      description: 'เผยแพร่บนเว็บไซต์ทางการ (.go.th) แสดงกลุ่มเมฆฝนพร้อมวัน-เวลาตรงกับปัจจุบัน และมีแหล่งอ้างอิงชัดเจน',
      isAiGenerated: false,
      clue: '🔍 ข้อสังเกตแหล่งข้อมูลจริง: เว็บไซต์หน่วยงานรัฐ (.go.th) มีข้อมูลวัน-เวลาและแหล่งอ้างอิงตรวจสอบย้อนกลับได้',
      explanation: 'เป็นข้อมูลจริงที่เชื่อถือได้ตามหลักการประเมินความน่าเชื่อถือสารสนเทศ (CRAP / FACT Test)',
    },
    {
      id: 8,
      title: 'สถานการณ์ที่ 8: อีเมลแจ้ง "บัญชีเกมถูกแฮ็ก คลิกยืนยันตัวตนภายใน 1 ชั่วโมง"',
      description: 'ส่งมาจากอีเมลแปลกชื่อ support-game-security99@gmail.com และขู่ให้รีบกรอกรหัสผ่านใหม่ผ่านลิงก์แนบ',
      isAiGenerated: false,
      isScam: true,
      clue: '🔍 ข้อสังเกตมิจฉาชีพ: บริษัทเกมระดับโลกจะใช้อีเมลโดเมนของบริษัทเอง ไม่ใช้ @gmail.com ฟรี และไม่ขู่ให้กรอกรหัสผ่านผ่านลิงก์ด่วน',
      explanation: 'นี่คืออีเมลหลอกลวง (Phishing Email) หากสงสัยให้เปิดแอปเกมหรือเว็บไซต์ทางการโดยตรงแทนการกดลิงก์ในอีเมล',
    },
  ];

  const handleBusterAnswer = (userGuessedAiOrScam: boolean) => {
    if (scenarioAnswers[currentScenarioIndex] !== undefined) return;
    const scenario = busterScenarios[currentScenarioIndex];
    const isCorrect = userGuessedAiOrScam === (scenario.isAiGenerated || scenario.isScam);

    setScenarioAnswers({
      ...scenarioAnswers,
      [currentScenarioIndex]: isCorrect,
    });

    if (isCorrect) {
      addPoints(15, `ตอบถูกในภารกิจ AI & Deepfake Buster: ${scenario.title}`, 'thinking', {
        uniqueKey: `ai_buster_scenario_${scenario.id}`,
      });
      onCelebrate('points_milestone', 'สุดยอดนักสืบดิจิทัล!', 'คุณตรวจจับเนื้อหา AI และภัยออนไลน์ได้อย่างแม่นยำ (+15 แต้ม)', '🛡️');
    }
  };

  // 3. Digital Footprint Items
  const safeItems = [
    { id: 'drawing', label: 'ภาพวาดการ์ตูนฝีมือตนเอง', isSafe: true },
    { id: 'pet', label: 'รูปถ่ายน้องแมวสัตว์เลี้ยง', isSafe: true },
    { id: 'hobby', label: 'โพสต์เล่าว่าชอบเล่นกีฬาบาสเกตบอล', isSafe: true },
    { id: 'science_proj', label: 'คลิปนำเสนอโครงงาน Micro:bit โดยใส่คำบรรยายสร้างสรรค์', isSafe: true },
    { id: 'book_review', label: 'รีวิวหนังสือนิทานหรือการ์ตูนวิทยาศาสตร์ที่ชอบอ่าน', isSafe: true },
    { id: 'coding_tip', label: 'แชร์เทคนิคการแก้โจทย์ Scratch ช่วยเหลือเพื่อนๆ', isSafe: true },
    { id: 'music_cover', label: 'ผลงานแต่งเพลง 8-Bit ที่สร้างขึ้นเองใน Music Lab', isSafe: true },
    { id: 'password', label: 'รหัสผ่าน Wi-Fi หรือรหัสเกม Roblox', isSafe: false },
    { id: 'address', label: 'ที่อยู่บ้านและเบอร์โทรศัพท์ส่วนตัว', isSafe: false },
    { id: 'idcard', label: 'ภาพถ่ายบัตรประชาชนของผู้ปกครอง', isSafe: false },
    { id: 'live_loc', label: 'เช็กอินตำแหน่งที่อยู่ปัจจุบันขณะอยู่บ้านคนเดียว', isSafe: false },
    { id: 'otp_code', label: 'ภาพแคปหน้าจอข้อความเลข OTP 6 หลักจาก SMS', isSafe: false },
    { id: 'friend_embarrass', label: 'แอบถ่ายภาพเพื่อนตอนหลับหรือล้อเลียนโดยไม่ขออนุญาต', isSafe: false },
    { id: 'travel_empty', label: 'โพสต์ประกาศว่าทั้งบ้านไปเที่ยวต่างจังหวัดไม่มีคนเฝ้า 7 วัน', isSafe: false },
  ];

  const handleToggleFootprint = (id: string) => {
    if (selectedSafetyItems.includes(id)) {
      setSelectedSafetyItems(selectedSafetyItems.filter((i) => i !== id));
    } else {
      setSelectedSafetyItems([...selectedSafetyItems, id]);
    }
  };

  const handleCheckFootprint = () => {
    setFootprintSubmitted(true);
    // Correct selection: selecting all safe items and NO unsafe items
    const correctlyPickedSafe = safeItems.filter((i) => i.isSafe).every((i) => selectedSafetyItems.includes(i.id));
    const noUnsafePicked = safeItems.filter((i) => !i.isSafe).every((i) => !selectedSafetyItems.includes(i.id));

    if (correctlyPickedSafe && noUnsafePicked) {
      addPoints(25, 'พิชิตแบบทดสอบ Digital Footprint & Netiquette ปลอดภัย 100%', 'thinking', {
        uniqueKey: 'ai_prompt_digital_footprint_quiz',
      });
      onCelebrate('badge', 'ผู้พิทักษ์ความปลอดภัยดิจิทัล!', 'คุณเข้าใจการปกป้องข้อมูลส่วนบุคคลตามกฎหมาย PDPA เด็ก (+25 แต้ม)', '🔒');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-purple-700 via-indigo-700 to-sky-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-3">
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs text-purple-200 hover:text-white bg-white/15 px-3 py-1 rounded-full backdrop-blur-sm transition-colors"
            >
              ← กลับสู่แดชบอร์ดหลัก
            </button>
            <div className="flex items-center gap-3">
              <span className="text-3xl sm:text-4xl">🤖</span>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Kids AI &amp; Safe Prompting Lab
                </h1>
                <p className="text-purple-100 text-xs sm:text-sm">
                  ห้องทดลองปัญญาประดิษฐ์ สั่งงาน AI อย่างสร้างสรรค์ และรู้เท่าทันภัยดิจิทัล
                </p>
              </div>
            </div>
          </div>

          {/* Sub-tab Switcher */}
          <div className="flex flex-wrap gap-2 bg-black/25 p-1.5 rounded-2xl backdrop-blur-md border border-white/15">
            <button
              onClick={() => setActiveTab('promptBuilder')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'promptBuilder' ? 'bg-white text-purple-900 shadow-md' : 'text-purple-100 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Prompt Builder
            </button>
            <button
              onClick={() => setActiveTab('deepfakeBuster')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'deepfakeBuster' ? 'bg-white text-purple-900 shadow-md' : 'text-purple-100 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Deepfake Buster
            </button>
            <button
              onClick={() => setActiveTab('digitalFootprint')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'digitalFootprint' ? 'bg-white text-purple-900 shadow-md' : 'text-purple-100 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Digital Footprint
            </button>
          </div>
        </div>
      </div>

      {/* ---------------- 1. TAB: PROMPT BUILDER ---------------- */}
      {activeTab === 'promptBuilder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Interactive Recipe Ingredients */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-600" />
                    สูตรผสมคำสั่ง AI (The 4 Building Blocks)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    การสั่ง AI ให้ได้ผลลัพธ์ที่ดีต้องมี: บทบาท + คำสั่ง + รูปแบบ + ข้อจำกัด
                  </p>
                </div>
                <AudioReaderButton
                  textToRead="สูตรผสมคำสั่ง AI ประกอบด้วย 4 องค์ประกอบ คือ บทบาท คำสั่งที่ต้องการ รูปแบบการตอบ และข้อจำกัดที่ชัดเจน"
                  size="sm"
                />
              </div>

              {/* Block 1: Role */}
              <div className="space-y-2 mb-5">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-[10px]">1</span>
                  🎭 กำหนดบทบาทของ AI (Role):
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    'นักวิทยาศาสตร์อวกาศใจดี',
                    'ติวเตอร์โค้ดดิ้งจิ๋ว',
                    'เชฟขนมหวานสุดสร้างสรรค์',
                    'นักประวัติศาสตร์ไดโนเสาร์',
                    'หุ่นยนต์นักเล่านิทาน',
                    'โค้ชกีฬาอีสปอร์ต',
                    'คุณหมอเทคโนโลยีดิจิทัล',
                    'นักอนุรักษ์สิ่งแวดล้อม',
                    'วิศวกรหุ่นยนต์พลังแสงอาทิตย์',
                    'นักสืบความปลอดภัยไซเบอร์',
                  ].map((r) => (
                    <button
                      key={r}
                      onClick={() => setRole(r)}
                      className={`p-2.5 rounded-xl border text-left text-xs font-semibold transition-all truncate ${
                        role === r
                          ? 'bg-purple-50 text-purple-900 border-purple-400 ring-2 ring-purple-200'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Block 2: Task */}
              <div className="space-y-2 mb-5">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-[10px]">2</span>
                  🎯 งานหรือคำถามที่ต้องการ (Task):
                </label>
                <input
                  type="text"
                  value={task}
                  onChange={(e) => setTask(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-slate-300 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 outline-none"
                  placeholder="เช่น อธิบายเรื่องทำไมท้องฟ้าถึงเป็นสีฟ้า..."
                />
              </div>

              {/* Block 3: Style & Tone */}
              <div className="space-y-2 mb-5">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center text-[10px]">3</span>
                  🎨 รูปแบบและโทนเสียง (Style &amp; Tone):
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    'ภาษาเข้าใจง่าย มีมุกตลก และใช้อิโมจิ',
                    'เรียบร้อย เป็นวิชาการ มีข้อ 1 2 3 ชัดเจน',
                    'บทกลอนหรือนิทานสั้นคล้องจอง',
                    'คำอธิบายแบบเปรียบเทียบกับชีวิตประจำวัน',
                    'จัดทำเป็นตารางเปรียบเทียบอ่านง่าย',
                    'บทสนทนาถาม-ตอบระหว่างพี่หุ่นยนต์กับน้องๆ',
                    'สคริปต์สั้นสไตล์คลิป TikTok ความรู้ 30 วินาที',
                    'ขั้นตอนทำตามทีละสเต็ป (Step-by-Step)',
                  ].map((s) => (
                    <button
                      key={s}
                      onClick={() => setStyle(s)}
                      className={`p-2.5 rounded-xl border text-left text-xs font-semibold transition-all ${
                        style === s
                          ? 'bg-sky-50 text-sky-900 border-sky-400 ring-2 ring-sky-200'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Block 4: Constraints */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-[10px]">4</span>
                  ⚠️ ข้อจำกัด (Constraints):
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    'ความยาวไม่เกิน 3 ย่อหน้าสั้นๆ',
                    'ไม่ใช้คำศัพท์ยาก ป.4 เข้าใจได้ทันที',
                    'ปิดท้ายด้วยคำถามชวนคิด 1 ข้อ',
                    'เน้นตัวอย่างอุปกรณ์ที่หาได้ในบ้าน',
                    'สรุปใจความสำคัญเป็น 3 ข้อสั้นๆ (Bullet Points)',
                    'สอดแทรกข้อควรระวังเรื่องความปลอดภัย',
                    'ห้ามเฉลยตรงๆ ให้บอกเป็นคำใบ้ฝึกคิด',
                    'แปลคำศัพท์ภาษาอังกฤษสำคัญกำกับไว้ด้วย',
                  ].map((c) => (
                    <button
                      key={c}
                      onClick={() => setConstraint(c)}
                      className={`p-2.5 rounded-xl border text-left text-xs font-semibold transition-all ${
                        constraint === c
                          ? 'bg-amber-50 text-amber-900 border-amber-400 ring-2 ring-amber-200'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Prompt & AI Simulator */}
          <div className="lg:col-span-5 space-y-6">
            {/* Generated Prompt Card */}
            <div className="bg-slate-900 text-white rounded-3xl p-6 border border-slate-800 shadow-md">
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs text-purple-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-purple-400" />
                  คำสั่งพร้อมส่ง (Generated Prompt)
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(fullPrompt);
                    setCopiedPrompt(true);
                    setTimeout(() => setCopiedPrompt(false), 2000);
                  }}
                  className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-2.5 py-1 rounded-lg flex items-center gap-1 transition-colors"
                >
                  {copiedPrompt ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedPrompt ? 'คัดลอกแล้ว' : 'คัดลอก'}
                </button>
              </div>

              <div className="p-4 bg-slate-800/80 rounded-2xl border border-slate-700 text-xs text-slate-200 font-mono leading-relaxed">
                "{fullPrompt}"
              </div>
            </div>

            {/* Live Real Gemini Evaluator & Prompt Quality Rubric */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full ${isEvaluatingPrompt ? 'bg-amber-500 animate-ping' : 'bg-emerald-500 animate-pulse'}`} />
                  ผลลัพธ์และเกณฑ์ประเมินจาก Gemini AI จริง
                </div>
                {aiEvalResult && (
                  <AudioReaderButton textToRead={aiEvalResult.aiReply} size="sm" />
                )}
              </div>

              <button
                type="button"
                disabled={isEvaluatingPrompt}
                onClick={() => void handleEvaluatePromptWithGemini()}
                className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isEvaluatingPrompt ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>กำลังส่ง Prompt ให้ Gemini AI ประเมินผล...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    <span>ส่งให้ AI จริงประเมินผล (Gemini)</span>
                  </>
                )}
              </button>

              {promptEvalError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{promptEvalError}</span>
                </div>
              )}

              {!aiEvalResult && !promptEvalError && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500 text-center leading-relaxed">
                  เลือก Role · Task · Style · Constraint ด้านซ้าย แล้วกดปุ่ม &quot;ส่งให้ AI จริงประเมินผล&quot; เพื่อดูคำตอบและคะแนน Rubric 4 ด้านเต็ม 100
                </div>
              )}

              {aiEvalResult && (
                <div className="space-y-4">
                  <div className="p-4 bg-purple-50/70 rounded-2xl border border-purple-200 text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                    {aiEvalResult.aiReply}
                  </div>

                  {/* 4-Part Prompt Quality Rubric */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-amber-500" />
                        คะแนนคุณภาพคำสั่ง (Prompt Rubric)
                      </span>
                      <span className="font-mono text-sm font-black text-indigo-700">
                        {aiEvalResult.rubric.totalScore}/100
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                      {[
                        { label: 'บทบาท (Role)', val: aiEvalResult.rubric.roleScore, color: 'bg-purple-600' },
                        { label: 'คำสั่งหลัก (Task)', val: aiEvalResult.rubric.taskScore, color: 'bg-indigo-600' },
                        { label: 'รูปแบบ (Style)', val: aiEvalResult.rubric.styleScore, color: 'bg-sky-600' },
                        { label: 'ข้อจำกัด (Constraint)', val: aiEvalResult.rubric.constraintScore, color: 'bg-amber-500' },
                      ].map((bar) => (
                        <div key={bar.label} className="space-y-1">
                          <div className="flex justify-between font-semibold text-slate-700">
                            <span>{bar.label}</span>
                            <span className="font-mono">{bar.val}/25</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${bar.color}`}
                              style={{ width: `${Math.min(100, Math.round((bar.val / 25) * 100))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-200 space-y-1 text-[11px] text-slate-700">
                      <div>
                        <strong className="text-emerald-700">✓ จุดเด่น:</strong> {aiEvalResult.rubric.strength}
                      </div>
                      <div>
                        <strong className="text-indigo-700">💡 คำแนะนำอัปเกรด:</strong> {aiEvalResult.rubric.improvementTip}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-500">ทดลองประเมิน Prompt เพื่อปลดล็อก XP</span>
                <button
                  disabled={promptBuilderClaimed || !aiEvalResult}
                  onClick={() => {
                    if (promptBuilderClaimed || !aiEvalResult) return;
                    setPromptBuilderClaimed(true);
                    try {
                      localStorage.setItem('coderkids_ai_prompt_builder_claimed', 'true');
                    } catch {}
                    addPoints(10, 'ฝึกผสมคำสั่งและประเมินผล AI Prompt Builder', 'thinking', {
                      uniqueKey: 'ai_prompt_builder_complete',
                    });
                    onCelebrate('points_milestone', 'เก่งมาก!', 'คุณได้เรียนรู้โครงสร้างการสั่งงาน AI ยุคใหม่ (+10 แต้ม)', '💡');
                  }}
                  className={`text-xs font-bold px-3.5 py-1.5 rounded-xl shadow-sm transition-all ${
                    promptBuilderClaimed
                      ? 'bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-not-allowed'
                      : !aiEvalResult
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      : 'bg-purple-600 hover:bg-purple-700 text-white cursor-pointer'
                  }`}
                >
                  {promptBuilderClaimed
                    ? 'รับแต้มสำเร็จแล้ว ✓'
                    : !aiEvalResult
                    ? 'ส่งประเมิน AI ก่อนรับ XP'
                    : 'สะสมแต้มสำเร็จ (+10 XP)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 2. TAB: DEEPFAKE BUSTER ---------------- */}
      {activeTab === 'deepfakeBuster' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
            {/* Top Indicator */}
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                ด่านที่ {currentScenarioIndex + 1} จาก {busterScenarios.length}
              </span>
              <AudioReaderButton
                textToRead={`${busterScenarios[currentScenarioIndex].title} ${busterScenarios[currentScenarioIndex].description}`}
                size="sm"
              />
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-2">
              {busterScenarios[currentScenarioIndex].title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-4">
              {busterScenarios[currentScenarioIndex].description}
            </p>

            {/* Visual Forensic Scene SVG */}
            <div className="mb-5">
              {renderScenarioForensicSvg(
                busterScenarios[currentScenarioIndex].id,
                Boolean(revealedClues[currentScenarioIndex])
              )}
            </div>

            {/* Clue Revealer */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 mb-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Search className="w-4 h-4 text-purple-600" />
                  ต้องการแว่นขยายช่วยส่องเบาะแสไหม?
                </span>
                <button
                  onClick={() =>
                    setRevealedClues({
                      ...revealedClues,
                      [currentScenarioIndex]: !revealedClues[currentScenarioIndex],
                    })
                  }
                  className="text-xs text-purple-700 hover:text-purple-900 font-bold underline"
                >
                  {revealedClues[currentScenarioIndex] ? 'ซ่อนเบาะแส' : 'เปิดดูเบาะแส'}
                </button>
              </div>

              {revealedClues[currentScenarioIndex] && (
                <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-purple-900 font-medium">
                  {busterScenarios[currentScenarioIndex].clue}
                </div>
              )}
            </div>

            {/* Guess Buttons */}
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => handleBusterAnswer(false)}
                className="py-3 px-4 rounded-2xl border-2 border-emerald-500 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-sm transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ของจริง / ปลอดภัย
              </button>

              <button
                onClick={() => handleBusterAnswer(true)}
                className="py-3 px-4 rounded-2xl border-2 border-rose-500 bg-rose-50 hover:bg-rose-100 text-rose-900 font-bold text-sm transition-all flex items-center justify-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                AI สร้าง / หลอกลวง
              </button>
            </div>

            {/* Feedback & Result */}
            {scenarioAnswers[currentScenarioIndex] !== undefined && (
              <div
                className={`mt-6 p-4 rounded-2xl border text-xs leading-relaxed ${
                  scenarioAnswers[currentScenarioIndex]
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
              >
                <div className="font-bold mb-1">
                  {scenarioAnswers[currentScenarioIndex] ? '🎉 ตอบถูกยอดเยี่ยม!' : '❌ ยังไม่ถูกต้องครับ'}
                </div>
                <div>{busterScenarios[currentScenarioIndex].explanation}</div>
              </div>
            )}

            {/* Next Scenario Control */}
            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-between items-center">
              <button
                disabled={currentScenarioIndex === 0}
                onClick={() => setCurrentScenarioIndex(currentScenarioIndex - 1)}
                className="text-xs text-slate-500 disabled:opacity-30"
              >
                ← ข้อก่อนหน้า
              </button>
              <button
                disabled={currentScenarioIndex === busterScenarios.length - 1}
                onClick={() => setCurrentScenarioIndex(currentScenarioIndex + 1)}
                className="text-xs font-bold text-purple-700 hover:text-purple-900 disabled:opacity-30"
              >
                ข้อถัดไป →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 3. TAB: DIGITAL FOOTPRINT & NETIQUETTE ---------------- */}
      {activeTab === 'digitalFootprint' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                <Lock className="w-5 h-5 text-indigo-600" />
                ปลอดภัยหรือไม่? รอยเท้าดิจิทัล (Digital Footprint)
              </h2>
              <AudioReaderButton
                textToRead="จงเลือกเฉพาะข้อมูลที่ปลอดภัย สามารถแบ่งปันในโลกออนไลน์ได้ โดยไม่ละเมิดความเป็นส่วนตัวหรือทำให้เกิดอันตราย"
                size="sm"
              />
            </div>
            <p className="text-xs sm:text-sm text-slate-600 mb-6">
              เลือกเฉพาะข้อมูลที่ <strong>"ปลอดภัย"</strong> สามารถแบ่งปันในโลกออนไลน์ได้ตามหลัก พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA):
            </p>

            <div className="space-y-3 mb-6">
              {safeItems.map((item) => {
                const isSelected = selectedSafetyItems.includes(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => handleToggleFootprint(item.id)}
                    className={`w-full p-4 rounded-2xl border text-left text-xs sm:text-sm font-semibold transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-900 ring-2 ring-indigo-200'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                        isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={handleCheckFootprint}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm py-3 rounded-2xl shadow-md transition-all"
            >
              ตรวจคำตอบและรับเหรียญรางวัล (+25 แต้ม)
            </button>

            {footprintSubmitted && (
              <div className="mt-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                <strong>💡 ข้อคิดสำคัญ:</strong> สิ่งที่โพสต์ลงบนอินเทอร์เน็ตจะทิ้งรอยเท้าดิจิทัล (Digital Footprint) ไว้ตลอดไป ข้อมูลส่วนตัว รหัสผ่าน และเลขบัตรประชาชน ห้ามโพสต์หรือส่งให้คนแปลกหน้าเป็นอันขาด!
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
