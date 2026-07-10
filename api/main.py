from fastapi import FastAPI
from contextlib import asynccontextmanager

from core.database import DatabaseManager
from core.memory_manager import MemoryManager, ServerMemoryAPI
from core.secret_manager import SecretManager
from api.routers import memory, agent, vault, dlq, auth, seed, health, session, schedule, ws, admin
from api.routers import agents_v2, metrics, workflows, marketplace
from api.routers import plugins as plugins_router, actions as actions_router
from api.routers import sync as sync_router

# S.3: Structured logging (replaces logging.basicConfig)
from core.structured_logging import configure_logging, get_logger
configure_logging()
logger = get_logger("API_MAIN")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    
    # DB Fix: Auto-apply Alembic migrations so all tables exist on fresh installs.
    # This is idempotent — if already at head, it's a no-op.
    try:
        from alembic.config import Config
        from alembic import command
        alembic_cfg = Config("alembic.ini")
        command.upgrade(alembic_cfg, "head")
        logger.info("Alembic migrations applied successfully (at head).")
    except Exception as e:
        logger.warning(f"Alembic migration skipped (may not be configured): {e}")
    
    # Start the system memory manager which manages the sync_worker
    system_memory = MemoryManager(session_id="system_api", start_sync=True)
    db = system_memory.db
    chroma_client = system_memory.chroma_client
    server_api = ServerMemoryAPI(db)
    secret_manager = SecretManager()
    
    # Store heavy singletons globally
    app.state.db = db
    app.state.chroma_client = chroma_client
    app.state.server_api = server_api
    app.state.system_memory = system_memory # Keep alive for sync_worker
    app.state.secret_manager = secret_manager
    
    # O.5: Initialize ontology layer and seed foundational agents
    from core.ontology_ops import OntologyManager
    ontology = OntologyManager(db)
    try:
        ontology.seed_initial_agents()
    except Exception as e:
        logger.warning(f"Ontology seed skipped (tables may not exist yet): {e}")
    app.state.ontology = ontology
    
    # Store the WS connection manager for broadcasting from other routers
    app.state.ws_manager = ws.manager
    
    logger.info("FastAPI Backend started successfully.")
    yield
    # Shutdown
    logger.info("Shutting down FastAPI Backend...")
    if system_memory.sync_worker:
        system_memory.sync_worker.stop()

from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="XIOPATH API",
    description="Autonomous Browser Intelligence Platform — Federated Memory and Multi-Agent Orchestrator",
    version="2.0.0",
    lifespan=lifespan
)

# S.2: Tightened CORS — explicit methods and headers instead of wildcards
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000", "chrome-extension://*"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
)

# S.2: Security headers (CSP, X-Frame-Options, etc.)
from api.middleware.security_headers import SecurityHeadersMiddleware
app.add_middleware(SecurityHeadersMiddleware)

# S.1: Request size limit (5 MB default)
from api.middleware.request_size import RequestSizeLimitMiddleware
app.add_middleware(RequestSizeLimitMiddleware)

# S.3: Request context (X-Request-ID correlation)
from api.middleware.request_context import RequestContextMiddleware
app.add_middleware(RequestContextMiddleware)

# S.4: Metrics collector (Prometheus counters/histograms)
from api.middleware.metrics_collector import MetricsMiddleware
app.add_middleware(MetricsMiddleware)

# C1 Fix: Register rate limiter (was defined but never wired)
from api.middleware.rate_limiter import RateLimitMiddleware
app.add_middleware(RateLimitMiddleware)

# M.6: Multi-tenancy tenant scope
from api.middleware.tenant_scope import TenantScopeMiddleware
app.add_middleware(TenantScopeMiddleware)

# Include Routers
app.include_router(memory.router, prefix="/api/v1")
app.include_router(agent.router, prefix="/api/v1")
app.include_router(vault.router, prefix="/api/v1")
app.include_router(dlq.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(seed.router, prefix="/api/v1")
app.include_router(health.router, prefix="/api/v1")
app.include_router(session.router, prefix="/api/v1")
app.include_router(schedule.router, prefix="/api/v1")
app.include_router(ws.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")  # C6 Fix: Wire admin router

# API v2 — Ontology endpoints (Phase O.5)
app.include_router(agents_v2.router, prefix="/api/v2")

# S.4: Prometheus metrics endpoint
app.include_router(metrics.router)

# W.4: Workflow management endpoints
app.include_router(workflows.router, prefix="/api/v1")

# M.2: Marketplace endpoints
app.include_router(marketplace.router, prefix="/api/v1")

# E.1: Plugin registry endpoints
app.include_router(plugins_router.router, prefix="/api/v1")

# E.2: Custom action builder endpoints
app.include_router(actions_router.router, prefix="/api/v1")

# DB Fix: Sync push/pull endpoints
app.include_router(sync_router.router, prefix="/api/v1")

@app.get("/")
async def root():
    return {"message": "Welcome to the XIOPATH API. See /docs for swagger UI."}
