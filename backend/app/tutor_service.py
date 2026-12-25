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


async def start_tutor_session(settings: Settings, req: TutorStartRequest) -> TutorResponse:
    session_id = req.session_id or str(uuid.uuid4())
    curr = _find_curriculum(req.question, "")
    subject = curr["subject"] if curr else detect_subject(req.question)
    topic = curr["topic"] if curr else extract_topic(req.question)
    system_prompt = build_socratic_system_prompt(
        subject=subject,
        topic=topic,
        mode=req.mode,
        level=req.level,
        language=req.language,
        action="explain" if req.mode == "explain" else ("hint" if req.mode == "hint" else "answer"),
        hint_level=0,
        misses=0,
    )
    out = await generate_socratic_turn(
        settings=settings,
        system_prompt=system_prompt,
        history=[],
        user_text=req.question,
        question=req.question,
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
    )
    kind = "explain" if req.mode == "explain" else ("hint" if req.mode == "hint" else "question")
    covered = [out.concept_tag] if out.concept_tag else []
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
        understanding_score=50,
        concepts_covered=covered,
        weak_concepts=[],
        suggestions=out.suggestions,
        provider=out.provider,
        model=out.model,
        done=False,
    )


async def handle_tutor_message(settings: Settings, req: TutorMessageRequest) -> TutorResponse:
    session_id = req.session_id or str(uuid.uuid4())
    curr = _find_curriculum(req.question, req.topic)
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
        practice = (
            curr["practice"]
            if curr
            else f"Try explaining {topic} to a friend in 3 simple sentences without looking at notes."
        )
        summary = TutorSummary(
            topic=topic,
            subject=subject,
            concept=concept_text,
            points=points,
            understood=understood,
            weak_areas=list(dict.fromkeys(weak))[:5],
            practice=practice,
            mastery_label=_mastery_label(score),
            score=score,
        )
        reply_map = {
            "en": "Brilliant effort! Here is your Socratic learning summary.",
            "ta": "அருமையான முயற்சி! உங்கள் கற்றல் சுருக்கம் இதோ.",
            "tanglish": "Semma effort buddy! Idho unga learning summary.",
            "hi": "बढ़िया प्रयास! यह रहा आपका सीखने का सारांश।",
        }
        return TutorResponse(
            session_id=session_id,
            topic=topic,
            subject=subject,
            reply=reply_map[req.language],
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
            provider=settings.active_provider,
            model=settings.gemini_model if settings.active_provider == "gemini" else (
                settings.openai_model if settings.active_provider == "openai" else "socratic-pedagogy-v1"
            ),
            done=True,
        )

    prompt_text = req.user_message.strip() or {
        "hint": "Please give me the next progressive hint.",
        "explain": "Please explain this step simply with an example.",
        "check_understanding": "Ask me one understanding check question.",
        "answer": req.question,
    }[req.action]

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
    )

    if out.concept_tag and out.concept_tag not in covered:
        covered.append(out.concept_tag)
    if out.weak_concept and out.weak_concept not in weak:
        weak.append(out.weak_concept)

    if req.action == "hint":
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
        provider=out.provider,
        model=out.model,
        done=False,
    )
