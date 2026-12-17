## ADDED Requirements

### Requirement: The PM copilot SHALL ship as a separate package, `oprim-pm`, with an `oprim-pm` command
The package lives at `packages/pm/` in this repo. It holds the daily-loop skills (capture, triage, ingest, start-day, plan-week), the comms skills (stakeholder-update, roadmap-comms, publish) and the Claude reviewer personas (c-level, eng-lead, data-eng). `oprim-pm --help` SHALL list exactly `init` and `update`.

#### Scenario: Core install has no copilot
- **GIVEN** a portfolio workspace
- **WHEN** the user runs `oprim init --mode portfolio` with `claude` selected
- **THEN** `.claude/skills/` holds only `oprim-why/` and `oprim-portfolio/` from oprim
- **AND** `.claude/agents/` holds no c-level, eng-lead or data-eng file, and no `STATE.md`, `inbox.md`, `wiki/` or `pm/` is created

#### Scenario: Copilot install
- **GIVEN** an oprim workspace with `claude` and `cursor` detected
- **WHEN** the user runs `oprim-pm init`
- **THEN** the eight copilot skills are written to `.claude/skills/` and `.cursor/skills/`, the three persona agents to `.claude/agents/`, and `pm/` is scaffolded

## MODIFIED Requirements

### Rule: INV-PM-01 The core `oprim` package never writes or removes a PM-copilot skill, reviewer-persona agent or `pm/` file
- enforced-by: packages/cli/src/__tests__/copilot-split.test.ts
- source: BET-092
A copilot install left in a workspace survives `oprim init` and `oprim update` untouched, and a core-only install contains no copilot file.

### Requirement: `oprim validate` SHOULD hint when copilot files exist without the copilot
In a workspace with an installed copilot skill or persona agent from an earlier core install (fixed names, never a glob), or with `STATE.md`/`inbox.md` at the root, and no `pm/`, `validate` SHALL show one non-required hint: install `oprim-pm` and run `oprim-pm init --adopt-root-files`. It SHALL never fail a run, even with `--ci`.

#### Scenario: Upgraded portfolio workspace
- **GIVEN** `.claude/skills/oprim-capture/` and a root `inbox.md` from a core install before this change
- **WHEN** the user runs `oprim update` then `oprim validate --ci`
- **THEN** both are still there, the hint is shown and the run passes

## REMOVED Requirements

### Requirement: The PM copilot SHALL ship as a separate package, `@open-product-primer/pm`, with an `oprim-pm` command
**Reason**: The package was renamed to `oprim-pm` (BET-101).
**Migration**: See the added requirement below.
