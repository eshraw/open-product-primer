import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { LANES, type Lane } from '../lib/bets';
import { buildStatusModel, statusJson, localToday, type StatusRow } from '../lib/status-model';
import { loadBetMeta, type BetMeta, type RiskLevel } from '../lib/bet-meta';
import { hyperlinkBetEntry } from '../lib/hyperlink';
import { resolveArtifact } from '../lib/artifacts';
import { readWorkspaceMode } from '../lib/workspace-mode';
import { buildPortfolioView } from '../lib/portfolio/view';
import { renderPortfolioTerminal, renderPortfolioMarkdown } from '../lib/portfolio/render';

// BET-085 — the board is computed from each bet.md's frontmatter on every run; nothing stores it.
// BET-088 — the model lives in lib/status-model.ts, shared with the MCP `status` tool.
// BET-090 — `status` also absorbs `ovw` (door type / risk inline, exploring, portfolio view),
// `list` and `show` (`status <ID>`). It never writes, except `--portfolio --write` (INV-CLI-02).

interface StatusOptions {
  json?: boolean;
  portfolio?: boolean;
  write?: boolean;
}

/** A bet row's `ID  title`, as an OSC 8 link to its bet.md on a terminal and plain text when piped. */
function betEntry(projectRoot: string, id: string, title: string): string {
  const text = `${id}  ${title}`;
  return process.stdout.isTTY ? hyperlinkBetEntry(projectRoot, id, text) : text;
}

/** Lanes whose rows carry door type and risk profile inline. */
const META_LANES: ReadonlySet<Lane> = new Set<Lane>(['now', 'next']);

function abbreviate(level: RiskLevel): string {
  if (level === 'Low') return 'L';
  if (level === 'Medium') return 'M';
  if (level === 'High') return 'H';
  return '?';
}

export function renderInlineMeta(meta: BetMeta): string {
  if (!meta.doorType && !meta.risks) return '[risk: unknown]';
  const door = meta.doorType ?? '?-way';
  if (!meta.risks) return `[${door} | risk: unknown]`;
  const { value, usability, feasibility, viability } = meta.risks;
  return `[${door} | value:${abbreviate(value)} usability:${abbreviate(usability)} feasibility:${abbreviate(feasibility)} viability:${abbreviate(viability)}]`;
}

function printBoard(projectRoot: string, today: string): void {
  const model = buildStatusModel(projectRoot, today);
  console.log(chalk.bold('oprim status') + '\n');
  if (model.layout === 'v3') {
    console.log(chalk.yellow("This workspace is on the v3 layout — run 'oprim init' to upgrade it.\n"));
  }

  const wipLimit = model.wip_limits.now;
  const nowCount = model.now.length;
  console.log(chalk.dim(`WIP (now): ${wipLimit !== undefined ? `${nowCount}/${wipLimit}` : `${nowCount}`}`));

  // Bet rows are plain text when piped (no colour, no link), so they need no ANSI stripping.
  const rowLine = (lane: Lane, r: StatusRow): string => {
    const entry = betEntry(projectRoot, r.id, r.title);
    const meta = META_LANES.has(lane) ? `  ${renderInlineMeta(loadBetMeta(projectRoot, r.id))}` : '';
    const blocked = r.blocked ? `  [blocked by: ${model.openBlockersOf[r.id]!.join(', ')}]` : '';
    return `  ${entry}${meta}${blocked}`;
  };

  for (const lane of LANES) {
    console.log(chalk.bold.cyan(`\n── ${lane.toUpperCase()} ──`));
    if (model[lane].length === 0) {
      console.log('  (empty)');
      continue;
    }
    for (const r of model[lane]) console.log(rowLine(lane, r));
  }

  // BET-086 — ideas not yet decided: open bets, never in a lane.
  if (model.exploring.length > 0) {
    console.log(chalk.bold.cyan('\n── EXPLORING ──'));
    for (const b of model.exploring) console.log(`  ${betEntry(projectRoot, b.id, b.title)}`);
  }

  const { overdue_reviews, missing_outcomes } = model.hygiene;
  if (overdue_reviews.length > 0 || missing_outcomes.length > 0) {
    console.log(chalk.bold.yellow('\n── HYGIENE ──'));
    for (const o of overdue_reviews) console.log(`  ${o.id}  review overdue (${o.review_date})`);
    for (const id of missing_outcomes) console.log(`  ${id}  no outcomes`);
  }
}

