import * as path from 'path';
import * as fs from 'fs';
import { OPRIM_CONTEXT_SKILL_STEP } from './install-agent';
import { loadWorkflowSchema, workflowIdsFor } from './workflow-schema';
import { renderSkillBody } from './workflow-renderer';
import { renderContextFor } from './workflow-rules';
import type { WorkspaceMode } from './workspace-mode';
import { isQualifiedRef } from './portfolio/refs';
import { loadBets, computeBoard, detectLayout, findBlockedByCycles } from './bets';
import { findLegacyCriteria } from './migrate-fold';

export interface Check {
  name: string;
  pass: boolean;
  note?: string;
  required: boolean;
  /** BET-088 — information only: reported, but never fails `validate`, even with --strict. */
  info?: boolean;
}

/**
 * BET-085 — bet state lives in each `bet.md`'s frontmatter. Required: a local v3 layout, missing
 * or invalid frontmatter, status ⇔ `_closed/` disagreement, duplicate IDs. Non-required: stale
 * lane/rank on closed bets, dangling or map-shaped `blocked_by` entries, `blocked_by` cycles among
 * open bets, and the Now lane above `sequencing.wip_limits.now`. Qualified `<source>:<ID>` entries
 * are left to checkCrossProductRefs.
 */
export function checkBetIntegrity(projectRoot: string, checks: Check[]): void {
  if (!fs.existsSync(path.join(projectRoot, 'oprim'))) return;

  if (detectLayout(projectRoot) === 'v3') {
    checks.push({
      name: 'bets: workspace is on the v3 layout (sequence.yaml / bets/pending / bets/archived)',
      pass: false,
      note: "Run 'oprim migrate' to move bet state into bet.md frontmatter",
      required: true,
    });
    return;
  }

  checkLegacyFoldArtifacts(projectRoot, checks);

  const { bets, problems, wipLimits } = loadBets(projectRoot);
  for (const p of problems) {
    checks.push({ name: `bets: ${p.message}`, pass: false, note: p.file, required: p.required });
  }
  if (!problems.some((p) => p.required)) {
    const open = bets.filter((b) => !b.closed).length;
    checks.push({ name: `bets: ${open} open, ${bets.length - open} closed — frontmatter valid`, pass: true, required: true });
  }

  const board = computeBoard(bets);
  const wipLimit = wipLimits.now;
  if (wipLimit !== undefined && board.now.length > wipLimit) {
    checks.push({
      name: `sequence: WIP limit exceeded (${board.now.length} active, limit ${wipLimit})`,
      pass: false,
      note: 'Move a bet out of lane: now, or raise sequencing.wip_limits.now in oprim/config.yaml',
      required: false,
    });
  }

  const known = new Set(bets.map((b) => b.id));
  for (const bet of bets) {
    if (bet.closed) continue;
    for (const ref of bet.blocked_by) {
      // BET-076: `checkout: BET-012` (with a space) is a YAML map, not a reference.
      if (ref !== null && typeof ref === 'object' && !Array.isArray(ref)) {
        const suggestion = Object.entries(ref as Record<string, unknown>)
          .map(([k, v]) => `${k}:${String(v)}`)
          .join(', ');
        checks.push({
          name: `sequence: ${bet.id} blocked_by entry parsed as a map — write it as ${suggestion}`,
          pass: false,
          note: 'Remove the space after the colon so YAML reads it as a <source>:<ID> reference',
          required: false,
        });
        continue;
      }
      if (isQualifiedRef(ref)) continue;
      if (!known.has(String(ref).trim())) {
        checks.push({
          name: `sequence: dangling blocked_by reference ${String(ref)}`,
          pass: false,
          note: `${bet.id} is blocked by ${String(ref)}, which matches no bet in oprim/bets/ or oprim/bets/_closed/`,
          required: false,
        });
      }
    }
  }

  for (const cycle of findBlockedByCycles(bets)) {
    checks.push({
      name: `sequence: blocked_by cycle ${cycle.join(' → ')}`,
      pass: false,
      note: 'None of these bets can start until one of the blocked_by entries is removed',
      required: false,
    });
  }
}

/**
 * BET-086 — notes, criteria contracts and KPI reviews now live in bet.md. A leftover
 * `oprim/notes/`, bet `criteria.yaml` or `oprim/reviews/` is a required failure pointing at
 * `oprim migrate` (criteria.yaml is never read as a fallback).
 */
export function checkLegacyFoldArtifacts(projectRoot: string, checks: Check[]): void {
  const rel = (p: string): string => path.relative(projectRoot, p).split(path.sep).join('/');
  const leftovers = [
    ...['notes', 'reviews'].map((d) => path.join(projectRoot, 'oprim', d)).filter((p) => fs.existsSync(p)).map((p) => `${rel(p)}/`),
    ...findLegacyCriteria(projectRoot).map(rel),
  ];
  if (leftovers.length === 0) return;
  checks.push({
    name: `bets: notes, criteria.yaml and reviews now live in bet.md — found ${leftovers.join(', ')}`,
    pass: false,
    note: "Run 'oprim migrate' to fold them into bet.md",
    required: true,
  });
}

export function checkSkillVersionDrift(projectRoot: string, checks: Check[]): void {
  const ctx = renderContextFor(projectRoot);
  checkAgentVersionDrift(projectRoot, ctx.mode, checks);

  const skillsDir = path.join(projectRoot, '.claude', 'skills');
  if (!fs.existsSync(skillsDir)) return;

  // Bundled defaults (no project overrides), rendered for this workspace's mode and ask-first
  // rules — a portfolio install legitimately differs from the product rendering (BET-080).
  const bundledSkills: Record<string, string> = Object.fromEntries(
    workflowIdsFor('claude-skill', ctx.mode).map((id) => [
      loadWorkflowSchema(id).skillName as string,
      renderSkillBody(id, undefined, ctx),
    ])
  );
  bundledSkills['oprim-spec'] = renderSkillBody('spec-authoring', undefined, ctx);

  for (const [name, bundledContent] of Object.entries(bundledSkills)) {
    const skillPath = path.join(skillsDir, name, 'SKILL.md');
    if (!fs.existsSync(skillPath)) continue;

    const installed = fs.readFileSync(skillPath, 'utf-8');
    const stripped = installed.replace('\n\n' + OPRIM_CONTEXT_SKILL_STEP + '\n\n', '\n\n');
    if (stripped !== bundledContent) {
      checks.push({
        name: `agent: Claude skill ${name} is out of date`,
        pass: false,
        note: "Run 'oprim update' to refresh",
        required: false,
      });
    }
  }
}

// BET-081 — installed reviewer-persona subagents (.claude/agents/<name>.md) vs the bundled bodies.
function checkAgentVersionDrift(projectRoot: string, mode: WorkspaceMode, checks: Check[]): void {
  const agentsDir = path.join(projectRoot, '.claude', 'agents');
  if (!fs.existsSync(agentsDir)) return;
  for (const id of workflowIdsFor('claude-agent', mode)) {
    const name = loadWorkflowSchema(id).claude.agent as string;
    const agentPath = path.join(agentsDir, `${name}.md`);
    if (!fs.existsSync(agentPath)) continue;
    if (fs.readFileSync(agentPath, 'utf-8') !== renderSkillBody(id, undefined, { mode, askFirst: {} })) {
      checks.push({
        name: `agent: Claude subagent ${name} is out of date`,
        pass: false,
        note: "Run 'oprim update' to refresh",
        required: false,
      });
    }
  }
}
