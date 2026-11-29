-- 031 - an artist's vegan stance, curator-set in the artist workbench Story section (the analysis project's six-value
-- scheme). NULL = not set. Written only by services/artists.js `update`; the analysis's staged suggestion is taken only
-- by the curator's click (artistEnrichment.acceptStory). Not shown on the public site.
-- Additive and idempotent.
ALTER TABLE artists ADD COLUMN IF NOT EXISTS vegan_stance TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'artists_vegan_stance_check') THEN
    ALTER TABLE artists ADD CONSTRAINT artists_vegan_stance_check CHECK (vegan_stance IS NULL OR vegan_stance IN (
      'EXPLICIT_VEGAN_BAND', 'VEGAN_MEMBERS', 'VEGETARIAN_OR_ANIMAL_RIGHTS', 'THEMATIC_OR_SINGLE_SONG', 'SEARCHED_UNVERIFIED', 'NOT_SEARCHED'));
  END IF;
END $$;
