"""
Tests for API v2 — Ontology Endpoints
=============================================
Tests the full CRUD lifecycle for agents, operations, edges, tools,
capabilities, versions, connections, profiles, and environments.
"""
import pytest
import os
import sys
from pathlib import Path

# Ensure the project root is in sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

# NOTE: No env var overrides here — we use the actual SECRET_KEY from auth.py
# to avoid import-order issues when running with the full test suite.


class TestAgentsV2:
    """Test the /api/v2/agents endpoints."""

    @pytest.fixture(autouse=True)
    def setup(self, tmp_path):
        """Create a test app with Alembic-managed ontology tables."""
        from core.database import DatabaseManager
        from core.ontology_ops import OntologyManager

        # Create temp DB and manually create ontology tables
        db_path = tmp_path / "test_ontology.db"
        self.db = DatabaseManager(db_path)

        # Create ontology tables directly (since we can't run Alembic in tests)
        from sqlalchemy import text
        with self.db.SessionLocal() as session:
            # agents
            session.execute(text("""CREATE TABLE IF NOT EXISTS agents (
                id TEXT PRIMARY KEY, agent_type TEXT NOT NULL, agent_subtype TEXT,
                role TEXT, alias TEXT, parent_id TEXT,
                state TEXT DEFAULT 'proposed', lifecycle_phase TEXT DEFAULT 'pre_birth',
                config TEXT, runtime_args TEXT,
                last_heartbeat TIMESTAMP, health_status TEXT DEFAULT 'unknown',
                created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP,
                created_by TEXT, metadata TEXT
            )"""))
            # agent_operations
            session.execute(text("""CREATE TABLE IF NOT EXISTS agent_operations (
                id TEXT PRIMARY KEY, agent_id TEXT NOT NULL, operation TEXT NOT NULL,
                from_state TEXT, to_state TEXT, trigger TEXT,
                initiated_by TEXT NOT NULL, collaborators TEXT,
                scope TEXT, depth_level INTEGER DEFAULT 0, parent_operation_id TEXT,
                artifacts TEXT, rationale TEXT, outcome TEXT,
                metadata TEXT, started_at TIMESTAMP NOT NULL,
                completed_at TIMESTAMP, duration_ms INTEGER
            )"""))
            # agent_edges
            session.execute(text("""CREATE TABLE IF NOT EXISTS agent_edges (
                id TEXT PRIMARY KEY, source_id TEXT NOT NULL, target_id TEXT NOT NULL,
                edge_type TEXT NOT NULL, config TEXT, weight REAL DEFAULT 1.0,
                bidirectional BOOLEAN DEFAULT 0, state TEXT DEFAULT 'active',
                created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP, metadata TEXT
            )"""))
            # tool_registry
            session.execute(text("""CREATE TABLE IF NOT EXISTS tool_registry (
                id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, tool_type TEXT NOT NULL,
                version TEXT, description TEXT, input_schema TEXT, output_schema TEXT,
                config TEXT, execution_mode TEXT DEFAULT 'sync',
                timeout_ms INTEGER DEFAULT 30000, retry_policy TEXT,
                state TEXT DEFAULT 'active', created_at TIMESTAMP NOT NULL,
                updated_at TIMESTAMP, metadata TEXT
            )"""))
            # capability_grants
            session.execute(text("""CREATE TABLE IF NOT EXISTS capability_grants (
                id TEXT PRIMARY KEY, agent_id TEXT NOT NULL, tool_id TEXT NOT NULL,
                granted_by TEXT NOT NULL, scope TEXT DEFAULT 'full',
                constraints TEXT, expires_at TIMESTAMP, state TEXT DEFAULT 'active',
                created_at TIMESTAMP NOT NULL, revoked_at TIMESTAMP,
                revoked_by TEXT, metadata TEXT
            )"""))
            # event_log
            session.execute(text("""CREATE TABLE IF NOT EXISTS event_log (
                id TEXT PRIMARY KEY, agent_id TEXT NOT NULL, event_type TEXT NOT NULL,
                severity TEXT DEFAULT 'info', summary TEXT, payload TEXT,
                correlation_id TEXT, operation_id TEXT,
                source_ip TEXT, user_agent TEXT,
                created_at TIMESTAMP NOT NULL, metadata TEXT
            )"""))
            # runtime_connections
            session.execute(text("""CREATE TABLE IF NOT EXISTS runtime_connections (
                id TEXT PRIMARY KEY, source_agent_id TEXT NOT NULL,
                target_agent_id TEXT NOT NULL, protocol TEXT NOT NULL,
                transport TEXT NOT NULL, source_endpoint TEXT, target_endpoint TEXT,
                current_exit_node_ip TEXT, default_exit_node_ip TEXT,
                exit_node_agent_id TEXT, proxy_config TEXT, routing_rule TEXT,
                pinned_services TEXT, auth_state_path TEXT,
                auth_state_storage TEXT, auth_persistence TEXT,
                state TEXT DEFAULT 'pending', last_ping_ms INTEGER,
                last_verified_at TIMESTAMP, exit_node_switched_at TIMESTAMP,
                created_at TIMESTAMP NOT NULL, metadata TEXT
            )"""))
            # agent_profiles
            session.execute(text("""CREATE TABLE IF NOT EXISTS agent_profiles (
                id TEXT PRIMARY KEY, agent_id TEXT NOT NULL,
                profile_type TEXT NOT NULL, account_identity TEXT,
                storage_backend TEXT NOT NULL, storage_path TEXT NOT NULL,
                storage_folder_id TEXT, encryption_method TEXT DEFAULT 'fernet',
                encryption_key_ref TEXT, persistence_mode TEXT NOT NULL,
                save_interval_seconds INTEGER, last_saved_at TIMESTAMP,
                save_count INTEGER DEFAULT 0, state TEXT DEFAULT 'fresh',
                checksum TEXT, size_bytes INTEGER,
                created_at TIMESTAMP NOT NULL, expires_at TIMESTAMP, metadata TEXT
            )"""))
            # agent_environments
            session.execute(text("""CREATE TABLE IF NOT EXISTS agent_environments (
                id TEXT PRIMARY KEY, agent_id TEXT NOT NULL,
                environment_type TEXT NOT NULL, manifest TEXT NOT NULL,
                storage_backend TEXT NOT NULL, storage_path TEXT NOT NULL,
                bundle_checksum TEXT, bundle_size_bytes INTEGER,
                is_portable BOOLEAN DEFAULT 0, visibility TEXT DEFAULT 'private',
                compatible_runtimes TEXT, created_at TIMESTAMP NOT NULL,
                last_serialized_at TIMESTAMP, version TEXT DEFAULT '1.0.0',
                state TEXT DEFAULT 'active'
            )"""))
            # agent_versions
            session.execute(text("""CREATE TABLE IF NOT EXISTS agent_versions (
                id TEXT PRIMARY KEY, agent_id TEXT NOT NULL,
                version_tag TEXT NOT NULL, version_hash TEXT NOT NULL,
                parent_version_id TEXT, branch TEXT DEFAULT 'main',
                config_snapshot TEXT NOT NULL, runtime_args_snapshot TEXT,
                tool_grants_snapshot TEXT, environment_id TEXT,
                change_type TEXT NOT NULL, change_summary TEXT,
                diff_from_parent TEXT, authored_by TEXT NOT NULL,
                reviewed_by TEXT, operation_id TEXT,
                requires_human_approval BOOLEAN DEFAULT 0,
                approval_status TEXT, approved_by TEXT, approved_at TIMESTAMP,
                git_repo_url TEXT, git_commit_hash TEXT, git_branch TEXT,
                ci_pipeline_status TEXT, ci_pipeline_url TEXT,
                state TEXT DEFAULT 'active', is_current BOOLEAN DEFAULT 0,
                created_at TIMESTAMP NOT NULL
            )"""))
            session.commit()

        # Seed agents
        self.ontology = OntologyManager(self.db)
        self.seed_result = self.ontology.seed_initial_agents()

        # Create FastAPI test client
        from api.main import app
        app.state.db = self.db
        app.state.ontology = self.ontology

        from starlette.testclient import TestClient
        self.client = TestClient(app)

        # Use the ACTUAL SECRET_KEY from auth.py (already imported at module level)
        # This avoids mismatch when running with the full test suite where import
        # order means the env var may not have been set before auth.py loaded.
        from api.routers.auth import SECRET_KEY
        import jwt
        self.admin_token = jwt.encode(
            {"sub": "test_admin", "role": "admin"},
            SECRET_KEY,
            algorithm="HS256",
        )
        self.auth_headers = {"Authorization": f"Bearer {self.admin_token}"}

        # Get a client JWT for read-only requests
        self.client_token = jwt.encode(
            {"sub": "test_client", "role": "client"},
            SECRET_KEY,
            algorithm="HS256",
        )
        self.client_headers = {"Authorization": f"Bearer {self.client_token}"}

    # ─── AGENT CRUD ───────────────────────────────────────────────────────

    def test_list_agents(self):
        res = self.client.get("/api/v2/agents", headers=self.client_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["total"] >= 4  # 4 seeded agents
        assert any(a["alias"] == "Super Admin" for a in data["agents"])

    def test_get_agent(self):
        sa_id = self.seed_result["super_admin"]
        res = self.client.get(f"/api/v2/agents/{sa_id}", headers=self.client_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["agent"]["agent_type"] == "human"
        assert isinstance(data["edges"], list)
        assert isinstance(data["recent_operations"], list)

    def test_create_agent(self):
        res = self.client.post("/api/v2/agents", headers=self.auth_headers, json={
            "agent_type": "compute",
            "agent_subtype": "colab_runtime",
            "alias": "Test Colab Worker",
            "role": "worker",
        })
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "success"
        assert data["alias"] == "Test Colab Worker"
        # Verify it exists
        res2 = self.client.get(f"/api/v2/agents/{data['id']}", headers=self.client_headers)
        assert res2.status_code == 200
        assert res2.json()["agent"]["alias"] == "Test Colab Worker"

    def test_create_agent_invalid_type(self):
        res = self.client.post("/api/v2/agents", headers=self.auth_headers, json={
            "agent_type": "invalid_type",
        })
        assert res.status_code == 400

    def test_update_agent(self):
        sa_id = self.seed_result["super_admin"]
        res = self.client.patch(f"/api/v2/agents/{sa_id}", headers=self.auth_headers, json={
            "runtime_args": {"current_task": "ontology migration"},
        })
        assert res.status_code == 200
        assert "runtime_args" in res.json()["updated_fields"]

    def test_update_agent_requires_admin(self):
        sa_id = self.seed_result["super_admin"]
        res = self.client.patch(f"/api/v2/agents/{sa_id}", headers=self.client_headers, json={
            "alias": "Hacked",
        })
        assert res.status_code == 403

    def test_get_nonexistent_agent(self):
        res = self.client.get("/api/v2/agents/does-not-exist", headers=self.client_headers)
        assert res.status_code == 404

    # ─── OPERATIONS ───────────────────────────────────────────────────────

    def test_record_operation(self):
        eco_id = self.seed_result["ecosystem"]
        res = self.client.post(f"/api/v2/agents/{eco_id}/operations", headers=self.auth_headers, json={
            "operation": "updation",
            "to_state": "updating",
            "trigger": "user_command",
            "rationale": "Testing operation recording",
            "outcome": "success",
        })
        assert res.status_code == 200
        assert res.json()["status"] == "success"

    def test_get_operations(self):
        eco_id = self.seed_result["ecosystem"]
        res = self.client.get(f"/api/v2/agents/{eco_id}/operations", headers=self.client_headers)
        assert res.status_code == 200
        assert res.json()["total"] >= 1  # At least the seed operation

    # ─── EDGES ────────────────────────────────────────────────────────────

    def test_create_edge(self):
        res = self.client.post("/api/v2/agents/edges", headers=self.auth_headers, json={
            "source_id": self.seed_result["api_server"],
            "target_id": self.seed_result["llm_worker"],
            "edge_type": "delegates_to",
        })
        assert res.status_code == 200
        assert res.json()["status"] == "success"

    def test_get_edges(self):
        sa_id = self.seed_result["super_admin"]
        res = self.client.get(f"/api/v2/agents/{sa_id}/edges", headers=self.client_headers)
        assert res.status_code == 200
        assert res.json()["total"] >= 2  # manages + collaborates_with

    # ─── TOOLS & CAPABILITIES ────────────────────────────────────────────

    def test_register_tool(self):
        res = self.client.post("/api/v2/agents/tools", headers=self.auth_headers, json={
            "name": "playwright_click",
            "tool_type": "browser",
            "description": "Click on a web element",
            "version": "1.0.0",
        })
        assert res.status_code == 200
        self.tool_id = res.json()["tool_id"]

    def test_list_tools(self):
        # Register one first
        self.client.post("/api/v2/agents/tools", headers=self.auth_headers, json={
            "name": "test_tool", "tool_type": "system",
        })
        res = self.client.get("/api/v2/agents/tools", headers=self.client_headers)
        assert res.status_code == 200
        assert res.json()["total"] >= 1

    def test_grant_capability(self):
        # Register tool
        tool_res = self.client.post("/api/v2/agents/tools", headers=self.auth_headers, json={
            "name": "cap_test_tool", "tool_type": "browser",
        })
        tool_id = tool_res.json()["tool_id"]
        # Grant it
        res = self.client.post("/api/v2/agents/capabilities", headers=self.auth_headers, json={
            "agent_id": self.seed_result["api_server"],
            "tool_id": tool_id,
        })
        assert res.status_code == 200

    def test_get_capabilities(self):
        # Setup
        tool_res = self.client.post("/api/v2/agents/tools", headers=self.auth_headers, json={
            "name": "get_cap_tool", "tool_type": "llm",
        })
        self.client.post("/api/v2/agents/capabilities", headers=self.auth_headers, json={
            "agent_id": self.seed_result["llm_worker"],
            "tool_id": tool_res.json()["tool_id"],
        })
        res = self.client.get(
            f"/api/v2/agents/{self.seed_result['llm_worker']}/capabilities",
            headers=self.client_headers
        )
        assert res.status_code == 200
        assert res.json()["total"] >= 1

    # ─── CONNECTIONS ──────────────────────────────────────────────────────

    def test_create_connection(self):
        res = self.client.post("/api/v2/agents/connections", headers=self.auth_headers, json={
            "source_agent_id": self.seed_result["api_server"],
            "target_agent_id": self.seed_result["llm_worker"],
            "protocol": "tailnet_ws",
            "transport": "tailscale",
            "routing_rule": "direct",
        })
        assert res.status_code == 200

    def test_list_connections(self):
        res = self.client.get("/api/v2/agents/connections", headers=self.client_headers)
        assert res.status_code == 200

    # ─── PROFILES ─────────────────────────────────────────────────────────

    def test_create_profile(self):
        res = self.client.post("/api/v2/agents/profiles", headers=self.auth_headers, json={
            "agent_id": self.seed_result["api_server"],
            "profile_type": "browser_chrome",
            "storage_backend": "google_drive",
            "storage_path": "/drive/MyDrive/profiles/chrome_1.xio",
            "persistence_mode": "periodic",
            "save_interval_seconds": 600,
        })
        assert res.status_code == 200

    def test_get_profiles(self):
        self.client.post("/api/v2/agents/profiles", headers=self.auth_headers, json={
            "agent_id": self.seed_result["llm_worker"],
            "profile_type": "tailscale",
            "storage_backend": "google_drive",
            "storage_path": "/drive/MyDrive/tailscale.state",
            "persistence_mode": "once_per_account",
        })
        res = self.client.get(
            f"/api/v2/agents/{self.seed_result['llm_worker']}/profiles",
            headers=self.client_headers
        )
        assert res.status_code == 200
        assert res.json()["total"] >= 1

    # ─── ENVIRONMENTS ────────────────────────────────────────────────────

    def test_create_environment(self):
        res = self.client.post("/api/v2/agents/environments", headers=self.auth_headers, json={
            "agent_id": self.seed_result["ecosystem"],
            "environment_type": "workflow_bundle",
            "manifest": {"tools": ["dom_inspector"], "services": []},
            "storage_backend": "google_drive",
            "storage_path": "/drive/MyDrive/envs/bundle_1.xio-env",
            "visibility": "marketplace",
        })
        assert res.status_code == 200

    # ─── EVENTS ──────────────────────────────────────────────────────────

    def test_get_events(self):
        sa_id = self.seed_result["super_admin"]
        res = self.client.get(f"/api/v2/agents/{sa_id}/events", headers=self.client_headers)
        assert res.status_code == 200
        assert res.json()["total"] >= 1  # At least the seed event

    # ─── RBAC ────────────────────────────────────────────────────────────

    def test_create_agent_requires_admin(self):
        res = self.client.post("/api/v2/agents", headers=self.client_headers, json={
            "agent_type": "compute",
        })
        assert res.status_code == 403

    def test_list_agents_allows_client(self):
        res = self.client.get("/api/v2/agents", headers=self.client_headers)
        assert res.status_code == 200

    def test_no_auth_rejected(self):
        res = self.client.get("/api/v2/agents")
        assert res.status_code in (401, 403)
