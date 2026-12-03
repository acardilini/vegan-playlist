// Duplicate-song detection. A pair is a candidate ONLY when the normalised
// title AND the normalised artist both match — the same conservative rule the
// 1.2/1.3 dedup used, so different bands sharing a song title are not flagged.

const { HAS_LYRICS_SQL } = require('./curation');
const { hasAnalysisExists } = require('./analysis');

// Every song the scan looks at, with the flags the curator judges a duplicate by. Rejected songs are
// skipped (rejecting is how a duplicate is dealt with, so a rejected one must not be flagged again).
// Existence flags only: no lyric text leaves the database.
async function loadSongs(db) {
  const r = await db.query(`
    SELECT s.id, s.title, s.status, s.published, s.created_at, s.popularity,
           string_agg(a.name, ', ' ORDER BY a.name) AS artists,
           al.name AS album_name,
           s.spotify_id IS NOT NULL AS has_spotify_id,
           ${HAS_LYRICS_SQL} AS has_lyrics,
           ${hasAnalysisExists('s')} AS has_analysis,
           (SELECT COUNT(*)::int FROM youtube_videos yv WHERE yv.song_id = s.id) AS video_count
    FROM songs s
    LEFT JOIN song_artists sa ON s.id = sa.song_id
    LEFT JOIN artists a ON sa.artist_id = a.id
    LEFT JOIN albums al ON s.album_id = al.id
    WHERE s.status IS DISTINCT FROM 'rejected'
    GROUP BY s.id, al.name
    ORDER BY s.title, s.created_at`);
  return r.rows;
}

function normalizeText(text) {
  if (!text) return '';
  return text.toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ').trim();
}

function titlesMatch(a, b) {
  const t1 = normalizeText(a), t2 = normalizeText(b);
  if (!t1 || !t2) return false;
  if (t1 === t2) return true;
  if (t1.includes(t2) || t2.includes(t1)) return true;
  const w1 = t1.split(' ').filter(w => w.length > 2);
  const w2 = t2.split(' ').filter(w => w.length > 2);
  if (!w1.length || !w2.length) return false;
  const common = w1.filter(w => w2.includes(w));
  return common.length / Math.max(w1.length, w2.length) >= 0.6;
}

function artistsMatch(a, b) {
  const a1 = normalizeText(a), a2 = normalizeText(b);
  if (!a1 || !a2) return false;
  return a1 === a2 || a1.includes(a2) || a2.includes(a1);
}

function isDuplicatePair(s1, s2) {
  return titlesMatch(s1.title, s2.title) && artistsMatch(s1.artists, s2.artists);
}

function pairKey(a, b) {
  const x = Number(a), y = Number(b);
  return x < y ? `${x}:${y}` : `${y}:${x}`;
}

function findDuplicateGroups(songs, dismissedKeys = new Set()) {
  const groups = [];
  const processed = new Set();
  for (let i = 0; i < songs.length; i++) {
    if (processed.has(songs[i].id)) continue;
    const dupes = [songs[i]];
    for (let j = i + 1; j < songs.length; j++) {
      if (processed.has(songs[j].id)) continue;
      if (isDuplicatePair(songs[i], songs[j]) && !dismissedKeys.has(pairKey(songs[i].id, songs[j].id))) {
        dupes.push(songs[j]); processed.add(songs[j].id);
      }
    }
    if (dupes.length > 1) {
      dupes.sort((a, b) => {
        if (a.created_at !== b.created_at) return new Date(a.created_at) - new Date(b.created_at);
        return (b.popularity || 0) - (a.popularity || 0);
      });
      groups.push({
        groupId: groups.length + 1,
        songs: dupes,
        confidence: dupes.length > 2 ? 'high' : 'medium',
      });
    }
    processed.add(songs[i].id);
  }
  return groups;
}

module.exports = { loadSongs, normalizeText, titlesMatch, artistsMatch, isDuplicatePair, findDuplicateGroups, pairKey };
