# Phase W — Workflow Architecture

Deep workflow features: cycle detection, semantic entry, AI fallback, orchestration, parallel execution, and the Master Workflow Agent pattern.

> [!NOTE]
> **Primary files**: [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py) (830 lines) and [memory_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/memory_manager.py) (675 lines).
> These are the most critical files in the system — all edits are surgical.

---

## Current State Analysis

The workflow engine in `_execute_workflow_graph()` (line 425) recursively traverses a linked action graph. Key findings:

| Area | Current State | Gap |
|------|--------------|-----|
| **Cycle detection** | `visited` set in `get_workflow_graph()` prevents infinite loops during *graph building* | No protection during *execution* — a malformed graph dict could cause infinite recursion |
| **Max depth** | `max_depth=10` in graph building | No depth tracking during execution — unbounded recursion risk |
| **Semantic entry** | `search_intents()` uses SQL `LIKE` | No vector search — misses semantic matches (e.g., "sign in" ≠ "login") |
| **AI fallback** | Single LLM fallback in `chat_step()` line 744 | No tiered fallback chain — fails immediately if LLM can't generate |
| **Parallel execution** | `next_nodes[0]` always takes first branch | Multi-branch nodes exist but execute sequentially with LLM branch selection |
| **Orchestration** | No orchestration layer | Workflows are standalone — no coordination between concurrent workflows |

---

## Proposed Changes

### W.1 — Cycle Detection & Depth Safety

Summary: Add execution-time cycle detection and depth limits to `_execute_workflow_graph()`. Currently, the `visited` set only exists during graph *construction* in `memory_manager.py`, not during graph *execution*.

#### [MODIFY] [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py)

Add two parameters to `_execute_workflow_graph()`:
```python
async def _execute_workflow_graph(self, node: Dict, execution_context: Dict = None,
                                   _visited: set = None, _depth: int = 0) -> bool:
    # W.1: Cycle detection during execution
    _visited = _visited if _visited is not None else set()
    node_id = node.get('id') or node.get('intent')
    if node_id in _visited:
        console.print(f"[bold red]🔄 CYCLE DETECTED: '{node['intent']}' already visited. Halting.[/bold red]")
        self._write_to_dlq(node, f"Cycle detected: {node_id} revisited")
        return False
    _visited.add(node_id)

    # W.1: Depth limit during execution
    MAX_EXECUTION_DEPTH = 50
    if _depth >= MAX_EXECUTION_DEPTH:
        console.print(f"[bold red]📏 MAX DEPTH ({MAX_EXECUTION_DEPTH}) reached. Halting.[/bold red]")
        self._write_to_dlq(node, f"Max execution depth {MAX_EXECUTION_DEPTH} exceeded")
        return False
```

All recursive calls pass `_visited` and `_depth + 1` down.

---

### W.2 — AI-First Semantic Workflow Entry

Summary: Replace the SQL `LIKE` search with ChromaDB vector similarity search so that "sign in" matches "login", "add to basket" matches "add to cart", etc.

#### [MODIFY] [memory_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/memory_manager.py)

Enhance `search_intents()` (line 629) to use ChromaDB first, with SQL `LIKE` as fallback:
```python
def search_intents(self, query: str = "") -> List[Dict]:
    """
    W.2: Semantic intent search — ChromaDB vector similarity first, SQL LIKE fallback.
    """
    # 1. Try vector search via ChromaDB
    try:
        chroma_results = self.chroma_collection.query(
            query_texts=[query],
            n_results=10,
            where={"type": "intent"}
        )
        if chroma_results and chroma_results.get("documents") and chroma_results["documents"][0]:
            # Convert ChromaDB results to standard format
            vector_results = []
            for i, doc in enumerate(chroma_results["documents"][0]):
                meta = chroma_results["metadatas"][0][i] if chroma_results.get("metadatas") else {}
                vector_results.append({
                    "intent": meta.get("intent", doc),
                    "tier": meta.get("tier", "unknown"),
                    "domain": meta.get("domain", ""),
                    "similarity": chroma_results["distances"][0][i] if chroma_results.get("distances") else 0
                })
            if vector_results:
                return vector_results
    except Exception as e:
        logger.debug(f"ChromaDB intent search failed, falling back to SQL: {e}")

    # 2. Fallback: SQL LIKE search (existing logic)
    # ... existing code ...
```

