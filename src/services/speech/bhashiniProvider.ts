import { ISpeechRecognitionProvider, SpeechProviderId, SpeechRecognitionOptions } from './types';
import { SupportedLanguage } from '../../types';

export class BhashiniSpeechProvider implements ISpeechRecognitionProvider {
  public readonly id: SpeechProviderId = 'bhashini';
  public readonly name = 'BHASHINI (Government of India Indic ASR)';
  public readonly description =
    'Dedicated national AI engine for Indian Kirana languages (Kannada, Hindi, English) developed by NLTM / AI4Bharat.';

  private listening: boolean = false;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private mediaStream: MediaStream | null = null;

  private userId: string = import.meta.env.VITE_BHASHINI_USER_ID || '';
  private apiKey: string = import.meta.env.VITE_BHASHINI_API_KEY || '';
  private pipelineId: string = import.meta.env.VITE_BHASHINI_PIPELINE_ID || '';
  private inferenceUrl: string =
    import.meta.env.VITE_BHASHINI_INFERENCE_URL ||
    'https://dhruva-api.bhashini.gov.in/services/inference/pipeline';

  public isAvailable(): boolean {
    if (typeof window === 'undefined') return false;
    return !!(
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  public isConfigured(): boolean {
    return !!(this.apiKey && (this.userId || this.pipelineId));
  }

  public async requestMicrophonePermission(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      return true;
    } catch (err: any) {
      console.warn('Bhashini mic permission request failed:', err);
      return false;
    }
  }

  public async start(options: SpeechRecognitionOptions): Promise<void> {
    if (!this.isAvailable()) {
      options.onError({
        code: 'unsupported',
        message: 'Audio recording is not supported in this browser.',
        diagnostic: 'MediaRecorder API is required for BHASHINI audio capture.',
        canRetry: false,
        suggestTextFallback: true,
        providerId: this.id,
      });
      return;
    }

    if (this.listening) {
      this.abort();
      await new Promise((r) => setTimeout(r, 100));
    }

    this.audioChunks = [];

    // Pre-flight mic permission
    const hasMic = await this.requestMicrophonePermission();
    if (!hasMic) {
      options.onError({
        code: 'not-allowed',
        message: 'Microphone permission denied for BHASHINI audio recording.',
        diagnostic: 'Please allow microphone access in your browser to record speech.',
        canRetry: true,
        suggestTextFallback: true,
        providerId: this.id,
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      this.mediaStream = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
        ? 'audio/ogg;codecs=opus'
        : 'audio/webm';

      const recorder = new MediaRecorder(stream, { mimeType });
      this.mediaRecorder = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      recorder.onstart = () => {
        this.listening = true;
        options.onStart?.();
      };

      recorder.onerror = (err) => {
        console.warn('MediaRecorder error:', err);
        this.listening = false;
        options.onError({
          code: 'audio-capture',
          message: 'Error recording microphone audio.',
          diagnostic: 'MediaRecorder encountered a capture error.',
          canRetry: true,
          suggestTextFallback: true,
          providerId: this.id,
        });
      };

      recorder.onstop = async () => {
        this.listening = false;
        this.cleanStream();

        if (this.audioChunks.length === 0) {
          options.onError({
            code: 'no-speech',
            message: 'No speech audio captured.',
            diagnostic: 'The audio stream contained 0 bytes. Speak clearly into the microphone.',
            canRetry: true,
            suggestTextFallback: true,
            providerId: this.id,
          });
          return;
        }

        const audioBlob = new Blob(this.audioChunks, { type: mimeType });
        await this.processRecordedAudio(audioBlob, options);
      };

      recorder.start(250); // Record in 250ms chunks
    } catch (err: any) {
      this.listening = false;
      this.cleanStream();
      options.onError({
        code: 'audio-capture',
        message: 'Could not start microphone recording for BHASHINI.',
        diagnostic: err?.message || 'Failed to initialize MediaRecorder.',
        canRetry: true,
        suggestTextFallback: true,
        providerId: this.id,
      });
    }
  }

  private cleanStream(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
  }

  public async stop(): Promise<void> {
    if (this.mediaRecorder && this.listening && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
    }
    this.listening = false;
  }

  public abort(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
    }
    this.cleanStream();
    this.listening = false;
    this.audioChunks = [];
  }

  public isListening(): boolean {
    return this.listening;
  }

  private mapLanguageToBhashiniCode(lang: SupportedLanguage): string {
    switch (lang) {
      case 'hi-IN':
        return 'hi';
      case 'kn-IN':
        return 'kn';
      case 'en-IN':
      default:
        return 'en';
    }
  }

  private async processRecordedAudio(
    audioBlob: Blob,
    options: SpeechRecognitionOptions
  ): Promise<void> {
    const langCode = this.mapLanguageToBhashiniCode(options.language);

    if (!this.isConfigured()) {
      options.onError({
        code: 'provider_error',
        message: 'BHASHINI Indic ASR credentials not configured.',
        diagnostic:
          `Microphone audio (${Math.round(audioBlob.size / 1024)} KB) was recorded successfully. ` +
          `To transcribe ${options.language} with Government of India BHASHINI/AI4Bharat, set VITE_BHASHINI_API_KEY in your environment, or switch to Web Speech / manual text input.`,
        canRetry: true,
        suggestTextFallback: true,
        providerId: this.id,
      });
      options.onEnd?.();
      return;
    }

    try {
      // Convert blob to base64
      const buffer = await audioBlob.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64Audio = btoa(binary);

      const requestBody = {
        pipelineTasks: [
          {
            taskType: 'asr',
            config: {
              language: {
                sourceLanguage: langCode,
              },
            },
          },
        ],
        inputData: {
          audio: [
            {
              audioContent: base64Audio,
            },
          ],
        },
      };

      const response = await fetch(this.inferenceUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: this.apiKey,
          ...(this.userId ? { userID: this.userId } : {}),
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`BHASHINI API HTTP error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const output =
        data?.pipelineResponse?.[0]?.output?.[0]?.source ||
        data?.pipelineResponse?.[0]?.output?.[0]?.transcript ||
        '';

      if (output && output.trim()) {
        options.onResult(output.trim(), true);
      } else {
        options.onError({
          code: 'no-speech',
          message: 'BHASHINI did not detect distinct speech words.',
          diagnostic: 'The Indic speech model returned an empty transcript. Try speaking closer to the microphone.',
          canRetry: true,
          suggestTextFallback: true,
          providerId: this.id,
        });
      }
    } catch (err: any) {
      console.warn('BHASHINI transcription request failed:', err);
      options.onError({
        code: 'network',
        message: 'Failed to reach BHASHINI Indic ASR service.',
        diagnostic: err?.message || 'Network request to BHASHINI inference pipeline failed.',
        canRetry: true,
        suggestTextFallback: true,
        providerId: this.id,
      });
    } finally {
      options.onEnd?.();
    }
  }
}
