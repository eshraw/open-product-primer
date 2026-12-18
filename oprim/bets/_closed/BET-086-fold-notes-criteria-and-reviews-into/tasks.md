# BET-086 tasks

## 1. Bet state: exploring status and outcomes key
- [x] 1.1 `lib/bets.ts`: add `exploring` to the status enum; lane/rank required only for `decided`; lane/rank on exploring → non-required stale warning
- [x] 1.2 `lib/bets.ts`: allow an `outcomes:` frontmatter key and validate each entry (`id`, `name`, `baseline`, `target`, `timeframe`, `source.type ∈ amplitude|bigquery`)
- [x] 1.3 Exclude exploring bets from `computeBoard()` and WIP; keep them in `nextBetId()`, `resolveBetDir()`, `openBlockers()`
- [x] 1.4 Required check: `decided` bet with missing/placeholder kill criterion (placeholder text taken from `workflows/bet.template.md`)
- [x] 1.5 Tests for 1.1–1.4 (temp-dir fixtures)

## 2. ovw / list / show
- [x] 2.1 `oprim ovw`: `EXPLORING` section after the lanes, omitted when empty
- [x] 2.2 `oprim list`: drop `--notes`; status column shows `exploring`
- [x] 2.3 `oprim show`: drop `NOTE-` dispatch; `NOTE-` ID → "notes are now exploring bets, run oprim migrate", non-zero exit
- [x] 2.4 Tests

## 3. Measurement from outcomes:
- [x] 3.1 `lib/measure.ts`: load metrics from `bet.md` frontmatter `outcomes:` instead of `criteria.yaml`; no outcomes → report and exit non-zero
- [x] 3.2 Resolve bet dirs via `resolveBetDir()` (open + closed), not a `primer/` path
- [x] 3.3 Port the existing measure tests to an `outcomes:` fixture; confirm they pass before deleting the `criteria.yaml` loader (kill-criterion check)
- [x] 3.4 `lib/validate-checks.ts` `checkBetDefinitionOfDone()`: promoted (OpenSpec change or `Spec (delta):`) bet needs non-empty `outcomes:`; rename check to `promoted without outcomes`
- [x] 3.5 `doctor.ts` / `portfolio/view.ts` / `portfolio/render.ts`: replace `criteria.yaml` existence checks with `outcomes:` presence

## 4. Cross-product references
- [x] 4.1 `lib/portfolio/refs.ts`: drop `NOTE` from `parseRef()` grammar and resolver; `<source>:NOTE-NNN` → non-required "unsupported" warning
- [x] 4.2 Report a bet ref's state as its frontmatter `status` (incl. `exploring`)
- [x] 4.3 Tests

## 5. Migration
- [x] 5.1 `planNotesMigration()`: notes → exploring bets (new IDs in NOTE order, body → `## Why now`, tags → `## Notes`), `criteria.yaml` → `outcomes:`, reviews → `## Outcome` entries in date order (open or closed bet), NOTE-ref rewrite
- [x] 5.2 Verification: each note/metric/review exactly once; existing bet text changes only by additions and ref rewrites; no unresolved NOTE ref
- [x] 5.3 Problems: orphan review, unparseable `criteria.yaml`, bet with both `criteria.yaml` and `outcomes:` → write nothing
- [x] 5.4 `applyNotesMigration()`; wire into `commands/migrate.ts` after v3→v4; idempotent no-op
- [x] 5.5 Required doctor/validate failure for leftover `oprim/notes/`, `criteria.yaml`, `oprim/reviews/` pointing at `oprim migrate`
- [x] 5.6 Tests, including a round-trip fixture with notes, criteria and reviews
- [x] 5.7 Run `oprim migrate` on this repo (4 notes) and on `examples/`

## 6. Workflows and templates
- [x] 6.1 `workflows/bet.*`: exploring option; empty `## Outcome` section; kill criterion required to decide
- [x] 6.2 `workflows/criteria.*`: write the `outcomes:` frontmatter block, never `criteria.yaml`
- [x] 6.3 `workflows/review.*`: append a dated entry under `## Outcome`; offer `measurements/run-*.yaml` actuals as defaults
- [x] 6.4 `workflows/promote.*`: BET-only; refuse exploring bets; NOTE- prefix → retired message
- [x] 6.5 Remove `workflows/note.*` and its install entry; add tombstone cleanup for installed note skills/commands in `install-agent.ts`
- [x] 6.6 `lib/templates.ts` / `init`: stop scaffolding `oprim/notes/`, `oprim/reviews/`, `templates/criteria.yaml`; optional `oprim/inbox.md`
- [x] 6.7 `oprim update` re-renders; skill-drift tests pass

## 7. Docs
- [x] 7.1 Update CLAUDE.md architecture notes (`lib/bets.ts` status enum, outcomes key, migrate, measure)
