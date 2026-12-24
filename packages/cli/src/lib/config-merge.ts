// Additive, non-destructive merge for oprim/config.yaml. Each entry here is a top-level
// key path introduced to the schema after the project's original `now: 2` baseline. The
// merge never parses+re-dumps the file (which would risk reordering/reformatting existing
// content) — it only appends the block for a key that isn't already present.
import { parseSpecLayout } from './spec-layout';

interface ConfigSchemaField {
  key: string;
  block: string;
}

const CONFIG_SCHEMA_FIELDS: ConfigSchemaField[] = [
  { key: 'context', block: 'context: ""\n' },
  { key: 'rules', block: 'rules: {}\n' },
  // bet-026 — supersedes the old inert `store:` key (BET-025). `store` is intentionally left
  // out of this table going forward: a project that already has it keeps it untouched (this
  // merge only adds missing keys, never removes existing ones), but new/updated configs only
  // ever gain `remote_context`.
  { key: 'remote_context', block: 'remote_context:\n  enabled: false\n  sources: []\n' },
  // bet-051 — installed claude-mods selection, mirroring how `agents:` is stored/rewritten.
  { key: 'claude_mods', block: 'claude_mods: []\n' },
];

function existingTopLevelKeys(content: string): Set<string> {
  const keys = new Set<string>();
  for (const line of content.split('\n')) {
    const match = line.match(/^([A-Za-z_][\w-]*):/);
    if (match) keys.add(match[1]);
  }
  return keys;
}

function appendMissingFields(
  existingContent: string,
  fields: ConfigSchemaField[]
): { content: string; changed: boolean } {
  const present = existingTopLevelKeys(existingContent);
  const missing = fields.filter((field) => !present.has(field.key));
  if (missing.length === 0) return { content: existingContent, changed: false };

  const separator = existingContent.endsWith('\n') ? '' : '\n';
  const additions = missing.map((field) => field.block).join('');
  return { content: existingContent + separator + additions, changed: true };
}

export function mergeConfigSchema(existingContent: string): { content: string; changed: boolean } {
  return appendMissingFields(existingContent, CONFIG_SCHEMA_FIELDS);
}

// BET-075 — keys that only exist in portfolio workspaces (PDR-001 §4). Applied by `oprim update`
// only when readWorkspaceMode() is `portfolio`, with the same append-only merge as above.
const PORTFOLIO_SCHEMA_FIELDS: ConfigSchemaField[] = [{ key: 'products', block: 'products: []\n' }];

export function mergePortfolioConfigSchema(existingContent: string): { content: string; changed: boolean } {
  return appendMissingFields(existingContent, PORTFOLIO_SCHEMA_FIELDS);
}

// bet-023 — integrations.spec_framework is nested under `integrations:` rather than a
// top-level key, and its default depends on the project's existing openspec state, so it
// can't reuse the static CONFIG_SCHEMA_FIELDS table above. Handled as its own one-off per
// the bet's design (falls back to a minimal merge rather than depending on the generic
// top-level mechanism, which doesn't support nested keys or computed defaults).
export function readSpecFramework(content: string): string | null {
  const match = content.match(/^\s*spec_framework:\s*(\S+)/m);
  return match ? match[1] : null;
}

// BET-096 / PDR-005 — native specs are the default; OpenSpec only when the config already enables it.
export function deriveDefaultSpecFramework(content: string): string {
  return /^\s*openspec:\n\s*enabled:\s*true/m.test(content) ? 'openspec' : 'native';
}

export function mergeSpecFramework(existingContent: string, framework: string): { content: string; changed: boolean } {
  if (readSpecFramework(existingContent)) return { content: existingContent, changed: false };

  const lines = existingContent.split('\n');
  const integrationsIndex = lines.findIndex((line) => line === 'integrations:');
  if (integrationsIndex === -1) {
    const separator = existingContent.endsWith('\n') ? '' : '\n';
    return { content: existingContent + separator + `integrations:\n  spec_framework: ${framework}\n`, changed: true };
  }
  lines.splice(integrationsIndex + 1, 0, `  spec_framework: ${framework}`);
  return { content: lines.join('\n'), changed: true };
}

// ─── BET-085 — raw-text edits used by `oprim init` ───────────────────────

const isTopLevel = (line: string): boolean => /^[A-Za-z_][\w-]*:/.test(line);

/** Removes a top-level key and its indented children (e.g. the dropped `okf:` block). */
export function removeTopLevelKey(content: string, key: string): { content: string; changed: boolean } {
  const lines = content.split('\n');
  const start = lines.findIndex((l) => l.startsWith(`${key}:`));
  if (start === -1) return { content, changed: false };
  let end = start + 1;
  while (end < lines.length && (lines[end].startsWith(' ') || lines[end].trim() === '')) end++;
  // Keep blank lines that separate the next block (and the file's trailing newline).
  while (end > start + 1 && lines[end - 1].trim() === '') end--;
  lines.splice(start, end - start);
  return { content: lines.join('\n'), changed: true };
}

