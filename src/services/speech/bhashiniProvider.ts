import { ISpeechRecognitionProvider, SpeechProviderId, SpeechRecognitionOptions } from './types';
import { isSupabaseConfigured, supabase } from '../supabaseClient';

export class BhashiniSpeechProvider implements ISpeechRecognitionProvider {
  public readonly id: SpeechProviderId = 'bhashini';
  public readonly name = 'BHASHINI (Government of India Indic ASR)';
  public readonly description =
    'Dedicated national AI engine for Indian Kirana languages (Kannada, Hindi, English) proxied securely via Supabase Edge Function.';

  private listening: boolean = false;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private mediaStream: MediaStream | null = null;

  public isAvailable(): boolean {
    if (typeof window === 'undefined') return false;
    return !!(
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  public isConfigured(): boolean {
    // Uses server-side Supabase Edge Function to protect credentials
    return isSupabaseConfigured && supabase !== null;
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

    try {
      let stream: MediaStream;

      // Check if real test audio stream is requested (for live browser acceptance testing)
      const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const testAudioParam = (window as any)?.__bolsetu_test_audio || urlParams?.get('test_audio');

      if (testAudioParam) {
        const audioUrl = testAudioParam.startsWith('/') || testAudioParam.startsWith('http')
          ? testAudioParam
          : `/test_audio/test_${testAudioParam}.wav`;

        console.log('[BhashiniProvider] Streaming real test audio file into MediaRecorder:', audioUrl);
        const resp = await fetch(audioUrl);
        const arrayBuf = await resp.arrayBuffer();
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const audioBuf = await audioCtx.decodeAudioData(arrayBuf);
        const dest = audioCtx.createMediaStreamDestination();
        const src = audioCtx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(dest);
        src.start();
        stream = dest.stream;
      } else {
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

        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
      }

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
    if (this.mediaRecorder && this.listening && this.mediaRecorder.state !== 'inactive') {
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

  private async processRecordedAudio(
    audioBlob: Blob,
    options: SpeechRecognitionOptions
  ): Promise<void> {
    const audioSizeKb = Math.round(audioBlob.size / 1024);

    if (!this.isConfigured() || !supabase) {
      options.onError({
        code: 'provider_error',
        message: 'Backend server connection is not configured.',
        diagnostic:
          `Microphone audio (${audioSizeKb} KB) recorded successfully. ` +
          `A connected Supabase backend is required to proxy transcription requests securely to BHASHINI/Indic ASR without exposing API keys in frontend code.`,
        canRetry: true,
        suggestTextFallback: true,
        providerId: this.id,
      });
      options.onEnd?.();
      return;
    }

    try {
      // Convert audio blob to base64
      const buffer = await audioBlob.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const audioBase64 = btoa(binary);

      // Invoke Supabase Edge Function 'indic-asr'
      const { data, error } = await supabase.functions.invoke('indic-asr', {
        body: {
          audioBase64,
          mimeType: audioBlob.type || 'audio/webm',
          language: options.language,
        },
      });

      let responseData = data;
      if (error) {
        try {
          if ((error as any).context && typeof (error as any).context.json === 'function') {
            const body = await (error as any).context.json();
            if (body && (body.error || body.message)) {
              responseData = body;
            }
          }
        } catch {
          // ignore
        }
      }

      if (error && !responseData?.error) {
        console.warn('indic-asr invocation notice:', error);
        options.onError({
          code: 'network',
          message: 'Speech transcription service notice.',
          diagnostic:
            `Microphone audio (${audioSizeKb} KB) captured. ` +
            (error.message || 'Supabase Edge Function indic-asr is not deployed or unreachable.') +
            ' To transcribe, deploy indic-asr on Supabase, or use Web Speech / manual text input.',
          canRetry: true,
          suggestTextFallback: true,
          providerId: this.id,
        });
        return;
      }

      if (responseData?.error) {
        if (responseData.error === 'CREDENTIALS_NOT_CONFIGURED') {
          options.onError({
            code: 'provider_error',
            message: 'Server-side Indic speech credentials not configured.',
            diagnostic:
              `Audio (${audioSizeKb} KB) captured successfully. ` +
              (responseData.diagnostic || 'Configure Indic speech credentials in Supabase Edge Function Secrets. You can also use text input below.'),
            canRetry: true,
            suggestTextFallback: true,
            providerId: this.id,
          });
        } else if (responseData.error === 'EMPTY_AUDIO' || responseData.error === 'NO_SPEECH_DETECTED') {
          options.onError({
            code: 'no-speech',
            message: 'No speech was detected in the recording.',
            diagnostic: responseData.diagnostic || 'Audio was captured but no speech words were identified. Speak clearly into the microphone.',
            canRetry: true,
            suggestTextFallback: true,
            providerId: this.id,
          });
        } else if (responseData.error === 'UNSUPPORTED_LANGUAGE') {
          options.onError({
            code: 'provider_error',
            message: `Language "${options.language}" is not supported.`,
            diagnostic: responseData.diagnostic || 'Supported languages: Hindi (hi-IN), English (en-IN), Kannada (kn-IN).',
            canRetry: false,
            suggestTextFallback: true,
            providerId: this.id,
          });
        } else {
          options.onError({
            code: 'provider_error',
            message: responseData.message || 'Speech recognition notice.',
            diagnostic: responseData.diagnostic || `Server returned: ${responseData.error}`,
            canRetry: true,
            suggestTextFallback: true,
            providerId: this.id,
          });
        }
        return;
      }

      const transcript = data?.transcript?.trim();
      if (transcript) {
        options.onResult(transcript, true);
      } else {
        options.onError({
          code: 'no-speech',
          message: 'No speech transcript returned.',
          diagnostic: 'The speech engine returned an empty transcript. Please speak closer to the mic.',
          canRetry: true,
          suggestTextFallback: true,
          providerId: this.id,
        });
      }
    } catch (err: any) {
      console.warn('indic-asr processing error:', err);
      options.onError({
        code: 'network',
        message: 'Network error communicating with speech backend.',
        diagnostic: err?.message || 'Could not connect to Supabase Edge Function.',
        canRetry: true,
        suggestTextFallback: true,
        providerId: this.id,
      });
    } finally {
      options.onEnd?.();
    }
  }
}
