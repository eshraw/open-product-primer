## Requirements

### Requirement: oprim SHALL provide a migrate command to rename primer/ to oprim/
`oprim init` SHALL upgrade an existing workspace before it scaffolds anything. In order, it SHALL rename `primer/` to `oprim/` (when `oprim/` does not exist), convert a v3 layout to bet frontmatter, fold notes, criteria contracts and reviews into bet files, and rewrite legacy current-truth specs to the canonical format. Each step plans, verifies and only then writes. A step with problems SHALL stop `init` with exit code 1, before any later step and before scaffolding, and report every problem. There is no separate migrate command.

#### Scenario: Upgrade a repo with an existing primer/ directory
- **WHEN** `primer/` exists, `oprim/` does not, and the user runs `oprim init`
- **THEN** `primer/` is renamed to `oprim/`, the later upgrade steps run on it, and `init` reports each change

#### Scenario: Upgrade a v3 workspace
- **WHEN** `oprim/sequence.yaml` exists and the user runs `oprim init`
- **THEN** every bet is converted to frontmatter exactly as the v3 conversion requirement describes, then skills are refreshed

#### Scenario: A problem stops init
- **GIVEN** `sequence.yaml` lists BET-999 and no `BET-999` directory exists
- **WHEN** the user runs `oprim init`
- **THEN** no file is moved, written or deleted, the orphan entry is reported, and `init` exits with code 1

### Requirement: oprim init SHALL be a no-op safe to run multiple times
Running `oprim init` on a workspace that needs no upgrade SHALL change no workspace file except the ones `init` always refreshes (`oprim/templates/`, agent skills).

#### Scenario: Re-run init on an up-to-date workspace
- **WHEN** `oprim/` is already on the v4 layout with no legacy notes, criteria, reviews or specs
- **THEN** `oprim init` reports nothing to upgrade and leaves every bet, PDR and spec byte-identical

### Requirement: oprim init --specs SHALL rewrite legacy current-truth specs to the canonical format losslessly
`oprim init` SHALL scan `oprim/specs/*/spec.md` and rewrite each legacy file as preamble + one `## Requirements` section containing the same `### Requirement:` blocks in the same order, with block bodies byte-identical. It SHALL write a file only after checking that the requirement count and the normalized content of every block match before and after. On any mismatch it SHALL leave that file untouched, report it, and exit with code 1 after the other files are done. Canonical files SHALL NOT be modified.

#### Scenario: Upgrade a legacy spec
- **WHEN** `oprim/specs/foo/spec.md` uses `## ADDED Requirements` headings and the user runs `oprim init`
- **THEN** the file is rewritten with one `## Requirements` section holding the same blocks in the same order

#### Scenario: Mismatch leaves the file alone
- **WHEN** a legacy file cannot be rewritten losslessly
- **THEN** `oprim init` leaves it byte-identical, names it, and exits with code 1

### Requirement: oprim init SHALL convert a v3 workspace to bet frontmatter losslessly
When `oprim/sequence.yaml`, `oprim/bets/pending/` or `oprim/bets/archived/` exists, `oprim init` SHALL convert the workspace to the v4 layout: `pending/<dir>` → `bets/<dir>`, `archived/<dir>` → `bets/_closed/<dir>`, `bet-decision.md` → `bet.md`, with frontmatter derived as follows. `status` is `done` for archived bets, `killed` for any bet whose body says `- Decision: Kill` (moved to `_closed/` if pending), else `decided`. `lane` is the bet's `sequence.yaml` bucket. `rank` is (position in bucket + 1) × 10. `blocked_by` is the bet's `blocked_by` united with every bet whose `unlocks` lists it. A pending, non-killed bet absent from `sequence.yaml` SHALL get `lane: backlog` ranked after the listed bets, and SHALL be reported. `requires_pdrs` SHALL be united into the bet's `## Links` `PDRs:` line. The `- Decision:` line and OKF frontmatter fields SHALL be removed from bodies. In-body paths under `oprim/bets/pending/` and `oprim/bets/archived/` SHALL be rewritten to the new locations. `wip_limits.now` SHALL move to `oprim/config.yaml` `sequencing.wip_limits.now` (the `sequence.yaml` value wins). The `okf:` config key SHALL be removed. `sequence.yaml`, `sequence-view.md`, `decisions-view.md`, `index.md` and the generated view scripts SHALL be deleted.

#### Scenario: Migrate this repo's v3 workspace
- **GIVEN** a workspace with `sequence.yaml` (BET-085 in `now`, BET-086 first in `next`) and bets under `pending/` and `archived/`
- **WHEN** the user runs `oprim init`
- **THEN** `oprim/bets/BET-085-…/bet.md` has `status: decided`, `lane: now`, `rank: 10`
- **AND** `oprim/bets/BET-086-…/bet.md` has `lane: next`, `rank: 10`, `blocked_by: [BET-085]`
- **AND** every former `archived/` bet is under `oprim/bets/_closed/` with `status: done` or `status: killed`
- **AND** `oprim/sequence.yaml`, `oprim/sequence-view.md` and `oprim/decisions-view.md` no longer exist

#### Scenario: An unlocks entry without a matching blocked_by is preserved
- **GIVEN** BET-010 has `unlocks: [BET-011]` and BET-011 has `blocked_by: []`
- **WHEN** the user runs `oprim init`
- **THEN** BET-011's frontmatter has `blocked_by: [BET-010]`

