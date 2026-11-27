# Mandi Saathi — Video Walkthrough Demo Script

Open **http://localhost:3000** in Chrome (mobile viewport recommended, e.g. 390×844) and allow microphone access.

## 1. Home & Language Switch
1. Show the default **हिन्दी** screen and tap the speaker hint to hear the greeting: *"नमस्ते, कौनसी फसल का भाव जानना है?"*
2. Tap **తెలుగు**, **मराठी**, and back to **हिन्दी** to show instant UI + spoken greeting switch.

## 2. Voice Query + Confirmation (Hinglish)
1. Tap the large glass microphone button at bottom centre.
2. Say: **"Aaj tomato ka rate kya hai?"**
3. Confirm screen appears: *"टमाटर, Hyderabad के पास। सही है?"*
4. Say **"Haan"** (or tap **हाँ**).
5. Result screen shows the 3 nearest mandis, transport-adjusted net price, green **Best** badge, and sell/wait advice, while speaking the summary aloud.

## 3. Voice Command: Set Alert & View Alerts
1. Tap the mic button and say: **"Alert lagao jab pyaaz 30 rupaye ho"**
2. Hear the confirmation: *"प्याज़ का अलर्ट ₹30 पर लग गया है।"*
3. Tap the mic button and say: **"Mere alerts"**
4. Alerts screen opens showing the active Onion alert. Wait up to 60 seconds (or set an alert at/below current price) to see and hear the live triggered alert banner.

## 4. Noise / Fallback Resilience
1. Tap the mic and stay silent twice (or mumble) -> after 2 failed attempts, the app guides the farmer to the large tap-only crop chips.
2. Say **"Madad"** for spoken help, **"Dobara bolo"** to repeat, or **"Wapas"** to return home.

