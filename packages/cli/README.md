# oprim

Global CLI for [oprim](https://github.com/eshraw/open-product-primer) — product decisions, sequencing, and KPI tracking in your repository.

## Install

```bash
npm install -g oprim@latest
```

## Quick start

```bash
cd your-project
oprim init
oprim status
oprim validate
```

Command: `oprim`. Until 4.0 this package was `@open-product-primer/cli`.

### Several modules in one repo

By default every capability has its own folder: `oprim/specs/<capability>/spec.md`. In a repo that specs several modules, run `oprim init --modules` or `oprim update --modules` to also allow `oprim/specs/<module>/<capability>/spec.md`. It sets `specs.layout: modules` in `oprim/config.yaml` and moves nothing: capabilities outside a module stay valid. An optional `<module>/README.md` holds the module's overview. Native specs only. Upgrade oprim for everyone on the repo, CI included, before turning it on: versions without this option ignore specs inside a module.

## Commands

| Command | Description |
|---------|-------------|
| `oprim init` | Set up the `oprim/` workspace with no prompts (`--advanced` to choose framework, agents and mods; `--modules` to group specs by module), or upgrade an existing one; writes project MCP config for detected agents (`--no-mcp` to skip) |
| `oprim update` | Refresh agent skills, hooks, Claude mods and the `oprim` MCP server entry (`--no-mcp` to skip); `--modules` turns on specs grouped by module |
| `oprim status [ID]` | Show the board, or one bet or PDR by ID (`--portfolio` for the portfolio view) |
| `oprim validate` | Check workspace health, board and spec-delta integrity (`--ci` to gate a merge, `--json`, `--diff <BET-ID>`) |
| `oprim measure <bet-id>` | Generate and run KPI measurements for a bet |
| `oprim context` | Print resolved remote context content (`--source <name>` to scope to one) |
| `oprim context init` | Declare the current project a citable remote context (`--description`) |
| `oprim context register` | Register a remote context source (`--git <url>` or `--local <path>`, `--name`, optional `--description`) |
| `oprim context list` | List every registered source's name, kind, and description without fully resolving any of them |

Agents start the MCP server with `oprim mcp` (hidden from `--help`).



### MCP server

`oprim init`/`update` add an `oprim` server to each agent's committed project MCP config — `.mcp.json` (Claude), `.cursor/mcp.json`, `.gemini/settings.json`, `.codex/config.toml` (Codex loads it only for trusted projects) — running `npx -y oprim mcp`. Only the `oprim` entry is ever written; other servers are left alone. With it connected, agents create, reorder and close bets through deterministic tools instead of hand-editing IDs, frontmatter and folders. It is optional: every workflow still works with plain file edits.

A remote context is an oprim workspace bundled somewhere outside the current project's directory — a remote git repo or a local sibling directory — that this project can reference read-only. Content resolves fresh on demand (never a persistent clone you have to `git pull` yourself); `oprim context list` is the cheap way to see what's registered before pulling full content.

Full documentation: [github.com/eshraw/open-product-primer](https://github.com/eshraw/open-product-primer).
