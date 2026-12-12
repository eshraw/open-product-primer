## MODIFIED Requirements

### Requirement: Qualified references SHALL resolve through remote context in both product and portfolio mode
The resolver SHALL use `resolveFull()` from `lib/remote-context.ts` and look the ID up in the source's workspace: `BET` in `oprim/bets/` then `oprim/bets/_closed/` (directory `BET-NNN` or `BET-NNN-<slug>`), `PDR` in `oprim/decisions/PDR-NNN-*.md`, `OBJ` in `oprim/objectives/OBJ-NNN-*.md`, `NOTE` in `oprim/notes/NOTE-NNN-*.md`. It SHALL report the artifact's state (`pending` | `archived` for bets, the `## Status` value for PDRs/objectives) read at resolution time and SHALL NOT write it anywhere. Each source SHALL be resolved at most once per command invocation.

#### Scenario: Reference to a closed bet
- **GIVEN** `checkout`'s workspace has `oprim/bets/_closed/BET-012-add-wallet/`
- **WHEN** the resolver resolves `checkout:BET-012`
- **THEN** it returns `found` with the bet's frontmatter `status` (e.g. `done`) as its state

#### Scenario: Product cites a portfolio PDR
- **GIVEN** a product workspace (no `mode` key) with source `acme-portfolio` registered
- **AND** the portfolio has `oprim/decisions/PDR-003-data-retention.md`
- **WHEN** a product bet's `requires_pdrs` contains `acme-portfolio:PDR-003` and `oprim doctor` runs
- **THEN** the reference resolves and no failure is reported

#### Scenario: Many references to one git source
- **GIVEN** 20 references to `checkout:` in one workspace
- **WHEN** `oprim validate` runs
- **THEN** `checkout` is cloned or fetched at most once

### Requirement: Cross-product reference checks SHALL distinguish unreachable sources from missing artifacts
For every qualified reference in an open bet's `blocked_by` frontmatter and in its `## Links` lines, `oprim doctor` and `oprim validate` SHALL report: an unknown qualifier as a required failure; an unreachable source with no cache as a non-required failure; an unreachable source served from a stale cache as a passing check annotated `stale`; a reachable source missing the artifact as a required failure.

#### Scenario: Artifact missing in a reachable product
- **GIVEN** `checkout` resolves and has no `BET-099`
- **WHEN** `oprim validate` runs on a board containing `blocked_by: [checkout:BET-099]`
- **THEN** it reports a required failure `ref: checkout:BET-099 not found in checkout` and exits non-zero

#### Scenario: Offline with a last-known-good cache
- **GIVEN** `checkout` is a git source whose fetch fails but a previous full clone exists
- **WHEN** `oprim doctor` runs
- **THEN** references into `checkout` are checked against the cached clone and annotated `(stale)`

#### Scenario: Unknown qualifier
- **WHEN** a bet lists `- Delegated to: chekout:BET-031` and no source `chekout` exists
- **THEN** `oprim validate` reports a required failure `ref: unknown source "chekout"`
