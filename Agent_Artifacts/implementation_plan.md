# XIOPATH Universal Agent Ontology & Schema Blueprint

> **Version**: 2.0 (Research-Informed Final Draft)
> **Based on**: Deep analysis of 30+ source files across all subsystems

---

## 1. Core Philosophical Shift

Your current architecture centers on a flat `memory_nodes` table (31 columns) storing browser automation actions, with 4 additional tables (`users`, `client_votes`, `client_vote_counts`, `scheduled_jobs`, `sessions`) scattered across the codebase — some not even created in `_init_db()`. The vision demands a fundamental shift:

> **Everything is an Agent.** A human, an AI model, a Colab runtime, a browser tab, a tool function, a Chrome extension — all are agents with a type, role, position in a hierarchy, and permissions that define what they can do.

```
Current State:
  memory_nodes (31 cols, flat)
  users (4 cols, auth only)
  client_votes (tracking)
  client_vote_counts (anti-spam)
  scheduled_jobs (phantom — no CREATE TABLE!)
  sessions (phantom — no CREATE TABLE!)
  ChromaDB (4 vector collections)

Proposed State:
  agents (unified entity registry — absorbs users, workers, sessions)
  agent_edges (relationships — who controls/uses/supervises whom)
  agent_state (lifecycle audit trail)
  tool_registry (capability catalog)
  capability_grants (permission system)
  event_log (telemetry, heartbeats, metrics)
  memory_nodes (preserved — gains owner_agent_id FK)
  ChromaDB (preserved — no changes)
```

---

## 2. Universal Agent Ontology

### 2.1 The Agent Abstraction

Every entity in the ecosystem is an **Agent**. An agent is defined by:

| Property | Description |
|----------|-------------|
| **Identity** | Globally unique UUID + human-readable alias |
| **Type** | What kind of entity (`human`, `compute`, `ai`, `tool`, `service`, `data`) |
| **Subtype** | Specialization within type (`master_runtime`, `host_runtime`, `llm`, etc.) |
| **Role** | What it does (`super_admin`, `orchestrator`, `executor`, `observer`) |
| **Position** | Where in the hierarchy (`parent_id` → tree) |
| **State** | Current lifecycle phase (`dormant` → `initializing` → `active` → `suspended` → `terminated`) |
| **Capabilities** | What tools/permissions it has been granted |
| **Interface** | How it communicates (`ws`, `http`, `grpc`, `local_call`, `subprocess`) |
| **Config** | Immutable init-time arguments (frozen at creation) |
| **Runtime Args** | Mutable arguments that can change during lifetime |

### 2.2 Agent Type Taxonomy

```mermaid
graph TD
    AGENT["🔷 Agent<br/>(Abstract Base)"]

    AGENT --> HUMAN["👤 Human Agent"]
    AGENT --> COMPUTE["⚡ Compute Agent<br/>(Runtime)"]
    AGENT --> AI["🤖 AI Agent"]
    AGENT --> TOOL["🔧 Tool Agent<br/>(Function)"]
    AGENT --> SERVICE["☁️ Service Agent"]
    AGENT --> DATA["📦 Data Agent"]

    HUMAN --> SUPER_ADMIN["Super Admin<br/>(you — controls master)"]
    HUMAN --> CREATOR["Creator<br/>(builds workflows)"]
    HUMAN --> USER["End User<br/>(accesses marketplace)"]

    COMPUTE --> MASTER_RT["Master Runtime<br/>(your PC / main Colab)"]
    COMPUTE --> HOST_RT["Host Runtime<br/>(Server Colab instances)"]
    COMPUTE --> WORK_RT["Work Runtime<br/>(Workflow Colab workers)"]
    COMPUTE --> SUB_RT["Sub-Runtime<br/>(AgentLoop session)"]

    AI --> LLM["LLM Agent<br/>(Gemini, local models)"]
    AI --> EMBED["Embedding Agent<br/>(Qwen GPU / Gemini API)"]
    AI --> VISION["Vision Agent<br/>(OpenCV VisionMatcher)"]

    TOOL --> BROWSER_TOOL["Browser Tool<br/>(Playwright, UC)"]
    TOOL --> SCRIPT_TOOL["Script/Plugin<br/>(plugins/ directory)"]
    TOOL --> API_TOOL["API Tool<br/>(external HTTP calls)"]
    TOOL --> DOM_TOOL["DOM Tool<br/>(DOMInspector, content.js)"]

    SERVICE --> DB_SVC["Database Service<br/>(SQLite/PostgreSQL)"]
    SERVICE --> VECTOR_SVC["Vector Service<br/>(ChromaDB)"]
    SERVICE --> PROXY_SVC["Network Service<br/>(Tailscale, SOCKS5)"]
    SERVICE --> DRIVE_SVC["Storage Service<br/>(Google Drive sync)"]

    DATA --> MEMORY["Memory Store<br/>(MemoryManager)"]
    DATA --> WORKFLOW["Workflow<br/>(Reusable DAG)"]
```

