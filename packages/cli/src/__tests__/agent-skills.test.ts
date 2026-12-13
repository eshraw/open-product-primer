// BET-089 — content of the three bundled skills. The skill files are the only place the workflow
// rules live, so these tests guard the rules that must survive any rewording.
import { describe, it, expect } from 'vitest';
import { CORE_SKILLS, bundledSkillFiles, coreSkillsFor, instructionPointer } from '../lib/skills';

const why = bundledSkillFiles('oprim-why');
const how = bundledSkillFiles('oprim-how');
const portfolio = bundledSkillFiles('oprim-portfolio');

function section(doc: string, heading: string): string {
  const start = doc.indexOf(`## ${heading}\n`);
  expect(start, `missing section "## ${heading}"`).toBeGreaterThanOrEqual(0);
  const next = doc.indexOf('\n## ', start + 3);
  return next === -1 ? doc.slice(start) : doc.slice(start, next);
}

describe('SKILL.md frontmatter', () => {
  it.each(CORE_SKILLS.map((s) => [s]))('%s names itself and has a description', (skill) => {
    const md = bundledSkillFiles(skill)['SKILL.md'];
    expect(md.startsWith(`---\nname: ${skill}\ndescription: `)).toBe(true);
    expect(md).toContain('[reference.md](reference.md)');
  });

  it('no skill uses the retired /oprim:* or per-workflow skill names', () => {
    for (const skill of CORE_SKILLS) {
      for (const content of Object.values(bundledSkillFiles(skill))) {
        expect(content).not.toMatch(/\/oprim:/);
        expect(content).not.toMatch(/oprim-(bet|pdr|criteria|review|archive|sequence|spec|explore|reconcile|promote)\b/);
        expect(content).not.toContain('AskUserQuestion');
      }
    }
  });
});

describe('INV-SKILLS-01 — a bet is never decided without why, expected outcome and kill criterion', () => {
  const create = section(why['reference.md'], 'Create a bet');
  const decide = section(why['reference.md'], 'Decide an exploring bet');

  it('Create a bet asks for all three', () => {
    expect(create).toContain('**Why now**');
    expect(create).toContain('**Expected outcomes**');
    expect(create).toContain('**Kill criteria / rollback trigger**');
  });

  it('Create a bet gates status: decided on all three being filled, falling back to exploring', () => {
    expect(create).toMatch(/\*\*Gate:\*\*.*`status: decided`.*why now, expected outcome and kill criterion/);
    expect(create).toContain('offer to save the bet as exploring instead');
  });

  it('Decide an exploring bet refuses when any of the three is missing or a placeholder', () => {
    expect(decide).toContain('## Kill criteria / rollback trigger');
    expect(decide).toContain('## Why now');
    expect(decide).toContain('## Expected outcomes');
    expect(decide).toContain('**refuse**');
    expect(decide).toContain('leave the file unchanged');
  });

  it('the bet template keeps all three sections', () => {
    const ref = why['reference.md'];
    const template = ref.slice(ref.indexOf('Body template:'), ref.indexOf('## Explore\n'));
    for (const h of ['## Why now', '## Expected outcomes', '## Kill criteria / rollback trigger']) {
      expect(template).toContain(h);
    }
  });
});

describe('INV-SKILLS-03 — every skill works with files alone', () => {
  const MCP_TOOLS = ['create_bet', 'update_bet', 'close_bet', 'status', 'validate', 'measure'];

  it.each(CORE_SKILLS.map((s) => [s]))('%s says the workflow works without MCP', (skill) => {
    const md = bundledSkillFiles(skill)['SKILL.md'];
    expect(md).toMatch(/file reads and writes alone|plain file edit/);
  });

  it('every MCP write tool oprim-why names has a file-edit fallback beside it', () => {
    const ref = why['reference.md'];
    // create_bet → the file-writing steps; update_bet → the frontmatter edit; close_bet → the manual steps.
    expect(section(ref, 'Create a bet')).toMatch(/With MCP, call `create_bet`.*Without MCP, write the file yourself/s);
    expect(section(ref, 'Sequence the board')).toMatch(/change only that bet's `lane:` and `rank:`.*With MCP, use `update_bet/s);
    expect(section(ref, 'Close a bet')).toMatch(/With MCP, call `close_bet.*Without MCP:/s);
    const all = Object.values(why).join('\n');
    for (const tool of MCP_TOOLS) {
      if (all.includes(`\`${tool}\``)) expect(all).toContain('Without');
    }
  });
});

