# Phase S — Security & Observability Hardening

Post-ontology operational hardening. Phase O gave us the schema and APIs; Phase S makes the system enterprise-grade with proper input validation, security headers, structured logging, metrics, and resilience patterns.

> [!NOTE]
> **Scope**: Supplements §1.2–§1.6, §2.1–§2.4, §3.1–§3.4, and C7 (plugin allowlist fix).
> Items C1–C6, C8–C10 were already fixed in Phase O.1.

---

## Open Questions

> [!IMPORTANT]
> ### D1: Observability Stack
> Which stack should we adopt?
> - **Option A** (Recommended): `structlog` JSON logs + lightweight `prometheus_client` metrics endpoint. No external services needed — works immediately.
> - **Option B**: Full OpenTelemetry + Jaeger + Prometheus + Grafana (heavier, requires Docker services)
> - **Option C**: JSON logs only, no metrics endpoint
>
> **Recommendation**: Option A — it gives machine-parseable logs and a Prometheus `/metrics` endpoint without requiring any external infrastructure.

---

## Proposed Changes

### S.1 — Input Validation & Sanitization

Summary: Replace raw `dict` request bodies with strict Pydantic models on all v1 API endpoints. Add request body size limits.

#### [NEW] [api/schemas_v1.py](file:///Users/karmareturns/Desktop/XIOPATH/api/schemas_v1.py)

Pydantic v2 models for all v1 request bodies:
- `SyncPushRequest` — validates node JSON with `max_length` on strings, regex on `domain`/`intent`/`action_type`
- `AgentExecuteRequest` — workflow execution params with constrained fields
- `VaultSetRequest` — secret key/value with `max_length=1024`
- `SeedNodeRequest` — bulk seeding with list size limit
- `ScheduleCreateRequest` — cron expression validation
- All models use `model_config = ConfigDict(strict=True)` for type enforcement

#### [MODIFY] [sync.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/sync.py)
- Replace `request.json()` with `SyncPushRequest` Pydantic model
- Add `Body(max_length=1_048_576)` (1 MB cap) on push endpoint

#### [MODIFY] [agent.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/agent.py)
- Replace raw dict params with `AgentExecuteRequest` model

#### [MODIFY] [vault.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/vault.py)
- Replace raw dict params with `VaultSetRequest` model

#### [MODIFY] [schedule.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/schedule.py)
- Replace raw dict params with `ScheduleCreateRequest` model

#### [NEW] [api/middleware/request_size.py](file:///Users/karmareturns/Desktop/XIOPATH/api/middleware/request_size.py)
- `RequestSizeLimitMiddleware` — reject requests with `Content-Length > 5MB`
- Returns `413 Payload Too Large`

#### [MODIFY] [main.py](file:///Users/karmareturns/Desktop/XIOPATH/api/main.py)
- Register `RequestSizeLimitMiddleware`

---

### S.2 — CSP & Response Hardening

Summary: Add security headers to all responses, tighten CORS, fix plugin allowlist.

#### [NEW] [api/middleware/security_headers.py](file:///Users/karmareturns/Desktop/XIOPATH/api/middleware/security_headers.py)

`SecurityHeadersMiddleware` adds to every response:
```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://localhost:* wss://localhost:*; frame-ancestors 'none'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
X-XSS-Protection: 0
Strict-Transport-Security: max-age=31536000; includeSubDomains (production only)
```

#### [MODIFY] [main.py](file:///Users/karmareturns/Desktop/XIOPATH/api/main.py)
- Register `SecurityHeadersMiddleware`
- Tighten CORS: restrict `allow_methods` to `["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"]`
- Tighten CORS: restrict `allow_headers` to `["Authorization", "Content-Type", "X-Request-ID"]`

#### [MODIFY] [plugin_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/plugin_manager.py)
- **C7 Fix**: Flip the plugin allowlist logic. Change from "block if in set" to "allow ONLY if in set". An empty allowlist = nothing allowed (deny-by-default).

#### [MODIFY] [secret_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/secret_manager.py)
- Validate `.vault_key` file permissions are `0o600` on every read (§1.6)
- Add HMAC integrity check on encrypted secrets file

---

### S.3 — Structured Logging

Summary: Replace basic `logging.basicConfig` with `structlog` JSON formatter, add correlation IDs to every request, and per-module log level configuration.

#### [NEW] [core/structured_logging.py](file:///Users/karmareturns/Desktop/XIOPATH/core/structured_logging.py)

Logging setup module:
- `configure_logging()` — sets up `structlog` with JSON renderer
- Adds processors: `add_log_level`, `TimeStamper(fmt="iso")`, `StackInfoRenderer`
- Adds consistent fields: `trace_id`, `agent_id`, `operation`, `duration_ms`
- Per-module log level config via `XIOPATH_LOG_LEVELS` env var (e.g. `"API_MAIN=DEBUG,AgentLoop=WARNING"`)

#### [NEW] [api/middleware/request_context.py](file:///Users/karmareturns/Desktop/XIOPATH/api/middleware/request_context.py)

