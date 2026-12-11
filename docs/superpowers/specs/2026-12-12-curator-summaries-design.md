# Curator-edited "In short" summaries (design)

Date: 2026-12-12. Status: draft for curator approval. Sequence step 1 of the launch plan (`docs/PROJECT_STATE.md` > Next Tasks).

## Intent and why

Every live song shows two one-sentence AI summaries under "In short": the **lyrics side** (`song_lyric_analysis.lyric_summary`, about 1,030 live songs, ~125 characters) and the **sound side** (`song_audio_analysis.sonic_summary`, about 1,300 live songs, ~118 characters). The curator wants to work through most of the catalogue and rewrite them so they **sound better and always state the one or two things that matter most about the song**. The goal is polish and emphasis, not mainly error correction (curator, 2026-12-12).

The analysis project owns both source tables and adds a new row on every run (the site reads the newest, `LATEST_ANALYSIS` / `LATEST_AUDIO`), so an edit made in place would be hidden by the next run. The curator's text therefore lives in a web-owned table and is overlaid on read.

## Goals

- The curator can read the AI text, write their own, and move to the next song with very little friction (about 2,300 summaries).
- The public site (song page, both sides), Explore > Words blurb and the song workbench show the curator's text when one exists, else the AI text.
- A curator edit **survives every analysis re-run**.
- The curator can mark an AI summary "fine as it is" (so it leaves the queue) and can revert to the AI text.

## Non-goals (deferred, YAGNI)

- Editing from the public song page, bulk find/replace, edit history or versioning, a diff view, detecting that the AI text changed after an edit, summaries for songs that are not live, a second language.
- Writing a summary for a side the song does not show at all (a song with no usable analysis on that side). The overlay only changes the text of a summary the page would already show.
- A full-screen polishing page or a spreadsheet-style inline table (rejected approaches below). Either can be added later as another view over the same table.

## Anti-goals (would make it a failure even if it works)

