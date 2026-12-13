## MODIFIED Requirements

### Requirement: oprim init SHALL prompt the user to select which AI agents to install skills for
During `oprim init --advanced`, after scaffolding the `oprim/` workspace, the system SHALL present an interactive multi-select prompt listing supported AI tools (Claude Code, Cursor, Codex, Gemini CLI, Poolside, Mistral Vibe, Qwen Code, Kimi CLI, DeepSeek Harness) and install the oprim skills for each selected tool. If Claude Code is among the selected tools, a second multi-select prompt for claude-mods selection SHALL follow (see the `claude-mods` capability). Without `--advanced`, no prompt is shown and the auto-detected agents are installed (see the `cli-surface` capability).

#### Scenario: User selects Claude Code only
- **WHEN** the user runs `oprim init --advanced` and selects only Claude Code
- **THEN** the command installs the oprim skills into `.claude/skills/`, writes `agents: [claude]` to `oprim/config.yaml`, and follows with the claude-mods selection prompt

#### Scenario: User selects both Claude Code and Cursor
- **WHEN** the user selects both Claude Code and Cursor during `oprim init --advanced`
- **THEN** the command installs the same skill files into `.claude/skills/` and `.cursor/skills/`, writes `agents: [claude, cursor]` to `oprim/config.yaml`, and follows with the claude-mods selection prompt

#### Scenario: Default init installs the detected agents
- **GIVEN** `.claude/` and `AGENTS.md` exist
- **WHEN** the user runs `oprim init`
- **THEN** skills are installed for `claude` and `codex` with no prompt, and `agents: [claude, codex]` is written to config

### Requirement: oprim init SHALL auto-detect and pre-check known AI agent environments
During `oprim init`, when `.claude/` is present Claude Code SHALL be detected; when `.cursor/` is present Cursor; when `AGENTS.md` is present Codex; when `GEMINI.md` is present Gemini CLI; when `.poolside/` is present Poolside; when `.vibe/` is present Mistral Vibe; when `.qwen/` is present Qwen Code; when `.kimi/` is present Kimi CLI; when `.dsh/` is present DeepSeek Harness. Without `--advanced` the detected agents are installed directly; with `--advanced` they are pre-checked in the prompt.

#### Scenario: AGENTS.md detected at project root
- **WHEN** `AGENTS.md` exists and the user runs `oprim init`
- **THEN** Codex is installed without a prompt
- **AND** the CLI prints a dim message: `Auto-detected AI tool environments: codex`

#### Scenario: AGENTS.md detected with --advanced
- **WHEN** `AGENTS.md` exists and the user runs `oprim init --advanced`
- **THEN** the multi-select prompt shows Codex pre-checked
