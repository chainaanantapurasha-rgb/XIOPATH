# Phase M — Marketplace & Multi-Tenancy

Build a marketplace where creators publish portable workflow environments and users install + execute them with their own credentials.

> [!NOTE]
> **Foundation already exists**: The `agent_environments` table was created in Phase O.4 (Alembic migration `9fc8d1c36f34`). Phase M builds the application layer on top of it.

---

## Current State

| Asset | Status |
|-------|--------|
| `agent_environments` table | ✅ Schema exists (16 columns, 2 indexes) |
| `agent_profiles` table | ✅ Schema exists (profile storage/encryption) |
| `agent_versions` table | ✅ Schema exists (version tracking) |
| Environment CRUD operations | ❌ No Python code |
| Marketplace API | ❌ No endpoints |
| Bundle serialization | ❌ No export/import logic |
| Creator/user isolation | ❌ No credential boundary |
| Multi-tenancy | ❌ No user-scoped data isolation |

---

## Proposed Changes

### M.1 — Environment CRUD & Bundle Serialization

Summary: Add environment management to ontology_ops + a serialization engine that exports workflow + tools + memory into a portable `.xio-env` bundle.

#### [NEW] [core/environment_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/environment_manager.py)

```python
class EnvironmentManager:
    """Manages portable workflow environments (create, serialize, restore)."""
    
    def create_environment(self, agent_id, env_type, manifest, visibility="private") -> str
    def get_environment(self, env_id) -> Optional[Dict]
    def list_environments(self, agent_id=None, visibility=None, limit=50) -> List[Dict]
    def update_environment(self, env_id, **fields) -> bool
    def delete_environment(self, env_id) -> bool
    
    def serialize_bundle(self, env_id) -> bytes
        """
        Export an environment as a portable .xio-env bundle:
        1. Collect manifest components (workflow graph, tools, memory snapshot, config)
        2. Serialize to JSON
        3. Compress with gzip
        4. Encrypt with Fernet (key from vault)
        5. Return bytes
        """
    
    def restore_bundle(self, bundle_bytes, executor_id) -> str
        """
        Import a .xio-env bundle into the local system:
        1. Decrypt + decompress
        2. Validate manifest integrity (checksum)
        3. Re-map vault:// references to executor's vault
        4. Import workflow graph into memory
        5. Register as new agent_environment
        6. Return new env_id
        """
```

#### [NEW] [core/bundle_format.py](file:///Users/karmareturns/Desktop/XIOPATH/core/bundle_format.py)

Bundle format definition:
```python
BUNDLE_MAGIC = b"XIOENV01"  # File magic bytes
BUNDLE_VERSION = 1

@dataclass
class BundleManifest:
    version: int
    creator_id: str
    environment_type: str  # "workflow_bundle" | "tool_kit" | "runtime_sandbox"
    execution_mode: str    # "minimal" | "full" | "marketplace"
    components: List[BundleComponent]
    workflow_vars: Dict[str, str]  # vault:// refs preserved
    compatible_runtimes: List[str]
    checksum: str
    created_at: str

@dataclass  
class BundleComponent:
    component_type: str  # "workflow_graph" | "memory_snapshot" | "tool_config" | "ai_context"
    data: Dict | bytes
    metadata: Dict
```

---

### M.2 — Marketplace API

Summary: REST endpoints for publishing, searching, installing, and managing marketplace environments.

#### [NEW] [api/routers/marketplace.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/marketplace.py)

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| POST | `/marketplace/publish` | Creator | Publish an environment to marketplace |
| GET | `/marketplace/browse` | Any | Browse available environments (paginated) |
| GET | `/marketplace/search` | Any | Search by keyword, category, rating |
| GET | `/marketplace/{env_id}` | Any | Get environment details |
| POST | `/marketplace/{env_id}/install` | User | Install environment for local use |
| DELETE | `/marketplace/{env_id}` | Creator/Admin | Unpublish from marketplace |
| GET | `/marketplace/my-published` | Creator | List creator's published environments |
| GET | `/marketplace/my-installed` | User | List user's installed environments |

#### Marketplace Listing Model
```python
class MarketplaceListing:
    env_id: str
    title: str
    description: str
    creator_id: str
    creator_alias: str
    category: str       # "automation" | "scraping" | "testing" | "data-extraction"
    tags: List[str]
    execution_mode: str
    install_count: int
    rating: float
    review_count: int
    version: str
    compatible_runtimes: List[str]
    published_at: str
```

---

### M.3 — Creator/User Isolation

Summary: Enforce credential boundary — creator's `vault://` references are **never** exposed to the executor. Executor's vault is used at runtime.

#### [MODIFY] [core/environment_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/environment_manager.py)

