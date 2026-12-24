import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { checkBetDefinitionOfDone, checkSpecDeltaDrift, checkSpecBlocks, checkCrossBetConflicts, checkInvariants } from '../lib/validate-checks';
import { type Check } from '../lib/integrity';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-validate-checks-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const OUTCOMES_FM = [
  'outcomes:',
  '  - id: activation_rate',
  '    name: Activation Rate',
  '    baseline: 0.2',
  '    target: 0.3',
  '    timeframe: 30 days post-launch',
  '    source: { type: amplitude, definition: { event: user_activated, aggregation: unique_users } }',
].join('\n');

function writeBetDecision(betDir: string, linksBody: string, opts: { outcomes?: boolean } = {}): void {
  fs.mkdirSync(betDir, { recursive: true });
  const fm = `---\nstatus: decided\nlane: now\nrank: 10\nblocked_by: []\n${opts.outcomes ? OUTCOMES_FM + '\n' : ''}---\n`;
  fs.writeFileSync(
    path.join(betDir, 'bet.md'),
    `${fm}# Decision: Foo\n\n## Kill criteria / rollback trigger\n- revert\n\n## Links\n${linksBody}\n`,
    'utf-8'
  );
}

// ── checkBetDefinitionOfDone ─────────────────────────────────────────────────

describe('checkBetDefinitionOfDone', () => {
  it('2.2 flags a promoted bet without an outcomes: block', () => {
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    writeBetDecision(
      path.join(betsDir, 'BET-030-foo'),
      "- OpenSpec change: `openspec/changes/bet-030-foo/`\n"
    );

    const checks: Check[] = [];
    checkBetDefinitionOfDone(tmpDir, checks);

    expect(checks.some((c) => c.name === 'bet: BET-030 promoted without outcomes' && !c.pass)).toBe(true);
  });

  it('2.2 a criteria.yaml sidecar does not satisfy the check', () => {
    const betDir = path.join(tmpDir, 'oprim', 'bets', 'BET-030-foo');
    writeBetDecision(betDir, "- OpenSpec change: `openspec/changes/bet-030-foo/`\n");
    fs.writeFileSync(path.join(betDir, 'criteria.yaml'), 'metrics: []\n', 'utf-8');

    const checks: Check[] = [];
    checkBetDefinitionOfDone(tmpDir, checks);

    expect(checks.some((c) => c.name === 'bet: BET-030 promoted without outcomes')).toBe(true);
  });

  it('2.2 a native Spec (delta) link also counts as promoted', () => {
    writeBetDecision(
      path.join(tmpDir, 'oprim', 'bets', 'BET-033-qux'),
      '- OpenSpec change: <to be filled when promoted>\n- Spec (delta): oprim/bets/BET-033-qux/specs/x/spec.md\n'
    );
    const checks: Check[] = [];
    checkBetDefinitionOfDone(tmpDir, checks);
    expect(checks.some((c) => c.name === 'bet: BET-033 promoted without outcomes')).toBe(true);
  });

  it('2.2 does not flag a promoted bet that has an outcomes: block', () => {
    const betDir = path.join(tmpDir, 'oprim', 'bets', 'BET-030-foo');
    writeBetDecision(betDir, "- OpenSpec change: `openspec/changes/bet-030-foo/`\n", { outcomes: true });

    const checks: Check[] = [];
    checkBetDefinitionOfDone(tmpDir, checks);

    expect(checks.some((c) => c.name.includes('BET-030'))).toBe(false);
  });

  it('2.2 does not flag an un-promoted bet regardless of criteria.yaml', () => {
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    writeBetDecision(path.join(betsDir, 'BET-031-bar'), '- OpenSpec change: to be filled when promoted\n');

    const checks: Check[] = [];
    checkBetDefinitionOfDone(tmpDir, checks);

    expect(checks.some((c) => c.name.includes('BET-031'))).toBe(false);
  });

  it('2.2 does not flag an un-promoted bet using the angle-bracket placeholder', () => {
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    writeBetDecision(path.join(betsDir, 'BET-032-baz'), '- OpenSpec change: <to be filled when promoted>\n');

    const checks: Check[] = [];
    checkBetDefinitionOfDone(tmpDir, checks);

    expect(checks.some((c) => c.name.includes('BET-032'))).toBe(false);
  });

  it('2.2 does not flag a bet whose OpenSpec change line says N/A', () => {
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    writeBetDecision(path.join(betsDir, 'BET-034-quux'), '- OpenSpec change: N/A (native oprim spec)\n');

    const checks: Check[] = [];
    checkBetDefinitionOfDone(tmpDir, checks);

    expect(checks.some((c) => c.name.includes('BET-034'))).toBe(false);
  });

  it('2.2 excludes closed bets', () => {
    writeBetDecision(
      path.join(tmpDir, 'oprim', 'bets', '_closed', 'BET-033-qux'),
      "- OpenSpec change: `openspec/changes/bet-033-qux/`\n"
    );

    const checks: Check[] = [];
    checkBetDefinitionOfDone(tmpDir, checks);

    expect(checks).toEqual([]);
  });
});

