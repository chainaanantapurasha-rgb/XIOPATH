# Phase M — Marketplace & Multi-Tenancy

## M.5 Alembic Migration (foundation first)
- [x] Create migration: `marketplace_listings` + `marketplace_reviews` tables
- [x] Add indexes on category, creator, listing, state

## M.1 Environment CRUD & Bundle Serialization
- [x] Create `core/bundle_format.py` — BundleManifest + BundleComponent + serialize/deserialize
- [x] Create `core/environment_manager.py` — CRUD + build_manifest + serialize/restore_bundle

## M.3 Creator/User Isolation
- [x] Create `core/tenant_context.py` — TenantContext + remap_vault_references + extract keys
- [x] Vault reference remapping wired into environment_manager.restore_bundle()

## M.4 Environment Execution Engine
- [x] Create `core/environment_executor.py` — validate_prerequisites + execute + get_execution_context

## M.2 Marketplace API
- [x] Create `api/routers/marketplace.py` — 9 REST endpoints
- [x] Wire router into `main.py`

## M.6 Multi-Tenancy Middleware
- [x] Create `api/middleware/tenant_scope.py`
- [x] Wire middleware into `main.py`

## Verification
- [x] All existing tests pass (4 pre-existing sync failures only)
- [x] 22 new M-phase tests pass
- [x] Bundle round-trip verified (serialize → deserialize → checksum match)
- [x] Vault key extraction verified (nested + list structures)
- [x] Marketplace auth boundary verified (browse/search public, publish/install/review auth-required)
