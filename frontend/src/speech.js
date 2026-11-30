/**
 * Browser Web Speech API + Backend Neural TTS wrapper.
 *
 * Output:
 * - Tries POST /api/tts (Sarvam / Google / Azure with hash caching) first.
 * - Falls back seamlessly to browser speechSynthesis when TTS_API_KEY is unset.
 * - Splits replies into sentences with a 250ms natural pause between sentences.
 * - Supports instant barge-in via stopSpeaking().
 *
 * Input:
 * - continuous=false, interimResults=true, maxAlternatives=3
 * - Fresh SpeechRecognition instance per attempt, 8s silence timeout.
 */

let cachedVoices = [];
let voicesLoadedPromise = null;
let neuralTtsStatus = 'unknown'; // 'unknown' | 'available' | 'unavailable'

let speakToken = 0;
let currentAudio = null;
let currentAudioUrl = null;

export function getCachedVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const current = window.speechSynthesis.getVoices();
  if (current.length > 0) cachedVoices = current;
  return cachedVoices;
}

export function ensureVoicesLoaded() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) {
    cachedVoices = existing;
    return Promise.resolve(cachedVoices);
  }
  if (voicesLoadedPromise) return voicesLoadedPromise;

  voicesLoadedPromise = new Promise((resolve) => {
    const finish = () => {
      const v = window.speechSynthesis.getVoices();
      if (v.length > 0) cachedVoices = v;
      resolve(cachedVoices);
    };
    const handler = () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', handler);
      finish();
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', handler);
    if ('onvoiceschanged' in window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = handler;
    }
    setTimeout(finish, 600);
  });

  return voicesLoadedPromise;
}

export function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported() {
  return Boolean(getSpeechRecognitionCtor());
}

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Instantly cancel any active neural audio or browser speechSynthesis (barge-in).
 */
export function stopSpeaking() {
  speakToken += 1;
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.src = '';
    } catch {
      // ignore
    }
    currentAudio = null;
  }
  if (currentAudioUrl) {
    try {
      URL.revokeObjectURL(currentAudioUrl);
    } catch {
      // ignore
    }
    currentAudioUrl = null;
  }
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

function scoreVoice(v, targetLocale) {
  let score = 0;
  const name = v.name.toLowerCase();
  const lang = v.lang.toLowerCase();
  if (lang === targetLocale) score += 30;
  if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 50;
  if (name.includes('google')) score += 40;
  if (!v.localService) score += 10;
  return score;
}

export function selectVoiceForLang(speechLang) {
  const voices = getCachedVoices();
  const target = (speechLang || 'hi-IN').toLowerCase();
  const prefix = target.slice(0, 2);

  const exactMatches = voices.filter(
    (v) => v.lang.toLowerCase() === target || v.lang.toLowerCase().startsWith(prefix)
  );
  if (exactMatches.length > 0) {
    const best = [...exactMatches].sort((a, b) => scoreVoice(b, target) - scoreVoice(a, target))[0];
    return { voice: best, fallbackUsed: false, fallbackLang: null };
  }

  const hiMatches = voices.filter((v) => v.lang.toLowerCase().startsWith('hi'));
  if (hiMatches.length > 0) {
    const best = [...hiMatches].sort((a, b) => scoreVoice(b, 'hi-in') - scoreVoice(a, 'hi-in'))[0];
    return { voice: best, fallbackUsed: true, fallbackLang: 'hi-IN' };
  }

  const enMatches = voices.filter(
    (v) => v.lang.toLowerCase() === 'en-in' || v.lang.toLowerCase().startsWith('en')
  );
  if (enMatches.length > 0) {
    const best = [...enMatches].sort((a, b) => scoreVoice(b, 'en-in') - scoreVoice(a, 'en-in'))[0];
    return { voice: best, fallbackUsed: true, fallbackLang: best.lang };
  }

  return { voice: null, fallbackUsed: voices.length > 0, fallbackLang: 'en-IN' };
}

function splitIntoSentences(text) {
  const parts = String(text)
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [String(text)];
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function tryNeuralTts(sentence, speechLang, token) {
  if (neuralTtsStatus === 'unavailable') return false;

  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: sentence, lang: speechLang })
    });
    if (token !== speakToken) return true; // cancelled via barge-in

    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.startsWith('audio/')) {
      neuralTtsStatus = 'unavailable';
      return false;
    }

    neuralTtsStatus = 'available';
    const blob = await res.blob();
    if (token !== speakToken) return true;

    const url = URL.createObjectURL(blob);
    currentAudioUrl = url;
    const audio = new Audio(url);
    currentAudio = audio;

    await new Promise((resolve) => {
      audio.onended = resolve;
      audio.onerror = resolve;
      audio.play().catch(resolve);
    });

    if (currentAudio === audio) currentAudio = null;
    if (currentAudioUrl === url) {
      URL.revokeObjectURL(url);
      currentAudioUrl = null;
    }
    return true;
  } catch {
    neuralTtsStatus = 'unavailable';
    return false;
  }
}

