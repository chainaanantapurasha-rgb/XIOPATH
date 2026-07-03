# XIOPATH 🌌 
**Autonomous Browser Intelligence Platform**

XIOPATH is a next-generation, federated multi-agent orchestrator designed to automate complex web browser workflows. It combines a central Command Center, a distributed network of execution workers (running on Google Colab/local GPUs), a self-learning memory graph, and a Chrome extension for seamless Human-in-the-Loop (HITL) teaching.

---

## 🚀 Key Features

* **Distributed Swarm Execution:** Orchestrate multiple parallel browser agents (workers) connected via WebSocket. Workers can be deployed on cost-effective Google Colab instances or local GPUs.
* **Self-Learning Memory (Vector DB):** Backed by ChromaDB, the system remembers past DOM interactions, successful locators, and workflow paths, allowing zero-shot execution on dynamic or modified web pages.
* **Smart Locators (7-Tier Fallback):** Automatically falls back through multiple locator strategies (Test IDs, CSS, XPath, ARIA, Roles, Text match) if the primary selector fails.
* **XIOPATH EXPLORER (Chrome Extension):** A side-panel extension that lets humans "teach" the agent. Hover and click elements to record intents, validate locators on the fly, and seamlessly hand off control to the AI.
* **Dead Letter Queue (DLQ) & HITL:** If an agent fails to execute a step confidently, the task enters the DLQ. The system then requests a human to demonstrate the step via the extension, learning from the intervention.
* **Real-time Command Center (React/Vite):** A beautiful, dark-themed, glassmorphic dashboard to monitor worker health, session progress, memory graphs, and triage DLQ incidents in real time.

---

## 🏗️ System Architecture

XIOPATH is divided into three core subsystems:

1. **The Backend (FastAPI)** `[./api, ./core]`
   * **API Layer:** Handles authentication (JWT), dashboard routes, session management, and DLQ.
   * **WebSocket Manager:** Real-time bi-directional streaming between the dashboard, extension, and remote workers.
   * **Core Engine:** Manages the agent loop, memory insertion/retrieval, plugin management, and LLM orchestration.
   * **Database:** SQLite for transactional data (Users, Sessions, Tasks) and ChromaDB for vector memory.

2. **The Frontend (React + Vite + Zustand)** `[./frontend]`
   * **Admin Dashboard:** Monitors live worker telemetry, memory stats, and system health.
   * **Client Dashboard:** Interface for end-users to launch workflows and track execution status.
   * **Global State:** Managed via Zustand for lightweight, reactive WebSocket event handling.

3. **The Extension (Manifest V3)** `[./frontend_extension]`
   * **Content Script:** Injects the DOM inspector overlay, preventing washout via CSS pseudo-elements. Captures bounding boxes and locators securely.
   * **Side Panel:** The user interface for recording intents, managing the workflow DAG, and handling HITL requests.

---

## 🛠️ Tech Stack

* **Backend:** Python 3.10+, FastAPI, SQLAlchemy, ChromaDB, Playwright, Uvicorn, WebSockets.
* **Frontend:** React 18, Vite, Zustand, TailwindCSS / Custom CSS Design Tokens, Lucide Icons.
* **Extension:** Chrome Extensions API (Manifest V3), Side Panel API, Vanilla JS.
* **AI/LLM:** Google Gemini Integration (via API), extensible for local models.

---

## ⚙️ Getting Started

### Prerequisites
* Python 3.10+
* Node.js 18+ & npm
* Chrome Browser

### 1. Environment Setup

Copy the example environment file and fill in your secrets (specifically the JWT Secret and Gemini API Key):
```bash
cp .env.example .env
```
*(Generate a secure JWT secret: `python -c "import secrets; print(secrets.token_urlsafe(32))"`)*

### 2. Backend Initialization
```bash
# Create and activate virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start the FastAPI server (Runs on port 8000)
python3 -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Frontend Initialization
```bash
cd frontend

# Install dependencies
npm install

# Start the development server (Runs on port 5173)
npm run dev
```

### 4. Extension Installation
1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer Mode** (top right corner).
3. Click **Load unpacked**.
4. Select the `frontend_extension` folder located in the project root.
5. Click the XIOPATH icon in the extension bar to open the Side Panel.

---

## 🛡️ Security & Privacy

* **Zero Credentials in Code:** All keys and sensitive configurations are managed through `.env` and the encrypted `VaultManager`.
* **JWT Authentication:** Strict Role-Based Access Control (RBAC) separating `admin` and `client` privileges.
* **PII Scrubbing:** The core engine includes a `pii_scrubber.py` module to sanitize DOM snapshots before sending them to external LLMs.

---

## 🤝 Contributing

This is a private repository. If you are an authorized contributor, please ensure you use the `scripts/purge_git_secrets.sh` utility before committing to prevent accidental leakage of vault keys or environment variables.

---
*Developed by KARMA RETURNS | 2026*
