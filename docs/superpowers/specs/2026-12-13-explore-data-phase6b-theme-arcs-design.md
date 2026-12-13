# Explore > Data, Phase 6b: Theme Arcs (design)

Date 2026-12-13. Launch sequence step 4, second half (6a Holding the Mic is merged). Parent spec: `docs/superpowers/specs/2026-12-10-explore-data-sketchbook-design.md`; handoff `docs/MAIN_PROJECT_EXPLORE_DATA_HANDOFF.md` section 3 item 7; look reference `docs/explore_data_sketchbook_template.html` (`renderArcsLens`; match the idea, never port its code).

## Intent

`/explore/data/themes`: **"Which ideas travel together?"** A visitor sees which themes (or moral arguments) the songs put in the same breath more often than chance would give, which ideas stand mostly on their own, and can open the songs behind any pairing.

Non-goals: the template's **Most frequent** toggle (curator, 2026-12-13: dropped), a backend, payload or migration change, a force-directed graph or a second matrix (the Punchcard already is the matrix), editing the taxonomy. Anti-goals: implying that two ideas "cause" each other, or that a big theme with no standout partner is unimportant (it is the backdrop most songs share; the caption says so).

## What the data says (live, 2026-12-13, 1,013 lyric-coded songs)

- **Themes:** 15 ideas (all in 25+ songs); 68 pairs share 5+ songs; only 6 to 8 stand out at 1.35x chance with 5+ songs. The five biggest themes (Animal Suffering, Slaughter, Apathy & Denial, Commodification, Captivity) have no standout partner: they sit in so many songs that they overlap with everything at about chance. The strong pairings are among smaller ideas (Ecological Devastation + Wildlife Extinction 4.7x; Cognitive Dissonance + Societal Hypocrisy 2.3x). Human Health stands alone in 22% of its songs.
- **Moral arguments:** 19 ideas (all in 15+ songs); 107 pairs with 5+; 14 to 17 stand out (Intersectional Solidarity + Total Liberation 3.5x). Anarchism stands alone in 20% of its songs, Ethical Veganism 12%.
- So the Themes picture is sparse and honest, the Moral arguments picture is rich; hover and select reveal the many near-chance partners of the big themes.

## Approaches (curator saw them in the brainstorm; the template's design was already agreed)

1. **Arc diagram on a new pure model, with the Punchcard's "stands out" rule (chosen).** Ideas as dots on one line, arcs for pairs that stand out, hover/select reveals every 5+ song partner. Reuses the shared kit (`ChartFrame`, `SongDrawer`, `LensTooltip`, `Toggle`), `LIFT_MIN` / `COUNT_MIN` from `punchcardModel.js` and the Punchcard pairs-table pattern for the phone and Table form.
2. Port the template as written (own thresholds 1.25x / 6+ songs, orange at 1.8x, rank toggle). Rejected: a second set of numbers to explain across lenses; the rank toggle is dropped by the curator.
3. A network graph or a chord diagram. Rejected: hard to read on a phone, no list form, and a matrix already exists.

## What the page shows

