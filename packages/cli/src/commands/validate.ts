import { Command, Option } from 'commander';
import * as fs from 'fs';
import chalk from 'chalk';
import { type Check } from '../lib/integrity';
import { foldDelta } from '../lib/spec-delta';
import { currentTruthPath, listBetDeltas } from '../lib/spec-layout';
import { resolveBetDir } from '../lib/bets';
import { runValidateChecks, validateShouldFail } from '../lib/validate-run';

function printReport(checks: Check[]): void {
  console.log(chalk.bold('oprim validate') + '\n');

  for (const check of checks) {
    const icon = check.pass ? chalk.green('✓') : check.info ? chalk.blue('ℹ') : check.required ? chalk.red('✗') : chalk.yellow('○');
    const label = check.pass ? chalk.white(check.name) : chalk.gray(check.name);
    const note = check.note ? chalk.dim(`  (${check.note})`) : '';
    console.log(`  ${icon} ${label}${note}`);
  }

  // Info checks (BET-088) are reported but never counted as pass or fail.
  const counted = checks.filter((c) => !c.info);
  const passed = counted.filter((c) => c.pass).length;
  console.log(`\n${passed}/${counted.length} checks passed.`);
}

function runDiff(projectRoot: string, betIdInput: string): void {
  const resolved = resolveBetDir(projectRoot, betIdInput, { openOnly: true });

  if (!resolved) {
    console.error(chalk.red(`Bet ${betIdInput} was not found among the open bets in oprim/bets/.`));
    process.exitCode = 1;
    return;
  }

  const resolvedDir = resolved.dirName;
  const { capabilities, problems } = listBetDeltas(projectRoot, resolved.dir);

  if (capabilities.length === 0 && problems.length === 0) {
    console.log(`${resolvedDir} has no spec deltas to preview.`);
    return;
  }

  for (const p of problems) {
    console.error(chalk.red(`closing the bet will refuse: specs/${p.path} ${p.reason}`));
    console.error(chalk.dim(`  ${p.note}`));
    process.exitCode = 1;
  }

  for (const { name, file } of capabilities) {
    const deltaContent = fs.readFileSync(file, 'utf-8');
    const truthPath = currentTruthPath(projectRoot, name);
    const currentTruth = fs.existsSync(truthPath) ? fs.readFileSync(truthPath, 'utf-8') : null;

    console.log(chalk.bold(`═══ ${name} ═══`));
    try {
      const result = foldDelta(currentTruth, deltaContent, `oprim/specs/${name}/spec.md`);
      console.log(result.content);
      for (const note of result.notes) {
        console.log(chalk.yellow(`  note: ${note}`));
      }
      if (result.unmatched.length > 0) {
        console.error(chalk.red(`  closing the bet will refuse: ${result.unmatched.length} change(s) with no match in current truth`));
        process.exitCode = 1;
      }
    } catch (err) {
      console.error(chalk.red((err as Error).message));
      process.exitCode = 1;
    }
    console.log('');
  }
}

export function validateCommand(): Command {
  return new Command('validate')
    .description('Check workspace health, board and spec-delta integrity; --ci to gate a merge')
    .option('--json', 'print machine-readable JSON instead of the human-readable report')
    .option('--ci', 'CI gate: exit non-zero if any check fails, not only required ones')
    .addOption(new Option('--strict', 'same as --ci').hideHelp())
    .option('--diff <bet-id>', "preview a bet's spec-delta merge result without writing files")
    .action((opts) => {
      const projectRoot = process.cwd();

      if (opts.diff) {
        runDiff(projectRoot, opts.diff);
        return;
      }

      const checks = runValidateChecks(projectRoot);

      if (opts.json) {
        console.log(JSON.stringify({ checks }));
      } else {
        printReport(checks);
      }

      if (validateShouldFail(checks, Boolean(opts.ci || opts.strict))) {
        process.exitCode = 1;
      }
    });
}
