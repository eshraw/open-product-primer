// BET-090 — INV-CLI-01: `oprim --help` lists exactly init, update, status, validate, measure and
// context; `mcp` stays callable but hidden. Retired commands print a pointer and exit 1.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { buildProgram, RETIRED_COMMANDS } from '../program';

afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = undefined;
});

describe('oprim CLI surface (INV-CLI-01)', () => {
  it('--help lists exactly the six public commands', () => {
    const program = buildProgram('0.0.0');
    const commands = program.createHelp().visibleCommands(program).map((c) => c.name()).filter((n) => n !== 'help');
    expect(commands).toEqual(['init', 'update', 'status', 'validate', 'measure', 'context']);
  });

  it('keeps mcp registered but hidden', () => {
    const program = buildProgram('0.0.0');
    expect(program.commands.map((c) => c.name())).toContain('mcp');
    expect(program.createHelp().visibleCommands(program).map((c) => c.name())).not.toContain('mcp');
  });

  it.each(Object.entries(RETIRED_COMMANDS))('`oprim %s` prints its pointer and exits 1 without running', async (name, pointer) => {
    const errors: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void errors.push(a.map(String).join(' ')));
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await buildProgram('0.0.0').parseAsync([name, 'BET-001', '--json'], { from: 'user' });
    expect(errors).toEqual([pointer]);
    expect(log).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });

  it('names the replacement in every pointer', () => {
    expect(RETIRED_COMMANDS.doctor).toContain('oprim validate');
    expect(RETIRED_COMMANDS.ovw).toContain('oprim status');
    expect(RETIRED_COMMANDS.list).toContain('oprim status');
    expect(RETIRED_COMMANDS.show).toContain('oprim status <ID>');
    expect(RETIRED_COMMANDS.migrate).toContain('oprim init');
    expect(RETIRED_COMMANDS['claude-mods']).toContain('oprim update');
  });
});
