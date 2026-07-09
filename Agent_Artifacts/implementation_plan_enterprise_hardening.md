# Enterprise Hardening — Locator System Audit Findings

## 8 Gaps Identified, Implementing All

### P0 — Security
| # | Issue | Impact |
|---|-------|--------|
| 1 | **XPath Injection** — User-controlled text (IDs, aria-labels, sibling text) is interpolated directly into XPath expressions without escaping. An element with `id='foo" or 1=1 or "'` breaks the XPath. | Locator generation crashes, potential data leak in DOM snapshots |
| 2 | **CSS Selector Injection** — IDs with special chars (`#`, `.`, `[`, `]`) produce invalid CSS selectors that fail silently. | Silent locator failures on enterprise apps (Angular/React generate dynamic IDs with colons) |

### P1 — Reliability
| # | Issue | Impact |
|---|-------|--------|
| 3 | **AxesXPath Ambiguity** — `ancestor_id` strategy generates `//*[@id="form"]//input` which matches ALL inputs in a form, not just the target. No uniqueness validation. | Wrong element clicked during replay — data corruption risk |
| 4 | **Incomplete Visibility Filter** — Only checks `rect.width > 0 && rect.top >= 0`. Misses `visibility: hidden`, `opacity: 0`, `display: none` parents, `clip-path` hidden elements. | Ghost elements appear in DOM map, LLM picks them, actions fail |
| 5 | **Scroll-Blind Coordinates** — `bounding_box` stores viewport-relative coordinates but the coordinate fallback doesn't account for page scroll. If recorded at scroll=0 and replayed at scroll=500, clicks miss. | Coordinate fallback fails on long pages |
| 6 | **No Resolution Telemetry** — `_interact()` doesn't report WHICH locator succeeded. Can't diagnose which tiers work per-site, can't feed AxesXPath stability scoring. | Blind debugging, stability scoring is disconnected |

### P2 — Compatibility
| # | Issue | Impact |
|---|-------|--------|
| 7 | **No Shadow DOM Penetration** — Enterprise apps (Salesforce, SAP, Shopify) use Shadow DOM. `document.querySelectorAll` can't see inside shadow roots. | Entire sections of enterprise apps are invisible to the inspector |
| 8 | **Missing Test-ID Formats** — Only checks `data-testid`, `data-test-id`, `data-test`. Enterprise frameworks also use `data-cy` (Cypress), `data-automation-id` (SAP/MS), `data-qa`. | Lower Tier 1 hit rate on enterprise codebases |

---

All 8 are being implemented across `dom_inspector.py`, `content.js`, and `agent_loop.py`.
