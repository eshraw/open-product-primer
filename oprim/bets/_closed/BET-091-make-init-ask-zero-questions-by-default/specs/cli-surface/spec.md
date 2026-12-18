## ADDED Requirements

### Rule: INV-CLI-04 `oprim init` without `--advanced` never prompts; every choice comes from flags, the existing config, detection or a default
- enforced-by: packages/cli/src/__tests__/init-defaults.test.ts
- source: BET-091
A prompt asks a newcomer about concepts they have not met yet. The interactive choices live behind `--advanced`.

### Requirement: oprim init SHALL ask zero questions by default
`oprim init` without `--advanced` SHALL resolve every choice without a prompt: spec framework = the persisted value, else `native` (portfolio: `none`); agents = `--agent` flags, else the configured `agents:`, else the auto-detected agent environments; Claude mods = the configured `claude_mods:` (none on a first run), with no function-hooks question. It SHALL end with a single next-step line. `oprim init --advanced` SHALL keep the interactive framework, agent, mods and function-hooks prompts.

#### Scenario: First run in a repo with .claude/
- **GIVEN** a repository with `.claude/` and no `oprim/`
- **WHEN** the user runs `oprim init`
- **THEN** no prompt is shown, `oprim/config.yaml` has `spec_framework: native` and `agents: [claude]`, no Claude mod is installed, and the last line names `oprim-why`

#### Scenario: No agent environment detected
- **GIVEN** a repository with no known agent environment
- **WHEN** the user runs `oprim init`
- **THEN** no prompt is shown, the workspace is scaffolded with no agents, and the output says to re-run with `--agent <name>`

#### Scenario: Advanced init keeps the prompts
- **WHEN** the user runs `oprim init --advanced`
- **THEN** the framework, agent and Claude-mods prompts are shown as before
