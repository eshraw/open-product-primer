// BET-088 — deterministic bet operations behind the MCP tools (and, later, the skills).
//
// Every operation is plan-verify-write (INV-MCP-02): `plan*()` reads the workspace, builds every
// write and move in memory, and checks the result with the same rules `loadBets()` applies. A plan
// with problems is never applied; `applyPlan()` refuses one. Nothing here holds state outside the
// `oprim/` files (INV-MCP-01, PDR-002), and a normal action edits one bet's file (PDR-003).
import * as fs from 'fs';
import * as path from 'path';
import {
  BET_FILE,
  CLOSED_DIR,
  LANES,
  type Bet,
  type Lane,
  betIdOf,
  betsDirOf,
  checkBetContent,
  closedDirOf,
  computeBoard,
  detectLayout,
  findBlockedByCycles,
  loadBets,
  nextBetId,
  openBlockers,
  resolveBetDir,
} from './bets';
import { foldDelta, findCrossBetConflicts } from './spec-delta';

export interface PlannedWrite {
  path: string;
  content: string;
}

export interface PlannedMove {
  from: string;
  to: string;
}

export interface Plan<R> {
  writes: PlannedWrite[];
  moves: PlannedMove[];
  problems: string[];
  warnings: string[];
  result: R;
}

function emptyPlan<R>(result: R): Plan<R> {
  return { writes: [], moves: [], problems: [], warnings: [], result };
}

/** A workspace this module can write to: an `oprim/` directory on the v4 layout. */
function workspaceProblem(root: string): string | null {
  if (!fs.existsSync(path.join(root, 'oprim'))) return "No oprim/ workspace found — run 'oprim init' first";
  if (detectLayout(root) === 'v3') return "This workspace is on the v3 layout — run 'oprim init' first";
  return null;
}

/**
 * Writes a problem-free plan: every write, then every move. Throws on a plan with problems — the
 * caller should have checked — so a failing plan can never touch the workspace.
 */
export function applyPlan<R>(plan: Plan<R>): void {
  if (plan.problems.length > 0) throw new Error(`refusing to apply a plan with problems: ${plan.problems.join('; ')}`);
  for (const w of plan.writes) {
    fs.mkdirSync(path.dirname(w.path), { recursive: true });
    fs.writeFileSync(w.path, w.content, 'utf-8');
  }
  for (const m of plan.moves) {
    fs.mkdirSync(path.dirname(m.to), { recursive: true });
    fs.renameSync(m.from, m.to);
  }
}

// ─── Slugs and frontmatter edits ──────────────────────────────────────────────

/** The bet slug rule (oprim-why reference): lowercase, non-alphanumerics → `-`, collapsed, trimmed, ≤ 40 chars at a hyphen. */
export function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length <= 40) return slug;
  const cut = slug.slice(0, 40);
  if (slug[40] === '-') return cut;
  const lastHyphen = cut.lastIndexOf('-');
  return (lastHyphen > 0 ? cut.slice(0, lastHyphen) : cut).replace(/-+$/, '');
}

const FRONTMATTER_BLOCK = /^---\r?\n([\s\S]*?)\r?\n?---[ \t]*(?:\r?\n|$)/;

/**
 * Sets and removes top-level frontmatter keys, editing only those keys' lines. Every other key —
 * including a multi-line `outcomes:` block — and the whole body stay byte-identical. A new key is
 * inserted after the key it should follow (`status` → `lane` → `rank` → `blocked_by`).
 */