### 2.3 The "Everything is an Agent" Mapping

| Current XIOPATH Entity | File/Location | → Agent Type.Subtype | Role |
|------------------------|---------------|---------------------|------|
| You (super admin) | — | `human.super_admin` | `super_admin` |
| Dashboard user | `users` table | `human.creator` or `human.user` | `creator` / `consumer` |
| FastAPI backend | `api/main.py` | `compute.host_runtime` | `api_server` |
| Colab worker | `colab_worker.py` | `compute.work_runtime` | `browser_executor` |
| LLM worker | `llm_worker/main.py` | `compute.work_runtime` | `inference_worker` |
| `AgentLoop` session | `core/agent_loop.py` | `compute.sub_runtime` | `action_executor` |
| `InteractiveRouter` | `core/chat_loop.py` | `compute.sub_runtime` | `cli_session` |
| Gemini API | `core/gemini_engine.py` | `ai.llm` | `inference_provider` |
| GPU Embedder | `colab_worker.py` | `ai.embedding` | `vector_encoder` |
| `VisionMatcher` | `core/vision_matcher.py` | `ai.vision` | `template_matcher` |
| Playwright browser | `core/playwright_ctl.py` | `tool.browser` | `page_automator` |
| Chrome extension | `frontend_extension/` | `tool.dom` | `dom_observer` |
| `DOMInspector` | `core/dom_inspector.py` | `tool.dom` | `dom_extractor` |
| Plugin (e.g. captcha solver) | `plugins/*.py` | `tool.script` | `plugin_executor` |
| `MemoryManager` | `core/memory_manager.py` | `data.memory` | `knowledge_store` |
| A saved workflow DAG | `data/graphs/*.json` | `data.workflow` | `reusable_automation` |
| Tailscale VPN | `colab_worker.py` | `service.network` | `vpn_mesh` |
| Google Drive sync | `colab_worker.py` | `service.storage` | `profile_backup` |
| SQLite/PostgreSQL | `core/database.py` | `service.database` | `relational_store` |
| ChromaDB | `MemoryManager` | `service.vector` | `vector_store` |

> [!IMPORTANT]
> **Not everything needs to be an agent.** Data artifacts (a single memory node, a screenshot, a DLQ entry, a log line) are **outputs** of agents, not agents themselves. The rule: _"Is it reusable/consistent and does it have a lifecycle?"_ → Agent. _"Is it a one-off data record?"_ → Artifact stored in `memory_nodes` or `event_log`.

---

## 3. Schema Design

### 3.1 Entity-Relationship Diagram

