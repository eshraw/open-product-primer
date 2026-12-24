## MODIFIED Requirements

### Requirement: README SHALL use the correct package name in all install commands
Every install command in the README SHALL reference the `oprim` package (not the pre-4.0 `@open-product-primer/cli`). No variant of the package name appearing in the README SHALL contain a typo.

#### Scenario: Developer copies the install command
- **WHEN** a developer copies the npm install command from the README
- **THEN** the command installs the correct package without a 404 or "package not found" error

### Requirement: README SHALL use `oprim` as the primary command alias
All CLI usage examples in the README SHALL use `oprim` as the canonical command. The CLI ships no other command name.

#### Scenario: Developer follows the quickstart
- **WHEN** a developer follows the README quickstart step by step
- **THEN** every command they run uses the `oprim` alias and succeeds without alias-not-found errors
