# Phase R5-Cherry: Cherry-Pick Tasks

## 1. Core Engine Fixes (Phase 24)
- [x] `core/agent_loop.py` — Applied bug fixes
- [x] `core/database.py` — Applied NullPool, UNION ALL, GC fixes
- [x] `core/memory_manager.py` — Applied Bayesian state, logging, search fixes
- [x] `core/chat_loop.py` — Applied CLI arg forwarding fix
- [x] `core/llm_preprocessor.py` — Applied fuzzy matching, caching fixes
- [x] `core/dom_inspector.py` — Applied minor fix

## 2. Security Hardening (Phase 23)
- [x] `core/secret_manager.py` — Applied Fernet encryption upgrade
- [x] `core/pii_scrubber.py` — Applied expanded PII patterns
- [x] `core/api_manager.py` — Applied round-robin key selection
- [x] `core/gemini_engine.py` — Applied security hardening
- [x] `core/plugin_manager.py` — Applied allowlist
- [x] `core/data_exporter.py` — Applied export limits
- [x] `scripts/purge_git_secrets.sh` — Copied from checkout
- [x] `.pre-commit-config.yaml` — Copied from checkout
- [x] `.gitignore` — Updated

## 3. Infrastructure
- [x] `Dockerfile` — Applied security hardening
- [x] `docker-compose.yml` — Applied env hardening
- [x] `requirements.txt` — Updated with cryptography
- [x] `main.py` — Applied CLI fixes

## 4. API Router Fixes (Adapted)
- [x] `api/routers/dlq.py` — Applied logging fix
- [x] `api/routers/memory.py` — Kept R4 version (no critical fix needed)

## 5. Colab System (Phase 20.5-22)
- [x] Copied all 11 new `colab/` modules from main branch
- [x] `colab_worker.py` — Applied enhanced version
- [x] `colab/stealth_browser.py` — Applied enhanced version

## 6. Test Infrastructure
- [x] `tests/__init__.py` — Copied
- [x] `tests/conftest.py` — Copied
- [x] `tests/test_api_endpoints.py` — Applied enhanced version
- [x] `tests/test_bayesian_consensus.py` — Copied NEW
- [x] `tests/test_database.py` — Applied enhanced version
- [x] `tests/test_encryption.py` — Applied enhanced version
- [x] `tests/test_memory_lifecycle.py` — Copied NEW

## 7. Verification
- [x] All core modules import OK
- [x] API health check: `{"status":"healthy"}`
- [x] Login flow: admin/Admin@123 → JWT token returned
- [x] Dashboard renders: Command Center with sidebar, KPIs, System Health
- [x] Screenshot taken as proof
