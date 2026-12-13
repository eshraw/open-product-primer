import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { LANES } from '../lib/bets';
import { buildStatusModel, statusJson } from '../lib/status-model';

// BET-085 — the board is computed from each bet.md's frontmatter on every run; nothing stores it.
// BET-088 — the model lives in lib/status-model.ts, shared with the MCP `status` tool.
export function statusCommand(): Command {
  return new Command('status')
    .description('Show sequencing board state (now/next/later/backlog) and WIP limit usage')
    .option('--json', 'print machine-readable JSON instead of the human-readable report')
    .action((opts) => {
      const projectRoot = process.cwd();

      if (!fs.existsSync(path.join(projectRoot, 'oprim'))) {
        console.error("No oprim/ workspace found — run 'oprim init' first");
        process.exitCode = 1;
        return;
      }

      if (opts.json) {
        console.log(JSON.stringify(statusJson(projectRoot)));
        return;
      }

      const model = buildStatusModel(projectRoot);
      console.log(chalk.bold('oprim status') + '\n');
      if (model.layout === 'v3') {
        console.log(chalk.yellow("This workspace is on the v3 layout — run 'oprim migrate'.\n"));
      }

      const wipLimit = model.wip_limits.now;
      const nowCount = model.now.length;
      console.log(chalk.dim(`WIP (now): ${wipLimit !== undefined ? `${nowCount}/${wipLimit}` : `${nowCount}`}`));

      for (const lane of LANES) {
        console.log(chalk.bold.cyan(`\n── ${lane.toUpperCase()} ──`));
        if (model[lane].length === 0) {
          console.log('  (empty)');
          continue;
        }
        for (const r of model[lane]) {
          const blocked = r.blocked ? chalk.yellow(`  [blocked by: ${model.openBlockersOf[r.id].join(', ')}]`) : '';
          console.log(`  ${r.id}  ${r.title}${blocked}`);
        }
      }
    });
}
