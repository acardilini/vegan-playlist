# Data Story 1 Handoff: "Who do we hear from?" (`perspective` — Representation & Shift)

> **Reference Template (Data-Free):** Open **`docs/story1_who_do_we_hear_from_template.html`** in this same `docs/` folder for the complete curator-approved layout, typography, softened low-glare palette, album-art mosaic/card fallback behavior, and all three interactive visual panels (`unit-field`, `profile-shift`, `contrast-mirror`). That file uses `const STORY_DATA = __STORY_DATA__;` and contains **zero** embedded songs, album URLs, or private text.

> **Live Database & `stories.js` Guarantee:** Following `docs/DATA_STORIES_GUIDE.md`, every figure in prose, charts, and tooltips MUST be computed dynamically from PostgreSQL at request time (`status = 'included' AND published = true`), never typed in Markdown. Whenever new songs or lyric/audio analyses are published, percentages, medians, dot counts, and captions update automatically.

> **Privacy & Legacy Audio Invariants (Check `backend/test/lyrics_privacy.test.js` & `backend/test/legacyAudio.test.js`):**
> 1. `backend/services/stories.js` (and `routes/stories.js`) MUST strictly comply with `backend/test/lyrics_privacy.test.js` — never reference or expose private lyric/transcript/evidence/sample columns or tables anywhere in source files (even in comments). Read the exact substring deny-list in `backend/test/lyrics_privacy.test.js` before editing `stories.js`.
> 2. Read lyric fields strictly via `analysis.LATEST_ANALYSIS`, and sound fields strictly via `audioAnalysis.LATEST_AUDIO` (`audio_status = 'OK'`). Never read deprecated Spotify audio columns (`songs.energy`, `songs.danceability`, `songs.valence`).

---

## 1. Curator Covering Note (`DATA_STORIES_GUIDE.md` Section 8)

- **The Question:** Who speaks in songs about animals, and how does changing the narrator change the sound and emotion of the music?
- **One-Sentence Answer:** Most songwriters speak from human vantage points (92% — outside critics, activist allies, personal storytellers, eyewitnesses, or ironic personas) while 8% hand the voice to an animal, and shifting the narrator dramatically transforms tempo, vocal style, and emotion.
- **The Basis & Denominators:**
  - Narrator roles (`perspective`), tones (`lyrical_tone`), audiences (`target_audience`), actions (`advocacy`), and emotions (`emotions`): all live published songs with a public lyric analysis (**`940`** songs at snapshot time; `perspective` and `lyrical_tone` are single primary codes per song, while `emotions` and `advocacy` are multi-label).
  - Vocal styles (`vocal_style`) and median tempo (`tempo_bpm`): the live subset carrying **both** a public lyric analysis and an `OK` audio analysis (**`920`** songs at snapshot time; skips `UNMETERED` tempo rows when computing BPM medians; `vocal_style` is multi-label).
  - **Small-group caution:** `ANIMAL_REVOLUTIONARY` (`10` songs) and `OPPRESSOR` (`27` songs) are small pockets in the catalogue. Visual 3 states this calmly in its caption, and neither should be stretched into broad historical generalizations.

### Checked Live Figures Snapshot (`2026-12-10`, always recomputed live)

