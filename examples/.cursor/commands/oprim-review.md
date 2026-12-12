---
name: /oprim-review
id: oprim-review
category: Workflow
description: Append a dated KPI review to a bet's Outcome section, pre-filled from its outcomes block
---

Append a KPI review entry `### YYYY-MM-DD KPI review` at the end of the `## Outcome` section of the bet's `bet.md` (open or closed bet; create the section at the end of the file if absent) — never write to `oprim/reviews/`. Read `oprim/config.yaml`'s `rules.review` — if non-empty, apply it as additional guidance and reflect it in the generated content; if empty, behavior is unchanged. Read the `outcomes:` frontmatter block for pre-fill (baseline/target); with none, use an empty table and advise the oprim-criteria skill. Check the bet's `measurements/` for `run-*.yaml` files — if found, offer the most recent run's actuals and statuses as defaults (include "Actuals from run: YYYY-MM-DD"). Otherwise ask for each metric's actual value. Status: actual >= target → hit, actual < target → missed, not provided → pending. Ask reviewer name and decision quality notes. Write the entry with the metric table, a Decision quality note and an Actions checklist (record the verdict done/killed, update PDRs, re-sequence bets); leave earlier entries and the rest of the file unchanged. Report what was appended.