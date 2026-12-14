import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  ArrowRight,
  BookOpen,
  Terminal,
  Trophy,
  GraduationCap,
  Sparkles,
  Zap,
  FolderGit2,
  Binary,
  Cpu,
  Keyboard,
  Swords,
  Rocket,
  ShieldCheck,
  Brain,
  FileText,
  FileCode,
  Music,
  Lightbulb,
  Award,
  Layers,
  BarChart3,
} from 'lucide-react';
import { soundEffects } from '../utils/soundEffects.ts';

export interface SearchItem {
  id: string;
  title: string;
  category: 'modules' | 'labs' | 'teacher' | 'worksheets';
  categoryLabel: string;
  desc: string;
  keywords: string[];
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  badge?: string;
}

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (moduleKey: string, subSection?: string) => void;
  onOpenLuckyWheel?: () => void;
  onOpenMazeRunner?: () => void;
  onOpenHomeworkDropzone?: () => void;
  onOpenAvatarShop?: () => void;
  onOpenTeacherMastery?: () => void;
  onOpenClassroomStats?: () => void;
  onOpenRubricModal?: () => void;
  onOpenSmartExam?: () => void;
  onOpenClassroomBattle?: () => void;
  onOpenOnetBattle?: () => void;
  onOpenBugHunter?: () => void;
  onOpenUnpluggedWorksheets?: () => void;
  onOpenCodeTyper?: () => void;
  onOpenPairArena?: () => void;
  onOpenStemPacks?: () => void;
  onOpenHeroCards?: () => void;
  onOpenCodeTracer?: () => void;
  onOpenStudentQRPass?: () => void;
  onOpenDigitalPassport?: () => void;
  onOpenCertificate?: () => void;
  onOpenExamBattleHub?: (section?: 'practice' | 'battle') => void;
  onOpenProject2570?: (tab?: 'schedule' | 'resources' | 'behavior' | 'satisfaction' | 'contest' | 'reports') => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  onOpenLuckyWheel,
  onOpenMazeRunner,
  onOpenHomeworkDropzone,
  onOpenAvatarShop,
  onOpenTeacherMastery,
  onOpenClassroomStats,
  onOpenRubricModal,
  onOpenSmartExam,
  onOpenClassroomBattle,
  onOpenOnetBattle,
  onOpenBugHunter,
  onOpenUnpluggedWorksheets,
  onOpenCodeTyper,
  onOpenPairArena,
  onOpenStemPacks,
  onOpenHeroCards,
  onOpenCodeTracer,
  onOpenStudentQRPass,
  onOpenDigitalPassport,
  onOpenCertificate,
  onOpenExamBattleHub,
  onOpenProject2570,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const searchItems: SearchItem[] = useMemo(() => {
    const list: SearchItem[] = [
      // บทเรียนหลัก
      {
        id: 'nav_dashboard',
        title: 'หน้าหลัก (Dashboard)',
        category: 'modules',
        categoryLabel: 'หน้าหลัก',
        desc: 'ภาพรวมการเรียนรู้, Streak, และเป้าหมายประจำวัน',
        keywords: ['หน้าหลัก', 'แดชบอร์ด', 'home', 'dashboard', 'streak', 'level'],
        icon: Layers,
        action: () => onNavigate('dashboard'),
      },
      {
        id: 'nav_safety',
        title: 'โมดูล 1: ความปลอดภัยดิจิทัล & PDPA',
        category: 'modules',
        categoryLabel: 'บทเรียนหลัก',
        desc: 'การตั้งรหัสผ่าน, รู้ทันฟิชชิ่ง, และหนังสือยินยอม PDPA',
        keywords: ['ความปลอดภัย', 'pdpa', 'รหัสผ่าน', 'password', 'phishing', 'ฟิชชิ่ง', 'safety'],
        icon: ShieldCheck,
        action: () => onNavigate('safety'),
        badge: 'ว 4.2',
      },
      {
        id: 'nav_thinking',
        title: 'โมดูล 2: การคิดเชิงคำนวณ (4 เสาหลัก)',
        category: 'modules',
        categoryLabel: 'บทเรียนหลัก',
        desc: 'Decomposition, Pattern, Abstraction, Algorithm & Flowchart',
        keywords: ['คิดเชิงคำนวณ', 'computational', 'thinking', 'ผังงาน', 'flowchart', 'อัลกอริทึม'],
        icon: Brain,
        action: () => onNavigate('thinking'),
        badge: 'ว 4.2',
      },
      {
        id: 'nav_scratch',
        title: 'โมดูล 3: ปฏิบัติการ Scratch Studio',
        category: 'modules',
        categoryLabel: 'บทเรียนหลัก',
        desc: 'สร้างบล็อกคำสั่ง, ตัวแปร, และระบบตรวจจับเงื่อนไข',
        keywords: ['scratch', 'สแครตช์', 'บล็อก', 'โค้ดดิ้ง', 'เขียนโค้ด', 'เกม'],
        icon: BookOpen,
        action: () => onNavigate('codingLab', 'scratch'),
        badge: 'ยอดนิยม',
      },
      {
        id: 'nav_microbit',
        title: 'โมดูล 3: บอร์ดสมองกล Micro:bit V2 Simulator',
        category: 'modules',
        categoryLabel: 'บทเรียนหลัก',
        desc: 'ทดลองเซ็นเซอร์, ไฟ LED 5x5, และเสียงดนตรีดิจิทัล',
        keywords: ['micro:bit', 'microbit', 'ไมโครบิต', 'ฮาร์ดแวร์', 'เซ็นเซอร์', 'led'],
        icon: Cpu,
        action: () => onNavigate('codingLab', 'microbit'),
        badge: 'จำลองสด',
      },
      {
        id: 'nav_showcase',
        title: 'โมดูล 4: แสดงผลงาน & รีวิว 2 Stars 1 Wish',
        category: 'modules',
        categoryLabel: 'บทเรียนหลัก',
        desc: 'ส่งโครงงาน, ชื่นชมผลงานเพื่อน, และบันทึก Daily Journal',
        keywords: ['แสดงผลงาน', 'showcase', 'โครงงาน', '2 stars', 'journal', 'รีวิว'],
        icon: Trophy,
        action: () => onNavigate('showcase'),
      },

      // ฟีเจอร์ใหม่ที่เพิ่มตามคำขอ
      ...(onOpenLuckyWheel
        ? [
            {
              id: 'feature_lucky_wheel',
              title: 'วงล้อสุ่มชื่อนักเรียน & แบ่งกลุ่ม (Lucky Wheel)',
              category: 'teacher' as const,
              categoryLabel: 'เครื่องมือห้องเรียน',
              desc: 'หมุนวงล้อสุ่มตอบคำถามหน้าห้อง & สุ่มจัดกลุ่มทำกิจกรรม 2-6 คน',
              keywords: ['วงล้อ', 'สุ่มชื่อ', 'wheel', 'lucky', 'จัดกลุ่ม', 'กลุ่ม', 'สุ่ม'],
              icon: Zap,
              action: onOpenLuckyWheel,
              badge: 'ใหม่สำหรับครู',
            },
          ]
        : []),
      ...(onOpenProject2570
        ? [
            {
              id: 'feature_project_2570_hub',
              title: 'ศูนย์บริหารโครงการ Coder Kids 2570 (4 ตัวชี้วัด / รายงานผล A4)',
              category: 'teacher' as const,
              categoryLabel: 'บริหารโครงการ 2570',
              desc: 'ตารางฝึกปฏิบัติ & ชิ้นงานโค้ด, ทะเบียนแหล่งเรียนรู้ดิจิทัล, พฤติกรรม ICT, แบบสอบถาม และรายงานผลกิจกรรม 1–4 พิมพ์ A4',
              keywords: ['2570', 'โครงการ', 'ตารางฝึกปฏิบัติ', 'ชิ้นงาน', 'แหล่งเรียนรู้ดิจิทัล', 'พฤติกรรม', 'อภิปราย', 'รายงานผล', 'a4', 'อนุบาลนราธิวาส'],
              icon: FileText,
              action: () => onOpenProject2570('schedule'),
              badge: 'ปี 2570',
            },
            {
              id: 'feature_project_2570_resources',
              title: 'ทะเบียนการเข้าใช้แหล่งเรียนรู้ดิจิทัล & ประเมินทักษะ (ผลผลิตข้อ 9)',
              category: 'modules' as const,
              categoryLabel: 'ตัวชี้วัดที่ 4',
              desc: 'สถิติการเข้าใช้ e-Book / 3D Lab / โมดูลการเรียนอัตโนมัติ และแบบประเมินทักษะแหล่งเรียนรู้ดิจิทัล',
              keywords: ['แหล่งเรียนรู้ดิจิทัล', 'ทะเบียน', 'สถิติ', 'ebook', 'ผลผลิตข้อ 9', 'ตัวชี้วัดที่ 4', 'lifelong'],
              icon: FileText,
              action: () => onOpenProject2570('resources'),
              badge: 'ผลผลิตข้อ 9',
            },
            {
              id: 'feature_project_2570_contest',
              title: 'เวทีประกวด "สุดยอดนักสร้างสรรค์ดิจิทัล" & เกียรติบัตร 2570',
              category: 'modules' as const,
              categoryLabel: 'กิจกรรมที่ 4',
              desc: 'ประกวดโครงงาน ป.4–ป.6 คะแนน Rubric กรรมการ + Popular Vote และพิมพ์เกียรติบัตรผู้ชนะทันที',
              keywords: ['ประกวด', 'สุดยอดนักสร้างสรรค์ดิจิทัล', 'rubric', 'โหวต', 'เกียรติบัตร', 'contest', 'ชนะเลิศ'],
              icon: Trophy,
              action: () => onOpenProject2570('contest'),
              badge: 'ประกวด',
            },
            {
              id: 'feature_project_2570_survey',
              title: 'แบบสอบถามการใช้เทคโนโลยีสืบค้น นำเสนอ & ความพึงพอใจ 2570',
              category: 'modules' as const,
              categoryLabel: 'ประเมินผลโครงการ',
              desc: 'แบบสอบถาม 8 ข้อ (5 ระดับ) ครอบคลุมการสืบค้น นำเสนอ แหล่งเรียนรู้ดิจิทัล และการเรียนรู้ด้วยตนเอง',
              keywords: ['ความพึงพอใจ', 'แบบประเมิน', 'แบบสอบถาม', 'สืบค้น', 'นำเสนอ', 'survey', 'likert', '5 ระดับ'],
              icon: Sparkles,
              action: () => onOpenProject2570('satisfaction'),
              badge: 'แบบสอบถาม',
            },
          ]
        : []),
      ...(onOpenMazeRunner
        ? [
            {
              id: 'feature_maze_runner',
              title: 'มินิเกมตะลุยด่านบล็อกคำสั่ง (Block Maze Runner)',
              category: 'labs' as const,
              categoryLabel: 'แล็บ & มินิเกม',
              desc: 'ลากบล็อกพาน้องแมวผ่านเขาวงกต 10 ด่าน ฝึกพื้นฐานอัลกอริทึม',
              keywords: ['เขาวงกต', 'maze', 'runner', 'บล็อก', 'ด่าน', 'เกม', 'algorithm'],
              icon: Sparkles,
              action: onOpenMazeRunner,
              badge: '10 ด่านใหม่',
            },
          ]
        : []),
      ...(onOpenHomeworkDropzone
        ? [
            {
              id: 'feature_homework',
              title: 'กล่องส่งการบ้าน & ถ่ายรูปผลงาน (Homework Dropzone)',
              category: 'modules' as const,
              categoryLabel: 'การส่งงาน',
              desc: 'นักเรียนถ่ายรูปใบงาน ส่งลิงก์ผลงาน และครูตรวจให้คะแนนดาว',
              keywords: ['ส่งการบ้าน', 'การบ้าน', 'homework', 'ส่งงาน', 'รูปถ่าย', 'portfolio', 'dropzone'],
              icon: FolderGit2,
              action: onOpenHomeworkDropzone,
              badge: 'ส่งงาน',
            },
          ]
        : []),
      ...(onOpenAvatarShop
        ? [
            {
              id: 'feature_avatar_shop',
              title: 'ร้านค้าอวตาร & แฟชั่นโค้ดเดอร์ (Avatar Shop)',
              category: 'labs' as const,
              categoryLabel: 'แล็บ & มินิเกม',
              desc: 'ใช้แต้มสะสมแลกหมวก แว่นตา สัตว์เลี้ยงคู่ใจ และกรอบรูปออร่า',
              keywords: ['ร้านค้า', 'อวตาร', 'shop', 'avatar', 'หมวก', 'สัตว์เลี้ยง', 'แต่งตัว'],
              icon: Award,
              action: onOpenAvatarShop,
              badge: 'ร้านค้า',
            },
          ]
        : []),

      // ศูนย์รวมระบบ (Unified Hubs)
      {
        id: 'hub_kids_ai',
        title: 'Kids AI Studio Hub (ML Lab + Safe Prompting)',
        category: 'labs',
        categoryLabel: 'AI Studio Hub',
        desc: 'ฝึกสอนโมเดล AI จำแนกภาพบนเบราว์เซอร์ ควบคู่เขียน Prompt ปลอดภัยและรู้ทัน Deepfake',
        keywords: ['ai', 'kids ai', 'ml', 'machine learning', 'prompt', 'deepfake', 'จำแนกภาพ'],
        icon: Brain,
        action: () => onNavigate('kidsAILab'),
        badge: 'AI Hub',
      },
      ...(onOpenExamBattleHub
        ? [
            {
              id: 'hub_exam_battle',
              title: 'ศูนย์สอบ O-NET & สังเวียนประลองสด (Exam & Battle Hub)',
              category: 'modules' as const,
              categoryLabel: 'สอบ & แข่งสด',
              desc: 'รวมสอบเดี่ยว O-NET 25 ชุด, Smart Exam, Bebras และ Live Battle 60 วินาทีไว้ที่เดียว',
              keywords: ['exam', 'battle', 'hub', 'onet', 'สอบ', 'ประลองสด', '60 วินาที', 'bebras'],
              icon: Rocket,
              action: () => onOpenExamBattleHub('practice'),
              badge: 'Hub',
            },
          ]
        : []),

      // แล็บและสื่ออินเทอร์แอคทีฟ
      {
        id: 'lab_binary_art',
        title: 'Binary Pixel Art 8x8 & รหัสลับ ASCII',
        category: 'labs',
        categoryLabel: 'แล็บ & มินิเกม',
        desc: 'ถอดรหัสพิกเซลเลขฐานสอง 0/1 และถอดรหัสลับสายลับ',
        keywords: ['binary', 'เลขฐานสอง', 'pixel', 'ascii', 'รหัสลับ', 'พิกเซล'],
        icon: Binary,
        action: () => onNavigate('binaryLab'),
      },
      {
        id: 'lab_stem_projects',
        title: 'คลังโครงงาน STEM Project Hub 5E',
        category: 'labs',
        categoryLabel: 'แล็บ & มินิเกม',
        desc: '6 โครงงานวิทยาการคำนวณพร้อมวางแผน Project Canvas A4',
        keywords: ['stem', 'สะเต็ม', 'โครงงาน', 'project', 'canvas', 'แปลงผัก'],
        icon: Rocket,
        action: () => onNavigate('stemProjects'),
      },
      {
        id: 'lab_iot_logger',
        title: 'IoT Data Logger & Science Chart',
        category: 'labs',
        categoryLabel: 'แล็บ & มินิเกม',
        desc: 'พล็อตกราฟเซ็นเซอร์สด บันทึกข้อมูล และดาวน์โหลด CSV',
        keywords: ['iot', 'data logger', 'กราฟ', 'csv', 'วิทยาศาสตร์', 'ทดลอง'],
        icon: FileText,
        action: () => onNavigate('microbitDataLogger'),
      },
      {
        id: 'lab_music',
        title: 'Micro:bit Music Lab แต่งเพลงดิจิทัล',
        category: 'labs',
        categoryLabel: 'แล็บ & มินิเกม',
        desc: 'ห้องทดลองแต่งเพลงออสซิลโลสโคป & แปลงเป็นโค้ด MakeCode',
        keywords: ['เพลง', 'ดนตรี', 'music', 'sound', 'makecode', 'เสียง'],
        icon: Music,
        action: () => onNavigate('musicLab'),
      },

      // เครื่องมือครูและการวัดผล
      ...(onOpenSmartExam
        ? [
            {
              id: 'tool_smart_exam',
              title: 'สุ่มชุดข้อสอบ Smart Exam (พิมพ์ A4)',
              category: 'teacher' as const,
              categoryLabel: 'เครื่องมือห้องเรียน',
              desc: 'สร้างข้อสอบปรนัยตามมาตรฐาน สพฐ. พร้อมพิมพ์เฉลยขนาด A4',
              keywords: ['ข้อสอบ', 'exam', 'สุ่มข้อสอบ', 'แบบทดสอบ', 'กระดาษคำตอบ', 'a4'],
              icon: FileText,
              action: onOpenSmartExam,
            },
          ]
        : []),
      ...(onOpenClassroomStats
        ? [
            {
              id: 'tool_classroom_stats',
              title: 'สรุปภาพรวมนักเรียนทั้งห้องเรียน (Classroom Stats)',
              category: 'teacher' as const,
              categoryLabel: 'เครื่องมือห้องเรียน',
              desc: 'คะแนนเฉลี่ยทั้งห้อง ความคืบหน้า 4 โมดูลรวม และคัดกรองนักเรียนที่ต้องการดูแลพิเศษ',
              keywords: ['ภาพรวม', 'สถิติ', 'คะแนนเฉลี่ย', 'ดูแลพิเศษ', 'ช่วยเหลือพิเศษ', 'โมดูล', 'ห้องเรียน', 'classroom stats', 'ครู'],
              icon: BarChart3,
              action: onOpenClassroomStats,
              badge: 'สถิติห้อง',
            },
          ]
        : []),
      ...(onOpenTeacherMastery
        ? [
            {
              id: 'tool_teacher_mastery',
              title: 'ศูนย์คุณครู ว 4.2 & บันทึก ปพ.5',
              category: 'teacher' as const,
              categoryLabel: 'เครื่องมือห้องเรียน',
              desc: 'แผนการสอน 5E, ตัวชี้วัด สพฐ., และส่งออกคะแนน ปพ.5 CSV',
              keywords: ['ครู', 'ปพ.5', 'teacher', 'แผนการสอน', '5e', 'เกรด', 'คะแนน'],
              icon: GraduationCap,
              action: onOpenTeacherMastery,
              badge: 'สพฐ.',
            },
          ]
        : []),
      ...(onOpenUnpluggedWorksheets
        ? [
            {
              id: 'tool_unplugged',
              title: 'คลังใบงาน Unplugged Coding (พิมพ์ A4)',
              category: 'worksheets' as const,
              categoryLabel: 'ใบงาน & เอกสาร',
              desc: 'ดาวน์โหลดและสั่งพิมพ์ใบกิจกรรมโค้ดดิ้งไม่ใช้คอมพิวเตอร์',
              keywords: ['unplugged', 'ใบงาน', 'พิมพ์', 'worksheets', 'กิจกรรม', 'a4'],
              icon: FileCode,
              action: onOpenUnpluggedWorksheets,
            },
          ]
        : []),
      ...(onOpenClassroomBattle
        ? [
            {
              id: 'tool_battle',
              title: 'Live Classroom Coding Battle แข่งขันสดในห้อง',
              category: 'teacher' as const,
              categoryLabel: 'เครื่องมือห้องเรียน',
              desc: 'แข่งตอบโจทย์ Scratch & Micro:bit สดผ่านจอโปรเจกเตอร์ด้วยรหัส PIN',
              keywords: ['battle', 'coding battle', 'แข่งสด', 'ห้องเรียน', 'pin', 'โปรเจกเตอร์', 'เกมตอบคำถาม'],
              icon: Swords,
              action: onOpenClassroomBattle,
            },
          ]
        : []),
      ...(onOpenOnetBattle
        ? [
            {
              id: 'tool_onet_battle',
              title: 'Live Classroom O-NET Battle ประลอง O-NET สด',
              category: 'teacher' as const,
              categoryLabel: 'เครื่องมือห้องเรียน',
              desc: 'แข่งขันคลังข้อสอบ O-NET ป.6 (250 ข้อ · รวมพลเมืองดิจิทัล 5 ชุด) สดในห้องเรียนด้วยรหัส Game PIN',
              keywords: ['onet', 'o-net', 'battle', 'onet battle', 'ประลองสด', 'ข้อสอบ', 'pin', 'ห้องเรียน'],
              icon: GraduationCap,
              action: onOpenOnetBattle,
            },
          ]
        : []),
      ...(onOpenCodeTyper
        ? [
            {
              id: 'tool_typer',
              title: 'Kids Code Typer ฝึกพิมพ์สัญลักษณ์โค้ด',
              category: 'labs' as const,
              categoryLabel: 'แล็บ & มินิเกม',
              desc: 'เกมฝึกพิมพ์สัมผัสเครื่องหมายปีกกา วงเล็บ และไวยากรณ์โค้ดดิ้ง',
              keywords: ['พิมพ์ดีด', 'typer', 'แป้นพิมพ์', 'ฝึกพิมพ์', 'สัญลักษณ์'],
              icon: Keyboard,
              action: onOpenCodeTyper,
            },
          ]
        : []),
      ...(onOpenHeroCards
        ? [
            {
              id: 'tool_hero_cards',
              title: 'สมุดการ์ดพลัง Coder Heroes 3D',
              category: 'labs' as const,
              categoryLabel: 'แล็บ & มินิเกม',
              desc: 'เปิดซองลุ้นการ์ดพลัง 3D พร้อมพิมพ์การ์ดจริง A4',
              keywords: ['การ์ด', 'cards', 'heroes', 'สุ่มการ์ด', 'สะสม'],
              icon: Sparkles,
              action: onOpenHeroCards,
            },
          ]
        : []),
      ...(onOpenCertificate
        ? [
            {
              id: 'tool_certificate',
              title: 'เกียรติบัตรทางการ (Official Certificate)',
              category: 'modules' as const,
              categoryLabel: 'รางวัล & เกียรติบัตร',
              desc: 'เกียรติบัตรรับรองการเรียนรู้วิทยาการคำนวณ พร้อมสั่งพิมพ์ A4',
              keywords: ['เกียรติบัตร', 'ใบประกาศ', 'certificate', 'รางวัล', 'จบหลักสูตร'],
              icon: Award,
              action: onOpenCertificate,
            },
          ]
        : []),
      {
        id: 'tool_live_quiz',
        title: 'Live Quiz Battle (สมรภูมิสด Kahoot PIN)',
        category: 'labs' as const,
        categoryLabel: 'ห้องเรียน & แข่งขัน',
        desc: 'ประลองความรู้วิทยาการคำนวณสดในห้องเรียนด้วยรหัส PIN 6 หลัก',
        keywords: ['live', 'quiz', 'battle', 'kahoot', 'pin', 'ประลองสด', 'คำถาม'],
        icon: Trophy,
        action: () => onNavigate('liveQuizBattle'),
      },
      {
        id: 'tool_remix_hub',
        title: 'Community Remix Hub (แชร์ผลงาน & รีมิกซ์โค้ด)',
        category: 'modules' as const,
        categoryLabel: 'คอมมูนิตี้ & โครงงาน',
        desc: 'ร่วมแลกเปลี่ยนไอเดียโค้ดดิ้ง ให้คะแนน 2 Stars & 1 Wish และรีมิกซ์โค้ด',
        keywords: ['remix', 'community', 'share', 'รีมิกซ์', 'แชร์โค้ด', 'scratch', 'microbit'],
        icon: Sparkles,
        action: () => onNavigate('communityRemix'),
      },
      {
        id: 'tool_daily_challenge',
        title: '3-Minute Daily Challenge (ภารกิจโค้ดวันละ 3 นาที)',
        category: 'labs' as const,
        categoryLabel: 'ภารกิจ & ปริศนา',
        desc: 'แก้ปริศนาโค้ดดิ้งสั้นๆ Bug Buster และ Loop Decoder สะสม Streak',
        keywords: ['daily', 'challenge', 'streak', '3นาที', 'bug buster', 'loop'],
        icon: Zap,
        action: () => onNavigate('dailyChallenge'),
      },
      {
        id: 'tool_bebras_sim',
        title: 'Bebras CT Challenge Simulator (การคิดเชิงคำนวณ สสวท.)',
        category: 'modules' as const,
        categoryLabel: 'แบบทดสอบนานาชาติ',
        desc: 'จำลองข้อสอบ Bebras International Contest 4 เสาหลัก 45 นาที',
        keywords: ['bebras', 'ct', 'บีเวอร์', 'แนวคิดเชิงคำนวณ', 'สสวท', 'นานาชาติ'],
        icon: Brain,
        action: () => onNavigate('bebrasSimulator'),
      },
      {
        id: 'tool_socratic_debug',
        title: 'Socratic Code Debugger (น้องแมวช่วยจับบั๊ก)',
        category: 'labs' as const,
        categoryLabel: 'เครื่องมือช่วยเรียน',
        desc: 'เรียนรู้วิธีสืบสวนหาต้นตอข้อผิดพลาดของโค้ดด้วยคำถามชวนคิด',
        keywords: ['socratic', 'debug', 'แมว', 'บั๊ก', 'จับบั๊ก', 'infinite loop'],
        icon: Sparkles,
        action: () => onNavigate('socraticDebugger'),
      },
      {
        id: 'tool_report_card',
        title: 'สมุดรายงานผลสมรรถนะผู้เรียนรายบุคคล (ปพ.5 / ว PA)',
        category: 'teacher' as const,
        categoryLabel: 'ครู & เอกสารทางการ',
        desc: 'รายงานผลสมรรถนะ ว 4.2 ตามหลักสูตรแกนกลาง พร้อมพิมพ์ A4 / PDF',
        keywords: ['ปพ.5', 'ว PA', 'รายงานผล', 'report card', 'สมรรถนะ', 'เกรด'],
        icon: GraduationCap,
        action: () => onNavigate('reportCard'),
      },
      {
        id: 'tool_glossary',
        title: 'พจนานุกรมคำศัพท์วิทยาการคำนวณ (CS Glossary TH/EN)',
        category: 'modules' as const,
        categoryLabel: 'คลังความรู้ 2 ภาษา',
        desc: 'รวมคำศัพท์สำคัญ คำอ่าน คำอธิบายเปรียบเทียบ และตัวอย่างโค้ด',
        keywords: ['glossary', 'dictionary', 'ศัพท์', 'พจนานุกรม', 'ภาษาอังกฤษ', 'algorithm'],
        icon: BookOpen,
        action: () => onNavigate('glossary'),
      },
    ];
    return list;
  }, [
    onNavigate,
    onOpenLuckyWheel,
    onOpenMazeRunner,
    onOpenHomeworkDropzone,
    onOpenAvatarShop,
    onOpenTeacherMastery,
    onOpenClassroomStats,
    onOpenSmartExam,
    onOpenUnpluggedWorksheets,
    onOpenClassroomBattle,
    onOpenOnetBattle,
    onOpenCodeTyper,
    onOpenHeroCards,
    onOpenCertificate,
  ]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return searchItems;
    return searchItems.filter((item) => {
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchDesc = item.desc.toLowerCase().includes(q);
      const matchCategory = item.categoryLabel.toLowerCase().includes(q);
      const matchKeywords = item.keywords.some((k) => k.toLowerCase().includes(q));
      return matchTitle || matchDesc || matchCategory || matchKeywords;
    });
  }, [searchItems, query]);

  const handleSelect = (item: SearchItem) => {
    soundEffects.play('click');
    onClose();
    item.action();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        handleSelect(filteredItems[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[80vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Search className="w-5 h-5" />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="พิมพ์ค้นหาบทเรียน, แผนการสอน, เครื่องมือ, แล็บ, ข้อสอบ หรือใบงาน... (เช่น Scratch, แผนการเรียนรู้, การบ้าน)"
            className="flex-1 bg-transparent border-0 text-slate-900 dark:text-white placeholder:text-slate-400 text-sm sm:text-base font-medium focus:outline-none focus:ring-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700">
            ESC
          </kbd>
        </div>

        {/* Quick Tag Suggestions */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto text-[11px] text-slate-500">
          <span className="font-semibold text-slate-400 shrink-0">ค้นหาด่วน:</span>
          {['Scratch', 'Micro:bit', 'แผนการเรียนรู้', 'เขาวงกต', 'ส่งการบ้าน', 'ร้านค้าอวตาร', 'ข้อสอบ', 'PDPA'].map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setQuery(tag);
                inputRef.current?.focus();
              }}
              className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-slate-700 dark:text-slate-300 shrink-0 cursor-pointer transition-colors"
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Search Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Search className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-semibold">ไม่พบผลการค้นหาสำหรับ "{query}"</p>
              <p className="text-xs">ลองค้นหาด้วยคำอื่น เช่น Scratch, Micro:bit, ข้อสอบ, วงล้อ หรือ PDPA</p>
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full p-3 rounded-2xl text-left transition-all flex items-center justify-between gap-3 cursor-pointer group ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-xs sm:text-sm font-bold truncate ${
                            isSelected ? 'text-white' : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {item.title}
                        </span>
                        {item.badge && (
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-medium ${
                            isSelected ? 'text-indigo-200' : 'text-slate-400'
                          }`}
                        >
                          • {item.categoryLabel}
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-0.5 truncate ${
                          isSelected ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.desc}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-1 text-xs font-semibold">
                    <span className="hidden sm:inline opacity-80">เปิด</span>
                    <ArrowRight
                      className={`w-4 h-4 transition-transform ${
                        isSelected ? 'translate-x-1 text-white' : 'text-slate-400 group-hover:translate-x-1'
                      }`}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <span>พบ {filteredItems.length} รายการ</span>
          <div className="flex items-center gap-3">
            <span>↑↓ เพื่อเลื่อน</span>
            <span>↵ เพื่อเลือก</span>
            <span>ESC เพื่อปิด</span>
          </div>
        </div>
      </div>
    </div>
  );
};