```mermaid
erDiagram
    agents ||--o{ agents : "parent_id (hierarchy)"
    agents ||--o{ agent_state : "lifecycle transitions"
    agents ||--o{ agent_edges : "source_id"
    agents ||--o{ agent_edges : "target_id"
    agents ||--o{ capability_grants : "agent_id (grantee)"
    tool_registry ||--o{ capability_grants : "tool_id"
    agents ||--o{ event_log : "actor_id"
    agents ||--o{ memory_nodes : "owner_agent_id"

    agents {
        TEXT id PK "UUIDv7 — globally unique, time-sortable"
        TEXT parent_id FK "→ agents.id (hierarchy tree)"
        TEXT agent_type "human | compute | ai | tool | service | data"
        TEXT agent_subtype "master_runtime | host_runtime | llm | browser | etc"
        TEXT role "super_admin | orchestrator | executor | observer"
        TEXT alias "Human-readable name, e.g. 'Colab Worker Alpha'"
        TEXT interface_protocol "ws | http | grpc | local | subprocess"
        TEXT interface_endpoint "ws://100.x.x.x:8000/... or null"
        TEXT config JSON "Immutable init-time args (frozen at creation)"
        TEXT runtime_args JSON "Mutable dynamic args (updated during lifetime)"
        TEXT permissions JSON "Explicit permission overrides"
        TEXT auth_credential JSON "password_hash, jwt, shared_secret, api_key"
        TEXT state "dormant | initializing | active | suspended | terminated"
        TEXT visibility "private | shared | public"
        TEXT created_by FK "→ agents.id (who created this)"
        TIMESTAMP created_at
        TIMESTAMP last_heartbeat "For compute agents: stale detection"
        TEXT metadata JSON "Extensible: system_info, device_type, etc"
    }

    agent_edges {
        TEXT id PK "UUIDv7"
        TEXT source_id FK "→ agents.id"
        TEXT target_id FK "→ agents.id"
        TEXT edge_type "controls | supervises | uses | produces | consumes | delegates_to"
        TEXT config JSON "Edge-specific: priority, conditions, etc"
        TIMESTAMP created_at
    }

    agent_state {
        TEXT id PK "UUIDv7"
        TEXT agent_id FK "→ agents.id"
        TEXT from_state "Previous state"
        TEXT to_state "New state"
        TEXT trigger "boot | heartbeat_timeout | user_command | error | etc"
        TEXT actor_id FK "→ agents.id (who triggered transition)"
        TEXT metadata JSON "Transition context"
        TIMESTAMP timestamp
    }

    tool_registry {
        TEXT id PK "UUIDv7"
        TEXT name "Unique tool name (e.g. 'dom_inspector')"
        TEXT description "What the tool does"
        TEXT tool_type "browser | script | api | plugin | function | dom"
        TEXT interface_schema JSON "Input/output parameter schema"
        TEXT implementation JSON "How to invoke: module path, endpoint, etc"
        TEXT version "Semver"
        TEXT visibility "private | shared | public"
        TEXT owner_agent_id FK "→ agents.id"
        TIMESTAMP registered_at
    }

    capability_grants {
        TEXT id PK "UUIDv7"
        TEXT agent_id FK "→ agents.id (grantee)"
        TEXT tool_id FK "→ tool_registry.id (what tool)"
        TEXT granted_by FK "→ agents.id (grantor)"
        TEXT grant_type "explicit | inherited | dynamic"
        TEXT scope JSON "Constraints: domains, time_window, max_invocations"
        TEXT state "active | revoked | expired"
        TIMESTAMP granted_at
        TIMESTAMP expires_at
    }

    event_log {
        TEXT id PK "UUIDv7"
        TEXT actor_id FK "→ agents.id (who did it)"
        TEXT target_id FK "→ agents.id (optional — affected entity)"
        TEXT event_type "lifecycle | action | error | metric | heartbeat"
        TEXT event_name "created | started | failed | task_completed | etc"
        TEXT payload JSON "Event-specific data"
        TIMESTAMP timestamp
    }

    memory_nodes {
        TEXT id PK "Existing format preserved"
        TEXT owner_agent_id FK "→ agents.id (NEW — which agent owns this)"
        TEXT tier TEXT "client_secondary | client_primary | server_secondary | server_primary"
        TEXT domain TEXT
        TEXT intent TEXT
        TEXT visibility TEXT
        TEXT face_value JSON "Preserved — semantic identity + bounding_box"
        TEXT place_value JSON "Preserved — DOM address + locators + axes_xpath"
        TEXT action_type TEXT
        TEXT action_params JSON
        TEXT previous_intent TEXT
        TEXT next_nodes JSON
        INTEGER promotions
        REAL bayesian_score
        REAL ema_score
        REAL total_vote_weight
        TEXT status TEXT "ACTIVE | ARCHIVED"
        TEXT context_hash TEXT
        TEXT lookup_key TEXT
        TIMESTAMP last_used
    }
```

