// BET-088 — the board as data, shared by `oprim status --json` and the MCP `status` tool
// (INV-MCP-03: one function, so the two can never disagree).
// BET-090 — plus the hygiene `ovw` never had: overdue review dates and now/next bets with no outcomes.
import { LANES, type Bet, type Lane, computeBoard, exploringBets, loadBets, openBlockers, type WipLimits } from './bets';
import { extractReviewDate } from './bet-meta';

export interface StatusRow {
  id: string;
  title: string;
  rank: number | null;
  blocked_by: unknown[];
  blocked: boolean;
}

export interface StatusHygiene {
  /** Open bets whose `Review date` is before today, in ID order. */
  overdue_reviews: Array<{ id: string; review_date: string }>;
  /** Bets in the now or next lane with no `outcomes:` block, in ID order. */
  missing_outcomes: string[];
}

export type StatusModel = {
  wip_limits: WipLimits;
  exploring: Array<{ id: string; title: string }>;
  hygiene: StatusHygiene;
} & Record<Lane, StatusRow[]>;

/** Today as YYYY-MM-DD in local time — the default `today` for status and the portfolio view. */
export function localToday(): string {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const byId = (a: Bet, b: Bet): number => a.id.localeCompare(b.id, undefined, { numeric: true });

export function buildStatusModel(
  root: string,
  today: string = localToday()
): StatusModel & { layout: 'v3' | 'v4'; openBlockersOf: Record<string, string[]> } {
  const { bets, layout, wipLimits } = loadBets(root);
  const board = computeBoard(bets);
  const openBlockersOf: Record<string, string[]> = {};
  const row = (b: Bet): StatusRow => {
    const blockers = openBlockers(b, bets);
    openBlockersOf[b.id] = blockers;
    return { id: b.id, title: b.title, rank: b.rank ?? null, blocked_by: b.blocked_by, blocked: blockers.length > 0 };
  };
  const lanes = Object.fromEntries(LANES.map((lane) => [lane, board[lane].map(row)])) as Record<Lane, StatusRow[]>;

  const open = bets.filter((b) => !b.closed && b.file).sort(byId);
  const hygiene: StatusHygiene = { overdue_reviews: [], missing_outcomes: [] };
  for (const b of open) {
    const reviewDate = extractReviewDate(b.body);
    if (reviewDate && reviewDate < today) hygiene.overdue_reviews.push({ id: b.id, review_date: reviewDate });
    const inFlight = b.status === 'decided' && (b.lane === 'now' || b.lane === 'next');
    if (inFlight && b.outcomes.length === 0) hygiene.missing_outcomes.push(b.id);
  }

  return {
    wip_limits: wipLimits,
    ...lanes,
    exploring: exploringBets(bets).map((b) => ({ id: b.id, title: b.title })),
    hygiene,
    layout,
    openBlockersOf,
  };
}

/** The JSON shape `oprim status --json` prints and the MCP `status` tool returns. */
export function statusJson(root: string, today: string = localToday()): StatusModel {
  const { layout: _layout, openBlockersOf: _blockers, ...model } = buildStatusModel(root, today);
  return model;
}
