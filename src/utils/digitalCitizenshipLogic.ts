export type DigitalCitizenshipMissionId =
  | 'wellness'
  | 'grooming'
  | 'upstander'
  | 'copyright'
  | 'commerce'
  | 'footprint'
  | 'aiCitizenship'
  | 'rightsHelp';

export interface WellnessPlanInput {
  sleepHours: number;
  studyHours: number;
  offlinePlayHours: number;
  eduScreenHours: number;
  funScreenHours: number;
  noScreenBeforeBed: boolean;
  headphoneVolumePercent: number;
}

export interface WellnessEvaluation {
  totalHours: number;
  isValid24Hours: boolean;
  score: number;
  passed: boolean;
  level: 'excellent' | 'good' | 'needs_improvement';
  statusLabel: string;
  checks: Array<{
    id: string;
    label: string;
    ok: boolean;
    tip: string;
  }>;
}

export function evaluateWellnessPlan(input: WellnessPlanInput): WellnessEvaluation {
  const totalHours = Number(
    (
      input.sleepHours +
      input.studyHours +
      input.offlinePlayHours +
      input.eduScreenHours +
      input.funScreenHours
    ).toFixed(1)
  );
  const isValid24Hours = Math.abs(totalHours - 24) < 0.01;
  const sleepOk = input.sleepHours >= 8 && input.sleepHours <= 11;
  const funScreenOk = input.funScreenHours <= 2;
  const offlinePlayOk = input.offlinePlayHours >= 1.5;
  const blueLightOk = input.noScreenBeforeBed;
  const audioOk = input.headphoneVolumePercent <= 60;

  const checks = [
    {
      id: 'total',
      label: 'จัดสรรเวลาครบ 24 ชั่วโมงพอดี',
      ok: isValid24Hours,
      tip: isValid24Hours
        ? 'วางแผนเวลาครบ 24 ชั่วโมงลงตัว'
        : `ตอนนี้รวม ${totalHours} ชม. ควรปรับให้รวมเท่ากับ 24 ชม. พอดี`,
    },
    {
      id: 'sleep',
      label: 'นอนหลับพักผ่อนเพียงพอ (8–11 ชม.)',
      ok: sleepOk,
      tip: sleepOk
        ? 'นอนหลับเพียงพอ ช่วยให้สมองจดจำบทเรียนได้ดี'
        : 'วัยประถมควรนอน 8–10 ชั่วโมงต่อคืนเพื่อให้ร่างกายและสมองเติบโตเต็มที่',
    },
    {
      id: 'funScreen',
      label: 'หน้าจอเพื่อความบันเทิงไม่เกิน 2 ชม./วัน',
      ok: funScreenOk,
      tip: funScreenOk
        ? 'ควบคุมเวลาเล่นเกม/ดูคลิปได้ดี ไม่กระทบการเรียน'
        : 'ควรลดเวลาหน้าจอเพื่อความบันเทิงให้อยู่ไม่เกิน 2 ชั่วโมงต่อวัน',
    },
    {
      id: 'offline',
      label: 'มีเวลาออกกำลังกาย/กิจกรรมไม่ใช้จออย่างน้อย 1.5 ชม.',
      ok: offlinePlayOk,
      tip: offlinePlayOk
        ? 'มีเวลาพักสายตาและเคลื่อนไหวร่างกายอย่างสมดุล'
        : 'ควรเพิ่มกิจกรรมกลางแจ้ง อ่านหนังสือ หรือช่วยงานบ้านอย่างน้อย 1.5 ชม.',
    },
    {
      id: 'bluelight',
      label: 'งดหน้าจอแสงสีฟ้าก่อนนอนอย่างน้อย 1 ชม.',
      ok: blueLightOk,
      tip: blueLightOk
        ? 'ช่วยไม่ให้แสงสีฟ้ายับยั้งฮอร์โมนเมลาโทนิน นอนหลับสนิทขึ้น'
        : 'แสงสีฟ้าก่อนนอนทำให้หลับยากและง่วงในห้องเรียน ควรงดจอก่อนนอน 1 ชม.',
    },
    {
      id: 'audio',
      label: 'ระดับเสียงหูฟังตามกฎ 60/60 (ไม่เกิน 60%)',
      ok: audioOk,
      tip: audioOk
        ? 'ถนอมประสาทหูตามกฎ 60/60 (ดังไม่เกิน 60% นานไม่เกิน 60 นาที)'
        : 'เสียงหูฟังเกิน 60% เสี่ยงทำลายเซลล์ประสาทหูระยะยาว ควรลดระดับเสียงลง',
    },
  ];

  const passedChecks = checks.filter((c) => c.ok).length;
  const score = Math.round((passedChecks / checks.length) * 100);
  const passed = isValid24Hours && passedChecks >= 5;
  const level: WellnessEvaluation['level'] =
    score === 100 ? 'excellent' : passed ? 'good' : 'needs_improvement';
  const statusLabel =
    level === 'excellent'
      ? 'สมดุลยอดเยี่ยม 100%'
      : level === 'good'
      ? 'สมดุลดี ผ่านเกณฑ์'
      : 'ควรปรับสมดุลเวลาเพิ่ม';

  return {
    totalHours,
    isValid24Hours,
    score,
    passed,
    level,
    statusLabel,
    checks,
  };
}

