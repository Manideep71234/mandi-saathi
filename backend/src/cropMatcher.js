/**
 * Crop, location, and voice-command matcher with multilingual alias maps
 * and Levenshtein fuzzy matching (distance <= 2) for noisy/mixed-language ASR.
 */

export const SUPPORTED_CROPS = ['tomato', 'onion', 'wheat', 'chilli', 'potato'];

export const CROP_ALIASES = {
  tomato: [
    'tomato', 'tomatoes', 'tamatar', 'tamaatar', 'tamater', 'tamata', 'tamatam',
    'टमाटर', 'टमाटा', 'టమోటా', 'టమాటా', 'టమాటో'
  ],
  onion: [
    'onion', 'onions', 'pyaaz', 'pyaj', 'piaz', 'piyaz', 'kanda', 'kaanda',
    'ullipaya', 'ullipayalu', 'ulli', 'प्याज', 'प्याज़', 'कांदा', 'ఉల్లిపాయ', 'ఉల్లిపాయలు', 'ఉల్లి'
  ],
  wheat: [
    'wheat', 'gehu', 'gehun', 'gehoon', 'gahu', 'gahoon', 'godhuma', 'godhumalu',
    'गेहूं', 'गेहूँ', 'गहू', 'गहूं', 'గోధుమ', 'గోధుమలు'
  ],
  chilli: [
    'chilli', 'chili', 'chillies', 'mirchi', 'mirch', 'mirapakaya', 'mirapa', 'lal mirch', 'hari mirch',
    'मिर्च', 'मिर्ची', 'मिरची', 'మిరపకాయ', 'మిరప', 'మిర్చి'
  ],
  potato: [
    'potato', 'potatoes', 'aloo', 'alu', 'aaloo', 'batata', 'bataata', 'bangaladumpa', 'bangala', 'alu gadda',
    'आलू', 'आलु', 'बटाटा', 'బంగాళదుంప', 'ఆలుగడ్డ', 'బంగాళాదుంప'
  ]
};

export const LOCATION_COORDS = {
  hyderabad: { name: 'Hyderabad', lat: 17.3850, lng: 78.4867, aliases: ['hyderabad', 'hyd', 'hydrabad', 'హైదరాబాద్', 'हैदराबाद'] },
  pune: { name: 'Pune', lat: 18.5204, lng: 73.8567, aliases: ['pune', 'poona', 'పుణె', 'పుణే', 'पुणे'] },
  gudimalkapur: { name: 'Gudimalkapur', lat: 17.3913, lng: 78.4426, aliases: ['gudimalkapur', 'gudimalkapur mandi', 'గుడిమల్కాపూర్'] },
  bowenpally: { name: 'Bowenpally', lat: 17.4698, lng: 78.4816, aliases: ['bowenpally', 'bowenpalli', 'బోయిన్‌పల్లి'] },
  erragadda: { name: 'Erragadda', lat: 17.4547, lng: 78.4326, aliases: ['erragadda', 'ఎర్రగడ్డ'] },
  kothapet: { name: 'Kothapet', lat: 17.3728, lng: 78.5453, aliases: ['kothapet', 'కొత్తపేట'] },
  shamshabad: { name: 'Shamshabad', lat: 17.2544, lng: 78.4071, aliases: ['shamshabad', 'శంషాబాద్'] },
  gultekdi: { name: 'Gultekdi', lat: 18.4896, lng: 73.8682, aliases: ['gultekdi', 'गुलटेकडी'] },
  chakan: { name: 'Chakan', lat: 18.7606, lng: 73.8636, aliases: ['chakan', 'चाकण'] },
  pimpri: { name: 'Pimpri', lat: 18.6279, lng: 73.8009, aliases: ['pimpri', 'पिंपरी'] }
};

/**
 * Compute Levenshtein edit distance between two strings.
 */
export function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

/**
 * Match a crop from raw text using exact alias match first, then fuzzy Levenshtein <= 2.
 */
