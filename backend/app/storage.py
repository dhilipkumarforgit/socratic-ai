from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import sqlite3
import time
import uuid
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from app.config import Settings


class LocalStore:
    """Persistent SQLite storage used for local student mode before Supabase credentials are wired.
    Passwords are ALWAYS hashed with per-user random salt + scrypt. Never stored in plaintext.
    """

    def __init__(self, db_path: str, auth_secret: str) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.auth_secret = auth_secret.encode("utf-8")
        self._init_db()

    @contextmanager
    def _conn(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    def _init_db(self) -> None:
        with self._conn() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    email TEXT UNIQUE NOT NULL,
                    display_name TEXT NOT NULL,
                    password_hash TEXT NOT NULL,
                    lang TEXT NOT NULL DEFAULT 'en',
                    level TEXT NOT NULL DEFAULT 'beginner',
                    theme TEXT NOT NULL DEFAULT 'dark',
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS tokens (
                    token_hash TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
                CREATE TABLE IF NOT EXISTS learning_sessions (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    topic TEXT NOT NULL DEFAULT '',
                    subject TEXT NOT NULL DEFAULT 'General',
                    question TEXT NOT NULL DEFAULT '',
                    mode TEXT NOT NULL DEFAULT 'learn',
                    completed INTEGER NOT NULL DEFAULT 0,
                    hints_used INTEGER NOT NULL DEFAULT 0,
                    understanding_score INTEGER NOT NULL DEFAULT 0,
                    weak_concepts TEXT NOT NULL DEFAULT '[]',
                    messages TEXT NOT NULL DEFAULT '[]',
                    tutor_state TEXT,
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
                CREATE INDEX IF NOT EXISTS idx_sessions_user_updated
                    ON learning_sessions(user_id, updated_at DESC);
                """
            )

    @staticmethod
    def _hash_password(password: str, salt: bytes | None = None) -> str:
        salt = salt or secrets.token_bytes(16)
        dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1)
        return f"{salt.hex()}:{dk.hex()}"

    @staticmethod
    def _verify_password(password: str, stored: str) -> bool:
        try:
            salt_hex, dk_hex = stored.split(":", 1)
            candidate = hashlib.scrypt(
                password.encode("utf-8"), salt=bytes.fromhex(salt_hex), n=2**14, r=8, p=1
            )
            return hmac.compare_digest(candidate.hex(), dk_hex)
        except Exception:
            return False

    def _hash_token(self, token: str) -> str:
        return hmac.new(self.auth_secret, token.encode("utf-8"), hashlib.sha256).hexdigest()

    def register_user(self, email: str, password: str, display_name: str) -> tuple[str, dict[str, Any]]:
        norm_email = email.strip().lower()
        now = time.time()
        user_id = str(uuid.uuid4())
        pw_hash = self._hash_password(password)
        clean_name = display_name.strip() or norm_email.split("@")[0]
        with self._conn() as conn:
            existing = conn.execute("SELECT id FROM users WHERE email = ?", (norm_email,)).fetchone()
            if existing:
                raise ValueError("An account with this email already exists.")
            conn.execute(
                """
                INSERT INTO users (id, email, display_name, password_hash, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (user_id, norm_email, clean_name, pw_hash, now, now),
            )
            token = secrets.token_urlsafe(32)
            conn.execute(
                "INSERT INTO tokens (token_hash, user_id, created_at) VALUES (?, ?, ?)",
                (self._hash_token(token), user_id, now),
            )
        return token, {
            "id": user_id,
            "email": norm_email,
            "display_name": clean_name,
            "lang": "en",
            "level": "beginner",
            "theme": "dark",
            "auth_mode": "local_demo",
        }

    def login_user(self, email: str, password: str) -> tuple[str, dict[str, Any]]:
        norm_email = email.strip().lower()
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (norm_email,)).fetchone()
            if not row or not self._verify_password(password, row["password_hash"]):
                raise PermissionError("Invalid email or password.")
            token = secrets.token_urlsafe(32)
            conn.execute(
                "INSERT INTO tokens (token_hash, user_id, created_at) VALUES (?, ?, ?)",
                (self._hash_token(token), row["id"], time.time()),
            )
        return token, {
            "id": row["id"],
            "email": row["email"],
            "display_name": row["display_name"],
            "lang": row["lang"],
            "level": row["level"],
            "theme": row["theme"],
            "auth_mode": "local_demo",
        }

    def get_user_by_token(self, token: str) -> dict[str, Any] | None:
        token_hash = self._hash_token(token)
        with self._conn() as conn:
            row = conn.execute(
                """
                SELECT u.* FROM tokens t
                JOIN users u ON u.id = t.user_id
                WHERE t.token_hash = ?
                """,
                (token_hash,),
            ).fetchone()
        if not row:
            return None
        return {
            "id": row["id"],
            "email": row["email"],
            "display_name": row["display_name"],
            "lang": row["lang"],
            "level": row["level"],
            "theme": row["theme"],
            "auth_mode": "local_demo",
        }

    def logout_token(self, token: str) -> None:
        with self._conn() as conn:
            conn.execute("DELETE FROM tokens WHERE token_hash = ?", (self._hash_token(token),))

    def get_profile_stats(self, user_id: str) -> dict[str, Any]:
        with self._conn() as conn:
            u = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            sessions = conn.execute(
                "SELECT completed, hints_used, understanding_score, weak_concepts FROM learning_sessions WHERE user_id = ?",
                (user_id,),
            ).fetchall()
        weak_counts: dict[str, int] = {}
        scores: list[int] = []
        completed_count = 0
        total_hints = 0
        for row in sessions:
            if row["completed"]:
                completed_count += 1
            total_hints += int(row["hints_used"] or 0)
            if row["understanding_score"]:
                scores.append(int(row["understanding_score"]))
            try:
                for wc in json.loads(row["weak_concepts"] or "[]"):
                    label = str(wc).strip()
                    if label:
                        weak_counts[label] = weak_counts.get(label, 0) + 1
            except Exception:
                pass
        top_weak = [k for k, _ in sorted(weak_counts.items(), key=lambda x: -x[1])[:8]]
        return {
            "id": user_id,
            "email": u["email"] if u else "",
            "display_name": u["display_name"] if u else "Student",
            "lang": u["lang"] if u else "en",
            "level": u["level"] if u else "beginner",
            "theme": u["theme"] if u else "dark",
            "weak_concepts": top_weak,
            "total_sessions": len(sessions),
            "completed_sessions": completed_count,
            "hints_used": total_hints,
            "avg_understanding": round(sum(scores) / len(scores)) if scores else 0,
        }

    def update_profile(self, user_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        allowed = {k: v for k, v in fields.items() if k in ("lang", "level", "theme", "display_name") and v is not None}
        if allowed:
            allowed["updated_at"] = time.time()
            cols = ", ".join(f"{k} = ?" for k in allowed)
            with self._conn() as conn:
                conn.execute(f"UPDATE users SET {cols} WHERE id = ?", (*allowed.values(), user_id))
        return self.get_profile_stats(user_id)

    def list_sessions(self, user_id: str, limit: int = 100) -> list[dict[str, Any]]:
        with self._conn() as conn:
            rows = conn.execute(
                """
                SELECT id, topic, subject, question, mode, completed, hints_used, understanding_score, weak_concepts, updated_at
                FROM learning_sessions
                WHERE user_id = ?
                ORDER BY updated_at DESC
                LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
        out = []
        for r in rows:
            out.append(
                {
                    "id": r["id"],
                    "topic": r["topic"],
                    "subject": r["subject"],
                    "question": r["question"],
                    "mode": r["mode"],
                    "completed": bool(r["completed"]),
                    "hintsUsed": int(r["hints_used"] or 0),
                    "understandingScore": int(r["understanding_score"] or 0),
                    "weakConcepts": json.loads(r["weak_concepts"] or "[]"),
                    "date": int(float(r["updated_at"]) * 1000),
                }
            )
        return out

    def get_session(self, user_id: str, session_id: str) -> dict[str, Any] | None:
        with self._conn() as conn:
            r = conn.execute(
                "SELECT * FROM learning_sessions WHERE id = ? AND user_id = ?",
                (session_id, user_id),
            ).fetchone()
        if not r:
            return None
        return {
            "id": r["id"],
            "topic": r["topic"],
            "subject": r["subject"],
            "question": r["question"],
            "mode": r["mode"],
            "completed": bool(r["completed"]),
            "hintsUsed": int(r["hints_used"] or 0),
            "understandingScore": int(r["understanding_score"] or 0),
            "weakConcepts": json.loads(r["weak_concepts"] or "[]"),
            "messages": json.loads(r["messages"] or "[]"),
            "tutorState": json.loads(r["tutor_state"]) if r["tutor_state"] else None,
            "date": int(float(r["updated_at"]) * 1000),
        }

    def upsert_session(self, user_id: str, session_id: str, data: dict[str, Any]) -> dict[str, Any]:
        now = time.time()
        with self._conn() as conn:
            existing = conn.execute(
                "SELECT user_id FROM learning_sessions WHERE id = ?",
                (session_id,),
            ).fetchone()
            if existing and existing["user_id"] != user_id:
                raise PermissionError("Cannot modify another student's session.")
            conn.execute(
                """
                INSERT INTO learning_sessions
                    (id, user_id, topic, subject, question, mode, completed, hints_used, understanding_score, weak_concepts, messages, tutor_state, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    topic = excluded.topic,
                    subject = excluded.subject,
                    question = excluded.question,
                    mode = excluded.mode,
                    completed = excluded.completed,
                    hints_used = excluded.hints_used,
                    understanding_score = excluded.understanding_score,
                    weak_concepts = excluded.weak_concepts,
                    messages = excluded.messages,
                    tutor_state = excluded.tutor_state,
                    updated_at = excluded.updated_at
                """,
                (
                    session_id,
                    user_id,
                    data.get("topic", ""),
                    data.get("subject", "General"),
                    data.get("question", ""),
                    data.get("mode", "learn"),
                    1 if data.get("completed") else 0,
                    int(data.get("hints_used", 0)),
                    int(data.get("understanding_score", 0)),
                    json.dumps(data.get("weak_concepts", [])),
                    json.dumps(data.get("messages", [])),
                    json.dumps(data.get("tutor_state")) if data.get("tutor_state") is not None else None,
                    now,
                    now,
                ),
            )
        return self.get_session(user_id, session_id) or {"id": session_id}

    def delete_session(self, user_id: str, session_id: str) -> bool:
        with self._conn() as conn:
            cur = conn.execute(
                "DELETE FROM learning_sessions WHERE id = ? AND user_id = ?",
                (session_id, user_id),
            )
            return cur.rowcount > 0

    def clear_sessions(self, user_id: str) -> None:
        with self._conn() as conn:
            conn.execute("DELETE FROM learning_sessions WHERE user_id = ?", (user_id,))


_STORE_INSTANCE: LocalStore | None = None


def get_store(settings: Settings) -> LocalStore:
    global _STORE_INSTANCE
    if _STORE_INSTANCE is None or str(_STORE_INSTANCE.db_path) != settings.local_db_path:
        _STORE_INSTANCE = LocalStore(settings.local_db_path, settings.local_auth_secret)
    return _STORE_INSTANCE
