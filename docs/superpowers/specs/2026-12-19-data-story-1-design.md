# Data Story 1, "Who do we hear from?" - design

_2026-12-19. Pre-freeze item (iv), part 1 (Story 2 follows only if time allows). Curator decisions: Story 1 first, Story 2 only if there is time; phone-first; every figure derived from the data._

## Intent
Add the second long-form story to Explore > Stories: who narrates songs about animals (a point of view, one per song) and how the narrator changes the sound and the emotion. It is written by the analysis project; this project makes it render live from the database. The curator reads and edits the story text as a Markdown file; the figures in the prose and the charts come from the same functions, so they cannot disagree.

**Source material (the binding brief):** `docs/MAIN_PROJECT_STORY_WHO_DO_WE_HEAR_FROM_HANDOFF.md` (story draft, token and chart payload spec, verification list) and the data-free layout reference `docs/story1_who_do_we_hear_from_template.html` (match its layout and palette, never copy its data). `docs/DATA_STORIES_GUIDE.md` rules apply. The handoff's figures are a 10 December snapshot; nothing is typed, all are recomputed.

## Goals / non-goals / anti-goals
- Goals: the story file `backend/data/stories/who-do-we-hear-from.md`; five new tokens; three new chart variants (`unit-field`, `profile-shift`, `contrast-mirror`) with three panels; a phone layout and a Table view for each chart; the story listed on the Stories index.
- Non-goals: Story 2 (separate plan, only if time), a generic chart-builder, new public routes, any change to the dataset payload or the Data lenses, any migration.
- Anti-goals: a typed-in number in the story; a small group (10 or 27 songs) presented as a broad finding; any lyric, transcript or sample text reaching the server code or the payload.

## Approaches considered
1. **Follow the handoff: a backend provider in `stories.js`** (one live-song query, tokens and chart payloads computed server-side, three new panels). Prose, charts and tooltips share one provider, the stated guarantee of the story engine. **Chosen.**
2. Compute from the Data lenses' client-side dataset (`/api/analytics/dataset`). Rejected: prose tokens are resolved on the server, and a second computation path is exactly how a story's prose and chart would disagree.
3. Make the panels generic for any dimension now. Rejected (YAGNI): Story 2 needs different shapes; share only what both will visibly need (tooltips, tray buttons, motion rule) when Story 2 is planned.

## Design
**Backend (`services/stories.js`, plus a small `services/storyCohort.js` to keep the file readable).** One read-only query over live songs (`status='included' AND published=true`) joining the latest coding pass (`analysis.LATEST_ANALYSIS`: `perspective`, `lyrical_tone`, `emotions`), the latest OK audio row (`audioAnalysis.LATEST_AUDIO`: `vocal_style`, `tempo_bpm`, `tempo_stability`), the album year and the parent genre. Codes go through the codebooks' `cleanSelection`, so hidden or legacy codes never appear. Lyric basis = songs with a visible lyric coding; sound basis = the subset that also has an OK audio row; BPM skips `UNMETERED`. No lyric, transcript or sample column or table is named (`lyrics_privacy.test.js` scans the file).
- `DIMENSIONS` gains `perspective`, `emotions` (the two the story needs; `lyrical_tone` and `vocal_style` exist). `advocacy` and `target_audience` from the handoff are **left out**: the story's draft and charts do not use them.
- Tokens: `{{n_total dim}}`, `{{n_code dim code}}`, `{{pct_overall dim code}}`, `{{pct_in groupDim groupCode targetDim targetCode}}` (denominator = the group's songs that have the target's data: lyric or sound basis), `{{median_in groupDim groupCode tempo_bpm}}`. A group under `MIN_POINT_N` (10) songs on the needed basis makes a `pct_in` / `median_in` token fail with BAD_TOKEN (never quoted); `n_code` and `pct_overall` may quote a small group because they are counts of the whole catalogue (the story's caution about the 10- and 27-song groups is its own caption).
- Chart payloads follow the handoff section 3.3 exactly in shape: `unit-field` (groups with counts and highlight flag, one public dot per song `{id, title, artists, year, genre, code, tone, vocals}`), `profile-shift` (metrics, catalogue average, a profile per requested code with values, top tone, top genres and two example songs), `contrast-mirror` (a card per pocket group with bars against the compare group). Every share is `null` when its basis is under 10 songs.

**Frontend (`components/explore/data/story/`).** Three panels (`UnitFieldPanel`, `ProfileShiftPanel`, `ContrastMirrorPanel`) wired in `StoryPage.jsx`, with pure models next to them (node-tested). Layout, softened palette and motion timings from the template; the base resting colour is the warm stone, animal viewpoints in the ember/amber. A song dot or example opens `/song/:id` with `state.fromLabel: 'Back to story'`. Phone-first: below ~560 px the unit field becomes a grouped list, the profile comparison stacks, and every chart has a Table view (the existing `chartTable` pattern) as its keyboard and screen-reader path; hover is never the only way (tap and focus open the same tooltip); `prefers-reduced-motion` turns the glides into jumps. Colours are tokens or the template's validated values in CSS custom properties.

**Story file.** The handoff draft, as provided, with the `topAudience` references dropped. Parsed by the existing rules (no typed figures; captions without digits). A shipped-story test already loads every file in the folder.

## What is left to the builder
Exact CSS, tooltip copy and the Table views' columns; the cohort query's column list; test fixture data (sentinel prefix per test file).

## Verification
Backend `npm test` (parser, tokens, payload allow-list test that no payload key names a private field, the privacy and legacy-audio scans, the shipped-stories load), frontend tests/lint/build/`check:bundle`, `smoke:public`, and a browser pass at desktop and a narrow width: every token resolved, figures in prose equal the figures in the charts, Table views, keyboard, reduced motion.

## Risks
The handoff's figures will have drifted since 10 December: the prose is derived, but the author's interpretive wording ("most songwriters...", "grief takes the lead") is not checked by the engine, so the curator should re-read it against the live figures at the smoke test.
