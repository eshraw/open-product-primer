---
status: decided
lane: now
rank: 20
blocked_by: [BET-102]
---
# Decision: BET-103 Group spec capabilities by module as an opt-in layout

## Status
- Date: 2026-12-24
- Owner: Eshane
- Review date: YYYY-MM-DD

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Why now
- oprim is used both in monorepos holding one product and in monorepos holding several modules or products. The second kind has one flat list of capabilities: two modules with a `usage-tracking` capability collide, so people prefix folder names (`search-usage-tracking`), and a module overview has no defined place.
- Reproduced while exploring: a nested delta (`specs/search/usage-tracking/spec.md`) is ignored today. `validate` says nothing, and closing the bet as done folds nothing, with no warning.
- Scope, opt-in: `oprim init --modules` or `oprim update --modules` writes `specs.layout: modules` to `oprim/config.yaml`; `init --advanced` asks. Without the key the layout is flat. Plain `init` never prompts for it (INV-CLI-04), and nothing turns it on implicitly.
- Scope, flat layout: a nested `spec.md` is a required `validate` failure that points to `--modules`, and closing the bet refuses, instead of ignoring it.
- Scope, modules layout: a folder with `spec.md` is a capability; one without is a module. Flat capabilities stay valid beside modules. One level of nesting only: anything deeper, or a folder that is both, fails `validate`. `<module>/README.md` is the module overview (never parsed); `<module>/_system/spec.md` holds module-wide invariants.
- Scope, code: one shared capability listing replaces the repeated directory scans in validate, diff, conflict detection, close and spec migration. The two spec Claude mods and the skill text follow the same layout.

## Alternatives considered
- Keep prefixing folder names: works for a few modules, but stops scaling at around ten and gives a module no home of its own.
- Always allow nesting, with no option: rejected, because most workspaces hold one product and should keep a single flat layout.
- One `oprim/` workspace per module: rejected, because bets, sequencing and WIP limits would be split across a single repo.

## Expected outcomes
- With modules on, `oprim/specs/<module>/<capability>/spec.md` works in validate, diff, conflict detection and close: baseline ignored → all four on release.
- Flat workspaces need no migration, and their results are unchanged unless they hold a nested spec that is ignored today.
- Nested deltas ignored without a message: baseline always → never, in either layout.

## Kill criteria / rollback trigger
- Prefixes turn out to be good enough in practice for repos with several modules → drop the modules layout and keep only the check that reports nested specs.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <path once promoted>
- Spec (delta): oprim/bets/BET-103-group-spec-capabilities-by-module-as-an/specs/spec-dir-lifecycle/spec.md
- Spec (delta): oprim/bets/BET-103-group-spec-capabilities-by-module-as-an/specs/cli-surface/spec.md
- Spec (delta): oprim/bets/BET-103-group-spec-capabilities-by-module-as-an/specs/config-schema-merge/spec.md
- Spec (delta): oprim/bets/BET-103-group-spec-capabilities-by-module-as-an/specs/claude-mods/spec.md
- Spec (delta): oprim/bets/BET-103-group-spec-capabilities-by-module-as-an/specs/spec-authoring/spec.md
