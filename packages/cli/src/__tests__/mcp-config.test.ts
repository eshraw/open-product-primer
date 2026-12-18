// BET-088 — INV-MCP-04: init/update only add or refresh the `oprim` MCP entry, never change any
// other server or key, and write no MCP config with --no-mcp.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { checkMcpConfig, hasMcpEntry, writeMcpConfigs } from '../lib/mcp-config';
import { validateShouldFail } from '../lib/validate-run';
import type { Check } from '../lib/integrity';
import { initCommand } from '../commands/init';
import { updateCommand } from '../commands/update';

vi.mock('@inquirer/prompts', () => ({
  checkbox: vi.fn().mockResolvedValue([]),
  confirm: vi.fn().mockResolvedValue(false),
  select: vi.fn().mockResolvedValue('native'),
}));

let tmpDir: string;
const read = (rel: string) => fs.readFileSync(path.join(tmpDir, rel), 'utf-8');
const write = (rel: string, content: string) => {
  fs.mkdirSync(path.dirname(path.join(tmpDir, rel)), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, rel), content);
};
const ENTRY = { command: 'npx', args: ['-y', 'oprim', 'mcp'] };

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-mcp-config-test-'));
  vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

describe('writeMcpConfigs — JSON targets', () => {
  it('creates .mcp.json, .cursor/mcp.json and .gemini/settings.json with the oprim server', () => {
    const results = writeMcpConfigs(tmpDir, ['claude', 'cursor', 'gemini', 'poolside']);
    expect(results.map((r) => [r.file, r.action])).toEqual([
      ['.mcp.json', 'created'],
      ['.cursor/mcp.json', 'created'],
      ['.gemini/settings.json', 'created'],
    ]);
    for (const f of ['.mcp.json', '.cursor/mcp.json', '.gemini/settings.json']) {
      expect(JSON.parse(read(f))).toEqual({ mcpServers: { oprim: ENTRY } });
    }
  });

  it('keeps other servers, other keys and the oprim entry’s own extra keys; refresh is idempotent', () => {
    const existing = {
      theme: 'dark',
      mcpServers: {
        github: { command: 'gh-mcp', args: ['--x'] },
        oprim: { command: 'old', args: [], env: { DEBUG: '1' } },
      },
    };
    write('.gemini/settings.json', JSON.stringify(existing, null, 4) + '\n');
    expect(writeMcpConfigs(tmpDir, ['gemini'])[0].action).toBe('updated');
    const after = JSON.parse(read('.gemini/settings.json'));
    expect(after.theme).toBe('dark');
    expect(after.mcpServers.github).toEqual(existing.mcpServers.github);
    expect(after.mcpServers.oprim).toEqual({ ...ENTRY, env: { DEBUG: '1' } });
    expect(read('.gemini/settings.json')).toContain('\n    "theme"'); // indentation kept

    const once = read('.gemini/settings.json');
    expect(writeMcpConfigs(tmpDir, ['gemini'])[0].action).toBe('unchanged');
    expect(read('.gemini/settings.json')).toBe(once);
  });

  it('moves an entry written before the rename to the oprim package (BET-101)', () => {
    write('.mcp.json', JSON.stringify({ mcpServers: { oprim: { command: 'npx', args: ['-y', '@open-product-primer/cli', 'mcp'] } } }, null, 2) + '\n');
    expect(writeMcpConfigs(tmpDir, ['claude'])[0].action).toBe('updated');
    expect(JSON.parse(read('.mcp.json')).mcpServers.oprim).toEqual(ENTRY);
  });

  it('never rewrites a file it cannot parse', () => {
    write('.mcp.json', '{ not json');
    const [r] = writeMcpConfigs(tmpDir, ['claude']);
    expect(r.action).toBe('error');
    expect(read('.mcp.json')).toBe('{ not json');
  });
});

describe('writeMcpConfigs — Codex TOML', () => {
  it('appends an [mcp_servers.oprim] table and leaves every other line alone', () => {
    const existing = 'model = "o4"\n\n[mcp_servers.github]\ncommand = "gh-mcp"\n';
    write('.codex/config.toml', existing);
    writeMcpConfigs(tmpDir, ['codex']);
    expect(read('.codex/config.toml')).toBe(
      existing + '\n[mcp_servers.oprim]\ncommand = "npx"\nargs = ["-y", "oprim", "mcp"]\n'
    );
    expect(hasMcpEntry(tmpDir, 'codex')).toBe(true);
  });

  it('refreshes command/args in place, keeping other keys of the table and later tables', () => {
    write(
      '.codex/config.toml',
      '[mcp_servers.oprim]\ncommand = "old"\nargs = [\n  "a",\n  "b",\n]\nstartup_timeout_sec = 20\n\n[mcp_servers.oprim.env]\nX = "1"\n'
    );
    expect(writeMcpConfigs(tmpDir, ['codex'])[0].action).toBe('updated');
    expect(read('.codex/config.toml')).toBe(
      '[mcp_servers.oprim]\ncommand = "npx"\nargs = ["-y", "oprim", "mcp"]\nstartup_timeout_sec = 20\n\n[mcp_servers.oprim.env]\nX = "1"\n'
    );
    expect(writeMcpConfigs(tmpDir, ['codex'])[0].action).toBe('unchanged');
  });
});

describe('validate — info-only MCP check', () => {
  it('reports a missing entry as info that never fails, even with --strict', () => {
    write('oprim/config.yaml', 'agents: [claude, codex, vibe]\n');
    writeMcpConfigs(tmpDir, ['codex']);
    const checks: Check[] = [];
    checkMcpConfig(tmpDir, checks);
    expect(checks.map((c) => [c.name, c.pass, c.info])).toEqual([
      ['mcp: claude (.mcp.json)', false, true],
      ['mcp: codex (.codex/config.toml)', true, true],
    ]);
    expect(validateShouldFail(checks, true)).toBe(false);
  });
});

describe('init / update wiring', () => {
  it('init writes MCP config for the selected agents', async () => {
    await initCommand().parseAsync(['--agent', 'claude', '--agent', 'cursor'], { from: 'user' });
    expect(JSON.parse(read('.mcp.json')).mcpServers.oprim).toEqual(ENTRY);
    expect(JSON.parse(read('.cursor/mcp.json')).mcpServers.oprim).toEqual(ENTRY);
  });

  it('init --no-mcp writes no MCP config', async () => {
    await initCommand().parseAsync(['--agent', 'claude', '--agent', 'codex', '--no-mcp'], { from: 'user' });
    expect(fs.existsSync(path.join(tmpDir, '.mcp.json'))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, '.codex'))).toBe(false);
  });

  it('update refreshes the oprim entry without touching another server; --no-mcp leaves the file alone', async () => {
    await initCommand().parseAsync(['--agent', 'claude', '--no-mcp'], { from: 'user' });
    const mine = '{\n  "mcpServers": {\n    "github": { "command": "gh-mcp" }\n  }\n}\n';
    write('.mcp.json', mine);

    await updateCommand().parseAsync(['--no-mcp'], { from: 'user' });
    expect(read('.mcp.json')).toBe(mine);

    await updateCommand().parseAsync([], { from: 'user' });
    const after = JSON.parse(read('.mcp.json'));
    expect(after.mcpServers.github).toEqual({ command: 'gh-mcp' });
    expect(after.mcpServers.oprim).toEqual(ENTRY);
  });
});
