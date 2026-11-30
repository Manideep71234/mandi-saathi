/**
 * Client-side fallback API for static hosting (e.g., GitHub Pages)
 * when the Express backend (/api/*) is not present.
 * Mirrors backend/src/priceService.js and backend/src/alertService.js.
 */

const MANDIS = [
  { id: 'gudimalkapur', name: 'Gudimalkapur Mandi', city: 'Hyderabad', lat: 17.3913, lng: 78.4426 },
  { id: 'bowenpally', name: 'Bowenpally Mandi', city: 'Hyderabad', lat: 17.4698, lng: 78.4816 },
  { id: 'erragadda', name: 'Erragadda Rythu Bazaar', city: 'Hyderabad', lat: 17.4547, lng: 78.4326 },
  { id: 'kothapet', name: 'Kothapet Fruit & Veg Market', city: 'Hyderabad', lat: 17.3728, lng: 78.5453 },
  { id: 'shamshabad', name: 'Shamshabad Mandi', city: 'Hyderabad', lat: 17.2544, lng: 78.4071 },
  { id: 'gultekdi', name: 'Gultekdi Market Yard', city: 'Pune', lat: 18.4896, lng: 73.8682 },
  { id: 'chakan', name: 'Chakan APMC Mandi', city: 'Pune', lat: 18.7606, lng: 73.8636 },
  { id: 'pimpri', name: 'Pimpri Vegetable Market', city: 'Pune', lat: 18.6279, lng: 73.8009 },
  { id: 'manchar', name: 'Manchar APMC', city: 'Pune', lat: 19.0046, lng: 73.9436 },
  { id: 'khed', name: 'Khed Shivapur Mandi', city: 'Pune', lat: 18.3422, lng: 73.8467 }
];

const SEED_PRICES = {
  tomato: {
    gudimalkapur: [24, 25, 25, 26, 26, 27, 28],
    bowenpally: [27, 28, 28, 29, 29, 30, 31],
    erragadda: [25, 25, 26, 26, 27, 27, 27],
    kothapet: [24, 24, 25, 25, 26, 26, 26],
    shamshabad: [23, 24, 24, 24, 25, 25, 25],
    gultekdi: [26, 27, 27, 28, 29, 29, 30],
    chakan: [24, 25, 25, 25, 26, 26, 27],
    pimpri: [25, 26, 26, 27, 27, 28, 28],
    manchar: [23, 24, 24, 25, 25, 25, 26],
    khed: [24, 24, 25, 25, 26, 26, 26]
  },
  onion: {
    gudimalkapur: [34, 33, 33, 32, 31, 30, 29],
    bowenpally: [35, 34, 34, 33, 32, 31, 30],
    erragadda: [33, 32, 32, 31, 31, 30, 29],
    kothapet: [32, 32, 31, 31, 30, 29, 28],
    shamshabad: [31, 31, 30, 30, 29, 29, 28],
    gultekdi: [36, 35, 35, 34, 33, 32, 31],
    chakan: [34, 33, 33, 32, 31, 31, 30],
    pimpri: [35, 34, 34, 33, 33, 32, 31],
    manchar: [33, 32, 32, 31, 30, 30, 29],
    khed: [32, 32, 31, 31, 30, 29, 29]
  },
  wheat: {
    gudimalkapur: [28, 28, 29, 29, 29, 30, 30],
    bowenpally: [29, 29, 30, 30, 30, 31, 31],
    erragadda: [27, 28, 28, 28, 29, 29, 29],
    kothapet: [28, 28, 28, 29, 29, 29, 30],
    shamshabad: [27, 27, 28, 28, 28, 29, 29],
    gultekdi: [30, 30, 31, 31, 31, 32, 32],
    chakan: [29, 29, 29, 30, 30, 30, 31],
    pimpri: [29, 30, 30, 30, 31, 31, 31],
    manchar: [28, 28, 29, 29, 29, 30, 30],
    khed: [28, 29, 29, 29, 30, 30, 30]
  },
  chilli: {
    gudimalkapur: [68, 70, 70, 72, 73, 75, 78],
    bowenpally: [70, 71, 72, 74, 75, 76, 79],
    erragadda: [67, 68, 69, 70, 72, 73, 75],
    kothapet: [66, 67, 68, 69, 70, 72, 74],
    shamshabad: [65, 66, 67, 68, 69, 70, 72],
    gultekdi: [72, 73, 74, 75, 77, 78, 80],
    chakan: [69, 70, 71, 72, 74, 75, 77],
    pimpri: [70, 71, 72, 73, 75, 76, 78],
    manchar: [68, 69, 70, 71, 72, 74, 76],
    khed: [67, 68, 69, 70, 71, 73, 75]
  },
  potato: {
    gudimalkapur: [24, 24, 23, 23, 22, 22, 21],
    bowenpally: [25, 25, 24, 24, 23, 23, 22],
    erragadda: [23, 23, 23, 22, 22, 21, 21],
    kothapet: [23, 22, 22, 22, 21, 21, 20],
    shamshabad: [22, 22, 21, 21, 20, 20, 19],
    gultekdi: [26, 25, 25, 24, 24, 23, 22],
    chakan: [24, 24, 23, 23, 22, 22, 21],
    pimpri: [25, 24, 24, 23, 23, 22, 22],
    manchar: [23, 23, 22, 22, 21, 21, 20],
    khed: [23, 22, 22, 21, 21, 20, 20]
  }
};