### 3.2 What Each Table Replaces/Absorbs

| New Table | Absorbs From Current | New Capabilities |
|-----------|---------------------|------------------|
| `agents` | `users` table, worker registry (in-memory dict), session state (Redis/in-memory) | Unified entity model, hierarchical parent/child, dynamic args |
| `agent_edges` | (new) | Explicit relationship graph — replaces implicit connections |
| `agent_state` | (new) | Full audit trail of every lifecycle transition |
| `tool_registry` | Plugin discovery (`importlib` scan), hardcoded action set in LLM prompt | Declarative tool catalog with schemas |
| `capability_grants` | RBAC roles in JWT, `ALLOWED_PLUGINS` set, `SecurityConfig` | Fine-grained per-agent-per-tool permissions |
| `event_log` | Console logs, DLQ JSON files, heartbeat tracking, `client_vote_counts` | Unified telemetry stream |
| `memory_nodes` | (preserved) | Gains `owner_agent_id` FK for ownership tracking |

### 3.3 Tables That Get Removed

| Removed Table | Reason | Data Migration |
|---------------|--------|----------------|
| `users` | Absorbed into `agents` where `agent_type = 'human'` | `password_hash` → `agents.auth_credential`, `role` → `agents.role` |
| `client_votes` | Absorbed into `event_log` where `event_type = 'vote'` | `node_id` + `client_id` → `target_id` + `actor_id` |
| `client_vote_counts` | Derived from `event_log` aggregate query | No storage needed — `COUNT(*) WHERE event_name='vote' AND actor_id=X` |
| `scheduled_jobs` | Absorbed into `agents` where `agent_type = 'data'`, `agent_subtype = 'scheduled_task'` | `cron` → `agents.config`, `user_id` → `agents.created_by` |
| `sessions` | Absorbed into `agents` where `agent_type = 'compute'`, `agent_subtype = 'sub_runtime'` | `status` → `agents.state`, `user_id` → `agents.parent_id` chain |

---

## 4. Hierarchical Runtime Topology

Your infrastructure diagram maps directly to the agent hierarchy:

```mermaid
graph TD
    SA["👤 Super Admin<br/>type: human.super_admin<br/>interface: direct"]

    MR["⚡ Master Runtime<br/>type: compute.master_runtime<br/>interface: local/ws"]

    SA -->|"controls"| MR

    subgraph HOST["Host Infra"]
        SR1["🖥️ Server Runtime 1<br/>type: compute.host_runtime<br/>Colab GPU instance"]
        SR2["🖥️ Server Runtime 2<br/>type: compute.host_runtime"]
        SR3["🖥️ Server Runtime 3<br/>type: compute.host_runtime"]
        WS1["🌐 FastAPI Server<br/>type: service.web"]
        WS2["🌐 Web Service 2<br/>type: service.web"]
    end

    subgraph WORK["Work Infra"]
        WR1["⚙️ Workflow Runtime 1<br/>type: compute.work_runtime<br/>Browser executor"]
        WR2["⚙️ Workflow Runtime 2<br/>type: compute.work_runtime"]
        WR3["⚙️ Workflow Runtime 3<br/>type: compute.work_runtime"]
        WS3["🌐 Web Service 3<br/>type: service.web"]
    end

    subgraph CLOUD["Cloud Services"]
        LLM["🤖 Gemini LLM<br/>type: ai.llm"]
        EMB["📊 GPU Embedder<br/>type: ai.embedding"]
        DB["🗄️ PostgreSQL<br/>type: service.database"]
        TS["🔒 Tailscale<br/>type: service.network"]
    end

    MR -->|"controls"| SR1
    MR -->|"controls"| SR2
    MR -->|"controls"| SR3
    MR -->|"controls"| WR1
    MR -->|"controls"| WR2
    MR -->|"controls"| WR3

    SR1 -->|"supervises"| WS1
    SR2 -->|"supervises"| WS2
    WR1 -->|"uses"| LLM
    WR2 -->|"uses"| EMB
    WR3 -->|"supervises"| WS3

    MR -->|"uses"| DB
    MR -->|"uses"| TS

    SR1 -.->|"reads/writes"| DB
    WR1 -.->|"reads/writes"| DB
```

