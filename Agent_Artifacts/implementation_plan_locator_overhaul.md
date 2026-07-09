# Locator Architecture Overhaul — Items 1 & 2

> **Scope**: Refactor the Locator Data Structure (`face_value` / `place_value` separation) and implement AxesXPath as a resilient, production-grade locator strategy.

## Project Context

XIOPATH is an autonomous browser intelligence platform with a self-learning memory graph. Every DOM interaction is recorded as a **memory node** containing two critical dictionaries:

- **`face_value`** — *Semantic identity* ("What is this element?"). Contains human-readable descriptions, label words, semantic I/O metadata.
- **`place_value`** — *Structural address* ("Where is this element on the page?"). Contains CSS selectors, XPath, test IDs, ARIA labels, visual screenshots, and bounding box data.

**The Problem**: `bounding_box` (physical coordinates: X, Y, width, height) is currently stored inside `place_value`, but it is fundamentally a **physical/visual identity attribute** — it describes the element's *appearance and position on screen*, not its *DOM address*. This violates the semantic separation contract. Separately, the system lacks AxesXPath — a powerful relational locator strategy that locates elements relative to stable anchors.

---

## User Review Required

> [!IMPORTANT]
> **Breaking Change — Data Migration**: Moving `bounding_box` from `place_value` to `face_value` affects all existing memory nodes in SQLite/ChromaDB. The plan includes a **lazy migration strategy** that reads both locations during a transition period, but newly saved nodes will use the new structure. Please confirm if a hard-cut migration script is preferred instead.

> [!IMPORTANT]
> **AxesXPath Strategy Selection**: The plan proposes generating **3 axes XPaths** per element (ancestor-anchored, sibling-anchored, semantic-anchored) ranked by a stability heuristic. This adds ~2-5ms per element during DOM inspection. Confirm if this latency is acceptable vs. generating only 1 axes XPath.

> [!WARNING]
> **Frontend Extension Cache**: If the Chrome extension is already loaded in a browser, the old `content.js` will remain active until the extension is reloaded. The plan accounts for backward-compatible payloads, but users must reload the extension to get AxesXPath generation.

---

## Open Questions

> [!IMPORTANT]
> **Q1 — `bounding_box` in `face_value`: Relative or Absolute?**
> Currently `bounding_box` stores absolute viewport coordinates. Should we also compute **relative coordinates** (percentage of viewport) inside `face_value` for cross-resolution matching? This would be a production-grade enhancement for responsive sites.

> [!IMPORTANT]
> **Q2 — AxesXPath Tier Position**: Where should `axes_xpath` sit in the Grounding Matrix fallback order? The plan places it at **Tier 3.5** (after standard XPath, before ARIA), but it could arguably be Tier 2.5 (after CSS selector, before standard XPath) since axes XPaths are more stable on dynamic pages.

---

## Proposed Changes

### Component 1: Locator Data Structure Refactoring (Item 1)

The core idea: `bounding_box` belongs in `face_value` because it describes the element's **physical identity** (size, position, visual fingerprint), not its DOM address. The `visual_base64` screenshot stays in `place_value` because it's used as a **fallback locator mechanism** (OpenCV template matching to find the element).

---

#### [MODIFY] [content.js](file:///Users/karmareturns/Desktop/XIOPATH/frontend_extension/content.js)

**Click capture** (L126-L141) and **fill capture** (L161-L179): Move `bounding_box` from `place_value` into `face_value`.

**Current structure** (click capture, L126-L139):
```javascript
const payload = {
  face_value: {
    description: `Clicked ${target.tagName.toLowerCase()} element`,
    text: text.trim().substring(0, 100),
  },
  place_value: {
    ...locators,
    bounding_box: boundingBox,        // ← WRONG: physical identity, not address
    method: "playwright_locator",
  },
};
```

**New structure**:
```javascript
const payload = {
  face_value: {
    description: `Clicked ${target.tagName.toLowerCase()} element`,
    text: text.trim().substring(0, 100),
    bounding_box: boundingBox,         // ← CORRECT: physical identity
    element_signature: {               // 🆕 Smart addition: visual fingerprint
      tag: target.tagName.toLowerCase(),
      classes: target.className?.split?.(/\s+/).slice(0, 5) || [],
      computed_color: window.getComputedStyle(target).color,
      computed_font_size: window.getComputedStyle(target).fontSize,
    },
  },
  place_value: {
    ...locators,
    // bounding_box REMOVED
    method: "playwright_locator",
  },
};
```

