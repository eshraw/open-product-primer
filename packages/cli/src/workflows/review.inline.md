### KPI review (oprim-review)
Append a dated KPI review entry under the `## Outcome` section of the bet's `bet.md` (open or closed). Never write to `oprim/reviews/`.

1. Ask which bet (e.g. BET-042) and find it in `oprim/bets/` or `oprim/bets/_closed/`.
1b. Read `oprim/config.yaml`'s `rules.review` — if non-empty, apply it as additional guidance and reflect it in the generated content; if empty, behavior is unchanged.
2. Read the `outcomes:` frontmatter block for pre-fill (none → empty table; advise the `oprim-criteria` skill). Check the bet's `measurements/` for `run-*.yaml` — offer the most recent run's actuals as defaults.
3. Otherwise ask for each metric's actual value.
4. Status: actual >= target → hit; actual < target → missed; not provided → pending.
5. Ask reviewer name and decision quality notes.
6. Append `### YYYY-MM-DD KPI review` (reviewer, metric table, `#### Decision quality`, `#### Actions` checklist: record the verdict done/killed, update PDRs, re-sequence bets) at the end of `## Outcome` (create the section at the end of the file if absent). Leave earlier entries and the rest of the file unchanged.
7. Report what was appended.