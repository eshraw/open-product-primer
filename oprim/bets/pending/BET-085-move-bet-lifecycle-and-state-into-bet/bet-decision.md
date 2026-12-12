# Decision: BET-085 Move bet lifecycle and state into bet frontmatter
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Decision: Build now
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-01-15

## Door type
- [ ] 2-way door (reversible — safe to try, easy to undo)
- [x] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Low — drift and reconcile are known pain in this repo.
- **Usability risk**: Medium — users must learn the frontmatter fields instead of a board file.
- **Feasibility risk**: Medium — ordering and dependency semantics from sequence.yaml have to survive per bet; the v3 migration has to be lossless.
- **Business viability risk**: Low — open source, no revenue impact.

## Why now
- State lives in four places (bet file, folder, `sequence.yaml`, generated views). That causes drift, and reconcile, the drift hooks and half of doctor exist only to catch it.
- Scope: `status`, `lane`, `rank` and `blocked_by` in `bet.md` frontmatter. Drop `pending/`; keep `bets/_closed/` as the only folder move. Remove `sequence.yaml`, `sequence-view.md` and `decisions-view.md`. The board becomes a computed view. Frontmatter becomes mandatory (remove the OKF toggle). Migration from v3 included.
- Capabilities: bet-authoring, sequencing-board, bet-archiving, project-migration.

## Alternatives considered
- Keep sequence.yaml as the single source of order and drop it from bet files — rejected: still two places to edit when creating or closing a bet.
- Keep generated views, committed — rejected: a second copy that drifts (PDR-003).

## Expected outcomes
- Files edited to create, prioritize or close a bet: up to 4 today → exactly 1 (plus the `_closed/` move on close), by the v4 release.
- The board drift checks (`sequence.yaml` parsing, dangling `unlocks`, "not on board", view regeneration) are removed. `oprim-reconcile` loses its board/path checks here; removing it entirely moves to BET-086, because its remaining PDR, criteria and review link checks guard artifact types that 086 folds into `bet.md`.

## Kill criteria / rollback trigger
- Ordering or dependency info can't be expressed per bet without losing what `sequence.yaml` gave → stop, keep `sequence.yaml` for order only.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: None (native specs)
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/bet-archiving/spec.md
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/bet-authoring/spec.md
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/bet-pending-lifecycle/spec.md
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/decisions-view-scaffold/spec.md
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/doctor-sequence-integrity/spec.md
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/okf-frontmatter/spec.md
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/project-migration/spec.md
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/sequence-view-scaffold/spec.md
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/sequencing-board/spec.md
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/sequencing-lifecycle-hooks/spec.md
- Spec (delta): oprim/bets/pending/BET-085-move-bet-lifecycle-and-state-into-bet/specs/sequencing-view/spec.md
- Design: design.md · Tasks: tasks.md

## Notes
- 1-way door: format change. Needs a migration from v3; removing reconcile and the drift checks must be justified here (PDR-004 spirit).
- Promoted 2026-12-12. Format decisions taken with the owner: `status: decided|done|killed` replaces `- Decision:`; sparse integer `rank`; OKF dropped entirely; migration via `oprim migrate` (verify, then write). See design.md.
