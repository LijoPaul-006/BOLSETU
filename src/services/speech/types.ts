import { SupportedLanguage } from '../../types';

export type SpeechProviderId = 'web-speech' | 'bhashini' | 'ai4bharat';

export type SpeechRecognitionState = 'idle' | 'starting' | 'listening' | 'processing' | 'error';

export type SpeechErrorCode =
  | 'network'
  | 'not-allowed'
  | 'no-speech'
  | 'audio-capture'
  | 'unsupported'
  | 'aborted'
  | 'busy'
  | 'provider_error'
  | 'unknown';

export interface SpeechErrorDetails {
  code: SpeechErrorCode;
  message: string;
  diagnostic: string;
  canRetry: boolean;
  suggestTextFallback: boolean;
  providerId: SpeechProviderId;
}

export interface SpeechRecognitionCallbacks {
  onStart?: () => void;
  onResult: (transcript: string, isFinal: boolean) => void;
  onError: (error: SpeechErrorDetails) => void;
  onEnd?: () => void;
}

export interface SpeechRecognitionOptions extends SpeechRecognitionCallbacks {
  language: SupportedLanguage;
}

export interface SpeechProviderMetadata {
  id: SpeechProviderId;
  name: string;
  description: string;
  isAvailable: boolean;
  isConfigured: boolean;
}

export interface ISpeechRecognitionProvider {
  readonly id: SpeechProviderId;
  readonly name: string;
  readonly description: string;

  isAvailable(): boolean;
  isConfigured(): boolean;
  requestMicrophonePermission(): Promise<boolean>;
  start(options: SpeechRecognitionOptions): Promise<void>;
  stop(): Promise<void>;
  abort(): void;
  isListening(): boolean;
}
