// BET-085 / PDR-003 — a bet's state lives in one place: the YAML frontmatter of its own `bet.md`.
//
// This is the only module that reads bet directories. Every consumer (status, ovw, doctor,
// validate, the portfolio view, and later the MCP server) goes through it so they share one set of
// semantics. The board is computed here on every read; nothing stores it.
//
// v4 layout:
//   oprim/bets/BET-NNN-<slug>/bet.md          open bets
//   oprim/bets/_closed/BET-NNN-<slug>/bet.md  closed bets (status: done | killed)
//
// BET-086 — an open bet is `decided` (on the board: lane + rank) or `exploring` (an idea, off the
// board: no lane/rank, no WIP, but a real BET ID). The frontmatter may also carry the bet's
// measurement contract as `outcomes:`; any other key is an error.
//
// A workspace still on the v3 layout (`sequence.yaml`, `bets/pending/`, `bets/archived/`) is read
// through `readV3Workspace()` (read-only) and reported as `layout: 'v3'`. Locally that is a
// required validate failure pointing at `oprim init`; for remote sources it keeps a v4
// portfolio able to render products that have not migrated yet.
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { readV3Workspace } from './bets-v3';

export const LANES = ['now', 'next', 'later', 'backlog'] as const;
export type Lane = (typeof LANES)[number];
export const STATUSES = ['exploring', 'decided', 'done', 'killed'] as const;
export type BetStatus = (typeof STATUSES)[number];
/** The only keys a bet's frontmatter may hold. */
export const FRONTMATTER_KEYS = ['status', 'lane', 'rank', 'blocked_by', 'outcomes'] as const;
// BET-090 — `manual`: a metric nobody can query (e.g. a CLI command count); it is checked by hand in a KPI review.
export const OUTCOME_SOURCE_TYPES = ['amplitude', 'bigquery', 'databricks', 'manual'] as const;
export const KILL_CRITERIA_HEADING = 'Kill criteria / rollback trigger';

export const CLOSED_DIR = '_closed';
export const BET_FILE = 'bet.md';
export const LEGACY_BET_FILE = 'bet-decision.md';

export type Layout = 'v3' | 'v4';

export interface Bet {
  id: string;
  dirName: string;
  /** Absolute path to the bet directory. */
  dir: string;
  /** Absolute path to the bet file (`bet.md`; `bet-decision.md` in a v3 workspace), or '' when absent. */
  file: string;
  title: string;
  /** Null when the frontmatter is missing or `status` is not a known value. */
  status: BetStatus | null;
  lane?: Lane;
  rank?: number;
  /** Raw entries: `BET-NNN`, `<source>:BET-NNN`, or anything YAML produced (e.g. a map). */
  blocked_by: unknown[];
  /** True for a closed bet (`done` / `killed`). In v4 that is also where its folder sits. */
  closed: boolean;
  /**
   * BET-086 — the `outcomes:` frontmatter block (the bet's measurement contract, one entry per
   * metric in the shape `criteria.yaml` used). Empty when absent; only set when it validates.
   */
  outcomes: OutcomeMetric[];
  /** The file content after the frontmatter block. */
  body: string;
}

/** One `outcomes:` entry — the metric shape `criteria.yaml` used (see lib/measure.ts). */
export interface OutcomeMetric {
  id: string;
  name: string;
  baseline: number;
  target: number;
  timeframe: string;
  launch_date?: string | null;
  source: { type: (typeof OUTCOME_SOURCE_TYPES)[number]; definition?: Record<string, unknown> };
  segment?: string | null;
  [key: string]: unknown;
}

export interface BetProblem {
  id: string;
  /** Project-relative path of the file (or directory) the problem is in. */
  file: string;
  message: string;
  required: boolean;
}

export interface LoadedBets {
  bets: Bet[];
  problems: BetProblem[];
  layout: Layout;
  wipLimits: WipLimits;
}

export interface WipLimits {
  now?: number;
  portfolio_now?: number;
}

export type Board = Record<Lane, Bet[]>;

// ─── Paths ──────────────────────────────────────────────────────────────────

