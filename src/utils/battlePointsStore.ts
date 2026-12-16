import {
  isCloudFirestoreReadyForUser,
  loadBattlePointsFromFirestore,
  saveBattlePointsToFirestore,
} from '../services/firestoreService.ts';
import { computeIntegritySignature, getThailandDateKey } from './antiCheatGuard.ts';

export type LiveBattleMode = 'coding' | 'onet' | 'team' | 'quick';

export const LIVE_BATTLE_POINTS_STORAGE_KEY = 'coderkids_live_battle_points_v1';
export const BATTLE_POINTS_UPDATED_EVENT = 'coderkids-battle-points-updated';
export const MAX_SINGLE_BATTLE_POINT_AWARD = 300;
export const MAX_DAILY_BATTLE_XP_TOTAL = 300;
export const BATTLE_AWARD_COOLDOWN_MS = 1_500;
const MAX_STORED_TRANSACTIONS = 100;
const MAX_STORED_CLAIMED_KEYS = 200;

export interface LiveBattlePointTransaction {
  id: string;
  mode: LiveBattleMode;
  amount: number;
  reason: string;
  roomCode?: string;
  timestamp: string;
  createdAt: number;
}

export interface LiveBattlePointsState {
  totalBattlePoints: number;
  codingBattlePoints: number;
  onetBattlePoints: number;
  teamBattlePoints: number;
  quickBattlePoints: number;
  unlockedRewardIds: string[];
  transactions: LiveBattlePointTransaction[];
  claimedKeys: string[];
}

export interface BattleRewardItem {
  id: string;
  title: string;
  badgeEmoji: string;
  description: string;
  cost: number;
  tierLabel: string;
}

export const BATTLE_REWARD_ITEMS: BattleRewardItem[] = [
  {
    id: 'battle_title_lightning',
    title: 'ฉายา: นักรบความเร็วสายฟ้า',
    badgeEmoji: '⚡',
    description: 'ฉายาพิเศษสำหรับนักแข่ง Live Battle ผู้ตอบคำถามแม่นยำและฉับไว',
    cost: 60,
    tierLabel: 'Battle Exclusive',
  },
  {
    id: 'battle_title_tactician',
    title: 'ฉายา: จอมทัพอัลกอริทึม',
    badgeEmoji: '🛡️',
    description: 'ปลดล็อกด้วยแต้มสมรภูมิจากการแข่ง Coding Battle และ Team Arena',
    cost: 120,
    tierLabel: 'Team Tactician',
  },
  {
    id: 'battle_title_onet_legend',
    title: 'ฉายา: ขุนพลพิชิต O-NET',
    badgeEmoji: '🏆',
    description: 'ฉายาระดับตำนานสำหรับผู้เก็บแต้มสมรภูมิ O-NET Battle ต่อเนื่อง',
    cost: 180,
    tierLabel: 'Grand Champion',
  },
  {
    id: 'battle_title_grandmaster',
    title: 'ฉายา: ราชันแห่งสมรภูมิโค้ด',
    badgeEmoji: '👑',
    description: 'ฉายาเกียรติยศสูงสุดในคลังแต้มสมรภูมิ (ใช้แต้ม Battle XP เท่านั้น)',
    cost: 300,
    tierLabel: 'Mythic Arena',
  },
];

export interface AwardLiveBattlePointsParams {
  mode: LiveBattleMode;
  amount: number;
  reason: string;
  roomCode?: string;
  uniqueKey?: string;
  nowMs?: number;
}

export interface AwardLiveBattlePointsResult {
  awarded: boolean;
  awardedAmount: number;
  reasonCode?: 'invalid_amount' | 'duplicate_unique_key' | 'rate_limited' | 'daily_battle_xp_cap';
  state: LiveBattlePointsState;
}

export function createEmptyBattlePointsState(): LiveBattlePointsState {
  return {
    totalBattlePoints: 0,
    codingBattlePoints: 0,
    onetBattlePoints: 0,
    teamBattlePoints: 0,
    quickBattlePoints: 0,
    unlockedRewardIds: [],
    transactions: [],
    claimedKeys: [],
  };
}

function clampNonNegativeInt(value: unknown, max = 10_000_000): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.round(value)));
}

function normalizeBattleMode(raw: unknown): LiveBattleMode {
  if (raw === 'onet' || raw === 'team' || raw === 'quick') return raw;
  return 'coding';
}

