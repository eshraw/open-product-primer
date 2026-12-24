import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  foldDelta,
  findCrossBetConflicts,
  parseRequirementHeaders,
  parseCurrentTruthHeaders,
  readCurrentTruth,
  writeCurrentTruth,
  parseRequirementId,
  readDelta,
  parseInvariantId,
  normalizeBetId,
} from '../lib/spec-delta';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-spec-delta-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

// ── parseRequirementHeaders ──────────────────────────────────────────────────

describe('parseRequirementHeaders', () => {
  it('extracts headers from an ADDED Requirements section', () => {
    const delta = `## ADDED Requirements

### Requirement: The system SHALL do X

Body text.

#### Scenario: does X
- **WHEN** foo
- **THEN** bar

### Requirement: The system SHALL do Y

Body.
`;
    expect(parseRequirementHeaders(delta, 'ADDED')).toEqual([
      'The system SHALL do X',
      'The system SHALL do Y',
    ]);
  });

  it('returns an empty array when the section is absent', () => {
    const delta = `## MODIFIED Requirements\n\n### Requirement: foo\n`;
    expect(parseRequirementHeaders(delta, 'ADDED')).toEqual([]);
  });
});

// ── foldDelta ─────────────────────────────────────────────────────────────────

describe('foldDelta — existing current truth', () => {
  it('1.4 appends an ADDED requirement to the end of the Requirements section', () => {
    const currentTruth = `## Requirements

### Requirement: The system SHALL do A

Body A.
`;
    const delta = `## ADDED Requirements

### Requirement: The system SHALL do B

Body B.
`;
    const result = foldDelta(currentTruth, delta);
    expect(result.content).toContain('### Requirement: The system SHALL do A');
    expect(result.content).toContain('### Requirement: The system SHALL do B');
    expect(result.content.indexOf('do A')).toBeLessThan(result.content.indexOf('do B'));
    expect(result.notes).toEqual([]);
  });

  it('1.4 replaces a matching MODIFIED requirement in place', () => {
    const currentTruth = `## Requirements

### Requirement: The system SHALL do A

Old body.
`;
    const delta = `## MODIFIED Requirements

### Requirement: The system SHALL do A

New body.
`;
    const result = foldDelta(currentTruth, delta);
    expect(result.content).toContain('New body.');
    expect(result.content).not.toContain('Old body.');
    expect(result.notes).toEqual([]);
  });

  it('1.4 treats a non-matching MODIFIED requirement as ADDED and notes it', () => {
    const currentTruth = `## Requirements

### Requirement: The system SHALL do A

Body A.
`;
    const delta = `## MODIFIED Requirements

### Requirement: The system SHALL do Z

New body Z.
`;
    const result = foldDelta(currentTruth, delta);
    expect(result.content).toContain('### Requirement: The system SHALL do Z');
    expect(result.notes.some((n) => n.includes('treated as ADDED'))).toBe(true);
  });

  it('1.4 deletes a matching REMOVED requirement', () => {
    const currentTruth = `## Requirements

### Requirement: The system SHALL do A

Body A.

### Requirement: The system SHALL do B

Body B.
`;
    const delta = `## REMOVED Requirements

### Requirement: The system SHALL do B

Body B.
`;
    const result = foldDelta(currentTruth, delta);
    expect(result.content).toContain('The system SHALL do A');
    expect(result.content).not.toContain('The system SHALL do B');
    expect(result.notes).toEqual([]);
  });

  it('1.4 notes a non-matching REMOVED requirement without error', () => {
    const currentTruth = `## Requirements

### Requirement: The system SHALL do A

Body A.
`;
    const delta = `## REMOVED Requirements

### Requirement: The system SHALL do Z

Body Z.
`;
    const result = foldDelta(currentTruth, delta);
    expect(result.content).toContain('The system SHALL do A');
    expect(result.notes.some((n) => n.includes('nothing removed'))).toBe(true);
  });
});

