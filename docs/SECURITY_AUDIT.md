# Security and Reliability Audit

**Status:** Active remediation  
**Last updated:** 2026-07-14  
**Source of truth:** This document records the verified audit baseline and acceptance criteria. Execution status is tracked in [`TODO.md`](../TODO.md), and chronological handoffs are tracked in [`PROGRESS.md`](../PROGRESS.md).

## Current milestone status

- [x] Establish a safety net and auditable inventory
- [ ] Secure Identity and Authorization — **in progress**
- [ ] Consolidate API Contracts
- [ ] Harden Persistence and Secrets
- [ ] Secure Execution and Extension
- [ ] Improve Frontend Reliability
- [ ] Correct Deployment and Operations

> The first milestone is recorded as completed by the prior handoff. A new agent must verify its concrete artifacts and CI coverage before relying on that status. Do not silently reinterpret a checked milestone as proof that every sub-item below is complete.

## Audit baseline

The repository spans approximately 35,700 source lines across FastAPI, core Python services, React/Vite, Alembic, and a Manifest V3 browser extension. At audit time, the frontend production build succeeded but lint emitted a large warning backlog; no `tests/` directory was present, and the environment could not execute `pytest`. Static Python compilation succeeded up to the unavailable test runner.

### Critical findings

#### Identity, tenancy, and authorization

- Public signup accepts `role="admin"`, enabling privilege escalation.
- JWTs are long-lived bearer tokens in `localStorage`; they lack issuer, audience, session identifiers, revocation, and password-change invalidation.
- Authentication uses competing environment names and unsafe default-secret behavior.
- `TenantScopeMiddleware` executes before route dependencies establish a user, so tenant context is usually `pending`.
- Actor, memory, workflow, marketplace, vault, admin, and WebSocket paths include global operations without consistent organization or owner scoping.
- Vault storage is one process-wide JSON file.
- Actor creation is authenticated but not admin-only despite its contract.
- WebSocket clients may subscribe themselves to arbitrary channels.
- Platform admin roles, organization roles, ownership, worker identities, and capabilities are inconsistently enforced.

#### Runtime and API contracts

- Actor version paths reference undefined `agent_id`.
- Actor creation error text references undefined `agent_id`.
- Rollback calls legacy `update_agent`.
- Duplicate `agents_v2` and `actors_v2` implementations have drifted.
- Two Axios clients duplicate auth and error behavior.
- Older components use a different token key and raw Axios without consistent authentication.
- v2 exports memory endpoints that are not mounted under v2.
- Hard redirects bypass router state, and the UI trusts locally persisted roles without server hydration.

#### Persistence and secrets

- Alembic and `DatabaseManager._init_db()` both own schema creation.
- Migrations include SQLite-specific raw SQL and weak referential constraints despite claimed PostgreSQL support.
- Synchronous SQLAlchemy and other blocking work run in async request handlers.
- JSON and timestamps are stored inconsistently as text.
- The vault key is generated beside ciphertext; plaintext fallback is allowed; writes are non-atomic and unlocked; errors may be swallowed; any authenticated user may mutate the shared vault.

#### Execution and extension

- Workflow, action, plugin, worker, browser-automation, and self-learning surfaces require defenses against SSRF, command execution, path traversal, arbitrary imports, prompt injection, exfiltration, replay, and denial of service.
- Extension permissions include `<all_urls>` and broad `tabs`/`scripting`; content scripts run on every page.
- Recorded page-derived data is interpolated into dynamic `innerHTML`.
- Runtime messages, senders, origins, payloads, retention, and sensitive-field capture are insufficiently constrained.

#### Frontend reliability

- No component, unit, or E2E test baseline was present at audit time.
- Lint warnings are numerous.
- Confirmations, loading/error/empty states, dialogs, keyboard focus, forms, icon controls, tables, and live updates are inconsistent.
- Large chart/flow dependencies need profiling, splitting, and budgets.

#### Deployment and operations

- The Dockerfile copies root `main.py` and `start.sh` and starts `llm_worker.main`, but the expected files/entrypoints were absent.
- Compose sets `JWT_SECRET_KEY`/`ENVIRONMENT` while auth reads `XIOPATH_JWT_SECRET`/`XIOPATH_ENV`.
- Startup migration inspection is hard-coded to SQLite even when `DATABASE_URL` is configured.
- Read-only container mode conflicts with startup writes, migrations, and source-relative paths.
- CORS combines a narrow allowlist with `allow_origin_regex=".*"` and credentials.
- The in-memory token bucket starts empty, trusts direct client IP, grows without eviction, and cannot coordinate replicas.
- CI compiles only three Python files, stops tests on first failure, skips frontend/extension coverage, and uses a non-blocking grep as a security scan.
- Dependency ranges are broad/unpinned; metrics are process-local and may be public.

## Remediation milestones

### 1. Establish a safety net and auditable inventory — recorded complete

- Inventory API routes, UI routes, core subsystems, extension permissions/messages, tables/migrations, and deployment components.
- Record severity, exploit/failure scenario, evidence, owner, remediation, and verification test.
- Add isolated backend tests, frontend Vitest/React Testing Library, browser E2E, and extension contract tests.
- Add blocking gates for Python compile/lint/type checks, backend tests, frontend lint/test/build, extension checks, migration smoke tests, dependency audit, secret scan, SAST, and Docker smoke tests.
- Pin dependencies and standardize one frontend package manager/lockfile.

