// BET-086 — fold notes, criteria contracts and KPI reviews into the bet file.
//
//   oprim/notes/NOTE-NNN-*.md                 → a new bet with `status: exploring`
//   oprim/bets/**/BET-NNN-*/criteria.yaml     → that bet's `outcomes:` frontmatter block
//   oprim/reviews/YYYY-MM-DD-BET-NNN-*.md     → `### YYYY-MM-DD KPI review` under the bet's `## Outcome`
//
// Same shape as the v3 → v4 migration (`lib/migrate-v4.ts`): `planFoldMigration()` builds the
// whole conversion in memory and verifies it, collecting problems instead of throwing;
// `applyFoldMigration()` writes only a problem-free plan. Runs on a v4 workspace only — `oprim
// migrate` runs v3 → v4 first.
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { isDeepStrictEqual } from 'util';
import {
  betsDirOf,
  closedDirOf,
  betIdOf,
  nextBetId,
  parseBetFile,
  validateOutcomes,
  BET_FILE,
} from './bets';

export interface NoteConversion {
  noteId: string;
  /** Project-relative path of the note. */
  from: string;
  betId: string;
  /** Absolute path of the new bet directory. */
  toDir: string;
}

export interface FoldWrite {
  /** Absolute path. */
  path: string;
  content: string;
}

export interface FoldMigrationPlan {
  notes: NoteConversion[];
  /** `BET-NNN: N metrics` per converted criteria.yaml. */
  outcomes: Array<{ betId: string; metrics: number }>;
  /** Review file (project-relative) → bet. */
  reviews: Array<{ from: string; betId: string; date: string }>;
  /** Bets whose body only had NOTE references rewritten. */
  rewrites: string[];
  writes: FoldWrite[];
  /** Absolute paths of files and directories to remove, in order. */
  deletions: string[];
  problems: string[];
}

const NOTE_FILE = /^(NOTE-\d+)(?:-.*)?\.md$/;
const REVIEW_FILE = /^(\d{4}-\d{2}-\d{2})-(BET-\d+)(?:-.*)?\.md$/;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n?---[ \t]*(?:\r?\n|$)/;
/** An unqualified `NOTE-NNN` (not `<source>:NOTE-NNN`, which points at another workspace). */
const LOCAL_NOTE_REF = /(?<![\w:-])NOTE-(\d+)\b/g;
const IGNORED = new Set(['.gitkeep', '.DS_Store']);

const notesDirOf = (root: string): string => path.join(root, 'oprim', 'notes');
const reviewsDirOf = (root: string): string => path.join(root, 'oprim', 'reviews');

interface BetDirEntry {
  id: string;
  dir: string;
  file: string;
}

