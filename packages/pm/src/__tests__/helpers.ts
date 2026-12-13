import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { vi } from 'vitest';
import { buildProgram } from '../program';

export interface Workspace {
  root: string;
  p: (...parts: string[]) => string;
  read: (...parts: string[]) => string;
  /** Runs `oprim-pm <args>` in this workspace. */
  run: (...args: string[]) => Promise<void>;
  setRules: (yamlBlock: string) => void;
  cleanup: () => void;
}

/** A temp dir with a minimal oprim/config.yaml (none when mode is null), console silenced. */
export function makeWorkspace(mode: 'product' | 'portfolio' | null, extraConfig = ''): Workspace {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'oprim-pm-'));
  const p = (...parts: string[]): string => path.join(root, ...parts);
  if (mode !== null) {
    fs.mkdirSync(p('oprim'), { recursive: true });
    const modeLine = mode === 'portfolio' ? 'mode: portfolio\n' : '';
    fs.writeFileSync(p('oprim', 'config.yaml'), `project:\n  name: acme\n${modeLine}rules: {}\n${extraConfig}`, 'utf-8');
  }
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  return {
    root,
    p,
    read: (...parts) => fs.readFileSync(p(...parts), 'utf-8'),
    run: async (...args) => {
      await buildProgram(() => root).exitOverride().parseAsync(args, { from: 'user' });
    },
    setRules: (yamlBlock) => {
      const config = p('oprim', 'config.yaml');
      fs.writeFileSync(config, fs.readFileSync(config, 'utf-8').replace(/^rules: \{\}$/m, yamlBlock));
    },
    cleanup: () => {
      fs.rmSync(root, { recursive: true, force: true });
      vi.restoreAllMocks();
      process.exitCode = undefined;
    },
  };
}

/** Every file under root, relative, sorted, with contents. */
export function snapshot(root: string, rel = ''): Record<string, string> {
  const out: Record<string, string> = {};
  const dir = path.join(root, rel);
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const childRel = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) Object.assign(out, snapshot(root, childRel));
    else out[childRel] = fs.readFileSync(path.join(root, childRel), 'utf-8');
  }
  return out;
}
