# Phase S (Swarm) — Walkthrough

> **Session Date:** 2026-07-11  
> **Focus:** Decentralized Mesh Architecture + Guided Enrollment Model

---

## What Was Done

### 1. Deep Research: Phantom Infrastructure Model

Investigated the user's original vision — a black-box volunteer compute network where member contributions are fully abstracted via phantom accounts (Google accounts created with randomized data, then sanitized and delegated).

**Findings:**
- Google's 2026 anti-abuse AI makes automated account creation effectively impossible (QR device verification, 100+ fingerprint signals, behavioral AI, velocity checks)
- Cloudflare explicitly prohibits automated account creation (Turnstile CAPTCHA, fraud detection, ToS)
- Legal exposure across CFAA (US), GDPR (EU), IT Act (India)
- Operational fragility: single Google abuse sweep could wipe entire infrastructure

**Decision:** Proposed and approved the **Guided Enrollment** alternative — achieves 90%+ of the same goals (full admin control, abstracted infrastructure, zero member visibility) via legitimate API token delegation.

### 2. Control Plane Implementation

Built the complete Cloudflare Workers-based Control Plane:

#### Files Created

| File | Purpose | Lines |
|------|---------|-------|
| [wrangler.toml](file:///Users/karmareturns/Desktop/XIOPATH/deploy/control-plane/wrangler.toml) | CF Workers config (D1, R2, DO, KV, Vectorize, Queues bindings) | 54 |
| [0001_init.sql](file:///Users/karmareturns/Desktop/XIOPATH/deploy/control-plane/migrations/0001_init.sql) | D1 schema: mesh_nodes, task_queue, data_locations, memory_nodes, events, grants, marketplace | 210 |
| [0002_enrollment_vault.sql](file:///Users/karmareturns/Desktop/XIOPATH/deploy/control-plane/migrations/0002_enrollment_vault.sql) | D1 schema: credential vault, deployment log, contribution ledger | 70 |
| [main.py](file:///Users/karmareturns/Desktop/XIOPATH/deploy/control-plane/src/main.py) | Control Plane Worker: auth, node registry, task dispatch, sync, health, routing | 500 |
| [durable_objects.py](file:///Users/karmareturns/Desktop/XIOPATH/deploy/control-plane/src/durable_objects.py) | XiopathHub (WS Hibernation) + NodeState (per-node task queue) | 210 |
| [enrollment.py](file:///Users/karmareturns/Desktop/XIOPATH/deploy/control-plane/src/enrollment.py) | Token validation, auto-deploy pipeline, enroll/revoke/status APIs | 430 |

### 3. API Endpoints (18 Total)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/v1/auth/signup` | User registration |
| POST | `/api/v1/auth/login` | JWT authentication |
| GET | `/api/v1/auth/me` | Current user info |
| POST | `/api/v1/mesh/nodes` | Manual node registration |
| POST | `/api/v1/mesh/heartbeat` | Node heartbeat |
| GET | `/api/v1/mesh/nodes` | List all mesh nodes |
| POST | `/api/v1/mesh/tasks` | Submit task (auto-routes to best node) |
| POST | `/api/v1/mesh/tasks/result` | Node reports task result |
| **POST** | **`/api/v1/mesh/enroll`** | **Guided Enrollment — validate token + auto-deploy** |
| **POST** | **`/api/v1/mesh/revoke`** | **Nuclear revoke — destroy all member resources** |
| **GET** | **`/api/v1/mesh/enrollment`** | **Check enrollment status** |
| POST | `/api/v1/sync/push` | Push memory to global tier |
| GET | `/api/v1/sync/pull` | Pull memory by domain |
| GET | `/api/v1/health` | Mesh health status |
| GET | `/api/v1/ws` | WebSocket upgrade (→ DO Hub) |

### 4. Enrollment Flow (End-to-End)

```
Member clicks "Join the Mesh" in Dashboard
    ↓
POST /api/v1/mesh/enroll
    { cf_api_token: "...", cf_account_id: "...", cf_email: "..." }
    ↓
System validates token (probes Workers/D1/R2 permissions)
    ↓
System creates D1 database on member's CF account
    ↓
System creates R2 bucket on member's CF account
    ↓
System deploys Node Agent Worker to member's CF account
    ↓
System registers mesh node in Control Plane registry
    ↓
Member sees: "✅ Your node is live!"
```

---

## What's Next

Remaining items for Phase S.1:
- Port intent indexer from ChromaDB → Vectorize
- Build the enrollment wizard UI in the React dashboard
- Deploy React dashboard to CF Pages
- Adapt Colab worker to connect to CF Durable Objects hub (Phase S.3)