| Perspective Code | Label | `n` (Lyric) | Share of `940` | `n` (`+Audio`) | Median BPM | Clean Singing | Harsh Growl | Outrage | Grief | Key Signature |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| *All lyric songs* | *Catalogue average* | `940` | `100.0%` | `920` | `136` | `37.5%` | `45.2%` | `64.5%` | `22.1%` | Reference line in Visual 2 |
| `CRITIC_PHILOSOPHER` | Third-Person Critic | `400` | `42.6%` | `386` | `143` | `30.3%` | `51.6%` | `86.8%` | `23.8%` | `75%` Indictment, `31%` Disgust |
| `ACTIVIST_LIBERATOR` | Activist / Liberator | `213` | `22.7%` | `210` | `143` | `26.2%` | `57.6%` | `75.6%` | `6.1%` | `44.3%` Group Chants, `85%` Defiance |
| `STORYTELLER` | Personal Storyteller | `187` | `19.9%` | `186` | `120` | `52.2%` | `21.5%` | `24.6%` | `17.1%` | `30.6%` Rap/Flow, `52.9%` Vegan Lifestyle |
| `CAPTIVE_ANIMAL` | Captive Animal | `63` | `6.7%` | `61` | `125` | `67.2%` | `31.1%` | `33.3%` | `68.3%` | `63%` Lamentation, `56%` Despair |
| `WITNESS` | Eyewitness | `33` | `3.5%` | `33` | `125` | `66.7%` | `33.3%` | `48.5%` | `66.7%` | `54.5%` Compassion, Folk/Rock |
| `OPPRESSOR` | Oppressor Persona | `27` | `2.9%` | `27` | `143` | `25.9%` | `66.7%` | `40.7%` | `3.7%` | `77.8%` Satirical, `77.8%` Disgust |
| `ANIMAL_REVOLUTIONARY` | Animal Revolutionary | `10` | `1.1%` | `10` | `130` | `40.0%` | `50.0%` | `40.0%` | `10.0%` | `90%` Resistance, `70%` Vengeance, `50%` Perpetrators |
| `DETACHED_ANALYST` | Clinical Analyst | `7` | `0.7%` | `7` | `150` | `28.6%` | `42.9%` | `0.0%` | `14.3%` | `86%` Detachment |

### Exemplar Song Verification (`9 / 9` Checked Against Live Coding & Public Art)

| Row | `song_id` | Artist — Title (`Year`) | Verified Codes | Proposed Non-Numeric Caption |
|---|---|---|---|---|
| 1 | `76` | Thy Art Is Murder — *Killing Season* (`2020`) | `CRITIC_PHILOSOPHER`, `INDICTMENT`, `HARSH_SCREAMED_GROWL`, `FEROCIOUS_AGGRESSIVE` | `Third-person critic. Growled, ferocious indictment.` |
| 1 | `4` | Antagonist A.D — *Show Some Heart (Go Vegan)* (`2006`) | `ACTIVIST_LIBERATOR`, `MOBILIZING`, `HARSH_SCREAMED_GROWL`, `GANG_CHANT` | `Activist ally. Growled, with a gang chant.` |
| 1 | `27` | Dead Prez — *Be Healthy* (`2000`) | `STORYTELLER`, `PHILOSOPHICAL`, `RAP_TOASTING`, `vegan_practice` | `Personal storyteller. Rapped, calm and practical.` |
| 2 | `2` | Wil Wagner — *Laika* (`2013`) | `CAPTIVE_ANIMAL`, `LAMENTATION`, `CLEAN_MELODIC`, `GRIEF` | `Captive animal. Sung cleanly, mournful grief.` |
| 2 | `74` | Berge — *10.000 Tränen* (`2015`) | `CAPTIVE_ANIMAL`, `LAMENTATION`, `CLEAN_MELODIC`, `DESPAIR`, `GRIEF` | `Captive animal. Sung cleanly, quiet lamentation.` |
| 2 | `100` | Do No Harm — *You Deserve to Be Free* (`2020`) | `WITNESS`, `LAMENTATION`, `CLEAN_MELODIC`, `GRIEF`, `COMPASSION` | `Eyewitness. Sung cleanly, grief and compassion.` |
| 3 | `265` | Siouxsie and the Banshees — *Skin* (`1980`) | `OPPRESSOR`, `SATIRICAL`, `CLEAN_MELODIC`, `DISGUST` | `Oppressor persona. Sung cleanly, sharp satire.` |
| 3 | `316` | Sweet Goose — *Sink the Nisshen Maru* (`2023`) | `ANIMAL_REVOLUTIONARY`, `RESISTANCE`, `CLEAN_MELODIC`, `GANG_CHANT` | `Animal revolutionary. Sung cleanly, with a gang chant.` |
| 3 | `5060` | World of Pleasure — *Penitence* (`2022`) | `ANIMAL_REVOLUTIONARY`, `RESISTANCE`, `HARSH_SCREAMED_GROWL`, `VENGEANCE`, `DEFIANCE` | `Animal revolutionary. Growled, fierce defiance.` |

