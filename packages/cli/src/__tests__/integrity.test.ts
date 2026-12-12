import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { checkBetIntegrity, checkSkillVersionDrift, type Check } from '../lib/integrity';
import { CLAUDE_SKILLS, OPRIM_CONTEXT_SKILL_STEP } from '../lib/install-agent';
import { writeBet } from './helpers/bets';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-integrity-test-'));
  fs.mkdirSync(path.join(tmpDir, 'oprim', 'bets', '_closed'), { recursive: true });
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function writeConfig(wipNow: number): void {
  fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), `version: 1\nsequencing:\n  wip_limits:\n    now: ${wipNow}\n`);
}

function runChecks(): Check[] {
  const checks: Check[] = [];
  checkBetIntegrity(tmpDir, checks);
  return checks;
}

const failing = (checks: Check[]) => checks.filter((c) => !c.pass);

function runDriftChecks(): Check[] {
  const checks: Check[] = [];
  checkSkillVersionDrift(tmpDir, checks);
  return checks;
}

// ── WIP limit (sequencing.wip_limits.now in config.yaml) ─────────────────────

describe('checkBetIntegrity — WIP limit', () => {
  it('warns when the now lane exceeds sequencing.wip_limits.now', () => {
    writeConfig(2);
    for (const id of ['BET-001', 'BET-002', 'BET-003']) writeBet(tmpDir, { id, lane: 'now' });
    const wip = runChecks().find((c) => c.name.includes('WIP limit exceeded'));
    expect(wip).toMatchObject({ name: 'sequence: WIP limit exceeded (3 active, limit 2)', pass: false, required: false });
  });

  it('does not warn within the limit, and closed bets never count', () => {
    writeConfig(2);
    writeBet(tmpDir, { id: 'BET-001', lane: 'now' });
    writeBet(tmpDir, { id: 'BET-002', status: 'done' });
    writeBet(tmpDir, { id: 'BET-003', status: 'killed' });
    expect(runChecks().some((c) => c.name.includes('WIP limit'))).toBe(false);
  });
});

// ── blocked_by ───────────────────────────────────────────────────────────────

describe('checkBetIntegrity — blocked_by references', () => {
  it('warns on a dangling blocked_by reference (non-required)', () => {
    writeBet(tmpDir, { id: 'BET-001', blocked_by: ['BET-999'] });
    const c = runChecks().find((x) => x.name.includes('dangling'));
    expect(c).toMatchObject({ name: 'sequence: dangling blocked_by reference BET-999', pass: false, required: false });
  });

  it('a blocked_by naming a closed bet is satisfied, not dangling', () => {
    writeBet(tmpDir, { id: 'BET-005', status: 'done' });
    writeBet(tmpDir, { id: 'BET-007', blocked_by: ['BET-005'] });
    expect(failing(runChecks())).toEqual([]);
  });

  it('qualified references are left to the cross-product check', () => {
    writeBet(tmpDir, { id: 'BET-001', blocked_by: ['checkout:BET-012'] });
    expect(failing(runChecks())).toEqual([]);
  });

  it('hints when an entry was written with a space and parsed as a map', () => {
    writeBet(tmpDir, { id: 'BET-001', frontmatter: 'status: decided\nlane: next\nrank: 10\nblocked_by:\n  - checkout: BET-012' });
    const c = runChecks().find((x) => x.name.includes('parsed as a map'));
    expect(c?.name).toBe('sequence: BET-001 blocked_by entry parsed as a map — write it as checkout:BET-012');
    expect(c?.required).toBe(false);
  });

  it('warns on a blocked_by cycle among open bets', () => {
    writeBet(tmpDir, { id: 'BET-020', blocked_by: ['BET-021'] });
    writeBet(tmpDir, { id: 'BET-021', blocked_by: ['BET-020'] });
    const c = runChecks().find((x) => x.name.includes('cycle'));
    expect(c).toMatchObject({ name: 'sequence: blocked_by cycle BET-020 → BET-021 → BET-020', required: false });
  });
});

// ── Frontmatter (required) ───────────────────────────────────────────────────

