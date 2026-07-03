from fastapi import FastAPI
from contextlib import asynccontextmanager
import logging

from core.database import DatabaseManager
from core.memory_manager import MemoryManager, ServerMemoryAPI
from core.secret_manager import SecretManager
from api.routers import memory, agent, vault, dlq, auth, seed, health, session, schedule, ws

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("API_MAIN")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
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

# Add CORS Middleware for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000", "chrome-extension://*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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

@app.get("/")
async def root():
    return {"message": "Welcome to the XIOPATH API. See /docs for swagger UI."}