export interface PrivacySandboxSettings {
  privateAccount: boolean;
  hideLocationTag: boolean;
  approvePhotoTags: boolean;
  hideSchoolUniformAndClass: boolean;
  useCartoonAvatar: boolean;
  blockStrangerDm: boolean;
}

export interface PrivacySandboxResult {
  protectionScore: number;
  exposureLevel: 'safe' | 'moderate' | 'high_risk';
  exposureLabel: string;
  exposedItems: string[];
  protectedItems: string[];
}

export function evaluatePrivacySandbox(
  settings: PrivacySandboxSettings
): PrivacySandboxResult {
  const rules: Array<{
    key: keyof PrivacySandboxSettings;
    exposedText: string;
    protectedText: string;
  }> = [
    {
      key: 'privateAccount',
      exposedText: 'คนแปลกหน้าทั่วโลกค้นหาและดูโพสต์ย้อนหลังของคุณได้ทั้งหมด',
      protectedText: 'เฉพาะเพื่อนและครอบครัวที่อนุญาตเท่านั้นที่เห็นโพสต์ของคุณ',
    },
    {
      key: 'hideLocationTag',
      exposedText: 'คนแปลกหน้ารู้พิกัดบ้าน ร้านประจำ และเวลาที่คุณไม่อยู่บ้านจากแท็กสถานที่',
      protectedText: 'ปิดพิกัด GPS ในภาพถ่ายและโพสต์ ป้องกันการสะกดรอยตาม',
    },
    {
      key: 'approvePhotoTags',
      exposedText: 'คนอื่นสามารถแท็กรูปหลุดหรือภาพที่คุณไม่สะดวกใจลงหน้าโปรไฟล์ได้ทันที',
      protectedText: 'ต้องกดอนุมัติก่อนเสมอเมื่อมีคนแท็กชื่อหรือรูปภาพของคุณ',
    },
    {
      key: 'hideSchoolUniformAndClass',
      exposedText: 'เห็นป้ายชื่อโรงเรียนและห้องเรียนชัดเจน เสี่ยงถูกแอบอ้างมารับที่โรงเรียน',
      protectedText: 'ไม่เปิดเผยชื่อโรงเรียน เลขห้อง และป้ายชื่อบนชุดนักเรียนในที่สาธารณะ',
    },
    {
      key: 'useCartoonAvatar',
      exposedText: 'มิจฉาชีพสามารถนำรูปใบหน้าจริงไปแอบอ้างหรือตัดต่อด้วย AI ได้ง่ายขึ้น',
      protectedText: 'ใช้รูปอวตารการ์ตูนในบัญชีสาธารณะ ลดความเสี่ยงการนำภาพใบหน้าไปใช้ในทางผิด',
    },
    {
      key: 'blockStrangerDm',
      exposedText: 'บัญชีแปลกหน้าสามารถทักแชทส่วนตัวเพื่อล่อลวงหรือส่งลิงก์อันตรายได้ตลอดเวลา',
      protectedText: 'จำกัดข้อความส่วนตัวเฉพาะเพื่อนที่รู้จักจริง ลดความเสี่ยงการล่อลวงออนไลน์',
    },
  ];

  const exposedItems: string[] = [];
  const protectedItems: string[] = [];

  for (const r of rules) {
    if (settings[r.key]) {
      protectedItems.push(r.protectedText);
    } else {
      exposedItems.push(r.exposedText);
    }
  }

  const protectionScore = Math.round((protectedItems.length / rules.length) * 100);
  const exposureLevel: PrivacySandboxResult['exposureLevel'] =
    protectionScore >= 80 ? 'safe' : protectionScore >= 50 ? 'moderate' : 'high_risk';
  const exposureLabel =
    exposureLevel === 'safe'
      ? 'ปลอดภัยสูง (รอยเท้าดิจิทัลรัดกุม)'
      : exposureLevel === 'moderate'
      ? 'ปลอดภัยปานกลาง (ยังมีจุดเสี่ยง)'
      : 'ความเสี่ยงสูง (เปิดเผยข้อมูลมากเกินไป)';

  return {
    protectionScore,
    exposureLevel,
    exposureLabel,
    exposedItems,
    protectedItems,
  };
}

export type CreativeCommonsCode = 'CC0' | 'CC BY' | 'CC BY-NC' | 'CC BY-ND' | 'AI-Assisted';

