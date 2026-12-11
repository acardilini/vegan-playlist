-- 033 - the curator's decision on each AI-written "In short" summary of a song (one row per song and side).
-- The analysis project owns song_lyric_analysis.lyric_summary and song_audio_analysis.sonic_summary and adds a new row on every
-- run, so a curator edit cannot live there. It lives here, web-owned, and is overlaid when the public reads are built.
-- side 'lyrics' = the lyrics half of Song analysis, 'sound' = The Sound half.
-- A row is the curator's decision: text = the curator's wording (shown instead of the AI's); text NULL = "the AI text is
-- fine" (the AI text shows, the song leaves the Polish summaries queue); no row = undecided. Reverting deletes the row.
-- Public table (the text is shown on the site): classified in backend/database/dataBoundary.js. Additive; no backfill.
-- Deleting a song removes its rows.
CREATE TABLE IF NOT EXISTS song_summaries (
  song_id    INTEGER NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
  side       TEXT    NOT NULL CHECK (side IN ('lyrics', 'sound')),
  text       TEXT    NULL CHECK (text IS NULL OR char_length(btrim(text)) BETWEEN 1 AND 300),
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (song_id, side)
);
