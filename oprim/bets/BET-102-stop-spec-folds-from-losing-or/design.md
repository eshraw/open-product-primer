# BET-102 design: folds that don't lose or duplicate content

Invariants touched: INV-SPECFMT-02 (reworded), INV-SPECFMT-04 (new), INV-SPECFMT-05 (new). Checked and kept: INV-SPECFMT-01, INV-SPECFMT-03, INV-VALIDATE-01, INV-MCP-01, INV-MCP-02, INV-MCP-03, INV-SKILLS-02, INV-SKILLS-03

## Approach
Everything goes through `lib/spec-delta.ts`. Two changes there fix most of the problems:

1. **One identity.** `blockKey()` returns the ID for a requirement that starts with one, as it already does for invariants. Drift, conflict and duplicate checks call it instead of comparing headers themselves (`validate-checks.ts` has its own `normalizeHeader()` today).
2. **One delta reader.** A new `readDelta()` splits the whole delta into preamble, ADDED/MODIFIED/REMOVED blocks, extra sections, text above a section's first block, and unplaced headers. `extractSection()` finds only the first matching heading and ignores the rest, which is how content disappears today.

`foldDelta()` then has three outcomes for any piece of content: fold it, name it in a note, or refuse.

## Key decisions
1. **IDs are detected, not configured.** The pattern is `^[A-Z][A-Z0-9]*(-[A-Z0-9]+)*-\d{2,}`, followed by whitespace, `:` or the end. `UTF-8` doesn't match. `ISO-8601` and `SHA-256` do.
2. **A false match can't lose a requirement.** It shows up as a refused fold and a `validate` failure, fixed by rewording ("The SHA-256 …"). If this happens in practice, the bet's kill criterion makes the pattern opt-in.
3. **No separate "exact header first" step.** The bet describes exact header, then ID. Because a file with a duplicate ID is refused, at most one block can ever match, so comparing identities gives the same result.
4. **Duplicates refuse instead of resolving.** Today `readCurrentTruth()` keeps the later block, and the next fold writes the file without the earlier one. That stays for legacy files only, compared by header text for requirements, because there ADDED followed by MODIFIED really is one requirement. Repairing a canonical duplicate is a hand edit: a delta can't say which copy it means.
5. **Unmatched MODIFIED/REMOVED blocks the close.** The `mcp-server` spec already says so, but `planCloseBet()` only does it when the capability has no spec. `foldDelta()` keeps its notes and also returns `unmatched`; close turns those into problems, and `--diff` exits non-zero. This is a visible change: a close that used to warn now refuses.
6. **Preamble is all or nothing.** A capability with any preamble keeps all of it. One with a title but no Purpose doesn't gain the delta's Purpose; it gets a note. Merging section by section would need rules for order and near-matches.
7. **INV-SPECFMT-02 is reworded.** Its statement says a file without invariants folds to "exactly the output it had before invariants existed". Taking a missing preamble changes that output for reasons unrelated to invariants. The new wording states the rule's own elaboration: no `## Invariants` heading without invariants. This allows more than the literal text did, so it follows PDR-004, and the reason is in `bet.md`.
8. **INV-SPECFMT-01 stays.** An empty preamble holds nothing to drop, so filling it keeps the rule.

## Alternatives considered
- **Opt-in ID pattern in `oprim/config.yaml`**: rejected for now; it would also have to be passed into every fold and check.
- **Refuse on any extra section in a delta**: rejected; open questions in a delta are normal, and a note is enough.
- **Append extra sections to an existing capability**: rejected; every bet's open questions would pile up in current truth.

## Risks
- **New required failures for existing workspaces.** One with a duplicate header passes `validate` today and fails after upgrading. This repo has none in its 73 specs. The failure replaces a silent loss, and the release notes must mention it.
- **Adding an ID to an existing requirement** is not a MODIFY, since the identity changes. It needs REMOVED + ADDED, or a hand edit. The skill text says so.
- **`## ` lines inside a fenced code block** are still read as headings. In a delta that content now gets a note instead of vanishing. Proper fence handling is out of scope.
- **The Claude mods parse check names.** Conflict and drift names keep their format, so the mods need no change.