// ── checkSpecDeltaDrift ───────────────────────────────────────────────────────

function writeCurrentTruth(projectRoot: string, capability: string, content: string): void {
  const dir = path.join(projectRoot, 'oprim', 'specs', capability);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'spec.md'), content, 'utf-8');
}

function writeBetDelta(projectRoot: string, betDirName: string, capability: string, content: string): void {
  const dir = path.join(projectRoot, 'oprim', 'bets', betDirName, 'specs', capability);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'spec.md'), content, 'utf-8');
}

describe('checkSpecDeltaDrift', () => {
  it('3.2 flags a MODIFIED requirement whose header no longer matches current truth', () => {
    writeCurrentTruth(tmpDir, 'checkout', '## Requirements\n\n### Requirement: The system SHALL do A\n\nBody.\n');
    writeBetDelta(
      tmpDir,
      'BET-040-foo',
      'checkout',
      '## MODIFIED Requirements\n\n### Requirement: The system SHALL do X\n\nBody.\n'
    );

    const checks: Check[] = [];
    checkSpecDeltaDrift(tmpDir, checks);

    expect(
      checks.some(
        (c) =>
          c.name.includes('BET-040') &&
          c.name.includes('MODIFIED') &&
          c.name.includes('The system SHALL do X') &&
          !c.pass
      )
    ).toBe(true);
  });

  it('3.2 flags a REMOVED requirement whose header no longer matches current truth', () => {
    writeCurrentTruth(tmpDir, 'checkout', '## Requirements\n\n### Requirement: The system SHALL do A\n\nBody.\n');
    writeBetDelta(
      tmpDir,
      'BET-041-bar',
      'checkout',
      '## REMOVED Requirements\n\n### Requirement: The system SHALL do X\n\nBody.\n'
    );

    const checks: Check[] = [];
    checkSpecDeltaDrift(tmpDir, checks);

    expect(checks.some((c) => c.name.includes('BET-041') && c.name.includes('REMOVED') && !c.pass)).toBe(
      true
    );
  });

  it('3.2 does not flag when MODIFIED/REMOVED headers match current truth', () => {
    writeCurrentTruth(tmpDir, 'checkout', '## Requirements\n\n### Requirement: The system SHALL do A\n\nBody.\n');
    writeBetDelta(
      tmpDir,
      'BET-042-baz',
      'checkout',
      '## MODIFIED Requirements\n\n### Requirement:   The system   SHALL do A\n\nNew body.\n'
    );

    const checks: Check[] = [];
    checkSpecDeltaDrift(tmpDir, checks);

    expect(checks).toEqual([]);
  });

  it('3.2 does not flag ADDED requirements even when absent from current truth', () => {
    writeCurrentTruth(tmpDir, 'checkout', '## Requirements\n\n### Requirement: The system SHALL do A\n\nBody.\n');
    writeBetDelta(
      tmpDir,
      'BET-043-qux',
      'checkout',
      '## ADDED Requirements\n\n### Requirement: The system SHALL do Z\n\nBody.\n'
    );

    const checks: Check[] = [];
    checkSpecDeltaDrift(tmpDir, checks);

    expect(checks).toEqual([]);
  });
});

// ── checkCrossBetConflicts ───────────────────────────────────────────────────

describe('checkCrossBetConflicts', () => {
  it('emits a failing check for an overlapping requirement header across active bets', () => {
    const delta = '## MODIFIED Requirements\n\n### Requirement: The system SHALL do X\n\nBody.\n';
    writeBetDelta(tmpDir, 'BET-050-foo', 'checkout', delta);
    writeBetDelta(tmpDir, 'BET-051-bar', 'checkout', delta);

    const checks: Check[] = [];
    checkCrossBetConflicts(tmpDir, checks);

    expect(checks.some((c) => c.name.includes('BET-050') && c.name.includes('BET-051') && !c.pass)).toBe(
      true
    );
  });
});

// ── Invariants (BET-087) ──────────────────────────────────────────────────────

function writeSpec(rel: string, content: string): void {
  const p = path.join(tmpDir, 'oprim', ...rel.split('/'));
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content, 'utf-8');
}

const FOO_TRUTH = `## Invariants

### Rule: INV-FOO-01 never write files
- enforced-by: tests/foo.test.ts

## Requirements

### Requirement: A
Body.
`;

