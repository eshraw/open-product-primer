// BET-092 — `oprim-pm init`/`update`: INV-PM-02 (never writes under oprim/), INV-PM-03 (only its
// own names and pm/), zero prompts, refusal without a workspace, and --adopt-root-files.
import * as fs from 'fs';
import { describe, it, expect, afterEach } from 'vitest';
import { buildProgram } from '../program';
import { PM_SCAFFOLD, copilotAgentNames, copilotSkillNames } from '../lib/install';
import { AGENT_SKILLS_DIR, detectAgents } from '../lib/workspace';
import { makeWorkspace, snapshot, type Workspace } from './helpers';
// Monorepo-only drift guard: the copilot mirrors the core's agent table rather than depending on it.
import { AGENT_SKILLS_DIR as CORE_AGENT_SKILLS_DIR } from '../../../cli/src/lib/skills';
import { detectAvailableAgents as coreDetect } from '../../../cli/src/lib/detect';

let ws: Workspace;
afterEach(() => ws.cleanup());

describe('oprim-pm surface', () => {
  it('--help lists exactly init and update', () => {
    ws = makeWorkspace(null);
    const names = buildProgram().commands.map((c) => c.name());
    expect(names).toEqual(['init', 'update']);
  });
});

describe('workspace requirement', () => {
  it('init without oprim/ exits non-zero, points to oprim init and writes nothing', async () => {
    ws = makeWorkspace(null);
    fs.mkdirSync(ws.p('.claude'));
    await ws.run('init');
    expect(process.exitCode).toBe(1);
    expect(snapshot(ws.root)).toEqual({});
    expect(fs.readdirSync(ws.root)).toEqual(['.claude']);
    expect(String((console.error as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][0])).toContain("'oprim init'");
  });

  it('update without oprim/ exits non-zero', async () => {
    ws = makeWorkspace(null);
    await ws.run('update', '--agent', 'claude');
    expect(process.exitCode).toBe(1);
    expect(fs.readdirSync(ws.root)).toEqual([]);
  });
});

describe('agent resolution (zero prompts)', () => {
  it('flags win, then oprim/config.yaml agents:, then detection', async () => {
    ws = makeWorkspace('product', 'agents:\n  - cursor\n');
    fs.mkdirSync(ws.p('.claude'));
    await ws.run('init');
    expect(fs.existsSync(ws.p('.cursor', 'skills', 'oprim-capture'))).toBe(true);
    expect(fs.existsSync(ws.p('.claude', 'skills'))).toBe(false);

    await ws.run('update', '--agent', 'claude');
    expect(fs.existsSync(ws.p('.claude', 'skills', 'oprim-capture'))).toBe(true);
  });

  it('falls back to detection when the config names no agents', async () => {
    ws = makeWorkspace('product');
    fs.writeFileSync(ws.p('GEMINI.md'), '# me\n');
    await ws.run('init');
    expect(fs.existsSync(ws.p('.gemini', 'skills', 'oprim-triage', 'SKILL.md'))).toBe(true);
    expect(ws.read('GEMINI.md')).toBe('# me\n');
  });
});

describe('INV-PM-02 / INV-PM-03', () => {
  it('never writes under oprim/, and touches only its own skill and agent names', async () => {
    ws = makeWorkspace('portfolio', 'agents:\n  - claude\n  - codex\n');
    fs.mkdirSync(ws.p('.claude', 'skills', 'oprim-why'), { recursive: true });
    fs.writeFileSync(ws.p('.claude', 'skills', 'oprim-why', 'SKILL.md'), 'core skill\n');
    fs.mkdirSync(ws.p('.claude', 'skills', 'someone-else'), { recursive: true });
    fs.writeFileSync(ws.p('.claude', 'skills', 'someone-else', 'SKILL.md'), 'theirs\n');
    fs.mkdirSync(ws.p('.claude', 'agents'), { recursive: true });
    fs.writeFileSync(ws.p('.claude', 'agents', 'reviewer.md'), 'theirs\n');
    fs.writeFileSync(ws.p('AGENTS.md'), '# agents\n');
    const before = snapshot(ws.root);

    await ws.run('init');
    await ws.run('update');
    const after = snapshot(ws.root);

    for (const [rel, content] of Object.entries(before)) expect(after[rel]).toBe(content);
    const allowed = new Set([
      ...copilotSkillNames().flatMap((s) => [`.claude/skills/${s}/SKILL.md`, `.agents/skills/${s}/SKILL.md`]),
      ...copilotAgentNames().map((a) => `.claude/agents/${a}.md`),
      ...PM_SCAFFOLD.map((f) => f.path),
    ]);
    const added = Object.keys(after).filter((rel) => !(rel in before));
    expect(added.filter((rel) => !allowed.has(rel))).toEqual([]);
    expect(added.some((rel) => rel.startsWith('oprim/'))).toBe(false);
  });
});