/**
 * Speak text sentence-by-sentence with 250ms natural pauses.
 * Uses backend neural TTS (/api/tts) if configured, otherwise browser speechSynthesis.
 */
export async function speakText(text, speechLang = 'hi-IN', { onStart, onEnd, onVoiceFallback, onError } = {}) {
  if (!text) {
    onEnd?.();
    return;
  }

  stopSpeaking();
  const currentToken = speakToken;

  const sentences = splitIntoSentences(text);
  onStart?.();

  let fallbackNotified = false;

  for (let i = 0; i < sentences.length; i++) {
    if (currentToken !== speakToken) return;
    const sentence = sentences[i];

    const playedNeural = await tryNeuralTts(sentence, speechLang, currentToken);
    if (currentToken !== speakToken) return;

    if (!playedNeural) {
      if (!isSpeechSynthesisSupported()) {
        onEnd?.();
        return;
      }

      await ensureVoicesLoaded();
      if (currentToken !== speakToken) return;

      const { voice, fallbackUsed, fallbackLang } = selectVoiceForLang(speechLang);
      if (fallbackUsed && fallbackLang && !fallbackNotified) {
        fallbackNotified = true;
        onVoiceFallback?.(fallbackLang);
      }

      await new Promise((resolve) => {
        if (currentToken !== speakToken) {
          resolve();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(sentence);
        utterance.lang = voice?.lang || speechLang || 'hi-IN';
        utterance.rate = 0.9;
        utterance.pitch = 1;
        if (voice) utterance.voice = voice;

        let settled = false;
        const done = () => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };

        utterance.onend = done;
        utterance.onerror = (ev) => {
          console.error('[MandiSaathi:SpeechSynthesis] Error:', ev?.error || ev);
          onError?.(ev?.error || 'synthesis-error');
          done();
        };

        setTimeout(done, 14000);

        try {
          window.speechSynthesis.speak(utterance);
        } catch (err) {
          console.error('[MandiSaathi:SpeechSynthesis] Speak exception:', err);
          onError?.('synthesis-exception');
          done();
        }
      });
    }

    // Short natural pause (250ms) between sentences
    if (i < sentences.length - 1 && currentToken === speakToken) {
      await sleep(250);
    }
  }

  if (currentToken === speakToken) {
    onEnd?.();
  }
}

export function startRecognition({ speechLang = 'hi-IN', onInterim, onResult, onError }) {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    console.error('[MandiSaathi:SpeechRecognition] Not supported in this browser.');
    onError?.('not-supported');
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = speechLang || 'hi-IN';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 3;

  let finished = false;
  let silenceTimer = null;

  const cleanup = () => clearTimeout(silenceTimer);

  silenceTimer = setTimeout(() => {
    if (finished) return;
    finished = true;
    console.warn('[MandiSaathi:SpeechRecognition] 8s silence timeout reached.');
    try {
      recognition.abort();
    } catch {
      // ignore
    }
    onError?.('no-speech');
  }, 8000);

  recognition.onresult = (event) => {
    let interim = '';
    let finalAlternatives = null;

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      if (res.isFinal) {
        finalAlternatives = Array.from(res).map((alt) => ({
          transcript: (alt.transcript || '').trim(),
          confidence: typeof alt.confidence === 'number' ? alt.confidence : 0
        }));
      } else {
        interim += res[0].transcript;
      }
    }

    if (interim.trim()) onInterim?.(interim.trim());

    if (finalAlternatives && finalAlternatives.some((a) => a.transcript)) {
      finished = true;
      cleanup();
      onResult?.(finalAlternatives);
    }
  };

  recognition.onerror = (event) => {
    if (finished) return;
    finished = true;
    cleanup();
    const errCode = event?.error || 'unknown';
    console.error(`[MandiSaathi:SpeechRecognition] onerror: ${errCode}`, event);
    onError?.(errCode);
  };

  recognition.onend = () => {
    if (!finished) {
      finished = true;
      cleanup();
      console.warn('[MandiSaathi:SpeechRecognition] Ended without final result.');
      onError?.('no-speech');
    }
  };

  try {
    recognition.start();
  } catch (err) {
    finished = true;
    cleanup();
    console.error('[MandiSaathi:SpeechRecognition] Failed to start:', err);
    onError?.('start-failed');
  }

  return () => {
    if (finished) return;
    finished = true;
    cleanup();
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  };
}
