import type { PointTransaction, UserProfile } from '../types/index.ts';
import type { LiveBattlePointsState } from './battlePointsStore.ts';
import type { LocalExamAttemptRecord } from './examHistoryStore.ts';
import { computeModuleCardStats, type ModuleProgressState } from './moduleProgressSummary.ts';
import type { MistakeBankEntry } from './onetMistakeBank.ts';

export interface ParentDomainFeedback {
  key: string;
  title: string;
  statusLabel: string;
  level: 'excellent' | 'good' | 'developing';
  plainSummary: string;
  homeTip: string;
  xpEarned: number;
  completionPercent: number;
}

export interface ParentSummaryDigest {
  studentName: string;
  grade: string;
  school: string;
  streakDays: number;
  totalPoints: number;
  battlePointsTotal: number;
  mockOnetAttemptCount: number;
  mockOnetBestPercent: number | null;
  mockOnetLatestPercent: number | null;
  completedModulesCount: number;
  totalActivitiesCount: number;
  overallVerdict: string;
  headlinePraise: string;
  onetPendingMistakes: number;
  onetMasteredMistakes: number;
  domains: ParentDomainFeedback[];
}

export function buildParentSummaryDigest(params: {
  profile: UserProfile;
  points: number;
  moduleProgress: ModuleProgressState;
  transactions: PointTransaction[];
  mistakeEntries?: MistakeBankEntry[];
  battlePointsState?: LiveBattlePointsState;
  examHistory?: LocalExamAttemptRecord[];
}): ParentSummaryDigest {
  const stats = computeModuleCardStats(params.moduleProgress, params.transactions);
  const completedModulesCount = stats.filter((s) => s.done).length;
  const totalActivitiesCount = stats.reduce((acc, s) => acc + s.activityCount, 0);
  const mistakes = params.mistakeEntries || [];
  const onetPendingMistakes = mistakes.filter((m) => !m.mastered).length;
  const onetMasteredMistakes = mistakes.filter((m) => m.mastered).length;

  const battle = params.battlePointsState;
  const battlePointsTotal = battle
    ? Math.max(
        battle.totalBattlePoints,
        battle.codingBattlePoints +
          battle.onetBattlePoints +
          battle.teamBattlePoints +
          battle.quickBattlePoints
      )
    : 0;

  const mockAttempts = (params.examHistory || []).filter((a) => a.examMode === 'mock_onet');
  const mockOnetAttemptCount = mockAttempts.length;
  const mockOnetLatestPercent =
    mockAttempts.length > 0 ? mockAttempts[mockAttempts.length - 1].percent : null;
  const mockOnetBestPercent =
    mockAttempts.length > 0 ? Math.max(...mockAttempts.map((a) => a.percent)) : null;

  const domainTips: Record<string, { praise: string; growing: string; tip: string }> = {
    safety: {
      praise: 'น้องเข้าใจการปกป้องข้อมูลส่วนตัว (PDPA) การตั้งรหัสผ่านที่ปลอดภัย และการรู้ทันข่าวปลอมบนอินเทอร์เน็ตได้ดีเยี่ยมครับ',
      growing: 'กำลังฝึกทักษะการแยกแยะข้อมูลส่วนตัวและมารยาทการใช้อินเทอร์เน็ตอย่างปลอดภัย',
      tip: 'ชวนน้องคุย 5 นาที: ลองให้น้องเล่าให้ฟังว่าข้อมูลอะไรบ้างที่ไม่ควรโพสต์ลงโซเชียลสาธารณะ',
    },
    thinking: {
      praise: 'น้องสามารถลำดับความคิดเป็นขั้นตอน แก้ปัญหาเชิงตรรกะ และอ่าน/เขียนผังงาน Flowchart ได้อย่างเป็นระบบครับ',
      growing: 'กำลังพัฒนาทักษะการวางแผนแก้ปัญหาเป็นขั้นตอนและการคิดเชิงตรรกะ',
      tip: 'ชวนน้องคุย 5 นาที: เวลาวางแผนจัดกระเป๋าหรือทำกิจวัตร ลองให้น้องเรียงลำดับขั้นตอน "ก่อน-หลัง" ดูครับ',
    },
    codingLab: {
      praise: 'น้องลงมือเขียนโปรแกรมบล็อก Scratch, จำลองวงจร Micro:bit และฝึกแก้ข้อผิดพลาด (Debug) ได้อย่างสร้างสรรค์ครับ',
      growing: 'กำลังฝึกทดลองเขียนโค้ดและสังเกตผลลัพธ์ทีละคำสั่งในห้องแล็บเสมือนจริง',
      tip: 'ชวนน้องคุย 5 นาที: ขอดูโปรเจกต์ Scratch หรือบอร์ด Micro:bit ที่น้องลองต่อหรือเขียนโค้ดล่าสุด',
    },
    showcase: {
      praise: 'น้องกล้านำเสนอผลงาน รู้จักชื่นชมและให้ข้อเสนอแนะเพื่อนอย่างสร้างสรรค์ และสะท้อนคิดการเรียนรู้ได้ดีมากครับ',
      growing: 'กำลังเตรียมสรุปผลงานและฝึกสะท้อนคิดสิ่งที่ได้เรียนรู้ประจำวัน',
      tip: 'ชวนน้องคุย 5 นาที: ถามน้องว่าวันนี้ได้เรียนรู้อะไรใหม่ 1 อย่าง และภูมิใจกับชิ้นงานไหนมากที่สุด',
    },
  };

  const domains: ParentDomainFeedback[] = stats.map((s) => {
    const tipMeta = domainTips[s.key] || domainTips.thinking;
    const level: ParentDomainFeedback['level'] = s.done
      ? 'excellent'
      : s.completionPercent >= 35
      ? 'good'
      : 'developing';
    const statusLabel = s.done
      ? 'ผ่านเกณฑ์ดีเยี่ยม'
      : s.completionPercent >= 35
      ? 'กำลังก้าวหน้าต่อเนื่อง'
      : 'แนะนำให้เริ่มฝึกฝน';

    return {
      key: s.key,
      title: s.title,
      statusLabel,
      level,
      plainSummary: s.done ? tipMeta.praise : tipMeta.growing,
      homeTip: tipMeta.tip,
      xpEarned: s.xpEarned,
      completionPercent: s.completionPercent,
    };
  });

  let overallVerdict = 'กำลังเริ่มต้นเส้นทางการเรียนรู้';
  let headlinePraise = `${params.profile.name} กำลังเริ่มต้นฝึกทักษะวิทยาการคำนวณอย่างตั้งใจ หากฝึกทำวันละ 10–15 นาทีจะพัฒนาได้รวดเร็วมากครับ`;

  if (completedModulesCount === 4) {
    overallVerdict = 'ยอดเยี่ยม! สำเร็จครบทุกด้านตามหลักสูตร';
    headlinePraise = `${params.profile.name} เรียนสำเร็จครบทั้ง 4 โมดูลหลักแล้ว พร้อมทักษะด้านความปลอดภัยไซเบอร์ การคิดเป็นระบบ และการเขียนโค้ดเบื้องต้นอย่างครบถ้วนครับ`;
  } else if (completedModulesCount >= 2) {
    overallVerdict = 'ก้าวหน้าดีมาก (เกินครึ่งทางแล้ว)';
    headlinePraise = `${params.profile.name} ผ่านไปแล้ว ${completedModulesCount} จาก 4 โมดูลหลัก มีความสม่ำเสมอในการเรียนรู้ต่อเนื่อง ${Math.max(1, params.profile.streakDays || 1)} วันครับ`;
  } else if (totalActivitiesCount > 0 || params.points > 100) {
    overallVerdict = 'กำลังพัฒนาอย่างต่อเนื่อง';
    headlinePraise = `${params.profile.name} เริ่มลงมือทำกิจกรรมในห้องแล็บแล้ว (${totalActivitiesCount} กิจกรรม, สะสม ${params.points.toLocaleString()} XP) แนะนำให้ทำต่อเนื่องอีกเล็กน้อยเพื่อปลดล็อกบทเรียนถัดไปครับ`;
  }

  return {
    studentName: params.profile.name,
    grade: params.profile.grade || 'ประถมศึกษา',
    school: params.profile.school || 'โรงเรียนอนุบาลนราธิวาส',
    streakDays: Math.max(1, params.profile.streakDays || 1),
    totalPoints: Math.max(0, Math.round(params.points || 0)),
    battlePointsTotal,
    mockOnetAttemptCount,
    mockOnetBestPercent,
    mockOnetLatestPercent,
    completedModulesCount,
    totalActivitiesCount,
    overallVerdict,
    headlinePraise,
    onetPendingMistakes,
    onetMasteredMistakes,
    domains,
  };
}

