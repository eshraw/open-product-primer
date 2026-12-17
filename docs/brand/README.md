# The oprim brand

**Your agent knows how. Teach it why.**

oprim puts the why of a product in the repo, next to the code: the bet, the reason it matters now, and what would make you stop. Your coding agent reads it before it builds and keeps it up to date after.

This brand is a draft for v4.0. It is built on how its maker works as a product person: write it down, show the real thing, say no kindly, and be the first user of what you ship.

## Principles

1. **Write it down.** A decision nobody wrote down is a rumour. oprim reads like a well-made product memo: short paragraphs, clear headings, generous margins. It looks calm and legible, built from two shapes.
2. **Show the real thing.** Every page leads with real output: the board in a terminal, an agent writing a bet. Explanation comes second. Annotations look like a soft highlighter on a screenshot (`bowl-soft`).
3. **Candid and kind.** The tool asks the hard question, gently. It says no when a bet has no way to fail, and it treats a kill as a good call, not a failure.
4. **Agent-neutral.** oprim works with Claude Code, Cursor, Codex, Gemini and the rest, so it wears no vendor's colours. No cream, no terracotta, no gradients. Cool neutrals, teal and violet are oprim's own.
5. **Built with itself.** oprim is made with oprim. Every v4 change is a real bet in the repo, done or killed. That is the proof, so show it.

## Content fundamentals

- Concise and concrete. Respect the reader's bandwidth: one idea per paragraph, three sentences at most.
- No jargon and no acronyms in brand copy. Say "decision record", not PDR; "outcome", not KPI; "room in Now", not WIP limit. Commands and file names keep their real spelling.
- Lowercase `oprim`, always, including at the start of a sentence where it can be avoided by rephrasing.
- Plain verbs: decide, sequence, spec, build, close, measure.
- No exclamation marks, no emoji, no hype words ("revolutionary", "supercharge", "10x").

The CLI voice and the README layout are further down this page.

## Visual foundations

### Stem and bowl: the shape language

Everything comes from the pilcrow in the logo, which is two shapes: a **stem** (a straight bar) and a **bowl** (a round). Together they are the brand's duality: the decision and the thought behind it, the how and the why.

- **Stems are straight.** Rules, bars, progress tracks, code frames, tables, the board's lanes. Square ends, `radius-none` or `radius-sm`, coloured `stem` teal or `ink`.
- **Bowls are round.** Buttons as pills, badges, avatars, status dots, quotes, illustrations as discs and half-discs. `radius-full`, coloured `bowl` violet.
- **Compose them in rhythm.** Bar then round, like letters in a line. A stem beside a half-disc is the brand's signature motif. Avoid rectangles of flat colour standing alone: a block is either a bar or it carries a round.

### Colour

- **Ground.** `paper` is a quiet cool grey-white in Daylight and a deep slate in Terminal. `paper-raised` cards sit on it with a soft `lift`.
- **Two accents with jobs.** `stem` teal is for structure and action: links, buttons, the cursor. `bowl` violet is for thought: the why, quotes, the logo's bowl. Use teal for text, violet for shapes and large type.
- **The highlighter is soft.** `bowl-soft` is a pale violet tint behind ink text (`on-bowl-soft`). It reads easily in both themes. Use one or two marks per screenshot.
- **The terminal is always dark.** `deep` is the surface for code and CLI screenshots in both themes, with `on-deep` text.
- **Status is earned.** `done` and `killed` appear only on closed bets. `killed` is not an error colour. Errors in copy are plain ink with a clear next step.

### Type, depth and spacing

- **Type.** Space Grotesk for display and headings (its letters are stems and bowls too), Inter for reading, JetBrains Mono for anything people type or the tool prints. All from Google Fonts. Headlines are sentence case.
- **Depth.** Soft, short shadows (`lift`, `lift-lg`) on cards and the hero screenshot. No hard offsets, no glows.
- **Spacing.** An 8px rhythm; sections breathe at `space-10`.

## Logo

The wordmark is **oprim** with its p drawn as a mirrored pilcrow (⁋, the paragraph sign turned to face right) with a violet `bowl`, an ink stem and a teal `stem` cursor. It reads as "oprim" and says "the why, being written". The pilcrow alone is the small mark. In running text, commands and URLs the name stays `oprim`. Files are in [`logo/`](logo/). This is a concept, ready to hand to a designer.

## Iconography

Few icons. Prefer words and real screenshots. Where an icon is needed, use a 1.5px line icon in `ink` or `currentColor`, square caps, no fills.

## Signature moments

