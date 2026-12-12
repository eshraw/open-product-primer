// BET-085 — writes v4 bet fixtures (state in bet.md frontmatter) for tests.
import * as fs from 'fs';
import * as path from 'path';

export interface BetFixture {
  id: string;
  slug?: string;
  title?: string;
  status?: 'decided' | 'done' | 'killed';
  lane?: 'now' | 'next' | 'later' | 'backlog';
  rank?: number;
  blocked_by?: string[];
  /** Body after the `# Decision:` heading. */
  body?: string;
  /** Raw frontmatter lines, replacing the generated ones. */
  frontmatter?: string;
}

/** Writes `oprim/bets/[_closed/]<id>[-slug]/bet.md` and returns the bet directory. */
export function writeBet(root: string, bet: BetFixture): string {
  const status = bet.status ?? 'decided';
  const closed = status !== 'decided';
  const dirName = bet.slug ? `${bet.id}-${bet.slug}` : bet.id;
  const dir = path.join(root, 'oprim', 'bets', ...(closed ? ['_closed'] : []), dirName);
  fs.mkdirSync(dir, { recursive: true });
  const fm =
    bet.frontmatter ??
    [
      `status: ${status}`,
      ...(closed ? [] : [`lane: ${bet.lane ?? 'backlog'}`, `rank: ${bet.rank ?? 10}`]),
      `blocked_by: [${(bet.blocked_by ?? []).join(', ')}]`,
    ].join('\n');
  fs.writeFileSync(
    path.join(dir, 'bet.md'),
    `---\n${fm}\n---\n# Decision: ${bet.id} ${bet.title ?? `Title of ${bet.id}`}\n${bet.body ?? ''}`
  );
  return dir;
}

/** Writes a board: each lane's bets get ranks 10, 20, … in the given order. */
export function writeBoard(
  root: string,
  lanes: Partial<Record<'now' | 'next' | 'later' | 'backlog', Array<string | Omit<BetFixture, 'lane' | 'rank'>>>>
): void {
  for (const [lane, bets] of Object.entries(lanes)) {
    (bets ?? []).forEach((b, i) => {
      const fixture = typeof b === 'string' ? { id: b } : b;
      writeBet(root, { ...fixture, lane: lane as BetFixture['lane'], rank: (i + 1) * 10 });
    });
  }
}
