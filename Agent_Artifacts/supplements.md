# XIOPATH Implementation Plan — Supplements
# ============================================

> **Purpose**: Supplementary ideas, gaps, and enhancements identified through deep codebase analysis.
> **Scope**: Covers areas the [main implementation plan](./implementation_plan.md) does not fully address.
> **Rule**: This document ADDS to the plan — it does NOT replace or duplicate anything already specified.

---

## Table of Contents

0. [🚨 Critical Findings — Fix Immediately](#0--critical-findings--fix-immediately)
1. [Security Hardening](#1-security-hardening)
2. [Observability & Monitoring](#2-observability--monitoring)
3. [Resilience & Fault Tolerance](#3-resilience--fault-tolerance)
4. [Testing Strategy](#4-testing-strategy)
5. [API Architecture Gaps](#5-api-architecture-gaps)
6. [Frontend & Extension Security](#6-frontend--extension-security)
7. [Data Integrity & Consistency](#7-data-integrity--consistency)
8. [Developer Experience](#8-developer-experience)
9. [Deployment & Infrastructure](#9-deployment--infrastructure)
10. [Compliance & Audit](#10-compliance--audit)
11. [Performance Optimization](#11-performance-optimization)
12. [Extension Architecture](#12-extension-architecture)
13. [Cross-Plan Coordination](#13-cross-plan-coordination)
14. [Blueprint Topology Alignment](#14-blueprint-topology-alignment)

---

## 0. 🚨 Critical Findings — Fix Immediately

Deep code analysis uncovered **10 critical issues** that exist in the live codebase today. These are not future improvements — they are bugs and security vulnerabilities.

> [!CAUTION]
> ### C1: Rate Limiter is DEAD CODE
> `RateLimitMiddleware` exists in `api/middleware/rate_limiter.py` but is **never registered** in `api/main.py` via `app.add_middleware()`. The entire API is unprotected against request flooding.
>
> **Fix**: Add `app.add_middleware(RateLimitMiddleware)` in `api/main.py` after the CORS middleware.

> [!CAUTION]
> ### C2: Navigate Action Has No SSRF Protection
> `agent_loop.py` has comprehensive SSRF protection for the `api_call` action (private IP blocking, blocked hosts list, domain allowlist) — but the `navigate` action at line ~252 calls `page.goto(url)` with **zero URL validation**. An attacker could navigate to `file://`, `data:`, `javascript:`, or internal IPs via the navigate action.
>
> **Fix**: Apply the same SSRF validation from `_safe_api_call()` to the navigate action.

> [!CAUTION]
> ### C3: SQL Injection via `update_node_fields()`
> `database.py` line ~220: `update_node_fields()` builds the SQL `SET` clause using f-string interpolation of dict keys: `f"{k} = :{k}"`. While values are parameterized, **keys are not**. If an untrusted caller passes arbitrary keys, this enables SQL injection via column-name manipulation.
>
> **Fix**: Validate keys against an explicit allowlist of valid column names before constructing the query.

> [!CAUTION]
> ### C4: Vault Has No RBAC Scoping
> `api/routers/vault.py` — any authenticated user (regardless of role) can read, write, and delete ALL secrets in the vault. There is no per-user or per-role scoping.
>
> **Fix**: Scope vault access by user role, or add a `secret_owner` field to restrict access.

> [!CAUTION]
> ### C5: Secret Leak in DLQ
> `agent_loop.py` `_write_to_dlq()` writes `workflow_vars` to disk as JSON. Since line ~438 resolves `vault://` references into actual secret values in `params`, resolved secrets may end up persisted in plaintext DLQ files in `data/dlq/`.
>
> **Fix**: Scrub `workflow_vars` through `PIIScrubber` before writing to DLQ, or redact all `vault://`-resolved values.

> [!WARNING]
> ### C6: `require_admin` Function Does Not Exist
> `api/routers/admin.py` imports `require_admin` from `api/routers/auth.py`, but this function is **not defined** in `auth.py`. If the admin router were ever wired in, it would crash on import.

> [!WARNING]
> ### C7: Plugin Manager Allows All By Default
> `plugin_manager.py` has `ALLOWED_PLUGINS = set()` as default — this means **all plugins pass the allowlist check** since the check is `if name not in ALLOWED_PLUGINS` (empty set = nothing blocked). This is a security anti-pattern.

> [!WARNING]
> ### C8: `scheduled_jobs` Table Never Created
> `api/routers/schedule.py` queries a `scheduled_jobs` table that has no `CREATE TABLE` in `_init_db()`. The endpoint silently returns empty results on error.

> [!WARNING]
> ### C9: Default Hardcoded Secrets
> - `WORKER_SECRET` defaults to `"default-worker-secret-change-me"` in `agent.py`
> - JWT secret defaults to `"xiopath-dev-secret-change-in-production"` in `auth.py`
> - These should fail hard in production if not explicitly set.

> [!WARNING]
> ### C10: Unauthenticated Endpoints
> - `GET /api/v1/agent/workers` has no authentication — anyone can enumerate all connected workers
> - `GET /api/v1/agent/status/{session_id}` has no authentication — anyone can enumerate session statuses

---

## 1. Security Hardening

The plan covers PII scrubbing, key rotation, encrypted secrets, and SSRF blocklists. These supplements address gaps uncovered in the live code:

### 1.1 Admin Router Not Wired

**Finding**: `admin.py` exists in `api/routers/` with full CRUD for `SecurityConfig`, but it is **never imported or included** in `api/main.py`. The `require_admin` dependency it imports from `auth.py` also may not exist as a defined function.

**Supplement**:
- Wire `admin.router` into `api/main.py` under prefix `/api/v1/admin`
- Verify `require_admin` dependency exists in `auth.py` (or implement it)
- Add audit logging for all admin config changes (who changed what, when)
- Persist `SecurityConfig` changes to disk/database (currently in-memory only — lost on restart)

### 1.2 Content Security Policy (CSP)

**Finding**: No CSP headers are set. The CORS configuration uses wildcard methods/headers (`"*"`), and `chrome-extension://*` in allowed origins is too permissive.

**Supplement**:
```python
# Add to api/main.py — CSP middleware
from starlette.middleware.base import BaseHTTPMiddleware

class CSPMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "connect-src 'self' ws://localhost:* wss://localhost:*; "
            "frame-ancestors 'none'"
        )
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response
```

- Pin the Chrome extension origin to a specific extension ID
- Restrict `allow_methods` to only methods actually used (GET, POST, PUT, DELETE, PATCH)
- Restrict `allow_headers` to specific headers (Authorization, Content-Type)

### 1.3 Input Validation Gaps

**Finding**: Several API endpoints accept raw JSON dicts without Pydantic validation. The `schemas.py` file defines only 2 models.

**Supplement**:
- Define Pydantic models for ALL API request bodies — especially:
  - `POST /sync/push` — raw node JSON with no schema validation
  - `POST /agent/execute` — workflow execution params
  - `POST /vault/set` — secret value storage
  - `POST /seed/*` — bulk data seeding
- Add `max_length` constraints on all string fields
- Add `regex` pattern validators on fields like `domain`, `intent`, `action_type`
- Add request body size limits via middleware (prevent oversized payload attacks)

### 1.4 SQL Injection Surface

**Finding**: `database.py` uses parameterized queries via SQLAlchemy's `text()` + `:param` bindings, which is good. However, the `upsert_node()` function has 31 parameters — a sprawling attack surface if any caller passes unsanitized input.

**Supplement**:
- Add a validation layer between API routers and `DatabaseManager` 
- Define an immutable `MemoryNodeCreate` dataclass as the canonical insert type
- Add type enforcement: numeric fields must be numeric, JSON fields must parse
- Consider using SQLAlchemy ORM models instead of raw `text()` for compile-time safety

### 1.5 WebSocket Authentication

**Finding**: The `ws.py` router handles WebSocket connections for worker streams. Verify that:
- WebSocket upgrade requests validate JWT tokens
- Worker identity is verified against registered agents (once ontology ships)
- Reconnection attempts are rate-limited
- Stale connections are pruned after heartbeat timeout

### 1.6 Secret Manager Hardening

**Finding**: `secret_manager.py` encrypts secrets with Fernet. Additional hardening:
- Add key derivation context separation (different keys for different secret domains)
- Add automatic secret expiration and rotation reminders
- Add access audit log: who accessed which secret, when
- Validate that `.vault_key` file permissions are 0o600 on every read (not just on creation)
- Add HMAC integrity verification on the encrypted secrets file to detect tampering

---

## 2. Observability & Monitoring

The plan mentions `event_log` for telemetry. These supplements address the gap between schema design and operational monitoring:

### 2.1 Structured Logging

**Finding**: Current logging uses Python's `logging` module with basic format. No structured JSON logging for machine parsing.

**Supplement**:
- Adopt `structlog` or configure JSON formatter for all loggers
- Add consistent fields to every log entry:
  - `trace_id` — correlate operations across request lifecycle
  - `agent_id` — which agent/worker produced this log
  - `operation` — what action was being performed
  - `duration_ms` — how long the operation took
  - `error_code` — machine-parseable error classification
- Add log level configuration per module via environment variables

### 2.2 Distributed Tracing

**Finding**: No trace propagation between API → Worker → LLM → Browser. When a workflow fails, there's no way to trace the failure chain.

**Supplement**:
- Add OpenTelemetry instrumentation:
  - `opentelemetry-instrumentation-fastapi` for API
  - `opentelemetry-instrumentation-httpx` for Gemini calls
  - `opentelemetry-instrumentation-sqlalchemy` for DB
  - Custom spans for `AgentLoop` steps and browser actions
- Propagate `trace_id` through WebSocket messages to workers
- Add `trace_id` column to `event_log` table for cross-system correlation
- Export traces to Jaeger/Zipkin or a log file for self-hosted setups

### 2.3 Metrics & Dashboards

**Finding**: No Prometheus/StatsD metrics exposed. The `/health` endpoint exists but is minimal.

**Supplement**:
- Expose Prometheus metrics at `/metrics` endpoint:
  - `xiopath_api_requests_total` (counter, by path + status code)
  - `xiopath_api_request_duration_seconds` (histogram)
  - `xiopath_llm_requests_total` (counter, by model + success/failure)
  - `xiopath_llm_latency_seconds` (histogram)
  - `xiopath_llm_tokens_used_total` (counter, by key)
  - `xiopath_memory_nodes_total` (gauge, by tier + status)
  - `xiopath_worker_connected` (gauge, by worker_id)
  - `xiopath_agent_loop_step_duration` (histogram, by action_type)
  - `xiopath_rate_limit_hits_total` (counter, by path)
- Expand the `/health` endpoint to include:
  - Database connectivity check with latency
  - ChromaDB connectivity check
  - Worker connection count
  - API key pool health (active/cooling/expired counts)
  - Memory usage / disk usage

### 2.4 Alerting Rules

**Supplement**:
- Define alerting thresholds:
  - All API keys in cooling/expired state → CRITICAL
  - Worker heartbeat gap > 90s → WARNING
  - Error rate > 5% over 5 minutes → WARNING  
  - Memory node promotions per hour dropping to 0 → INFO
  - Database connection pool exhaustion → CRITICAL
  - DLQ depth growing beyond threshold → WARNING

---

## 3. Resilience & Fault Tolerance

The plan defines agent lifecycle states. These supplements add operational resilience patterns:

### 3.1 Circuit Breaker Improvements

**Finding**: `agent_loop.py` has a basic circuit breaker (`consecutive_failures >= 3`). It needs formalization.

**Supplement**:
- Implement a proper three-state circuit breaker:
  - **CLOSED** → Normal operation
  - **OPEN** → All requests fail fast (after N failures)
  - **HALF-OPEN** → Allow one probe request to test recovery
- Apply circuit breakers to:
  - Gemini API calls (per-key)
  - Worker WebSocket connections (per-worker)
  - Database connections
  - External browser navigations (per-domain)
- Add circuit breaker state to health endpoint and metrics

### 3.2 Backpressure & Queue Management

**Finding**: `SyncWorker` uses an unbounded `deque`. No backpressure signal when the queue grows too large.

**Supplement**:
- Add max queue depth to `SyncWorker._push_queue` (e.g., 1000 items)
- When queue is full: log warning, drop oldest entries, or signal the caller to slow down
- Add queue depth as a Prometheus metric
- Add queue depth warning to the health endpoint
- Consider using `asyncio.Queue` with maxsize for async workers

### 3.3 Graceful Degradation

**Supplement**: Define degradation modes when dependencies are unavailable:
- **ChromaDB unavailable**: Fall back to keyword-only memory lookup (bypass vector search)
- **All API keys exhausted**: Queue pending tasks, emit alert, retry after shortest cooldown
- **Database unavailable**: Cache critical operations in-memory, replay on reconnection
- **Worker disconnected**: Automatically redistribute tasks to remaining workers
- **LLM response malformed**: Use cached/last-known-good response for validation-type prompts

### 3.4 Dead Letter Queue Improvements

**Finding**: DLQ is stored as loose JSON files in `data/dlq/`. The plan absorbs this into `event_log`, but current DLQ needs:
- Maximum retention policy (auto-purge after N days)
- DLQ replay API endpoint (re-submit failed items)
- DLQ depth monitoring + alerting
- Categorized failure types for root cause analysis

---

## 4. Testing Strategy

The plan mentions no testing strategy. The existing test suite has 6 test files covering basic scenarios.

### 4.1 Test Coverage Gaps

**Finding**: Tests exist for API endpoints, Bayesian consensus, database, encryption, and memory lifecycle. Missing:

| Missing Test Area | Priority | Reason |
|---|---|---|
| `AgentLoop` end-to-end workflow | HIGH | Core business logic, 803 lines, 0 tests |
| `GeminiEngine` retry/rotation | HIGH | Critical path — API key exhaustion untested |
| WebSocket worker lifecycle | HIGH | Connection, reconnection, heartbeat |
| `PIIScrubber` edge cases | MEDIUM | Regex pattern boundary testing |
| `PluginManager` sandboxing | MEDIUM | Security boundary — plugins run arbitrary code |
| `DeploymentOrchestrator` rollback | MEDIUM | Failure during deployment |
| `DOMInspector` malformed HTML | MEDIUM | Resilience to bad input |
| `SyncWorker` queue overflow | LOW | Race conditions, reconnection |
| Rate limiter token bucket | LOW | Boundary conditions, concurrent access |
| Admin config persistence | LOW | Config survives restart |

### 4.2 Integration Test Infrastructure

**Supplement**:
- Add Docker-based integration tests using `docker-compose.test.yml`
- Test worker ↔ API ↔ DB lifecycle end-to-end
- Add mock Gemini API server for deterministic LLM testing
- Add Playwright browser testing for `AgentLoop` workflows
- Add load/stress testing with `locust` or `k6` for API endpoints

### 4.3 Property-Based Testing

**Supplement**:
- Use `hypothesis` for property-based tests on:
  - `PIIScrubber.redact_string()` — any string input should never crash
  - `DatabaseManager.upsert_node()` — round-trip invariants
  - `ApiManager.get_next_key()` — always returns a key or raises (never hangs)
  - Memory node serialization/deserialization — JSON roundtrip fidelity

### 4.4 Security Testing

**Supplement**:
- Add `bandit` to pre-commit hooks for static security analysis
- Add `safety` check for known vulnerable dependencies
- Add OWASP ZAP or similar for automated API penetration testing
- Add fuzzing for API endpoints using `schemathesis` (auto-generates tests from OpenAPI spec)

---

## 5. API Architecture Gaps

### 5.1 API Versioning Strategy

**Finding**: All routes are under `/api/v1/`. The ontology will introduce v2 tables. No versioning strategy is defined.

**Supplement**:
- Define v2 API alongside v1 (not replacing):
  - `/api/v2/agents` — new agent CRUD
  - `/api/v2/tools` — tool registry
  - `/api/v2/grants` — capability management
- Run v1 and v2 in parallel during migration
- Add `Deprecation` headers to v1 endpoints after v2 ships
- Define sunset timeline for v1

### 5.2 Pagination & Streaming

**Finding**: `DatabaseManager.get_all_nodes()` returns ALL nodes at once. No pagination.

**Supplement**:
- Add cursor-based pagination to all list endpoints:
  - `GET /api/v1/memory?cursor=XXX&limit=50`
  - `GET /api/v2/agents?cursor=XXX&limit=50`
  - `GET /api/v2/events?since=TIMESTAMP&limit=100`
- Add Server-Sent Events (SSE) for real-time event streaming (alternative to polling)
- Add `Accept: text/event-stream` support to event_log endpoints
- Add `ETag` headers for cache-friendly GET responses

### 5.3 Error Response Standardization

**Finding**: Error responses are inconsistent — some return `{"detail": "..."}`, some return `{"status": "error", "message": "..."}`.

**Supplement**:
- Define a standard error envelope:
```json
{
    "error": {
        "code": "RATE_LIMIT_EXCEEDED",
        "message": "Too many requests. Please slow down.",
        "details": { "retry_after": 60 },
        "trace_id": "abc123"
    }
}
```
- Map all exceptions to error codes in a central registry
- Return `trace_id` in every error response for debugging

### 5.4 OpenAPI Spec Enhancements

**Supplement**:
- Add detailed descriptions to all FastAPI route decorators
- Add request/response examples to Pydantic models
- Add tags and grouping to the Swagger UI
- Export and version-control the OpenAPI spec JSON
- Consider generating client SDKs from the spec (TypeScript for frontend, Python for workers)

---

## 6. Frontend & Extension Security

### 6.1 Chrome Extension Hardening

**Finding**: `content.js` (26KB) and `sidepanel.js` (24KB) are substantial. `manifest.json` defines permissions.

**Supplement**:
- Review `content_scripts` permissions — minimize host access patterns
- Ensure the extension communicates exclusively with the known API origin (not configurable by injection)
- Add Content Security Policy to `manifest.json`
- Validate all messages between `background.js` → `content.js` → `sidepanel.js`
- Add message authentication (nonce or HMAC) between extension components
- Sign the extension build artifacts

### 6.2 React Frontend Security

**Finding**: React frontend at `frontend/` uses Vite.

**Supplement**:
- Add `DOMPurify` for any user-generated content rendering
- Ensure no `dangerouslySetInnerHTML` without sanitization
- Add Subresource Integrity (SRI) for CDN dependencies
- Add HTTPS-only enforcement in production
- Add session timeout and auto-logout

---

## 7. Data Integrity & Consistency

### 7.1 Transaction Boundaries

**Finding**: `database.py` operations use individual `session.commit()` calls. No multi-operation transactions.

**Supplement**:
- Add explicit transaction scoping for operations that must be atomic:
  - Node promotion: update tier + increment promotions + log event
  - Bulk seeding: insert all nodes or rollback all
  - Migration: column additions should be idempotent but transactional
- Add optimistic locking (version column) for concurrent node updates from multiple workers

### 7.2 Schema Migration Framework

**Finding**: Migrations are ad-hoc `ALTER TABLE` statements wrapped in try/except (lines 107-125 in `database.py`). No versioning.

**Supplement**:
- Adopt Alembic for schema migration management:
  - Version-tracked migrations
  - Forward and backward migration support
  - Shared migration history between SQLite and PostgreSQL
- Critical for the ontology migration (6 new tables + FK additions)
- Add migration testing: run migrations on a fresh DB and on an existing DB with data

### 7.3 Data Validation at Write Time

**Supplement**:
- Add JSON schema validation for `face_value`, `place_value`, `action_params` before DB writes
- Validate `tier` values against allowed enum set
- Validate `action_type` against known action types
- Add check constraints at DB level (PostgreSQL)

### 7.4 Backup & Recovery

**Supplement**:
- Add automated SQLite backup (WAL checkpoint + copy) on a schedule
- For PostgreSQL: configure pg_dump cron or WAL archiving
- Add ChromaDB snapshot/backup mechanism
- Add point-in-time recovery documentation
- Add disaster recovery runbook

---

## 8. Developer Experience

### 8.1 Documentation

**Finding**: `README.md` exists (5KB). No API documentation beyond Swagger.

**Supplement**:
- Add `CONTRIBUTING.md` with development setup guide
- Add `ARCHITECTURE.md` with system overview and data flow diagrams
- Add `CHANGELOG.md` for tracking releases
- Add inline code documentation for complex algorithms:
  - Bayesian consensus scoring
  - Memory promotion tiers
  - Multi-vector locator strategy
  - Browser fingerprint generation

### 8.2 Development Environment

**Supplement**:
- Add `Makefile` or `justfile` for common commands:
  - `make dev` — start local dev server
  - `make test` — run all tests
  - `make lint` — run linters
  - `make docker-up` — start Docker stack
  - `make migrate` — run DB migrations
- Add `pyproject.toml` for unified Python project configuration
- Add `ruff` linter (faster than flake8/pylint) to pre-commit hooks
- Add type checking with `mypy` or `pyright`
- Pin dependency versions in `requirements.txt` (currently unpinned: `fastapi`, `uvicorn`, etc.)

### 8.3 Local Development Parity

**Supplement**:
- Add `.env.local` template for local development
- Add mock Gemini API for offline development
- Add seed data scripts for bootstrapping a development database
- Add `docker-compose.dev.yml` with hot-reload and debug ports

---

## 9. Deployment & Infrastructure

### 9.1 Docker Hardening

**Finding**: Dockerfile uses `no-new-privileges` and `read_only` — good foundation. Additional:

**Supplement**:
- Add `COPY --chown=appuser:appuser . .` to avoid root-owned files
- Add `.dockerignore` to exclude `.git/`, `.env`, `data/`, `node_modules/`, `.venv/`
- Add multi-stage build to reduce final image size (don't include `build-essential` in runtime)
- Add `USER appuser` earlier in the build (before COPY)
- Add health check to worker container (not just API)
- Add resource limits in `docker-compose.yml`:
  ```yaml
  deploy:
    resources:
      limits:
        cpus: '2'
        memory: 2G
  ```

### 9.2 Secrets Management in Deployment

**Supplement**:
- Move from `.env` files to Docker secrets or a secrets manager for production
- Add secret rotation mechanism that doesn't require container restart
- Add validation that required secrets are present on startup (fail fast)
- Add `XIOPATH_ENV` variable to distinguish dev/staging/prod configurations

### 9.3 Blue-Green / Canary Deployment

**Finding**: `deployment_orchestrator.py` (18KB) handles deployment but no blue-green strategy.

**Supplement**:
- Add blue-green deployment support for zero-downtime updates
- Add canary deployment: route N% of traffic to new version
- Add rollback automation: detect error rate spike → auto-rollback
- Add deployment health gate: new version must pass health check before receiving traffic
- Add deployment event logging to `event_log`

### 9.4 Container Orchestration Readiness

**Supplement**:
- Add Kubernetes manifests (or Helm chart) for:
  - API deployment with horizontal pod autoscaler
  - Worker deployment with custom scaling metrics
  - PostgreSQL StatefulSet or external DB connection
  - ConfigMap for non-secret configuration
  - Secrets for sensitive values
- Add readiness probe distinct from liveness probe
- Add pod disruption budgets for graceful scaling

---

## 10. Compliance & Audit

### 10.1 Audit Trail Gaps

**Finding**: The plan introduces `event_log` and `agent_state`. Additional compliance needs:

**Supplement**:
- Add immutability enforcement on audit tables (no UPDATE or DELETE on `event_log`, `agent_state`)
- Add cryptographic hash chaining on audit entries (each row includes hash of previous row)
- Add log export in standard formats (CEF, STIX) for SIEM integration
- Add data retention policies: how long are events/logs kept?
- Add automated audit report generation

### 10.2 PII Compliance

**Finding**: `PIIScrubber` handles known PII patterns. Additional:

**Supplement**:
- Add GDPR-style data subject access request (DSAR) capability:
  - "Find all data associated with email X" across all tables
  - "Delete all data associated with user Y" (right to erasure)
- Add data classification labels on memory_nodes (PII / sensitive / public)
- Add PII detection validation tests with known-good test vectors
- Add support for additional PII patterns:
  - Passport numbers (country-specific formats)
  - IBAN / bank account numbers
  - Driver's license numbers
  - Date of birth patterns
  - Physical addresses

### 10.3 Access Control Audit

**Supplement**:
- Log all authentication events (login, logout, failed attempts)
- Log all authorization decisions (granted, denied, with context)
- Add failed login lockout (N failed attempts → temporary ban)
- Add session management: list active sessions, force-logout capability

---

## 11. Performance Optimization

### 11.1 Database Query Optimization

**Finding**: `memory_nodes` table has 31 columns and no indexes beyond the primary key.

**Supplement**:
- Add indexes for common query patterns:
  ```sql
  CREATE INDEX idx_memory_domain_intent ON memory_nodes(domain, intent);
  CREATE INDEX idx_memory_tier_status ON memory_nodes(tier, status);
  CREATE INDEX idx_memory_lookup_key ON memory_nodes(lookup_key);
  CREATE INDEX idx_memory_client_id ON memory_nodes(client_id);
  CREATE INDEX idx_memory_last_used ON memory_nodes(last_used);
  CREATE INDEX idx_memory_context_hash ON memory_nodes(context_hash);
  ```
- Add query performance logging (slow query threshold)
- Add connection pool monitoring
- Profile top-10 most-called queries and optimize

### 11.2 Caching Layer

**Supplement**:
- Add Redis/in-memory caching for frequently accessed data:
  - Agent records (read-heavy, write-rare once registered)
  - Tool registry (near-static after registration)
  - Capability grants (per-agent, cached on worker boot)
  - Memory node lookups by `lookup_key` (hot path during execution)
- Add cache invalidation via pub/sub when source data changes
- Add cache hit/miss metrics

### 11.3 LLM Call Optimization

**Finding**: `GeminiEngine` has no response caching.

**Supplement**:
- Add semantic caching for LLM responses:
  - Hash system_instruction + prompt → cache response for identical calls
  - TTL-based expiration (e.g., 1 hour for validation prompts)
  - Cache bypass for agentic/creative prompts
- Add request batching for embedding calls (batch multiple texts in one API call)
- Add model-specific timeouts (flash model = shorter, pro model = longer)
- Add token budget tracking per session (prevent runaway cost)

### 11.4 WebSocket Performance

**Supplement**:
- Add WebSocket message compression (permessage-deflate)
- Add message batching for high-frequency events (heartbeats, telemetry)
- Add connection pooling for multi-worker scenarios
- Add WebSocket health monitoring and auto-reconnection metrics

---

## 12. Extension Architecture

### 12.1 Plugin Sandboxing

**Finding**: `plugin_manager.py` uses `importlib` to load plugins. No sandboxing.

**Supplement**:
- Add plugin execution in subprocess (process isolation)
- Add resource limits per plugin (CPU time, memory, network access)
- Add plugin output validation (only expected data types/shapes)
- Add plugin version pinning and compatibility checks
- Add plugin dependency declaration (what tools/capabilities a plugin needs)
- Add plugin marketplace readiness:
  - Plugin manifest format (name, version, author, description, permissions)
  - Plugin signing and verification
  - Plugin install/uninstall lifecycle

### 12.2 Event-Driven Architecture

**Supplement**: The ontology introduces `event_log`. Extend this to enable:
- Internal event bus (publish/subscribe within the process)
- Event-driven reactions (e.g., "when node promoted to server_primary, trigger PII scan")
- Webhook support for external integrations (notify external systems on events)
- Event replay capability for debugging/recovery

### 12.3 Multi-Tenancy Foundations

**Finding**: The plan introduces `owner_agent_id` on memory_nodes. Extend to full multi-tenancy:

**Supplement**:
- Add workspace/tenant isolation at the database level (row-level security in PostgreSQL)
- Add tenant-scoped API keys and rate limits
- Add tenant-scoped resource quotas (max nodes, max workers, max LLM calls)
- Add data isolation validation in tests

---

## Priority Matrix

| Supplement | Impact | Effort | Priority |
|---|---|---|---|
| 1.1 Wire admin router | HIGH | LOW | **P0** |
| 1.3 Input validation | HIGH | MEDIUM | **P0** |
| 2.1 Structured logging | MEDIUM | LOW | **P0** |
| 4.1 AgentLoop test coverage | HIGH | MEDIUM | **P0** |
| 5.3 Error response standardization | MEDIUM | LOW | **P0** |
| 7.2 Alembic migrations | HIGH | MEDIUM | **P1** |
| 1.2 CSP headers | HIGH | LOW | **P1** |
| 3.1 Circuit breaker formalization | MEDIUM | MEDIUM | **P1** |
| 8.2 Development tooling | MEDIUM | LOW | **P1** |
| 11.1 Database indexes | HIGH | LOW | **P1** |
| 2.2 Distributed tracing | MEDIUM | HIGH | **P2** |
| 2.3 Prometheus metrics | MEDIUM | MEDIUM | **P2** |
| 3.3 Graceful degradation | MEDIUM | HIGH | **P2** |
| 4.2 Integration test infra | MEDIUM | HIGH | **P2** |
| 5.1 API versioning | MEDIUM | MEDIUM | **P2** |
| 7.4 Backup & recovery | HIGH | MEDIUM | **P2** |
| 9.1 Docker hardening | MEDIUM | LOW | **P2** |
| 9.4 Kubernetes readiness | LOW | HIGH | **P3** |
| 10.2 GDPR compliance | MEDIUM | HIGH | **P3** |
| 11.3 LLM caching | MEDIUM | MEDIUM | **P3** |
| 12.1 Plugin sandboxing | MEDIUM | HIGH | **P3** |
| 12.3 Multi-tenancy | LOW | HIGH | **P3** |

---

## Open Decision Points

> [!IMPORTANT]
> ### D1: Observability Stack
> Which observability stack to adopt?
> - **Option A**: OpenTelemetry + Jaeger + Prometheus + Grafana (full self-hosted)
> - **Option B**: OpenTelemetry + Cloud provider native (GCP Cloud Trace/Monitoring)
> - **Option C**: Structured JSON logs + ELK/Loki only (simpler, log-centric)

> [!IMPORTANT]
> ### D2: Schema Migration Tool
> Which migration framework?
> - **Option A**: Alembic (SQLAlchemy native — recommended for this project)
> - **Option B**: `yoyo-migrations` (simpler, raw SQL based)
> - **Option C**: Continue ad-hoc ALTER TABLE approach (not recommended for ontology migration)

> [!IMPORTANT]
> ### D3: Caching Strategy
> Where to add caching first?
> - **Option A**: In-process LRU cache (simpler, no new infrastructure)
> - **Option B**: Redis (already in requirements.txt, supports pub/sub invalidation)
> - **Option C**: Both — LRU for hot data, Redis for shared cache across workers

> [!IMPORTANT]
> ### D4: Testing Framework Expansion
> Should tests run in CI?
> - **Option A**: GitHub Actions with SQLite (fast, zero infrastructure)
> - **Option B**: GitHub Actions with Docker Compose (full stack, slower, more realistic)
> - **Option C**: Both — fast unit tests in PR checks, full integration in merge checks

---

---

## 13. Cross-Plan Coordination

### 13.1 Overlapping File Modifications

**Finding**: Multiple companion plans modify the same files without coordination:

| File | Modified By | Conflict Risk |
|---|---|---|
| `agent_loop.py` | Locator overhaul, Enterprise hardening, Cherry-pick | **HIGH** — All three modify the fallback cascade |
| `content.js` | Locator overhaul, Enterprise hardening | **HIGH** — Both modify element capture logic |
| `dom_inspector.py` | Locator overhaul, Enterprise hardening | **MEDIUM** — Both modify DOM introspection |
| `memory_manager.py` | Cherry-pick, Todo items 3-5 | **MEDIUM** — Graph traversal and GC changes |

**Supplement**: Define a merge order and dependency graph for the plans. Suggested sequence:
1. Cherry-pick (bug fixes first — most surgical)
2. Locator overhaul (data structure changes)
3. Enterprise hardening (security fixes on top of new structure)
4. Phase R5 (WebSocket integration)
5. Ontology (schema overhaul — biggest change, requires all others stable)

### 13.2 XPath Injection in Locator Overhaul

**Finding**: `implementation_plan_locator_overhaul.md` introduces AxesXPath with string interpolation into XPath expressions (e.g., `` xpath: `//*[@id="${ancestor.id}"]//...` ``), which is **exactly the XPath injection vulnerability** identified in `implementation_plan_enterprise_hardening.md`. These two plans contradict each other.

**Supplement**: The enterprise hardening XPath escaping fix must be applied BEFORE or SIMULTANEOUSLY with the AxesXPath implementation. All dynamically-constructed XPath expressions must use proper escaping.

### 13.3 Unanswered Blocking Questions

The following open questions from companion plans are **blocking** for implementation of Todo Items 3–8:

| Question | Source | Blocks |
|---|---|---|
| Database engine (PostgreSQL vs SQLite vs Supabase) | ontology_blueprint.md Q1 | Everything in ontology |
| Agent self-registration strategy | ontology_blueprint.md Q2 | Worker boot flow |
| Tool granularity (what is a tool vs primitive) | ontology_blueprint.md Q3 | tool_registry design |
| Migration strategy for existing memory_nodes | ontology_blueprint.md Q4 | Data migration |
| Bounding box relative vs absolute coordinates | locator_overhaul.md | Coordinate fallback tier |
| AxesXPath tier position | locator_overhaul.md | Fallback cascade order |

### 13.4 Items 4–8 Implementation Gap

**Finding**: Todo items 4–8 (AI-first decomposition, multi-agent orchestration, Bayesian voting on workflows, master agent) are described conceptually in `todo.md` and theoretically enabled by the ontology, but have **zero implementation detail** anywhere in the plan artifacts.

**Supplement**: Each of items 4–8 needs its own implementation plan at the same detail level as `implementation_plan_locator_overhaul.md`, including:
- Specific code changes with file paths
- Data flow diagrams
- API surface changes
- Migration steps
- Testing strategy
- Dependencies on ontology tables

---

## 14. Blueprint Topology Alignment

> This section maps every supplement to the three-tier architecture from `next_arch_blueprint.jpeg` and your original 7-point directive, ensuring the supplements are actionable in the correct sequence when the ontology upgrade lands.

### 14.1 Tier Map: Where Each Supplement Lands

```
┌──────────────────────────────────────────────────────────────┐
│  TIER 1: SUPER ADMIN (Your Devices → Master Runtime)        │
│  ─────────────────────────────────────────────────────────── │
│  Your PC/Laptop/Tab/Phone → Residential IP → Master Colab   │
│                                                              │
│  Relevant Supplements:                                       │
│  • §1.2 CSP headers (protect your admin dashboard)           │
│  • §1.5 WebSocket auth (Master ↔ Slave control channel)      │
│  • §2.2 Distributed tracing (trace from your command →       │
│         through Master → to Slave → to browser action)       │
│  • §7.2 Alembic migrations (Master owns the schema)          │
│  • §7.4 Backup & recovery (Master is the single source       │
│         of truth — if central DB dies, everything dies)       │
│  • §9.2 Secrets management (Master holds all vault keys)     │
│  • §10.1 Audit trail (all admin actions must be logged)      │
│  • §10.3 Access control audit (super_admin action tracking)  │
└──────────────────────────────────────────────────────────────┘
          │ controls (agent_edges)
          ▼
┌──────────────────────────────────────────────────────────────┐
│  TIER 2: HOST + WORK INFRA (Slave Runtimes + Services)      │
│  ─────────────────────────────────────────────────────────── │
│  Server Runtimes 1..N (Colab) + Web Services 1..N           │
│  Workflow Runtimes 1..N (Colab) + Web Services 1..N         │
│  Cloud Services: LLMs, Embeddings, DB, Webhost              │
│  ALL using residential IP as EXIT NODE                       │
│                                                              │
│  Relevant Supplements:                                       │
│  • §0 C1-C10 CRITICAL FIXES (these affect runtime safety)   │
│  • §1.4 SQL injection fix (workers write to central DB)      │
│  • §2.1 Structured logging (workers must log with agent_id)  │
│  • §2.3 Metrics (per-worker: heartbeat, task throughput,     │
│         LLM calls, browser actions, queue depth)             │
│  • §2.4 Alerting (worker heartbeat gap, all keys exhausted)  │
│  • §3.1 Circuit breakers (per-worker, per-LLM-key,          │
│         per-domain for browser actions)                      │
│  • §3.2 Backpressure (SyncWorker queue limits — workers      │
│         must not overwhelm the central DB)                   │
│  • §3.3 Graceful degradation (ChromaDB down? LLM down?      │
│         Worker must degrade, not crash)                      │
│  • §4.1 AgentLoop tests (this IS the workflow runtime)       │
│  • §11.1 DB indexes (workers query memory_nodes heavily)     │
│  • §11.2 Caching (workers should cache agent records,        │
│          tool grants, hot memory nodes locally)              │
│  • §11.3 LLM caching (avoid duplicate inference calls)       │
│  • §12.1 Plugin sandboxing (plugins run ON workers)          │
└──────────────────────────────────────────────────────────────┘
          │ abstracted from
          ▼
┌──────────────────────────────────────────────────────────────┐
│  TIER 3: PUBLIC-FACING (Creators + Users — Marketplace)     │
│  ─────────────────────────────────────────────────────────── │
│  Creators: manage workflows (see Host/Work infra)            │
│  Users: access marketplace (infrastructure abstracted!)      │
│                                                              │
│  Relevant Supplements:                                       │
│  • §1.3 Input validation (Creators/Users submit data via API)│
│  • §5.1 API versioning (v2 for ontology, v1 for legacy)     │
│  • §5.2 Pagination (Creators listing workflows/agents)       │
│  • §5.3 Error standardization (clean errors for marketplace) │
│  • §6.1 Chrome extension hardening (Creators use extension)  │
│  • §6.2 React frontend security (marketplace UI)             │
│  • §10.2 PII compliance (Users' data in marketplace)         │
│  • §12.3 Multi-tenancy (Creators isolated from each other)   │
└──────────────────────────────────────────────────────────────┘
```

### 14.2 How Supplements Sync with the Ontology Upgrade

Your original directive was clear: **focus on ontology, schema, and structure only**. The implementation plan did exactly that. The supplements are designed to be executed in a **phased sequence around the ontology upgrade**:

```
Phase A: PRE-ONTOLOGY (fix the existing foundation)
├── §0  Fix all 10 critical bugs (C1–C10)
├── §1.1 Wire admin router + implement require_admin
├── §1.3 Input validation on all API endpoints
├── §7.2 Set up Alembic migration framework
├── §4.1 Add AgentLoop test coverage
└── §8.2 Pin dependencies, add Makefile, add linting

Phase B: ONTOLOGY MIGRATION (the plan itself)
├── Create 6 new tables (agents, agent_edges, agent_state, 
│   tool_registry, capability_grants, event_log)
├── Migrate users → agents, votes → event_log, etc.
├── Add owner_agent_id FK to memory_nodes
└── §7.2 Alembic manages this entire migration

Phase C: POST-ONTOLOGY (operational hardening)
├── §2.1–2.4 Observability stack (now event_log exists to power it)
├── §3.1–3.3 Resilience patterns (now agents have lifecycle states)
├── §1.2 CSP + security headers
├── §11.1–11.4 Performance (indexes on NEW tables too)
├── §9.3 Blue-green deployment (now agents can be versioned)
└── §5.1 API v2 alongside v1

Phase D: SCALE-OUT (marketplace & multi-tenancy)
├── §12.3 Multi-tenancy (agent isolation per Creator)
├── §10.2 PII/GDPR compliance (marketplace users)
├── §12.1 Plugin sandboxing (marketplace plugins)
└── §9.4 Kubernetes readiness (scale Host/Work infra)
```

### 14.3 Mapping Your 7-Point Directive to Supplements

| Your Directive Point | Plan Covers | Supplements Add |
|---|---|---|
| **1.** Super Admin → Master Runtime control | ✅ `human.super_admin` → `compute.master_runtime` edge | §10.1 Audit trail for admin actions, §1.5 WebSocket auth for control channel |
| **2.** Master as switchboard (power on/off, orchestrate, store) | ✅ `controls` edges, `agent_state` transitions | §3.1 Circuit breakers when slaves die, §7.4 Backup for central DB, §2.4 Alerting for stale runtimes |
| **3.** Slave runtimes control sub-runtimes | ✅ Recursive `parent_id` hierarchy | §3.2 Backpressure at each level, §2.2 Tracing across the full chain |
| **4.** Everything is an agent (human, AI, tool, service) | ✅ Full agent taxonomy with types/roles | §4.1 Test the agent lifecycle, §12.3 Multi-tenancy isolation between agents |
| **5.** Tools are function agents passed to runtimes | ✅ `tool_registry` + `capability_grants` | §12.1 Plugin sandboxing (tools run with privileges), §1.3 Validate tool inputs |
| **6.** Argument passing (init-time + dynamic) | ✅ `config` (immutable) + `runtime_args` (mutable) | §5.2 API pagination for runtime_args updates at scale |
| **7.** Centralized + decentralized in central DB | ✅ Central PostgreSQL + local caches + batch flush | §11.2 Caching strategy, §3.3 Graceful degradation when central DB is unreachable |

---

> [!NOTE]
> This supplements document was generated by deep codebase analysis of 30+ source files,
> cross-referencing with `implementation_plan.md`, `ontology_blueprint.md`, `todo.md`,
> all companion plans (enterprise hardening, cherry pick, locator overhaul, phase R5),
> and the `next_arch_blueprint.jpeg` infrastructure topology diagram.
> The original implementation plan remains unchanged and authoritative.