**Smart Enhancement — `element_signature`**: A lightweight visual fingerprint (tag, classes, color, font size) stored alongside `bounding_box`. This gives the VisionMatcher and future ML-based element re-identification more signal without the cost of a full screenshot.

---

#### [MODIFY] [background.js](file:///Users/karmareturns/Desktop/XIOPATH/frontend_extension/background.js)

**Screenshot crop logic** (L46-L91): Currently reads `bounding_box` from `payload.place_value`. Must be updated to read from `payload.face_value`.

```diff
- const bbox = payload.place_value?.bounding_box;
+ const bbox = payload.face_value?.bounding_box;
```

Also update L76 where `image_base64` is stored — currently saved to `face_value` (which is correct and stays):
```javascript
payload.face_value.image_base64 = reader.result;  // Already correct
```

---

#### [MODIFY] [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py)

**LLM fallback generation** (L655-L674): Move `bounding_box` construction from `place_val` to `face_val`.

```diff
  face_val = {"description": node['text'], "label_words": [node['text']]}
+ face_val["bounding_box"] = {
+     "x": node["x"], "y": node["y"],
+     "w": node["width"], "h": node["height"]
+ }
+ face_val["element_signature"] = {
+     "tag": node.get("tag", "unknown"),
+     "role": node.get("role", ""),
+ }

  place_val = {
      "selector": selector,
      "test_id": node.get("test_id"),
      "aria": node.get("aria_name"),
      "inner_text": node.get("inner_text"),
      "text": node.get("text"),
      "xpath": node.get("xpath"),
      "anchor_text": node.get("anchor_text"),
-     "bounding_box": {"x": node["x"], "y": node["y"], "w": node["width"], "h": node["height"]}
  }
```

**Grounding Matrix** (L259-L296): The visual fallback reads `place_value.get('visual_base64')` — this is correct and unchanged. But we should also add a fallback that uses `face_value.bounding_box` for coordinate-based clicking when DOM selectors fail but the page layout is identical:

```python
# NEW Tier 5.5: Coordinate Fallback (before full OpenCV visual match)
if not success and face_value_from_node.get('bounding_box'):
    bbox = face_value_from_node['bounding_box']
    console.print("[yellow]⚠️ Attempting Coordinate Fallback...[/yellow]")
    try:
        await self.browser.page.mouse.click(bbox['x'], bbox['y'])
        await self.browser.page.wait_for_load_state('networkidle')
        success = True
        console.print("[green]✅ Coordinate Fallback Succeeded[/green]")
    except Exception:
        pass
```

> [!TIP]
> This creates a new fallback tier between DOM-based selectors and the expensive OpenCV visual match. It's fast (no image processing) and works well when page layout hasn't changed but DOM structure has.

**`_execute_workflow_graph`** (L323+): Must pass `face_value` to `_execute_playwright_action` so the coordinate fallback can be used during graph execution:

```diff
- result = await self._execute_playwright_action(action_type, params, node_map, place_value=place_value)
+ face_value_from_node = node.get('face_value', {})
+ result = await self._execute_playwright_action(action_type, params, node_map, place_value=place_value, face_value=face_value_from_node)
```

Update `_execute_playwright_action` signature:
```diff
- async def _execute_playwright_action(self, action: str, params: Dict, node_map: Dict, place_value: Dict = None) -> bool:
+ async def _execute_playwright_action(self, action: str, params: Dict, node_map: Dict, place_value: Dict = None, face_value: Dict = None) -> bool:
```

---

#### [NEW] [migration_utils.py](file:///Users/karmareturns/Desktop/XIOPATH/core/migration_utils.py)

**Lazy migration helper** — reads `bounding_box` from both `face_value` and `place_value` (for backward compatibility), and provides a batch migration function:

```python
def get_bounding_box(node: dict) -> dict | None:
    """Read bounding_box from face_value (new) or place_value (legacy)."""
    fv = node.get("face_value", {})
    pv = node.get("place_value", {})
    return fv.get("bounding_box") or pv.get("bounding_box")

def migrate_node_structure(node: dict) -> dict:
    """Migrate a single node to the new structure (idempotent)."""
    fv = node.get("face_value", {})
    pv = node.get("place_value", {})
    if "bounding_box" in pv and "bounding_box" not in fv:
        fv["bounding_box"] = pv.pop("bounding_box")
        node["face_value"] = fv
        node["place_value"] = pv
    return node
```

---

### Component 2: AxesXPath Implementation (Item 2)

AxesXPath uses XPath axes (`ancestor`, `following-sibling`, `preceding-sibling`, `parent`, `descendant`) to locate elements **relative to stable anchor elements** (elements with IDs, unique roles, or `data-testid`). This makes locators resilient to DOM restructuring as long as the spatial/logical relationship between the target and its anchor is preserved.

---

#### [MODIFY] [dom_inspector.py](file:///Users/karmareturns/Desktop/XIOPATH/core/dom_inspector.py)

Add a new `getAxesXPath(el)` function to the injected JavaScript (L21-L110). This function will:

1. **Walk up** the ancestor chain to find the nearest "anchor" element (has `id`, `data-testid`, `aria-label`, or unique `role`).
2. **Compute the relative path** from that anchor to the target using XPath axes.
3. **Generate 3 axes XPaths** ranked by stability:
   - **Ancestor-Anchored**: `//div[@id="login-form"]//input[@name="email"]` — uses a stable ancestor.
   - **Sibling-Anchored**: `//label[text()="Email"]/following-sibling::input[1]` — uses a nearby label or heading.
   - **Semantic-Anchored**: `//form[@role="form"]//input[contains(@placeholder,"email")]` — uses semantic attributes.

```javascript
function getAxesXPath(el) {
    const axes = [];
    
    // Strategy 1: Ancestor-anchored (find nearest ancestor with stable identifier)
    let ancestor = el.parentNode;
    let relPath = el.tagName.toLowerCase();
    while (ancestor && ancestor !== document.body) {
        if (ancestor.id) {
            axes.push({
                strategy: "ancestor_id",
                xpath: `//*[@id="${ancestor.id}"]//${relPath}`,
                stability: 0.95
            });
            break;
        }
        if (ancestor.getAttribute("data-testid")) {
            axes.push({
                strategy: "ancestor_testid",
                xpath: `//*[@data-testid="${ancestor.getAttribute("data-testid")}"]//${relPath}`,
                stability: 0.92
            });
            break;
        }
        relPath = ancestor.tagName.toLowerCase() + "/" + relPath;
        ancestor = ancestor.parentNode;
    }
    
    // Strategy 2: Sibling-anchored (preceding label, heading, or text element)
    let prevSibling = el.previousElementSibling;
    while (prevSibling) {
        const sibText = prevSibling.innerText?.trim();
        if (sibText && sibText.length > 0 && sibText.length <= 60) {
            const sibTag = prevSibling.tagName.toLowerCase();
            axes.push({
                strategy: "sibling_text",
                xpath: `//${sibTag}[normalize-space()="${sibText}"]/following-sibling::${el.tagName.toLowerCase()}[1]`,
                stability: 0.85
            });
            break;
        }
        prevSibling = prevSibling.previousElementSibling;
    }
    
    // Strategy 3: Parent-label association (for <label for="...">, nearby legend, etc.)
    const labelFor = el.id ? document.querySelector(`label[for="${el.id}"]`) : null;
    if (labelFor && labelFor.innerText) {
        axes.push({
            strategy: "label_for",
            xpath: `//label[normalize-space()="${labelFor.innerText.trim()}"]/following::${el.tagName.toLowerCase()}[1]`,
            stability: 0.90
        });
    }
    
    // Strategy 4: Semantic-anchored (use element's own meaningful attributes)
    const placeholder = el.getAttribute("placeholder");
    const name = el.getAttribute("name");
    const ariaLabel = el.getAttribute("aria-label");
    if (ariaLabel) {
        axes.push({
            strategy: "semantic_aria",
            xpath: `//${el.tagName.toLowerCase()}[@aria-label="${ariaLabel}"]`,
            stability: 0.88
        });
    } else if (placeholder) {
        axes.push({
            strategy: "semantic_placeholder",
            xpath: `//${el.tagName.toLowerCase()}[contains(@placeholder,"${placeholder.substring(0, 40)}")]`,
            stability: 0.80
        });
    } else if (name) {
        axes.push({
            strategy: "semantic_name",
            xpath: `//${el.tagName.toLowerCase()}[@name="${name}"]`,
            stability: 0.85
        });
    }
    
    // Sort by stability (highest first), return top 3
    axes.sort((a, b) => b.stability - a.stability);
    return axes.slice(0, 3);
}
```

**Add `axes_xpath` to each extracted node** (L89-L104):

```diff
  nodes.push({
      node_id: idCounter++,
      tag: el.tagName.toLowerCase(),
      text: text,
      ...
      x: Math.round(rect.x + rect.width / 2),
      y: Math.round(rect.y + rect.height / 2),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
+     axes_xpath: getAxesXPath(el),
  });
