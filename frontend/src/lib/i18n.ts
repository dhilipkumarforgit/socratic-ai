import type { Lang } from "./store";

export const LANGS: { id: Lang; label: string; native: string }[] = [
  { id: "en", label: "English", native: "English" },
  { id: "ta", label: "Tamil", native: "தமிழ்" },
  { id: "tanglish", label: "Tanglish", native: "Tamil + English" },
  { id: "hi", label: "Hindi", native: "हिन्दी" },
];

type Phrase = "correct" | "partly" | "wrong" | "hint" | "explainIntro" | "unclear" | "summary" | "next" | "start" | "practiceTry" | "great" | "simpler" | "dontKnow" | "levelUp" | "word";

const P: Record<Lang, Record<Phrase, string>> = {
  en: {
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
  },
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
};

export function t(lang: Lang, key: Phrase): string {
  return P[lang][key];
}

// Language tag for the hosted sign-in pages.
export function authLocale(lang: Lang): string {
  return lang === "ta" ? "ta" : lang === "hi" ? "hi" : "en";
}
