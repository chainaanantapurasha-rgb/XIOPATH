# AI Agent Continuation Guide

Before modifying this repository, read these files in order:

1. [`PROGRESS.md`](PROGRESS.md) — current state, latest handoff, verification history, and next action.
2. [`TODO.md`](TODO.md) — ordered executable remediation checklist.
3. [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md) — evidence baseline, target state, acceptance gates, and delivery constraints.
4. Existing architecture and subsystem documentation relevant to the selected task, including `ARCHITECTURE.md`, `SWARM_GUIDE.md`, `docs/API_GUIDE.md`, and subsystem README files.

## Required workflow

- Inspect the current branch, working tree, and recent history before editing. Preserve unrelated work.
- Work milestones in the order listed in `TODO.md`; **Secure Identity and Authorization** is currently active.
- Verify findings against current code before changing behavior. Add exact evidence paths to the progress log.
- Implement the smallest deployable slice and include security-negative tests.
- Never mark a TODO complete without recording exact verification commands/results in `PROGRESS.md`.
- If a command cannot run, record it as unavailable with the reason; do not report it as passing.
- Every auth or schema change requires compatibility, migration, rollback, and operator-verification notes.
- Backend authorization is authoritative. Frontend role/capability checks are presentation only.
- Every tenant-bearing query must be explicitly scoped by the authenticated tenant/owner.
- Never log tokens, passwords, secret values, captured sensitive fields, or plaintext vault data.
- Do not begin cosmetic redesign or advanced autonomous features until remediation milestones 1–4 are complete.

## Documentation update requirement

At the end of every remediation slice:

1. Check only genuinely completed items in `TODO.md`.
2. Add newly discovered work under the appropriate milestone.
3. Append a dated entry to `PROGRESS.md` with scope, files, verification, compatibility/migration/rollback, residual risk, and next action.
4. Update `docs/SECURITY_AUDIT.md` only when evidence, risk, target state, or acceptance criteria materially change.

Milestone 1 was reported complete by a previous handoff, but its artifacts still require explicit verification. Treat that verification as the first startup task before relying on its safety net.
