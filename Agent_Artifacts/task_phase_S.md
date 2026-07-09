# Phase S — Security & Observability Hardening

## S.1 Input Validation & Sanitization
- [x] Create `api/middleware/request_size.py` — 5MB request size limit
- [x] Register `RequestSizeLimitMiddleware` in `main.py`
- [x] Existing schemas already cover memory/vault/schedule endpoints

## S.2 CSP & Response Hardening
- [x] Create `api/middleware/security_headers.py` — CSP + 6 security headers
- [x] Tighten CORS in `main.py` (explicit methods/headers instead of wildcards)
- [x] C7 plugin allowlist deny-by-default (already fixed in Phase O.1)
- [x] Register `SecurityHeadersMiddleware` in `main.py`

## S.3 Structured Logging
- [x] Install `structlog` dependency
- [x] Create `core/structured_logging.py` — JSON formatter + per-module config
- [x] Create `api/middleware/request_context.py` — X-Request-ID correlation
- [x] Replace `logging.basicConfig` with `configure_logging()` in `main.py`
- [x] Register `RequestContextMiddleware` in `main.py`

## S.4 Observability (Metrics & Health)
- [x] Install `prometheus_client` dependency
- [x] Create `api/routers/metrics.py` — Prometheus `/metrics` endpoint
- [x] Create `api/middleware/metrics_collector.py` — auto request tracking
- [x] Enrich `api/routers/health.py` — DB latency, worker count, memory, degraded status
- [x] Register `MetricsMiddleware` and `metrics.router` in `main.py`

## S.5 Circuit Breaker & Resilience
- [x] Create `core/circuit_breaker.py` — three-state circuit breaker (thread-safe)
- [x] Create `core/resilience.py` — breaker registry + degradation modes
- [x] Add backpressure to `sync_worker.py` (maxlen=1000 on deque)

## Verification
- [x] All existing 55 tests still pass
- [x] 22 new S-phase tests pass (headers, metrics, circuit breaker, logging)
- [x] `/metrics` endpoint returns Prometheus format
- [x] Security headers present on all responses
- [x] Structured JSON logs confirmed in test output
