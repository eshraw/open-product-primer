# PDR-005: Native specs are the default

## Status
Accepted

## Context
oprim can own the how in two ways: its own spec deltas folded into `oprim/specs/` (native), or a promotion into an external spec framework (OpenSpec). BET-096 asked whether native specs earn their maintenance cost or whether oprim should delegate the how to OpenSpec only. Running oprim plus a second tool means two installs, two file formats and a promote step between them; a team that only runs oprim should get the full why → how → close loop. This repo itself has run on native specs (no `openspec/` directory, 21 closed bets with a native `Spec (delta):`), and invariants (BET-087, PDR-004) only exist in the native format.

## Decision
- Native specs are the default speccing framework. A workspace with no `integrations.spec_framework` is treated as `native`, by `oprim init` and `oprim update` alike, without a prompt; OpenSpec is chosen only when the config already enables it or the user picks it.
- External spec frameworks stay supported: when one is configured, `oprim-how` promotes the bet into it instead of writing native deltas. oprim never requires one.
- A portfolio workspace keeps `spec_framework: none` (PDR-001).

## Alternatives considered
- OpenSpec only — rejected: makes every team install and learn a second tool, and drops invariants matched by ID, cross-bet conflict detection and fold-on-close.
- Native only — rejected: teams already on OpenSpec would lose their workflow; supporting both costs one branch in `oprim-how`.
- Keep `none` as the fallback for old workspaces on `oprim update` — rejected: silently removes the how side from a workspace that never chose it.

## Consequences
- Positive: one tool covers the whole loop out of the box; native-only features (invariants, conflict checks, `validate --diff`) are available by default.
- Trade-offs: oprim keeps maintaining `spec-delta.ts` and the spec checks; an older workspace without `spec_framework` gets `native` written on its next `oprim update`.
- Follow-ups: supporting another external framework (beyond OpenSpec) would need a generic promote step — a new bet if wanted.

## Evidence
BET-096 discovery (2026-12-13): this repo's own usage and the owner's decision that a single tool is easier to adopt than oprim + OpenSpec.

## Related
- Bets: BET-096
- OpenSpec: None
- Supersedes: None
