---
status: decided
lane: now
rank: 10
blocked_by: []
---
# Decision: BET-101 Rename the npm packages to oprim and oprim-pm
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-17
- Owner: Eshane
- Review date: YYYY-MM-DD
- Door type: 1-way for the publish (a published name can't be handed back cleanly), 2-way for the code change
- Risk: value Low (the brand already says the name is `oprim`); usability Low; feasibility Low (both names are free on npm); viability Medium (existing users' MCP configs name the old package)

## Why now
- The v4 brand says the name is always lowercase `oprim`, in commands and URLs. The packages are still `@open-product-primer/cli` and `@open-product-primer/pm`.
- The README and CLAUDE.md already tell people to run `npx oprim init` and `npx oprim validate --ci`. No package named `oprim` exists, so those commands fail today, and anyone who registers the name would get installed by them.
- `oprim` and `oprim-pm` are unregistered on npm as of 2026-12-17.

## Alternatives considered
- Keep `@open-product-primer/*`: rejected, because it contradicts the brand and leaves the `npx oprim` docs broken and squattable.
- An `@oprim/cli` / `@oprim/pm` scope: rejected, because `npx @oprim/cli` is longer than `npx oprim`, and the `@oprim` org's availability couldn't be confirmed.
- Unpublish the old packages: rejected, because agent MCP configs written by earlier versions run `npx -y @open-product-primer/cli mcp` and must keep working.

## Expected outcomes
- `npx oprim init` and `npx oprim validate --ci` install and run this CLI: baseline fails (no such package) → works on the first 4.0 release.
- New MCP configs written by `oprim init`/`oprim update` name `oprim`: baseline `@open-product-primer/cli` → `oprim` from 4.0.
- No live file outside closed bets and the changelog names `@open-product-primer/*` after the change.

## Kill criteria / rollback trigger
- If npm refuses `oprim` or `oprim-pm` (for example as too similar to an existing name), stop before release and decide between the `@oprim` scope and keeping the old names. Revert the rename commit.
- If, after release, existing users' MCP entries break, publish a fix restoring the old package to the latest code and reopen this bet.

## Links
- PDRs: None
- OpenSpec change: <path once promoted>

## Notes
- Old packages: deprecate with `npm deprecate @open-product-primer/cli "Renamed to oprim"` (and the same for `pm`) after the first `oprim` release; never unpublish.
- `oprim update` already refreshes the `oprim` MCP entry, so existing users move to the new package the next time they run it.
- Out of scope: renaming the GitHub repo.