export function editFrontmatter(content: string, set: Record<string, string>, remove: string[] = []): string {
  const m = content.match(FRONTMATTER_BLOCK);
  if (!m) throw new Error('bet.md has no frontmatter');
  const lines = m[1].split(/\r?\n/);

  // Group lines into top-level key chunks: a `key:` line plus its indented continuation lines.
  const chunks: Array<{ key: string | null; lines: string[] }> = [];
  for (const line of lines) {
    const key = line.match(/^([A-Za-z_][\w-]*):/)?.[1] ?? null;
    if (key !== null || chunks.length === 0) chunks.push({ key, lines: [line] });
    else chunks[chunks.length - 1].lines.push(line);
  }

  const order = ['status', 'lane', 'rank', 'blocked_by'];
  for (const key of remove) {
    const i = chunks.findIndex((c) => c.key === key);
    if (i !== -1) chunks.splice(i, 1);
  }
  for (const [key, value] of Object.entries(set)) {
    const line = `${key}: ${value}`;
    const i = chunks.findIndex((c) => c.key === key);
    if (i !== -1) {
      chunks[i] = { key, lines: [line] };
      continue;
    }
    // Insert after the closest preceding key in the canonical order that is present.
    let at = 0;
    for (const prev of order.slice(0, Math.max(order.indexOf(key), 0)).reverse()) {
      const j = chunks.findIndex((c) => c.key === prev);
      if (j !== -1) {
        at = j + 1;
        break;
      }
    }
    chunks.splice(at, 0, { key, lines: [line] });
  }

  const fm = chunks.flatMap((c) => c.lines).join('\n');
  return `---\n${fm}\n---\n${content.slice(m[0].length)}`;
}

/** A `blocked_by` value as a flow list, quoting anything YAML would not read back as the same string. */
export function formatBlockedBy(refs: string[]): string {
  return `[${refs.map((r) => (/^[A-Za-z0-9][\w:.\-]*$/.test(r) ? r : JSON.stringify(r))).join(', ')}]`;
}

function relativeTo(root: string, p: string): string {
  return path.relative(root, p).split(path.sep).join('/');
}

function problemsOf(root: string, dir: string, content: string, inClosed: boolean): string[] {
  return checkBetContent(root, dir, content, inClosed)
    .problems.filter((p) => p.required)
    .map((p) => p.message);
}

// ─── create_bet ─────────────────────────────────────────────────────────────

export interface CreateBetInput {
  title: string;
  status: 'decided' | 'exploring';
  why_now?: string;
  alternatives?: string;
  expected_outcomes?: string;
  kill_criteria?: string;
  owner?: string;
  review_date?: string;
  door?: '2-way' | '1-way';
  blocked_by?: string[];
  pdrs?: string[];
  date?: string;
}

export interface CreateBetResult {
  id: string;
  path: string;
  status: 'decided' | 'exploring';
  lane?: Lane;
  rank?: number;
}

/** Markdown for a section: the caller's text, each bare line made a list item, or a placeholder. */
function sectionText(value: string | undefined, placeholder: string): string {
  const text = (value ?? '').trim();
  if (text === '') return `- <${placeholder}>`;
  return text
    .split('\n')
    .map((l) => (l.trim() === '' || /^\s*([-*]|\d+\.)\s/.test(l) ? l : `- ${l.trim()}`))
    .join('\n');
}

