## ADDED Requirements

### Rule: INV-SPECAUTH-01 The spec skill never removes or weakens an invariant without a recorded reason
- enforced-by: oprim validate (invariant removal check); manual review for MODIFIED weakening
- source: PDR-004

### Requirement: The spec skill SHALL load invariants before scenarios and capture invariants touched
`oprim-spec` SHALL read the `## Invariants` of the target capability (and `_system`) before drafting requirements, ask which invariants the bet adds, modifies or removes, write them as `### Rule:` blocks in the delta, and record an `Invariants touched:` line in the bet's `design.md`. It SHOULD keep a capability to 3–7 invariants and add them only when a bet touches the capability.

#### Scenario: Removing an invariant
- **GIVEN** the user wants to remove `INV-FOO-01`
- **WHEN** `oprim-spec` writes the delta
- **THEN** it asks for the reason, records it in `bet.md` with the ID, and marks the bet a 1-way door

### Requirement: Generated tasks SHALL tell the implementing agent never to violate an invariant
The `tasks.md` that `oprim-spec` drafts SHALL start with a task to read the invariants of every touched capability, never write code that violates one, and propose a spec delta instead.

#### Scenario: First spec pass for a bet
- **WHEN** `oprim-spec` drafts `tasks.md`
- **THEN** its first section is `## 0. Before writing code`, holding the invariant task