function betDirEntries(root: string): BetDirEntry[] {
  const out: BetDirEntry[] = [];
  for (const parent of [betsDirOf(root), closedDirOf(root)]) {
    if (!fs.existsSync(parent)) continue;
    for (const e of fs.readdirSync(parent, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const id = e.isDirectory() ? betIdOf(e.name) : null;
      if (id) out.push({ id, dir: path.join(parent, e.name), file: path.join(parent, e.name, BET_FILE) });
    }
  }
  return out;
}

/** Every bet `criteria.yaml` under `oprim/bets/` and `oprim/bets/_closed/` (absolute paths). */
export function findLegacyCriteria(root: string): string[] {
  return betDirEntries(root)
    .map((b) => path.join(b.dir, 'criteria.yaml'))
    .filter((p) => fs.existsSync(p));
}

/** True when there is anything for the fold migration to do. */
export function needsFoldMigration(root: string): boolean {
  return fs.existsSync(notesDirOf(root)) || fs.existsSync(reviewsDirOf(root)) || findLegacyCriteria(root).length > 0;
}

// ─── Text helpers ───────────────────────────────────────────────────────────

/** Bet-skill slug rule: lowercase, non-alphanumerics → '-', collapsed, ≤ 40 chars at a hyphen. */
export function slugify(title: string): string {
  const s = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (s.length <= 40) return s;
  const cut = s.slice(0, 40);
  const at = cut.lastIndexOf('-');
  return (at > 0 ? cut.slice(0, at) : cut).replace(/-+$/, '');
}

/** Pushes every markdown heading down `by` levels so it nests under the section it lands in. */
function demoteHeadings(text: string, by: number): string {
  return text.replace(/^(#{1,6})(?=\s)/gm, (h) => '#'.repeat(Math.min(6, h.length + by)));
}

function rewriteNoteRefs(text: string, map: Map<string, string>, unresolved: Set<string>): string {
  return text.replace(LOCAL_NOTE_REF, (match) => {
    const id = normalizeNoteId(match);
    const to = map.get(id);
    if (!to) {
      unresolved.add(match);
      return match;
    }
    return to;
  });
}

const normalizeNoteId = (raw: string): string => `NOTE-${raw.replace(/\D/g, '').padStart(3, '0')}`;

/** The text under `## <heading>` up to the next `## ` heading. */
function splitSection(body: string, heading: RegExp): { before: string; section: string | null; after: string } {
  const lines = body.split('\n');
  const start = lines.findIndex((l) => heading.test(l));
  if (start === -1) return { before: body, section: null, after: '' };
  const end = lines.findIndex((l, i) => i > start && /^##?\s/.test(l));
  return {
    before: lines.slice(0, start).join('\n'),
    section: lines.slice(start + 1, end === -1 ? undefined : end).join('\n'),
    after: end === -1 ? '' : lines.slice(end).join('\n'),
  };
}

// ─── Notes ──────────────────────────────────────────────────────────────────

interface ParsedNote {
  id: string;
  rel: string;
  file: string;
  title: string;
  tags: string[];
  date: string | null;
  /** Body without the `# Note:` heading and `## Bets` section, trimmed. */
  text: string;
  /** Items of the note's `## Bets` section, `None` dropped. */
  bets: string[];
}

function parseNote(root: string, file: string, id: string, problems: string[]): ParsedNote | null {
  const rel = path.relative(root, file);
  const raw = fs.readFileSync(file, 'utf-8');
  let fm: Record<string, unknown> = {};
  let body = raw;
  const m = raw.match(FRONTMATTER);
  if (m) {
    try {
      const data = yaml.load(m[1]);
      if (data && typeof data === 'object' && !Array.isArray(data)) fm = data as Record<string, unknown>;
    } catch (e) {
      problems.push(`${rel}: unparseable frontmatter (${(e as Error).message.split('\n')[0]})`);
      return null;
    }
    body = raw.slice(m[0].length);
  }

  const heading = body.match(/^#[ \t]+(?:Note:[ \t]*)?(.+)$/m);
  const title = (typeof fm.title === 'string' && fm.title.trim()) || heading?.[1]?.trim() || '';
  if (!title) {
    problems.push(`${rel}: note has no title (frontmatter title: or a '# Note: <title>' heading)`);
    return null;
  }
  if (heading && body.trimStart().startsWith(heading[0])) body = body.trimStart().slice(heading[0].length);

  const { before, section, after } = splitSection(body, /^##\s+Bets\s*$/i);
  const bets = (section ?? '')
    .split('\n')
    .map((l) => l.replace(/^\s*[-*]\s*/, '').trim())
    .filter((l) => l !== '' && !/^none$/i.test(l) && !l.startsWith('<'));

  const tags = Array.isArray(fm.tags) ? fm.tags.map(String) : typeof fm.tags === 'string' ? [fm.tags] : [];
  const ts = fm.timestamp instanceof Date ? fm.timestamp.toISOString() : typeof fm.timestamp === 'string' ? fm.timestamp : '';
  const date = /^\d{4}-\d{2}-\d{2}/.test(ts) ? ts.slice(0, 10) : null;

  return { id, rel, file, title, tags, date, text: [before, after].join('\n').trim(), bets };
}

function renderNoteBet(note: ParsedNote, betId: string, text: string, bets: string[], today: string): string {
  return [
    '---',
    'status: exploring',
    'blocked_by: []',
    '---',
    `# Decision: ${betId} ${note.title}`,
    '<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->',
    '',
    '## Status',
    `- Date: ${note.date ?? today}`,
    '- Owner: <name>',
    '',
    '## Why now',
    demoteHeadings(text, 1) || '- <prioritization rationale>',
    '',
    '## Alternatives considered',
    '- <alternative + reason>',
    '',
    '## Expected outcomes',
    '- <metric: baseline -> target in timeframe>',
    '',
    '## Kill criteria / rollback trigger',
    '- <condition and action>',
    '',
    '## Links',
    `- Related bets: ${bets.length > 0 ? bets.join(', ') : 'None'}`,
    '- OpenSpec change: <to be filled when promoted>',
    '',
    '## Notes',
    `- Migrated from ${note.id} by oprim migrate (BET-086).`,
    ...(note.tags.length > 0 ? [`- Tags: ${note.tags.join(', ')}`] : []),
    '',
    '## Outcome',
    '',
  ].join('\n');
}

// ─── Reviews ────────────────────────────────────────────────────────────────

function renderReviewEntry(date: string, raw: string): string {
  // The file's own `# KPI Review: BET-NNN` title is replaced by the dated entry heading.
  const body = raw.replace(/^\s*#[ \t]+KPI Review\b.*\n?/i, '').trim();
  return `### ${date} KPI review\n\n${demoteHeadings(body, 2)}\n`;
}

/** Inserts entries at the end of `## Outcome` (created at the end of the file if absent). */
function appendToOutcome(body: string, entries: string[]): string {
  if (entries.length === 0) return body;
  const block = entries.join('\n');
  const lines = body.split('\n');
  const start = lines.findIndex((l) => /^##\s+Outcomes?\s*$/.test(l));
  if (start === -1) {
    const base = body.replace(/\n*$/, '\n');
    return `${base}\n## Outcome\n\n${block}`;
  }
  const end = lines.findIndex((l, i) => i > start && /^##?\s/.test(l));
  if (end === -1) {
    const base = body.replace(/\n*$/, '\n');
    return `${base}\n${block}`;
  }
  const head = lines.slice(0, end).join('\n').replace(/\n*$/, '\n');
  return `${head}\n${block}\n${lines.slice(end).join('\n')}`;
}

// ─── Plan ───────────────────────────────────────────────────────────────────

function today(): string {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function planFoldMigration(root: string, todayIso: string = today()): FoldMigrationPlan {
  const plan: FoldMigrationPlan = { notes: [], outcomes: [], reviews: [], rewrites: [], writes: [], deletions: [], problems: [] };
  const rel = (p: string): string => path.relative(root, p);
  const unresolved = new Set<string>();

  const bets = betDirEntries(root);
  const betById = new Map<string, BetDirEntry>();
  for (const b of bets) {
    if (betById.has(b.id)) plan.problems.push(`${b.id} is used by more than one directory — fix that first`);
    betById.set(b.id, b);
  }

  // ── Notes → exploring bets (new IDs in NOTE order, after the current max) ──
  const notesDir = notesDirOf(root);
  const parsedNotes: ParsedNote[] = [];
  if (fs.existsSync(notesDir)) {
    const files = fs.readdirSync(notesDir, { withFileTypes: true });
    for (const e of files) {
      if (IGNORED.has(e.name)) continue;
      const m = e.isFile() ? e.name.match(NOTE_FILE) : null;
      if (!m) {
        plan.problems.push(`${rel(path.join(notesDir, e.name))}: not a NOTE-NNN-*.md file — move or delete it first`);
        continue;
      }
      const note = parseNote(root, path.join(notesDir, e.name), normalizeNoteId(m[1]), plan.problems);
      if (note) parsedNotes.push(note);
    }
  }
  parsedNotes.sort((a, b) => parseInt(a.id.slice(5), 10) - parseInt(b.id.slice(5), 10) || a.rel.localeCompare(b.rel));
  const seenNotes = new Set<string>();
  for (const n of parsedNotes) {
    if (seenNotes.has(n.id)) plan.problems.push(`${n.id} is used by more than one note file`);
    seenNotes.add(n.id);
  }

  const noteMap = new Map<string, string>();
  let next = parseInt(nextBetId(root).slice(4), 10);
  for (const n of parsedNotes) {
    const betId = `BET-${String(next++).padStart(3, '0')}`;
    noteMap.set(n.id, betId);
    const slug = slugify(n.title);
    plan.notes.push({ noteId: n.id, from: n.rel, betId, toDir: path.join(betsDirOf(root), slug ? `${betId}-${slug}` : betId) });
  }

  for (const [i, n] of parsedNotes.entries()) {
    const conv = plan.notes[i];
    const text = rewriteNoteRefs(n.text, noteMap, unresolved);
    const relatedBets = n.bets.map((b) => rewriteNoteRefs(b, noteMap, unresolved));
    const content = renderNoteBet(n, conv.betId, text, relatedBets, todayIso);
    plan.writes.push({ path: path.join(conv.toDir, BET_FILE), content });

    // Verify: the planned file is a valid exploring bet carrying the note's text, title, tags and bets.
    const parsed = parseBetFile(content);
    const where = `${n.id} → ${conv.betId}`;
    if (parsed.frontmatter?.status !== 'exploring') plan.problems.push(`${where}: planned bet is not status: exploring`);
    if (!content.includes(`# Decision: ${conv.betId} ${n.title}`)) plan.problems.push(`${where}: title lost`);
    if (!content.includes(demoteHeadings(text, 1))) plan.problems.push(`${where}: note body lost`);
    for (const t of n.tags) if (!content.includes(t)) plan.problems.push(`${where}: tag ${t} lost`);
    for (const b of relatedBets) if (!content.includes(b)) plan.problems.push(`${where}: related bet ${b} lost`);
  }

  // ── Existing bets: NOTE-ref rewrite, criteria.yaml → outcomes:, reviews → ## Outcome ──
  const reviewsByBet = new Map<string, Array<{ date: string; file: string; entry: string }>>();
  const reviewsDir = reviewsDirOf(root);
  if (fs.existsSync(reviewsDir)) {
    const files = fs.readdirSync(reviewsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of files) {
      if (IGNORED.has(e.name)) continue;
      const file = path.join(reviewsDir, e.name);
      const m = e.isFile() ? e.name.match(REVIEW_FILE) : null;
      if (!m) {
        plan.problems.push(`${rel(file)}: not a YYYY-MM-DD-BET-NNN-*.md review — rename, move or delete it first`);
        continue;
      }
      const [, date, betId] = m;
      if (!betById.has(betId)) {
        plan.problems.push(`${rel(file)}: orphan review — ${betId} matches no bet in oprim/bets/ or oprim/bets/_closed/`);
        continue;
      }
      const entry = renderReviewEntry(date, rewriteNoteRefs(fs.readFileSync(file, 'utf-8'), noteMap, unresolved));
      reviewsByBet.set(betId, [...(reviewsByBet.get(betId) ?? []), { date, file, entry }]);
      plan.reviews.push({ from: rel(file), betId, date });
    }
  }

  const criteriaFiles: string[] = [];
  for (const bet of bets) {
    const criteriaPath = path.join(bet.dir, 'criteria.yaml');
    const hasCriteria = fs.existsSync(criteriaPath);
    const reviews = (reviewsByBet.get(bet.id) ?? []).sort((a, b) => a.date.localeCompare(b.date) || a.file.localeCompare(b.file));
    if (!fs.existsSync(bet.file)) {
      if (hasCriteria || reviews.length > 0) plan.problems.push(`${bet.id}: has no bet.md to fold criteria/reviews into`);
      continue;
    }
    const original = fs.readFileSync(bet.file, 'utf-8');
    const fmMatch = original.match(FRONTMATTER);
    const parsed = parseBetFile(original);
    const willTouch = hasCriteria || reviews.length > 0 || LOCAL_NOTE_REF.test(original);
    LOCAL_NOTE_REF.lastIndex = 0;
    if (!willTouch) continue;
    if (!fmMatch || !parsed.frontmatter) {
      plan.problems.push(`${rel(bet.file)}: frontmatter is missing or unparseable — fix it before migrating`);
      continue;
    }

    // criteria.yaml → outcomes:
    let metrics: unknown[] | null = null;
    if (hasCriteria) {
      criteriaFiles.push(criteriaPath);
      let doc: unknown;
      try {
        doc = yaml.load(fs.readFileSync(criteriaPath, 'utf-8'));
      } catch (e) {
        plan.problems.push(`${rel(criteriaPath)}: unparseable criteria.yaml (${(e as Error).message.split('\n')[0]})`);
        continue;
      }
      const d = (doc && typeof doc === 'object' && !Array.isArray(doc) ? doc : {}) as Record<string, unknown>;
      const extra = Object.keys(d).filter((k) => k !== 'metrics' && !(['bet', 'bet_id'].includes(k) && String(d[k]) === bet.id));
      const problems = validateOutcomes(d.metrics);
      if (!Array.isArray(d.metrics) || problems.length > 0 || extra.length > 0) {
        const why = extra.length > 0 ? `keys other than metrics: ${extra.join(', ')}` : problems.join('; ') || 'no metrics: list';
        plan.problems.push(`${rel(criteriaPath)}: unparseable criteria.yaml — ${why}`);
        continue;
      }
      if (parsed.frontmatter.outcomes !== undefined) {
        plan.problems.push(`${bet.id} has both criteria.yaml and an outcomes: block — merge them by hand, then delete criteria.yaml`);
        continue;
      }
      metrics = d.metrics;
    }

    const fmText = metrics
      ? `${fmMatch[1].replace(/\s*$/, '')}\n${yaml.dump({ outcomes: metrics }, { lineWidth: -1, noRefs: true }).trimEnd()}`
      : fmMatch[1];
    const oldBody = original.slice(fmMatch[0].length);
    const rewrittenBody = rewriteNoteRefs(oldBody, noteMap, unresolved);
    const entries = reviews.map((r) => r.entry);
    const newBody = appendToOutcome(rewrittenBody, entries);
    const content = `---\n${fmText}\n---\n${newBody}`;

    // Verify: frontmatter keys/values unchanged apart from the added outcomes; outcomes equal the
    // metrics; body equals the old body (NOTE refs rewritten) once the review entries are removed.
    const after = parseBetFile(content);
    const where = rel(bet.file);
    if (!after.frontmatter) {
      plan.problems.push(`${where}: planned frontmatter does not parse (${after.error})`);
      continue;
    }
    const { outcomes: plannedOutcomes, ...restAfter } = after.frontmatter;
    if (!isDeepStrictEqual(restAfter, parsed.frontmatter)) plan.problems.push(`${where}: planned frontmatter changed existing keys`);
    if (metrics && !isDeepStrictEqual(plannedOutcomes, metrics)) plan.problems.push(`${where}: outcomes differ from criteria.yaml`);
    let stripped = after.body;
    for (const e of entries) {
      if (stripped.split(e).length !== 2) plan.problems.push(`${where}: a review entry does not appear exactly once`);
      stripped = stripped.replace(e, '');
    }
    const norm = (s: string): string => s.replace(/^## Outcome\s*$/m, '').replace(/\s+/g, ' ').trim();
    if (norm(stripped) !== norm(rewrittenBody)) plan.problems.push(`${where}: existing bet text would change beyond additions`);

    plan.writes.push({ path: bet.file, content });
    if (metrics) plan.outcomes.push({ betId: bet.id, metrics: metrics.length });
    if (!metrics && entries.length === 0) plan.rewrites.push(bet.id);
  }

  for (const ref of [...unresolved].sort()) {
    plan.problems.push(`${ref} is referenced but no oprim/notes/${normalizeNoteId(ref)}-*.md exists — fix or remove the reference`);
  }

  // ── Deletions ──
  for (const n of parsedNotes) plan.deletions.push(n.file);
  if (fs.existsSync(notesDir)) plan.deletions.push(notesDir);
  for (const c of criteriaFiles) plan.deletions.push(c);
  for (const list of reviewsByBet.values()) for (const r of list) plan.deletions.push(r.file);
  if (fs.existsSync(reviewsDir)) plan.deletions.push(reviewsDir);
  // Templates for the retired formats (`oprim init` no longer writes them).
  for (const t of ['note.md', 'criteria.yaml']) {
    const p = path.join(root, 'oprim', 'templates', t);
    if (fs.existsSync(p)) plan.deletions.push(p);
  }

  return plan;
}

/** Writes a problem-free plan. Throws if the plan still has problems. */
export function applyFoldMigration(plan: FoldMigrationPlan): void {
  if (plan.problems.length > 0) throw new Error('refusing to apply a fold migration plan with problems');
  for (const w of plan.writes) {
    fs.mkdirSync(path.dirname(w.path), { recursive: true });
    fs.writeFileSync(w.path, w.content);
  }
  for (const d of plan.deletions) {
    if (!fs.existsSync(d)) continue;
    if (fs.statSync(d).isDirectory()) {
      // Only ignorable leftovers (.gitkeep) remain once every note/review was converted.
      fs.rmSync(d, { recursive: true, force: true });
    } else {
      fs.rmSync(d);
    }
  }
}