export function sanitizeBattlePointsState(raw: unknown): LiveBattlePointsState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyBattlePointsState();
  }
  const obj = raw as Record<string, unknown>;
  const codingBattlePoints = clampNonNegativeInt(obj.codingBattlePoints);
  const onetBattlePoints = clampNonNegativeInt(obj.onetBattlePoints);
  const teamBattlePoints = clampNonNegativeInt(obj.teamBattlePoints);
  const quickBattlePoints = clampNonNegativeInt(obj.quickBattlePoints);
  const unlockedRewardIds: string[] = Array.isArray(obj.unlockedRewardIds)
    ? Array.from(
        new Set(
          obj.unlockedRewardIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 60))
        )
      )
    : [];
  const redeemedCost = BATTLE_REWARD_ITEMS.reduce(
    (sum, item) => sum + (unlockedRewardIds.includes(item.id) ? item.cost : 0),
    0
  );
  const totalFromBreakdown =
    codingBattlePoints + onetBattlePoints + teamBattlePoints + quickBattlePoints;
  const expectedNetFromBreakdown = Math.max(0, totalFromBreakdown - redeemedCost);
  const totalBattlePoints = Math.max(
    expectedNetFromBreakdown,
    clampNonNegativeInt(obj.totalBattlePoints)
  );

  const transactions: LiveBattlePointTransaction[] = Array.isArray(obj.transactions)
    ? obj.transactions
        .filter((tx): tx is Record<string, unknown> => Boolean(tx && typeof tx === 'object'))
        .slice(0, MAX_STORED_TRANSACTIONS)
        .map((tx, index) => {
          const mode = normalizeBattleMode(tx.mode);
          return {
            id:
              typeof tx.id === 'string' && tx.id.trim()
                ? tx.id.trim().slice(0, 80)
                : `btx_legacy_${index}`,
            mode,
            amount: clampNonNegativeInt(tx.amount, MAX_SINGLE_BATTLE_POINT_AWARD),
            reason:
              typeof tx.reason === 'string' && tx.reason.trim()
                ? tx.reason.trim().slice(0, 200)
                : 'รางวัลการแข่งขัน Live Battle',
            ...(typeof tx.roomCode === 'string' && tx.roomCode.trim()
              ? { roomCode: tx.roomCode.trim().toUpperCase().slice(0, 12) }
              : {}),
            timestamp:
              typeof tx.timestamp === 'string' && tx.timestamp.trim()
                ? tx.timestamp.trim().slice(0, 40)
                : 'บันทึกแล้ว',
            createdAt: typeof tx.createdAt === 'number' && Number.isFinite(tx.createdAt) ? tx.createdAt : 0,
          };
        })
    : [];

  const claimedKeys: string[] = Array.isArray(obj.claimedKeys)
    ? Array.from(
        new Set(
          obj.claimedKeys
            .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
            .map((k) => k.trim().slice(0, 120))
        )
      ).slice(-MAX_STORED_CLAIMED_KEYS)
    : [];

  return {
    totalBattlePoints,
    codingBattlePoints,
    onetBattlePoints,
    teamBattlePoints,
    quickBattlePoints,
    unlockedRewardIds,
    transactions,
    claimedKeys,
  };
}

export function loadBattlePointsState(): LiveBattlePointsState {
  try {
    if (typeof localStorage === 'undefined') {
      return createEmptyBattlePointsState();
    }
    const raw = localStorage.getItem(LIVE_BATTLE_POINTS_STORAGE_KEY);
    if (!raw) {
      return createEmptyBattlePointsState();
    }
    return sanitizeBattlePointsState(JSON.parse(raw));
  } catch {
    return createEmptyBattlePointsState();
  }
}

export function saveBattlePointsState(state: LiveBattlePointsState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LIVE_BATTLE_POINTS_STORAGE_KEY, JSON.stringify(state));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(BATTLE_POINTS_UPDATED_EVENT, { detail: state }));
    }
  } catch {
    // Ignore storage quota / private-browsing errors
  }

  void syncBattlePointsToCloudIfReady(state);
}

export async function syncBattlePointsToCloudIfReady(state: LiveBattlePointsState): Promise<void> {
  try {
    if (!isCloudFirestoreReadyForUser()) return;
    await saveBattlePointsToFirestore({
      totalBattlePoints: state.totalBattlePoints,
      codingBattlePoints: state.codingBattlePoints,
      onetBattlePoints: state.onetBattlePoints,
      teamBattlePoints: state.teamBattlePoints,
      quickBattlePoints: state.quickBattlePoints,
      unlockedRewardIds: state.unlockedRewardIds,
      claimedActivities: state.claimedKeys,
      recentLogs: state.transactions
        .slice(0, 30)
        .map((t) => `[${t.mode}] +${t.amount} • ${t.reason}`),
    });
  } catch {
    // Offline fallback stays safely in localStorage
  }
}

