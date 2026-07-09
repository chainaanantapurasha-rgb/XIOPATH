# XIOPATH Universal Agent Ontology & Schema Blueprint

## 1. Core Philosophical Shift

Your current architecture has a flat `memory_nodes` table that stores browser actions. The vision demands a fundamental shift:

> **Everything is an Agent.** A human, an AI model, a Colab runtime, a browser tab, a tool function, a Chrome extension — all are agents with a type, role, position in a hierarchy, and permissions that define what they can do.

The key insight from your requirements:

```
Current:  memory_nodes ← flat, action-centric
Proposed: agents (graph) → hierarchical, entity-centric
```

The `memory_nodes` table doesn't disappear — it becomes **one type of knowledge** that agents produce, consume, and vote on. But agents themselves — their lifecycles, hierarchies, and capabilities — get their own first-class schema.

---

## 2. Universal Agent Ontology

### 2.1 The Agent Abstraction

Every entity in the ecosystem is an **Agent**. An agent is defined by:

| Property | Description |
|----------|-------------|
| **Identity** | Globally unique ID, human-readable alias |
| **Type** | What kind of entity (human, runtime, ai_model, tool, service, workflow) |
| **Role** | What it does in the ecosystem (super_admin, worker, orchestrator, executor) |
| **Position** | Where it sits in the hierarchy (parent_id → tree structure) |
| **State** | Current lifecycle phase (dormant, initializing, active, suspended, terminated) |
| **Capabilities** | What tools/permissions it has been granted |
| **Interface** | How it communicates (ws, http, grpc, local_call, stdin) |

### 2.2 Agent Type Taxonomy

```mermaid
graph TD
    AGENT["Agent (Abstract Base)"]

    AGENT --> HUMAN["Human Agent"]
    AGENT --> COMPUTE["Compute Agent (Runtime)"]
    AGENT --> AI["AI Agent"]
    AGENT --> TOOL["Tool Agent (Function)"]
    AGENT --> SERVICE["Service Agent"]
    AGENT --> DATA["Data Agent"]

    HUMAN --> SUPER_ADMIN["Super Admin"]
    HUMAN --> CREATOR["Creator"]
    HUMAN --> USER["End User"]

    COMPUTE --> MASTER_RT["Master Runtime"]
    COMPUTE --> HOST_RT["Host Runtime (Server)"]
    COMPUTE --> WORK_RT["Work Runtime (Worker)"]
    COMPUTE --> SUB_RT["Sub-Runtime"]

    AI --> LLM["LLM Agent"]
    AI --> EMBED["Embedding Agent"]
    AI --> VISION["Vision Agent"]

    TOOL --> BROWSER_TOOL["Browser Tool"]
    TOOL --> SCRIPT_TOOL["Script Tool"]
    TOOL --> API_TOOL["API Tool"]

    SERVICE --> DB_SVC["Database Service"]
    SERVICE --> WEB_SVC["Web Service"]
    SERVICE --> PROXY_SVC["Proxy/Network Service"]

    DATA --> MEMORY["Memory Agent (knowledge store)"]
    DATA --> WORKFLOW["Workflow Agent (DAG)"]
```

### 2.3 The "Everything is an Agent" Mapping

| Current XIOPATH Entity | → Agent Type | Role |
|------------------------|-------------|------|
| You (super admin) | `human` | `super_admin` |
| FastAPI backend | `compute.host_runtime` | `api_server` |
| Colab worker | `compute.work_runtime` | `browser_executor` |
| `InteractiveRouter` | `compute.sub_runtime` | `chat_session` |
| Gemini API | `ai.llm` | `inference_provider` |
| Playwright browser | `tool.browser` | `page_automator` |
| Chrome extension | `tool.browser` | `dom_observer` |
| `DOMInspector` | `tool.function` | `dom_extractor` |
| `MemoryManager` | `data.memory` | `knowledge_store` |
| `VisionMatcher` | `ai.vision` | `template_matcher` |
| A saved workflow | `data.workflow` | `reusable_automation` |
| A memory_node | (not an agent) | Data artifact produced by agents |

