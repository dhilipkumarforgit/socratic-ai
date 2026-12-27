from __future__ import annotations

import uuid

from app.ai_providers import _find_curriculum, detect_subject, extract_topic, generate_socratic_turn
from app.config import Settings
from app.prompts import build_socratic_system_prompt
from app.schemas import TutorMessageRequest, TutorResponse, TutorStartRequest, TutorSummary


def _mastery_label(score: int) -> str:
    if score >= 85:
        return "Strong Mastery"
    if score >= 65:
        return "Good Progress"
    if score >= 45:
        return "Developing"
    return "Needs Revision"


def _build_summary_diagram(
    *,
    topic: str,
    subject: str,
    points: list[str],
    understood: list[str],
    weak_areas: list[str],
    curr: dict | None,
) -> dict:
    clean_topic = (topic or "Study Summary")[:72]
    if curr and curr.get("steps"):
        style = "cycle" if "photosynthesis" in clean_topic.lower() else "flow"
        nodes = [
            {
                "label": str(s.get("tag") or f"Step {idx}")[:80],
                "detail": str(s.get("explain") or "").replace("**", "")[:135],
            }
            for idx, s in enumerate(curr["steps"][:4], start=1)
        ]
        if len(nodes) >= 2:
            return {"title": f"{clean_topic} Map", "style": style, "nodes": nodes}

    nodes: list[dict[str, str]] = []
    for pt in points[:4]:
        if ":" in pt:
            lbl, det = pt.split(":", 1)
            nodes.append({"label": lbl.strip()[:60], "detail": det.strip()[:135]})
        else:
            nodes.append({"label": pt.strip()[:52], "detail": ""})
    if len(nodes) < 2:
        for item in understood[:2]:
            nodes.append({"label": f"Mastered: {item[:40]}", "detail": f"Core takeaway in {subject}"})
        for item in weak_areas[:2]:
            nodes.append({"label": f"Revise: {item[:40]}", "detail": "Practice this step next"})
    if len(nodes) < 2:
        nodes = [
            {"label": "Core Concept", "detail": f"Main idea behind {clean_topic}"},
            {"label": "Key Insight", "detail": "Connect cause, effect, and example"},
            {"label": "Next Practice", "detail": "Teach it aloud in 3 sentences"},
        ]
    return {"title": f"{clean_topic} — Visual Notes", "style": "cards" if len(nodes) >= 4 else "flow", "nodes": nodes[:6]}


async def start_tutor_session(
    settings: Settings,
    req: TutorStartRequest,
    *,
    credit_cost: int = 0,
    credits_remaining: int | None = None,
) -> TutorResponse:
    session_id = req.session_id or str(uuid.uuid4())
    doc_name = (req.media.filename or "Document") if req.media else "Document"
    effective_question = req.question.strip() or (
        "Please analyze my uploaded image and guide me step by step."
        if (req.media and req.media.kind == "image")
        else (
            f"Please read my uploaded file ({doc_name}), summarize the key concepts clearly, and help me learn step by step."
            if (req.media and req.media.kind == "document")
            else ("Please listen to my voice message and guide me step by step." if req.media else "Core Concept")
        )
    )
    curr = None if (req.media or req.mode == "free") else _find_curriculum(effective_question, "")
    subject = "Free Chat" if req.mode == "free" else (
        curr["subject"] if curr else (
            "Visual Doubt" if (req.media and req.media.kind == "image" and not req.question.strip())
            else (
                "Document Doubt" if (req.media and req.media.kind == "document" and not req.question.strip())
                else ("Voice Doubt" if (req.media and req.media.kind == "audio" and not req.question.strip())
                      else detect_subject(effective_question))
            )
        )
    )
    topic = "Casual Chat" if req.mode == "free" else (
        curr["topic"] if curr else (
            (req.media.filename or "Image Doubt").rsplit(".", 1)[0][:60]
            if (req.media and req.media.kind == "image" and not req.question.strip())
            else (
                (req.media.filename or "Document Notes").rsplit(".", 1)[0][:60]
                if (req.media and req.media.kind == "document" and not req.question.strip())
                else ("Voice Question" if (req.media and req.media.kind == "audio" and not req.question.strip())
                      else extract_topic(effective_question))
            )
        )
    )
    system_prompt = build_socratic_system_prompt(
        subject=subject,
        topic=topic,
        mode=req.mode,
        level=req.level,
        language=req.language,
        action="explain" if req.mode == "explain" else ("hint" if req.mode == "hint" else "answer"),
        hint_level=0,
        misses=0,
        has_media=req.media.kind if req.media else None,
    )
    out = await generate_socratic_turn(
        settings=settings,
        system_prompt=system_prompt,
        history=[],
        user_text=effective_question,
        question=effective_question,
        topic=topic,
        subject=subject,
        mode=req.mode,
        level=req.level,
        language=req.language,
        action="explain" if req.mode == "explain" else ("hint" if req.mode == "hint" else "answer"),
        step_idx=0,
        hint_level=0,
        misses=0,
        is_start=True,
        media=req.media,
    )
    kind = "chat" if req.mode == "free" else ("explain" if req.mode == "explain" else ("hint" if req.mode == "hint" else "question"))
    covered = [] if req.mode == "free" else ([out.concept_tag] if out.concept_tag else [])
    return TutorResponse(
        session_id=session_id,
        topic=topic,
        subject=subject,
        reply=out.reply,
        kind=kind,
        evaluation="neutral",
        hint_level=1 if req.mode == "hint" else 0,
        hints_used=1 if req.mode == "hint" else 0,
        misses=0,
        streak=0,
        step_idx=0,
        understanding_score=100 if req.mode == "free" else 50,
        concepts_covered=covered,
        weak_concepts=[],
        suggestions=out.suggestions,
        diagram=out.diagram,
        provider=out.provider,
        model=out.model,
        done=False,
        credit_cost=credit_cost,
        analysis_credits_remaining=credits_remaining,
        analysis_credits_limit=settings.analysis_credits_per_day,
    )


