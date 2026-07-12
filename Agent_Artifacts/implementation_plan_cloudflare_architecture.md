# XIOPATH — Ultimate Zero-Cost Deployment Architecture

> **Verdict:** All-Cloudflare edge stack + Google Colab workers  
> **Total cost:** $0/month within free tier limits  
> **Research date:** 2026-07-10

---

## The Decision: Why Cloudflare Wins

After exhaustive research, every traditional PaaS has critical deal-breakers for zero-cost:

| Platform | Fatal Flaw |
|----------|-----------|
| **Vercel** | ❌ No WebSocket in serverless, no persistent DB |
| **Railway** | ❌ No free tier anymore — trial credit only ($5) |
| **Fly.io** | ❌ No free tier — pay-as-you-go only |
| **Render** | ❌ Free DB expires in 30 days, cold starts 30-60s |
| **Koyeb** | ❌ Free tier closed to new users |

**Cloudflare** is the only platform that offers ALL of these on a permanent free tier:

| Need | Cloudflare Service | Free Tier |
|------|-------------------|-----------|
| Frontend hosting | **Pages** | Unlimited bandwidth, 500 builds/mo |
| API backend | **Workers** (Python/FastAPI) | 100K requests/day |
| SQL database | **D1** (SQLite-based) | 5M reads + 100K writes/day, 5GB storage |
| Vector search | **Vectorize** | 10M vectors, included allowance |
| WebSocket + state | **Durable Objects** (with Hibernation) | Free on Workers Free plan, no idle charges |
| File storage | **R2** | 10GB, zero egress fees, never expires |
| Browser workers | **Google Colab** | Free GPU, 12h sessions |

---

## Target Architecture

```
                    ┌─────────────────────────────────────────────────────────┐
                    │              CLOUDFLARE EDGE (Global, Free)             │
                    │                                                         │
 Users ───────────▶ │  ┌─────────────┐      ┌──────────────────────────────┐  │
                    │  │  CF Pages   │      │  CF Workers (Python/FastAPI) │  │
                    │  │             │      │                              │  │
                    │  │  React 19   │─────▶│  87+ API endpoints           │  │
                    │  │  Dashboard  │ REST │  JWT Auth, Rate Limiting     │  │
                    │  │  (SPA)      │      │  Plugin Registry (stateless) │  │
                    │  │             │      │  Action Builder              │  │
                    │  │  Unlimited  │      │                              │  │
                    │  │  bandwidth  │      │  100K req/day free           │  │
                    │  └─────────────┘      └──────┬───────┬───────────────┘  │
                    │                              │       │                  │
                    │                    ┌─────────┘       └─────────┐        │
                    │                    ▼                           ▼        │
                    │  ┌──────────────────────┐  ┌────────────────────────┐   │
                    │  │  Cloudflare D1       │  │  Durable Objects       │   │
                    │  │  (Serverless SQLite) │  │  (WebSocket Hub)       │   │
                    │  │                      │  │                        │   │
                    │  │  • memory_nodes      │  │  • Dashboard WS        │   │
                    │  │  • agents (ontology) │  │  • Worker streams      │   │
                    │  │  • marketplace       │  │  • Real-time events    │   │
                    │  │  • users, vault      │  │                        │   │
                    │  │  • 16 tables         │  │  Hibernation API:      │   │
                    │  │                      │  │  $0 while idle         │   │
                    │  │  5M reads/day free   │  │  Wakes on message      │   │
                    │  └──────────────────────┘  └───────────┬────────────┘   │
                    │                                        │               │
                    │  ┌──────────────────────┐              │               │
                    │  │  CF Vectorize        │              │               │
                    │  │  (Vector DB)         │              │               │
                    │  │                      │              │               │
                    │  │  • Intent indexing   │              │               │
                    │  │  • Semantic search   │              │               │
                    │  │  • 10M vectors free  │              │               │
                    │  └──────────────────────┘              │               │
                    │                                        │               │
                    │  ┌──────────────────────┐              │               │
                    │  │  CF R2 (Storage)     │              │               │
                    │  │                      │              │               │
                    │  │  • .xio-env bundles  │              │               │
                    │  │  • Encrypted profiles│              │               │
                    │  │  • Plugin packages   │              │               │
                    │  │  • 10GB free, $0 out │              │               │
                    │  └──────────────────────┘              │               │
                    └────────────────────────────────────────┼───────────────┘
                                                             │
                                                    WebSocket│(worker-stream)
                                                             │
                    ┌────────────────────────────────────────┼───────────────┐
                    │              GOOGLE COLAB (Free GPU)    │               │
                    │                                        │               │
                    │  ┌─────────────────────────────────────┘──────────┐    │
                    │  │  Colab Worker (colab_worker.py)                │    │
                    │  │                                                │    │
                    │  │  • Stealth browser (Playwright + Xvfb)        │    │
                    │  │  • LLM inference (Gemini API)                 │    │
                    │  │  • DOM inspection + action execution          │    │
                    │  │  • Self-registers via ontology API            │    │
                    │  │  • Heartbeat keepalive (30s)                  │    │
                    │  │  • Profile backup to Google Drive (10min)     │    │
                    │  │                                                │    │
                    │  │  12h sessions, free T4 GPU                    │    │
                    │  └────────────────────────────────────────────────┘    │
                    │                                                        │
                    │  Can scale to N workers (swarm deployment)             │
                    └────────────────────────────────────────────────────────┘
```

