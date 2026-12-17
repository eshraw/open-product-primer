---
status: killed
blocked_by: []
---
# Decision: BET-100 Make the bet in sequence.yaml clickable to open the file in my IDE directly
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-08-11
- Owner: <name>

## Why now
sequence.yaml is plain YAML — there's no native way to make an `id`/`title` pair "clickable". But bets already live at a predictable path (`oprim/bets/pending/BET-NNN-<slug>/bet-decision.md`). Tooling that renders the sequence board (e.g. `oprim doctor`/`oprim validate` output, or a future `oprim sequence show`) could emit that path as an OSC 8 terminal hyperlink or a `file://` URI next to each entry, so clicking it in a terminal that supports OSC 8 (iTerm2, VS Code's integrated terminal, etc.) opens the bet file directly in the IDE. This is a rendering/tooling change, not a change to the YAML data itself — sequence.yaml stays plain data.

## Alternatives considered
- <alternative + reason>

## Expected outcomes
- <metric: baseline -> target in timeframe>

## Kill criteria / rollback trigger
- <condition and action>

## Links
- Related bets: BET-047
- OpenSpec change: <to be filled when promoted>

## Notes
- Migrated from NOTE-004 by oprim migrate (BET-086).
- Tags: usability

## Outcome
### 2026-12-17 Decision
- Killed: the premise is gone. BET-085 removed `sequence.yaml`, and BET-090 already made `oprim status` bet rows OSC 8 links to their `bet.md` when stdout is a TTY, which is the outcome this idea asked for.