describe('checkSpecDeltaDrift — invariants', () => {
  it('2.1 flags a MODIFIED invariant whose ID is not in current truth', () => {
    writeSpec('specs/foo/spec.md', FOO_TRUTH);
    writeBetDecision(path.join(tmpDir, 'oprim', 'bets', 'BET-010-x'), '- PDRs: none');
    writeSpec('bets/BET-010-x/specs/foo/spec.md', '## MODIFIED Requirements\n\n### Rule: INV-FOO-09 x\n- enforced-by: y\n');
    const checks: Check[] = [];
    checkSpecDeltaDrift(tmpDir, checks);
    expect(checks.map((c) => c.name)).toEqual([
      `spec-delta: BET-010's MODIFIED invariant "INV-FOO-09" in foo no longer matches current truth`,
    ]);
    expect(checks[0]!.required).toBe(true);
  });

  it('2.1 a reworded MODIFIED invariant with a known ID is not drift', () => {
    writeSpec('specs/foo/spec.md', FOO_TRUTH);
    writeBetDecision(path.join(tmpDir, 'oprim', 'bets', 'BET-010-x'), '- PDRs: none');
    writeSpec('bets/BET-010-x/specs/foo/spec.md', '## MODIFIED Requirements\n\n### Rule: INV-FOO-01 reworded\n- enforced-by: y\n');
    const checks: Check[] = [];
    checkSpecDeltaDrift(tmpDir, checks);
    expect(checks).toEqual([]);
  });
});

describe('checkInvariants', () => {
  it('2.2 passes silently for a well-formed invariant', () => {
    writeSpec('specs/foo/spec.md', FOO_TRUTH);
    const checks: Check[] = [];
    checkInvariants(tmpDir, checks);
    expect(checks).toEqual([]);
  });

  it('2.2 flags a missing or placeholder enforced-by as non-required', () => {
    writeSpec('specs/foo/spec.md', '## Invariants\n\n### Rule: INV-FOO-01 x\n\n### Rule: INV-FOO-02 y\n- enforced-by: <test path>\n\n## Requirements\n');
    const checks: Check[] = [];
    checkInvariants(tmpDir, checks);
    expect(checks.map((c) => [c.name, c.required])).toEqual([
      ['invariant: INV-FOO-01 in foo has no enforced-by', false],
      ['invariant: INV-FOO-02 in foo has no enforced-by', false],
    ]);
  });

  it('2.2 flags a Rule without an INV ID and a duplicate ID as required', () => {
    writeSpec(
      'specs/foo/spec.md',
      '## Invariants\n\n### Rule: never delete bets\n- enforced-by: x\n\n### Rule: INV-FOO-01 a\n- enforced-by: x\n\n### Rule: INV-FOO-01 b\n- enforced-by: x\n\n## Requirements\n'
    );
    const checks: Check[] = [];
    checkInvariants(tmpDir, checks);
    expect(checks.map((c) => [c.name, c.required])).toEqual([
      ['invariant: "### Rule: never delete bets" in foo has no INV-<TAG>-<NN> id', true],
      ['invariant: INV-FOO-01 appears more than once in foo', true],
    ]);
  });

  it('2.2 checks ADDED/MODIFIED rules in open bets, but not closed ones', () => {
    writeBetDecision(path.join(tmpDir, 'oprim', 'bets', 'BET-010-x'), '- PDRs: none');
    writeSpec('bets/BET-010-x/specs/foo/spec.md', '## ADDED Requirements\n\n### Rule: INV-FOO-02 x\n- enforced-by:\n');
    writeSpec('bets/_closed/BET-001-old/bet.md', '---\nstatus: done\nblocked_by: []\n---\n# Decision: old\n');
    writeSpec('bets/_closed/BET-001-old/specs/foo/spec.md', '## ADDED Requirements\n\n### Rule: INV-FOO-03 x\n');
    const checks: Check[] = [];
    checkInvariants(tmpDir, checks);
    expect(checks.map((c) => c.name)).toEqual([`invariant: BET-010's INV-FOO-02 in foo has no enforced-by`]);
  });

  it('2.3 INV-VALIDATE-02: a REMOVED invariant with no stated reason is a required failure', () => {
    writeSpec('specs/foo/spec.md', FOO_TRUTH);
    writeBetDecision(path.join(tmpDir, 'oprim', 'bets', 'BET-010-x'), '- PDRs: PDR-009');
    writeSpec('decisions/PDR-009-unrelated.md', '# PDR-009: unrelated\n');
    writeSpec('bets/BET-010-x/specs/foo/spec.md', '## REMOVED Requirements\n\n### Rule: INV-FOO-01 never write files\n');
    const checks: Check[] = [];
    checkInvariants(tmpDir, checks);
    expect(checks).toHaveLength(1);
    expect(checks[0]).toMatchObject({
      name: 'invariant: BET-010 removes INV-FOO-01 in foo without a stated reason (PDR-004)',
      required: true,
      pass: false,
    });
  });

  it('2.3 a reason in bet.md satisfies the removal check', () => {
    writeSpec('specs/foo/spec.md', FOO_TRUTH);
    writeBetDecision(path.join(tmpDir, 'oprim', 'bets', 'BET-010-x'), '- Removes INV-FOO-01: it blocks the export feature');
    writeSpec('bets/BET-010-x/specs/foo/spec.md', '## REMOVED Requirements\n\n### Rule: INV-FOO-01 never write files\n');
    const checks: Check[] = [];
    checkInvariants(tmpDir, checks);
    expect(checks).toEqual([]);
  });

  it('2.3 a reason in a linked PDR satisfies the removal check', () => {
    writeSpec('specs/foo/spec.md', FOO_TRUTH);
    writeBetDecision(path.join(tmpDir, 'oprim', 'bets', 'BET-010-x'), '- PDRs: PDR-009');
    writeSpec('decisions/PDR-009-drop-it.md', '# PDR-009: drop it\n\nINV-FOO-01 no longer holds because exports now write files.\n');
    writeSpec('bets/BET-010-x/specs/foo/spec.md', '## REMOVED Requirements\n\n### Rule: INV-FOO-01 never write files\n');
    const checks: Check[] = [];
    checkInvariants(tmpDir, checks);
    expect(checks).toEqual([]);
  });
});