```

---

#### [MODIFY] [content.js](file:///Users/karmareturns/Desktop/XIOPATH/frontend_extension/content.js)

**`extractLocators` function** (L186-L196): Add `axes_xpath` extraction.

```diff
  function extractLocators(el) {
    return {
      selector: getCssSelector(el),
      xpath: getXPath(el),
+     axes_xpath: getAxesXPaths(el),   // Array of {strategy, xpath, stability}
      test_id: el.getAttribute("data-testid") || ...,
      aria: el.getAttribute("aria-label") || null,
      ...
    };
  }
```

Add `getAxesXPaths(el)` function — mirrors the logic from `dom_inspector.py` but in the content script context.

**`resolveElement` function** (L376-L419): Add **Tier 3.5 — AxesXPath Resolution** between XPath and ARIA:

```diff
  // Tier 3: XPath
  if (!el && place.xpath) { ... }

+ // Tier 3.5: AxesXPath (relational fallback)
+ if (!el && place.axes_xpath && Array.isArray(place.axes_xpath)) {
+   for (const axe of place.axes_xpath) {
+     try {
+       const xr = document.evaluate(
+         axe.xpath, document, null,
+         XPathResult.FIRST_ORDERED_NODE_TYPE, null
+       );
+       el = xr.singleNodeValue;
+       if (el) break;
+     } catch {}
+   }
+ }

  // Tier 4: ARIA label
  if (!el && place.aria) { ... }
```

---

#### [MODIFY] [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py)

**Grounding Matrix** (`_execute_playwright_action`, L259-L270): Add `axes_xpath` to the locator cascade used during memory-backed execution:

```diff
  if place_value.get('xpath'): locators.append(place_value['xpath'])
+ # AxesXPath: try each strategy from highest stability to lowest
+ for axe in place_value.get('axes_xpath', []):
+     if isinstance(axe, dict) and axe.get('xpath'):
+         locators.append(axe['xpath'])
+     elif isinstance(axe, str):
+         locators.append(axe)
```

**Save new action** (L657-L666): Include `axes_xpath` in the `place_val` when saving newly discovered actions:

```diff
  place_val = {
      "selector": selector,
      ...
      "xpath": node.get("xpath"),
+     "axes_xpath": node.get("axes_xpath", []),
      "anchor_text": node.get("anchor_text"),
  }
```

---

#### [MODIFY] [memory_manager.py](file:///Users/karmareturns/Desktop/XIOPATH/core/memory_manager.py)

**`get_workflow_graph`** (L551-L570): Include `axes_xpath` in the `node_data` dict built for workflow graph nodes:

```diff
  node_data = {
      ...
      "place_value": action.get("place_value"),
      ...
  }
