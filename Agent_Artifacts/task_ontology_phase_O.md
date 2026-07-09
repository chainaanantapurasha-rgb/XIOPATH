# Phase O — Ontology Schema Implementation

## O.1 Pre-Ontology Critical Fixes
- [x] C1: Register `RateLimitMiddleware` in `api/main.py`
- [x] C2: Add SSRF validation to `navigate` action in `agent_loop.py`
- [x] C3: Allowlist column keys in `update_node_fields()` in `database.py`
- [x] C4: Add RBAC scoping to `api/routers/vault.py`
- [x] C5: Scrub `vault://` secrets before DLQ writes in `agent_loop.py`
- [x] C6: Implement `require_admin` in `auth.py` + wire `admin.router` in `main.py`
- [x] C7: Fix plugin allowlist logic (deny-by-default) in `plugin_manager.py`
- [x] C8: Create `scheduled_jobs` table in `_init_db()`
- [x] C9: Fail hard on default secrets in production
- [x] C10: Add auth to `/agent/workers` and `/agent/status/{session_id}`

## O.2 Migration Framework
- [x] Install Alembic, initialize with `alembic init`
- [x] Create baseline migration from current `_init_db()` schema
- [x] Test forward migration on fresh DB
- [x] Test forward migration on existing DB with data

## O.3 Core Tables (7 tables)
- [x] Create `agents` table migration (with `lifecycle_phase`)
- [x] Create `agent_operations` table migration (renamed from `agent_state`)
- [x] Create `agent_edges` table migration (with `keeps_alive`, `maintains_repo`)
- [x] Create `tool_registry` table migration
- [x] Create `capability_grants` table migration
- [x] Create `event_log` table migration
- [x] Add `owner_agent_id` FK to existing `memory_nodes` table
- [x] Seed initial agents (super_admin, master_runtime, api_server, llm_worker)
- [x] Write Python models/dataclasses for all 7 tables

## O.4 Extension Tables (4 tables)
- [x] Create `runtime_connections` table (dynamic exit nodes, service pinning)
- [x] Create `agent_profiles` table (Google Drive storage, encryption)
- [x] Create `agent_environments` table (marketplace-ready, parameterized modes)
- [x] Create `agent_versions` table (CI/CD, human-gated authority model)
- [x] Write Python models/dataclasses for all 4 tables

## O.5 API v2 Endpoints
- [x] `POST /api/v2/agents` — register agent
- [x] `GET /api/v2/agents/{id}` — get agent with state
- [x] `PATCH /api/v2/agents/{id}` — update runtime_args
- [x] `POST /api/v2/agents/{id}/operations` — record operation
- [x] `GET /api/v2/agents/{id}/versions` — version history
- [x] `POST /api/v2/agents/{id}/versions/{vid}/approve` — human approval
- [x] `POST /api/v2/agents/{id}/rollback` — rollback to version
- [x] `GET /api/v2/connections` — list runtime connections
- [x] `POST /api/v2/profiles` — register profile
- [x] `POST /api/v2/environments` — register environment

## O.6 Worker Boot Integration
- [x] Update `colab_worker.py` to self-register as agent on boot
- [x] Add profile restore step to boot sequence
- [x] Add Tailscale config restore step
- [x] Implement keepalive sentinel agent skeleton
- [x] Wire version snapshot on config changes

## Verification
- [x] All existing 31 tests still pass
- [x] New tables created successfully on existing DB (migration)
- [x] API v2 endpoints return correct responses (24 tests)
- [x] Worker self-registration module verified (12 lifecycle methods)
- [x] Full test suite: 55 passed, 4 pre-existing failures
