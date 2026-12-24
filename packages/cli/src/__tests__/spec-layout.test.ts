// BET-103 — the opt-in modules layout: oprim/specs/<module>/<capability>/spec.md.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as prompts from '@inquirer/prompts';
import { listCapabilities, listBetDeltas, parseSpecLayout, readSpecLayout } from '../lib/spec-layout';
import { setModulesLayout } from '../lib/config-merge';
import { runValidateChecks } from '../lib/validate-run';
import { migrateLegacySpecs } from '../lib/migrate-specs';
import { planCloseBet, applyPlan } from '../lib/bet-ops';
import { validateCommand } from '../commands/validate';
import { initCommand } from '../commands/init';
import { updateCommand } from '../commands/update';

vi.mock('@inquirer/prompts', () => ({ checkbox: vi.fn(), confirm: vi.fn(), select: vi.fn() }));

let root: string;
let out: string[];
let err: string[];

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-spec-layout-test-'));
  vi.spyOn(process, 'cwd').mockReturnValue(root);
  out = [];
  err = [];
  vi.spyOn(console, 'log').mockImplementation((...a: unknown[]) => void out.push(a.map(String).join(' ')));
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void err.push(a.map(String).join(' ')));
  vi.mocked(prompts.checkbox).mockReset().mockResolvedValue([]);
  vi.mocked(prompts.confirm).mockReset().mockResolvedValue(false);
  vi.mocked(prompts.select).mockReset().mockResolvedValue('native');
  process.exitCode = undefined;
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

const write = (rel: string, content: string): void => {
  const file = path.join(root, 'oprim', rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};
const read = (rel: string): string => fs.readFileSync(path.join(root, 'oprim', rel), 'utf-8');
const NATIVE = 'version: 1\nintegrations:\n  spec_framework: native\n';
const flat = (): void => write('config.yaml', NATIVE);
const modules = (): void => write('config.yaml', `${NATIVE}specs:\n  layout: modules\n`);
const req = (header: string): string => `### Requirement: ${header}\nBody.\n`;
const truth = (cap: string, header = 'A'): void => write(`specs/${cap}/spec.md`, `## Requirements\n\n${req(header)}`);
const bet = (id: string, cap: string, delta = `## ADDED Requirements\n\n${req('New')}`): string => {
  write(`bets/${id}-x/bet.md`, `---\nstatus: decided\nlane: next\nrank: ${Number(id.slice(4)) * 10}\nblocked_by: []\n---\n# x\n\n## Kill criteria / rollback trigger\n- y\n`);
  write(`bets/${id}-x/specs/${cap}/spec.md`, delta);
  return path.join(root, 'oprim', 'bets', `${id}-x`);
};
const failures = (): string[] =>
  runValidateChecks(root).filter((c) => !c.pass && c.required).map((c) => `${c.name} | ${c.note ?? ''}`);
const tree = (dir = root): Record<string, string> =>
  Object.fromEntries(
    fs.readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => path.join(e.parentPath, e.name))
      .map((f) => [path.relative(dir, f), fs.readFileSync(f, 'utf-8')])
  );
const close = (id: string, status = 'done'): ReturnType<typeof planCloseBet> => planCloseBet(root, { id, status });

describe('1.1 specs.layout', () => {
  it('is flat when absent, modules when set, and flat plus a failure when unknown', () => {
    flat();
    expect(readSpecLayout(root)).toBe('flat');
    expect(failures()).toEqual([]);
    modules();
    expect(readSpecLayout(root)).toBe('modules');
    write('config.yaml', `${NATIVE}specs:\n  layout: nested\n`);
    expect(readSpecLayout(root)).toBe('flat');
    expect(failures()).toEqual([expect.stringMatching(/"nested" \(expected flat \| modules\)/)]);
  });
});

