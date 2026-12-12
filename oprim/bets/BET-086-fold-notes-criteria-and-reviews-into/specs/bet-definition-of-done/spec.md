## MODIFIED Requirements

### Requirement: validate SHALL flag a promoted bet that has no criteria contract
For each open bet under `oprim/bets/` (excluding `_closed/`) whose `bet.md` `## Links` section contains an `OpenSpec change:` entry that is not the placeholder value ("to be filled when promoted") or a `Spec (delta):` entry, `oprim validate` SHALL check that its frontmatter holds a non-empty `outcomes:` block. If absent or empty, `oprim validate` SHALL emit a check with `required: true` under `--strict`. A `criteria.yaml` file SHALL NOT satisfy the check.

#### Scenario: Promoted bet without outcomes
- **WHEN** `oprim validate --strict` runs and `oprim/bets/BET-030-foo/bet.md` links an OpenSpec change or a spec delta but has no `outcomes:` frontmatter
- **THEN** validate reports a failing check named `bet: BET-030 promoted without outcomes` and, under `--strict`, this contributes to a non-zero exit code

#### Scenario: Promoted bet with outcomes
- **WHEN** `oprim validate` runs and a promoted bet's frontmatter has a non-empty `outcomes:` list
- **THEN** no missing-outcomes check is reported for that bet

#### Scenario: Un-promoted bet is not checked
- **WHEN** `oprim validate` runs and a bet's `bet.md` `## Links` section has neither a non-placeholder `OpenSpec change:` nor a `Spec (delta):` entry
- **THEN** no missing-outcomes check is reported for that bet
