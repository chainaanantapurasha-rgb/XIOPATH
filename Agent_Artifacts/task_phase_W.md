# Phase W — Workflow Architecture

## W.1 Cycle Detection & Depth Safety
- [x] Add `_visited` set and `_depth` counter to `_execute_workflow_graph()`
- [x] Propagate visited/depth through all recursive calls (including sub-workflows)
- [x] DLQ entry on cycle detection or depth exceeded
- [x] Increase `max_depth` from 10 → 100 in `get_workflow_graph()`
- [x] Separate logging for cycle vs depth exceeded in graph builder

## W.2 AI-First Semantic Workflow Entry
- [x] Create `core/intent_indexer.py` — ChromaDB intent indexer
- [x] Enhance `search_intents()` to use ChromaDB vector search first, SQL LIKE fallback
- [x] Wire intent indexing into `save_new_action()`
- [x] Verified: "sign in" → matches "login" (0.79 similarity)

## W.3 Two-Tiered AI Fallback
- [x] Create `_ai_heal_node()` method in `agent_loop.py`
- [x] Refactor failure path: LLM heal → plugin heal → DLQ chain
- [x] Integrate with circuit breaker from Phase S

## W.4 Workflow Orchestration
- [x] Create `core/workflow_orchestrator.py` — WorkflowExecution + WorkflowOrchestrator
- [x] Create `api/routers/workflows.py` — REST API for workflow management
- [x] Wire router into `main.py`

## W.5 Dynamic Parallel Execution
- [x] Add parallel branch detection in `_execute_workflow_graph()`
- [x] Implement `asyncio.gather()` for independent branches
- [x] Copy execution_context + visited set per branch

## W.6 Master Workflow Agent
- [x] Create `core/master_workflow_agent.py` — goal decomposition + DAG execution
- [x] LLM-based goal decomposition into sub-workflows
- [x] DAG builder with data dependency tracking
- [x] Parallel execution of independent sub-workflows

## Verification
- [x] All 77+ existing tests pass (4 pre-existing sync failures)
- [x] 18 new W-phase tests pass
- [x] Semantic search verified: "sign in" → "login" matching
- [x] Updated test_memory_lifecycle for W.2 semantic search behavior
