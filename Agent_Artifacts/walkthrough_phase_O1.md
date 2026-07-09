# Phase O.1 Walkthrough — Pre-Ontology Critical Fixes

## Summary
Applied 10 surgical security and infrastructure fixes across 6 source files in preparation for the full ontology schema migration.

## Changes Made

### [api/main.py](file:///Users/karmareturns/Desktop/XIOPATH/api/main.py)
| Fix | What Changed |
|-----|-------------|
| **C1** | Registered `RateLimitMiddleware` — was defined but never wired into the app |
| **C6** | Wired `admin.router` — admin config endpoints now reachable at `/api/v1/admin/*` |

### [api/routers/auth.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/auth.py)
| Fix | What Changed |
|-----|-------------|
| **C6** | Added `require_admin()` dependency — validates JWT `role == 'admin'`, returns 403 otherwise |
| **C9** | Added production secret guard — `RuntimeError` if `XIOPATH_JWT_SECRET` is default and `XIOPATH_ENV=production` |

### [api/routers/agent.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/agent.py)
| Fix | What Changed |
|-----|-------------|
| **C9** | Added production secret guard for `WORKER_SECRET` |
| **C10** | `GET /agent/workers` now requires JWT auth |
| **C10** | `GET /agent/status/{session_id}` now requires JWT auth |

### [api/routers/vault.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/vault.py)
| Fix | What Changed |
|-----|-------------|
| **C4** | `POST /vault/add`, `PUT /vault/{key}`, `DELETE /vault/{key}` now require admin role (was any authenticated user) |

### [core/agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py)
| Fix | What Changed |
|-----|-------------|
| **C2** | `navigate` action now validates URLs: blocks `file:`, `data:`, `javascript:`, `vbscript:`, `blob:` schemes and private/loopback IPs |
| **C5** | `_write_to_dlq()` now scrubs sensitive keys (`password`, `secret`, `token`, `key`, `api_key`, `auth`, `credential`) from `workflow_vars` before writing to disk |

### [core/database.py](file:///Users/karmareturns/Desktop/XIOPATH/core/database.py)
| Fix | What Changed |
|-----|-------------|
| **C3** | `update_node_fields()` validates column names against a hardcoded allowlist before building dynamic SQL |
| **C8** | `_init_db()` now creates `scheduled_jobs` table (was referenced by `schedule.py` but never created) |

### [core/plugin_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/plugin_manager.py)
| Fix | What Changed |
|-----|-------------|
| **C7** | Plugin allowlist changed from "empty = allow all" to **deny-by-default** — plugins must be explicitly added to `ALLOWED_PLUGINS` set |

## Verification

```
Tests: 31 passed, 4 failed (pre-existing sync endpoint 404s, unrelated)
Imports: All 6 modified files import cleanly
Production guard: Verified — default secrets trigger RuntimeError when XIOPATH_ENV=production
Plugin deny-by-default: Verified — empty allowlist blocks all plugins
```

## Next Step
Phase O.2 — Alembic migration framework setup.
