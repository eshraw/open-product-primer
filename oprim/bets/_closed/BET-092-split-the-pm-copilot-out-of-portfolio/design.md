# Design: BET-092 Split the PM copilot out of portfolio mode

Invariants touched: INV-PM-01, INV-PM-02, INV-PM-03 (added); INV-SKILLS-02, INV-SKILLS-04, INV-CLI-01, INV-CLI-04 (kept, re-checked)

## Approach
A second package in the monorepo, `packages/pm/` → `@open-product-primer/pm`, bin `oprim-pm` (`init`, `update`).

| Moves to `packages/pm/` | Stays in core |
|---|---|
| `src/workflows/` (8 PM-loop + 3 persona schema/template pairs) | `oprim-why`, `oprim-how`, `oprim-portfolio` skills |
| `lib/workflow-schema.ts`, `workflow-renderer.ts`, `workflow-rules.ts` | objectives, delegation, portfolio view, WIP, refs |
| PM-loop skill + persona install from `install-agent.ts` | Claude mods (`claude-mods.ts`, `claude_mods:`): they are spec checks, not PM workflows |
| `STATE.md`/`inbox.md`/`wiki/`/`outputs/` scaffold → `pm/` | `outputs/handoffs/` (written by `oprim-portfolio` delegate) |
| `pm-workflows`, `pm-comms-personas`, `workflow-schema` tests | |

The copilot mirrors the core's nine-entry agent table, detection markers and `mode:` reader in `packages/pm/src/lib/workspace.ts`. A test imports `packages/cli/src` directly and fails if the two drift. (Planned: a runtime dependency on the core package via an `./agents` export. Dropped: the repo has no npm workspaces, so the dependency would resolve to the published core during development, and it would pull the core's BigQuery and MCP dependencies into every copilot install.)

## Key decisions
- **Monorepo package, not a Claude plugin.** The copilot is installed into all nine agents today; a Claude-only plugin would drop eight.
- **Claude mods stay in core.** They guard the decision model (spec drift, cross-bet conflicts). This narrows the bet's "Why now" scope.
- **Upgrades leave copilot files in place.** Core stops installing them but never deletes them (INV-PM-01); `validate` gives one non-required hint. Removing them would break current portfolio users with no warning, the bet's kill criterion.
- **Copilot works in product mode too.** Mode only sets the ask-first default. This is new reach, not a requirement of the split.
- **Root personal files move only on request** (`--adopt-root-files`), with a plan that writes nothing on conflict, same pattern as INV-CLI-03.
- **`workflow-schema` loses `modes:`.** With only copilot workflows left, every one is installed; mode filtering is gone.

## Alternatives
- Claude Code plugin only: rejected, agent coverage.
- Static skills folder with no installer: rejected, no ask-first rendering, no persona install.
- Keep the copilot in core behind a flag: the kill-criterion fallback.

## Risks
- Release: release-please and the publish job only know `packages/cli`. Needs a second package entry and publish step.
- PDR-001 §6 says `init --mode portfolio` scaffolds `STATE.md`/`inbox.md`/`wiki/`/`outputs/`. Amend it (it is still Proposed) to point at the copilot's `pm/`.
- `pm-daily-workflows`/`pm-comms-workflows` current truth name root files; the `pm-copilot` requirement reads them as relative to `pm/` rather than rewriting both specs.
- CI: the core's pack check expected `dist/workflows/archive.template.md`, retired in BET-089; it now checks a skill file and fails if `dist/workflows/` is packed.
