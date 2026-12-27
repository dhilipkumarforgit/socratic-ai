from __future__ import annotations

import json
import re
from dataclasses import dataclass
from typing import Any

import httpx

from app.config import Settings
from app.document_utils import extract_document_text, is_native_pdf
from app.schemas import ChatMessageIn, Evaluation, Lang, Level, MediaAttachment, Mode, TutorAction


@dataclass
class AIOutput:
    reply: str
    evaluation: Evaluation
    concept_tag: str
    weak_concept: str | None
    suggestions: list[str]
    provider: str
    model: str
    diagram: dict[str, Any] | None = None


SUBJECT_PATTERNS: list[tuple[str, tuple[str, ...]]] = [
    ("Programming", ("c ", "c++", "python", "java", "javascript", "variable", "loop", "array", "function", "pointer", "code", "algorithm", "sql", "database", "html", "css", "oop", "recursion", "program")),
    ("Physics", ("newton", "force", "inertia", "motion", "gravity", "ohm", "voltage", "current", "resistance", "energy", "momentum", "velocity", "acceleration", "wave", "light", "circuit", "physics")),
    ("Biology", ("photosynthesis", "cell", "dna", "mitosis", "plant", "chlorophyll", "respiration", "heart", "blood", "ecosystem", "evolution", "biology")),
    ("Chemistry", ("atom", "molecule", "acid", "base", "reaction", "periodic", "electron", "bond", "mole", "ph", "oxidation", "chemistry")),
    ("Mathematics", ("pythagoras", "triangle", "fraction", "algebra", "equation", "derivative", "integral", "matrix", "probability", "percentage", "geometry", "trigonometry", "prime", "ratio", "math")),
    ("Computer Science & AI", ("artificial intelligence", "machine learning", "neural", "data structure", "operating system", "network", "cloud", "api", "encryption", "binary", "compiler", " ai")),
    ("English", ("noun", "verb", "adjective", "tense", "grammar", "metaphor", "essay", "sentence", "pronoun", "adverb", "active voice", "passive voice")),
    ("Social Science", ("democracy", "constitution", "history", "revolution", "economy", "inflation", "gdp", "geography", "climate", "monsoon", "citizen")),
]


def detect_subject(question: str) -> str:
    padded = f" {question.lower()} "
    for subject, keywords in SUBJECT_PATTERNS:
        if any(k in padded for k in keywords):
            return subject
    return "General Studies"


def extract_topic(question: str) -> str:
    q = re.sub(r"\s+", " ", question).strip().rstrip("?.!")
    q = re.sub(
        r"^(what is|what are|explain|tell me about|how does|how do|define|teach me|why does|why is|can you explain)\s+",
        "",
        q,
        flags=re.IGNORECASE,
    ).strip()
    if not q:
        return "Core Concept"
    return q[:1].upper() + q[1:80]


def _extract_json(text: str) -> dict[str, Any] | None:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.DOTALL).strip()
    try:
        data = json.loads(cleaned)
        return data if isinstance(data, dict) else None
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if not match:
            return None
        try:
            data = json.loads(match.group(0))
            return data if isinstance(data, dict) else None
        except json.JSONDecodeError:
            return None


def _normalize_eval(value: Any) -> Evaluation:
    v = str(value or "neutral").lower().strip()
    if v in ("correct", "partial", "incorrect", "unclear", "neutral"):
        return v  # type: ignore[return-value]
    return "neutral"


def _normalize_diagram(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    title = str(raw.get("title") or "").strip()[:100]
    style = str(raw.get("style") or "flow").lower().strip()
    if style not in ("flow", "cycle", "cards"):
        style = "flow"
    nodes_raw = raw.get("nodes")
    if not isinstance(nodes_raw, list):
        return None
    nodes: list[dict[str, str]] = []
    for item in nodes_raw[:6]:
        if isinstance(item, dict):
            label = str(item.get("label") or "").strip()[:80]
            detail = str(item.get("detail") or "").strip()[:140]
            if label:
                nodes.append({"label": label, "detail": detail})
    if len(nodes) < 2:
        return None
    return {"title": title or "Concept Map", "style": style, "nodes": nodes}


def _build_fallback_diagram(
    curr: dict[str, Any] | None,
    topic: str,
    subject: str,
) -> dict[str, Any]:
    if curr:
        title = str(curr.get("topic") or topic)[:100]
        lower_t = title.lower()
        style = "cycle" if ("photosynthesis" in lower_t or "cycle" in lower_t) else "flow"
        nodes = [
            {
                "label": str(s.get("tag") or f"Step {i}")[:80],
                "detail": str(s.get("explain") or "").replace("**", "")[:130],
            }
            for i, s in enumerate(curr.get("steps", [])[:4], start=1)
        ]
        if len(nodes) >= 2:
            return {"title": title, "style": style, "nodes": nodes}
    clean = (topic or "Key Concept")[:70]
    return {
        "title": f"{clean} — Visual Guide",
        "style": "flow",
        "nodes": [
            {"label": "Core Idea", "detail": f"Understand what {clean} means in plain words."},
            {"label": "How It Works", "detail": f"Connect the cause and effect in {subject}."},
            {"label": "Real-Life Example", "detail": "Link it to something you see every day."},
        ],
    }


async def call_gemini(
    settings: Settings,
    system_prompt: str,
    history: list[ChatMessageIn],
    user_text: str,
    media: MediaAttachment | None = None,
) -> AIOutput:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    contents = [
        {
            "role": "user" if msg.role == "student" else "model",
            "parts": [{"text": msg.text}],
        }
        for msg in history[-12:]
    ]
    user_parts: list[dict[str, Any]] = [{"text": user_text or ("Please analyze this uploaded " + media.kind + " and guide me step by step." if media else "")}]
    if media is not None:
        user_parts.append(
            {
                "inlineData": {
                    "mimeType": media.mime_type,
                    "data": media.data_base64,
                }
            }
        )
    contents.append({"role": "user", "parts": user_parts})
    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.55,
            "maxOutputTokens": 1050,
            "responseMimeType": "application/json",
        },
    }
    async with httpx.AsyncClient(timeout=40.0) as client:
        res = await client.post(url, params={"key": settings.gemini_api_key}, json=payload)
        res.raise_for_status()
        body = res.json()
    raw = "".join(
        part.get("text", "")
        for part in body.get("candidates", [{}])[0].get("content", {}).get("parts", [])
    ).strip()
    if not raw:
        raise ValueError("Empty Gemini response")
    parsed = _extract_json(raw)
    if parsed and isinstance(parsed.get("reply"), str) and parsed["reply"].strip():
        return AIOutput(
            reply=parsed["reply"].strip(),
            evaluation=_normalize_eval(parsed.get("evaluation")),
            concept_tag=str(parsed.get("concept_tag") or "").strip()[:60],
            weak_concept=(str(parsed["weak_concept"]).strip()[:60] if parsed.get("weak_concept") else None),
            suggestions=[str(s).strip()[:80] for s in (parsed.get("suggestions") or [])[:3] if str(s).strip()],
            provider="gemini",
            model=settings.gemini_model,
            diagram=_normalize_diagram(parsed.get("diagram")),
        )
    return AIOutput(
        reply=raw,
        evaluation="neutral",
        concept_tag="",
        weak_concept=None,
        suggestions=[],
        provider="gemini",
        model=settings.gemini_model,
    )


