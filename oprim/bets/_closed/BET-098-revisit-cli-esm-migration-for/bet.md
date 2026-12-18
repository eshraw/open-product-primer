---
status: done
blocked_by: []
---
# Decision: BET-098 Revisit CLI ESM migration for moduleResolution deprecation
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-08-03
- Owner: <name>

## Why now
`packages/cli/tsconfig.json` currently suppresses TypeScript's `moduleResolution=node10` deprecation warning via `"ignoreDeprecations": "5.0"` instead of fixing it, because migrating to `moduleResolution`/`module: "Node16"` breaks the build — 8 files (`context.ts`, `doctor.ts`, `init.ts`, `measure.ts`, `migrate.ts`, `ovw.ts`, `update.ts`, `validate.ts`, `install-agent.ts`) `require()` `chalk`, which is ESM-only, and `Node16` resolution refuses to `require()` an ESM package from CommonJS.

The real fix requires either converting the CLI to ESM (`package.json` `"type": "module"`) or switching all `chalk` imports to dynamic `import()`. `ignoreDeprecations` will stop working once TypeScript 7.0 ships, so this needs to be revisited before then.

## Alternatives considered
- Convert the CLI to ESM (`"type": "module"`): rejected, not needed. Since TS 5.8, `module: nodenext` lets CommonJS import an ESM-only package, so the CLI stays CommonJS.
- Replace `chalk` imports with dynamic `import()` or drop chalk: rejected, as more churn than a two-line tsconfig change.

## Expected outcomes
- `packages/cli` and `packages/pm` build on `module`/`moduleResolution: nodenext` with no `ignoreDeprecations` (baseline: `node10`, deprecated in TS 6, removed in TS 7), and all tests pass.

## Kill criteria / rollback trigger
- If `nodenext` breaks the build, the tests or `oprim` startup on a supported Node version, revert both tsconfigs to `CommonJS`/`node` and reopen the ESM option.

## Links
- Related bets: None
- OpenSpec change: <to be filled when promoted>

## Notes
- Migrated from NOTE-002 by oprim migrate (BET-086).
- Tags: tech-debt

## Outcome
### 2026-12-13 Decision
- Done: both tsconfigs now use `module`/`moduleResolution: nodenext`. The CLI stays CommonJS. Build, `oprim --help` and all tests (615 CLI, 37 pm) pass on TS 5.9.
- Side effect: `await import()` of `@modelcontextprotocol/server` and `@inquirer/prompts` now compiles to a real `import()` instead of `require()`, so those loads are actually lazy.
- Found while doing it: the CLI loads ESM-only `chalk` with `require()`, which Node only supports from 20.19 and 22.12. `engines` was `>=20`, so `oprim` crashed at startup on Node 20.0–20.18 and 22.0–22.11. Tightened `engines.node` to `^20.19.0 || >=22.12.0`.
