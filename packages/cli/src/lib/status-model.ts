// BET-088 — the board as data, shared by `oprim status --json` and the MCP `status` tool
// (INV-MCP-03: one function, so the two can never disagree).
import { LANES, type Bet, type Lane, computeBoard, exploringBets, loadBets, openBlockers, type WipLimits } from './bets';

export interface StatusRow {
  id: string;
  title: string;
  rank: number | null;
  blocked_by: unknown[];
  blocked: boolean;
}

export type StatusModel = { wip_limits: WipLimits; exploring: Array<{ id: string; title: string }> } & Record<Lane, StatusRow[]>;

export function buildStatusModel(root: string): StatusModel & { layout: 'v3' | 'v4'; openBlockersOf: Record<string, string[]> } {
  const { bets, layout, wipLimits } = loadBets(root);
  const board = computeBoard(bets);
  const openBlockersOf: Record<string, string[]> = {};
  const row = (b: Bet): StatusRow => {
    const blockers = openBlockers(b, bets);
    openBlockersOf[b.id] = blockers;
    return { id: b.id, title: b.title, rank: b.rank ?? null, blocked_by: b.blocked_by, blocked: blockers.length > 0 };
  };
  const lanes = Object.fromEntries(LANES.map((lane) => [lane, board[lane].map(row)])) as Record<Lane, StatusRow[]>;
  return {
    wip_limits: wipLimits,
    ...lanes,
    exploring: exploringBets(bets).map((b) => ({ id: b.id, title: b.title })),
    layout,
    openBlockersOf,
  };
}

/** The JSON shape `oprim status --json` prints and the MCP `status` tool returns. */
export function statusJson(root: string): StatusModel {
  const { layout: _layout, openBlockersOf: _blockers, ...model } = buildStatusModel(root);
  return model;
}
