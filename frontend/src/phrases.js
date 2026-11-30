/**
 * Conversational spoken phrase bank with 3-4 variants per intent per language (hi, te, mr, en).
 * Picks randomly and never repeats the same variant twice in a row.
 */

const lastPickedIndex = new Map();

export const PHRASES = {
  greeting: {
    hi: [
      'नमस्ते! बताइए, आज किस फसल का भाव देखना है?',
      'राम-राम जी! कौनसी फसल का मंडी भाव जानना चाहते हैं?',
      'नमस्ते किसान भाई! बोलिए, किस फसल का ताज़ा रेट बताऊँ?',
      'जी नमस्ते! आज टमाटर, प्याज या किस फसल का भाव पूछना है?'
    ],
    te: [
      'నమస్తే అండీ! ఈరోజు ఏ పంట ధర తెలుసుకోవాలి?',
      'నమస్కారం! ఏ పంట మార్కెట్ రేటు చూడమంటారు?',
      'రైతు సోదరా నమస్తే! ఏ పంట ధర చెప్పను?',
      'నమస్తే! టమోటా, ఉల్లిపాయ లేదా ఏ పంట ధర కావాలి?'
    ],
    mr: [
      'नमस्कार! सांगा, आज कोणत्या पिकाचा भाव बघायचा आहे?',
      'राम राम! आज कोणत्या पिकाचा मंडी भाव जाणून घ्यायचा?',
      'नमस्कार शेतकरी दादा! बोला, कोणत्या पिकाचा ताजा दर सांगू?',
      'नमस्कार! टोमॅटो, कांदा की अजून कोणत्या पिकाचा भाव हवा आहे?'
    ],
    en: [
      'Namaste! Which crop price would you like to check today?',
      'Hello! Tell me which crop rate you want to know.',
      'Welcome back! Which crop should I check in the mandi for you?',
      'Hi there! Ask me the rate for tomato, onion, wheat, chilli, or potato.'
    ]
  },

  acknowledge: {
    hi: [
      'हाँ जी, अभी देख रहा हूँ।',
      'जी बिल्कुल, मंडी का भाव निकाल रहा हूँ।',
      'ठीक है, एक सेकंड में ताज़ा रेट बताता हूँ।',
      'अच्छा जी, पास की मंडी का भाव देखता हूँ।'
    ],
    te: [
      'సరే అండీ, ఇప్పుడే చూస్తున్నాను.',
      'అలాగే, దగ్గరలోని మండీ ధర చూస్తున్నాను.',
      'ఒక్క నిమిషం అండీ, తాజా రేటు చెబుతాను.',
      'తప్పకుండా, ఇప్పుడే ధర చెక్ చేస్తున్నాను.'
    ],
    mr: [
      'हो जी, आत्ताच बघतो.',
      'नक्कीच, जवळच्या मंडीचा भाव काढतोय.',
      'ठीक आहे, एका सेकंदात ताजा दर सांगतो.',
      'बरं जी, मंडीचे भाव तपासतोय.'
    ],
    en: [
      'Sure, checking that for you now.',
      'Got it, looking up the nearest mandi rates.',
      'One moment, fetching the latest prices.',
      'Right away, checking nearby markets.'
    ]
  },

  confirmAsk: {
    hi: [
      ({ crop, place }) => `${crop}, ${place} के पास। क्या यही पूछ रहे हैं?`,
      ({ crop, place }) => `मैंने ${place} के पास ${crop} सुना। सही है ना?`,
      ({ crop, place }) => `${place} के आसपास ${crop} का भाव देखना है, हाँ या नहीं?`
    ],
    te: [
      ({ crop, place }) => `${place} దగ్గర ${crop} ధర. ఇదేనా మీరు అడిగింది?`,
      ({ crop, place }) => `${place} పరిసరాల్లో ${crop} అని విన్నాను. సరియైనదేనా?`,
      ({ crop, place }) => `${crop}, ${place} దగ్గర చూడాలా? అవును లేదా కాదు చెప్పండి.`
    ],
    mr: [
      ({ crop, place }) => `${place} जवळ ${crop}. हेच विचारायचं आहे का?`,
      ({ crop, place }) => `${place} परिसरात ${crop} ऐकलं. बरोबर आहे ना?`,
      ({ crop, place }) => `${crop}, ${place} जवळचा भाव बघायचा का? हो किंवा नाही सांगा.`
    ],
    en: [
      ({ crop, place }) => `${crop} near ${place}. Is that right?`,
      ({ crop, place }) => `I heard ${crop} around ${place}. Did I get that right?`,
      ({ crop, place }) => `Checking ${crop} near ${place} — shall I go ahead?`
    ]
  },

  resultAnswer: {
    hi: [
      ({ m1, best, advice }) =>
        `${m1.name} में ${m1.pricePerKg} रुपये किलो चल रहा है, और भाड़े के बाद ${best.name} सबसे अच्छा है। ${advice}`,
      ({ m1, best, advice }) =>
        `अभी ${m1.name} का भाव ${m1.pricePerKg} रुपये किलो है, लेकिन ट्रांसपोर्ट काटकर ${best.name} में ज़्यादा मुनाफ़ा है। ${advice}`,
      ({ m1, best, advice }) =>
        `पास की ${m1.name} में ${m1.pricePerKg} रुपये किलो रेट है, और कुल मिलाकर ${best.name} बेहतर रहेगा। ${advice}`
    ],
    te: [
      ({ m1, best, advice }) =>
        `${m1.name} లో కిలో ${m1.pricePerKg} రూపాయలు ఉంది, రవాణా తర్వాత ${best.name} చాలా మంచిది. ${advice}`,
      ({ m1, best, advice }) =>
        `ప్రస్తుతం ${m1.name} లో ${m1.pricePerKg} రూపాయలు కిలో నడుస్తోంది, కానీ ఖర్చులు పోను ${best.name} లాభదాయకం. ${advice}`,
      ({ m1, best, advice }) =>
        `దగ్గరలోని ${m1.name} లో కిలో ${m1.pricePerKg} రూపాయలు పలుకుతోంది, మొత్తంగా ${best.name} ఉత్తమం. ${advice}`
    ],
    mr: [
      ({ m1, best, advice }) =>
        `${m1.name} मध्ये ${m1.pricePerKg} रुपये किलो भाव आहे, आणि वाहतुकीनंतर ${best.name} सर्वात चांगलं आहे. ${advice}`,
      ({ m1, best, advice }) =>
        `सध्या ${m1.name} चा दर ${m1.pricePerKg} रुपये किलो आहे, पण खर्च वजा जाता ${best.name} फायदेशीर ठरेल. ${advice}`,
      ({ m1, best, advice }) =>
        `जवळच्या ${m1.name} मध्ये ${m1.pricePerKg} रुपये किलो दर सुरू आहे, आणि एकूण ${best.name} उत्तम आहे. ${advice}`
    ],
    en: [
      ({ m1, best, advice }) =>
        `${m1.name} is paying ${m1.pricePerKg} rupees a kilo, and after transport ${best.name} gives you the best return. ${advice}`,
      ({ m1, best, advice }) =>
        `Right now ${m1.name} is at ${m1.pricePerKg} rupees per kilo, while ${best.name} comes out ahead after travel cost. ${advice}`,
      ({ m1, best, advice }) =>
        `You can get ${m1.pricePerKg} rupees a kilo at ${m1.name}, though ${best.name} is your best net option today. ${advice}`
    ]
  },

  nudge: {
    hi: [
      'चाहें तो नीचे से प्राइस अलर्ट भी लगा सकते हैं।',
      'अगर किसी और फसल का भाव देखना हो तो माइक दबाकर बोलिए।',
      'दोबारा सुनने के लिए "दोबारा बोलो" कहें।'
    ],
    te: [
      'కావాలంటే కింద ధర అలర్ట్ కూడా పెట్టుకోవచ్చు.',
      'మరో పంట ధర కావాలంటే మైక్ నొక్కి చెప్పండి.',
      'మళ్ళీ వినాలంటే "మళ్ళీ చెప్పు" అని అనండి.'
    ],
    mr: [
      'हवं असल्यास खाली प्राइस अलर्टही लावू शकता.',
      'दुसऱ्या पिकाचा भाव हवा असेल तर माइक दाबून बोला.',
      'पुन्हा ऐकण्यासाठी "पुन्हा सांगा" म्हणा.'
    ],
    en: [
      'You can also set a price alert below if you want to wait.',
      'Tap the mic anytime to check another crop.',
      'Say "Repeat" if you want to hear that again.'
    ]
  },

  unclear: {
    hi: [
      'माफ़ कीजिए, आवाज़ साफ़ नहीं आई। एक बार फिर से बोलिए।',
      'शोर की वजह से ठीक से सुनाई नहीं दिया, दोबारा बोलेंगे?',
      'क्षमा करें, समझ नहीं पाया। कृपया फसल का नाम फिर से बोलें।'
    ],
    te: [
      'క్షమించండి, మాట స్పష్టంగా వినిపించలేదు. మళ్ళీ చెప్పండి.',
      'శబ్దం వల్ల సరిగ్గా అర్థం కాలేదు, ఇంకోసారి చెప్తారా?',
      'దయచేసి పంట పేరు మరోసారి స్పష్టంగా చెప్పండి.'
    ],
    mr: [
      'माफ करा, आवाज स्पष्ट आला नाही. कृपया पुन्हा बोला.',
      'गोंगाटामुळे नीट ऐकू आलं नाही, परत सांगाल का?',
      'कृपया पिकाचे नाव आणखी एकदा स्पष्ट बोला.'
    ],
    en: [
      'Sorry, I could not hear you clearly. Please say that again.',
      'There was a bit of noise — could you repeat the crop name?',
      'I missed that. Tap the mic and try once more.'
    ]
  },

  noSpeech: {
    hi: [
      'लगता है आवाज़ नहीं पहुँची। माइक दबाकर थोड़ा पास से बोलिए।',
      'कोई आवाज़ सुनाई नहीं दी, एक बार फिर कोशिश करें।',
      'मैं सुन नहीं पाया, कृपया माइक टैप करके बोलें।'
    ],
    te: [
      'మాట వినిపించలేదు అండీ. మైక్ నొక్కి దగ్గరగా మాట్లాడండి.',
      'శబ్దం రాలేదు, ఇంకోసారి ప్రయత్నించండి.',
      'నేను వినలేకపోయాను, దయచేసి మైక్ నొక్కి చెప్పండి.'
    ],
    mr: [
      'आवाज ऐकू आला नाही. माइक दाबून थोडं जवळून बोला.',
      'काहीच ऐकू आलं नाही, कृपया पुन्हा प्रयत्न करा.',
      'माइकवर टॅप करून पिकाचं नाव बोला.'
    ],
    en: [
      'I did not hear anything. Tap the mic and speak a little closer.',
      'No speech came through — please try once more.',
      'All quiet here! Tap the mic when you are ready to speak.'
    ]
  },

  alertSaved: {
    hi: [
      ({ crop, price }) => `बढ़िया! ${crop} के लिए ₹${price} किलो का अलर्ट लगा दिया है।`,
      ({ crop, price }) => `जी हो गया, जैसे ही ${crop} ₹${price} पर पहुँचेगा, मैं बता दूँगा।`,
      ({ crop, price }) => `${crop} का ₹${price} वाला अलर्ट सेव हो गया है।`
    ],
    te: [
      ({ crop, price }) => `సరే! ${crop} కి ₹${price} వద్ద అలర్ట్ సెట్ చేశాను.`,
      ({ crop, price }) => `అలాగే, ${crop} ధర ₹${price} కు రాగానే మీకు చెబుతాను.`,
      ({ crop, price }) => `${crop} కోసం ₹${price} అలర్ట్ సేవ్ అయింది.`
    ],
    mr: [
      ({ crop, price }) => `छान! ${crop} साठी ₹${price} किलोचा अलर्ट लावला आहे.`,
      ({ crop, price }) => `नक्की, ${crop} ₹${price} वर पोहोचताच मी तुम्हाला कळवेन.`,
      ({ crop, price }) => `${crop} चा ₹${price} चा अलर्ट जतन झाला आहे.`
    ],
    en: [
      ({ crop, price }) => `Done! I have set an alert for ${crop} at ₹${price} per kilo.`,
      ({ crop, price }) => `Got it, I will notify you as soon as ${crop} hits ₹${price}.`,
      ({ crop, price }) => `Your ₹${price} price alert for ${crop} is saved.`
    ]
  },

  whichCrop: {
    hi: [
      'अच्छा, तो कौनसी फसल का भाव देखना है?',
      'ठीक है, किस फसल का रेट पूछना चाहते हैं?',
      'बताइए, कौनसी फसल के बारे में जानना है?'
    ],
    te: [
      'సరే, మరి ఏ పంట ధర చూడాలి?',
      'అయితే ఏ పంట రేటు చెప్పమంటారు?',
      'చెప్పండి, ఏ పంట గురించి తెలుసుకోవాలి?'
    ],
    mr: [
      'बरं, मग कोणत्या पिकाचा भाव बघायचा?',
      'ठीक आहे, कोणत्या पिकाचा दर हवा आहे?',
      'सांगा, कोणत्या पिकाबद्दल जाणून घ्यायचंय?'
    ],
    en: [
      'Okay, which crop would you like to check instead?',
      'No problem, tell me which crop you meant.',
      'Sure, which crop price should I look up?'
    ]
  },

  unknownCrop: {
    hi: [
      'अभी हमारे पास सिर्फ टमाटर, प्याज, गेहूं, मिर्ची और आलू के भाव हैं। इनमें से कोई चुनें।',
      'माफ़ कीजिए, यह फसल सूची में नहीं है। टमाटर, प्याज, गेहूं, मिर्ची या आलू पूछिए।',
      'इस फसल का डेटा अभी नहीं है। आप नीचे दिए गए विकल्पों में से चुन सकते हैं।'
    ],
    te: [
      'ప్రస్తుతం టమోటా, ఉల్లిపాయ, గోధుమ, మిరపకాయ, బంగాళదుంప ధరలే ఉన్నాయి. వాటిలో ఒకటి చెప్పండి.',
      'క్షమించండి, ఆ పంట వివరాలు లేవు. కింద ఉన్న పంటల్లో ఒకటి ఎంచుకోండి.',
      'ఆ పంట సమాచారం అందుబాటులో లేదు. టమోటా లేదా ఉల్లిపాయ గురించి అడగండి.'
    ],
    mr: [
      'सध्या फक्त टोमॅटो, कांदा, गहू, मिरची आणि बटाटा यांचेच भाव उपलब्ध आहेत.',
      'माफ करा, हे पीक यादीत नाही. कृपया खालीलपैकी एक पीक निवडा.',
      'या पिकाचा डेटा सध्या नाहीये. टोमॅटो, कांदा किंवा बटाटा विचारून पहा.'
    ],
    en: [
      'Right now I only have Tomato, Onion, Wheat, Chilli, and Potato. Please pick one of those.',
      'Sorry, that crop is not in our list yet. Try Tomato, Onion, Wheat, Chilli, or Potato.',
      'I do not have data for that crop — you can tap one of the crops below.'
    ]
  }
};

/**
 * Pick a random phrase for (intent, lang), never repeating the same index twice in a row.
 */
export function pickPhrase(intent, lang = 'hi', params = {}) {
  const bank = PHRASES[intent]?.[lang] || PHRASES[intent]?.en || [];
  if (!bank.length) return '';

  const key = `${intent}:${lang}`;
  const lastIdx = lastPickedIndex.get(key);
  let idx = Math.floor(Math.random() * bank.length);

  if (bank.length > 1 && idx === lastIdx) {
    idx = (idx + 1 + Math.floor(Math.random() * (bank.length - 1))) % bank.length;
  }
  lastPickedIndex.set(key, idx);

  const entry = bank[idx];
  return typeof entry === 'function' ? entry(params) : entry;
}
