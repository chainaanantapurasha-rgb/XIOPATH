# Phase R5-Cherry: Re-Apply Valuable Fixes from Today's Audit

> [!IMPORTANT]
> The other agent's Phases 23-25 were built against the **OLD pre-R4 codebase**. However, many of the **backend core engine fixes, security hardening, and infrastructure improvements** target files that are *shared* between old and new states. This plan surgically cherry-picks only the valuable, non-conflicting changes.

## Strategy

The other agent's work lives in two places:
1. **`main` branch** — committed changes (mostly Phase 20.5–22 Colab infra work)
2. **`stash@{0}`** — uncommitted changes (Phases 23-25: security, core engine, API fixes)

We will extract specific improvements from the **stash** (which contains the audit-driven fixes) and apply them to files in our `~/Desktop/XIOPATH` folder.

---

## Proposed Changes

### 1. Core Engine Fixes (Phase 24) — ✅ APPLY ALL

These target files that are identical between old and R4 states. Safe to apply.

#### [MODIFY] `core/agent_loop.py`
- Fix silent exception logging (add `logger.exception`)
- Fix `PlaywrightController` constructor arg forwarding
- Add circuit breaker reset logic
- Fix workflow_vars memory leak

#### [MODIFY] `core/database.py`
- Add `NullPool` for SQLite to prevent threading issues
- Fix `UNION ALL` query for cross-tier lookups
- Add SQL-level garbage collection with proper transaction handling
- Fix JSON validation on `action_params`

#### [MODIFY] `core/memory_manager.py`
- Preserve all Bayesian state fields when resetting TTL on lookup
- Replace `print()` statements with `logger.info/warning/debug`
- Fix `next_nodes` handling (support both string and dict entries)
- Fix `search_intents()` to use SQLAlchemy `text()` instead of raw SQL
- Fix row access from `r["field"]` to `r.field` (SQLAlchemy Row objects)
- Add `promote_client_secondary()` / `demote_client_secondary()` convenience wrappers

#### [MODIFY] `core/chat_loop.py`
- Fix CLI argument forwarding to `InteractiveRouter`
- Add structured logging

#### [MODIFY] `core/llm_preprocessor.py`
- Fix fuzzy intent matching threshold
- Add intent caching for performance
- Fix anti-spam duplicate detection

#### [MODIFY] `core/dom_inspector.py`
- Minor fix (1 line change from diff)

---

### 2. Security Hardening (Phase 23) — ✅ APPLY ALL

#### [MODIFY] `core/secret_manager.py`
- **Major upgrade**: Add Fernet encryption at rest for secrets
- Auto-migrate plaintext files to encrypted format
- Add proper key file management with `0o600` permissions
- Add logging throughout

#### [MODIFY] `core/pii_scrubber.py`
- Expand PII pattern coverage (SSN, credit card, phone, etc.)
- Add structured logging
- Add configurable patterns

#### [MODIFY] `core/api_manager.py`
- Add round-robin key selection instead of always using first key
- Add cooling reason logging
- Add key expiration logging

#### [MODIFY] `core/gemini_engine.py`
- Security hardening of API calls
- Better error handling and retry logic

#### [MODIFY] `core/plugin_manager.py`
- Add plugin allowlist for security
- Add logging

#### [MODIFY] `core/data_exporter.py`
- Add export limits for safety
- Add logging

#### [NEW] `scripts/purge_git_secrets.sh`
- Git history secret purge utility

#### [NEW] `.pre-commit-config.yaml`
- Pre-commit hooks for secret detection

#### [MODIFY] `.gitignore`
- Add additional sensitive file patterns

---

### 3. Infrastructure (Phase 23) — ✅ APPLY

#### [MODIFY] `Dockerfile`
- Security hardening (non-root user, minimal layers)

#### [MODIFY] `docker-compose.yml`
- Environment variable hardening

#### [MODIFY] `requirements.txt`
- Add `cryptography` package for Fernet encryption

---

### 4. API Router Fixes (Phase 25) — ⚠️ ADAPT

> [!WARNING]
> Our R4 `auth.py` is a complete rewrite with bcrypt+RBAC+validators. The other agent's auth.py changes target the OLD auth.py. We must **manually adapt** only the security improvements that aren't already in our version.

#### [ADAPT] `api/routers/agent.py`
- Our R4 version has worker management (JWT handshake, heartbeat, smart routing) that the old version doesn't. The other agent's version *removes* these features. **We keep our R4 version but adopt the logging improvements.**

#### [SKIP] `api/routers/auth.py`
- Our R4 version is already superior (bcrypt, RBAC, field validators, env-based JWT secret). **Skip entirely.**

#### [ADAPT] `api/routers/dlq.py`
- Fix field extraction bug (reading `url`/`intent` at wrong level). **Apply the specific bug fix only.**

#### [ADAPT] `api/routers/memory.py`
- Minor fix (1 line). **Apply.**

#### [SKIP] `api/routers/vault.py`
- Our R4 version already has the improvements. **Skip.**

#### [SKIP] `api/schemas.py`
- Our R4 version already has the additional schema fields. **Skip.**

---

### 5. Frontend / Extension Changes — ❌ SKIP ALL

#### [SKIP] `frontend/src/App.jsx`, `Auth.jsx`
- Other agent modified the OLD monolithic App.jsx. We have a complete page-based router architecture. **Irrelevant.**

#### [SKIP] `frontend_extension/popup.js`, `background.js`, `content.js`
- Other agent modified the OLD popup-based extension. We have the Side Panel architecture. **Irrelevant.**

---

### 6. Colab System Enhancements (Phase 20.5–22) — ✅ APPLY

The `main` branch has significant Colab infrastructure that doesn't conflict with R4:

#### [NEW] `colab/__init__.py`, `colab/auth_bootstrap.py`, `colab/colab_automator.py`, `colab/drive_sync.py`, `colab/google_signin.py`, `colab/gpu_embedder.py`, `colab/notebook_template.py`, `colab/oauth_handler.py`, `colab/profile_manager.py`, `colab/swarm_deployer.py`, `colab/worker_loop.py`
- Entire Colab automation subsystem. **Safe to add — no conflicts with R4.**

#### [MODIFY] `colab_worker.py`, `colab/stealth_browser.py`
- Enhanced colab worker and stealth browser. **Apply.**

---

### 7. Test Infrastructure — ✅ APPLY

#### [NEW] `tests/__init__.py`, `tests/conftest.py`
- Proper test infrastructure with fixtures

#### [NEW] `tests/test_bayesian_consensus.py`, `tests/test_memory_lifecycle.py`, `tests/test_phase25_remediation.py`
- New test suites. **Apply — valuable test coverage.**

#### [MODIFY] `tests/test_api_endpoints.py`, `tests/test_database.py`, `tests/test_encryption.py`
- Enhanced existing tests. **Apply.**

---

## Verification Plan

### Automated Tests
1. Run the existing 37-test backend suite to confirm no regressions
2. Run the new Phase 25 test suite (32 tests)
3. Start the API server and frontend, verify login + dashboard still work
4. Take a Chrome DevTools screenshot to visually confirm no UI regressions

### Manual Verification
- User verifies the dashboard still looks and functions as before