### 2. Secure Identity and Authorization — in progress

- Make public signup client-only.
- Bootstrap the first admin through an explicit one-time flow; make later promotion an audited admin action.
- Centralize validated settings and require one JWT secret in non-test environments.
- Replace locally trusted auth hydration with `/auth/me` validation.
- Prefer short-lived access tokens plus rotated refresh sessions in Secure, HttpOnly, SameSite cookies for the web UI; use a separate constrained extension token flow.
- Add `iss`, `aud`, `iat`, `nbf`, `jti`, session records, revocation, and password-change invalidation.
- Define one policy layer for platform role, organization role, ownership, worker identity, and capability grants.
- Derive authenticated tenant context before business logic and require an active organization where applicable.
- Restrict WebSocket channels server-side; validate origin, message schema, size, connection rate, and message rate.

### 3. Consolidate API Contracts

- Fix actor/agent undefined identifiers, rollback, event logging, migrations, and models, with endpoint regressions.
- Retire duplicate v2 agent logic behind a documented compatibility adapter and deprecation policy.
- Generate OpenAPI-based contract tests and reconcile mounted routes with frontend calls.
- Consolidate frontend transports with cancellation, typed errors, refresh, and one base URL/token strategy.
- Standardize pagination, bounds, idempotency, status codes, and error envelopes.

### 4. Harden Persistence and Secrets

- Make Alembic the sole schema authority; remove runtime DDL and column probing.
- Make migrations dialect-safe; add foreign keys, uniqueness/check constraints, tenant/status/time indexes, and explicit cascade/archive rules.
- Run migrations as a locked deployment step using `DATABASE_URL`.
- Add repository/service boundaries with mandatory tenant predicates.
- Move blocking database, browser, LLM, and vector work out of async request paths.
- Normalize UTC timestamps and JSON types; bound queries/results; add backup, restore, and rollback drills.
- Replace the shared file vault with tenant-scoped envelope encryption and managed key/KMS support. Never allow plaintext fallback.

### 5. Secure Execution and Extension

- Enforce URL/network allowlists, redirect revalidation, DNS/IP checks, bounded timeouts, sandboxed subprocesses, signed plugin manifests, and explicit capabilities.
- Move durable work out of process memory; add idempotency, leases, cancellation, jittered retries, dead letters, heartbeats, proof validation, concurrency limits, and tenant quotas.
- Use short-lived, scoped, replay-resistant worker enrollment credentials.
- Add immutable provenance, approval, and version events for self-learning, CRDT merges, marketplace installs, policy changes, and workflow corrections.
- Reduce extension permissions to user-approved origins and dynamically register content scripts where possible.
- Replace untrusted `innerHTML` with DOM/text APIs or strict sanitization; validate sender, origin, and message schema; redact PII/secrets and define retention/deletion.

### 6. Improve Frontend Reliability

- Maintain a route matrix for data source, permission, loading/error/empty/success states, destructive actions, responsiveness, keyboard behavior, and accessibility.
- Add accessible dialogs/confirmations, focus trapping/restoration, semantic labels/tables, live regions, form validation, reduced motion, responsive navigation, skeletons, and error boundaries.
- Render server-provided capabilities while retaining backend authorization as authoritative.
- Add stale-data behavior, optimistic rollback, request cancellation, and WebSocket reconnect/resync.
- Profile/split large dependencies, virtualize large data sets, and enforce bundle/Web Vitals budgets.

### 7. Correct Deployment and Operations

- Correct API/worker entrypoints and startup scripts; copy only existing files in images.
- Align writable volumes with non-root/read-only filesystems; add dependency-aware health/readiness and graceful shutdown.
- Replace permissive CORS regex with exact environment origins and extension IDs.
- Add trusted-proxy handling, context-specific security headers, body/WebSocket limits, and distributed bounded rate limiting.
- Emit structured redacted logs with request, tenant, session, and job IDs; protect metrics/docs/admin surfaces.
- Add environment documentation, secret rotation, backups, disaster recovery, rollback/canary, alerts/SLOs, and post-deploy smoke tests.

## Acceptance gates

- A normal user cannot self-register/promote as admin, access another tenant's actors/workflows/sessions/vault/marketplace data, subscribe to privileged WebSocket channels, or reuse a revoked session.
- Every non-public route has an explicit tested authorization policy; route inventory and OpenAPI contract tests reject unclassified endpoints.
- Fresh database upgrade, rollback, and re-upgrade pass for supported dialects; concurrent starts do not race migrations; tenant-bearing tables enforce relationships and indexes.
- Docker API, worker, frontend, and Compose smoke tests start with one documented environment contract under non-root/read-only constraints.
- Backend, frontend, and extension test suites cover critical happy paths and security negatives; lint, type, test, build, and security gates are blocking and clean.
- Accessibility automation and keyboard checks pass for auth, navigation, dialogs, workflow editing/execution, vault, tables, and admin screens.
- Extension permissions are least-privilege, page-derived text cannot execute markup/script, untrusted messages are rejected, and sensitive captured fields are redacted.

## Delivery constraint

Implement milestones in order and keep each phase deployable. Do not begin cosmetic redesign or advanced autonomous features until milestones 1–4 close privilege escalation, tenant isolation, runtime, deployment, schema, and secret-storage blockers. Every auth or data-model migration must include a backward-compatible rollout, data migration, rollback path, and explicit operator verification.
