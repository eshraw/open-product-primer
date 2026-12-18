# BET-087 design: invariants in the spec workflow

Invariants touched: none (this bet introduces the invariant layer; it ADDs INV-SPECFMT-*, INV-VALIDATE-* and INV-SPECAUTH-*)

## Goal
Scenarios are examples, and agents overfit to them. An invariant says what must never break. It sits in the same `spec.md` the agent already reads, above the examples, and `validate` can check it.

## Format (decided: Option A, markdown in `spec.md`)

```markdown
# <capability> Specification      ← optional preamble, unchanged

## Invariants

### Rule: INV-VALIDATE-01 validate never writes to oprim/
- enforced-by: packages/cli/src/__tests__/validate-command.test.ts
- source: PDR-002
<optional one-paragraph elaboration>

## Requirements

### Requirement: …
```

- **Identity is the ID**, not the header text: `INV-<TAG>-<NN>`, where TAG is uppercase letters, digits and hyphens, and NN is two or more digits. A delta can reword an invariant's statement and still MODIFY it by ID. Any `### Rule:` whose header does not start with a valid ID is a required failure.
- **`enforced-by`** names the test, check or hook that would catch a violation (a path, `oprim validate` check name, or `manual: <who/when>`). An empty value or a `<placeholder>` counts as missing.
- **`source`** is optional (`PDR-NNN`, `BET-NNN`).
- **`_system`** is the capability for cross-capability invariants (`oprim/specs/_system/spec.md`, tag `SYS`). It's the only capability slug allowed to start with `_`.
- **Deltas reuse the existing sections.** A `### Rule:` block may appear under `## ADDED/MODIFIED/REMOVED Requirements` next to `### Requirement:` blocks. There are no new delta headings to learn.
- **Canonical current truth** is preamble, then `## Invariants` (only when there is at least one), then `## Requirements`. `writeCurrentTruth()` always emits that order, so files without invariants stay byte-identical, and a fold puts invariants first automatically.

## Key decisions
1. **One block parser for both kinds.** `parseRequirementBlocks()` splits on `### Requirement:` *and* `### Rule:`. Today a `### Rule:` line would be silently swallowed into the previous requirement's body, and that is the bug to avoid. Blocks carry `kind: 'requirement' | 'rule'`; rules are keyed by ID.
2. **The fold guard counts both.** `foldDelta()` refuses when current truth has more `### Requirement:` + `### Rule:` lines than it parsed. Same rule as BET-083, wider net.
3. **PDR-004 is checked mechanically only for REMOVED.** A REMOVED invariant in an open bet's delta is a required failure unless the INV ID appears in the bet's `bet.md` or in a PDR listed on its `- PDRs:` line. Weakening via MODIFIED needs judgement, so it is a skill rule (record the reason, mark the door 1-way), not a check.
4. **Missing `enforced-by` is non-required.** It shows in `doctor`/`validate` and fails `--strict`, but doesn't block a default `validate`. The bet's kill criterion watches exactly this signal, so it must be visible without breaking every workspace that adds a draft invariant.
5. **Cross-bet overlap reuses `findCrossBetConflicts()`.** Rules are matched by ID within a capability, so two open bets touching `INV-X-01` show up as a conflict like overlapping requirement headers do.
6. **Drift reuses `checkSpecDeltaDrift()`.** A MODIFIED/REMOVED rule whose ID is not in current truth is a required failure.
7. **The agent rule lives where agents read it.** The `oprim-spec` skill loads invariants before scenarios, asks about invariants touched, writes the `Invariants touched:` line into `design.md`, and puts a first task in `tasks.md`: read the invariants of every touched capability; never write code that violates one; propose a delta instead. `/oprim:archive` folds `### Rule:` blocks with the same steps.

## Alternatives considered
- **Separate `.feature` files** were rejected: two spec file types, a second parser and fold path, and invariants split from the requirements they constrain (PDR-003).
- **`## ADDED Invariants` delta headings** were rejected: three more headings to learn, and drift/conflict code paths to duplicate.
- **Matching rules by full header text** was rejected: rewording an invariant would read as remove + add, which defeats the REMOVED check.

## Risks
- **Invariants become restated scenarios** (the kill criterion). The skill caps them at 3–7 per capability and asks "what must never happen?" rather than "what happens when…?".
- **`enforced-by` stays a free-text promise.** `validate` checks presence, not that the named test exists. A path check is a possible follow-up; it's deliberately left out here.
- **Old CLI versions reading new specs.** An older `foldDelta()` would treat `### Rule:` lines as part of the previous requirement. The workspace is the contract (PDR-002), so the release notes say to upgrade before archiving a bet that adds invariants.
