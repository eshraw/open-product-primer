import { Command } from 'commander';
import { initCommand } from './commands/init';
import { updateCommand } from './commands/update';
import { validateCommand } from './commands/validate';
import { measureCommand } from './commands/measure';
import { contextCommand } from './commands/context';
import { statusCommand } from './commands/status';
import { mcpCommand } from './commands/mcp';

// BET-090 — the public CLI is init, update, status, validate, plus measure and context until their
// own bets move them (INV-CLI-01). `mcp` is started by agents, so it is callable but hidden.

/** Retired commands and the one-line pointer each prints. Pointers, not aliases: they exit 1. */
export const RETIRED_COMMANDS: Record<string, string> = {
  doctor: 'oprim doctor was merged into oprim validate',
  ovw: 'oprim ovw was merged into oprim status (oprim status --portfolio for the portfolio view)',
  list: 'oprim list was merged into oprim status (oprim status <ID> for one bet or PDR)',
  show: 'oprim show was merged into oprim status <ID>',
  migrate: 'oprim migrate was merged into oprim init, which upgrades an existing workspace',
  'claude-mods': "oprim claude-mods was removed — list mods under claude_mods: in oprim/config.yaml, then run oprim update",
};

function retiredCommand(name: string, pointer: string): Command {
  return new Command(name)
    .allowUnknownOption()
    .allowExcessArguments()
    .action(() => {
      console.error(pointer);
      process.exitCode = 1;
    });
}

export function buildProgram(version: string): Command {
  const program = new Command();
  program
    .name('oprim')
    .description('oprim — product decisions, sequencing, and KPI tracking')
    .version(version);

  program.addCommand(initCommand());
  program.addCommand(updateCommand());
  program.addCommand(statusCommand());
  program.addCommand(validateCommand());
  program.addCommand(measureCommand());
  program.addCommand(contextCommand());
  program.addCommand(mcpCommand(), { hidden: true });
  for (const [name, pointer] of Object.entries(RETIRED_COMMANDS)) {
    program.addCommand(retiredCommand(name, pointer), { hidden: true });
  }
  return program;
}
