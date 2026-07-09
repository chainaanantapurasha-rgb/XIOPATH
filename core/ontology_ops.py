"""
XIOPATH — Ontology Database Operations
=========================================
CRUD operations for the ontology tables (agents, operations, edges, etc.).
Builds on top of the existing DatabaseManager's SessionLocal.
"""

import logging
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional

from sqlalchemy import text

from core.ontology_models import (
    Agent, AgentOperation, AgentEdge, Tool, CapabilityGrant, Event,
    uuid7, utcnow, _to_json, _from_json,
)

logger = logging.getLogger(__name__)


class OntologyManager:
    """
    Manages CRUD operations for the ontology schema tables.
    Wraps around an existing DatabaseManager instance.
    """

    def __init__(self, db_manager):
        """
        Args:
            db_manager: A core.database.DatabaseManager instance with SessionLocal.
        """
        self.db = db_manager

    # ─── AGENTS ──────────────────────────────────────────────────────────────

    def create_agent(self, agent: Agent) -> str:
        """Insert a new agent. Returns the agent ID."""
        row = agent.to_db_row()
        cols = ", ".join(row.keys())
        placeholders = ", ".join(f":{k}" for k in row.keys())
        with self.db.SessionLocal() as session:
            session.execute(
                text(f"INSERT INTO agents ({cols}) VALUES ({placeholders})"),
                row
            )
            session.commit()
        logger.info(f"Agent created: {agent.alias or agent.id} ({agent.agent_type}.{agent.agent_subtype})")
        return agent.id

    def get_agent(self, agent_id: str) -> Optional[Dict[str, Any]]:
        """Fetch a single agent by ID."""
        with self.db.SessionLocal() as session:
            row = session.execute(
                text("SELECT * FROM agents WHERE id = :id"), {"id": agent_id}
            ).fetchone()
            if not row:
                return None
            return dict(row._mapping)

    def update_agent(self, agent_id: str, **updates) -> bool:
        """Update specific fields on an agent."""
        updates["updated_at"] = utcnow()
        # Serialize JSON fields
        for key in ("config", "runtime_args", "metadata"):
            if key in updates and not isinstance(updates[key], str):
                updates[key] = _to_json(updates[key])
        set_clause = ", ".join(f"{k} = :{k}" for k in updates)
        updates["_id"] = agent_id
        with self.db.SessionLocal() as session:
            result = session.execute(
                text(f"UPDATE agents SET {set_clause} WHERE id = :_id"),
                updates
            )
            session.commit()
            return result.rowcount > 0

    def list_agents(self, agent_type: Optional[str] = None, state: Optional[str] = None) -> List[Dict]:
        """List agents, optionally filtered by type and/or state."""
        query = "SELECT * FROM agents WHERE 1=1"
        params = {}
        if agent_type:
            query += " AND agent_type = :agent_type"
            params["agent_type"] = agent_type
        if state:
            query += " AND state = :state"
            params["state"] = state
        query += " ORDER BY created_at DESC"
        with self.db.SessionLocal() as session:
            rows = session.execute(text(query), params).fetchall()
            return [dict(r._mapping) for r in rows]

    # ─── OPERATIONS ──────────────────────────────────────────────────────────

    def record_operation(self, op: AgentOperation) -> str:
        """Insert an operation record. Returns the operation ID."""
        row = op.to_db_row()
        cols = ", ".join(row.keys())
        placeholders = ", ".join(f":{k}" for k in row.keys())
        with self.db.SessionLocal() as session:
            session.execute(
                text(f"INSERT INTO agent_operations ({cols}) VALUES ({placeholders})"),
                row
            )
            # Update the agent's state if to_state is specified
            if op.to_state:
                session.execute(
                    text("UPDATE agents SET state = :state, updated_at = :now WHERE id = :id"),
                    {"state": op.to_state, "now": utcnow(), "id": op.agent_id}
                )
            session.commit()
        logger.info(f"Operation recorded: {op.operation} on {op.agent_id} ({op.outcome or 'pending'})")
        return op.id

    def get_operations(self, agent_id: str, limit: int = 50) -> List[Dict]:
        """Get operation history for an agent, newest first."""
        with self.db.SessionLocal() as session:
            rows = session.execute(
                text("SELECT * FROM agent_operations WHERE agent_id = :id ORDER BY started_at DESC LIMIT :limit"),
                {"id": agent_id, "limit": limit}
            ).fetchall()
            return [dict(r._mapping) for r in rows]

    # ─── EDGES ───────────────────────────────────────────────────────────────

    def create_edge(self, edge: AgentEdge) -> str:
        """Insert a new directed edge. Returns the edge ID."""
        row = edge.to_db_row()
        cols = ", ".join(row.keys())
        placeholders = ", ".join(f":{k}" for k in row.keys())
        with self.db.SessionLocal() as session:
            session.execute(
                text(f"INSERT INTO agent_edges ({cols}) VALUES ({placeholders})"),
                row
            )
            session.commit()
        logger.info(f"Edge created: {edge.source_id} --[{edge.edge_type}]--> {edge.target_id}")
        return edge.id

    def get_edges(self, agent_id: str, direction: str = "outgoing") -> List[Dict]:
        """Get edges for an agent. direction: 'outgoing', 'incoming', or 'both'."""
        queries = []
        params = {"id": agent_id}
        if direction in ("outgoing", "both"):
            queries.append("SELECT * FROM agent_edges WHERE source_id = :id AND state = 'active'")
        if direction in ("incoming", "both"):
            queries.append("SELECT * FROM agent_edges WHERE target_id = :id AND state = 'active'")
        full_query = " UNION ALL ".join(queries) + " ORDER BY created_at DESC"
        with self.db.SessionLocal() as session:
            rows = session.execute(text(full_query), params).fetchall()
            return [dict(r._mapping) for r in rows]

    # ─── TOOLS ───────────────────────────────────────────────────────────────

    def register_tool(self, tool: Tool) -> str:
        """Register a new tool. Returns the tool ID."""
        row = tool.to_db_row()
        cols = ", ".join(row.keys())
        placeholders = ", ".join(f":{k}" for k in row.keys())
        with self.db.SessionLocal() as session:
            session.execute(
                text(f"INSERT INTO tool_registry ({cols}) VALUES ({placeholders})"),
                row
            )
            session.commit()
        logger.info(f"Tool registered: {tool.name} ({tool.tool_type})")
        return tool.id

    def list_tools(self, state: str = "active") -> List[Dict]:
        """List tools, optionally filtered by state."""
        with self.db.SessionLocal() as session:
            rows = session.execute(
                text("SELECT * FROM tool_registry WHERE state = :state ORDER BY name"),
                {"state": state}
            ).fetchall()
            return [dict(r._mapping) for r in rows]

    # ─── CAPABILITY GRANTS ───────────────────────────────────────────────────

    def grant_capability(self, grant: CapabilityGrant) -> str:
        """Grant a tool capability to an agent. Returns the grant ID."""
        row = grant.to_db_row()
        cols = ", ".join(row.keys())
        placeholders = ", ".join(f":{k}" for k in row.keys())
        with self.db.SessionLocal() as session:
            session.execute(
                text(f"INSERT INTO capability_grants ({cols}) VALUES ({placeholders})"),
                row
            )
            session.commit()
        logger.info(f"Capability granted: {grant.agent_id} → {grant.tool_id}")
        return grant.id

    def get_agent_capabilities(self, agent_id: str) -> List[Dict]:
        """Get all active tool grants for an agent."""
        with self.db.SessionLocal() as session:
            rows = session.execute(
                text("""
                    SELECT cg.*, tr.name as tool_name, tr.tool_type
                    FROM capability_grants cg
                    JOIN tool_registry tr ON cg.tool_id = tr.id
                    WHERE cg.agent_id = :id AND cg.state = 'active'
                    ORDER BY cg.created_at DESC
                """),
                {"id": agent_id}
            ).fetchall()
            return [dict(r._mapping) for r in rows]

    # ─── EVENTS ──────────────────────────────────────────────────────────────

    def log_event(self, event: Event) -> str:
        """Log a telemetry/audit event. Returns the event ID."""
        row = event.to_db_row()
        cols = ", ".join(row.keys())
        placeholders = ", ".join(f":{k}" for k in row.keys())
        with self.db.SessionLocal() as session:
            session.execute(
                text(f"INSERT INTO event_log ({cols}) VALUES ({placeholders})"),
                row
            )
            session.commit()
        return event.id

    def get_events(self, agent_id: Optional[str] = None, event_type: Optional[str] = None,
                   correlation_id: Optional[str] = None, limit: int = 100) -> List[Dict]:
        """Query events with optional filters."""
        query = "SELECT * FROM event_log WHERE 1=1"
        params = {"limit": limit}
        if agent_id:
            query += " AND agent_id = :agent_id"
            params["agent_id"] = agent_id
        if event_type:
            query += " AND event_type = :event_type"
            params["event_type"] = event_type
        if correlation_id:
            query += " AND correlation_id = :correlation_id"
            params["correlation_id"] = correlation_id
        query += " ORDER BY created_at DESC LIMIT :limit"
        with self.db.SessionLocal() as session:
            rows = session.execute(text(query), params).fetchall()
            return [dict(r._mapping) for r in rows]

    # ─── SEED ────────────────────────────────────────────────────────────────

    def seed_initial_agents(self) -> Dict[str, str]:
        """
        Seed the 4 foundational agents + their relationships.
        Idempotent: skips if agents already exist.
        Returns a dict of {alias: id} for the created agents.
        """
        # Check if already seeded
        existing = self.list_agents()
        if existing:
            logger.info(f"Seed skipped: {len(existing)} agents already exist")
            return {a["alias"]: a["id"] for a in existing if a.get("alias")}

        now = utcnow()
        agents = {}

        # 1. Super Admin (human)
        sa = Agent(
            agent_type="human", agent_subtype="super_admin",
            role="owner", alias="Super Admin",
            state="active", lifecycle_phase="operational",
            created_at=now,
        )
        self.create_agent(sa)
        agents["super_admin"] = sa.id

        # 2. XIOPATH Ecosystem (the project itself is an agent)
        eco = Agent(
            agent_type="ecosystem", agent_subtype="xiopath",
            role="root_ecosystem", alias="XIOPATH Ecosystem",
            parent_id=None,
            state="active", lifecycle_phase="operational",
            created_by=sa.id, created_at=now,
        )
        self.create_agent(eco)
        agents["ecosystem"] = eco.id

        # 3. API Server (compute agent)
        api = Agent(
            agent_type="compute", agent_subtype="api_server",
            role="api_gateway", alias="API Server",
            parent_id=eco.id,
            state="active", lifecycle_phase="operational",
            created_by=sa.id, created_at=now,
        )
        self.create_agent(api)
        agents["api_server"] = api.id

        # 4. LLM Worker Template (AI agent — template for actual workers)
        llm = Agent(
            agent_type="ai", agent_subtype="llm_worker",
            role="inference_worker", alias="LLM Worker Template",
            parent_id=eco.id,
            state="designed", lifecycle_phase="pre_birth",
            created_by=sa.id, created_at=now,
            config={"model": "gemini-2.0-flash", "connection": "websocket"},
        )
        self.create_agent(llm)
        agents["llm_worker"] = llm.id

        # --- EDGES ---
        # Super Admin manages Ecosystem
        self.create_edge(AgentEdge(
            source_id=sa.id, target_id=eco.id,
            edge_type="manages", created_at=now,
        ))
        # Ecosystem contains API Server
        self.create_edge(AgentEdge(
            source_id=eco.id, target_id=api.id,
            edge_type="manages", created_at=now,
        ))
        # Ecosystem contains LLM Worker
        self.create_edge(AgentEdge(
            source_id=eco.id, target_id=llm.id,
            edge_type="manages", created_at=now,
        ))
        # Super Admin collaborates with AI (current session)
        self.create_edge(AgentEdge(
            source_id=sa.id, target_id=llm.id,
            edge_type="collaborates_with", bidirectional=True,
            created_at=now,
        ))

        # --- LOG SEED EVENT ---
        self.log_event(Event(
            agent_id=sa.id,
            event_type="state_change",
            severity="info",
            summary="Ontology seed: 4 foundational agents + 4 edges created",
            payload={"agents": agents},
            created_at=now,
        ))

        # --- RECORD OPERATION ---
        self.record_operation(AgentOperation(
            agent_id=eco.id,
            operation="initiation",
            from_state="proposed", to_state="active",
            trigger="system",
            initiated_by=sa.id,
            collaborators=[{"agent_id": sa.id, "role": "owner"}],
            scope="ecosystem", depth_level=0,
            rationale="Initial ecosystem seed during Phase O.3 deployment",
            outcome="success",
            started_at=now, completed_at=now, duration_ms=0,
        ))

        logger.info(f"Seed complete: {len(agents)} agents, 4 edges, 1 event, 1 operation")
        return agents