async def call_openai(
    settings: Settings,
    system_prompt: str,
    history: list[ChatMessageIn],
    user_text: str,
) -> AIOutput:
    messages = [{"role": "system", "content": system_prompt}]
    for msg in history[-12:]:
        messages.append({"role": "user" if msg.role == "student" else "assistant", "content": msg.text})
    messages.append({"role": "user", "content": user_text})
    async with httpx.AsyncClient(timeout=30.0) as client:
        res = await client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {settings.openai_api_key}", "Content-Type": "application/json"},
            json={
                "model": settings.openai_model,
                "messages": messages,
                "temperature": 0.55,
                "max_tokens": 950,
                "response_format": {"type": "json_object"},
            },
        )
        res.raise_for_status()
        body = res.json()
    raw = (body.get("choices", [{}])[0].get("message", {}).get("content") or "").strip()
    if not raw:
        raise ValueError("Empty OpenAI response")
    parsed = _extract_json(raw)
    if parsed and isinstance(parsed.get("reply"), str) and parsed["reply"].strip():
        return AIOutput(
            reply=parsed["reply"].strip(),
            evaluation=_normalize_eval(parsed.get("evaluation")),
            concept_tag=str(parsed.get("concept_tag") or "").strip()[:60],
            weak_concept=(str(parsed["weak_concept"]).strip()[:60] if parsed.get("weak_concept") else None),
            suggestions=[str(s).strip()[:80] for s in (parsed.get("suggestions") or [])[:3] if str(s).strip()],
            provider="openai",
            model=settings.openai_model,
            diagram=_normalize_diagram(parsed.get("diagram")),
        )
    return AIOutput(
        reply=raw,
        evaluation="neutral",
        concept_tag="",
        weak_concept=None,
        suggestions=[],
        provider="openai",
        model=settings.openai_model,
    )


async def call_groq(
    settings: Settings,
    system_prompt: str,
    history: list[ChatMessageIn],
    user_text: str,
) -> AIOutput:
    messages = [{"role": "system", "content": system_prompt}]
    for msg in history[-12:]:
        messages.append({"role": "user" if msg.role == "student" else "assistant", "content": msg.text})
    messages.append({"role": "user", "content": user_text})
    async with httpx.AsyncClient(timeout=30.0) as client:
        res = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {settings.groq_api_key}", "Content-Type": "application/json"},
            json={
                "model": settings.groq_model,
                "messages": messages,
                "temperature": 0.55,
                "max_tokens": 950,
                "response_format": {"type": "json_object"},
            },
        )
        res.raise_for_status()
        body = res.json()
    raw = (body.get("choices", [{}])[0].get("message", {}).get("content") or "").strip()
    if not raw:
        raise ValueError("Empty Groq response")
    parsed = _extract_json(raw)
    if parsed and isinstance(parsed.get("reply"), str) and parsed["reply"].strip():
        return AIOutput(
            reply=parsed["reply"].strip(),
            evaluation=_normalize_eval(parsed.get("evaluation")),
            concept_tag=str(parsed.get("concept_tag") or "").strip()[:60],
            weak_concept=(str(parsed["weak_concept"]).strip()[:60] if parsed.get("weak_concept") else None),
            suggestions=[str(s).strip()[:80] for s in (parsed.get("suggestions") or [])[:3] if str(s).strip()],
            provider="groq",
            model=settings.groq_model,
            diagram=_normalize_diagram(parsed.get("diagram")),
        )
    return AIOutput(
        reply=raw,
        evaluation="neutral",
        concept_tag="",
        weak_concept=None,
        suggestions=[],
        provider="groq",
        model=settings.groq_model,
    )