- A curator edit lost or hidden by an analysis re-run.
- Any admin-only state (who edited, "decided", the AI text next to the curator's) reaching the public payload.
- Touching `song_lyric_analysis` or `song_audio_analysis` (read-only here).
- A new public table that is not classified in the data boundary (the hosted snapshot would break).

## Constraints

- **Data boundary.** The text is shown on the site, so the new table is `PUBLIC_TABLES` in `backend/database/dataBoundary.js` (`test/dataBoundary.test.js` fails otherwise). The restricted web role needs SELECT on it (generated from that list by `scripts/webRoleSql.js`). `npm run smoke:public` must still pass.
- **Single writer.** One service function writes the table (precedent: `curation.setSampleSource`, migration 023, `song_sample_sources`).
- **Server reads the AI text.** The client never supplies the AI text; "AI text is fine" is recorded by the server without taking text from the client.
- **Plain text only**, rendered as text (no HTML, no Markdown).
- **Admin UI standard** (`docs/ADMIN_UI.md`): the panel follows `VideoPanel.jsx` (compact table, panel text 0.85rem, state shown by radios / tags rather than flipping labels).
- **Curator prefers less UI**: no explanatory chrome beyond what is needed to use the control.
- Tests use a unique fixture sentinel (`ZZZSUM`) per the project rule.

## Approaches considered

- **A. Queue in the Songs rail + a "Summaries" panel in the song workbench (chosen by the curator).** Reuses the existing queue, workbench and Next-song machinery, and the Analysis panel sits beside it so the curator sees the codes while writing. Smallest build; one open and one save per song.
- **B. A dedicated full-screen polish page.** Fastest to work through but a second editing screen to build and keep consistent. Rejected for now.
- **C. Inline editing in a table.** Quick to skim, but no context about what the song is about, which is what the curator needs to pick the key things. Possible later as a faster view over the same table.

## Design (the decided parts)

### Storage

Migration `033_song_summaries.sql`, additive, no backfill:

```
song_summaries (
  song_id    INTEGER NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  side       TEXT    NOT NULL CHECK (side IN ('lyrics','sound')),
  text       TEXT    NULL CHECK (text IS NULL OR char_length(btrim(text)) BETWEEN 1 AND 300),
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (song_id, side)
)
```

A row is the curator's **decision** for that song and side:
- no row = undecided (in the queue);
- row with `text` = the curator's text (shown instead of the AI text);
- row with `text` NULL = "AI text is fine" (shown AI text, out of the queue).

"Revert to AI text" deletes the row (the song returns to the queue).

### Writer and route

`curation.setSummary(db, songId, { side, action, text })`, `action` = `save` (text required, trimmed, internal line breaks collapsed to single spaces, 1-300 characters), `accept` (stores NULL text; refused with `BAD_INPUT` when the song has no AI summary on that side, since there is nothing to accept) or `revert` (deletes the row). It returns the reassembled workbench, like the other panel saves. Route `PUT /api/admin/workbench/:id/summary` through the existing `panelSave`. Bad side/action, empty or over-long text, or a missing song are `BAD_INPUT` / not found as the other panel writers do.

### Public reads (overlay)

- Song page lyrics side: `analysis.getSongAnalysis` returns `summary` = the curator text for side `lyrics` when it exists, else `lyric_summary`.
- Song page sound side: `audioAnalysis.buildBlock` returns `summary` the same way for side `sound`.
- Explore > Words: `words.js` `SONGS_SQL` LEFT JOINs the table and `s` keeps its rule (lyrics summary, else sound summary) using the effective text of each side.
- The overlay changes text only. It never makes a hidden side appear (a junk-hidden or stale lyric analysis stays hidden; no OK audio row stays no audio block), and the public payload gets **no new fields** (no "edited" flag).
- Not overlaid: the admin audio-genres panel (`curation.js` `genre`/`sonic_summary` rationale list), which shows each model's own output to the curator.

### Queue

New rail queue **`polish-summaries`** ("Polish summaries") in the Songs area (add to `QUEUE_NAMES`, `queueWhere`, `QueueRail`, `SongQueueList` titles, `SongsArea`; the rail shows the count, and there is **no Dashboard row**: the Dashboard's four-row cap would push the existing priority rows out; add one later if wanted). A song is listed when it is **live** (`status='included' AND published=true`) and, for at least one side, the page would show an AI summary and the curator has no row:

- lyrics: the song's `LATEST_ANALYSIS` row (already gated, so junk/stale are excluded) has a non-blank `lyric_summary`, and no `song_summaries` row for `lyrics`;
- sound: the song's `LATEST_AUDIO` OK row has a non-blank `sonic_summary`, and no row for `sound`.

Default order is the queue's normal order (by id). Search works as in other queues.

### Workbench panel

New `SummariesPanel.jsx` in the workbench main column directly under `AnalysisPanel`. Per side (Lyrics, Sound): a small table with the **AI text** (read-only), the curator's text box prefilled with the curator's text or, when undecided, with the AI text so the curator edits it in place (a character counter `n / 300`), and buttons **Save**, **AI text is fine** (undecided only), **Revert to AI** (when decided). A decided side shows a small "Edited" or "AI text kept" tag. `getWorkbench` carries `summaries: { lyrics: { ai, curator, decided }, sound: { ... } }` (admin only).

Next-song navigation is the existing pinned-bar Next/Prev (the queue passes `ids` in router state). When both sides are decided the panel says so; moving on is the existing Next button (no new navigation code).

### Docs and tests

- Tests: service (`save`/`accept`/`revert`, validation, `accept` with no AI text, overlay reads for song page lyrics and sound, Words payload, queue membership, a re-run simulated by inserting a newer analysis row does not displace the curator's text), route test (auth, `BAD_INPUT`), a public-payload test that no admin-only field leaks, and the boundary test passes with the new table classified. Frontend: pure helpers in `utils/` node-tested (decision state, character count, panel view model).
- Docs at the end of the work: `CLAUDE.md` (new service paragraph and boundary list), `PRD.md` feature inventory, `PROJECT_STATE.md` and `PROJECT_PLAN.md`, `docs/PUBLISH_SNAPSHOT.md` if it lists public tables.

## Calls I made (curator can overrule)

1. 300-character limit (the AI summaries are about 120-165).
2. The queue is **live songs only**, since the curator is polishing what the public sees; unpublished songs get edited later from the same panel by hand.
3. "AI text is fine" is stored as a NULL-text row rather than a separate flag column.
4. `save` is allowed only for a side that already shows on the page (a visible lyric analysis row, or an OK audio row), even when its AI summary is blank, so the curator can write a missing one; otherwise `BAD_INPUT`. `accept` additionally needs a non-blank AI summary. The overlay never creates a side, and the panel offers no editor for a side with nothing to show.
5. The admin audio-genres panel keeps showing the AI's own text.
6. No edit history or "AI text changed since you edited" warning for now.

## Left to the builder

Exact SQL for the queue predicate (reusing `LATEST_ANALYSIS` / `LATEST_AUDIO` and the live gate), the panel's markup and CSS within the admin standard, the dashboard queue row wiring, and the test fixtures.

## Smoke test (for the curator, after the build)

1. Open Songs > Polish summaries; the count is about the number of live songs with an AI summary on either side.
2. Open a song; both sides show the AI text and an editor. Edit the lyrics side and Save; reload: the text stays, tag says Edited.
3. Open the public song page: "In short" shows your text on that side and the AI text on the other.
4. Click "AI text is fine" on the other side; the song leaves the queue; Next goes to the next song.
5. Revert one side; the song returns to the queue and the public page shows the AI text again.
6. Check Explore > Words for that song shows your text in its blurb.
