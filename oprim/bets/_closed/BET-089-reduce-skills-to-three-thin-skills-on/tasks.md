## 0. Before writing code
- [x] 0.1 Read the `## Invariants` of every capability this bet touches (and `_system`). Never write code that violates one; if one is in the way, stop and propose a spec delta instead (PDR-004).

## 1. Feasibility check
- [x] 1.1 Confirm the skill discovery path for Cursor (`.cursor/skills`), Codex (`.agents/skills`) and Gemini (`.gemini/skills`); record any agent that can't read SKILL.md (kill criterion)

## 2. Skill content
- [x] 2.1 Write `src/skills/oprim-why/{SKILL.md,reference.md}` from the bet, pdr, explore, sequence, criteria, review and archive templates; keep the why / expected outcome / kill criterion gate (INV-SKILLS-01)
- [x] 2.2 Write `src/skills/oprim-how/{SKILL.md,reference.md}` from spec-authoring and promote; keep the invariant steps (INV-SPECAUTH-01)
- [x] 2.3 Write `src/skills/oprim-portfolio/{SKILL.md,reference.md}` from objective, delegate and prioritize
- [x] 2.4 In each skill: read `mode`/`spec_framework`/`rules.<skill>` (with legacy key mapping and ask-first) from config, surface PDRs, and give a file-only fallback for every MCP tool (INV-SKILLS-03)
- [x] 2.5 Copy `src/skills/` to `dist/skills/` at build

## 3. Install
- [x] 3.1 Replace the per-agent branches in `installAgentSkills()` with an agent → skills-dir table that copies identical bytes
- [x] 3.2 Replace the inline instruction blocks with a short pointer block for `AGENTS.md`/`GEMINI.md`
- [x] 3.3 Install `oprim-how` only when `spec_framework` is native or openspec and mode is product; `oprim-portfolio` only in portfolio mode
- [x] 3.4 Tombstone the old oprim skills, `.claude/commands/oprim/*`, Cursor commands and `oprim:context` by fixed name list (INV-SKILLS-04)
- [x] 3.5 Drop Step 0 injection (incl. into OpenSpec skills) and `promptPdrSurfacing`; point the on-stop hook prompt at `oprim-why`
- [x] 3.6 Keep the PM-loop workflows and personas installing through the schema path (portfolio mode)

## 4. Remove dead code
- [x] 4.1 Delete core workflow schema/template/variant files and the override lookup in `workflow-schema.ts`; shrink `workflow-renderer.ts` and `workflow-rules.ts` to what the PM loop needs
- [x] 4.2 Delete `CLAUDE_COMMANDS`, `CURSOR_COMMANDS`, per-agent `*_SKILLS` maps and `*Instructions()` helpers

## 5. Doctor
- [x] 5.1 Rewrite skill drift as a byte compare of `SKILL.md`/`reference.md` per detected agent skills dir
- [x] 5.2 Warn when `oprim/workflows/` holds files for a core workflow that is no longer overridable

## 6. Tests
- [x] 6.1 `agent-skills.test.ts`: why reference keeps why/outcome/kill-criterion prompts and the decided gate (INV-SKILLS-01)
- [x] 6.2 `agent-skills.test.ts`: installed files byte-identical across all agents and across two projects with different config (INV-SKILLS-02)
- [x] 6.3 `agent-skills.test.ts`: each MCP tool named in a skill has a file-only fallback (INV-SKILLS-03)
- [x] 6.4 `install-agent.test.ts`: update removes only old oprim names, keeps user skills and text outside the oprim delimiters (INV-SKILLS-04)
- [x] 6.5 Mode/framework install-set scenarios, upgrade scenario, drift scenarios; update existing tests that assert the 27-workflow output

## 7. Docs
- [x] 7.1 Update CLAUDE.md (workflows, forking section, install-agent description) and the repo's own installed skills via `oprim update`
