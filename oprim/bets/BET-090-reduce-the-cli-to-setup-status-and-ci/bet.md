---
status: decided
lane: now
rank: 10
blocked_by: [BET-085]
outcomes:
  - id: visible_cli_commands
    name: "Commands listed in oprim --help"
    baseline: 13
    target: 6
    timeframe: "at the release that ships BET-090"
    launch_date: null
    source:
      type: manual
    segment: null
---
# Decision: BET-090 Reduce the CLI to setup, status and CI
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-04-01

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Low — the CLI isn't the daily interface.
- **Usability risk**: Low — fewer, clearer commands.
- **Feasibility risk**: Low — merges existing code.
- **Business viability risk**: Low — no revenue impact.

## Why now
- The CLI isn't the daily interface. Overlapping commands add surface area.
- Scope: keep `init`, `status [ID]`, `validate [--ci]`, `update`. Merge doctor into validate. Merge ovw, list and show into status. Fold migrate into init. `status` shows the board, overdue review dates and open bets with no outcome.

## Alternatives considered
- Keep all commands as aliases — rejected: surface area stays in docs and tests.

## Expected outcomes
- Commands listed in `oprim --help`: 13 → 6 at the release that ships this bet (init, update, status, validate, measure, context; `mcp` hidden). Reaching ≤ 4 waits on BET-093 (measure) and a later bet for context. Every surviving command shares its core library with MCP.

## Kill criteria / rollback trigger
- n/a.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/cli-surface/spec.md
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/list-show-status-commands/spec.md
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/oprim-ovw-command/spec.md
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/portfolio-overview/spec.md
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/project-migration/spec.md
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/validate-command/spec.md
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/claude-mods/spec.md
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/bet-discovery/spec.md
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/doctor-archived-bet-exclusion/spec.md
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/measurement-execution/spec.md
- Spec (delta): oprim/bets/BET-090-reduce-the-cli-to-setup-status-and-ci/specs/sequencing-board-hyperlinks/spec.md

## Notes
- Blocked by BET-085.
- 2026-12-13: `mcp` stays as a hidden command; `measure` and `context` stay until their own bets (BET-093); `claude-mods` folds into `update` via `claude_mods:`. Visible commands: 6.
- 2026-12-13: added `source.type: manual` for outcomes no analytics source can measure (this bet's command count); `measure` reports it as pending.
