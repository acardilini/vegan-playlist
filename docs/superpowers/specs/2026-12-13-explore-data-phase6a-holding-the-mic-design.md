# Explore > Data, Phase 6a: Holding the Mic (design)

Date 2026-12-13. Launch sequence step 4, first half (6b is Theme Arcs, its own design later). Parent spec: `docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md`; handoff `docs/MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md` (Lens 5); look reference `docs/explore_data_sketchbook_template.html` (`renderMicLens`). Where this doc and those differ, this doc wins (differences are listed under "Calls").

## Intent

`/explore/data/voices`: **"Who is holding the mic?"** A visitor sees, for each narrative perspective (critic, activist, storyteller, captive animal, eyewitness, oppressor ...), what that voice sounds and feels like: which emotions, vocal deliveries or genres its songs lean on. It is the Punchcard's question asked from the singer's side, as a fingerprint per voice instead of a wide grid. Done = the landing card goes live (no "Coming soon" for this lens), the page works on a phone, and a visitor can open the songs behind any voice or voice-and-trait dot.

Non-goals: example-song chips (the drawer lists the songs; curator 2026-12-13), a backend or payload change, adding Emotions to the Punchcard's Build-your-own menu, Theme Arcs (6b). Anti-goal: calling something a "defining trait" when it is simply common everywhere.

## Approaches (curator chose 1)

1. **New lens on the Punchcard's pure model (chosen).** `buildPunchcard` already gives rows x columns, shares, lift, floors and a "stands out" rule. Perspective is the rows; Emotions, Vocal delivery or Genres is the columns. New presentation only. One meaning of "orange" across both lenses.
2. Port the template as written: curated column lists, an absolute 40% "defining trait" rule, a second grid implementation. Rejected: Outrage is in about 65% of all songs, so the 40% rule paints it orange on 4 of 6 voices although it defines none of them; and it duplicates the grid maths.

## What the page shows

