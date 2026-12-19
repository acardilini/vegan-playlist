# Data Story 2, "Who gets named?" - design

_2026-12-19. Pre-freeze item (iv), part 2. Curator decisions (2026-12-19): all four charts before the 23 Dec freeze, with the fallback that if the treemap runs long it ships after the freeze; the two typed Beat 4 claims (British punk bands, "six of the twenty-eight") are dropped; example songs skip every song already used by another story, computed, not typed. Branches from `session-data-stories` (Story 1) because it extends that engine._

## Intent
The third long-form story in Explore > Stories: which animals and which industries songs name, which pairs go together, how musical scenes differ, and how centring an animal versus an industry changes the sound and message. Written by the analysis project; this project renders it live. The curator edits the story as Markdown; every figure in prose and pictures comes from the same functions, so they cannot disagree.

**Binding brief:** `docs/MAIN_PROJECT_STORY_WHO_GETS_NAMED_HANDOFF.md` (draft, payload ideas, checklist) and the data-free layout reference `docs/story2_who_gets_named_template.html` (match geometry, palette and interaction; never copy its data). `docs/DATA_STORIES_GUIDE.md` rules apply. The handoff's figures are a 10 December snapshot (940 coded songs; live is 1013): nothing is typed, all are recomputed.

## Goals / non-goals / anti-goals
- Goals: `backend/data/stories/who-gets-named.md`; the cohort extended with named animals, named industries, their worlds and a focus group; new tokens; four chart variants (`focus-shift`, `genre-signature`, `bipartite-flow`, `world-treemap`) with four panels; a Table view and a phone layout for each; computed song exclusion.
- Non-goals: changing the Data lenses' animal groups (Phase 5 keeps its three-plus-three grouping), a generic chart builder, any migration, any new public route.
- Anti-goals: a typed figure in the story (spelled-out numbers included); a claim the data cannot back (artist country is empty for 415 of 1013 songs, so no national claims); a small group quoted as a share; lyric, transcript, evidence or sample text reaching a payload.

## Approaches considered
1. **Extend Story 1's engine: one cohort read, pure functions shared by tokens and chart builders, four new payload builders and panels.** Chosen: it is the guarantee the engine exists for (prose and picture share one computation) and Story 1 proved it.
2. Compute client-side from the Data lenses' dataset. Rejected: tokens resolve on the server.
3. Port the template wholesale as one component. Rejected: it carries its own data model and typed lists; the geometry is reused, the data layer is not.

## Design
**Taxonomy facts (live, `taxonomy.json` key `targets`, stored in column `topics`).** 22 animals (`farmed_domesticated`, `wild_marine`) and 22 industries (`exploitative_industries`). Animal worlds: `companions` (taxonomy group companions: dogs, cats), `ocean` (groups marine_fish, marine_mammals), `wild_land` (other `wild_marine`), `farmed` (the rest, which includes rabbits_hares). Industry worlds = the taxonomy group: `agriculture`, `entertainment`, `testing`, `materials`. These are the story's own four-plus-four and are separate from `datasetGroups.js` (Data lenses).

**Cohort (`storyCohort.js`).** Each cohort song gains `ani[]` and `ind[]` (valid target codes, deduped, gated by `analysis.SUBDIM.topics`... exact column map checked at build), `frames[]` (`moral_frames`) and `focus` = `animal_only | both | industry_only | null` (null = names neither, left out of every focus figure). New cohort dimensions `targets` (lyric basis, all named codes) and `moral_frames` (lyric basis). Same 10-song rule.

**Tokens (resolved in `stories.js`).** `{{n_total targets}}` (existing), `{{n_overlap}}` (songs with lyric and sound data), `{{n_codes animal|industry}}` (taxonomy counts), `{{pct_world <world>}}` (share of coded songs naming something in that world), `{{n_pair <animal> <industry>}}`, `{{n_focus <group>}}`, `{{pct_focus <group> <dim> <code>}}` (dim: emotions, perspective, moral_frames, lyrical_tone, vocal_style; denominator = the group's songs on the dim's basis; under 10 = BAD_TOKEN). Unknown codes, a pair that is not animal+industry, or a bad group are BAD_TOKEN.

**Exclusion.** `usedSongIds(dir, exceptSlug)` reads the other stories' `@opening songs=` and `@songs` ids; example-song pickers skip them. `pickExamples(pool, n, exclude)` is deterministic (diverse by genre then artist, ties by id).

**Charts (`services/storyTargetCharts.js`, payloads like Story 1's: public fields only, shares `null` under 10).**
- `focus-shift`: three groups (n, na = with sound) and seven metrics (clean singing, compassion, storyteller, care ethics, outrage, harsh vocals, indictment) with a value per group and a direction, plus one example from each pole.
- `genre-signature`: genres with 30 or more coded songs; per genre the named subjects with count, share and lift (catalogue-rate multiplier; lift needs 3+ songs), most-distinctive and most-frequent orderings (top 8), examples per subject.
- `bipartite-flow`: top 10 animals and top 10 industries by song count (data-driven, not typed), shared-song edges with 3+ songs, presets as codes from the story file (`presets=dogs,cows,vivisection,whales_dolphins`), examples per edge.
- `world-treemap`: animals and industries, worlds sized by songs naming any member, children by code, examples and top genres per code.

**Frontend (`components/explore/data/story/`).** Pure `targetChartModels.js` (node-tested: squarified layout, ribbon geometry, slope label separation, lift/frequency rows, table forms) and four panels (`FocusShiftPanel`, `GenreSignaturePanel`, `BipartiteFlowPanel`, `WorldTreemapPanel`) wired in `StoryPage.jsx`, reusing Story 1's `--story1-*` colours, `ChartFrame`, tray and tick styles. Same rules as Story 1: Table view always; below 560 px a list or the Table instead of the picture; hover never the only path (tap, focus and the tray reach everything); reduced motion turns glides into jumps; songs link to `/song/:id` with `fromLabel: 'Back to story'`.

**Story file.** The handoff draft with: `topics` renamed to the tokens above; spelled-out numbers replaced by tokens; the two Beat 4 claims removed, the scene sentence kept only as far as the genre chart shows it; `exclude=` lists removed; the author's wording otherwise kept. The implementer lists every changed sentence for the curator. `@closing browse=` uses a Browse filter that exists (checked at build).

## What is left to the builder
CSS, tooltip copy, Table columns, preset labels, the exact lift threshold display, fixture data (new sentinels per test file, album years 1850-1859 apart from other tests' decades).

## Verification
Backend `npm test` (including privacy, legacy-audio, shipped-story load, payload allow-lists), `smoke:public`, frontend tests/lint/build/`check:bundle`, and a browser pass: every token resolved, prose figures equal chart figures, Table views, phone-width container, keyboard, no song in common with Stories 0 and 1.

## Risks
Interpretive wording in the draft ("most mentioned", "triple", "metal focuses almost entirely on industries") is not checked by the engine: the implementer checks each against live figures and lists mismatches for the curator. The treemap is the largest piece and the fallback item.
