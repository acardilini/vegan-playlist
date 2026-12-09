# Data Stories: a guide for the people writing them

This is a guide, not a rulebook. It describes what a Data Story is for, how the first one is built, and what the machinery can do today, so a new story can be drafted well without reading the code. Where it says "usually" or "tends to", use judgement. The only things that are enforced are the few mechanical limits in section 6, and the build fails loudly if you cross them.

The model to learn from is the one existing story, **From shouts to growls** (`backend/data/stories/from-shouts-to-growls.md`). Read it first; it is about 400 words and everything below is a commentary on it.

## 1. What a story is for

The Vegan Playlist is a curated catalogue of vegan-themed music with a lot of analysis behind it (lyric coding, sound analysis, years, genres). The Explore > Data tabs let someone dig through that themselves. **Stories are the guided side:** one short, finished argument about the catalogue, told in a single scroll, that a curious visitor can read in two or three minutes and come away understanding something they did not know.

A good story:

- **answers one question** a non-expert could care about ("how did the voices of this music change?"), not a survey of everything we have;
- **shows, then says**: each claim is backed by a chart or by songs the reader can click, right where the claim is made;
- **ends by handing the reader to the music**: a link into Browse filtered to what the story was about, and song cards that open the song page.

The reader is a visitor who may know nothing about hardcore punk, vegan advocacy or our coding scheme. Write for them, not for the analysis team.

## 2. Voice and style (indicative)

The existing story shows the register. Roughly:

- **Plain, concrete and calm.** Short sentences, everyday words. "A lot of the music in this catalogue is loud. What has changed over the decades is the kind of loud." Say "shouted" or "rapped", not `RAW_SHOUTED` or "vocal style".
- **Counting, not explaining.** We can say *what* changed and *when*. We usually cannot say *why*, and the story says so rather than guessing ("shows how the voices of the cause changed, though not why"). Avoid causal claims, motives and "because".
- **Respectful of the music, neutral about the cause.** The stories describe a body of music, not argue for or against anything. No slogans, no calls to action beyond "explore these songs", no moralising, no emoji, no hype words.
- **Honest about what the picture is.** The story states plainly that this is *this catalogue*, curated here, not all vegan music, and that a song can carry more than one label. It does this once, near the end, in one calm sentence, not as a wall of caveats.
- **The author's interpretive words are allowed in moderation** ("the growl had arrived", "held its ground") but keep them modest and true to the numbers beside them. They are not machine-checked, so re-read them against the chart.
- **Let the songs be people's work.** Song captions are short, concrete and about what the reader will hear ("Shouted, with a chant."), not review-speak.

## 3. Shape of a story (a tendency, not a template)

The model story moves like this, and most stories will probably want something similar:

1. **Opening panel**: title, one-line subtitle, a mosaic of album art from the story's songs. This is the cover.
2. **A hook and a method in two or three sentences**: what the story is about, then what was actually counted ("We listened to every song in the catalogue that has a sound analysis and noted how it is sung..."). Naming the basis early is what makes the later numbers trustworthy.
3. **Scenes, usually by decade**: a short paragraph with two or three figures, then the chart that shows them, then two or three song cards that *sound like* what was just described. The rhythm is **prose, chart, songs**, repeated three or four times.
4. **A turn**: where the story changes ("By the 1990s, the growl had arrived"). The chart can show the earlier period as grey ticks so the change is visible.
5. **The long view**: a line chart across all decades to pull it together, then a last row of songs showing the range.
6. **One honest closing paragraph**: what this is a picture *of*, and what it is not.
7. **Closing panel**: a button into Browse ("Explore the growled songs").

Length is not fixed, but the model runs to about four or five short paragraphs of prose, three charts and eight songs. A story that needs much more is probably two stories. Fewer, better songs beat many.

## 4. Choosing and testing a story idea

A story idea is a question the data can answer with a visible pattern. Before writing anything, **check the data actually shows it**, with the real figures. A flat result is not a failure (a story about what did *not* change can be interesting), but a story written first and checked afterwards tends to overclaim.

Good ideas usually have:

- a clear axis (most often **decade**, since that is what the engine charts today);
- a handful of codes to follow (three to six; more turns the chart to noise);
- a few songs that are obvious exemplars, so the reader can hear the pattern;
- enough songs behind each period that the numbers mean something.

Ideas already noted by the curator, each a sketch you can reshape or replace (the figures are from design time; read live ones):

- **From accusation to resistance**: lyrical tone by decade (e.g. the share of "Indictment" falling while "Resistance" rises).
- **What the songs are angry about**: the most common themes and targets, ranked, each with exemplar songs. *Needs machinery that is not built yet (see section 6).*
- **The long road from 1967**: growth of the catalogue by year, with milestone songs. Framed as the **catalogue's** growth, never the movement's, because curation shapes the curve. *Also not built yet.*

You are welcome to propose better ones. Ideas that fit the analysis you already know best (themes, targets, frames, moods, instrumentation, samples, tempo, language, genre over time) are probably the strongest, because you know where the data is solid and where it is thin.

## 5. Honest numbers (the habits that matter most)

These are why the stories can be trusted. The first three are enforced by the engine; the rest are habits.