describe('checkBetIntegrity — frontmatter', () => {
  it('passes a valid workspace with one summary check', () => {
    writeBet(tmpDir, { id: 'BET-001', lane: 'now' });
    writeBet(tmpDir, { id: 'BET-002', status: 'done' });
    const checks = runChecks();
    expect(failing(checks)).toEqual([]);
    expect(checks.find((c) => c.pass)?.name).toBe('bets: 1 open, 1 closed — frontmatter valid');
  });

  it('rank written as a string is a required failure naming the file and field', () => {
    writeBet(tmpDir, { id: 'BET-001', slug: 'x', frontmatter: 'status: decided\nlane: next\nrank: "10"\nblocked_by: []' });
    const c = failing(runChecks()).find((x) => x.name.includes('rank'));
    expect(c?.required).toBe(true);
    expect(c?.name).toContain('BET-001');
    expect(c?.note).toBe('oprim/bets/BET-001-x/bet.md');
  });

  it.each([
    ['missing frontmatter', null],
    ['unknown status', 'status: shipped\nblocked_by: []'],
    ['decided without a lane', 'status: decided\nrank: 10\nblocked_by: []'],
    ['an unknown lane', 'status: decided\nlane: soon\nrank: 10\nblocked_by: []'],
    ['unparseable YAML', 'status: [decided'],
  ])('%s is a required failure', (_label, fm) => {
    const dir = path.join(tmpDir, 'oprim', 'bets', 'BET-001');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'bet.md'), (fm === null ? '' : `---\n${fm}\n---\n`) + '# Decision: BET-001 X\n');
    expect(failing(runChecks()).some((c) => c.required)).toBe(true);
  });

  it('a bet directory without bet.md is a required failure', () => {
    fs.mkdirSync(path.join(tmpDir, 'oprim', 'bets', 'BET-001-x'), { recursive: true });
    expect(failing(runChecks())).toMatchObject([{ name: 'bets: BET-001 has no bet.md', required: true }]);
  });

  it('status and folder disagreeing is a required failure, both ways', () => {
    writeBet(tmpDir, { id: 'BET-050', status: 'done' });
    fs.renameSync(path.join(tmpDir, 'oprim', 'bets', '_closed', 'BET-050'), path.join(tmpDir, 'oprim', 'bets', 'BET-050'));
    writeBet(tmpDir, { id: 'BET-051' });
    fs.renameSync(path.join(tmpDir, 'oprim', 'bets', 'BET-051'), path.join(tmpDir, 'oprim', 'bets', '_closed', 'BET-051'));
    const names = failing(runChecks()).filter((c) => c.required).map((c) => c.name);
    expect(names.some((n) => n.includes('BET-050') && n.includes('_closed'))).toBe(true);
    expect(names.some((n) => n.includes('BET-051') && n.includes('_closed'))).toBe(true);
  });

  it('two directories with the same ID is a required failure', () => {
    writeBet(tmpDir, { id: 'BET-001', slug: 'a' });
    writeBet(tmpDir, { id: 'BET-001', slug: 'b', status: 'done' });
    expect(failing(runChecks()).some((c) => c.required && c.name.includes('BET-001 is used by 2 directories'))).toBe(true);
  });

  it('a closed bet still carrying lane/rank is a non-required warning', () => {
    writeBet(tmpDir, { id: 'BET-001', status: 'done', frontmatter: 'status: done\nlane: now\nrank: 10\nblocked_by: []' });
    const f = failing(runChecks());
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ required: false });
    expect(f[0]!.name).toContain('lane/rank');
  });

  it('a local v3 layout is a required failure pointing at oprim migrate', () => {
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'sequence.yaml'), 'now: []\n');
    expect(failing(runChecks())).toMatchObject([{ required: true, note: "Run 'oprim migrate' to move bet state into bet.md frontmatter" }]);
  });
});

// ── Skill version drift ──────────────────────────────────────────────────────

describe('checkSkillVersionDrift', () => {
  const skillName = 'oprim-bet';
  const bundledContent = CLAUDE_SKILLS[skillName]!;

  function writeSkill(name: string, content: string): void {
    const skillDir = path.join(tmpDir, '.claude', 'skills', name);
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), content, 'utf-8');
  }

  it('4.5 warns when installed skill content differs from bundled content', () => {
    writeSkill(skillName, bundledContent + '\n<!-- outdated -->');
    const checks = runDriftChecks();
    expect(checks.some((c) => c.name.includes(`${skillName} is out of date`) && !c.pass)).toBe(true);
  });

  it('4.6 does not warn when installed skill matches bundled content', () => {
    writeSkill(skillName, bundledContent);
    const checks = runDriftChecks();
    expect(checks.some((c) => c.name.includes(skillName))).toBe(false);
  });

  it('4.7 ignores the PDR-surfacing Step 0 prefix when comparing', () => {
    // Simulate content written by withContextStep: insert step after closing ---
    const lines = bundledContent.split('\n');
    let closingDash = -1;
    let dashCount = 0;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i]!.trim() === '---') {
        dashCount++;
        if (dashCount === 2) { closingDash = i; break; }
      }
    }
    const front = lines.slice(0, closingDash + 1).join('\n');
    const body = lines.slice(closingDash + 1).join('\n').trimStart();
    const withStep0 = `${front}\n\n${OPRIM_CONTEXT_SKILL_STEP}\n\n${body}`;

    writeSkill(skillName, withStep0);
    const checks = runDriftChecks();
    expect(checks.some((c) => c.name.includes(skillName))).toBe(false);
  });

  it('4.8 skips all drift checks when .claude/skills/ is absent', () => {
    // No .claude dir written
    const checks = runDriftChecks();
    expect(checks).toHaveLength(0);
  });
});
