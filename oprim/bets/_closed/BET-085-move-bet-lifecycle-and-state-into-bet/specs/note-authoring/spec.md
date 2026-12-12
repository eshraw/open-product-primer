## ADDED Requirements

### Requirement: Every note SHALL carry minimal frontmatter
Every scaffolded note SHALL include a YAML frontmatter block with `type: note`, `title`, `tags`, and `timestamp`, and no other fields.

#### Scenario: Note frontmatter present
- **WHEN** a user scaffolds a note in any project
- **THEN** the note's frontmatter contains `type: note`, `title`, `tags`, and `timestamp`

## REMOVED Requirements

### Requirement: Notes SHALL gain an improved frontmatter tier when OKF is enabled

### Requirement: Every note SHALL carry minimal frontmatter regardless of OKF opt-in
