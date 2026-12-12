### Criteria authoring (oprim-criteria)
Create or append to the `outcomes:` block in the frontmatter of `oprim/bets/BET-NNN-<slug>/bet.md` (the bet's measurement contract). Never write a `criteria.yaml`.

1. Ask which bet (e.g. BET-042). Verify it is open under `oprim/bets/` — if not found, stop and advise the `oprim-bet` skill.
<!-- oprim:portfolio:start -->
1b. Before drafting any criteria content, ask 2–3 questions about the assumptions it rests on and wait for the answers (skip if `rules.criteria.ask_first` is false).
<!-- oprim:portfolio:end -->
2. Gather: metric ID (snake_case), name, baseline, target, timeframe, launch date, segment.
3. Ask source type (amplitude / bigquery).
   - Amplitude: event, aggregation (unique_users/event_count/property_sum), denominator_event.
   - BigQuery: table, metric_column, filter, aggregation, denominator_query.
4. Entry keys: `id`, `name`, `baseline`, `target`, `timeframe`, `launch_date`, `source: { type, definition }`, `segment`. If `outcomes:` exists, append to it (never overwrite prior entries); if not, add it after the existing frontmatter keys. Change no other key and nothing below the frontmatter.
5. Ask if adding more metrics.
6. Report what was created.