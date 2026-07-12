# XIOPATH — Decentralized Mesh Architecture

> **Codename:** *Project Swarm*  
> **Philosophy:** *"Every member IS an agent. Every free account IS infrastructure."*  
> **Cost:** $0/month at any scale  
> **Research date:** 2026-07-10

---

## The Vision

XIOPATH becomes a **Volunteer Compute Network** — like BitTorrent for cloud infrastructure. Every member (admin, creator, user) donates their free-tier cloud accounts as **mesh nodes**. The system distributes workloads across all donated resources while the admin retains centralized control over orchestration, trust, and data sovereignty.

> [!IMPORTANT]
> This is NOT "one person hosts everything." This is "everyone contributes, everyone benefits, one person orchestrates."

---

## Why This Works: The Pooling Effect

The fundamental insight: **free tier limits are per-account, not per-project.** More members = more infrastructure — for free.

| Resource | Per Account (Free) | 10 Members | 50 Members | 100 Members |
|----------|-------------------|------------|------------|-------------|
| CF Workers requests | 100K/day | **1M/day** | **5M/day** | **10M/day** |
| CF D1 storage | 5 GB | **50 GB** | **250 GB** | **500 GB** |
| CF D1 reads | 5M/day | **50M/day** | **250M/day** | **500M/day** |
| CF R2 storage | 10 GB | **100 GB** | **500 GB** | **1 TB** |
| CF R2 egress | $0 always | $0 | $0 | $0 |
| CF Vectorize dimensions | 5M stored | **50M** | **250M** | **500M** |
| CF Durable Objects | 100K req/day | **1M/day** | **5M/day** | **10M/day** |
| CF KV storage | 1 GB | **10 GB** | **50 GB** | **100 GB** |
| CF Queues | 10K ops/day | **100K/day** | **500K/day** | **1M/day** |
| CF Containers CPU | 375 vCPU-min | **3,750 min** | **18,750 min** | **37,500 min** |
| CF Containers memory | 25 GiB-hrs | **250 GiB-hrs** | **1,250 GiB-hrs** | **2,500 GiB-hrs** |
| CF Browser Rendering | 10 min/day | **100 min/day** | **500 min/day** | **1,000 min/day** |
| Colab GPU sessions | 12h/session | **120h/day** | **600h/day** | **1,200h/day** |
| Kaggle GPU | 30h/week | **300h/week** | **1,500h/week** | **3,000h/week** |
| Google Drive | 15 GB | **150 GB** | **750 GB** | **1.5 TB** |

