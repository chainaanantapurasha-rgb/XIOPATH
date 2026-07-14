import datetime
import importlib
from types import SimpleNamespace

import jwt
import pytest
from fastapi import HTTPException
from pydantic import ValidationError


@pytest.fixture()
def auth_module(monkeypatch):
    monkeypatch.setenv("XIOPATH_ENV", "test")
    monkeypatch.setenv("XIOPATH_JWT_SECRET", "test-secret-that-is-long-enough-for-ci-only")
    import api.routers.auth as auth

    return importlib.reload(auth)


def test_public_signup_schema_rejects_role(auth_module):
    with pytest.raises(ValidationError):
        auth_module.SignupRequest(
            username="normal_user",
            password="correct-horse-battery-staple",
            role="admin",
        )


def test_login_schema_rejects_privilege_claims(auth_module):
    with pytest.raises(ValidationError):
        auth_module.LoginRequest(
            username="normal_user",
            password="correct-horse-battery-staple",
            role="admin",
        )


def test_username_validation_rejects_punctuation(auth_module):
    with pytest.raises(ValidationError):
        auth_module.SignupRequest(username="invalid-name", password="long-enough-password")


def test_production_rejects_default_secret(monkeypatch):
    monkeypatch.setenv("XIOPATH_ENV", "production")
    monkeypatch.delenv("XIOPATH_JWT_SECRET", raising=False)

    import api.routers.auth as auth

    with pytest.raises(RuntimeError, match="XIOPATH_JWT_SECRET"):
        importlib.reload(auth)

    monkeypatch.setenv("XIOPATH_ENV", "test")
    monkeypatch.setenv("XIOPATH_JWT_SECRET", "test-secret-that-is-long-enough-for-ci-only")
    importlib.reload(auth)


def _request_with_token(token: str):
    return SimpleNamespace(headers={"Authorization": f"Bearer {token}"})


def _assert_unauthorized(auth_module, token: str):
    with pytest.raises(HTTPException) as exc:
        auth_module.get_current_user(_request_with_token(token))
    assert exc.value.status_code == 401


def test_access_token_contains_and_verifies_required_claims(auth_module):
    token = auth_module._build_access_token(
        subject="actor-1", role="client", username="normal_user"
    )

    payload = auth_module.get_current_user(_request_with_token(token))

    assert payload["sub"] == "actor-1"
    assert payload["role"] == "client"
    assert payload["iss"] == auth_module.TOKEN_ISSUER
    assert payload["aud"] == auth_module.TOKEN_AUDIENCE
    assert {"exp", "iat", "nbf", "jti"}.issubset(payload)


def test_token_with_wrong_issuer_is_rejected(auth_module):
    now = datetime.datetime.now(datetime.timezone.utc)
    token = jwt.encode(
        {
            "sub": "actor-1", "role": "client", "iss": "other-api",
            "aud": auth_module.TOKEN_AUDIENCE, "iat": now, "nbf": now,
            "exp": now + datetime.timedelta(minutes=5), "jti": "issuer-test",
        },
        auth_module.SECRET_KEY,
        algorithm=auth_module.ALGORITHM,
    )
    _assert_unauthorized(auth_module, token)


def test_token_with_wrong_audience_is_rejected(auth_module):
    now = datetime.datetime.now(datetime.timezone.utc)
    token = jwt.encode(
        {
            "sub": "actor-1", "role": "client", "iss": auth_module.TOKEN_ISSUER,
            "aud": "other-client", "iat": now, "nbf": now,
            "exp": now + datetime.timedelta(minutes=5), "jti": "audience-test",
        },
        auth_module.SECRET_KEY,
        algorithm=auth_module.ALGORITHM,
    )
    _assert_unauthorized(auth_module, token)


def test_expired_token_is_rejected(auth_module):
    now = datetime.datetime.now(datetime.timezone.utc)
    token = jwt.encode(
        {
            "sub": "actor-1", "role": "client", "iss": auth_module.TOKEN_ISSUER,
            "aud": auth_module.TOKEN_AUDIENCE, "iat": now - datetime.timedelta(minutes=2),
            "nbf": now - datetime.timedelta(minutes=2),
            "exp": now - datetime.timedelta(minutes=1), "jti": "expired-test",
        },
        auth_module.SECRET_KEY,
        algorithm=auth_module.ALGORITHM,
    )
    _assert_unauthorized(auth_module, token)


def test_token_missing_required_claim_is_rejected(auth_module):
    now = datetime.datetime.now(datetime.timezone.utc)
    token = jwt.encode(
        {
            "sub": "actor-1", "role": "client", "iss": auth_module.TOKEN_ISSUER,
            "aud": auth_module.TOKEN_AUDIENCE, "iat": now, "nbf": now,
            "exp": now + datetime.timedelta(minutes=5),
        },
        auth_module.SECRET_KEY,
        algorithm=auth_module.ALGORITHM,
    )
    _assert_unauthorized(auth_module, token)


@pytest.mark.parametrize("header", ["", "Basic abc", "Bearer", "Bearer ", "Bearer one two"])
def test_malformed_authorization_headers_are_rejected(auth_module, header):
    request = SimpleNamespace(headers={"Authorization": header})
    with pytest.raises(HTTPException) as exc:
        auth_module.get_current_user(request)
    assert exc.value.status_code == 401


def test_production_rejects_weak_secret(monkeypatch):
    monkeypatch.setenv("XIOPATH_ENV", "production")
    monkeypatch.setenv("XIOPATH_JWT_SECRET", "too-short")
    import api.routers.auth as auth

    with pytest.raises(RuntimeError, match="at least 32 characters"):
        importlib.reload(auth)

    monkeypatch.setenv("XIOPATH_ENV", "test")
    monkeypatch.setenv("XIOPATH_JWT_SECRET", "test-secret-that-is-long-enough-for-ci-only")
    importlib.reload(auth)