export function formatParentSummaryForLine(digest: ParentSummaryDigest): string {
  const lines = [
    `📘 สรุปพัฒนาการเรียนวิทยาการคำนวณ (ฉบับผู้ปกครอง)`,
    `น้อง: ${digest.studentName} (${digest.grade})`,
    `สถานศึกษา: ${digest.school}`,
    `ผลประเมินภาพรวม: ${digest.overallVerdict}`,
    `• ผ่านแล้ว ${digest.completedModulesCount}/4 โมดูล · สะสม ${digest.totalPoints.toLocaleString()} XP · เรียนต่อเนื่อง ${digest.streakDays} วัน`,
  ];

  if (digest.battlePointsTotal > 0) {
    lines.push(`• คะแนนแข่งขัน Live Battle (กระเป๋าแยก): ${digest.battlePointsTotal.toLocaleString()} Battle XP`);
  }

  if (digest.mockOnetAttemptCount > 0 && digest.mockOnetBestPercent !== null) {
    lines.push(
      `• จำลองสอบ O-NET 30 ข้อ: ทำแล้ว ${digest.mockOnetAttemptCount} ครั้ง · สูงสุด ${digest.mockOnetBestPercent}% (ล่าสุด ${digest.mockOnetLatestPercent ?? digest.mockOnetBestPercent}%)`
    );
  }

  lines.push(
    ``,
    `🌟 ข้อสังเกตสำหรับผู้ปกครอง:`,
    digest.headlinePraise,
    ``,
    `📌 สรุปทักษะรายด้าน:`,
    ...digest.domains.map(
      (d) => `- ${d.title}: ${d.statusLabel} (${d.completionPercent}%)\n  แนะนำที่บ้าน: ${d.homeTip}`
    )
  );

  if (digest.onetPendingMistakes > 0 || digest.onetMasteredMistakes > 0) {
    lines.push(
      ``,
      `🎯 การเตรียมสอบ O-NET: แก้ไขข้อที่เคยผิดสำเร็จแล้ว ${digest.onetMasteredMistakes} ข้อ (รอทบทวนอีก ${digest.onetPendingMistakes} ข้อ)`
    );
  }

  return lines.join('\n');
}
