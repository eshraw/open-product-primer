// BET-080 — PM inbox / daily-planning workflows and the "ask first" rule (BET-092: in the copilot).
import * as fs from 'fs';
import { describe, it, expect, afterEach } from 'vitest';
import { renderSkillBody } from '../lib/workflow-renderer';
import { applyAskFirstBlocks, readAskFirstRules, renderContextFor } from '../lib/workflow-rules';
import { makeWorkspace, type Workspace } from './helpers';

const PM_WORKFLOWS = ['capture', 'triage', 'ingest', 'start-day', 'plan-week'];
const ASK_FIRST_MARKER = 'oprim:portfolio';

let ws: Workspace;
afterEach(() => ws.cleanup());

describe('PM workflows install', () => {
  it('installs all five as skills for every agent surface, in either mode', async () => {
    for (const mode of ['portfolio', 'product'] as const) {
      ws = makeWorkspace(mode);
      await ws.run('init', '--agent', 'claude', '--agent', 'cursor', '--agent', 'codex', '--agent', 'poolside');
      for (const id of PM_WORKFLOWS) {
        for (const dir of ['.claude', '.cursor', '.agents', '.poolside']) {
          expect(fs.existsSync(ws.p(dir, 'skills', `oprim-${id}`, 'SKILL.md'))).toBe(true);
        }
      }
      expect(fs.existsSync(ws.p('.claude', 'commands'))).toBe(false);
      ws.cleanup();
    }
    ws = makeWorkspace(null);
  });

  it('the pm/STATE.md scaffold carries the four sections the workflows maintain', async () => {
    ws = makeWorkspace('portfolio');
    await ws.run('init');
    const state = ws.read('pm', 'STATE.md');
    for (const h of ['## Focus', '## In progress', '## Blockers', '## Last commands']) expect(state).toContain(h);
  });
});

describe('PM workflow content', () => {
  it('capture appends a timestamped checkbox line to pm/inbox.md without asking anything else', () => {
    ws = makeWorkspace(null);
    const body = renderSkillBody('capture');
    expect(body).toContain('- [ ] <YYYY-MM-DD HH:MM> <text>');
    expect(body).toContain('`pm/inbox.md`');
    expect(body).toMatch(/do not ask follow-up questions/);
  });

  it('triage asks one question per item and confirms before product writes', () => {
    ws = makeWorkspace(null);
    const body = renderSkillBody('triage');
    expect(body).toMatch(/exactly one question per item/i);
    expect(body).toContain('`outputs/handoffs/');
    expect(body).toMatch(/Only on "yes", write/);
    expect(body).toContain('→ discarded');
  });

  it('ingest is append-only and confirms twice before writing into a product', () => {
    ws = makeWorkspace(null);
    const body = renderSkillBody('ingest');
    expect(body).toMatch(/Never edit, reorder or delete an existing line/);
    expect(body).toMatch(/Nothing outside `pm\/wiki\/` is written until the user confirms/);
    expect(body).toMatch(/separate confirmation/);
  });

  it('start-day and plan-week fall back to oprim status --json and treat calendar/chat as optional', () => {
    ws = makeWorkspace(null);
    for (const id of ['start-day', 'plan-week']) {
      const body = renderSkillBody(id);
      expect(body).toContain('oprim status --portfolio --json');
      expect(body).toContain('oprim status --json');
      expect(body).toContain('`pm/STATE.md`');
      expect(body).not.toContain('sequence.yaml');
      expect(body).toMatch(/only if such tools are available/);
      expect(body).toMatch(/skip this step silently/);
      for (const h of ['## Focus', '## In progress', '## Blockers', '## Last commands']) expect(body).toContain(h);
    }
  });

  it('no template names a personal file outside pm/ (except outputs/handoffs/)', () => {
    ws = makeWorkspace(null);
    for (const id of [...PM_WORKFLOWS, 'stakeholder-update', 'roadmap-comms', 'publish']) {
      const body = renderSkillBody(id);
      expect(body).not.toMatch(/(?<![\w/])(inbox\.md|STATE\.md|wiki\/)/);
      expect(body).not.toMatch(/(?<![\w/])outputs\/(?!handoffs)/);
    }
  });
});

describe('applyAskFirstBlocks', () => {
  const S = '<!-- oprim:portfolio:start -->';
  const E = '<!-- oprim:portfolio:end -->';
  it('paragraph, list-item and inline-sentence blocks strip back to the original text', () => {
    ws = makeWorkspace(null);
    expect(applyAskFirstBlocks(`A\n\n${S}\n### X\nbody\n${E}\n\nB`, false)).toBe('A\n\nB');
    expect(applyAskFirstBlocks(`1. a\n${S}\n1b. x\n${E}\n2. b`, false)).toBe('1. a\n2. b');
    expect(applyAskFirstBlocks(`one. ${S}Ask. ${E}Two.`, false)).toBe('one. Two.');
  });
  it('keeping a block removes only its delimiters', () => {
    ws = makeWorkspace(null);
    expect(applyAskFirstBlocks(`A\n\n${S}\n### X\n${E}\n\nB`, true)).toBe('A\n\n### X\n\nB');
    expect(applyAskFirstBlocks(`1. a\n${S}\n1b. x\n${E}\n2. b`, true)).toBe('1. a\n1b. x\n2. b');
    expect(applyAskFirstBlocks(`one. ${S}Ask. ${E}Two.`, true)).toBe('one. Ask. Two.');
  });
});

describe('ask-first rule', () => {
  it('skills keep the ask-first block in portfolio mode; rules.<id>.ask_first: false turns it off on update', async () => {
    ws = makeWorkspace('portfolio');
    await ws.run('init', '--agent', 'claude');
    const on = ws.read('.claude', 'skills', 'oprim-stakeholder-update', 'SKILL.md');
    expect(on).not.toContain(ASK_FIRST_MARKER);
    ws.setRules('rules:\n  stakeholder-update:\n    ask_first: false\n');
    await ws.run('update', '--agent', 'claude');
    const off = ws.read('.claude', 'skills', 'oprim-stakeholder-update', 'SKILL.md');
    expect(off.length).toBeLessThan(on.length);
    expect(ws.read('.claude', 'skills', 'oprim-roadmap-comms', 'SKILL.md')).toBe(
      renderSkillBody('roadmap-comms', undefined, { mode: 'portfolio', askFirst: {} })
    );
  });

  it('product mode renders without the ask-first blocks', async () => {
    ws = makeWorkspace('product');
    await ws.run('init', '--agent', 'claude');
    expect(ws.read('.claude', 'skills', 'oprim-stakeholder-update', 'SKILL.md')).toBe(renderSkillBody('stakeholder-update'));
    expect(renderContextFor(ws.root).mode).toBe('product');
  });

  it('readAskFirstRules: map rules with ask_first parse, string rules are ignored', () => {
    ws = makeWorkspace('product');
    ws.setRules('rules:\n  bet:\n    text: "Always link an objective"\n    ask_first: true\n  pdr: "Cite evidence"\n');
    expect(readAskFirstRules(ws.root)).toEqual({ bet: true });
  });
});
