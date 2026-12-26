-- 037 - YouTube Music links, in the same table as the other platform links (028). Additive; re-runnable; no backfill
-- (the admin "Find links" run fills them).
-- A link made from a song's own video (source 'youtube_video') is only as good as that video: the trigger below removes
-- it when the video is removed or changed, whichever screen or script does it, and lets the song be searched again
-- (not after a rejected link: the search could offer the same video back). A link found by search is left alone.
-- youtube_music_searched_at marks a song the run has already searched YouTube for, so it is not searched twice (each
-- search spends part of a daily allowance).
ALTER TABLE song_platform_links DROP CONSTRAINT IF EXISTS song_platform_links_platform_check;
ALTER TABLE song_platform_links ADD CONSTRAINT song_platform_links_platform_check
  CHECK (platform IN ('deezer', 'apple_music', 'tidal', 'youtube_music'));
ALTER TABLE song_platform_links DROP CONSTRAINT IF EXISTS song_platform_links_source_check;
ALTER TABLE song_platform_links ADD CONSTRAINT song_platform_links_source_check
  CHECK (source IN ('isrc', 'search', 'youtube_video'));
ALTER TABLE songs ADD COLUMN IF NOT EXISTS youtube_music_searched_at TIMESTAMP;

CREATE OR REPLACE FUNCTION drop_youtube_music_link() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE gone text;
BEGIN
  DELETE FROM song_platform_links l
   WHERE l.song_id = OLD.song_id AND l.platform = 'youtube_music' AND l.source = 'youtube_video'
     AND l.url = 'https://music.youtube.com/watch?v=' || OLD.youtube_id
     AND NOT EXISTS (SELECT 1 FROM youtube_videos v WHERE v.song_id = OLD.song_id AND v.youtube_id = OLD.youtube_id)
  RETURNING l.status INTO gone;
  IF gone <> 'rejected' THEN
    UPDATE songs SET youtube_music_searched_at = NULL WHERE id = OLD.song_id;
  END IF;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS youtube_videos_drop_music_link ON youtube_videos;
CREATE TRIGGER youtube_videos_drop_music_link AFTER DELETE OR UPDATE OF youtube_id, song_id ON youtube_videos
  FOR EACH ROW EXECUTE FUNCTION drop_youtube_music_link();