#### Scenario: A killed bet still in pending is closed
- **GIVEN** `pending/BET-040-…/bet-decision.md` says `- Decision: Kill`
- **WHEN** the user runs `oprim init`
- **THEN** it is moved to `oprim/bets/_closed/BET-040-…/bet.md` with `status: killed` and listed in the report

#### Scenario: Already v4
- **GIVEN** no `sequence.yaml`, `bets/pending/` or `bets/archived/` exists
- **WHEN** the user runs `oprim init`
- **THEN** no file changes and it reports that the workspace is already on the v4 layout

### Requirement: oprim init SHALL verify the v4 plan before writing and write nothing on mismatch
The migration SHALL compute the full plan in memory and check it before touching disk: every `sequence.yaml` entry maps to exactly one bet directory; the board computed from the planned frontmatter equals the v3 board (same lanes, same order); every planned `blocked_by` contains the bet's v3 `blocked_by`; the number of bets is unchanged; and each body differs from the original only by the listed edits. If any check fails, the command SHALL write nothing, report every failure and exit non-zero.

#### Scenario: Orphan sequence.yaml entry aborts the migration
- **GIVEN** `sequence.yaml` lists BET-999 in `next` and no `BET-999` directory exists
- **WHEN** the user runs `oprim init`
- **THEN** no file is moved, written or deleted
- **AND** the command reports `sequence.yaml lists BET-999 but no bet directory exists` and exits with code 1

### Requirement: oprim update and oprim validate SHALL point a v3 workspace at oprim init
`oprim validate` SHALL report a local v3 layout as a required failure whose fix hint is `oprim init`. `oprim update` SHALL print the same hint and SHALL NOT upgrade the workspace itself.

#### Scenario: validate on an unmigrated workspace
- **WHEN** `oprim validate` runs in a workspace that still has `oprim/sequence.yaml`
- **THEN** it reports a required failure telling the user to run `oprim init` and exits non-zero

### Requirement: oprim init SHALL fold notes, criteria contracts and reviews into bet files losslessly
When a workspace has `oprim/notes/`, any bet `criteria.yaml`, or `oprim/reviews/`, `oprim init` SHALL convert them: each `NOTE-NNN` becomes a new bet with `status: exploring`, the next free `BET-NNN` ID (assigned in NOTE ID order), its title, and its body under `## Why now` (the note's tags kept as a `- Tags:` line under `## Notes`); each bet's `criteria.yaml` `metrics:` list becomes that bet's `outcomes:` frontmatter block, entry for entry; each `oprim/reviews/YYYY-MM-DD-BET-NNN-*.md` becomes a `### YYYY-MM-DD KPI review` entry under the bet's `## Outcome` section, in date order. Every `NOTE-NNN` reference in a bet's body, a note's `Bets:` line or a `<source>:NOTE-NNN` reference in this workspace SHALL be rewritten to the new BET ID. The emptied `oprim/notes/` and `oprim/reviews/` directories and the converted `criteria.yaml` files SHALL be removed.

#### Scenario: Note becomes an exploring bet
- **GIVEN** the highest bet ID is BET-096 and `oprim/notes/` holds NOTE-001 and NOTE-002
- **WHEN** `oprim init` runs
- **THEN** NOTE-001 becomes `oprim/bets/BET-097-<slug>/bet.md` and NOTE-002 becomes BET-098, both with `status: exploring` and the note body under `## Why now`
- **AND** a bet whose `## Links` named NOTE-002 now names BET-098

#### Scenario: criteria.yaml becomes the outcomes block
- **WHEN** `oprim/bets/BET-030-foo/criteria.yaml` has two metrics and `oprim init` runs
- **THEN** BET-030's frontmatter has an `outcomes:` list equal to those two metrics, and `criteria.yaml` is gone

#### Scenario: Review becomes an Outcome entry
- **WHEN** `oprim/reviews/2026-03-01-BET-030-kpi.md` exists and `oprim init` runs
- **THEN** BET-030's `bet.md` (open or closed) has a `### 2026-03-01 KPI review` entry under `## Outcome` holding the review's body

### Requirement: The notes/criteria/reviews migration SHALL verify its plan and write nothing on mismatch
`oprim init` SHALL build the whole conversion in memory and verify it before writing: every note, metric and review appears exactly once in the result; every converted bet's existing frontmatter keys and body text are unchanged apart from the added `outcomes:` block, the `## Outcome` entries and rewritten NOTE references; no NOTE reference is left unresolved. A review naming a bet that does not exist, an unparseable `criteria.yaml`, or a bet with both `criteria.yaml` and an `outcomes:` block SHALL be reported as a problem, and no file SHALL be written while any problem remains.

#### Scenario: Review for an unknown bet
- **WHEN** `oprim/reviews/2026-03-01-BET-404-kpi.md` names a bet that does not exist
- **THEN** `oprim init` reports the orphan review, writes nothing and exits non-zero

#### Scenario: Re-running after success
- **WHEN** `oprim init` runs on a workspace that has no `oprim/notes/`, no `criteria.yaml` and no `oprim/reviews/`
- **THEN** it reports nothing to migrate and changes no file

### Requirement: validate SHALL point legacy notes, criteria and reviews at oprim init
When `oprim/notes/`, a bet `criteria.yaml` or `oprim/reviews/` exists locally, `oprim validate` SHALL report a required failure naming the paths and telling the user to run `oprim init`.

#### Scenario: Leftover criteria.yaml
- **WHEN** `oprim/bets/BET-030-foo/criteria.yaml` exists and `oprim validate` runs
- **THEN** it reports a required failure naming that file and `oprim init`, and exits non-zero
