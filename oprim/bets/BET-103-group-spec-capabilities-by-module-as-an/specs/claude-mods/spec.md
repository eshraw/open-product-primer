## ADDED Requirements

### Requirement: The spec-delta mods SHALL recognise a delta inside a module
`spec-delta-drift-interceptor` and `cross-bet-conflict-live-check` SHALL run on writes to a bet's `specs/<module>/<capability>/spec.md` as well as `specs/<capability>/spec.md`, and SHALL report only findings for that exact capability.

#### Scenario: Conflict in a module capability
- **GIVEN** the modules layout, and two open bets that modify the same requirement in `search/ranking`
- **WHEN** one bet's `specs/search/ranking/spec.md` is written with the conflict mod installed
- **THEN** the notice names the other bet and `search/ranking`

#### Scenario: Same name in another module
- **GIVEN** drift in `export/ranking` only
- **WHEN** a bet's `specs/search/ranking/spec.md` is written with the drift mod installed
- **THEN** nothing is shown
