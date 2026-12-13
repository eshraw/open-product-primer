// BET-090 — `oprim migrate` is gone; `oprim init` runs the same upgrade first. Tests of the
// upgrade steps call it directly, the way init does: a stopped upgrade means exit code 1.
import { runUpgrade } from '../../commands/upgrade';

export async function upgrade(): Promise<void> {
  if (!runUpgrade(process.cwd())) process.exitCode = 1;
}