- **Every figure comes from the data, never typed.** Write `{{pct vocal_style RAW_SHOUTED 1980}}`, not "74%". The server fills it from the same calculation the chart uses, so prose and chart cannot disagree, and the story stays true as songs are added or re-analysed.
- **Small groups are withheld.** A decade with fewer than 10 songs is not plotted and cannot be quoted. As a habit, do not make a *statement* about a group of fewer than about 30 songs.
- **Only live songs count** (included and published). Lyric fields come from the latest public coding pass; sound fields from the latest successful sound analysis.
- **State the denominator.** Each chart caption says how many songs it rests on and whether shares add to more than 100% (a song can carry several voices or themes). Keep that in mind in the prose too: these are shares of songs *carrying* a code, not a partition.
- **Be clear about coverage.** Only the songs with a sound analysis, or with a lyric coding, are in the count, and those are subsets of the catalogue. Name which subset the story is about.
- **Decade means the album's release date.** A reissue or compilation can place an old song in a later decade, so be a little careful with claims about "the first" or "the earliest" anything.
- **Describe patterns in the catalogue, not in the world.** "Songs in this catalogue", not "vegan music did". The curator chooses what is in the catalogue.
- **Check every caption against the coding.** "Shouted, with a chant" must be true of that song's analysis. The engine cannot check it. Pick exemplars by querying the codes, then read the song's real coding.
- **Choose songs for range, not just fame.** Include the obscure alongside the well known where the coding supports it.

## 6. What the machinery can do today

A story is a Markdown file with a small header, `@` block lines, and prose in between. It is served live: the curator can edit the file, refresh, and see the change.

```
---
title: From shouts to growls
subtitle: How the voices of vegan music changed, 1980 to now
order: 1
---
@opening songs=1398,274,1372,198
Prose goes here, with figures as tokens: {{pct vocal_style RAW_SHOUTED 1980}} of the songs...

@chart decade-bars dimension=vocal_style codes=RAW_SHOUTED,GANG_CHANT decade=1980

@songs
1398 | Shouted, with a chant.
274 | Shouted, with a chant.

@chart decade-lines dimension=vocal_style codes=HARSH_SCREAMED_GROWL,RAW_SHOUTED

@closing browse=vocal_style:HARSH_SCREAMED_GROWL label="Explore the growled songs"
```

**Built and available now**

| Piece | What it does |
|---|---|
| `@opening songs=ids` | Cover panel with an album-art mosaic. |
| `@chart decade-bars dimension=... codes=... decade=NNNN` | Shares of songs carrying the chosen codes in one decade, with the previous decade as grey ticks. |
| `@chart decade-lines dimension=... codes=...` | The chosen codes across all decades. |
| `@songs` then `id \| caption` rows | A row of song cards (art, title, band, year from the data, your caption, link to the song page). |
| `@closing browse=key:value label="..."` | A button that opens Browse with that filter applied. |
| `{{pct <dimension> <code> <decade>}}`, `{{n <dimension> <decade>}}` | A share, and the number of songs behind a decade. |
| Dimensions | **`vocal_style`** (sound, multi-value) and **`lyrical_tone`** (lyrics, one value per song). Codes are the codebook codes; labels come from the codebooks. |

**Mechanical limits (these fail the build, with a clear message, rather than reaching a reader)**

- Prose containing a `%` or a digit outside a `{{token}}` is rejected. Four-digit years and decades ("1980", "1980s") are fine as scope labels; spell small numbers out as words ("three songs").
- A song caption may not contain a digit (the card already shows the year).
- A song id that is not live, an unknown code, an unknown dimension, or a token that cannot be resolved (including a decade under the 10-song floor) fails the story.
- Stories never read lyrics, transcripts or audio samples, and must not quote them. Song cards show only title, artists, year and album art plus your caption.

**Designed but not built.** A year-columns panel (songs per year with milestone songs), a ranked-bars panel (top themes or targets with counts), and more dimensions for the engine (themes, targets, frames, actions, moods, genre and so on). If a good story needs one of these, say so in your notes (section 8). The main project builds them as needed, one story at a time. Do not work around the limits by typing figures or images into the prose.

## 7. Practicalities

- **Slug and order**: the file name is the slug (`from-shouts-to-growls.md`); `order` sets its place on the Stories index.
- **Prose** is ordinary Markdown: short paragraphs, no raw HTML, no headings needed inside the story (the panels provide structure).
- **No emoji, no images in the prose, no links out.** Song cards are how a reader reaches a song.
- **Phone first**: everything is one column, so avoid prose that depends on "the chart on the right".
- **Reduced motion and no-JavaScript reading** are handled by the page; you do not need to do anything.

## 8. How to hand a draft over

Drafts are written in the story format above, so the curator can edit the file directly. With each draft, a short covering note is very welcome (a few lines, not a report):

- **The question** the story asks, and the one-sentence answer the data gives.
- **The basis**: which subset of the catalogue it rests on, how many songs, and any period that is thin.
- **Figures you checked** against the live data, and anything that surprised you or that you were unsure of.
- **Claims to verify**: interpretive phrases and caption claims that the engine cannot check.
- **What you needed but the engine cannot do yet** (a new dimension, a new panel), so it can be built before the story ships.

The main project then loads the story, runs the tests that parse every shipped story, and the curator reads and rewrites it in their own words before it goes live. The curator has the final say on wording, songs and whether a story ships at all.

## 9. A soft checklist before you hand over

- Does it answer one question, and could a stranger say what it was in a sentence?
- Does every figure in the prose come from a token, and does the chart beside it show the same thing?
- Are the songs there because the coding supports them, not just because they are famous?
- Does the closing paragraph say what the picture is a picture *of*?
- Would it still read as true if a few hundred songs were added next year?
- Would the curator be comfortable with their name on the site next to it?
