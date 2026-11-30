import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  HelpCircle,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Sprout,
  Square,
  Trash2,
  TrendingUp,
  Volume2,
  WifiOff
} from 'lucide-react';
import { CROPS, LANGUAGES, STRINGS, getCropMeta } from './i18n';
import { parseAlternativesLocally } from './localParser';
import { pickPhrase } from './phrases';
import {
  createStaticAlert,
  deleteStaticAlert,
  getStaticAlerts,
  getStaticPrices
} from './staticApi';
import {
  ensureVoicesLoaded,
  getCachedVoices,
  isSpeechRecognitionSupported,
  speakText,
  startRecognition,
  stopSpeaking
} from './speech';

const DEFAULT_LOCATION = { name: 'Hyderabad', lat: 17.3850, lng: 78.4867 };

export default function App() {
  const [lang, setLang] = useState('hi');
  const [hasStarted, setHasStarted] = useState(false);
  const [screen, setScreen] = useState('home'); // home | listening | confirm | result | alerts

  // Strict state machine: 'idle' | 'listening' | 'processing' | 'speaking'
  const [voiceState, setVoiceState] = useState('idle');
  const voiceStateRef = useRef('idle');
  const setMachineState = (next) => {
    voiceStateRef.current = next;
    setVoiceState(next);
  };

  const [liveTranscript, setLiveTranscript] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [voiceFallbackNotice, setVoiceFallbackNotice] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [micDenied, setMicDenied] = useState(false);
  const [speechSupported] = useState(() => isSpeechRecognitionSupported());

  const [userGeo, setUserGeo] = useState(DEFAULT_LOCATION);
  const [pendingQuery, setPendingQuery] = useState(null);
  const [priceData, setPriceData] = useState(null);
  const [isOfflineCache, setIsOfflineCache] = useState(false);

  const [alerts, setAlerts] = useState([]);
  const [triggeredBanner, setTriggeredBanner] = useState(null);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertTargetInput, setAlertTargetInput] = useState('');
  const [showHelpCard, setShowHelpCard] = useState(false);

  // Debug panel state (?debug=1)
  const [debugMode] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1'
  );
  const [debugInfo, setDebugInfo] = useState({
    lastTranscript: '',
    confidence: 0,
    errors: [],
    availableVoices: []
  });

  const stopRecRef = useRef(null);
  const lastSpokenRef = useRef('');
  const screenRef = useRef(screen);
  screenRef.current = screen;

  const t = STRINGS[lang];
  const speechLang = LANGUAGES.find((l) => l.code === lang)?.speechLang || 'hi-IN';

  const recordDebugError = (label, msg) => {
    console.error(`[MandiSaathi:${label}]`, msg);
    setDebugInfo((prev) => ({
      ...prev,
      errors: [`${new Date().toLocaleTimeString()} [${label}] ${msg}`, ...prev.errors].slice(0, 6)
    }));
  };

  // Preload voices asynchronously on mount
  useEffect(() => {
    ensureVoicesLoaded().then((voices) => {
      setDebugInfo((prev) => ({
        ...prev,
        availableVoices: voices.map((v) => `${v.name} (${v.lang})`)
      }));
    });
  }, []);

  // Speak helper integrated with state machine ('speaking' -> 'idle')
  const speak = (text, { langOverride, onAfterSpeak } = {}) => {
    if (!text) {
      onAfterSpeak?.();
      return;
    }
    lastSpokenRef.current = text;
    const code = langOverride || speechLang;
    setVoiceFallbackNotice('');
    setMachineState('speaking');

    speakText(text, code, {
      onVoiceFallback: (fallbackLang) => {
        setVoiceFallbackNotice(STRINGS[lang].voiceFallbackNotice(fallbackLang));
      },
      onError: (err) => {
        recordDebugError('TTS', String(err));
      },
      onEnd: () => {
        if (voiceStateRef.current === 'speaking') {
          setMachineState('idle');
        }
        onAfterSpeak?.();
      }
    });
  };

  // Geolocation (fallback to Hyderabad)
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserGeo({
          name: 'Your Location',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        });
      },
      () => setUserGeo(DEFAULT_LOCATION),
      { timeout: 5000 }
    );
  }, []);

  // Alerts polling
  const fetchAlerts = async () => {
    try {
      const res = await fetch('/api/alerts');
      if (res.ok) {
        const list = await res.json();
        setAlerts(list);
        return;
      }
    } catch {
      // Static hosting fallback (GitHub Pages)
    }
    setAlerts(getStaticAlerts());
  };

  useEffect(() => {
    fetchAlerts();
    const timer = setInterval(async () => {
      try {
        const res = await fetch('/api/alerts/triggered');
        if (!res.ok) return;
        const data = await res.json();
        if (data.notifications && data.notifications.length > 0) {
          const item = data.notifications[0];
          const cropName = getCropMeta(item.crop).names[lang];
          const msg = t.alertTriggered(cropName, item.currentPrice, item.mandiName);
          setTriggeredBanner(msg);
          if (hasStarted) speak(msg);
          fetchAlerts();
        }
      } catch {
        // ignore background poll error when offline
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [lang, hasStarted]);

  // "Tap to start" unlocks Web Speech audio under browser autoplay policy
  const handleTapToStart = async () => {
    const voices = await ensureVoicesLoaded();
    setDebugInfo((prev) => ({
      ...prev,
      availableVoices: voices.map((v) => `${v.name} (${v.lang})`)
    }));
    setHasStarted(true);
    speak(pickPhrase('greeting', lang));
  };

  const handleLanguageChange = (nextLang) => {
    setLang(nextLang);
    setStatusMessage('');
    setVoiceFallbackNotice('');
    if (hasStarted && screen === 'home') {
      const nextSpeechLang = LANGUAGES.find((l) => l.code === nextLang)?.speechLang || 'hi-IN';
      speak(pickPhrase('greeting', nextLang), { langOverride: nextSpeechLang });
    }
  };

  // Fetch prices from backend (with localStorage offline fallback)
  const loadPrices = async (crop, loc) => {
    const targetLoc = loc || userGeo || DEFAULT_LOCATION;
    setMachineState('processing');
    try {
      const res = await fetch(
        `/api/prices?crop=${encodeURIComponent(crop)}&lat=${targetLoc.lat}&lng=${targetLoc.lng}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setPriceData(data);
      setIsOfflineCache(false);
      localStorage.setItem(`mandi_saathi_cache_${crop}`, JSON.stringify(data));
      setScreen('result');
      speakResultSummary(data, true);
    } catch (err) {
      recordDebugError('API:Prices', err.message);
      const cached = localStorage.getItem(`mandi_saathi_cache_${crop}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        setPriceData(parsed);
        setIsOfflineCache(true);
        setScreen('result');
        speakResultSummary(parsed, true);
      } else {
        const staticData = getStaticPrices(crop, targetLoc.lat, targetLoc.lng);
        if (staticData) {
          setPriceData(staticData);
          setIsOfflineCache(false);
          setScreen('result');
          speakResultSummary(staticData, true);
        } else {
          setMachineState('idle');
          setStatusMessage(t.offlineBanner);
          speak(t.offlineBanner);
        }
      }
    }
  };

  const speakResultSummary = (data, withAck = false) => {
    if (!data?.mandis?.length) {
      setMachineState('idle');
      return;
    }
    const m1 = data.mandis[0];
    const best = data.mandis.find((m) => m.isBest) || m1;
    const adviceText = data.advice === 'wait' ? t.adviceWait : t.adviceSell;
    const ack = withAck ? `${pickPhrase('acknowledge', lang)} ` : '';
    const answer = pickPhrase('resultAnswer', lang, { m1, best, advice: adviceText });
    const nudge = pickPhrase('nudge', lang);
    speak(`${ack}${answer} ${nudge}`);
  };

  // Handle ASR alternatives locally (zero network round trip before confirm prompt)
  const handleAlternatives = async (alternatives) => {
    setMachineState('processing');
    const parsed = parseAlternativesLocally(alternatives, lang);

    setDebugInfo((prev) => ({
      ...prev,
      lastTranscript: parsed.transcript,
      confidence: parsed.confidence
    }));

    if (!parsed.transcript || (parsed.confidence > 0 && parsed.confidence < 0.45 && parsed.intent === 'unknown_crop')) {
      const nextFails = failedAttempts + 1;
      setFailedAttempts(nextFails);
      const msg = nextFails >= 2 ? t.switchToTap : pickPhrase('unclear', lang);
      setStatusMessage(msg);
      setScreen('home');
      speak(msg);
      return;
    }

    setFailedAttempts(0);
    setStatusMessage('');

    const { intent, crop, location, targetPrice } = parsed;

    // Global commands at any time
    if (intent === 'repeat') {
      if (screenRef.current === 'result' && priceData) {
        speakResultSummary(priceData);
      } else if (lastSpokenRef.current) {
        speak(lastSpokenRef.current);
      } else {
        speak(t.greeting);
      }
      return;
    }

    if (intent === 'open_alerts') {
      fetchAlerts();
      setScreen('alerts');
      setMachineState('idle');
      return;
    }

    if (intent === 'help') {
      setShowHelpCard(true);
      speak(t.helpText);
      return;
    }

    if (intent === 'back') {
      setShowHelpCard(false);
      setScreen('home');
      setMachineState('idle');
      return;
    }

    if (intent === 'set_alert') {
      const chosenCrop = crop || pendingQuery?.crop || priceData?.crop || 'onion';
      const chosenPrice = targetPrice || 30;
      await saveNewAlert(chosenCrop, chosenPrice);
      return;
    }

    // Confirm screen spoken yes/no
    if (screenRef.current === 'confirm' && pendingQuery) {
      if (intent === 'confirm_yes') {
        await loadPrices(pendingQuery.crop, pendingQuery.location);
        return;
      }
      if (intent === 'confirm_no') {
        setPendingQuery(null);
        const askWhich = pickPhrase('whichCrop', lang);
        setStatusMessage(askWhich);
        setScreen('home');
        speak(askWhich, {
          onAfterSpeak: () => {
            setTimeout(() => beginListening('home'), 300);
          }
        });
        return;
      }
    }

    if (intent === 'query_price' && crop) {
      const resolvedLoc = location || userGeo || DEFAULT_LOCATION;
      setPendingQuery({ crop, location: resolvedLoc });

      // Skip confirm step when intent confidence is high (>= 0.72); confirm only when unsure
      if (parsed.confidence >= 0.72) {
        await loadPrices(crop, resolvedLoc);
        return;
      }

      setScreen('confirm');
      const cropLabel = getCropMeta(crop).spoken[lang];
      const ask = pickPhrase('confirmAsk', lang, {
        crop: cropLabel,
        place: resolvedLoc.name
      });
      // Start confirmation listening only after TTS onend + 300ms delay
      speak(ask, {
        onAfterSpeak: () => {
          setTimeout(() => {
            if (screenRef.current === 'confirm' && speechSupported && !micDenied) {
              beginListening('confirm');
            }
          }, 300);
        }
      });
      return;
    }

    // Unknown crop
    const unknownMsg = pickPhrase('unknownCrop', lang);
    setStatusMessage(unknownMsg);
    setScreen('home');
    speak(unknownMsg);
  };

  const handleRecognitionError = (errCode) => {
    recordDebugError('SpeechRecognition', errCode);

    if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
      setMicDenied(true);
      setStatusMessage(t.errNotAllowed);
      setScreen('home');
      speak(t.errNotAllowed);
      return;
    }

    const nextFails = failedAttempts + 1;
    setFailedAttempts(nextFails);

    let msg = pickPhrase('unclear', lang);
    if (errCode === 'no-speech') msg = pickPhrase('noSpeech', lang);
    else if (errCode === 'audio-capture') msg = t.errAudioCapture;
    else if (errCode === 'network') msg = t.errNetwork;
    else if (errCode === 'aborted') msg = t.errAborted;

    if (nextFails >= 2) {
      msg = t.switchToTap;
    }

    setStatusMessage(msg);
    setScreen('home');
    speak(msg);
  };

  const beginListening = (screenOverride) => {
    // Barge-in: if TTS is speaking, cancel audio instantly and start listening
    if (voiceStateRef.current === 'speaking') {
      stopSpeaking();
      setMachineState('idle');
    }

    // Guard: never double-start while already listening or processing
    if (voiceStateRef.current !== 'idle') {
      console.warn(`[MandiSaathi:StateMachine] Blocked mic start in state: ${voiceStateRef.current}`);
      return;
    }

    if (!speechSupported || micDenied) {
      setStatusMessage(micDenied ? t.micDeniedBody : t.noSpeechSupport);
      return;
    }

    stopSpeaking();
    setLiveTranscript('');
    setShowHelpCard(false);
    setMachineState('listening');

    const activeScreen = screenOverride || screenRef.current;
    if (activeScreen !== 'confirm') {
      setScreen('listening');
    }

    stopRecRef.current = startRecognition({
      speechLang,
      onInterim: (text) => setLiveTranscript(text),
      onResult: (alternatives) => {
        handleAlternatives(alternatives);
      },
      onError: (errCode) => {
        handleRecognitionError(errCode);
      }
    });
  };

  const stopListening = () => {
    stopRecRef.current?.();
    setMachineState('idle');
    if (screen === 'listening') {
      setScreen('home');
    }
  };

  const handleCropTap = (cropId) => {
    stopSpeaking();
    setMachineState('idle');
    setFailedAttempts(0);
    setStatusMessage('');
    const loc = userGeo || DEFAULT_LOCATION;
    setPendingQuery({ crop: cropId, location: loc });
    setScreen('confirm');
    const cropLabel = getCropMeta(cropId).spoken[lang];
    speak(t.confirmAsk(cropLabel, loc.name));
  };

  const saveNewAlert = async (crop, price) => {
    try {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crop,
          targetPrice: Number(price),
          mandi: priceData?.bestMandiName || 'Nearest Mandi',
          lang
        })
      });
      if (res.ok) {
        await fetchAlerts();
        const cropLabel = getCropMeta(crop).spoken[lang];
        const msg = pickPhrase('alertSaved', lang, { crop: cropLabel, price });
        setStatusMessage(msg);
        setShowAlertModal(false);
        speak(msg);
        return;
      }
    } catch {
      // Static hosting fallback (GitHub Pages)
    }
    createStaticAlert({
      crop,
      targetPrice: Number(price),
      mandi: priceData?.bestMandiName || 'Nearest Mandi',
      lang
    });
    await fetchAlerts();
    const cropLabel = getCropMeta(crop).spoken[lang];
    const msg = t.alertSaved(cropLabel, price);
    setStatusMessage(msg);
    setShowAlertModal(false);
    speak(msg);
  };

  const handleDeleteAlert = async (id) => {
    try {
      const res = await fetch(`/api/alerts/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setAlerts((prev) => prev.filter((a) => a.id !== id));
        return;
      }
    } catch {
      // Static hosting fallback
    }
    deleteStaticAlert(id);
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const openAlertModalForResult = () => {
    const best = priceData?.mandis?.find((m) => m.isBest) || priceData?.mandis?.[0];
    setAlertTargetInput(String((best?.pricePerKg || 25) + 2));
    setShowAlertModal(true);
  };

  // TAP TO START SCREEN (Unlocks browser speechSynthesis autoplay policy)
  if (!hasStarted) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-5 py-8 max-w-xl mx-auto text-center gap-6">
        <div className="w-20 h-20 rounded-3xl bg-[#2E9E6B] text-white flex items-center justify-center shadow-lg">
          <Sprout className="w-11 h-11" />
        </div>
        <h1 className="text-3xl font-extrabold text-[#1F2937]">Mandi Saathi</h1>

        <nav aria-label="Language" className="w-full grid grid-cols-4 gap-2">
          {LANGUAGES.map((l) => {
            const active = lang === l.code;
            return (
              <button
                key={l.code}
                type="button"
                onClick={() => setLang(l.code)}
                aria-pressed={active}
                className={`min-h-[48px] rounded-2xl font-semibold text-base transition-all ${
                  active ? 'bg-[#2E9E6B] text-white shadow-md' : 'glass-pill text-[#1F2937]'
                }`}
              >
                {l.label}
              </button>
            );
          })}
        </nav>

        <div className="glass-card w-full p-7 flex flex-col items-center gap-5">
          <h2 className="text-2xl font-bold text-[#1F2937]">{t.tapToStartTitle}</h2>
          <p className="text-lg text-[#1F2937]/80">{t.tapToStartSubtitle}</p>
          <button
            type="button"
            onClick={handleTapToStart}
            className="w-full min-h-[60px] rounded-2xl bg-[#2E9E6B] text-white text-xl font-bold shadow-md flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <Volume2 className="w-6 h-6" />
            <span>{t.tapToStartBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center px-4 pt-4 pb-36 max-w-xl mx-auto">
      {/* Top Header */}
      <header className="w-full flex items-center justify-between gap-2 mb-4">
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            setMachineState('idle');
            setScreen('home');
            setShowHelpCard(false);
          }}
          className="flex items-center gap-2 min-h-[48px] px-3 rounded-2xl focus-visible:outline-2 focus-visible:outline-[#2E9E6B]"
          aria-label="Mandi Saathi Home"
        >
          <span className="w-10 h-10 rounded-2xl bg-[#2E9E6B] text-white flex items-center justify-center shadow-sm">
            <Sprout className="w-6 h-6" />
          </span>
          <span className="font-bold text-xl tracking-tight text-[#1F2937]">Mandi Saathi</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !showHelpCard;
              setShowHelpCard(next);
              if (next) speak(t.helpText);
            }}
            className="glass-pill min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center text-[#1F2937] focus-visible:outline-2 focus-visible:outline-[#2E9E6B]"
            aria-label="Help"
          >
            <HelpCircle className="w-6 h-6 text-[#2E9E6B]" />
          </button>

          <button
            type="button"
            onClick={() => {
              fetchAlerts();
              setScreen(screen === 'alerts' ? 'home' : 'alerts');
            }}
            className="glass-pill relative min-w-[48px] min-h-[48px] px-3 rounded-full flex items-center justify-center gap-1.5 font-semibold text-[#1F2937] focus-visible:outline-2 focus-visible:outline-[#2E9E6B]"
            aria-label={t.alertsTitle}
          >
            <Bell className="w-5 h-5 text-[#2E9E6B]" />
            {alerts.length > 0 && (
              <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-[#2E9E6B] text-white">
                {alerts.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* 4 Big Language Toggle Buttons */}
      <nav aria-label="Language" className="w-full grid grid-cols-4 gap-2 mb-5">
        {LANGUAGES.map((l) => {
          const active = lang === l.code;
          return (
            <button
              key={l.code}
              type="button"
              onClick={() => handleLanguageChange(l.code)}
              aria-pressed={active}
              className={`min-h-[48px] rounded-2xl font-semibold text-base transition-all focus-visible:outline-2 focus-visible:outline-[#2E9E6B] ${
                active
                  ? 'bg-[#2E9E6B] text-white shadow-md'
                  : 'glass-pill text-[#1F2937] hover:bg-white/80'
              }`}
            >
              {l.label}
            </button>
          );
        })}
      </nav>

      {/* Triggered Alert Notification Banner */}
      {triggeredBanner && (
        <div
          role="alert"
          className="w-full glass-card p-4 mb-4 border-l-4 border-l-[#2E9E6B] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <Bell className="w-6 h-6 text-[#2E9E6B] shrink-0" />
            <p className="text-base font-semibold">{triggeredBanner}</p>
          </div>
          <button
            type="button"
            onClick={() => setTriggeredBanner(null)}
            className="min-w-[48px] min-h-[48px] text-sm font-bold text-[#2E9E6B]"
          >
            OK
          </button>
        </div>
      )}

      {/* Voice Fallback Notice (when Telugu/Marathi voice isn't installed on desktop) */}
      {voiceFallbackNotice && (
        <div className="w-full glass-card px-4 py-2.5 mb-3 text-sm font-medium text-[#1F2937]/85 text-center">
          {voiceFallbackNotice}
        </div>
      )}

      {/* Help Card */}
      {showHelpCard && (
        <div className="w-full glass-card p-5 mb-4">
          <p className="text-lg font-medium leading-relaxed">{t.helpText}</p>
        </div>
      )}

      {/* Mic Permission Denied or No Speech Support Fallback Notice */}
      {(!speechSupported || micDenied) && (
        <div className="w-full glass-card p-4 mb-4 flex items-start gap-3">
          <MicOff className="w-6 h-6 text-[#2E9E6B] shrink-0 mt-1" />
          <div>
            {micDenied && <p className="font-bold text-lg">{t.micDeniedTitle}</p>}
            <p className="text-base text-[#1F2937]/85">
              {micDenied ? t.micDeniedBody : t.noSpeechSupport}
            </p>
          </div>
        </div>
      )}

      {/* Status / Error Feedback */}
      {statusMessage && (
        <div className="w-full glass-card px-5 py-3 mb-4 text-center font-medium text-lg">
          {statusMessage}
        </div>
      )}

      {/* SCREEN 1: HOME */}
      {screen === 'home' && (
        <main className="w-full flex flex-col gap-5">
          <div className="glass-card p-6 text-center">
            <button
              type="button"
              onClick={() => speak(t.greeting)}
              className="inline-flex items-center gap-2 text-[#2E9E6B] font-semibold mb-2 min-h-[48px] px-3 rounded-full hover:bg-white/50"
              aria-label="Play greeting"
            >
              <Volume2 className="w-5 h-5" />
              <span>{t.tapHint}</span>
            </button>
            <h1 className="text-2xl font-bold leading-snug text-[#1F2937]">{t.greeting}</h1>
          </div>

          {/* Quick-tap Crop Chips */}
          <section aria-label="Crops" className="grid grid-cols-2 gap-3">
            {CROPS.map((crop, idx) => (
              <button
                key={crop.id}
                type="button"
                onClick={() => handleCropTap(crop.id)}
                className={`glass-card p-4 min-h-[84px] flex items-center gap-3 text-left transition-transform active:scale-[0.98] hover:bg-white/75 focus-visible:outline-2 focus-visible:outline-[#2E9E6B] ${
                  idx === CROPS.length - 1 ? 'col-span-2 justify-center' : ''
                }`}
              >
                <span className="text-4xl" aria-hidden="true">
                  {crop.emoji}
                </span>
                <span className="text-xl font-bold text-[#1F2937]">{crop.names[lang]}</span>
              </button>
            ))}
          </section>
        </main>
      )}

      {/* SCREEN 2: LISTENING */}
      {screen === 'listening' && (
        <main className="w-full glass-card p-8 text-center flex flex-col items-center gap-5 my-4">
          <p className="text-lg font-semibold text-[#2E9E6B]">{t.listeningTitle}</p>
          <p className="text-2xl font-bold min-h-[64px] flex items-center justify-center">
            {liveTranscript || t.listeningHint}
          </p>
          <button
            type="button"
            onClick={stopListening}
            className="glass-pill min-h-[52px] px-8 rounded-full font-bold text-lg flex items-center gap-2 text-[#1F2937] hover:bg-white/80"
          >
            <Square className="w-5 h-5 fill-current text-[#2E9E6B]" />
            <span>{t.stop}</span>
          </button>
        </main>
      )}

      {/* SCREEN 3: CONFIRM */}
      {screen === 'confirm' && pendingQuery && (
        <main className="w-full glass-card p-7 text-center flex flex-col items-center gap-6 my-4">
          <span className="text-6xl" aria-hidden="true">
            {getCropMeta(pendingQuery.crop).emoji}
          </span>
          <h2 className="text-2xl font-bold leading-snug">
            {t.confirmAsk(
              getCropMeta(pendingQuery.crop).names[lang],
              pendingQuery.location?.name || 'Hyderabad'
            )}
          </h2>

          <div className="w-full grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                loadPrices(pendingQuery.crop, pendingQuery.location);
              }}
              className="min-h-[56px] rounded-2xl bg-[#2E9E6B] text-white font-bold text-xl shadow-md active:scale-[0.98]"
            >
              {t.yes}
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setPendingQuery(null);
                setStatusMessage(t.whichCrop);
                setScreen('home');
                speak(t.whichCrop, {
                  onAfterSpeak: () => {
                    setTimeout(() => beginListening('home'), 300);
                  }
                });
              }}
              className="glass-pill min-h-[56px] rounded-2xl font-bold text-xl text-[#1F2937] active:scale-[0.98]"
            >
              {t.no}
            </button>
          </div>
        </main>
      )}

      {/* SCREEN 4: RESULT */}
      {screen === 'result' && priceData && (
        <main className="w-full flex flex-col gap-4">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="text-3xl">{getCropMeta(priceData.crop).emoji}</span>
              <h2 className="text-2xl font-bold">{getCropMeta(priceData.crop).names[lang]}</h2>
            </div>
            {isOfflineCache && (
              <span className="glass-pill px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1.5">
                <WifiOff className="w-4 h-4 text-[#2E9E6B]" />
                {t.offlineBanner} (
                {new Date(priceData.lastUpdated).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
                )
              </span>
            )}
          </div>

          {priceData.mandis.map((mandi) => (
            <article
              key={mandi.id}
              className={`glass-card p-5 flex items-center justify-between gap-3 ${
                mandi.isBest ? 'ring-2 ring-[#2E9E6B]' : ''
              }`}
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xl font-bold">{mandi.name}</h3>
                  {mandi.isBest && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#2E9E6B] text-white text-sm font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      {t.bestTag}
                    </span>
                  )}
                </div>
                <p className="text-base text-[#1F2937]/75 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#2E9E6B]" />
                  {mandi.distanceKm} {t.kmAway} • {t.transportCost}: ₹{mandi.transportCostPerKg}
                </p>
                <p className="text-base font-semibold text-[#2E9E6B]">
                  {t.netPrice}: ₹{mandi.netPricePerKg} {t.perKg}
                </p>
              </div>

              <div className="text-right shrink-0">
                <p className="text-[30px] leading-none font-extrabold text-[#1F2937]">
                  ₹{mandi.pricePerKg}
                </p>
                <p className="text-sm text-[#1F2937]/70 mt-1">{t.perKg}</p>
              </div>
            </article>
          ))}

          <div className="glass-card p-4 flex items-center gap-3">
            <TrendingUp className="w-6 h-6 text-[#2E9E6B] shrink-0" />
            <p className="text-lg font-bold">
              {priceData.advice === 'wait' ? t.adviceWait : t.adviceSell}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => speakResultSummary(priceData)}
              className="glass-pill min-h-[52px] px-2 rounded-2xl font-bold text-base flex items-center justify-center gap-1.5"
            >
              <Volume2 className="w-5 h-5 text-[#2E9E6B]" />
              <span>{t.repeat}</span>
            </button>
            <button
              type="button"
              onClick={openAlertModalForResult}
              className="min-h-[52px] px-2 rounded-2xl bg-[#2E9E6B] text-white font-bold text-base flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Bell className="w-5 h-5" />
              <span>{t.setAlert}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setMachineState('idle');
                setPriceData(null);
                setPendingQuery(null);
                setScreen('home');
              }}
              className="glass-pill min-h-[52px] px-2 rounded-2xl font-bold text-base flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-5 h-5 text-[#2E9E6B]" />
              <span>{t.newSearch}</span>
            </button>
          </div>
        </main>
      )}

      {/* Set Alert Modal */}
      {showAlertModal && priceData && (
        <div className="fixed inset-0 z-40 bg-black/25 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-sm p-6 flex flex-col gap-4 bg-white/85">
            <h3 className="text-xl font-bold">
              {getCropMeta(priceData.crop).emoji} {getCropMeta(priceData.crop).names[lang]} —{' '}
              {t.setAlert}
            </h3>
            <label className="flex flex-col gap-1.5 text-base font-semibold">
              <span>{t.targetLabel}</span>
              <input
                type="number"
                min="1"
                value={alertTargetInput}
                onChange={(e) => setAlertTargetInput(e.target.value)}
                className="min-h-[48px] px-4 rounded-xl border border-[#2E9E6B]/40 bg-white text-xl font-bold focus:outline-none focus:ring-2 focus:ring-[#2E9E6B]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 mt-2">
              <button
                type="button"
                onClick={() => setShowAlertModal(false)}
                className="glass-pill min-h-[48px] rounded-xl font-bold"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => saveNewAlert(priceData.crop, alertTargetInput)}
                className="min-h-[48px] rounded-xl bg-[#2E9E6B] text-white font-bold"
              >
                {t.saveAlert}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 5: ALERTS */}
      {screen === 'alerts' && (
        <main className="w-full flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">{t.alertsTitle}</h2>
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="glass-pill min-h-[48px] px-4 rounded-2xl font-semibold"
            >
              {t.back}
            </button>
          </div>

          {alerts.length === 0 ? (
            <div className="glass-card p-8 text-center text-lg font-medium">{t.noAlerts}</div>
          ) : (
            alerts.map((alert) => {
              const meta = getCropMeta(alert.crop);
              return (
                <div
                  key={alert.id}
                  className="glass-card p-5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-4xl">{meta.emoji}</span>
                    <div>
                      <p className="text-xl font-bold">{meta.names[lang]}</p>
                      <p className="text-lg font-semibold text-[#2E9E6B]">
                        ₹{alert.targetPrice} {t.perKg}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAlert(alert.id)}
                    aria-label={`${t.deleteAlert} ${meta.names[lang]}`}
                    className="glass-pill min-w-[48px] min-h-[48px] px-4 rounded-2xl flex items-center gap-1.5 text-red-700 font-semibold hover:bg-red-50"
                  >
                    <Trash2 className="w-5 h-5" />
                    <span>{t.deleteAlert}</span>
                  </button>
                </div>
              );
            })
          )}
        </main>
      )}

      {/* Hidden Debug Panel (?debug=1) */}
      {debugMode && (
        <aside
          aria-label="Debug Panel"
          className="w-full glass-card p-4 mt-6 text-xs font-mono text-[#1F2937] space-y-1"
        >
          <p className="font-bold text-sm text-[#2E9E6B]">Debug Panel (?debug=1)</p>
          <p>state: {voiceState} | screen: {screen} | lang: {speechLang}</p>
          <p>lastTranscript: {debugInfo.lastTranscript || '(none)'} (conf: {debugInfo.confidence})</p>
          <p>voices ({getCachedVoices().length}): {debugInfo.availableVoices.slice(0, 4).join(', ') || 'none'}</p>
          {debugInfo.errors.length > 0 && (
            <div>
              <p className="font-bold text-red-700">errors:</p>
              {debugInfo.errors.map((e, i) => (
                <p key={i} className="truncate text-red-700">{e}</p>
              ))}
            </div>
          )}
        </aside>
      )}

      {/* Huge Circular Glass Microphone Button (Bottom Centre, 96px) */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center">
        {voiceState === 'listening' && (
          <span
            aria-hidden="true"
            className="absolute w-28 h-28 rounded-full bg-[#2E9E6B]/30 animate-mic-pulse"
          />
        )}
        {voiceState === 'speaking' && (
          <span
            aria-hidden="true"
            className="absolute w-28 h-28 rounded-full border-4 border-[#2E9E6B]/40 animate-speak-wave"
          />
        )}
        <button
          type="button"
          onClick={voiceState === 'listening' ? stopListening : () => beginListening()}
          disabled={voiceState === 'processing'}
          aria-label={voiceState === 'listening' ? t.stop : 'Speak'}
          className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#2E9E6B] ${
            voiceState === 'listening'
              ? 'bg-[#2E9E6B] text-white shadow-xl'
              : 'glass-mic text-[#2E9E6B] disabled:opacity-60'
          }`}
        >
          <Mic className="w-10 h-10" />
        </button>
      </div>
    </div>
  );
}
