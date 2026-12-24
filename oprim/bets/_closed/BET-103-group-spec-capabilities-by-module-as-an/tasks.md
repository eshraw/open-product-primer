# BET-103 tasks

## 0. Before writing code
- [x] 0.1 Read the `## Invariants` of every capability this bet touches (and `_system`). Never write code that violates one; if one is in the way, stop and propose a spec delta instead (PDR-004).

## 1. Layout (`lib/spec-layout.ts`)
- [x] 1.1 `readSpecLayout()` and the unknown-value check
- [x] 1.2 `listCapabilities()`: names with `/`, and problems for nested-in-flat, both, too deep, `spec.md` directly in `specs/`, `_system` as a module
- [x] 1.3 `placementProblem()` for a delta against current truth
- [x] 1.4 `setSpecLayout()` in `config-merge.ts`: text edit for an absent, empty or existing `specs:` block
- [x] 1.5 Tests in `spec-layout.test.ts`, naming INV-SPECDIR-01 and INV-SPECDIR-02

## 2. Use the shared listing
- [x] 2.1 `validate-checks.ts`: every scan, plus a check that reports layout and placement problems as required
- [x] 2.2 `spec-delta.ts`: `findCrossBetConflicts()`
- [x] 2.3 `bet-ops.ts`: close as done refuses on a layout or placement problem; close as killed does not
- [x] 2.4 `commands/validate.ts`: `--diff` prints the problem and exits non-zero
- [x] 2.5 `migrate-specs.ts`
- [x] 2.6 Tests: a module capability through validate, diff, conflict and close; a flat workspace's checks unchanged

## 3. Turning it on
- [x] 3.1 `--modules` on `init` and `update`; refuse before writing for a portfolio, a non-native framework or a missing config
- [x] 3.2 `init --advanced` asks, default no, only when native and not already set
- [x] 3.3 Tests: no prompt without `--advanced`, plain `update` adds no key, refusals write nothing

## 4. Claude mods
- [x] 4.1 Both spec-delta mods match a module path and report that capability only
- [x] 4.2 Tests for the path match

## 5. Skills and docs
- [x] 5.1 `oprim-how`: read the layout, ask for the module, load the module's `_system`, offer the README, moving a capability
- [x] 5.2 `oprim-why`: by-hand close steps use the same paths and refusals
- [x] 5.3 Refresh installed copies and snapshots; update CLAUDE.md and the CLI README
- [x] 5.4 `npm run build`, `npm test`, `oprim validate` clean on this repo; rerun the nested-delta reproduction in both layouts
