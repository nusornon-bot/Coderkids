import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Trophy,
  Users,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Clock,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Flame,
  QrCode,
  ArrowRight,
  AlertTriangle,
  Cloud,
  CloudOff,
  RefreshCw,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundEffects } from '../utils/soundEffects.ts';
import { getThailandDateKey } from '../utils/antiCheatGuard.ts';
import { QrCodeDisplay } from './QrCodeDisplay.tsx';
import {
  canRejoinBattleRoomInStorage,
  clearBattleRoomJoinInStorage,
  getDuplicateJoinAlertMessage,
  markBattleRoomFirstQuestionAnsweredInStorage,
  markBattleRoomJoinedInStorage,
  normalizeBattleRoomCode,
} from '../utils/battleJoinGuard.ts';
import {
  isCloudFirestoreReadyForUser,
  createOrUpdateLiveRoomInFirestore,
  getLiveRoomFromFirestore,
  hasParticipantJoinedLiveRoomInFirestore,
  joinOrUpdateLiveParticipantInFirestore,
  removeUnstartedLiveParticipantFromFirestore,
  subscribeLiveParticipantsInFirestore,
  subscribeLiveRoomInFirestore,
} from '../services/firestoreService.ts';

interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  timeLimit: number;
  category: 'scratch' | 'microbit' | 'algorithm' | 'safety' | 'ai';
}

const BATTLE_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    question: 'ในโปรแกรม Scratch หากต้องการให้ตัวละครเดินหน้าตลอดเวลา ต้องใช้บล็อกคำสั่งใด?',
    options: ['forever + move 10 steps', 'repeat 10 + turn 15 deg', 'if on edge, bounce back', 'when green flag clicked'],
    correctIndex: 0,
    explanation: 'บล็อก "forever" (วนซ้ำตลอดไป) เมื่อใส่ "move 10 steps" ด้านใน จะทำให้ตัวละครเดินหน้าอย่างต่อเนื่องไม่หยุด',
    timeLimit: 15,
    category: 'scratch',
  },
  {
    id: 'q2',
    question: 'บอร์ด Micro:bit V2 มีหน้าจอหลอดไฟ LED สำหรับแสดงผลทั้งหมดกี่ดวง?',
    options: ['16 ดวง (4x4)', '64 ดวง (8x8)', '9 ดวง (3x3)', '25 ดวง (5x5)'],
    correctIndex: 3,
    explanation: 'Micro:bit หน้าจอเป็น LED Dot Matrix ขนาด 5 แถว 5 คอลัมน์ รวมเป็น 25 ดวง สีแดง',
    timeLimit: 15,
    category: 'microbit',
  },
  {
    id: 'q3',
    question: 'ข้อใดเป็นตัวอย่างของการ "แยกส่วนประกอบ (Decomposition)" ในแนวคิดเชิงคำนวณ?',
    options: [
      'สังเกตหาจุดร่วมที่คล้ายกันระหว่างแมวและเสือ',
      'คัดแยกรายละเอียดที่ไม่จำเป็นต่อการแก้ปัญหาออก',
      'แตกขั้นตอนทำต้มยำเป็น เตรียม หั่น ปรุง และต้ม',
      'เขียนลำดับขั้นตอนการทำงานเรียงจากข้อ 1 ถึง 3',
    ],
    correctIndex: 2,
    explanation: 'Decomposition คือการแบ่งปัญหาใหญ่หรือระบบที่ซับซ้อนออกเป็นส่วนย่อยๆ เพื่อให้จัดการและแก้ไขได้ง่ายขึ้น',
    timeLimit: 20,
    category: 'algorithm',
  },
  {
    id: 'q4',
    question: 'ข้อมูลประเภทใดจัดเป็น "ข้อมูลส่วนบุคคลที่มีความอ่อนไหว (Sensitive Data)" ตามกฎหมาย PDPA?',
    options: [
      'ชื่อ-นามสกุลและชื่อเล่นทั่วไป',
      'ประวัติสุขภาพและลายนิ้วมือจริง',
      'เบอร์โทรศัพท์และอีเมลติดต่อกลับ',
      'ชื่อบัญชีโซเชียลและภาพโปรไฟล์',
    ],
    correctIndex: 1,
    explanation: 'ข้อมูลสุขภาพ ประวัติอาชญากรรม และข้อมูลชีวภาพ (ลายนิ้วมือ/ใบหน้า) เป็นข้อมูลส่วนบุคคลที่มีความอ่อนไหวสูงเป็นพิเศษ',
    timeLimit: 15,
    category: 'safety',
  },
  {
    id: 'q5',
    question: 'คำสั่ง basic.pause(500) ใน Micro:bit มีความหมายว่าอย่างไร?',
    options: [
      'หยุดรอ 0.5 วินาที (500 มิลลิวินาที)',
      'หยุดรอ 5.0 วินาที (5,000 มิลลิวินาที)',
      'ปิดหน้าจอ LED นาน 500 วินาทีเต็ม',
      'เล่นเสียงโน้ตความถี่ระดับ 500 Hz',
    ],
    correctIndex: 0,
    explanation: 'หน่วยเวลาในบอร์ด Micro:bit คือมิลลิวินาที (ms) โดย 1,000 ms = 1 วินาที ดังนั้น 500 ms = 0.5 วินาที',
    timeLimit: 15,
    category: 'microbit',
  },
  {
    id: 'q6',
    question: 'การตรวจจับเงื่อนไข "ถ้า...มิฉะนั้น..." (If ... Else) ตรงกับโครงสร้างการควบคุมแบบใด?',
    options: [
      'การทำงานตามลำดับขั้น (Sequence)',
      'การทำซ้ำตามจำนวนรอบ (Iteration)',
      'การเลือกทำตามเงื่อนไข (Selection)',
      'การสร้างชุดคำสั่งย่อย (Function)',
    ],
    correctIndex: 2,
    explanation: 'Selection หรือ Condition คือการตัดสินใจเลือกทำคำสั่งตามค่าความจริงของเงื่อนไข (True/False)',
    timeLimit: 15,
    category: 'algorithm',
  },
  {
    id: 'q7',
    question: 'ใน Scratch หากต้องการส่งสัญญาณให้ตัวละครอื่นเริ่มทำงานพร้อมกัน ควรใช้คำสั่งกลุ่มใด?',
    options: ['broadcast [message]', 'change x by 10', 'next costume', 'set pen color'],
    correctIndex: 0,
    explanation: 'คำสั่ง broadcast ช่วยส่งข้อความระหว่างตัวละคร (Sprite) เพื่อประสานงานฉากและเหตุการณ์ได้แม่นยำ',
    timeLimit: 15,
    category: 'scratch',
  },
  {
    id: 'q8',
    question: 'หาก AI จำแนกภาพได้แม่นยำเฉพาะฉากหลังสีขาว แต่ทายผิดเมื่อฉากหลังเปลี่ยนไป แสดงว่าโมเดลมีปัญหาใด?',
    options: ['Overfitting / Data Bias', 'Syntax Error', 'Bandwidth Low', 'Hardware Fault'],
    correctIndex: 0,
    explanation: 'โมเดลจำผิดจากข้อมูลฝึกที่ไม่หลากหลาย เรียกว่า Data Bias หรือ Overfitting ควรเก็บภาพตัวอย่างหลายมุมและหลายพื้นหลัง',
    timeLimit: 18,
    category: 'ai',
  },
  {
    id: 'q9',
    question: 'รหัสเลขฐานสอง "01001" แปลงเป็นเลขฐานสิบได้ค่าเท่าใด?',
    options: ['5', '7', '9', '11'],
    correctIndex: 2,
    explanation: '01001 มีเลข 1 ในตำแหน่งค่า 8 และค่า 1 รวมกันเป็น 8 + 1 = 9',
    timeLimit: 18,
    category: 'algorithm',
  },
  {
    id: 'q10',
    question: 'เว็บไซต์ธนาคารจริงของประเทศไทยควรใช้โดเมนแบบใดเพื่อความปลอดภัย?',
    options: [
      'http://promo-bank-free.xyz',
      'https:// ลงท้ายด้วยชื่อธนาคารทางการ เช่น .co.th',
      'ลิงก์ย่อสั้นๆ ที่ส่งต่อในแชทไม่รู้จัก',
      'เว็บที่ขอรหัส OTP และรหัสผ่านเต็มหน้าจอทันที',
    ],
    correctIndex: 1,
    explanation: 'ต้องสังเกตโปรโตคอล HTTPS และชื่อโดเมนทางการของหน่วยงานเสมอ ไม่กรอกรหัสผ่านจากลิงก์แปลกปลอม',
    timeLimit: 15,
    category: 'safety',
  },
];

