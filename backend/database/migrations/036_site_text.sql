-- 036 - Site text: the curator's edits to the static text of a few public pages (Admin > Site text).
-- site_text: overrides for the strings registered in backend/data/site_text_keys.json. PUBLIC (database/dataBoundary.js):
--   the site reads it (GET /api/content/text) and a snapshot carries it. No row = the page shows the text written in the code.
CREATE TABLE IF NOT EXISTS site_text (
  text_key    TEXT PRIMARY KEY,
  text        TEXT NOT NULL CHECK (length(btrim(text)) > 0 AND length(text) <= 500),
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
