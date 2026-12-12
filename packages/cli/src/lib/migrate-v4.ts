// BET-085 — `oprim migrate`: v3 (sequence.yaml + bets/pending + bets/archived + bet-decision.md)
// → v4 (state in each bet.md's frontmatter, closed bets under bets/_closed/).
//
// Plan everything in memory, verify the plan, then write. Any verification failure means nothing is
// written and every problem is reported. The bet mapping itself comes from readV3Workspace(), the
// same reader loadBets() uses for remote v3 sources, so migrated files and the read-only view agree.
import * as fs from 'fs';
import * as path from 'path';
import {
  CLOSED_DIR,
  BET_FILE,
  LANES,
  computeBoard,
  detectLayout,
  parseBetFile,
  renderFrontmatter,
  type Bet,
  type BetStatus,
  type Lane,
} from './bets';
import { readV3Workspace, type V3Bet } from './bets-v3';
import { removeTopLevelKey, setWipLimit, readWipLimit } from './config-merge';
import { betTemplate } from './templates';

export interface BetMove {
  id: string;
  status: BetStatus;
  lane?: Lane;
  rank?: number;
  blocked_by: unknown[];
  /** Absolute paths. */
  fromDir: string;
  toDir: string;
  fromFile: string;
  content: string;
  /** Human-readable notes for this bet (unboarded, killed-moved, OKF fields dropped, …). */
  notes: string[];
}

export interface V4MigrationPlan {
  moves: BetMove[];
  /** New `oprim/config.yaml` content, or null when it does not change. */
  config: string | null;
  /** Project-relative paths to delete (files, then emptied directories). */
  deletions: string[];
  /** Project-relative files to (over)write with their content. */
  writes: Array<{ path: string; content: string }>;
  notes: string[];
  problems: string[];
}

const WORKSPACE_FILES = [
  'oprim/sequence.yaml',
  'oprim/sequence-view.md',
  'oprim/decisions-view.md',
  'oprim/index.md',
  'oprim/scripts/generate-sequence-view.js',
  'oprim/scripts/generate-decisions-view.js',
];

// ─── Body edits ─────────────────────────────────────────────────────────────

