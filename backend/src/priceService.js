import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SUPPORTED_CROPS } from './cropMatcher.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANDIS_PATH = path.join(__dirname, '..', 'data', 'mandis.json');
const PRICES_PATH = path.join(__dirname, '..', 'data', 'prices.json');

const mandis = JSON.parse(fs.readFileSync(MANDIS_PATH, 'utf-8'));
const seedPrices = JSON.parse(fs.readFileSync(PRICES_PATH, 'utf-8'));

// Live prices initialized from the latest (7th) day in seedPrices
const livePrices = {};
for (const crop of Object.keys(seedPrices)) {
  livePrices[crop] = {};
  for (const mandiId of Object.keys(seedPrices[crop])) {
    const history = seedPrices[crop][mandiId];
    livePrices[crop][mandiId] = history[history.length - 1];
  }
}

let lastUpdated = new Date().toISOString();

/**
 * Haversine distance in kilometers between two coordinates.
 */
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

/**
 * Slightly drift mock prices (-1, 0, or +1 ₹/kg) every minute to simulate live market changes
 * and trigger price alerts during demos.
 */
export function driftPrices() {
  for (const crop of Object.keys(livePrices)) {
    for (const mandiId of Object.keys(livePrices[crop])) {
      const base = seedPrices[crop][mandiId][seedPrices[crop][mandiId].length - 1];
      const delta = Math.floor(Math.random() * 3) - 1; // -1, 0, +1
      const next = livePrices[crop][mandiId] + delta;
      const minBound = Math.max(5, Math.round(base * 0.85));
      const maxBound = Math.round(base * 1.15);
      livePrices[crop][mandiId] = Math.min(maxBound, Math.max(minBound, next));
    }
  }
  lastUpdated = new Date().toISOString();
}

/**
 * Get the 3 nearest mandis for a crop, with transport cost, net price, best flag, and sell/wait advice.
 */
export function getNearestPrices(crop, lat = 17.3850, lng = 78.4867) {
  if (!SUPPORTED_CROPS.includes(crop)) {
    return null;
  }

  const parsedLat = Number.isFinite(Number(lat)) ? Number(lat) : 17.3850;
  const parsedLng = Number.isFinite(Number(lng)) ? Number(lng) : 78.4867;

  const ranked = mandis
    .map((mandi) => {
      const distanceKm = Math.round(haversineKm(parsedLat, parsedLng, mandi.lat, mandi.lng) * 10) / 10;
      const pricePerKg = livePrices[crop][mandi.id];
      // Transport cost estimate: ₹0.15 per km per kg (minimum ₹0.5/kg)
      const transportCostPerKg = Math.max(0.5, Math.round(distanceKm * 0.15 * 10) / 10);
      const netPricePerKg = Math.round((pricePerKg - transportCostPerKg) * 10) / 10;
      const history = [...seedPrices[crop][mandi.id].slice(0, 6), pricePerKg];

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

  // Mark the best mandi by netPricePerKg
  let bestIdx = 0;
  for (let i = 1; i < ranked.length; i++) {
    if (ranked[i].netPricePerKg > ranked[bestIdx].netPricePerKg) {
      bestIdx = i;
    }
  }
  if (ranked[bestIdx]) {
    ranked[bestIdx].isBest = true;
  }

  // Sell-or-wait advice based on 3-day trend of the best mandi
  const bestHistory = ranked[bestIdx]?.history || [];
  const len = bestHistory.length;
  let advice = 'sell';
  if (len >= 3) {
    const dMinus2 = bestHistory[len - 3];
    const dMinus1 = bestHistory[len - 2];
    const today = bestHistory[len - 1];
    if (today > dMinus2 && today >= dMinus1) {
      advice = 'wait';
    }
  }

  return {
    crop,
    lastUpdated,
    advice,
    bestMandiName: ranked[bestIdx]?.name || '',
    mandis: ranked
  };
}

/**
 * Get the highest current price across all mandis for a crop (used by the alert checker).
 */
export function getBestCurrentPriceForCrop(crop) {
  if (!livePrices[crop]) return null;
  let best = { price: -1, mandiName: '' };
  for (const mandi of mandis) {
    const p = livePrices[crop][mandi.id];
    if (p > best.price) {
      best = { price: p, mandiName: mandi.name };
    }
  }
  return best;
}

