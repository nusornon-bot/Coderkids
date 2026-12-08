import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Flag,
  Octagon,
  RotateCcw,
  Plus,
  Play,
  Sparkles,
  Volume2,
  Trash2,
  Palette,
  Crosshair,
  Repeat,
  Compass,
  Layers,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Code2,
  Copy,
  Check,
  FileCode2,
  Cloud,
  Upload,
  Brain,
  Camera,
  Star,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { PythonExportModal } from './PythonExportModal.tsx';
import { CloudStudioProjectModal } from './CloudStudioProjectModal.tsx';
import {
  exportScratchBlocksToPython,
  ScratchPythonExportMode,
} from '../../utils/pythonExport.ts';
import { buildScratchDraft, type LabShowcaseDraft } from '../../utils/labExportBridge.ts';
import {
  AI_BRIDGE_UPDATED_EVENT,
  loadAiBridgeMetadata,
  loadAiBridgeModelBundle,
  type AiBridgeMetadata,
} from '../../utils/aiModelBridge.ts';
import {
  deserializeTfjsModelFromJson,
  disposeTfjsModel,
  predictWithTfjsModel,
  type TfjsTrainedModel,
} from '../../utils/tfjsKidsClassifier.ts';
import { extractSampleFromCanvas, extractSampleFromImageFile } from '../../data/kidsMlDatasets.ts';

interface ScratchStudioProps {
  onComplete: () => void;
  addPoints: (points: number) => void;
  onOpenPythonLab?: (code: string, title: string) => void;
  onExportToShowcase?: (draft: LabShowcaseDraft) => void;
}

type BlockCategory = 'all' | 'events' | 'motion' | 'pen' | 'control' | 'looks' | 'variables';

interface ProgramBlock {
  id: string;
  category: 'events' | 'motion' | 'pen' | 'control' | 'looks' | 'variables';
  name: string;
  code: string;
  color: string;
  desc?: string;
  customType?: 'repeat' | 'repeat_walk' | 'goto' | 'turn_cw' | 'turn_ccw' | 'move' | 'custom_color' | 'wait';
  val1?: number; // repeat count, x, turn deg, move steps, wait seconds
  val2?: number; // y, or steps in repeat_walk
  colorVal?: string; // custom hex color
}

interface PenTrail {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  size: number;
}

const PRESET_COLORS = [
  { label: 'น้ำเงิน', hex: '#2563eb' },
  { label: 'แดง', hex: '#dc2626' },
  { label: 'เขียว', hex: '#16a34a' },
  { label: 'ส้ม', hex: '#ea580c' },
  { label: 'ม่วง', hex: '#9333ea' },
  { label: 'เหลืองทอง', hex: '#eab308' },
  { label: 'ชมพู', hex: '#ec4899' },
  { label: 'ฟ้าไซแอน', hex: '#06b6d4' },
];

