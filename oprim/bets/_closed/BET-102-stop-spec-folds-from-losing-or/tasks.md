# BET-102 tasks

## 0. Before writing code
- [x] 0.1 Read the `## Invariants` of every capability this bet touches (and `_system`). Never write code that violates one; if one is in the way, stop and propose a spec delta instead (PDR-004).

## 1. Identity (`lib/spec-delta.ts`)
- [x] 1.1 Add `parseRequirementId()`; set `id` on requirement blocks; `blockKey()` uses it
- [x] 1.2 `readCurrentTruth()`: collapse duplicates only in legacy files (requirements by header text); keep and report them in canonical files
- [x] 1.3 `findCrossBetConflicts()` matches by identity; the check name still shows the header
- [x] 1.4 Tests: ID pattern (`SEA-01`, `SEA-01:`, `UTF-8`, `ISO-8601`), reworded MODIFIED, REMOVED by ID, conflict by ID, headers without an ID unchanged

## 2. Fold (`lib/spec-delta.ts`)
- [x] 2.1 Add `readDelta()`: preamble, merged sections, extra sections, text above the first block, unplaced headers; `parseDeltaBlocks()` uses it
- [x] 2.2 `foldDelta()` refuses: duplicates in current truth or the delta, ADDED that already exists, unplaced headers
- [x] 2.3 New capability: keep the delta's preamble and extra sections
- [x] 2.4 Existing capability: take a missing preamble; note each part left out
- [x] 2.5 Keep current truth's text between a section heading and its first block (`writeCurrentTruth()`, and the check in `migrate-specs.ts`)
- [x] 2.6 Return `unmatched` MODIFIED/REMOVED blocks
- [x] 2.7 Tests for 2.1–2.6, naming INV-SPECFMT-02, INV-SPECFMT-04 and INV-SPECFMT-05

## 3. validate (`lib/validate-checks.ts`, `commands/validate.ts`)
- [x] 3.1 `checkSpecDeltaDrift()` uses the shared identity and flags ADDED blocks that already exist
- [x] 3.2 Required failures for duplicate requirements (current truth and deltas) and unplaced delta headers; duplicate INV IDs are still reported once
- [x] 3.3 `--diff` prints notes and exits non-zero on a refusal or an unmatched block
- [x] 3.4 Tests for 3.1–3.3

## 4. Close (`lib/bet-ops.ts`)
- [x] 4.1 `planCloseBet()` turns `unmatched` into problems and fold notes into warnings
- [x] 4.2 Tests: an unmatched MODIFIED against an existing spec writes nothing; a dropped section is a warning

## 5. Skills and docs
- [x] 5.1 `skills/oprim-how/reference.md`: requirement IDs, title and Purpose in a new capability's delta
- [x] 5.2 `skills/oprim-why/reference.md`: by-hand fold steps match `foldDelta()`
- [x] 5.3 Refresh the installed skill copies; update CLAUDE.md
- [x] 5.4 `npm run build`, `npm test`, `oprim validate` clean on this repo; rerun the reproductions from the issues
