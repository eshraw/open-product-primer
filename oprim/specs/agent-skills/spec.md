## Invariants

### Rule: INV-SKILLS-01 A bet is never set to `decided` through `oprim-why` unless its why, expected outcome and kill criterion are filled in
- enforced-by: packages/cli/src/__tests__/agent-skills.test.ts (the why reference keeps all three prompts and the gate before `status: decided`); oprim validate (`hasKillCriterion()` required failure)
- source: BET-089
Thinning the skill prose must never drop these prompts. They are the core value of oprim.

### Rule: INV-SKILLS-02 The files of `oprim-why`, `oprim-how` and `oprim-portfolio` are byte-identical across agents and projects; nothing project-specific is rendered into them
- enforced-by: packages/cli/src/__tests__/agent-skills.test.ts
- source: PDR-002
Mode, rules, spec framework and PDR surfacing are read from `oprim/config.yaml` when the skill runs, not baked in at install time. Only the destination path differs per agent. (The portfolio PM-loop skills are still rendered per project until BET-092 moves them out.)

### Rule: INV-SKILLS-03 Every skill can run its whole workflow with file reads and writes alone; MCP tools are used only when available
- enforced-by: packages/cli/src/__tests__/agent-skills.test.ts (each MCP tool a skill names has a file-only fallback in the same reference file)
- source: PDR-002

### Rule: INV-SKILLS-04 `oprim init`/`update` write or remove only oprim-owned skill paths and the text between `<!-- oprim:start -->`/`<!-- oprim:end -->`; they never touch another skill or other instruction-file content
- enforced-by: packages/cli/src/__tests__/install-agent.test.ts
- source: BET-089

## Requirements

### Requirement: oprim SHALL install exactly three skills: `oprim-why`, `oprim-how` and `oprim-portfolio`
Each skill is a short `SKILL.md` that points to one `reference.md` in the same directory, holding the file format and rules for that skill. `oprim-why` covers explore, bet, PDR, sequencing, outcomes (criteria), KPI review and closing a bet. `oprim-how` covers spec deltas (with design and tasks) and promotion to OpenSpec. `oprim-portfolio` covers objectives, delegation and cross-product prioritization.

#### Scenario: Product workspace with native specs
- **GIVEN** a product workspace with `integrations.spec_framework: native`
- **WHEN** `oprim init` installs for Claude
- **THEN** `.claude/skills/` contains `oprim-why/` and `oprim-how/`, each with `SKILL.md` and `reference.md`
- **AND** no `oprim-portfolio/` and no other `oprim-*` skill directory is written

#### Scenario: No spec framework
- **GIVEN** `integrations.spec_framework: none`
- **WHEN** `oprim update` runs
- **THEN** `oprim-how` is not installed, and a previously installed `oprim-how` is removed

#### Scenario: Portfolio workspace
- **GIVEN** a workspace with `mode: portfolio`
- **WHEN** `oprim update` runs
- **THEN** `oprim-why` and `oprim-portfolio` are installed and `oprim-how` is not (a portfolio holds no specs)

### Requirement: Skills SHALL be written in one format to each detected agent's skills directory
The same `SKILL.md` + `reference.md` bytes SHALL be written to every detected agent: `.claude/skills/`, `.cursor/skills/`, `.agents/skills/` (Codex), `.gemini/skills/`, `.poolside/skills/`, `.vibe/skills/`, `.qwen/skills/`, `.skills/` (Kimi) and `.dsh/skills/`. Agents that read an instruction file (`AGENTS.md`, `GEMINI.md`) SHALL get a short block between `<!-- oprim:start -->`/`<!-- oprim:end -->` naming the three skills and where they live, instead of inline workflow text. No Claude command wrappers, Cursor command files or per-agent skill variants SHALL be written.

#### Scenario: Two agents get the same bytes
- **GIVEN** a project with `.claude/` and `.cursor/`
- **WHEN** `oprim update` runs
- **THEN** `.claude/skills/oprim-why/SKILL.md` and `.cursor/skills/oprim-why/SKILL.md` are byte-identical

#### Scenario: Codex instruction block
- **GIVEN** a project with `AGENTS.md`
- **WHEN** `oprim update` runs
- **THEN** the `<!-- oprim:start -->` block in `AGENTS.md` lists the three skill names and `.agents/skills/` and holds no workflow steps
- **AND** content outside the delimiters is unchanged

### Requirement: Skills SHALL read project settings from `oprim/config.yaml` when they run
Each skill SHALL tell the agent to read `mode`, `integrations.spec_framework` and `rules.<skill>` (where `<skill>` is `why`, `how` or `portfolio`) from `oprim/config.yaml` before acting. A `rules.<skill>` string is extra guidance; `rules.<skill>.ask_first: true`, or `mode: portfolio` with no `ask_first` override, means the agent confirms before each write. Legacy per-workflow keys (`rules.bet`, `rules.spec`, …) SHALL apply to the skill that now covers that workflow.

#### Scenario: Team rule applied without reinstalling
- **GIVEN** installed skills and `rules.why: "Always link an objective"` added to `oprim/config.yaml` afterwards
- **WHEN** a user drafts a bet through `oprim-why`
- **THEN** the agent follows the rule, and `oprim update` would write identical skill files

### Requirement: `oprim-why` and `oprim-how` SHALL surface matching PDRs before writing
Each skill SHALL tell the agent to scan `oprim/decisions/` for PDRs matching the topic and list them before drafting. This replaces the separate `oprim:context` skill and the Step 0 injection into skill files, including OpenSpec's.

#### Scenario: Matching PDR shown
- **GIVEN** `oprim/decisions/PDR-002-the-file-format-is-the-contract.md`
- **WHEN** a user asks `oprim-why` for a bet about the file format
- **THEN** PDR-002 is listed before the bet is drafted

### Requirement: Skills SHALL use the oprim MCP tools when available and edit files directly otherwise
Where an `oprim` MCP tool exists for an action (`create_bet`, `update_bet`, `close_bet`, `status`, `validate`, `measure`), the skill SHALL prefer it; when it is unavailable, the reference file SHALL describe the same action as file edits (next ID, frontmatter keys, folder moves).

#### Scenario: No MCP server configured
- **GIVEN** an agent with no `oprim` MCP server
- **WHEN** a user closes a bet through `oprim-why`
- **THEN** the agent folds deltas, sets `status`, drops `lane`/`rank` and moves the folder by editing files, and `oprim validate` passes

### Requirement: `oprim update` SHALL remove skills and commands from earlier versions
`oprim update` SHALL delete previously installed oprim workflow skills, Claude commands under `.claude/commands/oprim/`, Cursor oprim commands and the `oprim:context` skill, matching only the oprim names it shipped before. The portfolio PM-loop skills and reviewer personas stay installed until BET-092.

#### Scenario: Upgrade from the 27-workflow install
- **GIVEN** `.claude/skills/oprim-bet/`, `.claude/commands/oprim/bet.md` and a user-owned `.claude/skills/my-skill/`
- **WHEN** `oprim update` runs
- **THEN** `oprim-bet` and `bet.md` are removed, `my-skill` is untouched, and `oprim-why` is installed

#### Scenario: Claude hook points to the new skill
- **WHEN** the on-stop hook prompts co-archival after `/opsx:archive`
- **THEN** the prompt names `oprim-why` (close the bet), not `/oprim:archive`