describe('1.2 INV-SPECDIR-01: no spec.md is ignored', () => {
  const PATHS = ['', 'auth', 'search/ranking', 'search/_system', 'search/ui/deep', '_system', '_system/x', 'both', 'both/child'];
  const specs = (): string => path.join(root, 'oprim', 'specs');

  it('every spec.md is a capability or a problem, in either layout', () => {
    for (const p of PATHS) truth(p);
    for (const layout of ['flat', 'modules'] as const) {
      const { capabilities, problems } = listCapabilities(specs(), layout);
      const seen = new Set([...capabilities.map((c) => c.name), ...problems.map((p) => p.path.replace(/\/?spec\.md$/, ''))]);
      expect(PATHS.filter((p) => !seen.has(p))).toEqual([]);
    }
    expect(listCapabilities(specs(), 'flat').capabilities.map((c) => c.name)).toEqual(['_system', 'auth', 'both']);
    const listed = listCapabilities(specs(), 'modules');
    expect(listed.capabilities.map((c) => c.name)).toEqual(['_system', 'auth', 'both', 'both/child', 'search/_system', 'search/ranking']);
    expect(listed.problems.map((p) => p.path)).toEqual(['spec.md', '_system/x/spec.md', 'both', 'search/ui/deep/spec.md']);
  });

  it('shared capabilities, modules and a module README pass', () => {
    modules();
    truth('auth');
    truth('search/ranking');
    truth('search/_system');
    write('specs/search/README.md', '# Search\n\n### Requirement: not a spec\n');
    expect(failures()).toEqual([]);
  });

  it('flat: a nested spec fails in current truth and in a delta, pointing at --modules', () => {
    flat();
    truth('search/ranking');
    bet('BET-010', 'export/csv');
    const found = failures();
    expect(found).toHaveLength(2);
    expect(found[0]).toMatch(/oprim\/specs\/search\/ranking\/spec\.md is nested.*oprim update --modules/);
    expect(found[1]).toMatch(/BET-010's specs\/export\/csv\/spec\.md is nested.*oprim update --modules/);
  });
});

describe('2. a module capability end to end', () => {
  beforeEach(modules);

  it('closes into the same path, and the same name in another module is separate', () => {
    truth('export/usage', 'USE-01 a');
    truth('search/usage', 'USE-01 a');
    bet('BET-010', 'search/usage', `## MODIFIED Requirements\n\n${req('USE-01 b')}`);
    bet('BET-011', 'export/usage', `## MODIFIED Requirements\n\n${req('USE-01 c')}`);
    expect(failures()).toEqual([]);
    const plan = close('BET-010');
    expect(plan.problems).toEqual([]);
    expect(plan.result.folded).toEqual(['search/usage']);
    applyPlan(plan);
    expect(read('specs/search/usage/spec.md')).toContain('USE-01 b');
    expect(read('specs/export/usage/spec.md')).toContain('USE-01 a');
  });

  it('creates the first capability of a module', () => {
    bet('BET-010', 'search/ranking');
    applyPlan(close('BET-010'));
    expect(read('specs/search/ranking/spec.md')).toContain('### Requirement: New');
  });

  it('reports drift, conflicts, duplicates and invariants by module path', () => {
    write('specs/search/ranking/spec.md', `## Requirements\n\n${req('SEA-01 a')}\n${req('SEA-01 b')}\n### Rule: no id\n`);
    bet('BET-010', 'search/ranking', `## MODIFIED Requirements\n\n${req('SEA-02 x')}`);
    bet('BET-011', 'search/ranking', `## MODIFIED Requirements\n\n${req('SEA-02 y')}`);
    const found = failures().join('\n');
    expect(found).toContain('"SEA-02 x" in search/ranking no longer matches');
    expect(found).toContain('both touch "SEA-02 x" in search/ranking');
    expect(found).toContain('spec: search/ranking holds requirement SEA-01 more than once');
    expect(found).toContain('"### Rule: no id" in search/ranking');
  });

  it('previews with --diff, and migrates a legacy spec', async () => {
    write('specs/search/ranking/spec.md', `## ADDED Requirements\n\n${req('Old')}`);
    bet('BET-010', 'search/ranking');
    await validateCommand().parseAsync(['--diff', 'BET-010'], { from: 'user' });
    expect(out.join('\n')).toContain('═══ search/ranking ═══');
    expect(process.exitCode).toBeUndefined();
    expect(migrateLegacySpecs(root).migrated).toMatchObject([{ capability: 'search/ranking' }]);
  });
});

describe('1.3 / 2.3 misplaced deltas block the close', () => {
  const refused = async (id: string, reason: RegExp): Promise<void> => {
    expect(failures().join('\n')).toMatch(reason);
    const before = tree();
    expect(close(id).problems.join('\n')).toMatch(reason);
    await validateCommand().parseAsync(['--diff', id], { from: 'user' });
    expect(err.join('\n')).toMatch(reason);
    expect(process.exitCode).toBe(1);
    expect(tree()).toEqual(before);
    expect(close(id, 'killed').problems).toEqual([]);
  };

  it('a delta naming a module as a capability', async () => {
    modules();
    truth('search/ranking');
    bet('BET-010', 'search');
    await refused('BET-010', /treats search as a capability, but oprim\/specs\/search\/ is a module/);
  });

  it('a delta nesting under a capability', async () => {
    modules();
    truth('search');
    bet('BET-010', 'search/ranking');
    await refused('BET-010', /treats search as a module, but oprim\/specs\/search\/ is a capability/);
  });

  it('a nested delta in the flat layout', async () => {
    flat();
    bet('BET-010', 'search/ranking');
    await refused('BET-010', /is nested, but the spec layout is flat/);
  });

  it('a prefix is not a module', () => {
    modules();
    truth('search-ui');
    expect(listBetDeltas(root, bet('BET-010', 'search')).problems).toEqual([]);
  });
});

describe('1.4 setModulesLayout edits only the layout line', () => {
  it.each([
    ['absent', 'version: 1\n', 'version: 1\nspecs:\n  layout: modules\n'],
    ['no final newline', 'version: 1', 'version: 1\nspecs:\n  layout: modules\n'],
    ['flat, with comments', 'a: 1 # x\nspecs: # y\n  # z\n  layout: flat # keep\nb: 2\n', 'a: 1 # x\nspecs: # y\n  # z\n  layout: modules # keep\nb: 2\n'],
    ['other child', 'specs:\n    other: 1\nb: 2\n', 'specs:\n    layout: modules\n    other: 1\nb: 2\n'],
    ['empty block', 'specs:\nb: 2\n', 'specs:\n  layout: modules\nb: 2\n'],
    ['empty map', 'specs: {}\nb: 2\n', 'specs:\n  layout: modules\nb: 2\n'],
    ['inline map', 'specs: { layout: flat }\n', 'specs: { layout: modules }\n'],
  ])('%s', (_name, before, after) => {
    expect(setModulesLayout(before)).toEqual({ content: after, changed: true });
    expect(setModulesLayout(after)).toEqual({ content: after, changed: false });
  });

  it('throws rather than write something that does not read back', () => {
    expect(() => setModulesLayout('specs: nope\n')).toThrow('by hand');
  });
});

describe('3. turning it on (INV-SPECDIR-02)', () => {
  const init = (...args: string[]): Promise<unknown> => initCommand().parseAsync([...args, '--no-mcp'], { from: 'user' });
  const update = (...args: string[]): Promise<unknown> => updateCommand().parseAsync([...args, '--no-mcp'], { from: 'user' });
  const layout = (): string | null => parseSpecLayout(read('config.yaml'));
  const askedAboutModules = (): boolean =>
    vi.mocked(prompts.confirm).mock.calls.some(([o]) => String(o.message).includes('several modules'));

  it('init --modules sets it without a prompt; plain init and re-init do not', async () => {
    await init();
    expect(layout()).toBeNull();
    await init('--modules');
    expect(layout()).toBe('modules');
    await init();
    expect(layout()).toBe('modules');
    expect(prompts.confirm).not.toHaveBeenCalled();
  });

  it('update --modules moves nothing; plain update adds no key, even with nested folders', async () => {
    flat();
    truth('auth');
    truth('search/ranking');
    await update();
    expect(read('config.yaml')).not.toContain('specs:');
    await update('--modules');
    expect(layout()).toBe('modules');
    expect(read('specs/auth/spec.md')).toContain('Requirement: A');
    expect(failures()).toEqual([]);
    expect(askedAboutModules()).toBe(false);
  });

  it('init --advanced asks, default no, only for native specs with no layout yet', async () => {
    vi.mocked(prompts.confirm).mockResolvedValue(true);
    await init('--advanced');
    expect(vi.mocked(prompts.confirm).mock.calls[0]![0]).toMatchObject({ default: false });
    expect(layout()).toBe('modules');
    vi.mocked(prompts.confirm).mockClear();
    await init('--advanced');
    expect(askedAboutModules()).toBe(false);
  });

  it('init --advanced does not ask with OpenSpec', async () => {
    vi.mocked(prompts.select).mockResolvedValue('openspec');
    await init('--advanced');
    expect(askedAboutModules()).toBe(false);
  });

  it.each([
    ['a portfolio', 'mode: portfolio\nintegrations:\n  spec_framework: none\n', /portfolio/],
    ['OpenSpec', 'integrations:\n  spec_framework: openspec\n', /spec_framework is openspec/],
    ['an uneditable specs:', `${NATIVE}specs: nope\n`, /by hand/],
  ])('refuses %s and writes nothing', async (_name, config, reason) => {
    write('config.yaml', config);
    const before = tree();
    for (const run of [init, update]) {
      process.exitCode = undefined;
      err = [];
      await run('--modules');
      expect(err.join('\n')).toMatch(reason);
      expect(process.exitCode).toBe(1);
      expect(tree()).toEqual(before);
    }
  });

  it('update --modules refuses without a workspace', async () => {
    await update('--modules');
    expect(err.join('\n')).toContain('oprim init --modules');
    expect(process.exitCode).toBe(1);
    expect(tree()).toEqual({});
  });
});
