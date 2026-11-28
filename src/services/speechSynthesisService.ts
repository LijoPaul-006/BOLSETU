import { SupportedLanguage } from '../types';

class SpeechSynthesisService {
  private voices: SpeechSynthesisVoice[] = [];

  constructor() {
    this.initVoices();
  }

  private initVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    const load = () => {
      this.voices = window.speechSynthesis.getVoices();
    };

    load();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = load;
    }
  }

  public getSupportedVoices(lang: SupportedLanguage): SpeechSynthesisVoice[] {
    if (!this.voices.length && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.voices = window.speechSynthesis.getVoices();
    }
    const targetPrefix = lang.split('-')[0].toLowerCase();
    return this.voices.filter(
      (v) => v.lang.toLowerCase().startsWith(targetPrefix) || v.lang.toLowerCase() === lang.toLowerCase()
    );
  }

  // Play a signature Paytm/BharatPe Soundbox style chime before speech
  public playChime(): Promise<void> {
    return new Promise((resolve) => {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) {
          resolve();
          return;
        }
        const ctx = new AudioContextClass();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
        osc.frequency.setValueAtTime(880.0, ctx.currentTime + 0.08); // A5

        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 0.3);
        setTimeout(resolve, 200);
      } catch {
        resolve();
      }
    });
  }

  public async speak(
    text: string,
    lang: SupportedLanguage = 'en-IN',
    options?: { onStart?: () => void; onEnd?: () => void; onError?: (err: any) => void }
  ): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      console.warn('SpeechSynthesis is not supported in this browser.');
      options?.onEnd?.();
      return;
    }

    // Cancel any ongoing utterance
    window.speechSynthesis.cancel();

    // Play pleasant confirmation chime
    await this.playChime();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.95; // Slightly slower for crisp clarity
    utterance.pitch = 1.0;

    // Pick best matching voice
    const available = this.getSupportedVoices(lang);
    if (available.length > 0) {
      const nativeVoice =
        available.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
        available.find((v) => v.name.toLowerCase().includes('india') || v.name.toLowerCase().includes('hindi')) ||
        available[0];
      utterance.voice = nativeVoice;
    }

    utterance.onstart = () => {
      options?.onStart?.();
    };

    utterance.onend = () => {
      options?.onEnd?.();
    };

    utterance.onerror = (e) => {
      console.warn('SpeechSynthesis error:', e);
      options?.onError?.(e);
      options?.onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
  }

  public stop(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public isAvailable(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }
}

export const speechSynthesisService = new SpeechSynthesisService();
