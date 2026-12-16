-- 034 - the hosted suggestions box. Run on the hosted database AND locally (the local copy lets the tests and
-- the pull script run against real structure). Visitors' suggestions wait here until the curator pulls them
-- (scripts/pullSuggestions.js) and the row is then deleted from the host.
-- No foreign keys on purpose: a snapshot restore drops and recreates songs and artists, and a suggestion must
-- survive that until it is pulled. song_id / artist_id are only checked when the row is written.
-- No email, name, address or user agent column exists: nothing about the sender is stored.
-- Insert-only for the live site (database/dataBoundary.js INSERT_ONLY): the live role gets INSERT and SELECT (id).
-- The dump excludes this table's structure AND data (scripts/snapshotCommand.js), so a restore never touches it.
CREATE TABLE IF NOT EXISTS visitor_suggestions (
  id            SERIAL PRIMARY KEY,
  kind          TEXT NOT NULL CHECK (kind IN ('new_song', 'broken_link', 'song_details', 'artist_details', 'vegan_stance')),
  song_id       INTEGER,
  artist_id     INTEGER,
  title         TEXT CHECK (title IS NULL OR char_length(title) <= 200),
  artist_name   TEXT CHECK (artist_name IS NULL OR char_length(artist_name) <= 200),
  album         TEXT CHECK (album IS NULL OR char_length(album) <= 200),
  release_year  INTEGER CHECK (release_year IS NULL OR release_year BETWEEN 1000 AND 2100),
  field         TEXT CHECK (field IS NULL OR char_length(field) <= 40),
  link          TEXT CHECK (link IS NULL OR char_length(link) <= 300),
  evidence_url  TEXT CHECK (evidence_url IS NULL OR char_length(evidence_url) <= 300),
  note          TEXT CHECK (note IS NULL OR char_length(note) <= 500),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
