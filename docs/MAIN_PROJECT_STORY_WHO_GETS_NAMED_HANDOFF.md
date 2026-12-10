# Data Story 2 Handoff: "Who gets named?" (Breadth, Pairings & Animal-vs-Industry Focus)

> **Reference Template (Data-Free):** Open **`docs/story2_who_gets_named_template.html`** in this same `docs/` folder for the complete, curator-approved layout, warm accessible prose structure, squarified proportional treemap (`world-treemap`), bipartite connection ribbon web (`bipartite-flow`), genre signature bars (`genre-signature`), and 3-column slopegraph (`focus-shift`). That file uses `const STORY_DATA = __STORY_DATA__;` and contains **zero** embedded songs, album cover URLs, or private text.

> **Live Database & `stories.js` Guarantee:** Per `docs/DATA_STORIES_GUIDE.md`, every figure in prose, charts, tooltips, and spotlight panels MUST be computed dynamically from live PostgreSQL at request time (`status = 'included' AND published = true`), never typed in Markdown. Note also that the `targets` taxonomy in `backend/data/taxonomy.json` is stored in the PostgreSQL column **`topics`** (`sub_dimension` separates `farmed_domesticated`, `wild_marine`, `exploitative_industries`, and `systemic_actors`).

> **Privacy & Legacy Audio Invariants (Check `backend/test/lyrics_privacy.test.js` & `backend/test/legacyAudio.test.js`):**
> 1. `backend/services/stories.js` (and `routes/stories.js`) MUST strictly comply with `backend/test/lyrics_privacy.test.js` — read its substring deny-list directly before editing `stories.js` and never reference or expose private lyric/transcript/evidence/sample columns or tables anywhere in source files.
> 2. Read lyric fields strictly through `analysis.LATEST_ANALYSIS`, and sound fields strictly via `audioAnalysis.LATEST_AUDIO` (`audio_status = 'OK'`). Never read deprecated Spotify audio columns.

---

## 1. Curator Covering Note (`DATA_STORIES_GUIDE.md` Section 8)

