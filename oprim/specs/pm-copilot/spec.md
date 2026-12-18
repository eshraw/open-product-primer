## Invariants

### Rule: INV-PM-01 The core `@open-product-primer/cli` package never writes or removes a PM-copilot skill, reviewer-persona agent or `pm/` file
- enforced-by: packages/cli/src/__tests__/copilot-split.test.ts
- source: BET-092
A copilot install left in a workspace survives `oprim init` and `oprim update` untouched, and a core-only install contains no copilot file.

### Rule: INV-PM-02 The copilot never writes under `oprim/`; it reads `oprim/config.yaml` and the workspace read-only
- enforced-by: packages/pm/src/__tests__/install.test.ts
- source: PDR-001
Board state, bets and PDRs change only through the core skills or the oprim MCP tools, never through a copilot install.

### Rule: INV-PM-03 `oprim-pm init`/`update` write or remove only the copilot's own fixed skill and agent names and files under `pm/`; they never touch a core `oprim-why`/`oprim-how`/`oprim-portfolio` skill or any other skill
- enforced-by: packages/pm/src/__tests__/install.test.ts
- source: BET-092

## Requirements

### Requirement: The PM copilot SHALL ship as a separate package, `@open-product-primer/pm`, with an `oprim-pm` command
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

### Requirement: `oprim-pm init` SHALL require an oprim workspace and ask zero questions
It SHALL refuse, writing nothing, when `oprim/config.yaml` is missing, and point to `oprim init`. Agents SHALL come from `--agent` flags, else `agents:` in `oprim/config.yaml`, else detection, using the same agent table as the core. It SHALL work in product and portfolio mode; the ask-first default (on in portfolio, off in product) and `rules.<workflow-id>` are read from `oprim/config.yaml`.

#### Scenario: No workspace
- **GIVEN** a directory with no `oprim/`
- **WHEN** the user runs `oprim-pm init`
- **THEN** it exits non-zero with a pointer to `oprim init` and writes no file

#### Scenario: Product workspace
- **GIVEN** a workspace with no `mode:` key
- **WHEN** the user runs `oprim-pm init`
- **THEN** the copilot skills are installed without the ask-first blocks

### Requirement: Copilot skills SHALL keep personal files under `pm/`
`oprim-pm init` SHALL scaffold `pm/STATE.md`, `pm/inbox.md`, `pm/wiki/` (`log.md`, `people/`, `products/`, `decisions/`) and `pm/outputs/`, never overwriting an existing file. Every copilot skill SHALL read and write these files under `pm/`; file names in `pm-daily-workflows` and `pm-comms-workflows` are read as relative to `pm/`.

#### Scenario: Re-running init keeps notes
- **GIVEN** an edited `pm/inbox.md`
- **WHEN** the user runs `oprim-pm init` again
- **THEN** `pm/inbox.md` is unchanged

### Requirement: `oprim-pm init --adopt-root-files` SHALL move earlier portfolio personal files into `pm/`
Without the flag, when any of `STATE.md`, `inbox.md`, `wiki/` or `outputs/` (other than `outputs/handoffs/`) exists at the project root, init SHALL leave them in place and print one line naming the flag. With the flag it SHALL plan the move, refuse with nothing written when a target under `pm/` already exists, and otherwise move them. `outputs/handoffs/` SHALL stay at the root: it belongs to `oprim-portfolio`'s delegate step.

#### Scenario: Adopt
- **GIVEN** a portfolio workspace from before this change with `inbox.md` and `wiki/log.md` at the root, and no `pm/`
- **WHEN** the user runs `oprim-pm init --adopt-root-files`
- **THEN** `pm/inbox.md` and `pm/wiki/log.md` hold the old bytes and the root copies are gone

#### Scenario: Conflict
- **GIVEN** both `inbox.md` and `pm/inbox.md` exist
- **WHEN** the user runs `oprim-pm init --adopt-root-files`
- **THEN** it reports the conflict, exits non-zero and moves nothing

### Requirement: `oprim validate` SHOULD hint when copilot files exist without the copilot
In a workspace with an installed copilot skill or persona agent from an earlier core install (fixed names, never a glob), or with `STATE.md`/`inbox.md` at the root, and no `pm/`, `validate` SHALL show one non-required hint: install `@open-product-primer/pm` and run `oprim-pm init --adopt-root-files`. It SHALL never fail a run, even with `--ci`.

#### Scenario: Upgraded portfolio workspace
- **GIVEN** `.claude/skills/oprim-capture/` and a root `inbox.md` from a core install before this change
- **WHEN** the user runs `oprim update` then `oprim validate --ci`
- **THEN** both are still there, the hint is shown and the run passes