export const ScratchStudio: React.FC<ScratchStudioProps> = ({
  onComplete,
  addPoints,
  onOpenPythonLab,
  onExportToShowcase,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const penTrailsRef = useRef<PenTrail[]>([]);
  const spritePosRef = useRef({ x: -40, y: 40, dir: 90, costume: 0 });
  const isPenDownRef = useRef(false);
  const isSpriteHiddenRef = useRef(false);

  // Stage state
  const [spritePos, setSpritePos] = useState({ x: -40, y: 40, dir: 90, costume: 0 });
  const [speechBubble, setSpeechBubble] = useState<string | null>('คลิกธงเขียวเพื่อเริ่มวาดสี่เหลี่ยมจัตุรัส!');
  const [penTrails, setPenTrails] = useState<PenTrail[]>([]);
  const [isPenDown, setIsPenDown] = useState(false);
  const [isSpriteHidden, setIsSpriteHidden] = useState(false);
  const [autoHideAfterDraw, setAutoHideAfterDraw] = useState(true);
  const [penColor, setPenColor] = useState('#2563eb'); // Default vibrant royal blue
  const [penSize, setPenSize] = useState(5);
  const [score, setScore] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<BlockCategory>('all');
  const [activePreset, setActivePreset] = useState<
    | 'square'
    | 'triangle'
    | 'hexagon'
    | 'star'
    | 'circle'
    | 'pinwheel'
    | 'house'
    | 'spiral'
    | 'intro'
    | 'evenodd'
    | 'bodycheck'
    | 'lcm'
    | 'broadcast'
  >('square');
  const [inputValA, setInputValA] = useState<number>(12);
  const [inputValB, setInputValB] = useState<number>(18);
  const [varsHud, setVarsHud] = useState<Record<string, string | number>>({});
  const [broadcastMessage, setBroadcastMessage] = useState<string | null>(null);
  const [showPythonComments, setShowPythonComments] = useState<boolean>(true);
  const [pythonCopied, setPythonCopied] = useState<boolean>(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [isCloudModalOpen, setIsCloudModalOpen] = useState<boolean>(false);
  const [exportMode, setExportMode] = useState<ScratchPythonExportMode>('playground');
  const [exportIncludeComments, setExportIncludeComments] = useState<boolean>(false);

  // Goal Target Sprite & Collision Detection
  const [goalEnabled, setGoalEnabled] = useState<boolean>(true);
  const [goalPos, setGoalPos] = useState<{ x: number; y: number }>({ x: 80, y: 40 });
  const goalPosRef = useRef<{ x: number; y: number }>({ x: 80, y: 40 });
  const [goalHitCount, setGoalHitCount] = useState<number>(0);

  // Kids AI Studio Vision Bridge
  const [bridgeMeta, setBridgeMeta] = useState<AiBridgeMetadata | null>(() => loadAiBridgeMetadata());
  const bridgeModelRef = useRef<TfjsTrainedModel | null>(null);
  const [aiVisionFeedback, setAiVisionFeedback] = useState<string>('');
  const [isAiCamOpen, setIsAiCamOpen] = useState<boolean>(false);
  const aiVideoRef = useRef<HTMLVideoElement | null>(null);
  const aiStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    goalPosRef.current = goalPos;
  }, [goalPos]);

  const loadScratchAiBridgeModel = useCallback(async () => {
    const meta = loadAiBridgeMetadata();
    setBridgeMeta(meta);
    if (!meta?.hasBundle) {
      disposeTfjsModel(bridgeModelRef.current);
      bridgeModelRef.current = null;
      return;
    }
    try {
      const bundle = await loadAiBridgeModelBundle();
      if (!bundle) return;
      const res = await deserializeTfjsModelFromJson(bundle);
      disposeTfjsModel(bridgeModelRef.current);
      bridgeModelRef.current = res.trainedModel;
    } catch {
      // ignore error
    }
  }, []);

  useEffect(() => {
    void loadScratchAiBridgeModel();
    const onBridgeUpdate = () => {
      void loadScratchAiBridgeModel();
    };
    window.addEventListener(AI_BRIDGE_UPDATED_EVENT, onBridgeUpdate);
    return () => {
      window.removeEventListener(AI_BRIDGE_UPDATED_EVENT, onBridgeUpdate);
      disposeTfjsModel(bridgeModelRef.current);
      bridgeModelRef.current = null;
      if (aiStreamRef.current) {
        aiStreamRef.current.getTracks().forEach((t) => t.stop());
        aiStreamRef.current = null;
      }
    };
  }, [loadScratchAiBridgeModel]);

  const SCRATCH_PRESET_EXPLANATIONS: Record<string, { title: string; concept: string; explanation: string; tip: string }> = {
    square: {
      title: 'สี่เหลี่ยมจัตุรัส (Loop 4)',
      concept: 'การทำซ้ำ 4 รอบ + เดิน 80 ก้าว + หมุน 90° (4 × 90° = 360°)',
      explanation: 'เริ่มที่มุมซ้ายบน (-40, 40) หันขวา 90° จรดปากกาสีน้ำเงิน ใช้บล็อกทำซ้ำ 4 รอบวาดสี่เหลี่ยมจัตุรัส 80×80 จากนั้นยกปากกาและซ่อนแมวเพื่อเห็นภาพชัดเจน',
      tip: 'ลองเปลี่ยนจำนวนรอบและองศา (เช่น 3 รอบ 120° หรือ 6 รอบ 60°) เพื่อสร้างรูปหลายเหลี่ยมอื่นได้ทันที',
    },
    triangle: {
      title: 'สามเหลี่ยมด้านเท่า (Loop 3)',
      concept: 'การทำซ้ำ 3 รอบ + หมุน 120° (3 × 120° = 360°)',
      explanation: 'เริ่มที่ (-45, -26) หันเฉียงขึ้น 30° จรดปากกาสีเขียว แล้วทำซ้ำ 3 รอบ (เดิน 90 ก้าว + หมุน 120°) เกิดเป็นสามเหลี่ยมด้านเท่าตั้งตรงสวยงาม',
      tip: 'มุมภายนอกของสามเหลี่ยมด้านเท่าคือ 360° ÷ 3 = 120°',
    },
    hexagon: {
      title: 'หกเหลี่ยมรังผึ้ง (Loop 6)',
      concept: 'การทำซ้ำ 6 รอบ + เดิน 50 ก้าว + หมุน 60° (6 × 60° = 360°)',
      explanation: 'ใช้บล็อกทำซ้ำ (6) รอบ ครอบคำสั่งก้าว 50 ก้าว และหมุนตามเข็ม 60° วาดเป็นรูปหกเหลี่ยมด้านเท่าสีส้มกลางเวที',
      tip: 'สังเกตว่าบล็อก "ทำซ้ำ" จะดึงคำสั่งเคลื่อนที่/หมุนที่อยู่ถัดไปมาทำงานซ้ำให้โดยอัตโนมัติ',
    },
    star: {
      title: 'ดาว 5 แฉก (Star Loop 5)',
      concept: 'การทำซ้ำ 5 รอบ + หมุน 144° (5 × 144° = 720°)',
      explanation: 'จรดปากกาสีเหลืองทอง และใช้บล็อกทำซ้ำ 5 รอบ วาดเส้นทะแยงมุมไขว้ 5 ด้าน โดยแต่ละรอบเลี้ยว 144 องศา แล้วซ่อนตัวละครและเล่นเสียงดนตรี Chime',
      tip: 'มุม 144° เกิดจาก (180° - 36°) เป็นมุมเลี้ยววาดดาว 5 แฉกที่สมบูรณ์แบบ',
    },
    circle: {
      title: 'วงกลมเรขาคณิต (Loop 36)',
      concept: 'การทำซ้ำ 36 รอบ + หมุน 10° (36 × 10° = 360°)',
      explanation: 'จรดปากกาสีม่วง และใช้บล็อกทำซ้ำ 36 รอบ โดยแต่ละรอบเดินหน้าก้าวสั้นๆ 7 ก้าวและหมุน 10 องศา เกิดเป็นเส้นโค้งวงกลมเรขาคณิต 360 องศา',
      tip: 'วงกลมในคอมพิวเตอร์สร้างจากรูปหลายเหลี่ยมด้านเท่าที่มีจำนวนด้านมากๆ',
    },
    pinwheel: {
      title: 'กังหัน 8 ทิศ (Pinwheel 8)',
      concept: 'การกระจายรัศมี 8 แฉก + หมุน 135°',
      explanation: 'จรดปากกาสีแดง วาดลวดลายกังหัน 8 ทิศทางสมมาตรรอบจุดศูนย์กลาง (0, 0) จากนั้นซ่อนแมวไม่ให้บังจุดศูนย์กลาง',
      tip: 'การซ่อนตัวละครแมวหลังวาดเสร็จช่วยให้มองเห็นจุดตัดตรงกลางของกังหันได้ชัดเจน',
    },
    house: {
      title: 'บ้านในฝัน (พิกัด x, y + หลายสี)',
      concept: 'ลำดับ (Sequence) + ระบบพิกัด (x, y) + Pen Up/Down',
      explanation: 'วาดตัวบ้านสี่เหลี่ยมสีน้ำเงิน ยกปากกาย้ายพิกัดไปหลังคาเพื่อวาดสามเหลี่ยมสีแดง และวาดประตูสีส้มตรงกลาง เห็นการใช้พิกัดจริงบนระนาบ x, y',
      tip: 'ต้อง "ยกปากกา (Pen Up)" ก่อนย้ายไปวาดส่วนใหม่เสมอ เพื่อไม่ให้เกิดเส้นลากเชื่อมเกินมา',
    },
    spiral: {
      title: 'ก้นหอยสายรุ้ง (Rainbow Spiral)',
      concept: 'ลูปเพิ่มระยะทาง + สลับสีสายรุ้งอัตโนมัติ',
      explanation: 'วาดเส้นวนเป็นเกลียวก้นหอย 18 ช่วง โดยเพิ่มความยาวเส้นทีละ +4 ก้าวและหมุน 60° พร้อมเปลี่ยนสีสายรุ้งทุกเส้น',
      tip: 'การเปลี่ยนความยาวก้าวในแต่ละรอบของ Loop ทำให้เกิดลวดลายเกลียว 3 มิติได้ง่ายมาก',
    },
    intro: {
      title: 'ทักทายและเล่นเสียง (Interactive Intro)',
      concept: 'ลำดับขั้นตอน (Sequence) และมัลติมีเดีย (Say & Sound)',
      explanation: 'ควบคุมตัวละครแมวส้มให้เดินหน้า 40 ก้าว แสดงกล่องคำพูดทักทาย ส่งเสียงร้องเหมียว (Meow!) และสะสมแต้มคะแนน 10 แต้ม',
      tip: 'การเขียนโค้ดเริ่มต้นจากการสั่งงานตามลำดับจากบนลงล่าง',
    },
    evenodd: {
      title: 'ตรวจเลขคู่ / เลขคี่ (ป.5/2 · mod 2 Condition)',
      concept: 'ตัวแปร (Variables) + เงื่อนไข If-Then-Else (n mod 2 == 0)',
      explanation: 'รับค่าตัวเลข A จากผู้ใช้ คำนวณเศษจากการหาร 2 ด้วยตัวดำเนินการ mod เพื่อตรวจสอบให้ครอบคลุมทั้งกรณีเลขคู่ (เศษ 0) และเลขคี่ (เศษ 1)',
      tip: 'ลองเปลี่ยนค่าตัวเลข A ด้านล่างเวที (เช่น 12 หรือ 17) แล้วกดรันเพื่อดูการแยกกิ่งเงื่อนไข!',
    },
    bodycheck: {
      title: 'ตรวจความสมส่วนร่างกาย (ป.5/2 · น้ำหนัก-ส่วนสูง)',
      concept: 'รับค่า A (น้ำหนัก kg), B (ส่วนสูง cm) + เงื่อนไขซ้อน If-Else',
      explanation: 'คำนวณค่าดัชนีมวลกาย BMI = น้ำหนัก / (ส่วนสูงเป็นเมตร)² แล้วเทียบเกณฑ์ (< 18.5 ผอม, 18.5–22.9 สมส่วน, >= 23 ท้วม/อ้วน) ตามตัวชี้วัด ป.5/2',
      tip: 'ลองปรับค่าน้ำหนัก (A) และส่วนสูง (B) เช่น 38 กก. สูง 140 ซม. แล้วกดรันดูผลลัพธ์',
    },
    lcm: {
      title: 'คำนวณ ค.ร.น. (ป.6/2 · Variables + Loop + Condition)',
      concept: 'ตัวแปร + วนซ้ำ Repeat Until + เงื่อนไข (lcm mod A == 0 && lcm mod B == 0)',
      explanation: 'เริ่มจากค่ามากสุดระหว่าง A และ B แล้วใช้ลูปเพิ่มค่าทีละ 1 พร้อมตรวจสอบเงื่อนไขจนกว่าจะหารทั้ง A และ B ลงตัวพร้อมกัน ได้ค่า ค.ร.น. ที่ถูกต้อง',
      tip: 'ลองใส่ค่า A = 4, B = 6 (ได้ ค.ร.น. 12) หรือ A = 12, B = 18 (ได้ ค.ร.น. 36) แล้วติดตามค่าตัวแปร!',
    },
    broadcast: {
      title: 'ส่งสารข้ามตัวละคร Broadcast (ป.4/1 · Multi-Sprite)',
      concept: 'เหตุการณ์ Broadcast ส่งต่อสัญญาณระหว่างตัวละคร',
      explanation: 'แมวส้มส่งสาร Broadcast "ภารกิจสำเร็จ!" ไปยังเพื่อนตัวละครหุ่นยนต์ เพื่อสั่งให้ตอบรับและขยับตามลำดับเหตุการณ์ที่ออกแบบไว้',
      tip: 'Broadcast ทำให้ตัวละครหลายตัวพูดคุยโต้ตอบกันเป็นนิทานหรือเกมได้อย่างเป็นระบบ',
    },
  };

  // Values configured in the Block Library (คลังบล็อกคำสั่ง) before adding
  const [paletteInputs, setPaletteInputs] = useState({
    gotoX: 0,
    gotoY: 0,
    turnCwDeg: 90,
    turnCcwDeg: 90,
    repeatCount: 5,
    repeatWalkSteps: 10,
    moveSteps: 10,
    waitSec: 1,
    penColorCustom: '#2563eb',
  });

  // Script blocks on canvas (Default square preset)
  const [scriptBlocks, setScriptBlocks] = useState<ProgramBlock[]>([
    { id: '1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
    { id: '2', category: 'pen', name: 'ลบทั้งหมด (Erase All)', code: 'erase_all', color: 'bg-emerald-600' },
    { id: '3', category: 'motion', name: 'ไปที่ x: -40 y: 40', code: 'goto:-40,40', color: 'bg-blue-600', customType: 'goto', val1: -40, val2: 40 },
    { id: '4', category: 'motion', name: 'หันไปในทิศทาง (90)° [ขวา]', code: 'point:90', color: 'bg-blue-600' },
    { id: '5', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีน้ำเงิน]', code: 'set_color:#2563eb', color: 'bg-emerald-600' },
    { id: '6', category: 'pen', name: 'กำหนดขนาดปากกาเป็น (5)', code: 'set_size:5', color: 'bg-emerald-600' },
    { id: '7', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
    { id: '8', category: 'control', name: 'ทำซ้ำ (4) รอบ', code: 'repeat:4', color: 'bg-amber-600', customType: 'repeat', val1: 4 },
    { id: '9', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
    { id: '10', category: 'looks', name: 'ซ่อนตัวละครแมว (Hide Sprite)', code: 'hide', color: 'bg-purple-600' },
    { id: '11', category: 'looks', name: 'พูดว่า [วาดสี่เหลี่ยมจัตุรัส 4 ด้านสำเร็จแล้ว! 🎉]', code: 'say:วาดสี่เหลี่ยมจัตุรัส 4 ด้านสำเร็จแล้ว! 🎉', color: 'bg-purple-600' },
  ]);

  // Comprehensive available blocks library
  const availableBlocks: ProgramBlock[] = [
    // 🚩 Events Blocks
    {
      id: 'ev_start',
      category: 'events',
      name: 'เมื่อคลิก ธงเขียว',
      code: 'start',
      color: 'bg-amber-500',
      desc: 'จุดเริ่มต้นรันโปรแกรมเมื่อคลิกธงเขียว (Event Flag)',
    },

    // 🔵 Motion Blocks - Parameterized and Editable
    {
      id: 'm_step_custom',
      category: 'motion',
      name: 'ก้าว (ระบุก้าว)',
      code: 'move:10',
      color: 'bg-blue-600',
      customType: 'move',
      val1: 10,
      desc: 'เดินหน้าตามจำนวนก้าวที่ระบุ เช่น 10 ก้าว, 20 ก้าว, 40 ก้าว',
    },
    {
      id: 'm_goto_custom',
      category: 'motion',
      name: 'ไปที่ x, y (ระบุพิกัด)',
      code: 'goto:0,0',
      color: 'bg-blue-600',
      customType: 'goto',
      val1: 0,
      val2: 0,
      desc: 'ระบุตัวเลขพิกัด x (-200 ถึง 200) และ y (-120 ถึง 120)',
    },
    {
      id: 'm_turn_cw_custom',
      category: 'motion',
      name: 'หมุนตามเข็ม (ระบุองศา)',
      code: 'turn:90',
      color: 'bg-blue-600',
      customType: 'turn_cw',
      val1: 90,
      desc: 'หมุนตามเข็มนาฬิกา ระบุตัวเลของศา เช่น 90°, 45°, 60°',
    },
    {
      id: 'm_turn_ccw_custom',
      category: 'motion',
      name: 'หมุนทวนเข็ม (ระบุองศา)',
      code: 'turn:-90',
      color: 'bg-blue-600',
      customType: 'turn_ccw',
      val1: 90,
      desc: 'หมุนทวนเข็มนาฬิกา ระบุตัวเลของศา เช่น 90°, 45°, 60°',
    },
    { id: 'm_goto_center', category: 'motion', name: 'ไปที่ x: 0 y: 0 (จุดกึ่งกลาง)', code: 'goto:0,0', color: 'bg-blue-600', desc: 'กลับจุดศูนย์กลางเวที' },
    { id: 'm_goto_random', category: 'motion', name: 'ไปที่ ตำแหน่งสุ่ม (Random)', code: 'goto:random', color: 'bg-blue-600', desc: 'สุ่มพิกัดบนเวที' },
    { id: 'm_point_right', category: 'motion', name: 'หันไปในทิศทาง (90)° [ขวา]', code: 'point:90', color: 'bg-blue-600', desc: 'หันหน้าไปทางขวา' },
    { id: 'm_point_up', category: 'motion', name: 'หันไปในทิศทาง (0)° [บน]', code: 'point:0', color: 'bg-blue-600', desc: 'หันหน้าชี้ขึ้นบน' },
    { id: 'm_bounce', category: 'motion', name: 'ถ้าชนขอบให้สะท้อนกลับ', code: 'bounce', color: 'bg-blue-600', desc: 'กลับหลังหันเมื่อชนขอบ' },

    // 🟢 Pen Blocks - Includes Custom Color Picker
    {
      id: 'p_custom_color',
      category: 'pen',
      name: 'กำหนดสีปากกาเอง (เลือกสี)',
      code: 'set_color:#2563eb',
      color: 'bg-emerald-600',
      customType: 'custom_color',
      colorVal: '#2563eb',
      desc: 'เลือกสีปากกาเองตามใจชอบด้วยตัวเลือกสี Color Picker',
    },
    { id: 'p_down', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600', desc: 'เริ่มวาดเส้นเมื่อเคลื่อนที่' },
    { id: 'p_up', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600', desc: 'หยุดวาดเส้น' },
    { id: 'p_erase', category: 'pen', name: 'ลบทั้งหมด (Erase All)', code: 'erase_all', color: 'bg-emerald-600', desc: 'ล้างเส้นที่วาดทั้งหมด' },
    { id: 'p_color_blue', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีน้ำเงิน]', code: 'set_color:#2563eb', color: 'bg-emerald-600', desc: 'เปลี่ยนสีปากกา' },
    { id: 'p_color_red', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีแดง]', code: 'set_color:#dc2626', color: 'bg-emerald-600', desc: 'เปลี่ยนสีปากกา' },
    { id: 'p_color_green', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีเขียว]', code: 'set_color:#16a34a', color: 'bg-emerald-600', desc: 'เปลี่ยนสีปากกา' },
    { id: 'p_color_orange', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีส้ม]', code: 'set_color:#ea580c', color: 'bg-emerald-600', desc: 'เปลี่ยนสีปากกา' },
    { id: 'p_color_purple', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีม่วง]', code: 'set_color:#9333ea', color: 'bg-emerald-600', desc: 'เปลี่ยนสีปากกา' },
    { id: 'p_color_gold', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีเหลืองทอง]', code: 'set_color:#eab308', color: 'bg-emerald-600', desc: 'เปลี่ยนสีปากกา' },
    { id: 'p_color_rainbow', category: 'pen', name: 'สุ่มสีปากกาสายรุ้ง (Rainbow Color)', code: 'random_color', color: 'bg-emerald-600', desc: 'สุ่มสีสดใส' },
    { id: 'p_size4', category: 'pen', name: 'กำหนดขนาดปากกาเป็น (4)', code: 'set_size:4', color: 'bg-emerald-600', desc: 'ขนาดเส้นปานกลาง' },
    { id: 'p_size8', category: 'pen', name: 'กำหนดขนาดปากกาเป็น (8) [เส้นหนา]', code: 'set_size:8', color: 'bg-emerald-600', desc: 'ขนาดเส้นหนาพิเศษ' },

    // 🟡 Control & Repeat Loops - Parameterized and Editable
    {
      id: 'c_repeat_walk',
      category: 'control',
      name: 'ทำซ้ำ (เดินหน้า)',
      code: 'repeat_walk:5:10',
      color: 'bg-amber-600',
      customType: 'repeat_walk',
      val1: 5,
      val2: 10,
      desc: 'ทำซ้ำการเดินหน้าตามจำนวนรอบและระยะก้าว เช่น เดินหน้า 10 ก้าว จำนวน 5 รอบ',
    },
    {
      id: 'c_repeat_custom',
      category: 'control',
      name: 'ทำซ้ำ (ระบุจำนวนรอบ)',
      code: 'repeat:4',
      color: 'bg-amber-600',
      customType: 'repeat',
      val1: 4,
      desc: 'ระบุตัวเลขจำนวนรอบทำซ้ำ (วาดรูปหลายเหลี่ยม หรือทำซ้ำคำสั่งที่อยู่ถัดไป)',
    },
    { id: 'c_rep_square', category: 'control', name: 'ทำซ้ำ (4) รอบ [วาดสี่เหลี่ยมจัตุรัส]', code: 'repeat_square:4', color: 'bg-amber-600', desc: 'เดิน 80 ก้าว + เลี้ยว 90°' },
    { id: 'c_rep_triangle', category: 'control', name: 'ทำซ้ำ (3) รอบ [วาดสามเหลี่ยม]', code: 'repeat_triangle:3', color: 'bg-amber-600', desc: 'เดิน 90 ก้าว + เลี้ยว 120°' },
    { id: 'c_rep_circle', category: 'control', name: 'ทำซ้ำ (36) รอบ [วาดวงกลมเรขาคณิต]', code: 'repeat_circle:36', color: 'bg-amber-600', desc: 'เดิน 7 ก้าว + เลี้ยว 10°' },
    { id: 'c_rep_star', category: 'control', name: 'ทำซ้ำ (5) รอบ [วาดดาว 5 แฉก]', code: 'repeat_star:5', color: 'bg-amber-600', desc: 'วาดดาวเส้นไขว้ 144°' },
    { id: 'c_rep_pinwheel', category: 'control', name: 'ทำซ้ำ (8) รอบ [วาดกังหัน 8 ทิศ]', code: 'repeat_pinwheel:8', color: 'bg-amber-600', desc: 'ลวดลายแฉกดอกไม้' },
    { id: 'c_rep_spiral', category: 'control', name: 'ทำซ้ำ (18) รอบ [วาดก้นหอยสายรุ้ง]', code: 'repeat_spiral:18', color: 'bg-amber-600', desc: 'เกลียวก้นหอยสลับสีสายรุ้ง' },
    {
      id: 'c_wait_custom',
      category: 'control',
      name: 'รอ (ระบุวินาที)',
      code: 'wait:1000',
      color: 'bg-amber-600',
      customType: 'wait',
      val1: 1,
      desc: 'หน่วงเวลารอก่อนทำคำสั่งถัดไป (ระบุตัวเลขวินาที เช่น 0.5, 1, 2 วินาที)',
    },
    { id: 'c_wait', category: 'control', name: 'รอ (0.5) วินาที', code: 'wait:500', color: 'bg-amber-600', desc: 'หน่วงเวลาจังหวะโค้ด 0.5 วินาที' },
    { id: 'c_score', category: 'control', name: 'เปลี่ยน คะแนน เพิ่มขึ้น (10)', code: 'score:10', color: 'bg-amber-600', desc: 'สะสมแต้มคะแนน' },

    // 🟣 Looks & Sound
    { id: 'l_hide', category: 'looks', name: 'ซ่อนตัวละครแมว (Hide Sprite)', code: 'hide', color: 'bg-purple-600', desc: 'ซ่อนตัวละครแมวเพื่อไม่ให้บังภาพที่วาด' },
    { id: 'l_show', category: 'looks', name: 'แสดงตัวละครแมว (Show Sprite)', code: 'show', color: 'bg-purple-600', desc: 'แสดงตัวละครแมวกลับมาบนเวที' },
    { id: 'l_say_hello', category: 'looks', name: 'พูดว่า [สวัสดีครับ! มาเรียน Scratch กัน]', code: 'say:สวัสดีครับ! มาเรียน Scratch กัน', color: 'bg-purple-600', desc: 'แสดงกล่องคำพูด' },
    { id: 'l_say_done', category: 'looks', name: 'พูดว่า [เย้! โค้ดดิ้งสำเร็จแล้ว 🎉]', code: 'say:เย้! โค้ดดิ้งสำเร็จแล้ว 🎉', color: 'bg-purple-600', desc: 'แสดงกล่องคำพูด' },
    { id: 'l_costume', category: 'looks', name: 'สลับชุดตัวละครถัดไป (Next Costume)', code: 'next_costume', color: 'bg-purple-600', desc: 'ขยับท่าทางตัวละคร' },
    { id: 's_meow', category: 'control', name: 'เล่นเสียงเหมียว (Meow!)', code: 'sound_meow', color: 'bg-rose-500', desc: 'เล่นเสียงแมวส้ม' },
    { id: 's_chime', category: 'control', name: 'เล่นเสียงเวทมนตร์ (Chime!)', code: 'sound_chime', color: 'bg-rose-500', desc: 'เสียงกระดิ่งสำเร็จ' },

    // 🧠 Variables, Conditionals & Broadcast (ป.4/1, ป.5/2, ป.6/2)
    { id: 'v_read_ab', category: 'variables', name: 'อ่านค่าตัวแปร A และ B จากเวที', code: 'var_read_ab', color: 'bg-teal-600', desc: 'ดึงค่าตัวเลข A, B จากช่องรับค่าบนเวที' },
    { id: 'v_check_evenodd', category: 'variables', name: 'ถ้า (A mod 2 == 0) แสดง "เลขคู่" มิฉะนั้น "เลขคี่"', code: 'var_even_odd', color: 'bg-teal-600', desc: 'ตรวจสอบเงื่อนไขเลขคู่/คี่ (ป.5/2)' },
    { id: 'v_check_bmi', category: 'variables', name: 'ตรวจความสมส่วน (น้ำหนัก A กก. / ส่วนสูง B ซม.)', code: 'var_bmi_check', color: 'bg-teal-600', desc: 'คำนวณ BMI และจำแนกเกณฑ์สมส่วน (ป.5/2)' },
    { id: 'v_calc_lcm', category: 'variables', name: 'วนลูปหา ค.ร.น. (LCM) ของตัวแปร A และ B', code: 'var_lcm_loop', color: 'bg-teal-600', desc: 'ใช้ตัวแปร + ลูป + เงื่อนไข หา ค.ร.น. (ป.6/2)' },
    { id: 'v_broadcast_hello', category: 'variables', name: 'กระจายสัญญาณ (Broadcast "ภารกิจสำเร็จ!")', code: 'broadcast:ภารกิจสำเร็จ!', color: 'bg-amber-500', desc: 'ส่งสารสื่อสารไปยังตัวละครอื่น (ป.4/1)' },
  ];

  // Presets with rich, diverse geometry and logic/variables
  const loadPreset = (
    presetName:
      | 'square'
      | 'triangle'
      | 'hexagon'
      | 'star'
      | 'circle'
      | 'pinwheel'
      | 'house'
      | 'spiral'
      | 'intro'
      | 'evenodd'
      | 'bodycheck'
      | 'lcm'
      | 'broadcast'
  ) => {
    setActivePreset(presetName);
    resetStage();
    if (presetName === 'square') {
      setScriptBlocks([
        { id: 'p_sq1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_sq2', category: 'pen', name: 'ลบทั้งหมด (Erase All)', code: 'erase_all', color: 'bg-emerald-600' },
        { id: 'p_sq3', category: 'motion', name: 'ไปที่ x: -40 y: 40', code: 'goto:-40,40', color: 'bg-blue-600', customType: 'goto', val1: -40, val2: 40 },
        { id: 'p_sq4', category: 'motion', name: 'หันไปในทิศทาง (90)° [ขวา]', code: 'point:90', color: 'bg-blue-600' },
        { id: 'p_sq5', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีน้ำเงิน]', code: 'set_color:#2563eb', color: 'bg-emerald-600' },
        { id: 'p_sq6', category: 'pen', name: 'กำหนดขนาดปากกาเป็น (5)', code: 'set_size:5', color: 'bg-emerald-600' },
        { id: 'p_sq7', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
        { id: 'p_sq8', category: 'control', name: 'ทำซ้ำ (4) รอบ', code: 'repeat:4', color: 'bg-amber-600', customType: 'repeat', val1: 4 },
        { id: 'p_sq9', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
        { id: 'p_sq10', category: 'looks', name: 'ซ่อนตัวละครแมว (Hide Sprite)', code: 'hide', color: 'bg-purple-600' },
        { id: 'p_sq11', category: 'looks', name: 'พูดว่า [วาดสี่เหลี่ยมจัตุรัส 4 ด้านสำเร็จแล้ว! 🎉]', code: 'say:วาดสี่เหลี่ยมจัตุรัส 4 ด้านสำเร็จแล้ว! 🎉', color: 'bg-purple-600' },
      ]);
    } else if (presetName === 'triangle') {
      setScriptBlocks([
        { id: 'p_tr1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_tr2', category: 'pen', name: 'ลบทั้งหมด (Erase All)', code: 'erase_all', color: 'bg-emerald-600' },
        { id: 'p_tr3', category: 'motion', name: 'ไปที่ x: -45 y: -26', code: 'goto:-45,-26', color: 'bg-blue-600', customType: 'goto', val1: -45, val2: -26 },
        { id: 'p_tr4', category: 'motion', name: 'หันไปในทิศทาง (30)° [เฉียงขึ้นขวา]', code: 'point:30', color: 'bg-blue-600' },
        { id: 'p_tr5', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีเขียว]', code: 'set_color:#16a34a', color: 'bg-emerald-600' },
        { id: 'p_tr6', category: 'pen', name: 'กำหนดขนาดปากกาเป็น (5)', code: 'set_size:5', color: 'bg-emerald-600' },
        { id: 'p_tr7', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
        { id: 'p_tr8', category: 'control', name: 'ทำซ้ำ (3) รอบ [วาดสามเหลี่ยม]', code: 'repeat_triangle:3', color: 'bg-amber-600' },
        { id: 'p_tr9', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
        { id: 'p_tr10', category: 'looks', name: 'ซ่อนตัวละครแมว (Hide Sprite)', code: 'hide', color: 'bg-purple-600' },
        { id: 'p_tr11', category: 'looks', name: 'พูดว่า [วาดสามเหลี่ยมด้านเท่า 3 มุมสำเร็จ! 🔺]', code: 'say:วาดสามเหลี่ยมด้านเท่า 3 มุมสำเร็จ! 🔺', color: 'bg-purple-600' },
      ]);
    } else if (presetName === 'hexagon') {
      setScriptBlocks([
        { id: 'p_hx1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_hx2', category: 'pen', name: 'ลบทั้งหมด (Erase All)', code: 'erase_all', color: 'bg-emerald-600' },
        { id: 'p_hx3', category: 'motion', name: 'ไปที่ x: -25 y: 43', code: 'goto:-25,43', color: 'bg-blue-600', customType: 'goto', val1: -25, val2: 43 },
        { id: 'p_hx4', category: 'motion', name: 'หันไปในทิศทาง (90)° [ขวา]', code: 'point:90', color: 'bg-blue-600' },
        { id: 'p_hx5', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีส้ม]', code: 'set_color:#ea580c', color: 'bg-emerald-600' },
        { id: 'p_hx6', category: 'pen', name: 'กำหนดขนาดปากกาเป็น (4)', code: 'set_size:4', color: 'bg-emerald-600' },
        { id: 'p_hx7', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
        { id: 'p_hx8', category: 'control', name: 'ทำซ้ำ (6) รอบ', code: 'repeat:6', color: 'bg-amber-600', customType: 'repeat', val1: 6 },
        { id: 'p_hx9', category: 'motion', name: 'ก้าว (50) ก้าว', code: 'move:50', color: 'bg-blue-600', customType: 'move', val1: 50 },
        { id: 'p_hx10', category: 'motion', name: 'หมุนตามเข็ม (60) องศา', code: 'turn:60', color: 'bg-blue-600', customType: 'turn_cw', val1: 60 },
        { id: 'p_hx11', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
        { id: 'p_hx12', category: 'looks', name: 'ซ่อนตัวละครแมว (Hide Sprite)', code: 'hide', color: 'bg-purple-600' },
        { id: 'p_hx13', category: 'looks', name: 'พูดว่า [วาดหกเหลี่ยมรังผึ้ง 6 ด้านสำเร็จ! ⬡]', code: 'say:วาดหกเหลี่ยมรังผึ้ง 6 ด้านสำเร็จ! ⬡', color: 'bg-purple-600' },
      ]);
    } else if (presetName === 'star') {
      setScriptBlocks([
        { id: 'p_st1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_st2', category: 'pen', name: 'ลบทั้งหมด (Erase All)', code: 'erase_all', color: 'bg-emerald-600' },
        { id: 'p_st3', category: 'motion', name: 'ไปที่ x: -37 y: 12', code: 'goto:-37,12', color: 'bg-blue-600', customType: 'goto', val1: -37, val2: 12 },
        { id: 'p_st4', category: 'motion', name: 'หันไปในทิศทาง (90)° [ขวา]', code: 'point:90', color: 'bg-blue-600' },
        { id: 'p_st5', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีเหลืองทอง]', code: 'set_color:#eab308', color: 'bg-emerald-600' },
        { id: 'p_st6', category: 'pen', name: 'กำหนดขนาดปากกาเป็น (4)', code: 'set_size:4', color: 'bg-emerald-600' },
        { id: 'p_st7', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
        { id: 'p_st8', category: 'control', name: 'ทำซ้ำ (5) รอบ [วาดดาว 5 แฉก]', code: 'repeat_star:5', color: 'bg-amber-600' },
        { id: 'p_st9', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
        { id: 'p_st10', category: 'looks', name: 'ซ่อนตัวละครแมว (Hide Sprite)', code: 'hide', color: 'bg-purple-600' },
        { id: 'p_st11', category: 'control', name: 'เล่นเสียงเวทมนตร์ (Chime!)', code: 'sound_chime', color: 'bg-rose-500' },
        { id: 'p_st12', category: 'looks', name: 'พูดว่า [วาดดาว 5 แฉกสำเร็จแล้ว! ⭐]', code: 'say:วาดดาว 5 แฉกสำเร็จแล้ว! ⭐', color: 'bg-purple-600' },
      ]);
    } else if (presetName === 'circle') {
      setScriptBlocks([
        { id: 'p_c1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_c2', category: 'pen', name: 'ลบทั้งหมด (Erase All)', code: 'erase_all', color: 'bg-emerald-600' },
        { id: 'p_c3', category: 'motion', name: 'ไปที่ x: 0 y: 40', code: 'goto:0,40', color: 'bg-blue-600', customType: 'goto', val1: 0, val2: 40 },
        { id: 'p_c4', category: 'motion', name: 'หันไปในทิศทาง (90)° [ขวา]', code: 'point:90', color: 'bg-blue-600' },
        { id: 'p_c5', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีม่วง]', code: 'set_color:#9333ea', color: 'bg-emerald-600' },
        { id: 'p_c6', category: 'pen', name: 'กำหนดขนาดปากกาเป็น (4)', code: 'set_size:4', color: 'bg-emerald-600' },
        { id: 'p_c7', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
        { id: 'p_c8', category: 'control', name: 'ทำซ้ำ (36) รอบ [วาดวงกลมเรขาคณิต]', code: 'repeat_circle:36', color: 'bg-amber-600' },
        { id: 'p_c9', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
        { id: 'p_c10', category: 'looks', name: 'ซ่อนตัวละครแมว (Hide Sprite)', code: 'hide', color: 'bg-purple-600' },
        { id: 'p_c11', category: 'looks', name: 'พูดว่า [วาดวงกลม 360 องศาสำเร็จแล้ว! ⭕]', code: 'say:วาดวงกลม 360 องศาสำเร็จแล้ว! ⭕', color: 'bg-purple-600' },
      ]);
    } else if (presetName === 'pinwheel') {
      setScriptBlocks([
        { id: 'p_pw1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_pw2', category: 'pen', name: 'ลบทั้งหมด (Erase All)', code: 'erase_all', color: 'bg-emerald-600' },
        { id: 'p_pw3', category: 'motion', name: 'ไปที่ x: 0 y: 0', code: 'goto:0,0', color: 'bg-blue-600', customType: 'goto', val1: 0, val2: 0 },
        { id: 'p_pw4', category: 'motion', name: 'หันไปในทิศทาง (0)° [บน]', code: 'point:0', color: 'bg-blue-600' },
        { id: 'p_pw5', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีแดง]', code: 'set_color:#dc2626', color: 'bg-emerald-600' },
        { id: 'p_pw6', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
        { id: 'p_pw7', category: 'control', name: 'ทำซ้ำ (8) รอบ [วาดกังหัน 8 ทิศ]', code: 'repeat_pinwheel:8', color: 'bg-amber-600' },
        { id: 'p_pw8', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
        { id: 'p_pw9', category: 'looks', name: 'ซ่อนตัวละครแมว (Hide Sprite)', code: 'hide', color: 'bg-purple-600' },
        { id: 'p_pw10', category: 'control', name: 'เล่นเสียงเวทมนตร์ (Chime!)', code: 'sound_chime', color: 'bg-rose-500' },
      ]);
    } else if (presetName === 'house') {
      setScriptBlocks([
        { id: 'p_hs1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_hs2', category: 'pen', name: 'ลบทั้งหมด (Erase All)', code: 'erase_all', color: 'bg-emerald-600' },
        { id: 'p_hs3', category: 'pen', name: 'กำหนดขนาดปากกาเป็น (4)', code: 'set_size:4', color: 'bg-emerald-600' },
        { id: 'p_hs4', category: 'motion', name: 'ไปที่ x: -45 y: 20', code: 'goto:-45,20', color: 'bg-blue-600', customType: 'goto', val1: -45, val2: 20 },
        { id: 'p_hs5', category: 'motion', name: 'หันไปในทิศทาง (90)° [ขวา]', code: 'point:90', color: 'bg-blue-600' },
        { id: 'p_hs6', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีน้ำเงิน]', code: 'set_color:#2563eb', color: 'bg-emerald-600' },
        { id: 'p_hs7', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
        { id: 'p_hs8', category: 'control', name: 'ทำซ้ำ (4) รอบ', code: 'repeat:4', color: 'bg-amber-600', customType: 'repeat', val1: 4 },
        { id: 'p_hs9', category: 'motion', name: 'ก้าว (90) ก้าว', code: 'move:90', color: 'bg-blue-600', customType: 'move', val1: 90 },
        { id: 'p_hs10', category: 'motion', name: 'หมุนตามเข็ม (90) องศา', code: 'turn:90', color: 'bg-blue-600', customType: 'turn_cw', val1: 90 },
        { id: 'p_hs11', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
        { id: 'p_hs12', category: 'motion', name: 'ไปที่ x: -55 y: 20', code: 'goto:-55,20', color: 'bg-blue-600', customType: 'goto', val1: -55, val2: 20 },
        { id: 'p_hs13', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีแดง]', code: 'set_color:#dc2626', color: 'bg-emerald-600' },
        { id: 'p_hs14', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
        { id: 'p_hs15', category: 'motion', name: 'ไปที่ x: 0 y: 80', code: 'goto:0,80', color: 'bg-blue-600', customType: 'goto', val1: 0, val2: 80 },
        { id: 'p_hs16', category: 'motion', name: 'ไปที่ x: 55 y: 20', code: 'goto:55,20', color: 'bg-blue-600', customType: 'goto', val1: 55, val2: 20 },
        { id: 'p_hs17', category: 'motion', name: 'ไปที่ x: -55 y: 20', code: 'goto:-55,20', color: 'bg-blue-600', customType: 'goto', val1: -55, val2: 20 },
        { id: 'p_hs18', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
        { id: 'p_hs19', category: 'motion', name: 'ไปที่ x: -15 y: -70', code: 'goto:-15,-70', color: 'bg-blue-600', customType: 'goto', val1: -15, val2: -70 },
        { id: 'p_hs20', category: 'pen', name: 'ตั้งค่าสีปากกาเป็น [สีส้ม]', code: 'set_color:#ea580c', color: 'bg-emerald-600' },
        { id: 'p_hs21', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
        { id: 'p_hs22', category: 'motion', name: 'ไปที่ x: -15 y: -25', code: 'goto:-15,-25', color: 'bg-blue-600', customType: 'goto', val1: -15, val2: -25 },
        { id: 'p_hs23', category: 'motion', name: 'ไปที่ x: 15 y: -25', code: 'goto:15,-25', color: 'bg-blue-600', customType: 'goto', val1: 15, val2: -25 },
        { id: 'p_hs24', category: 'motion', name: 'ไปที่ x: 15 y: -70', code: 'goto:15,-70', color: 'bg-blue-600', customType: 'goto', val1: 15, val2: -70 },
        { id: 'p_hs25', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
        { id: 'p_hs26', category: 'looks', name: 'ซ่อนตัวละครแมว (Hide Sprite)', code: 'hide', color: 'bg-purple-600' },
        { id: 'p_hs27', category: 'control', name: 'เล่นเสียงเวทมนตร์ (Chime!)', code: 'sound_chime', color: 'bg-rose-500' },
        { id: 'p_hs28', category: 'looks', name: 'พูดว่า [สร้างบ้านในฝันด้วยพิกัด (x, y) สำเร็จ! 🏠]', code: 'say:สร้างบ้านในฝันด้วยพิกัด (x, y) สำเร็จ! 🏠', color: 'bg-purple-600' },
      ]);
    } else if (presetName === 'spiral') {
      setScriptBlocks([
        { id: 'p_sp1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_sp2', category: 'pen', name: 'ลบทั้งหมด (Erase All)', code: 'erase_all', color: 'bg-emerald-600' },
        { id: 'p_sp3', category: 'motion', name: 'ไปที่ x: 0 y: 0', code: 'goto:0,0', color: 'bg-blue-600', customType: 'goto', val1: 0, val2: 0 },
        { id: 'p_sp4', category: 'motion', name: 'หันไปในทิศทาง (0)° [บน]', code: 'point:0', color: 'bg-blue-600' },
        { id: 'p_sp5', category: 'pen', name: 'กำหนดขนาดปากกาเป็น (4)', code: 'set_size:4', color: 'bg-emerald-600' },
        { id: 'p_sp6', category: 'pen', name: 'จรดปากกา (Pen Down)', code: 'pen_down', color: 'bg-emerald-600' },
        { id: 'p_sp7', category: 'control', name: 'ทำซ้ำ (18) รอบ [วาดก้นหอยสายรุ้ง]', code: 'repeat_spiral:18', color: 'bg-amber-600' },
        { id: 'p_sp8', category: 'pen', name: 'ยกปากกา (Pen Up)', code: 'pen_up', color: 'bg-emerald-600' },
        { id: 'p_sp9', category: 'looks', name: 'ซ่อนตัวละครแมว (Hide Sprite)', code: 'hide', color: 'bg-purple-600' },
        { id: 'p_sp10', category: 'control', name: 'เล่นเสียงเวทมนตร์ (Chime!)', code: 'sound_chime', color: 'bg-rose-500' },
        { id: 'p_sp11', category: 'looks', name: 'พูดว่า [วาดก้นหอยสายรุ้งสำเร็จแล้ว! 🌀]', code: 'say:วาดก้นหอยสายรุ้งสำเร็จแล้ว! 🌀', color: 'bg-purple-600' },
      ]);
    } else if (presetName === 'intro') {
      setScriptBlocks([
        { id: 'p_in1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_in2', category: 'motion', name: 'ไปที่ x: 0 y: 0 (จุดกึ่งกลาง)', code: 'goto:0,0', color: 'bg-blue-600' },
        { id: 'p_in3', category: 'motion', name: 'เคลื่อนที่ (40) ก้าว', code: 'move:40', color: 'bg-blue-600' },
        { id: 'p_in4', category: 'looks', name: 'พูดว่า [ยินดีต้อนรับสู่โลกวิทยาการคำนวณ!]', code: 'say:ยินดีต้อนรับสู่โลกวิทยาการคำนวณ!', color: 'bg-purple-600' },
        { id: 'p_in5', category: 'control', name: 'เล่นเสียงเหมียว (Meow!)', code: 'sound_meow', color: 'bg-rose-500' },
        { id: 'p_in6', category: 'control', name: 'เปลี่ยน คะแนน เพิ่มขึ้น (10)', code: 'score:10', color: 'bg-amber-600' },
      ]);
    } else if (presetName === 'evenodd') {
      setInputValA(17);
      setScriptBlocks([
        { id: 'p_eo1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_eo2', category: 'motion', name: 'ไปที่ x: 0 y: 0 (จุดกึ่งกลาง)', code: 'goto:0,0', color: 'bg-blue-600' },
        { id: 'p_eo3', category: 'variables', name: 'อ่านค่าตัวแปร A และ B จากเวที', code: 'var_read_ab', color: 'bg-teal-600' },
        { id: 'p_eo4', category: 'variables', name: 'ถ้า (A mod 2 == 0) แสดง "เลขคู่" มิฉะนั้น "เลขคี่"', code: 'var_even_odd', color: 'bg-teal-600' },
        { id: 'p_eo5', category: 'control', name: 'เล่นเสียงเวทมนตร์ (Chime!)', code: 'sound_chime', color: 'bg-rose-500' },
      ]);
    } else if (presetName === 'bodycheck') {
      setInputValA(38);
      setInputValB(140);
      setScriptBlocks([
        { id: 'p_bm1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_bm2', category: 'motion', name: 'ไปที่ x: 0 y: 0 (จุดกึ่งกลาง)', code: 'goto:0,0', color: 'bg-blue-600' },
        { id: 'p_bm3', category: 'variables', name: 'อ่านค่าตัวแปร A และ B จากเวที', code: 'var_read_ab', color: 'bg-teal-600' },
        { id: 'p_bm4', category: 'variables', name: 'ตรวจความสมส่วน (น้ำหนัก A กก. / ส่วนสูง B ซม.)', code: 'var_bmi_check', color: 'bg-teal-600' },
        { id: 'p_bm5', category: 'control', name: 'เปลี่ยน คะแนน เพิ่มขึ้น (10)', code: 'score:10', color: 'bg-amber-600' },
      ]);
    } else if (presetName === 'lcm') {
      setInputValA(4);
      setInputValB(6);
      setScriptBlocks([
        { id: 'p_lc1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_lc2', category: 'motion', name: 'ไปที่ x: 0 y: 0 (จุดกึ่งกลาง)', code: 'goto:0,0', color: 'bg-blue-600' },
        { id: 'p_lc3', category: 'variables', name: 'อ่านค่าตัวแปร A และ B จากเวที', code: 'var_read_ab', color: 'bg-teal-600' },
        { id: 'p_lc4', category: 'variables', name: 'วนลูปหา ค.ร.น. (LCM) ของตัวแปร A และ B', code: 'var_lcm_loop', color: 'bg-teal-600' },
        { id: 'p_lc5', category: 'control', name: 'เล่นเสียงเวทมนตร์ (Chime!)', code: 'sound_chime', color: 'bg-rose-500' },
      ]);
    } else if (presetName === 'broadcast') {
      setScriptBlocks([
        { id: 'p_bc1', category: 'events', name: 'เมื่อคลิก ธงเขียว', code: 'start', color: 'bg-amber-500' },
        { id: 'p_bc2', category: 'motion', name: 'ไปที่ x: -40 y: 0', code: 'goto:-40,0', color: 'bg-blue-600', customType: 'goto', val1: -40, val2: 0 },
        { id: 'p_bc3', category: 'looks', name: 'พูดว่า [สวัสดีเพื่อน! กำลังส่งสัญญาณ Broadcast...]', code: 'say:สวัสดีเพื่อน! กำลังส่งสัญญาณ Broadcast...', color: 'bg-purple-600' },
        { id: 'p_bc4', category: 'variables', name: 'กระจายสัญญาณ (Broadcast "ภารกิจสำเร็จ!")', code: 'broadcast:ภารกิจสำเร็จ!', color: 'bg-amber-500' },
        { id: 'p_bc5', category: 'motion', name: 'ก้าว (60) ก้าว', code: 'move:60', color: 'bg-blue-600', customType: 'move', val1: 60 },
        { id: 'p_bc6', category: 'control', name: 'เล่นเสียงเหมียว (Meow!)', code: 'sound_meow', color: 'bg-rose-500' },
      ]);
    }
  };

  const playMeowSound = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(450, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.15);
      osc.frequency.exponentialRampToValueAtTime(350, audioCtx.currentTime + 0.35);

      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start();
      osc.stop(audioCtx.currentTime + 0.36);
    } catch {
      // Audio fallback
    }
  };

  const playChimeSound = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + idx * 0.08);
        gain.gain.setValueAtTime(0.12, audioCtx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + idx * 0.08 + 0.25);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + idx * 0.08);
        osc.stop(audioCtx.currentTime + idx * 0.08 + 0.26);
      });
    } catch {
      // Audio fallback
    }
  };

  // Dedicated Canvas Renderer
  const drawStage = useCallback(
    (
      trails: PenTrail[],
      pos: { x: number; y: number; dir: number; costume: number },
      penDown: boolean,
      color: string,
      size: number,
      spriteHidden: boolean = false
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const centerX = w / 2;
      const centerY = h / 2;

      // 1. Clear background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);

      // 2. Subtle Grid background
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // 3. Coordinate Axes
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, centerY);
      ctx.lineTo(w, centerY);
      ctx.moveTo(centerX, 0);
      ctx.lineTo(centerX, h);
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText('(0, 0)', centerX + 4, centerY - 6);
      ctx.fillText('x: 200', w - 42, centerY - 6);
      ctx.fillText('x: -200', 8, centerY - 6);
      ctx.fillText('y: 120', centerX + 4, 18);
      ctx.fillText('y: -120', centerX + 4, h - 8);

      // 4. Draw Pen Trails (Scratch Y-up: canvasY = centerY - y)
      trails.forEach((trail) => {
        ctx.strokeStyle = trail.color || '#2563eb';
        ctx.lineWidth = trail.size || 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(centerX + trail.x1, centerY - trail.y1);
        ctx.lineTo(centerX + trail.x2, centerY - trail.y2);
        ctx.stroke();
      });

      // 4.5 Draw Goal Star Sprite if enabled
      if (goalEnabled) {
        const gx = centerX + goalPosRef.current.x;
        const gy = centerY - goalPosRef.current.y;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let pt = 0; pt < 10; pt++) {
          const radius = pt % 2 === 0 ? 13 : 6;
          const ang = (pt * Math.PI) / 5 - Math.PI / 2;
          const px = Math.cos(ang) * radius;
          const py = Math.sin(ang) * radius;
          if (pt === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#854d0e';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('GOAL', -14, 24);
        ctx.restore();
      }

      // 5. Draw Sprite (skip if hidden so drawing is 100% unobstructed)
      if (spriteHidden) return;

      const spriteCanvasX = centerX + pos.x;
      const spriteCanvasY = centerY - pos.y;

      ctx.save();
      ctx.translate(spriteCanvasX, spriteCanvasY);
      ctx.rotate(((pos.dir - 90) * Math.PI) / 180);

      // Pen tip indicator below cat
      if (penDown) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 18, Math.max(4, size), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Cat Face/Head circle
      ctx.fillStyle = '#f97316'; // Scratch orange
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();

      // Ears
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-13, -11);
      ctx.lineTo(-20, -25);
      ctx.lineTo(-5, -16);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(13, -11);
      ctx.lineTo(20, -25);
      ctx.lineTo(5, -16);
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-6, -3, 5, 0, Math.PI * 2);
      ctx.arc(6, -3, 5, 0, Math.PI * 2);
      ctx.fill();

      // Pupils
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-5, -3, 2.5, 0, Math.PI * 2);
      ctx.arc(7, -3, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Nose
      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.arc(0, 3, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Whiskers
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-10, 3);
      ctx.lineTo(-22, 1);
      ctx.moveTo(-10, 6);
      ctx.lineTo(-22, 7);
      ctx.moveTo(10, 3);
      ctx.lineTo(22, 1);
      ctx.moveTo(10, 6);
      ctx.lineTo(22, 7);
      ctx.stroke();

      ctx.restore();
    },
    [goalEnabled, goalPos]
  );

  const checkGoalCollision = useCallback(
    (x: number, y: number) => {
      if (!goalEnabled) return;
      const dist = Math.hypot(x - goalPosRef.current.x, y - goalPosRef.current.y);
      if (dist <= 28) {
        setGoalHitCount((c) => c + 1);
        setScore((prev) => prev + 10);
        playChimeSound();
        confetti({ particleCount: 35, spread: 55, origin: { y: 0.65 } });
        const nextX = Math.round((Math.random() * 240 - 120) / 10) * 10;
        const nextY = Math.round((Math.random() * 160 - 80) / 10) * 10;
        const nextGoal = { x: nextX, y: nextY };
        goalPosRef.current = nextGoal;
        setGoalPos(nextGoal);
        setSpeechBubble(`⭐ ชนเป้าหมาย GOAL แล้ว! +10 แต้ม`);
      }
    },
    [goalEnabled]
  );

  const resetStage = () => {
    penTrailsRef.current = [];
    spritePosRef.current = { x: -40, y: 40, dir: 90, costume: 0 };
    isPenDownRef.current = false;
    isSpriteHiddenRef.current = false;
    setSpritePos({ x: -40, y: 40, dir: 90, costume: 0 });
    setSpeechBubble('พร้อมรันสคริปต์ใหม่แล้ว!');
    setPenTrails([]);
    setIsPenDown(false);
    setIsSpriteHidden(false);
    setScore(0);
    setVarsHud({});
    setBroadcastMessage(null);
    setIsRunning(false);
    setActiveBlockId(null);
    drawStage([], { x: -40, y: 40, dir: 90, costume: 0 }, false, penColor, penSize, false);
  };

  // Run script with interactive animation and live pen trails
  const runScript = async () => {
    if (isRunning || scriptBlocks.length === 0) return;
    setIsRunning(true);
    setBroadcastMessage(null);

    // Show sprite at start of execution unless first block hides it
    isSpriteHiddenRef.current = false;
    setIsSpriteHidden(false);
    let lastExplicitVisibility: 'show' | 'hide' | null = null;

    let curX = spritePos.x;
    let curY = spritePos.y;
    let curDir = spritePos.dir;
    let penActive = isPenDownRef.current || isPenDown;
    let curColor = penColor;
    let curSize = penSize;

    for (let i = 0; i < scriptBlocks.length; i++) {
      const block = scriptBlocks[i];
      setActiveBlockId(block.id);

      // Brief pause between blocks for student to trace
      await new Promise((r) => setTimeout(r, 220));

      if (block.code === 'start') {
        setSpeechBubble('🚩 เริ่มรันโปรแกรมตามลำดับสคริปต์!');
        await new Promise((r) => setTimeout(r, 200));
      } else if (block.code === 'hide') {
        isSpriteHiddenRef.current = true;
        setIsSpriteHidden(true);
        lastExplicitVisibility = 'hide';
        drawStage(penTrailsRef.current, spritePosRef.current, penActive, curColor, curSize, true);
      } else if (block.code === 'show') {
        isSpriteHiddenRef.current = false;
        setIsSpriteHidden(false);
        lastExplicitVisibility = 'show';
        drawStage(penTrailsRef.current, spritePosRef.current, penActive, curColor, curSize, false);
      } else if (block.code.startsWith('move:')) {
        const steps = parseInt(block.code.split(':')[1], 10) || 40;
        const rad = (curDir * Math.PI) / 180;
        const nextX = Math.round(curX + steps * Math.sin(rad));
        const nextY = Math.round(curY + steps * Math.cos(rad));

        const clampedX = Math.max(-210, Math.min(210, nextX));
        const clampedY = Math.max(-140, Math.min(140, nextY));

        if (penActive) {
          const newTrail: PenTrail = {
            x1: curX,
            y1: curY,
            x2: clampedX,
            y2: clampedY,
            color: curColor,
            size: curSize,
          };
          penTrailsRef.current.push(newTrail);
          setPenTrails([...penTrailsRef.current]);
        }

        curX = clampedX;
        curY = clampedY;
        const newPos = { x: curX, y: curY, dir: curDir, costume: (spritePosRef.current.costume + 1) % 2 };
        spritePosRef.current = newPos;
        setSpritePos(newPos);
        checkGoalCollision(curX, curY);
        drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code.startsWith('turn:')) {
        const deg = parseInt(block.code.split(':')[1], 10) || 45;
        curDir = (curDir + deg) % 360;
        if (curDir < 0) curDir += 360;
        const newPos = { ...spritePosRef.current, dir: curDir };
        spritePosRef.current = newPos;
        setSpritePos(newPos);
        drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code.startsWith('point:')) {
        curDir = parseInt(block.code.split(':')[1], 10);
        if (isNaN(curDir)) curDir = 90;
        const newPos = { ...spritePosRef.current, dir: curDir };
        spritePosRef.current = newPos;
        setSpritePos(newPos);
        drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code.startsWith('goto:')) {
        const target = block.code.split(':')[1];
        let targetX = 0;
        let targetY = 0;

        if (target === 'random') {
          targetX = Math.round(Math.random() * 260 - 130);
          targetY = Math.round(Math.random() * 180 - 90);
        } else {
          const parts = target.split(',');
          targetX = parseInt(parts[0], 10);
          targetY = parseInt(parts[1], 10);
          if (isNaN(targetX)) targetX = 0;
          if (isNaN(targetY)) targetY = 0;
        }

        const clampedX = Math.max(-210, Math.min(210, targetX));
        const clampedY = Math.max(-140, Math.min(140, targetY));

        if (penActive) {
          const newTrail: PenTrail = {
            x1: curX,
            y1: curY,
            x2: clampedX,
            y2: clampedY,
            color: curColor,
            size: curSize,
          };
          penTrailsRef.current.push(newTrail);
          setPenTrails([...penTrailsRef.current]);
        }

        curX = clampedX;
        curY = clampedY;
        const newPos = { x: curX, y: curY, dir: curDir, costume: spritePosRef.current.costume };
        spritePosRef.current = newPos;
        setSpritePos(newPos);
        checkGoalCollision(curX, curY);
        drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code.startsWith('say:')) {
        const text = block.code.split(':')[1] || '';
        setSpeechBubble(text);
      } else if (block.code === 'pen_down') {
        penActive = true;
        isPenDownRef.current = true;
        setIsPenDown(true);
        drawStage(penTrailsRef.current, spritePosRef.current, true, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code === 'pen_up') {
        penActive = false;
        isPenDownRef.current = false;
        setIsPenDown(false);
        drawStage(penTrailsRef.current, spritePosRef.current, false, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code === 'erase_all') {
        penTrailsRef.current = [];
        setPenTrails([]);
        drawStage([], spritePosRef.current, penActive, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code.startsWith('set_color:')) {
        const hex = block.code.split(':')[1];
        if (hex) {
          curColor = hex;
          setPenColor(hex);
          drawStage(penTrailsRef.current, spritePosRef.current, penActive, curColor, curSize, isSpriteHiddenRef.current);
        }
      } else if (block.code === 'random_color') {
        const randomHex = PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)].hex;
        curColor = randomHex;
        setPenColor(randomHex);
        drawStage(penTrailsRef.current, spritePosRef.current, penActive, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code.startsWith('set_size:')) {
        const sz = parseInt(block.code.split(':')[1], 10) || 5;
        curSize = sz;
        setPenSize(sz);
        drawStage(penTrailsRef.current, spritePosRef.current, penActive, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code.startsWith('repeat_walk:')) {
        // Repeat walk: walk steps count times (e.g. เดินหน้า 10 ก้าว จำนวน 5 รอบ)
        const parts = block.code.split(':');
        const count = parseInt(parts[1], 10) || 5;
        const steps = parseInt(parts[2], 10) || 10;

        for (let s = 0; s < count; s++) {
          const rad = (curDir * Math.PI) / 180;
          const nx = Math.max(-210, Math.min(210, Math.round(curX + steps * Math.sin(rad))));
          const ny = Math.max(-140, Math.min(140, Math.round(curY + steps * Math.cos(rad))));

          if (penActive) {
            const newTrail: PenTrail = {
              x1: curX,
              y1: curY,
              x2: nx,
              y2: ny,
              color: curColor,
              size: curSize,
            };
            penTrailsRef.current.push(newTrail);
            setPenTrails([...penTrailsRef.current]);
          }

          curX = nx;
          curY = ny;
          const newPos = { x: curX, y: curY, dir: curDir, costume: s % 2 };
          spritePosRef.current = newPos;
          setSpritePos(newPos);
          checkGoalCollision(curX, curY);
          drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
          await new Promise((r) => setTimeout(r, 200));
        }
      } else if (block.code.startsWith('repeat:')) {
        // Parameterized Repeat: ONLY consume consecutive loopable body blocks (move, turn, point, wait, next_costume, random_color, set_size)
        // Stops immediately before pen_up, pen_down, erase_all, say, hide, show, sound_, score, goto, repeat, start
        const count = parseInt(block.code.split(':')[1], 10) || 4;
        const remaining = scriptBlocks.slice(i + 1);
        const loopActions: ProgramBlock[] = [];
        for (const sub of remaining) {
          const isLoopable =
            sub.code.startsWith('move:') ||
            sub.code.startsWith('turn:') ||
            sub.code.startsWith('point:') ||
            sub.code.startsWith('wait:') ||
            sub.code === 'next_costume' ||
            sub.code === 'random_color' ||
            sub.code.startsWith('set_size:');
          if (!isLoopable) break;
          loopActions.push(sub);
          if (loopActions.length >= 5) break;
        }

        if (loopActions.length > 0) {
          let fx = curX;
          let fy = curY;
          for (let loopIdx = 0; loopIdx < count; loopIdx++) {
            for (const subBlock of loopActions) {
              setActiveBlockId(subBlock.id);
              await new Promise((r) => setTimeout(r, 150));

              if (subBlock.code.startsWith('move:')) {
                const steps = parseInt(subBlock.code.split(':')[1], 10) || 10;
                const rad = (curDir * Math.PI) / 180;
                fx = Math.max(-210, Math.min(210, fx + steps * Math.sin(rad)));
                fy = Math.max(-140, Math.min(140, fy + steps * Math.cos(rad)));
                const nx = Math.round(fx);
                const ny = Math.round(fy);
                if (penActive) {
                  penTrailsRef.current.push({ x1: curX, y1: curY, x2: nx, y2: ny, color: curColor, size: curSize });
                  setPenTrails([...penTrailsRef.current]);
                }
                curX = nx;
                curY = ny;
              } else if (subBlock.code.startsWith('turn:')) {
                const deg = parseInt(subBlock.code.split(':')[1], 10) || 45;
                curDir = (curDir + deg) % 360;
                if (curDir < 0) curDir += 360;
              } else if (subBlock.code.startsWith('point:')) {
                curDir = parseInt(subBlock.code.split(':')[1], 10) || 90;
              } else if (subBlock.code === 'random_color') {
                curColor = PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)].hex;
                setPenColor(curColor);
              } else if (subBlock.code.startsWith('set_size:')) {
                curSize = parseInt(subBlock.code.split(':')[1], 10) || 5;
                setPenSize(curSize);
              } else if (subBlock.code.startsWith('wait:')) {
                const ms = parseInt(subBlock.code.split(':')[1], 10) || 200;
                await new Promise((r) => setTimeout(r, Math.min(ms, 1000)));
              }

              const newPos = { x: curX, y: curY, dir: curDir, costume: loopIdx % 2 };
              spritePosRef.current = newPos;
              setSpritePos(newPos);
              checkGoalCollision(curX, curY);
              drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
            }
          }
          i += loopActions.length;
        } else {
          // Standalone repeat N block draws an accurate N-sided regular polygon (e.g. repeat:4 -> 80x80 closed square)
          const turnAngle = 360 / Math.max(1, count);
          const sideLength = count === 4 ? 80 : count >= 20 ? 12 : count >= 10 ? 25 : count >= 6 ? 50 : 75;
          let fx = curX;
          let fy = curY;

          for (let s = 0; s < count; s++) {
            const rad = (curDir * Math.PI) / 180;
            fx = Math.max(-210, Math.min(210, fx + sideLength * Math.sin(rad)));
            fy = Math.max(-140, Math.min(140, fy + sideLength * Math.cos(rad)));
            const nx = Math.round(fx);
            const ny = Math.round(fy);

            if (penActive) {
              const newTrail: PenTrail = {
                x1: curX,
                y1: curY,
                x2: nx,
                y2: ny,
                color: curColor,
                size: curSize,
              };
              penTrailsRef.current.push(newTrail);
              setPenTrails([...penTrailsRef.current]);
            }

            curX = nx;
            curY = ny;
            curDir = (curDir + turnAngle) % 360;
            if (curDir < 0) curDir += 360;
            const newPos = { x: curX, y: curY, dir: Math.round(curDir), costume: s % 2 };
            spritePosRef.current = newPos;
            setSpritePos(newPos);
            checkGoalCollision(curX, curY);
            drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
            await new Promise((r) => setTimeout(r, Math.max(40, Math.min(240, 900 / count))));
          }
        }
      } else if (block.code === 'repeat_square:4') {
        // Repeat 4: Move 80 steps, turn 90° to form a complete closed square
        const sideLength = 80;
        let fx = curX;
        let fy = curY;
        for (let s = 0; s < 4; s++) {
          const rad = (curDir * Math.PI) / 180;
          fx += sideLength * Math.sin(rad);
          fy += sideLength * Math.cos(rad);
          const nx = Math.round(fx);
          const ny = Math.round(fy);

          if (penActive) {
            const newTrail: PenTrail = {
              x1: curX,
              y1: curY,
              x2: nx,
              y2: ny,
              color: curColor,
              size: curSize,
            };
            penTrailsRef.current.push(newTrail);
            setPenTrails([...penTrailsRef.current]);
          }

          curX = nx;
          curY = ny;
          curDir = (curDir + 90) % 360;
          const newPos = { x: curX, y: curY, dir: curDir, costume: s % 2 };
          spritePosRef.current = newPos;
          setSpritePos(newPos);
          drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
          await new Promise((r) => setTimeout(r, 240));
        }
      } else if (block.code === 'repeat_triangle:3') {
        // Repeat 3: Move 90, turn 120
        const sideLength = 90;
        let fx = curX;
        let fy = curY;
        for (let s = 0; s < 3; s++) {
          const rad = (curDir * Math.PI) / 180;
          fx += sideLength * Math.sin(rad);
          fy += sideLength * Math.cos(rad);
          const nx = Math.round(fx);
          const ny = Math.round(fy);

          if (penActive) {
            const newTrail: PenTrail = {
              x1: curX,
              y1: curY,
              x2: nx,
              y2: ny,
              color: curColor,
              size: curSize,
            };
            penTrailsRef.current.push(newTrail);
            setPenTrails([...penTrailsRef.current]);
          }

          curX = nx;
          curY = ny;
          curDir = (curDir + 120) % 360;
          const newPos = { x: curX, y: curY, dir: curDir, costume: s % 2 };
          spritePosRef.current = newPos;
          setSpritePos(newPos);
          drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
          await new Promise((r) => setTimeout(r, 240));
        }
      } else if (block.code === 'repeat_star:5') {
        // Repeat 5: 5-pointed star (length 75, turn 144°)
        const length = 75;
        let fx = curX;
        let fy = curY;
        for (let s = 0; s < 5; s++) {
          const rad = (curDir * Math.PI) / 180;
          fx += length * Math.sin(rad);
          fy += length * Math.cos(rad);
          const nx = Math.round(fx);
          const ny = Math.round(fy);

          if (penActive) {
            const newTrail: PenTrail = {
              x1: curX,
              y1: curY,
              x2: nx,
              y2: ny,
              color: curColor,
              size: curSize,
            };
            penTrailsRef.current.push(newTrail);
            setPenTrails([...penTrailsRef.current]);
          }

          curX = nx;
          curY = ny;
          curDir = (curDir + 144) % 360;
          const newPos = { x: curX, y: curY, dir: curDir, costume: s % 2 };
          spritePosRef.current = newPos;
          setSpritePos(newPos);
          drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
          await new Promise((r) => setTimeout(r, 200));
        }
      } else if (block.code === 'repeat_circle:36') {
        // Repeat 36: Circle (step 7, turn 10°)
        let fx = curX;
        let fy = curY;
        for (let s = 0; s < 36; s++) {
          const rad = (curDir * Math.PI) / 180;
          fx += 7 * Math.sin(rad);
          fy += 7 * Math.cos(rad);
          const nx = Math.round(fx);
          const ny = Math.round(fy);

          if (penActive) {
            const newTrail: PenTrail = {
              x1: curX,
              y1: curY,
              x2: nx,
              y2: ny,
              color: curColor,
              size: curSize,
            };
            penTrailsRef.current.push(newTrail);
            setPenTrails([...penTrailsRef.current]);
          }

          curX = nx;
          curY = ny;
          curDir = (curDir + 10) % 360;
          const newPos = { x: curX, y: curY, dir: curDir, costume: s % 2 };
          spritePosRef.current = newPos;
          setSpritePos(newPos);
          drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
          await new Promise((r) => setTimeout(r, 30));
        }
      } else if (block.code === 'repeat_pinwheel:8') {
        // Repeat 8: Pinwheel (step 55, turn 135°)
        let fx = curX;
        let fy = curY;
        for (let s = 0; s < 8; s++) {
          const rad = (curDir * Math.PI) / 180;
          fx += 55 * Math.sin(rad);
          fy += 55 * Math.cos(rad);
          const nx = Math.round(fx);
          const ny = Math.round(fy);

          if (penActive) {
            const newTrail: PenTrail = {
              x1: curX,
              y1: curY,
              x2: nx,
              y2: ny,
              color: curColor,
              size: curSize,
            };
            penTrailsRef.current.push(newTrail);
            setPenTrails([...penTrailsRef.current]);
          }

          curX = nx;
          curY = ny;
          curDir = (curDir + 135) % 360;
          const newPos = { x: curX, y: curY, dir: curDir, costume: s % 2 };
          spritePosRef.current = newPos;
          setSpritePos(newPos);
          drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
          await new Promise((r) => setTimeout(r, 150));
        }
      } else if (block.code === 'repeat_spiral:18') {
        // Repeat 18: Rainbow Spiral
        let fx = curX;
        let fy = curY;
        for (let s = 0; s < 18; s++) {
          const stepLen = 10 + s * 4;
          const rad = (curDir * Math.PI) / 180;
          fx = Math.max(-210, Math.min(210, fx + stepLen * Math.sin(rad)));
          fy = Math.max(-130, Math.min(130, fy + stepLen * Math.cos(rad)));
          const nx = Math.round(fx);
          const ny = Math.round(fy);
          curColor = PRESET_COLORS[s % PRESET_COLORS.length].hex;
          setPenColor(curColor);

          if (penActive) {
            penTrailsRef.current.push({
              x1: curX,
              y1: curY,
              x2: nx,
              y2: ny,
              color: curColor,
              size: curSize,
            });
            setPenTrails([...penTrailsRef.current]);
          }

          curX = nx;
          curY = ny;
          curDir = (curDir + 60) % 360;
          const newPos = { x: curX, y: curY, dir: curDir, costume: s % 2 };
          spritePosRef.current = newPos;
          setSpritePos(newPos);
          drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
          await new Promise((r) => setTimeout(r, 85));
        }
      } else if (block.code.startsWith('score:')) {
        const pts = parseInt(block.code.split(':')[1], 10) || 10;
        setScore((prev) => prev + pts);
        confetti({ particleCount: 25, spread: 50, origin: { y: 0.7 } });
      } else if (block.code === 'sound_meow') {
        playMeowSound();
      } else if (block.code === 'sound_chime') {
        playChimeSound();
      } else if (block.code === 'next_costume') {
        const newPos = { ...spritePosRef.current, costume: (spritePosRef.current.costume + 1) % 2 };
        spritePosRef.current = newPos;
        setSpritePos(newPos);
        drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code === 'bounce') {
        curDir = (curDir + 180) % 360;
        const newPos = { ...spritePosRef.current, dir: curDir };
        spritePosRef.current = newPos;
        setSpritePos(newPos);
        drawStage(penTrailsRef.current, newPos, penActive, curColor, curSize, isSpriteHiddenRef.current);
      } else if (block.code.startsWith('wait:')) {
        const ms = parseInt(block.code.split(':')[1], 10) || 500;
        setSpeechBubble(`⏳ รอ ${(ms / 1000).toFixed(1)} วินาที...`);
        await new Promise((r) => setTimeout(r, ms));
      } else if (block.code === 'var_read_ab') {
        setVarsHud({ A: inputValA, B: inputValB });
        setSpeechBubble(`📥 รับค่าตัวแปร A = ${inputValA}, B = ${inputValB}`);
      } else if (block.code === 'var_even_odd') {
        const modVal = Math.abs(inputValA) % 2;
        const resultLabel = modVal === 0 ? 'เลขคู่ (Even)' : 'เลขคี่ (Odd)';
        setVarsHud({ A: inputValA, 'A mod 2': modVal, ผลลัพธ์: resultLabel });
        setSpeechBubble(`🔢 ${inputValA} mod 2 = ${modVal} -> เป็น "${resultLabel}"!`);
      } else if (block.code === 'var_bmi_check') {
        const heightM = Math.max(0.5, inputValB / 100);
        const bmi = Number((inputValA / (heightM * heightM)).toFixed(1));
        const status = bmi < 18.5 ? 'ผอม (ควรเพิ่มสารอาหาร)' : bmi < 23 ? 'สมส่วนดีมาก!' : 'น้ำหนักเกินเกณฑ์';
        setVarsHud({ 'น้ำหนัก (A)': `${inputValA} kg`, 'ส่วนสูง (B)': `${inputValB} cm`, BMI: bmi, สถานะ: status });
        setSpeechBubble(`⚖️ ค่า BMI = ${bmi} -> เกณฑ์: ${status}`);
      } else if (block.code === 'var_lcm_loop') {
        const a = Math.max(1, Math.abs(inputValA));
        const b = Math.max(1, Math.abs(inputValB));
        let lcm = Math.max(a, b);
        let guard = 0;
        while (!(lcm % a === 0 && lcm % b === 0) && guard < 2000) {
          if (guard < 12) {
            setVarsHud({ A: a, B: b, 'กำลังตรวจ lcm': lcm, สถานะ: 'หารยังไม่ลงตัวทั้งคู่' });
            await new Promise((r) => setTimeout(r, 120));
          }
          lcm += 1;
          guard += 1;
        }
        setVarsHud({ A: a, B: b, 'ค.ร.น. (LCM)': lcm, จำนวนรอบลูป: guard + 1 });
        setSpeechBubble(`🧮 ค.ร.น. ของ ${a} และ ${b} คือ ${lcm} (วนลูป ${guard + 1} รอบ)!`);
      } else if (block.code.startsWith('broadcast:')) {
        const msg = block.code.split(':')[1] || 'สัญญาณ';
        setBroadcastMessage(`📡 หุ่นยนต์ผู้ช่วยได้รับสาร "${msg}" แล้ว และตอบรับทันที!`);
        setSpeechBubble(`📢 Broadcast: "${msg}"`);
      }
    }

    // Auto-hide cat after drawing finishes so it never obscures the artwork (unless script explicitly ended with "show")
    if (autoHideAfterDraw && penTrailsRef.current.length > 0 && lastExplicitVisibility !== 'show') {
      isSpriteHiddenRef.current = true;
      setIsSpriteHidden(true);
    }

    setActiveBlockId(null);
    setIsRunning(false);
    addPoints(25);
    onComplete();
    confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 } });
    drawStage(penTrailsRef.current, spritePosRef.current, penActive, curColor, curSize, isSpriteHiddenRef.current);
  };

  const addBlockToScript = (block: ProgramBlock) => {
    if (isRunning) return;
    const newBlock: ProgramBlock = {
      ...block,
      id: Math.random().toString(),
    };

    if (block.customType === 'goto') {
      newBlock.val1 = paletteInputs.gotoX;
      newBlock.val2 = paletteInputs.gotoY;
      newBlock.code = `goto:${paletteInputs.gotoX},${paletteInputs.gotoY}`;
      newBlock.name = `ไปที่ x: ${paletteInputs.gotoX} y: ${paletteInputs.gotoY}`;
    } else if (block.customType === 'turn_cw') {
      newBlock.val1 = paletteInputs.turnCwDeg;
      newBlock.code = `turn:${paletteInputs.turnCwDeg}`;
      newBlock.name = `หมุนตามเข็ม (${paletteInputs.turnCwDeg}) องศา`;
    } else if (block.customType === 'turn_ccw') {
      newBlock.val1 = paletteInputs.turnCcwDeg;
      newBlock.code = `turn:-${paletteInputs.turnCcwDeg}`;
      newBlock.name = `หมุนทวนเข็ม (${paletteInputs.turnCcwDeg}) องศา`;
    } else if (block.customType === 'repeat_walk') {
      newBlock.val1 = paletteInputs.repeatCount;
      newBlock.val2 = paletteInputs.repeatWalkSteps;
      newBlock.code = `repeat_walk:${paletteInputs.repeatCount}:${paletteInputs.repeatWalkSteps}`;
      newBlock.name = `ทำซ้ำ (${paletteInputs.repeatCount}) รอบ (เดิน ${paletteInputs.repeatWalkSteps} ก้าว)`;
    } else if (block.customType === 'repeat') {
      newBlock.val1 = paletteInputs.repeatCount;
      newBlock.code = `repeat:${paletteInputs.repeatCount}`;
      newBlock.name = `ทำซ้ำ (${paletteInputs.repeatCount}) รอบ`;
    } else if (block.customType === 'move') {
      newBlock.val1 = paletteInputs.moveSteps;
      newBlock.code = `move:${paletteInputs.moveSteps}`;
      newBlock.name = `ก้าว (${paletteInputs.moveSteps}) ก้าว`;
    } else if (block.customType === 'wait') {
      const sec = paletteInputs.waitSec > 0 ? paletteInputs.waitSec : 1;
      newBlock.val1 = sec;
      newBlock.code = `wait:${Math.round(sec * 1000)}`;
      newBlock.name = `รอ (${sec}) วินาที`;
    } else if (block.customType === 'custom_color') {
      newBlock.colorVal = paletteInputs.penColorCustom;
      newBlock.code = `set_color:${paletteInputs.penColorCustom}`;
      newBlock.name = `ตั้งค่าสีปากกาเป็น [${paletteInputs.penColorCustom}]`;
    }

    setScriptBlocks((prev) => [...prev, newBlock]);
  };

  const updateScriptBlockParams = (index: number, val1?: number, val2?: number) => {
    if (isRunning) return;
    setScriptBlocks((prev) => {
      const next = [...prev];
      const b = { ...next[index] };
      if (val1 !== undefined) b.val1 = val1;
      if (val2 !== undefined) b.val2 = val2;

      if (b.customType === 'goto') {
        const x = b.val1 ?? 0;
        const y = b.val2 ?? 0;
        b.code = `goto:${x},${y}`;
        b.name = `ไปที่ x: ${x} y: ${y}`;
      } else if (b.customType === 'turn_cw') {
        const deg = b.val1 ?? 90;
        b.code = `turn:${deg}`;
        b.name = `หมุนตามเข็ม (${deg}) องศา`;
      } else if (b.customType === 'turn_ccw') {
        const deg = b.val1 ?? 90;
        b.code = `turn:-${deg}`;
        b.name = `หมุนทวนเข็ม (${deg}) องศา`;
      } else if (b.customType === 'repeat_walk') {
        const count = b.val1 ?? 5;
        const steps = b.val2 ?? 10;
        b.code = `repeat_walk:${count}:${steps}`;
        b.name = `ทำซ้ำ (${count}) รอบ (เดิน ${steps} ก้าว)`;
      } else if (b.customType === 'repeat') {
        const count = b.val1 ?? 4;
        b.code = `repeat:${count}`;
        b.name = `ทำซ้ำ (${count}) รอบ`;
      } else if (b.customType === 'move') {
        const steps = b.val1 ?? 10;
        b.code = `move:${steps}`;
        b.name = `ก้าว (${steps}) ก้าว`;
      } else if (b.customType === 'wait') {
        const sec = val1 !== undefined && val1 > 0 ? val1 : 1;
        b.val1 = sec;
        b.code = `wait:${Math.round(sec * 1000)}`;
        b.name = `รอ (${sec}) วินาที`;
      }

      next[index] = b;
      return next;
    });
  };

  const updateScriptBlockColor = (index: number, newColor: string) => {
    if (isRunning) return;
    setScriptBlocks((prev) => {
      const next = [...prev];
      const b = { ...next[index] };
      b.colorVal = newColor;
      b.code = `set_color:${newColor}`;
      b.name = `ตั้งค่าสีปากกาเป็น [${newColor}]`;
      next[index] = b;
      return next;
    });
  };

  const removeScriptBlock = (index: number) => {
    if (isRunning) return;
    setScriptBlocks((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Redraw on canvas on any component render or state change
  useEffect(() => {
    drawStage(penTrailsRef.current, spritePos, isPenDown, penColor, penSize, isSpriteHidden);
  }, [drawStage, spritePos, penTrails, isPenDown, penColor, penSize, isSpriteHidden]);

  const filteredBlocks = availableBlocks.filter((b) => {
    if (selectedCategory === 'all') return true;
    return b.category === selectedCategory;
  });

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-sm">
      {/* Header with Project Presets */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-6 border-b border-slate-100 dark:border-slate-800 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
              สตูดิโอเขียนโปรแกรมแบบบล็อก
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500 font-medium">สพฐ. / สสวท. ว 4.2</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1">
            Scratch Visual Programming Studio 🐱
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
            ต่อบล็อกคำสั่งควบคุมตัวละครแมวส้ม วาดภาพเรขาคณิตด้วยปากกาหลากสี ลูปทำซ้ำ และระบบพิกัด x, y
          </p>
        </div>

        {/* Project Presets Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl">
            <span className="text-[11px] font-semibold text-slate-500 px-2">พรีเซ็ตตัวอย่าง:</span>
            <button
              type="button"
              onClick={() => loadPreset('square')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'square'
                  ? 'bg-indigo-600 text-white shadow-md ring-2 ring-indigo-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>⏹️ สี่เหลี่ยม (Loop 4)</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('triangle')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'triangle'
                  ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>🔺 สามเหลี่ยม</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('hexagon')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'hexagon'
                  ? 'bg-orange-600 text-white shadow-md ring-2 ring-orange-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-orange-700 dark:text-orange-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>⬡ หกเหลี่ยม</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('star')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'star'
                  ? 'bg-amber-600 text-white shadow-md ring-2 ring-amber-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-amber-700 dark:text-amber-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>⭐ ดาว 5 แฉก</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('circle')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'circle'
                  ? 'bg-purple-600 text-white shadow-md ring-2 ring-purple-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-purple-700 dark:text-purple-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>⭕ วงกลม (Loop 36)</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('pinwheel')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'pinwheel'
                  ? 'bg-rose-600 text-white shadow-md ring-2 ring-rose-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-rose-700 dark:text-rose-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>🌸 กังหัน 8 ทิศ</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('house')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'house'
                  ? 'bg-sky-600 text-white shadow-md ring-2 ring-sky-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>🏠 บ้านในฝัน</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('spiral')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'spiral'
                  ? 'bg-teal-600 text-white shadow-md ring-2 ring-teal-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>🌀 ก้นหอยสายรุ้ง</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('intro')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'intro'
                  ? 'bg-slate-800 text-white shadow-md ring-2 ring-slate-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>👋 ทักทาย</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('evenodd')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'evenodd'
                  ? 'bg-teal-700 text-white shadow-md ring-2 ring-teal-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>🔢 เลขคู่/คี่ (ป.5/2)</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('bodycheck')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'bodycheck'
                  ? 'bg-cyan-700 text-white shadow-md ring-2 ring-cyan-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-cyan-700 dark:text-cyan-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>⚖️ สมส่วนร่างกาย (ป.5/2)</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('lcm')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'lcm'
                  ? 'bg-violet-700 text-white shadow-md ring-2 ring-violet-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-violet-700 dark:text-violet-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>🧮 หา ค.ร.น. (ป.6/2)</span>
            </button>
            <button
              type="button"
              onClick={() => loadPreset('broadcast')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activePreset === 'broadcast'
                  ? 'bg-amber-700 text-white shadow-md ring-2 ring-amber-400 scale-[1.02]'
                  : 'bg-white dark:bg-slate-700 text-amber-700 dark:text-amber-300 shadow-sm hover:brightness-105'
              }`}
            >
              <span>📡 Broadcast (ป.4/1)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Preset Code Explanation Banner */}
      {(() => {
        const exp = SCRATCH_PRESET_EXPLANATIONS[activePreset] || SCRATCH_PRESET_EXPLANATIONS.square;
        return (
          <div className="mt-4 p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 text-xs text-slate-700 dark:text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-2.5">
              <span className="p-1.5 rounded-xl bg-indigo-600 text-white shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-indigo-900 dark:text-indigo-200">
                    คำอธิบายโค้ดตัวอย่าง: {exp.title}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-indigo-200/60 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300 font-medium text-[11px]">
                    {exp.concept}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 text-[11px] sm:text-xs mt-1 leading-relaxed">
                  {exp.explanation}
                </p>
              </div>
            </div>

            <div className="shrink-0 text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-800/50 font-medium">
              💡 {exp.tip}
            </div>
          </div>
        );
      })()}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Scratch Stage Canvas + Pen Color Selector */}
        <div className="lg:col-span-6 flex flex-col items-center space-y-4">
          {/* Stage Controls Header */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={runScript}
                disabled={isRunning || scriptBlocks.length === 0}
                className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                title="คลิกธงเขียวเพื่อรันโปรแกรม"
              >
                <Flag className="w-4 h-4 fill-white" />
                <span>รันโปรแกรม</span>
              </button>
              <button
                type="button"
                onClick={resetStage}
                className="p-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-md active:scale-95 cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                title="หยุดและรีเซ็ตเวที"
              >
                <Octagon className="w-4 h-4 fill-white" />
                <span>รีเซ็ต</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  penTrailsRef.current = [];
                  setPenTrails([]);
                  drawStage([], spritePos, isPenDown, penColor, penSize, isSpriteHidden);
                }}
                className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-all cursor-pointer flex items-center gap-1 text-xs font-semibold"
                title="ลบเฉพาะรอยวาด"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ลบรอยวาด</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextHidden = !isSpriteHidden;
                  isSpriteHiddenRef.current = nextHidden;
                  setIsSpriteHidden(nextHidden);
                  drawStage(penTrailsRef.current, spritePos, isPenDown, penColor, penSize, nextHidden);
                }}
                className={`p-2.5 rounded-xl transition-all cursor-pointer flex items-center gap-1 text-xs font-semibold border ${
                  isSpriteHidden
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                    : 'bg-slate-100 dark:bg-slate-800 border-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
                title="ซ่อนหรือแสดงตัวละครแมวเพื่อดูภาพที่วาดได้ชัดเจน"
              >
                {isSpriteHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{isSpriteHidden ? 'แสดงแมว' : 'ซ่อนแมว'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-sans font-bold text-[11px]">
                รอยวาด: {penTrails.length} เส้น
              </span>
              <span>X: {spritePos.x}</span>
              <span>Y: {spritePos.y}</span>
              <span>ทิศ: {spritePos.dir}°</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">แต้ม: {score}</span>
            </div>
          </div>

          {/* Auto-hide toggle indicator */}
          <div className="w-full max-w-[480px] flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
            <span>🐱 เมื่อวาดรูปเสร็จ ซ่อนตัวละครแมวอัตโนมัติ (ไม่บังภาพ)</span>
            <button
              type="button"
              onClick={() => setAutoHideAfterDraw((prev) => !prev)}
              className={`px-2.5 py-0.5 rounded-lg font-bold transition-colors cursor-pointer ${
                autoHideAfterDraw
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {autoHideAfterDraw ? 'เปิดอยู่' : 'ปิด'}
            </button>
          </div>

          {/* Interactive Canvas Viewport */}
          <div className="relative w-full max-w-[480px] aspect-[480/320] rounded-3xl border-2 border-slate-300 dark:border-slate-700 shadow-lg overflow-hidden bg-white">
            <canvas
              ref={canvasRef}
              width={480}
              height={320}
              className="w-full h-full block"
            />

            {/* Speech bubble overlay */}
            {speechBubble && (
              <div className="absolute top-4 left-6 max-w-[280px] p-3 rounded-2xl bg-white border border-slate-300 shadow-xl text-xs text-slate-800 font-bold animate-in fade-in zoom-in duration-200">
                {speechBubble}
                <div className="absolute -bottom-2 left-6 w-3 h-3 bg-white border-b border-r border-slate-300 transform rotate-45" />
              </div>
            )}

            {/* Second Sprite Broadcast Receiver badge */}
            {broadcastMessage && (
              <div className="absolute bottom-3 right-3 max-w-[260px] p-2.5 rounded-xl bg-amber-50 border border-amber-300 shadow-md text-[11px] text-amber-950 font-bold flex items-center gap-2">
                <span>🤖</span>
                <span>{broadcastMessage}</span>
              </div>
            )}
          </div>

          {/* Interactive Variables & Input HUD (for ป.4/1, ป.5/2, ป.6/2 logic scripts) */}
          <div className="w-full max-w-[480px] p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-teal-900 dark:text-teal-200">
                🎛️ ตัวแปร &amp; ช่องรับค่า (Variables &amp; Input):
              </span>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                  <span>A:</span>
                  <input
                    type="number"
                    value={inputValA}
                    disabled={isRunning}
                    onChange={(e) => setInputValA(parseInt(e.target.value, 10) || 0)}
                    className="w-14 px-1.5 py-0.5 rounded bg-white border border-teal-300 font-bold text-center text-xs"
                  />
                </label>
                <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                  <span>B:</span>
                  <input
                    type="number"
                    value={inputValB}
                    disabled={isRunning}
                    onChange={(e) => setInputValB(parseInt(e.target.value, 10) || 0)}
                    className="w-14 px-1.5 py-0.5 rounded bg-white border border-teal-300 font-bold text-center text-xs"
                  />
                </label>
              </div>
            </div>
            {Object.keys(varsHud).length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {Object.entries(varsHud).map(([k, v]) => (
                  <div
                    key={k}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-700 font-mono text-[11px]"
                  >
                    <span className="text-slate-500">{k}: </span>
                    <strong className="text-teal-700 dark:text-teal-300">{v}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Goal Target & AI Vision Bridge Controls */}
          <div className="w-full max-w-[480px] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* Goal Target Collision Card */}
            <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                  <span>เป้าหมาย ⭐ ({goalHitCount} ครั้ง)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setGoalEnabled((v) => !v)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                    goalEnabled ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {goalEnabled ? 'เปิดอยู่' : 'ปิด'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                <span>พิกัด ({goalPos.x}, {goalPos.y})</span>
                <button
                  type="button"
                  onClick={() => {
                    const nextX = Math.round((Math.random() * 240 - 120) / 10) * 10;
                    const nextY = Math.round((Math.random() * 160 - 80) / 10) * 10;
                    const next = { x: nextX, y: nextY };
                    goalPosRef.current = next;
                    setGoalPos(next);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-white border border-amber-300 text-amber-800 font-bold cursor-pointer"
                >
                  สุ่มย้าย ⭐
                </button>
              </div>
            </div>

            {/* Kids AI Studio Vision Sensor Trigger */}
            <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1">
                  <Brain className="w-3.5 h-3.5 text-indigo-600" />
                  <span>AI Vision Bridge</span>
                </span>
                <span className="text-[10px] text-indigo-600 font-semibold">
                  {bridgeMeta?.hasBundle ? 'พร้อมใช้' : 'ยังไม่เชื่อม'}
                </span>
              </div>

              {bridgeMeta?.hasBundle ? (
                <div className="flex flex-wrap gap-1.5">
                  <label className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>ส่งภาพสั่งแมว</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        if (!bridgeModelRef.current) await loadScratchAiBridgeModel();
                        if (!bridgeModelRef.current) return;
                        const sample = await extractSampleFromImageFile(f);
                        const pred = await predictWithTfjsModel(bridgeModelRef.current, {
                          features: sample.features,
                          dataUrl: sample.dataUrl,
                        });
                        const idx = Math.max(0, bridgeMeta.classes.findIndex((c) => c.id === pred.predictedClassId));
                        const stepDir = idx === 0 ? 40 : idx === 1 ? -30 : 25;
                        const nextX = Math.max(-210, Math.min(210, spritePosRef.current.x + stepDir));
                        const nextPos = { ...spritePosRef.current, x: nextX, costume: (spritePosRef.current.costume + 1) % 2 };
                        spritePosRef.current = nextPos;
                        setSpritePos(nextPos);
                        checkGoalCollision(nextPos.x, nextPos.y);
                        setScore((s) => s + 5);
                        setSpeechBubble(`🤖 AI เห็น "${pred.predictedClassName}" (${pred.confidence}%)!`);
                        setAiVisionFeedback(`${pred.predictedClassName} (${pred.confidence}%)`);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      if (isAiCamOpen) {
                        if (aiStreamRef.current) {
                          aiStreamRef.current.getTracks().forEach((t) => t.stop());
                          aiStreamRef.current = null;
                        }
                        setIsAiCamOpen(false);
                        return;
                      }
                      try {
                        const s = await navigator.mediaDevices.getUserMedia({ video: true });
                        aiStreamRef.current = s;
                        setIsAiCamOpen(true);
                        setTimeout(() => {
                          if (aiVideoRef.current) {
                            aiVideoRef.current.srcObject = s;
                            void aiVideoRef.current.play();
                          }
                        }, 60);
                      } catch {
                        setAiVisionFeedback('เปิดกล้องไม่ได้');
                      }
                    }}
                    className="px-2 py-1 rounded-lg bg-white border border-indigo-300 text-indigo-700 text-[10px] font-bold cursor-pointer"
                  >
                    <Camera className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <p className="text-[10px] text-slate-500">เทรนโมเดลใน Kids AI Studio เพื่อสั่งการตัวละครแมวด้วยภาพจริง</p>
              )}

              {aiVisionFeedback && (
                <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  ✓ {aiVisionFeedback}
                </div>
              )}

              {isAiCamOpen && bridgeMeta?.hasBundle && (
                <div className="space-y-1">
                  <video ref={aiVideoRef} className="w-full h-24 object-cover rounded-lg bg-slate-900" muted playsInline />
                  <button
                    type="button"
                    onClick={async () => {
                      const v = aiVideoRef.current;
                      if (!v || !bridgeModelRef.current) return;
                      const c = document.createElement('canvas');
                      c.width = 96;
                      c.height = 96;
                      const cx = c.getContext('2d');
                      if (!cx) return;
                      cx.drawImage(v, 0, 0, 96, 96);
                      const sample = extractSampleFromCanvas(c);
                      const pred = await predictWithTfjsModel(bridgeModelRef.current, {
                        features: sample.features,
                        dataUrl: sample.dataUrl,
                        canvasOrVideo: c,
                      });
                      const nextX = Math.max(-210, Math.min(210, spritePosRef.current.x + 30));
                      const nextPos = { ...spritePosRef.current, x: nextX, costume: (spritePosRef.current.costume + 1) % 2 };
                      spritePosRef.current = nextPos;
                      setSpritePos(nextPos);
                      checkGoalCollision(nextPos.x, nextPos.y);
                      setSpeechBubble(`📸 AI เห็น "${pred.predictedClassName}" (${pred.confidence}%)`);
                      setAiVisionFeedback(`${pred.predictedClassName} (${pred.confidence}%)`);
                    }}
                    className="w-full py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                  >
                    จับภาพสั่งงานแมว
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Dedicated Pen Color & Size Toolbar */}
          <div className="w-full max-w-[480px] p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-indigo-500" />
                <span>เลือกสีปากกา (Pen Color Palette):</span>
              </span>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/20"
                  style={{ backgroundColor: penColor }}
                />
                <span className="font-mono text-[11px] text-slate-500">{penColor}</span>
              </div>
            </div>

            {/* Quick Color Swatches */}
            <div className="flex items-center justify-between gap-1.5 overflow-x-auto py-1">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => {
                    setPenColor(c.hex);
                    // Also inject into active script if not running
                  }}
                  className={`w-7 h-7 rounded-full transition-transform active:scale-90 cursor-pointer flex items-center justify-center border-2 ${
                    penColor === c.hex ? 'border-slate-900 dark:border-white scale-110 shadow-md' : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={`เลือกสี${c.label}`}
                />
              ))}
              <button
                type="button"
                onClick={() => {
                  const randomHex = PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)].hex;
                  setPenColor(randomHex);
                }}
                className="px-2 py-1 rounded-lg text-[10px] font-bold bg-gradient-to-r from-red-500 via-green-500 to-blue-500 text-white cursor-pointer hover:opacity-90 transition-opacity"
                title="สุ่มสีรุ้ง"
              >
                สุ่มสี
              </button>
            </div>

            {/* Pen Size & Status Indicator */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span>ขนาดปากกา:</span>
                <div className="flex items-center gap-1">
                  {[2, 4, 8].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setPenSize(sz)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold cursor-pointer transition-colors ${
                        penSize === sz
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      {sz}px
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px]">สถานะ:</span>
                <span className={`font-bold text-[11px] ${isPenDown ? 'text-emerald-600' : 'text-slate-400'}`}>
                  {isPenDown ? '● จรดปากกา' : '○ ยกปากกา'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Block Script Editor & Palette */}
        <div className="lg:col-span-6 space-y-5">
          {/* Category Tabs for Palette */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-500" />
                <span>คลังบล็อกคำสั่ง (คลิก + เพื่อเพิ่มในสคริปต์)</span>
              </span>
              <span className="text-[11px] text-slate-400 font-normal">
                {filteredBlocks.length} บล็อก
              </span>
            </div>

            <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-3">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                ทั้งหมด
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('events')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  selectedCategory === 'events'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-700'
                }`}
              >
                🚩 เหตุการณ์
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('motion')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  selectedCategory === 'motion'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700'
                }`}
              >
                🔵 เคลื่อนที่
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('pen')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  selectedCategory === 'pen'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-700'
                }`}
              >
                🟢 ปากกา &amp; สี
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('control')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  selectedCategory === 'control'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-700'
                }`}
              >
                🟡 ทำซ้ำ (Loop)
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('looks')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  selectedCategory === 'looks'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-purple-600 hover:bg-purple-50 dark:hover:bg-slate-700'
                }`}
              >
                🟣 พูด &amp; เสียง
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategory('variables')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  selectedCategory === 'variables'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-teal-600 hover:bg-teal-50 dark:hover:bg-slate-700'
                }`}
              >
                🧠 ตัวแปร &amp; เงื่อนไข
              </button>
            </div>

            {/* Palette Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[235px] overflow-y-auto pr-1 scrollbar-thin">
              {filteredBlocks.map((b) => {
                if (b.customType === 'goto') {
                  return (
                    <div
                      key={b.id}
                      className={`p-2 rounded-xl text-white text-xs font-mono font-medium flex items-center justify-between shadow-sm ${b.color}`}
                      title={b.desc || b.name}
                    >
                      <div className="flex items-center gap-1">
                        <span>ไปที่ x:</span>
                        <input
                          type="number"
                          value={paletteInputs.gotoX}
                          onChange={(e) =>
                            setPaletteInputs((prev) => ({
                              ...prev,
                              gotoX: parseInt(e.target.value) || 0,
                            }))
                          }
                          onClick={(e) => e.stopPropagation()}
                          className="w-12 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                        />
                        <span>y:</span>
                        <input
                          type="number"
                          value={paletteInputs.gotoY}
                          onChange={(e) =>
                            setPaletteInputs((prev) => ({
                              ...prev,
                              gotoY: parseInt(e.target.value) || 0,
                            }))
                          }
                          onClick={(e) => e.stopPropagation()}
                          className="w-12 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => addBlockToScript(b)}
                        disabled={isRunning}
                        className="p-1 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-all cursor-pointer ml-1 shrink-0"
                        title="เพิ่มลงในสคริปต์"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  );
                }

                if (b.customType === 'turn_cw') {
                  return (
                    <div
                      key={b.id}
                      className={`p-2 rounded-xl text-white text-xs font-mono font-medium flex items-center justify-between shadow-sm ${b.color}`}
                      title={b.desc || b.name}
                    >
                      <div className="flex items-center gap-1 truncate">
                        <span>หมุนตามเข็ม ↻</span>
                        <input
                          type="number"
                          value={paletteInputs.turnCwDeg}
                          onChange={(e) =>
                            setPaletteInputs((prev) => ({
                              ...prev,
                              turnCwDeg: parseInt(e.target.value) || 0,
                            }))
                          }
                          onClick={(e) => e.stopPropagation()}
                          className="w-14 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                        />
                        <span>°</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => addBlockToScript(b)}
                        disabled={isRunning}
                        className="p-1 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-all cursor-pointer ml-1 shrink-0"
                        title="เพิ่มลงในสคริปต์"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  );
                }

                if (b.customType === 'turn_ccw') {
                  return (
                    <div
                      key={b.id}
                      className={`p-2 rounded-xl text-white text-xs font-mono font-medium flex items-center justify-between shadow-sm ${b.color}`}
                      title={b.desc || b.name}
                    >
                      <div className="flex items-center gap-1 truncate">
                        <span>หมุนทวนเข็ม ↺</span>
                        <input
                          type="number"
                          value={paletteInputs.turnCcwDeg}
                          onChange={(e) =>
                            setPaletteInputs((prev) => ({
                              ...prev,
                              turnCcwDeg: parseInt(e.target.value) || 0,
                            }))
                          }
                          onClick={(e) => e.stopPropagation()}
                          className="w-14 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                        />
                        <span>°</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => addBlockToScript(b)}
                        disabled={isRunning}
                        className="p-1 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-all cursor-pointer ml-1 shrink-0"
                        title="เพิ่มลงในสคริปต์"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  );
                }

                if (b.customType === 'repeat') {
                  return (
                    <div
                      key={b.id}
                      className={`p-2 rounded-xl text-white text-xs font-mono font-medium flex items-center justify-between shadow-sm ${b.color}`}
                      title={b.desc || b.name}
                    >
                      <div className="flex items-center gap-1 truncate">
                        <span>ทำซ้ำ</span>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={paletteInputs.repeatCount}
                          onChange={(e) =>
                            setPaletteInputs((prev) => ({
                              ...prev,
                              repeatCount: Math.max(1, parseInt(e.target.value) || 1),
                            }))
                          }
                          onClick={(e) => e.stopPropagation()}
                          className="w-12 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                        />
                        <span>รอบ</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => addBlockToScript(b)}
                        disabled={isRunning}
                        className="p-1 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-all cursor-pointer ml-1 shrink-0"
                        title="เพิ่มลงในสคริปต์"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  );
                }

                if (b.customType === 'custom_color') {
                  return (
                    <div
                      key={b.id}
                      className={`p-2 rounded-xl text-white text-xs font-mono font-medium flex items-center justify-between shadow-sm ${b.color}`}
                      title={b.desc || b.name}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span>กำหนดสีปากกา:</span>
                        <label className="relative flex items-center cursor-pointer">
                          <input
                            type="color"
                            value={paletteInputs.penColorCustom}
                            onChange={(e) =>
                              setPaletteInputs((prev) => ({
                                ...prev,
                                penColorCustom: e.target.value,
                              }))
                            }
                            onClick={(e) => e.stopPropagation()}
                            className="w-6 h-6 rounded-md border-2 border-white cursor-pointer shadow-sm p-0 bg-transparent"
                          />
                        </label>
                        <span className="font-mono text-[11px] opacity-90">{paletteInputs.penColorCustom}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => addBlockToScript(b)}
                        disabled={isRunning}
                        className="p-1 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-all cursor-pointer ml-1 shrink-0"
                        title="เพิ่มลงในสคริปต์"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  );
                }

                if (b.customType === 'repeat_walk') {
                  return (
                    <div
                      key={b.id}
                      className={`p-2 rounded-xl text-white text-xs font-mono font-medium flex items-center justify-between shadow-sm ${b.color}`}
                      title={b.desc || b.name}
                    >
                      <div className="flex items-center gap-1 text-[11px] truncate">
                        <span>ทำซ้ำ</span>
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={paletteInputs.repeatCount}
                          onChange={(e) =>
                            setPaletteInputs((prev) => ({
                              ...prev,
                              repeatCount: Math.max(1, parseInt(e.target.value) || 1),
                            }))
                          }
                          onClick={(e) => e.stopPropagation()}
                          className="w-10 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                        />
                        <span>รอบ (เดิน</span>
                        <input
                          type="number"
                          min="1"
                          max="150"
                          value={paletteInputs.repeatWalkSteps}
                          onChange={(e) =>
                            setPaletteInputs((prev) => ({
                              ...prev,
                              repeatWalkSteps: parseInt(e.target.value) || 0,
                            }))
                          }
                          onClick={(e) => e.stopPropagation()}
                          className="w-10 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                        />
                        <span>ก้าว)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => addBlockToScript(b)}
                        disabled={isRunning}
                        className="p-1 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-all cursor-pointer ml-1 shrink-0"
                        title="เพิ่มลงในสคริปต์"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  );
                }

                if (b.customType === 'move') {
                  return (
                    <div
                      key={b.id}
                      className={`p-2 rounded-xl text-white text-xs font-mono font-medium flex items-center justify-between shadow-sm ${b.color}`}
                      title={b.desc || b.name}
                    >
                      <div className="flex items-center gap-1 truncate">
                        <span>ก้าว</span>
                        <input
                          type="number"
                          min="1"
                          max="300"
                          value={paletteInputs.moveSteps}
                          onChange={(e) =>
                            setPaletteInputs((prev) => ({
                              ...prev,
                              moveSteps: parseInt(e.target.value) || 0,
                            }))
                          }
                          onClick={(e) => e.stopPropagation()}
                          className="w-14 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                        />
                        <span>ก้าว</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => addBlockToScript(b)}
                        disabled={isRunning}
                        className="p-1 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-all cursor-pointer ml-1 shrink-0"
                        title="เพิ่มลงในสคริปต์"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  );
                }

                if (b.customType === 'wait') {
                  return (
                    <div
                      key={b.id}
                      className={`p-2 rounded-xl text-white text-xs font-mono font-medium flex items-center justify-between shadow-sm ${b.color}`}
                      title={b.desc || b.name}
                    >
                      <div className="flex items-center gap-1 truncate">
                        <span>รอ</span>
                        <input
                          type="number"
                          step="0.5"
                          min="0.1"
                          max="60"
                          value={paletteInputs.waitSec}
                          onChange={(e) =>
                            setPaletteInputs((prev) => ({
                              ...prev,
                              waitSec: Math.max(0.1, parseFloat(e.target.value) || 0.1),
                            }))
                          }
                          onClick={(e) => e.stopPropagation()}
                          className="w-14 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                        />
                        <span>วินาที</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => addBlockToScript(b)}
                        disabled={isRunning}
                        className="p-1 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-all cursor-pointer ml-1 shrink-0"
                        title="เพิ่มลงในสคริปต์"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  );
                }

                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => addBlockToScript(b)}
                    disabled={isRunning}
                    className={`p-2.5 rounded-xl text-white text-xs font-mono font-medium text-left flex items-center justify-between transition-all hover:brightness-110 active:scale-95 shadow-sm disabled:opacity-50 cursor-pointer ${b.color}`}
                    title={b.desc || b.name}
                  >
                    <span className="truncate pr-1 flex items-center gap-1.5">
                      {b.code === 'start' && <Flag className="w-3.5 h-3.5 fill-emerald-400 text-emerald-400" />}
                      <span>{b.name}</span>
                    </span>
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Script sequence in progress */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
              <span className="flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-indigo-500" />
                <span>ชุดคำสั่งสคริปต์ที่จะรัน ({scriptBlocks.length} บล็อก)</span>
              </span>
              {scriptBlocks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setScriptBlocks([])}
                  disabled={isRunning}
                  className="text-slate-400 hover:text-rose-600 text-[11px] normal-case cursor-pointer"
                >
                  ล้างบล็อกทั้งหมด
                </button>
              )}
            </div>

            <div className="min-h-[220px] max-h-[300px] overflow-y-auto p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
              {scriptBlocks.length === 0 ? (
                <div className="h-44 flex flex-col items-center justify-center text-slate-400 text-xs space-y-1">
                  <span>ยังไม่มีสคริปต์คำสั่งในกล่อง</span>
                  <span className="text-[11px] text-slate-400">คลิกที่ปุ่มบล็อกด้านบน หรือเลือกพรีเซ็ตตัวอย่างเพื่อเริ่ม</span>
                </div>
              ) : (
                scriptBlocks.map((b, idx) => {
                  const isActive = activeBlockId === b.id;
                  return (
                    <div
                      key={b.id}
                      className={`p-2.5 rounded-xl text-white text-xs font-mono font-medium flex items-center justify-between transition-all ${b.color} ${
                        isActive ? 'ring-2 ring-white scale-[1.02] shadow-lg brightness-125' : 'opacity-95'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate flex-1 mr-1">
                        <span className="w-5 h-5 rounded-full bg-black/20 text-[11px] flex items-center justify-center font-bold shrink-0">
                          {idx + 1}
                        </span>

                        {b.code === 'start' ? (
                          <span className="flex items-center gap-1.5 font-bold">
                            <Flag className="w-3.5 h-3.5 fill-emerald-300 text-emerald-300" />
                            <span>เมื่อคลิก ธงเขียว</span>
                          </span>
                        ) : b.customType === 'goto' ? (
                          <div className="flex items-center gap-1 text-[11px] sm:text-xs">
                            <span>ไปที่ x:</span>
                            <input
                              type="number"
                              disabled={isRunning}
                              value={b.val1 ?? 0}
                              onChange={(e) =>
                                updateScriptBlockParams(idx, parseInt(e.target.value) || 0, b.val2 ?? 0)
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="w-12 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                            />
                            <span>y:</span>
                            <input
                              type="number"
                              disabled={isRunning}
                              value={b.val2 ?? 0}
                              onChange={(e) =>
                                updateScriptBlockParams(idx, b.val1 ?? 0, parseInt(e.target.value) || 0)
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="w-12 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                            />
                          </div>
                        ) : b.customType === 'turn_cw' ? (
                          <div className="flex items-center gap-1 text-[11px] sm:text-xs">
                            <span>หมุนตามเข็ม ↻</span>
                            <input
                              type="number"
                              disabled={isRunning}
                              value={b.val1 ?? 90}
                              onChange={(e) =>
                                updateScriptBlockParams(idx, parseInt(e.target.value) || 0)
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="w-14 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                            />
                            <span>องศา</span>
                          </div>
                        ) : b.customType === 'turn_ccw' ? (
                          <div className="flex items-center gap-1 text-[11px] sm:text-xs">
                            <span>หมุนทวนเข็ม ↺</span>
                            <input
                              type="number"
                              disabled={isRunning}
                              value={b.val1 ?? 90}
                              onChange={(e) =>
                                updateScriptBlockParams(idx, parseInt(e.target.value) || 0)
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="w-14 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                            />
                            <span>องศา</span>
                          </div>
                        ) : b.customType === 'repeat_walk' ? (
                          <div className="flex items-center gap-1 text-[11px] sm:text-xs">
                            <span>ทำซ้ำ</span>
                            <input
                              type="number"
                              min="1"
                              max="50"
                              disabled={isRunning}
                              value={b.val1 ?? 5}
                              onChange={(e) =>
                                updateScriptBlockParams(idx, Math.max(1, parseInt(e.target.value) || 1), b.val2 ?? 10)
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="w-10 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                            />
                            <span>รอบ (เดิน</span>
                            <input
                              type="number"
                              min="1"
                              max="150"
                              disabled={isRunning}
                              value={b.val2 ?? 10}
                              onChange={(e) =>
                                updateScriptBlockParams(idx, b.val1 ?? 5, parseInt(e.target.value) || 0)
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="w-10 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                            />
                            <span>ก้าว)</span>
                          </div>
                        ) : b.customType === 'repeat' ? (
                          <div className="flex items-center gap-1 text-[11px] sm:text-xs">
                            <span>ทำซ้ำ</span>
                            <input
                              type="number"
                              min="1"
                              max="100"
                              disabled={isRunning}
                              value={b.val1 ?? 4}
                              onChange={(e) =>
                                updateScriptBlockParams(idx, Math.max(1, parseInt(e.target.value) || 1))
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="w-12 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                            />
                            <span>รอบ</span>
                          </div>
                        ) : b.customType === 'move' ? (
                          <div className="flex items-center gap-1 text-[11px] sm:text-xs">
                            <span>ก้าว</span>
                            <input
                              type="number"
                              min="1"
                              max="300"
                              disabled={isRunning}
                              value={b.val1 ?? 10}
                              onChange={(e) =>
                                updateScriptBlockParams(idx, parseInt(e.target.value) || 0)
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="w-14 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                            />
                            <span>ก้าว</span>
                          </div>
                        ) : b.customType === 'wait' || b.code.startsWith('wait:') ? (
                          <div className="flex items-center gap-1 text-[11px] sm:text-xs">
                            <span>รอ</span>
                            <input
                              type="number"
                              step="0.5"
                              min="0.1"
                              max="60"
                              disabled={isRunning}
                              value={b.val1 ?? (parseInt(b.code.split(':')[1], 10) / 1000 || 1)}
                              onChange={(e) =>
                                updateScriptBlockParams(idx, Math.max(0.1, parseFloat(e.target.value) || 0.1))
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="w-14 px-1 py-0.5 rounded bg-white text-slate-900 font-bold text-center border-none shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-300 text-xs"
                            />
                            <span>วินาที</span>
                          </div>
                        ) : b.customType === 'custom_color' || b.code.startsWith('set_color:') ? (
                          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs">
                            <span>ตั้งค่าสีปากกาเป็น</span>
                            <label className="relative flex items-center cursor-pointer">
                              <input
                                type="color"
                                disabled={isRunning}
                                value={b.colorVal || b.code.split(':')[1] || '#2563eb'}
                                onChange={(e) => updateScriptBlockColor(idx, e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                className="w-5 h-5 rounded-md border border-white cursor-pointer shadow-sm p-0 bg-transparent"
                              />
                            </label>
                            <span className="font-mono text-[11px] opacity-90">{b.colorVal || b.code.split(':')[1] || '#2563eb'}</span>
                          </div>
                        ) : (
                          <span className="truncate">{b.name}</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeScriptBlock(idx)}
                        disabled={isRunning}
                        className="text-white/70 hover:text-white p-1 hover:bg-black/20 rounded-md transition-colors cursor-pointer shrink-0 ml-1"
                        title="ลบบล็อกนี้"
                      >
                        ✕
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Execution & Export Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={runScript}
              disabled={isRunning || scriptBlocks.length === 0}
              className={`flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-2xl font-bold text-xs sm:text-sm text-white shadow-lg transition-all active:scale-95 cursor-pointer ${
                isRunning || scriptBlocks.length === 0
                  ? 'bg-slate-300 dark:bg-slate-700 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/25'
              }`}
            >
              <Play className="w-4 h-4 fill-white" />
              <span>{isRunning ? 'กำลังรันสคริปต์ทีละขั้น...' : 'รันสคริปต์ (คลิกธงเขียว)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsExportModalOpen(true)}
              disabled={scriptBlocks.length === 0}
              className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl font-bold text-xs sm:text-sm bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700 shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              title="ส่งออกบล็อกคำสั่ง Scratch เป็นสคริปต์ Python 3 แบบสะอาดสำหรับ Junior Code Playground"
            >
              <FileCode2 className="w-4 h-4" />
              <span>Export to Python</span>
            </button>

            {onExportToShowcase && (
              <button
                type="button"
                disabled={scriptBlocks.length === 0}
                onClick={() => {
                  const exportedPy = exportScratchBlocksToPython(scriptBlocks, {
                    mode: 'playground',
                    includeComments: false,
                    inputValA,
                    inputValB,
                  });
                  const presetTitle =
                    SCRATCH_PRESET_EXPLANATIONS[activePreset]?.title || 'สคริปต์ Scratch';
                  onExportToShowcase(
                    buildScratchDraft({
                      workspaceTitle: `Scratch: ${presetTitle}`,
                      blockNames: scriptBlocks.map((b) => b.name),
                      exportedPython: exportedPy,
                    })
                  );
                }}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl font-bold text-xs sm:text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                title="ส่งผลงานสคริปต์ Scratch เข้าคลังแสดงผลงานหรือส่งเป็นการบ้านให้คุณครูทันที"
              >
                <Upload className="w-4 h-4" />
                <span>ส่งเข้าคลังผลงาน / ส่งครู</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Full-Width Section: Live Scratch-to-Python 3 Code Panel */}
      {(() => {
        interface PythonCodeLine {
          text: string;
          blockId?: string;
        }

        const buildPythonLines = (): PythonCodeLine[] => {
          if (scriptBlocks.length === 0) {
            return [
              { text: '# ยังไม่มีบล็อกคำสั่ง — เพิ่มบล็อกจากคลังคำสั่งด้านบนเพื่อดูโค้ดภาษา Python' },
            ];
          }

          const lines: PythonCodeLine[] = [];
          const usesTurtle = scriptBlocks.some(
            (b) =>
              b.category === 'motion' ||
              b.category === 'pen' ||
              b.code.startsWith('repeat') ||
              b.code === 'hide' ||
              b.code === 'show' ||
              b.code === 'bounce'
          );
          const usesTime = scriptBlocks.some((b) => b.code.startsWith('wait:'));
          const usesRandom = scriptBlocks.some(
            (b) => b.code === 'goto:random' || b.code === 'random_color'
          );
          const usesScore = scriptBlocks.some((b) => b.code.startsWith('score:'));
          const usesCostume = scriptBlocks.some((b) => b.code === 'next_costume');
          const usesVarAb = scriptBlocks.some(
            (b) =>
              b.code === 'var_even_odd' ||
              b.code === 'var_bmi_check' ||
              b.code === 'var_lcm_loop'
          );
          const hasExplicitReadAb = scriptBlocks.some((b) => b.code === 'var_read_ab');

          if (usesTurtle) lines.push({ text: 'import turtle' });
          if (usesTime) lines.push({ text: 'import time' });
          if (usesRandom) lines.push({ text: 'import random' });
          if (usesTurtle || usesTime || usesRandom) lines.push({ text: '' });

          if (usesTurtle) {
            lines.push({
              text: showPythonComments
                ? 't = turtle.Turtle()  # สร้างตัวละครเต่า (แทนแมวส้ม)'
                : 't = turtle.Turtle()',
            });
            lines.push({ text: 't.speed(3)' });
          }
          if (usesScore) {
            lines.push({ text: 'score = 0' });
          }
          if (usesCostume) {
            lines.push({ text: 'costume = 0' });
          }
          if (usesVarAb && !hasExplicitReadAb) {
            lines.push({ text: `A = ${inputValA}` });
            lines.push({ text: `B = ${inputValB}` });
          }
          if (usesTurtle || usesScore || usesCostume || (usesVarAb && !hasExplicitReadAb)) {
            lines.push({ text: '' });
          }

          const formatSingleBlock = (block: ProgramBlock, indent = ''): PythonCodeLine[] => {
            const out: PythonCodeLine[] = [];
            const id = block.id;
            const add = (text: string) => out.push({ text: `${indent}${text}`, blockId: id });
            const cmt = (th: string) => (showPythonComments ? `  # ${th}` : '');

            if (block.code === 'start') {
              if (showPythonComments) add('# เมื่อคลิก ธงเขียว (เริ่มต้นโปรแกรม)');
            } else if (block.code === 'erase_all') {
              add(`t.clear()${cmt('ลบรอยวาดทั้งหมด')}`);
            } else if (block.code === 'pen_down') {
              add(`t.pendown()${cmt('จรดปากกา')}`);
            } else if (block.code === 'pen_up') {
              add(`t.penup()${cmt('ยกปากกา')}`);
            } else if (block.code === 'hide') {
              add(`t.hideturtle()${cmt('ซ่อนตัวละครไม่ให้บังภาพ')}`);
            } else if (block.code === 'show') {
              add(`t.showturtle()${cmt('แสดงตัวละคร')}`);
            } else if (block.code.startsWith('goto:')) {
              const target = block.code.split(':')[1] || '0,0';
              if (target === 'random') {
                add(
                  `t.goto(random.randint(-130, 130), random.randint(-90, 90))${cmt('สุ่มพิกัด')}`
                );
              } else {
                const parts = target.split(',');
                const gx = parseInt(parts[0], 10) || 0;
                const gy = parseInt(parts[1], 10) || 0;
                add(`t.goto(${gx}, ${gy})${cmt(`ย้ายไปพิกัด (${gx}, ${gy})`)}`);
              }
            } else if (block.code.startsWith('point:')) {
              const deg = parseInt(block.code.split(':')[1], 10);
              const scratchDeg = isNaN(deg) ? 90 : deg;
              const turtleDeg = (90 - scratchDeg + 360) % 360;
              add(`t.setheading(${turtleDeg})${cmt(`หันทิศทาง Scratch ${scratchDeg}°`)}`);
            } else if (block.code.startsWith('move:')) {
              const steps = parseInt(block.code.split(':')[1], 10) || 10;
              add(`t.forward(${steps})${cmt(`เดินหน้า ${steps} ก้าว`)}`);
            } else if (block.code.startsWith('turn:')) {
              const deg = parseInt(block.code.split(':')[1], 10) || 90;
              if (deg >= 0) {
                add(`t.right(${deg})${cmt(`หมุนตามเข็ม ${deg}°`)}`);
              } else {
                add(`t.left(${Math.abs(deg)})${cmt(`หมุนทวนเข็ม ${Math.abs(deg)}°`)}`);
              }
            } else if (block.code.startsWith('set_color:')) {
              const hex = block.code.split(':')[1] || '#2563eb';
              add(`t.pencolor("${hex}")`);
            } else if (block.code === 'random_color') {
              add(
                `t.pencolor(random.choice(["#2563eb", "#dc2626", "#16a34a", "#ea580c", "#9333ea"]))`
              );
            } else if (block.code.startsWith('set_size:')) {
              const sz = parseInt(block.code.split(':')[1], 10) || 4;
              add(`t.pensize(${sz})`);
            } else if (block.code.startsWith('say:')) {
              const msg = (block.code.slice(4) || '').replace(/"/g, '\\"');
              add(`print("${msg}")`);
            } else if (block.code.startsWith('wait:')) {
              const ms = parseInt(block.code.split(':')[1], 10) || 500;
              add(`time.sleep(${Number((ms / 1000).toFixed(2))})`);
            } else if (block.code.startsWith('score:')) {
              const pts = parseInt(block.code.split(':')[1], 10) || 10;
              add(`score += ${pts}`);
            } else if (block.code === 'next_costume') {
              add(`costume = (costume + 1) % 2`);
            } else if (block.code === 'bounce') {
              add(`t.right(180)${cmt('สะท้อนกลับ')}`);
            } else if (block.code === 'sound_meow') {
              add(`print("🐱 Meow!")${cmt('เล่นเสียงแมวเหมียว')}`);
            } else if (block.code === 'sound_chime') {
              add(`print("✨ Chime!")${cmt('เล่นเสียงเวทมนตร์')}`);
            } else if (block.code === 'var_read_ab') {
              add(`A = ${inputValA}${cmt('รับค่าตัวแปร A')}`);
              add(`B = ${inputValB}${cmt('รับค่าตัวแปร B')}`);
            } else if (block.code === 'var_even_odd') {
              add(`if A % 2 == 0:`);
              add(`    print(f"{A} เป็น เลขคู่ (Even)")`);
              add(`else:`);
              add(`    print(f"{A} เป็น เลขคี่ (Odd)")`);
            } else if (block.code === 'var_bmi_check') {
              add(`height_m = B / 100`);
              add(`bmi = round(A / (height_m ** 2), 1)`);
              add(`if bmi < 18.5:`);
              add(`    status = "ผอม (ควรเพิ่มสารอาหาร)"`);
              add(`elif bmi < 23:`);
              add(`    status = "สมส่วนดีมาก!"`);
              add(`else:`);
              add(`    status = "น้ำหนักเกินเกณฑ์"`);
              add(`print("BMI =", bmi, "->", status)`);
            } else if (block.code === 'var_lcm_loop') {
              add(`lcm = max(A, B)`);
              add(`while not (lcm % A == 0 and lcm % B == 0):`);
              add(`    lcm += 1`);
              add(`print("ค.ร.น. (LCM) =", lcm)`);
            } else if (block.code.startsWith('broadcast:')) {
              const msg = (block.code.slice(10) || 'ภารกิจสำเร็จ!').replace(/"/g, '\\"');
              add(`def on_receive_broadcast(message):`);
              add(`    print("🤖 หุ่นยนต์ได้รับสาร:", message)`);
              add(`on_receive_broadcast("${msg}")`);
            }
            return out;
          };

          for (let i = 0; i < scriptBlocks.length; i++) {
            const block = scriptBlocks[i];
            const id = block.id;

            if (block.code.startsWith('repeat_walk:')) {
              const parts = block.code.split(':');
              const count = parseInt(parts[1], 10) || 5;
              const steps = parseInt(parts[2], 10) || 10;
              lines.push({ text: `for i in range(${count}):`, blockId: id });
              lines.push({ text: `    t.forward(${steps})`, blockId: id });
            } else if (block.code === 'repeat_square:4') {
              lines.push({ text: `for i in range(4):`, blockId: id });
              lines.push({ text: `    t.forward(80)`, blockId: id });
              lines.push({ text: `    t.right(90)`, blockId: id });
            } else if (block.code === 'repeat_triangle:3') {
              lines.push({ text: `for i in range(3):`, blockId: id });
              lines.push({ text: `    t.forward(90)`, blockId: id });
              lines.push({ text: `    t.right(120)`, blockId: id });
            } else if (block.code === 'repeat_star:5') {
              lines.push({ text: `for i in range(5):`, blockId: id });
              lines.push({ text: `    t.forward(75)`, blockId: id });
              lines.push({ text: `    t.right(144)`, blockId: id });
            } else if (block.code === 'repeat_circle:36') {
              lines.push({ text: `for i in range(36):`, blockId: id });
              lines.push({ text: `    t.forward(7)`, blockId: id });
              lines.push({ text: `    t.right(10)`, blockId: id });
            } else if (block.code === 'repeat_pinwheel:8') {
              lines.push({ text: `for i in range(8):`, blockId: id });
              lines.push({ text: `    t.forward(55)`, blockId: id });
              lines.push({ text: `    t.right(135)`, blockId: id });
            } else if (block.code === 'repeat_spiral:18') {
              lines.push({
                text: `colors = ["#2563eb", "#dc2626", "#16a34a", "#ea580c", "#9333ea", "#eab308", "#ec4899", "#06b6d4"]`,
                blockId: id,
              });
              lines.push({ text: `for s in range(18):`, blockId: id });
              lines.push({ text: `    t.pencolor(colors[s % len(colors)])`, blockId: id });
              lines.push({ text: `    t.forward(10 + s * 4)`, blockId: id });
              lines.push({ text: `    t.right(60)`, blockId: id });
            } else if (block.code.startsWith('repeat:')) {
              const count = parseInt(block.code.split(':')[1], 10) || 4;
              const remaining = scriptBlocks.slice(i + 1);
              const loopActions: ProgramBlock[] = [];
              for (const sub of remaining) {
                const isLoopable =
                  sub.code.startsWith('move:') ||
                  sub.code.startsWith('turn:') ||
                  sub.code.startsWith('point:') ||
                  sub.code.startsWith('wait:') ||
                  sub.code === 'next_costume' ||
                  sub.code === 'random_color' ||
                  sub.code.startsWith('set_size:');
                if (!isLoopable) break;
                loopActions.push(sub);
                if (loopActions.length >= 5) break;
              }

              lines.push({
                text: showPythonComments
                  ? `for i in range(${count}):  # ทำซ้ำ ${count} รอบ`
                  : `for i in range(${count}):`,
                blockId: id,
              });

              if (loopActions.length > 0) {
                for (const subBlock of loopActions) {
                  lines.push(...formatSingleBlock(subBlock, '    '));
                }
                i += loopActions.length;
              } else {
                const turnAngle = Number((360 / Math.max(1, count)).toFixed(1));
                const sideLength =
                  count === 4 ? 80 : count >= 20 ? 12 : count >= 10 ? 25 : count >= 6 ? 50 : 75;
                lines.push({ text: `    t.forward(${sideLength})`, blockId: id });
                lines.push({ text: `    t.right(${turnAngle})`, blockId: id });
              }
            } else {
              lines.push(...formatSingleBlock(block, ''));
            }
          }

          if (usesTurtle) {
            lines.push({ text: '' });
            lines.push({
              text: showPythonComments
                ? 'turtle.done()  # เปิดหน้าต่างแสดงภาพค้างไว้'
                : 'turtle.done()',
            });
          }

          return lines;
        };

        const pythonLines = buildPythonLines();
        const plainPythonCode = pythonLines.map((l) => l.text).join('\n');

        const handleCopyPython = async () => {
          let ok = false;
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
              await navigator.clipboard.writeText(plainPythonCode);
              ok = true;
            } catch {
              ok = false;
            }
          }
          if (!ok) {
            const ta = document.createElement('textarea');
            ta.value = plainPythonCode;
            ta.setAttribute('readonly', '');
            ta.className = 'fixed -left-[9999px] top-0 opacity-0';
            document.body.appendChild(ta);
            ta.select();
            try {
              ok = document.execCommand('copy');
            } catch {
              ok = false;
            }
            document.body.removeChild(ta);
          }
          if (ok) {
            setPythonCopied(true);
            setTimeout(() => setPythonCopied(false), 2000);
          }
        };

        const highlightPythonLine = (line: string) => {
          const tokens = line.split(
            /(f?"[^"]*"|#.*$|\b(?:import|for|in|range|if|elif|else|while|not|and|or|def|print|round|max|len)\b)/g
          );

          return (
            <>
              {tokens.map((tok, tIdx) => {
                if (!tok) return null;
                if (tok.startsWith('#')) {
                  return (
                    <span key={tIdx} className="text-slate-400 italic">
                      {tok}
                    </span>
                  );
                }
                if (
                  /^(import|for|in|if|elif|else|while|not|and|or|def)$/.test(tok)
                ) {
                  return (
                    <span key={tIdx} className="text-purple-400 font-semibold">
                      {tok}
                    </span>
                  );
                }
                if (/^(range|print|round|max|len)$/.test(tok)) {
                  return (
                    <span key={tIdx} className="text-sky-300 font-semibold">
                      {tok}
                    </span>
                  );
                }
                if (/^(f?"[^"]*")$/.test(tok)) {
                  return (
                    <span key={tIdx} className="text-emerald-300">
                      {tok}
                    </span>
                  );
                }
                return (
                  <span key={tIdx} className="text-slate-100">
                    {tok}
                  </span>
                );
              })}
            </>
          );
        };

        return (
          <div className="mt-6 rounded-2xl bg-slate-900 border border-slate-700 shadow-lg overflow-hidden">
            {/* Header Bar */}
            <div className="px-4 sm:px-5 py-3 bg-slate-950/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-300 text-xs font-bold">
                  <Code2 className="w-4 h-4" />
                  <span>โค้ดภาษาไพทอน (Python 3)</span>
                </div>
                <span className="text-xs text-slate-300 font-medium">
                  แปลงจากบล็อกคำสั่ง Scratch ด้านบนแบบเรียลไทม์ ({pythonLines.length} บรรทัด)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPythonComments((prev) => !prev)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    showPythonComments
                      ? 'bg-slate-800 border-slate-600 text-amber-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {showPythonComments ? '💬 ซ่อนคำอธิบาย #' : '💬 แสดงคำอธิบาย #'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsCloudModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white transition-colors cursor-pointer"
                  title="บันทึกหรือเปิดโปรเจกต์ Scratch จาก Cloud Firestore / ในเครื่อง"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>บันทึก / โหลด Cloud</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsExportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>ดูสคริปต์ Raw &amp; ส่งออก .py</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyPython}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    pythonCopied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  }`}
                >
                  {pythonCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>คัดลอกโค้ดแล้ว!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>คัดลอกโค้ด Python</span>
                    </>
                  )}
                </button>
                {onOpenPythonLab && (
                  <button
                    type="button"
                    onClick={() => {
                      const cleanPlaygroundCode = exportScratchBlocksToPython(scriptBlocks, {
                        mode: 'playground',
                        includeComments: false,
                        inputValA,
                        inputValB,
                      });
                      const presetTitle =
                        SCRATCH_PRESET_EXPLANATIONS[activePreset]?.title || 'สคริปต์ Scratch';
                      onOpenPythonLab(cleanPlaygroundCode, `Scratch: ${presetTitle}`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>รันใน Python Lab</span>
                  </button>
                )}
              </div>
            </div>

            {/* Code Body */}
            <div className="p-3 sm:p-4 max-h-[300px] overflow-auto font-mono text-xs leading-relaxed">
              {pythonLines.map((lineObj, lineIdx) => {
                const isActiveLine =
                  Boolean(activeBlockId) && lineObj.blockId === activeBlockId;
                return (
                  <div
                    key={lineIdx}
                    className={`flex items-start gap-3 px-2 py-0.5 rounded transition-colors ${
                      isActiveLine
                        ? 'bg-indigo-500/25 ring-1 ring-indigo-400/50'
                        : 'hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="w-7 text-right select-none text-slate-500 shrink-0 tabular-nums">
                      {lineIdx + 1}
                    </span>
                    <pre className="whitespace-pre font-mono flex-1 overflow-x-auto">
                      {lineObj.text ? highlightPythonLine(lineObj.text) : ' '}
                    </pre>
                  </div>
                );
              })}
            </div>

            {/* Educational Mapping Footer */}
            <div className="px-4 sm:px-5 py-2.5 bg-slate-950/60 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>
                💡 เทียบคำสั่ง: <code className="text-sky-300">ทำซ้ำ (N) รอบ</code> ➔{' '}
                <code className="text-purple-300">for i in range(N):</code> ·{' '}
                <code className="text-sky-300">mod</code> ➔{' '}
                <code className="text-purple-300">%</code> ·{' '}
                <code className="text-sky-300">พูดว่า</code> ➔{' '}
                <code className="text-purple-300">print()</code>
              </span>
              <span className="text-emerald-400 font-semibold">
                นำไปรันในโปรแกรม Python (IDLE / Thonny / Google Colab) ได้ทันที
              </span>
            </div>
          </div>
        );
      })()}

      {/* Automated Raw Python Export Modal */}
      <PythonExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        sourceName="Scratch Studio"
        projectTitle={SCRATCH_PRESET_EXPLANATIONS[activePreset]?.title || 'สคริปต์ Scratch'}
        fileName={`scratch_${activePreset}.py`}
        modes={[
          {
            value: 'playground',
            label: 'Python 3 (Junior Code Playground)',
            description:
              'สคริปต์ Python 3 มาตรฐานที่ตัดไลบรารีกราฟิกออก เพื่อให้รันทดสอบผลลัพธ์ใน Junior Code Playground ได้ทันที',
          },
          {
            value: 'turtle',
            label: 'Python Turtle (IDLE / Thonny)',
            description:
              'สคริปต์ Python 3 พร้อมโมดูล turtle สำหรับเปิดวาดกราฟิกในโปรแกรม IDLE, Thonny หรือ Google Colab',
          },
        ]}
        activeMode={exportMode}
        onChangeMode={(mode) => setExportMode(mode as ScratchPythonExportMode)}
        includeComments={exportIncludeComments}
        onToggleComments={setExportIncludeComments}
        rawCode={exportScratchBlocksToPython(scriptBlocks, {
          mode: exportMode,
          includeComments: exportIncludeComments,
          inputValA,
          inputValB,
        })}
        onOpenPythonLab={onOpenPythonLab}
        canRunInPlayground={exportMode === 'playground'}
      />

      {/* Cloud Save & Load Studio Project Modal */}
      <CloudStudioProjectModal
        isOpen={isCloudModalOpen}
        onClose={() => setIsCloudModalOpen(false)}
        studioType="scratch"
        studioLabel="Scratch Studio"
        defaultTitle={`Scratch: ${SCRATCH_PRESET_EXPLANATIONS[activePreset]?.title || 'โปรเจกต์ของฉัน'}`}
        currentPresetId={activePreset}
        currentCodeContent={exportScratchBlocksToPython(scriptBlocks, {
          mode: 'playground',
          includeComments: false,
          inputValA,
          inputValB,
        })}
        currentBlocksJson={JSON.stringify({ scriptBlocks, activePreset, inputValA, inputValB })}
        onLoadProject={(proj) => {
          if (proj.blocksJson) {
            try {
              const parsed = JSON.parse(proj.blocksJson);
              if (Array.isArray(parsed.scriptBlocks) && parsed.scriptBlocks.length > 0) {
                setScriptBlocks(parsed.scriptBlocks);
              }
              if (typeof parsed.inputValA === 'number') setInputValA(parsed.inputValA);
              if (typeof parsed.inputValB === 'number') setInputValB(parsed.inputValB);
              if (parsed.activePreset && SCRATCH_PRESET_EXPLANATIONS[parsed.activePreset]) {
                setActivePreset(parsed.activePreset);
              }
              setSpeechBubble(`โหลดโปรเจกต์ "${proj.title}" สำเร็จ! คลิกธงเขียวเพื่อรันเลย`);
            } catch {
              // Ignore malformed JSON
            }
          }
        }}
      />
    </div>
  );
};
