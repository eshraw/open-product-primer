---
name: /oprim-criteria
id: oprim-criteria
category: Workflow
description: Create or append to a bet's outcomes block (measurement contract) in bet.md frontmatter
---

Add metrics to the `outcomes:` block in the frontmatter of `oprim/bets/BET-NNN-<slug>/bet.md` (the bet's measurement contract) — never write a `criteria.yaml`. Verify the bet is open under `oprim/bets/` (if not found, stop and advise the oprim-bet skill). Gather: metric ID, name, baseline, target, timeframe, launch date, segment. Ask source type (amplitude or bigquery). Amplitude: event, aggregation, denominator_event. BigQuery: table, metric_column, filter, aggregation, denominator_query. Each entry: `id`, `name`, `baseline`, `target`, `timeframe`, `launch_date`, `source: { type, definition }`, `segment`. If `outcomes:` exists: append (never overwrite prior entries); if not: add it after the existing keys. Change no other frontmatter key and nothing below the frontmatter. Ask if adding more metrics. Report what was created.