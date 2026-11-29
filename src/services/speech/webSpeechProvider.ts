import { ISpeechRecognitionProvider, SpeechErrorDetails, SpeechProviderId, SpeechRecognitionOptions } from './types';
import { SupportedLanguage } from '../../types';

export class WebSpeechProvider implements ISpeechRecognitionProvider {
  public readonly id: SpeechProviderId = 'web-speech';
  public readonly name = 'Browser Web Speech API';
  public readonly description = 'Native browser speech recognition powered by Google Cloud Speech backend in Chrome.';

  private recognition: any = null;
  private listening: boolean = false;
  private starting: boolean = false;

  public isAvailable(): boolean {
    if (typeof window === 'undefined') return false;
    return !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }

  public isConfigured(): boolean {
    return this.isAvailable();
  }

  public async requestMicrophonePermission(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Clean up tracks immediately
      stream.getTracks().forEach((track) => track.stop());
      return true;
    } catch (err: any) {
      console.warn('Microphone permission request failed:', err?.name, err?.message);
      return false;
    }
  }

  private initRecognition(): boolean {
    if (this.recognition) return true;

    const SpeechRecognitionClass =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      return false;
    }

    try {
      this.recognition = new SpeechRecognitionClass();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;
      return true;
    } catch (e) {
      console.warn('Failed to initialize SpeechRecognition instance:', e);
      return false;
    }
  }

  public async start(options: SpeechRecognitionOptions): Promise<void> {
    if (!this.isAvailable()) {
      options.onError({
        code: 'unsupported',
        message: 'Web Speech API is not supported in this browser.',
        diagnostic: 'Your current browser or webview environment does not implement window.SpeechRecognition. Use Chrome or the text fallback.',
        canRetry: false,
        suggestTextFallback: true,
        providerId: this.id,
      });
      return;
    }

    // Guard against duplicate concurrent sessions
    if (this.listening || this.starting) {
      this.abort();
      await new Promise((r) => setTimeout(r, 100));
    }

    this.starting = true;

    // Step 1: Pre-flight microphone permission
    const hasMic = await this.requestMicrophonePermission();
    if (!hasMic) {
      this.starting = false;
      options.onError({
        code: 'not-allowed',
        message: 'Microphone permission denied or no audio input available.',
        diagnostic: 'Please allow microphone access in your browser address bar/system settings.',
        canRetry: true,
        suggestTextFallback: true,
        providerId: this.id,
      });
      return;
    }

    if (!this.initRecognition()) {
      this.starting = false;
      options.onError({
        code: 'unsupported',
        message: 'Could not initialize speech recognizer.',
        diagnostic: 'SpeechRecognition instance creation failed.',
        canRetry: false,
        suggestTextFallback: true,
        providerId: this.id,
      });
      return;
    }

    try {
      this.recognition.lang = options.language || 'en-IN';

      this.recognition.onstart = () => {
        this.listening = true;
        this.starting = false;
        options.onStart?.();
      };

      this.recognition.onresult = (event: any) => {
        let final = '';
        let interim = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            final += piece;
          } else {
            interim += piece;
          }
        }

        if (final) {
          options.onResult(final.trim(), true);
        } else if (interim) {
          options.onResult(interim.trim(), false);
        }
      };

      this.recognition.onerror = (event: any) => {
        console.warn('WebSpeechProvider error event:', event.error);
        this.listening = false;
        this.starting = false;

        const errorDetails = this.mapRecognitionError(event.error, options.language);
        options.onError(errorDetails);
      };

      this.recognition.onend = () => {
        this.listening = false;
        this.starting = false;
        options.onEnd?.();
      };

      this.recognition.start();
    } catch (err: any) {
      this.listening = false;
      this.starting = false;
      console.warn('WebSpeechProvider start error:', err);

      if (err.message && err.message.includes('already started')) {
        // Recognition is already active, ignore duplicate start
        return;
      }

      options.onError({
        code: 'provider_error',
        message: 'Failed to start microphone recognition.',
        diagnostic: err.message || 'Unknown error while starting recognition.',
        canRetry: true,
        suggestTextFallback: true,
        providerId: this.id,
      });
    }
  }

  private mapRecognitionError(error: string, language: SupportedLanguage): SpeechErrorDetails {
    switch (error) {
      case 'network':
        return {
          code: 'network',
          message: 'Network error occurred during speech recognition.',
          diagnostic:
            'The browser speech recognition service (Google Cloud Speech) could not be reached. ' +
            'This commonly occurs in embedded webviews, firewalled networks, or offline mode. ' +
            'You can retry, switch to an Indic speech provider (Bhashini/AI4Bharat), or type below.',
          canRetry: true,
          suggestTextFallback: true,
          providerId: this.id,
        };

      case 'not-allowed':
      case 'permission-denied':
        return {
          code: 'not-allowed',
          message: 'Microphone permission denied.',
          diagnostic: 'Microphone access is blocked by browser or OS settings. Please grant microphone access to continue speaking.',
          canRetry: true,
          suggestTextFallback: true,
          providerId: this.id,
        };

      case 'no-speech':
        return {
          code: 'no-speech',
          message: 'No speech was detected.',
          diagnostic: 'Microphone was listening, but did not detect audio input. Please speak clearly into the microphone.',
          canRetry: true,
          suggestTextFallback: true,
          providerId: this.id,
        };

      case 'audio-capture':
        return {
          code: 'audio-capture',
          message: 'No microphone found.',
          diagnostic: 'No audio capture device was detected on your system. Connect a microphone or use keyboard input.',
          canRetry: false,
          suggestTextFallback: true,
          providerId: this.id,
        };

      case 'aborted':
        return {
          code: 'aborted',
          message: 'Speech recognition was stopped.',
          diagnostic: 'The recording session was aborted by user or system.',
          canRetry: true,
          suggestTextFallback: false,
          providerId: this.id,
        };

      case 'language-not-supported':
        return {
          code: 'provider_error',
          message: `Language ${language} is not supported by your browser's speech engine.`,
          diagnostic: 'Web Speech API in this browser does not support the requested regional language model. Try English (en-IN) or an Indic provider.',
          canRetry: true,
          suggestTextFallback: true,
          providerId: this.id,
        };

      default:
        return {
          code: 'unknown',
          message: `Speech recognition notice: ${error}.`,
          diagnostic: `Browser SpeechRecognition returned error: "${error}". You can retry or use manual text input.`,
          canRetry: true,
          suggestTextFallback: true,
          providerId: this.id,
        };
    }
  }

  public async stop(): Promise<void> {
    if (this.recognition && (this.listening || this.starting)) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
    }
    this.listening = false;
    this.starting = false;
  }

  public abort(): void {
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // ignore
      }
    }
    this.listening = false;
    this.starting = false;
  }

  public isListening(): boolean {
    return this.listening;
  }
}
