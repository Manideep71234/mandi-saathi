/**
 * Local client-side intent, crop, location, and command parser.
 * Runs instantaneously with zero network round-trips before the confirm prompt.
 * Supports Hindi, Telugu, Marathi, English, and Hinglish (Devanagari, Telugu, and Roman scripts)
 * with Levenshtein fuzzy matching (distance <= 2) across all ASR alternatives.
 */

export const SUPPORTED_CROPS = ['tomato', 'onion', 'wheat', 'chilli', 'potato'];

export const CROP_ALIASES = {
  tomato: [
    'tomato', 'tomatoes', 'tamatar', 'tamaatar', 'tamater', 'tamata', 'tamatam',
    'टमाटर', 'टमाटा', 'टोमॅटो', 'టమోటా', 'టమాటా', 'టమాటో'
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
  gudimalkapur: { name: 'Gudimalkapur', lat: 17.3913, lng: 78.4426, aliases: ['gudimalkapur', 'గుడిమల్కాపూర్'] },
  bowenpally: { name: 'Bowenpally', lat: 17.4698, lng: 78.4816, aliases: ['bowenpally', 'bowenpalli', 'బోయిన్‌పల్లి'] },
  erragadda: { name: 'Erragadda', lat: 17.4547, lng: 78.4326, aliases: ['erragadda', 'ఎర్రగడ్డ'] },
  kothapet: { name: 'Kothapet', lat: 17.3728, lng: 78.5453, aliases: ['kothapet', 'కొత్తపేట'] },
  shamshabad: { name: 'Shamshabad', lat: 17.2544, lng: 78.4071, aliases: ['shamshabad', 'శంషాబాద్'] },
  gultekdi: { name: 'Gultekdi', lat: 18.4896, lng: 73.8682, aliases: ['gultekdi', 'गुलटेकडी'] },
  chakan: { name: 'Chakan', lat: 18.7606, lng: 73.8636, aliases: ['chakan', 'चाकण'] },
  pimpri: { name: 'Pimpri', lat: 18.6279, lng: 73.8009, aliases: ['pimpri', 'पिंपरी'] }
};

/**
 * Normalize transcript: lowercase, strip ASCII & Indic punctuation while preserving
 * Latin, Devanagari (\u0900-\u097F), Telugu (\u0C00-\u0C7F), and digits.
 */
export function normalizeTranscript(text) {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[.,?!;:'"()\[\]{}\-_/\\|।॥₹$@#%^&*+=~`<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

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
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function matchCrop(normalized) {
  if (!normalized) return null;

  // 1. Exact substring match
  for (const [crop, aliases] of Object.entries(CROP_ALIASES)) {
    for (const alias of aliases) {
      if (normalized.includes(alias.toLowerCase())) {
        return crop;
      }
    }
  }

  // 2. Fuzzy token match (Levenshtein <= 2 for >=4 chars, <= 1 for 3 chars)
  const tokens = normalized.split(' ').filter(Boolean);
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

export function matchLocation(normalized) {
  if (!normalized) return null;

  for (const loc of Object.values(LOCATION_COORDS)) {
    for (const alias of loc.aliases) {
      if (normalized.includes(alias.toLowerCase())) {
        return { name: loc.name, lat: loc.lat, lng: loc.lng };
      }
    }
  }

  const tokens = normalized.split(' ').filter(Boolean);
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
 * Parse a single normalized transcript string.
 */
export function parseSingleTranscript(rawText, currentLang = 'hi') {
  const normalized = normalizeTranscript(rawText);
  if (!normalized) {
    return { intent: 'empty', crop: null, location: null, targetPrice: null, lang: currentLang };
  }

  // Global voice commands
  const repeatPhrases = ['dobara', 'repeat', 'phir se', 'fir se', 'malli', 'punha', 'दोबारा', 'फिर से', 'पुन्हा', 'మళ్ళీ'];
  if (repeatPhrases.some((p) => normalized.includes(p))) {
    return { intent: 'repeat', crop: null, location: null, targetPrice: null, lang: currentLang };
  }

  const showAlertsPhrases = ['mere alert', 'my alert', 'show alert', 'alerts', 'अलर्ट दिखाओ', 'मेरे अलर्ट', 'माझे अलर्ट', 'నా అలర్ట్'];
  if (showAlertsPhrases.some((p) => normalized.includes(p)) && !normalized.includes('lagao') && !normalized.includes('set')) {
    return { intent: 'open_alerts', crop: null, location: null, targetPrice: null, lang: currentLang };
  }

  const helpPhrases = ['madad', 'help', 'sahayam', 'मदद', 'सहायता', 'సహాయం'];
  if (helpPhrases.some((p) => normalized.includes(p))) {
    return { intent: 'help', crop: null, location: null, targetPrice: null, lang: currentLang };
  }

  const backPhrases = ['wapas', 'vaapas', 'back', 'venakki', 'mage', 'वापस', 'मागे', 'వెనక్కి'];
  if (backPhrases.some((p) => normalized.includes(p))) {
    return { intent: 'back', crop: null, location: null, targetPrice: null, lang: currentLang };
  }

  // Confirmation yes/no checked before fuzzy crop matching
  const yesTokens = ['haan', 'han', 'ha', 'yes', 'yeah', 'yep', 'ok', 'okay', 'avunu', 'ho', 'hoy', 'sahi', 'हां', 'हाँ', 'हो', 'అవును', 'సరే'];
  const noTokens = ['nahi', 'na', 'no', 'nope', 'kadu', 'kaadu', 'nakko', 'nako', 'galat', 'नहीं', 'नाही', 'కాదు'];
  const words = normalized.split(' ').filter(Boolean);
  if (words.length <= 3) {
    if (words.some((w) => yesTokens.includes(w))) {
      return { intent: 'confirm_yes', crop: null, location: null, targetPrice: null, lang: currentLang };
    }
    if (words.some((w) => noTokens.includes(w))) {
      return { intent: 'confirm_no', crop: null, location: null, targetPrice: null, lang: currentLang };
    }
  }

  const crop = matchCrop(normalized);
  const location = matchLocation(normalized);
  const priceMatch = normalized.match(/(\d+(?:\.\d+)?)/);
  const targetPrice = priceMatch ? parseFloat(priceMatch[1]) : null;

  const setAlertTriggers = ['alert', 'अलर्ट', 'అలర్ట్', 'remind', 'bata dena', 'batana'];
  if (setAlertTriggers.some((t) => normalized.includes(t)) && (crop || targetPrice)) {
    return { intent: 'set_alert', crop, location, targetPrice, lang: currentLang };
  }

  if (crop) {
    return { intent: 'query_price', crop, location, targetPrice: null, lang: currentLang };
  }

  return { intent: 'unknown_crop', crop: null, location, targetPrice: null, lang: currentLang };
}

/**
 * Parse across all ASR alternatives (maxAlternatives=3) and return the best actionable intent.
 */
export function parseAlternativesLocally(alternatives, currentLang = 'hi') {
  if (!Array.isArray(alternatives) || alternatives.length === 0) {
    return { intent: 'empty', crop: null, location: null, targetPrice: null, transcript: '', confidence: 0 };
  }

  let fallbackResult = null;
  for (const alt of alternatives) {
    const parsed = parseSingleTranscript(alt.transcript, currentLang);
    if (parsed.intent !== 'unknown_crop' && parsed.intent !== 'empty') {
      return {
        ...parsed,
        transcript: alt.transcript,
        confidence: alt.confidence ?? 0
      };
    }
    if (!fallbackResult && alt.transcript) {
      fallbackResult = {
        ...parsed,
        transcript: alt.transcript,
        confidence: alt.confidence ?? 0
      };
    }
  }

  return fallbackResult || {
    intent: 'empty',
    crop: null,
    location: null,
    targetPrice: null,
    transcript: alternatives[0]?.transcript || '',
    confidence: alternatives[0]?.confidence || 0
  };
}

