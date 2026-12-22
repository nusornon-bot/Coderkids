// Web Speech API Utility for Thai Text-to-Speech (Assistive Learning)

export type ThaiSpeechRatePreset = 'slow' | 'normal' | 'fast';

const SPEECH_RATE_STORAGE_KEY = 'coderkids_speech_rate_v1';
const RATE_PRESET_VALUES: Record<ThaiSpeechRatePreset, number> = {
  slow: 0.78,
  normal: 0.95,
  fast: 1.15,
};

export function getSavedSpeechRatePreset(): ThaiSpeechRatePreset {
  try {
    if (typeof localStorage === 'undefined') return 'normal';
    const saved = localStorage.getItem(SPEECH_RATE_STORAGE_KEY);
    if (saved === 'slow' || saved === 'normal' || saved === 'fast') return saved;
    return 'normal';
  } catch {
    return 'normal';
  }
}

export function getSavedSpeechRateValue(): number {
  return RATE_PRESET_VALUES[getSavedSpeechRatePreset()];
}

export function saveSpeechRatePreset(preset: ThaiSpeechRatePreset): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SPEECH_RATE_STORAGE_KEY, preset);
    }
  } catch {
    // Ignore storage issues
  }
}

class ThaiSpeechManager {
  private isSpeaking: boolean = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private onStateChangeListeners: Array<(isSpeaking: boolean) => void> = [];

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => {
        // Voices loaded
      };
    }
  }

  public subscribe(listener: (isSpeaking: boolean) => void): () => void {
    this.onStateChangeListeners.push(listener);
    return () => {
      this.onStateChangeListeners = this.onStateChangeListeners.filter((l) => l !== listener);
    };
  }

  private notify(speaking: boolean) {
    this.isSpeaking = speaking;
    this.onStateChangeListeners.forEach((l) => l(speaking));
  }

  public speak(text: string, rate?: number): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      console.warn('SpeechSynthesis is not supported in this browser.');
      return;
    }

    this.stop();

    const cleanText = text
      .replace(/[#*_`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'th-TH';
    utterance.rate = typeof rate === 'number' ? rate : getSavedSpeechRateValue();
    utterance.pitch = 1.05;

    const voices = window.speechSynthesis.getVoices();
    const thaiVoice = voices.find(
      (v) => v.lang.toLowerCase().includes('th') || v.name.toLowerCase().includes('thai')
    );
    if (thaiVoice) {
      utterance.voice = thaiVoice;
    }

    utterance.onstart = () => {
      this.currentUtterance = utterance;
      this.notify(true);
    };

    utterance.onend = () => {
      this.currentUtterance = null;
      this.notify(false);
    };

    utterance.onerror = (e) => {
      console.error('Speech synthesis error:', e);
      this.currentUtterance = null;
      this.notify(false);
    };

    window.speechSynthesis.speak(utterance);
  }

  public stop(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      this.currentUtterance = null;
      this.notify(false);
    }
  }

  public getStatus(): boolean {
    return this.isSpeaking;
  }
}

export const speechManager = new ThaiSpeechManager();