const DECISION_LINE = /^[ \t]*[-*][ \t]*Decision:.*$/;
const PDRS_LINE = /^(\s*[-*]\s*PDRs\s*:\s*)(.*)$/i;
const BET_PATH = /((?:oprim\/)?bets\/)(pending|archived)\/(BET-\d+[^/\s)`'"\]]*)/g;

/** Index range [start, end) of the lines in section `## <name>`, or null. */
function sectionRange(lines: string[], name: RegExp): [number, number] | null {
  const start = lines.findIndex((l) => /^##\s/.test(l) && name.test(l));
  if (start === -1) return null;
  let end = start + 1;
  while (end < lines.length && !/^##?\s/.test(lines[end])) end++;
  return [start, end];
}

function removeDecisionLine(lines: string[]): boolean {
  const status = sectionRange(lines, /^##\s+Status\s*$/);
  const [from, to] = status ?? [0, lines.length];
  for (let i = from; i < to; i++) {
    if (DECISION_LINE.test(lines[i])) {
      lines.splice(i, 1);
      return true;
    }
  }
  return false;
}

const isPlaceholder = (value: string): boolean => {
  const v = value.trim();
  return v === '' || /^none\b/i.test(v) || /^<.*>$/.test(v) || /^[-—]+$/.test(v);
};

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** True when `value` lists `id` as a whole token (`PDR-002` never matches `PDR-0021` or `x:PDR-002`). */
const mentions = (value: string, id: string): boolean => new RegExp(`(^|[\\s,\`\\[(])${escapeRe(id)}(?=$|[\\s,\`\\])])`).test(value);

function unionPdrs(lines: string[], pdrs: string[]): boolean {
  if (pdrs.length === 0) return false;
  const links = sectionRange(lines, /^##\s+Links\s*$/);
  if (!links) {
    while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
    lines.push('', '## Links', `- PDRs: ${pdrs.join(', ')}`, '');
    return true;
  }
  const [start, end] = links;
  for (let i = start + 1; i < end; i++) {
    const m = lines[i].match(PDRS_LINE);
    if (!m) continue;
    if (isPlaceholder(m[2])) {
      lines[i] = `${m[1]}${pdrs.join(', ')}`;
      return true;
    }
    const missing = pdrs.filter((p) => !mentions(m[2], p));
    if (missing.length === 0) return false;
    lines[i] = `${lines[i].replace(/\s+$/, '')}, ${missing.join(', ')}`;
    return true;
  }
  lines.splice(start + 1, 0, `- PDRs: ${pdrs.join(', ')}`);
  return true;
}

function rewritePaths(text: string, destOf: Map<string, string>): string {
  const rewritten = text.replace(BET_PATH, (_all, prefix: string, folder: string, dir: string) => {
    const dest = destOf.get(dir) ?? (folder === 'archived' ? `${CLOSED_DIR}/${dir}` : dir);
    return `${prefix}${dest}`;
  });
  return rewritten.replace(/((?:oprim\/)?bets\/(?:_closed\/)?BET-\d+[^/\s)`'"\]]*)\/bet-decision\.md/g, `$1/${BET_FILE}`);
}

function editBody(v: V3Bet, destOf: Map<string, string>): string {
  // OKF frontmatter (if any) is dropped together with the blank line that followed it.
  const body = v.frontmatterKeys.length > 0 ? v.bet.body.replace(/^\n+/, '') : v.bet.body;
  const lines = body.split('\n');
  removeDecisionLine(lines);
  unionPdrs(lines, v.requiresPdrs);
  return rewritePaths(lines.join('\n'), destOf);
}

// ─── Planning ───────────────────────────────────────────────────────────────

const refKey = (r: unknown): string => (typeof r === 'string' ? r.trim() : JSON.stringify(r));
const rel = (root: string, p: string): string => path.relative(root, p).split(path.sep).join('/');

export function planV4Migration(root: string): V4MigrationPlan {
  const plan: V4MigrationPlan = { moves: [], config: null, deletions: [], writes: [], notes: [], problems: [] };
  const v3 = readV3Workspace(root);
  plan.problems.push(...v3.problems.map((p) => p.message));

  for (const o of v3.orphans) plan.problems.push(`sequence.yaml lists ${o.id} but no bet directory exists`);

  // Anything in pending/ or archived/ that is not a bet directory would be stranded by the move.
  for (const folder of ['pending', 'archived']) {
    const dir = path.join(root, 'oprim', 'bets', folder);
    if (!fs.existsSync(dir)) continue;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === '.gitkeep' || (e.isDirectory() && /^BET-\d+/.test(e.name))) continue;
      plan.problems.push(`unexpected entry oprim/bets/${folder}/${e.name} — move or delete it, then re-run`);
    }
  }

  const seenIds = new Map<string, string>();
  const destOf = new Map<string, string>();
  for (const v of v3.bets) {
    const prev = seenIds.get(v.bet.id);
    if (prev) plan.problems.push(`${v.bet.id} is used by two directories: ${prev} and ${rel(root, v.bet.dir)}`);
    seenIds.set(v.bet.id, rel(root, v.bet.dir));
    destOf.set(v.bet.dirName, v.bet.closed ? `${CLOSED_DIR}/${v.bet.dirName}` : v.bet.dirName);
  }

  const betsDir = path.join(root, 'oprim', 'bets');
  for (const v of v3.bets) {
    const b = v.bet;
    const toDir = path.join(betsDir, destOf.get(b.dirName) as string);
    if (fs.existsSync(toDir)) plan.problems.push(`${rel(root, toDir)} already exists — cannot move ${rel(root, b.dir)} there`);

    const status = b.status as BetStatus;
    const notes: string[] = [];
    if (v.unboarded) notes.push(`not in sequence.yaml → lane: backlog, rank: ${b.rank}`);
    if (status === 'killed' && v.folder === 'pending') notes.push('Decision: Kill in pending/ → status: killed, moved to _closed/');
    if (v.frontmatterKeys.length > 0) notes.push(`dropped frontmatter fields: ${v.frontmatterKeys.join(', ')}`);
    const extraBlockers = b.blocked_by.filter((r) => !v.v3BlockedBy.some((x) => refKey(x) === refKey(r)));
    if (extraBlockers.length > 0) notes.push(`blocked_by gained ${extraBlockers.map(refKey).join(', ')} (from unlocks)`);

    const content =
      renderFrontmatter({ status, lane: b.lane, rank: b.rank, blocked_by: b.blocked_by }) + editBody(v, destOf);
    plan.moves.push({
      id: b.id,
      status,
      lane: b.lane,
      rank: b.rank,
      blocked_by: b.blocked_by,
      fromDir: b.dir,
      toDir,
      fromFile: v.srcFile,
      content,
      notes,
    });
  }

  planWorkspace(root, v3.wipLimits, plan);
  verify(root, v3.bets, v3.entries, plan);
  return plan;
}

function planWorkspace(root: string, seqLimits: { now?: number; portfolio_now?: number }, plan: V4MigrationPlan): void {
  const configPath = path.join(root, 'oprim', 'config.yaml');
  if (fs.existsSync(configPath)) {
    const original = fs.readFileSync(configPath, 'utf-8');
    let content = original;
    const okf = removeTopLevelKey(content, 'okf');
    if (okf.changed) {
      content = okf.content;
      plan.notes.push('config.yaml: removed okf: (OKF frontmatter is no longer supported)');
    }
    for (const field of ['now', 'portfolio_now'] as const) {
      const value = seqLimits[field];
      if (value === undefined) continue;
      const before = readWipLimit(content, field);
      if (before !== undefined && before !== value) {
        plan.notes.push(`config.yaml: sequencing.wip_limits.${field} ${before} → ${value} (sequence.yaml's value wins)`);
      }
      content = setWipLimit(content, field, value).content;
    }
    if (content !== original) plan.config = content;
  } else if (seqLimits.now !== undefined) {
    plan.problems.push('oprim/config.yaml is missing — cannot carry sequence.yaml wip_limits over');
  }

  for (const f of WORKSPACE_FILES) if (fs.existsSync(path.join(root, f))) plan.deletions.push(f);

  const templates = path.join(root, 'oprim', 'templates');
  if (fs.existsSync(path.join(templates, 'bet-decision.md'))) {
    plan.deletions.push('oprim/templates/bet-decision.md');
    plan.writes.push({ path: 'oprim/templates/bet.md', content: betTemplate });
  }
}

// ─── Verification ───────────────────────────────────────────────────────────

function verify(
  root: string,
  v3Bets: V3Bet[],
  entries: ReturnType<typeof readV3Workspace>['entries'],
  plan: V4MigrationPlan
): void {
  if (plan.moves.length !== v3Bets.length) {
    plan.problems.push(`planned ${plan.moves.length} bets but found ${v3Bets.length}`);
  }

  // Re-read every planned file the way loadBets() will, and rebuild the board from it.
  const planned: Bet[] = [];
  for (const m of plan.moves) {
    const parsed = parseBetFile(m.content);
    const fm = parsed.frontmatter ?? {};
    const closed = path.basename(path.dirname(m.toDir)) === CLOSED_DIR;
    planned.push({
      id: m.id,
      dirName: path.basename(m.toDir),
      dir: m.toDir,
      file: path.join(m.toDir, BET_FILE),
      title: '',
      status: fm.status as BetStatus,
      ...(typeof fm.lane === 'string' ? { lane: fm.lane as Lane } : {}),
      ...(typeof fm.rank === 'number' ? { rank: fm.rank } : {}),
      blocked_by: Array.isArray(fm.blocked_by) ? fm.blocked_by : [],
      closed,
      outcomes: [],
      body: parsed.body,
    });
    if (!parsed.frontmatter) plan.problems.push(`${m.id}: planned frontmatter does not parse (${parsed.error})`);
    if ((fm.status === 'decided') === closed) plan.problems.push(`${m.id}: planned status ${String(fm.status)} disagrees with its folder`);
  }

  // Board equality: the v3 board, minus killed bets, plus unboarded bets at the end of backlog.
  const byId = new Map(v3Bets.map((v) => [v.bet.id, v]));
  const board = computeBoard(planned);
  for (const lane of LANES) {
    const expected = entries
      .filter((e) => e.lane === lane && byId.get(e.id)?.bet.status === 'decided')
      .map((e) => e.id);
    if (lane === 'backlog') {
      expected.push(...v3Bets.filter((v) => v.unboarded).map((v) => v.bet.id).sort());
    }
    const actual = board[lane].map((b) => b.id);
    if (expected.join(',') !== actual.join(',')) {
      plan.problems.push(`lane ${lane}: planned order [${actual.join(', ')}] differs from sequence.yaml [${expected.join(', ')}]`);
    }
  }

  // Nothing sequence.yaml said about dependencies is lost.
  const plannedById = new Map(planned.map((b) => [b.id, b]));
  for (const v of v3Bets) {
    const keys = new Set((plannedById.get(v.bet.id)?.blocked_by ?? []).map(refKey));
    const lost = v.v3BlockedBy.filter((r) => !keys.has(refKey(r)));
    if (lost.length > 0) plan.problems.push(`${v.bet.id}: planned blocked_by is missing ${lost.map(refKey).join(', ')}`);
  }

  // Bodies differ from the originals only by the listed edits.
  for (const m of plan.moves) {
    const v = byId.get(m.id);
    if (!v) continue;
    const origBody = v.frontmatterKeys.length > 0 ? v.bet.body.replace(/^\n+/, '') : v.bet.body;
    const before = origBody.split('\n');
    const after = (plannedById.get(m.id)?.body ?? '').split('\n');
    const afterSet = new Set(after);
    const beforeSet = new Set(before);
    const allowedGone = (l: string) =>
      DECISION_LINE.test(l) || PDRS_LINE.test(l) || /(?:^|\/)bets\/(?:pending|archived)\/BET-/.test(l) || l.includes('bet-decision.md');
    const allowedNew = (l: string) => PDRS_LINE.test(l) || /^##\s+Links\s*$/.test(l) || l === '' || /bets\//.test(l);
    for (const l of before) {
      if (!afterSet.has(l) && !allowedGone(l)) plan.problems.push(`${m.id}: body line would be lost: ${l.slice(0, 80)}`);
    }
    for (const l of after) {
      if (!beforeSet.has(l) && !allowedNew(l)) plan.problems.push(`${m.id}: unexpected new body line: ${l.slice(0, 80)}`);
    }
  }
}

// ─── Writing ────────────────────────────────────────────────────────────────

/** Applies a verified plan. Throws if the plan has problems (callers report and stop first). */
export function applyV4Migration(root: string, plan: V4MigrationPlan): void {
  if (plan.problems.length > 0) throw new Error('refusing to apply a migration plan with problems');
  const betsDir = path.join(root, 'oprim', 'bets');
  fs.mkdirSync(path.join(betsDir, CLOSED_DIR), { recursive: true });

  for (const m of plan.moves) {
    fs.renameSync(m.fromDir, m.toDir);
    const oldFile = path.join(m.toDir, path.basename(m.fromFile));
    fs.writeFileSync(path.join(m.toDir, BET_FILE), m.content);
    if (path.basename(m.fromFile) !== BET_FILE && fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
  }

  for (const folder of ['pending', 'archived']) {
    const dir = path.join(betsDir, folder);
    if (!fs.existsSync(dir)) continue;
    const keep = path.join(dir, '.gitkeep');
    if (fs.existsSync(keep)) fs.unlinkSync(keep);
    if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
  }

  if (plan.config !== null) fs.writeFileSync(path.join(root, 'oprim', 'config.yaml'), plan.config);
  for (const f of plan.deletions) fs.unlinkSync(path.join(root, f));
  const scripts = path.join(root, 'oprim', 'scripts');
  if (fs.existsSync(scripts) && fs.readdirSync(scripts).length === 0) fs.rmdirSync(scripts);
  for (const w of plan.writes) fs.writeFileSync(path.join(root, w.path), w.content);
}

export { detectLayout };