> [!IMPORTANT]
> **Not everything needs to be an agent.** Data artifacts (a single memory node, a screenshot, a log entry) are **outputs** of agents, not agents themselves. The rule: _"Is it reusable/consistent and does it have a lifecycle?"_ → Agent. _"Is it a one-off data record?"_ → Artifact.

---

## 3. Schema Design

### 3.1 Entity-Relationship Diagram

```mermaid
erDiagram
    agents ||--o{ agents : "parent_id (hierarchy)"
    agents ||--o{ agent_state : "has state history"
    agents ||--o{ agent_edges : "source_id"
    agents ||--o{ agent_edges : "target_id"
    agents ||--o{ capability_grants : "agent_id"
    tool_registry ||--o{ capability_grants : "tool_id"
    agents ||--o{ event_log : "actor_id"
    agents ||--o{ memory_nodes : "owner_agent_id"

    agents {
        TEXT id PK "UUID - globally unique"
        TEXT parent_id FK "→ agents.id (hierarchy)"
        TEXT agent_type "human | compute | ai | tool | service | data"
        TEXT agent_subtype "master_runtime | host_runtime | work_runtime | llm | etc"
        TEXT role "super_admin | orchestrator | executor | observer | etc"
        TEXT alias "Human-readable name"
        TEXT interface_protocol "ws | http | grpc | local | stdin"
        TEXT interface_endpoint "ws://100.x.x.x:8000/... or null for local"
        TEXT config JSON "Init-time arguments (frozen at creation)"
        TEXT runtime_args JSON "Dynamic arguments (mutable during lifetime)"
        TEXT permissions JSON "Explicit permission overrides"
        TEXT state "dormant | initializing | active | suspended | terminated"
        TEXT visibility "private | shared | public"
        TEXT created_by FK "→ agents.id (who created this agent)"
        TIMESTAMP created_at
        TIMESTAMP last_heartbeat
    }

    agent_edges {
        TEXT id PK
        TEXT source_id FK "→ agents.id"
        TEXT target_id FK "→ agents.id"
        TEXT edge_type "controls | supervises | uses | produces | consumes | delegates_to"
        TEXT config JSON "Edge-specific metadata"
        TIMESTAMP created_at
    }

    agent_state {
        TEXT id PK
        TEXT agent_id FK "→ agents.id"
        TEXT from_state "Previous state"
        TEXT to_state "New state"
        TEXT trigger "What caused the transition"
        TEXT actor_id FK "→ agents.id (who triggered it)"
        TEXT metadata JSON "Transition context"
        TIMESTAMP timestamp
    }

    tool_registry {
        TEXT id PK "UUID"
        TEXT name "Unique tool name"
        TEXT description "What the tool does"
        TEXT tool_type "browser | script | api | plugin | function"
        TEXT interface_schema JSON "Input/output parameter schema"
        TEXT implementation JSON "How to invoke: module path, endpoint, etc"
        TEXT version "Semver"
        TEXT visibility "private | shared | public"
        TEXT owner_agent_id FK "→ agents.id"
        TIMESTAMP registered_at
    }

    capability_grants {
        TEXT id PK
        TEXT agent_id FK "→ agents.id (grantee)"
        TEXT tool_id FK "→ tool_registry.id (what tool)"
        TEXT granted_by FK "→ agents.id (grantor)"
        TEXT grant_type "explicit | inherited | dynamic"
        TEXT scope JSON "Constraints: domain, time window, max invocations"
        TEXT state "active | revoked | expired"
        TIMESTAMP granted_at
        TIMESTAMP expires_at
    }

    event_log {
        TEXT id PK
        TEXT actor_id FK "→ agents.id"
        TEXT target_id FK "→ agents.id (optional)"
        TEXT event_type "lifecycle | action | error | metric | heartbeat"
        TEXT event_name "created | started | failed | completed | etc"
        TEXT payload JSON "Event-specific data"
        TIMESTAMP timestamp
    }

    memory_nodes {
        TEXT id PK
        TEXT owner_agent_id FK "→ agents.id (which agent owns this knowledge)"
        TEXT domain TEXT
        TEXT intent TEXT
        TEXT tier TEXT
        TEXT visibility TEXT
        TEXT face_value JSON
        TEXT place_value JSON
        TEXT action_type TEXT
        TEXT action_params JSON
        TEXT previous_intent TEXT
        TEXT next_nodes JSON
        REAL bayesian_score
        TEXT status TEXT
        TEXT context_hash TEXT
        TIMESTAMP last_used
    }
```

