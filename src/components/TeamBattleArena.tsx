import React, { useState, useEffect } from 'react';
import {
  Volume2,
  Tv,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Shield,
  Play,
  Pause,
  Crown,
  KeyRound,
  AlertTriangle,
  CheckCircle2,
  LogOut,
  Flame,
  QrCode,
  Radio,
  BellRing,
  Cloud,
} from 'lucide-react';
import { soundEffects } from '../utils/soundEffects.ts';
import { QrCodeDisplay } from './QrCodeDisplay.tsx';
import {
  normalizeBattleRoomCode,
  canRejoinBattleRoomInStorage,
  markBattleRoomJoinedInStorage,
  markBattleRoomFirstQuestionAnsweredInStorage,
  clearBattleRoomJoinInStorage,
  getDuplicateJoinAlertMessage,
} from '../utils/battleJoinGuard.ts';
import {
  isCloudFirestoreReadyForUser,
  createOrUpdateTeamBattleRoomInFirestore,
  getTeamBattleRoomFromFirestore,
  subscribeTeamBattleRoomInFirestore,
  joinTeamBattleParticipantInFirestore,
  removeUnstartedTeamParticipantFromFirestore,
  subscribeTeamBattleParticipantsInFirestore,
  sendTeamBattleBuzzInFirestore,
  subscribeTeamBattleBuzzesInFirestore,
  clearTeamBattleBuzzesInFirestore,
  type TeamBattleColor,
  type TeamBattleBuzzRecord,
  type TeamBattleParticipantRecord,
} from '../services/firestoreService.ts';
import {
  TeamBattleLiveScoreboard,
  type TeamScoreboardEntry,
} from './TeamBattleLiveScoreboard.tsx';
import confetti from 'canvas-confetti';

interface BattleQuestion {
  id: number;
  question: string;
  category: string;
  options: string[];
  correctIndex: number;
  points: number;
  explanation: string;
}