# Curated local pedagogical scenarios so demo/offline testing feels genuinely Socratic!
LOCAL_CURRICULUM: list[dict[str, Any]] = [
    {
        "keys": ("newton", "inertia", "first law", "moving bus"),
        "subject": "Physics",
        "topic": "Newton's First Law (Inertia)",
        "concept": "An object keeps its state of rest or steady motion unless an outside force acts on it.",
        "steps": [
            {
                "tag": "Everyday Intuition",
                "q": "Have you ever noticed what happens to your body when a moving bus suddenly hits the brakes?",
                "q_ta": "ஓடும் பஸ் திடீரென பிரேக் போட்டால் உங்கள் உடலுக்கு என்ன நடக்கும் என்று கவனித்திருக்கிறீர்களா?",
                "q_tanglish": "Odugira bus sudden-aa brake pota, unga body forward-la poguma? Enna feel panreenga?",
                "q_hi": "क्या आपने कभी देखा है कि चलती बस अचानक ब्रेक लगाए तो आपका शरीर किस तरफ झुकता है?",
                "keywords": ("forward", "front", "lean", "push", "move", "fall", "yes", "ahead", "mun", "muna", "आगे"),
                "hint1": "Think about standing inside a bus or car when the driver stops suddenly.",
                "hint2": "Your feet stop with the bus floor, while your upper body still tries to keep moving forward.",
                "explain": "When a bus stops suddenly, your body continues moving forward because objects in motion resist changing their motion — this property is called inertia.",
                "suggestions": ["It moves forward", "I lean ahead", "It stays still"],
            },
            {
                "tag": "Inertia & Force",
                "q": "Why do you think your upper body kept moving forward even though the bus stopped?",
                "q_ta": "பஸ் நின்ற பிறகும் உங்கள் உடல் முன்னோக்கி நகரக் காரணம் என்ன என்று நினைக்கிறீர்கள்?",
                "q_tanglish": "Bus stop aanathukku apramum unga body forward-la poga enna reason nu nenaikireenga?",
                "q_hi": "बस रुकने के बाद भी आपका शरीर आगे क्यों बढ़ता रहा?",
                "keywords": ("inertia", "momentum", "motion", "resist", "continue", "keep", "force", "stop", "speed", "जड़त्व"),
                "hint1": "Nothing grabbed your shoulders to slow them down immediately — your body was already moving.",
                "hint2": "Objects naturally resist a change in motion unless a force pushes or pulls them. What is that tendency called?",
                "explain": "That natural resistance to any change in motion or rest is called **inertia**. Your body needed an external force (like a seatbelt) to stop.",
                "suggestions": ["Because of inertia", "Because it was already moving", "No force stopped it"],
            },
            {
                "tag": "External Force",
                "q": "Great! So if a book is lying flat on a desk, what is needed to make it start moving?",
                "q_ta": "மேசையின் மீது இருக்கும் புத்தகம் நகரத் தொடங்க என்ன தேவை?",
                "q_tanglish": "Table-la irukira book move aaga enna thevai?",
                "q_hi": "मेज़ पर रखी एक किताब को हिलाने के लिए क्या ज़रूरी है?",
                "keywords": ("force", "push", "pull", "outside", "external", "hand", "bal", "விசை", "बल"),
                "hint1": "Can a book just slide across the desk by itself?",
                "hint2": "You need to apply a push or pull — in physics, we call that an unbalanced external force.",
                "explain": "A book stays at rest until an unbalanced external force (a push or pull) acts on it. Together with the bus example, that is **Newton's First Law of Motion**!",
                "suggestions": ["A push or pull (force)", "An external force", "Gravity only"],
            },
        ],
        "check_q": "Quick check: Why does wearing a seatbelt matter during a sudden crash, using Newton's First Law?",
        "practice": "Explain one everyday example of inertia from cricket, cycling, or shaking dust off a carpet.",
    },
    {
        "keys": ("variable", "variables in c", "int x", "c programming"),
        "subject": "Programming",
        "topic": "Variables in C",
        "concept": "A variable is a named memory container that holds a value of a specific data type which can change during a program.",
        "steps": [
            {
                "tag": "Real-Life Analogy",
                "q": "Imagine you have labelled storage boxes in your room — one says 'Books', one says 'Pens'. Why do labels help?",
                "q_ta": "உங்கள் அறையில் 'புத்தகங்கள்', 'பேனாக்கள்' என்று லேபிள் ஒட்டிய பெட்டிகள் இருந்தால், அவை எதற்கு உதவும்?",
                "q_tanglish": "Unga room-la 'Books', 'Pens' nu label potta boxes irundha, antha label edhuku help pannum?",
                "q_hi": "मान लीजिए आपके कमरे में 'Books' और 'Pens' लेबल वाले डिब्बे हैं। लेबल लगाने से क्या मदद मिलती है?",
                "keywords": ("find", "easy", "identify", "know", "store", "remember", "inside", "quick", "label", "name"),
                "hint1": "Think about searching for something quickly without opening every box.",
                "hint2": "A label gives each box a unique name so you immediately know where to find or update its contents.",
                "explain": "Just like a labelled box holds items and lets you find them by name, a **variable** in C is a named box in computer memory that stores a value.",
                "suggestions": ["Easy to find what's inside", "To identify the box", "To organize values"],
            },
            {
                "tag": "Data Types",
                "q": "In C, if you want to store a student's age (like 18) instead of a decimal mark (like 92.5), why should the box know what type of data it holds?",
                "q_ta": "C-யில் வயது (18) அல்லது மதிப்பெண் (92.5) சேமிக்கும் போது, அதன் வகையை (type) ஏன் சொல்ல வேண்டும்?",
                "q_tanglish": "C-la age (18) store panrathukum 92.5 store panrathukum data type (int/float) yen sollanum?",
                "q_hi": "C में उम्र (18) और प्रतिशत (92.5) रखने के लिए डेटा टाइप बताना क्यों ज़रूरी है?",
                "keywords": ("memory", "size", "space", "int", "float", "decimal", "whole", "type", "computer", "wrong"),
                "hint1": "Whole numbers and decimal numbers are stored differently inside computer memory.",
                "hint2": "C reserves the exact amount of memory (`int` for whole numbers, `float` for decimals) and prevents wrong operations.",
                "explain": "Specifying the data type (`int`, `float`, `char`) tells C how much memory to reserve and how to interpret the bits inside.",
                "suggestions": ["Memory size & format", "Whole vs decimal numbers", "To avoid errors"],
            },
            {
                "tag": "Updating Values",
                "q": "If you write `int score = 10;` and later `score = 25;`, what value is inside `score` now?",
                "q_ta": "`int score = 10;` என்று எழுதி, பிறகு `score = 25;` மாற்றினால், இப்போது `score`-இல் என்ன மதிப்பு இருக்கும்?",
                "q_tanglish": "`int score = 10;` nu ezhuthitu apram `score = 25;` maathina, ippo `score`-la enna value irukkum?",
                "q_hi": "अगर आप `int score = 10;` लिखें और बाद में `score = 25;` कर दें, तो अब `score` में क्या होगा?",
                "keywords": ("25", "new", "replace", "update", "overwrite", "latest"),
                "hint1": "A variable can only hold one value at a time — the new value replaces the old one.",
                "hint2": "It's called a 'variable' because its stored value can vary (change).",
                "explain": "The value becomes **25**. Assigning a new value replaces the old value stored in that memory slot — that's why it's called a variable!",
                "suggestions": ["25", "The old 10 is replaced", "Both 10 and 25"],
            },
        ],
        "check_q": "Quick check: What happens if you try to store `3.14` inside an `int` variable in C?",
        "practice": "Write 3 lines of C code declaring your age (`int`), GPA (`float`), and first initial (`char`).",
    },
    {
        "keys": ("photosynthesis", "chlorophyll", "plant food"),
        "subject": "Biology",
        "topic": "Photosynthesis",
        "concept": "Plants convert sunlight, water, and carbon dioxide into glucose (food) and oxygen using chlorophyll in their leaves.",
        "steps": [
            {
                "tag": "Energy Source",
                "q": "We cook food in a kitchen using gas or electricity. What 'energy source' do plants use to make their own food?",
                "q_ta": "நாம் சமைக்க அடுப்பு பயன்படுத்துகிறோம். தாவரங்கள் உணவு தயாரிக்க எந்த ஆற்றலைப் பயன்படுத்துகின்றன?",
                "q_tanglish": "Namma food cook panna stove use panrom. Plants food panna enna energy source use pannuthu?",
                "q_hi": "हम खाना बनाने के लिए गैस का उपयोग करते हैं। पौधे अपना खाना बनाने के लिए कौन-सी ऊर्जा लेते हैं?",
                "keywords": ("sun", "sunlight", "light", "solar", "சூரிய", "सूरज", "रोशनी"),
                "hint1": "Look outside during the day — what shines on leaves that makes them grow best outdoors?",
                "hint2": "That's right — the word 'photo' actually means 'light'!",
                "explain": "Plants capture **sunlight** using green pigment called chlorophyll inside their leaves.",
                "suggestions": ["Sunlight", "Solar energy", "Light"],
            },
            {
                "tag": "Raw Materials",
                "q": "Besides sunlight, what two simple ingredients do plants take in from the soil and the air?",
                "q_ta": "சூரிய ஒளியைத் தவிர, மண்ணிலிருந்தும் காற்றிலிருந்தும் தாவரங்கள் எடுக்கும் இரண்டு பொருட்கள் எவை?",
                "q_tanglish": "Sunlight illama, soil-la irunthum air-la irunthum plants edhuku edutha 2 ingredients enna?",
                "q_hi": "सूरज की रोशनी के अलावा, पौधे मिट्टी और हवा से कौन-सी दो चीज़ें लेते हैं?",
                "keywords": ("water", "co2", "carbon", "air", "dioxide", "h2o", "தண்ணீர்", "पानी"),
                "hint1": "Think about what you pour into a potted plant and what gas humans breathe out.",
                "hint2": "Roots absorb **water**, and tiny leaf pores (stomata) take in **carbon dioxide (CO2)**.",
                "explain": "Plants combine sunlight + water (from roots) + carbon dioxide (from air) inside leaf cells.",
                "suggestions": ["Water and carbon dioxide", "Water and air", "H2O and CO2"],
            },
            {
                "tag": "Output Products",
                "q": "Awesome! When the plant finishes cooking, it makes sugar (glucose) for itself — what helpful gas does it release for us?",
                "q_ta": "தாவரம் உணவு தயாரித்த பிறகு, நமக்கு உதவும் எந்த வாயுவை வெளியேற்றுகிறது?",
                "q_tanglish": "Plant glucose prepare pannathukku apram, nammakku thevayana entha gas release pannuthu?",
                "q_hi": "खाना बनाने के बाद पौधे हमारे लिए कौन-सी ज़रूरी गैस छोड़ते हैं?",
                "keywords": ("oxygen", "o2", "ஆக்ஸிஜன்", "ऑक्सीजन"),
                "hint1": "It is the exact gas humans and animals need to breathe in.",
                "hint2": "We breathe in this gas every second — it starts with O.",
                "explain": "Plants release **oxygen (O2)** into the air while keeping **glucose** for energy and growth!",
                "suggestions": ["Oxygen", "O2", "Fresh air"],
            },
        ],
        "check_q": "Quick check: Why does a plant kept in a completely dark cupboard eventually turn pale and stop growing?",
        "practice": "Draw a quick arrow diagram: Sunlight + Water + CO2 -> Glucose + Oxygen.",
    },
    {
        "keys": ("pythagoras", "hypotenuse", "right triangle"),
        "subject": "Mathematics",
        "topic": "Pythagoras Theorem",
        "concept": "In any right-angled triangle, the square of the hypotenuse equals the sum of the squares of the other two sides: a^2 + b^2 = c^2.",
        "steps": [
            {
                "tag": "Triangle Sides",
                "q": "Imagine a ladder leaning against a wall. Which side of the triangle is always the longest — the wall, the ground, or the ladder?",
                "q_ta": "சுவரில் சாய்ந்திருக்கும் ஏணியை நினைத்துப் பாருங்கள். இதில் எது மிக நீளமான பக்கம்?",
                "q_tanglish": "Wall-la saanjirukira ladder yosinga. Wall, ground, ladder — edhu always longest side?",
                "q_hi": "दीवार से टिकी सीढ़ी की कल्पना करें। दीवार, ज़मीन और सीढ़ी में सबसे लंबी भुजा कौन-सी है?",
                "keywords": ("ladder", "slant", "hypotenuse", "diagonal", "longest", "सीढ़ी", "ஏணி"),
                "hint1": "It's the slanted side directly opposite the square 90-degree corner.",
                "hint2": "Walking straight across a park corner is shorter than walking along two edges — the slanted ladder is longest!",
                "explain": "The slanted side opposite the 90° angle is always the longest side and is called the **hypotenuse (c)**.",
                "suggestions": ["The ladder", "The slanted side", "The hypotenuse"],
            },
            {
                "tag": "Squares Pattern",
                "q": "For a right triangle with sides 3 and 4, compute `3×3` and `4×4`, then add them. What number do you get?",
                "q_ta": "பக்கங்கள் 3 மற்றும் 4 உள்ள செங்கோண முக்கோணத்தில், `3×3` மற்றும் `4×4` கூட்டுத்தொகை என்ன?",
                "q_tanglish": "Sides 3 and 4 irundha, `3×3` + `4×4` add panna enna number varuthu?",
                "q_hi": "3 और 4 भुजाओं वाले समकोण त्रिभुज में `3×3 + 4×4` कितना होता है?",
                "keywords": ("25", "9", "16", "twenty five"),
                "hint1": "First find 3 × 3 = 9, then 4 × 4 = 16.",
                "hint2": "Now add 9 + 16 together.",
                "explain": "9 + 16 = **25**! And notice that 25 is **5 × 5** — so the hypotenuse is **5**.",
                "suggestions": ["25", "9 + 16 = 25", "5 squared"],
            },
            {
                "tag": "General Formula",
                "q": "Using `a` and `b` for the shorter sides and `c` for the hypotenuse, how would you write that pattern as a formula?",
                "q_ta": "சிறிய பக்கங்கள் `a`, `b` மற்றும் கர்ணம் `c` எனில், சூத்திரத்தை எப்படி எழுதுவீர்கள்?",
                "q_tanglish": "Short sides `a`, `b` and longest `c` na, antha rule formula-va epdi ezhuthuva?",
                "q_hi": "अगर छोटी भुजाएँ `a`, `b` और कर्ण `c` हैं, तो सूत्र क्या बनेगा?",
                "keywords": ("a^2", "b^2", "c^2", "a2", "b2", "c2", "square", "a²", "b²", "c²"),
                "hint1": "We squared each side and added the two smaller squares.",
                "hint2": "Start with `a² + b² = ...`",
                "explain": "Exactly: **a² + b² = c²**! It works for every right-angled triangle.",
                "suggestions": ["a² + b² = c²", "a^2 + b^2 = c^2", "c = sqrt(a² + b²)"],
            },
        ],
        "check_q": "Quick check: Does `a² + b² = c²` work on a triangle that does NOT have a 90° angle?",
        "practice": "Find the hypotenuse if the two shorter sides are 6 cm and 8 cm.",
    },
    {
        "keys": ("artificial intelligence", "machine learning", "what is ai", " ai "),
        "subject": "Computer Science & AI",
        "topic": "Artificial Intelligence",
        "concept": "AI enables machines to learn patterns from data and make decisions or predictions instead of following only fixed hard-coded rules.",
        "steps": [
            {
                "tag": "Human vs Machine",
                "q": "How does a small child learn to tell a cat apart from a dog — by reading a rulebook, or by seeing many examples?",
                "q_ta": "ஒரு குழந்தை பூனையையும் நாயையும் எப்படி பிரித்து அறிகிறது — விதிகளைப் படித்தா அல்லது பல உதாரணங்களைப் பார்த்தா?",
                "q_tanglish": "Oru chinna kuzhandhai cat vs dog epdi kandupidikkum — rulebook padicha illa neraya examples paatha?",
                "q_hi": "एक छोटा बच्चा बिल्ली और कुत्ते में फर्क कैसे सीखता है — नियम पढ़कर या कई उदाहरण देखकर?",
                "keywords": ("example", "see", "pattern", "practice", "watch", "learn", "both", "experience", "look"),
                "hint1": "Kids don't read definitions before pointing at a dog on the street!",
                "hint2": "They look at many examples and notice patterns in ears, tails, and sounds.",
                "explain": "Just like kids learn from examples, **AI** learns patterns from large amounts of data rather than only fixed if/else rules.",
                "suggestions": ["By seeing many examples", "Noticing patterns", "Through experience"],
            },
            {
                "tag": "Everyday AI",
                "q": "Can you think of one app on your phone that seems to 'learn' what you like or recommend things to you?",
                "q_ta": "உங்கள் போனில் உங்கள் விருப்பத்தைக் கற்று பரிந்துரைக்கும் ஒரு ஆப் சொல்ல முடியுமா?",
                "q_tanglish": "Unga phone-la unga taste-a learn panni recommendations thara oru app sollu?",
                "q_hi": "आपके फ़ोन में ऐसा कौन-सा ऐप है जो आपकी पसंद सीखकर सुझाव देता है?",
                "keywords": ("youtube", "spotify", "instagram", "netflix", "map", "google", "amazon", "music", "feed", "recommend", "voice"),
                "hint1": "Think about video apps, music playlists, or map traffic predictions.",
                "hint2": "Apps like YouTube, Spotify, and Google Maps analyse your past activity to predict what helps you next.",
                "explain": "Those recommendation engines, voice assistants, and smart cameras are everyday examples of AI learning from data.",
                "suggestions": ["YouTube recommendations", "Google Maps", "Instagram / Spotify"],
            },
            {
                "tag": "Rule vs AI",
                "q": "So what is the biggest difference between a normal calculator and an AI system?",
                "q_ta": "சாதாரண கால்குலேட்டருக்கும் AI சிஸ்டத்திற்கும் உள்ள முக்கிய வேறுபாடு என்ன?",
                "q_tanglish": "Normal calculator-kum AI system-kum irukkira main difference enna?",
                "q_hi": "एक सामान्य कैलकुलेटर और AI सिस्टम में सबसे बड़ा अंतर क्या है?",
                "keywords": ("learn", "adapt", "data", "pattern", "improve", "fixed", "rule", "predict", "think"),
                "hint1": "Does a calculator get better at math after you use it 1,000 times?",
                "hint2": "Calculators follow fixed instructions; AI improves predictions as it learns from more data.",
                "explain": "Normal programs follow fixed rules, whereas **AI adapts and learns patterns from data** to handle new situations.",
                "suggestions": ["AI learns from data", "Calculators use fixed rules", "AI adapts & predicts"],
            },
        ],
        "check_q": "Quick check: If an AI spam filter only ever saw English emails during training, what problem might happen with Tamil spam emails?",
        "practice": "List 2 college/school problems where AI helps and 1 case where a simple formula is better.",
    },
]