> With just 50 members, XIOPATH has more infrastructure than most startups paying $500+/month.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    ADMIN'S CLOUDFLARE ACCOUNT                           │
│                    ─── THE CONTROL PLANE ───                            │
│                                                                         │
│  ┌──────────────┐  ┌───────────────┐  ┌─────────────┐  ┌────────────┐ │
│  │  CF Pages    │  │  CF Workers   │  │  Durable    │  │  D1        │ │
│  │              │  │               │  │  Objects    │  │  (Global)  │ │
│  │  Dashboard   │  │  Orchestrator │  │             │  │            │ │
│  │  (React 19)  │  │  API Gateway  │  │  WS Hub     │  │  Registry  │ │
│  │  19 pages    │  │  Task Router  │  │  (Hibern.)  │  │  Task Q    │ │
│  │              │  │  Auth Server  │  │  State Mgr  │  │  Trust DB  │ │
│  └──────────────┘  └───────────────┘  └─────────────┘  └────────────┘ │
│                                                                         │
│  ┌──────────────┐  ┌───────────────┐                                   │
│  │  R2          │  │  Vectorize    │                                   │
│  │  (Shared)    │  │  (Semantic)   │                                   │
│  │              │  │               │                                   │
│  │  Bundles     │  │  Intent Index │                                   │
│  │  Profiles    │  │  Memory Vecs  │                                   │
│  │  Plugins     │  │               │                                   │
│  └──────────────┘  └───────────────┘                                   │
└────────────────────────────────┬────────────────────────────────────────┘
                                 │
                    ┌────────────┴────────────┐
                    │   MESH PROTOCOL (XMPP)  │
                    │   XIOPATH Mesh Protocol │
                    │                         │
                    │   • HTTPS (public URLs) │
                    │   • WebSocket (streams) │
                    │   • JWT auth per-node   │
                    │   • Capability routing  │
                    └──┬────┬────┬────┬───┬───┘
                       │    │    │    │   │
        ┌──────────────┘    │    │    │   └──────────────────┐
        │                   │    │    │                      │
   ┌────┴──────────┐  ┌────┴──┐ ┌┴───┴─────┐  ┌────────┐  ┌┴───────────┐
   │ MEMBER A       │  │MBR B │ │ MEMBER C  │  │ MBR D  │  │ MEMBER E   │
   │ CF Account     │  │Colab │ │ CF Acct   │  │Kaggle  │  │ Personal   │
   │ (Edge Node)    │  │(GPU) │ │ (Edge)    │  │(Data)  │  │ Machine    │
   │                │  │      │ │           │  │        │  │ (Dev Node) │
   │ Workers: proxy │  │ GPU  │ │ Workers   │  │ GPU    │  │            │
   │ D1: local cache│  │ LLM  │ │ D1: cache │  │ ML     │  │ Tailscale  │
   │ R2: 10GB store │  │ Brow.│ │ R2: store │  │ Data   │  │ Full API   │
   │ Containers     │  │ Drive│ │ Containers│  │        │  │ SQLite     │
   └────────────────┘  └──────┘ └───────────┘  └────────┘  └────────────┘

   ◆ Edge Node          ◆ GPU Node     ◆ Data Node      ◆ Dev Node
   CF Workers/D1/R2     Colab/Kaggle   Kaggle/Drive     Mac/Linux/Tailscale
```

---

## Node Types & Capabilities

Every donated resource becomes an **agent** in the ontology. The system already has `agent_type` = `compute` — we extend it with node-specific subtypes:

| Node Type | Donated By | Capabilities | Ontology Entry |
|-----------|-----------|-------------|----------------|
| **Edge Node** | CF account | API proxy, caching, storage, browser rendering | `compute.edge_node` |
| **GPU Node** | Colab session | LLM inference, browser automation, embeddings | `compute.gpu_node` |
| **Data Node** | Kaggle kernel | ML inference, data processing, batch jobs | `compute.data_node` |
| **Storage Node** | Google Drive / R2 | File storage, profile backup, bundle hosting | `compute.storage_node` |
| **Dev Node** | Personal machine (Tailscale) | Full XIOPATH API, SQLite, development | `compute.dev_node` |
| **Browser Node** | CF Browser Rendering | Remote browser sessions (10 min/day/account) | `compute.browser_node` |

### Capability Declaration Protocol

When a node connects, it declares capabilities using the existing `capability_grants` system:

```json
{
  "node_id": "uuid-v7",
  "agent_type": "compute",
  "agent_subtype": "edge_node",
  "capabilities": [
    {"tool": "http_proxy", "scope": "execute_only", "capacity": 100000},
    {"tool": "d1_cache", "scope": "full", "capacity_gb": 5},
    {"tool": "r2_storage", "scope": "full", "capacity_gb": 10},
    {"tool": "browser_render", "scope": "execute_only", "minutes_per_day": 10}
  ],
  "account_region": "us-east",
  "trust_score": 0.0
}
```

---

## The XIOPATH Mesh Protocol (XMP)

### Why Not P2P?

CF Workers can't open arbitrary ports or do true peer-to-peer. But we don't need P2P — the admin's Control Plane is the **coordinator**, not the bottleneck. Data flows directly between nodes via public HTTP.

### Communication Patterns

```
Pattern 1: TASK DISPATCH (Control Plane → Node)
──────────────────────────────────────────────

  Dashboard ──→ Admin Worker (Orchestrator) ──→ Member Worker (via HTTPS)
       │                │                            │
       │           Route task to                Execute task
       │           best node                         │
       │                                        Return result
       └──────────────── ← ──────────────── ← ──────┘