*(All 9 album cover URLs are live in `albums.images->0->>'url'` via `songCards()`.)*

### Curator Review Fixes Incorporated Before Banking
1. Title changed from *"Who gets to speak?"* to **`Who do we hear from?`** with non-adversarial subtitle framing.
2. Prose rewritten to treat human viewpoints naturally (allies/critics speaking *for* animals, not crowding animals out).
3. Visual 1 `Human vs. Animal` view softened into two spaced, single-tone blocks (`867` warm-stone human dots + `73` highlighted Ember/Amber animal dots) with an explicit **1-to-1 Color Key** matching every dot on screen before smoothly morphing into **All eight voices**.
4. Visual 2 replaced floating dumbbell markers and *"baseline"* terminology with clearly readable **animated horizontal percentage/BPM bars** against a vertical **`Catalogue average`** reference line, plus a clearly framed clickable selector tray (`Choose a perspective to inspect:`).

---

## 2. Ready-to-Edit Story Markdown Draft (`backend/data/stories/who-do-we-hear-from.md`)

> **Token Syntax Note:** Extending `stories.js` with cross-dimensional overall tokens (`n_total`, `n_code`, `pct_overall`, `pct_in`, `median_in`) keeps the `DATA_STORIES_GUIDE.md` zero-typed-digits guarantee intact across non-time stories.

