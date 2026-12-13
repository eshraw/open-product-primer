## MODIFIED Requirements

### Requirement: Sequencing board output SHALL render each bet entry as a clickable file hyperlink
`oprim status` SHALL emit each bet entry on the board and in `EXPLORING` as an OSC 8 terminal hyperlink pointing at that bet's `bet.md` when stdout is a terminal, so a terminal that supports OSC 8 (e.g. iTerm2, VS Code's integrated terminal) can open the file on click. When stdout is not a terminal (piped or redirected), the entry SHALL be plain text with no escape sequence. `bet.md` frontmatter SHALL remain plain data: the hyperlink is applied only at render time.

#### Scenario: Bet entry rendered as clickable link
- **GIVEN** stdout is an OSC-8-capable terminal
- **WHEN** the board is rendered via `oprim status`
- **THEN** each bet entry is wrapped in an OSC 8 hyperlink targeting its `bet.md` path

#### Scenario: Piped output is plain text
- **WHEN** a user runs `oprim status | grep BET-015`
- **THEN** the matched line contains `BET-015` and its title with no escape sequence

#### Scenario: Non-OSC-8 terminal falls back gracefully
- **GIVEN** a terminal without OSC 8 support
- **WHEN** the board is rendered
- **THEN** the bet entry text still displays normally, with the unsupported escape sequence ignored by the terminal
