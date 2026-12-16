import React, { useState, useRef, useEffect } from 'react';
import {
  Bot,
  Send,
  X,
  Sparkles,
  MessageSquare,
  Volume2,
  VolumeX,
  RotateCcw,
  Minimize2,
  Maximize2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { UserProfile } from '../types/index.ts';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  isError?: boolean;
  retryPrompt?: string;
  suggestedAction?: {
    label: string;
    actionType: 'navigate' | 'copy';
    target?: string;
  };
}

export interface AITutorChatbotProps {
  profile: UserProfile;
  points: number;
  activeModule?: string;
  onNavigate?: (moduleKey: string, subSection?: string) => void;
  isOpenExternal?: boolean;
  onCloseExternal?: () => void;
}

const QUICK_PROMPTS = [
  {
    icon: '🛡️',
    category: 'PDPA & ความปลอดภัย',
    prompt: 'ข้อมูลส่วนตัวแบบไหนที่ห้ามโพสต์ลงโซเชียลตาม PDPA?',
  },
  {
    icon: '🧩',
    category: 'อัลกอริทึม & ตรรกะ',
    prompt: 'ช่วยอธิบาย 4 เสาหลักการคิดเชิงคำนวณ (Computational Thinking) แบบเข้าใจง่ายๆ หน่อยครับ',
  },
  {
    icon: '🐱',
    category: 'Scratch Coding',
    prompt: 'จะเขียนบล็อกคำสั่ง Scratch ให้ตัวละครเดินชนสิ่งกีดขวางแล้วเด้งกลับและนับคะแนน ต้องทำยังไง?',
  },
  {
    icon: '📟',
    category: 'Micro:bit IoT',
    prompt: 'อยากเขียนโค้ด Micro:bit ตรวจจับอุณหภูมิห้อง ถ้าสูงเกิน 30 องศาให้แสดงไอคอนแจ้งเตือน ต้องใช้บล็อกอะไรบ้าง?',
  },
  {
    icon: '💡',
    category: 'ไอเดียโครงงาน',
    prompt: 'ช่วยแนะนำ 3 ไอเดียโครงงานสิ่งประดิษฐ์วิทยาการคำนวณสำหรับส่งประกวดโครงงาน ป.4-ป.6 หน่อยครับ',
  },
  {
    icon: '🔁',
    category: 'การทำซ้ำ (Loops)',
    prompt: 'การวนซ้ำแบบมีเงื่อนไข (While) กับวนซ้ำตามจำนวนรอบ (Repeat) แตกต่างกันอย่างไร ขอยกตัวอย่างในชีวิตประจำวัน',
  },
];

function buildWelcomeText(displayName: string): string {
  return `สวัสดีครับน้อง ${displayName}! 👋 ครูพี่โค้ดดิ้งยินดีต้อนรับครับ 🤖✨

น้องๆ สามารถถามคำถามเกี่ยวกับ:
1. 🛡️ ความปลอดภัยไซเบอร์ & กฎหมาย PDPA
2. 🧩 การคิดเชิงคำนวณและผังงาน Flowchart
3. 💻 การเขียนบล็อก Scratch & บอร์ด Micro:bit
4. 💡 ขอคำแนะนำหรือไอเดียทำโครงงานวิทยาการคำนวณ

พิมพ์คำถามหรือเลือกหัวข้อแนะนำด้านล่างได้เลยนะครับ!`;
}

