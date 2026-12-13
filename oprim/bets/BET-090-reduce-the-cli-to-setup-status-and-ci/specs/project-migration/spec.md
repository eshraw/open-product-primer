## MODIFIED Requirements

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

### Requirement: oprim migrate SHALL be a no-op safe to run multiple times
Running `oprim init` on a workspace that needs no upgrade SHALL change no workspace file except the ones `init` always refreshes (`oprim/templates/`, agent skills).

#### Scenario: Re-run init on an up-to-date workspace
- **WHEN** `oprim/` is already on the v4 layout with no legacy notes, criteria, reviews or specs
- **THEN** `oprim init` reports nothing to upgrade and leaves every bet, PDR and spec byte-identical

### Requirement: oprim migrate --specs SHALL rewrite legacy current-truth specs to the canonical format losslessly
`oprim init` SHALL scan `oprim/specs/*/spec.md` and rewrite each legacy file as preamble + one `## Requirements` section containing the same `### Requirement:` blocks in the same order, with block bodies byte-identical. It SHALL write a file only after checking that the requirement count and the normalized content of every block match before and after. On any mismatch it SHALL leave that file untouched, report it, and exit with code 1 after the other files are done. Canonical files SHALL NOT be modified.

#### Scenario: Upgrade a legacy spec
- **WHEN** `oprim/specs/foo/spec.md` uses `## ADDED Requirements` headings and the user runs `oprim init`
- **THEN** the file is rewritten with one `## Requirements` section holding the same blocks in the same order

#### Scenario: Mismatch leaves the file alone
- **WHEN** a legacy file cannot be rewritten losslessly
- **THEN** `oprim init` leaves it byte-identical, names it, and exits with code 1

### Requirement: oprim update and oprim validate SHALL point a v3 workspace at oprim migrate
`oprim validate` SHALL report a local v3 layout as a required failure whose fix hint is `oprim init`. `oprim update` SHALL print the same hint and SHALL NOT upgrade the workspace itself.

#### Scenario: validate on an unmigrated workspace
- **WHEN** `oprim validate` runs in a workspace that still has `oprim/sequence.yaml`
- **THEN** it reports a required failure telling the user to run `oprim init` and exits non-zero

### Requirement: doctor and validate SHALL point legacy notes, criteria and reviews at oprim migrate
When `oprim/notes/`, a bet `criteria.yaml` or `oprim/reviews/` exists locally, `oprim validate` SHALL report a required failure naming the paths and telling the user to run `oprim init`.

#### Scenario: Leftover criteria.yaml
- **WHEN** `oprim/bets/BET-030-foo/criteria.yaml` exists and `oprim validate` runs
- **THEN** it reports a required failure naming that file and `oprim init`, and exits non-zero
