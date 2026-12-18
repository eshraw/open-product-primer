import * as path from 'path';
import { resolveBetDir, betFileIn } from './bets';

/** Wraps `text` in an OSC 8 terminal hyperlink escape sequence targeting `uri`. */
export function osc8(text: string, uri: string): string {
  return `\x1b]8;;${uri}\x1b\\${text}\x1b]8;;\x1b\\`;
}

function fileUri(absPath: string): string {
  return 'file://' + encodeURI(absPath.split(path.sep).join('/'));
}

/**
 * Resolves `betIdInput` to its `bet.md` (open or closed) and returns an OSC 8 hyperlink wrapping
 * `text`. Falls back to plain `text` if the bet can't be resolved.
 */
export function hyperlinkBetEntry(projectRoot: string, betIdInput: string, text: string): string {
  const resolved = resolveBetDir(projectRoot, betIdInput);
  const file = resolved ? betFileIn(resolved.dir) : null;
  return file ? osc8(text, fileUri(file)) : text;
}
