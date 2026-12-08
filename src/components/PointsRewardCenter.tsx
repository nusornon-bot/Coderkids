import React, { useEffect, useState } from 'react';
import { RewardItem, PointTransaction, UserProfile } from '../types/index.ts';
import { REWARD_STORE_ITEMS } from '../data/learningData.ts';
import {
  BATTLE_POINTS_UPDATED_EVENT,
  BATTLE_REWARD_ITEMS,
  loadBattlePointsState,
  redeemBattleReward,
  type BattleRewardItem,
  type LiveBattlePointsState,
} from '../utils/battlePointsStore.ts';
import {
  ShoppingBag,
  History,
  Check,
  Coins,
  Swords,
  Shield,
  Zap,
  Trophy,
  Users,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface PointsRewardCenterProps {
  points: number;
  transactions: PointTransaction[];
  profile: UserProfile;
  onSpendPoints: (amount: number, description: string, rewardId: string) => boolean;
  onSelectTitle: (title: string) => void;
}

export const PointsRewardCenter: React.FC<PointsRewardCenterProps> = ({
  points,
  transactions,
  profile,
  onSpendPoints,
  onSelectTitle,
}) => {
  const [activeTab, setActiveTab] = useState<'store' | 'battleWallet' | 'history'>('store');
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [battleState, setBattleState] = useState<LiveBattlePointsState>(() => loadBattlePointsState());

  useEffect(() => {
    const refresh = () => setBattleState(loadBattlePointsState());
    refresh();
    window.addEventListener(BATTLE_POINTS_UPDATED_EVENT, refresh as EventListener);
    return () => window.removeEventListener(BATTLE_POINTS_UPDATED_EVENT, refresh as EventListener);
  }, []);

  const userLevel = Math.max(1, Math.floor(points / 75) + 1);

  const handleRedeem = (item: RewardItem) => {
    if (profile.unlockedRewardIds.includes(item.id)) {
      if (item.category === 'title') {
        onSelectTitle(item.title.replace('ฉายา: ', ''));
        setFeedbackMsg({ text: `ติดตั้ง ${item.title} ในโปรไฟล์เรียบร้อยแล้ว`, type: 'success' });
      }
      return;
    }

    if (points < item.cost) {
      setFeedbackMsg({
        text: `แต้มสะสมไม่เพียงพอ (ต้องการ ${item.cost} แต้ม ขาดอีก ${item.cost - points} แต้ม)`,
        type: 'error',
      });
      return;
    }

    const success = onSpendPoints(item.cost, `แลกรางวัล: ${item.title}`, item.id);
    if (success) {
      setFeedbackMsg({ text: `แลกซื้อ ${item.title} สำเร็จแล้ว!`, type: 'success' });
      confetti({ particleCount: 60, spread: 60, origin: { y: 0.6 } });
    }
  };

  const handleRedeemBattleReward = (item: BattleRewardItem) => {
    const cleanTitle = item.title.replace('ฉายา: ', '');
    if (battleState.unlockedRewardIds.includes(item.id)) {
      onSelectTitle(cleanTitle);
      setFeedbackMsg({ text: `ติดตั้งฉายาสมรภูมิ "${cleanTitle}" ในโปรไฟล์เรียบร้อยแล้ว`, type: 'success' });
      return;
    }

    const result = redeemBattleReward(item);
    setBattleState(result.state);
    if (result.success) {
      onSelectTitle(cleanTitle);
      setFeedbackMsg({ text: `${result.message} และติดตั้งลงโปรไฟล์แล้ว`, type: 'success' });
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
    } else {
      setFeedbackMsg({ text: result.message, type: 'error' });
    }
  };

  const modeBadgeLabel: Record<string, { label: string; badgeClass: string }> = {
    coding: { label: 'Coding Battle', badgeClass: 'bg-indigo-100 text-indigo-700' },
    onet: { label: 'O-NET Battle', badgeClass: 'bg-amber-100 text-amber-800' },
    team: { label: '4-Team Arena', badgeClass: 'bg-rose-100 text-rose-700' },
    quick: { label: 'Live Quiz', badgeClass: 'bg-emerald-100 text-emerald-700' },
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-8">
      {/* Top Banner with Point Economy */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-indigo-700 text-white p-6 sm:p-8 shadow-md">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur-sm rounded-lg text-xs font-semibold">
              <Coins className="w-3.5 h-3.5" />
              <span>ระบบสะสมแต้มและรางวัลการเรียนรู้ (Points Economy)</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              ศูนย์แลกรางวัล &amp; บัญชีแต้มสะสม
            </h3>
            <p className="text-xs sm:text-sm text-amber-100 max-w-xl leading-relaxed">
              แต้มเรียนรู้หลักและแต้มสมรภูมิ Live Battle ถูกแยกกระเป๋าอย่างชัดเจน เพื่อความยุติธรรมในการประเมิน ปพ.5 และความสนุกในห้องแข่งขัน
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-3 shrink-0">
            <div className="p-4 rounded-2xl bg-black/30 backdrop-blur-md border border-white/20 text-center min-w-[148px]">
              <div className="text-xs text-amber-200 uppercase font-semibold">แต้มเรียนรู้หลัก</div>
              <div className="text-3xl font-extrabold font-mono text-white mt-1 tabular-nums">
                {points}
              </div>
              <div className="text-[11px] text-amber-200/80 mt-1">ระดับ LV.{userLevel}</div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('battleWallet')}
              className="p-4 rounded-2xl bg-rose-950/55 hover:bg-rose-950/75 backdrop-blur-md border border-rose-300/35 text-center min-w-[148px] transition-colors cursor-pointer"
            >
              <div className="text-xs text-rose-200 uppercase font-semibold flex items-center justify-center gap-1">
                <Swords className="w-3.5 h-3.5" />
                <span>Battle XP</span>
              </div>
              <div className="text-3xl font-extrabold font-mono text-white mt-1 tabular-nums">
                {battleState.totalBattlePoints}
              </div>
              <div className="text-[11px] text-rose-200/90 mt-1">แยกกระเป๋าสมรภูมิ</div>
            </button>
          </div>
        </div>
      </div>

      {/* Feedback banner */}
      {feedbackMsg && (
        <div
          className={`p-3.5 rounded-xl text-xs sm:text-sm font-medium border flex items-center justify-between ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-rose-50 border-rose-300 text-rose-800'
          }`}
        >
          <span>{feedbackMsg.text}</span>
          <button
            onClick={() => setFeedbackMsg(null)}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Tabs Switcher */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-100 rounded-2xl max-w-2xl text-xs font-semibold">
        <button
          onClick={() => setActiveTab('store')}
          className={`flex-1 min-w-[140px] py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'store'
              ? 'bg-white text-indigo-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>ร้านค้าแลกรางวัล</span>
        </button>

        <button
          onClick={() => setActiveTab('battleWallet')}
          className={`flex-1 min-w-[170px] py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'battleWallet'
              ? 'bg-white text-rose-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Swords className="w-3.5 h-3.5" />
          <span>คลังแต้มสมรภูมิ (Battle XP)</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 min-w-[140px] py-2.5 px-3 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'history'
              ? 'bg-white text-indigo-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>ประวัติแต้มเรียนรู้</span>
        </button>
      </div>

      {/* Tab 1: Reward Store */}
      {activeTab === 'store' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>ไอเทมพิเศษสำหรับผู้เรียน ({REWARD_STORE_ITEMS.length} รายการ)</span>
            <span>ใช้แต้มเรียนรู้หลัก: 40 - 80 แต้ม</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {REWARD_STORE_ITEMS.map((item) => {
              const isUnlocked = profile.unlockedRewardIds.includes(item.id);
              const isEquipped = profile.selectedTitle === item.title.replace('ฉายา: ', '');
              const canAfford = points >= item.cost;

              return (
                <div
                  key={item.id}
                  className={`p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                    isUnlocked
                      ? 'bg-emerald-50/50 border-emerald-200 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-indigo-300 hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        {item.category === 'title' ? 'ฉายาพิเศษ' : item.category === 'avatar' ? 'กรอบอวตาร' : 'ธีมฮาร์ดแวร์'}
                      </span>
                      {isUnlocked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                          <Check className="w-3 h-3" /> เป็นเจ้าของแล้ว
                        </span>
                      ) : (
                        <span className="font-mono font-bold text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md tabular-nums">
                          {item.cost} แต้ม
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 mb-1">{item.title}</h4>
                    <p className="text-xs text-slate-500 leading-relaxed mb-4">{item.description}</p>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-center text-xs font-medium text-slate-700 mb-4">
                      ตัวอย่าง: <span className="font-bold text-indigo-700">{item.preview}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleRedeem(item)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-all shadow-sm cursor-pointer ${
                      isUnlocked
                        ? isEquipped
                          ? 'bg-emerald-600 text-white cursor-default'
                          : 'bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                        : canAfford
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white active:scale-95'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                    }`}
                  >
                    {isUnlocked
                      ? isEquipped
                        ? 'กำลังใช้งานอยู่ ✓'
                        : 'คลิกเพื่อติดตั้งฉายานี้'
                      : canAfford
                      ? `ปลดล็อก (${item.cost} แต้ม)`
                      : `แต้มไม่พอ (ขาดอีก ${item.cost - points} แต้ม)`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Battle XP Wallet (Isolated Live Classroom Arena Pool) */}
      {activeTab === 'battleWallet' && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">กระเป๋าแต้มสมรภูมิแบบแยกอิสระ (Isolated Battle XP Pool)</div>
                <p className="text-rose-700 mt-0.5">
                  แต้มจาก Coding Battle, O-NET Battle, Team Arena และ Live Quiz จะสะสมในคลังนี้แยกจากแต้มบทเรียนปกติ 100%
                </p>
              </div>
            </div>
            <div className="font-mono font-extrabold text-base text-rose-700 whitespace-nowrap">
              คงเหลือ {battleState.totalBattlePoints.toLocaleString()} Battle XP
            </div>
          </div>

          {/* 4-mode breakdown */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/70">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                <Zap className="w-4 h-4" />
                <span>Coding Battle</span>
              </div>
              <div className="text-2xl font-black font-mono text-indigo-900 mt-1 tabular-nums">
                {battleState.codingBattlePoints}
              </div>
              <div className="text-[11px] text-indigo-600">สมรภูมิเขียนโค้ด</div>
            </div>

            <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/70">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                <Trophy className="w-4 h-4" />
                <span>O-NET Battle</span>
              </div>
              <div className="text-2xl font-black font-mono text-amber-900 mt-1 tabular-nums">
                {battleState.onetBattlePoints}
              </div>
              <div className="text-[11px] text-amber-700">สมรภูมิติวสอบ O-NET</div>
            </div>

            <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/70">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                <Users className="w-4 h-4" />
                <span>4-Team Arena</span>
              </div>
              <div className="text-2xl font-black font-mono text-rose-900 mt-1 tabular-nums">
                {battleState.teamBattlePoints}
              </div>
              <div className="text-[11px] text-rose-600">ศึก 4 ทีมสายฟ้า</div>
            </div>

            <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/70">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <Swords className="w-4 h-4" />
                <span>Live Quiz Battle</span>
              </div>
              <div className="text-2xl font-black font-mono text-emerald-900 mt-1 tabular-nums">
                {battleState.quickBattlePoints}
              </div>
              <div className="text-[11px] text-emerald-600">ควิซสดห้องเรียน</div>
            </div>
          </div>

          {/* Battle Exclusive Titles Shop */}
          <div className="space-y-3">
            <h4 className="text-sm font-extrabold text-slate-900">
              ปลดล็อกฉายาเกียรติยศสมรภูมิ (ใช้เฉพาะ Battle XP)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BATTLE_REWARD_ITEMS.map((item) => {
                const isUnlocked = battleState.unlockedRewardIds.includes(item.id);
                const cleanTitle = item.title.replace('ฉายา: ', '');
                const isEquipped = profile.selectedTitle === cleanTitle;
                const canAfford = battleState.totalBattlePoints >= item.cost;

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                      isUnlocked
                        ? 'bg-emerald-50/60 border-emerald-200'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-2xl shrink-0">
                          {item.badgeEmoji}
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-rose-600 uppercase">
                            {item.tierLabel}
                          </div>
                          <div className="text-sm font-extrabold text-slate-900">{item.title}</div>
                          <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>
                        </div>
                      </div>
                      {!isUnlocked && (
                        <span className="font-mono font-bold text-xs text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg shrink-0">
                          {item.cost} BXP
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRedeemBattleReward(item)}
                      disabled={!isUnlocked && !canAfford}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        isUnlocked
                          ? isEquipped
                            ? 'bg-emerald-600 text-white cursor-default'
                            : 'bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                          : canAfford
                          ? 'bg-rose-600 hover:bg-rose-700 text-white'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {isUnlocked
                        ? isEquipped
                          ? 'กำลังสวมใส่ฉายานี้อยู่ ✓'
                          : 'คลิกเพื่อสวมใส่ฉายานี้'
                        : canAfford
                        ? `แลกปลดล็อก (${item.cost} Battle XP)`
                        : `Battle XP ไม่พอ (ขาดอีก ${item.cost - battleState.totalBattlePoints})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Battle Ledger */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              ประวัติสมรภูมิล่าสุด ({battleState.transactions.length} รายการ)
            </div>
            {battleState.transactions.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                ยังไม่มีประวัติแต้มสมรภูมิ ลองเข้าร่วม Coding Battle, O-NET Battle หรือ 4-Team Arena เพื่อสะสม Battle XP!
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                {battleState.transactions.map((tx) => {
                  const isSpend = tx.reason.startsWith('แลกรางวัลคลังสมรภูมิ:');
                  const badge = modeBadgeLabel[tx.mode] || modeBadgeLabel.coding;
                  return (
                    <div key={tx.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${badge.badgeClass}`}>
                            {badge.label}
                          </span>
                          {tx.roomCode && (
                            <span className="text-[10px] font-mono text-slate-500">ห้อง {tx.roomCode}</span>
                          )}
                          <span className="font-semibold text-slate-900">{tx.reason}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">{tx.timestamp}</div>
                      </div>
                      <div
                        className={`font-mono font-bold tabular-nums text-sm shrink-0 ${
                          isSpend ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {isSpend ? `-${tx.amount}` : `+${tx.amount}`} BXP
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Point Transaction History */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            บันทึกประวัติการรับ-ใช้แต้มเรียนรู้หลัก (Transaction Ledger)
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
            {transactions.map((tx) => (
              <div key={tx.id} className="p-4 flex items-center justify-between text-xs hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${
                      tx.type === 'earn' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {tx.type === 'earn' ? '+' : '-'}
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">{tx.description}</div>
                    <div className="text-[11px] text-slate-400">{tx.timestamp}</div>
                  </div>
                </div>

                <div
                  className={`font-mono font-bold tabular-nums text-sm ${
                    tx.type === 'earn' ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {tx.type === 'earn' ? `+${tx.amount}` : `-${tx.amount}`} แต้ม
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