function inferSuggestedNavigation(
  promptText: string,
  replyText: string,
  activeModule: string
): ChatMessage['suggestedAction'] | undefined {
  const combined = `${promptText} ${replyText}`.toLowerCase();
  if (
    (combined.includes('pdpa') || combined.includes('รหัสผ่าน') || combined.includes('ปลอดภัย')) &&
    activeModule !== 'safety'
  ) {
    return {
      label: 'ไปฝึกต่อในโมดูล 1 (PDPA)',
      actionType: 'navigate',
      target: 'safety',
    };
  }
  if (
    (combined.includes('อัลกอริทึม') ||
      combined.includes('computational thinking') ||
      combined.includes('flowchart') ||
      combined.includes('ผังงาน')) &&
    activeModule !== 'thinking'
  ) {
    return {
      label: 'ไปฝึกต่อในโมดูล 2 (คิดเชิงคำนวณ)',
      actionType: 'navigate',
      target: 'thinking',
    };
  }
  if (
    (combined.includes('scratch') ||
      combined.includes('micro:bit') ||
      combined.includes('microbit') ||
      combined.includes('วนซ้ำ') ||
      combined.includes('loop')) &&
    activeModule !== 'codingLab'
  ) {
    return {
      label: 'เปิดแล็บโค้ดในโมดูล 3',
      actionType: 'navigate',
      target: 'codingLab',
    };
  }
  if (
    (combined.includes('python') || combined.includes('if-else')) &&
    activeModule !== 'juniorPlayground'
  ) {
    return {
      label: 'ลองเขียน Python ใน Playground',
      actionType: 'navigate',
      target: 'juniorPlayground',
    };
  }
  if (
    (combined.includes('โครงงาน') || combined.includes('ประกวด')) &&
    activeModule !== 'showcase'
  ) {
    return {
      label: 'ดูตัวอย่างโครงงานในโมดูล 4',
      actionType: 'navigate',
      target: 'showcase',
    };
  }
  return undefined;
}