---

## Component Migration Map

### What moves where (current → target)

| Current Component | Current Tech | Target Service | Migration Effort |
|-------------------|-------------|---------------|-----------------|
| **Frontend** (`frontend/`) | Vite + React → localhost:5173 | **CF Pages** | Low — `npm run build` + deploy |
| **API** (`api/main.py`) | FastAPI + Uvicorn → localhost:8000 | **CF Workers** (Python) | Medium — adapt ASGI interface |
| **Database** (`data/xiopath.db`) | SQLite via SQLAlchemy | **CF D1** | Medium — use `sqlalchemy-cloudflare-d1` adapter |
| **Vector DB** (`vector_db/`) | ChromaDB (local) | **CF Vectorize** | Medium — replace ChromaDB client with Vectorize API |
| **WebSocket** (`api/routers/ws.py`) | FastAPI WebSocket | **Durable Objects** + Hibernation API | High — rewrite WS hub as DO class |
| **File storage** (bundles, profiles) | Local filesystem | **CF R2** | Low — replace `open()` with R2 bindings |
| **Browser workers** (`colab_worker.py`) | Colab → WebSocket to localhost | Colab → WebSocket to **CF Worker** | Low — change URL only |
| **CLI Agent** (`main.py`) | Local Playwright | Keep local (dev mode) | None |
| **Chrome Extension** | Connects to localhost:8000 | Connects to `api.xiopath.dev` | Low — update `manifest.json` host |

---

## Free Tier Budget

| Service | Resource | Free Limit | XIOPATH Usage (Est.) | Headroom |
|---------|----------|-----------|---------------------|----------|
| **CF Pages** | Bandwidth | Unlimited | ~50MB/day | ∞ |
| **CF Pages** | Builds | 500/month | ~30/month | 94% spare |
| **CF Workers** | Requests | 100K/day | ~5K/day | 95% spare |
| **CF D1** | Reads | 5M/day | ~50K/day | 99% spare |
| **CF D1** | Writes | 100K/day | ~5K/day | 95% spare |
| **CF D1** | Storage | 5 GB | ~500 MB | 90% spare |
| **CF Vectorize** | Vectors | 10M | ~100K | 99% spare |
| **CF R2** | Storage | 10 GB | ~2 GB | 80% spare |
| **CF R2** | Egress | $0 always | Any | ∞ |
| **CF Durable Objects** | Requests | 100K/day | ~10K/day | 90% spare |
| **Colab** | GPU sessions | 12h/session | 2-4h/task | OK |
| **Google Drive** | Profile storage | 15 GB | ~1 GB | 93% spare |
| | | **TOTAL** | **$0/month** | |

---

## What Requires Rewriting vs. What Stays

### ✅ Zero Changes Needed (drop-in)

| Component | Why |
|-----------|-----|
| React frontend (all 19 pages) | CF Pages serves static SPAs natively |
| All Pydantic models/schemas | Same Python, same validation |
| JWT auth logic | Same `PyJWT` + `bcrypt` |
| Plugin registry (in-memory) | Stateless per-request is fine |
| Action builder logic | Pure Python, no I/O dependencies |
| Colab worker | Just change the WebSocket URL |
| Chrome extension | Just change the API host |
| All 149 tests | Run locally as before |

### ⚠️ Moderate Rewrite (adapter swap)

| Component | Current | Target | Effort |
|-----------|---------|--------|--------|
| Database layer | `SQLAlchemy + sqlite3` | `SQLAlchemy + D1 adapter` | ~2 days |
| Vector search | `ChromaDB` client calls | `Vectorize` HTTP API | ~2 days |
| File I/O (bundles, exports) | `open()` / `Path()` | R2 bindings | ~1 day |
| Alembic migrations | Local alembic | D1 migration SQL | ~1 day |

### 🔴 Significant Rewrite (architecture change)

| Component | Current | Target | Effort |
|-----------|---------|--------|--------|
| WebSocket hub | FastAPI `WebSocket` class | Durable Object with Hibernation API | ~3-4 days |
| Background sync worker | Python `threading.Thread` | Durable Object alarm / Cron Trigger | ~2 days |
| ASGI entry point | Uvicorn `api.main:app` | CF Workers Python ASGI handler | ~1 day |

