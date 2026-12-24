// BET-088 — the oprim MCP server and the bet operations behind it.
//   INV-MCP-01  a tool writes only oprim/ files, and what it writes passes `validate`
//   INV-MCP-02  a tool call that fails, or finds a problem, writes nothing
//   INV-MCP-03  status / validate / measure match the CLI command of the same name
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createMcpServer } from '../commands/mcp';
import { statusCommand } from '../commands/status';
import { validateCommand } from '../commands/validate';
import { runValidateChecks } from '../lib/validate-run';
import { editFrontmatter, slugify } from '../lib/bet-ops';
import { writeBet } from './helpers/bets';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-mcp-server-test-'));
  fs.mkdirSync(path.join(tmpDir, 'oprim', 'bets', '_closed'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'oprim', 'config.yaml'), 'version: 1\nsequencing:\n  wip_limits:\n    now: 2\n');
  process.exitCode = undefined;
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

async function connect(root = tmpDir): Promise<Client> {
  const factory = await createMcpServer(root);
  const [clientT, serverT] = InMemoryTransport.createLinkedPair();
  await factory().connect(serverT);
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(clientT);
  return client;
}

async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
  const r = (await client.callTool({ name, arguments: args })) as { isError?: boolean; content: Array<{ text: string }> };
  const raw = r.content[0].text;
  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    body = raw;
  }
  return { isError: r.isError === true, body };
}

/** Every file under the root, path → content. */
function snapshot(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (dir: string): void => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        out[path.relative(root, p) + '/'] = 'dir';
        walk(p);
      } else out[path.relative(root, p)] = fs.readFileSync(p, 'utf-8');
    }
  };
  walk(root);
  return out;
}

function requiredFailures(): string[] {
  return runValidateChecks(tmpDir)
    .filter((c) => c.required && !c.pass)
    .map((c) => `${c.name} ${c.note ?? ''}`);
}

async function captureStdout(fn: () => Promise<void>): Promise<string> {
  const lines: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void lines.push(a.map(String).join(' ')));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  await fn();
  vi.restoreAllMocks();
  return lines.join('\n');
}

const DELTA = `## ADDED Requirements

### Requirement: Export SHALL write CSV
Exports are CSV.

#### Scenario: Export
- **WHEN** the user exports
- **THEN** a CSV is written
`;

describe('server', () => {
  it('lists exactly the six tools', async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['close_bet', 'create_bet', 'measure', 'status', 'update_bet', 'validate']);
  });

  it('every tool errors and writes nothing without an oprim/ workspace', async () => {
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-mcp-empty-'));
    try {
      const client = await connect(empty);
      for (const [name, args] of [
        ['create_bet', { title: 'X', status: 'exploring' }],
        ['update_bet', { id: 'BET-001', lane: 'now' }],
        ['close_bet', { id: 'BET-001', status: 'done' }],
        ['status', {}],
        ['validate', {}],
        ['measure', { id: 'BET-001' }],
      ] as const) {
        const r = await call(client, name, args);
        expect(r.isError, name).toBe(true);
        expect(String(r.body)).toContain('oprim init');
      }
      expect(fs.readdirSync(empty)).toEqual([]);
    } finally {
      fs.rmSync(empty, { recursive: true, force: true });
    }
  });
});

