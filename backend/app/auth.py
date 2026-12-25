from __future__ import annotations

import logging
from typing import Any

import httpx
from fastapi import Depends, Header, HTTPException

from app.config import Settings, get_settings
from app.storage import get_store

logger = logging.getLogger("socratic.auth")


async def verify_supabase_token(settings: Settings, token: str) -> tuple[dict[str, Any] | None, str]:
    if not settings.supabase_configured:
        return None, "supabase_not_configured"
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            res = await client.get(
                f"{settings.supabase_url}/auth/v1/user",
                headers={
                    "apikey": settings.supabase_anon_key,
                    "Authorization": f"Bearer {token}",
                },
            )
        if res.status_code != 200:
            try:
                body = res.json()
                err = body.get("error_code") or body.get("message") or body.get("msg") or f"http_{res.status_code}"
            except Exception:
                err = f"http_{res.status_code}"
            logger.warning("Supabase token check failed: status=%s err=%s", res.status_code, err)
            return None, f"supabase_{res.status_code}:{err}"
        user = res.json()
        if not user.get("id"):
            return None, "supabase_missing_user_id"
        meta = user.get("user_metadata") or {}
        return {
            "id": user["id"],
            "email": user.get("email") or "",
            "display_name": meta.get("display_name") or user.get("email") or "Student",
            "auth_mode": "supabase",
        }, "ok"
    except Exception as exc:
        logger.warning("Supabase token verification exception: %s", type(exc).__name__)
        return None, f"supabase_exc:{type(exc).__name__}"


async def get_optional_user(
    authorization: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any] | None:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization[7:].strip()
    if not token:
        return None
    if settings.supabase_configured:
        user, _ = await verify_supabase_token(settings, token)
        if user:
            return user
    if not settings.require_supabase_auth:
        store = get_store(settings)
        return store.get_user_by_token(token)
    return None


async def verify_request_user(
    authorization: str | None,
    settings: Settings,
) -> tuple[dict[str, Any] | None, str]:
    if not authorization or not authorization.startswith("Bearer "):
        return None, "missing_bearer_header"
    token = authorization[7:].strip()
    if not token:
        return None, "empty_bearer_token"
    if settings.supabase_configured:
        user, reason = await verify_supabase_token(settings, token)
        if user:
            return user, reason
        if settings.require_supabase_auth:
            return None, reason
    if not settings.require_supabase_auth:
        store = get_store(settings)
        local_user = store.get_user_by_token(token)
        if local_user:
            return local_user, "ok_local"
    return None, "invalid_token"


async def require_user(
    user: dict[str, Any] | None = Depends(get_optional_user),
) -> dict[str, Any]:
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required. Please log in.")
    return user
