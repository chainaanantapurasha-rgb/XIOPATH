# Remediation TODO

**Last updated:** 2026-07-14  
**Detailed findings:** [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md)  
**Handoff log:** [`PROGRESS.md`](PROGRESS.md)

## Working rules

1. Work top-to-bottom. Do not start cosmetic redesign or autonomous-feature work before milestones 1–4 are closed.
2. Before changing code, verify the finding against the current branch and record exact files/tests in `PROGRESS.md`.
3. Keep each change deployable and narrowly scoped. Include security-negative tests, not only happy paths.
4. Never mark a checkbox complete without recording verification commands/results and any residual risk.
5. For auth/schema changes, include compatibility, migration, rollback, and operator verification.
6. If new findings appear, add them under the correct milestone and link evidence.

## Milestone 1 — Establish safety net and inventory

- [x] Recorded complete by prior handoff.
- [ ] **Verification required:** locate and validate the route/system inventory, test harnesses, CI gates, dependency pinning, and lockfile standardization claimed by this milestone.

## Milestone 2 — Secure Identity and Authorization (IN PROGRESS)

- [x] Prevent public signup from assigning admin or privileged roles.
- [ ] Add explicit one-time first-admin bootstrap and audited admin promotion.
- [x] Centralize validated configuration and unify JWT/environment names across API, WebSocket, Docker, Compose, CI, and docs.
- [ ] Require a strong JWT secret outside tests; remove fallback/default secrets. Production is enforced; development still has an explicit local-only fallback pending operator migration.
- [ ] Implement `/auth/me`-based server hydration; stop trusting persisted frontend roles.
- [ ] Design and implement short-lived web access sessions with rotated HttpOnly refresh cookies.
- [ ] Add constrained extension authentication separate from browser web-session storage.
- [ ] Add issuer, audience, issued/not-before times, JWT IDs, session persistence, revocation, and password-change invalidation.
- [ ] Define one authorization policy layer for platform role, organization role, ownership, worker identity, and capabilities.
- [ ] Inventory every non-public route and assign an explicit policy.
- [ ] Enforce tenant/owner predicates on actor, memory, workflow, session, marketplace, vault, admin, worker, and sync operations.
- [ ] Establish authenticated tenant context before business logic; replace the ineffective middleware placeholder.
- [ ] Require and validate active organization context where applicable.
- [ ] Restrict WebSocket channels by authenticated tenant/role/capability.
- [ ] Validate WebSocket origin, message schemas/sizes, connection/message rates, and credential logging.
- [ ] Add negative tests for privilege escalation, cross-tenant access, unauthorized ownership changes, arbitrary channel subscription, and revoked sessions.

## Milestone 3 — Consolidate API Contracts

- [ ] Fix undefined `agent_id` references and legacy actor/agent naming in versioning, rollback, events, migrations, and models.
- [ ] Add regressions for every actor endpoint.
- [ ] Consolidate `agents_v2` and `actors_v2` behind a compatibility adapter and deprecation policy.
- [ ] Add OpenAPI endpoint contract tests that reject unclassified or drifted routes.
- [ ] Reconcile frontend calls with mounted backend routes, especially memory, workers, vault, schedules, sessions, marketplace, and workflows.
- [ ] Consolidate Axios clients and raw callers into one typed transport.
- [ ] Standardize request cancellation, refresh behavior, error normalization, base URL, and token handling.
- [ ] Standardize pagination, filtering, validation bounds, execution/deploy idempotency, status codes, and error envelopes.

## Milestone 4 — Harden Persistence and Secrets

