export const LANGUAGES = [
  { code: 'hi', label: 'हिन्दी', speechLang: 'hi-IN' },
  { code: 'te', label: 'తెలుగు', speechLang: 'te-IN' },
  { code: 'mr', label: 'मराठी', speechLang: 'mr-IN' },
  { code: 'en', label: 'English', speechLang: 'en-IN' }
];

export const CROPS = [
  {
    id: 'tomato',
    emoji: '🍅',
    names: { hi: 'टमाटर', te: 'టమోటా', mr: 'टोमॅटो', en: 'Tomato' },
    spoken: { hi: 'टमाटर', te: 'టమోటా', mr: 'टोमॅटो', en: 'Tomato' }
  },
  {
    id: 'onion',
    emoji: '🧅',
    names: { hi: 'प्याज', te: 'ఉల్లిపాయ', mr: 'कांदा', en: 'Onion' },
    spoken: { hi: 'प्याज़', te: 'ఉల్లిపాయ', mr: 'कांदा', en: 'Onion' }
  },
  {
    id: 'wheat',
    emoji: '🌾',
    names: { hi: 'गेहूं', te: 'గోధుమ', mr: 'गहू', en: 'Wheat' },
    spoken: { hi: 'गेहूं', te: 'గోధుమ', mr: 'गहू', en: 'Wheat' }
  },
  {
    id: 'chilli',
    emoji: '🌶️',
    names: { hi: 'मिर्ची', te: 'మిరపకాయ', mr: 'मिरची', en: 'Chilli' },
    spoken: { hi: 'मिर्ची', te: 'మిరపకాయ', mr: 'मिरची', en: 'Chilli' }
  },
  {
    id: 'potato',
    emoji: '🥔',
    names: { hi: 'आलू', te: 'బంగాళదుంప', mr: 'बटाटा', en: 'Potato' },
    spoken: { hi: 'आलू', te: 'బంగాళదుంప', mr: 'बटाटा', en: 'Potato' }
  }
];

export function getCropMeta(cropId) {
  return CROPS.find((c) => c.id === cropId) || CROPS[0];
}

