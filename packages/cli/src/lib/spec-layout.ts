// BET-103 — where capability specs live. The single reader of `specs.layout` in oprim/config.yaml,
// and the single listing of capability folders: nothing else scans a specs/ directory.
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import type { Check } from './integrity';

export type SpecLayout = 'flat' | 'modules';
export const SPEC_LAYOUTS: readonly SpecLayout[] = ['flat', 'modules'];

/** Holds invariants for the whole workspace, or for a module when nested in one. */
const SYSTEM = '_system';

export interface Capability {
  /** Folder path below `specs/`, always with `/`: `ranking`, or `search/ranking` in a module. */
  name: string;
  /** Absolute path of its `spec.md`. */
  file: string;
}

export interface LayoutProblem {
  /** The offending path below `specs/`. */
  path: string;
  reason: string;
  note: string;
}

export interface CapabilityListing {
  capabilities: Capability[];
  problems: LayoutProblem[];
}

/** `specs.layout` as written, or null when absent. A `specs:` that is not a map is returned as text. */
export function parseSpecLayout(configContent: string): string | null {
  let specs: unknown;
  try {
    specs = (yaml.load(configContent) as Record<string, unknown> | null)?.specs;
  } catch {
    return null;
  }
  if (specs === undefined || specs === null) return null;
  if (typeof specs !== 'object') return String(specs);
  const layout = (specs as Record<string, unknown>).layout;
  return layout === undefined || layout === null ? null : String(layout);
}

function readRawSpecLayout(projectRoot: string): string | null {
  const configPath = path.join(projectRoot, 'oprim', 'config.yaml');
  return fs.existsSync(configPath) ? parseSpecLayout(fs.readFileSync(configPath, 'utf-8')) : null;
}

/** True when the config sets a layout, valid or not. */
export function hasSpecLayout(projectRoot: string): boolean {
  return readRawSpecLayout(projectRoot) !== null;
}

/** An absent or unknown value is `flat`; checkSpecLayout() reports an unknown one. */
export function readSpecLayout(projectRoot: string): SpecLayout {
  return readRawSpecLayout(projectRoot) === 'modules' ? 'modules' : 'flat';
}

/** Folder segments of every `spec.md` at or below `dir`. */
function findSpecFolders(dir: string, segments: string[] = []): string[][] {
  const found: string[][] = [];
  if (fs.statSync(path.join(dir, 'spec.md'), { throwIfNoEntry: false })?.isFile()) found.push(segments);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) found.push(...findSpecFolders(path.join(dir, entry.name), [...segments, entry.name]));
  }
  return found;
}

const bothProblem = (folder: string): LayoutProblem => ({
  path: folder,
  reason: 'is both a capability (it has a spec.md) and a module (its subfolders do)',
  note: `Move ${folder}/spec.md into its own folder, e.g. ${folder}/<capability>/spec.md, or ${folder}/_system/spec.md for module-wide invariants`,
});

/**
 * Every capability in a `specs/` directory (current truth, or a bet's deltas), sorted by name. Each
 * `spec.md` is listed, reported in `problems`, or both — never skipped (INV-SPECDIR-01).
 */
export function listCapabilities(specsDir: string, layout: SpecLayout): CapabilityListing {
  if (!fs.existsSync(specsDir)) return { capabilities: [], problems: [] };
  const capabilities: Capability[] = [];
  const problems: LayoutProblem[] = [];
  const folders = findSpecFolders(specsDir).map((segments) => ({ segments, name: segments.join('/') }));
  folders.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const names = new Set(folders.map((f) => f.name));
  const both = new Set<string>();

  for (const { segments, name } of folders) {
    const file = path.join(specsDir, ...segments, 'spec.md');
    const report = (reason: string, note: string): void => void problems.push({ path: name ? `${name}/spec.md` : 'spec.md', reason, note });

    if (segments.length === 0) {
      report('is not inside a capability folder', 'Move it to specs/<capability>/spec.md');
    } else if (segments.length > 1 && layout === 'flat') {
      report(
        'is nested, but the spec layout is flat',
        "Run 'oprim update --modules' to allow specs/<module>/<capability>/spec.md, or move it to specs/<capability>/spec.md"
      );
    } else if (segments.length > 2) {
      report('is nested too deep', 'A module holds capabilities directly: specs/<module>/<capability>/spec.md');
    } else if (segments.length === 2 && segments[0] === SYSTEM) {
      report('uses _system as a module', '_system holds invariants in specs/_system/spec.md, or in specs/<module>/_system/spec.md');
    } else {
      capabilities.push({ name, file });
      if (segments.length === 2 && names.has(segments[0]!) && !both.has(segments[0]!)) {
        both.add(segments[0]!);
        problems.push(bothProblem(segments[0]!));
      }
    }
  }
  return { capabilities, problems };
}

/** Current truth's capabilities, `oprim/specs/`. */
export function listCurrentTruth(projectRoot: string): CapabilityListing {
  return listCapabilities(path.join(projectRoot, 'oprim', 'specs'), readSpecLayout(projectRoot));
}

/** Where a capability's current truth is, whether or not it exists yet. */
export function currentTruthPath(projectRoot: string, capability: string): string {
  return path.join(projectRoot, 'oprim', 'specs', ...capability.split('/'), 'spec.md');
}

/** The problem with folding a capability into current truth, when that would make a folder both. */
function placementProblem(name: string, truth: ReadonlySet<string>): LayoutProblem | null {
  const slash = name.indexOf('/');
  const folder = slash === -1 ? name : name.slice(0, slash);
  const clash = slash === -1 ? [...truth].some((t) => t.startsWith(`${name}/`)) : truth.has(folder);
  if (!clash) return null;
  const [is, not] = slash === -1 ? ['module', 'capability'] : ['capability', 'module'];
  return {
    path: `${name}/spec.md`,
    reason: `treats ${folder} as a ${not}, but oprim/specs/${folder}/ is a ${is}`,
    note: 'Move the delta to match oprim/specs/, or move the existing spec first',
  };
}

/** A bet's deltas, with every reason they can't be folded where they are. */
export function listBetDeltas(projectRoot: string, betDir: string): CapabilityListing {
  const { capabilities, problems } = listCapabilities(path.join(betDir, 'specs'), readSpecLayout(projectRoot));
  const truth = new Set(listCurrentTruth(projectRoot).capabilities.map((c) => c.name));
  const misplaced = capabilities.map((c) => placementProblem(c.name, truth)).filter((p): p is LayoutProblem => p !== null);
  return { capabilities, problems: [...problems, ...misplaced] };
}

/** Required failures: an unknown `specs.layout`, and every spec that is not where the layout allows. */
export function checkSpecLayout(projectRoot: string, openBets: { id: string; dir: string }[], checks: Check[]): void {
  const raw = readRawSpecLayout(projectRoot);
  if (raw !== null && !(SPEC_LAYOUTS as readonly string[]).includes(raw)) {
    checks.push({
      name: `config: unknown specs.layout "${raw}" (expected ${SPEC_LAYOUTS.join(' | ')})`,
      pass: false,
      note: 'Fix specs.layout in oprim/config.yaml, or remove it for the flat layout',
      required: true,
    });
  }
  for (const p of listCurrentTruth(projectRoot).problems) {
    checks.push({ name: `spec: oprim/specs/${p.path} ${p.reason}`, pass: false, note: p.note, required: true });
  }
  for (const bet of openBets) {
    for (const p of listBetDeltas(projectRoot, bet.dir).problems) {
      checks.push({ name: `spec-delta: ${bet.id}'s specs/${p.path} ${p.reason}`, pass: false, note: p.note, required: true });
    }
  }
}