const ALERTS_STORAGE_KEY = 'mandi_saathi_static_alerts';

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getStaticPrices(crop, lat = 17.385, lng = 78.4867) {
  const cropPrices = SEED_PRICES[crop];
  if (!cropPrices) return null;

  const parsedLat = Number.isFinite(Number(lat)) ? Number(lat) : 17.385;
  const parsedLng = Number.isFinite(Number(lng)) ? Number(lng) : 78.4867;

  const ranked = MANDIS.map((mandi) => {
    const distanceKm = Math.round(haversineKm(parsedLat, parsedLng, mandi.lat, mandi.lng) * 10) / 10;
    const history = cropPrices[mandi.id];
    const pricePerKg = history[history.length - 1];
    const transportCostPerKg = Math.max(0.5, Math.round(distanceKm * 0.15 * 10) / 10);
    const netPricePerKg = Math.round((pricePerKg - transportCostPerKg) * 10) / 10;
    return {
      id: mandi.id,
      name: mandi.name,
      city: mandi.city,
      distanceKm,
      pricePerKg,
      transportCostPerKg,
      netPricePerKg,
      history,
      isBest: false
    };
  })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 3);

  let bestIdx = 0;
  for (let i = 1; i < ranked.length; i++) {
    if (ranked[i].netPricePerKg > ranked[bestIdx].netPricePerKg) {
      bestIdx = i;
    }
  }
  if (ranked[bestIdx]) ranked[bestIdx].isBest = true;

  const bestHistory = ranked[bestIdx]?.history || [];
  const len = bestHistory.length;
  let advice = 'sell';
  if (len >= 3 && bestHistory[len - 1] > bestHistory[len - 3] && bestHistory[len - 1] >= bestHistory[len - 2]) {
    advice = 'wait';
  }

  return {
    crop,
    lastUpdated: new Date().toISOString(),
    advice,
    bestMandiName: ranked[bestIdx]?.name || '',
    mandis: ranked
  };
}

export function getStaticAlerts() {
  try {
    const raw = localStorage.getItem(ALERTS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function createStaticAlert({ crop, targetPrice, mandi = 'Nearest Mandi', lang = 'hi' }) {
  const alerts = getStaticAlerts();
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    crop,
    targetPrice: Number(targetPrice),
    mandi,
    lang,
    createdAt: new Date().toISOString(),
    triggered: false
  };
  alerts.push(item);
  localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts));
  return item;
}

export function deleteStaticAlert(id) {
  const alerts = getStaticAlerts().filter((a) => a.id !== id);
  localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(alerts));
}
