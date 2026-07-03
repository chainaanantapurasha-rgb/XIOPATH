# Phase R5: Live WebSocket Integration & E2E Testing

## Problem

The frontend's `wsStore.js` connects to `ws://localhost:8000/api/v1/ws/dashboard?token=...` but **this endpoint does not exist** on the backend. The backend only has `/agent/worker-stream` (for LLM workers). This causes the continuous 403 Forbidden errors and the "WebSocket: disconnected" indicator in the Topbar.

## Goal

Create a real-time WebSocket bridge between the Dashboard ↔ Backend ↔ Extension so that:
1. **Admin Dashboard** sees live worker status, memory changes, DLQ incidents, and session updates
2. **Client Dashboard** sees live execution progress and session status
3. **Extension Side Panel** can optionally receive live execution events

---

## Proposed Changes

### 1. Backend — New WebSocket Router

#### [NEW] `api/routers/ws.py`
Create a new dedicated WebSocket router at `/ws/dashboard` that:
- Accepts JWT token via query param (`?token=...`) — matching what `wsStore.js` already sends
- Validates the token and extracts user role
- Maintains a registry of connected clients (admin vs client)
- Broadcasts events on named channels: `workers`, `memory`, `dlq`, `sessions`, `agents`, `system`
- Supports bidirectional messaging (client can send commands too)

```
Key functions:
- websocket_dashboard(websocket, token) — main WS endpoint
- broadcast(channel, payload) — send to all connected clients
- broadcast_to_role(role, channel, payload) — send only to admin/client
- ConnectionManager class — tracks active connections
```

#### [MODIFY] `api/main.py`
- Import and register the new `ws` router
- Store the `ConnectionManager` singleton in `app.state` so other routers can broadcast events

---

### 2. Backend — Event Broadcasting from Existing Routers

#### [MODIFY] `api/routers/agent.py`
- When a worker connects/disconnects via `/worker-stream`, broadcast to the `workers` channel
- When an inference completes, broadcast to the `agents` channel
- When a workflow execution starts/completes/fails, broadcast to the `sessions` channel

#### [MODIFY] `api/routers/memory.py`
- After memory store/promote/demote operations, broadcast to the `memory` channel

#### [MODIFY] `api/routers/dlq.py`
- When DLQ is listed (or in future when new incidents arrive), broadcast to the `dlq` channel

---

### 3. Frontend — Wire Up Existing WebSocket Store

The frontend's `wsStore.js` and `Shell.jsx` already handle connection, reconnection, and channel-based subscriptions perfectly. We just need to:

#### [MODIFY] `frontend/src/pages/admin/DashboardPage.jsx`
- Subscribe to `workers`, `memory`, `dlq`, `sessions` channels on mount
- Update KPI stats in real-time when events arrive (instead of only on page load)

#### [MODIFY] `frontend/src/pages/admin/WorkersPage.jsx`
- Subscribe to `workers` channel for live worker join/leave/heartbeat events
- Update the worker table dynamically

#### [MODIFY] `frontend/src/pages/admin/MemoryPage.jsx`
- Subscribe to `memory` channel for live memory node changes

#### [MODIFY] `frontend/src/pages/admin/DLQPage.jsx`
- Subscribe to `dlq` channel for new incident notifications

#### [MODIFY] `frontend/src/pages/client/DashboardPage.jsx`
- Subscribe to `agents` channel for live execution progress updates

---

### 4. Extension — WebSocket Connection (Optional Enhancement)

#### [MODIFY] `frontend_extension/sidepanel.js`
- Add optional WS connection for live execution status updates (using the same `/ws/dashboard` endpoint)
- Show real-time execution progress in the Status panel

---

## Architecture

```
┌──────────────────────────┐
│   React Dashboard        │
│   (wsStore → WS client)  │
│   Channels: workers,     │
│   memory, dlq, sessions  │
└──────────┬───────────────┘
           │ ws://localhost:8000/api/v1/ws/dashboard?token=...
           │
┌──────────▼───────────────┐
│   FastAPI Backend         │
│   /ws/dashboard endpoint  │
│   ConnectionManager       │
│   ← broadcasts from →    │
│   agent.py, memory.py,   │
│   dlq.py routers          │
└──────────┬───────────────┘
           │ /agent/worker-stream  (existing)
┌──────────▼───────────────┐
│   Colab/LLM Workers     │
│   (connect via WS)       │
└──────────────────────────┘
```

---

## Open Questions

> [!NOTE]
> No blocking questions — the architecture is straightforward. The frontend WS store already supports channels and auto-reconnect. We only need to create the matching backend endpoint.

---

## Verification Plan

### Automated Tests
- Start backend + frontend
- Create admin user, login
- Verify WebSocket connects (Topbar shows "connected" in green)
- Navigate through Dashboard, Workers, Memory, DLQ pages
- Verify no 403 errors in console/server logs

### Manual Verification
- Open Chrome DevTools headed browser
- Login as admin, verify live WebSocket indicator shows "connected"
- Take screenshots of all pages with live WS status