- **The Question:** Beyond assumptions that vegan music is only about factory farming, who actually shows up across the lyrics — and how does centring an animal versus centring an industry reshape the sound and message of a song?
- **One-Sentence Answer:** Across `22` named animal groups and `22` exploitative industries spanning farms, labs, oceans, wildlife, entertainment, and fur/leather, songs connect each creature to its real-world exploitation, scenes diverge sharply (hip-hop and pop put concrete creatures forward while metal focuses almost entirely on industries), and centring the animal vs. the system flips the song from compassion, personal stories, and clean singing to outrage, indictment, and harsh vocals.
- **The Basis & Denominators:**
  - Named animals (`farmed_domesticated`, `wild_marine`) and industries (`exploitative_industries`), plus `perspective`, `lyrical_tone`, `emotions`, and `moral_frames`: all live published songs with coded lyrics (**`940`** songs at snapshot time; target animals/industries, emotions, and moral frames are multi-label).
  - Vocal delivery (`CLEAN_MELODIC`, `HARSH_SCREAMED_GROWL`): the **`920`** live subset carrying both a public lyric coding and an `OK` audio analysis (`86` animal-only, `232` both animal & industry, `329` industry-only).
  - **Genre threshold & context notes:** Genre comparisons cover the **`7`** genres with `n >= 30` lyric-coded songs (`metal` 249, `punk` 189, `hardcore` 158, `hip-hop` 86, `folk` 61, `rock` 60, `pop` 33), omitting smaller genres such as `blues` (`16`, largely one prolific artist). Beats 4 explicitly notes geographic & artist factors (UK anarcho-punk bands driving fox, rabbit, and cosmetic-testing songs; Maria Daines accounting for 6 of rock's 28 animal-naming songs alongside 22 other artists).

### Editorial & Language Standards Established During Curator Review
1. **Treat animals as *who*, never *what*:** Always say *"who actually shows up"*, *"who the song centres"*, etc.
2. **Accurate, non-euphemistic reality:** Say *factory farms and slaughterhouses* / *industrialized farming* (never pastoral clichés like *barnyard* or *farmyard*), and refer to *animal flesh* where appropriate.
3. **Warm, accessible voice:** Keep phrasing conversational and curious for general visitors — not dry, over-academic, or preachy.
4. **Zero song repetition across stories:** Story 2 excludes all **`16`** songs featured in Story 0 (*From shouts to growls*: `1398, 274, 1372, 198, 202, 76, 56, 135`) and Story 1 (*Who do we hear from?*: `4, 27, 2, 74, 100, 265, 316, 5060`) from both `@songs` rows and dynamic spotlight pickers (`pickFreshDiverseSongs`), so readers discover fresh music in every story.

### Checked Live Figures Snapshot (`2026-12-10`, always recomputed live)

**A. Four Animal Worlds & Four Industry Worlds (`n = 940` lyric-coded songs):**
- **Industries (`572` songs, `60.9%`):** Farming & Slaughter `385` (`41.0%`) · Hunting, Zoos & Entertainment `127` (`13.5%`) · Testing & Labs `109` (`11.6%`) · Fur, Leather & Wool `62` (`6.6%`).
- **Animal Groups (`321` songs, `34.1%`):** Farmed Animals `188` (`20.0%`) · Companion Animals `77` (`8.2%`) · Wild Land `74` (`7.9%`) · Ocean & Marine `50` (`5.3%`).

**B. Top Animal ↔ Industry Pairings (`songs` mentioning both together):**
- `Cows` ↔ `Dairy Farming` (`35`) · `Cows` ↔ `Slaughterhouses` (`24`) · `Cows` ↔ `Mass Slaughter` (`19`) · `Cows` ↔ `Factory Farming` (`16`)
- `Dogs` ↔ `Vivisection` (`15`) · `Dogs` ↔ `Blood Sports` (`8`) · `Dogs` ↔ `Hunting` (`8`)
- `Pigs` ↔ `Mass Slaughter` (`13`), `Slaughterhouses` (`13`) · `Chickens` ↔ `Factory Farming` (`12`) · `Primates` ↔ `Vivisection` (`10`) · `Mice and Rats` ↔ `Vivisection` (`10`) · `Rabbits and Hares` ↔ `Vivisection` (`9`) · `Whales and Dolphins` ↔ `Whaling` (`9`)

**C. Focus Gradient (`focus-shift` across `n = 940` lyric / `n = 920` lyric+sound):**

| Metric | Animal-focused (`86`, audio `86`) | Both animal & industry (`235`, audio `232`) | Industry-focused (`337`, audio `329`) |
|---|---:|---:|---:|
| Clean singing (`CLEAN_MELODIC`) | **`53.5%`** | `42.2%` | `29.5%` |
| Compassion (`COMPASSION`) | **`45.3%`** | `28.1%` | `17.5%` |
| Personal storyteller (`STORYTELLER`) | **`39.5%`** | `17.4%` | `7.1%` |
| Care ethics (`care_ethics`) | **`34.9%`** | `27.2%` | `19.6%` |
| Outrage (`OUTRAGE`) | `41.9%` | `68.9%` | **`78.6%`** |
| Harsh screams & growls (`HARSH_SCREAMED_GROWL`) | `17.4%` | `28.9%` | **`57.8%`** |
| Indictment (`INDICTMENT`) | `20.9%` | `51.1%` | **`54.0%`** |

### Exemplar Song Verification (`12 / 12` Checked, `0` Overlap With Stories 0 & 1)

| Row | `song_id` | Artist — Title (`Year`, Genre) | Verified Coding | Non-Numeric Caption |
|---|---|---|---|---|
| 1 | `34` | Paul McCartney — *Looking For Changes* (`1993`, Rock) | `Primates`, `Cats`, `Rabbits and Hares`, `Vivisection` | `Cats, rabbits, and primates inside testing labs.` |
| 1 | `25` | Ignite — *Hands on Stance* (`2000`, Hardcore) | `Bears`, `Circuses`, `Rodeos` | `Bears, circuses, and rodeos outside factory farms.` |
| 1 | `66` | The Colourfield — *Cruel Circus* (`1985`, Pop) | `Primates`, `Fur Trade`, `Hunting`, `Vivisection` | `Primates, fur, hunting, and vivisection in one song.` |
| 2 | `246` | Boogie Down Productions — *Beef* (`1990`, Hip-Hop) | `Cows`, `Pigs`, `Chickens`, `Slaughterhouses` | `Cows, chickens, pigs, and slaughterhouses.` |
| 2 | `114` | Subhumans — *Evolution* (`1999`, Punk) | `Dogs`, `Rabbits and Hares`, `Vivisection`, `Cosmetic Testing` | `Dogs and rabbits inside vivisection and cosmetic testing.` |
| 2 | `264` | Pete Seeger — *Song Of The World's Last Whale* (`2008`, Folk) | `Whales and Dolphins`, `Whaling` | `Whales and whaling out on the open ocean.` |
| 3 | `73` | Sole — *My Veganism* (`2013`, Hip-Hop) | `Cows`, `Pigs`, `Dairy Farming`, `Zoos` | `Hip-hop naming cows, pigs, dairy farming, and zoos.` |
| 3 | `329` | Benjamin Zephaniah — *Talking Turkeys!!* (`2011`, Spoken-word) | `Turkeys` | `Spoken word giving centre stage to turkeys.` |
| 3 | `213` | Architects — *The Devil Is Near* (`2014`, Metal) | `Whales and Dolphins`, `Whaling`, `Hunting` | `Metal stepping outside farming to whales and whaling.` |
| 4 | `65` | Laura Nyro — *Animal Grace* (`2001`, Soul) | `Dogs`, `Wild Birds`, `CLEAN_MELODIC`, `COMPASSION`, `care_ethics` | `Animal-focused: dogs and birds, clean singing, compassion and care.` |
| 4 | `28` | The Smiths — *Meat Is Murder* (`1985`, Pop) | `Cows`, `Turkeys`, `Mass Slaughter`, `INDICTMENT` | `Names cows and turkeys directly alongside mass slaughter.` |
| 4 | `79` | To The Grave — *Wastage* (`2019`, Metal) | `Blood Sports`, `Mass Slaughter`, `OUTRAGE`, `HARSH_SCREAMED_GROWL` | `Industry-focused: mass slaughter and blood sports, growled outrage.` |

---

## 2. Ready-to-Edit Story Markdown Draft (`backend/data/stories/who-gets-named.md`)

> Note: Where Beat 4 uses contextual UK punk / Maria Daines counts, note whether `stories.js` will expose helper tokens or compute Beat 4's small factual counts alongside the rest — keep prose free of typed `%` or bare numeric digits (`all three`, `four of six`, `six of the twenty-eight`, `twenty-two`).

```markdown
---
title: Who gets named?
subtitle: From cows and dogs to whales, labs, zoos, and fur — who actually shows up in vegan music, and how that choice shapes the song.
order: 3
---
@opening songs=34,25,66,246,114,264,73,65

Most people probably assume vegan songs are mostly about eating plants, animal rights slogans, or anger about slaughterhouses. Look closely at who actually shows up in the lyrics, though, and a much wider world opens up — twenty-two different animal groups and twenty-two industries stretching across factory farms, labs, oceans, forests, circuses, and the fur and leather trade.

To map that out, we looked at every specific animal and industry named across the {{n_total topics}} published songs with coded lyrics.

@chart world-treemap dimension=topics exclude=1398,274,1372,198,202,76,56,135,4,27,2,74,100,265,316,5060

Unsurprisingly, industrialized farming and slaughter appear most often ({{pct_world topics agriculture}} of coded songs), yet plenty of tracks look beyond factory farms and slaughterhouses — into hunting, zoos, and entertainment ({{pct_world topics entertainment}}), animal testing and laboratories ({{pct_world topics testing}}), and fur, leather, and wool ({{pct_world topics materials}}). The animals named mirror that mix: farmed animals ({{pct_world topics farmed}}), companion dogs and cats ({{pct_world topics companions}}), wild land animals from mice and primates to bears and foxes ({{pct_world topics wild_land}}), and ocean life from fish to whales ({{pct_world topics ocean}}).

@songs
34 | Cats, rabbits, and primates inside testing labs.
25 | Bears, circuses, and rodeos outside factory farms.
66 | Primates, fur, hunting, and vivisection in one song.

When a song names a particular animal, it usually points straight to what happens to them. **Cows** show up most often alongside dairy farming ({{n_pair topics cows dairy_farming}} songs), even more than slaughterhouses ({{n_pair topics cows slaughterhouses}}). **Dogs** — the second most mentioned animal in the catalogue — turn up most alongside vivisection ({{n_pair topics dogs vivisection}} songs), blood sports ({{n_pair topics dogs blood_sports}}), and hunting ({{n_pair topics dogs hunting}}). Vivisection brings four different animals together — dogs, primates, mice and rats, and rabbits — while whales and dolphins tie straight into whaling ({{n_pair topics whales_dolphins whaling}} songs).

@chart bipartite-flow dimension=topics exclude=1398,274,1372,198,202,76,56,135,4,27,2,74,100,265,316,5060

@songs
246 | Cows, chickens, pigs, and slaughterhouses.
114 | Dogs and rabbits inside vivisection and cosmetic testing.
264 | Whales and whaling out on the open ocean.

Different musical scenes also notice different parts of this world. **Hip-hop** and **pop** tend to put specific animals front and centre — cows, pigs, chickens, dairy, zoos, and whales — whereas **metal** focuses almost entirely on the industries themselves, like pharmaceutical testing and mass slaughter, with only minks and furbearers appearing near the top.

Local campaigns and individual songwriters leave a mark here too. In **punk**, British bands account for every punk fox song, four of six rabbit songs, and nearly half of cosmetic-testing tracks, echoing UK anti-hunt and anti-vivisection protests. In **rock**, six of the twenty-eight tracks naming animals come from one prolific songwriter alongside twenty-two other artists.

@chart genre-signature dimension=topics min_genre_n=30 exclude=1398,274,1372,198,202,76,56,135,4,27,2,74,100,265,316,5060

@songs
73 | Hip-hop naming cows, pigs, dairy farming, and zoos.
329 | Spoken word giving centre stage to turkeys.
213 | Metal stepping outside farming to whales and whaling.

That genre split hints at something deeper: focusing a song on *who* the animals are, versus focusing on the *industry* around them, changes the feel and message of the whole track. Songs naming only specific animals ({{n_focus animal_only}} songs) lean much more on compassion ({{pct_focus animal_only emotions COMPASSION}} vs. {{pct_focus industry_only emotions COMPASSION}}), personal stories ({{pct_focus animal_only perspective STORYTELLER}} vs. {{pct_focus industry_only perspective STORYTELLER}}), care ethics ({{pct_focus animal_only moral_frames care_ethics}} vs. {{pct_focus industry_only moral_frames care_ethics}}), and clean singing ({{pct_focus animal_only vocal_style CLEAN_MELODIC}}).

Turn instead to songs naming only industries ({{n_focus industry_only}} songs) and the mood swings hard the other way: outrage climbs from {{pct_focus animal_only emotions OUTRAGE}} to {{pct_focus industry_only emotions OUTRAGE}}, indictment rises from {{pct_focus animal_only lyrical_tone INDICTMENT}} to {{pct_focus industry_only lyrical_tone INDICTMENT}}, and growled or screamed vocals triple from {{pct_focus animal_only vocal_style HARSH_SCREAMED_GROWL}} to {{pct_focus industry_only vocal_style HARSH_SCREAMED_GROWL}} — with songs that name both animals and industries ({{n_focus both}} songs) bridging the middle.

@chart focus-shift dimension=topics exclude=1398,274,1372,198,202,76,56,135,4,27,2,74,100,265,316,5060

@songs
65 | Animal-focused: dogs and birds, clean singing, compassion and care.
28 | Names cows and turkeys directly alongside mass slaughter.
79 | Industry-focused: mass slaughter and blood sports, growled outrage.

This is a snapshot of the {{n_total topics}} curated songs here with coded lyrics — and, where vocal sound appears, the {{n_overlap topics}} tracks that also have a sound analysis. Smaller genres under thirty songs (like blues, shaped mostly here by one songwriter) are left out of the genre comparison. Because one song can name several animals and industries together, these worlds constantly overlap — showing both how wide the map reaches, and how much shifts when a song puts a creature or a system at the centre.

@closing browse=topic:cows label="Explore songs naming specific animals"
```

*(Note on `@closing browse=...`: Check whether Browse supports multi-topic or category filters for all named animals; if single-topic only, `topic:cows` or adding a Browse preset for named animals keeps the CTA working cleanly.)*

---

## 3. Backend Specification (`backend/services/stories.js`)

### 3.1 Taxonomy Grouping & Exclusion Awareness
- Load `topics` metadata (`sub_dimension` and `group`) cleanly from `backend/data/taxonomy.json` (already mirrored in `vegan-playlist/backend/data/taxonomy.json`), partitioning into:
  - **Animals (`22` codes):** `sub_dimension IN ('farmed_domesticated', 'wild_marine')`, grouped into 4 worlds (`farmed`, `companions`, `wild_land`, `ocean`).
  - **Industries (`22` codes):** `sub_dimension = 'exploitative_industries'`, grouped into 4 worlds (`agriculture`, `entertainment`, `testing`, `materials`).
- Support an optional `exclude=...` argument on `@chart` panels (or automatically pass `priorStorySongIds`) so dynamic spotlight pickers return fresh tracks from live PostgreSQL without duplicating Story 0 & Story 1's `@songs`.

### 3.2 Reusable Live-DB `@chart` Payloads
1. **`world-treemap`:** Emits the 4 Animal Worlds + 4 Industry Worlds (`worldSongCount`, children `{ code, label, count }`) plus `2` diverse fresh example songs per code (or fetches on selection via compact payload `{ examplesByCode: { dogs: [ { id, title, artists, year, genre }, ... ] }, topGenresByCode, topCounterpartsByCode }`) from live PostgreSQL (`s.status = 'included' AND s.published = true`).
2. **`bipartite-flow`:** Emits the top 10 animal codes, top 10 industry codes, shared-song edge weights (`count >= 3`), and `2` fresh example songs per edge/node.
3. **`genre-signature`:** For every parent genre with `n >= 30` lyric-coded songs (`hip-hop`, `punk`, `metal`, `rock`, `folk`, `pop`, `hardcore`), computes live `count`, `pct`, and `lift` (catalogue-rate multiplier, requiring `count >= 3` for Distinctive mode) across the 44 animal+industry targets, plus `2` fresh example songs per subject inside that genre.
4. **`focus-shift`:** Partitions lyric-coded songs live into `animal_only`, `both`, and `industry_only`, computes the 7 slopegraph metrics (`CLEAN_MELODIC`, `COMPASSION`, `STORYTELLER`, `care_ethics`, `OUTRAGE`, `HARSH_SCREAMED_GROWL`, `INDICTMENT`) across both the full lyric denominator and lyric+sound denominator (`na`), plus `1` fresh example song from each pole per trend.

---

## 4. Frontend Panel & UX Specification (`frontend/src/components/explore/data/story/`)

Add four clean components wired into `StoryPage.jsx`, using **`docs/story2_who_gets_named_template.html`** verbatim for visual geometry, softened colors, and smooth interactions:
- `WorldTreemapPanel.jsx` (`block.variant === 'world-treemap'`) — Bruls–Huizing–van Wijk squarified layout (`824 × 414` inside `840 × 430` SVG) nested in the 4 Worlds, adaptive typography, stepped hue luminance, hover tooltips on tiny cells, and clickable Spotlight Strip below.
- `BipartiteFlowPanel.jsx` (`block.variant === 'bipartite-flow'`) — Dual-column Bezier ribbon connector (`840 × 390` SVG) with bordered preset trace bar (`All top links`, `Dogs → Labs & sport`, `Cows → Dairy & farms`, `Vivisection → Four species`, `Whales → Whaling`) + click-node isolation + Connection Spotlight Strip.
- `GenreSignaturePanel.jsx` (`block.variant === 'genre-signature'`) — Genre button tray (`7` major genres) + `Most distinctive` ↔ `Most frequent` toggle + horizontal bars + live Genre Spotlight Strip.
- `FocusShiftPanel.jsx` (`block.variant === 'focus-shift'`) — 3-column SVG slopegraph (`840 × 370`) with iterative collision-free end labels (`separateLabels`), elbow connectors, trend highlight tray, and 1-from-each-pole example strip.

**Production Improvements over Standalone HTML Preview:**
- Wire all spotlight song cards (`mini-song`) and `@songs` cards to real React Router `<Link to={\`/song/${id}\`}>` routes; cover art renders automatically from `songs.cover` / `albums.images`.
- Honour `prefers-reduced-motion: reduce` and keyboard navigation across treemap tiles, bipartite nodes, genre rows, and slopegraph polylines.

---

## 5. Verification Checklist Before Shipping Story 2

1. Run `npm test` in `backend/` (confirming `lyrics_privacy.test.js`, `legacyAudio.test.js`, and the shipped-stories validator pass on `who-gets-named.md`).
2. Confirm `/api/stories` displays `who-gets-named` with Song `34` cover art and `GET /api/stories/who-gets-named` resolves every `{{token}}` and all 4 chart payloads cleanly from live PostgreSQL.
3. Verify zero overlap between Story 2's exemplar/spotlight songs and Story 0 / Story 1, zero clipped labels in `world-treemap` or `focus-shift` on mobile & desktop, and zero `"closets"` / `"barnyard"` / `"farmyard"` text anywhere.