export function planCreateBet(root: string, input: CreateBetInput, today = new Date().toISOString().slice(0, 10)): Plan<CreateBetResult> {
  const id = nextBetId(root);
  const plan = emptyPlan<CreateBetResult>({ id, path: '', status: input.status });
  const ws = workspaceProblem(root);
  if (ws) {
    plan.problems.push(ws);
    return plan;
  }

  const title = input.title.trim().replace(/\s+/g, ' ');
  const slug = slugify(title);
  if (title === '' || slug === '') {
    plan.problems.push('title must contain at least one letter or digit');
    return plan;
  }

  const { bets } = loadBets(root);
  const blockedBy = (input.blocked_by ?? []).map((r) => r.trim()).filter((r) => r !== '');
  const state: Record<string, string> = { status: input.status };
  if (input.status === 'decided') {
    const backlog = computeBoard(bets).backlog;
    const maxRank = backlog.reduce((m, b) => Math.max(m, b.rank ?? 0), 0);
    const rank = Math.floor(maxRank / 10) * 10 + 10;
    state.lane = 'backlog';
    state.rank = String(rank);
    plan.result.lane = 'backlog';
    plan.result.rank = rank;
  }
  state.blocked_by = formatBlockedBy(blockedBy);

  const door = input.door ?? '2-way';
  const date = input.date ?? today;
  const body = [
    `# Decision: ${id} ${title}`,
    '',
    '## Status',
    `- Date: ${date}`,
    `- Owner: ${input.owner?.trim() || '<name>'}`,
    `- Review date: ${input.review_date?.trim() || 'YYYY-MM-DD'}`,
    '',
    '## Door type',
    `- [${door === '2-way' ? 'x' : ' '}] 2-way door (reversible — safe to try, easy to undo)`,
    `- [${door === '1-way' ? 'x' : ' '}] 1-way door (hard to reverse — requires higher confidence before committing)`,
    '',
    '## Why now',
    sectionText(input.why_now, 'prioritization rationale'),
    '',
    '## Alternatives considered',
    sectionText(input.alternatives, 'alternative + reason'),
    '',
    '## Expected outcomes',
    sectionText(input.expected_outcomes, 'metric: baseline -> target in timeframe'),
    '',
    '## Kill criteria / rollback trigger',
    sectionText(input.kill_criteria, 'condition and action'),
    '',
    '## Links',
    `- PDRs: ${input.pdrs && input.pdrs.length > 0 ? input.pdrs.join(', ') : '<PDR-IDs>'}`,
    '- OpenSpec change: <path once promoted>',
    '',
  ].join('\n');

  const frontmatter = ['---', ...Object.entries(state).map(([k, v]) => `${k}: ${v}`), '---', ''].join('\n');
  const content = frontmatter + body;
  const dir = path.join(betsDirOf(root), `${id}-${slug}`);
  plan.problems.push(...problemsOf(root, dir, content, false));

  const known = new Set(bets.map((b) => b.id));
  for (const ref of blockedBy) {
    if (/^BET-\d+$/.test(ref) && !known.has(ref)) plan.problems.push(`blocked_by: ${ref} does not exist`);
  }

  plan.writes.push({ path: path.join(dir, BET_FILE), content });
  plan.result.path = relativeTo(root, path.join(dir, BET_FILE));
  return plan;
}

// ─── update_bet ─────────────────────────────────────────────────────────────

export interface UpdateBetInput {
  id: string;
  status?: string;
  lane?: string;
  rank?: number;
  blocked_by?: string[];
}

export interface UpdateBetResult {
  id: string;
  path: string;
  changed: string[];
}

function openBet(root: string, idInput: string, plan: Plan<unknown>): { bet: Bet; bets: Bet[]; content: string } | null {
  const ws = workspaceProblem(root);
  if (ws) {
    plan.problems.push(ws);
    return null;
  }
  const resolved = resolveBetDir(root, idInput);
  if (!resolved) {
    plan.problems.push(`Bet ${idInput} was not found in oprim/bets/`);
    return null;
  }
  if (resolved.closed) {
    plan.problems.push(`${resolved.id} is closed (in oprim/bets/${CLOSED_DIR}/) — closed bets are not changed`);
    return null;
  }
  const { bets } = loadBets(root);
  const bet = bets.find((b) => b.dir === resolved.dir);
  const file = path.join(resolved.dir, BET_FILE);
  if (!bet || !fs.existsSync(file)) {
    plan.problems.push(`${resolved.id} has no bet.md`);
    return null;
  }
  return { bet, bets, content: fs.readFileSync(file, 'utf-8') };
}

