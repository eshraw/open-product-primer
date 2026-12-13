## Requirements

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

### Requirement: oprim init SHALL support a --agent flag for non-interactive agent selection
The system SHALL accept one or more `--agent <name>` flags on `oprim init` to specify agent targets without an interactive prompt, enabling use in CI and scripting contexts. Valid agent names are: `claude`, `cursor`, `codex`, `gemini`, `poolside`, `vibe`, `qwen`, `kimi`.

#### Scenario: Non-interactive init with --agent flag for Claude
- **WHEN** the user runs `oprim init --agent claude`
- **THEN** the command scaffolds `oprim/`, writes `agents: [claude]` to config, installs Claude skills and commands, and exits without displaying a prompt

#### Scenario: Non-interactive init with --agent flag for Codex
- **WHEN** the user runs `oprim init --agent codex`
- **THEN** the command scaffolds `oprim/`, writes `agents: [codex]` to config, installs Codex instructions into `AGENTS.md`, and exits without displaying a prompt

#### Scenario: Non-interactive init with --agent flag for Gemini CLI
- **WHEN** the user runs `oprim init --agent gemini`
- **THEN** the command scaffolds `oprim/`, writes `agents: [gemini]` to config, installs Gemini CLI instructions into `GEMINI.md`, and exits without displaying a prompt

#### Scenario: Non-interactive init with --agent flag for Poolside
- **WHEN** the user runs `oprim init --agent poolside`
- **THEN** the command scaffolds `oprim/`, writes `agents: [poolside]` to config, creates `.poolside/` if absent, installs Poolside skills into `.poolside/skills/` and instructions into `AGENTS.md`, and exits without displaying a prompt

#### Scenario: Non-interactive init with --agent flag for Mistral Vibe
- **WHEN** the user runs `oprim init --agent vibe`
- **THEN** the command scaffolds `oprim/`, writes `agents: [vibe]` to config, creates `.vibe/` if absent, installs Vibe skills into `.vibe/skills/` and instructions into `AGENTS.md`, and exits without displaying a prompt

#### Scenario: Non-interactive init with --agent flag for Qwen Code
- **WHEN** the user runs `oprim init --agent qwen`
- **THEN** the command scaffolds `oprim/`, writes `agents: [qwen]` to config, creates `.qwen/` if absent, installs Qwen Code skills into `.qwen/skills/` and instructions into `AGENTS.md`, and exits without displaying a prompt

#### Scenario: Non-interactive init with --agent flag for Kimi CLI
- **WHEN** the user runs `oprim init --agent kimi`
- **THEN** the command scaffolds `oprim/`, writes `agents: [kimi]` to config, creates `.kimi/` if absent, installs Kimi CLI skills into `.skills/` and instructions into `AGENTS.md`, and exits without displaying a prompt

#### Scenario: Multiple --agent flags
- **WHEN** the user runs `oprim init --agent claude --agent codex`
- **THEN** both agents are installed and written to config

#### Scenario: Unknown agent name in --agent flag
- **WHEN** the user runs `oprim init --agent unknown-tool`
- **THEN** the command exits with a non-zero code and reports the supported agent names: `claude`, `cursor`, `codex`, `gemini`, `poolside`, `vibe`, `qwen`, `kimi`

### Requirement: oprim init SHALL create agent config directories if they do not exist
When installing skills for a selected agent whose config directory (`.claude/` or `.cursor/`) does not yet exist, the system SHALL create the necessary directories before writing skill files and SHALL emit a notice that the directory was created.

#### Scenario: Install Claude skills when .claude/ does not exist
- **WHEN** the user selects Claude Code but `.claude/` is absent
- **THEN** the command creates `.claude/skills/` and `.claude/commands/oprim/`, writes the skill files, and prints a notice that `.claude/` was created

### Requirement: oprim init SHALL auto-detect and pre-check known AI agent environments
During `oprim init`, when `.claude/` is present Claude Code SHALL be detected; when `.cursor/` is present Cursor; when `AGENTS.md` is present Codex; when `GEMINI.md` is present Gemini CLI; when `.poolside/` is present Poolside; when `.vibe/` is present Mistral Vibe; when `.qwen/` is present Qwen Code; when `.kimi/` is present Kimi CLI; when `.dsh/` is present DeepSeek Harness. Without `--advanced` the detected agents are installed directly; with `--advanced` they are pre-checked in the prompt.

#### Scenario: AGENTS.md detected at project root
- **WHEN** `AGENTS.md` exists and the user runs `oprim init`
- **THEN** Codex is installed without a prompt
- **AND** the CLI prints a dim message: `Auto-detected AI tool environments: codex`

#### Scenario: AGENTS.md detected with --advanced
- **WHEN** `AGENTS.md` exists and the user runs `oprim init --advanced`
- **THEN** the multi-select prompt shows Codex pre-checked

### Requirement: The agents selection SHALL be persisted to oprim/config.yaml
The system SHALL write the selected agents as a YAML list under the `agents:` key in `oprim/config.yaml` so that subsequent `oprim update` and `oprim validate` runs can use the declared selection.

#### Scenario: agents field written on first init
- **WHEN** `oprim init` completes with one or more agents selected
- **THEN** `oprim/config.yaml` contains `agents:` with the selected agent identifiers

#### Scenario: agents field preserved on re-init when unchanged
- **WHEN** `oprim init` is re-run on a project with an existing `agents:` list
- **THEN** the `agents:` value in config is not cleared or overwritten beyond what the re-install requires
