# Project To-Do List

- [x] **Item 1: Refactor Locator Data Structure** ✅
  - Move the physical `bounding_box` attributes (X, Y, width, height) into the `face_value` dictionary.
  - Ensure the `visual_base64` image data remains inside the `place_value` dictionary.
  - Update `core/agent_loop.py` (and potentially the frontend extension `content.js`) to reflect this new structure.

- [x] **Item 2: Implement AxesXPath** ✅
  - Research AxesXPath (XPath axes like `following-sibling`, `parent`, `ancestor`, `descendant` which allow locating elements relative to other stable elements).
  - Implement logic in the DOM inspector (`core/dom_inspector.py` and `frontend_extension/content.js`) to generate and extract an `axes_xpath` for elements.
  - Add this `axes_xpath` to the `place_value` object saved in memory to provide an even stronger fallback locator.

- [ ] **Item 3: Fix `max_depth` Workflow Limit and Implement Cycle Detection**
  - Remove or significantly increase the hardcoded `max_depth = 10` limit in `core/memory_manager.py` (`get_workflow_graph`).
  - Implement robust cycle detection in the `traverse()` recursive function to prevent infinite loops.

- [ ] **Item 4: Dynamic AI-Driven Parallel Execution Mode**
  - Remove the hardcoded `DEFAULT 'sequential'` for `execution_mode` in the database schema.
  - Allow the LLM to intelligently decide the `execution_mode` (`sequential`, `parallel`) based on the user's context.
  - Implement three distinct strategies for parallel execution:
    1. Multi-Tab Parallelism (spawn additional tabs in the same browser).
    2. Multi-Browser Parallelism (spawn additional browser instances on the same system).
    3. Multi-System Parallelism (delegate to additional virtual/physical computers, e.g., swarm workers).

- [ ] **Item 5: AI-First Semantic Workflow Entry (Architectural Shift)**
  - Re-architect the workflow execution entry point so that **AI-Driven Autonomy** is the *first* step, rather than blindly fetching from memory.
  - The AI must first semantically analyze the user's intent and break it down into granular semantic workflow intents.
  - Only *after* decomposition should the system search memory for these granular workflows. 
  - If found completely, skip zero-shot discovery. If partially found, use zero-shot to discover the missing parts and refine the memory.
  - Limit the use of `action_type = 'trigger_sub_workflow'` strictly to flow-dependencies (not data-dependencies) so that modular workflows can be stored in Global Memory for public reuse. Conditional Branching of the workflows (to form a workflow unit) is possible if those fall into a singular flow-dependency chain. And any workflow could be referenced inside any workflow, that supports reusability.
  - Store complex conditional branching strictly within Local Memory.

- [ ] **Item 6: Two-Tiered AI Fallback System**
  - Implement a **Standard AI Mode**: Uses fuzzy LLM knowledge with limited tools (web-search, thinking, etc.) to assist with workflow decomposition, zero-shot discovery, and refinement.
  - Implement an **Agentic AI Mode**: Acts as the ultimate executor with access to native tools and personalized contexts to produce fully tested outputs.
  - Ensure an automatic fail-over mechanism: If the Standard AI Mode fails to fulfill a request, it auto-escalates to the Agentic AI Mode, passing along the full context history.

- [ ] **Item 7: True Agentic Workflow Orchestration & Unit-Based Voting**
  - Refactor the core loop so that for every initiated workflow, a dedicated **Local Agent** is assigned, automatically fetching required global data (skills, tools) from memory.
  - For complex workflows, dynamically spawn **Sub-Agents** (independent actors) to handle granular sub-workflows simultaneously, all sharing the same local workspace directory.
  - Modify the Database Memory Schema to store these new agentic attributes and tool requirements at the workflow level.
  - Overhaul the Bayesian Promotion/Voting Engine (`core/sync_worker.py` & `memory_manager.py`) to vote and promote based on **Workflow Units** rather than just single action nodes.
  - Implement **Workflow Healing** (re-stitching broken graphs at a macro level), alongside the existing Action Healing mechanism.

- [ ] **Item 8: Master Workflow Agent Infrastructure**
  - Perform an investigation to build the Master Workflow Agent's core `.agents` skill files.
  - Define the core environment and toolset required for the Master Agent to possess all necessary knowledge and core tools.
  - Ensure the Master Agent can autonomously perform any complex workflow operations described in the architectural plans.
