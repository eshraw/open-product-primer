## ADDED Requirements

### Requirement: oprim migrate SHALL fold notes, criteria contracts and reviews into bet files losslessly
When a workspace has `oprim/notes/`, any bet `criteria.yaml`, or `oprim/reviews/`, `oprim migrate` SHALL convert them: each `NOTE-NNN` becomes a new bet with `status: exploring`, the next free `BET-NNN` ID (assigned in NOTE ID order), its title, and its body under `## Why now` (the note's tags kept as a `- Tags:` line under `## Notes`); each bet's `criteria.yaml` `metrics:` list becomes that bet's `outcomes:` frontmatter block, entry for entry; each `oprim/reviews/YYYY-MM-DD-BET-NNN-*.md` becomes a `### YYYY-MM-DD KPI review` entry under the bet's `## Outcome` section, in date order. Every `NOTE-NNN` reference in a bet's body, a note's `Bets:` line or a `<source>:NOTE-NNN` reference in this workspace SHALL be rewritten to the new BET ID. The emptied `oprim/notes/` and `oprim/reviews/` directories and the converted `criteria.yaml` files SHALL be removed.

#### Scenario: Note becomes an exploring bet
- **GIVEN** the highest bet ID is BET-096 and `oprim/notes/` holds NOTE-001 and NOTE-002
- **WHEN** `oprim migrate` runs
- **THEN** NOTE-001 becomes `oprim/bets/BET-097-<slug>/bet.md` and NOTE-002 becomes BET-098, both with `status: exploring` and the note body under `## Why now`
- **AND** a bet whose `## Links` named NOTE-002 now names BET-098

#### Scenario: criteria.yaml becomes the outcomes block
- **WHEN** `oprim/bets/BET-030-foo/criteria.yaml` has two metrics and `oprim migrate` runs
- **THEN** BET-030's frontmatter has an `outcomes:` list equal to those two metrics, and `criteria.yaml` is gone

#### Scenario: Review becomes an Outcome entry
- **WHEN** `oprim/reviews/2026-03-01-BET-030-kpi.md` exists and `oprim migrate` runs
- **THEN** BET-030's `bet.md` (open or closed) has a `### 2026-03-01 KPI review` entry under `## Outcome` holding the review's body

### Requirement: The notes/criteria/reviews migration SHALL verify its plan and write nothing on mismatch
`oprim migrate` SHALL build the whole conversion in memory and verify it before writing: every note, metric and review appears exactly once in the result; every converted bet's existing frontmatter keys and body text are unchanged apart from the added `outcomes:` block, the `## Outcome` entries and rewritten NOTE references; no NOTE reference is left unresolved. A review naming a bet that does not exist, an unparseable `criteria.yaml`, or a bet with both `criteria.yaml` and an `outcomes:` block SHALL be reported as a problem, and no file SHALL be written while any problem remains.

#### Scenario: Review for an unknown bet
- **WHEN** `oprim/reviews/2026-03-01-BET-404-kpi.md` names a bet that does not exist
- **THEN** `oprim migrate` reports the orphan review, writes nothing and exits non-zero

#### Scenario: Re-running after success
- **WHEN** `oprim migrate` runs on a workspace that has no `oprim/notes/`, no `criteria.yaml` and no `oprim/reviews/`
- **THEN** it reports nothing to migrate and changes no file

### Requirement: doctor and validate SHALL point legacy notes, criteria and reviews at oprim migrate
When `oprim/notes/`, a bet `criteria.yaml` or `oprim/reviews/` exists locally, `oprim doctor` and `oprim validate` SHALL report a required failure naming the paths and telling the user to run `oprim migrate`.

#### Scenario: Leftover criteria.yaml
- **WHEN** `oprim/bets/BET-030-foo/criteria.yaml` exists and `oprim validate` runs
- **THEN** it reports a required failure naming that file and `oprim migrate`, and exits non-zero
