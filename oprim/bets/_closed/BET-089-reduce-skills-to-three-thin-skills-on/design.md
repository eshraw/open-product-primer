# Design: BET-089 Three thin skills on one format

Invariants touched: INV-SKILLS-01, INV-SKILLS-02, INV-SKILLS-03, INV-SKILLS-04 (added); INV-SPECAUTH-01 and INV-MCP-04 must keep holding

## Approach
- Bundle three static directories under `packages/cli/src/skills/{oprim-why,oprim-how,oprim-portfolio}/` with `SKILL.md` (short: when to use, read config, surface PDRs, then follow `reference.md`) and `reference.md` (file format, rules and steps). The build copies them to `dist/skills/` like `workflows/` today.
- Install = copy those bytes to each detected agent's skills dir. One table maps agent → skills dir (and instruction file, if any). This replaces the nine per-agent branches in `installAgentSkills()`.
- Project-specific behaviour moves from install time to run time: the skill reads `mode`, `spec_framework` and `rules.<skill>` from `oprim/config.yaml`. This is what makes files byte-identical (INV-SKILLS-02), makes the drift check a plain byte compare, and fits PDR-002 (the files are the contract).
- `AGENTS.md`/`GEMINI.md` get a short pointer block; no inline workflow text.
- Mapping: why = explore, bet, pdr, sequence, criteria, review, archive (close). how = spec (+ design/tasks), promote. portfolio = objectives, delegate, prioritize. Dropped: reconcile and tutorial (PDR-003 removes the need to reconcile), `oprim:context` (folded into why/how as a PDR-surfacing step), Claude command wrappers, Cursor commands, `.inline.md`/`.cursor-command.md` variants, project workflow overrides, Step 0 injection into OpenSpec skills.
- PM-loop workflows and reviewer personas keep their schema + template path until BET-092. `workflow-schema.ts` loses the override lookup; `workflow-renderer.ts` keeps only what those workflows need.
- Tombstones: `oprim update` removes a fixed list of oprim names from earlier versions, never a glob over `oprim-*`. A legacy skill directory keeps any file the user added; only `SKILL.md`/`reference.md` are deleted.
- `oprim-context-init` became the "Make this workspace citable" step of `oprim-why`, so nothing was dropped silently.
- The Claude sequencing nudges (detecting `/oprim:bet`/`/oprim:promote` in prompts) are removed: those commands no longer exist, and a skill invocation can't be told apart from chat. The OpenSpec co-archival hook stays and now names `oprim-why`.
- `doctor`/`validate` add two non-required warnings: a retired per-workflow skill still installed, and core-workflow files left in `oprim/workflows/`.
- Install writes the same skill files into every detected agent directory. Cursor also loads `.claude/skills/`, so a project with both agents shows each skill twice in Cursor. That's harmless, and is the cost of not relying on cross-agent paths.

## Alternatives considered
- Render rules into skill bodies at install time (today's way): rejected. It breaks byte-identity and needs a reinstall after every config edit.
- One shared `.agents/skills/` only: rejected for now. Not every agent reads it, so we write per-agent copies of the same bytes.

## Risks
- An agent may not read `<dir>/skills/<name>/SKILL.md` (feasibility). Kill criterion: keep a per-agent variant only for that agent. Check Cursor `.cursor/skills`, Gemini `.gemini/skills` and Codex `.agents/skills` first.
- Thinning the prose may drop the why/outcome/kill-criterion gate. INV-SKILLS-01 and its test guard this.
- Users with workflow overrides in `oprim/workflows/` lose them. `doctor` should warn when that directory has core workflow files.
- `rules` keys change from per-workflow to per-skill. Legacy keys keep working by mapping.
