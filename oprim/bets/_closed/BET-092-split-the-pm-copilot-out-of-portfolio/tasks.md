# Tasks: BET-092 Split the PM copilot out of portfolio mode

## 0. Before writing code
- [x] 0.1 Read the `## Invariants` of every capability this bet touches (and `_system`). Never write code that violates one; if one is in the way, stop and propose a spec delta instead (PDR-004).

## 1. Core: stop installing the copilot
- [x] 1.1 Remove PM-loop skill and persona install from `install-agent.ts`; make sure no core path removes `oprim-<pm-id>` skills or persona agents
- [x] 1.2 Drop PM-loop rendering from `checkSkillVersionDrift()` in `integrity.ts`
- [x] 1.3 `lib/portfolio/templates.ts`: scaffold `outputs/handoffs/` only; drop `STATE.md`, `inbox.md`, `wiki/`; drop the personal-file existence check in `portfolio/checks.ts`
- [x] 1.4 Add the non-required `validate` hint (fixed name list of earlier copilot skills/agents + root `STATE.md`/`inbox.md`, no `pm/`)
- [x] 1.5 ~~Export `./agents` from the core package~~ — replaced: `packages/pm/src/lib/workspace.ts` mirrors the agent table, guarded by a drift test (see design.md)
- [x] 1.6 `copilot-split.test.ts`: core install has no copilot file; `update` leaves an existing copilot install byte-identical (INV-PM-01); hint shown and `--ci` passes

## 2. New package `packages/pm/`
- [x] 2.1 Scaffold the package (`@open-product-primer/pm`, bin `oprim-pm`, tsconfig, vitest, build copying `workflows/`)
- [x] 2.2 `git mv` `workflows/`, `workflow-schema.ts`, `workflow-renderer.ts`, `workflow-rules.ts` and their tests; drop `modes:`
- [x] 2.3 Update templates to read/write `pm/STATE.md`, `pm/inbox.md`, `pm/wiki/`, `pm/outputs/`
- [x] 2.4 `oprim-pm init`/`update`: refuse without `oprim/config.yaml`; agents from flags → config → detection; zero prompts; install skills + Claude personas; scaffold `pm/` with write-if-absent
- [x] 2.5 `--adopt-root-files`: plan, refuse on conflict, move; leave `outputs/handoffs/`
- [x] 2.6 `install.test.ts`: nothing written under `oprim/` (INV-PM-02); core skills and unrelated skills untouched (INV-PM-03); `--help` lists only init and update

## 3. Release and docs
- [x] 3.1 Add `packages/pm` to `release-please-config.json`, the manifest, CI and the publish job
- [x] 3.2 Amend PDR-001 §6 to place personal files in the copilot's `pm/`
- [x] 3.3 ~~Fix `oprim-why` reference's `oprim/inbox.md` line~~ — not stale: `oprim/inbox.md` is a `bet-authoring` requirement
- [x] 3.4 Update CLAUDE.md (workflow-* now in `packages/pm`) and the README portfolio section (copilot detail moved to `packages/pm/README.md`)
- [x] 3.5 `npm test` in both packages, `oprim validate --ci`