def _find_curriculum(question: str, topic: str) -> dict[str, Any] | None:
    haystack = f" {question.lower()} {topic.lower()} "
    for item in LOCAL_CURRICULUM:
        if any(k in haystack for k in item["keys"]):
            return item
    return None


def _pick_question(step: dict[str, Any], lang: Lang) -> str:
    if lang == "ta":
        return step.get("q_ta") or step["q"]
    if lang == "tanglish":
        return step.get("q_tanglish") or step["q"]
    if lang == "hi":
        return step.get("q_hi") or step["q"]
    return step["q"]


def _phrases(lang: Lang) -> dict[str, str]:
    table = {
        "en": {
            "correct": "Spot on! Great reasoning.",
            "partial": "You're close — good thinking!",
            "incorrect": "Good try! Let's look at it from a simpler angle.",
            "hint1": "Hint 1/3 (small nudge):",
            "hint2": "Hint 2/3 (clearer clue):",
            "hint3": "Hint 3/3 (simple explanation):",
            "explain": "Let's break this down simply:",
            "dontknow": "No worries at all — let's take one tiny step together.",
            "next": "Next step:",
            "start": "Let's discover this step by step instead of jumping to the answer.",
            "check": "Let's check your understanding:",
        },
        "ta": {
            "correct": "மிகச்சரி! அருமையான சிந்தனை.",
            "partial": "சரியான பாதையில் இருக்கிறீர்கள்!",
            "incorrect": "நல்ல முயற்சி! இதை இன்னும் எளிமையாகப் பார்ப்போம்.",
            "hint1": "குறிப்பு 1/3:",
            "hint2": "குறிப்பு 2/3 (தெளிவான வழி):",
            "hint3": "குறிப்பு 3/3 (எளிய விளக்கம்):",
            "explain": "இதை எளிமையாகப் புரிந்துகொள்வோம்:",
            "dontknow": "பரவாயில்லை — ஒரு சிறிய படியாகச் சேர்ந்து பார்ப்போம்.",
            "next": "அடுத்த கேள்வி:",
            "start": "நேரடியாக பதில் சொல்லாமல், ஒன்றாகக் கண்டுபிடிப்போம்.",
            "check": "புரிதலைச் சரிபார்ப்போம்:",
        },
        "tanglish": {
            "correct": "Semma! Correct-aa think panneenga.",
            "partial": "Super close — right track-la irukeenga!",
            "incorrect": "Nalla try! Paravalla, vera angle-la simple-aa paapom.",
            "hint1": "Hint 1/3 (chinna clue):",
            "hint2": "Hint 2/3 (clear clue):",
            "hint3": "Hint 3/3 (simple explanation):",
            "explain": "Simple-aa purinjukalaam:",
            "dontknow": "Paravalla buddy — oru chinna step-aa pogalaam.",
            "next": "Next question:",
            "start": "Direct answer sollama, step-by-step kandupidippom.",
            "check": "Purinjuthaa-nu check pannuvom:",
        },
        "hi": {
            "correct": "बिल्कुल सही! बढ़िया सोच।",
            "partial": "आप बहुत करीब हैं — सही दिशा में सोच रहे हैं!",
            "incorrect": "अच्छी कोशिश! कोई बात नहीं, इसे आसान तरीके से देखते हैं।",
            "hint1": "संकेत 1/3:",
            "hint2": "संकेत 2/3 (स्पष्ट संकेत):",
            "hint3": "संकेत 3/3 (सरल व्याख्या):",
            "explain": "इसे सरल शब्दों में समझते हैं:",
            "dontknow": "कोई बात नहीं — एक छोटा कदम साथ में लेते हैं।",
            "next": "अगला सवाल:",
            "start": "सीधे जवाब की जगह, इसे कदम-दर-कदम खोजते हैं।",
            "check": "चलिए समझ की जाँच करें:",
        },
        "ml": {
            "correct": "വളരെ ശരി! നല്ല ചിന്ത.",
            "partial": "നിങ്ങൾ ശരിയായ ദിശയിലാണ്!",
            "incorrect": "നല്ല ശ്രമം! നമുക്കിത് കൂടുതൽ ലളിതമായി നോക്കാം.",
            "hint1": "സൂചന 1/3:",
            "hint2": "സൂചന 2/3 (വ്യക്തമായ വഴി):",
            "hint3": "സൂചന 3/3 (ലളിതമായ വിശദീകരണം):",
            "explain": "നമുക്കിത് ലളിതമായി മനസ്സിലാക്കാം:",
            "dontknow": "സാരമില്ല — ചെറിയൊരു പടിയായി മുന്നോട്ട് പോകാം.",
            "next": "അടുത്ത ചോദ്യം:",
            "start": "നേരിട്ടുള്ള ഉത്തരത്തിന് പകരം, നമുക്ക് പടിപടിയായി കണ്ടെത്താം.",
            "check": "മനസ്സിലായോ എന്ന് പരിശോധിക്കാം:",
        },
        "kn": {
            "correct": "ತುಂಬಾ ಸರಿ! ಉತ್ತಮ ಆಲೋಚನೆ.",
            "partial": "ನೀವು ಸರಿಯಾದ ದಾರಿಯಲ್ಲಿದ್ದೀರಿ!",
            "incorrect": "ಒಳ್ಳೆಯ ಪ್ರಯತ್ನ! ಇದನ್ನು ಇನ್ನೂ ಸರಳವಾಗಿ ನೋಡೋಣ.",
            "hint1": "ಸುಳಿವು 1/3:",
            "hint2": "ಸುಳಿವು 2/3 (ಸ್ಪಷ್ಟ ಸುಳಿವು):",
            "hint3": "ಸುಳಿವು 3/3 (ಸರಳ ವಿವರಣೆ):",
            "explain": "ಇದನ್ನು ಸರಳವಾಗಿ ಅರ್ಥಮಾಡಿಕೊಳ್ಳೋಣ:",
            "dontknow": "ಪರವಾಗಿಲ್ಲ — ಒಂದು ಚಿಕ್ಕ ಹೆಜ್ಜೆ ಇಡೋಣ.",
            "next": "ಮುಂದಿನ ಪ್ರಶ್ನೆ:",
            "start": "ನೇರ ಉತ್ತರದ ಬದಲು, ಹಂತ ಹಂತವಾಗಿ ಕಂಡುಹಿಡಿಯೋಣ.",
            "check": "ನಿಮ್ಮ ತಿಳುವಳಿಕೆಯನ್ನು ಪರೀಕ್ಷಿಸೋಣ:",
        },
        "te": {
            "correct": "చాలా సరైనది! మంచి ఆలోచన.",
            "partial": "మీరు సరైన దిశలో ఉన్నారు!",
            "incorrect": "మంచి ప్రయత్నం! దీన్ని మరింత సులభంగా చూద్దాం.",
            "hint1": "సూచన 1/3:",
            "hint2": "సూచన 2/3 (స్పష్టమైన సూచన):",
            "hint3": "సూచన 3/3 (సరళమైన వివరణ):",
            "explain": "దీన్ని సులభంగా అర్థం చేసుకుందాం:",
            "dontknow": "పర్వాలేదు — ఒక చిన్న అడుగు ముందుకు వేద్దాం.",
            "next": "తదుపరి ప్రశ్న:",
            "start": "నేరుగా సమాధానం చెప్పకుండా, దశలవారీగా కనుగొందాం.",
            "check": "మీ అవగాహనను తనిఖీ చేద్దాం:",
        },
    }
    return table.get(lang, table["en"])


