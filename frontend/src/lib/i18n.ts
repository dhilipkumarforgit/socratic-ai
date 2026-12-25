import type { Lang } from "./store";

export const LANGS: { id: Lang; label: string; native: string; speech: string }[] = [
  { id: "en", label: "English", native: "English", speech: "en-IN" },
  { id: "ta", label: "Tamil", native: "தமிழ்", speech: "ta-IN" },
  { id: "tanglish", label: "Tanglish", native: "Tamil + English", speech: "en-IN" },
  { id: "hi", label: "Hindi", native: "हिन्दी", speech: "hi-IN" },
  { id: "ml", label: "Malayalam", native: "മലയാളം", speech: "ml-IN" },
  { id: "kn", label: "Kannada", native: "ಕನ್ನಡ", speech: "kn-IN" },
  { id: "te", label: "Telugu", native: "తెలుగు", speech: "te-IN" },
];

type Phrase = "correct" | "partly" | "wrong" | "hint" | "explainIntro" | "unclear" | "summary" | "next" | "start" | "practiceTry" | "great" | "simpler" | "dontKnow" | "levelUp" | "word";

const EN_BASE: Record<Phrase, string> = {
  correct: "Exactly! Great thinking.",
  partly: "You're on the right track.",
  wrong: "Not quite, and that's okay — let's look at it another way.",
  hint: "Here's a hint:",
  explainIntro: "Let's try that in a simpler way:",
  unclear: "I couldn't understand your response. Could you explain it differently?",
  summary: "Brilliant work! Here's your learning summary.",
  next: "Now think about this:",
  start: "Let's discover this together. First, think about this:",
  practiceTry: "Practice question:",
  great: "Well done!",
  simpler: "Let's make it even simpler:",
  dontKnow: "That's completely fine — let's take one small step.",
  levelUp: "You're doing great! The next question will be just a little harder.",
  word: "New word:",
};