describe('pm/ scaffold', () => {
  it('writes the scaffold and never overwrites an edited file', async () => {
    ws = makeWorkspace('product');
    await ws.run('init');
    for (const f of PM_SCAFFOLD) expect(fs.existsSync(ws.p(...f.path.split('/')))).toBe(true);
    fs.writeFileSync(ws.p('pm', 'inbox.md'), '- [ ] call Sam\n');
    await ws.run('init');
    expect(ws.read('pm', 'inbox.md')).toBe('- [ ] call Sam\n');
  });

  it('update does not scaffold pm/', async () => {
    ws = makeWorkspace('product');
    await ws.run('update', '--agent', 'claude');
    expect(fs.existsSync(ws.p('pm'))).toBe(false);
  });
});

describe('--adopt-root-files', () => {
  function seedRootFiles(w: Workspace): void {
    fs.writeFileSync(w.p('inbox.md'), '- [ ] old item\n');
    fs.writeFileSync(w.p('STATE.md'), '# State\nold\n');
    fs.mkdirSync(w.p('wiki', 'people'), { recursive: true });
    fs.writeFileSync(w.p('wiki', 'log.md'), '## old log\n');
    fs.writeFileSync(w.p('wiki', 'people', 'sam.md'), '# Sam\n');
    fs.mkdirSync(w.p('outputs', 'handoffs'), { recursive: true });
    fs.writeFileSync(w.p('outputs', 'handoffs', 'checkout-BET-001.md'), 'handoff\n');
    fs.writeFileSync(w.p('outputs', '2027-01-31-stakeholder-update-exec.md'), 'draft\n');
  }

  it('without the flag, leaves root files and says how to move them', async () => {
    ws = makeWorkspace('portfolio');
    seedRootFiles(ws);
    await ws.run('init');
    expect(ws.read('inbox.md')).toBe('- [ ] old item\n');
    expect(ws.read('pm', 'inbox.md')).toBe(PM_SCAFFOLD.find((f) => f.path === 'pm/inbox.md')!.content);
    const logged = (console.log as unknown as { mock: { calls: unknown[][] } }).mock.calls.map((c) => String(c[0]));
    expect(logged.some((l) => l.includes('--adopt-root-files'))).toBe(true);
  });

  it('moves them into pm/, keeps outputs/handoffs/ at the root', async () => {
    ws = makeWorkspace('portfolio');
    seedRootFiles(ws);
    await ws.run('init', '--adopt-root-files');
    expect(process.exitCode).toBeUndefined();
    expect(ws.read('pm', 'inbox.md')).toBe('- [ ] old item\n');
    expect(ws.read('pm', 'STATE.md')).toBe('# State\nold\n');
    expect(ws.read('pm', 'wiki', 'log.md')).toBe('## old log\n');
    expect(ws.read('pm', 'wiki', 'people', 'sam.md')).toBe('# Sam\n');
    expect(ws.read('pm', 'outputs', '2027-01-31-stakeholder-update-exec.md')).toBe('draft\n');
    expect(ws.read('outputs', 'handoffs', 'checkout-BET-001.md')).toBe('handoff\n');
    for (const gone of ['inbox.md', 'STATE.md', 'wiki']) expect(fs.existsSync(ws.p(gone))).toBe(false);
    expect(fs.readdirSync(ws.p('outputs'))).toEqual(['handoffs']);
  });

  it('replaces an untouched pm/ scaffold from an earlier init', async () => {
    ws = makeWorkspace('portfolio');
    await ws.run('init');
    seedRootFiles(ws);
    await ws.run('init', '--adopt-root-files');
    expect(ws.read('pm', 'inbox.md')).toBe('- [ ] old item\n');
  });

  it('refuses on a conflicting target and moves nothing', async () => {
    ws = makeWorkspace('portfolio');
    seedRootFiles(ws);
    fs.mkdirSync(ws.p('pm'));
    fs.writeFileSync(ws.p('pm', 'inbox.md'), '- [ ] new item\n');
    const before = snapshot(ws.root);
    await ws.run('init', '--adopt-root-files');
    expect(process.exitCode).toBe(1);
    expect(snapshot(ws.root)).toEqual(before);
  });
});

describe('agent table', () => {
  it('matches the core package', () => {
    ws = makeWorkspace('product');
    expect(AGENT_SKILLS_DIR).toEqual(CORE_AGENT_SKILLS_DIR);
    for (const marker of ['.claude', '.cursor', 'AGENTS.md', 'GEMINI.md', '.poolside', '.vibe', '.qwen', '.kimi', '.dsh']) {
      if (marker.endsWith('.md')) fs.writeFileSync(ws.p(marker), '');
      else fs.mkdirSync(ws.p(marker));
    }
    expect(detectAgents(ws.root)).toEqual(coreDetect(ws.root));
  });
});
