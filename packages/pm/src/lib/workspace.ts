// Read-only view of the oprim workspace the copilot installs into (INV-PM-02: nothing here
// writes under oprim/). The agent table and detection mirror @open-product-primer/cli's
// lib/skills.ts AGENT_SKILLS_DIR and lib/detect.ts detectAvailableAgents(); agent-table.test.ts
// fails if the two drift.
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

export type Agent = 'claude' | 'cursor' | 'codex' | 'gemini' | 'poolside' | 'vibe' | 'qwen' | 'kimi' | 'dsh';
export type WorkspaceMode = 'product' | 'portfolio';

export const AGENT_SKILLS_DIR: Record<Agent, string> = {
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

export const SUPPORTED_AGENTS = Object.keys(AGENT_SKILLS_DIR) as Agent[];

// The file or directory whose presence marks each agent's environment.
const AGENT_MARKER: Record<Agent, string> = {
  claude: '.claude',
  cursor: '.cursor',
  codex: 'AGENTS.md',
  gemini: 'GEMINI.md',
  poolside: '.poolside',
  vibe: '.vibe',
  qwen: '.qwen',
  kimi: '.kimi',
  dsh: '.dsh',
};

export function isAgent(value: string): value is Agent {
  return value in AGENT_SKILLS_DIR;
}

export function detectAgents(projectRoot: string): Agent[] {
  return SUPPORTED_AGENTS.filter((a) => fs.existsSync(path.join(projectRoot, AGENT_MARKER[a])));
}

export function configPath(projectRoot: string): string {
  return path.join(projectRoot, 'oprim', 'config.yaml');
}

export function hasWorkspace(projectRoot: string): boolean {
  return fs.existsSync(configPath(projectRoot));
}

/** The parsed `oprim/config.yaml`, or {} when it is missing or unparseable. */
export function readConfig(projectRoot: string): Record<string, unknown> {
  const p = configPath(projectRoot);
  if (!fs.existsSync(p)) return {};
  try {
    const parsed = yaml.load(fs.readFileSync(p, 'utf-8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** `mode:` — absent or unknown → product, like the core's readWorkspaceMode(). */
export function readWorkspaceMode(projectRoot: string): WorkspaceMode {
  return readConfig(projectRoot).mode === 'portfolio' ? 'portfolio' : 'product';
}

/** Agents to install for: `--agent` flags, else `agents:` in oprim/config.yaml, else detection. */
export function resolveAgents(projectRoot: string, flags: string[]): { agents: Agent[]; unknown: string[] } {
  let source: string[];
  if (flags.length > 0) {
    source = flags;
  } else {
    const configured = readConfig(projectRoot).agents;
    source = Array.isArray(configured) ? configured.map(String) : detectAgents(projectRoot);
  }
  const unknown = source.filter((a) => !isAgent(a));
  const agents = Array.from(new Set(source.filter(isAgent)));
  return { agents, unknown };
}
