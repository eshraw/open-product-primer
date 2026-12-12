// BET-085 — read-only reader for the v3 layout (`oprim/sequence.yaml` + `bets/pending/` +
// `bets/archived/` + `bet-decision.md`). It synthesizes the same `Bet[]` the v4 reader produces,
// applying exactly the mapping `oprim migrate` writes, so the two cannot disagree:
//
//   status   archived → done; `- Decision: Kill` → killed (pending or archived); else decided
//   lane     the bet's sequence.yaml bucket; a pending, non-killed bet missing from it → backlog
//   rank     (position in bucket + 1) × 10; unboarded backlog bets follow, in ID order
//   blocked_by  own blocked_by ∪ { A | this ID ∈ A.unlocks }
//
// Nothing here writes. Used by `loadBets()` (remote v3 products in a v4 portfolio) and by the
// migration's planner.
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import {
  LANES,
  BET_FILE,
  LEGACY_BET_FILE,
  betIdOf,
  parseBetFile,
  extractTitle,
  validateOutcomes,
  type Bet,
  type OutcomeMetric,
  type BetProblem,
  type BetStatus,
  type Lane,
  type WipLimits,
} from './bets';

export interface V3Bet {
  bet: Bet;
  /** `pending` or `archived`. */
  folder: 'pending' | 'archived';
  /** Absolute path of the bet file as it is on disk ('' when the directory has none). */
  srcFile: string;
  /** The full file content as read ('' when absent). */
  raw: string;
  /** `blocked_by` exactly as sequence.yaml lists it for this bet. */
  v3BlockedBy: unknown[];
  requiresPdrs: string[];
  /** A pending, non-killed bet that sequence.yaml does not list. */
  unboarded: boolean;
  /** Frontmatter keys found on the bet file (OKF fields in v3). */
  frontmatterKeys: string[];
}

export interface V3Entry {
  id: string;
  lane: Lane;
  position: number;
  title: string;
  blocked_by: unknown[];
  unlocks: unknown[];
  requires_pdrs: unknown[];
}

export interface V3Workspace {
  bets: V3Bet[];
  entries: V3Entry[];
  /** sequence.yaml entries whose ID has no bet directory. */
  orphans: V3Entry[];
  problems: BetProblem[];
  /** `wip_limits` from sequence.yaml (empty when absent). */
  wipLimits: WipLimits;
  sequenceExists: boolean;
  sequenceError?: string;
}

const KILL = /^\s*[-*]\s*Decision:\s*Kill\b/im;

export function isKillDecision(content: string): boolean {
  return KILL.test(content);
}

function readSequence(root: string): Pick<V3Workspace, 'entries' | 'wipLimits' | 'sequenceExists' | 'sequenceError'> {
  const p = path.join(root, 'oprim', 'sequence.yaml');
  if (!fs.existsSync(p)) return { entries: [], wipLimits: {}, sequenceExists: false };
  let doc: Record<string, unknown>;
  try {
    doc = (yaml.load(fs.readFileSync(p, 'utf-8')) as Record<string, unknown>) ?? {};
  } catch (e) {
    return {
      entries: [],
      wipLimits: {},
      sequenceExists: true,
      sequenceError: (e as Error).message.split('\n')[0],
    };
  }
  const entries: V3Entry[] = [];
  const seen = new Set<string>();
  for (const lane of LANES) {
    const list = doc[lane];
    if (!Array.isArray(list)) continue;
    let position = 0;
    for (const e of list as Array<Record<string, unknown>>) {
      if (!e || typeof e.id !== 'string' || seen.has(e.id)) continue;
      seen.add(e.id);
      entries.push({
        id: e.id,
        lane,
        position: position++,
        title: typeof e.title === 'string' ? e.title : '',
        blocked_by: Array.isArray(e.blocked_by) ? e.blocked_by : [],
        unlocks: Array.isArray(e.unlocks) ? e.unlocks : [],
        requires_pdrs: Array.isArray(e.requires_pdrs) ? e.requires_pdrs : [],
      });
    }
  }
  const w = (doc.wip_limits ?? {}) as Record<string, unknown>;
  return {
    entries,
    sequenceExists: true,
    wipLimits: {
      ...(typeof w.now === 'number' ? { now: w.now } : {}),
      ...(typeof w.portfolio_now === 'number' ? { portfolio_now: w.portfolio_now } : {}),
    },
  };
}

const refKey = (r: unknown): string => (typeof r === 'string' ? r.trim() : JSON.stringify(r));

/**
 * BET-086 — a not-yet-migrated bet's `criteria.yaml` `metrics:` list, read as its `outcomes`
 * (empty when absent or invalid). Read-only compatibility for remote v3 sources.
 */
