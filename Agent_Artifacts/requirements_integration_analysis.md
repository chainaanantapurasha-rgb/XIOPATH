# Architectural Requirements Analysis — Integration Map

> **Purpose**: Determine where 3 new architectural requirements fit within the existing [Ontology Blueprint](file:///Users/karmareturns/.gemini/antigravity/brain/ff0504f6-2ac1-45a3-a243-a66304e39cb3/implementation_plan.md) and [Supplements](file:///Users/karmareturns/Desktop/XIOPATH/Agent_Artifacts/supplements.md).

---

## Requirement 1: Extended Agent Lifecycle Ontology

### What You Asked

> _"There are many operations for an agent's pre-birth and post-birth stages: proposition, implementation, experimentation, initiation, updation, upgradation, scaling, terminations and demolitions... There needs to be a strict ontology schema for any aspects to be accounted about an object."_

### The Gap in the Current Blueprint

The current `agent_state` table (Blueprint §3.1) only tracks **runtime lifecycle transitions**:

```
dormant → initializing → active → suspended → terminated
```

This covers only the **post-birth operational phase**. It completely misses:

- The **pre-birth** stages where an agent is conceived, designed, and tested before it ever becomes `active`
- The **evolutionary** stages where a living agent is upgraded, scaled, or deprecated
- The **collaborative dimension** — WHO is performing each operation, and who collaborated

### The Solution: Agent Operation Ledger

A new conceptual layer that treats every operation on an agent as a **first-class, auditable event** involving one or more collaborative agents.

#### Complete Agent Lifecycle Phases

```mermaid
graph LR
    subgraph PRE_BIRTH["Pre-Birth (Design Time)"]
        P1["1. PROPOSITION<br/>Idea conceived"]
        P2["2. DESIGN<br/>Schema/spec defined"]
        P3["3. IMPLEMENTATION<br/>Code/config written"]
        P4["4. EXPERIMENTATION<br/>Tested in sandbox"]
        P5["5. VALIDATION<br/>Approved for deployment"]
    end

    subgraph BIRTH["Birth (Instantiation)"]
        B1["6. INITIATION<br/>Agent instantiated"]
    end

    subgraph POST_BIRTH["Post-Birth (Operational)"]
        O1["7. ACTIVE<br/>Running normally"]
        O2["8. UPDATION<br/>Config/args patched"]
        O3["9. UPGRADATION<br/>Version upgraded"]
        O4["10. SCALING<br/>Replicas added/removed"]
        O5["11. SUSPENSION<br/>Temporarily paused"]
        O6["12. MIGRATION<br/>Moved to new host"]
    end

    subgraph END_OF_LIFE["End of Life"]
        E1["13. TERMINATION<br/>Gracefully stopped"]
        E2["14. DEMOLITION<br/>Permanently destroyed"]
        E3["15. ARCHIVAL<br/>Preserved for reference"]
    end

    P1 --> P2 --> P3 --> P4 --> P5 --> B1
    B1 --> O1
    O1 --> O2 --> O1
    O1 --> O3 --> O1
    O1 --> O4 --> O1
    O1 --> O5 --> O1
    O1 --> O6 --> O1
    O1 --> E1 --> E2
    E1 --> E3
    O5 --> E1
```

#### Where This Fits in the Blueprint

> [!IMPORTANT]
> **This extends Blueprint §3.1 (`agent_state` table)** — the current table needs two major changes:

**Change 1**: Replace the simple `state` enum with the full lifecycle vocabulary:

```diff
  agents.state column:
-   "dormant | initializing | active | suspended | terminated"
+   "proposed | designed | implementing | experimenting | validated |
+    initializing | active | updating | upgrading | scaling |
+    suspended | migrating | terminating | terminated | demolished | archived"
```

**Change 2**: Extend `agent_state` table to track **collaborative operations**:

```sql
-- MODIFIED: agent_state → agent_operations (renamed for clarity)
CREATE TABLE agent_operations (
    id TEXT PRIMARY KEY,            -- UUIDv7
    agent_id TEXT NOT NULL,         -- → agents.id (the subject)
    operation TEXT NOT NULL,        -- proposition | design | implementation | experimentation
                                   -- | validation | initiation | updation | upgradation
                                   -- | scaling | suspension | migration | termination
                                   -- | demolition | archival
    from_state TEXT,                -- State before this operation
    to_state TEXT,                  -- State after this operation
    trigger TEXT,                   -- What caused it: user_command | schedule | auto | error
    
    -- COLLABORATIVE DIMENSION (NEW)
    initiated_by TEXT NOT NULL,     -- → agents.id (who started this operation)
    collaborators TEXT,             -- JSON array of {agent_id, role_in_operation}
    
    -- OPERATION CONTEXT (NEW)
    scope TEXT,                     -- "agent" | "component" | "ecosystem"
    depth_level INTEGER DEFAULT 0,  -- 0 = the agent itself, 1 = sub-component, 2 = sub-sub...
    parent_operation_id TEXT,       -- → agent_operations.id (for nested operations)
    
    -- EVIDENCE (NEW)
    artifacts TEXT,                 -- JSON: {plan_id, test_results, approval_record, diff_hash}
    rationale TEXT,                 -- Why this operation was performed
    outcome TEXT,                   -- "success" | "partial" | "failed" | "pending"
    
    metadata TEXT,                  -- JSON: any additional context
    started_at TIMESTAMP NOT NULL,
    completed_at TIMESTAMP,         -- NULL if still in progress
    duration_ms INTEGER             -- Computed on completion
);
```

#### Your Current Collaboration — Modeled

You said: _"Currently we're (you and me) are in the collaboration for the project itself and for its many elementary parts."_

Here's how this exact scenario would be recorded:

```json
// Operation: Designing the XIOPATH ecosystem ontology
{
    "id": "op_001",
    "agent_id": "xiopath_ecosystem",        // The ecosystem itself is an agent
    "operation": "design",
    "from_state": "proposed",
    "to_state": "designing",
    "trigger": "user_command",
    "initiated_by": "human_super_admin",     // You
    "collaborators": [
        {"agent_id": "ai_antigravity", "role": "architect"},
        {"agent_id": "human_super_admin", "role": "director"}
    ],
    "scope": "ecosystem",
    "depth_level": 0,
    "artifacts": {
        "plan_id": "ontology_blueprint_v2",
        "research_reports": ["db_schema_analysis", "runtime_analysis"]
    },
    "rationale": "Transform flat memory_nodes into universal agent ecosystem",
    "outcome": "pending",
    "started_at": "2026-07-06T11:00:00Z"
}

// Nested: Designing the locator sub-component
{
    "id": "op_002",
    "agent_id": "xiopath_locator_system",    // A component of the ecosystem
    "operation": "upgradation",
    "from_state": "active",
    "to_state": "upgrading",
    "trigger": "user_command",
    "initiated_by": "human_super_admin",
    "collaborators": [
        {"agent_id": "ai_antigravity", "role": "implementer"},
        {"agent_id": "human_super_admin", "role": "reviewer"}
    ],
    "scope": "component",
    "depth_level": 1,
    "parent_operation_id": "op_001",         // Child of the ecosystem design
    "artifacts": {
        "plan_id": "implementation_plan_locator_overhaul",
        "test_results": "19/19 passed"
    },
    "outcome": "success",
    "completed_at": "2026-07-06T08:38:00Z"
}
```

#### Mathematical Foundation for Evolutionary Supervision

The operation ledger enables **quantitative queries** for long-term decision making:

```sql
-- Q: What's the upgrade frequency of agent X? (stability metric)
SELECT agent_id, COUNT(*) as upgrade_count,
       AVG(duration_ms) as avg_upgrade_time
FROM agent_operations 
WHERE operation IN ('updation', 'upgradation')
GROUP BY agent_id;

-- Q: Which agent pair collaborates most effectively? (team efficiency)
SELECT j.value->>'agent_id' as collaborator, 
       COUNT(*) as operations_together,
       AVG(CASE WHEN outcome='success' THEN 1.0 ELSE 0.0 END) as success_rate
FROM agent_operations, json_each(collaborators) j
WHERE initiated_by = 'human_super_admin'
GROUP BY j.value->>'agent_id';

-- Q: What's the lifecycle cost of agent X from birth to current? (evolution trace)
SELECT operation, from_state, to_state, rationale, started_at
FROM agent_operations
WHERE agent_id = 'colab_worker_alpha'
ORDER BY started_at ASC;

-- Q: Which components caused the most cascading failures? (risk analysis)
SELECT agent_id, COUNT(*) as failure_count
FROM agent_operations
WHERE outcome = 'failed' AND scope = 'component'
GROUP BY agent_id
ORDER BY failure_count DESC;
```

#### Supplements Cross-Reference

| Supplements Section | How This Extends It |
|---------------------|---------------------|
| §10.1 Audit Trail | `agent_operations` IS the audit trail — but with collaborative + outcome dimensions |
| §10.3 Access Control Audit | `initiated_by` + `collaborators` replaces simple auth logging |
| §2.2 Distributed Tracing | `parent_operation_id` creates operation chains across agents — a higher-level trace |
| §3.4 DLQ Improvements | Failed operations with `outcome='failed'` + `artifacts` replace loose DLQ files |

---

## Requirement 2: Inter-Runtime Connection Architecture

### What You Asked

> _"How two or multiple runtime nodes could communicate in a peer-to-peer or server-clients network using the tailsnet in a reliable way."_

### What the Colab Notebooks Reveal

**Colab_A** (Central API Node):
- Mounts Google Drive for persistent Tailscale identity + database
- Restores `tailscaled.state` from Drive → instant re-authentication
- Runs Flask/Waitress API on port 5000 bound to `0.0.0.0`
- Exposes: `/get_task` (dispatch), `/data` (receive), `/` (dashboard)
- Database: append-only JSONL on Google Drive (persistent across runtimes)
- Reachable at Tailscale IP (e.g., `100.96.27.123:5000`)

**Colab_B** (Worker Node):
- Same Drive-based Tailscale state persistence pattern
- Routes traffic through exit node via `tailscale set --exit-node=IP`
- **Exit nodes are dynamically changeable within a single runtime session** — this makes a single runtime accessible from any user's endpoint on demand
- Runs SOCKS5 proxy at `localhost:1055` for Tailnet-routed HTTP
- Self-healing daemon: detects Tailscale offline → auto-reboots
- Communicates with Colab_A via Tailnet HTTP: `requests.get(f"http://{COLAB_A_IP}:5000/get_task", proxies=tailnet_proxies)`
- 5-vector stealth browser fingerprinting (UA, platform, WebGL, workers, canvas)

### Where This Fits in the Blueprint

> [!IMPORTANT]
> **This extends Blueprint §4 (Runtime Topology) and §7 (Centralized + Decentralized)**

The current blueprint describes the topology abstractly. The Colab notebooks provide the **concrete implementation patterns** that need to be codified:

#### New Schema Addition: `runtime_connections` Table

```sql
CREATE TABLE runtime_connections (
    id TEXT PRIMARY KEY,                   -- UUIDv7
    source_agent_id TEXT NOT NULL,         -- → agents.id (who initiates)
    target_agent_id TEXT NOT NULL,         -- → agents.id (who receives)
    
    -- CONNECTION IDENTITY
    protocol TEXT NOT NULL,                -- "tailnet_http" | "tailnet_ws" | "tailnet_socks5" | "direct_http" | "direct_ws"
    transport TEXT NOT NULL,               -- "tailscale" | "wireguard" | "direct" | "tor"
    source_endpoint TEXT,                  -- "100.96.27.123:5000"
    target_endpoint TEXT,                  -- "100.86.149.127:8000"
    
    -- DYNAMIC EXIT NODE ROUTING
    -- Exit nodes are dynamically changeable within a single runtime session.
    -- This makes one runtime servable to multiple users sequentially.
    -- CONSTRAINT: Authenticated services/tools MUST be pinned to their
    -- corresponding exit node — switching exit node mid-session would
    -- break auth cookies, OAuth tokens, and geo-locked sessions.
    current_exit_node_ip TEXT,             -- Currently active exit node IP
    default_exit_node_ip TEXT,             -- Fallback exit node (from config)
    exit_node_agent_id TEXT,               -- → agents.id (whose IP to route through)
    proxy_config TEXT,                     -- JSON: {"socks5": "localhost:1055", "http": null}
    routing_rule TEXT,                     -- "host_via_admin_ip" | "worker_via_client_ip" | "dynamic" | "direct"
    
    -- SERVICE PINNING (authenticated tools bound to specific exit nodes)
    pinned_services TEXT,                  -- JSON: [{"service": "google_auth", "pinned_exit_ip": "100.x.x.x"},
                                           --        {"service": "tailscale_state", "pinned_exit_ip": "100.y.y.y"}]
    
    -- STATE PERSISTENCE
    auth_state_path TEXT,                  -- "/drive/MyDrive/Colab_A_Tailscale_State/tailscaled.state"
    auth_state_storage TEXT,               -- "google_drive" (decided)
    auth_persistence TEXT,                 -- "per_runtime" | "per_session" | "per_account"
    
    -- HEALTH
    state TEXT DEFAULT 'pending',          -- "pending" | "connected" | "degraded" | "disconnected"
    last_ping_ms INTEGER,
    last_verified_at TIMESTAMP,
    exit_node_switched_at TIMESTAMP,       -- Track when exit node was last changed
    
    created_at TIMESTAMP NOT NULL,
    metadata TEXT                          -- JSON: additional connection context
);
```

#### New `agents.config` Fields for Runtime Agents

```json
// Extended config for compute agents (fits into existing agents.config JSON)
{
    "config": {
        // Existing fields...
        "profile_id": "colab_worker_1",
        
        // NEW: Tailscale identity persistence
        "tailscale": {
            "state_storage": "google_drive",
            "state_path": "/drive/MyDrive/Colab_B_Tailscale_State/tailscaled.state",
            "exit_node_ip": "100.86.149.127",
            "socks5_port": 1055,
            "tun_mode": "userspace-networking",
            "auto_heal": true
        },
        
        // NEW: Proxy routing rule
        "routing_rule": {
            "type": "worker_via_client_ip",
            "comment": "Worker Runtimes route through client's residential IP"
        },
        
        // NEW: Stealth browser fingerprint profile
        "stealth_profile": {
            "dynamic_detection": true,
            "exit_node_os_match": true,
            "vectors": ["user_agent", "platform", "webgl", "workers", "canvas"]
        }
    }
}
```

#### Communication Topology Rules (Codified from Notebooks)

| Connection Type | Protocol | Routing Rule | Example |
|----------------|----------|--------------|---------|
| Super Admin → Master RT | Tailnet HTTP/WS | Direct (admin's own IP) | `http://100.x.x.x:8000` from Mac |
| Master RT → Host RT | Tailnet HTTP | Via admin's residential IP | Exit node = admin's Tailscale IP |
| Master RT → Work RT | Tailnet HTTP | Via client's residential IP | Exit node = client's Tailscale IP |
| Work RT → Master RT | Tailnet SOCKS5 | Via exit node (task dispatch) | `socks5h://127.0.0.1:1055` |
| Work RT ↔ Work RT | Tailnet P2P | Direct Tailnet (no exit node) | For data sharing between workers |
| Any RT → Central DB | Tailnet HTTP | Via nearest exit node | PostgreSQL over Tailnet |

#### Supplements Cross-Reference

| Supplements Section | How This Extends It |
|---------------------|---------------------|
| §1.5 WebSocket Auth | Tailnet provides transport-level auth; JWT on top for application-level |
| §3.1 Circuit Breakers | Self-healing Tailscale daemon pattern from Colab_B = circuit breaker for network layer |
| §9.2 Secrets Management | Tailscale state files are secrets — must be encrypted before Drive storage |
| §14.1 Tier Map | Directly maps routing rules to Tier 1/2 separation |

---

## Requirement 3: Persisted Session Storage

### What You Asked

Four sub-requirements (A–D) plus a research direction on Portable Agentic Workflow Environments.

### 3A: Persistent Google Session via Centralised Profile Storage

> [!IMPORTANT]
> **This extends Blueprint §2.3** (agent mapping for Google Drive sync) **and Supplements §9.2** (secrets management)

#### New Schema: `agent_profiles` Table

```sql
CREATE TABLE agent_profiles (
    id TEXT PRIMARY KEY,                   -- UUIDv7
    agent_id TEXT NOT NULL,                -- → agents.id (which runtime/service owns this)
    profile_type TEXT NOT NULL,            -- "browser_chrome" | "tailscale" | "cli_tool" | "ai_context"
    account_identity TEXT,                 -- "user@gmail.com" | "tailscale_node_key" | null
    
    -- STORAGE
    storage_backend TEXT NOT NULL,         -- "google_drive" | "s3" | "vault" | "local"
    storage_path TEXT NOT NULL,            -- "/drive/MyDrive/profiles/chrome_profile_1.xio"
    storage_folder_id TEXT,               -- Google Drive folder ID for shared access
    
    -- ENCRYPTION
    encryption_method TEXT DEFAULT 'fernet',  -- "fernet" | "aes256_gcm" | "none"
    encryption_key_ref TEXT,               -- Reference to vault key (not the key itself)
    
    -- PERSISTENCE STRATEGY (from your requirement)
    persistence_mode TEXT NOT NULL,         -- "periodic" | "on_milestone" | "on_terminate" | "once_per_account"
    save_interval_seconds INTEGER,          -- For periodic: 600 (10 min)
    last_saved_at TIMESTAMP,
    save_count INTEGER DEFAULT 0,
    
    -- PROFILE HEALTH
    state TEXT DEFAULT 'fresh',             -- "fresh" | "active" | "stale" | "corrupted"
    checksum TEXT,                          -- SHA-256 of last saved profile
    size_bytes INTEGER,
    
    -- LIFECYCLE
    created_at TIMESTAMP NOT NULL,
    expires_at TIMESTAMP,                   -- For session-bound profiles
    metadata TEXT                            -- JSON: browser version, auth tokens, etc.
);
```

#### Persistence Modes Explained

| Mode | When Saved | Use Case |
|------|-----------|----------|
| `periodic` | Every N seconds (default: 600s) | Chrome browser profiles during active scraping |
| `on_milestone` | After each meaningful workflow completion | Save after login, after form submit, after payment |
| `on_terminate` | Once, just before runtime shuts down | Minimum viable persistence |
| `once_per_account` | First auth only, never re-saved | Tailscale identity, long-lived API tokens |

### 3B: Profile-Based Runtime Bootstrapping with Proxy Routing

> [!IMPORTANT]
> **This extends Blueprint §4 (Runtime Topology)** — adds a formal boot sequence

#### Boot Sequence as `agent_operations` Chain

```json
[
    {"operation": "initiation", "step": 1, "action": "download_profile",
     "detail": "Pull encrypted Chrome profile from Drive for account X"},
    
    {"operation": "initiation", "step": 2, "action": "decrypt_profile",
     "detail": "Decrypt .xio profile using vault key"},
    
    {"operation": "initiation", "step": 3, "action": "configure_tailscale",
     "detail": "Restore tailscaled.state, boot daemon"},
    
    {"operation": "initiation", "step": 4, "action": "set_routing_rule",
     "detail": "Apply proxy routing: host_via_admin_ip OR worker_via_client_ip"},
    
    {"operation": "initiation", "step": 5, "action": "launch_browser",
     "detail": "Launch stealth browser with restored profile"},
    
    {"operation": "initiation", "step": 6, "action": "navigate_colab",
     "detail": "Open Colab in browser, start new runtime from within"},
    
    {"operation": "initiation", "step": 7, "action": "register_agent",
     "detail": "Self-register into agents table, report ready to master"}
]
```

#### Proxy Routing Rules (New `agents.config` Fields)

```json
{
    "routing_rules": {
        "host_runtimes": {
            "exit_node": "super_admin_residential_ip",
            "rationale": "Host infra must appear from admin's location"
        },
        "worker_runtimes": {
            "exit_node": "client_residential_ip",
            "rationale": "Workers must appear from client's location for geo-specific tasks"
        }
    }
}
```

### 3C: Runtime Keepalive & Session Continuity

> [!IMPORTANT]
> **This extends Blueprint §7 (Centralized + Decentralized)** — adds keepalive as a new agent_edges type
>
> **Decision**: A **Dedicated Keepalive Agent** (type: `compute.sub_runtime`, role: `keepalive_sentinel`) will own this responsibility — cleanest separation of concerns.

#### Keepalive Agent Design

A lightweight, single-purpose agent whose only job is maintaining Colab runtime sessions:

```sql
-- The keepalive agent itself
INSERT INTO agents (id, agent_type, agent_subtype, role, alias, parent_id)
VALUES ('keepalive_sentinel_1', 'compute', 'sub_runtime', 'keepalive_sentinel',
        'Keepalive Sentinel Alpha', 'master_runtime');

-- Its relationships to each managed runtime
INSERT INTO agent_edges (source_id, target_id, edge_type, config)
VALUES (
    'keepalive_sentinel_1',
    'colab_runtime_1', 
    'keeps_alive',
    '{
        "strategy": "periodic_visit",
        "interval_seconds": 2100,
        "activity_duration_seconds": 30,
        "max_idle_before_death_seconds": 5400,
        "actions": ["navigate_to_notebook", "verify_connection", "simulate_activity", "close_tab"]
    }'
);
```

#### Smart Resumability & Recovery

The keepalive agent must handle disconnection gracefully with both soft and hard enforcement:

```mermaid
stateDiagram-v2
    [*] --> ALIVE: Runtime started
    ALIVE --> IDLE: No activity for 30min
    IDLE --> KEEPALIVE_PENDING: Timer fires (every 35min)
    
    KEEPALIVE_PENDING --> VISITING: Sentinel opens notebook tab
    VISITING --> VERIFIED: Connection confirmed
    VISITING --> SOFT_RECOVERY: Connection unstable
    VERIFIED --> ALIVE: Activity simulated, tab closed
    
    state SOFT_RECOVERY {
        [*] --> CHECKPOINT_SAVE: Save internal process state
        CHECKPOINT_SAVE --> RETRY_CONNECT: Attempt reconnect
        RETRY_CONNECT --> RESUMED: Success
        RETRY_CONNECT --> RETRY_CONNECT: Retry (3 attempts, exponential backoff)
        RETRY_CONNECT --> ESCALATE: All retries failed
    }
    
    SOFT_RECOVERY --> ALIVE: RESUMED
    SOFT_RECOVERY --> HARD_RECOVERY: ESCALATE
    
    state HARD_RECOVERY {
        [*] --> SERIALIZE_STATE: Serialize full runtime state to Drive
        SERIALIZE_STATE --> TERMINATE_OLD: Kill stale runtime
        TERMINATE_OLD --> BOOT_NEW: Launch fresh Colab runtime
        BOOT_NEW --> RESTORE_STATE: Download & restore serialized state
        RESTORE_STATE --> RESUME_PROCESS: Resume from checkpoint
    }
    
    HARD_RECOVERY --> ALIVE: Process resumed on new runtime
    HARD_RECOVERY --> DEAD: Boot failed (alert super_admin)
    
    IDLE --> DEAD: No keepalive for 1.5hrs
    DEAD --> [*]: Runtime terminated
```

**Soft enforcement**: Checkpoint internal process state → retry connection → resume from checkpoint if reconnected.

**Hard enforcement**: Serialize full runtime state to Google Drive → terminate stale runtime → boot fresh runtime → restore state → resume from last checkpoint.

The key invariant: **internal processes must always be resumable from their last serialized checkpoint**, regardless of whether the underlying Colab VM survived.

### 3D: Sandboxed Service State Persistence & Portable Agent Environments

> [!IMPORTANT]
> **This is a NEW section in the Blueprint** — not covered by any existing section. It introduces the concept of **Agent Environments**.

#### New Schema: `agent_environments` Table

```sql
CREATE TABLE agent_environments (
    id TEXT PRIMARY KEY,                    -- UUIDv7
    agent_id TEXT NOT NULL,                 -- → agents.id
    environment_type TEXT NOT NULL,         -- "runtime_sandbox" | "workflow_bundle" | "tool_kit"
    
    -- CONTENTS MANIFEST
    manifest TEXT NOT NULL,                 -- JSON: list of all components in this environment
    -- Example manifest:
    -- {
    --   "services": [
    --     {"name": "tailscale", "state_profile_id": "prof_001", "restore_order": 1},
    --     {"name": "chrome", "state_profile_id": "prof_002", "restore_order": 2}
    --   ],
    --   "tools": ["dom_inspector", "vision_matcher", "captcha_solver"],
    --   "ai_context": {
    --     "memory_snapshot_id": "snap_001",
    --     "skills": ["browser_automation", "data_extraction"],
    --     "model_preferences": {"inference": "gemini-2.0-flash"}
    --   },
    --   "workflow_vars": {"login_email": "vault://user_email"}
    -- }
    
    -- STORAGE
    storage_backend TEXT NOT NULL,          -- "google_drive" | "s3" | "vault"
    storage_path TEXT NOT NULL,
    bundle_checksum TEXT,                   -- SHA-256 of the serialized bundle
    bundle_size_bytes INTEGER,
    
    -- PORTABILITY
    is_portable BOOLEAN DEFAULT FALSE,      -- Can other agents download and execute this?
    visibility TEXT DEFAULT 'private',      -- "private" | "shared" | "marketplace"
    compatible_runtimes TEXT,               -- JSON: ["compute.work_runtime", "compute.host_runtime"]
    
    -- LIFECYCLE
    created_at TIMESTAMP NOT NULL,
    last_serialized_at TIMESTAMP,
    version TEXT DEFAULT '1.0.0',
    state TEXT DEFAULT 'active'             -- "active" | "archived" | "corrupted"
);
```

#### The Portable Workflow Environment Vision

```mermaid
graph TD
    subgraph CREATION["Environment Creation (on Runtime A)"]
        W1["Workflow Agent<br/>(amazon_login)"]
        T1["Tools: dom_inspector,<br/>captcha_solver"]
        C1["AI Context: memory<br/>snapshot + skills"]
        S1["Services: Tailscale state,<br/>Chrome profile"]
    end

    W1 --> BUNDLE["📦 Serialized Bundle<br/>(encrypted .xio-env)"]
    T1 --> BUNDLE
    C1 --> BUNDLE
    S1 --> BUNDLE

    BUNDLE --> DRIVE["☁️ Google Drive<br/>(centralized storage)"]

    DRIVE --> R2["⚙️ Runtime B<br/>downloads bundle"]
    DRIVE --> R3["⚙️ Runtime C<br/>downloads bundle"]

    R2 --> RESTORE2["Restore: tools + context<br/>+ services + workflow"]
    R3 --> RESTORE3["Restore: tools + context<br/>+ services + workflow"]

    RESTORE2 --> EXEC2["Execute workflow<br/>as sub-agent"]
    RESTORE3 --> EXEC3["Execute workflow<br/>as sub-agent"]
```

> [!NOTE]
> **Decision**: Build the base for **Marketplace-ready** environments, but with **parameterized execution modes**:
>
> | Execution Mode | Who Uses It | What's Included |
> |---------------|-------------|----------------|
> | `minimal` | User requests lightweight setup | Tools + memory context only (no service state) |
> | `full` | Creator testing their own workflow | Tools + memory + service states + browser profiles |
> | `marketplace` | End user from marketplace | Full bundle, but user's own credentials injected via vault |
> | `creator_branded` | Creator using preferred profile signature | Full bundle with creator's profile + signing |
>
> Non-admin users are **always bound to use their own credentials** when executing a marketplace workflow — the environment bundle provides the tools and logic, but credential slots (`vault://` references) are resolved against the **executor's** vault, not the creator's.

---

## Integration Summary: Where Everything Fits

### Blueprint Changes Required

| Blueprint Section | Change Type | What Changes |
|-------------------|------------|--------------|
| §2.1 Agent Abstraction | **EXTEND** | Add `lifecycle_phase` alongside `state` to cover pre-birth phases |
| §3.1 `agent_state` table | **RENAME + EXTEND** | → `agent_operations` with collaborative fields, scope, artifacts |
| §3.1 ERD | **ADD 3 TABLES** | `runtime_connections`, `agent_profiles`, `agent_environments` |
| §3.2 Table purposes | **ADD** | Document new tables' centralized/decentralized nature |
| §4 Runtime Topology | **EXTEND** | Add routing rules, keepalive edges, boot sequence |
| §4.1 agent_edges | **ADD** | New edge type: `keeps_alive` |
| §5 Permissions | **EXTEND** | Profile access permissions in `capability_grants` |
| §6 Dynamic Args | **EXTEND** | `config.tailscale`, `config.routing_rule`, `config.stealth_profile` |
| §7 Central + Decentral | **EXTEND** | Profile sync patterns, environment portability |
| §9 Open Questions | **ADD Q5** | Profile storage backend (Drive vs S3 vs both?) |

### Supplements Sections Affected

| Supplements Section | Impact |
|---------------------|--------|
| §0 Critical Fixes | Unaffected — still P0 |
| §1.5 WebSocket Auth | Extended by Tailnet transport-level auth |
| §2.2 Distributed Tracing | Extended by `parent_operation_id` chains in `agent_operations` |
| §3.1 Circuit Breakers | Extended by self-healing Tailscale pattern |
| §7.2 Schema Migrations | Now 10 tables instead of 7 (3 new) |
| §9.2 Secrets Management | Extended by profile encryption + vault key references |
| §10.1 Audit Trail | Replaced by `agent_operations` (more comprehensive) |
| §12.1 Plugin Sandboxing | Extended by `agent_environments` (portable sandboxes) |
| §14.1 Tier Map | Extended by explicit routing rules per tier |

### Resolved Questions

> [!TIP]
> ### ✅ Q5: Profile Storage Backend → **Google Drive**
> Using Google Drive for now. Encrypted profiles stored in shared/group Drive folders.
> Can be extended to S3 later if rate limits become a bottleneck at scale.

> [!TIP]
> ### ✅ Q6: Environment Portability → **Marketplace-ready with Parameterized Modes**
> Base: full marketplace-ready bundles. Execution modes: `minimal`, `full`, `marketplace`, `creator_branded`.
> Non-admin users always use their own credentials. Creator's vault refs ≠ executor's vault refs.

> [!TIP]
> ### ✅ Q7: Keepalive Ownership → **Dedicated Keepalive Agent**
> A `compute.sub_runtime` agent with role `keepalive_sentinel`. Smart soft/hard recovery.
> Internal processes must be resumable and recoverable across disconnections.

---

## Requirement 4: CI/CD Git Versioning for Agent Collaboration

### What You Asked

> _"A human agent can maintain CI/CD (git versioning) optionally for their collaborated agents. AI agents can maintain versioning itself if there's no human collaborator; otherwise, human agent's permission is required."_

### Why This Matters

Agents evolve through operations (proposition → implementation → upgradation → ...). Without version control, there's no way to:
- **Roll back** a bad upgrade to a known-good state
- **Diff** what changed between two versions of an agent's config, tools, or environment
- **Branch** an agent to experiment without affecting the production instance
- **Audit** exactly which human or AI made each change, when, and why
- **Reproduce** any historical state of the ecosystem

### Versioning Authority Rules

> [!CAUTION]
> **Authority Model**: Versioning is NOT optional — it always happens. What changes is WHO has commit authority.

| Scenario | Versioning Authority | Human Permission? |
|----------|---------------------|-------------------|
| Agent has **no** human collaborator | AI agent versions **autonomously** (auto-commit, auto-tag) | ❌ Not required |
| Agent has human collaborator(s) | AI **proposes** version; human must **approve** before commit | ✅ Required |
| Human directly edits agent | Human is the author; AI snapshots automatically | N/A (human IS the author) |
| Emergency rollback (system-triggered) | AI can rollback autonomously even with human collaborator | ❌ Bypassed (safety override, but logged + alerted) |

The system determines this by checking `agent_edges` for any `collaborates_with` or `maintains_repo` edge where the `source_id` is a `human.*` agent. If such an edge exists, the agent is **human-supervised** and all version commits require approval.

### Where This Fits

> [!IMPORTANT]
> **This adds a new dimension to the `agents` table and introduces a new `agent_versions` table.**
> It also creates a new edge type `maintains_repo` in `agent_edges`.

#### New Schema: `agent_versions` Table

```sql
CREATE TABLE agent_versions (
    id TEXT PRIMARY KEY,                    -- UUIDv7
    agent_id TEXT NOT NULL,                 -- → agents.id (which agent is versioned)
    
    -- VERSION IDENTITY
    version_tag TEXT NOT NULL,              -- Semver: "1.0.0", "1.1.0-beta", "2.0.0"
    version_hash TEXT NOT NULL,             -- SHA-256 of the serialized agent state
    parent_version_id TEXT,                 -- → agent_versions.id (previous version, forms chain)
    branch TEXT DEFAULT 'main',             -- Git-like branch: "main", "experiment/new-locator", "user/shahid/custom"
    
    -- SNAPSHOT (what this version captures)
    config_snapshot TEXT NOT NULL,           -- JSON: frozen copy of agents.config at this version
    runtime_args_snapshot TEXT,              -- JSON: frozen copy of agents.runtime_args (if relevant)
    tool_grants_snapshot TEXT,               -- JSON: list of capability_grant IDs active at this version
    environment_id TEXT,                     -- → agent_environments.id (if environment was bundled)
    
    -- CHANGE METADATA
    change_type TEXT NOT NULL,               -- "patch" | "minor" | "major" | "rollback" | "fork"
    change_summary TEXT,                     -- Human-readable: "Added captcha solver tool, updated stealth profile"
    diff_from_parent TEXT,                   -- JSON: structured diff showing what changed
    
    -- AUTHORSHIP (who made this change)
    authored_by TEXT NOT NULL,               -- → agents.id (human or AI who created this version)
    reviewed_by TEXT,                        -- → agents.id (optional reviewer/approver)
    operation_id TEXT,                       -- → agent_operations.id (links to the operation that caused this)
    
    -- AUTHORITY
    requires_human_approval BOOLEAN DEFAULT FALSE,  -- TRUE if agent has human collaborator
    approval_status TEXT,                    -- "pending" | "approved" | "rejected" | "auto_approved"
    approved_by TEXT,                        -- → agents.id (human who approved, NULL if auto)
    approved_at TIMESTAMP,
    
    -- CI/CD INTEGRATION (optional, human-managed)
    git_repo_url TEXT,                       -- "https://github.com/user/xiopath-agents"
    git_commit_hash TEXT,                    -- Corresponding git commit SHA
    git_branch TEXT,                         -- Corresponding git branch
    ci_pipeline_status TEXT,                 -- "pending" | "passed" | "failed" | "skipped"
    ci_pipeline_url TEXT,                    -- Link to CI run (GitHub Actions, etc.)
    
    -- STATE
    state TEXT DEFAULT 'active',             -- "active" | "superseded" | "rolled_back" | "archived"
    is_current BOOLEAN DEFAULT FALSE,        -- Only one version per agent per branch is current
    
    created_at TIMESTAMP NOT NULL
);
```

#### New Edge Type: `maintains_repo`

```sql
-- Human agent optionally links a git repo to an agent they collaborate on
INSERT INTO agent_edges (source_id, target_id, edge_type, config)
VALUES (
    'human_super_admin',
    'colab_worker_alpha',
    'maintains_repo',
    '{
        "git_repo": "https://github.com/shahid/xiopath-workers",
        "auto_commit": true,
        "commit_on": ["upgradation", "updation", "scaling"],
        "branch_strategy": "main + feature branches",
        "ci_enabled": true,
        "ci_provider": "github_actions"
    }'
);
```

#### Version Lifecycle Flow

```mermaid
graph TD
    subgraph CHANGE["Any Change to Agent"]
        C1["Agent config/tools/env modified"]
        C2["📝 Operation recorded in agent_operations"]
        C3["🔖 Version snapshot created"]
    end

    C1 --> C2 --> C3
    C3 --> CHECK{"Does agent have a\nhuman collaborator?"}

    CHECK -->|"No human collaborator"| AUTO_PATH
    CHECK -->|"Has human collaborator"| HUMAN_PATH

    subgraph AUTO_PATH["Autonomous AI Versioning"]
        A1["approval_status = 'auto_approved'"]
        A2["🔖 Version auto-committed"]
        A3["Git commit if repo linked"]
    end
    A1 --> A2 --> A3

    subgraph HUMAN_PATH["Human-Gated Versioning"]
        H1["approval_status = 'pending'"]
        H2["📨 Notification sent to human collaborator"]
        H3{"Human decision"}
        H4["✅ Approved: version committed"]
        H5["❌ Rejected: version discarded"]
    end
    H1 --> H2 --> H3
    H3 -->|"Approve"| H4
    H3 -->|"Reject"| H5

    H4 --> CI{"CI pipeline\nenabled?"}
    A3 --> CI
    CI -->|"Yes"| P1["🔄 Run CI pipeline"]
    CI -->|"No"| DONE["✅ Version active"]
    P1 --> P2{"🎯 Result"}
    P2 -->|"Pass"| DONE
    P2 -->|"Fail"| ROLLBACK["⏪ Auto-rollback to previous version"]
```

> [!WARNING]
> **Emergency Safety Override**: If the system detects a critical failure (agent crash, security breach, data corruption), it can trigger an autonomous rollback **even for human-supervised agents**. This is logged as `change_type='rollback'` with `approval_status='auto_approved'` and an alert is sent to all human collaborators.

#### Version Operations

```python
# Roll back an agent to a known-good version
def rollback_agent(agent_id: str, target_version_tag: str):
    version = get_version(agent_id, tag=target_version_tag)
    
    # Restore config from snapshot
    update_agent(agent_id, config=version.config_snapshot)
    
    # Restore tool grants
    revoke_all_grants(agent_id)
    restore_grants(version.tool_grants_snapshot)
    
    # Restore environment if applicable
    if version.environment_id:
        restore_environment(agent_id, version.environment_id)
    
    # Record the rollback as a new version
    create_version(agent_id, 
        change_type='rollback',
        change_summary=f'Rolled back to {target_version_tag}',
        parent_version_id=get_current_version(agent_id).id)
    
    # Log the operation
    create_operation(agent_id, operation='rollback',
        rationale=f'Reverted to version {target_version_tag}')

# Fork an agent (branch for experimentation)
def fork_agent(source_agent_id: str, branch_name: str) -> str:
    current = get_current_version(source_agent_id)
    
    # Create new agent as a copy
    forked_id = create_agent(
        parent_id=get_agent(source_agent_id).parent_id,
        config=current.config_snapshot,
        alias=f'{get_agent(source_agent_id).alias} [{branch_name}]'
    )
    
    # Create version on the new branch
    create_version(forked_id,
        change_type='fork',
        branch=branch_name,
        parent_version_id=current.id,
        change_summary=f'Forked from {source_agent_id} at {current.version_tag}')
    
    return forked_id
```

#### What Gets Versioned vs. What Doesn't

| Versioned (snapshots saved) | NOT Versioned (ephemeral) |
|----------------------------|---------------------------|
| `agents.config` (immutable init args) | `agents.runtime_args` (live mutable state) |
| `capability_grants` (tool permissions) | `event_log` entries (telemetry) |
| `agent_environments` (bundled environment) | `agents.last_heartbeat` (live health) |
| `agent_profiles` (encrypted session state) | `runtime_connections.state` (live connection) |
| `tool_registry` entries (tool definitions) | In-memory caches |

#### Supplements Cross-Reference

| Supplements Section | How CI/CD Extends It |
|---------------------|---------------------|
| §7.2 Alembic Migrations | Schema migrations are versioned by Alembic; agent configs are versioned by `agent_versions` |
| §7.4 Backup & Recovery | `agent_versions` IS the recovery mechanism — roll back to any point |
| §10.1 Audit Trail | `agent_versions.authored_by` + `.reviewed_by` = complete change attribution |
| §8.1 Documentation | Git repos linked via `maintains_repo` edges serve as living documentation |
| §9.3 Blue-Green Deployment | Branched versions enable blue-green: `main` branch = production, `canary` branch = new version |

---

## Final Table Count

```
Original Blueprint:  7 tables
After This Analysis: 11 tables

  agents                 (extended with lifecycle_phase)
  agent_operations       (renamed from agent_state, massively extended)
  agent_edges            (extended with keeps_alive, maintains_repo types)
  tool_registry          (unchanged)
  capability_grants      (unchanged)
  event_log              (unchanged)
  memory_nodes           (unchanged)
+ runtime_connections    (NEW — inter-runtime network topology with dynamic exit nodes)
+ agent_profiles         (NEW — encrypted session/profile persistence via Google Drive)
+ agent_environments     (NEW — portable sandboxed environments, marketplace-ready)
+ agent_versions         (NEW — CI/CD git versioning, rollback, forking, branching)
```