describe('foldDelta — no existing current truth', () => {
  it('1.4 creates a new Requirements section from ADDED-only deltas', () => {
    const delta = `## ADDED Requirements

### Requirement: The system SHALL do A

Body A.
`;
    const result = foldDelta(null, delta);
    expect(result.content).toContain('## Requirements');
    expect(result.content).toContain('### Requirement: The system SHALL do A');
  });

  it('1.4 throws when the delta contains MODIFIED requirements and no current truth exists', () => {
    const delta = `## MODIFIED Requirements

### Requirement: The system SHALL do A

Body A.
`;
    expect(() => foldDelta(null, delta)).toThrow();
  });

  it('1.4 throws when the delta contains REMOVED requirements and no current truth exists', () => {
    const delta = `## REMOVED Requirements

### Requirement: The system SHALL do A

Body A.
`;
    expect(() => foldDelta(null, delta)).toThrow();
  });
});

// ── findCrossBetConflicts ───────────────────────────────────────────────────

function writeBetSpec(betsDir: string, betName: string, capability: string, content: string): void {
  const dir = path.join(betsDir, betName, 'specs', capability);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'spec.md'), content, 'utf-8');
}

describe('findCrossBetConflicts', () => {
  it('1.5 reports an overlap when two active bets modify the same requirement header in the same capability', () => {
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    const delta = `## MODIFIED Requirements\n\n### Requirement: The system SHALL do X\n\nBody.\n`;
    writeBetSpec(betsDir, 'BET-009-foo', 'checkout', delta);
    writeBetSpec(betsDir, 'BET-010-bar', 'checkout', delta);

    const conflicts = findCrossBetConflicts(betsDir);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({
      betA: 'BET-009-foo',
      betB: 'BET-010-bar',
      capability: 'checkout',
      header: 'The system SHALL do X',
    });
  });

  it('1.5 reports no conflicts when no two bets share a matching header', () => {
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    writeBetSpec(
      betsDir,
      'BET-009-foo',
      'checkout',
      `## ADDED Requirements\n\n### Requirement: The system SHALL do X\n\nBody.\n`
    );
    writeBetSpec(
      betsDir,
      'BET-010-bar',
      'checkout',
      `## ADDED Requirements\n\n### Requirement: The system SHALL do Y\n\nBody.\n`
    );

    expect(findCrossBetConflicts(betsDir)).toEqual([]);
  });

  it('1.5 does not compare bets across different capabilities', () => {
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    const delta = `## ADDED Requirements\n\n### Requirement: The system SHALL do X\n\nBody.\n`;
    writeBetSpec(betsDir, 'BET-009-foo', 'checkout', delta);
    writeBetSpec(betsDir, 'BET-010-bar', 'billing', delta);

    expect(findCrossBetConflicts(betsDir)).toEqual([]);
  });

  it('1.5 excludes closed bets (oprim/bets/_closed/) from comparison', () => {
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    const delta = `## ADDED Requirements\n\n### Requirement: The system SHALL do X\n\nBody.\n`;
    writeBetSpec(betsDir, 'BET-009-foo', 'checkout', delta);
    writeBetSpec(path.join(betsDir, '_closed'), 'BET-010-bar', 'checkout', delta);

    expect(findCrossBetConflicts(betsDir)).toEqual([]);
  });

  it('1.5 returns an empty array when the bets directory does not exist', () => {
    expect(findCrossBetConflicts(path.join(tmpDir, 'nonexistent'))).toEqual([]);
  });
});

// ── normalizeBetId (re-exported from lib/bets.ts) ────────────────────────────

describe('normalizeBetId', () => {
  it('normalizes shorthand bet IDs', () => {
    expect(normalizeBetId('5')).toBe('BET-005');
    expect(normalizeBetId('bet-005')).toBe('BET-005');
    expect(normalizeBetId('BET-005')).toBe('BET-005');
  });
});

describe('parseCurrentTruthHeaders', () => {
  it('extracts headers from a flat Requirements section', () => {
    const content = `## Requirements\n\n### Requirement: A\n\nBody.\n\n### Requirement: B\n\nBody.\n`;
    expect(parseCurrentTruthHeaders(content)).toEqual(['A', 'B']);
  });
});

// ── BET-083: legacy current truth, preamble, guard ────────────────────────────

const req = (name: string, body = `Body of ${name}.`) =>
  `### Requirement: ${name}\n${body}\n\n#### Scenario: ${name} works\n- **WHEN** x\n- **THEN** y`;

