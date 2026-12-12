import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { hyperlinkBetEntry } from '../lib/hyperlink';
import { loadBetMeta, type BetMeta, type RiskLevel } from '../lib/bet-meta';
import { readWorkspaceMode } from '../lib/workspace-mode';
import { loadBets, computeBoard, deriveUnlocks, exploringBets, type Bet } from '../lib/bets';
import { buildPortfolioView } from '../lib/portfolio/view';
import { renderPortfolioTerminal, renderPortfolioMarkdown } from '../lib/portfolio/render';

interface SequenceBet {
  id: string;
  title: string;
  blocked_by?: string[];
  unlocks?: string[];
}

interface SequenceBoard {
  now?: SequenceBet[];
  next?: SequenceBet[];
  later?: SequenceBet[];
  backlog?: SequenceBet[];
}

/**
 * BET-085 — the board computed from bet.md frontmatter, in the shape the renderers use.
 * `unlocks` is derived from other bets' `blocked_by`. Null (after printing why) when there is no
 * workspace.
 */
function readBoard(
  projectRoot: string
): { board: SequenceBoard; closed: Set<string>; exploring: SequenceBet[] } | null {
  if (!fs.existsSync(path.join(projectRoot, 'oprim'))) {
    console.error("No oprim/ workspace found — run 'oprim init' first");
    return null;
  }
  const { bets, layout } = loadBets(projectRoot);
  if (layout === 'v3') console.error(chalk.yellow("This workspace is on the v3 layout — run 'oprim migrate'."));
  const unlocks = deriveUnlocks(bets);
  const toRow = (b: Bet): SequenceBet => ({
    id: b.id,
    title: b.title,
    blocked_by: b.blocked_by.filter((r): r is string => typeof r === 'string'),
    unlocks: unlocks.get(b.id) ?? [],
  });
  const computed = computeBoard(bets);
  return {
    board: {
      now: computed.now.map(toRow),
      next: computed.next.map(toRow),
      later: computed.later.map(toRow),
      backlog: computed.backlog.map(toRow),
    },
    closed: new Set(bets.filter((b) => b.closed).map((b) => b.id)),
    exploring: exploringBets(bets).map((b) => ({ id: b.id, title: b.title })),
  };
}

function abbreviate(level: RiskLevel): string {
  if (level === 'Low') return 'L';
  if (level === 'Medium') return 'M';
  if (level === 'High') return 'H';
  return '?';
}

function renderInlineMeta(meta: BetMeta): string {
  if (!meta.doorType && !meta.risks) return '[risk: unknown]';
  const door = meta.doorType ?? '?-way';
  if (!meta.risks) return `[${door} | risk: unknown]`;
  const { value, usability, feasibility, viability } = meta.risks;
  return `[${door} | value:${abbreviate(value)} usability:${abbreviate(usability)} feasibility:${abbreviate(feasibility)} viability:${abbreviate(viability)}]`;
}

function renderBlockers(bet: SequenceBet): string {
  if (!bet.blocked_by || bet.blocked_by.length === 0) return '';
  return ` [blocked by: ${bet.blocked_by.join(', ')}]`;
}

function renderLane(
  label: string,
  bets: SequenceBet[],
  projectRoot: string,
  showMeta: boolean
): void {
  console.log(chalk.bold.cyan(`\n── ${label.toUpperCase()} ──`));
  if (bets.length === 0) {
    console.log('  (empty)');
    return;
  }
  for (const bet of bets) {
    const entry = hyperlinkBetEntry(projectRoot, bet.id, `${bet.id}  ${bet.title}`);
    if (showMeta) {
      const meta = loadBetMeta(projectRoot, bet.id);
      const inline = renderInlineMeta(meta);
      const blockers = renderBlockers(bet);
      console.log(`  ${entry}  ${inline}${blockers}`);
    } else {
      const blockers = renderBlockers(bet);
      console.log(`  ${entry}${blockers}`);
    }
  }
}

function isElevated(level: RiskLevel): boolean {
  return level === 'Medium' || level === 'High';
}