```
No explicit change needed here — `place_value` is passed through as a dict, and `axes_xpath` will naturally be included once it's stored in `place_value` during `save_new_action`.

---

#### No DB Schema Change Needed

Both `face_value` and `place_value` are stored as JSON `TEXT` columns in the `memory_nodes` table. The internal structure of these JSON blobs is application-defined, not schema-enforced. Adding `bounding_box` to `face_value`, adding `axes_xpath` to `place_value`, and removing `bounding_box` from `place_value` require **zero SQL migration**.

---

## Smart Enhancements (Production-Grade Additions)

### Enhancement A: AxesXPath Stability Scoring & Auto-Repair

When an `axes_xpath` strategy succeeds during element resolution, **boost its stability score** in memory. When it fails, **decay it**. Over time, the system learns which relational strategies work best for each site.

```python
# In memory_manager.py, after successful resolution:
def update_axes_stability(node_id, winning_strategy):
    node = self.db.get_node(node_id)
    axes = node["place_value"].get("axes_xpath", [])
    for axe in axes:
        if axe["strategy"] == winning_strategy:
            axe["stability"] = min(1.0, axe["stability"] + 0.02)
        else:
            axe["stability"] = max(0.0, axe["stability"] - 0.01)
    # Re-sort by stability
    axes.sort(key=lambda a: a["stability"], reverse=True)
    self.db.update_node_fields(node_id, place_value={**node["place_value"], "axes_xpath": axes})
```

### Enhancement B: Cross-Resolution `bounding_box` Normalization

Store both absolute and **viewport-relative** (percentage-based) coordinates in `face_value.bounding_box`:

```javascript
bounding_box: {
    x: rect.x, y: rect.y,
    width: rect.width, height: rect.height,
    // Normalized (0.0 - 1.0) for cross-resolution matching
    nx: rect.x / window.innerWidth,
    ny: rect.y / window.innerHeight,
    nw: rect.width / window.innerWidth,
    nh: rect.height / window.innerHeight,
    windowWidth: window.innerWidth,
    windowHeight: window.innerHeight,
}
```

This enables the coordinate fallback to work across different viewport sizes by scaling the normalized coordinates to the current viewport.

### Enhancement C: `element_signature` in `face_value`

A lightweight visual fingerprint stored alongside bounding_box (already shown in Component 1). This enables **fast element re-identification** without OpenCV — useful for validating that a coordinate-based click target is actually the right element.

---

## Verification Plan

### Automated Tests

```bash
# Run existing test suite to check no regressions
cd /Users/karmareturns/Desktop/XIOPATH
python -m pytest tests/ -v

# Run specific locator verification script
python verify_io_scopes.py
```

### Manual Verification

1. **Data structure verification**: Insert a test memory node, read it back, verify `bounding_box` is in `face_value` and `axes_xpath` array is in `place_value`.
2. **Chrome extension reload**: Load the updated extension, record a click action, inspect the payload sent to the backend — verify the new structure.
3. **AxesXPath generation**: Navigate to a complex page (e.g., a login form), trigger DOM inspection, verify that 2-3 axes XPaths are generated per element.
4. **Fallback cascade**: Deliberately break a CSS selector in a saved memory node, verify that `axes_xpath` kicks in as a fallback during replay.
5. **Backward compatibility**: Load old memory nodes (with `bounding_box` in `place_value`), verify the migration helper reads them correctly.

---

## Files Changed Summary

| File | Change Type | Description |
|------|------------|-------------|
| [content.js](file:///Users/karmareturns/Desktop/XIOPATH/frontend_extension/content.js) | MODIFY | Move `bounding_box` to `face_value`, add `element_signature`, add `getAxesXPaths()`, update `resolveElement()` with Tier 3.5 |
| [background.js](file:///Users/karmareturns/Desktop/XIOPATH/frontend_extension/background.js) | MODIFY | Read `bounding_box` from `face_value` for screenshot cropping |
| [agent_loop.py](file:///Users/karmareturns/Desktop/XIOPATH/core/agent_loop.py) | MODIFY | Refactor `face_val`/`place_val` construction, add `face_value` param to `_execute_playwright_action`, add coordinate fallback tier, add `axes_xpath` to locator cascade |
| [dom_inspector.py](file:///Users/karmareturns/Desktop/XIOPATH/core/dom_inspector.py) | MODIFY | Add `getAxesXPath()` JS function, include `axes_xpath` in extracted node data |
| [migration_utils.py](file:///Users/karmareturns/Desktop/XIOPATH/core/migration_utils.py) | NEW | Lazy backward-compatible migration helper for existing memory nodes |
