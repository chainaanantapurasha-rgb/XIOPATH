# ==================================================
# Antigravity Agent — Multi-Target Dockerfile
# Phase 23: Security Hardened
# ==================================================
# Usage:
#   docker compose build            (builds both targets)
#   docker compose up -d            (starts api + worker)
#   docker compose exec api pytest  (runs tests inside container)
# ==================================================

FROM python:3.13-slim AS base

# System dependencies for cryptography, SQLite, bcrypt
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libffi-dev \
    libsqlite3-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies first (cache layer)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy project source
COPY . .

# Ensure data directory exists with correct ownership
RUN mkdir -p /app/data

# Create non-root user for runtime security
RUN useradd --create-home --shell /bin/bash --uid 1001 appuser \
    && chown -R appuser:appuser /app/data

# --- API Server Target ---
FROM base AS api
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=10s --retries=3 --start-period=15s \
    CMD curl -f http://localhost:8000/health || exit 1
USER appuser
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000"]

# --- LLM Worker Target ---
FROM base AS worker
USER appuser
CMD ["python", "-m", "llm_worker.main"]