export function planUpdateBet(root: string, input: UpdateBetInput): Plan<UpdateBetResult> {
  const plan = emptyPlan<UpdateBetResult>({ id: input.id, path: '', changed: [] });

  if (input.status === 'done' || input.status === 'killed') {
    plan.problems.push(`status: ${input.status} closes the bet — use close_bet, which folds its spec deltas and moves it to _closed/`);
    return plan;
  }
  if (input.status !== undefined && input.status !== 'decided' && input.status !== 'exploring') {
    plan.problems.push(`status must be decided or exploring (got ${JSON.stringify(input.status)})`);
    return plan;
  }
  if (input.lane !== undefined && !(LANES as readonly string[]).includes(input.lane)) {
    plan.problems.push(`lane must be one of ${LANES.join(' | ')} (got ${JSON.stringify(input.lane)})`);
    return plan;
  }
  if (input.rank !== undefined && !Number.isInteger(input.rank)) {
    plan.problems.push(`rank must be an integer (got ${JSON.stringify(input.rank)})`);
    return plan;
  }

  const found = openBet(root, input.id, plan);
  if (!found) return plan;
  const { bet, bets, content } = found;
  plan.result.id = bet.id;
  plan.result.path = relativeTo(root, bet.file);

  const status = input.status ?? bet.status;
  const set: Record<string, string> = {};
  const remove: string[] = [];
  if (input.status !== undefined && input.status !== bet.status) set.status = input.status;

  if (status === 'exploring') {
    if (input.lane !== undefined || input.rank !== undefined) {
      plan.problems.push(`${bet.id} is exploring — an exploring bet has no lane or rank; set status: decided to put it on the board`);
      return plan;
    }
    remove.push('lane', 'rank');
  } else if (status === 'decided') {
    const lane = (input.lane ?? bet.lane ?? 'backlog') as Lane;
    if (lane !== bet.lane) set.lane = lane;
    if (input.rank !== undefined) {
      if (input.rank !== bet.rank) set.rank = String(input.rank);
    } else if (bet.rank === undefined || lane !== bet.lane) {
      // No rank given while moving lanes (or deciding): go to the end of the target lane.
      const others = computeBoard(bets)[lane].filter((b) => b.id !== bet.id);
      const maxRank = others.reduce((m, b) => Math.max(m, b.rank ?? 0), 0);
      const rank = Math.floor(maxRank / 10) * 10 + 10;
      if (rank !== bet.rank) set.rank = String(rank);
    }
  }

  if (input.blocked_by !== undefined) {
    const refs = input.blocked_by.map((r) => r.trim()).filter((r) => r !== '');
    set.blocked_by = formatBlockedBy(refs);
    const known = new Set(bets.map((b) => b.id));
    for (const ref of refs) {
      if (ref === bet.id) plan.problems.push(`${bet.id} cannot be blocked by itself`);
      else if (/^BET-\d+$/.test(ref) && !known.has(ref)) plan.problems.push(`blocked_by: ${ref} does not exist`);
    }
  }

  const presentRemovals = remove.filter((k) => new RegExp(`^${k}:`, 'm').test(content.match(FRONTMATTER_BLOCK)?.[1] ?? ''));
  plan.result.changed = [...Object.keys(set), ...presentRemovals];
  if (plan.result.changed.length === 0) return plan;

  const next = editFrontmatter(content, set, presentRemovals);
  plan.problems.push(...problemsOf(root, bet.dir, next, false));

  // Cycles and WIP are checked on the workspace as it would be after the edit.
  const updated = checkBetContent(root, bet.dir, next, false).bet;
  const after = bets.map((b) => (b.dir === bet.dir ? { ...updated, closed: false } : b));
  for (const cycle of findBlockedByCycles(after)) {
    if (cycle.includes(bet.id)) plan.problems.push(`blocked_by cycle: ${cycle.join(' → ')}`);
  }
  if (updated.status === 'decided') {
    const blockers = openBlockers(updated, after);
    if (blockers.length > 0 && (updated.lane === 'now' || updated.lane === 'next')) {
      plan.warnings.push(`${bet.id} is in ${updated.lane} but still blocked by open ${blockers.join(', ')}`);
    }
    const limit = loadBets(root).wipLimits.now;
    const nowCount = computeBoard(after).now.length;
    if (limit !== undefined && nowCount > limit) plan.warnings.push(`Now lane holds ${nowCount} bets, over its WIP limit of ${limit}`);
  }

  plan.writes.push({ path: bet.file, content: next });
  return plan;
}

// ─── close_bet ──────────────────────────────────────────────────────────────

export interface CloseBetInput {
  id: string;
  status: 'done' | 'killed';
}