export async function hydrateBattlePointsFromCloud(): Promise<LiveBattlePointsState> {
  const local = loadBattlePointsState();
  try {
    if (!isCloudFirestoreReadyForUser()) return local;
    const cloud = await loadBattlePointsFromFirestore();
    if (!cloud) return local;

    const mergedCoding = Math.max(local.codingBattlePoints, cloud.codingBattlePoints);
    const mergedOnet = Math.max(local.onetBattlePoints, cloud.onetBattlePoints);
    const mergedTeam = Math.max(local.teamBattlePoints, cloud.teamBattlePoints);
    const mergedQuick = Math.max(local.quickBattlePoints, cloud.quickBattlePoints);
    const mergedUnlocked = Array.from(new Set([...local.unlockedRewardIds, ...cloud.unlockedRewardIds]));
    const redeemedCost = BATTLE_REWARD_ITEMS.reduce(
      (sum, item) => sum + (mergedUnlocked.includes(item.id) ? item.cost : 0),
      0
    );
    const netEarned = Math.max(
      0,
      mergedCoding + mergedOnet + mergedTeam + mergedQuick - redeemedCost
    );
    const merged: LiveBattlePointsState = sanitizeBattlePointsState({
      totalBattlePoints: Math.min(
        Math.max(netEarned, local.totalBattlePoints, cloud.totalBattlePoints),
        mergedCoding + mergedOnet + mergedTeam + mergedQuick
      ),
      codingBattlePoints: mergedCoding,
      onetBattlePoints: mergedOnet,
      teamBattlePoints: mergedTeam,
      quickBattlePoints: mergedQuick,
      unlockedRewardIds: mergedUnlocked,
      claimedKeys: Array.from(new Set([...local.claimedKeys, ...cloud.claimedActivities])),
      transactions: local.transactions,
    });
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LIVE_BATTLE_POINTS_STORAGE_KEY, JSON.stringify(merged));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(BATTLE_POINTS_UPDATED_EVENT, { detail: merged }));
    }
    return merged;
  } catch {
    return local;
  }
}

function formatThaiClock(nowMs: number): string {
  try {
    return new Date(nowMs).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'เมื่อสักครู่';
  }
}

/**
 * Pure + persistent award function for Live Classroom Coding Battle & O-NET Battle.
 * Completely isolated from the main learning points pool (`coderkids_points`).
 */
