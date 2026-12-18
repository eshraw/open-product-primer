// BET-081 — comms / publish skills and the Claude reviewer personas (BET-092: in the copilot).
import * as fs from 'fs';
import { describe, it, expect, afterEach } from 'vitest';
import { renderSkillBody } from '../lib/workflow-renderer';
import { makeWorkspace, type Workspace } from './helpers';

const WORKFLOWS = ['stakeholder-update', 'roadmap-comms', 'publish'];
const COMMS = ['stakeholder-update', 'roadmap-comms'];
const PERSONAS = ['c-level', 'eng-lead', 'data-eng'];

let ws: Workspace;
afterEach(() => ws.cleanup());

describe('comms / publish install', () => {
  it('installs the comms/publish skills on every agent surface', async () => {
    ws = makeWorkspace('portfolio');
    await ws.run('init', '--agent', 'claude', '--agent', 'cursor', '--agent', 'codex', '--agent', 'poolside');
    for (const id of WORKFLOWS) {
      for (const dir of ['.claude', '.cursor', '.agents', '.poolside']) {
        expect(fs.existsSync(ws.p(dir, 'skills', `oprim-${id}`, 'SKILL.md'))).toBe(true);
      }
    }
  });
});

describe('comms content', () => {
  it('writes a dated, audience-specific DRAFT to pm/outputs/ and never sends', () => {
    ws = makeWorkspace(null);
    for (const id of COMMS) {
      const body = renderSkillBody(id);
      expect(body).toContain(`pm/outputs/<YYYY-MM-DD>-${id}-<audience>.md`);
      expect(body).toContain('> DRAFT — verify before sending.');
      expect(body).toMatch(/Never send, post, email, publish or upload anything/);
      expect(body).toContain('<source>:BET-NNN');
      for (const audience of ['exec', 'eng', 'sales', 'customers']) expect(body).toContain(audience);
    }
    expect(renderSkillBody('stakeholder-update')).toContain('`2027-01` → `2027-01-31`');
    expect(renderSkillBody('stakeholder-update')).toContain('### YYYY-MM-DD KPI review');
  });

  it('ask-first block is stripped in product rendering and kept in a portfolio install', async () => {
    ws = makeWorkspace('portfolio');
    for (const id of COMMS) {
      expect(renderSkillBody(id)).not.toContain('Ask about assumptions first');
      expect(renderSkillBody(id)).not.toContain('oprim:portfolio');
    }
    await ws.run('init', '--agent', 'claude', '--agent', 'codex');
    for (const id of COMMS) {
      const skill = ws.read('.claude', 'skills', `oprim-${id}`, 'SKILL.md');
      expect(skill).toContain('Ask about assumptions first');
      expect(skill).not.toContain('oprim:portfolio');
    }

    ws.setRules('rules:\n  roadmap-comms:\n    ask_first: false\n');
    await ws.run('update', '--agent', 'claude');
    expect(ws.read('.claude', 'skills', 'oprim-roadmap-comms', 'SKILL.md')).not.toContain('Ask about assumptions first');
    expect(ws.read('.claude', 'skills', 'oprim-stakeholder-update', 'SKILL.md')).toContain('Ask about assumptions first');
  });
});

describe('publish content', () => {
  it('is one-way, writes pm/outputs/publish/<ref>.md and uploads only when explicitly asked', () => {
    ws = makeWorkspace(null);
    const body = renderSkillBody('publish');
    expect(body).toContain('`checkout:BET-031` → `pm/outputs/publish/checkout-BET-031.md`');
    expect(body).toContain('Source of truth: checkout:BET-031 in git');
    expect(body).toMatch(/Never call a Notion API or tool unless the user explicitly asks to upload/);
    expect(body).toMatch(/Never read changes back from Notion/);
    expect(body).toContain('oprim context --source <source>');
    expect(body).toContain('`outcomes:` block');
    expect(body).not.toContain('criteria.yaml');
  });
});

describe('reviewer personas', () => {
  it('claude installs c-level, eng-lead and data-eng agents with Read/Edit tools, in either mode', async () => {
    for (const mode of ['portfolio', 'product'] as const) {
      ws = makeWorkspace(mode);
      await ws.run('init', '--agent', 'claude');
      for (const name of PERSONAS) {
        const agent = ws.read('.claude', 'agents', `${name}.md`);
        expect(agent).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: .+\\ntools: Read, Edit\\n---\\n`));
        expect(agent).toContain(`${name} perspective`);
        expect(agent).toMatch(/Never change, reorder or delete any existing text/);
        expect(agent).toMatch(/re-read the file and confirm everything above your new section is unchanged/);
      }
      // Personas are subagents, not skills or commands.
      expect(fs.existsSync(ws.p('.claude', 'skills', 'persona-c-level'))).toBe(false);
      ws.cleanup();
    }
    ws = makeWorkspace(null);
  });

  it('other agents get no persona files', async () => {
    ws = makeWorkspace('portfolio');
    await ws.run('init', '--agent', 'cursor', '--agent', 'codex', '--agent', 'poolside');
    expect(fs.existsSync(ws.p('.claude', 'agents'))).toBe(false);
    expect(fs.readdirSync(ws.p('.poolside', 'skills')).some((d) => d.startsWith('persona'))).toBe(false);
  });

  it('data-eng reviews the outcomes: block and appends to bet.md, never inside the frontmatter (BET-086)', () => {
    ws = makeWorkspace(null);
    const body = renderSkillBody('persona-data-eng');
    expect(body).toContain('`outcomes:` block');
    expect(body).toContain('## data-eng perspective (YYYY-MM-DD)');
    expect(body).toContain('Never write inside the frontmatter');
    expect(body).not.toContain('criteria.yaml');
  });
});
