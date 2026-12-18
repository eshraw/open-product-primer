// BET-093 — load an optional peer dependency (a warehouse SDK) only when a metric needs it
// (INV-MEASURE-01). The project root is searched first: under `npx oprim` the CLI runs from npm's
// cache, where a package the user installed in their project is not visible to a plain require.
import * as path from 'path';
import { createRequire } from 'module';

function requirers(projectRoot: string): NodeRequire[] {
  return [createRequire(path.join(projectRoot, 'package.json')), createRequire(__filename)];
}

/** The package's module, or `null` when it is installed neither in the project nor beside the CLI. */
export function loadOptionalPackage(pkg: string, projectRoot: string): unknown | null {
  for (const req of requirers(projectRoot)) {
    let resolved: string;
    try {
      resolved = req.resolve(pkg);
    } catch {
      continue;
    }
    return req(resolved);
  }
  return null;
}

export function isOptionalPackageInstalled(pkg: string, projectRoot: string): boolean {
  return requirers(projectRoot).some((req) => {
    try {
      req.resolve(pkg);
      return true;
    } catch {
      return false;
    }
  });
}

export function installHint(pkg: string): string {
  return `npm i -D ${pkg}`;
}
