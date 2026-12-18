// BET-092 — what `oprim-pm init`/`update` write. Only the copilot's own fixed skill and agent names
// and files under pm/ (INV-PM-03); never anything under oprim/ (INV-PM-02).
import * as fs from 'fs';
import * as path from 'path';
import { loadWorkflowSchema, workflowIdsFor } from './workflow-schema';
import { renderSkillBody } from './workflow-renderer';
import { AGENT_SKILLS_DIR, type Agent } from './workspace';

const stateBody = `# State

<!-- Personal: oprim never exports pm/. Your current working picture: what you are focused on,
     what is in flight, what is blocked. oprim-start-day and oprim-plan-week read and update these
     four sections (keep the headings); no CLI parses it. -->

## Focus
-

## In progress
-

## Blockers
-

## Last commands
<!-- One line per PM workflow run: YYYY-MM-DD <command> — newest last. -->
`;

const inboxBody = `# Inbox

<!-- Personal, never exported. Capture first, triage later: one line per item. -->

-
`;

const wikiLogBody = `# Wiki log

<!-- Append-only. One dated entry per meeting, conversation or finding. People notes go in
     pm/wiki/people/, per-product notes in pm/wiki/products/, decision context in pm/wiki/decisions/. -->
`;

/** Every file `oprim-pm init` scaffolds (never overwriting), relative to the project root. */
export const PM_SCAFFOLD: ReadonlyArray<{ path: string; content: string }> = [
  { path: 'pm/STATE.md', content: stateBody },
  { path: 'pm/inbox.md', content: inboxBody },
  { path: 'pm/wiki/log.md', content: wikiLogBody },
  { path: 'pm/wiki/people/.gitkeep', content: '' },
  { path: 'pm/wiki/products/.gitkeep', content: '' },
  { path: 'pm/wiki/decisions/.gitkeep', content: '' },
  { path: 'pm/outputs/.gitkeep', content: '' },
];

function abs(projectRoot: string, rel: string): string {
  return path.join(projectRoot, ...rel.split('/'));
}

function writeFile(file: string, content: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf-8');
}

/** Writes the pm/ scaffold, skipping every file that exists. Returns the paths written. */
export function scaffoldPm(projectRoot: string): string[] {
  const written: string[] = [];
  for (const file of PM_SCAFFOLD) {
    const p = abs(projectRoot, file.path);
    if (fs.existsSync(p)) continue;
    writeFile(p, file.content);
    written.push(file.path);
  }
  return written;
}

/** The copilot skill names, in install order. */
export function copilotSkillNames(): string[] {
  return workflowIdsFor('skill').map((id) => loadWorkflowSchema(id).skillName as string);
}

/** The Claude reviewer-persona agent names, in install order. */
export function copilotAgentNames(): string[] {
  return workflowIdsFor('claude-agent').map((id) => loadWorkflowSchema(id).agent as string);
}

/**
 * Writes the copilot skills into each agent's skills directory and, for Claude, the reviewer
 * personas into .claude/agents/. Skills are rendered with this workspace's ask-first rules.
 * Returns the paths written, relative to the project root.
 */
export function installCopilot(projectRoot: string, agents: readonly Agent[]): string[] {
  const written: string[] = [];
  const seen = new Set<string>();
  for (const agent of agents) {
    const skillsRel = AGENT_SKILLS_DIR[agent];
    if (seen.has(skillsRel)) continue;
    seen.add(skillsRel);
    for (const id of workflowIdsFor('skill')) {
      const rel = `${skillsRel}/${loadWorkflowSchema(id).skillName}/SKILL.md`;
      writeFile(abs(projectRoot, rel), renderSkillBody(id, projectRoot));
      written.push(rel);
    }
    if (agent === 'claude') {
      for (const id of workflowIdsFor('claude-agent')) {
        const rel = `.claude/agents/${loadWorkflowSchema(id).agent}.md`;
        writeFile(abs(projectRoot, rel), renderSkillBody(id, projectRoot));
        written.push(rel);
      }
    }
  }
  return written;
}

// ─── Adopting root personal files from a pre-BET-092 portfolio workspace ─────────────────────

/** Root personal paths a core `oprim init --mode portfolio` used to scaffold. */
export const ROOT_PERSONAL_PATHS = ['STATE.md', 'inbox.md', 'wiki', 'outputs'] as const;

/** outputs/handoffs/ stays at the root: oprim-portfolio's delegate step writes it. */
const KEEP_AT_ROOT = 'outputs/handoffs';

export interface AdoptMove {
  from: string;
  to: string;
  /** The target already holds the same bytes (or untouched scaffold): only the source goes. */
  dropSourceOnly: boolean;
}

export interface AdoptPlan {
  moves: AdoptMove[];
  problems: string[];
}

function listFiles(projectRoot: string, rel: string): string[] {
  const p = abs(projectRoot, rel);
  if (!fs.existsSync(p)) return [];
  if (!fs.statSync(p).isDirectory()) return [rel];
  if (rel === KEEP_AT_ROOT) return [];
  return fs
    .readdirSync(p)
    .sort()
    .flatMap((name) => listFiles(projectRoot, `${rel}/${name}`));
}

/** True when any root personal file other than outputs/handoffs/ exists. */
export function hasRootPersonalFiles(projectRoot: string): boolean {
  return ROOT_PERSONAL_PATHS.some((rel) => listFiles(projectRoot, rel).length > 0);
}

/** Plans moving root personal files into pm/. A target with different content is a problem. */
export function planAdoptRootFiles(projectRoot: string): AdoptPlan {
  const scaffold = new Map(PM_SCAFFOLD.map((f) => [f.path, f.content]));
  const moves: AdoptMove[] = [];
  const problems: string[] = [];
  for (const from of ROOT_PERSONAL_PATHS.flatMap((rel) => listFiles(projectRoot, rel))) {
    const to = `pm/${from}`;
    const target = abs(projectRoot, to);
    if (!fs.existsSync(target)) {
      moves.push({ from, to, dropSourceOnly: false });
      continue;
    }
    const existing = fs.readFileSync(target, 'utf-8');
    if (existing === fs.readFileSync(abs(projectRoot, from), 'utf-8')) {
      moves.push({ from, to, dropSourceOnly: true });
    } else if (scaffold.get(to) === existing) {
      moves.push({ from, to, dropSourceOnly: false });
    } else {
      problems.push(`${to} already exists and differs from ${from}`);
    }
  }
  return { moves, problems };
}

function removeEmptyDirs(projectRoot: string, rel: string): void {
  const p = abs(projectRoot, rel);
  if (!fs.existsSync(p) || !fs.statSync(p).isDirectory()) return;
  for (const name of fs.readdirSync(p)) removeEmptyDirs(projectRoot, `${rel}/${name}`);
  if (fs.readdirSync(p).length === 0) fs.rmdirSync(p);
}

/** Applies a problem-free plan; refuses one with problems (nothing written). */
export function applyAdoptPlan(projectRoot: string, plan: AdoptPlan): void {
  if (plan.problems.length > 0) throw new Error(`refusing to adopt root files: ${plan.problems.join('; ')}`);
  for (const move of plan.moves) {
    const from = abs(projectRoot, move.from);
    if (move.dropSourceOnly) {
      fs.rmSync(from);
      continue;
    }
    const to = abs(projectRoot, move.to);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.rmSync(to, { force: true });
    fs.renameSync(from, to);
  }
  for (const rel of ['wiki', 'outputs']) removeEmptyDirs(projectRoot, rel);
}