describe('create_bet', () => {
  it('assigns the next ID over open and closed bets and appends a decided bet to the backlog (INV-MCP-01)', async () => {
    writeBet(tmpDir, { id: 'BET-099', status: 'done' });
    writeBet(tmpDir, { id: 'BET-100', slug: 'x', lane: 'backlog', rank: 60 });
    const client = await connect();
    const r = await call(client, 'create_bet', {
      title: 'Add export!',
      status: 'decided',
      why_now: 'Users ask for it',
      kill_criteria: 'Nobody exports in 30 days → remove it',
    });
    expect(r.isError).toBe(false);
    expect(r.body).toMatchObject({ ok: true, id: 'BET-101', path: 'oprim/bets/BET-101-add-export/bet.md', lane: 'backlog', rank: 70 });
    const content = fs.readFileSync(path.join(tmpDir, r.body.path), 'utf-8');
    expect(content).toMatch(/^---\nstatus: decided\nlane: backlog\nrank: 70\nblocked_by: \[\]\n---\n# Decision: BET-101 Add export!\n/);
    expect(content).toContain('- Users ask for it');
    expect(requiredFailures()).toEqual([]);
  });

  it('keeps an exploring bet off the board', async () => {
    const client = await connect();
    const r = await call(client, 'create_bet', { title: 'Maybe export', status: 'exploring' });
    expect(r.body).toMatchObject({ ok: true, id: 'BET-001' });
    expect(r.body.lane).toBeUndefined();
    const status = await call(client, 'status');
    expect(status.body.backlog).toEqual([]);
    expect(status.body.exploring).toEqual([{ id: 'BET-001', title: 'Maybe export' }]);
    expect(requiredFailures()).toEqual([]);
  });

  it('refuses a decided bet without a kill criterion and writes nothing (INV-MCP-02)', async () => {
    const before = snapshot(tmpDir);
    const client = await connect();
    const r = await call(client, 'create_bet', { title: 'Add export', status: 'decided' });
    expect(r.isError).toBe(true);
    expect(JSON.stringify(r.body.problems)).toContain('kill criterion');
    expect(snapshot(tmpDir)).toEqual(before);
  });

  it('refuses a blocked_by on a bet that does not exist', async () => {
    const before = snapshot(tmpDir);
    const client = await connect();
    const r = await call(client, 'create_bet', { title: 'A', status: 'exploring', blocked_by: ['BET-050'] });
    expect(r.isError).toBe(true);
    expect(snapshot(tmpDir)).toEqual(before);
  });
});

describe('update_bet', () => {
  it('moves a bet to Now by editing only its frontmatter lane (and rank) lines', async () => {
    const dir = writeBet(tmpDir, { id: 'BET-001', slug: 'a', lane: 'later', rank: 10, body: '\nBody text stays.\n' });
    const file = path.join(dir, 'bet.md');
    const before = fs.readFileSync(file, 'utf-8');
    const client = await connect();
    const r = await call(client, 'update_bet', { id: 'BET-001', lane: 'now' });
    expect(r.body).toMatchObject({ ok: true, changed: ['lane'] });
    const after = fs.readFileSync(file, 'utf-8');
    expect(after).toBe(before.replace('lane: later', 'lane: now'));
    expect(requiredFailures()).toEqual([]);
  });

  it('keeps an outcomes: block byte-identical', async () => {
    const outcomes = [
      'outcomes:',
      '  - id: m1',
      '    name: Exports per week',
      '    baseline: 0',
      '    target: 10',
      '    timeframe: 30d',
      '    source:',
      '      type: amplitude',
      '      event: export',
    ].join('\n');
    const dir = writeBet(tmpDir, { id: 'BET-001', lane: 'backlog', extraFrontmatter: outcomes });
    const client = await connect();
    await call(client, 'update_bet', { id: 'BET-001', lane: 'next', rank: 5 });
    const after = fs.readFileSync(path.join(dir, 'bet.md'), 'utf-8');
    expect(after).toContain(outcomes);
    expect(after).toMatch(/lane: next\nrank: 5\n/);
  });

  it('warns when Now goes over its WIP limit but still writes', async () => {
    writeBet(tmpDir, { id: 'BET-001', lane: 'now', rank: 10 });
    writeBet(tmpDir, { id: 'BET-002', lane: 'now', rank: 20 });
    writeBet(tmpDir, { id: 'BET-003', lane: 'next' });
    const client = await connect();
    const r = await call(client, 'update_bet', { id: 'BET-003', lane: 'now' });
    expect(r.isError).toBe(false);
    expect(r.body.warnings.join(' ')).toContain('WIP limit of 2');
  });

  it('refuses a blocked_by cycle, an unknown lane, and closing via update — writing nothing (INV-MCP-02)', async () => {
    writeBet(tmpDir, { id: 'BET-001', lane: 'next', blocked_by: ['BET-002'] });
    writeBet(tmpDir, { id: 'BET-002', lane: 'next' });
    const before = snapshot(tmpDir);
    const client = await connect();

    const cycle = await call(client, 'update_bet', { id: 'BET-002', blocked_by: ['BET-001'] });
    expect(cycle.isError).toBe(true);
    expect(cycle.body.problems.join(' ')).toContain('cycle');

    const lane = await call(client, 'update_bet', { id: 'BET-002', lane: 'someday' });
    expect(lane.isError).toBe(true);

    const close = await call(client, 'update_bet', { id: 'BET-002', status: 'done' });
    expect(close.isError).toBe(true);
    expect(close.body.problems.join(' ')).toContain('close_bet');

    expect(snapshot(tmpDir)).toEqual(before);
  });

  it('turns a decided bet back into an exploring one by dropping lane and rank', async () => {
    const dir = writeBet(tmpDir, { id: 'BET-001', lane: 'next' });
    const client = await connect();
    const r = await call(client, 'update_bet', { id: 'BET-001', status: 'exploring' });
    expect(r.body.changed.sort()).toEqual(['lane', 'rank', 'status']);
    expect(fs.readFileSync(path.join(dir, 'bet.md'), 'utf-8')).toMatch(/^---\nstatus: exploring\nblocked_by: \[\]\n---/);
    expect(requiredFailures()).toEqual([]);
  });
});

describe('close_bet', () => {
  it('folds the delta, sets done, drops lane/rank and moves the bet to _closed/ (INV-MCP-01)', async () => {
    const dir = writeBet(tmpDir, { id: 'BET-001', slug: 'export', lane: 'now' });
    fs.mkdirSync(path.join(dir, 'specs', 'export'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'specs', 'export', 'spec.md'), DELTA);
    fs.writeFileSync(path.join(dir, 'tasks.md'), '## 1. Build\n- [x] 1.1 Done\n- [ ] 1.2 Not done\n');
    const client = await connect();
    const r = await call(client, 'close_bet', { id: 'BET-001', status: 'done' });
    expect(r.isError).toBe(false);
    expect(r.body).toMatchObject({ ok: true, status: 'done', folded: ['export'], moved_to: 'oprim/bets/_closed/BET-001-export' });
    expect(r.body.warnings.join(' ')).toContain('1 unchecked item');

    expect(fs.existsSync(dir)).toBe(false);
    const closed = fs.readFileSync(path.join(tmpDir, 'oprim', 'bets', '_closed', 'BET-001-export', 'bet.md'), 'utf-8');
    expect(closed).toMatch(/^---\nstatus: done\nblocked_by: \[\]\n---/);
    const truth = fs.readFileSync(path.join(tmpDir, 'oprim', 'specs', 'export', 'spec.md'), 'utf-8');
    expect(truth).toContain('## Requirements');
    expect(truth).toContain('### Requirement: Export SHALL write CSV');
    expect(requiredFailures()).toEqual([]);
  });

  it('does not fold a killed bet', async () => {
    const dir = writeBet(tmpDir, { id: 'BET-001', lane: 'now' });
    fs.mkdirSync(path.join(dir, 'specs', 'export'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'specs', 'export', 'spec.md'), DELTA);
    const client = await connect();
    const r = await call(client, 'close_bet', { id: 'BET-001', status: 'killed' });
    expect(r.body).toMatchObject({ ok: true, status: 'killed', folded: [] });
    expect(fs.existsSync(path.join(tmpDir, 'oprim', 'specs'))).toBe(false);
  });

  it('writes nothing when a delta cannot fold (INV-MCP-02)', async () => {
    const dir = writeBet(tmpDir, { id: 'BET-001', lane: 'now' });
    fs.mkdirSync(path.join(dir, 'specs', 'export'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'specs', 'export', 'spec.md'), '## MODIFIED Requirements\n\n### Requirement: Nothing like this exists\nText.\n');
    const before = snapshot(tmpDir);
    const client = await connect();
    const r = await call(client, 'close_bet', { id: 'BET-001', status: 'done' });
    expect(r.isError).toBe(true);
    expect(r.body.problems[0]).toContain('export');
    expect(snapshot(tmpDir)).toEqual(before);
  });

  it('BET-102: an unmatched MODIFIED against an existing spec blocks the close', async () => {
    const dir = writeBet(tmpDir, { id: 'BET-001', lane: 'now' });
    fs.mkdirSync(path.join(dir, 'specs', 'export'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'oprim', 'specs', 'export'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'specs', 'export', 'spec.md'), '## Requirements\n\n### Requirement: A\nBody.\n');
    fs.writeFileSync(path.join(dir, 'specs', 'export', 'spec.md'), '## MODIFIED Requirements\n\n### Requirement: B\nText.\n');
    const before = snapshot(tmpDir);
    const client = await connect();
    const r = await call(client, 'close_bet', { id: 'BET-001', status: 'done' });
    expect(r.isError).toBe(true);
    expect(r.body.problems).toEqual(['export: MODIFIED requirement "B" had no match in current truth']);
    expect(snapshot(tmpDir)).toEqual(before);
  });

  it('BET-102: a dropped delta section is a warning, not a blocker', async () => {
    const dir = writeBet(tmpDir, { id: 'BET-001', lane: 'now' });
    fs.mkdirSync(path.join(dir, 'specs', 'export'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'oprim', 'specs', 'export'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'oprim', 'specs', 'export', 'spec.md'), '## Requirements\n\n### Requirement: A\nBody.\n');
    fs.writeFileSync(path.join(dir, 'specs', 'export', 'spec.md'), `${DELTA}\n## Open questions\n- One?\n`);
    const client = await connect();
    const r = await call(client, 'close_bet', { id: 'BET-001', status: 'done' });
    expect(r.isError).toBe(false);
    expect(r.body.warnings.join(' ')).toMatch(/export: .*"Open questions"/);
  });

  it('refuses a bet that is already closed', async () => {
    writeBet(tmpDir, { id: 'BET-001', status: 'done' });
    const before = snapshot(tmpDir);
    const client = await connect();
    const r = await call(client, 'close_bet', { id: 'BET-001', status: 'done' });
    expect(r.isError).toBe(true);
    expect(snapshot(tmpDir)).toEqual(before);
  });
});

describe('parity with the CLI (INV-MCP-03)', () => {
  beforeEach(() => {
    writeBet(tmpDir, { id: 'BET-001', title: 'Alpha', lane: 'now' });
    writeBet(tmpDir, { id: 'BET-002', title: 'Beta', lane: 'next', blocked_by: ['BET-001'] });
    writeBet(tmpDir, { id: 'BET-003', title: 'Idea', status: 'exploring' });
    writeBet(tmpDir, { id: 'BET-004', title: 'Shipped', status: 'done' });
  });

  it('status matches `oprim status --json`', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
    const cli = await captureStdout(() => statusCommand().parseAsync(['--json'], { from: 'user' }).then(() => undefined));
    const client = await connect();
    const tool = await call(client, 'status');
    expect(tool.body).toEqual(JSON.parse(cli));
  });

  it('validate matches `oprim validate --json`', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
    const cli = await captureStdout(() => validateCommand().parseAsync(['--json'], { from: 'user' }).then(() => undefined));
    const client = await connect();
    const tool = await call(client, 'validate');
    expect(tool.isError).toBe(false);
    expect(tool.body).toEqual(JSON.parse(cli));
  });

  it('measure on a bet with no outcomes errors like the CLI', async () => {
    const client = await connect();
    const r = await call(client, 'measure', { id: 'BET-001' });
    expect(r.isError).toBe(true);
    expect(r.body).toMatchObject({ ok: false, reason: 'no-outcomes' });
  });
});

describe('helpers', () => {
  it('slugify follows the oprim-bet rule', () => {
    expect(slugify('Add export!')).toBe('add-export');
    expect(slugify('Ship an MCP server for deterministic operations')).toBe('ship-an-mcp-server-for-deterministic');
    expect(slugify('  --Weird__chars  ')).toBe('weird-chars');
  });

  it('editFrontmatter inserts a missing key in canonical order and leaves the body alone', () => {
    const src = '---\nstatus: exploring\nblocked_by: []\n---\n# Decision: BET-001 X\n---\nnot frontmatter\n';
    const out = editFrontmatter(src, { status: 'decided', lane: 'next', rank: '10' });
    expect(out).toBe('---\nstatus: decided\nlane: next\nrank: 10\nblocked_by: []\n---\n# Decision: BET-001 X\n---\nnot frontmatter\n');
  });
});