export function matchCrop(text) {
  if (!text) return null;
  const normalized = text.toLowerCase().trim();

  // 1. Exact substring match for multi-word or non-Latin scripts
  for (const [crop, aliases] of Object.entries(CROP_ALIASES)) {
    for (const alias of aliases) {
      if (normalized.includes(alias.toLowerCase())) {
        return crop;
      }
    }
  }

  // 2. Token-level fuzzy match (Levenshtein <= 2 for tokens >= 4 chars, <= 1 for 3 chars)
  const tokens = normalized.split(/[\s,?.!।]+/).filter(Boolean);
  let bestMatch = null;
  let bestDist = Infinity;

  for (const token of tokens) {
    if (token.length < 3) continue;
    const maxDist = token.length >= 4 ? 2 : 1;

    for (const [crop, aliases] of Object.entries(CROP_ALIASES)) {
      for (const alias of aliases) {
        if (Math.abs(token.length - alias.length) > maxDist) continue;
        const dist = levenshtein(token, alias.toLowerCase());
        if (dist <= maxDist && dist < bestDist) {
          bestDist = dist;
          bestMatch = crop;
        }
      }
    }
  }

  return bestMatch;
}

/**
 * Match a location from raw text. Returns { name, lat, lng } or null.
 */
export function matchLocation(text) {
  if (!text) return null;
  const normalized = text.toLowerCase().trim();
  const tokens = normalized.split(/[\s,?.!।]+/).filter(Boolean);

  for (const loc of Object.values(LOCATION_COORDS)) {
    for (const alias of loc.aliases) {
      if (normalized.includes(alias.toLowerCase())) {
        return { name: loc.name, lat: loc.lat, lng: loc.lng };
      }
    }
  }

  // Fuzzy match for location names
  for (const token of tokens) {
    if (token.length < 4) continue;
    for (const loc of Object.values(LOCATION_COORDS)) {
      for (const alias of loc.aliases) {
        if (alias.length < 4) continue;
        if (levenshtein(token, alias.toLowerCase()) <= 2) {
          return { name: loc.name, lat: loc.lat, lng: loc.lng };
        }
      }
    }
  }

  return null;
}

/**
 * Detect script/language hint from text.
 */
export function detectLanguageHint(text, fallbackLang = 'hi') {
  if (!text) return fallbackLang;
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
  if (/[\u0900-\u097F]/.test(text)) {
    // Distinguish Marathi vs Hindi by common Marathi words
    const mrWords = ['कांदा', 'बटाटा', 'गहू', 'मिरची', 'सांगा', 'भाव', 'किती', 'आहे', 'नाही', 'हो'];
    if (mrWords.some((w) => text.includes(w))) return 'mr';
    return fallbackLang === 'mr' ? 'mr' : 'hi';
  }
  return fallbackLang;
}

/**
 * Rule-based intent parser for voice transcripts.
 * Supports: repeat, alerts, help, back, confirm_yes, confirm_no, set_alert, query_price, unknown.
 */