export const betsDirOf = (root: string): string => path.join(root, 'oprim', 'bets');
export const closedDirOf = (root: string): string => path.join(betsDirOf(root), CLOSED_DIR);

export function betIdOf(dirName: string): string | null {
  return dirName.match(/^BET-\d+/)?.[0] ?? null;
}

export function normalizeBetId(input: string): string {
  const digits = input.replace(/[^0-9]/g, '');
  return `BET-${digits.padStart(3, '0')}`;
}

/** v3 if `oprim/sequence.yaml`, `oprim/bets/pending/` or `oprim/bets/archived/` exists. */
export function detectLayout(root: string): Layout {
  const oprim = path.join(root, 'oprim');
  const v3 = ['sequence.yaml', path.join('bets', 'pending'), path.join('bets', 'archived')].some((p) =>
    fs.existsSync(path.join(oprim, p))
  );
  return v3 ? 'v3' : 'v4';
}

function betDirs(dir: string): fs.Dirent[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && betIdOf(e.name) !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ─── Frontmatter ────────────────────────────────────────────────────────────

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n?---[ \t]*(?:\r?\n|$)/;

export interface ParsedBetFile {
  frontmatter: Record<string, unknown> | null;
  body: string;
  error?: string;
}

/** Splits a bet file into its frontmatter (null when missing or unparseable) and body. Never throws. */
export function parseBetFile(content: string): ParsedBetFile {
  const m = content.match(FRONTMATTER);
  if (!m) return { frontmatter: null, body: content, error: 'missing frontmatter (the file must start with ---)' };
  const body = content.slice(m[0].length);
  let data: unknown;
  try {
    data = yaml.load(m[1]);
  } catch (e) {
    return { frontmatter: null, body, error: `unparseable frontmatter: ${(e as Error).message.split('\n')[0]}` };
  }
  if (data === null || data === undefined) return { frontmatter: {}, body };
  if (typeof data !== 'object' || Array.isArray(data)) {
    return { frontmatter: null, body, error: 'frontmatter is not a YAML mapping' };
  }
  return { frontmatter: data as Record<string, unknown>, body };
}

/** `# Decision: BET-NNN <title>` → `<title>`. */
export function extractTitle(body: string): string {
  return body.match(/^#[ \t]*Decision:[ \t]*BET-\d+[ \t]+(.*)$/m)?.[1]?.trim() ?? '';
}

/**
 * Renders the state keys as a frontmatter block. `lane`/`rank` are written only for decided bets.
 * `blocked_by` is always a flow list so a bet's dependencies stay on one line; `outcomes` (when
 * non-empty) follows as a block list.
 */
export function renderFrontmatter(state: {
  status: BetStatus;
  lane?: Lane;
  rank?: number;
  blocked_by: unknown[];
  outcomes?: unknown[];
}): string {
  const lines = ['---', `status: ${state.status}`];
  if (state.status === 'decided') {
    if (state.lane !== undefined) lines.push(`lane: ${state.lane}`);
    if (state.rank !== undefined) lines.push(`rank: ${state.rank}`);
  }
  lines.push(`blocked_by: [${state.blocked_by.map(formatRef).join(', ')}]`);
  if (state.outcomes && state.outcomes.length > 0) {
    lines.push(yaml.dump({ outcomes: state.outcomes }, { lineWidth: -1, noRefs: true }).trimEnd());
  }
  lines.push('---', '');
  return lines.join('\n');
}

// ─── Body sections ──────────────────────────────────────────────────────────

/** The text under a `## <heading>` section (up to the next `## `), or null when absent. */
export function sectionBody(body: string, heading: string): string | null {
  const lines = body.split('\n');
  const want = heading.trim().toLowerCase();
  const start = lines.findIndex((l) => /^##\s/.test(l) && l.replace(/^##\s+/, '').trim().toLowerCase() === want);
  if (start === -1) return null;
  const end = lines.findIndex((l, i) => i > start && /^##?\s/.test(l));
  return lines.slice(start + 1, end === -1 ? undefined : end).join('\n');
}

/**
 * A template placeholder line: `<...>` on its own (optionally as a list item). Both the bet
 * template in `oprim/templates/bet.md` (`- <condition and action>`) and the one the oprim-why
 * skill writes from (`<kill criteria as bullet list>`) use this form, so a template change that
 * keeps the angle-bracket convention keeps this check in step.
 */
const PLACEHOLDER_LINE = /^(?:[-*]\s*)?<[^>]*>$/;

/**
 * BET-086 core-value guard — true when the `## Kill criteria / rollback trigger` section holds at
 * least one line that is not a placeholder or an HTML comment.
 */
export function hasKillCriterion(body: string): boolean {
  const section = sectionBody(body, KILL_CRITERIA_HEADING);
  if (section === null) return false;
  return section
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n')
    .map((l) => l.trim())
    .some((l) => l !== '' && l !== '-' && !PLACEHOLDER_LINE.test(l));
}

// ─── outcomes: ──────────────────────────────────────────────────────────────

const isMap = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Validates an `outcomes:` value. Returns one message per problem (empty when valid). Each entry
 * needs `id`, `name`, numeric `baseline` and `target`, `timeframe` and a `source.type` of
 * `amplitude`, `bigquery`, `databricks` or `manual`.
 */
export function validateOutcomes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return ['outcomes must be a list of metric entries'];
  const out: string[] = [];
  raw.forEach((entry, i) => {
    if (!isMap(entry)) {
      out.push(`outcomes[${i}] is not a metric entry (a mapping with id, name, baseline, target, …)`);
      return;
    }
    const label = typeof entry.id === 'string' && entry.id !== '' ? `metric ${entry.id}` : `outcomes[${i}]`;
    const missing: string[] = [];
    for (const key of ['id', 'name', 'timeframe']) {
      if (typeof entry[key] !== 'string' || (entry[key] as string).trim() === '') missing.push(key);
    }
    for (const key of ['baseline', 'target']) {
      if (typeof entry[key] !== 'number') missing.push(key);
    }
    for (const key of missing) out.push(`${label}: ${key} is missing or invalid`);
    const type = isMap(entry.source) ? entry.source.type : undefined;
    if (typeof type !== 'string' || !(OUTCOME_SOURCE_TYPES as readonly string[]).includes(type)) {
      out.push(`${label}: source.type must be one of ${OUTCOME_SOURCE_TYPES.join(' | ')} (got ${JSON.stringify(type ?? null)})`);
    }
  });
  return out;
}

function formatRef(ref: unknown): string {
  if (ref !== null && typeof ref === 'object' && !Array.isArray(ref)) {
    // A `checkout: BET-012` map: keep its meaning but write it in the unspaced form.
    return Object.entries(ref as Record<string, unknown>)
      .map(([k, v]) => `${k}:${String(v)}`)
      .join(', ');
  }
  return String(ref);
}

// ─── Reading one v4 bet ─────────────────────────────────────────────────────

function readV4Bet(root: string, parent: string, dirName: string, inClosed: boolean, problems: BetProblem[]): Bet {
  const dir = path.join(parent, dirName);
  const id = betIdOf(dirName) as string;
  const file = path.join(dir, BET_FILE);
  const rel = (p: string) => path.relative(root, p);
  const problem = (message: string, required = true) => problems.push({ id, file: rel(file), message, required });

  const bet: Bet = {
    id,
    dirName,
    dir,
    file: '',
    title: '',
    status: null,
    blocked_by: [],
    closed: inClosed,
    outcomes: [],
    body: '',
  };

  if (!fs.existsSync(file)) {
    const legacy = fs.existsSync(path.join(dir, LEGACY_BET_FILE));
    problems.push({
      id,
      file: rel(dir),
      message: legacy
        ? `${id} still has bet-decision.md — rename it to bet.md (run 'oprim init')`
        : `${id} has no bet.md`,
      required: true,
    });
    return bet;
  }

  bet.file = file;
  applyBetContent(bet, fs.readFileSync(file, 'utf-8'), inClosed, problem);
  return bet;
}

/**
 * BET-088 — validates a bet file's content without touching disk, with the same rules `loadBets()`
 * applies. Used by the MCP tools to check a planned edit before anything is written.
 */
export function checkBetContent(
  root: string,
  dir: string,
  content: string,
  inClosed: boolean
): { bet: Bet; problems: BetProblem[] } {
  const dirName = path.basename(dir);
  const id = betIdOf(dirName) ?? dirName;
  const file = path.join(dir, BET_FILE);
  const problems: BetProblem[] = [];
  const bet: Bet = { id, dirName, dir, file, title: '', status: null, blocked_by: [], closed: inClosed, outcomes: [], body: '' };
  applyBetContent(bet, content, inClosed, (message, required = true) =>
    problems.push({ id, file: path.relative(root, file), message, required })
  );
  return { bet, problems };
}

function applyBetContent(
  bet: Bet,
  content: string,
  inClosed: boolean,
  problem: (message: string, required?: boolean) => void
): void {
  const id = bet.id;
  const parsed = parseBetFile(content);
  bet.body = parsed.body;
  bet.title = extractTitle(parsed.body);
  if (!parsed.frontmatter) {
    problem(`${id}: ${parsed.error}`);
    return;
  }
  const fm = parsed.frontmatter;

  const unknown = Object.keys(fm).filter((k) => !(FRONTMATTER_KEYS as readonly string[]).includes(k));
  if (unknown.length > 0) {
    problem(`${id}: unknown frontmatter key${unknown.length > 1 ? 's' : ''} ${unknown.join(', ')} — allowed: ${FRONTMATTER_KEYS.join(', ')}`);
  }

  if (fm.outcomes !== undefined && fm.outcomes !== null) {
    const outcomeProblems = validateOutcomes(fm.outcomes);
    for (const m of outcomeProblems) problem(`${id}: ${m}`);
    if (outcomeProblems.length === 0) bet.outcomes = fm.outcomes as OutcomeMetric[];
  }

  if (typeof fm.status === 'string' && (STATUSES as readonly string[]).includes(fm.status)) {
    bet.status = fm.status as BetStatus;
  } else {
    problem(`${id}: status must be one of ${STATUSES.join(' | ')} (got ${JSON.stringify(fm.status ?? null)})`);
  }

  if (fm.blocked_by === undefined || fm.blocked_by === null) bet.blocked_by = [];
  else if (Array.isArray(fm.blocked_by)) bet.blocked_by = fm.blocked_by;
  else problem(`${id}: blocked_by must be a list, e.g. blocked_by: [BET-012]`);

  const laneOk = typeof fm.lane === 'string' && (LANES as readonly string[]).includes(fm.lane);
  const rankOk = typeof fm.rank === 'number' && Number.isInteger(fm.rank);
  if (laneOk) bet.lane = fm.lane as Lane;
  if (rankOk) bet.rank = fm.rank as number;

  if (bet.status === 'decided') {
    bet.closed = false;
    if (!laneOk) problem(`${id}: lane must be one of ${LANES.join(' | ')} (got ${JSON.stringify(fm.lane ?? null)})`);
    if (!rankOk) problem(`${id}: rank must be an integer (got ${JSON.stringify(fm.rank ?? null)})`);
    if (inClosed) problem(`${id} is status: decided but sits in bets/_closed/ — move it to oprim/bets/ or close it`);
    if (!hasKillCriterion(parsed.body)) {
      problem(
        `${id} is status: decided but has no kill criterion — fill in '## ${KILL_CRITERIA_HEADING}' (an exploring bet may skip it; deciding it is the gate)`
      );
    }
  } else if (bet.status === 'exploring') {
    bet.closed = false;
    if (inClosed) problem(`${id} is status: exploring but sits in bets/_closed/ — move it to oprim/bets/ or close it`);
    if (fm.lane !== undefined || fm.rank !== undefined) {
      problem(`${id} is exploring but carries lane/rank — remove them, or decide it (ignored)`, false);
    }
    delete bet.lane;
    delete bet.rank;
  } else if (bet.status === 'done' || bet.status === 'killed') {
    bet.closed = true;
    if (!inClosed) problem(`${id} is status: ${bet.status} but is not under bets/_closed/ — move it there`);
    if (fm.lane !== undefined || fm.rank !== undefined) {
      problem(`${id} is closed but still carries lane/rank — remove them (ignored)`, false);
    }
  }
}

// ─── WIP limits ─────────────────────────────────────────────────────────────

function readConfig(root: string): Record<string, unknown> | null {
  const p = path.join(root, 'oprim', 'config.yaml');
  if (!fs.existsSync(p)) return null;
  try {
    const doc = yaml.load(fs.readFileSync(p, 'utf-8'));
    return doc && typeof doc === 'object' ? (doc as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function pickLimits(raw: unknown): WipLimits {
  const w = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    ...(typeof w.now === 'number' ? { now: w.now } : {}),
    ...(typeof w.portfolio_now === 'number' ? { portfolio_now: w.portfolio_now } : {}),
  };
}

/** `sequencing.wip_limits` from `oprim/config.yaml`. */
export function readWipLimits(root: string): WipLimits {
  const sequencing = readConfig(root)?.sequencing as Record<string, unknown> | undefined;
  return pickLimits(sequencing?.wip_limits);
}

// ─── Loading a workspace ────────────────────────────────────────────────────

/**
 * Every bet in the workspace, plus the problems found reading them. Never throws. A v3 workspace
 * is read through the v3 reader and reported as `layout: 'v3'`.
 */
export function loadBets(root: string): LoadedBets {
  const layout = detectLayout(root);
  if (layout === 'v3') {
    const v3 = readV3Workspace(root);
    const configLimits = readWipLimits(root);
    return {
      layout,
      bets: v3.bets.map((b) => b.bet),
      problems: v3.problems,
      // In v3, sequence.yaml's value wins (the same rule the migration applies).
      wipLimits: { ...configLimits, ...v3.wipLimits },
    };
  }

  const problems: BetProblem[] = [];
  const bets: Bet[] = [];
  const betsDir = betsDirOf(root);
  for (const e of betDirs(betsDir)) bets.push(readV4Bet(root, betsDir, e.name, false, problems));
  for (const e of betDirs(closedDirOf(root))) bets.push(readV4Bet(root, closedDirOf(root), e.name, true, problems));

  const byId = new Map<string, Bet[]>();
  for (const b of bets) byId.set(b.id, [...(byId.get(b.id) ?? []), b]);
  for (const [id, dupes] of byId) {
    if (dupes.length < 2) continue;
    problems.push({
      id,
      file: path.relative(root, dupes[0].dir),
      message: `${id} is used by ${dupes.length} directories: ${dupes.map((d) => path.relative(root, d.dir)).join(', ')}`,
      required: true,
    });
  }

  return { layout, bets, problems, wipLimits: readWipLimits(root) };
}

// ─── Derived views ──────────────────────────────────────────────────────────

export const isOnBoard = (b: Bet): boolean => !b.closed && b.status === 'decided' && b.lane !== undefined;

/** BET-086 — open bets with `status: exploring`, in ID order. Never on the board. */
export function exploringBets(bets: Bet[]): Bet[] {
  return bets.filter((b) => !b.closed && b.status === 'exploring').sort((a, b) => a.id.localeCompare(b.id));
}

const byRankThenId = (a: Bet, b: Bet): number =>
  (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id);

/** Open bets grouped by lane, each lane sorted by `(rank, id)`. */
export function computeBoard(bets: Bet[]): Board {
  const board: Board = { now: [], next: [], later: [], backlog: [] };
  for (const b of bets) if (isOnBoard(b)) board[b.lane as Lane].push(b);
  for (const lane of LANES) board[lane].sort(byRankThenId);
  return board;
}

/** Unqualified `BET-NNN` entries of a bet's `blocked_by`. */
export function localBlockers(bet: Bet): string[] {
  return bet.blocked_by.filter((r): r is string => typeof r === 'string' && /^BET-\d+$/.test(r.trim())).map((r) => r.trim());
}

/** `unlocks` is never stored: it is the inverse of `blocked_by`, over open and closed bets. */
export function deriveUnlocks(bets: Bet[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const b of bets) {
    for (const blocker of localBlockers(b)) out.set(blocker, [...(out.get(blocker) ?? []), b.id]);
  }
  for (const list of out.values()) list.sort();
  return out;
}

/** The local blockers of `bet` that are still open. A blocker that is closed counts as satisfied. */
export function openBlockers(bet: Bet, bets: Bet[]): string[] {
  const open = new Set(bets.filter((b) => !b.closed).map((b) => b.id));
  return localBlockers(bet).filter((id) => open.has(id));
}

/** Cycles in `blocked_by` among open bets, each as the ID path `[A, B, …, A]`. */
export function findBlockedByCycles(bets: Bet[]): string[][] {
  const open = new Map(bets.filter((b) => !b.closed).map((b) => [b.id, b]));
  const edges = new Map<string, string[]>();
  for (const [id, b] of open) edges.set(id, [...new Set(localBlockers(b))].filter((x) => open.has(x)).sort());

  const cycles: string[][] = [];
  const seen = new Set<string>();
  const state = new Map<string, 'visiting' | 'done'>();
  const stack: string[] = [];

  const visit = (id: string): void => {
    state.set(id, 'visiting');
    stack.push(id);
    for (const next of edges.get(id) ?? []) {
      if (state.get(next) === 'visiting') {
        const cycle = [...stack.slice(stack.indexOf(next)), next];
        const key = [...cycle.slice(0, -1)].sort().join(',');
        if (!seen.has(key)) {
          seen.add(key);
          cycles.push(cycle);
        }
      } else if (!state.has(next)) {
        visit(next);
      }
    }
    stack.pop();
    state.set(id, 'done');
  };

  for (const id of [...open.keys()].sort()) if (!state.has(id)) visit(id);
  return cycles;
}

// ─── IDs and resolution ─────────────────────────────────────────────────────

/** Every directory that can hold a bet: v4 open + closed, and the v3 folders if present. */
function allBetParents(root: string): Array<{ dir: string; closed: boolean }> {
  const bets = betsDirOf(root);
  return [
    { dir: bets, closed: false },
    { dir: path.join(bets, CLOSED_DIR), closed: true },
    { dir: path.join(bets, 'pending'), closed: false },
    { dir: path.join(bets, 'archived'), closed: true },
  ];
}

/** Max BET number over open and closed bets, plus one, as `BET-NNN`. */
export function nextBetId(root: string): string {
  let max = 0;
  for (const { dir } of allBetParents(root)) {
    for (const e of betDirs(dir)) max = Math.max(max, parseInt((betIdOf(e.name) as string).slice(4), 10));
  }
  return `BET-${String(max + 1).padStart(3, '0')}`;
}

export interface ResolvedBetDir {
  id: string;
  dirName: string;
  dir: string;
  closed: boolean;
}

/**
 * Resolves `BET-005`, `bet-5`, `005` or `5` to its directory, open or closed. Matches the exact
 * `BET-NNN` directory or `BET-NNN-<slug>`; `BET-01` never matches `BET-012`.
 */
export function resolveBetDir(root: string, idInput: string, opts: { openOnly?: boolean } = {}): ResolvedBetDir | null {
  // A literal `BET-1` (unpadded, as a reference may write it) is tried before the padded `BET-001`.
  const literal = /^BET-\d+$/i.test(idInput.trim()) ? idInput.trim().toUpperCase() : null;
  const ids = [...new Set([literal, normalizeBetId(idInput)].filter((x): x is string => x !== null))];
  for (const id of ids) {
    for (const { dir, closed } of allBetParents(root)) {
      if (opts.openOnly && closed) continue;
      const entries = betDirs(dir);
      const hit = entries.find((e) => e.name === id) ?? entries.find((e) => e.name.startsWith(`${id}-`));
      if (hit) return { id: betIdOf(hit.name) as string, dirName: hit.name, dir: path.join(dir, hit.name), closed };
    }
  }
  return null;
}

/** The bet file inside a bet directory (`bet.md`, or a v3 `bet-decision.md`), or null. */
export function betFileIn(dir: string): string | null {
  for (const name of [BET_FILE, LEGACY_BET_FILE]) {
    const p = path.join(dir, name);
    if (fs.existsSync(p)) return p;
  }
  return null;
}