Pattern 2: STORAGE FEDERATION (Node ↔ Node via Control Plane)
─────────────────────────────────────────────────────────────

  Node A has data ──→ Control Plane records location
                        │
  Node B needs data ──→ Control Plane returns Node A's R2 URL
                        │
  Node B fetches directly from Node A's R2 (zero egress!)

Pattern 3: MEMORY SYNC (Gossip via Control Plane)
──────────────────────────────────────────────────

  Node promotes local memory ──→ POST /sync/push to Control Plane
                                    │
  Control Plane applies Bayesian scoring ──→ broadcasts to interested nodes
                                    │
  Other nodes pull updates ──→ GET /sync/pull from Control Plane
```

### Node-to-Node Direct Communication

For latency-sensitive operations (e.g., streaming inference results), nodes can communicate directly:

```
1. Node A asks Control Plane for Node B's endpoint
2. Control Plane returns Node B's workers.dev URL + short-lived JWT
3. Node A calls Node B directly via HTTPS
4. Control Plane logs the interaction (audit trail)
```

---

## Component Mapping: Current → Decentralized

### What stays on the Admin's Control Plane

| Current Component | Maps To | Why Centralized? |
|-------------------|---------|------------------|
| Auth (JWT issuance) | **CF Workers** | Single source of identity |
| Node registry | **D1** (agents table) | Global truth of who's in the mesh |
| Task queue | **D1** + **Queues** | Central dispatch decisions |
| Trust/reputation DB | **D1** (new trust table) | Admin controls trust |
| WebSocket Hub | **Durable Objects** (Hibernation) | Real-time dashboard + node streams |
| Semantic search index | **Vectorize** | Global intent matching |
| Shared assets (bundles, plugins) | **R2** | Marketplace distribution |
| Dashboard UI | **CF Pages** | Single entry point for users |
| Memory scoring (Bayesian EMA) | **CF Workers** | Centralized consensus |

### What runs on Member Edge Nodes

| Component | Service | Purpose |
|-----------|---------|---------|
| API proxy | **CF Workers** | Forward user requests to Control Plane, cache responses |
| Local memory cache | **D1** | Cache frequently-used memory nodes locally |
| Storage contribution | **R2** | Store profiles, bundles, data for the mesh |
| Browser automation | **CF Browser Rendering** | 10 min/day browser sessions |
| Container workloads | **CF Containers** | Run heavier Python tasks |
| Edge functions | **CF Workers** | Custom plugins, transformations |

### What runs on GPU Nodes (Colab/Kaggle)

| Component | Current | Decentralized |
|-----------|---------|---------------|
| LLM inference | `gemini_engine.py` | Same — runs on Colab GPU |
| Browser automation | `stealth_browser.py` | Same — Playwright + Xvfb |
| Profile management | `profile_manager.py` | Now backs up to mesh R2 (any member's) |
| Embeddings | `gpu_embedder.py` | GPU-accelerated, results pushed to Vectorize |
| Connection | WebSocket to localhost | WebSocket to admin's DO Hub |

---

## Trust & Reputation System

The existing `capability_grants` + `agent_operations` tables form the foundation. We add a **reputation layer**:

### Trust Score Calculation

```
trust_score = (
    0.30 × uptime_ratio +           # How often node is online
    0.25 × task_success_ratio +      # Tasks completed / tasks assigned
    0.20 × longevity_factor +        # Days as a member (log scale)
    0.15 × storage_contribution +    # GB donated / GB consumed
    0.10 × peer_endorsements         # Other members vouching
)
```

### Trust Tiers

| Tier | Score | Privileges |
|------|-------|-----------|
| **Newcomer** | 0.0 – 0.3 | Can only execute public tasks, no data access |
| **Contributor** | 0.3 – 0.6 | Can cache data locally, execute standard tasks |
| **Trusted** | 0.6 – 0.8 | Can store shared data, peer-to-peer direct calls |
| **Core** | 0.8 – 1.0 | Can host critical services, marketplace publishing |
| **Admin** | 1.0 (fixed) | Full control, kill-switch, revocation |

### Centralized Control Guarantees

| Control | Mechanism |
|---------|-----------|
| **Kill any node** | Admin revokes JWT → node can't authenticate → evicted |
| **Revoke capabilities** | `capability_grants.state = 'revoked'` — instant |
| **Audit everything** | `event_log` + `agent_operations` — append-only ledger |
| **Data sovereignty** | Encryption keys never leave Control Plane vault |
| **Task routing** | Admin's orchestrator makes ALL dispatch decisions |
| **Version control** | `agent_versions.requires_human_approval = True` for critical nodes |
| **Circuit breaker** | If node misbehaves, circuit opens → tasks rerouted |

---

## Storage Federation

### How Distributed Storage Works

Instead of one central database, data is **sharded by domain** across member R2 buckets:

```
Control Plane D1 (Admin's account):
┌──────────────────────────────────────────────────┐
│ data_locations                                    │
│ ─────────────────────────────────────────────────│
│ data_id  │ node_id  │ r2_url              │ type │
│ abc123   │ nodeA    │ nodeA.r2.dev/abc123  │ prof │
│ def456   │ nodeC    │ nodeC.r2.dev/def456  │ bndl │
│ ghi789   │ nodeA    │ nodeA.r2.dev/ghi789  │ mem  │
└──────────────────────────────────────────────────┘

When Node B needs data "abc123":
1. Query Control Plane → gets nodeA's R2 URL
2. Fetch directly from nodeA's R2 (zero egress cost!)
3. Optionally cache in Node B's D1 for local access
```

### Replication Strategy

Critical data is replicated across N nodes (configurable):
- **Memory nodes (server_primary):** Replicated to 3 edge nodes
- **Profiles:** Replicated to 2 storage nodes + Google Drive
- **Bundles:** Replicated to 2 R2 buckets (different accounts)
- **Plugins:** Available from admin's R2 (single source of truth)

---

## Task Routing Algorithm

The orchestrator on the admin's Workers uses **capability-weighted least-loaded routing**:

```
function routeTask(task):
    // 1. Filter nodes by capability
    candidates = nodes.filter(n => 
        n.capabilities.includes(task.required_capability) &&
        n.state == 'active' &&
        n.trust_score >= task.min_trust
    )
    
    // 2. Score candidates
    for node in candidates:
        node.routing_score = (
            0.40 × (1 - node.load_ratio) +      // Prefer idle nodes
            0.25 × node.trust_score +              // Prefer trusted nodes  
            0.20 × proximity(task.origin, node) +  // Prefer nearby nodes
            0.15 × node.success_rate               // Prefer reliable nodes
        )
    
    // 3. Pick top candidate
    return candidates.sortBy('routing_score').first()
```

---

## Deployment Topology: The XIOPATH Node Agent

Every member deploys the **same universal agent** — a single CF Worker that:

1. Authenticates with the Control Plane (JWT handshake)
2. Declares its capabilities (based on what services are bound)
3. Opens a WebSocket to the Control Plane's Durable Object hub
4. Receives tasks, executes them, returns results
5. Heartbeats every 30s (existing protocol)

```toml
# wrangler.toml — XIOPATH Mesh Node (deployed on each member's CF account)
name = "xiopath-node"
main = "src/node.py"
compatibility_date = "2026-07-01"
compatibility_flags = ["python_workers"]

[[d1_databases]]
binding = "LOCAL_CACHE"
database_name = "xiopath-local"
database_id = "auto"

[[r2_buckets]]
binding = "LOCAL_STORAGE"
bucket_name = "xiopath-storage"

[[kv_namespaces]]
binding = "NODE_STATE"
id = "auto"

[vars]
CONTROL_PLANE_URL = "https://xiopath-control.workers.dev"
NODE_ROLE = "edge"  # edge | gpu | data | storage
```

---

## Free Tier Budget (Per Node)

| Service | Free Per Account | Used By Node | Headroom |
|---------|-----------------|-------------|----------|
| Workers | 100K req/day | ~5K req/day | 95% |
| D1 | 5GB, 5M reads/day | ~500MB, ~50K reads | 90% |
| R2 | 10GB, $0 egress | ~5GB | 50% |
| KV | 1GB, 100K reads/day | ~100MB, ~10K reads | 90% |
| Containers | 375 vCPU-min | ~50 vCPU-min | 87% |
| Browser | 10 min/day | ~5 min/day | 50% |

**Control Plane (Admin's account) is heavier but still within free tier:**

| Service | Free Limit | Control Plane Usage (Est.) | Headroom |
|---------|-----------|---------------------------|----------|
| Workers | 100K req/day | ~20K/day (with 50 nodes) | 80% |
| D1 reads | 5M/day | ~500K/day | 90% |
| D1 writes | 100K/day | ~10K/day | 90% |
| D1 storage | 5 GB | ~2 GB (registry + queues) | 60% |
| DO requests | 100K/day | ~50K/day (WS messages) | 50% |
| DO storage | 5 GB | ~1 GB | 80% |
| R2 | 10 GB | ~5 GB (shared assets) | 50% |
| Vectorize | 5M dimensions | ~500K dimensions | 90% |
| Queues | 10K ops/day | ~5K ops/day | 50% |
| Pages | Unlimited BW | Dashboard traffic | ∞ |

---

## Migration Phases

### Phase S.1 — Control Plane Setup (Days 1-4)

Deploy the orchestrator on the admin's Cloudflare account:

| Component | CF Service | Maps From |
|-----------|-----------|----------|
| Auth + JWT | Workers | `api/routers/auth.py` |
| Node registry | D1 | `agents` table (ontology) |
| Task queue | D1 + Queues | New distributed queue |
| WS Hub | Durable Objects | `api/routers/ws.py` + `agent.py` |
| Memory scoring | Workers | `memory_manager.py` Bayesian logic |
| Semantic index | Vectorize | `intent_indexer.py` ChromaDB → Vectorize |
| Shared storage | R2 | Bundle/profile storage |
| Dashboard | Pages | `frontend/` React 19 SPA |

### Phase S.2 — Universal Node Agent (Days 5-7)

Create the XIOPATH Node Worker that all members deploy:

- Single `wrangler.toml` template
- Auto-binds to local D1, R2, KV
- JWT handshake with Control Plane
- Capability auto-detection (what bindings are available?)
- Task execution engine (receives JSON task, returns JSON result)
- Heartbeat + metrics reporting

### Phase S.3 — Colab/Kaggle Integration (Days 8-9)

Adapt existing `colab_worker.py`:

- Change WebSocket URL from localhost to Control Plane's DO
- Self-register as `compute.gpu_node` in ontology
- Declare GPU capabilities (T4, embeddings, browser automation)
- Profile backup to mesh R2 (any available storage node) instead of only Drive

### Phase S.4 — Storage Federation (Days 10-11)

- Build `data_locations` registry in Control Plane D1
- Implement R2-to-R2 replication (cross-account via public URLs)
- Add data locality awareness to task routing
- Profile/bundle storage distributed across member R2 buckets

### Phase S.5 — Trust System (Days 12-13)

- Add `trust_scores` table to Control Plane D1
- Implement reputation calculation (uptime, success, longevity, contributions)
- Wire trust tiers to capability grants
- Admin dashboard: node health, trust scores, kill-switch UI

### Phase S.6 — Member Onboarding Flow (Day 14)

Create a one-click onboarding experience:

```bash
# Member runs this one command to join the mesh:
npx xiopath-join --control-plane https://xiopath-control.workers.dev
```

This:
1. Creates `wrangler.toml` with their account bindings
2. Deploys the Node Worker to their CF account
3. Creates local D1 + R2 resources
4. Registers with the Control Plane
5. Starts receiving tasks

---

## Comparison: Centralized vs. Decentralized Mesh

| Dimension | Before (Single Server) | After (Decentralized Mesh) |
|-----------|----------------------|---------------------------|
| **Cost** | $0 (localhost only) | **$0 (global, any scale)** |
| **Availability** | Only when admin's Mac is on | **24/7** (mesh nodes cover each other) |
| **Single point of failure** | Yes (one server) | **No** (Control Plane is edge-hosted, nodes are redundant) |
| **Storage** | SQLite on one disk | **Distributed R2** (10GB × N members) |
| **Compute** | One machine | **Pooled** (100K req/day × N members) |
| **GPU** | None (or one Colab) | **Pooled** (12h/session × N Colab members) |
| **Scaling** | Buy bigger server | **Invite more members** |
| **Latency** | One region | **Edge in 330+ cities** (CF network) |
| **Trust** | Implicit (single admin) | **Explicit** (reputation scores, capability grants) |
| **Data safety** | One backup | **Replicated** across N storage nodes |

---

## Risk Assessment

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|-----------|
| Member goes offline | High | Low | Replication (data on 3+ nodes), task rerouting |
| Malicious node | Medium | High | Trust tiers, capability limits, audit log, kill-switch |
| CF free tier changes | Low | Critical | Architecture works on any HTTP-capable service; nodes are portable |
| Control Plane overloaded | Low | High | DO Hibernation reduces idle cost; edge caching reduces requests |
| Cross-account latency | Medium | Medium | Direct node-to-node HTTPS when needed; cache aggressively |
| Colab 90-min idle disconnect | High | Low | Heartbeat + auto-reconnect already built |
| Data consistency | Medium | Medium | CRDT-style merge for memory; Control Plane is source of truth |

---

## What Makes This Architecture Unique

> [!TIP]
> **The "Everyone Donates, Everyone Benefits" model:**
> - Member donates a free Cloudflare account → gains access to the entire mesh's compute/storage
> - Member donates a Colab session → gains access to other members' browser profiles + memory
> - More members = exponentially more infrastructure
> - Zero marginal cost to scale

> [!IMPORTANT]
> **Centralized Control is preserved because:**
> 1. The admin's CF account is the ONLY issuer of JWTs
> 2. The admin's D1 is the ONLY source of truth for the node registry
> 3. The admin's Durable Object is the ONLY WebSocket hub
> 4. Capability grants can be revoked instantly
> 5. Circuit breakers auto-disconnect misbehaving nodes
> 6. All operations are logged in an append-only audit ledger

---

## Summary

**Total Migration: ~14 working days**  
**Total Cost: $0/month at any scale**  
**Architecture: Cloudflare Control Plane + Volunteer Mesh Nodes + GPU Workers**

The existing XIOPATH codebase is **already 70% ready** for this:
- ✅ Ontology (agents, edges, capabilities) — perfect for node registry
- ✅ Worker self-registration — already built
- ✅ WebSocket task dispatch — already built
- ✅ Bayesian memory sync — already built
- ✅ Trust model (capability grants + human-gated approval) — already built
- ✅ Tiered memory (local → global promotion) — already built
- ✅ Colab worker — already built
- 🔧 Need: CF Workers ASGI adapter, D1/Vectorize adapters, DO WebSocket hub, storage federation, trust scoring

> [!CAUTION]
> **Awaiting your audit.** Review the architecture, trust model, and migration phases above.
> Key decisions needed:
> 1. Should edge nodes cache ALL memory or only domain-specific subsets?
> 2. Should GPU node tasks be prioritized by trust score or by FIFO?
> 3. What's the minimum trust tier to store encrypted profiles?
