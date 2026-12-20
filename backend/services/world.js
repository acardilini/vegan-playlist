// The Explore > World payload: where the music comes from, in ONE response (the pattern of dataset.js and words.js).
// Countries are the CONFIRMED artists.country of the artists credited on live songs, resolved to the atlas's numeric
// ids; International, blanks and unknown names are simply not placed. The song fields come from dataset.getDataset
// so lyric and sound gating stays in one place. Read-only. Nothing here may touch lyric, transcript or sample text,
// curator notes, enrichment proposals, or (while the gate is off) the artist stance.
const dataset = require('./dataset');
const worldAtlas = require('./worldAtlas');

const CACHE_MS = 60 * 1000;
const RETRY_MS = 10 * 1000; // after a failed rebuild, serve the last good copy this long before trying again

// Public wording for the stance layer. Only used when the gate is open (getWorldPayload(db, {stance: true})).
const STANCE_LABELS = {
  EXPLICIT_VEGAN_BAND: 'Explicit vegan band',
  VEGETARIAN_OR_ANIMAL_RIGHTS: 'Vegetarian / animal rights',
  VEGAN_MEMBERS: 'Vegan members',
  THEMATIC_OR_SINGLE_SONG: 'Thematic / single song',
  SEARCHED_UNVERIFIED: 'Searched, unverified',
  UNKNOWN: 'Not known',
};

// One row per credit of a live song, in credit order. The stance column is selected only when the gate is open, so
// the restricted live role is never asked for a column it cannot read.
async function loadCredits(db, { stance = false } = {}) {
  const r = await db.query(
    `SELECT sa.song_id, a.id AS artist_id, a.name, a.country${stance ? ', a.vegan_stance AS stance' : ''}
       FROM song_artists sa
       JOIN songs s ON s.id = sa.song_id
       JOIN artists a ON a.id = sa.artist_id
      WHERE s.status = 'included' AND s.published = true
      ORDER BY sa.song_id, sa.id`);
  return r.rows;
}

// Countries whose live count differs from the hexes the atlas holds (per mode), plus countries with items and no hexes.
// Largest gap first. The atlas is baked from counts at export time, so this is how a stale one shows.
function atlasDrift(payload) {
  const names = new Map(((payload.geo && payload.geo.countries) || []).map(c => [c.id, c.name]));
  const placed = (payload.meta && payload.meta.placedByCountry) || {};
  const rows = [];
  for (const mode of ['songs', 'artists']) {
    const active = (payload.cartograms && payload.cartograms[mode] && payload.cartograms[mode].active) || {};
    const ids = new Set([...Object.keys(placed), ...Object.keys(active)]);
    for (const id of ids) {
      const live = (placed[id] && placed[id][mode]) || 0;
      const hexes = active[id] ? active[id].hexes.length : 0;
      if (live !== hexes) rows.push({ id, name: names.get(id) || id, mode, live, hexes });
    }
  }
  return rows.sort((a, b) =>
    Math.abs(b.live - b.hexes) - Math.abs(a.live - a.hexes) || a.id.localeCompare(b.id) || a.mode.localeCompare(b.mode));
}

// Pure: dataset songs + credit rows + the atlas -> the payload.
function buildWorld({ songs, labels, credits, atlas = worldAtlas.loadAtlas(), stance = false }) {
  const liveIds = new Set(songs.map(s => s.id));
  const bySong = new Map();
  const artistMap = new Map();
  for (const c of credits) {
    if (!liveIds.has(c.song_id)) continue;
    if (!bySong.has(c.song_id)) bySong.set(c.song_id, []);
    bySong.get(c.song_id).push(c.artist_id);
    if (!artistMap.has(c.artist_id)) {
      const row = { id: c.artist_id, n: c.name, c: worldAtlas.resolveCountry(c.country, atlas) };
      if (stance) row.st = c.stance || 'UNKNOWN';
      artistMap.set(c.artist_id, row);
    }
  }
  const artists = [...artistMap.values()].sort((a, b) => a.id - b.id);

  const outSongs = songs.map(s => {
    const aids = [...new Set(bySong.get(s.id) || [])];
    const cs = [...new Set(aids.map(id => artistMap.get(id).c).filter(Boolean))];
    return { id: s.id, t: s.t, a: s.a, y: s.y, g: s.g, ha: s.ha, hl: s.hl, bpm: s.bpm, lufs: s.lufs, avoc: s.avoc || [], tone: s.tone, aids, cs };
  });

  const placedByCountry = {};
  const bump = (id, key) => {
    if (!placedByCountry[id]) placedByCountry[id] = { songs: 0, artists: 0 };
    placedByCountry[id][key] += 1;
  };
  for (const s of outSongs) for (const id of s.cs) bump(id, 'songs');
  for (const a of artists) if (a.c) bump(a.c, 'artists');

  const years = outSongs.map(s => s.y).filter(y => y != null);
  const mappedSongs = outSongs.filter(s => s.cs.length).length;
  const mappedArtists = artists.filter(a => a.c).length;
  const outLabels = { genres: labels.genres || {}, vocals: labels.avoc || {}, tones: labels.tone || {} };
  if (stance) {
    outLabels.stances = {};
    for (const a of artists) outLabels.stances[a.st] = STANCE_LABELS[a.st] || a.st;
  }

  const payload = {
    meta: {
      totalSongs: outSongs.length,
      mappedSongs,
      unmappedSongs: outSongs.length - mappedSongs,
      totalArtists: artists.length,
      mappedArtists,
      unmappedArtists: artists.length - mappedArtists,
      countryCount: Object.keys(placedByCountry).length,
      yearRange: years.length ? [Math.min(...years), Math.max(...years)] : [null, null],
      placedByCountry,
      atlasGenerated: atlas.generated_at || null,
      atlasDrift: 0,
    },
    geo: { countries: worldAtlas.countries(atlas) },
    cartograms: worldAtlas.packs(atlas),
    artists,
    songs: outSongs,
    labels: outLabels,
  };
  payload.meta.atlasDrift = new Set(atlasDrift(payload).map(r => r.id)).size;
  return payload;
}

async function buildFromDb(db, { stance = false } = {}) {
  const ds = await dataset.getDataset(db);
  const credits = await loadCredits(db, { stance });
  return buildWorld({ songs: ds.songs, labels: ds.labels, credits, stance });
}

let cached = null;
let cacheUntil = 0;
let inflight = null;

// 60 s cache with one shared in-flight build and stale-if-error, like dataset.getDataset. `stance` is fixed by the
// caller for the life of the process (the route passes nothing), so the cache is not keyed on it.
async function getWorldPayload(db, { now = Date.now, log = console.warn, build = buildFromDb, stance = false } = {}) {
  if (cached && now() < cacheUntil) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    const t = now();
    try {
      cached = await build(db, { stance });
      cacheUntil = t + CACHE_MS;
      return cached;
    } catch (err) {
      if (cached) {
        log(`world: rebuild failed (${err.code || err.name}), serving the last good payload`);
        cacheUntil = t + RETRY_MS;
        return cached;
      }
      throw err;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

function _clearCache() { cached = null; cacheUntil = 0; inflight = null; }

module.exports = { buildWorld, loadCredits, atlasDrift, getWorldPayload, STANCE_LABELS, _clearCache };