- **The kill line.** Kill criteria are what make oprim different, so give them pride of place: on the site, in the README's first example, and in the CLI.
- **The board.** `oprim status` is the product's face. Screenshot it, annotate it, put it above the fold.
- **The bet counter.** "Built with itself: 87 bets, 12 killed" (the count in December 2026). Compute it from the repo; never hard-code it.

## Files

| File | Use |
| --- | --- |
| [`logo/oprim-wordmark.svg`](logo/oprim-wordmark.svg) | Primary logo, on light backgrounds |
| [`logo/oprim-wordmark-dark.svg`](logo/oprim-wordmark-dark.svg) | Primary logo, on dark backgrounds |
| [`logo/oprim-wordmark-mono.svg`](logo/oprim-wordmark-mono.svg) | Single ink (`currentColor`), for inline SVG |
| [`logo/oprim-mark.svg`](logo/oprim-mark.svg), [`logo/oprim-mark-mono.svg`](logo/oprim-mark-mono.svg) | The pilcrow alone, for avatars and anywhere under 80px wide |
| [`logo/favicon.svg`](logo/favicon.svg) | Favicon; follows the system light or dark theme |
| [`tokens.css`](tokens.css) | Colours, shadows, spacing, radii and type as CSS variables (`--oprim-<token>`), light and dark |
| [`tokens.json`](tokens.json) | The same tokens as data, for tools |

The logo letters are a constructed geometric draft (6-unit stroke on a 32-unit x-height). The pilcrow is mirrored so its bowl faces right like a p, sits on the x-height and drops to the descender. In running text, commands and URLs the name is always `oprim`.

## Tokens at a glance

| Token | Daylight | Terminal | Job |
| --- | --- | --- | --- |
| `paper` | `#f4f6f6` | `#0f1416` | Page ground |
| `ink` | `#10181b` | `#e6eeef` | Text |
| `stem` | `#0a7470` | `#4cc9bd` | Teal: structure, links, buttons, the cursor |
| `bowl` | `#5b4bc4` | `#a99cf5` | Violet: the why, quotes, rounds |
| `bowl-soft` | `#e7e1ff` | `#3a3175` | The highlighter, behind ink text |
| `deep` | `#10181b` | `#1c272b` | Terminal surface, dark in both themes |
| `done` / `killed` | `#1d7a4f` / `#c4312b` | `#5fcf98` / `#ff8a80` | Closed bets only |

Every text pair passes WCAG AA (4.5:1) in both themes.

## Voice and the CLI

oprim speaks like a trusted senior colleague in a review: brief, honest, warm, and on your side. Radical candor: care personally, challenge directly.

### Rules

- Ask, don't scold. A missing kill criterion is a question, not an error.
- Say what is true, then the next step. One line each.
- Celebrate kills as much as wins. Stopping on evidence is the job.
- Never guilt, never hype, never exclaim.

### In the terminal

```text
$ oprim validate
BET-104 has no kill criterion.
  What would make you stop? Add it under "Kill criteria" and run this again.

$ oprim status
Now has room for one more. BET-099 is next and nothing blocks it.

$ (closing a bet as killed)
BET-097 killed. Good call: you stopped before it cost more.
  The why stays in bets/_closed/ so nobody has to relearn it.

$ oprim init
Ready. Ask your agent: "Create a bet for …"
```

### Do and don't

| Do | Don't |
| --- | --- |
| "This bet has no way to fail yet." | "ERROR: kill_criteria missing" |
| "Killed. Good call." | "Bet failed." |
| "Decision record" | "PDR" |
| "Your agent reads this before it builds." | "AI-powered product intelligence" |

## README and launch layout

Show the real thing first, then explain it in as few words as it takes.

### The repo README, top to bottom

1. The mark and wordmark, then the headline: **Your agent knows how. Teach it why.**
2. One sentence: what oprim is and where it lives (the repo).
3. **A real screenshot or short recording**: an agent writing a bet with its kill criterion, then `oprim status`. Mat it on `paper-raised` with `radius-lg` and the `lift-lg` shadow, and add one or two soft `bowl-soft` highlights on the kill line and the board.
4. Install in three lines.
5. "Your first bet": the prompt, then the file it writes.
6. The loop, in plain verbs.
7. **Built with itself**: the live bet count and a link to `oprim/bets/`.

### Launch post pattern

- Open with the problem in one line: "Nobody wrote down why we're building this."
- One annotated screenshot.
- One real bet from the repo, including a killed one.
- Close with the install line.

### Screenshot rules

- Real output only, never mocked.
- Terminal on `deep`, set in JetBrains Mono, whatever the page theme.
- One or two `bowl-soft` highlights per image, nothing more.
- Decorate with stems and bowls (a bar and a half-disc), never with rectangles of flat colour.