export function awardLiveBattlePoints(
  params: AwardLiveBattlePointsParams
): AwardLiveBattlePointsResult {
  const current = loadBattlePointsState();
  const cleanAmount =
    typeof params.amount === 'number' && Number.isFinite(params.amount)
      ? Math.max(0, Math.min(MAX_SINGLE_BATTLE_POINT_AWARD, Math.round(params.amount)))
      : 0;

  if (cleanAmount <= 0) {
    return {
      awarded: false,
      awardedAmount: 0,
      reasonCode: 'invalid_amount',
      state: current,
    };
  }

  const nowMs =
    typeof params.nowMs === 'number' && Number.isFinite(params.nowMs) ? params.nowMs : Date.now();
  const todayKey = getThailandDateKey(new Date(nowMs));
  const cleanRoomCode = params.roomCode
    ? params.roomCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12)
    : undefined;
  const cleanReason = (params.reason || 'รางวัลการแข่งขัน Live Classroom Battle').trim().slice(0, 200);

  // Always enforce a deterministic claim key (either explicit uniqueKey or date-scoped fallback)
  const fallbackDigest = computeIntegritySignature(
    `battle|${params.mode}|${cleanRoomCode || 'solo'}|${cleanReason.toLowerCase()}`
  ).slice(0, 12);
  const cleanUniqueKey = (
    params.uniqueKey
      ? params.uniqueKey.trim()
      : `battle_daily_${todayKey}_${params.mode}_${fallbackDigest}`
  ).slice(0, 120);

  if (current.claimedKeys.includes(cleanUniqueKey)) {
    return {
      awarded: false,
      awardedAmount: 0,
      reasonCode: 'duplicate_unique_key',
      state: current,
    };
  }

  // Rapid double-click debounce for same battle mode
  const recentSameMode = current.transactions.find(
    (t) =>
      t.mode === params.mode &&
      !t.id.startsWith('btx_spend_') &&
      t.createdAt > 0 &&
      nowMs >= t.createdAt &&
      nowMs - t.createdAt < BATTLE_AWARD_COOLDOWN_MS
  );
  if (recentSameMode) {
    return {
      awarded: false,
      awardedAmount: 0,
      reasonCode: 'rate_limited',
      state: current,
    };
  }

  // Daily Battle XP cap across all rooms/modes for the same Thailand calendar day
  const earnedToday = current.transactions.reduce((sum, t) => {
    if (t.id.startsWith('btx_spend_') || !t.createdAt) return sum;
    return getThailandDateKey(new Date(t.createdAt)) === todayKey ? sum + t.amount : sum;
  }, 0);
  if (earnedToday >= MAX_DAILY_BATTLE_XP_TOTAL) {
    return {
      awarded: false,
      awardedAmount: 0,
      reasonCode: 'daily_battle_xp_cap',
      state: current,
    };
  }
  const cappedAmount = Math.min(cleanAmount, MAX_DAILY_BATTLE_XP_TOTAL - earnedToday);
  if (cappedAmount <= 0) {
    return {
      awarded: false,
      awardedAmount: 0,
      reasonCode: 'daily_battle_xp_cap',
      state: current,
    };
  }

  const tx: LiveBattlePointTransaction = {
    id: `btx_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    mode: params.mode,
    amount: cappedAmount,
    reason: cleanReason,
    ...(cleanRoomCode ? { roomCode: cleanRoomCode } : {}),
    timestamp: `${formatThaiClock(nowMs)} น.`,
    createdAt: nowMs,
  };

  const codingBattlePoints =
    current.codingBattlePoints + (params.mode === 'coding' ? cappedAmount : 0);
  const onetBattlePoints =
    current.onetBattlePoints + (params.mode === 'onet' ? cappedAmount : 0);
  const teamBattlePoints =
    current.teamBattlePoints + (params.mode === 'team' ? cappedAmount : 0);
  const quickBattlePoints =
    current.quickBattlePoints + (params.mode === 'quick' ? cappedAmount : 0);
  const redeemedCost = BATTLE_REWARD_ITEMS.reduce(
    (sum, item) => sum + (current.unlockedRewardIds.includes(item.id) ? item.cost : 0),
    0
  );
  const totalBattlePoints = Math.max(
    current.totalBattlePoints + cappedAmount,
    Math.max(
      0,
      codingBattlePoints + onetBattlePoints + teamBattlePoints + quickBattlePoints - redeemedCost
    )
  );

  const nextState: LiveBattlePointsState = {
    totalBattlePoints,
    codingBattlePoints,
    onetBattlePoints,
    teamBattlePoints,
    quickBattlePoints,
    unlockedRewardIds: current.unlockedRewardIds,
    transactions: [tx, ...current.transactions].slice(0, MAX_STORED_TRANSACTIONS),
    claimedKeys: [...current.claimedKeys, cleanUniqueKey].slice(-MAX_STORED_CLAIMED_KEYS),
  };

  saveBattlePointsState(nextState);
  return {
    awarded: true,
    awardedAmount: cappedAmount,
    state: nextState,
  };
}

export function redeemBattleReward(item: BattleRewardItem): {
  success: boolean;
  message: string;
  state: LiveBattlePointsState;
} {
  const current = loadBattlePointsState();
  if (current.unlockedRewardIds.includes(item.id)) {
    return {
      success: true,
      message: `ปลดล็อก ${item.title} ไว้แล้ว สามารถกดติดตั้งได้เลย`,
      state: current,
    };
  }
  if (current.totalBattlePoints < item.cost) {
    return {
      success: false,
      message: `แต้มสมรภูมิยังไม่พอ (ต้องการ ${item.cost} Battle XP)`,
      state: current,
    };
  }
  const nowMs = Date.now();
  const nextState: LiveBattlePointsState = {
    ...current,
    totalBattlePoints: Math.max(0, current.totalBattlePoints - item.cost),
    unlockedRewardIds: [...current.unlockedRewardIds, item.id],
    transactions: [
      {
        id: `btx_spend_${nowMs}`,
        mode: 'quick' as const,
        amount: item.cost,
        reason: `แลกรางวัลคลังสมรภูมิ: ${item.title}`,
        timestamp: `${formatThaiClock(nowMs)} น.`,
        createdAt: nowMs,
      },
      ...current.transactions,
    ].slice(0, MAX_STORED_TRANSACTIONS),
  };
  saveBattlePointsState(nextState);
  return {
    success: true,
    message: `แลกซื้อ ${item.title} ด้วยแต้มสมรภูมิสำเร็จแล้ว!`,
    state: nextState,
  };
}