```markdown
---
title: Who do we hear from?
subtitle: From outside critics and allies to personal stories and animal viewpoints — how the narrator shapes the sound of a song.
order: 2
---
@opening songs=76,4,27,2,74,100,265,316

When someone writes a song for animals, they make a quiet creative choice: who is telling the story? Most songwriters naturally speak from a human vantage point — as an outside critic, an ally rallying listeners, a personal storyteller, or an eyewitness. A smaller group steps into an animal's voice, or puts on an ironic persona.

We read the lyric analysis for every published song in the catalogue with coded lyrics — {{n_total perspective}} songs — and checked the single main point of view each track speaks from.

@chart unit-field dimension=perspective group_highlights=CAPTIVE_ANIMAL,ANIMAL_REVOLUTIONARY

Two human viewpoints make up nearly two-thirds of the catalogue: the **third-person critic** ({{pct_overall perspective CRITIC_PHILOSOPHER}} of coded songs), looking at society from outside, and the **activist or liberator** ({{pct_overall perspective ACTIVIST_LIBERATOR}}), speaking as an ally calling listeners to act. Both tend to move fast around a median {{median_in perspective CRITIC_PHILOSOPHER tempo_bpm}} beats per minute, often with harsh screams or growls — and {{pct_in perspective ACTIVIST_LIBERATOR vocal_style GANG_CHANT}} of activist tracks bring in a gang chant. The **personal storyteller** ({{pct_overall perspective STORYTELLER}}) takes a quieter, everyday angle: tempo eases to {{median_in perspective STORYTELLER tempo_bpm}}, clean singing ({{pct_in perspective STORYTELLER vocal_style CLEAN_MELODIC}}) and rap ({{pct_in perspective STORYTELLER vocal_style RAP_TOASTING}}) step forward, and {{pct_in perspective STORYTELLER advocacy vegan_practice}} focus on daily vegan practice.

@songs
76 | Third-person critic. Growled, ferocious indictment.
4 | Activist ally. Growled, with a gang chant.
27 | Personal storyteller. Rapped, calm and practical.

What stands out is how closely the music follows the point of view. In songs written from the perspective of a **captive animal** ({{pct_overall perspective CAPTIVE_ANIMAL}}) or an **eyewitness** ({{pct_overall perspective WITNESS}}), outrage is much less common, grief takes the lead ({{pct_in perspective CAPTIVE_ANIMAL emotions GRIEF}} for captive animals; {{pct_in perspective WITNESS emotions GRIEF}} for eyewitnesses), the pace eases, and clean melodic singing rises to {{pct_in perspective CAPTIVE_ANIMAL vocal_style CLEAN_MELODIC}}.

@chart profile-shift dimension=perspective codes=CRITIC_PHILOSOPHER,ACTIVIST_LIBERATOR,STORYTELLER,CAPTIVE_ANIMAL,WITNESS,OPPRESSOR default=CAPTIVE_ANIMAL compare=CRITIC_PHILOSOPHER

@songs
2 | Captive animal. Sung cleanly, mournful grief.
74 | Captive animal. Sung cleanly, quiet lamentation.
100 | Eyewitness. Sung cleanly, grief and compassion.

Two smaller perspectives pull the form in sharper directions. In {{n_code perspective OPPRESSOR}} songs ({{pct_overall perspective OPPRESSOR}}), writers adopt an **oppressor persona** — speaking ironically as a hunter, butcher, or consumer, leaning on satire ({{pct_in perspective OPPRESSOR lyrical_tone SATIRICAL}}) and disgust ({{pct_in perspective OPPRESSOR emotions DISGUST}}). And in {{n_code perspective ANIMAL_REVOLUTIONARY}} tracks ({{pct_overall perspective ANIMAL_REVOLUTIONARY}}), an **animal revolutionary** speaks not in sorrow but in defiance — {{pct_in perspective ANIMAL_REVOLUTIONARY lyrical_tone RESISTANCE}} resistance and {{pct_in perspective ANIMAL_REVOLUTIONARY emotions VENGEANCE}} vengeance, half aimed directly at perpetrators.

@chart contrast-mirror dimension=perspective codes=CAPTIVE_ANIMAL,ANIMAL_REVOLUTIONARY,OPPRESSOR compare=CRITIC_PHILOSOPHER

@songs
265 | Oppressor persona. Sung cleanly, sharp satire.
316 | Animal revolutionary. Sung cleanly, with a gang chant.
5060 | Animal revolutionary. Growled, fierce defiance.

This is a picture of the songs curated in this catalogue that carry a lyric coding — and, where vocal delivery and speed appear, the subset that also has a sound analysis. Every song is given one main point of view, while vocal styles and emotions can overlap. Together they show how many ways songwriters choose to stand beside — or step inside — the cause, and how distinctly each choice sounds.

@closing browse=perspective:CAPTIVE_ANIMAL label="Explore captive animal voices"
```

*(Note on `@closing browse=...`: Verify `frontend/src/utils/browseUrlState.js` — if Browse supports multi-code `perspective:CAPTIVE_ANIMAL,ANIMAL_REVOLUTIONARY`, prefer `Explore animal-voiced songs`; otherwise `perspective:CAPTIVE_ANIMAL` keeps single-value filter compatibility cleanly.)*

---

## 3. Backend Specification (`backend/services/stories.js`)

Add support for cross-dimensional live-DB tokens and the three reusable non-time `@chart` panels while preserving `stories.js`'s zero-typed-numbers rule and `lyrics_privacy.test.js` isolation.

### 3.1 Dimension Whitelist Additions (`DIMENSIONS`)
Extend `DIMENSIONS` safely (each entry validated through `metadataCodebook`, `acousticCodebook`, or `taxonomy` — wait: check `taxonomy` service if `advocacy` is added):
- `perspective` (`lyric-scalar`, noun `'point of view'`, basis `'lyric-coded'`)
- `lyrical_tone` *(already wired)*
- `emotions` (`lyric-multi`, noun `'emotion'`, basis `'lyric-coded'`)
- `advocacy` (`lyric-multi`, noun `'action'`, basis `'lyric-coded'`, via existing taxonomy helper used by `dataset.js`)
- `target_audience` (`lyric-scalar`, noun `'audience'`, basis `'lyric-coded'`)
- `vocal_style` *(already wired)*
- `tempo_bpm` (`audio-scalar-bpm` derived from `tempo_bpm` where `tempo_stability <> 'UNMETERED'`)