interface Player {
  id: string;
  name: string;
  avatar: string;
  score: number;
  streak: number;
  lastAnswerIndex: number | null;
  lastAnswerTime: number;
  isMe?: boolean;
}

const INITIAL_BOT_PLAYERS: Player[] = [
  { id: 'p1', name: 'น้องต้นกล้า ป.5/1', avatar: '🤖', score: 0, streak: 0, lastAnswerIndex: null, lastAnswerTime: 0 },
  { id: 'p2', name: 'น้องฟ้าใส ป.5/2', avatar: '🐱', score: 0, streak: 0, lastAnswerIndex: null, lastAnswerTime: 0 },
  { id: 'p3', name: 'ด.ช. ภูมิภัทร ป.6/1', avatar: '🚀', score: 0, streak: 0, lastAnswerIndex: null, lastAnswerTime: 0 },
  { id: 'p4', name: 'ด.ญ. มะนาว ป.4/3', avatar: '🦄', score: 0, streak: 0, lastAnswerIndex: null, lastAnswerTime: 0 },
];

const ANSWER_COLORS = [
  { bg: 'bg-red-500 hover:bg-red-600', border: 'border-red-600', shape: '▲', label: 'สีแดง' },
  { bg: 'bg-blue-500 hover:bg-blue-600', border: 'border-blue-600', shape: '◆', label: 'สีน้ำเงิน' },
  { bg: 'bg-amber-500 hover:bg-amber-600', border: 'border-amber-600', shape: '●', label: 'สีเหลือง' },
  { bg: 'bg-emerald-500 hover:bg-emerald-600', border: 'border-emerald-600', shape: '■', label: 'สีเขียว' },
];

