// BET-080 — PM inbox / daily-planning workflows and the portfolio "ask first" rule.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { initCommand } from '../commands/init';
import { checkbox, confirm, select } from '@inquirer/prompts';
import { installAgentSkills } from '../lib/install-agent';
import { renderSkillBody } from '../lib/workflow-renderer';
import { bundledSkillFiles } from '../lib/skills';
import { applyAskFirstBlocks, readAskFirstRules, renderContextFor } from '../lib/workflow-rules';
import { checkSkillVersionDrift, type Check } from '../lib/integrity';

vi.mock('@inquirer/prompts', () => ({
  checkbox: vi.fn().mockResolvedValue([]),
  confirm: vi.fn().mockResolvedValue(false),
  select: vi.fn().mockResolvedValue('openspec'),
}));

const PM_WORKFLOWS = ['capture', 'triage', 'ingest', 'start-day', 'plan-week'];
const ASK_FIRST_MARKER = 'oprim:portfolio';

let tmpDir: string;
const p = (...parts: string[]): string => path.join(tmpDir, ...parts);
const read = (...parts: string[]): string => fs.readFileSync(p(...parts), 'utf-8');

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-pm-'));
  vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
  vi.mocked(confirm).mockReset().mockResolvedValue(false);
  vi.mocked(checkbox).mockReset().mockResolvedValue([]);
  vi.mocked(select).mockReset().mockResolvedValue('openspec');
});

async function init(mode: 'product' | 'portfolio', agents: string[]): Promise<void> {
  const args = ['--name', 'acme'];
  if (mode === 'portfolio') args.push('--mode', 'portfolio');
  for (const a of agents) args.push('--agent', a);
  await initCommand().parseAsync(args, { from: 'user' });
}

function setRules(yamlBlock: string): void {
  const configPath = p('oprim', 'config.yaml');
  fs.writeFileSync(configPath, read('oprim', 'config.yaml').replace(/^rules: \{\}$/m, yamlBlock));
}

describe('PM workflows install', () => {
  it('portfolio mode installs all five as skills for every agent surface (BET-089: no commands)', async () => {
    await init('portfolio', ['claude', 'cursor', 'codex', 'poolside']);
    for (const id of PM_WORKFLOWS) {
      for (const dir of ['.claude', '.cursor', '.agents', '.poolside']) {
        expect(fs.existsSync(p(dir, 'skills', `oprim-${id}`, 'SKILL.md'))).toBe(true);
      }
    }
    expect(fs.existsSync(p('.claude', 'commands'))).toBe(false);
    expect(fs.existsSync(p('.cursor', 'commands'))).toBe(false);
    const agentsMd = read('AGENTS.md');
    for (const id of PM_WORKFLOWS) expect(agentsMd).toContain(`\`oprim-${id}\``);
  });

  it('product mode installs none of them', async () => {
    await init('product', ['claude', 'cursor', 'codex', 'poolside']);
    for (const id of PM_WORKFLOWS) {
      expect(fs.existsSync(p('.claude', 'skills', `oprim-${id}`))).toBe(false);
      expect(fs.existsSync(p('.poolside', 'skills', `oprim-${id}`))).toBe(false);
      expect(fs.existsSync(p('.cursor', 'skills', `oprim-${id}`))).toBe(false);
    }
    expect(read('AGENTS.md')).not.toContain('oprim-capture');
  });

  it('the portfolio STATE.md scaffold carries the four sections the workflows maintain', async () => {
    await init('portfolio', []);
    const state = read('STATE.md');
    for (const h of ['## Focus', '## In progress', '## Blockers', '## Last commands']) expect(state).toContain(h);
  });
});