### 3.2 Table Purposes

| Table | Purpose | Centralized / Decentralized |
|-------|---------|----------------------------|
| `agents` | Registry of all entities in the ecosystem | **Centralized** — single source of truth |
| `agent_edges` | Relationships between agents (who controls whom, who uses what) | **Centralized** |
| `agent_state` | Audit trail of lifecycle transitions | **Centralized** (append-only log) |
| `tool_registry` | Catalog of all available tools/functions | **Centralized** |
| `capability_grants` | Which agent can use which tool, with what constraints | **Centralized** |
| `event_log` | Telemetry, metrics, errors, heartbeats | **Centralized** (write-heavy, partition by time) |
| `memory_nodes` | Browser automation knowledge (existing data) | **Centralized** with **decentralized caching** |

---

## 4. Hierarchical Runtime Topology

Your diagram maps directly to the agent hierarchy:

```mermaid
graph TD
    SA["👤 Super Admin (human agent)"]
    MR["⚡ Master Runtime (compute agent)"]

    SA -->|controls| MR

    subgraph HOST_INFRA["Host Infra"]
        SR1["🖥️ Server Runtime 1"]
        SR2["🖥️ Server Runtime 2"]
        SR3["🖥️ Server Runtime 3"]
        WS1["🌐 Web Service 1"]
        WS2["🌐 Web Service 2"]
    end

    subgraph WORK_INFRA["Work Infra"]
        WR1["⚙️ Workflow Runtime 1"]
        WR2["⚙️ Workflow Runtime 2"]
        WR3["⚙️ Workflow Runtime 3"]
        WS3["🌐 Web Service 3"]
        WS4["🌐 Web Service 4"]
    end

    subgraph CLOUD_SERVICES["Cloud Services"]
        LLM["🤖 LLM Agent"]
        EMB["📊 Embedding Agent"]
        DB["🗄️ Database Service"]
        WH["🌍 Webhost Service"]
    end

    MR -->|controls| SR1
    MR -->|controls| SR2
    MR -->|controls| SR3
    MR -->|controls| WR1
    MR -->|controls| WR2
    MR -->|controls| WR3

    SR1 -->|supervises| WS1
    SR2 -->|supervises| WS2
    WR1 -->|uses| LLM
    WR2 -->|uses| EMB
    SR1 -->|uses| DB
    WR3 -->|supervises| WS3
    WR3 -->|supervises| WS4
    MR -->|uses| WH
```

### 4.1 How This Maps to agent_edges

| Edge | source → target | edge_type |
|------|----------------|-----------|
| Super Admin → Master Runtime | `human_sa` → `master_rt` | `controls` |
| Master Runtime → Server Runtime 1 | `master_rt` → `server_rt_1` | `controls` |
| Master Runtime → Workflow Runtime 1 | `master_rt` → `work_rt_1` | `controls` |
| Server Runtime 1 → Web Service 1 | `server_rt_1` → `web_svc_1` | `supervises` |
| Workflow Runtime 1 → LLM Agent | `work_rt_1` → `llm_gemini` | `uses` |
| Workflow Runtime 1 → Memory Agent | `work_rt_1` → `memory_store` | `produces` / `consumes` |

---

## 5. Permission & Capability Model

### 5.1 Permission Inheritance

Permissions flow **downward** through the hierarchy with **narrowing scope**:

```
Super Admin (ALL permissions)
  └─ Master Runtime (inherits: ALL minus human-only)
       ├─ Server Runtime 1 (inherits: host-tier permissions)
       │    └─ Web Service 1 (inherits: service-tier permissions)
       └─ Workflow Runtime 1 (inherits: work-tier permissions)
            └─ Sub-Runtime (inherits: sub-tier permissions)
```

### 5.2 Permission Rules

```json
{
    "permission_model": "inherited + explicit",
    "rules": [
        {
            "description": "An agent can only create children with equal or lesser permissions",
            "enforcement": "schema-level check on INSERT into agents"
        },
        {
            "description": "Tool access requires explicit capability_grant",
            "enforcement": "capability_grants table lookup before tool invocation"
        },
        {
            "description": "Lifecycle control (start/stop) requires 'controls' edge",
            "enforcement": "agent_edges lookup: source must have 'controls' edge to target"
        },
        {
            "description": "Human agents can override any automated decision",
            "enforcement": "human agent_type bypasses automated permission checks"
        }
    ]
}
```

---

## 6. Dynamic Argument Passing

Your requirement: _"Argument passing could be possible either prior to the initiation or during the lifetime."_

This is modeled with two distinct JSON columns on the `agents` table:

| Column | When Set | Mutability | Example |
|--------|----------|------------|---------|
| `config` | At creation time | **Immutable** after creation | `{"profile": "colab_worker_1", "exit_node_ip": "100.98.229.77"}` |
| `runtime_args` | During lifetime | **Mutable** via API/WS | `{"current_task": "login_flow", "target_url": "https://..."}` |

```python
# Prior to initiation (frozen config)
master.create_agent(
    type="compute.work_runtime",
    config={"colab_instance": "gpu_t4", "tailscale_exit": "100.98.229.77"},
)

# During lifetime (dynamic arguments)
master.send_args(
    agent_id="work_rt_1",
    runtime_args={"task_id": "login_amazon", "credentials_vault_key": "amz_creds"},
)
```

---

## 7. How Existing XIOPATH Maps Into This

### 7.1 Current → New Mapping

| Current Component | New Agent Entry |
|-------------------|----------------|
| FastAPI `api/main.py` | `agents` row: type=`compute.host_runtime`, role=`api_server` |
| `colab_worker.py` | `agents` row: type=`compute.work_runtime`, role=`browser_executor` |
| `agent_loop.py` AgentLoop class | `agents` row: type=`compute.sub_runtime`, role=`action_executor` |
| Gemini API | `agents` row: type=`ai.llm`, role=`inference_provider` |
| `DOMInspector` | `tool_registry` row: type=`function`, name=`dom_inspector` |
| `VisionMatcher` | `tool_registry` row: type=`function`, name=`vision_matcher` |
| `MemoryManager` | `agents` row: type=`data.memory`, role=`knowledge_store` |
| Chrome Extension | `agents` row: type=`tool.browser`, role=`dom_observer` |
| A saved workflow | `agents` row: type=`data.workflow`, role=`reusable_automation` |

### 7.2 What Stays, What Changes

| Aspect | Stays As-Is | Changes |
|--------|------------|---------|
| `memory_nodes` table | ✅ Schema preserved | Gains `owner_agent_id` FK |
| `client_votes` table | ✅ Preserved | Voters are now agents too |
| `users` table | ❌ Absorbed | Becomes rows in `agents` with type=`human` |
| Face/place value structure | ✅ Preserved | No change to locator architecture |
| 9-tier locator cascade | ✅ Preserved | No change |
| Bayesian scoring | ✅ Preserved | Extended to workflow-level voting |
| WebSocket protocol | ✅ Preserved | Becomes a standard agent `interface_protocol` |
| `colab_worker.py` | ✅ Preserved | Self-registers into `agents` table on boot |

---

## 8. Centralized + Decentralized Coexistence

Your requirement: _"Make centralized and decentralized aspects together in a centralized database."_

