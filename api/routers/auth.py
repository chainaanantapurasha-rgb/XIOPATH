"""
XIOPATH — Authentication Router
==================================
Handles user signup, login, and JWT token management.
Security hardened: env-based secrets, password validation, structured responses.
"""
from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel, field_validator
import jwt
import uuid
import datetime
import bcrypt
import os
from sqlalchemy import text

router = APIRouter()

# ─── Security: Load secret from environment ──────────────────
SECRET_KEY = os.environ.get("XIOPATH_JWT_SECRET", "xiopath-dev-secret-change-in-production")
# C9 Fix: Fail hard on default secrets in production
if SECRET_KEY == "xiopath-dev-secret-change-in-production" and os.environ.get("XIOPATH_ENV") == "production":
    raise RuntimeError("CRITICAL: XIOPATH_JWT_SECRET must be set in production. Refusing to start with default secret.")
ALGORITHM = "HS256"
TOKEN_EXPIRY_DAYS = 7


class AuthRequest(BaseModel):
    username: str
    password: str
    role: str = 'client'

    @field_validator('username')
    @classmethod
    def validate_username(cls, v):
        v = v.strip()
        if len(v) < 3:
            raise ValueError('Username must be at least 3 characters')
        if len(v) > 50:
            raise ValueError('Username must be at most 50 characters')
        if not v.isalnum() and '_' not in v:
            raise ValueError('Username can only contain letters, numbers, and underscores')
        return v

    @field_validator('password')
    @classmethod
    def validate_password(cls, v):
        if len(v) < 8:
            raise ValueError('Password must be at least 8 characters')
        if len(v) > 128:
            raise ValueError('Password must be at most 128 characters')
        return v

    @field_validator('role')
    @classmethod
    def validate_role(cls, v):
        if v not in ('client', 'admin'):
            raise ValueError('Role must be either "client" or "admin"')
        return v


@router.post("/signup")
async def signup(req: AuthRequest, request: Request):
    """Create a new user account with password hashing."""
    db = request.app.state.db
    with db.SessionLocal() as session:
        existing = session.execute(
            text("SELECT id FROM users WHERE username = :u"),
            {"u": req.username}
        ).fetchone()
        if existing:
            raise HTTPException(status_code=400, detail="Username already exists")

        user_id = str(uuid.uuid4())
        password_bytes = req.password.encode('utf-8')
        password_hash = bcrypt.hashpw(password_bytes, bcrypt.gensalt()).decode('utf-8')

        session.execute(
            text("INSERT INTO users (id, username, password_hash, role) VALUES (:id, :u, :p, :r)"),
            {"id": user_id, "u": req.username, "p": password_hash, "r": req.role}
        )
        session.commit()
        return {"status": "success", "message": "User created successfully"}


@router.post("/login")
async def login(req: AuthRequest, request: Request):
    """Authenticate user and return JWT token."""
    db = request.app.state.db
    with db.SessionLocal() as session:
        user = session.execute(
            text("SELECT * FROM users WHERE username = :u"),
            {"u": req.username}
        ).fetchone()

        if not user or not bcrypt.checkpw(req.password.encode('utf-8'), user.password_hash.encode('utf-8')):
            raise HTTPException(status_code=401, detail="Invalid credentials")

        payload = {
            "sub": user.id,
            "role": user.role,
            "exp": datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=TOKEN_EXPIRY_DAYS)
        }
        token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

        return {
            "status": "success",
            "token": token,
            "role": user.role,
            "username": user.username,
            "sub": user.id,
        }


@router.get("/me")
async def get_current_user_info(request: Request, user: dict = Depends(lambda request: get_current_user(request))):
    """Return the current authenticated user's info."""
    return {
        "id": user.get("sub"),
        "role": user.get("role"),
    }


def get_current_user(request: Request):
    """Extract and validate JWT token from Authorization header."""
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")

    token = auth_header.split(" ")[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# C6 Fix: Admin-only dependency (was referenced but never defined)
def require_admin(request: Request):
    """Dependency that requires the user to have admin role."""
    user = get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin privileges required")
    return user