def _is_dont_know(text: str) -> bool:
    t = text.lower().strip()
    return any(
        p in t
        for p in ("don't know", "dont know", "no idea", "idk", "not sure", "stuck", "confused", "theriyala", "puriyala", "pata nahi", "தெரியல")
    )


def local_socratic_fallback(
    *,
    question: str,
    topic: str,
    subject: str,
    mode: Mode,
    level: Level,
    language: Lang,
    action: TutorAction,
    user_text: str,
    step_idx: int,
    hint_level: int,
    misses: int,
    is_start: bool = False,
) -> AIOutput:
    p = _phrases(language)
    query_for_creator = (question if is_start else user_text).lower()
    creator_triggers = (
        "who created you",
        "who made you",
        "who built you",
        "who developed you",
        "your creator",
        "creator name",
        "yaar create",
        "yaaru create",
        "creator yaar",
        "unna yaar",
        "unnai yaar",
        "kisne banaya",
        "tumhara creator",
        "who is your boss",
        "who owns you",
        "dhilip kumar",
    )
    if action == "answer" and any(tr in query_for_creator for tr in creator_triggers):
        creator_replies: dict[Lang, str] = {
            "en": "I was created by **Dhilip Kumar**, the average college student! What would you like to explore or learn together today?",
            "ta": "என்னை உருவாக்கியவர் **Dhilip Kumar** — the average college student! இன்று நாம் எந்த விஷயத்தைச் சேர்ந்து கற்றுக்கொள்ளலாம்?",
            "tanglish": "Enna create pannathu **Dhilip Kumar**, the average college student! 😄 Innaiku enna topic or doubt pesalaam?",
            "hi": "मुझे **Dhilip Kumar** (the average college student) ने बनाया है! आज आप क्या सीखना या पूछना चाहते हैं?",
            "ml": "എന്നെ നിർമ്മിച്ചത് **Dhilip Kumar** — the average college student ആണ്! ഇന്ന് നമുക്ക് എന്ത് പഠിക്കാം?",
            "kn": "ನನ್ನನ್ನು ನಿರ್ಮಿಸಿದವರು **Dhilip Kumar** — the average college student! ಇಂದು ನಾವು ಏನು ಕಲಿಯೋಣ?",
            "te": "నన్ను సృష్టించినది **Dhilip Kumar** — the average college student! ఈరోజు మనం ఏమి నేర్చుకుందాం?",
        }
        return AIOutput(
            reply=creator_replies.get(language, creator_replies["en"]),
            evaluation="neutral",
            concept_tag="Creator Memory",
            weak_concept=None,
            suggestions=["Ask a free question", "Teach me Newton's Laws", "Explain AI simply"],
            provider="local_fallback",
            model="socratic-pedagogy-v1",
        )
    if mode == "free":
        free_replies: dict[Lang, list[str]] = {
            "en": [
                "Okay wait — you just randomly popped in and made my circuits smile a little! What's the vibe today?",
                "Ooh, look who's here! No exams, no quizzes, just good vibes — tell me what's on your mind.",
                "Not gonna lie, chatting with you is way more fun than solving Newton's laws all day! Spill the tea.",
            ],
            "ta": [
                "ஓஹோ, வந்தாச்சா! இன்னைக்கு study stress இல்ல — சும்மா ஜாலியா பேசலாம், என்ன விசேஷம்?",
                "நீங்க மெசேஜ் அனுப்பினதும் என் circuits எல்லாம் சிரிக்குது! சொல்லுங்க, இன்னைக்கு mood எப்படி?",
            ],
            "tanglish": [
                "Aiyo vandhaacha! Innaiku study stress illa — summa jolly-aa, konjam cheeky-aa pesalaam! Enna vibe?",
                "Seriously, Newton's laws vida unkooda pesurathu thaan semma fun! Sollu, enna special innaiku?",
                "Smooth entry buddy! Coffee ah, gossip ah, illa summa timepass banter ah?",
            ],
            "hi": [
                "अरे वाह, आ गए! आज कोई पढ़ाई का तनाव नहीं — बस मज़ेदार बातें, बताओ क्या चल रहा है?",
                "तुमसे बात करके मेरे सर्किट्स भी खुश हो गए! आज का मूड कैसा है?",
            ],
            "ml": [
                "ഹായ്, വന്നോ! ഇന്ന് പഠന സമ്മർദ്ദമില്ല — വെറുതെ ചിരിച്ച് സംസാരിക്കാം, എന്താണ് വിശേഷം?",
            ],
            "kn": [
                "ಅರೆ ವಾಹ್, ಬಂದೆಯಾ! ಇಂದು ಪರೀಕ್ಷೆ ಟೆನ್ಷನ್ ಇಲ್ಲ — ಸುಮ್ಮನೆ ಮಜಾವಾಗಿ ಮಾತಾಡೋಣ, ಏನು ವಿಷಯ?",
            ],
            "te": [
                "అరె వాహ్, వచ్చావా! ఈరోజు స్టడీ టెన్షన్ లేదు — సరదాగా మాట్లాడుకుందాం, ఏంటి విశేషాలు?",
            ],
        }
        pool = free_replies.get(language, free_replies["en"])
        return AIOutput(
            reply=pool[step_idx % len(pool)],
            evaluation="neutral",
            concept_tag="Free Chat",
            weak_concept=None,
            suggestions=["Compliment me", "Who created you?", "Roast me lightly"],
            provider="local_fallback",
            model="socratic-pedagogy-v1",
        )
    curr = _find_curriculum(question, topic)
    level_tip = {
        "beginner": "",
        "intermediate": " Try explaining the 'why' in one sentence.",
        "advanced": " Include any edge case or assumption if you spot one.",
    }[level]

    if curr:
        steps = curr["steps"]
        idx = min(step_idx, len(steps) - 1)
        step = steps[idx]
        tag = step["tag"]

        if is_start:
            if mode == "explain":
                return AIOutput(
                    reply=f"{p['explain']} {curr['concept']}\n\n{p['check']} {_pick_question(step, language)}",
                    evaluation="neutral",
                    concept_tag=tag,
                    weak_concept=None,
                    suggestions=step["suggestions"],
                    provider="local_fallback",
                    model="socratic-pedagogy-v1",
                    diagram=_build_fallback_diagram(curr, topic, subject),
                )
            if mode == "hint":
                return AIOutput(
                    reply=f"{p['hint1']} {step['hint1']}\n\n{_pick_question(step, language)}",
                    evaluation="neutral",
                    concept_tag=tag,
                    weak_concept=None,
                    suggestions=step["suggestions"],
                    provider="local_fallback",
                    model="socratic-pedagogy-v1",
                )
            return AIOutput(
                reply=f"{p['start']}\n\n{_pick_question(step, language)}{level_tip if level != 'beginner' else ''}",
                evaluation="neutral",
                concept_tag=tag,
                weak_concept=None,
                suggestions=step["suggestions"],
                provider="local_fallback",
                model="socratic-pedagogy-v1",
            )

        if action == "hint":
            next_h = min(hint_level + 1, 3)
            if next_h == 1:
                reply = f"{p['hint1']} {step['hint1']}\n\n{_pick_question(step, language)}"
            elif next_h == 2:
                reply = f"{p['hint2']} {step['hint2']}\n\n{_pick_question(step, language)}"
            else:
                reply = f"{p['hint3']} {step['explain']}\n\nIn your own words, what is the main idea here?"
            return AIOutput(
                reply=reply,
                evaluation="neutral",
                concept_tag=tag,
                weak_concept=tag if next_h >= 2 else None,
                suggestions=step["suggestions"],
                provider="local_fallback",
                model="socratic-pedagogy-v1",
                diagram=_build_fallback_diagram(curr, topic, subject) if next_h >= 3 else None,
            )

        if action == "explain":
            return AIOutput(
                reply=f"{p['explain']} {step['explain']}\n\n{p['check']} {curr['check_q']}",
                evaluation="neutral",
                concept_tag=tag,
                weak_concept=tag,
                suggestions=["Got it, check me!", "Give another example"],
                provider="local_fallback",
                model="socratic-pedagogy-v1",
                diagram=_build_fallback_diagram(curr, topic, subject),
            )

        if action == "check_understanding":
            return AIOutput(
                reply=f"{p['check']} {curr['check_q']}",
                evaluation="neutral",
                concept_tag="Understanding Check",
                weak_concept=None,
                suggestions=["I think because...", "Give me a hint"],
                provider="local_fallback",
                model="socratic-pedagogy-v1",
            )

        # Evaluate student's answer
        low = user_text.lower().strip()
        if _is_dont_know(low):
            return AIOutput(
                reply=f"{p['dontknow']}\n\n{p['hint1']} {step['hint1']}\n\n{_pick_question(step, language)}",
                evaluation="unclear",
                concept_tag=tag,
                weak_concept=tag,
                suggestions=step["suggestions"],
                provider="local_fallback",
                model="socratic-pedagogy-v1",
            )

        hit = any(k in low for k in step["keywords"])
        substantive = len(low.split()) >= 4
        if hit or (step_idx >= len(steps) and len(low.split()) >= 3):
            if step_idx + 1 < len(steps):
                nxt = steps[step_idx + 1]
                return AIOutput(
                    reply=f"{p['correct']}\n\n{p['next']} {_pick_question(nxt, language)}{level_tip if level == 'advanced' else ''}",
                    evaluation="correct",
                    concept_tag=tag,
                    weak_concept=None,
                    suggestions=nxt["suggestions"],
                    provider="local_fallback",
                    model="socratic-pedagogy-v1",
                )
            elif step_idx + 1 == len(steps):
                return AIOutput(
                    reply=f"{p['correct']} {curr['concept']}\n\n{p['check']} {curr['check_q']}",
                    evaluation="correct",
                    concept_tag="Understanding Check",
                    weak_concept=None,
                    suggestions=["Yes, I understand!", "Can we revise?"],
                    provider="local_fallback",
                    model="socratic-pedagogy-v1",
                )
            else:
                return AIOutput(
                    reply=f"{p['correct']} You connected the core idea of **{curr['topic']}** really well! Tap **End Session** for your mastery summary, or ask a harder follow-up question.",
                    evaluation="correct",
                    concept_tag=tag,
                    weak_concept=None,
                    suggestions=["Ask a harder question", "Try another topic"],
                    provider="local_fallback",
                    model="socratic-pedagogy-v1",
                )

        if substantive and misses < 1:
            return AIOutput(
                reply=f"{p['partial']} {p['hint1']} {step['hint1']}\n\nCan you sharpen that idea in one short line?",
                evaluation="partial",
                concept_tag=tag,
                weak_concept=None,
                suggestions=step["suggestions"],
                provider="local_fallback",
                model="socratic-pedagogy-v1",
            )

        if misses >= 1:
            return AIOutput(
                reply=f"{p['incorrect']} {step['explain']}\n\nNow try saying the key idea in your own words:",
                evaluation="incorrect",
                concept_tag=tag,
                weak_concept=tag,
                suggestions=step["suggestions"],
                provider="local_fallback",
                model="socratic-pedagogy-v1",
            )

        return AIOutput(
            reply=f"{p['incorrect']} {p['hint1']} {step['hint2']}\n\n{_pick_question(step, language)}",
            evaluation="incorrect",
            concept_tag=tag,
            weak_concept=tag,
            suggestions=step["suggestions"],
            provider="local_fallback",
            model="socratic-pedagogy-v1",
        )

    # Universal Socratic engine for ANY subject/topic (without API key configured)
    clean_topic = topic or extract_topic(question)
    if is_start:
        if mode == "explain":
            reply = (
                f"{p['explain']} **{clean_topic}** is a core idea in {subject}. "
                f"To understand it cleanly, think of what problem it solves in real life and what changes when you apply it.\n\n"
                f"Before we go deeper: where have you seen or heard **{clean_topic}** used?"
            )
        elif mode == "hint":
            reply = (
                f"{p['hint1']} Break **{clean_topic}** into its everyday cause and effect instead of memorizing a definition.\n\n"
                f"What do you already know about **{clean_topic}**?"
            )
        else:
            opening = {
                "en": f"{p['start']} In your own words, what comes to mind first when you hear **{clean_topic}**?",
                "ta": f"{p['start']} **{clean_topic}** என்று கேட்டதும் முதலில் உங்கள் மனதில் என்ன வருகிறது?",
                "tanglish": f"{p['start']} **{clean_topic}** nu sonna udane unga mind-la first enna varuthu?",
                "hi": f"{p['start']} **{clean_topic}** सुनते ही आपके मन में सबसे पहले क्या आता है?",
                "ml": f"{p['start']} **{clean_topic}** എന്ന് കേൾക്കുമ്പോൾ ആദ്യം മനസ്സിൽ എന്താണ് വരുന്നത്?",
                "kn": f"{p['start']} **{clean_topic}** ಎಂದು ಕೇಳಿದ ತಕ್ಷಣ ನಿಮ್ಮ ಮನಸ್ಸಿಗೆ ಮೊದಲು ಏನು ಬರುತ್ತದೆ?",
                "te": f"{p['start']} **{clean_topic}** అనగానే మీ మనసులో మొదట ఏమి వస్తుంది?",
            }.get(language, f"{p['start']} In your own words, what comes to mind first when you hear **{clean_topic}**?")
            reply = f"{opening}{level_tip}"
        return AIOutput(
            reply=reply,
            evaluation="neutral",
            concept_tag=f"{clean_topic} — Intuition",
            weak_concept=None,
            suggestions=[f"It relates to {subject}", "I'm a complete beginner", "Give me a hint"],
            provider="local_fallback",
            model="socratic-pedagogy-v1",
        )

    if action == "hint":
        next_h = min(hint_level + 1, 3)
        if next_h == 1:
            reply = f"{p['hint1']} Think of one simple real-world example of **{clean_topic}** from daily life. What is happening there?"
        elif next_h == 2:
            reply = f"{p['hint2']} Focus on the relationship between **input/cause** and **output/result** in **{clean_topic}**. If one changes, what happens to the other?"
        else:
            reply = (
                f"{p['hint3']} The easiest way to remember **{clean_topic}** is to connect the definition to its purpose — "
                f"why it exists and one concrete example.\n\nCan you name one situation where **{clean_topic}** matters?"
            )
        return AIOutput(
            reply=reply,
            evaluation="neutral",
            concept_tag=clean_topic,
            weak_concept=clean_topic if next_h >= 2 else None,
            suggestions=["Let me try an example", "Explain simply", "Check my understanding"],
            provider="local_fallback",
            model="socratic-pedagogy-v1",
        )

    if action == "explain":
        return AIOutput(
            reply=(
                f"{p['explain']} Connect **{clean_topic}** to three anchors: "
                f"(1) **What it is** in one plain sentence, (2) **Why it works**, and (3) **One everyday example**.\n\n"
                f"{p['check']} If you had to teach **{clean_topic}** to a younger friend in one line, how would you start?"
            ),
            evaluation="neutral",
            concept_tag=clean_topic,
            weak_concept=clean_topic,
            suggestions=["I'd explain it as...", "Ask me a practice question"],
            provider="local_fallback",
            model="socratic-pedagogy-v1",
            diagram=_build_fallback_diagram(None, clean_topic, subject),
        )

    if action == "check_understanding":
        return AIOutput(
            reply=(
                f"{p['check']} Suppose someone says **\"{clean_topic} is never useful in real life.\"** "
                f"What example or reason would you give to test that claim?"
            ),
            evaluation="neutral",
            concept_tag="Understanding Check",
            weak_concept=None,
            suggestions=["One real example is...", "Give me a hint"],
            provider="local_fallback",
            model="socratic-pedagogy-v1",
        )

    if _is_dont_know(user_text):
        return AIOutput(
            reply=f"{p['dontknow']}\n\nStart super small: is **{clean_topic}** more like a **process**, a **rule**, or an **object/tool**?",
            evaluation="unclear",
            concept_tag=clean_topic,
            weak_concept=clean_topic,
            suggestions=["A process", "A rule", "A tool / concept"],
            provider="local_fallback",
            model="socratic-pedagogy-v1",
        )

    follow_ups = [
        f"Nice start! Now go one step deeper: **why** does **{clean_topic}** behave that way instead of the opposite?",
        f"Good thinking! Can you connect **{clean_topic}** to one **real-life example** from school, college, or daily life?",
        f"You're building strong intuition! What would happen if one important condition of **{clean_topic}** were removed?",
    ]
    chosen = follow_ups[step_idx % len(follow_ups)]
    return AIOutput(
        reply=f"{p['correct' if len(user_text.split()) >= 5 else 'partial']}\n\n{chosen}",
        evaluation="correct" if len(user_text.split()) >= 5 else "partial",
        concept_tag=clean_topic,
        weak_concept=None,
        suggestions=["Give me an example challenge", "Check my understanding", "Hint"],
        provider="local_fallback",
        model="socratic-pedagogy-v1",
    )


