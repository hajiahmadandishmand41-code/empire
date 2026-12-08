# Empire repository instructions for GitHub Copilot

Read root `/AGENTS.md` and the nearest nested `AGENTS.md` before acting. These are the authoritative repository-specific requirements.

For coding tasks, load the Empire skill router under `.github/skills/empire-agent-router/SKILL.md`. Read its canonical body at `.agents/skills/empire-agent-router/SKILL.md`, then load only task-relevant canonical skills under `.agents/skills/`. Do not load every skill indiscriminately.

Repository-local instructions override generic upstream examples. In particular:
- Empire uses Spree `= 6.0.4`; do not upgrade it without explicit CEO authorization.
- Never edit or fork Spree core.
- Enforce seller ownership and authorization in the backend.
- Preserve money, ledger, idempotency and audit correctness.
- Do not merge to `main` or deploy production without explicit CEO approval.
- Report tests as PASS, FAIL, NOT RUN or BLOCKED with actual command evidence.