async def handle_tutor_message(
    settings: Settings,
    req: TutorMessageRequest,
    *,
    credit_cost: int = 0,
    credits_remaining: int | None = None,
) -> TutorResponse:
    session_id = req.session_id or str(uuid.uuid4())
    curr = None if req.media else _find_curriculum(req.question, req.topic)
    subject = req.subject or (curr["subject"] if curr else detect_subject(req.question))
    topic = req.topic or (curr["topic"] if curr else extract_topic(req.question))
    covered = list(req.concepts_covered)
    weak = list(req.weak_concepts)
    score = req.understanding_score
    misses = req.misses
    streak = req.streak
    hint_level = req.hint_level
    hints_used = req.hints_used
    step_idx = req.step_idx

    if req.action == "end":
        concept_text = (
            curr["concept"]
            if curr
            else f"You explored {topic} in {subject} using guided Socratic questioning."
        )
        points = (
            [s["tag"] + ": " + s["explain"].replace("**", "") for s in curr["steps"]]
            if curr
            else (covered[:4] or [f"Explored the intuition behind {topic}", "Practiced active reasoning instead of memorising"])
        )
        understood = [c for c in dict.fromkeys(covered) if c not in weak][:4]
        if not understood:
            understood = [f"Started exploring {topic}"]
        weak_unique = list(dict.fromkeys(weak))[:5]
        practice = (
            curr["practice"]
            if curr
            else f"Try explaining {topic} to a friend in 3 simple sentences without looking at notes."
        )
        summary_diagram = _build_summary_diagram(
            topic=topic,
            subject=subject,
            points=points,
            understood=understood,
            weak_areas=weak_unique,
            curr=curr,
        )
        summary = TutorSummary(
            topic=topic,
            subject=subject,
            concept=concept_text,
            points=points,
            understood=understood,
            weak_areas=weak_unique,
            practice=practice,
            mastery_label=_mastery_label(score),
            score=score,
            diagram=summary_diagram,
        )
        reply_map = {
            "en": "Brilliant effort! Here is your Socratic learning summary.",
            "ta": "அருமையான முயற்சி! உங்கள் கற்றல் சுருக்கம் இதோ.",
            "tanglish": "Semma effort buddy! Idho unga learning summary.",
            "hi": "बढ़िया प्रयास! यह रहा आपका सीखने का सारांश।",
            "ml": "മികച്ച ശ്രമം! നിങ്ങളുടെ പഠന സംഗ്രഹം ഇതാ.",
            "kn": "ಅದ್ಭುತ ಪ್ರಯತ್ನ! ನಿಮ್ಮ ಕಲಿಕೆಯ ಸಾರಾಂಶ ಇಲ್ಲಿದೆ.",
            "te": "అద్భుతమైన ప్రయత్నం! మీ నేర్చుకునే సారాంశం ఇదిగో.",
        }
        return TutorResponse(
            session_id=session_id,
            topic=topic,
            subject=subject,
            reply=reply_map.get(req.language, reply_map["en"]),
            kind="summary",
            evaluation="neutral",
            hint_level=hint_level,
            hints_used=hints_used,
            misses=misses,
            streak=streak,
            step_idx=step_idx,
            understanding_score=score,
            concepts_covered=list(dict.fromkeys(covered)),
            weak_concepts=list(dict.fromkeys(weak)),
            suggestions=[],
            summary=summary,
            diagram=summary_diagram,
            provider=settings.active_provider,
            model=settings.gemini_model if settings.active_provider == "gemini" else (
                settings.groq_model if settings.active_provider == "groq" else (
                    settings.openai_model if settings.active_provider == "openai" else "socratic-pedagogy-v1"
                )
            ),
            done=True,
            credit_cost=credit_cost,
            analysis_credits_remaining=credits_remaining,
            analysis_credits_limit=settings.analysis_credits_per_day,
        )

    doc_name = (req.media.filename or "Document") if req.media else "Document"
    prompt_text = req.user_message.strip() or (
        "Please analyze my uploaded image and guide me step by step."
        if (req.media and req.media.kind == "image")
        else (
            f"Please read my uploaded file ({doc_name}), answer clearly, and include a helpful diagram if useful."
            if (req.media and req.media.kind == "document")
            else ("Please listen to my voice message and guide me step by step." if req.media else {
                "hint": "Please give me the next progressive hint.",
                "explain": "Please explain this step simply with an example.",
                "check_understanding": "Ask me one understanding check question.",
                "answer": req.question,
            }[req.action])
        )
    )

    system_prompt = build_socratic_system_prompt(
        subject=subject,
        topic=topic,
        mode=req.mode,
        level=req.level,
        language=req.language,
        action=req.action,
        hint_level=hint_level,
        misses=misses,
        weak_concepts=weak,
        has_media=req.media.kind if req.media else None,
    )
    out = await generate_socratic_turn(
        settings=settings,
        system_prompt=system_prompt,
        history=req.history,
        user_text=prompt_text,
        question=req.question,
        topic=topic,
        subject=subject,
        mode=req.mode,
        level=req.level,
        language=req.language,
        action=req.action,
        step_idx=step_idx,
        hint_level=hint_level,
        misses=misses,
        is_start=False,
        media=req.media,
    )

    if req.mode != "free":
        if out.concept_tag and out.concept_tag not in covered:
            covered.append(out.concept_tag)
        if out.weak_concept and out.weak_concept not in weak:
            weak.append(out.weak_concept)

    if req.mode == "free":
        step_idx += 1
        kind = "chat"
    elif req.action == "hint":
        hint_level = min(hint_level + 1, 3)
        hints_used += 1
        score = max(15, score - 2)
        kind = "hint" if hint_level < 3 else "explain"
    elif req.action == "explain":
        hint_level = 3
        score = max(20, score - 3)
        kind = "explain"
    elif req.action == "check_understanding":
        kind = "check"
    else:
        if out.evaluation == "correct":
            streak += 1
            misses = 0
            hint_level = 0
            step_idx += 1
            score = min(100, score + 14)
            kind = "question"
        elif out.evaluation == "partial":
            misses = max(0, misses)
            score = min(100, score + 5)
            kind = "feedback"
        elif out.evaluation in ("incorrect", "unclear"):
            streak = 0
            misses += 1
            score = max(15, score - 6)
            if out.concept_tag and misses >= 2 and out.concept_tag not in weak:
                weak.append(out.concept_tag)
            kind = "feedback"
        else:
            step_idx += 1
            kind = "question"

    return TutorResponse(
        session_id=session_id,
        topic=topic,
        subject=subject,
        reply=out.reply,
        kind=kind,
        evaluation=out.evaluation,
        hint_level=hint_level,
        hints_used=hints_used,
        misses=misses,
        streak=streak,
        step_idx=step_idx,
        understanding_score=score,
        concepts_covered=list(dict.fromkeys(covered)),
        weak_concepts=list(dict.fromkeys(weak)),
        suggestions=out.suggestions,
        diagram=out.diagram,
        provider=out.provider,
        model=out.model,
        done=False,
        credit_cost=credit_cost,
        analysis_credits_remaining=credits_remaining,
        analysis_credits_limit=settings.analysis_credits_per_day,
    )