```python
def remap_vault_references(self, manifest: Dict, executor_id: str) -> Dict:
    """
    Scan all vault:// references in the bundle and remap them
    to the executor's vault namespace.
    
    Creator's vault://login_email → Executor's vault://login_email
    (same key name, different vault scope)
    
    If executor's vault doesn't have the required key,
    return a list of missing credentials for the user to fill.
    """
```

#### [NEW] [core/tenant_context.py](file:///Users/karmareturns/Desktop/XIOPATH/core/tenant_context.py)

```python
class TenantContext:
    """
    Tracks the current execution tenant (user/creator).
    Used by middleware to scope data access.
    """
    user_id: str
    role: str           # "creator" | "user" | "admin"
    vault_namespace: str
    environment_id: Optional[str]
```

> [!IMPORTANT]
> **Credential boundary rule**: When executing a marketplace workflow, ALL `vault://` references resolve against the **executor's** vault, not the creator's. The bundle never contains actual secrets — only key names.

---

### M.4 — Environment Execution Engine

Summary: Download, restore, and execute a marketplace environment with the executor's own credentials.

#### [NEW] [core/environment_executor.py](file:///Users/karmareturns/Desktop/XIOPATH/core/environment_executor.py)

```python
class EnvironmentExecutor:
    """Executes a marketplace environment bundle."""
    
    async def execute(self, env_id: str, executor_id: str, 
                       user_context: Dict = None) -> Dict:
        """
        1. Load environment from agent_environments table
        2. Validate executor has required vault keys
        3. Remap vault:// references to executor's namespace
        4. Restore workflow graph into temporary memory
        5. Execute via WorkflowOrchestrator
        6. Return results + cleanup temp state
        """
    
    def validate_prerequisites(self, env_id: str, executor_id: str) -> Dict:
        """
        Check if executor has all required credentials.
        Returns: {"ready": bool, "missing_keys": [...]}
        """
```

---

### M.5 — Alembic Migration: Marketplace Tables

Summary: Add `marketplace_listings` and `marketplace_reviews` tables.

#### [NEW] Alembic migration: `add_marketplace_tables`

```sql
CREATE TABLE marketplace_listings (
    id TEXT PRIMARY KEY,
    environment_id TEXT NOT NULL,    -- → agent_environments.id
    title TEXT NOT NULL,
    description TEXT,
    category TEXT DEFAULT 'automation',
    tags TEXT,                       -- JSON array
    creator_id TEXT NOT NULL,
    
    -- STATS
    install_count INTEGER DEFAULT 0,
    rating_sum REAL DEFAULT 0,
    review_count INTEGER DEFAULT 0,
    
    -- LIFECYCLE
    published_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP,
    state TEXT DEFAULT 'active',     -- "active" | "suspended" | "archived"
    
    UNIQUE(environment_id)
);

CREATE TABLE marketplace_reviews (
    id TEXT PRIMARY KEY,
    listing_id TEXT NOT NULL,        -- → marketplace_listings.id
    reviewer_id TEXT NOT NULL,
    rating INTEGER NOT NULL,         -- 1-5
    comment TEXT,
    created_at TIMESTAMP NOT NULL,
    
    UNIQUE(listing_id, reviewer_id)  -- One review per user per listing
);
```

Indexes: `ix_listings_category`, `ix_listings_creator`, `ix_reviews_listing`.

---

### M.6 — Multi-Tenancy Middleware

Summary: Scope all data access by the authenticated user. Prevent cross-tenant data leaks.

#### [NEW] [api/middleware/tenant_scope.py](file:///Users/karmareturns/Desktop/XIOPATH/api/middleware/tenant_scope.py)

```python
class TenantScopeMiddleware:
    """
    Injects TenantContext into request.state based on the authenticated user.
    Downstream handlers use this to scope queries.
    """
    async def dispatch(self, request, call_next):
        # Extract user from JWT (already done by auth)
        user = request.state.user  # Set by auth middleware
        request.state.tenant = TenantContext(
            user_id=user["sub"],
            role=user.get("role", "user"),
            vault_namespace=f"vault_{user['sub']}",
        )
        return await call_next(request)
```

---

## Verification Plan

### Automated Tests

```bash
python -m pytest tests/ -q --tb=short
python -m pytest tests/test_phase_m.py -v
```

### New Tests
- `test_bundle_serialize_restore` — round-trip: create → serialize → restore → verify
- `test_vault_remap` — creator's vault refs never leak to executor
- `test_marketplace_publish_browse` — publish + search + install lifecycle
- `test_marketplace_auth` — only creators can publish, only owners can unpublish
- `test_environment_execution` — install + execute with user credentials
- `test_tenant_isolation` — user A cannot see user B's private environments

### Manual Verification
- Publish a workflow environment, install as different user, execute with own vault keys