```mermaid
graph LR
    subgraph CENTRALIZED_DB["Centralized Database (PostgreSQL)"]
        A["agents"]
        E["agent_edges"]
        T["tool_registry"]
        C["capability_grants"]
        M["memory_nodes"]
        EL["event_log"]
    end

    subgraph MASTER["Master Runtime"]
        MC["Agent Controller"]
        MH["Heartbeat Monitor"]
        ME["Event Dispatcher"]
    end

    subgraph SLAVE_1["Work Runtime 1 (Colab)"]
        S1C["Local Agent Cache"]
        S1E["Local Event Buffer"]
        S1T["Assigned Tools"]
    end

    subgraph SLAVE_2["Work Runtime 2 (Colab)"]
        S2C["Local Agent Cache"]
        S2E["Local Event Buffer"]
        S2T["Assigned Tools"]
    end

    MC -->|"R/W"| A
    MC -->|"R/W"| E
    MH -->|"Read"| EL
    ME -->|"Write"| EL

    S1C -.->|"Sync on boot + periodic"| A
    S1E -.->|"Batch flush every 10s"| EL
    S1T -.->|"Pull assigned tools"| T

    S2C -.->|"Sync on boot + periodic"| A
    S2E -.->|"Batch flush every 10s"| EL
    S2T -.->|"Pull assigned tools"| T
```

**How it works:**

1. **Centralized DB** is the single source of truth for agent registry, edges, permissions, and tools.
2. **Each runtime** caches its own agent record + parent chain locally on boot.
3. **Events/telemetry** are buffered locally and batch-flushed to central DB.
4. **Memory nodes** are read/written centrally but can be cached locally for performance.
5. **Tool registry** is pulled once on boot; dynamic grants arrive via WebSocket push.

---

## 9. Open Questions for Your Review

> [!IMPORTANT]
> ### Q1: Database Engine
> The current system uses SQLite locally. The agent registry needs to be accessible from Colab workers, your PC, and cloud services. Options:
> - **PostgreSQL on a VPS** (recommended — mature, scalable, supports JSON columns)
> - **Supabase** (hosted PostgreSQL with real-time subscriptions)
> - **Keep SQLite** but expose via API only (current pattern, works but limited)

> [!IMPORTANT]
> ### Q2: Agent Self-Registration
> Should runtimes self-register into the `agents` table when they boot, or should all agents be pre-declared by the super admin?
> - **Self-register** (more dynamic, matches "created on-demand") — recommended
> - **Pre-declared** (tighter control, no unknown agents)
> - **Hybrid** (pre-declare templates, runtimes instantiate from templates)

> [!IMPORTANT]
> ### Q3: Granularity of "Tool as Agent"
> You said _"tools are function agents."_ Should every Python function be a tool agent, or only reusable, cross-runtime tools? For example:
> - Is `getCssSelector()` (a JS function inside content.js) a tool agent? Probably not — it's internal.
> - Is `DOMInspector.get_interactive_elements()` a tool agent? Yes — it's reusable across runtimes.
> - Where is the line?

> [!WARNING]
> ### Q4: Migration Strategy
> The existing `memory_nodes` data has no `owner_agent_id`. During migration:
> - Option A: Assign all existing nodes to a default "legacy_system" agent
> - Option B: Assign based on `client_id` → create corresponding human agents
> - Option C: Leave `owner_agent_id` nullable for backward compatibility

---

## 10. What This Enables (Future Unlock)

With this ontology in place, your Todo Items 3–8 become natural extensions:

| Todo Item | How the Ontology Enables It |
|-----------|---------------------------|
| **Item 3**: Cycle detection | Workflows are agents → cycle detection is graph traversal on `agent_edges` |
| **Item 4**: Parallel execution | Spawn child compute agents with `execution_mode` in `runtime_args` |
| **Item 5**: AI-first semantic entry | AI agent decomposes intent → queries `memory_nodes` via `data.memory` agent |
| **Item 6**: Two-tiered AI fallback | Two AI agents (standard + agentic) with `delegates_to` edge between them |
| **Item 7**: Agentic orchestration | Each workflow gets a `data.workflow` agent that spawns `compute.sub_runtime` children |
| **Item 8**: Master workflow agent | The master runtime IS the master workflow agent — same row in `agents` |
