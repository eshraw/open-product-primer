# BET-103 design: an opt-in modules layout for specs

Invariants touched: INV-SPECDIR-01 (new), INV-SPECDIR-02 (new). Checked and kept: INV-CLI-01, INV-CLI-03, INV-CLI-04, INV-SPECFMT-01 to INV-SPECFMT-05, INV-VALIDATE-01, INV-MCP-01, INV-MCP-02, INV-MCP-03, INV-SKILLS-02, INV-SKILLS-03

## Approach
A new `lib/spec-layout.ts` owns everything about paths:

- `readSpecLayout(root)` returns `flat` or `modules`. It is the only reader of `specs.layout`, as `workspace-mode.ts` is for `mode`.
- `listCapabilities(specsDir, layout)` returns `{ capabilities: { name, file }[], problems }`. It walks every folder for `spec.md`, so one it can't accept becomes a problem and is never skipped (INV-SPECDIR-01).
- `placementProblem(name, truth)` says whether folding a delta would make a folder both a capability and a module.

`validate-checks.ts`, `spec-delta.ts`, `bet-ops.ts`, `migrate-specs.ts` and `commands/validate.ts` each scan folders themselves today, nine scans in all. They switch to `listCapabilities()`. A capability's name becomes a path such as `search/ranking`. It already goes straight into file paths and messages, so little else changes.

## Layout
```
oprim/specs/
  _system/spec.md            invariants for the whole workspace
  auth/spec.md               shared capability, still flat
  search/                    module: no spec.md of its own
    README.md                overview, never parsed
    _system/spec.md          invariants for the module, e.g. INV-SEARCH-SYS-01
    ranking/spec.md          capability "search/ranking"
```

## Key decisions
1. **An option, off by default.** Most workspaces hold one product. There a nested spec is a mistake, and now gets reported instead of ignored.
2. **`specs.layout: modules`, not a list of modules.** The folders already say which modules exist. A list would have to be kept in sync with them (PDR-003).
3. **A flag on both commands.** `init --modules` covers new repos and `update --modules` existing ones. Plain `init` still never prompts (INV-CLI-04). There is no `--no-modules`: going back is a config edit, and `validate` then lists every nested spec to move.
4. **`--modules` refuses where it can't apply.** A portfolio holds no specs (PDR-001), and with OpenSpec the specs live under `openspec/`. Writing the key there would do nothing.
5. **Flat capabilities stay valid beside modules.** Turning the option on moves nothing, and shared capabilities have a natural place.
6. **One level.** A second level raises questions about which `_system` applies. It can be added later without breaking anything.
7. **Overview in `README.md`.** `<module>/spec.md` would make a module look like a capability. GitHub also shows a README when you open the folder.
8. **`spec-dir-lifecycle` uses REMOVED + ADDED for one requirement.** Its header says "flat" and has no ID, so it can't be reworded as a MODIFY.

## Alternatives considered
- **Detect modules from the folders, with no option**: rejected; a misplaced folder would silently become a module.
- **Module as metadata inside `spec.md`**: rejected; two capabilities still couldn't share a folder name.
- **A command that moves capabilities into a module**: left out. See the first risk.

## Risks
- **Moving a capability while a bet is open on it.** Moving `search-ranking/` to `search/ranking/` is a `git mv` by hand. An open bet's delta must move too. If it doesn't, a MODIFIED entry fails `validate`, but an all-ADDED delta would recreate the old folder on close. The skill text says to move both; a check would need to know about renames.
- **New required failure in flat workspaces** that hold a nested `spec.md`. It is ignored today, so its content isn't in effect. Release notes must mention it.
- **Older CLI versions** ignore nested specs without a message. Everyone on the repo, and CI, must upgrade before the option is turned on.
- **Installed mods are copies.** They recognise module paths only after `oprim update`.
