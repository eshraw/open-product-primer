## 0. Before writing code
- [x] 0.1 Read the `## Invariants` of every capability this bet touches (and `_system`). Never write code that violates one; if one is in the way, stop and propose a spec delta instead (PDR-004).

## 1. init
- [x] 1.1 `--advanced` option; default path resolves framework, agents, mods with no prompt
- [x] 1.2 Single next-step line; `--agent <name>` hint when no agent is detected

## 2. Tests
- [x] 2.1 `init-defaults.test.ts`: no inquirer call without `--advanced` (INV-CLI-04); detected agents installed; no mods; next step names `oprim-why`
- [x] 2.2 `--advanced` still prompts

## 3. Docs
- [x] 3.1 CLAUDE.md init line; README/help mention of `--advanced`
