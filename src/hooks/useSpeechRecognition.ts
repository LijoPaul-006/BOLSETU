import { useCallback, useEffect, useRef, useState } from 'react';
import { SupportedLanguage } from '../types';
import {
  speechRecognitionService,
  SpeechErrorDetails,
  SpeechProviderId,
  SpeechProviderMetadata,
} from '../services/speech';

interface UseSpeechRecognitionReturn {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  error: string | null;
  errorDetails: SpeechErrorDetails | null;
  isSupported: boolean;
  activeProvider: SpeechProviderId;
  availableProviders: SpeechProviderMetadata[];
  setActiveProvider: (id: SpeechProviderId) => void;
  startListening: (lang?: SupportedLanguage) => void;
  stopListening: () => void;
  resetTranscript: () => void;
  setManualTranscript: (val: string) => void;
  retry: () => void;
  isEmbeddedBrowser: boolean;
}

export function useSpeechRecognition(
  defaultLanguage: SupportedLanguage = 'en-IN'
): UseSpeechRecognitionReturn {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<SpeechErrorDetails | null>(null);
  const [activeProvider, setActiveProviderState] = useState<SpeechProviderId>(
    speechRecognitionService.getActiveProviderId()
  );

  const currentLangRef = useRef<SupportedLanguage>(defaultLanguage);
  const lastLangRef = useRef<SupportedLanguage>(defaultLanguage);

  useEffect(() => {
    currentLangRef.current = defaultLanguage;
  }, [defaultLanguage]);

  useEffect(() => {
    return () => {
      speechRecognitionService.abort();
    };
  }, []);

  const handleSetProvider = useCallback((id: SpeechProviderId) => {
    speechRecognitionService.setActiveProvider(id);
    setActiveProviderState(id);
    setError(null);
    setErrorDetails(null);
  }, []);

  const startListening = useCallback(
    (lang: SupportedLanguage = currentLangRef.current) => {
      currentLangRef.current = lang;
      lastLangRef.current = lang;
      setError(null);
      setErrorDetails(null);
      setInterimTranscript('');

      speechRecognitionService.startListening({
        language: lang,
        onStart: () => {
          setIsListening(true);
          setError(null);
          setErrorDetails(null);
        },
        onResult: (text: string, isFinal: boolean) => {
          if (isFinal) {
            setTranscript((prev) => (prev ? `${prev} ${text}` : text).trim());
            setInterimTranscript('');
          } else {
            setInterimTranscript(text);
          }
        },
        onError: (err: SpeechErrorDetails) => {
          setIsListening(false);
          setErrorDetails(err);
          setError(err.message);
        },
        onEnd: () => {
          setIsListening(false);
          setInterimTranscript('');
        },
      });
    },
    []
  );

  const stopListening = useCallback(() => {
    speechRecognitionService.stopListening();
    setIsListening(false);
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
    setError(null);
    setErrorDetails(null);
  }, []);

  const setManualTranscript = useCallback((val: string) => {
    setTranscript(val);
    setInterimTranscript('');
  }, []);

  const retry = useCallback(() => {
    startListening(lastLangRef.current);
  }, [startListening]);

  const isSupported = speechRecognitionService.getActiveProvider().isAvailable();
  const availableProviders = speechRecognitionService.getAvailableProviders();
  const isEmbedded = speechRecognitionService.isEmbeddedBrowser();

  return {
    isListening,
    transcript,
    interimTranscript,
    error,
    errorDetails,
    isSupported,
    activeProvider,
    availableProviders,
    setActiveProvider: handleSetProvider,
    startListening,
    stopListening,
    resetTranscript,
    setManualTranscript,
    retry,
    isEmbeddedBrowser: isEmbedded,
  };
}