export function readLegacyCriteria(dir: string): OutcomeMetric[] {
  const p = path.join(dir, 'criteria.yaml');
  if (!fs.existsSync(p)) return [];
  try {
    const metrics = (yaml.load(fs.readFileSync(p, 'utf-8')) as { metrics?: unknown } | null)?.metrics;
    return Array.isArray(metrics) && metrics.length > 0 && validateOutcomes(metrics).length === 0
      ? (metrics as OutcomeMetric[])
      : [];
  } catch {
    return [];
  }
}

/** Reads a v3 workspace and synthesizes v4 `Bet`s from it. Never throws, never writes. */
export function readV3Workspace(root: string): V3Workspace {
  const seq = readSequence(root);
  const problems: BetProblem[] = [];
  if (seq.sequenceError) {
    problems.push({
      id: '',
      file: 'oprim/sequence.yaml',
      message: `could not parse oprim/sequence.yaml: ${seq.sequenceError}`,
      required: true,
    });
  }

  const entryById = new Map(seq.entries.map((e) => [e.id, e]));
  // Inverse of `unlocks`, in sequence order: BET-X ∈ A.unlocks ⇒ A blocks X.
  const unlockedBy = new Map<string, string[]>();
  for (const e of seq.entries) {
    for (const u of e.unlocks) {
      if (typeof u !== 'string') continue;
      unlockedBy.set(u.trim(), [...(unlockedBy.get(u.trim()) ?? []), e.id]);
    }
  }

  const bets: V3Bet[] = [];
  const unboarded: V3Bet[] = [];
  for (const folder of ['pending', 'archived'] as const) {
    const parent = path.join(root, 'oprim', 'bets', folder);
    if (!fs.existsSync(parent)) continue;
    const dirs = fs
      .readdirSync(parent, { withFileTypes: true })
      .filter((e) => e.isDirectory() && betIdOf(e.name) !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const d of dirs) {
      const id = betIdOf(d.name) as string;
      const dir = path.join(parent, d.name);
      const srcFile = [LEGACY_BET_FILE, BET_FILE].map((n) => path.join(dir, n)).find((p) => fs.existsSync(p)) ?? '';
      const raw = srcFile ? fs.readFileSync(srcFile, 'utf-8') : '';
      const parsed = parseBetFile(raw);
      const body = parsed.frontmatter ? parsed.body : raw;
      const killed = isKillDecision(body);
      const status: BetStatus = killed ? 'killed' : folder === 'archived' ? 'done' : 'decided';
      const entry = entryById.get(id);

      const blocked: unknown[] = [];
      const keys = new Set<string>();
      for (const r of [...(entry?.blocked_by ?? []), ...(unlockedBy.get(id) ?? [])]) {
        if (keys.has(refKey(r))) continue;
        keys.add(refKey(r));
        blocked.push(r);
      }

      const bet: Bet = {
        id,
        dirName: d.name,
        dir,
        file: srcFile,
        title: extractTitle(body) || entry?.title || '',
        status,
        blocked_by: blocked,
        closed: status !== 'decided',
        outcomes: readLegacyCriteria(dir),
        body,
      };
      if (status === 'decided' && entry) {
        bet.lane = entry.lane;
        bet.rank = (entry.position + 1) * 10;
      }

      const v3: V3Bet = {
        bet,
        folder,
        srcFile,
        raw,
        v3BlockedBy: entry?.blocked_by ?? [],
        requiresPdrs: (entry?.requires_pdrs ?? []).filter((p): p is string => typeof p === 'string'),
        unboarded: status === 'decided' && !entry,
        frontmatterKeys: parsed.frontmatter ? Object.keys(parsed.frontmatter) : [],
      };
      if (!srcFile) {
        problems.push({ id, file: path.relative(root, dir), message: `${id} has no bet-decision.md`, required: true });
      }
      if (v3.unboarded) unboarded.push(v3);
      bets.push(v3);
    }
  }

  // Unboarded open bets join the backlog after the listed ones, in ID order.
  const backlogCount = seq.entries.filter((e) => e.lane === 'backlog').length;
  unboarded
    .sort((a, b) => a.bet.id.localeCompare(b.bet.id))
    .forEach((v, i) => {
      v.bet.lane = 'backlog';
      v.bet.rank = (backlogCount + i + 1) * 10;
    });

  const ids = new Set(bets.map((b) => b.bet.id));
  const orphans = seq.entries.filter((e) => !ids.has(e.id));

  return {
    bets,
    entries: seq.entries,
    orphans,
    problems,
    wipLimits: seq.wipLimits,
    sequenceExists: seq.sequenceExists,
    ...(seq.sequenceError ? { sequenceError: seq.sequenceError } : {}),
  };
}