interface LiveQuizBattleModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentStudentName: string;
  onRewardPoints?: (pts: number, reason: string, options?: any) => void;
  isTeacher?: boolean;
  initialRoomPin?: string;
}

export const LiveQuizBattleModal: React.FC<LiveQuizBattleModalProps> = ({
  isOpen,
  onClose,
  currentStudentName,
  onRewardPoints,
  isTeacher = false,
  initialRoomPin,
}) => {
  const [role, setRole] = useState<'player' | 'host'>(isTeacher ? 'host' : 'player');
  const [roomPin, setRoomPin] = useState<string>(() =>
    normalizeBattleRoomCode(initialRoomPin || '839201') || '839201'
  );
  const [gameStage, setGameStage] = useState<'lobby' | 'question' | 'reveal' | 'podium'>('lobby');
  const [currentQIndex, setCurrentQIndex] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(15);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [myScore, setMyScore] = useState<number>(0);
  const [myStreak, setMyStreak] = useState<number>(0);
  const [hasAnsweredQ1, setHasAnsweredQ1] = useState<boolean>(false);
  const [players, setPlayers] = useState<Player[]>(INITIAL_BOT_PLAYERS);
  const [isAnswerLocked, setIsAnswerLocked] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [joinPinInput, setJoinPinInput] = useState<string>(initialRoomPin ? normalizeBattleRoomCode(initialRoomPin) : '');
  const [isCloudRoomActive, setIsCloudRoomActive] = useState<boolean>(false);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [isSyncingRoom, setIsSyncingRoom] = useState<boolean>(false);
  const [showQrModal, setShowQrModal] = useState<boolean>(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState<boolean>(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!isTeacher && role !== 'player') {
      setRole('player');
    }
  }, [isTeacher, role]);

  const currentQ = BATTLE_QUESTIONS[currentQIndex] || BATTLE_QUESTIONS[0];

  // Auto-join when opened via deep link ?joinLiveQuiz=PIN
  useEffect(() => {
    if (isOpen && initialRoomPin && !isTeacher) {
      setJoinPinInput(normalizeBattleRoomCode(initialRoomPin));
    }
  }, [isOpen, initialRoomPin, isTeacher]);

  // Real-time Firestore onSnapshot subscription for Live Quiz Room + Participants (replaces 4s polling)
  useEffect(() => {
    if (!isOpen || !isCloudRoomActive || !isCloudFirestoreReadyForUser()) return;

    const unsubRoom = subscribeLiveRoomInFirestore(roomPin, (room) => {
      if (!room) return;
      if (role === 'player') {
        if (room.stage !== gameStage) setGameStage(room.stage);
        if (
          room.currentQuestionIndex !== currentQIndex &&
          room.currentQuestionIndex >= 0 &&
          room.currentQuestionIndex < BATTLE_QUESTIONS.length
        ) {
          setCurrentQIndex(room.currentQuestionIndex);
          setTimeLeft(BATTLE_QUESTIONS[room.currentQuestionIndex].timeLimit);
          setSelectedAnswer(null);
          setIsAnswerLocked(false);
        }
      }
    });

    const unsubParticipants = subscribeLiveParticipantsInFirestore(roomPin, (remoteList) => {
      // Only show real cloud participants (no fake bots mixed into live cloud rooms!)
      const mapped: Player[] = remoteList.map((r) => ({
        id: `cloud_${r.userId}`,
        name: r.displayName,
        avatar: r.avatar || '🌟',
        score: r.score,
        streak: r.streak,
        lastAnswerIndex: r.lastAnswerIndex >= 0 ? r.lastAnswerIndex : null,
        lastAnswerTime: 0,
      }));
      setPlayers(mapped);
    });

    return () => {
      unsubRoom();
      unsubParticipants();
    };
  }, [isOpen, isCloudRoomActive, role, roomPin, gameStage, currentQIndex]);

  const handleCreateCloudRoom = async () => {
    if (!isTeacher) return;
    const newCode = `CK${Math.floor(1000 + Math.random() * 9000)}`;
    setRoomPin(newCode);
    setRole('host');
    setPlayers([]);
    setShowQrModal(true);
    if (!isCloudFirestoreReadyForUser()) {
      setIsCloudRoomActive(false);
      setPlayers(INITIAL_BOT_PLAYERS);
      setCloudNotice(`สร้างห้องจำลอง PIN: ${newCode} แล้ว (เข้าสู่ระบบด้วยอีเมลที่ยืนยันแล้วเพื่อเปิดห้อง Cloud จริงข้ามเครื่อง)`);
      return;
    }
    setIsSyncingRoom(true);
    try {
      const ok = await createOrUpdateLiveRoomInFirestore({
        roomCode: newCode,
        hostName: currentStudentName || 'คุณครู Coder Kids',
        stage: 'lobby',
        currentQuestionIndex: 0,
        status: 'active',
      });
      setIsCloudRoomActive(ok);
      setCloudNotice(
        ok
          ? `เปิดห้องเรียนสด Cloud Room รหัส ${newCode} สำเร็จ! นักเรียนสามารถสแกน QR หรือกรอกรหัสนี้ได้ทันที`
          : `สร้างรหัสห้อง ${newCode} สำเร็จ (โหมดออฟไลน์)`
      );
      if (soundEnabled) soundEffects.play('correct');
    } catch {
      setIsCloudRoomActive(false);
      setPlayers(INITIAL_BOT_PLAYERS);
      setCloudNotice(`เปิดห้องแบบออฟไลน์ PIN: ${newCode}`);
    } finally {
      setIsSyncingRoom(false);
    }
  };

  const handleJoinCloudRoom = async () => {
    const clean = normalizeBattleRoomCode(joinPinInput);
    if (clean.length < 4) {
      setCloudNotice('กรุณากรอกรหัสห้องอย่างน้อย 4 ตัวอักษร (เช่น CK1234)');
      return;
    }

    // Q1 Re-Join Guard check
    const guardStatus = canRejoinBattleRoomInStorage('liveQuiz', clean);
    if (!guardStatus.allowed) {
      if (soundEnabled) soundEffects.play('error');
      setCloudNotice(getDuplicateJoinAlertMessage(clean, true, { afterFirstQuestion: true }));
      return;
    }

    setRoomPin(clean);
    if (!isCloudFirestoreReadyForUser()) {
      markBattleRoomJoinedInStorage('liveQuiz', clean, currentStudentName);
      setIsCloudRoomActive(false);
      setCloudNotice(`เข้าร่วมห้องจำลอง ${clean} เรียบร้อย! (เข้าสู่ระบบที่ยืนยันอีเมลเพื่อซิงค์คะแนนสดข้ามเครื่อง)`);
      return;
    }

    setIsSyncingRoom(true);
    try {
      const alreadyAnsweredInCloud = await hasParticipantJoinedLiveRoomInFirestore(clean);
      if (alreadyAnsweredInCloud) {
        markBattleRoomFirstQuestionAnsweredInStorage('liveQuiz', clean);
        if (soundEnabled) soundEffects.play('error');
        setCloudNotice(getDuplicateJoinAlertMessage(clean, true, { afterFirstQuestion: true }));
        return;
      }

      const room = await getLiveRoomFromFirestore(clean);
      if (!room) {
        setCloudNotice(`ไม่พบห้องรหัส ${clean} ใน Cloud — กำลังเล่นในโหมดฝึกซ้อมเดี่ยวแทน`);
        setIsCloudRoomActive(false);
        setPlayers(INITIAL_BOT_PLAYERS);
      } else {
        setMyScore(0);
        setMyStreak(0);
        setHasAnsweredQ1(false);
        markBattleRoomJoinedInStorage('liveQuiz', clean, currentStudentName);
        await joinOrUpdateLiveParticipantInFirestore({
          roomCode: clean,
          displayName: currentStudentName || 'ผู้เรียน Coder Kids',
          avatar: '🌟',
          score: 0,
          streak: 0,
          lastAnswerIndex: -1,
          hasAnsweredFirstQuestion: false,
        });
        setIsCloudRoomActive(true);
        setPlayers([]);
        setGameStage(room.stage);
        setCurrentQIndex(Math.min(room.currentQuestionIndex, BATTLE_QUESTIONS.length - 1));
        setCloudNotice(`เชื่อมต่อห้องเรียนสด "${room.title}" (โดย ${room.hostName}) สำเร็จ!`);
        if (soundEnabled) soundEffects.play('correct');
      }
    } catch {
      setIsCloudRoomActive(false);
      setCloudNotice(`เชื่อมต่อแบบออฟไลน์สำหรับห้อง ${clean}`);
    } finally {
      setIsSyncingRoom(false);
    }
  };

  // Auto tick timer during question stage
  useEffect(() => {
    if (!isOpen || gameStage !== 'question') {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleTimeUp();
          return 0;
        }
        if (prev <= 4 && soundEnabled) {
          soundEffects.play('tick');
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, gameStage, currentQIndex, soundEnabled]);

  const handleTimeUp = () => {
    setIsAnswerLocked(true);
    setGameStage('reveal');

    // Only simulate bots when running offline solo practice (never pollute live Cloud classrooms)
    if (!isCloudRoomActive) {
      setPlayers((prev) =>
        prev.map((p) => {
          const isCorrect = Math.random() > 0.35;
          const chosen = isCorrect
            ? currentQ.correctIndex
            : (currentQ.correctIndex + 1 + Math.floor(Math.random() * 3)) % 4;
          const speedBonus = Math.floor(Math.random() * 300);
          const pts = isCorrect ? 700 + speedBonus : 0;
          return {
            ...p,
            score: p.score + pts,
            streak: isCorrect ? p.streak + 1 : 0,
            lastAnswerIndex: chosen,
          };
        })
      );
    }

    if (selectedAnswer === currentQ.correctIndex) {
      if (soundEnabled) soundEffects.play('correct');
      confetti({ particleCount: 30, spread: 50, origin: { y: 0.7 } });
    } else {
      if (soundEnabled) soundEffects.play('error');
    }
  };

  const handleSelectAnswer = (index: number) => {
    if (isAnswerLocked || gameStage !== 'question') return;
    setSelectedAnswer(index);
    setIsAnswerLocked(true);
    if (soundEnabled) soundEffects.play('click');

    const isCorrect = index === currentQ.correctIndex;
    const speedBonus = timeLeft * 30;
    const nextScore = isCorrect ? myScore + 600 + speedBonus : myScore;
    const nextStreak = isCorrect ? myStreak + 1 : 0;

    setMyScore(nextScore);
    setMyStreak(nextStreak);

    // Once Question 1 is answered, lock out re-joining this room PIN
    if (!hasAnsweredQ1) {
      setHasAnsweredQ1(true);
      markBattleRoomFirstQuestionAnsweredInStorage('liveQuiz', roomPin);
    }

    if (isCloudRoomActive && isCloudFirestoreReadyForUser()) {
      void joinOrUpdateLiveParticipantInFirestore({
        roomCode: roomPin,
        displayName: currentStudentName || 'ผู้เรียน Coder Kids',
        avatar: '🌟',
        score: nextScore,
        streak: nextStreak,
        lastAnswerIndex: index,
        hasAnsweredFirstQuestion: true,
      }).catch(() => {});
    }
  };

  const handleStartGame = () => {
    setGameStage('question');
    setCurrentQIndex(0);
    setTimeLeft(BATTLE_QUESTIONS[0].timeLimit);
    setSelectedAnswer(null);
    setIsAnswerLocked(false);
    setMyScore(0);
    setMyStreak(0);
    if (!isCloudRoomActive) {
      setPlayers(INITIAL_BOT_PLAYERS.map((p) => ({ ...p, score: 0, streak: 0 })));
    }
    if (soundEnabled) soundEffects.play('click');

    if (isCloudRoomActive && role === 'host' && isCloudFirestoreReadyForUser()) {
      void createOrUpdateLiveRoomInFirestore({
        roomCode: roomPin,
        hostName: currentStudentName || 'คุณครู Coder Kids',
        stage: 'question',
        currentQuestionIndex: 0,
        status: 'active',
      }).catch(() => {});
    }
  };

  const handleNextQuestion = () => {
    if (currentQIndex + 1 < BATTLE_QUESTIONS.length) {
      const nextIdx = currentQIndex + 1;
      setCurrentQIndex(nextIdx);
      setTimeLeft(BATTLE_QUESTIONS[nextIdx].timeLimit);
      setSelectedAnswer(null);
      setIsAnswerLocked(false);
      setGameStage('question');
      if (soundEnabled) soundEffects.play('click');

      if (isCloudRoomActive && role === 'host' && isCloudFirestoreReadyForUser()) {
        void createOrUpdateLiveRoomInFirestore({
          roomCode: roomPin,
          hostName: currentStudentName || 'คุณครู Coder Kids',
          stage: 'question',
          currentQuestionIndex: nextIdx,
          status: 'active',
        }).catch(() => {});
      }
    } else {
      setGameStage('podium');
      if (soundEnabled) soundEffects.play('victory');
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
      if (onRewardPoints && myScore > 0) {
        onRewardPoints(25, 'รางวัลจบเกม Live Quiz Battle', {
          mode: 'quick',
          roomCode: roomPin,
          uniqueKey: `live_quiz_battle_${getThailandDateKey()}_${roomPin}`,
        });
      }
      if (isCloudRoomActive && role === 'host' && isCloudFirestoreReadyForUser()) {
        void createOrUpdateLiveRoomInFirestore({
          roomCode: roomPin,
          hostName: currentStudentName || 'คุณครู Coder Kids',
          stage: 'podium',
          currentQuestionIndex: currentQIndex,
          status: 'closed',
        }).catch(() => {});
      }
    }
  };

  const handleResetGame = () => {
    setGameStage('lobby');
    setCurrentQIndex(0);
    setSelectedAnswer(null);
    setIsAnswerLocked(false);
    setMyScore(0);
    setMyStreak(0);
    if (soundEnabled) soundEffects.play('click');
  };

  const handleRequestClose = () => {
    // Require warning confirmation whenever student is in active live quiz room before podium
    if (role === 'player' && isCloudRoomActive && gameStage !== 'podium') {
      setShowLeaveConfirm(true);
      return;
    }
    onClose();
  };

  const handleConfirmLeaveRoom = async () => {
    if (!hasAnsweredQ1 && selectedAnswer === null) {
      clearBattleRoomJoinInStorage('liveQuiz', roomPin);
      if (isCloudRoomActive && isCloudFirestoreReadyForUser()) {
        await removeUnstartedLiveParticipantFromFirestore(roomPin);
      }
    } else {
      markBattleRoomFirstQuestionAnsweredInStorage('liveQuiz', roomPin);
    }
    setShowLeaveConfirm(false);
    onClose();
  };

  if (!isOpen) return null;

  const myParticipantRow: Player = {
    id: 'me',
    name: currentStudentName || 'คุณ (นักเรียน)',
    avatar: '🌟',
    score: myScore,
    streak: myStreak,
    lastAnswerIndex: selectedAnswer,
    lastAnswerTime: 0,
    isMe: true,
  };

  const dedupedRemotePlayers = players.filter(
    (p) => p.name.trim().toLowerCase() !== (currentStudentName || '').trim().toLowerCase()
  );

  const allLeaderboard = (role === 'host' && isCloudRoomActive ? players : [myParticipantRow, ...dedupedRemotePlayers]).sort(
    (a, b) => b.score - a.score
  );

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?joinLiveQuiz=${encodeURIComponent(roomPin)}`
      : roomPin;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl flex flex-col text-white">
        {/* Header Bar */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800 bg-slate-950/60 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center shadow-lg">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-white">
                  Live Quiz Battle ⚡
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  Battle XP Pool
                </span>
              </div>
              <p className="text-xs text-slate-400">
                ซิงก์เรียลไทม์ผ่าน Firestore • สะสมแต้มในคลังสมรภูมิแยกจาก XP บทเรียนหลัก
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQrModal((prev) => !prev)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              title="แสดง QR Code ห้องประลอง"
            >
              <QrCode className="w-4 h-4" />
              <span className="hidden sm:inline">QR ห้อง</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
              title={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            <button
              type="button"
              onClick={handleRequestClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Role & PIN Bar */}
        <div className="px-5 py-2.5 bg-slate-950/40 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">โหมดมุมมอง:</span>
            <div className="inline-flex rounded-lg bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setRole('player')}
                className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
                  role === 'player' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                🎮 ผู้เล่น (Student)
              </button>
              {isTeacher && (
                <button
                  type="button"
                  onClick={() => setRole('host')}
                  className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
                    role === 'host' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  📡 ผู้จัดห้อง (Host/Teacher)
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-800/80 border border-slate-700">
              <span className="text-slate-400">รหัส PIN:</span>
              <span className="font-mono font-black text-amber-400 tracking-wider text-sm">{roomPin}</span>
            </div>
            {isCloudRoomActive && (
              <span className="text-emerald-400 font-bold hidden sm:inline">
                ผู้เล่นจริงในห้อง {players.length} คน
              </span>
            )}
          </div>
        </div>

        {/* Optional Scannable Room QR Drawer */}
        {showQrModal && (
          <div className="mx-5 mt-4 p-4 rounded-2xl bg-slate-950 border border-indigo-500/40 flex flex-col sm:flex-row items-center gap-4">
            <QrCodeDisplay value={shareUrl} size={136} />
            <div className="space-y-1.5 text-center sm:text-left">
              <div className="text-sm font-black text-white">สแกน QR Code เพื่อเข้าห้องประลอง {roomPin}</div>
              <p className="text-xs text-slate-400">
                นักเรียนสแกนด้วยกล้องมือถือหรือสแกนเนอร์ในหน้า QR Pass เพื่อเปิดเข้าห้องรหัส {roomPin} ได้ทันที
              </p>
              <div className="text-[11px] font-mono text-indigo-300 break-all bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-800">
                {shareUrl}
              </div>
            </div>
          </div>
        )}

        {/* Main Game Container */}
        <div className="p-4 sm:p-6 flex-1">
          {/* LOBBY STAGE */}
          {gameStage === 'lobby' && (
            <div className="py-6 sm:py-8 max-w-xl mx-auto text-center space-y-6">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-xl">
                <Users className="w-10 h-10 text-white" />
              </div>

              <div>
                <h3 className="text-2xl font-black text-white">ห้องประลองสดพร้อมแล้ว!</h3>
                <p className="text-sm text-slate-400 mt-1">
                  ใช้รหัสห้องนี้เข้าร่วมพร้อมกันทั้งชั้นเรียน (ครบ {BATTLE_QUESTIONS.length} คำถาม)
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-slate-950/70 border border-slate-800 shadow-inner inline-block w-full max-w-md space-y-4">
                <div>
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <span className="text-xs uppercase tracking-widest text-slate-500 font-bold">
                      Game PIN
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isCloudRoomActive
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {isCloudRoomActive ? (
                        <>
                          <Cloud className="w-3 h-3" /> Real-Time Cloud Live
                        </>
                      ) : (
                        <>
                          <CloudOff className="w-3 h-3" /> โหมดฝึกซ้อมเดี่ยว
                        </>
                      )}
                    </span>
                  </div>
                  <div className="text-4xl font-mono font-black tracking-widest text-amber-400 select-all py-1">
                    {roomPin}
                  </div>
                </div>

                {/* Cloud Classroom Room Actions */}
                <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
                  {role === 'host' ? (
                    <button
                      type="button"
                      disabled={isSyncingRoom}
                      onClick={() => void handleCreateCloudRoom()}
                      className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncingRoom ? 'animate-spin' : ''}`} />
                      <span>เปิดห้องเรียนสดใหม่ + สร้าง QR (Cloud Room)</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={joinPinInput}
                        onChange={(e) => setJoinPinInput(e.target.value.toUpperCase())}
                        placeholder="กรอกรหัสห้องจากครู เช่น CK4821"
                        maxLength={12}
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono font-bold text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        disabled={isSyncingRoom}
                        onClick={() => void handleJoinCloudRoom()}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-bold cursor-pointer shrink-0 transition-colors"
                      >
                        เข้าร่วมห้อง
                      </button>
                    </div>
                  )}

                  {cloudNotice && (
                    <p className="text-[11px] font-semibold text-sky-300 bg-sky-950/60 border border-sky-800/60 rounded-xl px-3 py-2 leading-relaxed">
                      {cloudNotice}
                    </p>
                  )}
                </div>
              </div>

              {/* Joined Players */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  ผู้เล่นในห้องล็อบบี้ ({isCloudRoomActive ? players.length : players.length + 1} คน)
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {role === 'player' && (
                    <span className="px-3 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 font-bold text-xs flex items-center gap-1.5">
                      <span>🌟</span>
                      <span>{currentStudentName || 'คุณ (นักเรียน)'}</span>
                    </span>
                  )}
                  {players.map((p) => (
                    <span
                      key={p.id}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 font-medium text-xs flex items-center gap-1.5"
                    >
                      <span>{p.avatar}</span>
                      <span>{p.name}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-base transition-all shadow-lg shadow-emerald-500/25 active:scale-95 cursor-pointer flex items-center gap-2 mx-auto"
                >
                  <Play className="w-5 h-5 fill-slate-950" />
                  <span>เริ่มประลองเลย! (Start Battle)</span>
                </button>
              </div>
            </div>
          )}

          {/* QUESTION & REVEAL STAGE */}
          {(gameStage === 'question' || gameStage === 'reveal') && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-4 text-xs font-bold text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-white">
                    ข้อที่ {currentQIndex + 1} / {BATTLE_QUESTIONS.length}
                  </span>
                  <span className="text-slate-500 uppercase tracking-wider">
                    หมวด: {currentQ.category}
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5 text-amber-400">
                    <Flame className="w-4 h-4 fill-amber-400" />
                    <span>Streak: {myStreak}</span>
                  </div>
                  <div className="px-3 py-1 rounded-xl bg-slate-800 border border-slate-700 font-mono text-white">
                    คะแนน: {myScore.toLocaleString()} pts
                  </div>
                </div>
              </div>

              <div className="relative w-full h-3 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-1000 ${
                    timeLeft <= 5 ? 'bg-rose-500' : timeLeft <= 8 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${(timeLeft / currentQ.timeLimit) * 100}%` }}
                />
              </div>

              <div className="p-6 sm:p-8 rounded-3xl bg-slate-950/80 border border-slate-800 text-center space-y-2 shadow-inner">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold border border-indigo-500/30">
                  <Clock className="w-3.5 h-3.5" />
                  <span>เวลาคงเหลือ: {timeLeft} วินาที</span>
                </div>
                <h3 className="text-lg sm:text-2xl font-black text-white leading-snug">
                  {currentQ.question}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {currentQ.options.map((option, idx) => {
                  const color = ANSWER_COLORS[idx];
                  const isSelected = selectedAnswer === idx;
                  const isCorrect = idx === currentQ.correctIndex;
                  const isReveal = gameStage === 'reveal';

                  let btnClasses = `p-4 sm:p-6 rounded-2xl sm:rounded-3xl border-2 text-left transition-all relative flex items-center gap-4 cursor-pointer shadow-md `;

                  if (isReveal) {
                    if (isCorrect) {
                      btnClasses += 'bg-emerald-600 border-emerald-400 ring-4 ring-emerald-500/40 text-white ';
                    } else if (isSelected) {
                      btnClasses += 'bg-rose-600/60 border-rose-500 text-rose-200 line-through opacity-75 ';
                    } else {
                      btnClasses += 'bg-slate-800/40 border-slate-800 text-slate-500 opacity-40 ';
                    }
                  } else {
                    if (isSelected) {
                      btnClasses += `${color.bg} ${color.border} ring-4 ring-white/30 text-white scale-[1.02] `;
                    } else if (isAnswerLocked) {
                      btnClasses += 'bg-slate-800/60 border-slate-700 text-slate-400 opacity-60 ';
                    } else {
                      btnClasses += `${color.bg} ${color.border} text-white hover:scale-[1.01] active:scale-[0.98] `;
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isAnswerLocked}
                      onClick={() => handleSelectAnswer(idx)}
                      className={btnClasses}
                    >
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-black/25 flex items-center justify-center shrink-0 text-xl font-black font-mono">
                        {color.shape}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm sm:text-base font-bold leading-snug">
                          {option}
                        </div>
                      </div>
                      {isReveal && isCorrect && (
                        <CheckCircle2 className="w-6 h-6 text-white shrink-0" />
                      )}
                      {isReveal && isSelected && !isCorrect && (
                        <XCircle className="w-6 h-6 text-rose-300 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {gameStage === 'reveal' && (
                <div className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3 animate-fadeIn">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 shrink-0">
                      <HelpCircle className="w-5 h-5" />
                    </div>
                    <div className="space-y-1 flex-1">
                      <div className="text-xs font-bold uppercase tracking-wider text-indigo-400">
                        เฉลยและคำอธิบาย
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {currentQ.explanation}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                    <div className="text-xs text-slate-400">
                      {selectedAnswer === currentQ.correctIndex ? (
                        <span className="text-emerald-400 font-bold">
                          🎉 ตอบถูก! ได้รับแต้มความเร็ว
                        </span>
                      ) : (
                        <span className="text-rose-400 font-bold">
                          ❌ ตอบผิด ไม่เป็นไร ลองข้อต่อไปนะ!
                        </span>
                      )}
                    </div>

                    {(role === 'host' || !isCloudRoomActive) && (
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm transition-all shadow-md active:scale-95 cursor-pointer flex items-center gap-2"
                      >
                        <span>
                          {currentQIndex + 1 < BATTLE_QUESTIONS.length ? 'ข้อต่อไป' : 'ดูผลคะแนนโพเดียม 🏆'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PODIUM STAGE */}
          {gameStage === 'podium' && (
            <div className="py-6 sm:py-8 max-w-2xl mx-auto space-y-6 text-center">
              <div>
                <h3 className="text-2xl sm:text-3xl font-black text-amber-400 flex items-center justify-center gap-2">
                  <span>🏆</span>
                  <span>โพเดียมผู้ชนะประจำรอบ!</span>
                  <span>🎉</span>
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  รางวัล Battle XP (+25 แต้มสมรภูมิ) จะถูกบันทึกแยกไว้ในคลังแต้มสมรภูมิของคุณ
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end pt-8 pb-4">
                {allLeaderboard[1] && (
                  <div className="space-y-2">
                    <div className="text-2xl sm:text-3xl">{allLeaderboard[1].avatar}</div>
                    <div className="text-xs sm:text-sm font-bold text-slate-200 truncate">
                      {allLeaderboard[1].name}
                    </div>
                    <div className="text-xs font-mono text-slate-400">
                      {allLeaderboard[1].score.toLocaleString()} pts
                    </div>
                    <div className="h-28 sm:h-36 rounded-t-2xl bg-gradient-to-t from-slate-800 to-slate-700 flex flex-col justify-center items-center font-black text-2xl text-slate-400 border-t-4 border-slate-400">
                      <span>2</span>
                      <span className="text-[10px] font-sans text-slate-400 uppercase">Silver</span>
                    </div>
                  </div>
                )}

                {allLeaderboard[0] && (
                  <div className="space-y-2">
                    <div className="text-3xl sm:text-4xl animate-bounce">{allLeaderboard[0].avatar}</div>
                    <div className="text-xs sm:text-sm font-black text-amber-300 truncate">
                      👑 {allLeaderboard[0].name}
                    </div>
                    <div className="text-xs font-mono font-bold text-amber-400">
                      {allLeaderboard[0].score.toLocaleString()} pts
                    </div>
                    <div className="h-40 sm:h-48 rounded-t-2xl bg-gradient-to-t from-amber-700 to-amber-500 flex flex-col justify-center items-center font-black text-3xl text-slate-950 border-t-4 border-amber-300 shadow-lg shadow-amber-500/20">
                      <span>1</span>
                      <span className="text-[10px] font-sans text-slate-950 font-bold uppercase">Gold Champion</span>
                    </div>
                  </div>
                )}

                {allLeaderboard[2] && (
                  <div className="space-y-2">
                    <div className="text-2xl sm:text-3xl">{allLeaderboard[2].avatar}</div>
                    <div className="text-xs sm:text-sm font-bold text-slate-200 truncate">
                      {allLeaderboard[2].name}
                    </div>
                    <div className="text-xs font-mono text-slate-400">
                      {allLeaderboard[2].score.toLocaleString()} pts
                    </div>
                    <div className="h-20 sm:h-28 rounded-t-2xl bg-gradient-to-t from-amber-950 to-amber-900 flex flex-col justify-center items-center font-black text-2xl text-amber-600 border-t-4 border-amber-700">
                      <span>3</span>
                      <span className="text-[10px] font-sans text-amber-600 uppercase">Bronze</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-left space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  ตารางคะแนนรวมทั้งหมด
                </div>
                {allLeaderboard.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between p-2.5 rounded-xl text-xs ${
                      item.isMe
                        ? 'bg-indigo-600/30 border border-indigo-500/50 text-white font-bold'
                        : 'bg-slate-900/60 border border-slate-800/80 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 text-center font-mono text-slate-400 font-bold">
                        #{idx + 1}
                      </span>
                      <span>{item.avatar}</span>
                      <span>{item.name}</span>
                      {item.isMe && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/40 text-indigo-200">
                          (คุณ)
                        </span>
                      )}
                    </div>
                    <div className="font-mono font-bold text-amber-400">
                      {item.score.toLocaleString()} คะแนน
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleResetGame}
                  className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs sm:text-sm transition-all cursor-pointer flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>เล่นใหม่อีกครั้ง</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  บันทึกและกลับสู่บทเรียน
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Leave Room Warning Confirmation Modal */}
      {showLeaveConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-amber-500/40 p-6 space-y-4 shadow-2xl text-white">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black">ยืนยันการออกจากห้องประลอง?</h3>
                <p className="text-xs text-slate-400">รหัสห้อง {roomPin}</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {!hasAnsweredQ1 && selectedAnswer === null
                ? 'คุณยังไม่ได้ตอบคำถามข้อแรก หากออกจากห้องตอนนี้ คุณยังสามารถกลับมาเข้าห้องเดิมใหม่อีกครั้งได้ครับ'
                : 'คำเตือน: คุณได้ตอบคำถามข้อแรกไปแล้ว หากออกจากห้องตอนนี้ จะไม่สามารถกลับเข้าห้องรหัสเดิมซ้ำได้อีก เพื่อความยุติธรรมในการแข่งขัน'}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                อยู่แข่งต่อ
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmLeaveRoom()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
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
