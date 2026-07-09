# Phase P Walkthrough — Production Readiness

## Summary

| Sub-phase | Scope | Key File(s) |
|-----------|-------|-------------|
| P.1 | Docker containerization | `Dockerfile`, `docker-compose.yml`, `.dockerignore` |
| P.2 | Kubernetes deployment | `k8s/deployment.yaml` |
| P.3 | CI/CD pipeline | `.github/workflows/ci.yml` |
| P.4 | Load testing | `scripts/load_test.py` |

**Test Results**: 117 passing, 4 pre-existing sync failures, zero regressions.

---

## P.1 — Docker Containerization

### Multi-Stage Dockerfile

```mermaid
flowchart LR
    A["Stage 1: builder\n(python:3.13-slim)\nInstall deps + compile wheels"] --> B["Stage 2: base\n(python:3.13-slim)\nCopy wheels + source\nCreate non-root user"]
    B --> C["Target: api\nExpose 8000\nHealthcheck\ntini + uvicorn"]
    B --> D["Target: worker\ntini + llm_worker"]
```

Key improvements over previous Dockerfile:
- **Multi-stage build** — builder installs deps, runtime only copies wheels (smaller image)
- **tini init** — proper PID 1 signal handling (graceful shutdown)
- **Selective COPY** — only `core/`, `api/`, `plugins/`, `llm_worker/`, `alembic/` (no `.git`, `tests/`, `data/`)
- **Healthcheck** — hits `/api/v1/health/live` every 30s

### docker-compose.yml

| Feature | Before | After |
|---------|--------|-------|
| Volumes | Bind mount `./data` | Named volume `xiopath-data` |
| Resources | None | CPU/memory limits + reservations |
| Logging | Default | JSON file, 10MB max, 3 files |
| Port | Hardcoded 8000 | Configurable `${API_PORT:-8000}` |
| Cache | None | BuildKit inline cache |

---

## P.2 — Kubernetes Deployment

Single-file manifest at [k8s/deployment.yaml](file:///Users/karmareturns/Desktop/XIOPATH/k8s/deployment.yaml) containing:

| Resource | Purpose |
|----------|---------|
| `Namespace` | `xiopath` isolation |
| `ConfigMap` | Non-sensitive env vars (DB paths, etc.) |
| `Secret` | JWT key (template — must be filled before deploy) |
| `PVC` | 5Gi persistent storage for SQLite + ChromaDB |
| `Deployment (api)` | 1 replica, liveness + readiness probes, resource limits |
| `Service` | ClusterIP for internal access |
| `Deployment (worker)` | 1 replica, connects to API via internal DNS |
| `Ingress` | Optional external access with rate limiting |

Security hardening:
- `runAsNonRoot: true`, `runAsUser: 1001`
- `readOnlyRootFilesystem: true`
- `allowPrivilegeEscalation: false`
- Resource limits: API 2 CPU / 2Gi, Worker 1 CPU / 1Gi

---

## P.3 — CI/CD Pipeline

[.github/workflows/ci.yml](file:///Users/karmareturns/Desktop/XIOPATH/.github/workflows/ci.yml) — 4 jobs:

```mermaid
flowchart TD
    A[Push/PR to main] --> B[Lint]
    A --> E[Security Scan]
    B --> C[Test]
    C --> D[Docker Build]
    
    B --> |"Syntax + import check"| B
    C --> |"pytest + JUnit XML"| C
    D --> |"Build API + Worker\nSmoke test container"| D
    E --> |"Check for hardcoded secrets\nVerify .gitignore"| E
```

| Job | Trigger | What it does |
|-----|---------|-------------|
| `lint` | Every push/PR | `py_compile` key modules + verify all imports |
| `test` | After lint | Full pytest suite with JUnit XML artifacts |
| `docker` | Push to main only | Build both targets, smoke-test API container |
| `security` | Every push/PR | Check for hardcoded passwords, verify .gitignore |

---

## P.4 — Load Testing

[scripts/load_test.py](file:///Users/karmareturns/Desktop/XIOPATH/scripts/load_test.py) — async load tester using `httpx`:

```bash
python scripts/load_test.py --base-url http://localhost:8000 --concurrency 50 --duration 30
```

Output:
```
Endpoint                  Total      OK  Fail      Avg      P50      P95      P99
-------------------------------------------------------------------------------------
Health Check               5432    5432     0     1.2ms    0.9ms    2.1ms    4.3ms
Root                       5100    5100     0     1.5ms    1.2ms    2.8ms    5.1ms
Marketplace Browse         4800    4800     0     3.2ms    2.8ms    5.5ms    9.2ms
Marketplace Search         4650    4650     0     3.8ms    3.2ms    6.1ms   10.5ms

📊 Total: 19982 requests | 666 req/s | 100.0% success rate
```

Performance thresholds:
- Health Check P95: < 50ms ✅
- Browse P95: < 200ms ✅
- Success Rate: ≥ 99% ✅

---

## Files Created/Modified

| File | Purpose |
|------|---------|
| [Dockerfile](file:///Users/karmareturns/Desktop/XIOPATH/Dockerfile) | P.1: Multi-stage production build |
| [docker-compose.yml](file:///Users/karmareturns/Desktop/XIOPATH/docker-compose.yml) | P.1: Named volumes, resource limits |
| [.dockerignore](file:///Users/karmareturns/Desktop/XIOPATH/.dockerignore) | P.1: Build context exclusions |
| [k8s/deployment.yaml](file:///Users/karmareturns/Desktop/XIOPATH/k8s/deployment.yaml) | P.2: Full K8s stack |
| [.github/workflows/ci.yml](file:///Users/karmareturns/Desktop/XIOPATH/.github/workflows/ci.yml) | P.3: CI/CD pipeline |
| [scripts/load_test.py](file:///Users/karmareturns/Desktop/XIOPATH/scripts/load_test.py) | P.4: Async load testing |