- **Control:** one line, `Ideas`: `Themes` | `Moral arguments` (a `Toggle`). Changing it clears the selection and closes the drawer.
- **Chart:** one dot per idea that appears in at least 15 songs, on a line, dot area = number of songs. **Themes** are ordered by family (`labels.thm_group`, the four families in the order of `labels.thm_group_names`), biggest first inside a family, each family one categorical colour with the family name above its run. **Moral arguments** have no families: biggest first, one colour. Labels sit under the dots (rotated), with the song count.
- **Resting arcs:** every pair of drawn ideas that shares **5+ songs and stands out (lift at least 1.35, the Punchcard's rule)**, orange, width by lift (capped). A standout is also told apart without colour: the key says so and each arc's tooltip says `stands out`.
- **Hover / select:** hovering a dot (non-touch) or **selecting** it (click or tap, any device; also arrow keys on the Table path) fades everything else and reveals **all** of that idea's partners with 5+ shared songs: the standouts in orange, the rest in a muted blue (`about chance` or `less often than chance`, with the lift in the tooltip). The selection lives in the URL (`sel`).
- **Idea card** (under the chart, for the selected idea, default none): its name, `N songs`, `stands alone in P% of them` (songs where it is the only idea of that kind), its partners as a short list (`Partner: N songs, 2.3x chance`, standouts first, at most 6), and an `Open N songs` button. Without a selection the card is absent.
- **Key** (plain text plus two sample strokes): `Orange arc: stands out (at least 1.35x chance, 5+ shared songs)`, `Blue arc (shown for the selected idea): shares 5+ songs, about chance or less`, `Dot size = number of songs`.
- **Caption:** `Based on N lyric-coded songs that carry at least one theme.` (`moral argument` for frames) ` A song counts once per idea; arcs join ideas that share a song.` plus `K ideas in fewer than 15 songs are not drawn.` when K > 0, plus a data-derived line only when the highest stands-alone share (ideas of 25+ songs) is at least 15%: `Human Health stands alone in 22% of its songs.` plus, always: `The biggest ideas appear in so many songs that they overlap with everything about as often as chance would; arcs show the pairings that go beyond that.` (Themes only; for moral arguments the sentence is omitted.)
- **Drawer** (`SongDrawer`): an arc -> `Idea A + Idea B`, `N songs sharing both`, the songs, Browse link with both codes (`themes=[a,b]` or `moral_frames=[a,b]`; Browse ANDs exact codes in one dimension, verified in `analysis.js` `FACET_TO_COLUMN`); a dot or the card's button -> that idea's songs with its Browse link. Song links carry `state={{ fromLabel: 'Back to Data' }}`. No Browse note: the Browse list and the drawer read the same latest coding pass, so the counts should match (the smoke test checks it).
- **Table view** (`ChartFrame`'s button): one row per pair with 5+ shared songs: `Pair`, `Songs`, `Times chance`, `Stands out` (`Yes` / `No`), standouts first then by songs; a click on a row's first cell opens the pair's drawer.
- **Phone:** below `arcsMinWidth()` (720 px, verified in the browser at 390 / 768 / 1280) the chart is replaced by the pairs list (the Table form), as the Punchcard does, with the drawer on row tap. No sideways scroll.
- **Empty:** fewer than 2 drawn ideas: `Not enough songs carry these ideas yet (an idea needs 15 songs).`

## Model and rules (frontend only, pure, node-tested)

- New `themesModel.js`: `IDEAS` = `thm` (Themes, label dictionary `labels.thm`, families `labels.thm_group` / `thm_group_names`) and `frm` (Moral arguments, `labels.frm`); constants `MIN_NODE = 15`, `MIN_PAIR = 5`, `STAND_LIFT` and `STAND_COUNT` imported from `punchcardModel.js` (`LIFT_MIN`, `COUNT_MIN`, one source of truth); `buildArcs(songs, labels, { idea })` -> `{ idea, pool, nodes, arcs, omitted }`:
  - `pool` = lyric-coded songs (`s.hl`) with at least one distinct code in the field (themes `thm`, frames `frm`); a song counts once per code (a `Set`); this is the denominator for chance: `lift = (shared * pool) / (nA * nB)`, compared in integer arithmetic for the standout test as the Punchcard does.
  - `nodes[i]` = `{ code, n, solo, soloShare, group, partners: [{ code, count, lift, stands }] }`; `arcs[i]` = `{ a, b, count, lift, stands, songs }` for every pair with `count >= MIN_PAIR` between drawn ideas (standouts flagged); `omitted` = ideas under `MIN_NODE`. Unknown or missing group -> `other` (drawn, named `Other`). Code lookups use `Map`s (a code named `constructor` is harmless). A non-array `songs`, missing labels or a payload without `thm` / `frm` gives the empty model and throws nothing.
  - Deterministic: ties broken by code.
- New `themesGeometry.js`: `layoutArcs(model, width)` (x of each dot across the width with padding, arc height proportional to the span and capped, dot radius `max(5.5, sqrt(n / maxN) * 14)`, label anchors), `arcsMinWidth() = 720`, `hitTest` (a dot, else an arc by distance to its curve, nearest wins).
- New `themesText.js`: `EMPTY_MESSAGE`, `themesCaption`, key strings, `arcTip`, `nodeTip`, `ideaCard` (partner list), `arcDrawer`, `nodeDrawer`, `themesTable`; percentages printed only from 10 songs, counts below.
- URL (`utils/lensUrlState.js`): `ide` (`thm` default, omitted; `frm`), `sel` (an idea code), `drw` (`<code>` or `<codeA>:<codeB>`, regex `^[A-Za-z0-9_-]{1,40}(:[A-Za-z0-9_-]{1,40})?$`, the two codes in the model's order). `deriveThemes` / `formatThemes` as `deriveMic` / `formatMic`; a `sel` / `drw` that fits nothing in the loaded data is dropped once the data is here; changing `ide` clears `sel` and `drw`.
- Components: `ThemesLens.jsx` (state, controls, `ChartFrame`, idea card, `SongDrawer`, tooltip), `ThemesChart.jsx` (SVG at the measured width, tokens only, one overlay rect hit-tests; a dot is also a real `button`-role target through the Table path and the idea card list, so the keyboard path is the Table view and the card), `ThemesPreview.jsx` + `previewModel.js` `themesPreview` (about 8 dots on a line with the standout arcs from the real data), route `themes` in `App.jsx`, `dataLenses.js` `arcs` `built: true` (strip pill `Theme Arcs`), CSS `data-arcs-*` in `components.css`.
- Colours: families use `--explore-cat-*`; standout arcs `--accent-ember-60`; revealed non-standouts the muted `--explore-cat-1`; no raw colours; arcs are also distinguished by a dash on the revealed non-standouts so the key reads without colour.

## Edge cases

- No `thm` / `frm` in the payload, or fewer than 2 drawn ideas: the empty message, nothing drawn, nothing thrown.
- An idea with no partner at all (no pair reaches 5): its dot and tooltip say `no pairing shares 5+ songs`; the card lists no partners.
- A forged or stale URL (`ide=bogus`, `sel=zzz`, `drw=a:b` for pairs that are not drawn, the other idea set's codes): defaults, no selection, drawer closed, URL cleaned.
- Narrow container: the pairs list, with no horizontal scroll at 340 px; long idea names wrap.
- Every arc and dot keeps a text path: the Table view and the idea card carry the same facts.

## What is left to the builder

Arc curve shape and dot labels placement (as long as no label overlaps another or leaves the box at 720 to 1280 px), exact stroke widths, family colour order, the tooltip wording, the miniature's layout.

## Smoke test (curator, after the build)

1. `http://localhost:5173/explore/data`: the "Which ideas travel together?" card is live with a miniature; click it. The strip has a `Theme Arcs` pill.
2. Themes view: 15 dots in four family runs, a few orange arcs (for example Ecological Devastation to Wildlife Extinction), the key, the caption (includes the sentence about the biggest ideas and "Human Health stands alone in 22%").
3. Hover Captivity (or any big theme): its blue partners appear and the rest fade; the tooltip lists partners with songs and times chance. Move away: back to the resting arcs.
4. Click a dot: the idea card appears with songs, `stands alone`, partners and `Open N songs`; the address gains `?sel=`. Click `Open N songs`: the drawer opens with a Browse link.
5. Click an orange arc: the drawer says `A + B`, `N songs sharing both`; the Browse link lands on a list with the same count.
6. Switch to Moral arguments: 19 dots, more arcs; the selection and drawer clear; `?ide=frm`.
7. Table view: pairs with songs, times chance and a Yes/No for stands out; a row opens the drawer.
8. Reload `?ide=frm&sel=ecocentrism` (selection returns) and `?ide=bogus&sel=zzz&drw=a:b` (defaults, URL cleaned).
9. Phone width (Chrome device toolbar, 390 px): the pairs list replaces the picture, no sideways scroll, no clipped names.
10. Punchcard, Holding the Mic, Animals, Over Time and Sound Shape still load; no console errors.
