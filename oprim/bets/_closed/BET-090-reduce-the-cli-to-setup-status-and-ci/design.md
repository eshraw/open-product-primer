# Design: BET-090 Reduce the CLI to setup, status and CI

Invariants touched: INV-CLI-01, INV-CLI-02, INV-CLI-03 (added); INV-VALIDATE-01, INV-MCP-03 (kept, re-checked)

## Approach
Merge, don't rewrite. Each retired command's logic moves into a `lib/` function that the surviving command calls. No check or migration step is reimplemented.

| Retired | Goes to | How |
|---|---|---|
| `doctor` | `validate` | Doctor-only checks move to `lib/health-checks.ts` and are appended in `runValidateChecks()`, so the MCP `validate` tool gets them too (INV-MCP-03) |
| `ovw` | `status` | `buildStatusModel()` gains `meta` (door/risk), `exploring` and `hygiene`; `ovw.ts` rendering helpers move into `commands/status.ts`; `--portfolio/--json/--write` move unchanged |
| `list` | `status` | Board + `EXPLORING` cover open bets. Closed bets and PDRs: `status <ID>`, or read the files (PDR-002) |
| `show` | `status <ID>` | `resolveArtifact()` moves to `lib/artifacts.ts` |
| `migrate` | `init` | `lib/upgrade.ts` `runUpgrade(root)`: primer rename → `planV4Migration` → `planFoldMigration` → `migrateLegacySpecs`; init calls it first and stops on problems |
| `claude-mods` | `update` | `update` applies `claude_mods:` from config with the existing `applyClaudeModsSelection(root, listed, installed)` |

`mcp` stays registered with `{ hidden: true }`. Retired names get a tiny `retiredCommand(name, hint)` stub (hidden, exits 1). It is a pointer, not an alias.

## Key decisions
- **Machine-local checks become `info`.** Credentials and OpenSpec/Graphify presence depend on the machine, not the checkout. As non-required checks they would make `--ci` fail on every runner. Shown, never counted.
- **`discovery.md` warning dropped.** It fired for almost every bet and nothing acts on it (bet-discovery, doctor-archived-bet-exclusion REMOVED). The template stays.
- **Advisory nudges dropped.** The bet scopes `status` to board + overdue reviews + bets with no outcome. The board-shape, door-type and risk nudges go with `ovw`. Door type and risk stay inline on now/next rows.
- **`--ci` added, `--strict` kept hidden.** Existing CI configs keep working. No new semantics.
- **Hygiene uses the shared code.** Overdue reviews use `bet-meta.ts` `Review date`. "No outcomes" applies to now and next bets only (2026-12-13: flagging the whole backlog was noise); DoD's promoted-only check stays in validate.

## Alternatives considered
- Keep retired commands as aliases: rejected in the bet (surface stays in docs and tests).
- Move `measure`/`context` under `status`/`update` now: deferred (user decision 2026-12-13). `measure` waits for BET-093.
- Rewrite every spec that says "doctor" as a MODIFIED delta: about 30 files of pure wording. The rename-rule requirement plus one mechanical pass at close keeps the delta reviewable.

## Risks
- `init` doing upgrades makes a routine re-run riskier. Mitigated by plan-verify-write per step, and nothing written when a step has problems (INV-CLI-03).
- `--ci` gets stricter for anyone who relied on doctor-only checks being invisible to validate. Hooks/agent-dir checks are non-required, so this only bites under `--ci`/`--strict`. Note it in the changelog.
- MCP `status` output gains fields (additive). The parity test is re-recorded on purpose.
- Docs drift: CLAUDE.md, README and the skills' `reference.md` name `doctor`/`ovw`/`migrate`. BET-095 owns the README. This bet fixes CLAUDE.md and the skills.