describe('oprim-why — file format rules', () => {
  const ref = why['reference.md'];

  it('creating a bet edits one file; there is no sequence.yaml or generated view', () => {
    expect(ref).toContain('There is no `sequence.yaml`, no generated view and no registry');
    expect(section(ref, 'Create a bet')).toContain('Edit no other file');
    expect(ref).not.toMatch(/sequence-view|decisions-view|scripts\/views/);
  });

  it('next ID scans open and closed bets; new bets join the end of the backlog', () => {
    expect(ref).toContain('Look in both `oprim/bets/` and `oprim/bets/_closed/`');
    expect(ref).toContain('highest `rank` among open bets with `lane: backlog` and add 10');
  });

  it('closing a bet sets status, drops lane/rank, folds deltas only when done, and moves it', () => {
    const close = section(ref, 'Close a bet');
    expect(close).toContain('delete the `lane:` and `rank:` lines');
    expect(close).toContain('killed bets keep their deltas unfolded');
    expect(close).toContain('`oprim/bets/_closed/<dir>`');
    expect(close).toContain("don't edit them: a closed blocker counts as satisfied");
    expect(close).toContain('unchecked `- [ ]` items in its `tasks.md`');
    expect(close).toContain('match by their `INV-<TAG>-<NN>` ID');
    expect(close).toContain('Count first');
  });

  it('sequencing edits only the moved bet', () => {
    expect(section(ref, 'Sequence the board')).toContain("change only that bet's `lane:` and `rank:`");
  });

  it('outcomes live in frontmatter, never criteria.yaml; reviews go under ## Outcome', () => {
    expect(section(ref, 'Outcomes')).toContain('Never create `criteria.yaml`');
    const review = section(ref, 'KPI review');
    expect(review).toContain('Append to the end of `## Outcome`');
    expect(review).toContain('measurements/run-*.yaml');
  });

  it('reads settings from config at run time, including legacy per-workflow rules and ask-first', () => {
    const md = why['SKILL.md'];
    expect(md).toContain('`rules.why`');
    expect(md).toContain('`rules.bet`');
    expect(md).toContain('ask_first: true');
    expect(md).toContain('`mode: portfolio`');
    expect(md).toContain('oprim/decisions/PDR-*.md');
  });
});

describe('oprim-how — spec deltas keep invariant handling (INV-SPECAUTH-01)', () => {
  const ref = how['reference.md'];

  it('loads invariants before drafting and never writes around one', () => {
    expect(ref).toContain('**Load invariants first.**');
    expect(ref).toContain('oprim/specs/_system/spec.md');
    expect(ref).toContain('Never quietly write around it');
  });

  it('removing or weakening an invariant needs a recorded reason and a 1-way door', () => {
    expect(ref).toContain('**REMOVED or weakened**: this is a 1-way door (PDR-004)');
    expect(ref).toContain('tick its 1-way door box');
  });

  it('writes only deltas, plus design.md/tasks.md with the invariant task first', () => {
    expect(ref).toContain('This skill writes only deltas');
    expect(ref).toContain('Invariants touched:');
    expect(ref).toContain('## 0. Before writing code');
  });

  it('refuses exploring bets and branches on spec_framework', () => {
    const md = how['SKILL.md'];
    expect(md).toContain('If it is `exploring`, refuse');
    expect(md).toContain('`native`');
    expect(md).toContain('`openspec`');
    expect(md).toContain('`none`');
    expect(md).toContain('**Never write code that violates an invariant.**');
  });
});

describe('oprim-portfolio', () => {
  it('stops outside a portfolio workspace and never edits a bet when prioritizing', () => {
    expect(portfolio['SKILL.md']).toContain('If `mode` is not `portfolio`, stop');
    expect(portfolio['reference.md']).toContain('**never edit any `bet.md`**');
    expect(portfolio['SKILL.md']).toContain('Never run git writes');
  });
});

describe('coreSkillsFor / instructionPointer', () => {
  it('derives the installed set from mode and spec framework', () => {
    expect(coreSkillsFor('product', 'native')).toEqual(['oprim-why', 'oprim-how']);
    expect(coreSkillsFor('product', 'openspec')).toEqual(['oprim-why', 'oprim-how']);
    expect(coreSkillsFor('product', 'none')).toEqual(['oprim-why']);
    expect(coreSkillsFor('portfolio', 'native')).toEqual(['oprim-why', 'oprim-portfolio']);
  });

  it('the pointer block names the skills and holds no workflow steps', () => {
    const block = instructionPointer(['oprim-why', 'oprim-how']);
    expect(block).toContain('`oprim-why`');
    expect(block).toContain('`oprim-how`');
    expect(block).not.toContain('###');
  });
});
