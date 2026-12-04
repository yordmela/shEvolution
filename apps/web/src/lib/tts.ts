import { ApiRoutes } from '@biruh-enat/shared';

const API_BASE = import.meta.env.VITE_API_BASE ?? '/api';

const LANG_BCP47: Record<string, string> = {
  en: 'en-US',
  am: 'am-ET',
  om: 'om-ET',
  ti: 'ti-ET',
};

let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null;
let currentAudio: HTMLAudioElement | null = null;

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!window.speechSynthesis) return Promise.resolve([]);
  if (!voicesReady) {
    voicesReady = new Promise((resolve) => {
      const read = () => window.speechSynthesis.getVoices();
      const existing = read();
      if (existing.length) {
        resolve(existing);
        return;
      }
      const onChange = () => {
        const list = read();
        if (!list.length) return;
        window.speechSynthesis.removeEventListener('voiceschanged', onChange);
        resolve(list);
      };
      window.speechSynthesis.addEventListener('voiceschanged', onChange);
      // Safari / some Chrome builds need a kick
      window.setTimeout(() => resolve(read()), 500);
    });
  }
  return voicesReady;
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: string,
): SpeechSynthesisVoice | null {
  const bcp = LANG_BCP47[lang] || 'en-US';
  const prefix = bcp.slice(0, 2).toLowerCase();
  return (
    voices.find((v) => v.lang.toLowerCase() === bcp.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-`)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
    null
  );
}

/** Local browser speech only when a matching voice exists. */
async function speakBrowser(text: string, lang: string): Promise<boolean> {
  if (!window.speechSynthesis) return false;
  const voices = await loadVoices();
  const voice = pickVoice(voices, lang);
  // Never silently fall back to English for am/om/ti — that sounds "broken"
  if (!voice && lang !== 'en') return false;

  return new Promise((resolve) => {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.slice(0, 600));
    u.lang = voice?.lang || LANG_BCP47[lang] || 'en-US';
    if (voice) u.voice = voice;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    window.speechSynthesis.speak(u);
  });
}

async function speakServer(
  text: string,
  lang: string,
): Promise<{ fallbackNote?: string }> {
  stopSpeaking();
  const res = await fetch(`${API_BASE}${ApiRoutes.tts}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 800), lang }),
  });
  if (!res.ok) {
    let message = 'Voice playback failed for this language';
    try {
      const json = (await res.json()) as {
        error?: { message?: string } | string;
      };
      if (typeof json.error === 'string') message = json.error;
      else if (json.error?.message) message = json.error.message;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  const used = res.headers.get('X-TTS-Lang') || lang;
  const fallback = res.headers.get('X-TTS-Fallback') || undefined;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  currentAudio = audio;
  await new Promise<void>((resolve, reject) => {
    audio.onended = () => {
      URL.revokeObjectURL(url);
      if (currentAudio === audio) currentAudio = null;
      resolve();
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      if (currentAudio === audio) currentAudio = null;
      reject(new Error('Could not play audio'));
    };
    void audio.play().catch(reject);
  });
  return {
    fallbackNote:
      fallback ||
      (used !== lang
        ? `Played with ${used} voice (no native ${lang} voice on this device)`
        : undefined),
  };
}

export function stopSpeaking() {
  window.speechSynthesis?.cancel();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
}

/**
 * Speak text in the selected app language.
 * Uses a matching system voice when available; otherwise server TTS (am/om/ti/en).
 */
export async function speakText(
  text: string,
  lang: string,
): Promise<{ via: 'browser' | 'server'; note?: string }> {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return { via: 'browser' };

  const usedBrowser = await speakBrowser(cleaned, lang);
  if (usedBrowser) return { via: 'browser' };

  const server = await speakServer(cleaned, lang);
  return { via: 'server', note: server.fallbackNote };
}

export function languageHasLocalVoice(
  lang: string,
  voices: SpeechSynthesisVoice[],
): boolean {
  return Boolean(pickVoice(voices, lang));
}

export { loadVoices };
