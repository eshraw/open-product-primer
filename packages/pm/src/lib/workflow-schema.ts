// The PM-copilot workflows and Claude reviewer personas, as schema + template pairs (moved out of
// @open-product-primer/cli in BET-092). Bundled only: project overrides are not read.
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

// Copied to dist/workflows/ at build time by scripts/copy-workflow-assets.js.
const BUNDLED_DIR = path.join(__dirname, '..', 'workflows');

export interface WorkflowSchema {
  id: string;
  description: string;
  /** Skill directory name, written to every agent's skills directory. */
  skillName: string | null;
  /** BET-081 — Claude subagent name, written to `.claude/agents/<agent>.md` (reviewer personas). */
  agent: string | null;
  /** Install order. Absent → not installed. */
  order: number | null;
}

function fail(filePath: string, message: string): never {
  throw new Error(`Invalid workflow schema at ${filePath}: ${message}`);
}

// A skill or subagent name becomes a directory/file name, so keep it to a safe slug.
function parseName(value: unknown, key: string, filePath: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(value)) {
    fail(filePath, `"${key}" must be a lowercase slug`);
  }
  return value;
}

function parseSchema(raw: string, filePath: string): WorkflowSchema {
  let doc: unknown;
  try {
    doc = yaml.load(raw);
  } catch (err) {
    fail(filePath, (err as Error).message);
  }
  if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) fail(filePath, 'expected a YAML mapping');
  const obj = doc as Record<string, unknown>;
  if (typeof obj.id !== 'string') fail(filePath, 'missing required field "id"');
  if (typeof obj.description !== 'string') fail(filePath, 'missing required field "description"');
  if (obj.order !== undefined && obj.order !== null && !Number.isInteger(obj.order)) {
    fail(filePath, '"order" must be an integer');
  }
  return {
    id: obj.id,
    description: obj.description,
    skillName: parseName(obj.skillName, 'skillName', filePath),
    agent: parseName(obj.agent, 'agent', filePath),
    order: (obj.order as number | undefined) ?? null,
  };
}

export function loadWorkflowSchema(id: string): WorkflowSchema {
  const p = path.join(BUNDLED_DIR, `${id}.schema.yaml`);
  return parseSchema(fs.readFileSync(p, 'utf-8'), p);
}

export function loadWorkflowTemplate(id: string): string {
  return fs.readFileSync(path.join(BUNDLED_DIR, `${id}.template.md`), 'utf-8');
}

/** Ids of every bundled workflow (one per `<id>.schema.yaml`). */
export function bundledWorkflowIds(): string[] {
  return fs
    .readdirSync(BUNDLED_DIR)
    .filter((f) => f.endsWith('.schema.yaml'))
    .map((f) => f.slice(0, -'.schema.yaml'.length))
    .sort();
}

export type WorkflowInstallTarget = 'skill' | 'claude-agent';

/** The workflow ids installed for a target, sorted by `order`. */
export function workflowIdsFor(target: WorkflowInstallTarget): string[] {
  return bundledWorkflowIds()
    .map((id) => loadWorkflowSchema(id))
    .filter(
      (s) =>
        s.order !== null &&
        (target === 'skill' ? s.skillName !== null : s.agent !== null)
    )
    .sort((a, b) => (a.order as number) - (b.order as number))
    .map((s) => s.id);
}