export function parseIntentRuleBased(text, currentLang = 'hi') {
  const raw = (text || '').trim();
  const lower = raw.toLowerCase();
  const detectedLang = detectLanguageHint(raw, currentLang);

  if (!raw) {
    return { intent: 'empty', crop: null, location: null, targetPrice: null, lang: detectedLang };
  }

  // Check global commands first
  const repeatPhrases = ['dobara', 'repeat', 'phir se', 'fir se', 'malli', 'punha', 'दोबारा', 'फिर से', 'पुन्हा', 'మళ్ళీ'];
  if (repeatPhrases.some((p) => lower.includes(p))) {
    return { intent: 'repeat', crop: null, location: null, targetPrice: null, lang: detectedLang };
  }

  const showAlertsPhrases = ['mere alert', 'my alert', 'show alert', 'alerts', 'अलर्ट दिखाओ', 'मेरे अलर्ट', 'माझे अलर्ट', 'నా అలర్ట్'];
  if (showAlertsPhrases.some((p) => lower.includes(p)) && !lower.includes('lagao') && !lower.includes('set')) {
    return { intent: 'open_alerts', crop: null, location: null, targetPrice: null, lang: detectedLang };
  }

  const helpPhrases = ['madad', 'help', 'sahayam', 'मदद', 'सहायता', 'సహాయం'];
  if (helpPhrases.some((p) => lower.includes(p))) {
    return { intent: 'help', crop: null, location: null, targetPrice: null, lang: detectedLang };
  }

  const backPhrases = ['wapas', 'vaapas', 'back', 'venakki', 'mage', 'वापस', 'मागे', 'వెనక్కి'];
  if (backPhrases.some((p) => lower.includes(p))) {
    return { intent: 'back', crop: null, location: null, targetPrice: null, lang: detectedLang };
  }

  // Check confirmation yes/no before fuzzy crop matching so short words like "kadu" don't fuzzy-match crops
  const yesTokens = ['haan', 'han', 'ha', 'yes', 'yeah', 'yep', 'ok', 'okay', 'avunu', 'ho', 'hoy', 'sahi', 'हां', 'हाँ', 'हो', 'అవును', 'సరే'];
  const noTokens = ['nahi', 'na', 'no', 'nope', 'kadu', 'kaadu', 'nakko', 'nako', 'galat', 'नहीं', 'नाही', 'కాదు'];

  const words = lower.split(/[\s,?.!।]+/).filter(Boolean);
  if (words.length <= 3) {
    if (words.some((w) => yesTokens.includes(w))) {
      return { intent: 'confirm_yes', crop: null, location: null, targetPrice: null, lang: detectedLang };
    }
    if (words.some((w) => noTokens.includes(w))) {
      return { intent: 'confirm_no', crop: null, location: null, targetPrice: null, lang: detectedLang };
    }
  }

  // Set alert command: e.g. "Alert lagao jab pyaaz 30 rupaye ho"
  const setAlertTriggers = ['alert', 'अलर्ट', 'అలర్ట్', 'remind', 'bata dena', 'batana'];
  const crop = matchCrop(raw);
  const location = matchLocation(raw);
  const priceMatch = raw.match(/(\d+(?:\.\d+)?)/);
  const targetPrice = priceMatch ? parseFloat(priceMatch[1]) : null;

  if (setAlertTriggers.some((t) => lower.includes(t)) && (crop || targetPrice)) {
    return { intent: 'set_alert', crop, location, targetPrice, lang: detectedLang };
  }

  if (crop) {
    return { intent: 'query_price', crop, location, targetPrice: null, lang: detectedLang };
  }

  return { intent: 'unknown_crop', crop: null, location, targetPrice: null, lang: detectedLang };
}

/**
 * Optional LLM-backed intent parser when LLM_API_KEY is configured.
 * Falls back gracefully to rule-based parsing on any error.
 */
export async function parseIntent(text, currentLang = 'hi') {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return { ...parseIntentRuleBased(text, currentLang), source: 'rules' };
  }

  const baseUrl = process.env.LLM_BASE_URL || 'https://api.openai.com/v1';
  const model = process.env.LLM_MODEL || 'gpt-4o-mini';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Extract intent from an Indian farmer voice query. Return JSON with keys: ' +
              'intent (one of: query_price, set_alert, open_alerts, repeat, help, back, confirm_yes, confirm_no, unknown_crop), ' +
              'crop (one of: tomato, onion, wheat, chilli, potato, or null), ' +
              'location (string city/mandi name or null), ' +
              'targetPrice (number or null), ' +
              'lang (one of: hi, te, mr, en).'
          },
          { role: 'user', content: text }
        ]
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (!response.ok) {
      throw new Error(`LLM HTTP ${response.status}`);
    }

    const data = await response.json();
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
    const resolvedLocation = parsed.location ? matchLocation(parsed.location) : matchLocation(text);

    return {
      intent: parsed.intent || 'unknown_crop',
      crop: SUPPORTED_CROPS.includes(parsed.crop) ? parsed.crop : matchCrop(text),
      location: resolvedLocation,
      targetPrice: typeof parsed.targetPrice === 'number' ? parsed.targetPrice : null,
      lang: ['hi', 'te', 'mr', 'en'].includes(parsed.lang) ? parsed.lang : currentLang,
      source: 'llm'
    };
  } catch (err) {
    console.warn('LLM intent parse failed, falling back to rules:', err.message);
    return { ...parseIntentRuleBased(text, currentLang), source: 'rules-fallback' };
  }
}