describe('PM workflow content', () => {
  it('capture appends a timestamped checkbox line without asking anything else', () => {
    const body = renderSkillBody('capture');
    expect(body).toContain('- [ ] <YYYY-MM-DD HH:MM> <text>');
    expect(body).toMatch(/do not ask follow-up questions/);
  });

  it('triage asks one question per item and confirms before product writes', () => {
    const body = renderSkillBody('triage');
    expect(body).toMatch(/exactly one question per item/i);
    expect(body).toContain('outputs/handoffs/');
    expect(body).toMatch(/Only on "yes", write/);
    expect(body).toContain('→ discarded');
  });

  it('ingest is append-only and confirms twice before writing into a product', () => {
    const body = renderSkillBody('ingest');
    expect(body).toMatch(/Never edit, reorder or delete an existing line/);
    expect(body).toMatch(/Nothing outside `wiki\/` is written until the user confirms/);
    expect(body).toMatch(/separate confirmation/);
  });

  it('start-day and plan-week fall back to oprim status --json and treat calendar/chat as optional', () => {
    for (const id of ['start-day', 'plan-week']) {
      const body = renderSkillBody(id);
      expect(body).toContain('oprim status --portfolio --json');
      expect(body).toContain('oprim status --json');
      expect(body).not.toContain('sequence.yaml');
      expect(body).toMatch(/only if such tools are available/);
      expect(body).toMatch(/skip this step silently/);
      for (const h of ['## Focus', '## In progress', '## Blockers', '## Last commands']) expect(body).toContain(h);
    }
  });
});

describe('applyAskFirstBlocks', () => {
  const S = '<!-- oprim:portfolio:start -->';
  const E = '<!-- oprim:portfolio:end -->';
  it('paragraph, list-item and inline-sentence blocks strip back to the original text', () => {
    expect(applyAskFirstBlocks(`A\n\n${S}\n### X\nbody\n${E}\n\nB`, false)).toBe('A\n\nB');
    expect(applyAskFirstBlocks(`1. a\n${S}\n1b. x\n${E}\n2. b`, false)).toBe('1. a\n2. b');
    expect(applyAskFirstBlocks(`one. ${S}Ask. ${E}Two.`, false)).toBe('one. Two.');
  });
  it('keeping a block removes only its delimiters', () => {
    expect(applyAskFirstBlocks(`A\n\n${S}\n### X\n${E}\n\nB`, true)).toBe('A\n\n### X\n\nB');
    expect(applyAskFirstBlocks(`1. a\n${S}\n1b. x\n${E}\n2. b`, true)).toBe('1. a\n1b. x\n2. b');
    expect(applyAskFirstBlocks(`one. ${S}Ask. ${E}Two.`, true)).toBe('one. Ask. Two.');
  });
});

describe('ask-first rule', () => {
  it('the core skills carry no portfolio markers: ask-first is read from config at run time (BET-089)', () => {
    for (const skill of ['oprim-why', 'oprim-how', 'oprim-portfolio'] as const) {
      for (const content of Object.values(bundledSkillFiles(skill))) expect(content).not.toContain(ASK_FIRST_MARKER);
    }
    expect(bundledSkillFiles('oprim-why')['SKILL.md']).toMatch(/`mode: portfolio` and no `ask_first: false`/);
  });

  it('PM-loop skills keep the ask-first block in portfolio mode; rules.<id>.ask_first: false turns it off', async () => {
    await init('portfolio', ['claude']);
    const on = read('.claude', 'skills', 'oprim-stakeholder-update', 'SKILL.md');
    expect(on).not.toContain(ASK_FIRST_MARKER);
    setRules('rules:\n  stakeholder-update:\n    ask_first: false\n');
    installAgentSkills('claude', tmpDir, 'none');
    const off = read('.claude', 'skills', 'oprim-stakeholder-update', 'SKILL.md');
    expect(off.length).toBeLessThan(on.length);
    expect(read('.claude', 'skills', 'oprim-roadmap-comms', 'SKILL.md')).toBe(
      renderSkillBody('roadmap-comms', undefined, { mode: 'portfolio', askFirst: {} })
    );
  });

  it('readAskFirstRules: map rules with ask_first parse, string rules are ignored', async () => {
    await init('product', ['claude']);
    setRules('rules:\n  bet:\n    text: "Always link an objective"\n    ask_first: true\n  pdr: "Cite evidence"\n');
    expect(readAskFirstRules(tmpDir)).toEqual({ bet: true });
  });

  it('skill-drift check passes on a fresh portfolio install', async () => {
    await init('portfolio', ['claude']);
    const checks: Check[] = [];
    checkSkillVersionDrift(tmpDir, checks);
    expect(checks).toEqual([]);
    expect(renderContextFor(tmpDir).mode).toBe('portfolio');
  });
});