const BATTLE_QUESTIONS: BattleQuestion[] = [
  {
    id: 1,
    question: '⚡ คำถามความเร็ว: บล็อกคำสั่งใดใน Scratch ใช้สำหรับสั่งให้ตัวละครเดินซ้ำไม่รู้จบ?',
    category: 'Scratch Studio',
    options: ['repeat (10) รอบ', 'repeat until จบ', 'if-then เงื่อนไข', 'forever วนตลอด'],
    correctIndex: 3,
    points: 20,
    explanation: 'บล็อก forever สั่งให้ชุดคำสั่งวนซ้ำตลอดเวลาจนกว่าจะกดปุ่มหยุดสีแดง',
  },
  {
    id: 2,
    question: '⚡ คำถามความเร็ว: รหัสผ่านใดต่อไปนี้มีความปลอดภัยสูงสุดตามหลัก Cyber Hygiene?',
    category: 'Cyber Safety',
    options: ['P@ssw0rd#Nara26!', 'password20261234', 'kawin11112222333', '1234567890123456'],
    correctIndex: 0,
    points: 20,
    explanation: 'มีความยาวเกิน 12 ตัวอักษร ผสมตัวพิมพ์ใหญ่ พิมพ์เล็ก ตัวเลข และอักขระพิเศษ',
  },
  {
    id: 3,
    question: '⚡ คำถามความเร็ว: บอร์ด Micro:bit มีหลอดไฟ LED แสดงผลแบบเมทริกซ์ขนาดเท่าใด?',
    category: 'Hardware & IoT',
    options: ['3 x 3 หลอด (9 หลอด)', '4 x 4 หลอด (16 หลอด)', '5 x 5 หลอด (25 หลอด)', '8 x 8 หลอด (64 หลอด)'],
    correctIndex: 2,
    points: 20,
    explanation: 'หน้าจอ Micro:bit V2 ประกอบด้วยไฟ LED สีแดง 5 แถว 5 คอลัมน์ รวมเป็น 25 ดวง',
  },
  {
    id: 4,
    question: '⚡ คำถามความเร็ว: การแตกปัญหาใหญ่ให้เป็นส่วนย่อย เรียกว่าอะไรใน 4 เสาหลัก Computational Thinking?',
    category: 'Algorithm Logic',
    options: ['หารูปแบบ (Pattern)', 'แยกย่อย (Decomposition)', 'นามธรรม (Abstraction)', 'อัลกอริทึม (Algorithm)'],
    correctIndex: 1,
    points: 20,
    explanation: 'Decomposition คือการแยกย่อยปัญหาออกเป็นส่วนเล็กๆ เพื่อจัดการได้ง่ายขึ้น',
  },
  {
    id: 5,
    question: '⚡ คำถามความเร็ว: ข้อมูลส่วนบุคคลใดถือเป็นข้อมูลอ่อนไหว (Sensitive Data) ตาม PDPA?',
    category: 'PDPA Law',
    options: [
      'ชื่อเล่นและฉายาประจำกลุ่มเพื่อน',
      'สีที่ชอบและงานอดิเรกในวันหยุด',
      'ชื่อโรงเรียนและระดับชั้นที่เรียน',
      'ลายนิ้วมือ ศาสนา และประวัติสุขภาพ',
    ],
    correctIndex: 3,
    points: 25,
    explanation: 'ข้อมูลชีวภาพ (ลายนิ้วมือ, ม่านตา), สุขภาพ, ศาสนา ถือเป็นข้อมูลอ่อนไหว ห้ามเปิดเผยโดยไม่ได้รับความยินยอมเป็นลายลักษณ์อักษร',
  },
  {
    id: 6,
    question: '⚡ คำถามความเร็ว: สัญลักษณ์รูปสี่เหลี่ยมข้าวหลามตัด (Diamond) ในผังงาน Flowchart ใช้แทนขั้นตอนใด?',
    category: 'Algorithm Logic',
    options: [
      'การตัดสินใจเงื่อนไข (Decision)',
      'จุดเริ่มต้นและสิ้นสุด (Start)',
      'ขั้นตอนการคำนวณผล (Process)',
      'การแสดงผลทางหน้าจอ (Display)',
    ],
    correctIndex: 0,
    points: 20,
    explanation: 'สี่เหลี่ยมข้าวหลามตัด (Decision) ใช้ตรวจสอบเงื่อนไข จริง/เท็จ (True/False) โดยมีลูกศรแยกออกไป 2 ทางเสมอ',
  },
  {
    id: 7,
    question: '⚡ คำถามความเร็ว: เลขฐานสอง "00001010" แปลงเป็นเลขฐานสิบ (Decimal) ได้ค่าเท่ากับเท่าใด?',
    category: 'Binary & Data',
    options: ['ค่าเท่ากับ 8', 'ค่าเท่ากับ 12', 'ค่าเท่ากับ 10', 'ค่าเท่ากับ 16'],
    correctIndex: 2,
    points: 25,
    explanation: 'บิตที่มีค่าเป็น 1 อยู่หลัก 8 และหลัก 2 ดังนั้น 8 + 2 = 10!',
  },
  {
    id: 8,
    question: '⚡ คำถามความเร็ว: ในภาษา Python คำสั่ง print(3 * "Hi!") จะแสดงผลลัพธ์อย่างไรบนหน้าจอ?',
    category: 'Python Text Code',
    options: ['แสดงข้อความ 3Hi!', 'แสดงข้อความ Hi!Hi!Hi!', 'แจ้งเตือน Syntax Error', 'แสดงข้อความ 3 * Hi!'],
    correctIndex: 1,
    points: 25,
    explanation: 'ใน Python การนำตัวเลขมาคูณกับข้อความ (String) จะเป็นการทำซ้ำข้อความนั้นตามจำนวนครั้ง เช่น "Hi!Hi!Hi!"',
  },
  {
    id: 9,
    question: '⚡ คำถามความเร็ว: หากต้องการสั่งให้ Micro:bit สื่อสารไร้สายส่งคะแนนหากันในห้องเรียน ต้องใช้ฟังก์ชันใด?',
    category: 'Hardware & IoT',
    options: ['คลื่นวิทยุ (Radio)', 'สายเคเบิล (USB)', 'คลื่นเสียง (Sonar)', 'การ์ดแตะ (NFC Tag)'],
    correctIndex: 0,
    points: 20,
    explanation: 'Micro:bit มีเสาอากาศคลื่นวิทยุ (Radio) ในตัว ใช้คำสั่ง radio.set_group() ส่งข้อมูลระหว่างบอร์ดได้ไกล 10-20 เมตร',
  },
  {
    id: 10,
    question: '⚡ คำถามความเร็ว: เมื่อ AI ได้รับข้อมูลฝึกสอนเฉพาะรูปแอปเปิลสีแดง จนทายแอปเปิลสีเขียวผิดพลาด เรียกปัญหานี้ว่าอะไร?',
    category: 'AI Literacy',
    options: [
      'ข้อผิดพลาดไวยากรณ์ (Syntax Error)',
      'หน่วยความจำเต็ม (Pixel Overflow)',
      'อคติของชุดข้อมูล (Data Bias)',
      'ระบบคลาวด์รีบูต (Cloud Reboot)',
    ],
    correctIndex: 2,
    points: 25,
    explanation: 'Data Bias เกิดจากชุดข้อมูลฝึกสอน (Training Data) ขาดความหลากหลายหรือไม่สมดุล ทำให้ AI ตัดสินใจคลาดเคลื่อน',
  },
];

type TeamData = TeamScoreboardEntry;

const TEAM_COLOR_MAP: Record<string, TeamBattleColor> = {
  team_lion: 'red',
  team_rocket: 'blue',
  team_shield: 'green',
  team_robot: 'yellow',
};

const COLOR_TO_TEAM_ID: Record<TeamBattleColor, string> = {
  red: 'team_lion',
  blue: 'team_rocket',
  green: 'team_shield',
  yellow: 'team_robot',
};

export interface TeamBattleArenaProps {
  onAwardPoints: (points: number, reason: string, options?: any) => void;
  onBack?: () => void;
  initialRoomCode?: string;
  isTeacher?: boolean;
  studentName?: string;
}

