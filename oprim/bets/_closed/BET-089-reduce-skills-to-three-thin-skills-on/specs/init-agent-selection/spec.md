## MODIFIED Requirements

### Requirement: oprim init SHALL prompt the user to select which AI agents to install skills for
During `oprim init`, after scaffolding the `oprim/` workspace, the system SHALL present an interactive multi-select prompt listing supported AI tools (Claude Code, Cursor, Codex, Gemini CLI, Poolside, Mistral Vibe, Qwen Code, Kimi CLI, DeepSeek Harness) and install the oprim skills for each selected tool. If Claude Code is among the selected tools, a second multi-select prompt for claude-mods selection SHALL follow (see the `claude-mods` capability).

#### Scenario: User selects Claude Code only
- **WHEN** the user runs `oprim init` interactively and selects only Claude Code
- **THEN** the command installs the oprim skills into `.claude/skills/`, writes `agents: [claude]` to `oprim/config.yaml`, and follows with the claude-mods selection prompt

#### Scenario: User selects both Claude Code and Cursor
- **WHEN** the user selects both Claude Code and Cursor during `oprim init`
- **THEN** the command installs the same skill files into `.claude/skills/` and `.cursor/skills/`, writes `agents: [claude, cursor]` to `oprim/config.yaml`, and follows with the claude-mods selection prompt
