from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

os.environ["AI_PROVIDER"] = "local"
_tmp_dir = tempfile.TemporaryDirectory()
os.environ["LOCAL_DB_PATH"] = str(Path(_tmp_dir.name) / "test_socratic.db")

from app.main import app  # noqa: E402

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["active_provider"] == "local_fallback"
    assert body["auth_mode"] == "local_demo"
    assert body["groq_configured"] is False
    assert body["rate_limit_per_minute"] >= 1
    assert body["rate_limit_per_day"] >= 5


def test_rate_limiter_enforces_minute_limit():
    from app.rate_limit import SlidingWindowRateLimiter

    rl = SlidingWindowRateLimiter()
    assert rl.check("u1", per_minute=2, per_day=10).allowed is True
    assert rl.check("u1", per_minute=2, per_day=10).allowed is True
    blocked = rl.check("u1", per_minute=2, per_day=10)
    assert blocked.allowed is False
    assert blocked.retry_after_seconds >= 1
    # Different user is unaffected
    assert rl.check("u2", per_minute=2, per_day=10).allowed is True


def test_config_priority_and_default_model():
    from app.config import Settings

    s_default = Settings(
        ai_provider="auto",
        gemini_api_key="",
        groq_api_key="",
        openai_api_key="",
    )
    assert s_default.gemini_model == "gemini-3.1-flash-lite"
    assert s_default.active_provider == "local_fallback"

    s_groq = Settings(
        ai_provider="auto",
        gemini_api_key="",
        groq_api_key="gsk_test",
        openai_api_key="",
    )
    assert s_groq.active_provider == "groq"

    s_gemini = Settings(
        ai_provider="auto",
        gemini_api_key="gem_test",
        groq_api_key="gsk_test",
        openai_api_key="",
    )
    assert s_gemini.active_provider == "gemini"


def test_tutor_newtons_law_socratic_flow():
    s = client.post(
        "/api/tutor/start",
        json={"question": "What is Newton's first law?", "mode": "learn", "level": "beginner", "language": "en"},
    )
    assert s.status_code == 200
    d = s.json()
    assert d["subject"] == "Physics"
    assert "bus" in d["reply"].lower()
    assert d["kind"] == "question"
    assert d["hint_level"] == 0

    # Correct answer advances to step 2
    m1 = client.post(
        "/api/tutor/message",
        json={
            "session_id": d["session_id"],
            "question": "What is Newton's first law?",
            "topic": d["topic"],
            "subject": d["subject"],
            "mode": "learn",
            "level": "beginner",
            "language": "en",
            "user_message": "My body moves forward!",
            "action": "answer",
            "step_idx": d["step_idx"],
            "hint_level": d["hint_level"],
            "hints_used": d["hints_used"],
            "misses": d["misses"],
            "streak": d["streak"],
            "concepts_covered": d["concepts_covered"],
            "weak_concepts": d["weak_concepts"],
            "understanding_score": d["understanding_score"],
        },
    )
    assert m1.status_code == 200
    d1 = m1.json()
    assert d1["evaluation"] == "correct"
    assert d1["step_idx"] == 1
    assert d1["streak"] == 1
    assert d1["understanding_score"] > d["understanding_score"]

    # Progressive hints: 1 -> 2 -> 3
    cur = d1
    for expected_hint in (1, 2, 3):
        h = client.post(
            "/api/tutor/message",
            json={
                "session_id": cur["session_id"],
                "question": "What is Newton's first law?",
                "topic": cur["topic"],
                "subject": cur["subject"],
                "mode": "learn",
                "level": "beginner",
                "language": "en",
                "action": "hint",
                "step_idx": cur["step_idx"],
                "hint_level": cur["hint_level"],
                "hints_used": cur["hints_used"],
                "misses": cur["misses"],
                "streak": cur["streak"],
                "concepts_covered": cur["concepts_covered"],
                "weak_concepts": cur["weak_concepts"],
                "understanding_score": cur["understanding_score"],
            },
        )
        assert h.status_code == 200
        cur = h.json()
        assert cur["hint_level"] == expected_hint
        assert cur["hints_used"] == expected_hint
    assert cur["kind"] == "explain"
    assert len(cur["weak_concepts"]) >= 1

    # Understanding check
    chk = client.post(
        "/api/tutor/message",
        json={
            "session_id": cur["session_id"],
            "question": "What is Newton's first law?",
            "topic": cur["topic"],
            "subject": cur["subject"],
            "mode": "learn",
            "level": "beginner",
            "language": "en",
            "action": "check_understanding",
            "step_idx": cur["step_idx"],
            "hint_level": cur["hint_level"],
            "hints_used": cur["hints_used"],
            "misses": cur["misses"],
            "streak": cur["streak"],
            "concepts_covered": cur["concepts_covered"],
            "weak_concepts": cur["weak_concepts"],
            "understanding_score": cur["understanding_score"],
        },
    )
    assert chk.status_code == 200
    assert chk.json()["kind"] == "check"

    # End session summary
    end = client.post(
        "/api/tutor/message",
        json={
            "session_id": cur["session_id"],
            "question": "What is Newton's first law?",
            "topic": cur["topic"],
            "subject": cur["subject"],
            "mode": "learn",
            "level": "beginner",
            "language": "en",
            "action": "end",
            "step_idx": cur["step_idx"],
            "hint_level": cur["hint_level"],
            "hints_used": cur["hints_used"],
            "misses": cur["misses"],
            "streak": cur["streak"],
            "concepts_covered": cur["concepts_covered"],
            "weak_concepts": cur["weak_concepts"],
            "understanding_score": cur["understanding_score"],
        },
    )
    assert end.status_code == 200
    ed = end.json()
    assert ed["done"] is True
    assert ed["summary"]["mastery_label"]
    assert len(ed["summary"]["weak_areas"]) >= 1


