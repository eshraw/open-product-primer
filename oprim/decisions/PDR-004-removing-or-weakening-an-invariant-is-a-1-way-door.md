# PDR-004: Removing or weakening an invariant is a 1-way door

## Status
Proposed

## Context
v4 adds invariants to specs: Gherkin `Rule:` blocks (`INV-<CAP>-NN`) that state what must never break, as opposed to scenarios, which are examples. Agents overfit to scenarios and quietly break the cases in between; when an invariant is in the way, the easy path is to edit it away. Adding or tightening an invariant is cheap to undo, but loosening one can let behaviour ship that is hard to pull back.

## Decision
A spec delta that REMOVEs an invariant, or MODIFIEs it so that it allows more, is a 1-way door. It needs an explicit reason in the bet's `bet.md` or in a linked PDR. Adding or tightening an invariant stays a 2-way door. Agents never write code that violates an invariant; they propose a delta instead, and that delta follows this rule.

## Alternatives considered
- Treat all invariant changes alike — rejected: tightening is low risk, and gating it would discourage adding invariants.
- Forbid removing invariants — rejected: invariants can be wrong; the goal is a visible decision, not a freeze.

## Consequences
- Positive: violations show up as decisions instead of silent workarounds; the reason is recorded next to the why.
- Trade-offs: "weakening" takes judgement; `validate` can catch REMOVE mechanically but MODIFY needs the author or reviewer to classify it.
- Follow-ups: the invariants bet (Bet 3 in the v4 brief) implements the check and the skill rule.

## Evidence
oprim v4 simplification brief (2026-12-12).

## Related
- Bets: v4 Bet 3 — invariants in the spec workflow
- OpenSpec: None
- Supersedes: None
