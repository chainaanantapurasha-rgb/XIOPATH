# Phase S+1 — Ontology-First Phantom Integration

> Wire the Phantom Infrastructure into the Universal Agent Ontology so that
> **every phantom, every harvested resource, every provisioning step, and every
> member donor IS an agent** — preserving the "everything is an agent" philosophy
> that defines XIOPATH.

---

## The Problem: Ontology Bypass

The Phase S phantom build created a **parallel system** that duplicates and bypasses the ontology:

| Concept | Ontology System | Phantom System (Current) | Conflict |
|---------|----------------|-------------------------|----------|
| Entity registry | `agents` table (agent_type, agent_subtype) | `phantom_identities` table | ⚠️ Parallel registry |
| Lifecycle states | `LIFECYCLE_STATES` (14 states in [ontology_models.py](file:///Users/karmareturns/Desktop/XIOPATH/core/ontology_models.py#L46-L55)) | `PhantomState` enum (7 states in [models.py](file:///Users/karmareturns/Desktop/XIOPATH/phantom/models.py#L29-L38)) | ⚠️ Duplicate enum |
| Trust tiers | `trust_tier` in `mesh_nodes` D1 table | `TrustTier` enum in phantom models | ⚠️ Duplicate enum |
| Health tracking | `health_status` on Agent model | `HealthMonitor` standalone class | ⚠️ Disconnected |
| Operations ledger | `agent_operations` table | `ProvisioningJob` dataclass (in-memory only) | ⚠️ No persistence |
| Capability grants | `capability_grants` table + `tool_registry` | Hardcoded `FREE_TIER_LIMITS` dict | ⚠️ Not in ontology |
| Profiles | `AgentProfile` model (browser, tailscale) | `browser_profiles` table in vault | ⚠️ Duplicate store |
| Node registration | `mesh_nodes` D1 + `WorkerBootIntegration` | `harvester.py` raw HTTP POST | ⚠️ Bypasses ontology |
| Relationships | `agent_edges` (manages, delegates_to, ...) | None — no edges at all | ❌ Missing entirely |

> [!CAUTION]
> The phantom system currently operates as an **island** — its entities don't appear in the ontology graph, can't be queried via v2 API, have no lifecycle operations logged, and have no edges to other agents. This fundamentally breaks the "everything is an agent" guarantee.

---

## Proposed Changes

### Component 1: Ontology Type Extensions

Extend the canonical type registries in [ontology_models.py](file:///Users/karmareturns/Desktop/XIOPATH/core/ontology_models.py) to accommodate phantom entities. **No new tables** — phantoms become first-class rows in the existing `agents` table.

#### [MODIFY] [ontology_models.py](file:///Users/karmareturns/Desktop/XIOPATH/core/ontology_models.py)

**New agent subtypes** (added to documentation, validated on creation):

```
AGENT_SUBTYPES = {
    # Existing
    "human":     {"super_admin", "member", "creator"},
    "ai":        {"llm_worker", "embedding_worker"},
    "compute":   {"api_server", "colab_runtime",
                  # ── NEW: Phantom subtypes ──
                  "phantom_node",       # Composite phantom entity (Google + CF + GitHub + GPU)
                  "edge_worker",        # Individual CF Worker deployed on a phantom account
                  "gpu_node",           # Colab/Kaggle GPU session
                  "ci_runner",          # GitHub Actions runner
                 },
    "tool":      {"browser_tool",
                  # ── NEW: Phantom tools ──
                  "identity_forge",     # Synthetic identity generator
                  "sanitizer",          # Account sanitization pipeline
                  "session_migrator",   # IP migration engine
                  "profile_ager",       # 30-day warm-up scheduler
                  "resource_harvester", # Deploys Node Agents, creates D1/R2/KV
                 },
    "workflow":  {"task_workflow",
                  # ── NEW: Phantom workflows ──
                  "phantom_provision",  # End-to-end provisioning pipeline
                  "phantom_aging",      # Daily aging schedule
                  "phantom_health",     # Fleet health monitoring loop
                 },
    "ecosystem": {"xiopath",
                  # ── NEW ──
                  "phantom_mesh",       # The phantom mesh sub-ecosystem
                 },
}
```

**New edge types**:

```
EDGE_TYPES |= {
    "provisions",        # forge/workflow → phantom_node (created it)
    "donates_to",        # human.member → phantom_node (donated their device for verification)
    "harvests_from",     # harvester → phantom_node (extracted resources)
    "deployed_on",       # edge_worker/gpu_node → phantom_node (runs on this phantom's account)
    "sanitized_by",      # phantom_node → sanitizer tool (was sanitized by)
    "aged_by",           # phantom_node → profile_ager (is being aged by)
}
```

**New lifecycle states** (extend existing set):

```
LIFECYCLE_STATES |= {
    "provisioning",      # Phantom is being created (maps to PhantomState.PROVISIONING)
    "aging",             # Profile warm-up in progress (maps to PhantomState.AGING)
    "recovering",        # Auto-recovery in progress (maps to PhantomState.RECOVERING)
    "locked",            # Account locked/flagged (maps to PhantomState.LOCKED)
}
```

---

### Component 2: Phantom ↔ Ontology Bridge

A new bridge module that makes phantom operations speak the ontology's language.

#### [NEW] [phantom_ontology_bridge.py](file:///Users/karmareturns/Desktop/XIOPATH/phantom/ontology_bridge.py)

This is the **critical integration layer**. It ensures every phantom lifecycle event creates proper ontology records:

```python
class PhantomOntologyBridge:
    """Maps every phantom action to ontology operations."""

    def register_phantom_as_agent(phantom_id, identity_data, member_donor_id) -> Agent:
        """Create an Agent row for a new phantom.
        agent_type='compute', agent_subtype='phantom_node'
        config = encrypted reference to vault entry
        parent_id = phantom_mesh ecosystem agent"""

    def register_child_resource(phantom_agent_id, resource_type, resource_data) -> Agent:
        """For each harvested resource (CF Worker, D1, R2, GPU session),
        create a CHILD agent under the phantom.
        E.g., agent_type='compute', agent_subtype='edge_worker'
        Then create edge: phantom_node --[manages]--> edge_worker"""

    def record_provision_operation(phantom_agent_id, phase, from_state, to_state):
        """Log every pipeline phase as an AgentOperation.
        operation='implementation', trigger='system',
        scope='agent', rationale='Phase: google_creation'"""

    def create_donor_edge(member_agent_id, phantom_agent_id):
        """Create edge: human.member --[donates_to]--> phantom_node"""

    def register_phantom_tools() -> list[Tool]:
        """Register forge, sanitizer, migrator, ager, harvester
        as Tool entries in tool_registry. Idempotent."""

    def grant_phantom_capabilities(phantom_agent_id, tools: list):
        """Grant capability_grants so the phantom can use
        browser, inference, storage tools."""

    def update_phantom_health(phantom_agent_id, health_result):
        """Map HealthCheckResult → Agent.health_status update
        + Event log entry."""

    def map_phantom_state_to_lifecycle(phantom_state: PhantomState) -> (str, str):
        """Maps PhantomState enum → (lifecycle_state, lifecycle_phase).
        provisioning → ('provisioning', 'birth')
        aging → ('aging', 'birth')
        active → ('active', 'operational')
        locked → ('locked', 'operational')
        dead → ('terminated', 'end_of_life')
        revoked → ('archived', 'end_of_life')"""
```

**Key design rule**: `phantom/models.py` stays as internal data structures (they hold vault-specific fields like encrypted passwords, TOTP seeds). But the *identity* of each phantom lives in the `agents` table. The bridge maps between them.

---

### Component 3: Orchestrator Ontology Wiring

#### [MODIFY] [orchestrator.py](file:///Users/karmareturns/Desktop/XIOPATH/phantom/orchestrator.py)

Every pipeline phase now records an `AgentOperation` via the bridge:

```diff
 async def provision_phantom(self, member_donor_id, ...):
+    # Register phantom as ontology agent
+    phantom_agent = self.bridge.register_phantom_as_agent(phantom_id, identity, member_donor_id)
+
+    # Create donor edge: member → phantom
+    self.bridge.create_donor_edge(member_donor_id, phantom_id)
+
     # Phase 1: Identity Forge
+    self.bridge.record_provision_operation(phantom_id, "identity_forge", "proposed", "implementing")
     forge = IdentityForge(locale)
     identity = forge.forge_identity()
+    self.bridge.record_provision_operation(phantom_id, "identity_forge", "implementing", "validated")

     # Phase 3: Google Creation
+    self.bridge.record_provision_operation(phantom_id, "google_creation", "validated", "initializing")
     ...

     # Phase 7: Service Chain — register each service as a child agent
+    for service_name, service_result in chain_results.items():
+        self.bridge.register_child_resource(phantom_id, service_name, service_result)

     # Phase 8: Resource Harvest — register each resource as a child agent
+    for resource in harvest_result.get("cloudflare", []):
+        child = self.bridge.register_child_resource(phantom_id, resource["resource_type"], resource)
+        self.bridge.create_edge(phantom_id, child.id, "manages")

     # Phase 9: Mesh Registration
+    self.bridge.record_provision_operation(phantom_id, "mesh_registration", "initializing", "active")
+    self.bridge.update_phantom_health(phantom_id, {"overall_status": "healthy"})
```

---

### Component 4: Health Monitor → Ontology Events

#### [MODIFY] [health_monitor.py](file:///Users/karmareturns/Desktop/XIOPATH/phantom/health_monitor.py)

Health checks write to BOTH the phantom vault AND the ontology:

```diff
 async def check_phantom_health(self, phantom_id):
     result = HealthCheckResult(...)
     ...
+    # Update ontology agent health
+    self.bridge.update_phantom_health(phantom_id, result)
+    # Log health check as Event
+    self.bridge.log_event(phantom_id, "heartbeat", result.overall_status, result.to_dict())
```

---

### Component 5: Control Plane Route Extensions

#### [MODIFY] [main.py](file:///Users/karmareturns/Desktop/XIOPATH/deploy/control-plane/src/main.py)

Add phantom fleet management endpoints to the Control Plane:

```python
# New routes
ROUTES |= {
    ("POST", "/api/v1/phantom/provision"):     handle_phantom_provision,
    ("POST", "/api/v1/phantom/verify"):        handle_phantom_verify,
    ("GET",  "/api/v1/phantom/fleet"):         handle_phantom_fleet,
    ("GET",  "/api/v1/phantom/fleet/health"):  handle_phantom_fleet_health,
    ("POST", "/api/v1/phantom/aging/daily"):   handle_phantom_aging_tick,
    ("GET",  "/api/v1/phantom/capacity"):      handle_phantom_capacity,
}
```

These routes delegate to `PhantomOrchestrator` (via bridge) and ensure all state changes flow through the ontology.

---

### Component 6: D1 Schema Alignment

#### [MODIFY] [0002_phantom_vault.sql](file:///Users/karmareturns/Desktop/XIOPATH/deploy/control-plane/migrations/0002_phantom_vault.sql)

Add `ontology_agent_id` FK to phantom tables, linking them to the `mesh_nodes` table:

```diff
 CREATE TABLE IF NOT EXISTS phantom_identities (
     id              TEXT PRIMARY KEY,
+    ontology_agent_id TEXT,        -- FK → mesh_nodes.id (the phantom's agent in ontology)
     encrypted_data  TEXT NOT NULL,
     ...
 );

 CREATE TABLE IF NOT EXISTS harvested_resources (
     ...
+    ontology_agent_id TEXT,        -- FK → mesh_nodes.id (child agent for this resource)
     ...
 );

 CREATE TABLE IF NOT EXISTS provisioning_jobs (
     ...
+    ontology_operation_id TEXT,    -- FK → links to operation record chain
     ...
 );
```

---

### Component 7: Seed Phantom Ecosystem Agent

#### [MODIFY] [ontology_ops.py](file:///Users/karmareturns/Desktop/XIOPATH/core/ontology_ops.py)

Add the Phantom Mesh as a 5th seed agent under the XIOPATH Ecosystem:

```python
# 5. Phantom Mesh Sub-Ecosystem
phantom_mesh = Agent(
    agent_type="ecosystem", agent_subtype="phantom_mesh",
    role="phantom_orchestrator", alias="Phantom Mesh",
    parent_id=eco.id,
    state="active", lifecycle_phase="operational",
    created_by=sa.id, created_at=now,
    config={"description": "Volunteer compute network via phantom infrastructure"},
)
self.create_agent(phantom_mesh)
agents["phantom_mesh"] = phantom_mesh.id

# Edge: Ecosystem manages Phantom Mesh
self.create_edge(AgentEdge(
    source_id=eco.id, target_id=phantom_mesh.id,
    edge_type="manages", created_at=now,
))
```

All phantom agents will have `parent_id = phantom_mesh.id`.

---

### Component 8: Phantom Tools Registration

#### [NEW] [phantom_tools_seed.py](file:///Users/karmareturns/Desktop/XIOPATH/phantom/tools_seed.py)

Idempotent registration of phantom pipeline components as Tools in the ontology:

```python
PHANTOM_TOOLS = [
    Tool(name="IdentityForge",      tool_type="system", execution_mode="async",
         description="Generates synthetic identities with locale-aware data"),
    Tool(name="SanitizationPipeline", tool_type="system", execution_mode="async",
         description="Severs device linkage, rotates credentials, enables 2FA"),
    Tool(name="SessionMigrator",     tool_type="system", execution_mode="async",
         description="3-day gradual IP migration with travel-plausible hops"),
    Tool(name="ProfileAger",        tool_type="system", execution_mode="async",
         description="30-day profile warm-up with organic browsing patterns"),
    Tool(name="ResourceHarvester",   tool_type="system", execution_mode="async",
         description="Deploys Node Agents, creates D1/R2/KV, generates GPU notebooks"),
    Tool(name="PhantomOrchestrator", tool_type="system", execution_mode="async",
         description="End-to-end 9-phase provisioning pipeline"),
]
```

---

## Ontology Graph After Integration

```mermaid
graph TD
    SA["👤 Super Admin<br/>human.super_admin"]
    ECO["🌐 XIOPATH Ecosystem<br/>ecosystem.xiopath"]
    API["⚡ API Server<br/>compute.api_server"]
    LLM["🤖 LLM Worker<br/>ai.llm_worker"]
    PM["🕸️ Phantom Mesh<br/>ecosystem.phantom_mesh"]

    SA -->|manages| ECO
    ECO -->|manages| API
    ECO -->|manages| LLM
    ECO -->|manages| PM

    M1["👤 Member Alice<br/>human.member"]
    P1["🔮 Phantom-a1b2<br/>compute.phantom_node"]
    W1["☁️ CF Worker<br/>compute.edge_worker"]
    D1["💾 D1 Database<br/>tool.d1_store"]
    G1["🎮 Colab GPU<br/>compute.gpu_node"]
    GH1["⚙️ GH Actions<br/>compute.ci_runner"]

    M1 -->|donates_to| P1
    PM -->|manages| P1
    P1 -->|manages| W1
    P1 -->|manages| D1
    P1 -->|manages| G1
    P1 -->|manages| GH1

    FORGE["🔧 IdentityForge<br/>tool.identity_forge"]
    SANIT["🔧 Sanitizer<br/>tool.sanitizer"]
    HARV["🔧 Harvester<br/>tool.resource_harvester"]

    PM -->|provides_tool| FORGE
    PM -->|provides_tool| SANIT
    PM -->|provides_tool| HARV
    FORGE -->|provisions| P1
    SANIT -->|sanitized_by| P1
    HARV -->|harvests_from| P1
```

Every box = a row in `agents`. Every arrow = a row in `agent_edges`. Every state transition = a row in `agent_operations`. Every health check = a row in `event_log`.

---

## Summary of Files

| # | Action | File | What Changes |
|---|--------|------|-------------|
| 1 | MODIFY | [ontology_models.py](file:///Users/karmareturns/Desktop/XIOPATH/core/ontology_models.py) | Add phantom subtypes, edge types, lifecycle states |
| 2 | NEW | `phantom/ontology_bridge.py` | Bridge mapping phantom ops → ontology CRUD |
| 3 | MODIFY | [orchestrator.py](file:///Users/karmareturns/Desktop/XIOPATH/phantom/orchestrator.py) | Wire every phase through the bridge |
| 4 | MODIFY | [health_monitor.py](file:///Users/karmareturns/Desktop/XIOPATH/phantom/health_monitor.py) | Route health → ontology Agent.health_status + Event |
| 5 | MODIFY | [main.py](file:///Users/karmareturns/Desktop/XIOPATH/deploy/control-plane/src/main.py) | Add 6 phantom fleet management routes |
| 6 | MODIFY | [0002_phantom_vault.sql](file:///Users/karmareturns/Desktop/XIOPATH/deploy/control-plane/migrations/0002_phantom_vault.sql) | Add ontology_agent_id FKs |
| 7 | MODIFY | [ontology_ops.py](file:///Users/karmareturns/Desktop/XIOPATH/core/ontology_ops.py) | Seed Phantom Mesh ecosystem agent |
| 8 | NEW | `phantom/tools_seed.py` | Register phantom tools in tool_registry |
| 9 | MODIFY | [harvester.py](file:///Users/karmareturns/Desktop/XIOPATH/phantom/harvester.py) | Register each resource as child agent via bridge |
| 10 | MODIFY | [models.py](file:///Users/karmareturns/Desktop/XIOPATH/phantom/models.py) | Deprecate PhantomState/TrustTier; import from ontology |

---

## Verification Plan

### Automated Tests
```bash
# 1. Ontology model validation — new types/edges/states accepted
python -m pytest tests/test_ontology.py -v

# 2. Bridge integration — phantom create → agent row exists
python -c "
from phantom.ontology_bridge import PhantomOntologyBridge
bridge = PhantomOntologyBridge(ontology_manager)
agent = bridge.register_phantom_as_agent('test-id', {...}, 'donor-id')
assert agent is not None
assert bridge.get_agent(agent.id)['agent_subtype'] == 'phantom_node'
"

# 3. Full pipeline — provision creates agent + edges + operations
python -c "
from phantom.orchestrator import PhantomOrchestrator
# Run mock provision, verify ontology records created
"

# 4. Syntax validation of all modified files
python3 -c "import ast; [ast.parse(open(f).read()) for f in ['core/ontology_models.py', 'phantom/ontology_bridge.py', ...]]"
```

### Manual Verification
- Query `/api/v2/agents?agent_type=compute&agent_subtype=phantom_node` — should list all phantoms
- Query `/api/v2/agents/{phantom_id}/edges` — should show donor, child resources, tools
- Query `/api/v2/agents/{phantom_id}/operations` — should show full provision history
- Verify Phantom Mesh appears in the ontology seed: `GET /api/v2/agents?agent_type=ecosystem`
