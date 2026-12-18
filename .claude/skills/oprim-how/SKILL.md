---
name: oprim-how
description: Specify how a decided bet gets built. Write a capability spec delta (RFC 2119 requirements, Gherkin scenarios, invariants) with design.md and tasks.md, or promote a bet into an OpenSpec change. Runs only against an open, decided bet.
---

Use this skill for the **what and how** side of a decided bet: spec deltas, invariants, design, tasks, and promotion to OpenSpec. Why, order and outcomes belong to `oprim-why`.

## Before you act
1. **Read `oprim/config.yaml`.**
   - **`integrations.spec_framework`:**
     - `native`: write oprim spec deltas.
     - `openspec`: promote into an OpenSpec change.
     - `none`: there are no specs. Add `- Spec: none (no speccing framework configured)` to the bet's `## Links` and stop.
   - **`mode: portfolio`**: stop. A portfolio holds no specs.
   - **Rules**: apply `rules.how`, or the older `rules.spec`/`rules.promote`. A string is extra guidance. `ask_first: true` means asking about assumptions before drafting.
2. **Resolve the bet.** It must be open, at `oprim/bets/BET-NNN[-<slug>]/`, with `status: decided`. If it is `exploring`, refuse: it must be decided first through `oprim-why`, which needs a filled-in kill criterion. Change no file. A closed bet can't be specced.
3. **Surface related PDRs.** Pick 3–10 distinctive keywords. For each `oprim/decisions/PDR-*.md`, check its filename and first 25 lines. List matches as `PDR-NNN: <title> — <Status>`. Say nothing if none match.

## Then
Follow [reference.md](reference.md): **Spec delta** (native) or **Promote to OpenSpec** (openspec).

Ask one question at a time, using your agent's question tool if it has one.

**Never write code that violates an invariant.** If one is in the way, stop and propose a spec delta instead. Removing or weakening an invariant is a 1-way door that needs a recorded reason (PDR-004).

## Tools
This skill works with file reads and writes alone. If the `oprim` MCP server is available, use its `validate` tool, or `oprim validate` in a shell, to check the result.