#### [NEW] [core/intent_indexer.py](file:///Users/karmareturns/Desktop/XIOPATH/core/intent_indexer.py)

Background indexer that keeps ChromaDB in sync with memory_nodes intents:
- On `save_new_action()`, index the intent text + metadata into ChromaDB
- `reindex_all()` method for bulk reindexing
- Idempotent — skips already-indexed intents

---

### W.3 — Two-Tiered AI Fallback

Summary: Replace the single LLM fallback with a tiered chain: (1) cached action validation → (2) LLM generation → (3) plugin-based healing → (4) DLQ.

#### [MODIFY] [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py)

Refactor the failure path in `_execute_workflow_graph()` (lines 559-583):
```python
# W.3: Two-Tiered AI Fallback Chain
if result is False:
    # Tier 1: Try AI self-healing (LLM generates replacement action)
    console.print("[yellow]🧠 Tier 1 Fallback: LLM Self-Healing...[/yellow]")
    heal_success = await self._ai_heal_node(node, dom_string, node_map, execution_context)
    if heal_success:
        # Continue to next nodes as if this node succeeded
        if node.get("next_nodes"):
            return await self._execute_workflow_graph(node["next_nodes"][0], execution_context, _visited, _depth + 1)
        return True

    # Tier 2: Try plugin-based healing (if a fallback plugin is defined)
    if plugin:
        console.print(f"[yellow]🧩 Tier 2 Fallback: Plugin '{plugin}'...[/yellow]")
        plugin_success = await self.plugin_manager.execute_plugin(plugin, self.browser.page, params, self.workflow_vars)
        if plugin_success:
            if node.get("next_nodes"):
                return await self._execute_workflow_graph(node["next_nodes"][0], execution_context, _visited, _depth + 1)
            return True

    # All tiers exhausted — DLQ
    self._write_to_dlq(node, "All fallback tiers exhausted")
    return False
```

#### [NEW] Method: `_ai_heal_node()` in agent_loop.py

Dedicated self-healing method that:
1. Captures current DOM state
2. Constructs a healing prompt with the failed node's intent and execution history
3. Asks the LLM to generate an alternative action
4. Executes it and records the result

---

### W.4 — Agentic Workflow Orchestration

Summary: Create a `WorkflowOrchestrator` that coordinates multiple workflows, tracks execution state, and supports pause/resume/cancel.

#### [NEW] [core/workflow_orchestrator.py](file:///Users/karmareturns/Desktop/XIOPATH/core/workflow_orchestrator.py)

```python
class WorkflowExecution:
    """Tracks a single workflow's execution state."""
    id: str
    workflow_intent: str
    status: str  # "pending", "running", "paused", "completed", "failed", "cancelled"
    current_node: Optional[str]
    visited_nodes: List[str]
    start_time: float
    end_time: Optional[float]
    execution_context: Dict
    result: Optional[Any]

class WorkflowOrchestrator:
    """
    Coordinates multiple workflow executions.
    Maintains a registry of active workflows and provides
    pause/resume/cancel/status operations.
    """
    def __init__(self, agent_loop: AgentLoop):
        self.agent_loop = agent_loop
        self.executions: Dict[str, WorkflowExecution] = {}

    async def start_workflow(self, intent: str, context: Dict = None) -> str:
        """Start a new workflow execution, returns execution ID."""

    async def cancel_workflow(self, execution_id: str) -> bool:
        """Cancel a running workflow."""

    def get_status(self, execution_id: str) -> WorkflowExecution:
        """Get current execution status."""

    def list_active(self) -> List[WorkflowExecution]:
        """List all active workflow executions."""

    async def pause_workflow(self, execution_id: str) -> bool:
        """Pause a workflow (saves state for resume)."""

    async def resume_workflow(self, execution_id: str) -> bool:
        """Resume a paused workflow from saved state."""
```

#### [NEW] [api/routers/workflows.py](file:///Users/karmareturns/Desktop/XIOPATH/api/routers/workflows.py)