const P: Record<Lang, Record<Phrase, string>> = {
  en: EN_BASE,
  ta: {
    correct: "சரியாகச் சொன்னீர்கள்! அருமையான சிந்தனை.",
    partly: "நீங்கள் சரியான பாதையில் இருக்கிறீர்கள்.",
    wrong: "முழுமையாக சரியில்லை, பரவாயில்லை — வேறு விதமாகப் பார்ப்போம்.",
    hint: "ஒரு குறிப்பு:",
    explainIntro: "இதை எளிமையாகப் புரிந்துகொள்வோம்:",
    unclear: "உங்கள் பதில் புரியவில்லை. வேறு விதமாகச் சொல்ல முடியுமா?",
    summary: "அருமை! உங்கள் கற்றல் சுருக்கம் இதோ.",
    next: "இப்போது இதைப் பற்றி யோசியுங்கள்:",
    start: "சேர்ந்து கண்டுபிடிப்போம். முதலில் இதை யோசியுங்கள்:",
    practiceTry: "பயிற்சி கேள்வி:",
    great: "நன்று!",
    simpler: "இன்னும் எளிதாக்குவோம்:",
    dontKnow: "பரவாயில்லை — ஒரு சிறிய படியாகப் போவோம்.",
    levelUp: "அருமையாகச் செய்கிறீர்கள்! அடுத்த கேள்வி கொஞ்சம் மட்டும் கடினமாக இருக்கும்.",
    word: "புதிய சொல்:",
  },
  tanglish: {
    correct: "Correct-aa sonninga! Super thinking.",
    partly: "Right track-la irukeenga.",
    wrong: "Konjam miss aagiduchu, paravalla — vera maari paapom.",
    hint: "Oru hint:",
    explainIntro: "Simple-aa purinjukalaam:",
    unclear: "Unga answer puriyala. Konjam vera maari solla mudiyuma?",
    summary: "Semma! Idho unga learning summary.",
    next: "Ippo idha yosinga:",
    start: "Serndhu kandupidippom. First, idha yosinga:",
    practiceTry: "Practice question:",
    great: "Nalla panneenga!",
    simpler: "Innum simple-aa paapom:",
    dontKnow: "Paravalla — oru chinna step-aa pogalaam.",
    levelUp: "Super-aa panreenga! Next question konjam mattum tough-aa irukkum.",
    word: "Pudhu word:",
  },
  hi: {
    correct: "बिल्कुल सही! बढ़िया सोच।",
    partly: "आप सही रास्ते पर हैं।",
    wrong: "पूरी तरह सही नहीं, कोई बात नहीं — इसे दूसरे तरीके से देखते हैं।",
    hint: "एक संकेत:",
    explainIntro: "इसे आसान तरीके से समझते हैं:",
    unclear: "मैं आपका जवाब समझ नहीं पाया। क्या आप इसे दूसरे तरीके से बता सकते हैं?",
    summary: "शानदार! यह रहा आपका सीखने का सारांश।",
    next: "अब इसके बारे में सोचिए:",
    start: "आइए साथ में खोजें। पहले इस पर सोचिए:",
    practiceTry: "अभ्यास प्रश्न:",
    great: "बहुत बढ़िया!",
    simpler: "इसे और आसान बनाते हैं:",
    dontKnow: "कोई बात नहीं — एक छोटा कदम लेते हैं।",
    levelUp: "आप बहुत अच्छा कर रहे हैं! अगला सवाल बस थोड़ा कठिन होगा।",
    word: "नया शब्द:",
  },
  ml: {
    correct: "വളരെ ശരി! നല്ല ചിന്ത.",
    partly: "നിങ്ങൾ ശരിയായ ദിശയിലാണ്.",
    wrong: "പൂർണ്ണമായി ശരിയല്ല, സാരമില്ല — വേറൊരു രീതിയിൽ നോക്കാം.",
    hint: "ഒരു സൂചന:",
    explainIntro: "നമുക്കിത് ലളിതമായി മനസ്സിലാക്കാം:",
    unclear: "ഉത്തരം മനസ്സിലായില്ല. വേറൊരു രീതിയിൽ പറയാമോ?",
    summary: "മികച്ച പ്രവർത്തനം! ഇതാ നിങ്ങളുടെ പഠന സംഗ്രഹം.",
    next: "ഇനി ഇതിനെക്കുറിച്ച് ചിന്തിക്കൂ:",
    start: "നമുക്ക് ഒരുമിച്ച് കണ്ടെത്താം. ആദ്യം ഇത് ചിന്തിക്കൂ:",
    practiceTry: "പരിശീലന ചോദ്യം:",
    great: "നന്ന്!",
    simpler: "ഇനിയും ലളിതമാക്കാം:",
    dontKnow: "സാരമില്ല — ചെറിയൊരു പടിയായി മുന്നോട്ട് പോകാം.",
    levelUp: "മികച്ച മുന്നേറ്റം! അടുത്ത ചോദ്യം അല്പം കൂടി വെല്ലുവിളിയാകും.",
    word: "പുതിയ വാക്ക്:",
  },
  kn: {
    correct: "ತುಂಬಾ ಸರಿ! ಉತ್ತಮ ಆಲೋಚನೆ.",
    partly: "ನೀವು ಸರಿಯಾದ ದಾರಿಯಲ್ಲಿದ್ದೀರಿ.",
    wrong: "ಪೂರ್ಣವಾಗಿ ಸರಿಯಿಲ್ಲ, ಪರವಾಗಿಲ್ಲ — ಬೇರೆ ರೀತಿಯಲ್ಲಿ ನೋಡೋಣ.",
    hint: "ಒಂದು ಸುಳಿವು:",
    explainIntro: "ಇದನ್ನು ಸರಳವಾಗಿ ಅರ್ಥಮಾಡಿಕೊಳ್ಳೋಣ:",
    unclear: "ನಿಮ್ಮ ಉತ್ತರ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಬೇರೆ ರೀತಿಯಲ್ಲಿ ಹೇಳಬಲ್ಲಿರಾ?",
    summary: "ಅದ್ಭುತ! ನಿಮ್ಮ ಕಲಿಕೆಯ ಸಾರಾಂಶ ಇಲ್ಲಿದೆ.",
    next: "ಈಗ ಇದರ ಬಗ್ಗೆ ಯೋಚಿಸಿ:",
    start: "ಒಟ್ಟಿಗೆ ಕಂಡುಹಿಡಿಯೋಣ. ಮೊದಲು ಇದರ ಬಗ್ಗೆ ಯೋಚಿಸಿ:",
    practiceTry: "ಅಭ್ಯಾಸ ಪ್ರಶ್ನೆ:",
    great: "ಶಹಬ್ಬಾಸ್!",
    simpler: "ಇನ್ನಷ್ಟು ಸರಳಗೊಳಿಸೋಣ:",
    dontKnow: "ಪರವಾಗಿಲ್ಲ — ಒಂದು ಚಿಕ್ಕ ಹೆಜ್ಜೆ ಇಡೋಣ.",
    levelUp: "ಅದ್ಭುತವಾಗಿ ಮಾಡುತ್ತಿದ್ದೀರಿ! ಮುಂದಿನ ಪ್ರಶ್ನೆ ಸ್ವಲ್ಪ ಕಷ್ಟವಾಗಲಿದೆ.",
    word: "ಹೊಸ ಪದ:",
  },
  te: {
    correct: "చాలా సరైనది! మంచి ఆలోచన.",
    partly: "మీరు సరైన దిశలో ఉన్నారు.",
    wrong: "పూర్తిగా సరైనది కాదు, పర్వాలేదు — మరో విధంగా చూద్దాం.",
    hint: "ఒక సూచన:",
    explainIntro: "దీన్ని సులభంగా అర్థం చేసుకుందాం:",
    unclear: "మీ సమాధానం అర్థం కాలేదు. మరో విధంగా చెప్పగలరా?",
    summary: "అద్భుతం! ఇదిగో మీ నేర్చుకునే సారాంశం.",
    next: "ఇప్పుడు దీని గురించి ఆలోచించండి:",
    start: "కలిసి కనుగొందాం. ముందు దీని గురించి ఆలోచించండి:",
    practiceTry: "సాధన ప్రశ్న:",
    great: "బాగా చేశారు!",
    simpler: "ఇంకా సులభంగా చూద్దాం:",
    dontKnow: "పర్వాలేదు — ఒక చిన్న అడుగు వేద్దాం.",
    levelUp: "బాగా చేస్తున్నారు! తదుపరి ప్రశ్న కొంచెం కఠినంగా ఉంటుంది.",
    word: "కొత్త పదం:",
  },
};

export function t(lang: Lang, key: Phrase): string {
  return (P[lang] ?? EN_BASE)[key];
}

export function speechLocale(lang: Lang): string {
  return LANGS.find((l) => l.id === lang)?.speech ?? "en-IN";
}

export function authLocale(lang: Lang): string {
  return lang === "ta" ? "ta" : lang === "hi" ? "hi" : lang === "ml" ? "ml" : lang === "kn" ? "kn" : lang === "te" ? "te" : "en";
}
