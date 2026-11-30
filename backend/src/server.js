import express from 'express';
import cors from 'cors';
import { parseIntent, SUPPORTED_CROPS } from './cropMatcher.js';
import { driftPrices, getNearestPrices } from './priceService.js';
import {
  listAlerts,
  createAlert,
  deleteAlert,
  runAlertCheck,
  popTriggeredNotifications
} from './alertService.js';
import { synthesizeSpeech } from './ttsService.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    llmEnabled: Boolean(process.env.LLM_API_KEY && process.env.LLM_API_KEY.trim())
  });
});

// Parse farmer voice transcript (uses LLM_API_KEY if set, otherwise rule-based + fuzzy matching)
app.post('/api/parse-intent', async (req, res) => {
  const { text = '', lang = 'hi' } = req.body || {};
  const result = await parseIntent(text, lang);
  res.json(result);
});

// Neural TTS endpoint (Sarvam, Google, Azure) with hash cache; returns fallback flag if no key
app.post('/api/tts', async (req, res) => {
  const { text = '', lang = 'hi-IN' } = req.body || {};
  if (!String(text).trim()) {
    return res.status(400).json({ error: 'text is required' });
  }
  try {
    const out = await synthesizeSpeech(String(text).trim(), lang);
    if (out.fallback) {
      return res.json({ fallback: true, reason: out.reason });
    }
    res.setHeader('Content-Type', out.contentType);
    res.setHeader('X-TTS-Cache', out.cached ? 'HIT' : 'MISS');
    return res.send(out.buffer);
  } catch (err) {
    console.error('[TTS Error]', err.message);
    return res.json({ fallback: true, reason: err.message });
  }
});

// Get 3 nearest mandi prices for a crop
app.get('/api/prices', (req, res) => {
  const crop = String(req.query.crop || '').toLowerCase().trim();
  const lat = req.query.lat;
  const lng = req.query.lng;

  if (!crop || !SUPPORTED_CROPS.includes(crop)) {
    return res.status(404).json({
      error: 'CROP_NOT_FOUND',
      message: 'Requested crop data is not available.',
      availableCrops: SUPPORTED_CROPS
    });
  }

  const data = getNearestPrices(crop, lat, lng);
  return res.json(data);
});

// Alerts CRUD
app.get('/api/alerts', (_req, res) => {
  res.json(listAlerts());
});

app.post('/api/alerts', (req, res) => {
  const { crop, targetPrice, mandi, lang } = req.body || {};
  if (!crop || !SUPPORTED_CROPS.includes(crop.toLowerCase())) {
    return res.status(400).json({ error: 'Invalid or unsupported crop', availableCrops: SUPPORTED_CROPS });
  }
  const price = Number(targetPrice);
  if (!Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: 'targetPrice must be a positive number' });
  }
  const alert = createAlert({ crop: crop.toLowerCase(), targetPrice: price, mandi, lang });
  return res.status(201).json(alert);
});

app.delete('/api/alerts/:id', (req, res) => {
  const removed = deleteAlert(req.params.id);
  if (!removed) {
    return res.status(404).json({ error: 'Alert not found' });
  }
  return res.json({ deleted: true, id: req.params.id });
});

// Poll for newly triggered alert notifications
app.get('/api/alerts/triggered', (_req, res) => {
  res.json({ notifications: popTriggeredNotifications() });
});

// Background job: drift mock prices and check alerts every 60 seconds
setInterval(() => {
  driftPrices();
  runAlertCheck();
}, 60_000);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Mandi Saathi backend listening on port ${PORT}`);
});

