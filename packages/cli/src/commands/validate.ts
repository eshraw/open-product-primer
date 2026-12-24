import { Command, Option } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { type Check } from '../lib/integrity';
import { foldDelta } from '../lib/spec-delta';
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
  const specsDir = path.join(resolved.dir, 'specs');
  if (!fs.existsSync(specsDir)) {
    console.log(`${resolvedDir} has no spec deltas to preview.`);
    return;
  }

  const capEntries = fs.readdirSync(specsDir, { withFileTypes: true }).filter((e) => e.isDirectory());
  const capsWithDelta = capEntries.filter((e) => fs.existsSync(path.join(specsDir, e.name, 'spec.md')));

  if (capsWithDelta.length === 0) {
    console.log(`${resolvedDir} has no spec deltas to preview.`);
    return;
  }

  for (const capEntry of capsWithDelta) {
    const deltaContent = fs.readFileSync(path.join(specsDir, capEntry.name, 'spec.md'), 'utf-8');
    const currentTruthPath = path.join(projectRoot, 'oprim', 'specs', capEntry.name, 'spec.md');
    const currentTruth = fs.existsSync(currentTruthPath) ? fs.readFileSync(currentTruthPath, 'utf-8') : null;

    console.log(chalk.bold(`═══ ${capEntry.name} ═══`));
    try {
      const result = foldDelta(currentTruth, deltaContent, `oprim/specs/${capEntry.name}/spec.md`);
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
