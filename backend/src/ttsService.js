import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const TTS_CACHE_DIR = path.join(DATA_DIR, 'tts-cache');

if (!fs.existsSync(TTS_CACHE_DIR)) {
  fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
}

const memoryCache = new Map();

const LANG_MAP = {
  hi: 'hi-IN',
  te: 'te-IN',
  mr: 'mr-IN',
  en: 'en-IN',
  'hi-in': 'hi-IN',
  'te-in': 'te-IN',
  'mr-in': 'mr-IN',
  'en-in': 'en-IN'
};

function normalizeLang(lang) {
  const key = String(lang || 'hi-IN').toLowerCase().trim();
  return LANG_MAP[key] || 'hi-IN';
}

function cacheKey(text, lang) {
  return crypto.createHash('sha256').update(`${lang}::${text}`).digest('hex');
}

async function synthesizeSarvam(text, locale, apiKey) {
  const speakerMap = {
    'hi-IN': 'meera',
    'te-IN': 'pavithra',
    'mr-IN': 'maitreyi',
    'en-IN': 'arvind'
  };
  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': apiKey
    },
    body: JSON.stringify({
      inputs: [text],
      target_language_code: locale,
      speaker: speakerMap[locale] || 'meera',
      pace: 0.95,
      enable_preprocessing: true,
      model: 'bulbul:v1'
    })
  });
  if (!res.ok) throw new Error(`Sarvam HTTP ${res.status}`);
  const data = await res.json();
  const b64 = data.audios?.[0];
  if (!b64) throw new Error('Sarvam returned empty audio');
  return { buffer: Buffer.from(b64, 'base64'), contentType: 'audio/wav' };
}

async function synthesizeGoogle(text, locale, apiKey) {
  const voiceMap = {
    'hi-IN': 'hi-IN-Neural2-A',
    'te-IN': 'te-IN-Standard-A',
    'mr-IN': 'mr-IN-Wavenet-A',
    'en-IN': 'en-IN-Neural2-A'
  };
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: locale, name: voiceMap[locale] || 'hi-IN-Neural2-A' },
      audioConfig: { audioEncoding: 'MP3', speakingRate: 0.94 }
    })
  });
  if (!res.ok) throw new Error(`Google TTS HTTP ${res.status}`);
  const data = await res.json();
  if (!data.audioContent) throw new Error('Google TTS returned empty audio');
  return { buffer: Buffer.from(data.audioContent, 'base64'), contentType: 'audio/mpeg' };
}

async function synthesizeAzure(text, locale, apiKey) {
  const region = process.env.TTS_REGION || 'centralindia';
  const voiceMap = {
    'hi-IN': 'hi-IN-SwaraNeural',
    'te-IN': 'te-IN-ShrutiNeural',
    'mr-IN': 'mr-IN-AarohiNeural',
    'en-IN': 'en-IN-NeerjaNeural'
  };
  const voiceName = voiceMap[locale] || 'hi-IN-SwaraNeural';
  const ssml = `<speak version='1.0' xml:lang='${locale}'><voice name='${voiceName}'><prosody rate='-5%'>${text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')}</prosody></voice></speak>`;

  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': apiKey,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-16khz-128kbitrate-mono-mp3'
    },
    body: ssml
  });
  if (!res.ok) throw new Error(`Azure TTS HTTP ${res.status}`);
  const arrayBuf = await res.arrayBuffer();
  return { buffer: Buffer.from(arrayBuf), contentType: 'audio/mpeg' };
}

/**
 * Synthesize speech via configured neural TTS provider with SHA-256 disk+memory caching.
 * Returns null if TTS_API_KEY is not configured (caller falls back to browser speechSynthesis).
 */
export async function synthesizeSpeech(text, lang) {
  const apiKey = (process.env.TTS_API_KEY || '').trim();
  const provider = (process.env.TTS_PROVIDER || 'sarvam').toLowerCase().trim();

  if (!apiKey) {
    return { fallback: true, reason: 'TTS_API_KEY not configured' };
  }

  const locale = normalizeLang(lang);
  const hash = cacheKey(text, `${provider}:${locale}`);

  if (memoryCache.has(hash)) {
    return { ...memoryCache.get(hash), cached: true };
  }

  const metaPath = path.join(TTS_CACHE_DIR, `${hash}.json`);
  const audioPath = path.join(TTS_CACHE_DIR, `${hash}.bin`);
  if (fs.existsSync(metaPath) && fs.existsSync(audioPath)) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
    const buffer = fs.readFileSync(audioPath);
    const entry = { buffer, contentType: meta.contentType };
    memoryCache.set(hash, entry);
    return { ...entry, cached: true };
  }

  let result;
  if (provider === 'google') {
    result = await synthesizeGoogle(text, locale, apiKey);
  } else if (provider === 'azure') {
    result = await synthesizeAzure(text, locale, apiKey);
  } else {
    result = await synthesizeSarvam(text, locale, apiKey);
  }

  memoryCache.set(hash, result);
  fs.writeFileSync(metaPath, JSON.stringify({ contentType: result.contentType }), 'utf-8');
  fs.writeFileSync(audioPath, result.buffer);

  return { ...result, cached: false };
}