export const STRINGS = {
  hi: {
    greeting: 'नमस्ते, कौनसी फसल का भाव जानना है?',
    tapHint: 'बोलें या नीचे फसल चुनें',
    listeningTitle: 'सुन रहा हूँ...',
    listeningHint: 'फसल का नाम बोलें, जैसे "टमाटर का भाव"',
    stop: 'रुकें',
    confirmAsk: (crop, place) => `${crop}, ${place} के पास। सही है?`,
    yes: 'हाँ',
    no: 'नहीं',
    whichCrop: 'कौनसी फसल?',
    bestTag: 'बेहतर',
    perKg: '/ किलो',
    kmAway: 'किमी दूर',
    transportCost: 'भाड़ा',
    netPrice: 'शुद्ध भाव',
    adviceSell: 'आज बेचो, भाव अच्छा है।',
    adviceWait: 'कल तक रुको, भाव बढ़ सकता है।',
    repeat: 'दोबारा बोलो',
    setAlert: 'अलर्ट लगाओ',
    newSearch: 'नई खोज',
    alertsTitle: 'मेरे प्राइस अलर्ट',
    noAlerts: 'अभी कोई अलर्ट नहीं है।',
    deleteAlert: 'हटाएं',
    targetLabel: 'लक्ष्य भाव (₹/किलो)',
    saveAlert: 'अलर्ट सेव करें',
    cancel: 'रद्द करें',
    alertSaved: (crop, price) => `${crop} का अलर्ट ₹${price} पर लग गया है।`,
    alertTriggered: (crop, price, mandi) =>
      `अलर्ट! ${mandi} में ${crop} का भाव ₹${price} प्रति किलो हो गया है।`,
    unclearAudio: 'आवाज़ साफ़ नहीं आई, दोबारा बोलें।',
    switchToTap: 'बोलने में दिक्कत है। नीचे फसल पर टैप करें।',
    unknownCrop: 'यह फसल हमारे पास नहीं है। कृपया टमाटर, प्याज, गेहूं, मिर्ची या आलू चुनें।',
    offlineBanner: 'पुराना भाव (ऑफ़लाइन कैश)',
    noSpeechSupport: 'यह ब्राउज़र आवाज़ सपोर्ट नहीं करता। नीचे फसल पर टैप करें।',
    micDeniedTitle: 'माइक की अनुमति बंद है',
    micDeniedBody: 'ब्राउज़र सेटिंग में माइक्रोफ़ोन चालू करें, या नीचे फसल पर टैप करें।',
    helpText: 'आप बोल सकते हैं: "टमाटर का भाव", "प्याज 30 रुपये अलर्ट", "मेरे अलर्ट", "दोबारा बोलो", या "वापस"।',
    back: 'वापस',
    spokenResult: ({ m1, m2, bestName, adviceText }) =>
      `${m1.name} में ${m1.pricePerKg} रुपये किलो, ${m2.name} में ${m2.pricePerKg}। भाड़े के बाद ${bestName} बेहतर है। ${adviceText}`
  },
  te: {
    greeting: 'నమస్తే, ఏ పంట ధర తెలుసుకోవాలి?',
    tapHint: 'మాట్లాడండి లేదా పంటను ఎంచుకోండి',
    listeningTitle: 'వింటున్నాను...',
    listeningHint: 'పంట పేరు చెప్పండి, ఉదా: "టమోటా ధర ఎంత?"',
    stop: 'ఆపండి',
    confirmAsk: (crop, place) => `${crop}, ${place} దగ్గర. సరియైనదా?`,
    yes: 'అవును',
    no: 'కాదు',
    whichCrop: 'ఏ పంట?',
    bestTag: 'ఉత్తమం',
    perKg: '/ కిలో',
    kmAway: 'కి.మీ దూరం',
    transportCost: 'రవాణా',
    netPrice: 'నికర ధర',
    adviceSell: 'ఈరోజు అమ్మండి, ధర బాగుంది.',
    adviceWait: 'రేపటి వరకు ఆగండి, ధర పెరగవచ్చు.',
    repeat: 'మళ్ళీ చెప్పు',
    setAlert: 'అలర్ట్ పెట్టు',
    newSearch: 'కొత్త వెతుకులాట',
    alertsTitle: 'నా ధర అలర్ట్‌లు',
    noAlerts: 'ప్రస్తుతం అలర్ట్‌లు లేవు.',
    deleteAlert: 'తొలగించు',
    targetLabel: 'లక్ష్య ధర (₹/కిలో)',
    saveAlert: 'అలర్ట్ సేవ్ చేయి',
    cancel: 'రద్దు',
    alertSaved: (crop, price) => `${crop} అలర్ట్ ₹${price} వద్ద సెట్ అయింది.`,
    alertTriggered: (crop, price, mandi) =>
      `అలర్ట్! ${mandi} లో ${crop} ధర ₹${price} కిలోకు చేరింది.`,
    unclearAudio: 'మాట స్పష్టంగా వినిపించలేదు, మళ్ళీ చెప్పండి.',
    switchToTap: 'మాట్లాడటంలో ఇబ్బంది ఉంది. కింద పంటను తాకండి.',
    unknownCrop: 'ఆ పంట వివరాలు లేవు. టమోటా, ఉల్లిపాయ, గోధుమ, మిరపకాయ లేదా బంగాళదుంప ఎంచుకోండి.',
    offlineBanner: 'పాత ధర (ఆఫ్‌లైన్)',
    noSpeechSupport: 'ఈ బ్రౌజర్‌లో వాయిస్ సపోర్ట్ లేదు. కింద పంటను తాకండి.',
    micDeniedTitle: 'మైక్ అనుమతి లేదు',
    micDeniedBody: 'బ్రౌజర్ సెట్టింగ్స్‌లో మైక్ ఆన్ చేయండి లేదా కింద పంటను తాకండి.',
    helpText: 'మీరు ఇలా చెప్పవచ్చు: "టమోటా ధర", "నా అలర్ట్‌లు", "మళ్ళీ చెప్పు", లేదా "వెనక్కి".',
    back: 'వెనక్కి',
    spokenResult: ({ m1, m2, bestName, adviceText }) =>
      `${m1.name} లో కిలో ${m1.pricePerKg} రూపాయలు, ${m2.name} లో ${m2.pricePerKg}. రవాణా తర్వాత ${bestName} ఉత్తమం. ${adviceText}`
  },
  mr: {
    greeting: 'नमस्कार, कोणत्या पिकाचा भाव जाणून घ्यायचा आहे?',
    tapHint: 'बोला किंवा खाली पीक निवडा',
    listeningTitle: 'ऐकत आहे...',
    listeningHint: 'पिकाचे नाव बोला, उदा. "कांदा भाव"',
    stop: 'थांबा',
    confirmAsk: (crop, place) => `${crop}, ${place} जवळ. बरोबर आहे का?`,
    yes: 'हो',
    no: 'नाही',
    whichCrop: 'कोणते पीक?',
    bestTag: 'सर्वोत्तम',
    perKg: '/ किलो',
    kmAway: 'किमी दूर',
    transportCost: 'वाहतूक',
    netPrice: 'निव्वळ भाव',
    adviceSell: 'आज विका, भाव चांगला आहे.',
    adviceWait: 'उद्यापर्यंत थांबा, भाव वाढू शकतो.',
    repeat: 'पुन्हा सांगा',
    setAlert: 'अलर्ट लावा',
    newSearch: 'नवीन शोध',
    alertsTitle: 'माझे भाव अलर्ट',
    noAlerts: 'सध्या कोणताही अलर्ट नाही.',
    deleteAlert: 'काढून टाका',
    targetLabel: 'लक्ष्य भाव (₹/किलो)',
    saveAlert: 'अलर्ट जतन करा',
    cancel: 'रद्द करा',
    alertSaved: (crop, price) => `${crop} चा अलर्ट ₹${price} वर लावला आहे.`,
    alertTriggered: (crop, price, mandi) =>
      `अलर्ट! ${mandi} मध्ये ${crop} चा भाव ₹${price} किलो झाला आहे.`,
    unclearAudio: 'आवाज स्पष्ट आला नाही, पुन्हा बोला.',
    switchToTap: 'बोलण्यात अडचण येत आहे. खाली पिकावर टॅप करा.',
    unknownCrop: 'हे पीक उपलब्ध नाही. कृपया टोमॅटो, कांदा, गहू, मिरची किंवा बटाटा निवडा.',
    offlineBanner: 'जुना भाव (ऑफलाइन)',
    noSpeechSupport: 'हा ब्राउझर आवाज सपोर्ट करत नाही. खाली पिकावर टॅप करा.',
    micDeniedTitle: 'माइक परवानगी बंद आहे',
    micDeniedBody: 'ब्राउझर सेटिंगमध्ये माइक सुरू करा किंवा खाली पिकावर टॅप करा.',
    helpText: 'तुम्ही बोलू शकता: "कांद्याचा भाव", "माझे अलर्ट", "पुन्हा सांगा", किंवा "मागे".',
    back: 'मागे',
    spokenResult: ({ m1, m2, bestName, adviceText }) =>
      `${m1.name} मध्ये ${m1.pricePerKg} रुपये किलो, ${m2.name} मध्ये ${m2.pricePerKg}. वाहतुकीनंतर ${bestName} चांगले आहे. ${adviceText}`
  },
  en: {
    greeting: 'Namaste, which crop price do you want to check?',
    tapHint: 'Speak or tap a crop below',
    listeningTitle: 'Listening...',
    listeningHint: 'Say a crop name, e.g. "Tomato price today"',
    stop: 'Stop',
    confirmAsk: (crop, place) => `${crop}, near ${place}. Is that right?`,
    yes: 'Yes',
    no: 'No',
    whichCrop: 'Which crop?',
    bestTag: 'Best',
    perKg: '/ kg',
    kmAway: 'km away',
    transportCost: 'Transport',
    netPrice: 'Net',
    adviceSell: 'Sell today, price is good.',
    adviceWait: 'Wait till tomorrow, price may rise.',
    repeat: 'Repeat',
    setAlert: 'Set Alert',
    newSearch: 'New Search',
    alertsTitle: 'My Price Alerts',
    noAlerts: 'No active alerts yet.',
    deleteAlert: 'Delete',
    targetLabel: 'Target Price (₹/kg)',
    saveAlert: 'Save Alert',
    cancel: 'Cancel',
    alertSaved: (crop, price) => `Alert set for ${crop} at ₹${price} per kg.`,
    alertTriggered: (crop, price, mandi) =>
      `Alert! ${crop} has reached ₹${price} per kg at ${mandi}.`,
    unclearAudio: 'Could not hear clearly, please speak again.',
    switchToTap: 'Having trouble hearing you. Please tap a crop below.',
    unknownCrop: 'We do not have that crop. Please choose Tomato, Onion, Wheat, Chilli, or Potato.',
    offlineBanner: 'Cached price (Offline)',
    noSpeechSupport: 'Speech is not supported in this browser. Tap a crop below.',
    micDeniedTitle: 'Microphone permission blocked',
    micDeniedBody: 'Enable microphone in browser settings, or tap a crop below.',
    helpText: 'You can say: "Tomato price", "Set alert onion 30", "My alerts", "Repeat", or "Back".',
    back: 'Back',
    spokenResult: ({ m1, m2, bestName, adviceText }) =>
      `${m1.name} is ${m1.pricePerKg} rupees per kg, ${m2.name} is ${m2.pricePerKg}. After transport, ${bestName} is best. ${adviceText}`
  }
};

