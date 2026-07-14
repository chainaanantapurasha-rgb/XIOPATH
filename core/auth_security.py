"""Canonical JWT configuration, issuance, and verification for XIOPATH."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import os
import uuid

import jwt


_ALLOWED_ENVIRONMENTS = frozenset({"development", "test", "production"})
_DEVELOPMENT_SECRET = "xiopath-dev-secret-change-in-production"
_MIN_SECRET_LENGTH = 32


@dataclass(frozen=True)
class AuthSettings:
    environment: str
    secret: str
    algorithm: str = "HS256"
    issuer: str = "xiopath-api"
    audience: str = "xiopath-web"
    access_token_minutes: int = 60


def load_auth_settings() -> AuthSettings:
    """Load and validate the single supported authentication configuration."""
    environment = os.environ.get("XIOPATH_ENV", "development").strip().lower()
    if environment not in _ALLOWED_ENVIRONMENTS:
        allowed = ", ".join(sorted(_ALLOWED_ENVIRONMENTS))
        raise RuntimeError(f"XIOPATH_ENV must be one of: {allowed}")

    configured_secret = os.environ.get("XIOPATH_JWT_SECRET", "").strip()
    secret = configured_secret or (_DEVELOPMENT_SECRET if environment == "development" else "")

    if not secret:
        raise RuntimeError(f"XIOPATH_JWT_SECRET must be set when XIOPATH_ENV={environment}")
    if environment == "production" and (
        secret == _DEVELOPMENT_SECRET or len(secret) < _MIN_SECRET_LENGTH
    ):
        raise RuntimeError(
            "XIOPATH_JWT_SECRET must be a non-default secret of at least "
            f"{_MIN_SECRET_LENGTH} characters in production"
        )

    return AuthSettings(environment=environment, secret=secret)


def build_access_token(
    settings: AuthSettings,
    *,
    subject: str,
    role: str,
    username: str | None = None,
    auth_id: str | None = None,
    token_type: str = "access",
) -> str:
    """Issue a short-lived JWT that conforms to the platform identity contract."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": subject,
        "role": role,
        "iss": settings.issuer,
        "aud": settings.audience,
        "iat": now,
        "nbf": now,
        "exp": now + timedelta(minutes=settings.access_token_minutes),
        "jti": str(uuid.uuid4()),
        "token_type": token_type,
    }
    if username:
        payload["username"] = username
    if auth_id:
        payload["auth_id"] = auth_id
    return jwt.encode(payload, settings.secret, algorithm=settings.algorithm)


def decode_access_token(settings: AuthSettings, token: str) -> dict:
    """Verify signature, registered claims, identity claims, issuer, and audience."""
    payload = jwt.decode(
        token,
        settings.secret,
        algorithms=[settings.algorithm],
        issuer=settings.issuer,
        audience=settings.audience,
        options={
            "require": ["exp", "sub", "role", "iss", "aud", "iat", "nbf", "jti"],
        },
    )
    if not isinstance(payload.get("sub"), str) or not payload["sub"].strip():
        raise jwt.InvalidTokenError("Token subject must be a non-empty string")
    if not isinstance(payload.get("role"), str) or not payload["role"].strip():
        raise jwt.InvalidTokenError("Token role must be a non-empty string")
    return payload
