# Phase S+1 — Ontology-First Phantom Integration Tasks

## Foundation Layer
- [x] 1. `core/ontology_models.py` — Add AGENT_SUBTYPES dict, new edge types, new lifecycle states
- [x] 2. `core/ontology_ops.py` — Seed Phantom Mesh as 5th ecosystem agent

## Bridge Layer
- [x] 3. `phantom/ontology_bridge.py` — NEW: Bridge mapping phantom ops → ontology CRUD
- [x] 4. `phantom/tools_seed.py` — NEW: Register phantom tools in tool_registry

## Wiring Layer
- [x] 5. `phantom/orchestrator.py` — Wire every pipeline phase through the bridge
- [x] 6. `phantom/health_monitor.py` — Route health checks → ontology Agent + Event
- [x] 7. `phantom/harvester.py` — Register each harvested resource as child agent
- [x] 8. `phantom/models.py` — Deprecate PhantomState/TrustTier; map to ontology constants

## Infrastructure Layer
- [x] 9. `deploy/control-plane/src/main.py` — Add 6 phantom fleet management routes
- [x] 10. `deploy/control-plane/migrations/0002_phantom_vault.sql` — Add ontology_agent_id FKs
