-- Whether visitors can watch each video, as YouTube last answered (services/videoCheck.js is the only writer).
-- watch_problem NULL = it plays, or it has not been checked yet (watch_checked_at tells which).
-- Adds only; safe to run again.

ALTER TABLE youtube_videos ADD COLUMN IF NOT EXISTS watch_problem TEXT
  CHECK (watch_problem IN ('age_restricted', 'no_embed', 'gone'));
ALTER TABLE youtube_videos ADD COLUMN IF NOT EXISTS watch_checked_at TIMESTAMP;
