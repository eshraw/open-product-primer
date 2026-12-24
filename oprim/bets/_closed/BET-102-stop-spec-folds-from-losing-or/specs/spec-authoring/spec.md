## ADDED Requirements

### Requirement: The skills SHALL describe requirement IDs and delta preambles the way the fold treats them
`oprim-how` SHALL tell the agent that a requirement ID is optional, that a requirement with one is matched by it, and that a delta may start with a title and `## Purpose` when the capability has none. The by-hand close steps in `oprim-why` SHALL give the same result as `foldDelta()`: the same matching, the same refusals, and the same dropped sections reported.

#### Scenario: Agent rewords a requirement with an ID
- **WHEN** the user asks to reword `SEA-01` through `oprim-how`
- **THEN** the agent writes one MODIFIED entry that keeps `SEA-01` and changes the rest of the header

#### Scenario: New capability
- **WHEN** `oprim-how` writes the first delta for a capability
- **THEN** the delta starts with `# <capability> Specification` and a `## Purpose` section