@pytest.mark.parametrize("lang", ["en", "ta", "tanglish", "hi", "ml", "kn", "te"])
def test_multilingual_start(lang: str):
    r = client.post(
        "/api/tutor/start",
        json={"question": "What is photosynthesis?", "mode": "learn", "level": "beginner", "language": lang},
    )
    assert r.status_code == 200
    assert r.json()["subject"] == "Biology"
    assert len(r.json()["reply"]) > 20


def test_free_chat_vs_analysis_credits():
    from app.credits import AnalysisCreditManager

    cm = AnalysisCreditManager()
    # Normal chats cost 0 credits (free unlimited)
    assert cm.consume("u1", limit=2, cost=0).remaining == 2
    assert cm.consume("u1", limit=2, cost=0).allowed is True
    # Analysis actions consume 1 credit each
    c1 = cm.consume("u1", limit=2, cost=1)
    assert c1.allowed is True and c1.remaining == 1
    c2 = cm.consume("u1", limit=2, cost=1)
    assert c2.allowed is True and c2.remaining == 0
    c3 = cm.consume("u1", limit=2, cost=1)
    assert c3.allowed is False and c3.remaining == 0
    # Free chat still allowed even when analysis credits are 0!
    free_after = cm.consume("u1", limit=2, cost=0)
    assert free_after.allowed is True


def test_credits_endpoint_and_media_fallback():
    c = client.get("/api/credits")
    assert c.status_code == 200
    cb = c.json()
    assert cb["chat_is_free"] is True
    assert cb["analysis_credits_limit"] >= 1

    before = cb["analysis_credits_remaining"]
    # Uploading an image attachment consumes 1 analysis credit
    r = client.post(
        "/api/tutor/start",
        json={
            "question": "Help me solve this circuit diagram",
            "mode": "learn",
            "level": "beginner",
            "language": "ta",
            "media": {
                "kind": "image",
                "mime_type": "image/jpeg",
                "data_base64": "aGVsbG8td29ybGQ=",
                "filename": "circuit.jpg",
            },
        },
    )
    assert r.status_code == 200
    assert r.json()["credit_cost"] == 1
    assert r.json()["analysis_credits_remaining"] == before - 1


def test_universal_any_subject_fallback():
    r = client.post(
        "/api/tutor/start",
        json={"question": "What is recursion in Java?", "mode": "learn", "level": "intermediate", "language": "tanglish"},
    )
    assert r.status_code == 200
    d = r.json()
    assert d["subject"] == "Programming"
    assert "recursion" in d["reply"].lower()


def test_auth_and_cross_account_isolation():
    reg_a = client.post(
        "/api/auth/register",
        json={"email": "arjun@example.com", "password": "Password123!", "display_name": "Arjun"},
    )
    assert reg_a.status_code == 200
    tok_a = reg_a.json()["token"]

    reg_b = client.post(
        "/api/auth/register",
        json={"email": "priya@example.com", "password": "Password123!", "display_name": "Priya"},
    )
    assert reg_b.status_code == 200
    tok_b = reg_b.json()["token"]

    # Student A saves a session
    save = client.put(
        "/api/sessions/session-a-1",
        headers={"Authorization": f"Bearer {tok_a}"},
        json={
            "topic": "Newton's First Law",
            "subject": "Physics",
            "question": "What is Newton's first law?",
            "mode": "learn",
            "completed": True,
            "hints_used": 2,
            "understanding_score": 82,
            "weak_concepts": ["External Force"],
            "messages": [{"role": "student", "text": "What is Newton's first law?"}],
        },
    )
    assert save.status_code == 200

    # Student B CANNOT read or overwrite Student A's session
    read_b = client.get("/api/sessions/session-a-1", headers={"Authorization": f"Bearer {tok_b}"})
    assert read_b.status_code == 404
    write_b = client.put(
        "/api/sessions/session-a-1",
        headers={"Authorization": f"Bearer {tok_b}"},
        json={"topic": "Hacked", "subject": "X", "question": "X", "mode": "learn"},
    )
    assert write_b.status_code == 403

    # Student A profile reflects analytics
    prof_a = client.get("/api/profile", headers={"Authorization": f"Bearer {tok_a}"})
    assert prof_a.status_code == 200
    pa = prof_a.json()
    assert pa["total_sessions"] == 1
    assert pa["completed_sessions"] == 1
    assert pa["avg_understanding"] == 82
    assert "External Force" in pa["weak_concepts"]

    # Student B has zero sessions
    list_b = client.get("/api/sessions", headers={"Authorization": f"Bearer {tok_b}"})
    assert list_b.status_code == 200
    assert list_b.json()["sessions"] == []