export interface CloseBetResult {
  id: string;
  status: 'done' | 'killed';
  moved_to: string;
  folded: string[];
}

export function planCloseBet(root: string, input: CloseBetInput): Plan<CloseBetResult> {
  const plan = emptyPlan<CloseBetResult>({ id: input.id, status: input.status, moved_to: '', folded: [] });
  if (input.status !== 'done' && input.status !== 'killed') {
    plan.problems.push(`status must be done or killed (got ${JSON.stringify(input.status)})`);
    return plan;
  }
  const found = openBet(root, input.id, plan);
  if (!found) return plan;
  const { bet, bets, content } = found;
  plan.result.id = bet.id;

  // Spec deltas fold into current truth only when the bet shipped; a killed bet keeps them unfolded.
  const specsDir = path.join(bet.dir, 'specs');
  if (input.status === 'done' && fs.existsSync(specsDir)) {
    const caps = fs
      .readdirSync(specsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && fs.existsSync(path.join(specsDir, e.name, 'spec.md')))
      .map((e) => e.name)
      .sort();
    for (const cap of caps) {
      const delta = fs.readFileSync(path.join(specsDir, cap, 'spec.md'), 'utf-8');
      const truthPath = path.join(root, 'oprim', 'specs', cap, 'spec.md');
      const truth = fs.existsSync(truthPath) ? fs.readFileSync(truthPath, 'utf-8') : null;
      try {
        const folded = foldDelta(truth, delta, `oprim/specs/${cap}/spec.md`);
        plan.writes.push({ path: truthPath, content: folded.content });
        // An unmatched MODIFIED/REMOVED block would duplicate or keep a requirement, so it blocks the close.
        plan.problems.push(...folded.unmatched.map((u) => `${cap}: ${u}`));
        const notes = folded.notes.filter((n) => !folded.unmatched.some((u) => n.startsWith(u)));
        plan.warnings.push(...notes.map((n) => `${cap}: ${n}`));
        plan.result.folded.push(cap);
      } catch (err) {
        plan.problems.push(`${cap}: ${(err as Error).message}`);
      }
    }
  }

  const next = editFrontmatter(content, { status: input.status }, ['lane', 'rank']);
  const target = path.join(closedDirOf(root), bet.dirName);
  plan.problems.push(...problemsOf(root, target, next, true));
  if (fs.existsSync(target)) plan.problems.push(`${relativeTo(root, target)} already exists`);

  // Warnings: unchecked tasks, open dependents, and overlapping deltas in other open bets.
  const tasksPath = path.join(bet.dir, 'tasks.md');
  if (fs.existsSync(tasksPath)) {
    const unchecked = fs
      .readFileSync(tasksPath, 'utf-8')
      .split('\n')
      .filter((l) => /^\s*- \[ \]/.test(l))
      .map((l) => l.replace(/^\s*- \[ \]\s*/, ''));
    if (unchecked.length > 0) {
      plan.warnings.push(`tasks.md has ${unchecked.length} unchecked item(s): ${unchecked.join(' | ')}`);
    }
  }
  const dependents = bets.filter((b) => !b.closed && b.id !== bet.id && b.blocked_by.some((r) => String(r).trim() === bet.id));
  if (dependents.length > 0) {
    const one = dependents.length === 1;
    const verb =
      input.status === 'killed'
        ? `${one ? 'was' : 'were'} waiting on a bet that is now killed`
        : `${one ? 'is' : 'are'} no longer blocked by ${bet.id}`;
    plan.warnings.push(`${dependents.map((b) => b.id).join(', ')} ${verb}`);
  }
  for (const c of findCrossBetConflicts(betsDirOf(root))) {
    const ids = [c.betA, c.betB].map((n) => betIdOf(n) ?? n);
    if (ids.includes(bet.id)) plan.warnings.push(`delta overlap in ${c.capability}: ${c.header} (${ids.join(', ')})`);
  }

  plan.writes.push({ path: bet.file, content: next });
  plan.moves.push({ from: bet.dir, to: target });
  plan.result.moved_to = relativeTo(root, target);
  return plan;
}
