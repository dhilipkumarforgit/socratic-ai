from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _normalize_supabase_url(raw: str) -> str:
    val = raw.strip().strip('"').strip("'").rstrip("/")
    if not val:
        return ""
    val = val.replace("nxjgracsnhpdmuvyqvlm", "nxjgracsmhpdmuvyqvlm")
    if not val.startswith(("http://", "https://")):
        if "." not in val and "/" not in val:
            val = f"{val}.supabase.co"
        val = f"https://{val}"
    return val


@dataclass(frozen=True)
class Settings:
    ai_provider: str = os.getenv("AI_PROVIDER", "auto").strip().lower()
    # Gemini Flash-Lite gives the best free-tier rate limits & supports text + image + audio natively
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "").strip()
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite").strip() or "gemini-3.1-flash-lite"
    # Optional Groq free-tier backup for extra zero-cost reliability
    groq_api_key: str = os.getenv("GROQ_API_KEY", "").strip()
    groq_model: str = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip() or "openai/gpt-oss-120b"
    # Optional OpenAI API support
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "").strip()
    openai_model: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini"
    # Supabase Auth & Postgres
    supabase_url: str = _normalize_supabase_url(os.getenv("SUPABASE_URL", ""))
    supabase_anon_key: str = os.getenv("SUPABASE_ANON_KEY", "").strip().strip('"').strip("'")
    # Local SQLite fallback DB (used when Supabase is not configured)
    local_db_path: str = os.getenv("LOCAL_DB_PATH", str(BASE_DIR / "data" / "socratic_local.db"))
    local_auth_secret: str = os.getenv("LOCAL_AUTH_SECRET", "").strip() or secrets.token_hex(32)
    require_supabase_auth: bool = os.getenv("REQUIRE_SUPABASE_AUTH", "false").strip().lower() == "true"
    # Chats are FREE; generous anti-spam rate limit protects backend availability
    rate_limit_per_minute: int = max(1, int(os.getenv("RATE_LIMIT_PER_MINUTE", "20")))
    rate_limit_per_day: int = max(20, int(os.getenv("RATE_LIMIT_PER_DAY", "500")))
    # Daily free Analysis credits (used for Image Doubt, Voice Audio, Check Me & Mastery Summary)
    analysis_credits_per_day: int = max(1, int(os.getenv("ANALYSIS_CREDITS_PER_DAY", "10")))
    cors_origins: list[str] = field(
        default_factory=lambda: [
            origin.strip()
            for origin in os.getenv(
                "CORS_ORIGINS",
                "http://localhost:5173,http://localhost:3000,http://localhost:4173,capacitor://localhost,http://localhost",
            ).split(",")
            if origin.strip()
        ]
    )

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key)

    @property
    def groq_configured(self) -> bool:
        return bool(self.groq_api_key)

    @property
    def openai_configured(self) -> bool:
        return bool(self.openai_api_key)

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_anon_key)

    @property
    def active_provider(self) -> str:
        if self.ai_provider == "gemini":
            return "gemini" if self.gemini_configured else "local_fallback"
        if self.ai_provider == "groq":
            return "groq" if self.groq_configured else "local_fallback"
        if self.ai_provider == "openai":
            return "openai" if self.openai_configured else "local_fallback"
        if self.ai_provider == "local":
            return "local_fallback"
        if self.gemini_configured:
            return "gemini"
        if self.groq_configured:
            return "groq"
        if self.openai_configured:
            return "openai"
        return "local_fallback"


def get_settings() -> Settings:
    return Settings()
