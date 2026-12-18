---
status: done
blocked_by: []
---
# Decision: BET-087 Add invariants to the spec workflow
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-02-15

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Medium — untested whether agents respect invariants more than scenarios.
- **Usability risk**: Medium — authors must learn `Rule:` blocks and `enforced-by`.
- **Feasibility risk**: Low — Gherkin `Rule:` is standard; validate already parses deltas.
- **Business viability risk**: Low — no revenue impact.

## Why now
- Scenarios are examples. Agents overfit to them and break the cases in between. Invariants state what must never break.
- Scope: invariants are `### Rule: INV-<CAP>-NN <statement>` blocks in a capability's `spec.md` (Gherkin `Rule:` semantics, markdown syntax), with a `- enforced-by:` line and an optional `- source: PDR-xxx` line. Current truth lists them under `## Invariants`, above `## Requirements`. Cross-capability invariants go in `oprim/specs/_system/spec.md`. Deltas can ADD or MODIFY invariants; REMOVE or weaken requires a stated reason (PDR-004). `design.md` gets an "Invariants touched" line. `validate` flags invariants with no `enforced-by` and open bets that modify the same invariant. Skill rule: never write code that violates an invariant; propose a delta instead. Guideline: 3–7 per capability, added only when a bet touches the capability.
- Capabilities: spec-authoring, spec-delta, validate. Independent of the other v4 bets.

## Alternatives considered
- Rely on more scenarios — rejected: more examples still leave the cases in between.
- Free-text invariants in design.md — rejected: not checkable by validate.

## Expected outcomes
- Agents load invariants before scenarios; violations show up as proposed deltas, not silent workarounds.
- Invariants with an empty `enforced-by`: 0 flagged by `validate` in this repo after 3 bets touch a capability.

## Kill criteria / rollback trigger
- In practice invariants turn into restated scenarios, or `enforced-by` stays empty → drop the invariant layer.

## Links
- PDRs: PDR-002, PDR-003, PDR-004
- OpenSpec change: <to be filled when promoted>
- Spec (delta): oprim/bets/BET-087-add-invariants-to-the-spec-workflow/specs/current-truth-spec-format/spec.md
- Spec (delta): oprim/bets/BET-087-add-invariants-to-the-spec-workflow/specs/validate-command/spec.md
- Spec (delta): oprim/bets/BET-087-add-invariants-to-the-spec-workflow/specs/spec-delta-drift-detection/spec.md
- Spec (delta): oprim/bets/BET-087-add-invariants-to-the-spec-workflow/specs/cross-bet-conflict-detection/spec.md
- Spec (delta): oprim/bets/BET-087-add-invariants-to-the-spec-workflow/specs/spec-authoring/spec.md
