# Phase S (Swarm) — Task Checklist

## Phase S.1 — Control Plane Foundation

### Infrastructure Setup
- [x] Create Cloudflare Workers project structure (`deploy/control-plane/`)
- [x] Write `wrangler.toml` with D1, R2, Vectorize, DO, KV, Queues bindings
- [x] Create D1 schema migration 0001 (node registry, task queue, memory, events, capability grants)
- [x] Create D1 schema migration 0002 (credential vault, deployment log, contribution ledger)

### Orchestrator API (CF Workers — Python)
- [x] Write JWT implementation (encode/decode/verify, UUIDv7 generator)
- [x] Port auth endpoints (signup/login/me) to Workers-compatible code
- [x] Write node registry endpoints (register/heartbeat/list)
- [x] Write task dispatch endpoint (capability-weighted routing)
- [x] Write task result endpoint (node returns result → update stats)
- [x] Port sync push/pull to use D1

### Durable Objects — WebSocket Hub
- [x] Create `XiopathHub` Durable Object class with Hibernation API
- [x] Implement WebSocket upgrade + tag-based routing (dashboard vs node)
- [x] Implement heartbeat monitoring + dashboard broadcast
- [x] Create `NodeState` Durable Object for per-node task queue

### Guided Enrollment System
- [x] Write CF API token validator (verify permissions, probe Workers/D1/R2 access)
- [x] Write auto-deployment pipeline (deploy Worker + D1 + R2 to member's account)
- [x] Write Node Agent source (JavaScript Worker with cache/storage/proxy handlers)
- [x] Write enrollment API (POST /enroll → validate → deploy → register)
- [x] Write revocation API (POST /revoke → destroy all resources → terminate node)
- [x] Write enrollment status API (GET /enrollment)
- [x] Create credential vault schema (member_credentials table)
- [x] Create deployment log schema (audit trail)
- [x] Create contribution ledger schema (fairness tracking)

### Storage & Search
- [ ] Port intent indexer from ChromaDB → Vectorize
- [x] R2 bucket configuration for shared assets
- [x] Storage location registry (data_locations table) in D1

### Frontend Deployment
- [ ] Configure CF Pages for React dashboard
- [ ] Add enrollment wizard UI component
- [ ] Dashboard mesh monitor page (node health, trust, tasks)

---

## Phase S.2 — Universal Node Agent (Built into S.1 enrollment)
- [x] Node Agent Worker source code (JavaScript, deployed to member accounts)
- [x] Cache read/write handlers (D1)
- [x] Storage put/get handlers (R2)
- [x] Proxy handler (forward HTTP requests)
- [x] Scheduled heartbeat trigger
- [ ] Create standalone `deploy/node-agent/` package for manual deployment

## Phase S.3 — Colab/Kaggle Integration
- [ ] Adapt `colab_worker.py` to connect to CF Durable Objects hub
- [ ] Self-register as `compute.gpu_node`
- [ ] Profile backup to mesh R2 (distributed)

## Phase S.4 — Storage Federation
- [x] `data_locations` table in Control Plane D1
- [ ] Cross-account R2 replication via public URLs
- [ ] Data locality-aware routing

## Phase S.5 — Trust System
- [x] Trust score fields in mesh_nodes table
- [x] 5 trust tiers (newcomer → contributor → trusted → core → admin)
- [ ] Automated trust score calculation logic
- [ ] Admin dashboard: node health, trust, kill-switch

## Phase S.6 — Member Onboarding
- [ ] Enrollment wizard UI (step-by-step guide with screenshots)
- [ ] Token permission validation feedback in UI
- [ ] One-click Colab notebook link generation
