// Taking a playlist away: YouTube links and copy-able text. Pure, so it is tested directly.

// How many videos YouTube keeps in one temporary list. Measured 2026-12-20: 60 ids opened a list of exactly 50
// ("1 / 50"), so a longer list is split into parts of 50 rather than silently losing songs.
export const YOUTUBE_LIST_CAP = 50;

export const isYoutubeId = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{11}$/.test(s);

// Song rows are `{id, title, artists: string[], youtube_id: string|null}` (the shape of /songs/by-ids and
// /search/export). A row with no usable video is skipped and counted; a video that appears twice is kept once
// (not counted as skipped: the song's video is already in the list).
//
// NOTE: the `watch_videos` link is not documented by YouTube. It was seen working on 2026-12-20 (a 303 redirect to
// a temporary, unsigned-in playlist). If YouTube stops honouring it, "Copy list" is the fallback.
export function youtubeParts(songs, perList = YOUTUBE_LIST_CAP) {
  const ids = [];
  const seen = new Set();
  let skipped = 0;
  for (const s of songs) {
    if (!isYoutubeId(s.youtube_id)) { skipped++; continue; }
    if (seen.has(s.youtube_id)) continue;
    seen.add(s.youtube_id);
    ids.push(s.youtube_id);
  }
  const parts = [];
  for (let i = 0; i < ids.length; i += perList) {
    const chunk = ids.slice(i, i + perList);
    parts.push({
      url: `https://www.youtube.com/watch_videos?video_ids=${chunk.join(',')}`,
      from: i + 1,
      to: i + chunk.length,
      count: chunk.length,
    });
  }
  return { parts, skipped };
}

// One "Title – Artist, Artist" line per song, for pasting into a converter such as Soundiiz or TuneMyMusic.
export function listText(songs) {
  return songs
    .map((s) => {
      const artists = Array.isArray(s.artists) ? s.artists.join(', ') : (s.artists || '');
      return artists ? `${s.title} – ${artists}` : s.title;
    })
    .join('\n');
}
