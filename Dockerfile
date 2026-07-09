# ==================================================
# XIOPATH — Production Dockerfile (Phase P.1)
# ==================================================
# Multi-stage build: builder → api | worker
# Security: non-root user, read-only FS, no new privileges
# ==================================================
# Usage:
#   docker compose build
#   docker compose up -d
#   docker compose exec api python -m pytest tests/ -v
# ==================================================

# ── Stage 1: Builder (install deps, compile wheels) ──────────────────
FROM python:3.13-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libffi-dev \
    libsqlite3-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /build

COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt


# ── Stage 2: Runtime base (minimal image) ────────────────────────────
FROM python:3.13-slim AS base

# Only runtime libs — no compilers
RUN apt-get update && apt-get install -y --no-install-recommends \
    libsqlite3-0 \
    curl \
    tini \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy pre-built Python packages from builder
COPY --from=builder /install /usr/local

# Copy project source
COPY core/ ./core/
COPY api/ ./api/
COPY plugins/ ./plugins/
COPY llm_worker/ ./llm_worker/
COPY alembic/ ./alembic/
COPY alembic.ini .
COPY main.py .
COPY requirements.txt .

# Ensure data directory exists
RUN mkdir -p /app/data /app/data/vector_db /app/data/exports /app/data/dlq

# Create non-root user
RUN useradd --create-home --shell /bin/bash --uid 1001 appuser \
    && chown -R appuser:appuser /app/data

# Labels
LABEL maintainer="XIOPATH Team" \
      version="2.0.0" \
      description="XIOPATH — Autonomous Browser Intelligence Platform"


# ── Target: API Server ───────────────────────────────────────────────
FROM base AS api

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --retries=3 --start-period=15s \
    CMD curl -f http://localhost:8000/api/v1/health/live || exit 1

USER appuser

# Use tini as init to handle signals properly (PID 1 problem)
ENTRYPOINT ["tini", "--"]
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--log-level", "info"]


# ── Target: LLM Worker ──────────────────────────────────────────────
FROM base AS worker

USER appuser
ENTRYPOINT ["tini", "--"]
CMD ["python", "-m", "llm_worker.main"]
