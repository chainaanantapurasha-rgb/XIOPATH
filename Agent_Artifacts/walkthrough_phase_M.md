# Phase M Walkthrough — Marketplace & Multi-Tenancy

## Summary

| Sub-phase | Scope | Key File | Tests |
|-----------|-------|----------|-------|
| M.1 | Bundle format + environment CRUD | `bundle_format.py`, `environment_manager.py` | 5 |
| M.2 | Marketplace REST API (9 endpoints) | `api/routers/marketplace.py` | 7 |
| M.3 | Creator/user vault isolation | `tenant_context.py` | 6 |
| M.4 | Environment execution engine | `environment_executor.py` | 3 |
| M.5 | Alembic migration + legacy init | `database.py`, migration file | — |
| M.6 | Multi-tenancy middleware | `api/middleware/tenant_scope.py` | 1 |

---

## M.1 — Bundle Format & Environment Manager

### .xio-env Bundle Format

```
┌──────────────────────────────────────────────┐
│ XIOENV01 (8 bytes magic)                     │
│ VERSION  (4 bytes, big-endian uint32)        │
│ GZIP(JSON(BundleManifest))                   │
│   ├── creator_id, title, description         │
│   ├── components[]                           │
│   │     ├── workflow_graph                   │
│   │     ├── memory_snapshot                  │
│   │     └── ai_context                       │
│   ├── workflow_vars  (vault:// refs)         │
│   ├── required_vault_keys (auto-extracted)   │
│   └── checksum (SHA-256)                     │
└──────────────────────────────────────────────┘
```

Features:
- **Magic bytes** (`XIOENV01`) for file type detection
- **Gzip compression** (typically 50-70% reduction)
- **Optional Fernet encryption** (for marketplace bundles)
- **SHA-256 checksums** — verified on deserialization
- **Vault key auto-extraction** — scans all `vault://` refs recursively

### Environment CRUD

[environment_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/environment_manager.py) provides:
- `create_environment()` / `get_environment()` / `list_environments()` / `update_environment()` / `delete_environment()` (soft-delete to "archived")
- `build_manifest()` — collects workflow graph + tools + memory from existing data
- `serialize_environment()` — exports to `.xio-env` bundle
- `restore_bundle()` — imports with vault remapping (M.3)

---

## M.2 — Marketplace API

9 REST endpoints at `/api/v1/marketplace/`:

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| POST | `/publish` | ✅ Creator | Publish environment to marketplace |
| GET | `/browse` | ❌ Public | Browse listings (paginated, filterable) |
| GET | `/search?q=` | ❌ Public | Search by keyword |
| GET | `/{id}` | ❌ Public | Listing detail + reviews |
| POST | `/{id}/install` | ✅ User | Install for local use |
| DELETE | `/{id}` | ✅ Creator | Unpublish (archive) |
| GET | `/my/published` | ✅ Creator | Creator's listings |
| GET | `/my/installed` | ✅ User | User's installed environments |
| POST | `/{id}/review` | ✅ User | Add/update rating + review |

**Listing discovery** — ordered by `install_count DESC` (most popular first).

---

## M.3 — Creator/User Credential Isolation

```mermaid
flowchart LR
    subgraph Creator["Creator's Vault"]
        CK1["vault://login_email → creator@gmail.com"]
        CK2["vault://api_key → sk_creator_xxx"]
    end
    
    subgraph Bundle[".xio-env Bundle"]
        BK1["vault://login_email"]
        BK2["vault://api_key"]
        Note["(key NAMES only, no values)"]
    end
    
    subgraph Executor["User's Vault"]
        UK1["vault://login_email → user@gmail.com"]
        UK2["vault://api_key → sk_user_yyy"]
    end
    
    Creator -->|publish| Bundle
    Bundle -->|install| Executor
```

> [!IMPORTANT]
> **Key Principle**: Bundles store only `vault://key_name` references — never actual secrets. At execution time, references resolve against the **executor's** vault, not the creator's.

---

## M.4 — Environment Execution Engine

[environment_executor.py](file:///Users/karmareturns/Desktop/XIOPATH/core/environment_executor.py):

```mermaid
flowchart TD
    A[validate_prerequisites] --> B{All vault keys present?}
    B -->|No| C[Return missing_keys list]
    B -->|Yes| D[Load environment manifest]
    D --> E[Extract workflow intent]
    E --> F{Orchestrator available?}
    F -->|Yes| G[Start workflow via WorkflowOrchestrator]
    F -->|No| H[Return prepared state]
    G --> I[Return execution_id]
```

---

## M.5 — Schema Migration

Added `marketplace_listings` and `marketplace_reviews` tables via:
1. Alembic migration [a3b7e2d5f819](file:///Users/karmareturns/Desktop/XIOPATH/alembic/versions/a3b7e2d5f819_add_marketplace_tables.py)
2. Legacy `_init_db()` fallback in [database.py](file:///Users/karmareturns/Desktop/XIOPATH/core/database.py) (for tests)

---

## M.6 — Multi-Tenancy Middleware

[tenant_scope.py](file:///Users/karmareturns/Desktop/XIOPATH/api/middleware/tenant_scope.py) injects `TenantContext` into `request.state.tenant`:

```python
# In any endpoint handler:
tenant = request.state.tenant
tenant.user_id       # "user123"
tenant.role          # "creator" | "user" | "admin"
tenant.vault_namespace  # "vault_user123"
tenant.can_publish()    # True for creator/admin
```

Public paths (browse, search, health) get `anonymous` tenant context.

---

## Files Created

| File | Purpose |
|------|---------|
| [bundle_format.py](file:///Users/karmareturns/Desktop/XIOPATH/core/bundle_format.py) | M.1: .xio-env bundle serialization format |
| [environment_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/environment_manager.py) | M.1: Environment CRUD + bundle operations |
| [tenant_context.py](file:///Users/karmareturns/Desktop/XIOPATH/core/tenant_context.py) | M.3: Tenant context + vault isolation |
| [environment_executor.py](file:///Users/karmareturns/Desktop/XIOPATH/core/environment_executor.py) | M.4: Environment execution engine |
| [marketplace.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/marketplace.py) | M.2: Marketplace REST API (9 endpoints) |
| [tenant_scope.py](file:///Users/karmareturns/Desktop/XIOPATH/api/middleware/tenant_scope.py) | M.6: Multi-tenancy middleware |
| [a3b7e2d5f819...py](file:///Users/karmareturns/Desktop/XIOPATH/alembic/versions/a3b7e2d5f819_add_marketplace_tables.py) | M.5: Alembic migration |
| [test_phase_m.py](file:///Users/karmareturns/Desktop/XIOPATH/tests/test_phase_m.py) | 22 tests |

## Files Modified

| File | Change |
|------|--------|
| [main.py](file:///Users/karmareturns/Desktop/XIOPATH/api/main.py) | M.2/M.6: Wired marketplace router + tenant middleware |
| [database.py](file:///Users/karmareturns/Desktop/XIOPATH/core/database.py) | M.5: Legacy init for marketplace tables |