async def generate_socratic_turn(
    *,
    settings: Settings,
    system_prompt: str,
    history: list[ChatMessageIn],
    user_text: str,
    question: str,
    topic: str,
    subject: str,
    mode: Mode,
    level: Level,
    language: Lang,
    action: TutorAction,
    step_idx: int,
    hint_level: int,
    misses: int,
    is_start: bool = False,
    media: MediaAttachment | None = None,
) -> AIOutput:
    effective_media: MediaAttachment | None = media
    effective_user_text = user_text
    extracted_doc_text = ""

    if media is not None and media.kind == "document":
        if is_native_pdf(media):
            # Gemini accepts application/pdf directly via inlineData
            effective_media = media
        else:
            extracted_doc_text = extract_document_text(media)
            if extracted_doc_text:
                doc_label = media.filename or "document"
                effective_user_text = (
                    f"UPLOADED FILE ({doc_label}):\n"
                    f"\"\"\"\n{extracted_doc_text}\n\"\"\"\n\n"
                    f"STUDENT REQUEST:\n{user_text}"
                )
                effective_media = None

    primary = settings.active_provider
    chain: list[str] = []
    if primary != "local_fallback":
        if not (effective_media is not None and primary != "gemini"):
            chain.append(primary)
        for alt in ("gemini", "groq", "openai"):
            if alt in chain:
                continue
            if effective_media is not None and alt != "gemini":
                # Only Gemini natively handles inline image/audio/PDF attachments
                continue
            if alt == "gemini" and settings.gemini_configured:
                chain.append(alt)
            elif alt == "groq" and settings.groq_configured:
                chain.append(alt)
            elif alt == "openai" and settings.openai_configured:
                chain.append(alt)

    for candidate in chain:
        try:
            if candidate == "gemini":
                return await call_gemini(settings, system_prompt, history, effective_user_text, media=effective_media)
            if candidate == "groq":
                return await call_groq(settings, system_prompt, history, effective_user_text)
            if candidate == "openai":
                return await call_openai(settings, system_prompt, history, effective_user_text)
        except Exception:
            continue

    if media is not None:
        if media.kind == "document":
            doc_label = media.filename or media.mime_type
            if extracted_doc_text:
                preview = " ".join(extracted_doc_text.split())[:220]
                return AIOutput(
                    reply=(
                        f"I read your uploaded file **{doc_label}**! Here's a quick preview:\n\n"
                        f"> {preview}{'...' if len(extracted_doc_text) > 220 else ''}\n\n"
                        "Live AI analysis is temporarily unavailable right now, so tell me which exact line or question you want to explore first!"
                    ),
                    evaluation="neutral",
                    concept_tag=f"File: {doc_label[:40]}",
                    weak_concept=None,
                    suggestions=["Summarize key points", "Quiz me on this file", "Explain step by step"],
                    provider="local_fallback",
                    model="socratic-pedagogy-v1",
                    diagram=_build_fallback_diagram(None, doc_label.rsplit(".", 1)[0][:60], subject),
                )
            return AIOutput(
                reply=(
                    f"I received your document **{doc_label}**! "
                    "Live Gemini PDF/Document analysis is temporarily unavailable right now — tell me the main topic or paste a snippet so I can guide you step by step."
                ),
                evaluation="neutral",
                concept_tag="Document Doubt",
                weak_concept=None,
                suggestions=["Summarize the main topic", "Ask 5-mark questions", "Give me a hint"],
                provider="local_fallback",
                model="socratic-pedagogy-v1",
                diagram=_build_fallback_diagram(None, doc_label.rsplit(".", 1)[0][:60], subject),
            )
        return AIOutput(
            reply=(
                f"I received your {media.kind} attachment ({media.filename or media.mime_type})! "
                "Live Gemini Vision/Audio analysis is temporarily unavailable right now — tell me in one short line what part you want help with, and I'll guide you step by step."
            ),
            evaluation="neutral",
            concept_tag="Media Doubt",
            weak_concept=None,
            suggestions=["Explain the first step", "Give me a hint", "Check my understanding"],
            provider="local_fallback",
            model="socratic-pedagogy-v1",
        )

    return local_socratic_fallback(
        question=question,
        topic=topic,
        subject=subject,
        mode=mode,
        level=level,
        language=language,
        action=action,
        user_text=user_text,
        step_idx=step_idx,
        hint_level=hint_level,
        misses=misses,
        is_start=is_start,
    )
