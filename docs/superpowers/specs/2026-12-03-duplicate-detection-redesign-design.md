# Duplicate Song Detection redesign (short design)

Date: 2026-12-03. Size: small change (one screen, one read endpoint). Status: awaiting curator approval.

## Intent and why
The curator can't choose which song in a duplicate group to remove: the oldest is always "Recommended to Keep" with no remove button. Sometimes the older song is the one to go. The screen also shows too little to decide with (no status, published, lyrics, analysis or videos) and ignores the admin UI standard (`docs/ADMIN_UI.md`): it uses inline `<style jsx>`, emoji and hard-coded colours.

## Goals
- Every song in a group has its own remove control; nothing is pre-selected as keep or remove.
- Each row shows what the curator needs to judge it: status, published, has real lyrics, has analysis, video count, Spotify id, added date, plus title / artists / album.
- Screen follows `docs/ADMIN_UI.md`: `.adm-list` / `.adm-head` / `.adm-row` table per group, `.adm-pill` for status, small `.adm-x` remove button with `title` + `aria-label`, tokens only, no emoji, no `<style jsx>`.
- The per-row action is **Reject** (curator decision 2026-12-03), not a permanent delete. Nothing is destroyed: lyrics, analysis, videos and the Spotify id stay on the row.

## Non-goals
- No change to the duplicate matching rules (`services/duplicates.js` titlesMatch / artistsMatch) or "Not a duplicate" dismissal behaviour. Only the scan's input changes: rejected songs are skipped.
- No merge of one song into another (not asked; the artist merge is a separate feature).
- The permanent-delete route `DELETE /api/admin/songs/:id` is untouched (the Spotify Issues tab still uses it).

## Anti-goals
- Anything that makes removing the wrong song easier. No lyric text, transcript or sample data may reach the browser (existence flags only; `lyrics_privacy.test.js` must stay green).

## Constraints
- `song_lyrics` is local-only: only a boolean from the shared `curation.HAS_LYRICS_SQL` (junk-flagged lyrics count as none). Analysis flag via the shared `hasAnalysisExists` / `LATEST_ANALYSIS` helpers, so it agrees with every other read.
- The scan currently reads every status. Because Reject keeps the row, **the scan must skip `status='rejected'` songs**, or a rejected duplicate would be flagged forever. Side effect (intended): any group that already has a rejected member, from earlier work or band check, stops being flagged.
- `staging.rejectSong` already exists (sets `status='rejected'`, unpublishes) behind `POST /api/admin/songs/:id/reject`; reuse it, write no new reject logic. A rejected song keeps its Spotify id, so a Spotify pull sees it as known and does not re-add it.

## Approaches considered
1. **Reject per song (chosen, curator's call).** Reversible, keeps all curated data and the Spotify id. Cost: the scan must skip rejected songs.
2. Permanent delete (the old behaviour). Not chosen: destroys lyrics, analysis and videos, and may let a Spotify pull re-add the track as pending.
3. Merge duplicates (move lyrics/analysis to the keeper). Not chosen: much larger, not requested.

## Design
- **Backend:** `GET /api/admin/duplicate-songs` skips rejected songs and adds per song `status`, `published`, `has_lyrics`, `has_analysis`, `video_count` (and `spotify_id` presence). The query moves out of the route into `services/duplicates.js` (a `loadSongs(db)` helper) so it can be tested. `recommendedAction` is dropped; groups keep oldest-first order and `confidence`.
- **Frontend:** `DuplicateManager.jsx` rewritten on the shared admin classes; both tabs (Duplicates, Spotify issues) move off the inline CSS, since they share one style block. Per group: header (group number, confidence pill, **Not a duplicate**), then the table. Columns: Song (flexible), Status, Published, Lyrics, Analysis, Videos, Added, Reject.
- **Reject flow:** one click per row calls the existing reject route, then the scan reloads; a group left with one song disappears. No confirm, because it is reversible. A message names the song and says it can be brought back with **Re-include** in the song workbench.
- **Tests:** node:test for the new service query (own sentinel, e.g. `ZZZDUP`: rejected songs skipped, the flags correct, no lyric text in the payload).

## Left to the builder / my calls (correct any)
- Spotify Issues tab gets the same table styling and keeps its permanent-delete button and confirm; its checks are untouched.
- No confirm and no undo button on Reject (my call: Re-include already exists; an undo would have to remember the song's earlier status). **Amended after the final review:** a Live song does get a confirm, because Reject unpublishes it and Re-include does not publish it again; the success message says so.
- The per-row control is a small text button "Reject" in a fixed column rather than an ✕, since it is not a delete (my call).
- Exact pill wording and column widths.