- [ ] Make Alembic the only schema authority; remove runtime DDL and column probing.
- [ ] Make migrations dialect-safe for documented SQLite development and PostgreSQL production paths.
- [ ] Add foreign keys, unique/check constraints, tenant/status/time indexes, and explicit cascade/archive semantics.
- [ ] Run migrations as a locked deployment step using `DATABASE_URL`, not independently in each API replica.
- [ ] Add repository/service boundaries with mandatory tenant predicates.
- [ ] Remove blocking DB/browser/LLM/vector work from async request paths.
- [ ] Normalize UTC timestamps and native JSON representation.
- [ ] Bound queries/results and fix transaction consistency.
- [ ] Add backup/restore and migration rollback drills.
- [ ] Replace the process-wide file vault with tenant-scoped envelope-encrypted storage.
- [ ] Remove plaintext fallback and generated-key-beside-ciphertext behavior.
- [ ] Keep atomic writes/locking only in a supported local-development adapter.
- [ ] Audit secret metadata access without ever logging secret values.

## Milestone 5 — Secure Execution and Extension

- [ ] Threat-model workflows/actions/plugins/workers/browser automation/self-learning.
- [ ] Add URL/network allowlists, redirect revalidation, DNS/IP checks, and bounded timeouts.
- [ ] Sandbox subprocesses and constrain filesystem/import capabilities.
- [ ] Add signed plugin manifests and explicit capability grants.
- [ ] Move durable execution out of process memory.
- [ ] Add idempotency, leases, cancellation, jittered retries, dead letters, heartbeats, proof validation, concurrency limits, and tenant quotas.
- [ ] Add short-lived scoped worker enrollment with replay resistance.
- [ ] Prevent untrusted workers from mutating global memory/state.
- [ ] Add provenance, approval, versioning, and immutable audit events for autonomous changes.
- [ ] Reduce extension permissions and host matches to user-approved origins.
- [ ] Dynamically register content scripts where possible.
- [ ] Remove unsafe page-derived `innerHTML`; use DOM/text APIs or strict sanitization.
- [ ] Validate extension message sender/origin/schema and constrain action execution.
- [ ] Redact captured secrets/PII and define retention/deletion controls.
- [ ] Add extension security and message-contract tests.

## Milestone 6 — Improve Frontend Reliability

- [ ] Build and maintain the route/state/permission/accessibility matrix.
- [ ] Remove dead or duplicate components only after route-usage verification.
- [ ] Replace browser-native confirmations with accessible modal primitives.
- [ ] Add focus trap/restoration, semantic labels/tables, live regions, form validation, reduced motion, and responsive navigation.
- [ ] Standardize loading, error, empty, success, skeleton, and boundary behavior.
- [ ] Use server capabilities for presentation while keeping backend authorization authoritative.
- [ ] Add stale-data handling, optimistic rollback, cancellation, and WebSocket reconnect/resync.
- [ ] Add frontend component/integration/E2E tests for critical flows.
- [ ] Profile/split chart and flow dependencies; virtualize large data sets.
- [ ] Enforce bundle-size and Web Vitals budgets.

## Milestone 7 — Correct Deployment and Operations

- [ ] Correct API/worker entrypoints and startup scripts; ensure images copy only existing files.
- [ ] Align writable paths/volumes with non-root and read-only-root filesystem constraints.
- [ ] Add dependency-aware health/readiness checks and graceful shutdown.
- [ ] Replace permissive CORS regex with exact environment origins and extension IDs.
- [ ] Add trusted-proxy handling and context-specific security headers.
- [ ] Add body/WebSocket limits and distributed bounded rate limiting.
- [ ] Emit structured redacted logs with request, tenant, session, and job correlation IDs.
- [ ] Add actionable auth/DB/queue/worker/workflow/LLM/WebSocket metrics and traces.
- [ ] Protect metrics, docs, and admin surfaces in production.
- [ ] Make CI block on backend/frontend/extension lint, type, test, build, security, migration, dependency, and Docker checks.
- [ ] Pin dependencies reproducibly and retain one frontend package manager/lockfile.
- [ ] Add secret rotation, backup, disaster recovery, rollback/canary, alerts/SLOs, environment docs, and post-deploy smoke tests.

## Completion gate

The remediation is complete only when every acceptance gate in `docs/SECURITY_AUDIT.md` has a reproducible test or operator check and the result is recorded in `PROGRESS.md`.