`RequestContextMiddleware`:
- Generates a `X-Request-ID` (UUID4) for every incoming request (or uses the one provided)
- Stores it in a `contextvars.ContextVar` for downstream access
- Adds `X-Request-ID` to response headers
- Logs request start/end with `method`, `path`, `status_code`, `duration_ms`

#### [MODIFY] [main.py](file:///Users/karmareturns/Desktop/XIOPATH/api/main.py)
- Replace `logging.basicConfig(...)` with `configure_logging()`
- Register `RequestContextMiddleware`

#### [MODIFY] [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py)
- Use structured logger for action execution logs (add `action_type`, `duration_ms`)

---

### S.4 — Observability (Metrics & Health)

Summary: Expose a Prometheus `/metrics` endpoint and enrich the `/health` endpoint.

#### [NEW] [api/routers/metrics.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/metrics.py)

Prometheus metrics endpoint using `prometheus_client`:
- `xiopath_api_requests_total` — counter by `method`, `path`, `status_code`
- `xiopath_api_request_duration_seconds` — histogram by `method`, `path`
- `xiopath_llm_requests_total` — counter by `model`, `status`
- `xiopath_llm_latency_seconds` — histogram
- `xiopath_worker_connected` — gauge by `worker_id`
- `xiopath_memory_nodes_total` — gauge by `tier`
- `xiopath_rate_limit_hits_total` — counter by `path`
- `xiopath_circuit_breaker_state` — gauge by `name`, `state`

#### [NEW] [api/middleware/metrics_collector.py](file:///Users/karmareturns/Desktop/XIOPATH/api/middleware/metrics_collector.py)

`MetricsMiddleware` — automatically records request count and duration for every API call.

#### [MODIFY] [health.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/health.py)

Enrich `/health` endpoint:
- Database connectivity check with latency measurement
- Worker connection count
- API key pool health (active/cooling/expired)
- Memory usage / disk usage
- Circuit breaker states
- Return `degraded` status if any check fails non-critically

#### [MODIFY] [main.py](file:///Users/karmareturns/Desktop/XIOPATH/api/main.py)
- Register `MetricsMiddleware` and `metrics.router`

---

### S.5 — Circuit Breaker & Resilience

Summary: Implement a proper three-state circuit breaker, add backpressure to sync queue, define graceful degradation modes.

#### [NEW] [core/circuit_breaker.py](file:///Users/karmareturns/Desktop/XIOPATH/core/circuit_breaker.py)

Generic `CircuitBreaker` class:
- Three states: `CLOSED`, `OPEN`, `HALF_OPEN`
- Configurable: `failure_threshold`, `recovery_timeout`, `half_open_max_calls`
- `record_success()` / `record_failure()` / `allow_request()` API
- Exposes current state for metrics
- Thread-safe via `threading.Lock`

#### [NEW] [core/resilience.py](file:///Users/karmareturns/Desktop/XIOPATH/core/resilience.py)

Registry of circuit breakers + degradation modes:
- `llm_breaker` — per API key, trips after 3 consecutive failures, recovers after 60s
- `browser_breaker` — per domain, trips after 5 failures, recovers after 120s
- `db_breaker` — single instance, trips after 3 failures, recovers after 30s
- `ws_breaker` — per worker, trips after 5 failures, recovers after 60s

Degradation modes:
- LLM down → queue tasks, retry after shortest cooldown
- Database down → cache critical ops in-memory, replay on reconnect
- Worker disconnected → redistribute tasks to remaining workers

#### [MODIFY] [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py)
- Wrap Gemini API calls with `llm_breaker`
- Wrap browser navigations with `browser_breaker`
- Replace basic `consecutive_failures >= 3` with `CircuitBreaker`

#### [MODIFY] [sync_worker.py](file:///Users/karmareturns/Desktop/XIOPATH/core/sync_worker.py)
- Add `maxlen=1000` to `_push_queue` deque (backpressure)
- Log warning when queue reaches 80% capacity
- Expose queue depth for metrics

#### [MODIFY] [ws.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/ws.py)
- Wrap worker reconnection with `ws_breaker`
- Prune stale connections after heartbeat timeout (90s)

---

## Verification Plan

### Automated Tests
```bash
# Run full test suite (expect 55+ passing)
python -m pytest tests/ -q --tb=short

# Run specific S-phase tests
python -m pytest tests/test_security_headers.py tests/test_input_validation.py tests/test_circuit_breaker.py -v
```

### New Test Files
- `tests/test_security_headers.py` — verify CSP, X-Content-Type-Options, etc. on responses
- `tests/test_input_validation.py` — verify Pydantic models reject invalid input
- `tests/test_circuit_breaker.py` — verify state transitions (CLOSED → OPEN → HALF_OPEN → CLOSED)
- `tests/test_structured_logging.py` — verify JSON log output format and correlation IDs

### Manual Verification
- Hit `/metrics` endpoint and verify Prometheus format
- Hit `/health` endpoint and verify enriched response
- Verify security headers in browser dev tools
- Verify structured JSON logs in server output