function printArtifact(projectRoot: string, idInput: string, json: boolean): void {
  // BET-086 — notes were folded into bets.
  if (/^NOTE/i.test(idInput.trim())) {
    console.error(`${idInput}: notes are now exploring bets — run 'oprim init' to convert oprim/notes/.`);
    process.exitCode = 1;
    return;
  }
  const result = resolveArtifact(projectRoot, idInput);
  if (!result) {
    console.error(`${idInput} was not found — checked bets and decisions.`);
    process.exitCode = 1;
    return;
  }
  if (json) {
    console.log(JSON.stringify({ type: result.type, id: result.id, path: result.path, ...result.fields, content: result.content }));
    return;
  }
  console.log(chalk.bold(result.id) + chalk.dim(`  (${result.type})  ${result.path}`));
  for (const [key, value] of Object.entries(result.fields)) {
    if (value === null || value === undefined || value === '') continue;
    console.log(chalk.dim(`${key}:`) + ` ${Array.isArray(value) ? value.join(', ') : value}`);
  }
  console.log('');
  console.log(result.content);
}

// BET-079 — every product's board, rendered from files only (no agent involvement).
function printPortfolio(projectRoot: string, opts: StatusOptions, today: string): void {
  if (readWorkspaceMode(projectRoot) !== 'portfolio') {
    console.error('--portfolio requires mode: portfolio in oprim/config.yaml');
    process.exitCode = 1;
    return;
  }
  const view = buildPortfolioView(projectRoot, today);
  if (opts.write) {
    fs.writeFileSync(path.join(projectRoot, 'oprim', 'portfolio-view.md'), renderPortfolioMarkdown(view));
    if (!opts.json) console.log('Written: oprim/portfolio-view.md');
  }
  if (opts.json) {
    console.log(JSON.stringify(view, null, 2));
    return;
  }
  if (!opts.write) for (const line of renderPortfolioTerminal(view)) console.log(line);
}

export function statusCommand(): Command {
  return new Command('status')
    .description('Show the board (lanes, WIP, exploring bets, overdue reviews, now/next bets with no outcomes), or one bet or PDR by ID')
    .argument('[id]', 'a bet or PDR ID, e.g. BET-030 or PDR-002')
    .option('--json', 'print machine-readable JSON instead of the human-readable report')
    .option('--portfolio', "portfolio mode: every product's Now/Next, cross-product dependencies, objective coverage and hygiene")
    .option('--write', 'with --portfolio: write oprim/portfolio-view.md')
    .action((id: string | undefined, opts: StatusOptions) => {
      const projectRoot = process.cwd();
      const today = localToday();

      if (!fs.existsSync(path.join(projectRoot, 'oprim'))) {
        console.error("No oprim/ workspace found — run 'oprim init' first");
        process.exitCode = 1;
        return;
      }
      if (opts.write && !opts.portfolio) {
        console.error('--write is only supported with --portfolio');
        process.exitCode = 1;
        return;
      }
      if (opts.portfolio) {
        if (id) {
          console.error('--portfolio does not take an ID');
          process.exitCode = 1;
          return;
        }
        printPortfolio(projectRoot, opts, today);
        return;
      }
      if (id) {
        printArtifact(projectRoot, id, Boolean(opts.json));
        return;
      }
      if (opts.json) {
        console.log(JSON.stringify(statusJson(projectRoot, today)));
        return;
      }
      printBoard(projectRoot, today);
    });
}