API endpoints for workflow management:
- `POST /api/v1/workflows/execute` — start a workflow
- `GET /api/v1/workflows/{id}/status` — get execution status
- `POST /api/v1/workflows/{id}/cancel` — cancel execution
- `POST /api/v1/workflows/{id}/pause` — pause execution
- `POST /api/v1/workflows/{id}/resume` — resume execution
- `GET /api/v1/workflows/active` — list active workflows

---

### W.5 — Dynamic Parallel Execution

Summary: When a node has multiple independent `next_nodes`, execute them in parallel using `asyncio.gather()` instead of sequential branch selection.

#### [MODIFY] [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py)

Add parallel execution support to the next-node traversal (lines 544-555):
```python
# W.5: Check for parallel execution mode
if node.get("execution_mode") == "parallel" and len(node["next_nodes"]) > 1:
    console.print(f"[bold cyan]⚡ Parallel Execution: Launching {len(node['next_nodes'])} branches...[/bold cyan]")
    tasks = [
        self._execute_workflow_graph(branch, execution_context.copy(), _visited.copy(), _depth + 1)
        for branch in node["next_nodes"]
    ]
    results = await asyncio.gather(*tasks, return_exceptions=True)
    # All branches must succeed for the node to succeed
    all_success = all(r is True for r in results)
    if not all_success:
        failed = [node["next_nodes"][i]["intent"] for i, r in enumerate(results) if r is not True]
        console.print(f"[red]Parallel branches failed: {failed}[/red]")
    return all_success
else:
    # Existing sequential logic (branch selection)
    ...
```

> [!IMPORTANT]
> Parallel execution requires **independent** branches — they must not share browser state. This is safe for data extraction workflows but NOT for click sequences that modify the same page. The `execution_mode` field on the node controls this.

---

### W.6 — Master Workflow Agent (MWA)

Summary: A meta-agent that can compose, coordinate, and chain multiple workflows based on a high-level goal.

#### [NEW] [core/master_workflow_agent.py](file:///Users/karmareturns/Desktop/XIOPATH/core/master_workflow_agent.py)

```python
class MasterWorkflowAgent:
    """
    Meta-agent that decomposes a high-level goal into a plan of
    sub-workflows, coordinates their execution order, handles
    data passing between workflows, and retries failed sub-plans.

    Example:
        User says: "Scrape product prices from amazon, compare with ebay, and save to spreadsheet"
        MWA decomposes into:
          1. workflow: "scrape amazon prices" → output_var: prices_amazon
          2. workflow: "scrape ebay prices" → output_var: prices_ebay  (parallel with 1)
          3. workflow: "compare prices" → input_vars: prices_amazon, prices_ebay
          4. workflow: "save to google sheets" → input_vars: comparison_result
    """
    def __init__(self, agent_loop: AgentLoop, llm: GeminiEngine):
        self.agent_loop = agent_loop
        self.llm = llm
        self.orchestrator = WorkflowOrchestrator(agent_loop)

    async def execute_goal(self, goal: str, context: Dict = None) -> Dict:
        """
        1. Decompose goal into sub-workflows via LLM
        2. Build execution DAG (respecting data dependencies)
        3. Execute DAG (parallel where possible, sequential where dependent)
        4. Return aggregated results
        """

    def _decompose_goal(self, goal: str) -> List[Dict]:
        """Use LLM to break a complex goal into atomic workflows."""

    def _build_dag(self, sub_workflows: List[Dict]) -> Dict:
        """Build a directed acyclic graph from data dependencies."""

    async def _execute_dag(self, dag: Dict, context: Dict) -> Dict:
        """Execute the DAG, parallelizing independent branches."""
```

---

## Verification Plan

### Automated Tests

```bash
python -m pytest tests/ -q --tb=short
python -m pytest tests/test_phase_w.py -v
```

### New Test Files
- `tests/test_cycle_detection.py` — verify cycle detection halts execution with DLQ entry
- `tests/test_workflow_orchestrator.py` — verify start/pause/resume/cancel lifecycle
- `tests/test_circuit_breaker_integration.py` — verify circuit breaker integrates with new fallback chain

### Manual Verification
- Test with a known cyclic graph (A → B → C → A) — should detect and halt
- Test semantic search: "sign in" should match "login" workflow
- Test parallel execution with independent extract_data branches