// ── BET-102: identity, duplicates and unplaced headers ───────────────────────

describe('BET-102 spec block checks', () => {
  const write = (rel: string, content: string): void => {
    const file = path.join(tmpDir, 'oprim', rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, 'utf-8');
  };
  const truth = (cap: string, ...headers: string[]): void =>
    write(`specs/${cap}/spec.md`, `## Requirements\n\n${headers.map((h) => `### Requirement: ${h}\nBody.`).join('\n\n')}\n`);
  const delta = (content: string): void => write('bets/BET-010-foo/specs/search/spec.md', content);
  const run = (check: (root: string, checks: Check[]) => void): Check[] => {
    const checks: Check[] = [];
    check(tmpDir, checks);
    return checks;
  };

  it('3.1 a reworded requirement with a known ID is not drift; an unknown ID is', () => {
    truth('search', 'SEA-01 Search SHALL ignore case');
    delta('## MODIFIED Requirements\n\n### Requirement: SEA-01 Search SHALL ignore accents\n');
    expect(run(checkSpecDeltaDrift)).toEqual([]);
    delta('## MODIFIED Requirements\n\n### Requirement: SEA-02 Search SHALL ignore case\n');
    expect(run(checkSpecDeltaDrift)).toMatchObject([
      { name: 'spec-delta: BET-010\'s MODIFIED requirement "SEA-02 Search SHALL ignore case" in search no longer matches current truth', required: true },
    ]);
  });

  it('3.1 flags an ADDED block that exists, unless the delta removes it', () => {
    truth('search', 'SEA-01 Search SHALL ignore case');
    const add = '## ADDED Requirements\n\n### Requirement: SEA-01 Search SHALL rank by date\n';
    delta(add);
    expect(run(checkSpecDeltaDrift)).toMatchObject([
      { name: 'spec-delta: BET-010\'s ADDED requirement "SEA-01 Search SHALL rank by date" in search already exists in current truth', pass: false, required: true },
    ]);
    delta(`## REMOVED Requirements\n\n### Requirement: SEA-01 x\n\n${add}`);
    expect(run(checkSpecDeltaDrift)).toEqual([]);
  });

  it('3.2 flags a requirement that appears twice in one capability, not across capabilities', () => {
    truth('search', 'SEA-01 a', 'SEA-01 b', 'Plain', 'plain');
    truth('export', 'SEA-01 c');
    expect(run(checkSpecBlocks).map((c) => [c.name, c.required])).toEqual([
      ['spec: search holds requirement SEA-01 more than once', true],
      ['spec: search holds requirement "plain" more than once', true],
    ]);
    expect(run(checkSpecBlocks)[0]!.note).toContain('new ID');
  });

  it('3.2 flags delta duplicates and unplaced headers', () => {
    delta('## ADDED Requirements\n\n### Requirement: A\n\n### Requirement: A\n\n## Added Requirements\n\n### Requirement: Lost\n');
    expect(run(checkSpecBlocks).map((c) => [c.name, c.required])).toEqual([
      ['spec-delta: BET-010\'s delta in search names "A" more than once', true],
      ['spec-delta: BET-010\'s "Lost" in search is outside the delta sections', true],
    ]);
  });
});
