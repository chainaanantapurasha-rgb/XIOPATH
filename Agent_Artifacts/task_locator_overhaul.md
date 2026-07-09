# Task Tracker — Locator Architecture Overhaul

## Item 1: Refactor Locator Data Structure
- [x] Create `core/migration_utils.py` — lazy backward-compatible migration helper
- [x] Modify `frontend_extension/content.js` — move `bounding_box` to `face_value`, add `element_signature`, add normalized coords
- [x] Modify `frontend_extension/background.js` — read `bounding_box` from `face_value`
- [x] Modify `core/agent_loop.py` — refactor `face_val`/`place_val` construction, add `face_value` param, add coordinate fallback tier
- [x] Modify `core/dom_inspector.py` — include `bounding_box` in proper location

## Item 2: Implement AxesXPath
- [x] Modify `core/dom_inspector.py` — add `getAxesXPath()` JS function, include `axes_xpath` in extracted nodes
- [x] Modify `frontend_extension/content.js` — add `getAxesXPaths()`, update `extractLocators()`, add Tier 3 AxesXPath resolution in `resolveElement()`
- [x] Modify `core/agent_loop.py` — add `axes_xpath` to Grounding Matrix locator cascade, save `axes_xpath` in new actions

## Smart Enhancements
- [x] Implement AxesXPath stability scoring & auto-repair in `memory_manager.py`
- [x] Implement cross-resolution bounding_box normalization (nx, ny, nw, nh)
- [x] Implement `element_signature` visual fingerprint

## Verification
- [x] Run migration_utils unit tests — 6/6 passed
- [x] Verify core module imports compile cleanly
- [x] Verify JS bracket balancing in dom_inspector.py
- [x] Verify _execute_playwright_action signature includes face_value
- [/] Run existing test suite (pytest)
- [x] Sync artifacts to `Agent_Artifacts/`
