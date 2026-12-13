// BET-092 — the PM copilot lives in @open-product-primer/pm. INV-PM-01: core never writes or
// removes a copilot skill, persona agent or pm/ file; validate only hints, never fails.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { initCommand } from '../commands/init';
import { updateCommand } from '../commands/update';
import { bundledSkillFiles, COPILOT_AGENT_NAMES, COPILOT_SKILL_NAMES } from '../lib/skills';
import { checkCopilotLeftovers, type Check } from '../lib/integrity';
import { runValidateChecks, validateShouldFail } from '../lib/validate-run';

vi.mock('@inquirer/prompts', () => ({
  checkbox: vi.fn().mockResolvedValue([]),
  confirm: vi.fn().mockResolvedValue(false),
  select: vi.fn().mockResolvedValue('native'),
}));

let tmpDir: string;
const p = (...parts: string[]): string => path.join(tmpDir, ...parts);

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-split-'));
  vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

async function init(mode: 'product' | 'portfolio', agents: string[]): Promise<void> {
  const args = ['--name', 'acme', '--no-mcp'];
  if (mode === 'portfolio') args.push('--mode', 'portfolio');
  for (const a of agents) args.push('--agent', a);
  await initCommand().parseAsync(args, { from: 'user' });
}

function oprimSkills(rel: string): string[] {
  const dir = p(rel);
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => d.startsWith('oprim-')).sort() : [];
}

/** Writes a copilot install the way an earlier core version (or oprim-pm) left it. */
function seedCopilot(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const name of COPILOT_SKILL_NAMES) {
    for (const rel of ['.claude/skills', '.agents/skills']) files[`${rel}/${name}/SKILL.md`] = `# ${name}\n`;
  }
  for (const name of COPILOT_AGENT_NAMES) files[`.claude/agents/${name}.md`] = `# ${name}\n`;
  files['pm/inbox.md'] = '- [ ] keep me\n';
  files['STATE.md'] = '# State\n';
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(p(rel)), { recursive: true });
    fs.writeFileSync(p(rel), content);
  }
  return files;
}

describe('core installs no copilot', () => {
  it('portfolio init with Claude and Codex writes only oprim-why and oprim-portfolio, no personas, no personal files', async () => {
    await init('portfolio', ['claude', 'codex']);
    expect(oprimSkills('.claude/skills')).toEqual(['oprim-portfolio', 'oprim-why']);
    expect(oprimSkills('.agents/skills')).toEqual(['oprim-portfolio', 'oprim-why']);
    expect(fs.existsSync(p('.claude', 'agents'))).toBe(false);
    for (const rel of ['STATE.md', 'inbox.md', 'wiki', 'pm']) expect(fs.existsSync(p(rel)), rel).toBe(false);
    const agentsMd = fs.readFileSync(p('AGENTS.md'), 'utf-8');
    for (const name of COPILOT_SKILL_NAMES) expect(agentsMd).not.toContain(name);
  });

  it('the core package bundles no workflow schemas', () => {
    expect(fs.existsSync(path.join(__dirname, '..', 'workflows'))).toBe(false);
  });
});

describe('INV-PM-01', () => {
  it('init and update leave an existing copilot install byte-identical', async () => {
    await init('portfolio', ['claude', 'codex']);
    const files = seedCopilot();
    await init('portfolio', ['claude', 'codex']);
    await updateCommand().parseAsync(['--no-mcp'], { from: 'user' });
    for (const [rel, content] of Object.entries(files)) expect(fs.readFileSync(p(rel), 'utf-8'), rel).toBe(content);
  });
});

describe('copilot hint in validate', () => {
  it('shows one info hint for earlier copilot files without pm/, and --ci still passes', async () => {
    await init('portfolio', ['claude']);
    fs.mkdirSync(p('.claude', 'skills', 'oprim-capture'), { recursive: true });
    fs.writeFileSync(p('.claude', 'skills', 'oprim-capture', 'SKILL.md'), '# capture\n');
    fs.writeFileSync(p('inbox.md'), '-\n');
    await updateCommand().parseAsync(['--no-mcp'], { from: 'user' });
    expect(fs.existsSync(p('.claude', 'skills', 'oprim-capture', 'SKILL.md'))).toBe(true);

    const checks = runValidateChecks(tmpDir);
    const hints = checks.filter((c) => c.name.startsWith('pm copilot:'));
    expect(hints).toHaveLength(1);
    expect(hints[0]).toMatchObject({ pass: false, required: false, info: true });
    expect(hints[0].note).toContain('@open-product-primer/pm');
    expect(hints[0].note).toContain('--adopt-root-files');
    expect(validateShouldFail(checks, true)).toBe(false);
  });

  it('says nothing once pm/ exists, or when there is nothing to adopt', () => {
    const none: Check[] = [];
    checkCopilotLeftovers(tmpDir, none);
    expect(none).toEqual([]);

    fs.writeFileSync(p('STATE.md'), '# State\n');
    fs.mkdirSync(p('pm'));
    const withPm: Check[] = [];
    checkCopilotLeftovers(tmpDir, withPm);
    expect(withPm).toEqual([]);
  });
});

describe('core skills', () => {
  it('carry no ask-first markers: ask-first is read from config at run time (BET-089)', () => {
    for (const skill of ['oprim-why', 'oprim-how', 'oprim-portfolio'] as const) {
      for (const content of Object.values(bundledSkillFiles(skill))) expect(content).not.toContain('oprim:portfolio');
    }
    expect(bundledSkillFiles('oprim-why')['SKILL.md']).toMatch(/`mode: portfolio` and no `ask_first: false`/);
  });

  it('oprim-portfolio prioritize never edits a bet.md and only proposes', () => {
    const body = bundledSkillFiles('oprim-portfolio')['reference.md'];
    const prioritize = body.slice(body.indexOf('## Prioritize'));
    expect(prioritize).toContain('**never edit any `bet.md`**');
    expect(prioritize).toContain('oprim status --portfolio --json');
    expect(prioritize).toMatch(/nothing was written/);
    expect(prioritize).toMatch(/addressed to its owner and never phrased as a diff/);
    for (const input of ['Objectives', 'Risk', 'Door', 'Rationale']) expect(prioritize).toContain(input);
    expect(prioritize).toContain('There is no hidden score');
  });
});