### 3.2 Generalized Cross-Dimensional Token Resolvers
Compute once per `loadStory()` via a single clean public-safe query joining `songs s`, `albums al`, `analysis.LATEST_ANALYSIS`, and `LEFT JOIN audioAnalysis.LATEST_AUDIO` (with parent genre fallback):
- `{{n_total <dim>}}` → live count of valid songs for `<dim>` (`940`)
- `{{n_code <dim> <code>}}` → live count carrying `<code>` (`27`, `10`)
- `{{pct_overall <dim> <code>}}` → `Math.round(count / n_total * 100)%` (`43%`, `7%`)
- `{{pct_in <groupDim> <groupCode> <targetDim> <targetCode>}}` → share within `<groupCode>` carrying `<targetCode>` (`67%` clean singing in `CAPTIVE_ANIMAL`, computed over the `n_both` / matching denominator depending on whether `<targetDim>` is audio or lyric!)
- `{{median_in <groupDim> <groupCode> tempo_bpm}}` → exact median integer BPM for valid non-`UNMETERED` audio rows in `<groupCode>` (`143`, `120`)

### 3.3 Live JSON Payloads for the 3 New `@chart` Variants

#### Variant A: `@chart unit-field`
Emits the slim public song items (so hover tooltips and click-to-`/song/:id` work live from PostgreSQL!):
```js
{
  type: 'chart',
  variant: 'unit-field',
  dimension: 'perspective',
  highlights: ['CAPTIVE_ANIMAL', 'ANIMAL_REVOLUTIONARY'],
  total: 940,
  groups: [
    { code: 'CRITIC_PHILOSOPHER', label: 'Third-Person Critic', count: 400, isHighlight: false },
    ...
  ],
  // Public-only per-song dots (strictly no private fields)
  dots: [
    { id: 76, title: '...', artists: '...', year: 2020, genre: 'metal', code: 'CRITIC_PHILOSOPHER', tone: 'Indictment', vocals: ['Screamed / Growled'] }
  ],
  caption: 'Based on 940 published songs with coded lyrics; each song is assigned one primary point of view.'
}
```

#### Variant B: `@chart profile-shift`
Emits pre-aggregated live profiles for each requested code + `catalogueAverage` + `referenceCode` profile, plus `2` real exemplar songs per code (with `id`, `title`, `artists`, `year`, `genre`, `bpm` — linking cleanly to `/song/:id`):
```js
{
  type: 'chart',
  variant: 'profile-shift',
  dimension: 'perspective',
  defaultCode: 'CAPTIVE_ANIMAL',
  compareCode: 'CRITIC_PHILOSOPHER',
  metrics: [
    { key: 'cleanPct', label: 'Clean singing', unit: '%', min: 0, max: 100, note: 'sound' },
    { key: 'harshPct', label: 'Growls & screams', unit: '%', min: 0, max: 100, note: 'sound' },
    { key: 'outragePct', label: 'Outrage', unit: '%', min: 0, max: 100, note: 'lyrics' },
    { key: 'griefPct', label: 'Grief', unit: '%', min: 0, max: 100, note: 'lyrics' },
    { key: 'medianBpm', label: 'Median speed', unit: ' BPM', min: 80, max: 170, note: 'sound' }
  ],
  catalogueAverage: { n: 940, na: 920, cleanPct: 37.5, harshPct: 45.2, outragePct: 64.5, griefPct: 22.1, medianBpm: 136 },
  profiles: [
    {
      code: 'CAPTIVE_ANIMAL',
      label: 'Captive Animal',
      n: 63, na: 61, sharePct: 6.7,
      values: { cleanPct: 67.2, harshPct: 31.1, outragePct: 33.3, griefPct: 68.3, medianBpm: 125 },
      topTone: 'Lamentation',
      topGenres: ['Punk (24%)', 'Metal (21%)', 'Blues (16%)'],
      topAudience: 'Meat & Dairy Consumers',
      examples: [ { id, title, artists, year, genre, bpm }, ... ]
    },
    ...
  ],
  caption: 'Lyric emotions span all 940 lyric-coded songs; vocal delivery and median speed use the 920 songs with both lyric and sound analyses.'
}
```
*(Can be generalized cleanly if future stories configure their own metric rows — or parameterized for `perspective` vs. `musical_mood`!)*