export const AITutorChatbot: React.FC<AITutorChatbotProps> = ({
  profile,
  points,
  activeModule = 'dashboard',
  onNavigate,
  isOpenExternal,
  onCloseExternal,
}) => {
  const displayName = profile.nickname || profile.name || 'คนเก่ง';

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showQuickPrompts, setShowQuickPrompts] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'msg_welcome',
      role: 'model',
      text: buildWelcomeText(displayName),
      timestamp: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClearChat, setConfirmClearChat] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep welcome message greeting updated if active student profile changes before conversation begins
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'msg_welcome') {
        const updatedText = buildWelcomeText(displayName);
        if (prev[0].text !== updatedText) {
          return [{ ...prev[0], text: updatedText }];
        }
      }
      return prev;
    });
  }, [displayName]);

  // Sync external open state if provided
  useEffect(() => {
    if (typeof isOpenExternal === 'boolean') {
      setIsOpen(isOpenExternal);
      if (isOpenExternal) {
        setIsMinimized(false);
      }
    }
  }, [isOpenExternal]);

  // Cancel pending speech synthesis when toggled off or unmounted
  useEffect(() => {
    if (!speechEnabled && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, [speechEnabled]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && !isMinimized) {
      scrollToBottom();
    }
  }, [messages, isOpen, isMinimized, isLoading]);

  // Web Speech API text-to-speech for children who want to listen
  const speakText = (text: string) => {
    if (!speechEnabled || typeof window === 'undefined' || !window.speechSynthesis) return;

    window.speechSynthesis.cancel();
    const clean = text.replace(/[*_#`]/g, '').trim();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'th-TH';
    utterance.rate = 1.0;
    utterance.pitch = 1.05;
    window.speechSynthesis.speak(utterance);
  };

  const handleSendMessage = async (customText?: string) => {
    const textToSend = (customText ?? inputMessage).trim();
    if (!textToSend || isLoading) return;

    const historySnapshot = messages
      .filter((m) => !m.isError)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
      id: `msg_user_${Date.now()}`,
      role: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!customText) {
      setInputMessage('');
    }
    setIsLoading(true);
    setShowQuickPrompts(false);

    try {
      const response = await fetch('/api/tutor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: textToSend,
          history: historySnapshot,
          studentContext: {
            name: profile.name,
            nickname: profile.nickname,
            grade: profile.grade,
            school: profile.school,
            points,
            activeModule,
          },
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data?.reply) {
        const replyText = String(data.reply);
        const suggestedAction = inferSuggestedNavigation(textToSend, replyText, activeModule);

        const botMsg: ChatMessage = {
          id: `msg_bot_${Date.now()}`,
          role: 'model',
          text: replyText,
          timestamp: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
          suggestedAction,
        };

        setMessages((prev) => [...prev, botMsg]);
        speakText(replyText);
      } else {
        const errorText =
          typeof data?.error === 'string' && data.error.trim()
            ? data.error.trim()
            : 'ขออภัยครับ ระบบ AI Tutor ไม่สามารถตอบกลับได้ในขณะนี้ กรุณาลองใหม่อีกครั้งนะครับ';

        const errMsg: ChatMessage = {
          id: `msg_err_${Date.now()}`,
          role: 'model',
          text: errorText,
          timestamp: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
          isError: true,
          retryPrompt: textToSend,
        };

        setMessages((prev) => [...prev, errMsg]);
      }
    } catch (error) {
      console.error('Chat error:', error);
      const errorMsg: ChatMessage = {
        id: `msg_err_${Date.now()}`,
        role: 'model',
        text: 'ขออภัยครับ ระบบเครือข่ายมีข้อขัดข้องชั่วคราว กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองส่งคำถามใหม่อีกครั้งนะครับ 🌐',
        timestamp: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
        isError: true,
        retryPrompt: textToSend,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearHistory = () => {
    setConfirmClearChat(true);
  };

  const confirmResetChat = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setMessages([
      {
        id: 'msg_welcome',
        role: 'model',
        text: `เริ่มบทสนทนาใหม่แล้วครับ! น้อง ${displayName} มีเรื่องอะไรอยากปรึกษาครูพี่โค้ดดิ้งถามได้เลยนะครับ 🤖💡`,
        timestamp: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setConfirmClearChat(false);
    setShowQuickPrompts(true);
  };

  const handleToggleClose = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsOpen(false);
    if (onCloseExternal) {
      onCloseExternal();
    }
  };

  return (
    <>
      {/* ----------------- FLOATING LAUNCHER BUTTON ----------------- */}
      {!isOpen && (
        <div className="fixed bottom-6 right-6 z-40 flex items-center gap-2 group">
          {/* Friendly Popover Tooltip */}
          <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-100 text-xs font-semibold shadow-lg pointer-events-none">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="whitespace-nowrap">มีคำถามเรื่องโค้ดดิ้ง ทักครูพี่โค้ดได้นะ!</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
              setIsMinimized(false);
            }}
            className="relative p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center border-2 border-white/40 cursor-pointer"
            aria-label="เปิดหน้าต่าง AI Tutor ครูพี่โค้ดดิ้ง"
            title="ปรึกษาครูพี่โค้ดดิ้ง (AI Tutor)"
          >
            <Bot className="w-6 h-6" />
          </button>
        </div>
      )}

      {/* ----------------- EXPANDED CHAT PANEL / MODAL ----------------- */}
      {isOpen && (
        <div
          className={`fixed z-50 transition-all duration-300 ${
            isMinimized
              ? 'bottom-6 right-6 w-72 sm:w-80'
              : 'bottom-4 right-4 sm:bottom-6 sm:right-6 w-[calc(100vw-2rem)] sm:w-[410px] md:w-[440px] max-w-full h-[600px] max-h-[86vh]'
          }`}
          role="dialog"
          aria-label="ครูพี่โค้ดดิ้ง AI Tutor"
        >
          <div className="w-full h-full bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-indigo-200/90 dark:border-indigo-700/60 overflow-hidden flex flex-col">
            {/* Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500 text-white flex items-center justify-center font-bold text-lg shadow-inner border border-white/20 shrink-0">
                  🤖
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">
                      ครูพี่โค้ดดิ้ง (AI Tutor)
                    </h3>
                    <span className="px-1.5 py-0.5 rounded-md bg-indigo-500/35 border border-indigo-400/40 text-[10px] font-mono text-indigo-100 shrink-0 whitespace-nowrap">
                      Gemini
                    </span>
                  </div>
                  <p className="text-[11px] text-indigo-200 truncate">
                    ผู้ช่วยสอนวิทยาการคำนวณ ป.4–ป.6
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setSpeechEnabled(!speechEnabled)}
                  className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                    speechEnabled
                      ? 'bg-amber-500 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                  title={speechEnabled ? 'ปิดเสียงอ่านคำตอบ' : 'เปิดเสียงอ่านคำตอบ'}
                  aria-label="เปิด/ปิดเสียงอ่าน"
                >
                  {speechEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="เริ่มบทสนทนาใหม่"
                  aria-label="เริ่มบทสนทนาใหม่"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsMinimized(!isMinimized)}
                  className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title={isMinimized ? 'ขยายหน้าต่าง' : 'ย่อหน้าต่าง'}
                  aria-label="ย่อ/ขยาย"
                >
                  {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleToggleClose}
                  className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="ปิดหน้าต่าง"
                  aria-label="ปิดหน้าต่าง"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {confirmClearChat && !isMinimized && (
              <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/70 border-b border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-100 shrink-0">
                <span className="font-semibold">ล้างประวัติการสนทนาทั้งหมดหรือไม่?</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={confirmResetChat}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer whitespace-nowrap"
                  >
                    ล้างประวัติ
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearChat(false)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer whitespace-nowrap"
                  >
                    ยกเลิก
                  </button>
                </div>
              </div>
            )}

            {/* When not minimized: Messages List and Input */}
            {!isMinimized && (
              <>
                {/* Chat Messages Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/70 dark:bg-slate-950/70 text-xs sm:text-sm">
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                      >
                        {/* Avatar */}
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-xs text-sm ${
                            isUser
                              ? 'bg-indigo-600 text-white'
                              : msg.isError
                              ? 'bg-rose-100 dark:bg-rose-950 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                              : 'bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700/60 text-indigo-700 dark:text-indigo-300'
                          }`}
                        >
                          {isUser ? (
                            profile.avatarEmoji || '🐱'
                          ) : msg.isError ? (
                            <AlertCircle className="w-4 h-4" />
                          ) : (
                            '🤖'
                          )}
                        </div>

                        {/* Bubble Content */}
                        <div
                          className={`relative max-w-[84%] rounded-2xl p-3.5 shadow-xs space-y-1.5 ${
                            isUser
                              ? 'bg-indigo-600 text-white rounded-tr-xs'
                              : msg.isError
                              ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-100 border border-rose-200 dark:border-rose-800/70 rounded-tl-xs'
                              : 'bg-white dark:bg-slate-800/95 text-slate-800 dark:text-slate-100 border border-slate-200/90 dark:border-slate-700 rounded-tl-xs'
                          }`}
                        >
                          {/* Sender Label */}
                          <div
                            className={`flex items-center justify-between gap-2 text-[10px] pb-1 border-b ${
                              isUser
                                ? 'text-indigo-200 border-indigo-500/50'
                                : msg.isError
                                ? 'text-rose-600 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/60'
                                : 'text-slate-400 dark:text-slate-400 border-slate-100 dark:border-slate-700/80'
                            }`}
                          >
                            <span className="font-bold truncate">
                              {isUser ? displayName : msg.isError ? 'แจ้งเตือนระบบ AI' : 'ครูพี่โค้ดดิ้ง'}
                            </span>
                            <span className="shrink-0">{msg.timestamp}</span>
                          </div>

                          {/* Message Body */}
                          <div className="whitespace-pre-wrap leading-relaxed text-xs sm:text-sm break-words">
                            {msg.text}
                          </div>

                          {/* Suggested Navigation CTA (when relevant) */}
                          {!isUser && msg.suggestedAction?.actionType === 'navigate' && msg.suggestedAction.target && onNavigate && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onNavigate(msg.suggestedAction!.target!);
                                  handleToggleClose();
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700/70 text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                <span>{msg.suggestedAction.label}</span>
                                <ArrowRight className="w-3 h-3 shrink-0" />
                              </button>
                            </div>
                          )}

                          {/* Action Footer for Bot / Error Messages */}
                          {!isUser && (
                            <div
                              className={`pt-1.5 flex items-center justify-between gap-2 border-t text-[11px] ${
                                msg.isError
                                  ? 'border-rose-200/70 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                                  : 'border-slate-100 dark:border-slate-700/80 text-slate-400 dark:text-slate-400'
                              }`}
                            >
                              {msg.isError && msg.retryPrompt ? (
                                <button
                                  type="button"
                                  disabled={isLoading}
                                  onClick={() => handleSendMessage(msg.retryPrompt)}
                                  className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-200 hover:underline cursor-pointer disabled:opacity-50"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>ลองถามอีกครั้ง</span>
                                </button>
                              ) : (
                                <span />
                              )}

                              <button
                                type="button"
                                onClick={() => handleCopyText(msg.id, msg.text)}
                                className="hover:text-indigo-600 dark:hover:text-indigo-300 flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                    <span className="text-emerald-600 dark:text-emerald-400">คัดลอกแล้ว</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>คัดลอก</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Typing Indicator */}
                  {isLoading && (
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 shadow-xs text-sm">
                        🤖
                      </div>
                      <div className="bg-white dark:bg-slate-800 rounded-2xl rounded-tl-xs p-3.5 border border-slate-200 dark:border-slate-700 shadow-xs text-xs text-slate-500 dark:text-slate-300 flex items-center gap-2">
                        <span className="inline-flex gap-1">
                          <span
                            className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400 animate-bounce"
                            style={{ animationDelay: '0ms' }}
                          />
                          <span
                            className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400 animate-bounce"
                            style={{ animationDelay: '150ms' }}
                          />
                          <span
                            className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400 animate-bounce"
                            style={{ animationDelay: '300ms' }}
                          />
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          ครูพี่โค้ดดิ้งกำลังคิดคำตอบ...
                        </span>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Suggested Question Chips (Wrapped Cleanly — Zero Horizontal Clipping) */}
                <div className="px-3 py-2 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 shrink-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold flex items-center gap-1 whitespace-nowrap">
                      <span>💡</span>
                      <span>คำถามแนะนำ ({QUICK_PROMPTS.length})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowQuickPrompts((prev) => !prev)}
                      className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                      aria-expanded={showQuickPrompts}
                    >
                      <span>{showQuickPrompts ? 'ซ่อน' : 'แสดงหัวข้อ'}</span>
                      {showQuickPrompts ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {showQuickPrompts && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {QUICK_PROMPTS.map((qp, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={isLoading}
                          onClick={() => handleSendMessage(qp.prompt)}
                          className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/70 hover:text-indigo-700 dark:hover:text-indigo-300 text-slate-700 dark:text-slate-200 text-[11px] font-medium whitespace-nowrap shrink-0 border border-slate-200 dark:border-slate-700 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                        >
                          <span>{qp.icon}</span>
                          <span>{qp.category}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Input Field & Submit */}
                <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendMessage();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      placeholder="พิมพ์คำถามเกี่ยวกับบทเรียนหรือโครงงาน..."
                      disabled={isLoading}
                      className="flex-1 min-w-0 px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-slate-50 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-800/90 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-all"
                    />
                    <button
                      type="submit"
                      disabled={!inputMessage.trim() || isLoading}
                      className="p-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 disabled:hover:bg-indigo-600 shadow-md transition-all active:scale-95 shrink-0 cursor-pointer"
                      aria-label="ส่งข้อความ"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 dark:text-slate-500 px-1 pt-1.5">
                    <span className="truncate">ขับเคลื่อนด้วย Google Gemini API</span>
                    <span className="shrink-0">ป้อนคำถามได้ทั้งไทยและอังกฤษ</span>
                  </div>
                </div>
              </>
            )}

            {/* Minimized Bar Content */}
            {isMinimized && (
              <div
                onClick={() => setIsMinimized(false)}
                className="p-3 bg-slate-50 dark:bg-slate-900 cursor-pointer flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <MessageSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>คลิกเพื่อเปิดบทสนทนาต่อ ({messages.length} ข้อความ)</span>
                </div>
                <ChevronUp className="w-4 h-4 text-slate-400" />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
