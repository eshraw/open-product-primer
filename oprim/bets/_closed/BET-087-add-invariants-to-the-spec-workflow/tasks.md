# BET-087 tasks

## 0. Before writing code
- [x] 0.1 Read the `## Invariants` of every capability this bet touches (none exist yet). Never write code that violates one; propose a spec delta instead (PDR-004).

## 1. Parse and fold invariants (`lib/spec-delta.ts`)
- [x] 1.1 Block parser splits on `### Requirement:` and `### Rule:`; blocks carry `kind` and rules are keyed by `INV-<TAG>-NN`
- [x] 1.2 `readCurrentTruth()` recognises `## Invariants`, collects rules from it (and from legacy/Requirements sections), and counts rule header lines for the fold guard
- [x] 1.3 `writeCurrentTruth()` emits `## Invariants` before `## Requirements` only when rules exist (byte-identical otherwise)
- [x] 1.4 `foldDelta()` applies ADDED/MODIFIED/REMOVED to rules by ID; null current truth with ADDED rules writes both sections
- [x] 1.5 `findCrossBetConflicts()` matches rules by ID within a capability
- [x] 1.6 Tests: parse, fold (add/modify/remove, reworded MODIFIED), guard, no-invariant byte-identity, conflict

## 2. validate checks (`lib/validate-checks.ts`)
- [x] 2.1 `checkSpecDeltaDrift()`: MODIFIED/REMOVED rule ID absent from current truth → required failure
- [x] 2.2 `checkInvariants()`: malformed `### Rule:` ID or duplicate ID → required; missing/placeholder `enforced-by` (current truth and open deltas' ADDED/MODIFIED) → non-required
- [x] 2.3 REMOVED invariant with no reason (ID absent from `bet.md` and from every PDR on its `- PDRs:` line) → required failure citing PDR-004
- [x] 2.4 Wire `checkInvariants()` into `validate` and `doctor`
- [x] 2.5 Tests for 2.1–2.3

## 3. Workflows
- [x] 3.1 `spec-authoring.template.md`: load invariants first; ask about invariants touched; `### Rule:` format; `_system`; REMOVE/weaken needs a reason + 1-way door; `Invariants touched:` line in `design.md`; task 0 in `tasks.md`
- [x] 3.2 `archive.template.md` + `archive.inline.md`: fold `### Rule:` blocks by ID into `## Invariants`
- [x] 3.3 `oprim update` to re-render installed skills (repo + `examples/`)

## 4. Docs and dogfood
- [x] 4.1 CLAUDE.md / README: invariant format and the new check
- [x] 4.2 Add invariants (with real `enforced-by`) for the capabilities this bet touches, via its deltas
- [x] 4.3 `npm test`, `npm run build`, `oprim validate` clean on this repo
