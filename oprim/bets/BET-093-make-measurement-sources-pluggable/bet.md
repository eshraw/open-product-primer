---
status: decided
lane: later
rank: 60
blocked_by: [BET-086]
---
# Decision: BET-093 Make measurement sources pluggable
<!-- Naming tip: verb + object [for context] — e.g. "Improve bet naming for scannability" not "Naming" -->

## Status
- Date: 2026-12-12
- Owner: Eshane Rawat
- Review date: 2027-04-01

## Door type
- [x] 2-way door (reversible — safe to try, easy to undo)
- [ ] 1-way door (hard to reverse — requires higher confidence before committing)

## Risk profile
- **Value risk**: Low — every user pays for the BigQuery dependency today.
- **Usability risk**: Low — `outcomes[].source` picks the adapter.
- **Feasibility risk**: Low — adapters wrap existing `lib/measure.ts` code.
- **Business viability risk**: Low — no revenue impact.

## Why now
- `@google-cloud/bigquery` is a hard dependency for every user, and Databricks is pending (BET-082).
- Scope: measurement adapters as optional dependencies or plugins (amplitude, bigquery, databricks). `outcomes[].source` picks the adapter. The agent may run queries through its own MCP connectors instead. Absorbs BET-082.

## Alternatives considered
- Add Databricks as another hard dependency — rejected: makes the core install heavier for everyone.

## Expected outcomes
- Cloud SDKs in core dependencies: 1 (`@google-cloud/bigquery`) → 0.

## Kill criteria / rollback trigger
- n/a.

## Links
- PDRs: PDR-002, PDR-003
- OpenSpec change: <to be filled when promoted>

## Notes
- Blocked by BET-086.