### 4.1 agent_edges Examples

| Source Agent | Target Agent | Edge Type | Config |
|-------------|-------------|-----------|--------|
| `human_sa` | `master_rt` | `controls` | `{"can_terminate": true}` |
| `master_rt` | `server_rt_1` | `controls` | `{"auto_restart": true}` |
| `master_rt` | `work_rt_1` | `controls` | `{"max_tasks": 5}` |
| `server_rt_1` | `fastapi_svc` | `supervises` | `{"health_check_interval": 30}` |
| `work_rt_1` | `gemini_llm` | `uses` | `{"model": "gemini-2.0-flash"}` |
| `work_rt_1` | `memory_store` | `produces` | `{"tiers": ["client_secondary"]}` |
| `work_rt_1` | `memory_store` | `consumes` | `{"tiers": ["server_primary", "client_primary"]}` |
| `gemini_llm` | `gemini_embed` | `delegates_to` | `{"fallback": true}` |

---

## 5. Permission & Capability Model

### 5.1 Permission Inheritance

Permissions flow **downward** through the hierarchy with **narrowing scope**:

```
Super Admin (ALL permissions — no restrictions)
  └─ Master Runtime (inherits: all minus human-only actions)
       ├─ Host Runtime (inherits: host-tier — can manage services, not other runtimes)
       │    └─ Web Service (inherits: service-tier — can serve requests, not manage infrastructure)
       └─ Work Runtime (inherits: work-tier — can execute workflows, use tools)
            └─ Sub-Runtime (inherits: sub-tier — can run single action, limited tool set)
```

### 5.2 Permission Resolution Algorithm

```python
def can_agent_perform(agent_id, action, target_id=None):
    agent = get_agent(agent_id)

    # Rule 1: Human agents with super_admin role bypass all checks
    if agent.type == 'human' and agent.role == 'super_admin':
        return True

    # Rule 2: Lifecycle control requires 'controls' edge
    if action in ('start', 'stop', 'terminate', 'suspend'):
        edge = find_edge(source=agent_id, target=target_id, type='controls')
        return edge is not None

    # Rule 3: Tool invocation requires active capability_grant
    if action == 'invoke_tool':
        grant = find_grant(agent_id=agent_id, tool_id=target_id, state='active')
        if grant and not grant.expired:
            return within_scope(grant.scope)
        # Check inherited grants from parent chain
        return check_parent_chain_grants(agent.parent_id, target_id)

    # Rule 4: Data access scoped by visibility + ownership
    if action in ('read_memory', 'write_memory'):
        node = get_memory_node(target_id)
        return node.visibility == 'public' or node.owner_agent_id == agent_id
```

### 5.3 Current → New Permission Migration

| Current Mechanism | → New Mechanism |
|-------------------|----------------|
| JWT `role: "admin"/"client"` | `agents.role` + `capability_grants` |
| `WORKER_SECRET` env var | `agents.auth_credential` for worker agents |
| `ALLOWED_PLUGINS` set | `capability_grants` linking agent → tool |
| `SecurityConfig` SSRF rules | `tool_registry.implementation` constraints |
| Session user-scoping (`WHERE user_id = :uid`) | `agents.parent_id` chain + `memory_nodes.owner_agent_id` |
| WebSocket channel permissions | `capability_grants` with `scope: {"channels": [...]}` |

---

## 6. Dynamic Argument Passing

Your requirement: _"Argument passing could be possible either prior to the initiation or during the lifetime."_

Modeled with **two distinct JSON columns** on the `agents` table:

| Column | When Set | Mutability | Purpose |
|--------|----------|------------|---------|
| `config` | At creation time | **Immutable** | Identity, connection params, profiles |
| `runtime_args` | During lifetime via API/WS | **Mutable** | Current task, dynamic state, overrides |

