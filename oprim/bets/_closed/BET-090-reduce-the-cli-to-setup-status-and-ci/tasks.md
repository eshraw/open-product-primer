## 0. Before writing code
- [x] 0.1 Read the `## Invariants` of every capability this bet touches (and `_system`). Never write code that violates one; if one is in the way, stop and propose a spec delta instead (PDR-004).

## 1. validate absorbs doctor
- [x] 1.1 Move doctor-only checks (primer leftover, scaffold/config, legacy spec format, remote-context reachability, agent dirs, Claude hooks) into `lib/health-checks.ts`; drop the discovery.md check
- [x] 1.2 Credentials and OpenSpec/Graphify presence as `info: true`
- [x] 1.3 Append them in `runValidateChecks()`; keep it print-free (MCP stdout)
- [x] 1.4 `--ci` option; `--strict` kept but hidden
- [x] 1.5 Port doctor.test.ts cases into validate-command.test.ts; INV-VALIDATE-01 still holds

## 2. status absorbs ovw, list, show
- [x] 2.1 `buildStatusModel(root, today)`: door/risk meta for now/next, `exploring`, `hygiene` (overdue review, decided without outcomes)
- [x] 2.2 Render board, EXPLORING, HYGIENE in `commands/status.ts`; plain-text bet rows
- [x] 2.3 `status [ID]` via `resolveArtifact()` moved to `lib/artifacts.ts`
- [x] 2.4 `status --portfolio [--json] [--write]` from ovw.ts
- [x] 2.5 Port ovw/list/show tests; INV-CLI-02 test (no writes except `--portfolio --write`)
- [x] 2.6 Re-record the MCP status parity case (not needed: the MCP tool and the CLI share `statusJson()`, and the parity tests pass with the new `hygiene` key)

## 3. init absorbs migrate
- [x] 3.1 `lib/upgrade.ts` `runUpgrade()` chaining rename → v4 → fold → legacy specs, stopping on problems
- [x] 3.2 init calls it before scaffolding; exit 1 and no scaffold on problems
- [x] 3.3 Replace `oprim migrate` hints with `oprim init` (integrity.ts, update.ts, status.ts, measure, show NOTE hint)
- [x] 3.4 `init-upgrade.test.ts` (INV-CLI-03), porting the migrate-command cases

## 4. update applies claude_mods
- [x] 4.1 `update` installs/removes mods from `claude_mods:`; unknown IDs reported and skipped
- [x] 4.2 Port claude-mods-command.test.ts

## 5. Command surface
- [x] 5.1 Remove doctor/ovw/list/show/migrate/claude-mods registrations and files; `mcp` hidden
- [x] 5.2 Hidden retired-command stubs that print the pointer and exit 1
- [x] 5.3 `cli-surface.test.ts` asserting the `--help` list (INV-CLI-01)
- [x] 5.4 Update CLAUDE.md, the skills' reference.md files and hook text that name retired commands; byte-compare drift tests still pass

## 6. Close
- [x] 6.1 `npm test`, `npm run build`, `node dist/cli.js validate --ci` green
- [x] 6.2 When closing: one mechanical pass rewriting retired command names in current truth per the cli-surface rename rule
