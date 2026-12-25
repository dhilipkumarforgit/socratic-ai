from __future__ import annotations

from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from app.auth import require_user, verify_request_user
from app.config import Settings, get_settings
from app.rate_limit import tutor_rate_limiter
from app.schemas import (
    AuthResponse,
    HealthResponse,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    SessionUpsertRequest,
    TutorMessageRequest,
    TutorResponse,
    TutorStartRequest,
    UserProfileOut,
)
from app.storage import get_store
from app.tutor_service import handle_tutor_message, start_tutor_session

settings = get_settings()

app = FastAPI(
    title="Socratic AI Backend API",
    version="1.0.0",
    description=(
        "FastAPI backend for Socratic AI — adaptive multilingual tutoring powered by "
        "Gemini Flash-Lite (with Groq free backup, OpenAI option, and local fallback), "
        "per-user rate limiting, and Supabase Auth / Postgres."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _enforce_rate_limit(request: Request, cfg: Settings, user: dict[str, Any] | None) -> None:
    if user and user.get("id"):
        key = f"user:{user['id']}"
    else:
        forwarded = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
        client_ip = forwarded or (request.client.host if request.client else "unknown")
        key = f"ip:{client_ip}"
    result = tutor_rate_limiter.check(key, cfg.rate_limit_per_minute, cfg.rate_limit_per_day)
    if not result.allowed:
        raise HTTPException(
            status_code=429,
            detail=result.reason,
            headers={"Retry-After": str(result.retry_after_seconds)},
        )


def _supabase_key_format(key: str) -> str:
    if not key:
        return "missing"
    if key.startswith("sb_publishable_"):
        return "sb_publishable"
    if key.startswith("sb_secret_"):
        return "sb_secret_warning"
    if key.startswith("eyJ"):
        return "jwt_legacy"
    return "unknown"


@app.get("/health", response_model=HealthResponse, tags=["System"])
async def health(cfg: Settings = Depends(get_settings)) -> HealthResponse:
    from urllib.parse import urlparse

    host = urlparse(cfg.supabase_url).netloc if cfg.supabase_url else ""
    return HealthResponse(
        active_provider=cfg.active_provider,
        gemini_configured=cfg.gemini_configured,
        groq_configured=cfg.groq_configured,
        openai_configured=cfg.openai_configured,
        supabase_configured=cfg.supabase_configured,
        supabase_host=host,
        supabase_key_format=_supabase_key_format(cfg.supabase_anon_key),
        auth_mode="supabase" if cfg.supabase_configured else "local_demo",
        rate_limit_per_minute=cfg.rate_limit_per_minute,
        rate_limit_per_day=cfg.rate_limit_per_day,
    )


# --- Local Student Auth (used only when Supabase isn't configured yet) ---

@app.post("/api/auth/register", response_model=AuthResponse, tags=["Auth (Local Mode)"])
async def register_local(req: RegisterRequest, cfg: Settings = Depends(get_settings)) -> AuthResponse:
    if cfg.require_supabase_auth:
        raise HTTPException(status_code=403, detail="Use Supabase Auth to create an account.")
    store = get_store(cfg)
    try:
        token, user = store.register_user(req.email, req.password, req.display_name)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return AuthResponse(token=token, user=UserProfileOut(**user), auth_mode="local_demo")


@app.post("/api/auth/login", response_model=AuthResponse, tags=["Auth (Local Mode)"])
async def login_local(req: LoginRequest, cfg: Settings = Depends(get_settings)) -> AuthResponse:
    if cfg.require_supabase_auth:
        raise HTTPException(status_code=403, detail="Use Supabase Auth to sign in.")
    store = get_store(cfg)
    try:
        token, user = store.login_user(req.email, req.password)
    except PermissionError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    return AuthResponse(token=token, user=UserProfileOut(**user), auth_mode="local_demo")


@app.get("/api/auth/me", response_model=UserProfileOut, tags=["Auth (Local Mode)"])
async def auth_me(user: dict[str, Any] = Depends(require_user)) -> UserProfileOut:
    return UserProfileOut(**{
        "id": user["id"],
        "email": user.get("email", ""),
        "display_name": user.get("display_name", "Student"),
        "lang": user.get("lang", "en"),
        "level": user.get("level", "beginner"),
        "theme": user.get("theme", "dark"),
        "auth_mode": user.get("auth_mode", "local_demo"),
    })


@app.post("/api/auth/logout", tags=["Auth (Local Mode)"])
async def logout_local(
    authorization: str | None = Header(default=None),
    cfg: Settings = Depends(get_settings),
) -> dict[str, bool]:
    if authorization and authorization.startswith("Bearer "):
        get_store(cfg).logout_token(authorization[7:].strip())
    return {"ok": True}


# --- Socratic AI Tutor Brain ---

@app.post("/api/tutor/start", response_model=TutorResponse, tags=["Socratic Tutor"])
async def tutor_start(
    req: TutorStartRequest,
    request: Request,
    authorization: str | None = Header(default=None),
    cfg: Settings = Depends(get_settings),
) -> TutorResponse:
    user, reason = await verify_request_user(authorization, cfg)
    if cfg.require_supabase_auth and not user:
        raise HTTPException(status_code=401, detail=f"Authentication required ({reason}).")
    _enforce_rate_limit(request, cfg, user)
    return await start_tutor_session(cfg, req)


@app.post("/api/tutor/message", response_model=TutorResponse, tags=["Socratic Tutor"])
async def tutor_message(
    req: TutorMessageRequest,
    request: Request,
    authorization: str | None = Header(default=None),
    cfg: Settings = Depends(get_settings),
) -> TutorResponse:
    user, reason = await verify_request_user(authorization, cfg)
    if cfg.require_supabase_auth and not user:
        raise HTTPException(status_code=401, detail=f"Authentication required ({reason}).")
    if req.action != "end":
        _enforce_rate_limit(request, cfg, user)
    return await handle_tutor_message(cfg, req)


# --- Persistent Profile & Sessions (local SQLite fallback; isolated per user_id) ---

@app.get("/api/profile", tags=["Profile & Progress"])
async def get_profile(
    user: dict[str, Any] = Depends(require_user),
    cfg: Settings = Depends(get_settings),
) -> dict[str, Any]:
    return get_store(cfg).get_profile_stats(user["id"])


@app.put("/api/profile", tags=["Profile & Progress"])
async def update_profile(
    req: ProfileUpdateRequest,
    user: dict[str, Any] = Depends(require_user),
    cfg: Settings = Depends(get_settings),
) -> dict[str, Any]:
    return get_store(cfg).update_profile(user["id"], req.model_dump(exclude_none=True))


@app.get("/api/sessions", tags=["Learning Sessions"])
async def list_sessions(
    user: dict[str, Any] = Depends(require_user),
    cfg: Settings = Depends(get_settings),
) -> dict[str, Any]:
    return {"sessions": get_store(cfg).list_sessions(user["id"])}


@app.get("/api/sessions/{session_id}", tags=["Learning Sessions"])
async def get_session(
    session_id: str,
    user: dict[str, Any] = Depends(require_user),
    cfg: Settings = Depends(get_settings),
) -> dict[str, Any]:
    item = get_store(cfg).get_session(user["id"], session_id)
    if not item:
        raise HTTPException(status_code=404, detail="Session not found.")
    return item


@app.put("/api/sessions/{session_id}", tags=["Learning Sessions"])
async def save_session(
    session_id: str,
    req: SessionUpsertRequest,
    user: dict[str, Any] = Depends(require_user),
    cfg: Settings = Depends(get_settings),
) -> dict[str, Any]:
    try:
        return get_store(cfg).upsert_session(user["id"], session_id, req.model_dump())
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


@app.delete("/api/sessions/{session_id}", tags=["Learning Sessions"])
async def delete_session(
    session_id: str,
    user: dict[str, Any] = Depends(require_user),
    cfg: Settings = Depends(get_settings),
) -> dict[str, bool]:
    deleted = get_store(cfg).delete_session(user["id"], session_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Session not found.")
    return {"ok": True}


@app.delete("/api/sessions", tags=["Learning Sessions"])
async def clear_sessions(
    user: dict[str, Any] = Depends(require_user),
    cfg: Settings = Depends(get_settings),
) -> dict[str, bool]:
    get_store(cfg).clear_sessions(user["id"])
    return {"ok": True}