### Examples

```json
// Colab Worker — config (set once at creation)
{
    "config": {
        "profile_id": "colab_worker_1",
        "exit_node_ip": "100.98.229.77",
        "drive_folder_id": "1c_bkeGvhTkyaIMpnZiXz7xhspAqaJqns",
        "enable_gpu_embeddings": true,
        "embedding_model": "Qwen/Qwen3-Embedding-0.6B"
    }
}

// Colab Worker — runtime_args (changes per task)
{
    "runtime_args": {
        "current_task_id": "login_amazon_flow",
        "target_url": "https://amazon.com",
        "credentials_vault_key": "amz_creds",
        "assigned_workflow_graph": "data/graphs/amazon_login.json",
        "browser_fingerprint": {
            "device_type": "Desktop",
            "os_name": "Linux",
            "browser": "Chrome 130",
            "viewport": "1920x1080"
        }
    }
}
```

### Argument Passing API Surface

```
# Init-time (immutable config)
POST /api/v2/agents
Body: { type, subtype, role, parent_id, config: {...}, ... }

# Runtime (mutable args — during lifetime)
PATCH /api/v2/agents/{id}/args
Body: { runtime_args: { current_task: "...", ... } }

# Via WebSocket (push to active worker)
WS message: { type: "update_args", agent_id: "...", args: {...} }
```

---

## 7. Centralized + Decentralized Coexistence

Your requirement: _"Make centralized and decentralized aspects together in a centralized database."_

```mermaid
graph LR
    subgraph CENTRAL["Centralized Database (PostgreSQL)"]
        A["agents<br/>Single Source of Truth"]
        E["agent_edges"]
        T["tool_registry"]
        C["capability_grants"]
        M["memory_nodes"]
        EL["event_log<br/>(partitioned by month)"]
    end

    subgraph MASTER["Master Runtime (Your PC / Main Colab)"]
        MC["Agent Controller<br/>CREATE/START/STOP agents"]
        MH["Heartbeat Monitor<br/>Detect stale runtimes"]
        ME["Event Dispatcher<br/>Route tasks to workers"]
    end

    subgraph SLAVE_1["Work Runtime 1 (Colab)"]
        S1C["Local Agent Cache<br/>(own record + parent chain)"]
        S1E["Event Buffer<br/>(batch flush every 10s)"]
        S1T["Tool Cache<br/>(assigned capability_grants)"]
    end

    subgraph SLAVE_2["Work Runtime 2 (Colab)"]
        S2C["Local Agent Cache"]
        S2E["Event Buffer"]
        S2T["Tool Cache"]
    end

    MC -->|"R/W"| A
    MC -->|"R/W"| E
    MH -->|"Read"| EL
    ME -->|"Write"| EL

    S1C -.->|"Pull on boot + periodic sync"| A
    S1E -.->|"Batch flush every 10s"| EL
    S1T -.->|"Pull assigned grants on boot"| C

    S2C -.->|"Pull on boot + periodic sync"| A
    S2E -.->|"Batch flush every 10s"| EL
    S2T -.->|"Pull assigned grants on boot"| C
```

**How it works:**

1. **Central PostgreSQL** is the single source of truth for agent registry, edges, permissions, tools, and memory.
2. **Each runtime** caches its own agent record + parent chain + assigned tool grants locally on boot.
3. **Events/telemetry** are buffered in local memory and batch-flushed to central DB every 10 seconds.
4. **Memory nodes** are read/written centrally. Runtimes can cache recent lookups for performance.
5. **Tool grants** are pulled once on boot; new grants during lifetime arrive via WebSocket push from master.
6. **Heartbeats** flow as `event_log` entries. Master monitors for staleness (60s threshold → auto-suspend).

---

## 8. Current System Gaps Resolved by This Design

The research uncovered several inconsistencies in the current codebase that the new ontology naturally fixes:

| Current Gap | How Ontology Fixes It |
|-------------|----------------------|
| `scheduled_jobs` table has no `CREATE TABLE` in `_init_db()` | Absorbed into `agents` with `type = data.scheduled_task` |
| `sessions` table has no `CREATE TABLE` | Absorbed into `agents` with `type = compute.sub_runtime` |
| `admin.py` router exists but is NOT wired in `api/main.py` | Admin actions become `capability_grants` on the super_admin agent |
| `require_admin` function imported but doesn't exist | Replaced by `can_agent_perform()` permission check |
| Workers tracked in ephemeral in-memory dict | Workers are persistent `agents` rows with `last_heartbeat` |
| DLQ stored as loose JSON files in `data/dlq/` | DLQ events stored in `event_log` with `event_type = 'error'` |
| Plugin allowlist is a hardcoded Python set | `capability_grants` dynamically grant tool access |
| No relationship tracking between agents | `agent_edges` makes every control/supervision relationship explicit |

---

## 9. Open Questions

> [!IMPORTANT]
> ### Q1: Database Engine
> The agent registry must be accessible from Colab workers, your PC, and cloud services. Options:
> - **PostgreSQL on a VPS** (recommended — mature, JSON columns, time-partitioning for event_log)
> - **Supabase** (hosted PostgreSQL + real-time subscriptions out of the box)
> - **Keep SQLite** but expose exclusively via API (current pattern — works but no direct DB access from workers)

> [!IMPORTANT]
> ### Q2: Agent Self-Registration
> When a Colab worker boots, should it:
> - **Self-register** into the `agents` table automatically (more dynamic, matches "created on-demand") — recommended
> - **Pre-declare only** — super admin must create agent records before workers can connect
> - **Hybrid** — pre-declare agent templates, workers instantiate from templates at boot

> [!IMPORTANT]
> ### Q3: Tool Granularity
> Which of these should be registered as tools in `tool_registry`?
> - ✅ `DOMInspector.get_interactive_elements()` — cross-runtime, reusable → **Yes**
> - ✅ `VisionMatcher.match_template()` — cross-runtime, reusable → **Yes**
> - ✅ `plugins/mock_captcha_solver.py` — explicitly designed as plugin → **Yes**
> - ❓ `getCssSelector()` (JS function inside content.js) — internal to one script → **Probably No**
> - ❓ The 6 hardcoded LLM actions (click, type, navigate, etc.) — are these tools or primitives?

> [!WARNING]
> ### Q4: Migration Strategy for Existing Data
> Existing `memory_nodes` have no `owner_agent_id`. During migration:
> - **Option A**: Create a "legacy_system" agent, assign all existing nodes to it
> - **Option B**: Map `client_id` → create corresponding human agents, assign nodes by client_id
> - **Option C**: Make `owner_agent_id` nullable for backward compatibility (least disruptive)

---

## 10. What This Enables (Future Unlock)

With this ontology in place, your Todo Items 3–8 become natural extensions:

| Todo Item | How the Ontology Enables It |
|-----------|---------------------------|
| **Item 3**: Cycle detection | Workflows are agents → cycle detection is graph traversal on `agent_edges` |
| **Item 4**: Dynamic parallel execution | Spawn child `compute.sub_runtime` agents with `execution_mode` in `runtime_args`. Multi-tab = sub-runtimes sharing parent browser. Multi-browser = separate sub-runtimes. Multi-system = work_runtimes on different Colabs. |
| **Item 5**: AI-first semantic entry | AI agent (`ai.llm`) decomposes intent → queries `data.memory` agent → fills gaps via `compute.sub_runtime` |
| **Item 6**: Two-tiered AI fallback | Two AI agents (standard + agentic) linked by `delegates_to` edge. Standard fails → auto-escalates via edge. |
| **Item 7**: Agentic orchestration & unit voting | Each workflow gets a `data.workflow` agent. Sub-agents are `compute.sub_runtime` children. Voting extends from `memory_nodes` to entire workflow agents via `event_log` aggregation. |
| **Item 8**: Master workflow agent | The master runtime IS already the master agent — it controls all others via `agent_edges`. Its `.agents` skill files become `tool_registry` entries with `capability_grants`. |
