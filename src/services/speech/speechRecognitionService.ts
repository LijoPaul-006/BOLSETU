import {
  ISpeechRecognitionProvider,
  SpeechProviderId,
  SpeechProviderMetadata,
  SpeechRecognitionOptions,
} from './types';
import { WebSpeechProvider } from './webSpeechProvider';
import { BhashiniSpeechProvider } from './bhashiniProvider';

class SpeechRecognitionService {
  private providers: Map<SpeechProviderId, ISpeechRecognitionProvider> = new Map();
  private activeProviderId: SpeechProviderId = 'web-speech';

  constructor() {
    this.registerProvider(new WebSpeechProvider());
    this.registerProvider(new BhashiniSpeechProvider());

    // If Bhashini is explicitly configured with API key in .env, prioritize it
    const bhashini = this.providers.get('bhashini');
    if (bhashini && bhashini.isConfigured()) {
      this.activeProviderId = 'bhashini';
    } else {
      this.activeProviderId = 'web-speech';
    }
  }

  public registerProvider(provider: ISpeechRecognitionProvider): void {
    this.providers.set(provider.id, provider);
  }

  public getAvailableProviders(): SpeechProviderMetadata[] {
    return Array.from(this.providers.values()).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      isAvailable: p.isAvailable(),
      isConfigured: p.isConfigured(),
    }));
  }

  public getActiveProvider(): ISpeechRecognitionProvider {
    const provider = this.providers.get(this.activeProviderId);
    if (!provider) {
      // Fallback to first available
      return this.providers.values().next().value as ISpeechRecognitionProvider;
    }
    return provider;
  }

  public setActiveProvider(id: SpeechProviderId): boolean {
    if (this.providers.has(id)) {
      if (this.isListening()) {
        this.abort();
      }
      this.activeProviderId = id;
      return true;
    }
    return false;
  }

  public getActiveProviderId(): SpeechProviderId {
    return this.activeProviderId;
  }

  public async startListening(options: SpeechRecognitionOptions): Promise<void> {
    const provider = this.getActiveProvider();

    // If current provider is not available, check if alternative is available
    if (!provider.isAvailable()) {
      const fallback = Array.from(this.providers.values()).find((p) => p.isAvailable());
      if (fallback) {
        this.activeProviderId = fallback.id;
        return fallback.start(options);
      }
    }

    return provider.start(options);
  }

  public async stopListening(): Promise<void> {
    const provider = this.getActiveProvider();
    return provider.stop();
  }

  public abort(): void {
    const provider = this.getActiveProvider();
    provider.abort();
  }

  public isListening(): boolean {
    const provider = this.getActiveProvider();
    return provider.isListening();
  }

  public async requestMicrophonePermission(): Promise<boolean> {
    const provider = this.getActiveProvider();
    return provider.requestMicrophonePermission();
  }

  public isEmbeddedBrowser(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    // Detect typical embedded webviews, Electron, headless shells, or web workers
    return (
      ua.includes('Electron') ||
      ua.includes('Headless') ||
      ua.includes('wv') ||
      ua.includes('Playwright') ||
      (typeof window !== 'undefined' && !(window as any).chrome?.webstore && !(window as any).chrome?.runtime)
    );
  }
}

export const speechRecognitionService = new SpeechRecognitionService();
