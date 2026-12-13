# Design: BET-091 Make init ask zero questions by default

Invariants touched: INV-CLI-04 (added); INV-CLI-03, INV-MCP-04, INV-SKILLS-04 (kept, re-checked)

## Approach
One `--advanced` flag on `init`. Each of the four interactive choices gets a default resolver; the prompt runs only when `--advanced` is set.

| Choice | Default (no `--advanced`) | `--advanced` |
|---|---|---|
| Spec framework | persisted, else `native` (portfolio: `none`) | `promptFrameworkSelection()` (persisted still wins) |
| Agents | `--agent` flags → configured `agents:` → `detectAvailableAgents()` | flags → config → `promptAgentSelection()` |
| Claude mods | keep configured `claude_mods:` (none on a first run) | `promptClaudeModsSelection()` |
| Function hooks | never asked | `promptEnableFunctionHooks()` when mods were picked |

The closing output is one next-step line naming `oprim-why`. With no agent detected it instead says to re-run with `--agent <name>`.

## Key decisions
- **No detected agent → no agents.** Installing `.claude/` into a repo that doesn't use Claude would be a wrong default. The output says how to add one.
- **`native` even when `openspec/` exists.** That's the bet's scope; OpenSpec users pick it with `--advanced` or by editing `integrations.spec_framework`.
- **Mods are opt-in later** via `claude_mods:` + `oprim update` (BET-090 path). No new mechanism.

## Risks
- Non-TTY callers that relied on the prompt being shown: none in the tests or docs; `--agent` already covered CI.
- Kill criterion: issues showing the defaults set people up wrong → restore the key prompts.
