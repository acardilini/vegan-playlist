-- 035 - LOCAL ONLY (never run on the host): where pulled suggestions land.
-- New-song suggestions go into the existing song_submissions inbox (hosted_suggestion_id remembers which hosted row
-- each came from, so a repeated pull cannot import it twice). The other four kinds become suggestion_reports.
-- A report is only ever read and marked: nothing a visitor sends changes songs or artists.
-- Private tables (database/dataBoundary.js).
CREATE TABLE IF NOT EXISTS suggestion_reports (
  id            SERIAL PRIMARY KEY,
  hosted_id     INTEGER NOT NULL UNIQUE,
  kind          TEXT NOT NULL CHECK (kind IN ('broken_link', 'song_details', 'artist_details', 'vegan_stance')),
  song_id       INTEGER,
  artist_id     INTEGER,
  field         TEXT,
  note          TEXT,
  link          TEXT,
  evidence_url  TEXT,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'dismissed')),
  created_at    TIMESTAMPTZ,
  pulled_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE song_submissions ADD COLUMN IF NOT EXISTS hosted_suggestion_id INTEGER UNIQUE;
