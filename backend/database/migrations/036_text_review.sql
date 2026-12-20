-- 036 - Site text review (admin) and the database-backed text overrides.
-- text_review: the curator's review state per text block of the audit inventory (backend/data/text_inventory.json).
--   PRIVATE (database/dataBoundary.js): never in a snapshot, never read by a public route.
--   text_hash = sha1 of the block's text (digits masked) when the row was saved; a different hash later marks the row stale.
-- site_text: curator overrides for the few strings registered in backend/data/site_text_keys.json. PUBLIC: the site reads
--   it (GET /api/content/text) and a snapshot carries it. No row = the page shows the text written in the code.
CREATE TABLE IF NOT EXISTS text_review (
  text_id      TEXT PRIMARY KEY,
  text_hash    TEXT NOT NULL,
  reviewed     BOOLEAN NOT NULL DEFAULT false,
  decision     TEXT CHECK (decision IN ('ok', 'change', 'cut')),
  edit         TEXT CHECK (edit IS NULL OR length(edit) <= 1000),
  reviewed_at  TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS site_text (
  text_key    TEXT PRIMARY KEY,
  text        TEXT NOT NULL CHECK (length(btrim(text)) > 0 AND length(text) <= 500),
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
