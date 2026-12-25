from __future__ import annotations

from typing import Any

import httpx
from fastapi import Depends, Header, HTTPException

from app.config import Settings, get_settings
from app.storage import get_store


async def verify_supabase_token(settings: Settings, token: str) -> dict[str, Any] | None:
    if not settings.supabase_configured:
        return None
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(
                f"{settings.supabase_url}/auth/v1/user",
                headers={
                    "apikey": settings.supabase_anon_key,
                    "Authorization": f"Bearer {token}",
                },
            )
        if res.status_code != 200:
            return None
        user = res.json()
        if not user.get("id"):
            return None
        meta = user.get("user_metadata") or {}
        return {
            "id": user["id"],
            "email": user.get("email") or "",
            "display_name": meta.get("display_name") or user.get("email") or "Student",
            "auth_mode": "supabase",
        }
    except Exception:
        return None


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
        user = await verify_supabase_token(settings, token)
        if user:
            return user
    if not settings.require_supabase_auth:
        store = get_store(settings)
        return store.get_user_by_token(token)
    return None


async def require_user(
    user: dict[str, Any] | None = Depends(get_optional_user),
) -> dict[str, Any]:
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required. Please log in.")
    return user
