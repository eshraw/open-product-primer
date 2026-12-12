### Artifact reconciliation (oprim-reconcile)
Detect and fix drift across linked oprim artifacts (PDR ↔ bet, bet ↔ bet, bet ↔ spec). Never batch-applies a fix — every proposed change is confirmed individually before being written.

1. Scan every `bet.md` under `oprim/bets/` and `oprim/bets/_closed/`: check each `## Links` reference (PDRs, Notes / Related bets as BET IDs, Spec (delta), OpenSpec change); a leftover `NOTE-NNN` ID points at `oprim migrate` actually resolves to an existing file/path.
2. If `oprim/notes/`, `oprim/reviews/` or a bet `criteria.yaml` still exists, record one drift entry whose fix is `oprim migrate` (reviews and outcomes now live in `bet.md`).
3. If nothing is found, report "No drift detected" and stop.
4. Otherwise, list every drift entry, propose a specific fix per entry (e.g. remove a dangling ID from a `## Links` line), and ask "Apply this fix? (y/N)" one item at a time — apply only confirmed fixes.
5. Report how many drift entries were found, fixed, and left unresolved.
