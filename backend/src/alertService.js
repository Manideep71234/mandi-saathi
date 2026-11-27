import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { getBestCurrentPriceForCrop } from './priceService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const ALERTS_FILE = path.join(DATA_DIR, 'alerts.json');

// Ensure data directory and alerts file exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(ALERTS_FILE)) {
  fs.writeFileSync(ALERTS_FILE, JSON.stringify([], null, 2), 'utf-8');
}

// Queue of newly triggered alert notifications waiting to be polled by the frontend
let triggeredNotifications = [];

function readAlerts() {
  try {
    const raw = fs.readFileSync(ALERTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAlerts(alerts) {
  fs.writeFileSync(ALERTS_FILE, JSON.stringify(alerts, null, 2), 'utf-8');
}

export function listAlerts() {
  return readAlerts();
}

export function createAlert({ crop, targetPrice, mandi = 'Nearest Mandi', lang = 'hi' }) {
  const alerts = readAlerts();
  const newAlert = {
    id: crypto.randomUUID(),
    crop,
    targetPrice: Number(targetPrice),
    mandi,
    lang,
    createdAt: new Date().toISOString(),
    triggered: false
  };
  alerts.push(newAlert);
  writeAlerts(alerts);

  // Check immediately in case current price already meets target
  checkSingleAlert(newAlert, alerts);
  return newAlert;
}

export function deleteAlert(id) {
  const alerts = readAlerts();
  const filtered = alerts.filter((a) => a.id !== id);
  if (filtered.length === alerts.length) return false;
  writeAlerts(filtered);
  return true;
}

function checkSingleAlert(alert, alertsList) {
  if (alert.triggered) return false;
  const best = getBestCurrentPriceForCrop(alert.crop);
  if (!best) return false;

  if (best.price >= alert.targetPrice) {
    alert.triggered = true;
    alert.triggeredAt = new Date().toISOString();
    triggeredNotifications.push({
      id: alert.id,
      crop: alert.crop,
      targetPrice: alert.targetPrice,
      currentPrice: best.price,
      mandiName: best.mandiName,
      lang: alert.lang,
      triggeredAt: alert.triggeredAt
    });
    writeAlerts(alertsList);
    return true;
  }
  return false;
}

/**
 * Background check across all active alerts.
 */
export function runAlertCheck() {
  const alerts = readAlerts();
  let changed = false;
  for (const alert of alerts) {
    if (checkSingleAlert(alert, alerts)) {
      changed = true;
    }
  }
  if (changed) {
    writeAlerts(alerts);
  }
}

/**
 * Return and clear newly triggered alert notifications.
 */
export function popTriggeredNotifications() {
  const items = [...triggeredNotifications];
  triggeredNotifications = [];
  return items;
}

