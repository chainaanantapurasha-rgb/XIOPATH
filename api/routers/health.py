"""
XIOPATH — Health Check Router
================================
Provides basic and deep health check endpoints for monitoring.
"""
from fastapi import APIRouter, Request
import time

router = APIRouter(prefix="/health", tags=["Health"])

_start_time = time.time()


@router.get("")
async def health_check():
    """Basic health check — returns OK if the API is responding."""
    return {
        "status": "healthy",
        "service": "xiopath-api",
        "uptime_seconds": round(time.time() - _start_time, 1),
    }


@router.get("/deep")
async def deep_health_check(request: Request):
    """
    Deep health check — validates connectivity to all subsystems:
    - Database (SQLite/PostgreSQL)
    - Vector Store (ChromaDB)
    - Secret Manager
    """
    checks = {}

    # Database check
    try:
        db = request.app.state.db
        if db and hasattr(db, 'SessionLocal'):
            from sqlalchemy import text
            with db.SessionLocal() as session:
                session.execute(text("SELECT 1"))
            checks["database"] = {"status": "healthy", "type": "sqlite"}
        else:
            checks["database"] = {"status": "not_configured"}
    except Exception as e:
        checks["database"] = {"status": "unhealthy", "error": str(e)}

    # ChromaDB check
    try:
        chroma = request.app.state.chroma_client
        if chroma:
            chroma.heartbeat()
            checks["vector_store"] = {"status": "healthy", "type": "chromadb"}
        else:
            checks["vector_store"] = {"status": "not_configured"}
    except Exception as e:
        checks["vector_store"] = {"status": "unhealthy", "error": str(e)}

    # Secret Manager check
    try:
        sm = request.app.state.secret_manager
        if sm:
            sm.list_keys()  # Simple read test
            checks["secret_manager"] = {"status": "healthy"}
        else:
            checks["secret_manager"] = {"status": "not_configured"}
    except Exception as e:
        checks["secret_manager"] = {"status": "unhealthy", "error": str(e)}

    # Overall status
    all_healthy = all(
        c.get("status") in ("healthy", "not_configured")
        for c in checks.values()
    )

    return {
        "status": "healthy" if all_healthy else "degraded",
        "service": "xiopath-api",
        "uptime_seconds": round(time.time() - _start_time, 1),
        "checks": checks,
    }