- **Header and controls:** the lens strip (existing), one control line `Compare across`: `Emotions` | `Vocal delivery` | `Genres` (a `Toggle`).
- **Key** (above the grid, plain text plus two sample dots, readable without colour): `Orange ring: stands out (at least 1.35x the average, 5+ songs)`, `Blue: typical`, and size references `10% / 40% / 80% of the voice's songs`.
- **One row per voice** (voices with at least 10 songs, at most 7, biggest first; today: Third-Person Critic 436, Activist / Liberator 224, Personal Storyteller 201, Captive Animal 71, Eyewitness 36, Oppressor Persona 27, Animal Revolutionary 10). Each row, left to right: the voice name (a button that opens the voice's drawer), a one-line description, a share bar with `N songs · P%`, five dots (the five commonest traits among the voices' songs, in that order; each dot is a `button` with the percentage under it; size = share of the voice's songs; stands-out = ember colour AND a ring), and `Typical sound`: median BPM and LUFS of the voice's audio-analysed songs (`—` when fewer than 10 such songs).
- **Smaller voices:** voices with fewer than 10 songs (today Clinical Analyst, 7) are chips under the grid: `Clinical Analyst (7)`, each opening its drawer. No percentages for them.
- **Caption:** `Based on N lyric-coded songs with a narrative perspective. A song counts once per voice. ` plus, for Vocal delivery, `Vocal delivery covers the M of them with audio analysis.`; the Genres set also says `Songs with the genre Other are not drawn.` (same rule as the Punchcard).
- **Drawer** (`SongDrawer`): voice name click -> all the voice's songs (Browse link `perspective=<code>`); a dot -> that voice and trait (Browse link `perspective` plus `emotions` | `vocal_style` | `parent_genres`, with the standard Browse note). Song links carry `state={{ fromLabel: 'Back to Data' }}`.
- **Phone:** the same markup reflows by container query: each voice becomes a stacked card (name, description, share, then the five dots with their trait names, then typical sound). No sideways scroll, no separate list form needed. `Table view` (the kit's toggle) gives the voice x trait pairs as a table (the Punchcard's pairs table).
- **Empty:** when fewer than two voices pass the floor: `Not enough songs carry a perspective yet (needs 10 per voice).`

## Model and rules (frontend only, pure, node-tested)

- `punchcardModel.js` (additive): `DIMENSIONS.emo` = `{ label: 'Emotions', labelKey: 'emo', max: 6, valuesOf: lyric(s => distinct(s.emo)) }` (NOT added to `DIM_KEYS`, so the Punchcard's Build-your-own menu and its URL allow-list are unchanged); `buildPunchcard(songs, { rowDim, colDim, rowMax, colMax })` takes optional row and column caps (default: the dimension's own max). `punchcardText.js`: `BROWSE_KEYS.emo = 'emotions'`.
- New `micModel.js`: `COMPARISONS` = `emo` (Emotions), `avoc` (Vocal delivery), `g` (Genres); `buildMic(songs, labels, { cmp })` = `buildPunchcard(songs, { rowDim: 'persp', colDim: cmp, rowMax: 7, colMax: 5 })` plus, per row: `share` (of lyric songs with a perspective), `audioN`, `medBpm`, `medLufs` (median of finite values among the voice's `ha` songs; null under 10); and `small`: voices carried by 1-9 lyric songs (`{code, n, songs}`, from the song data, so a new voice appears with no code change). Perspective, emotion, vocal-style and genre codes come only from the payload (no code list in the frontend); a voice with no dictionary label shows its code.
- New `micText.js`: `VOICE_NOTES` (one-line description per perspective code, copy from the template: Critic "Condemns society and slaughter from outside"; Activist "Collective 'we' urging rescue and confrontation"; Storyteller "Personal vegan life, choices and reflections"; Captive Animal "First-person voice inside the cage"; Eyewitness "Observer bearing witness at gates and labs"; Oppressor "Dark satire wearing the hunter or butcher mask"; Animal Revolutionary and the rest: none), caption, key text, share and sound lines, voice drawer, and reuse of `punchcardText` (`cellDrawer`, `cellTip`, `punchTable`, `resolveCell`, `cellKey`, `codeLabel`).
- Dot radius = `sqrt(pct)` scale with a minimum radius; the size references use the same function. Stands-out is the Punchcard's: lift >= 1.35 and >= 5 songs, integer arithmetic.
- URL (`utils/lensUrlState.js` `deriveMic` / `formatMic`): `cmp` (`emo` default omitted | `avoc` | `g`), `drw` (`<voiceCode>` or `<voiceCode>:<traitCode>`, format-checked; the lens drops one that is not a drawn voice, a drawn non-empty cell or a small-voice chip). Changing `cmp` closes the drawer. Replace writes; foreign params kept.
- Landing: `dataLenses.js` `mic` -> `built: true`; `MicPreview.jsx` + `previewModel.js` `micPreview` (a miniature of the voice rows: share-bar stubs and a dot row per voice, decorative).

## Calls (curator may overrule)

1. Orange follows the Punchcard's lift rule, not the template's absolute 40%. Dot size still shows the share. 2. Columns are the five commonest traits among the voices' songs (data-driven; today they equal the template's lists except Genres, where Rock replaces Folk). 3. Rows are the voices with 10+ songs (Animal Revolutionary, 10, is a row; Clinical Analyst, 7, is a chip). 4. Typical sound is a median shown only from 10 audio songs. 5. The voice descriptions are our copy, a voice without one shows none. 6. Emotions is added to the Punchcard model but not to its menu. 7. No example-song chips (curator).

## Tests the plan must pin

`micModel.test.js` (rows are the 10+ voices ordered by count; the small list; five columns; share and medians incl. the under-10 null; a song counts once per voice; the Vocal-delivery denominator is audio songs; no perspective / empty / tiny data / missing labels; determinism), `micText.test.js` (caption variants, key text, voice drawer and cell drawer incl. Browse hrefs for emo/avoc/g, small-voice drawer, descriptions only for known codes), `punchcardModel` tests (`emo` valued from lyric songs; `rowMax`/`colMax` caps; DIM_KEYS unchanged), `lensUrlState` tests (`deriveMic`/`formatMic`: defaults, forged `cmp`/`drw`, foreign params), `previewModel` test, `dataLenses` test (`built` ids gain `mic`), `noInnerHtml` passes. Verification: frontend suite, lint 0 errors, build, `check:bundle`; backend suite and `smoke:public` unchanged.

## Left to the builder

Exact grid column widths and the container-query breakpoint; the dot-radius constants; the micro-copy of the key; whether `MicRow` is its own component.

## Smoke test (curator)

1. Open `http://localhost:5173/explore/data` -> a live "Who is holding the mic?" card with a miniature; click it. 2. Seven voice rows with name, description, share bar, five dots and Typical sound; the key above explains orange (ring) and blue. 3. Hover a dot: voice, trait, songs, share, "x the average". 4. Click `Vocal delivery`, then `Genres`: dots resize; the caption changes. 5. Click a voice name: drawer of its songs with a Browse link; Escape closes. 6. Click a dot: drawer of that voice and trait. 7. Click the `Clinical Analyst (7)` chip. 8. Reload a URL with `?cmp=avoc&drw=...`: the same view returns; a forged `?cmp=bogus&drw=zzz` shows the default. 9. Phone or narrow window: each voice is a stacked card, no sideways scroll; `Table` view gives pairs. 10. The Punchcard's Build your own still has no Emotions option.