export const TeamBattleArena: React.FC<TeamBattleArenaProps> = ({
  onAwardPoints,
  onBack,
  initialRoomCode = 'TEAM-401',
  isTeacher = false,
  studentName = 'ผู้เรียน Coder Kids',
}) => {
  const [teams, setTeams] = useState<TeamData[]>([
    {
      id: 'team_lion',
      name: 'ทีมราชสีห์คำนวณ',
      emoji: '🦁',
      color: 'text-amber-500',
      bgGradient: 'from-amber-500 to-orange-500',
      score: 120,
      streak: 3,
      correctCount: 5,
      lastScoreDelta: 0,
      lastUpdatedAtMs: 1000,
    },
    {
      id: 'team_rocket',
      name: 'ทีมนักบินอวกาศโค้ด',
      emoji: '🚀',
      color: 'text-indigo-500',
      bgGradient: 'from-indigo-500 to-purple-600',
      score: 140,
      streak: 4,
      correctCount: 6,
      lastScoreDelta: 0,
      lastUpdatedAtMs: 900,
    },
    {
      id: 'team_robot',
      name: 'ทีมหุ่นยนต์อัจฉริยะ',
      emoji: '🤖',
      color: 'text-sky-500',
      bgGradient: 'from-sky-500 to-blue-600',
      score: 110,
      streak: 2,
      correctCount: 4,
      lastScoreDelta: 0,
      lastUpdatedAtMs: 1100,
    },
    {
      id: 'team_shield',
      name: 'ทีมนักพิทักษ์ไซเบอร์',
      emoji: '🛡️',
      color: 'text-emerald-500',
      bgGradient: 'from-emerald-500 to-teal-600',
      score: 130,
      streak: 3,
      correctCount: 5,
      lastScoreDelta: 0,
      lastUpdatedAtMs: 950,
    },
  ]);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isBigScreen, setIsBigScreen] = useState(false);
  const [isScoreboardExpanded, setIsScoreboardExpanded] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(20);
  const [timerRunning, setTimerRunning] = useState(false);
  const [revealedAnswer, setRevealedAnswer] = useState(false);
  const [answeredQuestionIds, setAnsweredQuestionIds] = useState<number[]>([]);
  const [activeAnsweringTeam, setActiveAnsweringTeam] = useState<string | null>(null);

  // Room Join, Cloud Buzzer, QR & Leave Guard
  const [roomCodeInput, setRoomCodeInput] = useState<string>(() =>
    normalizeBattleRoomCode(initialRoomCode) || 'TEAM-401'
  );
  const [selectedJoinTeamId, setSelectedJoinTeamId] = useState<string>('team_lion');
  const [joinedRoomCode, setJoinedRoomCode] = useState<string>('');
  const [joinedTeamId, setJoinedTeamId] = useState<string | null>(null);
  const [hasLockedFirstQuestion, setHasLockedFirstQuestion] = useState<boolean>(false);
  const [isCloudSyncedRoom, setIsCloudSyncedRoom] = useState<boolean>(false);
  const [liveBuzzes, setLiveBuzzes] = useState<TeamBattleBuzzRecord[]>([]);
  const [cloudParticipants, setCloudParticipants] = useState<TeamBattleParticipantRecord[]>([]);
  const [showQrPanel, setShowQrPanel] = useState<boolean>(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState<boolean>(false);
  const [buzzSending, setBuzzSending] = useState<boolean>(false);
  const [joinNotice, setJoinNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Timer
  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          soundEffects.playError();
          setTimerRunning(false);
          return 0;
        }
        soundEffects.playTick();
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning, timerSeconds]);

  // Real-time Firestore listener when joined or hosting a Cloud Team Battle room
  useEffect(() => {
    const activeCode = joinedRoomCode || (isTeacher && isCloudSyncedRoom ? roomCodeInput : '');
    if (!activeCode || !isCloudSyncedRoom || !isCloudFirestoreReadyForUser()) return;

    const unsubRoom = subscribeTeamBattleRoomInFirestore(activeCode, (room) => {
      if (!room) return;
      if (!isTeacher) {
        if (room.currentQuestionIndex >= 0 && room.currentQuestionIndex < BATTLE_QUESTIONS.length) {
          setCurrentQuestionIndex(room.currentQuestionIndex);
        }
        setRevealedAnswer(room.currentPhase === 'revealed');
      }
      setTeams((prev) =>
        prev.map((t) => {
          const c = TEAM_COLOR_MAP[t.id];
          const nextScore = room.teamScores[c];
          return typeof nextScore === 'number' ? { ...t, score: nextScore } : t;
        })
      );
      if (room.activeBuzzTeamId) {
        setActiveAnsweringTeam(COLOR_TO_TEAM_ID[room.activeBuzzTeamId]);
      } else {
        setActiveAnsweringTeam(null);
      }
    });

    const unsubBuzzes = subscribeTeamBattleBuzzesInFirestore(activeCode, (buzzes) => {
      setLiveBuzzes(buzzes);
      if (buzzes.length > 0 && !activeAnsweringTeam) {
        const firstForQ = buzzes.find((b) => b.questionIndex === currentQuestionIndex) || buzzes[0];
        if (firstForQ) {
          setActiveAnsweringTeam(COLOR_TO_TEAM_ID[firstForQ.teamId]);
        }
      }
    });

    const unsubParticipants = subscribeTeamBattleParticipantsInFirestore(activeCode, (list) => {
      setCloudParticipants(list);
    });

    return () => {
      unsubRoom();
      unsubBuzzes();
      unsubParticipants();
    };
  }, [joinedRoomCode, roomCodeInput, isCloudSyncedRoom, isTeacher, currentQuestionIndex]);

  const currentQ = BATTLE_QUESTIONS[currentQuestionIndex];

  const syncHostRoomState = async (override?: {
    questionIndex?: number;
    phase?: 'answering' | 'buzzer' | 'locked' | 'revealed';
    teamList?: TeamData[];
    buzzTeam?: string | null;
    buzzStudent?: string;
  }) => {
    if (!isTeacher || !isCloudSyncedRoom || !isCloudFirestoreReadyForUser()) return;
    const list = override?.teamList || teams;
    const code = normalizeBattleRoomCode(joinedRoomCode || roomCodeInput) || 'TEAM-401';
    const findScore = (id: string) => list.find((t) => t.id === id)?.score || 0;
    const buzzColor: TeamBattleColor | '' =
      override?.buzzTeam && TEAM_COLOR_MAP[override.buzzTeam]
        ? TEAM_COLOR_MAP[override.buzzTeam]
        : '';

    await createOrUpdateTeamBattleRoomInFirestore({
      roomCode: code,
      hostName: studentName || 'คุณครู Coder Kids',
      title: `Team Battle Arena (${code})`,
      stage: 'question',
      currentQuestionIndex: override?.questionIndex ?? currentQuestionIndex,
      currentPhase: override?.phase ?? 'answering',
      teamScores: {
        red: findScore('team_lion'),
        blue: findScore('team_rocket'),
        green: findScore('team_shield'),
        yellow: findScore('team_robot'),
      },
      activeBuzzTeamId: buzzColor,
      activeBuzzStudentName: override?.buzzStudent || '',
      status: 'active',
    }).catch(() => {});
  };

  const handleHostCloudRoom = async () => {
    if (!isTeacher) return;
    const code = normalizeBattleRoomCode(roomCodeInput) || `TEAM-${Math.floor(100 + Math.random() * 899)}`;
    setRoomCodeInput(code);
    setJoinedRoomCode(code);
    setShowQrPanel(true);
    const resetTeams = teams.map((t) => ({ ...t, score: 0, streak: 0, correctCount: 0, lastScoreDelta: 0 }));
    setTeams(resetTeams);

    if (!isCloudFirestoreReadyForUser()) {
      setIsCloudSyncedRoom(false);
      setJoinNotice({
        type: 'success',
        text: `เปิดห้องทีมโหมดหน้าชั้นเรียน ${code} แล้ว (เข้าสู่ระบบยืนยันอีเมลเพื่อเชื่อม Student Buzzer ข้ามเครื่อง)`,
      });
      return;
    }

    await clearTeamBattleBuzzesInFirestore(code);
    const ok = await createOrUpdateTeamBattleRoomInFirestore({
      roomCode: code,
      hostName: studentName || 'คุณครู Coder Kids',
      title: `Team Battle Arena (${code})`,
      stage: 'question',
      currentQuestionIndex: 0,
      currentPhase: 'answering',
      teamScores: { red: 0, blue: 0, green: 0, yellow: 0 },
      activeBuzzTeamId: '',
      activeBuzzStudentName: '',
      status: 'active',
    });
    setIsCloudSyncedRoom(ok);
    soundEffects.playSuccess();
    setJoinNotice({
      type: 'success',
      text: `เปิดห้อง Cloud Team Battle ${code} สำเร็จ! นักเรียนสแกน QR เพื่อกดกริ่งตอบจากมือถือ/เครื่องตัวเองได้เลย`,
    });
  };

  const handleStartTimer = () => {
    soundEffects.playClick();
    setTimerRunning(true);
  };

  const handlePauseTimer = () => {
    soundEffects.playClick();
    setTimerRunning(false);
  };

  const handleResetTimer = () => {
    soundEffects.playClick();
    setTimerSeconds(20);
    setTimerRunning(false);
    setRevealedAnswer(false);
    setActiveAnsweringTeam(null);
    if (isTeacher && isCloudSyncedRoom) {
      const code = normalizeBattleRoomCode(joinedRoomCode || roomCodeInput);
      if (code) void clearTeamBattleBuzzesInFirestore(code);
      void syncHostRoomState({ phase: 'answering', buzzTeam: null, buzzStudent: '' });
    }
  };

  const handleTeamBuzzer = async (teamId: string) => {
    soundEffects.playCheer();
    setActiveAnsweringTeam(teamId);
    setTimerRunning(false);

    if (isCloudSyncedRoom && joinedRoomCode && isCloudFirestoreReadyForUser()) {
      setBuzzSending(true);
      try {
        const teamColor = TEAM_COLOR_MAP[teamId] || 'red';
        await sendTeamBattleBuzzInFirestore({
          roomCode: joinedRoomCode,
          displayName: studentName || 'ผู้เรียน',
          teamId: teamColor,
          questionIndex: currentQuestionIndex,
        });
        setHasLockedFirstQuestion(true);
        markBattleRoomFirstQuestionAnsweredInStorage('team', joinedRoomCode);
      } finally {
        setBuzzSending(false);
      }
    }
  };

  const handleJoinBattleRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = normalizeBattleRoomCode(roomCodeInput);
    if (cleanCode.length < 4) {
      soundEffects.playError();
      setJoinNotice({
        type: 'error',
        text: 'กรุณากรอกรหัสห้องประลองอย่างน้อย 4 ตัวอักษร',
      });
      return;
    }

    const rejoinCheck = canRejoinBattleRoomInStorage('team', cleanCode);
    if (!rejoinCheck.allowed) {
      soundEffects.playError();
      setJoinNotice({
        type: 'error',
        text: getDuplicateJoinAlertMessage(cleanCode, true, { afterFirstQuestion: true }),
      });
      return;
    }

    const chosenTeam = teams.find((t) => t.id === selectedJoinTeamId) || teams[0];
    markBattleRoomJoinedInStorage('team', cleanCode, chosenTeam.name);
    setJoinedRoomCode(cleanCode);
    setJoinedTeamId(chosenTeam.id);

    if (isCloudFirestoreReadyForUser()) {
      const cloudRoom = await getTeamBattleRoomFromFirestore(cleanCode).catch(() => null);
      if (cloudRoom) {
        await joinTeamBattleParticipantInFirestore({
          roomCode: cleanCode,
          displayName: studentName || chosenTeam.name,
          teamId: TEAM_COLOR_MAP[chosenTeam.id] || 'red',
        }).catch(() => {});
        setIsCloudSyncedRoom(true);
        soundEffects.playSuccess();
        setJoinNotice({
          type: 'success',
          text: `เชื่อมต่อห้องสด "${cloudRoom.title}" ในสังกัด ${chosenTeam.name} แล้ว! กดปุ่มกริ่งสีประจำทีมได้ทันที`,
        });
        return;
      }
    }

    setIsCloudSyncedRoom(false);
    soundEffects.playSuccess();
    setJoinNotice({
      type: 'success',
      text: `เข้าร่วมห้องประลองรหัส ${cleanCode} กับ ${chosenTeam.name} เรียบร้อยแล้ว`,
    });
  };

  const handleRequestCancelJoin = () => {
    setShowLeaveConfirm(true);
  };

  const handleConfirmLeaveRoom = async () => {
    const cleanInputCode = normalizeBattleRoomCode(roomCodeInput);
    const targetCode = joinedRoomCode || cleanInputCode;
    if (!hasLockedFirstQuestion) {
      if (targetCode) clearBattleRoomJoinInStorage('team', targetCode);
      if (cleanInputCode && cleanInputCode !== targetCode) {
        clearBattleRoomJoinInStorage('team', cleanInputCode);
      }
      if (targetCode && isCloudSyncedRoom && isCloudFirestoreReadyForUser()) {
        await removeUnstartedTeamParticipantFromFirestore(targetCode);
      }
      setJoinNotice({
        type: 'success',
        text: `ออกจากห้อง ${targetCode} เรียบร้อยแล้ว (ยังไม่ได้เริ่มกดกริ่งข้อแรก สามารถกลับเข้าห้องใหม่ได้)`,
      });
    } else {
      if (targetCode) markBattleRoomFirstQuestionAnsweredInStorage('team', targetCode);
      setJoinNotice({
        type: 'error',
        text: `คุณออกจากห้อง ${targetCode} หลังจากร่วมตอบคำถามแล้ว จึงไม่สามารถกลับเข้าห้องเดิมซ้ำได้`,
      });
    }
    setJoinedRoomCode('');
    setJoinedTeamId(null);
    setShowLeaveConfirm(false);
    soundEffects.playClick();
  };

  const handleAwardTeam = (teamId: string, isCorrect: boolean) => {
    const now = Date.now();
    if (isCorrect) {
      if (revealedAnswer || answeredQuestionIds.includes(currentQ.id)) {
        return;
      }
      soundEffects.playSuccess();
      confetti({
        particleCount: 50,
        spread: 60,
      });
      const updatedTeams = teams.map((t) =>
        t.id === teamId
          ? {
              ...t,
              score: t.score + currentQ.points,
              streak: t.streak + 1,
              correctCount: (t.correctCount ?? 0) + 1,
              lastScoreDelta: currentQ.points,
              lastUpdatedAtMs: now,
            }
          : { ...t, lastScoreDelta: 0 }
      );
      setTeams(updatedTeams);
      setRevealedAnswer(true);
      setHasLockedFirstQuestion(true);
      if (joinedRoomCode) markBattleRoomFirstQuestionAnsweredInStorage('team', joinedRoomCode);
      setAnsweredQuestionIds((prev) => (prev.includes(currentQ.id) ? prev : [...prev, currentQ.id]));
      const roomScope = joinedRoomCode || (isTeacher ? 'teacher_host' : 'practice');
      onAwardPoints(10, `ทีมตอบคำถามประลองความเร็วถูกต้อง (+10 Battle XP)`, {
        mode: 'team',
        roomCode: joinedRoomCode || undefined,
        uniqueKey: `team_battle_${roomScope}_q_${currentQ.id}`,
      });
      void syncHostRoomState({ phase: 'revealed', teamList: updatedTeams, buzzTeam: teamId });
    } else {
      soundEffects.playError();
      const updatedTeams = teams.map((t) =>
        t.id === teamId ? { ...t, streak: 0, lastScoreDelta: 0, lastUpdatedAtMs: now } : t
      );
      setTeams(updatedTeams);
      setActiveAnsweringTeam(null);
      void syncHostRoomState({ phase: 'answering', teamList: updatedTeams, buzzTeam: null });
    }
  };

  const handleNextQuestion = () => {
    soundEffects.playClick();
    if (currentQuestionIndex < BATTLE_QUESTIONS.length - 1) {
      const nextIdx = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIdx);
      setTimerSeconds(20);
      setTimerRunning(false);
      setRevealedAnswer(false);
      setActiveAnsweringTeam(null);
      const code = normalizeBattleRoomCode(joinedRoomCode || roomCodeInput);
      if (isTeacher && isCloudSyncedRoom && code) {
        void clearTeamBattleBuzzesInFirestore(code);
        void syncHostRoomState({ questionIndex: nextIdx, phase: 'answering', buzzTeam: null, buzzStudent: '' });
      }
    } else {
      soundEffects.playFanfare();
      confetti({
        particleCount: 120,
        spread: 90,
      });
    }
  };

  const sortedTeams = [...teams].sort((a, b) => b.score - a.score);
  const myTeamObj = teams.find((t) => t.id === (joinedTeamId || selectedJoinTeamId)) || teams[0];
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?joinTeam=${encodeURIComponent(joinedRoomCode || roomCodeInput || 'TEAM-401')}`
      : roomCodeInput;

  return (
    <div className={`space-y-6 animate-in fade-in duration-200 ${
      isBigScreen ? 'fixed inset-0 z-50 bg-slate-950 p-6 overflow-y-auto text-white' : ''
    }`}>
      {/* Control Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-500 to-indigo-600 text-white flex items-center justify-center text-xl shadow-md">
            ⚔️
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                สนามประลองปัญญาเป็นทีม (Team Battle Arena)
              </h2>
              <span className="text-[10px] bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold px-2 py-0.5 rounded-full">
                Battle XP Pool
              </span>
              {isCloudSyncedRoom && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                  <Cloud className="w-3 h-3" /> Cloud Buzzer Live ({cloudParticipants.length} คน)
                </span>
              )}
              {joinedRoomCode && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-200 px-2.5 py-0.5 rounded-full border border-amber-300 dark:border-amber-700">
                  <KeyRound className="w-3 h-3" />
                  <span>ห้อง: {joinedRoomCode}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              รวมกลุ่มแข่งความเร็ว + ระบบกดกริ่งเรียลไทม์หลายเครื่อง (รางวัลเข้าคลังแต้มสมรภูมิแยกจาก XP หลัก)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onBack && (
            <button
              onClick={() => {
                soundEffects.playClick();
                if (joinedRoomCode && !isTeacher) {
                  setShowLeaveConfirm(true);
                } else {
                  onBack();
                }
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200"
            >
              <span>← กลับหน้าหลัก</span>
            </button>
          )}

          {isTeacher && (
            <button
              type="button"
              onClick={() => void handleHostCloudRoom()}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>เปิดห้อง Team Cloud สด</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowQrPanel((p) => !p)}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 hover:bg-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>QR ห้อง</span>
          </button>

          <button
            onClick={() => {
              soundEffects.playClick();
              setIsBigScreen(!isBigScreen);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ${
              isBigScreen
                ? 'bg-amber-500 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200'
            }`}
          >
            <Tv className="w-3.5 h-3.5" />
            <span>{isBigScreen ? 'ย่อหน้าต่าง' : 'ฉายจอใหญ่'}</span>
          </button>
        </div>
      </div>

      {/* Room QR Panel */}
      {showQrPanel && (
        <div className="p-4 rounded-3xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 flex flex-col sm:flex-row items-center gap-4">
          <QrCodeDisplay value={shareUrl} size={132} />
          <div className="space-y-1 text-center sm:text-left">
            <div className="text-sm font-black text-indigo-950 dark:text-white">
              QR Code สำหรับเข้าร่วมทีมและกดกริ่งจากมือถือ
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              รหัสห้อง: <span className="font-mono font-bold text-indigo-700 dark:text-amber-300">{joinedRoomCode || roomCodeInput}</span> — นักเรียนสแกนเพื่อเลือกทีมและกดกริ่งตอบแข่งกับเพื่อนทั้งห้อง
            </p>
          </div>
        </div>
      )}

      {/* Room Join Panel & Student Mobile Buzzer */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <form
          onSubmit={(e) => void handleJoinBattleRoom(e)}
          className="flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <KeyRound className="w-4 h-4 text-amber-500" />
              <span>รหัสห้องประลอง:</span>
            </div>
            <input
              type="text"
              maxLength={12}
              value={roomCodeInput}
              onChange={(e) => {
                setRoomCodeInput(normalizeBattleRoomCode(e.target.value));
                if (joinNotice?.type === 'error') setJoinNotice(null);
              }}
              placeholder="เช่น TEAM-401"
              className="w-36 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-sm font-black tracking-wider text-indigo-700 dark:text-amber-300 outline-none focus:border-indigo-500"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {teams.map((team) => {
                const isSelected = selectedJoinTeamId === team.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => setSelectedJoinTeamId(team.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>{team.emoji}</span>
                    <span className="hidden sm:inline">{team.name.replace('ทีม', '')}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {joinedTeamId && joinedRoomCode && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-xl">
                ทีมของคุณ: {myTeamObj.emoji} {myTeamObj.name}
              </span>
            )}
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-black shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>เข้าร่วมห้องประลอง</span>
            </button>
            {joinedRoomCode && (
              <button
                type="button"
                onClick={handleRequestCancelJoin}
                className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-700 dark:text-rose-200 border border-rose-300 dark:border-rose-700 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>ออกจากห้อง</span>
              </button>
            )}
          </div>
        </form>

        {/* Student Giant Buzzer Bar (visible once joined) */}
        {joinedRoomCode && (
          <div className="p-4 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <BellRing className="w-4 h-4" />
                <span>ปุ่มกริ่งตอบสดประจำทีม ({myTeamObj.emoji} {myTeamObj.name})</span>
              </div>
              <p className="text-xs text-slate-300">
                {liveBuzzes.length > 0
                  ? `ผู้กดกริ่งคนแรกตอนนี้: ${liveBuzzes[0].displayName} (ทีม ${liveBuzzes[0].teamId})`
                  : 'เมื่ออ่านโจทย์จบแล้ว กดปุ่มกริ่งเพื่อแย่งสิทธิ์ตอบให้ทีมของคุณทันที!'}
              </p>
            </div>
            <button
              type="button"
              disabled={buzzSending || Boolean(activeAnsweringTeam)}
              onClick={() => void handleTeamBuzzer(myTeamObj.id)}
              className={`px-7 py-3.5 rounded-2xl font-black text-sm shadow-lg transition-all active:scale-95 cursor-pointer flex items-center gap-2 shrink-0 ${
                activeAnsweringTeam
                  ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-white'
              }`}
            >
              <BellRing className="w-5 h-5" />
              <span>{activeAnsweringTeam ? 'มีทีมกดกริ่งแล้ว!' : 'กดกริ่งแย่งตอบเดี๋ยวนี้!'}</span>
            </button>
          </div>
        )}

        {joinNotice && (
          <div
            role="alert"
            className={`px-4 py-2.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in ${
              joinNotice.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-200'
                : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {joinNotice.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
              )}
              <span>{joinNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setJoinNotice(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="ปิดการแจ้งเตือน"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Team Leaderboard Podiums (4 Teams) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {teams.map((t) => {
          const isLeader = sortedTeams[0].id === t.id;
          const isBuzzered = activeAnsweringTeam === t.id;
          return (
            <div
              key={t.id}
              className={`p-4 rounded-3xl border transition-all relative overflow-hidden ${
                isBuzzered
                  ? 'bg-amber-50 dark:bg-amber-950/70 border-amber-400 ring-2 ring-amber-400 animate-pulse'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xl">{t.emoji}</span>
                {isLeader && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 flex items-center gap-1">
                    <Crown className="w-3 h-3 text-amber-500" />
                    <span>นำอยู่</span>
                  </span>
                )}
              </div>

              <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                {t.name}
              </div>
              <div className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono mt-1">
                {t.score} <span className="text-xs text-slate-400 font-normal">แต้ม</span>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="flex items-center gap-1 text-rose-500 font-semibold">
                  <Flame className="w-3 h-3" />
                  <span>Streak {t.streak}</span>
                </span>
                <button
                  onClick={() => void handleTeamBuzzer(t.id)}
                  className="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold cursor-pointer transition-colors"
                >
                  กดกริ่งแย่งตอบ!
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Arena Split */}
      <div
        className={`grid gap-6 items-start ${
          isScoreboardExpanded ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-12'
        }`}
      >
        {isScoreboardExpanded && (
          <TeamBattleLiveScoreboard
            teams={teams}
            roomCode={joinedRoomCode}
            joinedTeamId={joinedTeamId}
            activeAnsweringTeamId={activeAnsweringTeam}
            currentRoundNumber={currentQuestionIndex + 1}
            totalRounds={BATTLE_QUESTIONS.length}
            isBigScreen={isBigScreen}
            expanded
            onToggleExpand={() => setIsScoreboardExpanded(false)}
          />
        )}

        <div
          className={`${
            isScoreboardExpanded ? '' : 'xl:col-span-7'
          } p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-6`}
        >
          {/* Stage Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">
                ข้อที่ {currentQuestionIndex + 1} / {BATTLE_QUESTIONS.length}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                {currentQ.category}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className={`px-4 py-1.5 rounded-2xl font-mono text-base font-black border flex items-center gap-2 ${
                timerSeconds <= 5
                  ? 'bg-rose-500 text-white border-rose-600 animate-bounce'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white border-slate-200 dark:border-slate-700'
              }`}>
                <span>⏱️</span>
                <span>{timerSeconds}s</span>
              </div>

              {timerRunning ? (
                <button
                  onClick={handlePauseTimer}
                  className="p-2 rounded-xl bg-amber-500 text-white hover:bg-amber-600 cursor-pointer shadow-xs"
                  title="หยุดเวลาชั่วคราว"
                >
                  <Pause className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleStartTimer}
                  className="p-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer shadow-xs"
                  title="เริ่มจับเวลา"
                >
                  <Play className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={handleResetTimer}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
                title="รีเซ็ตเวลา"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className={`font-black text-slate-900 dark:text-white leading-relaxed ${
                isBigScreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl'
              }`}>
                {currentQ.question}
              </h3>
              <button
                onClick={() => soundEffects.speakThai(currentQ.question)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 shrink-0 cursor-pointer"
                title="อ่านโจทย์ภาษาไทย"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {currentQ.options.map((opt, idx) => {
                const isCorrect = idx === currentQ.correctIndex;
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl border transition-all flex items-center gap-3 ${
                      revealedAnswer && isCorrect
                        ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-500 ring-2 ring-emerald-500 font-bold text-emerald-900 dark:text-emerald-200'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                      revealedAnswer && isCorrect
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600'
                    }`}>
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold">{opt}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {activeAnsweringTeam && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 animate-in fade-in">
              <div className="flex items-center gap-2">
                <span className="text-2xl">
                  {teams.find((t) => t.id === activeAnsweringTeam)?.emoji}
                </span>
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  {teams.find((t) => t.id === activeAnsweringTeam)?.name} กำลังตอบ!
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleAwardTeam(activeAnsweringTeam, true)}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer shadow-xs active:scale-95"
                >
                  ✓ ตอบถูก (+{currentQ.points} แต้ม)
                </button>
                <button
                  onClick={() => handleAwardTeam(activeAnsweringTeam, false)}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer shadow-xs active:scale-95"
                >
                  ✗ ตอบผิด (ตัดสิทธิ์)
                </button>
              </div>
            </div>
          )}

          {revealedAnswer && (
            <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-900 dark:text-indigo-200 space-y-1 animate-in fade-in">
              <div className="font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>เฉลยคำตอบ: {currentQ.options[currentQ.correctIndex]}</span>
              </div>
              <p className="text-slate-600 dark:text-slate-400">{currentQ.explanation}</p>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={() => setRevealedAnswer(!revealedAnswer)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              {revealedAnswer ? 'ซ่อนเฉลย' : 'แสดงเฉลย'}
            </button>

            <button
              onClick={handleNextQuestion}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-bold shadow-md active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>โจทย์ข้อต่อไป</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {!isScoreboardExpanded && (
          <div className="xl:col-span-5">
            <TeamBattleLiveScoreboard
              teams={teams}
              roomCode={joinedRoomCode}
              joinedTeamId={joinedTeamId}
              activeAnsweringTeamId={activeAnsweringTeam}
              currentRoundNumber={currentQuestionIndex + 1}
              totalRounds={BATTLE_QUESTIONS.length}
              isBigScreen={isBigScreen}
              expanded={false}
              onToggleExpand={() => setIsScoreboardExpanded(true)}
            />
          </div>
        )}
      </div>

      {/* Leave Room Warning Confirmation Modal */}
      {showLeaveConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">ยืนยันการออกจากห้องประลองทีม?</h3>
                <p className="text-xs text-slate-500">รหัสห้อง {joinedRoomCode || roomCodeInput}</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {!hasLockedFirstQuestion
                ? 'คุณยังไม่ได้กดกริ่งตอบคำถามในรอบนี้ หากออกจากห้องตอนนี้ สามารถกลับมาเข้าร่วมห้องใหม่อีกครั้งได้ครับ'
                : 'คำเตือน: คุณได้ร่วมแข่งขันและตอบคำถามข้อแรกแล้ว หากออกจากห้องตอนนี้ จะไม่สามารถกลับเข้าห้องรหัสเดิมซ้ำได้'}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                อยู่แข่งต่อ
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmLeaveRoom()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                ยืนยันออกจากห้อง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
