// BET-089 — the three oprim skills and where each agent reads them. Skill files are static: the
// same bytes go to every agent and every project (INV-SKILLS-02); anything project-specific
// (mode, spec framework, rules) is read from oprim/config.yaml by the agent at run time.
import * as fs from 'fs';
import * as path from 'path';
import type { WorkspaceMode } from './workspace-mode';

// Bundled skills ship at dist/skills/ (copied by scripts/copy-workflow-assets.js).
const BUNDLED_DIR = path.join(__dirname, '..', 'skills');

export const CORE_SKILLS = ['oprim-why', 'oprim-how', 'oprim-portfolio'] as const;
export type CoreSkill = (typeof CORE_SKILLS)[number];
export const SKILL_FILES = ['SKILL.md', 'reference.md'] as const;

export type SkillAgent = 'claude' | 'cursor' | 'codex' | 'gemini' | 'poolside' | 'vibe' | 'qwen' | 'kimi' | 'dsh';

/** Each agent's project skills directory (relative to the project root). */
export const AGENT_SKILLS_DIR: Record<SkillAgent, string> = {
  claude: '.claude/skills',
  cursor: '.cursor/skills',
  codex: '.agents/skills',
  gemini: '.gemini/skills',
  poolside: '.poolside/skills',
  vibe: '.vibe/skills',
  qwen: '.qwen/skills',
  kimi: '.skills', // Kimi discovers project skills from .skills/, not .kimi/skills/
  dsh: '.dsh/skills',
};

/** Agents that also read a root instruction file; they get a short pointer block in it. */
export const AGENT_INSTRUCTION_FILE: Partial<Record<SkillAgent, string>> = {
  codex: 'AGENTS.md',
  gemini: 'GEMINI.md',
  poolside: 'AGENTS.md',
  vibe: 'AGENTS.md',
  qwen: 'AGENTS.md',
  kimi: 'AGENTS.md',
  dsh: 'AGENTS.md',
};

/** Which of the three skills a workspace installs: why always; how only for a product with specs; portfolio only in portfolio mode. */
export function coreSkillsFor(mode: WorkspaceMode, framework: string): CoreSkill[] {
  if (mode === 'portfolio') return ['oprim-why', 'oprim-portfolio'];
  return framework === 'native' || framework === 'openspec' ? ['oprim-why', 'oprim-how'] : ['oprim-why'];
}

/** The bundled files of one skill, keyed by file name. */
export function bundledSkillFiles(skill: CoreSkill): Record<string, string> {
  return Object.fromEntries(
    SKILL_FILES.map((file) => [file, fs.readFileSync(path.join(BUNDLED_DIR, skill, file), 'utf-8')])
  );
}

// Names shipped by oprim before BET-089. `oprim update` removes exactly these, never a glob over
// `oprim-*`, so a user's own skills are never touched (INV-SKILLS-04).
/**
 * BET-092 — the PM-copilot skills and Claude persona agents that core installed before the split.
 * @open-product-primer/pm owns them now; core never writes or removes them (INV-PM-01) and only
 * looks for them to hint at installing the copilot.
 */
export const COPILOT_SKILL_NAMES = [
  'oprim-capture',
  'oprim-triage',
  'oprim-ingest',
  'oprim-start-day',
  'oprim-plan-week',
  'oprim-stakeholder-update',
  'oprim-roadmap-comms',
  'oprim-publish',
] as const;
export const COPILOT_AGENT_NAMES = ['c-level', 'eng-lead', 'data-eng'] as const;

export const LEGACY_SKILL_NAMES = [
  'oprim-bet',
  'oprim-pdr',
  'oprim-criteria',
  'oprim-review',
  'oprim-archive',
  'oprim-sequence',
  'oprim-explore',
  'oprim-reconcile',
  'oprim-context-init',
  'oprim-spec',
  'oprim-note',
  'oprim-objective',
  'oprim-delegate',
  'oprim-prioritize',
  'oprim-tutorial',
  'oprim:context',
];

export const LEGACY_CLAUDE_COMMANDS = [
  'archive.md',
  'bet.md',
  'context-init.md',
  'criteria.md',
  'delegate.md',
  'explore.md',
  'ingest.md',
  'pdr.md',
  'plan-week.md',
  'prioritize.md',
  'promote.md',
  'publish.md',
  'reconcile.md',
  'review.md',
  'roadmap-comms.md',
  'sequence.md',
  'stakeholder-update.md',
  'start-day.md',
  'triage.md',
];

export const LEGACY_CURSOR_COMMANDS = [
  'oprim-bet.md',
  'oprim-criteria.md',
  'oprim-delegate.md',
  'oprim-ingest.md',
  'oprim-note.md',
  'oprim-objective.md',
  'oprim-pdr.md',
  'oprim-plan-week.md',
  'oprim-prioritize.md',
  'oprim-promote.md',
  'oprim-publish.md',
  'oprim-review.md',
  'oprim-roadmap-comms.md',
  'oprim-sequence.md',
  'oprim-stakeholder-update.md',
  'oprim-start-day.md',
  'oprim-triage.md',
];

const SKILL_SUMMARY: Record<CoreSkill, string> = {
  'oprim-why': 'explore a problem, create or decide a bet, write a PDR, sequence the board, set outcome metrics, review KPIs, close a bet',
  'oprim-how': "write a decided bet's spec delta (requirements, scenarios, invariants, design, tasks) or promote it to OpenSpec",
  'oprim-portfolio': 'objectives, delegating bets to products, cross-product prioritization',
};

/** The `<!-- oprim:start -->` block for AGENTS.md / GEMINI.md: a pointer to the skills, never workflow text. */
export function instructionPointer(skills: readonly string[]): string {
  const lines = skills.map((s) =>
    s in SKILL_SUMMARY ? `- \`${s}\` — ${SKILL_SUMMARY[s as CoreSkill]}` : `- \`${s}\``
  );
  return [
    '',
    '## oprim',
    '',
    "This project keeps its product decisions in `oprim/` (bets, PDRs, specs). Use these skills, installed in your agent's skills directory (e.g. `.agents/skills/<name>/SKILL.md`); each points to a `reference.md` beside it:",
    '',
    ...lines,
    '',
    'Without the skills, the `oprim/` files are the contract: edit them directly and run `oprim validate`.',
    '',
  ].join('\n');
}