#### Variant C: `@chart contrast-mirror`
Emits the 3 requested pocket cards (`CAPTIVE_ANIMAL`, `ANIMAL_REVOLUTIONARY`, `OPPRESSOR`) plus comparison metrics from `compareCode` (`CRITIC_PHILOSOPHER`):
```js
{
  type: 'chart',
  variant: 'contrast-mirror',
  dimension: 'perspective',
  compareLabel: 'Critic',
  cards: [
    {
      code: 'CAPTIVE_ANIMAL',
      kicker: 'Inside the cage',
      label: 'Captive Animal',
      n: 63,
      premise: '...',
      bars: [ { label: 'Grief', value: 68.3, compareValue: 23.8 }, ... ],
      topAudience: 'Meat & Dairy Consumers',
      topGenres: ['Punk', 'Metal'],
      medianBpm: 125
    },
    ...
  ],
  caption: 'Caution with small numbers: Animal Revolutionary (10 songs) and Oppressor Persona (27 songs) are tiny pockets in the catalogue...'
}
```

---

## 4. Frontend Panel & UX Specification (`frontend/src/components/explore/data/story/`)

Add three new components and wire them cleanly into `StoryPage.jsx`:
- `UnitFieldPanel.jsx` (`block.variant === 'unit-field'`)
- `ProfileShiftPanel.jsx` (`block.variant === 'profile-shift'`)
- `ContrastMirrorPanel.jsx` (`block.variant === 'contrast-mirror'`)

Match **`docs/story1_who_do_we_hear_from_template.html`** verbatim for layout, softened palette (`#8e8880` warm stone for resting human block, `#de6b38` Ember / `#e2aa4a` Amber for animals, `#58a4cf` / `#6eb887` / `#a584d6` / `#d46a8c` for the expanded 8 bands), explicit 1-to-1 Key bar, `Choose a perspective to inspect:` bordered button tray, animated horizontal bars (`950ms` cubic), and `1,050ms` SVG transitions.

**Production Improvements over the Standalone HTML Preview:**
- **Direct `<Link to="/song/${id}">` navigation:** Clicking a song dot in `UnitFieldPanel`, an example track in `ProfileShiftPanel`, or a `@songs` card should navigate cleanly to `/song/${id}` (standard `Link`), instead of the standalone preview toast.
- **Real album cover art:** Already wired natively via `OpeningPanel.jsx` and `SongsPanel.jsx` using `block.art` / `song.art`.
- **Keyboard & touch tooltips:** Ensure dot inspection works smoothly on touch/keyboard (`focus` / tap) as well as hover, and honour `prefers-reduced-motion: reduce`.

---

## 5. Verification Checklist Before Shipping Story 1

1. Run `backend` automated suite (`npm test` including `lyrics_privacy.test.js`, `legacyAudio.test.js`, and the shipped-stories validator test that parses every `.md` file in `backend/data/stories/`).
2. Confirm `/api/stories` lists `who-do-we-hear-from` ordered nicely after `from-shouts-to-growls`, with album art from Song `76` on the Story index card.
3. Confirm `GET /api/stories/who-do-we-hear-from` resolves every `{{token}}` cleanly from live PostgreSQL and matches every figure displayed inside `unit-field`, `profile-shift`, and `contrast-mirror`.
4. Verify mobile responsiveness (`<= 780px`), light/high-glare comfort, keyboard tab focus across buttons/cards, and `prefers-reduced-motion: reduce`.
