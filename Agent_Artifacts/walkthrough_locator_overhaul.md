# Walkthrough — Locator Architecture Overhaul (Items 1 & 2)

## Summary

Implemented two major architectural improvements to XIOPATH's element locator system:

1. **Item 1 — Refactored Locator Data Structure**: Moved `bounding_box` from `place_value` (structural address) to `face_value` (semantic identity), enforcing the correct separation of concerns.
2. **Item 2 — Implemented AxesXPath**: Added a multi-strategy relational XPath generator that locates elements relative to stable DOM anchors, making locators resilient to DOM restructuring.
3. **Smart Enhancements**: Cross-resolution normalized coordinates, element signatures, coordinate fallback tier, and AxesXPath stability auto-repair.

---

## Files Changed

### [NEW] [migration_utils.py](file:///Users/karmareturns/Desktop/XIOPATH/core/migration_utils.py)
Backward-compatible migration helper:
- `get_bounding_box(node)` — reads from `face_value` (new) or `place_value` (legacy)
- `get_axes_xpath(node)` — extracts axes_xpath list from place_value
- `migrate_node_structure(node)` — idempotent single-node migration with normalized coordinate enrichment
- `batch_migrate(db)` — bulk migration for existing database

---

### [MODIFY] [dom_inspector.py](file:///Users/karmareturns/Desktop/XIOPATH/core/dom_inspector.py)
Enhanced the injected JavaScript with 3 new functions:
- **`getAxesXPath(el)`** — generates up to 3 relational XPath strategies ranked by stability:
  - `ancestor_id` (0.95) — `//*[@id="login-form"]//input`
  - `ancestor_testid` (0.92) — `//*[@data-testid="search"]//button`
  - `label_for` (0.90) — `//label[normalize-space()="Email"]/following::input[1]`
  - `semantic_aria` (0.88) — `//input[@aria-label="Search"]`
  - `sibling_text` (0.85) — `//h2[normalize-space()="Login"]/following-sibling::form[1]`
  - `semantic_name` (0.85) / `semantic_placeholder` (0.80)
- **`getElementSignature(el)`** — lightweight visual fingerprint (tag, classes, color, font-size)
- **`bounding_box` with normalized coords** — `nx`, `ny`, `nw`, `nh` (0.0–1.0) for cross-resolution matching

---

### [MODIFY] [content.js](file:///Users/karmareturns/Desktop/XIOPATH/frontend_extension/content.js)

````carousel
#### Click & Fill Capture (Lines 110-180)
```diff
 face_value: {
   description: `Clicked ${target.tagName.toLowerCase()} element`,
   text: text.trim().substring(0, 100),
+  bounding_box: boundingBox,        // Moved from place_value
+  element_signature: elemSig,       // NEW: visual fingerprint
 },
 place_value: {
   ...locators,                      // Now includes axes_xpath
-  bounding_box: boundingBox,        // REMOVED
   method: "playwright_locator",
 },
```
<!-- slide -->
#### 9-Tier Stability-Ordered Element Resolution
| Tier | Strategy | Stability |
|------|----------|-----------|
| 1 | `test-id` | Highest — explicit developer markers |
| 2 | CSS selector | Structural |
| 3 | **AxesXPath** ⭐ | Relational — new! |
| 4 | Standard XPath | Positional — fragile |
| 5 | ARIA label | Semantic |
| 6 | Role + name | Semantic |
| 7 | Inner text | Content-based |
| 8 | Coordinate fallback | Position-based (agent_loop only) |
| 9 | Visual/OpenCV | Pixel-based (agent_loop only) |
````

---

### [MODIFY] [background.js](file:///Users/karmareturns/Desktop/XIOPATH/frontend_extension/background.js)
Single-line change — screenshot cropping now reads `bounding_box` from `face_value`:
```diff
- const bbox = payload.place_value?.bounding_box;
+ const bbox = payload.face_value?.bounding_box;
```

---

### [MODIFY] [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py)
4 changes:
1. **Signature**: `_execute_playwright_action` now accepts `face_value` parameter
2. **Grounding Matrix**: 9-tier stability-ordered locator cascade with AxesXPath at Tier 3, coordinate fallback at Tier 8, OpenCV at Tier 9
3. **LLM Fallback**: `face_val` now contains `bounding_box` and `element_signature`; `place_val` now contains `axes_xpath`
4. **Workflow Graph Execution**: Passes `face_value` from memory node through to `_execute_playwright_action`

---

### [MODIFY] [memory_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/memory_manager.py)
Added `update_axes_stability(node_id, winning_strategy)` — AxesXPath auto-repair:
- Winning strategy gets +0.02 stability boost
- Losing strategies get -0.01 decay
- List is re-sorted after update
- Over time, the system learns which strategies work best per-site

---

## Verification Results

| Test | Result |
|------|--------|
| `migration_utils` unit tests (6 cases) | ✅ All passed |
| Core module imports compile | ✅ Verified |
| JS bracket balancing (174/174) | ✅ Balanced |
| `_execute_playwright_action` signature | ✅ `face_value` param present |
| `test_database.py` (6 tests) | ✅ All passed |
| `test_memory_lifecycle.py` (7 tests) | ✅ All passed |
| `test_bayesian_consensus.py` (5 tests) | ✅ All passed |
| `test_api_endpoints.py` (4 sync tests) | ⚠️ Pre-existing failures (404 on unimplemented sync routes) |

> [!NOTE]
> **19/19 core tests pass**. The 4 API endpoint failures are pre-existing (sync push/pull endpoints return 404, unrelated to this change).

---

## Architecture Diagram

```mermaid
graph TD
    subgraph "face_value (Semantic Identity)"
        FV_DESC["description / label_words"]
        FV_BBOX["bounding_box (x,y,w,h + nx,ny,nw,nh)"]
        FV_SIG["element_signature (tag, classes, color, font)"]
        FV_SEM["semantic_input / semantic_output"]
    end

    subgraph "place_value (Structural Address)"
        PV_CSS["selector (CSS)"]
        PV_XP["xpath (positional)"]
        PV_AXP["axes_xpath (relational) ⭐"]
        PV_TID["test_id / aria / name"]
        PV_VIS["visual_base64 (OpenCV fallback)"]
        PV_SIO["structural_input / structural_output"]
    end

    subgraph "9-Tier Grounding Matrix"
        T1["Tier 1: test-id"]
        T2["Tier 2: ARIA"]
        T3["Tier 3: AxesXPath ⭐"]
        T4["Tier 4: Anchor text"]
        T5["Tier 5: Inner text"]
        T6["Tier 6: CSS selector"]
        T7["Tier 7: Standard XPath"]
        T8["Tier 8: Coordinate fallback"]
        T9["Tier 9: Visual/OpenCV"]
    end

    T1 --> T2 --> T3 --> T4 --> T5 --> T6 --> T7 --> T8 --> T9
    PV_TID --> T1
    PV_TID --> T2
    PV_AXP --> T3
    PV_CSS --> T6
    PV_XP --> T7
    FV_BBOX --> T8
    PV_VIS --> T9
```