export interface CitationBuilderInput {
  workTitle: string;
  creatorName: string;
  sourceUrl: string;
  license: CreativeCommonsCode;
  usedForNote?: string;
}

export function buildThaiCitationText(input: CitationBuilderInput): string {
  const title = input.workTitle.trim() || 'ชื่อผลงาน';
  const creator = input.creatorName.trim() || 'ไม่ระบุผู้สร้าง';
  const source = input.sourceUrl.trim();
  const note = input.usedForNote?.trim();

  if (input.license === 'AI-Assisted') {
    const base = `หมายเหตุการใช้ AI: ชิ้นงาน "${title}" ใช้เครื่องมือ ${creator} ช่วย${
      note || 'อธิบายแนวคิดและตรวจทานคำผิด'
    } โดยนักเรียนเป็นผู้เรียบเรียงและตรวจสอบความถูกต้องด้วยตนเอง`;
    return source ? `${base} (อ้างอิง: ${source})` : base;
  }

  const licenseDesc: Record<Exclude<CreativeCommonsCode, 'AI-Assisted'>, string> = {
    CC0: 'สัญญาอนุญาต CC0 (สาธารณสมบัติ)',
    'CC BY': 'สัญญาอนุญาต CC BY (ระบุที่มา)',
    'CC BY-NC': 'สัญญาอนุญาต CC BY-NC (ระบุที่มา · ไม่ใช้เพื่อการค้า)',
    'CC BY-ND': 'สัญญาอนุญาต CC BY-ND (ระบุที่มา · ไม่ดัดแปลง)',
  };

  const parts = [`เครดิตผลงาน: "${title}" โดย ${creator}`, licenseDesc[input.license]];
  if (source) parts.push(`แหล่งที่มา: ${source}`);
  if (note) parts.push(`การใช้งาน: ${note}`);
  return parts.join(' | ');
}

export type LootBoxRarity = 'legendary' | 'rare' | 'common';

export interface LootBoxPullResult {
  rarity: LootBoxRarity;
  label: string;
  costBaht: number;
}

export const LOOT_BOX_COST_BAHT = 50;

export function simulateLootBoxPull(randomValue: number = Math.random()): LootBoxPullResult {
  const r = Math.max(0, Math.min(0.999999, randomValue));
  if (r < 0.02) {
    return { rarity: 'legendary', label: 'การ์ดตำนาน (โอกาส 2%)', costBaht: LOOT_BOX_COST_BAHT };
  }
  if (r < 0.2) {
    return { rarity: 'rare', label: 'การ์ดหายาก (โอกาส 18%)', costBaht: LOOT_BOX_COST_BAHT };
  }
  return { rarity: 'common', label: 'การ์ดธรรมดา (โอกาส 80%)', costBaht: LOOT_BOX_COST_BAHT };
}

export const DIGITAL_CITIZENSHIP_PROGRESS_KEY = 'coderkids_digital_citizenship_progress_v1';
export const HELP_CARD_STORAGE_KEY = 'coderkids_help_seeking_card_v1';

export interface HelpSeekingCardData {
  trustedAdult1Name: string;
  trustedAdult1Role: string;
  trustedAdult2Name: string;
  trustedAdult2Role: string;
  familySecretWord: string;
}

export function loadCompletedCitizenshipMissions(): DigitalCitizenshipMissionId[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(DIGITAL_CITIZENSHIP_PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is DigitalCitizenshipMissionId => typeof x === 'string');
  } catch {
    return [];
  }
}

export function saveCompletedCitizenshipMissions(list: DigitalCitizenshipMissionId[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DIGITAL_CITIZENSHIP_PROGRESS_KEY, JSON.stringify(Array.from(new Set(list))));
    }
  } catch {
    // ignore storage errors
  }
}

export function loadHelpSeekingCard(): HelpSeekingCardData {
  const fallback: HelpSeekingCardData = {
    trustedAdult1Name: '',
    trustedAdult1Role: 'คุณพ่อ / คุณแม่ / ผู้ปกครอง',
    trustedAdult2Name: '',
    trustedAdult2Role: 'คุณครูประจำชั้น / ครูแนะแนว',
    familySecretWord: '',
  };
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(HELP_CARD_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      trustedAdult1Name: String(parsed.trustedAdult1Name || ''),
      trustedAdult1Role: String(parsed.trustedAdult1Role || fallback.trustedAdult1Role),
      trustedAdult2Name: String(parsed.trustedAdult2Name || ''),
      trustedAdult2Role: String(parsed.trustedAdult2Role || fallback.trustedAdult2Role),
      familySecretWord: String(parsed.familySecretWord || ''),
    };
  } catch {
    return fallback;
  }
}

export function saveHelpSeekingCard(data: HelpSeekingCardData): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(HELP_CARD_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // ignore storage errors
  }
}