def test_creator_memory_and_free_chat_mode():
    # Free Chat mode starts with 0 credits and returns kind='chat'
    r_free = client.post(
        "/api/tutor/start",
        json={"question": "Hey! Enna panra?", "mode": "free", "level": "beginner", "language": "tanglish"},
    )
    assert r_free.status_code == 200
    df = r_free.json()
    assert df["subject"] == "Free Chat"
    assert df["kind"] == "chat"
    assert df["credit_cost"] == 0
    assert len(df["reply"]) > 10

    # Creator memory works in Free Chat replies
    r_creator = client.post(
        "/api/tutor/message",
        json={
            "session_id": df["session_id"],
            "question": "Hey! Enna panra?",
            "topic": df["topic"],
            "subject": df["subject"],
            "mode": "free",
            "level": "beginner",
            "language": "tanglish",
            "user_message": "Unna yaar create panna?",
            "action": "answer",
            "step_idx": df["step_idx"],
        },
    )
    assert r_creator.status_code == 200
    dc = r_creator.json()
    assert dc["credit_cost"] == 0
    assert "Dhilip Kumar" in dc["reply"]
    assert "average college student" in dc["reply"].lower()

    # Creator memory also works in English Study mode
    r_en = client.post(
        "/api/tutor/start",
        json={"question": "Who created you?", "mode": "learn", "level": "beginner", "language": "en"},
    )
    assert r_en.status_code == 200
    assert "Dhilip Kumar" in r_en.json()["reply"]
    assert "average college student" in r_en.json()["reply"].lower()


def test_document_upload_and_diagram_generation():
    import base64
    import io
    import zipfile

    # 1. Plain text document upload extracts text, costs 1 credit, and returns diagram
    txt_b64 = base64.b64encode(
        b"Ohm's Law states that voltage V equals current I multiplied by resistance R (V = I * R)."
    ).decode("ascii")
    r_txt = client.post(
        "/api/tutor/start",
        json={
            "question": "",
            "mode": "learn",
            "level": "beginner",
            "language": "en",
            "media": {
                "kind": "document",
                "mime_type": "text/plain",
                "data_base64": txt_b64,
                "filename": "ohms_law_notes.txt",
            },
        },
    )
    assert r_txt.status_code == 200
    dt = r_txt.json()
    assert dt["credit_cost"] == 1
    assert dt["subject"] == "Document Doubt"
    assert "ohms_law_notes.txt" in dt["reply"]
    assert "voltage" in dt["reply"].lower()
    assert dt["diagram"] is not None
    assert len(dt["diagram"]["nodes"]) >= 2

    # 2. PDF upload costs 1 credit and returns diagram
    pdf_b64 = base64.b64encode(b"%PDF-1.4\n%fake-pdf-content\n").decode("ascii")
    r_pdf = client.post(
        "/api/tutor/start",
        json={
            "question": "Summarize this chapter",
            "mode": "explain",
            "level": "beginner",
            "language": "tanglish",
            "media": {
                "kind": "document",
                "mime_type": "application/pdf",
                "data_base64": pdf_b64,
                "filename": "unit1_physics.pdf",
            },
        },
    )
    assert r_pdf.status_code == 200
    dp = r_pdf.json()
    assert dp["credit_cost"] == 1
    assert dp["diagram"] is not None
    assert "unit1_physics.pdf" in dp["reply"]

    # 3. DOCX extraction helper parses word/document.xml cleanly
    from app.document_utils import extract_document_text
    from app.schemas import MediaAttachment

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr(
            "word/document.xml",
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            "<w:body><w:p><w:r><w:t>Hello from DOCX notes!</w:t></w:r></w:p></w:body></w:document>",
        )
    docx_b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    att = MediaAttachment(
        kind="document",
        mime_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        data_base64=docx_b64,
        filename="chapter1.docx",
    )
    assert "Hello from DOCX notes!" in extract_document_text(att)

    # 4. End session returns summary diagram
    end = client.post(
        "/api/tutor/message",
        json={
            "question": "What is photosynthesis?",
            "topic": "Photosynthesis",
            "subject": "Biology",
            "mode": "learn",
            "level": "beginner",
            "language": "en",
            "action": "end",
            "understanding_score": 88,
            "concepts_covered": ["Energy Source", "Raw Materials"],
        },
    )
    assert end.status_code == 200
    ed = end.json()
    assert ed["summary"]["diagram"] is not None
    assert ed["diagram"] is not None
    assert ed["summary"]["diagram"]["style"] == "cycle"
