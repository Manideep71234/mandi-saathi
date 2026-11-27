/**
 * Browser Web Speech API wrapper for SpeechRecognition (input) and speechSynthesis (output).
 * Prioritizes Neural / Natural / Google voices and uses a silence-debounced listener
 * so farmers can pause naturally mid-sentence without being cut off.
 */

let cachedVoices = [];

function loadVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    cachedVoices = voices;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    loadVoices();
  };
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

export function stopSpeaking() {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Pick the most natural-sounding voice available for a BCP-47 language tag.
 * Prefers Microsoft Natural/Online/Neural and Google voices over legacy robotic voices.
 */
function pickBestVoice(speechLang) {
  const voices = loadVoices();
  if (!voices.length) return null;

  const target = speechLang.toLowerCase();
  const prefix = target.slice(0, 2);

  const matching = voices.filter(
    (v) => v.lang.toLowerCase() === target || v.lang.toLowerCase().startsWith(prefix)
  );
  if (!matching.length) return null;

  const scoreVoice = (v) => {
    let score = 0;
    const name = v.name.toLowerCase();
    const lang = v.lang.toLowerCase();
    if (lang === target) score += 20;
    if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 50;
    if (name.includes('google')) score += 40;
    if (!v.localService) score += 10;
    return score;
  };

  return matching.sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
}

/**
 * Speak text aloud in the requested BCP-47 language code (e.g. hi-IN, te-IN, mr-IN, en-IN).
 */
export function speakText(text, speechLang = 'hi-IN', { onStart, onEnd } = {}) {
  if (!isSpeechSynthesisSupported() || !text) {
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = speechLang;
  utterance.rate = 0.96;
  utterance.pitch = 1.02;

  const bestVoice = pickBestVoice(speechLang);
  if (bestVoice) {
    utterance.voice = bestVoice;
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  try {
    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}

/**
 * Start a natural-feeling SpeechRecognition session with a 1.3s silence debounce
 * so brief pauses mid-sentence don't cut off the farmer.
 * Returns a stop() function.
 */
export function startRecognition({ speechLang = 'hi-IN', onInterim, onResult, onError, onEnd }) {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    onError?.('not-supported');
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = speechLang;
  recognition.interimResults = true;
  recognition.continuous = true;
  recognition.maxAlternatives = 3;

  let finished = false;
  let finalBuffer = '';
  let latestInterim = '';
  let bestConfidence = 0;
  let silenceTimer = null;

  const finalize = () => {
    if (finished) return;
    finished = true;
    clearTimeout(silenceTimer);
    try {
      recognition.stop();
    } catch {
      // ignore
    }
    const combined = (finalBuffer || latestInterim).trim();
    onResult?.(combined, combined ? bestConfidence || 0.85 : 0);
    onEnd?.();
  };

  const resetSilenceTimer = () => {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      finalize();
    }, 1300);
  };

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      if (res.isFinal) {
        finalBuffer += ' ' + res[0].transcript;
        if (typeof res[0].confidence === 'number' && res[0].confidence > 0) {
          bestConfidence = Math.max(bestConfidence, res[0].confidence);
        }
      } else {
        interim += res[0].transcript;
      }
    }

    latestInterim = interim;
    const display = (finalBuffer + ' ' + interim).trim();
    if (display) {
      onInterim?.(display);
      resetSilenceTimer();
    }
  };

  recognition.onerror = (event) => {
    if (finished) return;
    finished = true;
    clearTimeout(silenceTimer);
    onError?.(event.error || 'unknown');
    onEnd?.();
  };

  recognition.onend = () => {
    if (!finished) {
      finalize();
    }
  };

  // Fallback max-listen timeout (10s) if no speech is detected at all
  silenceTimer = setTimeout(() => {
    finalize();
  }, 8000);

  try {
    recognition.start();
  } catch {
    clearTimeout(silenceTimer);
    onError?.('start-failed');
  }

  return () => {
    finalize();
  };
}
