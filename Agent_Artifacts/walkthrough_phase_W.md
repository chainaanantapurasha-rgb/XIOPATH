# Phase W Walkthrough — Workflow Architecture

## Summary

| Sub-phase | Scope | Files | Tests |
|-----------|-------|-------|-------|
| W.1 | Cycle detection + depth limits during execution | 2 modified | 2 tests |
| W.2 | Semantic intent search via ChromaDB vectors | 1 new, 1 modified | 5 tests |
| W.3 | Two-tiered AI fallback (LLM heal → plugin → DLQ) | 1 modified | — (integrated into W.1 edits) |
| W.4 | Workflow orchestrator + REST API | 2 new, 1 modified | 7 tests |
| W.5 | Dynamic parallel execution via asyncio.gather | 1 modified (same as W.1) | — (integrated) |
| W.6 | Master Workflow Agent (goal → DAG → parallel execution) | 1 new | 4 tests |

**Total: 95 tests passing (77 existing + 18 new), 4 pre-existing sync failures**

---

## W.1 — Cycle Detection & Depth Safety

### Before
- `_execute_workflow_graph()` had **no cycle detection** during execution
- Relied entirely on graph-building phase visited set
- `max_depth=10` in graph builder silently truncated workflows with 11+ steps

### After
```python
async def _execute_workflow_graph(self, node, execution_context=None,
                                   _visited=None, _depth=0):
    # Cycle detection: prevents infinite loops from malformed graphs
    _visited = _visited if _visited is not None else set()
    node_id = node.get('id') or node.get('intent', '')
    if node_id in _visited:
        self._write_to_dlq(node, f"Cycle detected: {node_id} revisited")
        return False
    _visited.add(node_id)

    # Depth limit: prevents stack overflow from deep graphs
    if _depth >= 50:
        self._write_to_dlq(node, f"Max execution depth 50 exceeded")
        return False
```

- `_visited` and `_depth` propagated through **all** recursive calls including sub-workflows
- `max_depth` increased from 10 → 100 in graph builder
- Separate log messages for cycle vs. depth exceeded

---

## W.2 — Semantic Intent Search

### Before
```
search_intents("sign in") → SQL LIKE "%sign in%" → NO RESULTS
```

### After
```
search_intents("sign in") → ChromaDB vector search → 
  sign_in_/auth (similarity=0.86)
  login_/auth   (similarity=0.79)
```

```mermaid
flowchart LR
    A[User Intent] --> B{ChromaDB Vector Search}
    B -->|Results found| C[Return semantic matches]
    B -->|No results / error| D{SQL LIKE fallback}
    D --> E[Return text matches]
```

Key features:
- Intents automatically indexed on `save_new_action()` via [intent_indexer.py](file:///Users/karmareturns/Desktop/XIOPATH/core/intent_indexer.py)
- Cosine similarity ranking (best match first)
- `reindex_all()` method for bulk migration of existing intents

---

## W.3 — Two-Tiered AI Fallback

### Before
```
Graph node fails → increment circuit breaker → set failure context → return False
                   (single LLM heal happens in NEXT chat_step call)
```

### After
```
Graph node fails → Tier 1: AI Self-Healing (_ai_heal_node)
                     ↓ (if fails)
                   Tier 2: Plugin-based healing
                     ↓ (if fails)
                   DLQ + circuit breaker
```

The `_ai_heal_node()` method:
1. Captures fresh DOM state
2. Constructs healing prompt with failed intent + execution history
3. Asks LLM for alternative action
4. Executes and resets circuit breaker on success

---

## W.4 — Workflow Orchestration

New API endpoints at `/api/v1/workflows/`:

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/execute` | Start a workflow |
| GET | `/{id}/status` | Execution status |
| POST | `/{id}/cancel` | Cancel running |
| POST | `/{id}/pause` | Pause (best-effort) |
| POST | `/{id}/resume` | Resume paused |
| GET | `/active` | List active workflows |
| GET | `/history` | Execution history |

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> RUNNING : start
    RUNNING --> PAUSED : pause
    RUNNING --> COMPLETED : success
    RUNNING --> FAILED : error
    RUNNING --> CANCELLED : cancel
    PAUSED --> RUNNING : resume
    PAUSED --> CANCELLED : cancel
```

Features:
- Concurrent workflow limit (default: 5)
- Auto-cleanup of old completed executions
- Background `asyncio.Task` per workflow

---

## W.5 — Dynamic Parallel Execution

When a node has `execution_mode == 'parallel'` and multiple `next_nodes`:

```python
if node.get('execution_mode') == 'parallel' and len(node['next_nodes']) > 1:
    tasks = [
        self._execute_workflow_graph(
            branch, execution_context.copy(), _visited.copy(), _depth + 1
        )
        for branch in node['next_nodes']
    ]
    results = await asyncio.gather(*tasks, return_exceptions=True)
```

- Each branch gets its **own copy** of `execution_context` and `_visited` set
- All branches must succeed for the node to succeed
- Failed branches are reported with intent names

---

## W.6 — Master Workflow Agent

```mermaid
flowchart TD
    A[Complex Goal] --> B[LLM Decomposition]
    B --> C[Sub-workflow Plans]
    C --> D[DAG Builder]
    D --> E{Independent?}
    E -->|Yes| F[asyncio.gather - parallel]
    E -->|No| G[Sequential execution]
    F --> H[Collect output vars]
    G --> H
    H --> I[Pass to dependent workflows]
    I --> J[Final result]
```

Example decomposition:
```
Goal: "Scrape prices from amazon, compare with ebay, save to spreadsheet"
  → sw_0: scrape_amazon_prices (parallel) → output: prices_amazon
  → sw_1: scrape_ebay_prices (parallel)   → output: prices_ebay
  → sw_2: compare_prices (depends: 0,1)   → output: comparison
  → sw_3: save_to_sheets (depends: 2)
```

Deadlock detection: if remaining workflows have unsatisfied dependencies, they're marked as failed.

---

## Files Created

| File | Purpose |
|------|---------|
| [intent_indexer.py](file:///Users/karmareturns/Desktop/XIOPATH/core/intent_indexer.py) | W.2: ChromaDB semantic intent indexer |
| [workflow_orchestrator.py](file:///Users/karmareturns/Desktop/XIOPATH/core/workflow_orchestrator.py) | W.4: Workflow lifecycle management |
| [master_workflow_agent.py](file:///Users/karmareturns/Desktop/XIOPATH/core/master_workflow_agent.py) | W.6: Goal decomposition + DAG execution |
| [workflows.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/workflows.py) | W.4: REST API for workflow management |
| [test_phase_w.py](file:///Users/karmareturns/Desktop/XIOPATH/tests/test_phase_w.py) | 18 tests for all W features |

## Files Modified

| File | Change |
|------|--------|
| [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py) | W.1/W.3/W.5: Cycle detection, AI fallback chain, parallel execution |
| [memory_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/memory_manager.py) | W.1/W.2: max_depth 10→100, IntentIndexer wiring, semantic search_intents |
| [main.py](file:///Users/karmareturns/Desktop/XIOPATH/api/main.py) | W.4: Workflows router registration |
| [test_memory_lifecycle.py](file:///Users/karmareturns/Desktop/XIOPATH/tests/test_memory_lifecycle.py) | Updated test for W.2 semantic search behavior |
