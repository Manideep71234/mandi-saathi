# Mandi Saathi (मंडी साथी)

A voice-first, mobile-friendly web app prototype for small Indian farmers to check nearby mandi (market) crop prices, compare transport-adjusted net prices, get sell-or-wait advice, and set price alerts — in **Hindi, Telugu, Marathi, English, and Hinglish**.

## Quick Start (`docker compose up`)

No API keys or extra setup steps are required.

```bash
docker compose up --build
```

- **Frontend (Mobile-first UI):** http://localhost:3000
- **Backend REST API:** http://localhost:4000

To stop:

```bash
docker compose down
```

## Environment Variables & API Keys

**None are required.** The app runs 100% offline/locally with mock mandi data and rule-based multilingual matching.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `LLM_API_KEY` | No | *(empty)* | Optional OpenAI-compatible API key for enhanced intent parsing. If empty or unreachable, falls back to rule-based + Levenshtein fuzzy matching. |
| `LLM_BASE_URL` | No | `https://api.openai.com/v1` | Base URL for optional LLM endpoint. |
| `LLM_MODEL` | No | `gpt-4o-mini` | Model name for optional LLM endpoint. |
| `PORT` | No | `4000` | Backend Express server port. |

See `.env.example` for a ready-to-copy template.

## Architecture

- **Frontend (`frontend/`)**: React + Vite + Tailwind CSS served via Nginx on port `3000`. Nginx proxies `/api/*` to the backend container. Uses browser **Web Speech API** (`SpeechRecognition` / `speechSynthesis`) for zero-cost voice I/O, `localStorage` for offline `"Purana bhav"` caching, and `navigator.geolocation` with Hyderabad fallback.
- **Backend (`backend/`)**: Node.js + Express REST API on port `4000`.
  - `GET /api/prices?crop=&lat=&lng=`: Returns the 3 nearest mandis, distance, transport cost estimate (`₹0.15/km/kg`), net price, `isBest` flag, and 3-day trend sell/wait advice.
  - `POST /api/parse-intent`: Multilingual crop/location/command parser with Levenshtein distance `<= 2` fuzzy matching (and optional LLM support).
  - `GET /api/alerts`, `POST /api/alerts`, `DELETE /api/alerts/:id`: Persisted in a Docker volume (`/app/storage/alerts.json`).
  - `GET /api/alerts/triggered`: Polled by the frontend; a background job drifts mock prices and checks alerts every 60 seconds.
- **Seed Data (`backend/data/`)**: `mandis.json` (10 mandis across Hyderabad and Pune) and `prices.json` (5 crops × 10 mandis × 7-day price history).

## Supported Voice Commands

Available at any time in Hindi, Telugu, Marathi, English, or Hinglish:
- **Check price**: *"Aaj tomato ka rate kya hai?"*, *"Kanda bhav Pune"*, *"టమోటా ధర ఎంత?"*
- **Confirm**: *"Haan"*, *"Nahi"*, *"Yes"*, *"No"*, *"Avunu"*, *"Kadu"*, *"Ho"*
- **Repeat**: *"Dobara bolo"*, *"Repeat"*, *"Malli cheppu"*, *"Punha sanga"*
- **Set alert**: *"Alert lagao jab pyaaz 30 rupaye ho"*
- **Open alerts**: *"Mere alerts"*, *"My alerts"*
- **Help**: *"Madad"*, *"Help"*
- **Back**: *"Wapas"*, *"Back"*

## Demo Script

See [DEMO.md](./DEMO.md) for the exact step-by-step phrases for a live walkthrough.

## Known Limitations & Production Dependencies

- **Web Speech API**: Best supported in Chrome/Android Chrome; Firefox/Safari desktop may lack `SpeechRecognition` (the app automatically switches to the tap-only crop interface).
- **Mock Prices**: Uses seeded 7-day history with simulated 1-minute price drift. For production, replace `backend/src/priceService.js` with live **Agmarknet** / **eNAM** API feeds.
- **Optional LLM**: Rule-based + Levenshtein matching handles common Hinglish/regional queries; `LLM_API_KEY` can be added for complex natural-language sentences.

