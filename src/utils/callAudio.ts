import { synthesizeElevenLabsSpeechApi } from '../services/api';

export function stopAllSpeech(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore
  }
}

export interface SpeakHandle {
  done: Promise<'elevenlabs' | 'browser' | 'cancelled'>;
  stop: () => void;
}

/**
 * Strips light markdown characters so spoken AI replies sound natural.
 */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/\[([^\]]+)\]/g, '$1')
    .replace(/[*_`#>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2200);
}

/**
 * Speaks text using ElevenLabs HD Neural Voice when configured, falling back
 * seamlessly to browser SpeechSynthesis if ElevenLabs is unavailable.
 */
export function speakWithFallback(
  rawText: string,
  options: {
    elevenLabsEnabled: boolean;
    voiceId?: string;
    muted?: boolean;
    onEngine?: (engine: 'elevenlabs' | 'browser') => void;
  }
): SpeakHandle {
  const text = cleanForSpeech(rawText);
  let cancelled = false;
  let audioEl: HTMLAudioElement | null = null;
  let blobUrl: string | null = null;
  const abortCtrl = new AbortController();

  const cleanupAudio = () => {
    if (audioEl) {
      audioEl.pause();
      audioEl.src = '';
      audioEl = null;
    }
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
      blobUrl = null;
    }
  };

  const stop = () => {
    cancelled = true;
    abortCtrl.abort();
    cleanupAudio();
    stopAllSpeech();
  };

  const playBrowserSpeech = (): Promise<'browser' | 'cancelled'> =>
    new Promise((resolve) => {
      if (cancelled || options.muted || !text) {
        resolve('cancelled');
        return;
      }
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve('cancelled');
        return;
      }
      try {
        stopAllSpeech();
        options.onEngine?.('browser');
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.0;
        utter.pitch = 1.0;
        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => /en/i.test(v.lang) && /natural|google|samantha|aria|jenny|zira/i.test(v.name)) ||
          voices.find((v) => /en/i.test(v.lang));
        if (preferred) utter.voice = preferred;
        utter.onend = () => resolve(cancelled ? 'cancelled' : 'browser');
        utter.onerror = () => resolve('cancelled');
        window.speechSynthesis.speak(utter);
      } catch {
        resolve('cancelled');
      }
    });

  const done = (async (): Promise<'elevenlabs' | 'browser' | 'cancelled'> => {
    if (cancelled || options.muted || !text) return 'cancelled';
    if (options.elevenLabsEnabled) {
      try {
        const blob = await synthesizeElevenLabsSpeechApi(text, options.voiceId, abortCtrl.signal);
        if (cancelled) return 'cancelled';
        blobUrl = URL.createObjectURL(blob);
        audioEl = new Audio(blobUrl);
        options.onEngine?.('elevenlabs');
        await new Promise<void>((resolve, reject) => {
          if (!audioEl) {
            resolve();
            return;
          }
          audioEl.onended = () => resolve();
          audioEl.onerror = () => reject(new Error('Audio playback failed'));
          void audioEl.play().catch(reject);
        });
        cleanupAudio();
        return cancelled ? 'cancelled' : 'elevenlabs';
      } catch {
        cleanupAudio();
        if (cancelled) return 'cancelled';
        // Automatic graceful fallback to browser speech synthesis
      }
    }
    return playBrowserSpeech();
  })();

  return { done, stop };
}

export function formatCallDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function speakPublicInterview(
  rawText: string,
  options: {
    token: string;
    voiceId?: string;
    language?: string;
    muted?: boolean;
    onEngine?: (engine: 'elevenlabs' | 'browser') => void;
  }
): SpeakHandle {
  const text = cleanForSpeech(rawText).slice(0, 680);
  let cancelled = false;
  let audioEl: HTMLAudioElement | null = null;
  let blobUrl: string | null = null;
  const abortCtrl = new AbortController();

  const cleanupAudio = () => {
    if (audioEl) {
      audioEl.pause();
      audioEl.src = '';
      audioEl = null;
    }
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
      blobUrl = null;
    }
  };

  const stop = () => {
    cancelled = true;
    abortCtrl.abort();
    cleanupAudio();
    stopAllSpeech();
  };

  const playBrowserSpeech = (): Promise<'browser' | 'cancelled'> =>
    new Promise((resolve) => {
      if (cancelled || options.muted || !text) {
        resolve('cancelled');
        return;
      }
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve('cancelled');
        return;
      }
      try {
        stopAllSpeech();
        options.onEngine?.('browser');
        const utter = new SpeechSynthesisUtterance(text);
        if (options.language) utter.lang = options.language;
        utter.rate = 0.98;
        utter.pitch = 1.0;
        const voices = window.speechSynthesis.getVoices();
        const langPrefix = (options.language || 'en').slice(0, 2).toLowerCase();
        const preferred =
          voices.find(
            (v) => v.lang.toLowerCase().startsWith(langPrefix) && /natural|google|samantha|aria|jenny|zira/i.test(v.name)
          ) || voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
        if (preferred) utter.voice = preferred;
        utter.onend = () => resolve(cancelled ? 'cancelled' : 'browser');
        utter.onerror = () => resolve('cancelled');
        window.speechSynthesis.speak(utter);
      } catch {
        resolve('cancelled');
      }
    });

  const done = (async (): Promise<'elevenlabs' | 'browser' | 'cancelled'> => {
    if (cancelled || options.muted || !text) return 'cancelled';
    if (/^int_[a-zA-Z0-9_-]{20,64}$/.test(options.token)) {
      try {
        const res = await fetch('/api/interviews/public/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: options.token,
            text,
            ...(options.voiceId ? { voiceId: options.voiceId } : {}),
          }),
          signal: abortCtrl.signal,
        });
        if (!res.ok) throw new Error('fallback');
        const blob = await res.blob();
        if (cancelled) return 'cancelled';
        blobUrl = URL.createObjectURL(blob);
        audioEl = new Audio(blobUrl);
        options.onEngine?.('elevenlabs');
        await new Promise<void>((resolve, reject) => {
          if (!audioEl) {
            resolve();
            return;
          }
          audioEl.onended = () => resolve();
          audioEl.onerror = () => reject(new Error('playback'));
          void audioEl.play().catch(reject);
        });
        cleanupAudio();
        return cancelled ? 'cancelled' : 'elevenlabs';
      } catch {
        cleanupAudio();
        if (cancelled) return 'cancelled';
      }
    }
    return playBrowserSpeech();
  })();

  return { done, stop };
}

