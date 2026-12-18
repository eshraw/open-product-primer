// The copilot's schema + template workflows: the PM loop and reviewer personas (BET-092).
import { describe, it, expect } from 'vitest';
import { bundledWorkflowIds, loadWorkflowSchema, loadWorkflowTemplate, workflowIdsFor } from '../lib/workflow-schema';
import { renderSkillBody } from '../lib/workflow-renderer';

const PM_LOOP = ['capture', 'triage', 'ingest', 'start-day', 'plan-week', 'stakeholder-update', 'roadmap-comms', 'publish'];
const PERSONAS = ['persona-c-level', 'persona-eng-lead', 'persona-data-eng'];

describe('bundled workflows', () => {
  it('are only the PM loop and the reviewer personas', () => {
    expect(bundledWorkflowIds()).toEqual([...PM_LOOP, ...PERSONAS].sort());
  });

  it('each has a template', () => {
    for (const id of bundledWorkflowIds()) expect(loadWorkflowTemplate(id).length).toBeGreaterThan(0);
  });

  it('PM-loop workflows are skills; personas are Claude subagents', () => {
    for (const id of PM_LOOP) {
      expect(loadWorkflowSchema(id).skillName).toBe(`oprim-${id}`);
      expect(loadWorkflowSchema(id).agent).toBeNull();
    }
    expect(PERSONAS.map((id) => loadWorkflowSchema(id).agent)).toEqual(['c-level', 'eng-lead', 'data-eng']);
  });
});

describe('workflowIdsFor', () => {
  it('orders the install by `order`', () => {
    const ids = workflowIdsFor('skill');
    expect(ids).toEqual([...ids].sort((a, b) => (loadWorkflowSchema(a).order as number) - (loadWorkflowSchema(b).order as number)));
    expect(new Set(ids)).toEqual(new Set(PM_LOOP));
    expect(workflowIdsFor('claude-agent')).toEqual(PERSONAS);
  });
});

describe('renderSkillBody', () => {
  it('keeps ask-first blocks in portfolio mode unless ask_first is false', () => {
    const ids = workflowIdsFor('skill').filter((id) => loadWorkflowTemplate(id).includes('<!-- oprim:portfolio:start -->'));
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const on = renderSkillBody(id, undefined, { mode: 'portfolio', askFirst: {} });
      const off = renderSkillBody(id, undefined, { mode: 'portfolio', askFirst: { [id]: false } });
      expect(on).not.toContain('oprim:portfolio:start');
      expect(off.length).toBeLessThan(on.length);
    }
  });
});