const countReqs = (s: string) => (s.match(/^### Requirement:/gm) ?? []).length;

describe('BET-083 legacy current truth', () => {
  const legacy = `## ADDED Requirements\n\n${req('A')}\n\n${req('B')}\n\n${req('C')}\n`;
  const deltaAdd2 = `## ADDED Requirements\n\n${req('D')}\n\n${req('E')}\n`;

  it('1.1 folding an ADDED-only delta into a legacy file keeps existing requirements', () => {
    const result = foldDelta(legacy, deltaAdd2);
    expect(countReqs(result.content)).toBe(5);
    expect(result.content.match(/^## /gm)).toEqual(['## ']);
    expect(result.content.startsWith('## Requirements\n\n### Requirement: A')).toBe(true);
    expect(result.content.indexOf('Requirement: C')).toBeLessThan(result.content.indexOf('Requirement: D'));
  });

  it('1.2 folding keeps the preamble byte-for-byte', () => {
    const preamble = '# note-authoring Specification\n\n## Purpose\n\nTBD — defines notes.\n\n';
    const current = `${preamble}## Requirements\n\n${req('A')}\n`;
    const result = foldDelta(current, deltaAdd2);
    expect(result.content.startsWith(`${preamble}## Requirements\n\n`)).toBe(true);
    expect(countReqs(result.content)).toBe(3);
  });

  it('1.3 parseCurrentTruthHeaders reads a legacy file', () => {
    expect(parseCurrentTruthHeaders(legacy)).toEqual(['A', 'B', 'C']);
  });

  it('MODIFIED delta matches a requirement in a legacy file', () => {
    const delta = `## MODIFIED Requirements\n\n${req('B', 'New body.')}\n`;
    const result = foldDelta(legacy, delta);
    expect(result.notes).toEqual([]);
    expect(countReqs(result.content)).toBe(3);
    expect(result.content).toContain('New body.');
    expect(result.content).not.toContain('Body of B.');
  });

  it('ignores blocks under a legacy REMOVED section', () => {
    const content = `## ADDED Requirements\n\n${req('A')}\n\n## REMOVED Requirements\n\n${req('Gone')}\n`;
    const truth = readCurrentTruth(content);
    expect(truth.blocks.map((b) => b.header)).toEqual(['A']);
    expect(truth.legacy).toBe(true);
    const result = foldDelta(content, deltaAdd2);
    expect(result.content).not.toContain('Gone');
    expect(countReqs(result.content)).toBe(3);
  });

  it('a header in both ADDED and MODIFIED is kept once, using the MODIFIED body', () => {
    const content = `## ADDED Requirements\n\n${req('A')}\n\n${req('B')}\n\n## MODIFIED Requirements\n\n${req('A', 'Modified A.')}\n`;
    const truth = readCurrentTruth(content);
    expect(truth.blocks.map((b) => b.header)).toEqual(['A', 'B']);
    expect(truth.blocks[0]!.content).toContain('Modified A.');
    expect(truth.duplicates).toEqual(['A']);
    expect(() => foldDelta(content, deltaAdd2)).not.toThrow();
  });

  it('canonical file is not legacy', () => {
    expect(readCurrentTruth(`# t\n\n## Requirements\n\n${req('A')}\n`).legacy).toBe(false);
  });

  it('guard: throws when requirement headers sit under an unknown heading', () => {
    const content = `## Requirements\n\n${req('A')}\n\n${req('B')}\n\n## Requirements (deprecated)\n\n${req('C')}\n\n${req('D')}\n`;
    expect(() => foldDelta(content, deltaAdd2, 'oprim/specs/x/spec.md')).toThrow(
      'cannot fold into oprim/specs/x/spec.md: found 4 requirement headers but parsed 2'
    );
  });

  it('keeps unknown trailing sections that hold no requirements', () => {
    const content = `## Requirements\n\n${req('A')}\n\n## Notes\n\nKeep me.\n`;
    const result = foldDelta(content, deltaAdd2);
    expect(result.content).toContain('## Notes\n\nKeep me.');
    expect(countReqs(result.content)).toBe(3);
  });
});

// ── Invariants (BET-087) ──────────────────────────────────────────────────────

describe('invariants — parse and fold (BET-087)', () => {
  const truthWithRule = `# foo Specification

## Invariants

### Rule: INV-FOO-01 never write files
- enforced-by: tests/foo.test.ts

## Requirements

### Requirement: The system SHALL do A
Body A.
`;

  it('1.1 a Rule inside a delta section is its own block, not part of the previous requirement', () => {
    const delta = `## ADDED Requirements

### Requirement: The system SHALL do X
Body.

### Rule: INV-FOO-02 never delete bets
- enforced-by: tests/x.test.ts
`;
    expect(parseRequirementHeaders(delta, 'ADDED')).toEqual(['The system SHALL do X']);
    const result = foldDelta('## Requirements\n\n### Requirement: The system SHALL do A\nA.\n', delta);
    const truth = readCurrentTruth(result.content);
    expect(truth.blocks.map((b) => b.header)).toEqual(['The system SHALL do A', 'The system SHALL do X']);
    expect(truth.blocks[1]!.content).not.toContain('INV-FOO-02');
    expect(truth.rules.map((b) => b.id)).toEqual(['INV-FOO-02']);
  });

  it('1.2 readCurrentTruth reads ## Invariants and counts rule headers', () => {
    const truth = readCurrentTruth(truthWithRule);
    expect(truth.preamble).toBe('# foo Specification\n\n');
    expect(truth.rules.map((r) => r.id)).toEqual(['INV-FOO-01']);
    expect(truth.blocks.map((b) => b.header)).toEqual(['The system SHALL do A']);
    expect(truth.headerLineCount).toBe(2);
    expect(truth.legacy).toBe(false);
    expect(readCurrentTruth(truthWithRule).rules.map((r) => r.id)).toEqual(['INV-FOO-01']);
  });

  it('1.3 INV-SPECFMT-02: a file without invariants folds byte-identically and gets no Invariants heading', () => {
    const truth = '# foo\n\n## Requirements\n\n### Requirement: A\nBody A.\n';
    const delta = '## ADDED Requirements\n\n### Requirement: B\nBody B.\n';
    const result = foldDelta(truth, delta);
    expect(result.content).toBe('# foo\n\n## Requirements\n\n### Requirement: A\nBody A.\n\n### Requirement: B\nBody B.\n');
    expect(result.content).not.toContain('## Invariants');
  });

  it('1.3 writeCurrentTruth puts Invariants above Requirements', () => {
    const out = writeCurrentTruth(readCurrentTruth(truthWithRule));
    expect(out).toBe(truthWithRule);
  });

  it('1.4 INV-SPECFMT-03: a reworded MODIFIED rule replaces the same ID', () => {
    const delta = `## MODIFIED Requirements

### Rule: INV-FOO-01 never write files outside oprim/
- enforced-by: tests/foo.test.ts
`;
    const result = foldDelta(truthWithRule, delta);
    const truth = readCurrentTruth(result.content);
    expect(truth.rules).toHaveLength(1);
    expect(truth.rules[0]!.header).toBe('INV-FOO-01 never write files outside oprim/');
    expect(result.notes).toEqual([]);
  });

  it('1.4 REMOVED drops the rule and the Invariants heading with it', () => {
    const result = foldDelta(truthWithRule, '## REMOVED Requirements\n\n### Rule: INV-FOO-01 never write files\n');
    expect(result.content).not.toContain('## Invariants');
    expect(result.content).not.toContain('INV-FOO-01');
    expect(result.content).toContain('### Requirement: The system SHALL do A');
  });

  it('1.4 INV-SPECFMT-01: untouched rules and requirements survive a fold', () => {
    const delta = '## ADDED Requirements\n\n### Rule: INV-FOO-02 second\n- enforced-by: x\n';
    const truth = readCurrentTruth(foldDelta(truthWithRule, delta).content);
    expect(truth.rules.map((r) => r.id)).toEqual(['INV-FOO-01', 'INV-FOO-02']);
    expect(truth.blocks.map((b) => b.header)).toEqual(['The system SHALL do A']);
    expect(truth.preamble).toBe('# foo Specification\n\n');
  });

  it('1.4 ADDED rules into a new capability write both sections', () => {
    const delta = '## ADDED Requirements\n\n### Requirement: A\nBody.\n\n### Rule: INV-FOO-01 x\n- enforced-by: y\n';
    expect(foldDelta(null, delta).content).toBe(
      '## Invariants\n\n### Rule: INV-FOO-01 x\n- enforced-by: y\n\n## Requirements\n\n### Requirement: A\nBody.\n'
    );
  });

  it('1.4 the fold guard counts a rule under an unknown heading', () => {
    const truth = '## Requirements\n\n### Requirement: A\nBody.\n\n## Notes\n\n### Rule: INV-FOO-01 hidden\n';
    expect(() => foldDelta(truth, '## ADDED Requirements\n\n### Requirement: B\n', 'oprim/specs/foo/spec.md')).toThrow(
      'cannot fold into oprim/specs/foo/spec.md: found 2 requirement headers but parsed 1'
    );
  });

  it('parseInvariantId accepts INV-<TAG>-<NN> and rejects anything else', () => {
    expect(parseInvariantId('INV-VALIDATE-01 validate never writes')).toBe('INV-VALIDATE-01');
    expect(parseInvariantId('INV-SPEC-FMT-12 x')).toBe('INV-SPEC-FMT-12');
    expect(parseInvariantId('INV-SYS-01')).toBe('INV-SYS-01');
    expect(parseInvariantId('never delete bets')).toBeNull();
    expect(parseInvariantId('INV-FOO-1 one digit')).toBeNull();
    expect(parseInvariantId('inv-foo-01 lowercase')).toBeNull();
  });

  it('1.5 two open bets touching the same INV ID conflict, even with different statements', () => {
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    for (const [bet, statement] of [['BET-009-a', 'old wording'], ['BET-010-b', 'new wording']] as const) {
      fs.mkdirSync(path.join(betsDir, bet, 'specs', 'foo'), { recursive: true });
      fs.writeFileSync(
        path.join(betsDir, bet, 'specs', 'foo', 'spec.md'),
        `## MODIFIED Requirements\n\n### Rule: INV-FOO-01 ${statement}\n- enforced-by: x\n`
      );
    }
    const conflicts = findCrossBetConflicts(betsDir);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({ betA: 'BET-009-a', betB: 'BET-010-b', capability: 'foo', header: 'INV-FOO-01' });
  });
});

// ── BET-102: requirement IDs, and folds that lose or duplicate nothing ───────

const LABEL = 'oprim/specs/search/spec.md';
const block = (header: string, body = 'Body.'): string => `### Requirement: ${header}\n${body}`;
const added = (...headers: string[]): string => `## ADDED Requirements\n\n${headers.map((h) => block(h)).join('\n\n')}\n`;
const modified = (header: string, body = 'New.'): string => `## MODIFIED Requirements\n\n${block(header, body)}\n`;
const headersOf = (content: string): string[] => readCurrentTruth(content).blocks.map((b) => b.header);

describe('BET-102 requirement IDs', () => {
  const truth = `## Requirements\n\n${block('SEA-01 Search SHALL ignore case', 'Old.')}\n\n${block('SEA-02 Search SHALL rank')}\n`;

  it('1.1 parseRequirementId needs an uppercase tag and two or more digits', () => {
    expect(parseRequirementId('SEA-01 Search SHALL x')).toBe('SEA-01');
    expect(parseRequirementId('SEA-01: Search SHALL x')).toBe('SEA-01');
    expect(parseRequirementId('SEA-IDX-012')).toBe('SEA-IDX-012');
    expect(parseRequirementId('ISO-8601 dates SHALL x')).toBe('ISO-8601');
    for (const header of ['UTF-8 SHALL x', 'sea-01 x', 'SEA-01.2 x', 'Search SEA-01', 'The SHA-256 digest', 'SEA01 x']) {
      expect(parseRequirementId(header)).toBeNull();
    }
  });

  it('1.1 a reworded MODIFIED requirement replaces the one with its ID, in place', () => {
    const result = foldDelta(truth, modified('SEA-01 Search SHALL ignore case and accents'));
    expect(headersOf(result.content)).toEqual(['SEA-01 Search SHALL ignore case and accents', 'SEA-02 Search SHALL rank']);
    expect(result.content).not.toContain('Old.');
    expect(result).toMatchObject({ notes: [], unmatched: [] });
  });

  it('1.1 REMOVED matches by ID', () => {
    const result = foldDelta(truth, '## REMOVED Requirements\n\n### Requirement: SEA-01 Case handling\n');
    expect(headersOf(result.content)).toEqual(['SEA-02 Search SHALL rank']);
  });

  it('1.1 headers without an ID match by text only', () => {
    const plain = `## Requirements\n\n${block('UTF-8 SHALL be the default')}\n`;
    expect(headersOf(foldDelta(plain, added('UTF-8 files SHALL open')).content)).toHaveLength(2);
    expect(foldDelta(plain, modified('UTF-8 SHALL be used')).unmatched).toHaveLength(1);
    expect(foldDelta(plain, modified('utf-8   SHALL be the default')).unmatched).toEqual([]);
  });

  it('1.3 two bets rewording the same ID conflict', () => {
    const betsDir = path.join(tmpDir, 'oprim', 'bets');
    for (const [bet, header] of [['BET-009-a', 'SEA-01 ignore accents'], ['BET-010-b', 'SEA-01 ignore width']] as const) {
      fs.mkdirSync(path.join(betsDir, bet, 'specs', 'search'), { recursive: true });
      fs.writeFileSync(path.join(betsDir, bet, 'specs', 'search', 'spec.md'), modified(header));
    }
    expect(findCrossBetConflicts(betsDir)).toMatchObject([{ capability: 'search', header: 'SEA-01 ignore accents' }]);
  });
});

describe('BET-102 INV-SPECFMT-05: a fold never writes a duplicate', () => {
  it('2.2 refuses a current truth that already holds one, by ID, header or INV ID', () => {
    const byId = `## Requirements\n\n${block('SEA-01 a')}\n\n${block('SEA-01 b')}\n`;
    const byHeader = `## Requirements\n\n${block('A')}\n\n${block('A', 'Other.')}\n`;
    const rules = `## Invariants\n\n### Rule: INV-X-01 a\n\n### Rule: INV-X-01 b\n\n## Requirements\n\n${block('A')}\n`;
    expect(() => foldDelta(byId, added('B'), LABEL)).toThrow(`cannot fold into ${LABEL}: it already holds SEA-01 more than once`);
    expect(() => foldDelta(byHeader, added('B'), LABEL)).toThrow('already holds "A" more than once');
    expect(() => foldDelta(rules, added('B'), LABEL)).toThrow('already holds INV-X-01 more than once');
  });

  it('2.2 refuses an ADDED block that already exists', () => {
    expect(() => foldDelta(`## Requirements\n\n${block('A')}\n`, added('A'), LABEL)).toThrow('ADDs "A", which already exists');
    expect(() => foldDelta(`## Requirements\n\n${block('SEA-01 a')}\n`, added('SEA-01 b'), LABEL)).toThrow('ADDs SEA-01');
  });

  it('2.2 refuses a delta that names a block twice, also for a new capability', () => {
    const truth = `## Requirements\n\n${block('A')}\n`;
    expect(() => foldDelta(null, added('SEA-01 a', 'SEA-01 b'), LABEL)).toThrow('the delta names SEA-01 more than once');
    expect(() => foldDelta(truth, `${modified('A')}\n${modified('A')}`, LABEL)).toThrow('names "A" more than once');
    expect(() => foldDelta(truth, `${modified('A')}\n## REMOVED Requirements\n\n${block('A')}\n`, LABEL)).toThrow('names "A" more than once');
  });

  it('2.2 allows REMOVED + ADDED of one ID', () => {
    const delta = `## REMOVED Requirements\n\n${block('SEA-01 old')}\n\n${added('SEA-01 new')}`;
    expect(headersOf(foldDelta(`## Requirements\n\n${block('SEA-01 old')}\n`, delta).content)).toEqual(['SEA-01 new']);
  });

  it('1.2 a legacy file never collapses two different headers that share an ID', () => {
    const legacy = `${added('SHA-256 a')}\n${modified('SHA-256 b')}`;
    expect(readCurrentTruth(legacy).blocks).toHaveLength(2);
    expect(readCurrentTruth(legacy).duplicates).toEqual([]);
  });
});

describe('BET-102 INV-SPECFMT-04: a fold never leaves content out silently', () => {
  const preamble = '# export Specification\n\n## Purpose\nExport a list.\n\n';
  const questions = '\n## Open questions\n- Which separator?\n';

  it('2.3 a new capability keeps the title, Purpose and extra sections', () => {
    const result = foldDelta(null, preamble + added('A') + questions);
    expect(result.content).toBe(`${preamble}## Requirements\n\n${block('A')}\n${questions}`);
    expect(result.notes).toEqual([]);
    // What was written reads back whole, so the next fold keeps it too.
    const next = foldDelta(result.content, added('B')).content;
    expect(next).toBe(`${preamble}## Requirements\n\n${block('A')}\n\n${block('B')}\n${questions}`);
  });

  it('2.4 a capability without a preamble takes the delta\'s', () => {
    const result = foldDelta(`## Requirements\n\n${block('A')}\n`, preamble + added('B'));
    expect(result.content.startsWith(`${preamble}## Requirements\n`)).toBe(true);
    expect(result.notes).toEqual([]);
  });

  it('2.4 a capability with a preamble keeps it, and each part left out is named', () => {
    const truth = `# export Specification\n\n## Purpose\nMine.\n\n## Requirements\n\n${block('A')}\n`;
    const result = foldDelta(truth, preamble + added('B') + questions);
    expect(result.content.startsWith('# export Specification\n\n## Purpose\nMine.\n\n## Requirements\n')).toBe(true);
    expect(result.content).not.toContain('Open questions');
    expect(result.notes).toHaveLength(2);
    expect(result.notes[0]).toContain('section "Purpose"');
    expect(result.notes[1]).toContain('section "Open questions"');
    expect(foldDelta(truth, `# Other title\n\n${added('B')}`).notes[0]).toContain('title "Other title"');
  });

  it('2.1 repeated ADDED sections are merged', () => {
    expect(headersOf(foldDelta(null, `${added('A')}${questions}\n${added('B')}`).content)).toEqual(['A', 'B']);
  });

  it('2.2 refuses a delta requirement outside the delta sections', () => {
    const delta = `${added('A')}\n## Added Requirements\n\n${block('Lost')}\n`;
    expect(readDelta(delta).unplaced).toEqual(['Lost']);
    for (const truth of [null, `## Requirements\n\n${block('Z')}\n`]) {
      expect(() => foldDelta(truth, delta, LABEL)).toThrow('"Lost"');
    }
    expect(() => foldDelta(null, `## Requirements\n\n${block('Lost')}\n`, LABEL)).toThrow('"Lost"');
  });

  it('2.1 names delta text above the first block', () => {
    const result = foldDelta(null, `## ADDED Requirements\n\nSome context.\n\n${block('A')}\n`);
    expect(result.notes).toEqual(['the delta\'s text above the first requirement of "## ADDED Requirements" is left out']);
  });

  it('2.5 current truth keeps text above its first requirement and invariant', () => {
    const truth = `## Invariants\n\nWhy these.\n\n### Rule: INV-X-01 a\n\n## Requirements\n\nIntro.\n\n${block('A')}\n`;
    const result = foldDelta(truth, added('B'));
    expect(result.content).toBe(truth + `\n${block('B')}\n`);
    const gone = foldDelta(truth, '## REMOVED Requirements\n\n### Rule: INV-X-01 a\n');
    expect(gone.content).not.toContain('## Invariants');
    expect(gone.notes[0]).toContain('text under "## Invariants" is left out');
  });

  it('2.6 returns unmatched MODIFIED and REMOVED blocks', () => {
    const delta = `${modified('X')}\n## REMOVED Requirements\n\n${block('Y')}\n`;
    const { unmatched, notes } = foldDelta(`## Requirements\n\n${block('A')}\n`, delta);
    expect(unmatched).toHaveLength(2);
    expect(notes).toHaveLength(2);
  });
});
