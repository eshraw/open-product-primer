import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { loadBets, computeBoard, openBlockers, LANES, type Bet } from '../lib/bets';

interface StatusRow {
  id: string;
  title: string;
  rank: number | null;
  blocked_by: unknown[];
  blocked: boolean;
}

// BET-085 — the board is computed from each bet.md's frontmatter on every run; nothing stores it.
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

      const { bets, layout, wipLimits } = loadBets(projectRoot);
      const board = computeBoard(bets);
      const row = (b: Bet): StatusRow => ({
        id: b.id,
        title: b.title,
        rank: b.rank ?? null,
        blocked_by: b.blocked_by,
        blocked: openBlockers(b, bets).length > 0,
      });
      const rows = Object.fromEntries(LANES.map((lane) => [lane, board[lane].map(row)])) as Record<
        (typeof LANES)[number],
        StatusRow[]
      >;

      if (opts.json) {
        console.log(JSON.stringify({ wip_limits: wipLimits, ...rows }));
        return;
      }

      console.log(chalk.bold('oprim status') + '\n');
      if (layout === 'v3') {
        console.log(chalk.yellow("This workspace is on the v3 layout — run 'oprim migrate'.\n"));
      }

      const wipLimit = wipLimits.now;
      const nowCount = rows.now.length;
      console.log(chalk.dim(`WIP (now): ${wipLimit !== undefined ? `${nowCount}/${wipLimit}` : `${nowCount}`}`));

      for (const lane of LANES) {
        console.log(chalk.bold.cyan(`\n── ${lane.toUpperCase()} ──`));
        if (rows[lane].length === 0) {
          console.log('  (empty)');
          continue;
        }
        for (const r of rows[lane]) {
          const blocked = r.blocked ? chalk.yellow(`  [blocked by: ${openBlockers(bets.find((b) => b.id === r.id)!, bets).join(', ')}]`) : '';
          console.log(`  ${r.id}  ${r.title}${blocked}`);
        }
      }
    });
}