---

## Constraints & Mitigations

| Constraint | Impact | Mitigation |
|-----------|--------|-----------|
| **CF Workers: 128MB memory** | Large in-memory objects fail | Keep state in D1/DO, not in-memory |
| **CF Workers: single-threaded** | No `threading.Thread` | Use Durable Objects for background work |
| **CF Workers: no `multiprocessing`** | Can't fork processes | Workers are already async — use that |
| **D1: SQLite semantics only** | No PostgreSQL-specific SQL | Our SQL is already SQLite-compatible ✅ |
| **Colab: 90min idle disconnect** | Workers die if no tasks | Keep-alive heartbeat already exists ✅ |
| **Colab: 12h max session** | Long tasks may be interrupted | Profile backup to Drive already exists ✅ |
| **Python Workers: beta** | Possible edge-case bugs | FastAPI ASGI is officially supported |

---

## Migration Phases

### Phase CF.1 — Frontend on CF Pages (Day 1)
```bash
# In frontend/
npm run build
npx wrangler pages deploy dist --project-name xiopath
```
- Add `_redirects` file: `/* /index.html 200`
- Set `VITE_API_URL` to the Workers URL
- Result: Dashboard live at `xiopath.pages.dev`

### Phase CF.2 — D1 Database Setup (Day 2-3)
- Create D1 database: `wrangler d1 create xiopath-db`
- Port all 4 Alembic migrations to D1 SQL
- Swap SQLAlchemy engine to D1 adapter
- Verify all 16 tables + 27 indexes

### Phase CF.3 — Workers API (Day 3-5)
- Create `wrangler.toml` for Python Worker
- Wrap FastAPI app with CF ASGI handler
- Bind D1, Vectorize, R2 in `wrangler.toml`
- Deploy: `npx pywrangler deploy`

### Phase CF.4 — Vectorize + R2 (Day 5-6)
- Create Vectorize index: `wrangler vectorize create xiopath-intents`
- Replace ChromaDB calls with Vectorize API
- Create R2 bucket: `wrangler r2 bucket create xiopath-storage`
- Migrate bundle/profile storage to R2

### Phase CF.5 — Durable Objects WebSocket (Day 6-9)
- Create `XiopathHub` Durable Object class
- Implement Hibernation WebSocket API
- Port dashboard WS + worker-stream to DO
- Port sync worker to DO alarm triggers

### Phase CF.6 — Colab Integration (Day 10)
- Update `colab_worker.py` WebSocket URL
- Test end-to-end: Colab → CF Worker → D1 → Dashboard
- Verify heartbeat, profile backup, task execution

---

## Architecture Comparison: Before vs After

| Dimension | Before (Current) | After (Cloudflare) |
|-----------|------------------|-------------------|
| **Cost** | $0 (localhost only) | **$0** (global edge) |
| **Availability** | Only when Mac is on | **24/7 global CDN** |
| **Latency** | LAN only | **<50ms worldwide** |
| **Database** | SQLite file on disk | **D1 (managed, backed up, Time Travel)** |
| **Vector Search** | ChromaDB on disk | **Vectorize (10M vectors, managed)** |
| **WebSocket** | FastAPI process | **Durable Objects (hibernation, $0 idle)** |
| **Storage** | Local filesystem | **R2 (10GB, $0 egress)** |
| **Scaling** | Single machine | **Edge workers in 300+ cities** |
| **SSL/TLS** | Self-signed or none | **Automatic HTTPS** |
| **DDoS** | None | **Cloudflare DDoS protection** |
| **CI/CD** | GitHub Actions → Docker | **Git push → auto-deploy** |

---

## Risk Assessment

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|-----------|
| Python Workers exit beta with breaking changes | Low | High | Pin `pywrangler` version, test on updates |
| D1 free tier limits hit | Very Low | Medium | Monitoring + caching reduces reads |
| Colab blocks persistent WebSocket | Medium | High | Reconnect logic already built; use multiple short sessions |
| CF Workers CPU limit (10ms/request free) | Low | Medium | Keep handlers lean; offload heavy work to Colab |

---

## Final Verdict

> **The Cloudflare ecosystem is the only platform that provides a production-grade,
> globally distributed, zero-cost deployment for XIOPATH's full requirements:**
> API + Database + Vector Search + WebSocket + File Storage + CDN + DDoS protection.
>
> Combined with Google Colab for browser automation workers, this is the most
> powerful free architecture possible in 2026.

### Estimated Migration: ~10 working days
### Estimated Monthly Cost: **$0**

> [!IMPORTANT]
> **Awaiting your audit.** Review the migration map, constraints, and rewrite scope above.
> The biggest effort is the Durable Objects WebSocket rewrite (~3-4 days).
> Everything else is adapter swaps or config changes.
