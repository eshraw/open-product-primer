// BET-090 — `oprim init` upgrades an existing workspace before it scaffolds anything (formerly
// `oprim migrate`). INV-CLI-03: only through a verified plan; a plan with a problem writes nothing.
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { initCommand } from '../commands/init';
import { parseBetFile } from '../lib/bets';

vi.mock('@inquirer/prompts', () => ({
  checkbox: vi.fn().mockResolvedValue([]),
  confirm: vi.fn().mockResolvedValue(false),
  select: vi.fn().mockResolvedValue('native'),
}));

let root: string;
let errors: string[];

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-init-upgrade-'));
  vi.spyOn(process, 'cwd').mockReturnValue(root);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  errors = [];
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void errors.push(a.map(String).join(' ')));
  process.exitCode = undefined;
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

const write = (rel: string, content: string): void => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), content);
};

function v3Bet(dir: string): void {
  write(
    `oprim/bets/pending/${dir}/bet-decision.md`,
    `# Decision: ${dir.slice(0, 7)} Title\n\n## Status\n- Decision: Build now\n- Date: 2026-01-01\n\n## Kill criteria / rollback trigger\n- Revert if unused.\n`
  );
}

function tree(): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (d: string): void => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else out[path.relative(root, full)] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    }
  };
  walk(root);
  return out;
}

const init = (): Promise<unknown> => initCommand().parseAsync(['--agent', 'claude', '--no-mcp'], { from: 'user' });

describe('oprim init — upgrades an existing workspace (INV-CLI-03)', () => {
  it('converts a v3 workspace to bet frontmatter, then scaffolds and installs skills', async () => {
    write('oprim/config.yaml', 'version: 1\n');
    write('oprim/sequence.yaml', 'now:\n  - id: BET-001\n');
    v3Bet('BET-001-a');

    await init();

    expect(process.exitCode).toBeUndefined();
    expect(fs.existsSync(path.join(root, 'oprim', 'sequence.yaml'))).toBe(false);
    const fm = parseBetFile(fs.readFileSync(path.join(root, 'oprim', 'bets', 'BET-001-a', 'bet.md'), 'utf-8')).frontmatter;
    expect(fm).toMatchObject({ status: 'decided', lane: 'now', rank: 10 });
    expect(fs.existsSync(path.join(root, 'oprim', 'templates', 'bet.md'))).toBe(true);
    expect(fs.existsSync(path.join(root, '.claude', 'skills', 'oprim-why', 'SKILL.md'))).toBe(true);
  });

  it('renames primer/ to oprim/ before anything else', async () => {
    write('primer/config.yaml', 'version: 1\n');
    write('primer/decisions/PDR-001-x.md', '# PDR-001: X\n');

    await init();

    expect(fs.existsSync(path.join(root, 'primer'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'oprim', 'decisions', 'PDR-001-x.md'))).toBe(true);
    expect(fs.readFileSync(path.join(root, 'oprim', 'config.yaml'), 'utf-8')).toContain('version: 1');
  });

  it('rewrites a legacy current-truth spec to the canonical format', async () => {
    write('oprim/config.yaml', 'version: 1\n');
    write('oprim/specs/foo/spec.md', '## ADDED Requirements\n\n### Requirement: Foo SHALL bar\nBody.\n');

    await init();

    expect(fs.readFileSync(path.join(root, 'oprim', 'specs', 'foo', 'spec.md'), 'utf-8')).toBe(
      '## Requirements\n\n### Requirement: Foo SHALL bar\nBody.\n'
    );
  });

  it('writes nothing, scaffolds nothing and exits 1 when the upgrade plan has a problem', async () => {
    write('oprim/config.yaml', 'version: 1\n');
    write('oprim/sequence.yaml', 'next:\n  - id: BET-999\n');
    v3Bet('BET-001-a');
    const before = tree();

    await init();

    expect(process.exitCode).toBe(1);
    expect(tree()).toEqual(before);
    expect(errors.join('\n')).toContain('BET-999');
  });

  it('leaves bets, PDRs and specs byte-identical on an up-to-date workspace', async () => {
    write('oprim/config.yaml', 'version: 1\nagents:\n  - claude\n');
    write('oprim/bets/BET-001/bet.md', '---\nstatus: exploring\nblocked_by: []\n---\n# Decision: BET-001 Idea\n');
    write('oprim/decisions/PDR-001-x.md', '# PDR-001: X\n');
    write('oprim/specs/foo/spec.md', '## Requirements\n\n### Requirement: Foo SHALL bar\nBody.\n');
    const pick = (t: Record<string, string>): Record<string, string> =>
      Object.fromEntries(
        Object.entries(t).filter(([k]) => /^oprim\/(bets|decisions|specs)\//.test(k.split(path.sep).join('/')) && !k.endsWith('.gitkeep'))
      );
    const before = pick(tree());

    await init();

    expect(process.exitCode).toBeUndefined();
    expect(pick(tree())).toEqual(before);
  });
});