function buildAdvisory(board: SequenceBoard, projectRoot: string, closed: Set<string>): string[] {
  const nudges: string[] = [];
  const now = board.now ?? [];
  const next = board.next ?? [];

  // Board-shape rules
  if (now.length === 0) {
    nudges.push('Now lane is empty — consider promoting a bet from next');
  }
  if (now.length > 3) {
    nudges.push(`Focus risk: now lane has ${now.length} active bets — consider narrowing`);
  }
  for (const bet of now) {
    const blockers = bet.blocked_by ?? [];
    const inFlightIds = new Set([...now.map((b) => b.id), ...next.map((b) => b.id)]);
    for (const blocker of blockers) {
      // A closed blocker is satisfied (BET-085).
      if (!inFlightIds.has(blocker) && !closed.has(blocker)) {
        nudges.push(`${bet.id} may be stuck — its blocker ${blocker} is not in a flight lane`);
      }
    }
  }

  // Door-type sequencing rules
  const inFlightIds = new Set([...now.map((b) => b.id), ...next.map((b) => b.id)]);
  const metaCache = new Map<string, BetMeta>();
  const getMeta = (betId: string): BetMeta => {
    if (!metaCache.has(betId)) metaCache.set(betId, loadBetMeta(projectRoot, betId));
    return metaCache.get(betId)!;
  };

  const nowMetas = now.map((b) => ({ bet: b, meta: getMeta(b.id) }));
  const nextMetas = next.map((b) => ({ bet: b, meta: getMeta(b.id) }));
  const inFlightMetas = [...nowMetas, ...nextMetas];

  // 2-way bets in flight that unlock 1-way bets (used to check unrisker presence)
  const twowayUnlocks = new Set<string>();
  for (const { bet, meta } of inFlightMetas) {
    if (meta.doorType === '2-way') {
      for (const unlockedId of bet.unlocks ?? []) twowayUnlocks.add(unlockedId);
    }
  }

  const allNow1Way = nowMetas.length > 0 && nowMetas.every(({ meta }) => meta.doorType === '1-way');
  if (allNow1Way) {
    nudges.push('Your now lane has no 2-way door bets — you are in full-commitment mode with no reversible fallback');
  }

  for (const { bet, meta } of nowMetas) {
    if (meta.doorType === '1-way' && !twowayUnlocks.has(bet.id)) {
      nudges.push(
        `${bet.id} is a 1-way door with no 2-way door unrisker in flight — consider sequencing a reversible spike first`
      );
    }
  }

  // 2-way door blocked by a 1-way door (inverted order)
  for (const { bet, meta } of inFlightMetas) {
    if (meta.doorType === '2-way') {
      for (const blockerId of bet.blocked_by ?? []) {
        const blockerMeta = getMeta(blockerId);
        if (blockerMeta.doorType === '1-way') {
          nudges.push(
            `${bet.id} (2-way) is blocked by ${blockerId} (1-way) — order may be inverted; 2-way doors should precede 1-way doors`
          );
        }
      }
    }
  }

  // Risk advisory rules for now lane
  for (const { bet, meta } of nowMetas) {
    if (!meta.risks) continue;
    const { value, usability, feasibility, viability } = meta.risks;
    if (isElevated(value) && meta.doorType === '1-way') {
      nudges.push(
        `${bet.id}: high commitment with unvalidated value — consider a 2-way door discovery bet first`
      );
    }
    if (isElevated(feasibility)) {
      nudges.push(
        `${bet.id}: feasibility risk is elevated — ensure a spike or prototype is in plan before full build`
      );
    }
    if (isElevated(usability)) {
      nudges.push(`${bet.id}: usability risk is elevated — plan for user testing before shipping`);
    }
    if (isElevated(viability)) {
      nudges.push(
        `${bet.id}: business viability risk is elevated — align with stakeholders before committing`
      );
    }
  }

  return nudges;
}

function localToday(): string {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

interface OvwOptions {
  portfolio?: boolean;
  json?: boolean;
  write?: boolean;
}

// BET-079 — every product's board, rendered from files only (no agent involvement).
function runPortfolioView(projectRoot: string, opts: OvwOptions): void {
  if (readWorkspaceMode(projectRoot) !== 'portfolio') {
    console.error('--portfolio requires mode: portfolio in oprim/config.yaml');
    process.exit(1);
    return;
  }
  const view = buildPortfolioView(projectRoot, localToday());

  if (opts.write) {
    const out = path.join(projectRoot, 'oprim', 'portfolio-view.md');
    fs.writeFileSync(out, renderPortfolioMarkdown(view));
    if (!opts.json) console.log('Written: oprim/portfolio-view.md');
  }
  if (opts.json) {
    console.log(JSON.stringify(view, null, 2));
    return;
  }
  if (!opts.write) for (const line of renderPortfolioTerminal(view)) console.log(line);
}

export function ovwCommand(): Command {
  return new Command('ovw')
    .description('Show the sequencing board with door type, risk profile, and advisory guidance')
    .option('--portfolio', 'Portfolio mode: show every product\'s Now/Next, cross-product dependencies, objective coverage and hygiene')
    .option('--json', 'With --portfolio: print the view model as JSON')
    .option('--write', 'With --portfolio: write oprim/portfolio-view.md')
    .action((opts: OvwOptions) => {
      const projectRoot = process.cwd();
      if (opts.portfolio) {
        runPortfolioView(projectRoot, opts);
        return;
      }
      if (opts.json || opts.write) {
        console.error('--json and --write are only supported with --portfolio');
        process.exit(1);
        return;
      }
      const loaded = readBoard(projectRoot);
      if (!loaded) {
        process.exit(1);
        return;
      }
      const { board, closed, exploring } = loaded;

      const lanes: Array<{ key: keyof SequenceBoard; label: string; showMeta: boolean }> = [
        { key: 'now', label: 'now', showMeta: true },
        { key: 'next', label: 'next', showMeta: true },
        { key: 'later', label: 'later', showMeta: false },
        { key: 'backlog', label: 'backlog', showMeta: false },
      ];

      for (const { key, label, showMeta } of lanes) {
        renderLane(label, board[key] ?? [], projectRoot, showMeta);
      }

      // BET-086 — ideas not yet decided: open bets, never in a lane.
      if (exploring.length > 0) {
        console.log(chalk.bold.cyan('\n── EXPLORING ──'));
        for (const bet of exploring) {
          console.log(`  ${hyperlinkBetEntry(projectRoot, bet.id, `${bet.id}  ${bet.title}`)}`);
        }
      }

      const nudges = buildAdvisory(board, projectRoot, closed);
      if (nudges.length > 0) {
        console.log(chalk.bold.yellow('\n── ADVISORY ──'));
        for (const nudge of nudges) {
          console.log(`  • ${nudge}`);
        }
      }
    });
}
