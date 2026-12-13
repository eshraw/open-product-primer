import { Command } from 'commander';
import * as path from 'path';
import chalk from 'chalk';
import { runMeasurement, type MeasureEvent } from '../lib/measure-run';

function render(e: MeasureEvent): void {
  if (e.kind === 'start') {
    console.log(chalk.bold(`oprim measure ${e.betId}`) + '\n');
  } else if (e.kind === 'executing') {
    console.log('\nExecuting metrics...');
  } else if (e.kind === 'generated') {
    console.log(chalk.green('✓') + ` Generated ${e.file}`);
  } else if (e.kind === 'skipped') {
    console.log(chalk.yellow('○') + ` ${e.metric.name} — skipped (${e.reason})`);
  } else if (e.kind === 'error') {
    console.log(chalk.yellow('○') + ` ${e.metric.name} — ${e.notes}`);
  } else {
    const { status, actual, target } = e.result;
    const icon = status === 'hit' ? chalk.green('✓') : status === 'missed' ? chalk.red('✗') : chalk.yellow('○');
    console.log(`${icon} ${e.metric.name}: actual=${actual ?? 'n/a'} target=${target} (${status})`);
  }
}

export function measureCommand(): Command {
  return new Command('measure')
    .description('Generate and run KPI measurements for a bet')
    .argument('<bet-id>', 'BET ID (e.g. BET-042)')
    .option('--dry-run', 'generate definition files without calling APIs')
    .action(async (betIdInput: string, opts: { dryRun?: boolean }) => {
      const projectRoot = process.cwd();

      // BET-088 — the work happens in lib/measure-run.ts, shared with the MCP `measure` tool.
      const outcome = await runMeasurement(projectRoot, betIdInput, {
        dryRun: opts.dryRun,
        onEvent: render,
      });

      if (!outcome.ok) {
        console.error(chalk.red(outcome.message));
        if (outcome.reason === 'not-found') console.error(`Use ${chalk.cyan('oprim-why')} skill to create the bet first.`);
        if (outcome.reason === 'no-outcomes') {
          console.error(`Use the ${chalk.cyan('oprim-why')} skill (Outcomes) to add an outcomes: block to ${betIdInput}.`);
        }
        process.exit(1);
      }

      const relMeasurements = path.relative(projectRoot, outcome.measurementsDir);
      if (outcome.dryRun) {
        console.log('\n' + chalk.dim('--dry-run: skipping API execution'));
        console.log(`\nDefinition files written to ${relMeasurements}/`);
        return;
      }

      const { hit, missed, pending } = outcome.summary;
      console.log('\n' + chalk.green('✓') + ` Run result: measurements/${outcome.runFile}`);
      console.log(`\n  ${chalk.green(`${hit} hit`)}  ${chalk.red(`${missed} missed`)}  ${chalk.yellow(`${pending} pending`)}`);
      console.log(`\nUse the ${chalk.cyan('oprim-why')} skill (KPI review) to review ${outcome.betId}.`);
    });
}
