import { useCallback, useEffect, useRef, useState } from 'react';
import { SupportedLanguage } from '../types';

interface UseSpeechRecognitionReturn {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  error: string | null;
  isSupported: boolean;
  startListening: (lang?: SupportedLanguage) => void;
  stopListening: () => void;
  resetTranscript: () => void;
  setManualTranscript: (val: string) => void;
}

export function useSpeechRecognition(defaultLanguage: SupportedLanguage = 'en-IN'): UseSpeechRecognitionReturn {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(true);

  const recognitionRef = useRef<any>(null);
  const currentLangRef = useRef<SupportedLanguage>(defaultLanguage);

  useEffect(() => {
    const SpeechRecognitionClass =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      setIsSupported(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionClass();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;
    } catch (e) {
      console.warn('SpeechRecognition initialization error:', e);
      setIsSupported(false);
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const startListening = useCallback(
    (lang: SupportedLanguage = currentLangRef.current) => {
      currentLangRef.current = lang;
      setError(null);
      setInterimTranscript('');

      if (!recognitionRef.current) {
        setIsSupported(false);
        setError('Browser speech recognition is not supported in this browser. Please use Chrome/Edge or text fallback.');
        return;
      }

      try {
        recognitionRef.current.lang = lang;
        recognitionRef.current.onstart = () => {
          setIsListening(true);
          setError(null);
        };

        recognitionRef.current.onresult = (event: any) => {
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
            setTranscript((prev) => (prev ? `${prev} ${final}` : final).trim());
          }
          setInterimTranscript(interim);
        };

        recognitionRef.current.onerror = (event: any) => {
          console.warn('Speech recognition error event:', event.error);
          setIsListening(false);
          switch (event.error) {
            case 'not-allowed':
            case 'permission-denied':
              setError('Microphone permission denied. Please enable mic access in your browser settings.');
              break;
            case 'no-speech':
              setError('No speech detected. Please tap the mic and speak clearly.');
              break;
            case 'network':
              setError('Network error occurred during speech recognition. You can type below.');
              break;
            case 'audio-capture':
              setError('No microphone found. Please connect a microphone or use text input.');
              break;
            default:
              setError(`Speech recognition notice: ${event.error}. You can edit or type below.`);
              break;
          }
        };

        recognitionRef.current.onend = () => {
          setIsListening(false);
          setInterimTranscript('');
        };

        recognitionRef.current.start();
      } catch (err: any) {
        console.warn('Failed to start speech recognition:', err);
        setIsListening(false);
        // If already started, ignore or restart
        if (err.message && !err.message.includes('already started')) {
          setError('Microphone is busy. Please try again or type below.');
        }
      }
    },
    []
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current && isListening) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, [isListening]);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
    setError(null);
  }, []);

  const setManualTranscript = useCallback((val: string) => {
    setTranscript(val);
    setInterimTranscript('');
  }, []);

  return {
    isListening,
    transcript,
    interimTranscript,
    error,
    isSupported,
    startListening,
    stopListening,
    resetTranscript,
    setManualTranscript,
  };
}
