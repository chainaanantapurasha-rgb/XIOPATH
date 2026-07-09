<p align="center">
  <img src="frontend_extension/icons/icon128.png" alt="XIOPATH" width="80" />
</p>

<h1 align="center">XIOPATH</h1>

<p align="center">
  <strong>Autonomous Browser Intelligence Platform</strong><br>
  <em>Federated Memory · Multi-Agent Orchestration · Marketplace</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-2.0.0-06d6a0?style=flat-square" alt="Version" />
  <img src="https://img.shields.io/badge/python-3.13-3776ab?style=flat-square" alt="Python" />
  <img src="https://img.shields.io/badge/react-19-61dafb?style=flat-square" alt="React" />
  <img src="https://img.shields.io/badge/tests-145%20passing-06d6a0?style=flat-square" alt="Tests" />
  <img src="https://img.shields.io/badge/license-proprietary-7c3aed?style=flat-square" alt="License" />
</p>

---

## What is XIOPATH?

XIOPATH is a self-orchestrating, distributed browser automation ecosystem built on the principle that **"Everything is an Agent."** It combines LLM-driven planning, tiered long-term memory, visual DOM analysis, and a multi-agent runtime to execute complex browser workflows autonomously.

Users interact with XIOPATH through:
- A **CLI agent** for local execution with persistent browser sessions
- A **React dashboard** (19 pages) for managing agents, workflows, marketplace, and settings
- A **Chrome extension** for recording, replaying, and inspecting workflows in-browser
- A **REST + WebSocket API** (87+ endpoints) for programmatic control

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Key Features](#key-features)
- [Project Structure](#project-structure)
- [Core Modules](#core-modules)
- [API Reference](#api-reference)
- [Frontend Dashboard](#frontend-dashboard)
- [Chrome Extension](#chrome-extension)
- [Plugin System](#plugin-system)
- [Database & Migrations](#database--migrations)
- [Security](#security)
- [Getting Started](#getting-started)
- [Deployment](#deployment)
- [Testing](#testing)
- [Roadmap](#roadmap)

---

## Architecture Overview

```
                        ┌──────────────────────────────────────────┐
                        │            XIOPATH Ecosystem             │
                        └──────────────────────────────────────────┘

┌─────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  CLI Agent  │    │   React      │    │   Chrome     │    │    Colab     │
│  (main.py)  │    │  Dashboard   │    │  Extension   │    │   Workers   │
│             │    │  (Vite+React)│    │  (MV3)       │    │  (Swarm)    │
└──────┬──────┘    └──────┬───────┘    └──────┬───────┘    └──────┬──────┘
       │                  │                   │                   │
       │                  │   HTTP/WS         │                   │
       ▼                  ▼                   ▼                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        FastAPI Backend                                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐ │
│  │ 17 REST  │ │ 6 Middle │ │ WebSocket│ │ Auth     │ │  Rate Limit  │ │
│  │ Routers  │ │ -ware    │ │ Stream   │ │ (JWT)    │ │ + CSP + CORS │ │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────────┘ │
└──────────────────────────────┬──────────────────────────────────────────┘
                               │
       ┌───────────────────────┼──────────────────────────┐
       ▼                       ▼                          ▼
┌──────────────┐   ┌───────────────────┐   ┌──────────────────────┐
│  Agent Loop  │   │  Memory Manager   │   │   Plugin Registry    │
│  (RAE Engine)│   │  (Bayesian + Vec) │   │   (Lifecycle Mgmt)   │
│              │   │                   │   │                      │
│ • DOM Inspect│   │ • ChromaDB Vector │   │ • Manifest Discovery │
│ • LLM Plan  │   │ • PII Scrubbing   │   │ • Allowlist Security │
│ • Action Exec│   │ • Tiered Fallback │   │ • Action Builder     │
│ • Self-Heal  │   │ • Sync Worker     │   │ • 12 Step Types      │
└──────┬───────┘   └────────┬──────────┘   └──────────────────────┘
       │                    │
       ▼                    ▼
┌──────────────┐   ┌───────────────────┐
│  Playwright  │   │  SQLite / Postgres│
│  Browser     │   │  + ChromaDB       │
│  (Stealth)   │   │  (16 tables)      │
└──────────────┘   └───────────────────┘
```

---

## Key Features

### 🤖 Multi-Agent Orchestration
- **Universal Agent Ontology** — 10 dataclass models, 16 database tables, UUIDv7 IDs
- **Master Workflow Agent** — LLM-driven goal decomposition into sub-workflow DAGs
- **Parallel Execution** — `asyncio.gather` for independent workflow branches
- **Lifecycle Tracking** — Every agent has state: `proposed → active → archived → demolished`

### 🧠 Intelligent Memory
- **Retrieval-Augmented Execution (RAE)** — Tiered action memory (local → global → semantic)
- **Bayesian EMA Scoring** — Anti-spam weighted confidence scoring for action nodes
- **ChromaDB Vector Search** — Semantic intent matching ("sign in" → "login" at 0.79 similarity)
- **PII Scrubbing** — Deterministic redaction of emails, credit cards, IPs, JWTs before storage

### 🛡️ Enterprise Security
- **JWT Authentication** with role-based access control (admin / client)
- **Fernet-encrypted Vault** — API keys, secrets, and credentials with key rotation
- **6 Security Headers** — CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, etc.
- **Circuit Breakers** — Three-state (CLOSED → OPEN → HALF_OPEN) with configurable thresholds
- **Rate Limiting + Request Size Caps** — Per-IP sliding window + 5MB body limit

### 🏪 Marketplace & Multi-Tenancy
- **`.xio-env` Bundle Format** — Compressed, checksummed workflow archives (magic: `XIOENV01`)
- **Publish / Browse / Search / Install / Review** — Full marketplace lifecycle
- **Vault Isolation** — Bundles carry key names only; secrets resolved against executor's vault
- **Tenant Scoping** — Middleware injects `TenantContext` into every request

### 🧩 Plugin System
- **Plugin Registry** — Manifest-based discovery, lifecycle management
- **Custom Action Builder** — 12 composable step types, JSON recipes, validation
- **Built-in Templates** — Login Flow, Page Scraper, Form Filler
- **Allowlist Security** — Deny-by-default plugin execution

### 🔄 Self-Healing
- **AI-first Fallback Chain** — LLM re-plans → plugin → Dead Letter Queue
- **Cycle Detection** — `_visited` set + depth counter (max 50) prevents infinite loops
- **Intent Indexing** — Semantic vector search for fuzzy action matching

---

## Project Structure

```
XIOPATH/
├── api/                          # FastAPI backend
│   ├── main.py                   # App factory, router wiring, middleware stack
│   ├── routers/                  # 17 REST + WebSocket routers (87+ endpoints)
│   │   ├── auth.py               # JWT signup/login/me
│   │   ├── agent.py              # Worker streams, inference, execution
│   │   ├── agents_v2.py          # Ontology v2 CRUD (21 endpoints)
│   │   ├── marketplace.py        # Publish/browse/search/install/review (9 endpoints)
│   │   ├── workflows.py          # Execute/pause/resume/cancel (7 endpoints)
│   │   ├── actions.py            # Custom action builder CRUD (7 endpoints)
│   │   ├── plugins.py            # Plugin registry management (6 endpoints)
│   │   ├── vault.py              # Secret management (4 endpoints)
│   │   ├── schedule.py           # Job scheduling (4 endpoints)
│   │   ├── admin.py              # Configuration management (4 endpoints)
│   │   ├── memory.py             # Action recording/search (4 endpoints)
│   │   ├── seed.py               # Graph seeding/deploy (4 endpoints)
│   │   ├── session.py            # Session management (3 endpoints)
│   │   ├── health.py             # Liveness/deep health (2 endpoints)
│   │   ├── metrics.py            # Prometheus metrics (1 endpoint)
│   │   ├── dlq.py                # Dead Letter Queue (1 endpoint)
│   │   └── ws.py                 # WebSocket dashboard stream
│   ├── middleware/                # 6 middleware layers
│   │   ├── security_headers.py   # CSP + 6 security headers
│   │   ├── request_context.py    # X-Request-ID correlation
│   │   ├── rate_limiter.py       # Per-IP sliding window
│   │   ├── request_size.py       # 5MB body limit
│   │   ├── metrics_collector.py  # Prometheus counters/histograms
│   │   └── tenant_scope.py       # Multi-tenancy injection
│   └── schemas/                  # Pydantic models
│
├── core/                         # Core engine (38 modules)
│   ├── agent_loop.py             # RAE engine (920 lines) — the brain
│   ├── memory_manager.py         # Bayesian memory + ChromaDB vectors
│   ├── database.py               # SQLAlchemy (SQLite/PostgreSQL)
│   ├── gemini_engine.py          # Gemini 2.0 Flash LLM engine
│   ├── dom_inspector.py          # Deep DOM analysis + XPath injection prevention
│   ├── browser_controller.py     # Playwright controller (stealth, proxy, persistent)
│   ├── ontology_models.py        # 10 dataclass models for Universal Agent Ontology
│   ├── ontology_ops.py           # Ontology CRUD operations
│   ├── workflow_orchestrator.py  # Workflow lifecycle management
│   ├── master_workflow_agent.py  # LLM goal decomposition → parallel DAG execution
│   ├── plugin_registry.py        # Manifest-based plugin lifecycle
│   ├── action_builder.py         # Custom composable workflow actions
│   ├── bundle_format.py          # .xio-env portable bundle format
│   ├── environment_manager.py    # Environment CRUD
│   ├── environment_executor.py   # Environment validation + execution
│   ├── tenant_context.py         # Multi-tenancy scoping
│   ├── secret_manager.py         # Fernet-encrypted secret storage
│   ├── key_rotation.py           # Enterprise vault key rotation
│   ├── circuit_breaker.py        # Three-state circuit breaker
│   ├── resilience.py             # Resilience registry + degradation modes
│   ├── intent_indexer.py         # ChromaDB vector intent search
│   ├── pii_scrubber.py           # Deterministic PII redaction
│   ├── structured_logging.py     # JSON logging + request correlation
│   ├── sync_worker.py            # Background memory sync thread
│   └── ...                       # + 14 more modules
│
├── frontend/                     # Vite + React 19 dashboard
│   ├── src/
│   │   ├── App.jsx               # Router (code-split, role-based guards)
│   │   ├── pages/                # 18 pages (admin/client/auth/shared)
│   │   ├── components/           # 13 components (layout, UI, domain)
│   │   ├── stores/               # 4 Zustand stores (auth, ws, marketplace, agent)
│   │   ├── styles/               # Design tokens, components, layout, animations
│   │   └── lib/api.js            # Axios client with JWT interceptor
│   └── package.json              # React 19, react-router 7, recharts, xyflow, zustand
│
├── frontend_extension/           # Chrome Extension (Manifest V3)
│   ├── manifest.json             # Permissions, context menus, keyboard shortcuts
│   ├── background.js             # Service worker
│   ├── sidepanel.html/js/css     # Side panel UI
│   ├── content.js/css            # Content script (all URLs)
│   └── context_menus.js          # Context menu handlers
│
├── plugins/                      # Plugin directory
│   ├── mock_captcha_solver.py    # Example plugin
│   └── *.plugin.json             # Plugin manifests
│
├── alembic/                      # Database migrations
│   └── versions/                 # 4 migrations (baseline → ontology → extension → marketplace)
│
├── tests/                        # 11 test files, 145+ tests
├── k8s/                          # Kubernetes manifests
├── scripts/                      # Load testing, git secret purging
├── colab/                        # Google Colab worker integration (12 modules)
├── llm_worker/                   # Standalone LLM worker process
│
├── Dockerfile                    # Multi-stage (builder → api | worker)
├── docker-compose.yml            # 2 services (api + worker)
├── .dockerignore                 # Build context exclusions
├── .github/workflows/ci.yml     # CI/CD (lint → test → docker → security)
├── requirements.txt              # 29 Python dependencies
├── main.py                       # CLI entry point
└── MASTER_ROADMAP.md             # Project roadmap
```

---

## Core Modules

### Agent Loop (`core/agent_loop.py` — 920 lines)

The brain of XIOPATH. Implements **Retrieval-Augmented Execution (RAE)**:

1. **Intent Matching** — Receives a user goal, searches tiered memory for known workflows
2. **DOM Inspection** — Analyzes the live page DOM for interactive elements
3. **LLM Planning** — Gemini 2.0 Flash generates an action plan from DOM state + memory
4. **Action Execution** — Playwright executes click/fill/navigate/wait actions
5. **Self-Healing** — On failure: LLM re-plans → plugin fallback → Dead Letter Queue
6. **Memory Recording** — Successful actions are stored with Bayesian confidence scores

### Memory Manager (`core/memory_manager.py` — 696 lines)

Tiered, federated memory with:
- **Local Memory** — Per-session SQLite storage
- **Global Memory** — Server-synced shared memory (via `SyncWorker`)
- **Semantic Memory** — ChromaDB vector embeddings for fuzzy intent search
- **Bayesian EMA Scoring** — Confidence = weighted moving average with anti-spam
- **PII Scrubbing** — Automatic before any storage operation

### Workflow Orchestration

```
User Goal: "Compare prices on Amazon and eBay"
                    │
                    ▼
        ┌─── Master Workflow Agent ───┐
        │   LLM Goal Decomposition    │
        └────────────┬────────────────┘
                     │
         ┌───────────┼───────────────┐
         ▼           ▼               ▼
    [Scrape Amazon] [Scrape eBay] [Compare]
         │           │               ▲
         └───────────┘               │
          asyncio.gather ────────────┘
              (parallel)         (sequential)
```

---

## API Reference

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/auth/signup` | Create account (email + password) |
| `POST` | `/api/v1/auth/login` | Get JWT token |
| `GET` | `/api/v1/auth/me` | Current user info |

### Agents (Ontology v2)
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v2/agents` | Register new agent |
| `GET` | `/api/v2/agents` | List all agents |
| `GET` | `/api/v2/agents/{id}` | Get agent details |
| `PATCH` | `/api/v2/agents/{id}` | Update agent |
| `POST` | `/api/v2/agents/{id}/operations` | Record operation |
| `POST` | `/api/v2/agents/edges` | Create agent relationship |
| `POST` | `/api/v2/agents/tools` | Register tool |
| `POST` | `/api/v2/agents/capabilities` | Grant capability |
| `GET` | `/api/v2/agents/{id}/versions` | Version history |

### Marketplace
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/marketplace/publish` | Publish environment |
| `GET` | `/api/v1/marketplace/browse` | Browse listings |
| `GET` | `/api/v1/marketplace/search?q=` | Search by keyword |
| `GET` | `/api/v1/marketplace/{id}` | Listing detail |
| `POST` | `/api/v1/marketplace/{id}/install` | Install environment |
| `POST` | `/api/v1/marketplace/{id}/review` | Leave review |

### Workflows
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/workflows/execute` | Start workflow |
| `GET` | `/api/v1/workflows/{id}/status` | Check status |
| `POST` | `/api/v1/workflows/{id}/pause` | Pause execution |
| `POST` | `/api/v1/workflows/{id}/resume` | Resume execution |
| `POST` | `/api/v1/workflows/{id}/cancel` | Cancel execution |

### Plugins & Actions
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/plugins` | List plugins |
| `POST` | `/api/v1/plugins/{name}/enable` | Enable plugin |
| `POST` | `/api/v1/plugins/discover` | Re-scan plugins dir |
| `GET` | `/api/v1/actions/templates` | Get action templates |
| `POST` | `/api/v1/actions` | Create custom action |
| `GET` | `/api/v1/actions/step-types` | Available step types |

### Health & Monitoring
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/health/` | Liveness check |
| `GET` | `/api/v1/health/deep` | Deep health (DB, workers, memory) |
| `GET` | `/metrics` | Prometheus metrics |

> Full API documentation available at `/docs` (Swagger UI) when the server is running.

---

## Frontend Dashboard

**Stack:** Vite 8 + React 19 + React Router 7 + Zustand + Recharts + XYFlow

### Design System
- **Palette:** Deep Space (#050508) + Electric Cyan (#06d6a0) + Aurora Purple (#7c3aed)
- **Typography:** Space Grotesk (display) + Inter (body) + JetBrains Mono (code)
- **Components:** Glassmorphism cards, gradient brand accents, micro-animations

### Pages (19 total)

**Client Portal:**
| Page | Route | Features |
|------|-------|----------|
| Dashboard | `/dashboard` | KPIs, quick actions, recent activity |
| Execute Agent | `/execute` | Agent execution UI with parameter input |
| Sessions | `/sessions` | Session history with status tracking |
| Schedule | `/schedule` | Cron job management |
| Vault | `/vault` | Secret key management |
| Workflows | `/workflows` | DAG visualization (react-flow) |
| Marketplace | `/marketplace` | Card grid, search, install, reviews |
| Agents | `/agents` | Agent cards + environment list |

**Admin Portal:**
| Page | Route | Features |
|------|-------|----------|
| Overview | `/admin` | System dashboard |
| Workers | `/admin/workers` | Real-time worker monitoring |
| Memory | `/admin/memory` | Memory graph explorer |
| DLQ Triage | `/admin/dlq` | Dead letter queue viewer |
| Consensus | `/admin/consensus` | Bayesian consensus tools |
| Analytics | `/admin/analytics` | Usage analytics + charts |
| Deploy | `/admin/deploy` | Swarm deployment |
| Audit Log | `/admin/audit` | Security audit trail |

### Build Performance
```
19 pages code-split via React.lazy
Production build: 110ms
Largest chunk: AnalyticsPage (394KB / 110KB gzip)
API bundle: 297KB / 97KB gzip
```

---

## Chrome Extension

**XIOPATH EXPLORER** — Manifest V3 Chrome extension for browser-side automation.

### Features
- **Side Panel** — Full automation UI with recording, replay, and workflow management
- **Context Menus** — Right-click: Record Click, Extract Text, Screenshot, Run Plugin
- **Keyboard Shortcuts:**
  - `⌘⇧X` / `Ctrl+Shift+X` — Toggle sidebar
  - `⌘⇧R` / `Ctrl+Shift+R` — Start/stop recording
- **Content Script** — Injected on all pages for element highlighting and interaction capture
- **API Integration** — Connects to local server at `http://127.0.0.1:8000`

---

## Plugin System

### Plugin Registry (E.1)
Plugins live in the `plugins/` directory and are discovered automatically:

```python
# Bare .py file (auto-manifest)
plugins/my_plugin.py

# Or with explicit manifest
plugins/my_plugin.plugin.json
```

**Lifecycle:** `discovered → loaded → enabled ⇄ disabled → unloaded`

### Custom Action Builder (E.2)

12 composable step types for building workflow recipes:

| Step Type | Parameters | Description |
|-----------|-----------|-------------|
| `navigate` | `url` | Navigate to URL |
| `click` | `selector` | Click element |
| `fill` | `selector`, `value` | Fill input field |
| `wait` | `selector`, `timeout_ms` | Wait for element |
| `extract` | `selector`, `output_var` | Extract text |
| `screenshot` | `filename` | Take screenshot |
| `condition` | `selector`, actions | If/else condition |
| `loop` | `count`, `steps` | Repeat N times |
| `delay` | `duration_ms` | Wait (ms) |
| `vault_resolve` | `vault_key`, `output_var` | Resolve vault secret |
| `sub_workflow` | `intent` | Run sub-workflow |
| `assert` | `selector`, `expected_text` | Assert element |

### Built-in Templates
- **Login Flow** — Navigate → fill email → fill password → submit → wait
- **Page Scraper** — Navigate → wait → extract text
- **Form Filler** — Navigate → fill fields → submit → wait for confirmation

---

## Database & Migrations

### Schema (16 tables, 27 indexes)

| Migration | Tables Added |
|-----------|-------------|
| **Baseline** | Core schema (memory nodes, graphs, DLQ, etc.) |
| **Ontology Core** | `agents`, `agent_operations`, `agent_edges`, `tools`, `capability_grants`, `events`, `agent_audit_log` |
| **Ontology Extension** | `runtime_connections`, `agent_profiles`, `agent_environments`, `agent_versions` |
| **Marketplace** | `marketplace_listings`, `marketplace_reviews` |

### Supported Backends
- **Development:** SQLite (file-based, NullPool)
- **Production:** PostgreSQL (connection pooling via asyncpg)

### Running Migrations
```bash
# Apply all migrations
alembic upgrade head

# Create new migration
alembic revision --autogenerate -m "description"

# Rollback
alembic downgrade -1
```

---

## Security

### Authentication & Authorization
- **JWT tokens** with bcrypt password hashing
- **Role-based access control** (admin / client)
- **Auto-logout** on 401 responses

### Network Security
- **CORS** — Explicit methods and headers
- **CSP** — Content Security Policy on every response
- **6 Security Headers** — X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-XSS-Protection, Strict-Transport-Security
- **Rate Limiting** — Per-IP sliding window
- **Request Size Limit** — 5MB maximum body

### Data Security
- **Fernet Encryption** — All secrets encrypted at rest
- **PII Scrubbing** — Automatic before memory storage
- **Vault Isolation** — Marketplace bundles never contain secrets
- **Plugin Allowlist** — Deny-by-default execution policy

### Resilience
- **Circuit Breakers** — 4 default breakers (LLM, database, external, browser)
- **Sync Queue Backpressure** — Thread-safe deque with configurable limits
- **Structured Logging** — JSON format with X-Request-ID correlation

---

## Getting Started

### Prerequisites
- Python 3.13+
- Node.js 20+
- Chrome/Chromium (for Playwright)

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/xiopath.git
cd xiopath

# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # macOS/Linux

# Install dependencies
pip install -r requirements.txt
playwright install chromium

# Set up environment
cp .env.example .env
# Edit .env with your JWT_SECRET_KEY and GEMINI_API_KEY

# Run database migrations
alembic upgrade head

# Start the API server
uvicorn api.main:app --reload --port 8000
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
# Dashboard available at http://localhost:5173
```

### CLI Agent

```bash
# Interactive mode
python main.py

# With options
python main.py --profile my_profile --session my_session --headless
```

---

## Deployment

### Docker

```bash
# Build images
docker compose build

# Start services
docker compose up -d

# View logs
docker compose logs -f api

# Run migrations
docker compose exec api alembic upgrade head
```

### Kubernetes

```bash
# Apply all manifests
kubectl apply -f k8s/

# Check status
kubectl get pods -n xiopath

# View logs
kubectl logs -l app=xiopath-api -n xiopath -f
```

### CI/CD (GitHub Actions)

The pipeline (`.github/workflows/ci.yml`) runs on every push/PR to `main`:

| Job | What it does |
|-----|-------------|
| **Lint** | Python syntax check + import verification |
| **Test** | Full pytest suite with JUnit XML reports |
| **Docker** | Multi-target build with BuildKit cache + smoke test |
| **Security** | Check for hardcoded secrets + .gitignore validation |

---

## Testing

```bash
# Run all tests
python -m pytest tests/ -v

# Run specific phase tests
python -m pytest tests/test_phase_e.py -v   # Plugin + Action Builder
python -m pytest tests/test_phase_m.py -v   # Marketplace + Multi-tenancy
python -m pytest tests/test_phase_w.py -v   # Workflow Architecture
python -m pytest tests/test_phase_s.py -v   # Security & Observability

# Load testing
python scripts/load_test.py --base-url http://localhost:8000 --concurrency 50 --duration 30
```

### Test Coverage

| Test File | Tests | Focus |
|-----------|-------|-------|
| `test_phase_e.py` | 28 | Plugin registry, action builder, templates |
| `test_ontology_api_v2.py` | 24 | Ontology v2 API (agents, ops, edges, tools) |
| `test_phase_s.py` | 22 | Security headers, circuit breakers, metrics |
| `test_phase_m.py` | 22 | Bundle format, marketplace, tenant isolation |
| `test_phase_w.py` | 18 | Cycle detection, intent indexer, orchestrator |
| `test_memory_lifecycle.py` | 8 | Memory save/lookup, TTL, linked graphs |
| `test_bayesian_consensus.py` | 8 | Bayesian EMA scoring, anti-spam |
| `test_encryption.py` | 8 | Fernet encryption, key derivation |
| `test_database.py` | 6 | Upsert, delete, domain queries, votes |
| `test_api_endpoints.py` | 6 | API integration tests |
| **Total** | **145+** | **Zero regressions** |

---

## Roadmap

### ✅ Completed Phases

| Phase | Focus | Key Deliverables |
|-------|-------|-----------------|
| **L** | Locator Overhaul | AxesXPath, 8 hardening fixes, 19 regression tests |
| **A** | Architecture Discovery | Universal Agent Ontology Blueprint v2.0 |
| **O** | Ontology Implementation | 16 tables, 27 indexes, 10 models, 20 API endpoints |
| **S** | Security & Observability | CSP, circuit breakers, structured logging, Prometheus |
| **W** | Workflow Architecture | Cycle detection, intent search, parallel execution, MWA |
| **M** | Marketplace & Multi-Tenancy | .xio-env bundles, 9 API endpoints, vault isolation |
| **P** | Production Readiness | Docker, K8s, CI/CD, load testing |
| **F** | Frontend Dashboard | 19 pages, marketplace UI, agents page, 110ms build |
| **E** | Extension & Plugin Ecosystem | Plugin registry, action builder, Chrome extension v2 |

### 🎯 Current Focus
- **Phase X** — Advanced Intelligence (multi-model LLM routing, self-training feedback loops)

### 🔮 Future
- **Phase O** — Observability & Monitoring (OpenTelemetry, Grafana, alerting)

### 🏁 Final Goal
A self-orchestrating, distributed browser automation ecosystem where:
- **Everything is an agent** — humans, AIs, runtimes, tools, workflows
- Agents have **full lifecycle tracking** from proposition through demolition
- Sessions are **persistent and portable** via encrypted Google Drive profiles
- A **marketplace** allows sharing and monetizing workflow environments
- The system is **enterprise-grade**: auditable, resilient, observable, secure

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Runtime** | Python 3.13, asyncio |
| **Browser Automation** | Playwright, browser-use |
| **LLM** | Google Gemini 2.0 Flash (via REST + LangChain) |
| **API** | FastAPI, Uvicorn, Pydantic |
| **Frontend** | React 19, Vite 8, React Router 7, Zustand, Recharts, XYFlow |
| **Database** | SQLAlchemy (SQLite / PostgreSQL), Alembic |
| **Vector DB** | ChromaDB |
| **Auth** | JWT (PyJWT), bcrypt |
| **Encryption** | Fernet (cryptography) |
| **Container** | Docker (multi-stage), tini, Kubernetes |
| **CI/CD** | GitHub Actions |
| **Extension** | Chrome Manifest V3 |
| **Vision** | OpenCV (template matching fallback) |

---

<p align="center">
  <strong>Built with the philosophy: "Everything is an Agent."</strong><br>
  <em>XIOPATH v2.0.0</em>
</p>
