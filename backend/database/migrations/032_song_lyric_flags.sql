-- 032 - song_lyric_flags: the yes/no facts about each song's lyrics that PUBLIC reads need, without the text.
-- The live site's database role cannot read song_lyrics (copyright), yet every public analysis read hides a song's
-- analysis when its lyrics are flagged junk, blank or stale, and the Explore map requires real lyrics. Those reads now
-- use this table, which holds only derived flags and travels in a snapshot; a trigger keeps it in step with song_lyrics,
-- so no writer of song_lyrics needs to know about it.
--   lyrics_present  = there is non-blank text
--   lyrics_blank    = the text is blank (a CLEARED row), distinct from NULL (no text at all): both are "not present"
-- Additive and idempotent: it only creates a table, a function and a trigger and fills the table from song_lyrics.
CREATE TABLE IF NOT EXISTS song_lyric_flags (
  song_id             INTEGER PRIMARY KEY,
  lyrics_present      BOOLEAN NOT NULL DEFAULT false,
  lyrics_blank        BOOLEAN NOT NULL DEFAULT false,
  junk_kind           VARCHAR,
  analysis_stale_since TIMESTAMP
);

CREATE OR REPLACE FUNCTION sync_song_lyric_flags() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM song_lyric_flags WHERE song_id = OLD.song_id;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.song_id IS DISTINCT FROM OLD.song_id THEN
    DELETE FROM song_lyric_flags WHERE song_id = OLD.song_id;
  END IF;
  INSERT INTO song_lyric_flags (song_id, lyrics_present, lyrics_blank, junk_kind, analysis_stale_since)
  VALUES (NEW.song_id,
          COALESCE(btrim(NEW.lyrics) <> '', false),
          COALESCE(btrim(NEW.lyrics) = '', false),
          NEW.junk_kind,
          NEW.analysis_stale_since)
  ON CONFLICT (song_id) DO UPDATE SET
    lyrics_present = EXCLUDED.lyrics_present,
    lyrics_blank = EXCLUDED.lyrics_blank,
    junk_kind = EXCLUDED.junk_kind,
    analysis_stale_since = EXCLUDED.analysis_stale_since;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS song_lyrics_flags_sync ON song_lyrics;
CREATE TRIGGER song_lyrics_flags_sync
  AFTER INSERT OR UPDATE OR DELETE ON song_lyrics
  FOR EACH ROW EXECUTE FUNCTION sync_song_lyric_flags();

-- Fill from what exists now (and repair any drift when this file is run again).
INSERT INTO song_lyric_flags (song_id, lyrics_present, lyrics_blank, junk_kind, analysis_stale_since)
SELECT song_id, COALESCE(btrim(lyrics) <> '', false), COALESCE(btrim(lyrics) = '', false), junk_kind, analysis_stale_since
  FROM song_lyrics
ON CONFLICT (song_id) DO UPDATE SET
  lyrics_present = EXCLUDED.lyrics_present,
  lyrics_blank = EXCLUDED.lyrics_blank,
  junk_kind = EXCLUDED.junk_kind,
  analysis_stale_since = EXCLUDED.analysis_stale_since;
DELETE FROM song_lyric_flags f WHERE NOT EXISTS (SELECT 1 FROM song_lyrics l WHERE l.song_id = f.song_id);