/**
 * BET-103 — sets `specs.layout: modules`, touching only the lines it needs. Throws when the result
 * doesn't read back as `modules` (e.g. a `specs:` that isn't a map), so nothing wrong is written.
 */
export function setModulesLayout(content: string): { content: string; changed: boolean } {
  if (parseSpecLayout(content) === 'modules') return { content, changed: false };
  const lines = content.split('\n');
  const start = lines.findIndex((l) => /^specs:/.test(l));

  if (start === -1) {
    lines.splice(0, lines.length, ...`${content}${content === '' || content.endsWith('\n') ? '' : '\n'}specs:\n  layout: modules\n`.split('\n'));
  } else if (/^specs:\s*(#.*)?$/.test(lines[start]!)) {
    let child = -1;
    let layout = -1;
    for (let i = start + 1; i < lines.length && !isTopLevel(lines[i]!); i++) {
      if (child === -1 && /^\s+[^\s#]/.test(lines[i]!)) child = i;
      if (/^\s+layout:/.test(lines[i]!)) layout = i;
    }
    if (layout !== -1) lines[layout] = lines[layout]!.replace(/^(\s+layout:)\s*[^\s#]*/, '$1 modules');
    else lines.splice(start + 1, 0, `${child === -1 ? '  ' : lines[child]!.match(/^\s+/)![0]}layout: modules`);
  } else {
    lines[start] = lines[start]!.replace(/^specs:\s*\{\s*\}/, 'specs:\n  layout: modules').replace(/(\{.*?\blayout:\s*)[^\s,}]+/, '$1modules');
  }

  const next = lines.join('\n');
  if (parseSpecLayout(next) !== 'modules') {
    throw new Error("could not set specs.layout in oprim/config.yaml — add 'specs:' with 'layout: modules' by hand");
  }
  return { content: next, changed: true };
}

/** `sequencing.wip_limits.<field>` as written in the raw text, or undefined. */
export function readWipLimit(content: string, field: 'now' | 'portfolio_now'): number | undefined {
  const lines = content.split('\n');
  const seq = lines.findIndex((l) => /^sequencing:\s*$/.test(l));
  if (seq === -1) return undefined;
  let inWip = false;
  for (let i = seq + 1; i < lines.length && !isTopLevel(lines[i]); i++) {
    if (/^ {2}wip_limits:\s*$/.test(lines[i])) {
      inWip = true;
      continue;
    }
    if (/^ {2}\S/.test(lines[i])) inWip = false;
    const m = inWip ? lines[i].match(new RegExp(`^ {4}${field}:\\s*(\\d+)\\s*$`)) : null;
    if (m) return parseInt(m[1], 10);
  }
  return undefined;
}

/**
 * Sets `sequencing.wip_limits.<field>: <value>` by editing only the lines it needs, creating the
 * `sequencing:` / `wip_limits:` parents when missing. Untouched lines are never reformatted.
 */
export function setWipLimit(
  content: string,
  field: 'now' | 'portfolio_now',
  value: number
): { content: string; changed: boolean } {
  if (readWipLimit(content, field) === value) return { content, changed: false };
  const lines = content.split('\n');
  const seq = lines.findIndex((l) => /^sequencing:\s*$/.test(l));
  if (seq === -1) {
    const separator = content.endsWith('\n') || content === '' ? '' : '\n';
    return { content: content + separator + `sequencing:\n  wip_limits:\n    ${field}: ${value}\n`, changed: true };
  }
  let seqEnd = seq + 1;
  while (seqEnd < lines.length && !isTopLevel(lines[seqEnd])) seqEnd++;
  const wip = lines.slice(seq + 1, seqEnd).findIndex((l) => /^ {2}wip_limits:\s*$/.test(l));
  if (wip === -1) {
    lines.splice(seq + 1, 0, '  wip_limits:', `    ${field}: ${value}`);
    return { content: lines.join('\n'), changed: true };
  }
  const wipLine = seq + 1 + wip;
  let wipEnd = wipLine + 1;
  while (wipEnd < seqEnd && /^ {4}/.test(lines[wipEnd])) wipEnd++;
  const fieldLine = lines.slice(wipLine + 1, wipEnd).findIndex((l) => new RegExp(`^ {4}${field}:`).test(l));
  if (fieldLine === -1) lines.splice(wipLine + 1, 0, `    ${field}: ${value}`);
  else lines[wipLine + 1 + fieldLine] = `    ${field}: ${value}`;
  return { content: lines.join('\n'), changed: true };
}
