// Pure model for Explore > World: indexes, layer categories, per-country aggregates for a year window and a solo,
// insights, hex items, the Finder search, the Table rows and the coverage line. DOM-free, so node --test runs it.
// Input is the GET /api/analytics/world payload ("data").

export const NOT_CODED = 'NOT_CODED'; // a song the layer says nothing about
export const REST = 'REST'; // every category beyond the palette's validated slots, shown as one "Other"
export const MAX_COLOURED = 7; // the validated categorical palette has seven slots
export const MIN_INSIGHT = 10; // a country with fewer songs gets counts only
export const MIN_HEAT = 10; // a heat surface needs this many measured songs in a country

const LAYERS = [
  { key: 'genre', label: 'Genre' },
  { key: 'vocal', label: 'Vocals' },
  { key: 'tone', label: 'Tone' },
];
const STANCE_LAYER = { key: 'stance', label: 'Stance' };

export function availableLayers(data) {
  const stances = data && data.labels && data.labels.stances;
  return stances && Object.keys(stances).length ? [...LAYERS, STANCE_LAYER] : [...LAYERS];
}

export function buildIndex(data) {
  const songById = new Map(data.songs.map(s => [s.id, s]));
  const artistById = new Map(data.artists.map(a => [a.id, a]));
  const countryById = new Map(data.geo.countries.map(c => [c.id, c]));
  const placed = new Set(Object.keys((data.meta && data.meta.placedByCountry) || {}));
  return { songById, artistById, countryById, placed };
}

// The codes a song carries on a layer (may be empty). The stance of a song is its first credited artist's.
export function songCats(song, layer, idx) {
  if (layer === 'genre') return song.g ? [song.g] : [];
  if (layer === 'vocal') return song.avoc || [];
  if (layer === 'tone') return song.tone ? [song.tone] : [];
  if (layer === 'stance') {
    const a = idx.artistById.get(song.aids[0]);
    return a && a.st ? [a.st] : [];
  }
  return [];
}

function labelMap(data, layer) {
  const l = data.labels || {};
  return (layer === 'genre' ? l.genres : layer === 'vocal' ? l.vocals : layer === 'tone' ? l.tones : l.stances) || {};
}

export function catLabel(code, layer, data) {
  if (code === REST) return 'Other';
  if (code === NOT_CODED) return 'Not coded';
  return labelMap(data, layer)[code] || String(code);
}

// The legend of a layer: the commonest categories among placed songs (at most seven coloured), then REST when more
// exist, then NOT_CODED when some placed song has none. Counts are over the whole catalogue (not the year window), so
// the legend does not reshuffle while the window moves.
export function legendEntries(data, idx, layer) {
  const counts = new Map();
  let notCoded = 0;
  for (const s of data.songs) {
    if (!s.cs.length) continue;
    const cats = [...new Set(songCats(s, layer, idx))];
    if (!cats.length) notCoded += 1;
    for (const c of cats) counts.set(c, (counts.get(c) || 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
  const out = ranked.slice(0, MAX_COLOURED).map(([code, count]) => ({ code, label: catLabel(code, layer, data), count }));
  const rest = ranked.slice(MAX_COLOURED);
  if (rest.length) out.push({ code: REST, label: 'Other', count: rest.reduce((n, [, c]) => n + c, 0) });
  if (notCoded) out.push({ code: NOT_CODED, label: 'Not coded', count: notCoded });
  return out;
}

// The legend bucket of a code: itself when listed, else REST.
export function bucketOf(code, entries) {
  return entries.some(e => e.code === code) ? code : REST;
}

// A song's distinct legend buckets on a layer (NOT_CODED when it carries none).
export function songBuckets(song, layer, idx, entries) {
  const cats = songCats(song, layer, idx);
  if (!cats.length) return [NOT_CODED];
  return [...new Set(cats.map(c => bucketOf(c, entries)))];
}

// The full range keeps songs with no year; a narrower window needs a year inside it.
export function songInWindow(song, y0, y1, yearRange) {
  const [lo, hi] = yearRange || [null, null];
  if (lo == null || (y0 <= lo && y1 >= hi)) return true;
  return song.y != null && song.y >= y0 && song.y <= y1;
}

function median(values) {
  if (!values.length) return null;
  const v = [...values].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// Per-country aggregates for the current window. A song counts in every country of its `cs`; `solo` marks
// matchedSongs and never removes a song. Returns { countries: Map<id, rec>, overall: Map<bucket, n>, placedSongs }.
export function aggregate(data, idx, { layer, y0, y1, solo = null, entries = legendEntries(data, idx, layer) }) {
  const countries = new Map();
  const overall = new Map();
  let placedSongs = 0;
  const yearRange = data.meta.yearRange;
  const rec = id => {
    if (!countries.has(id)) {
      countries.set(id, { id, songIds: new Set(), artistIds: new Set(), matchedArtistIds: new Set(), cats: new Map(), artistSongs: new Map(), bpms: [], lufss: [], songs: 0, artists: 0, matchedSongs: 0, bpm: null, lufs: null, bpmN: 0, lufsN: 0, ratio: 0 });
    }
    return countries.get(id);
  };
  for (const s of data.songs) {
    if (!s.cs.length || !songInWindow(s, y0, y1, yearRange)) continue;
    const buckets = songBuckets(s, layer, idx, entries);
    const matched = solo == null || buckets.includes(solo);
    placedSongs += 1;
    for (const b of buckets) overall.set(b, (overall.get(b) || 0) + 1);
    for (const cid of s.cs) {
      const r = rec(cid);
      r.songIds.add(s.id);
      if (matched) r.matchedSongs += 1;
      for (const b of buckets) r.cats.set(b, (r.cats.get(b) || 0) + 1);
      if (s.ha && s.bpm != null) r.bpms.push(s.bpm);
      if (s.ha && s.lufs != null) r.lufss.push(s.lufs);
      for (const aid of s.aids) {
        const a = idx.artistById.get(aid);
        if (!a || a.c !== cid) continue;
        r.artistIds.add(aid);
        r.artistSongs.set(aid, (r.artistSongs.get(aid) || 0) + 1);
        if (matched) r.matchedArtistIds.add(aid);
      }
    }
  }
  for (const r of countries.values()) {
    r.songs = r.songIds.size;
    r.artists = r.artistIds.size;
    r.ratio = r.artists ? r.songs / r.artists : 0;
    r.bpmN = r.bpms.length;
    r.lufsN = r.lufss.length;
    r.bpm = r.bpmN >= MIN_HEAT ? median(r.bpms) : null;
    r.lufs = r.lufsN >= MIN_HEAT ? median(r.lufss) : null;
  }
  return { countries, overall, placedSongs };
}

// The value a heat surface paints for a country, or null when it has nothing to say (too few measured songs).
export function heatValue(rec, heat, metric = 'songs') {
  if (!rec) return null;
  if (heat === 'bpm') return rec.bpm;
  if (heat === 'lufs') return rec.lufs;
  if (heat === 'count') return metric === 'artists' ? rec.artists : rec.songs;
  return null;
}

export function heatRange(agg, heat, metric = 'songs') {
  let lo = null, hi = null;
  for (const rec of agg.countries.values()) {
    const v = heatValue(rec, heat, metric);
    if (v == null) continue;
    if (lo == null || v < lo) lo = v;
    if (hi == null || v > hi) hi = v;
  }
  return lo == null ? null : [lo, hi];
}

// Plain-words facts about a country. Silent under MIN_INSIGHT songs. A category stands out when its share of the
// country's songs is at least 1.35 times its share of all placed songs and it covers at least five songs (the
// Punchcard's rule, in integer arithmetic).
export function countryInsights(rec, agg, idx, data, layer) {
  if (!rec || rec.songs < MIN_INSIGHT) return [];
  const out = [];
  if (rec.artists && rec.ratio >= 2) {
    out.push({ kind: 'ratio', text: `${rec.songs} songs from ${rec.artists} artists, about ${rec.ratio.toFixed(1)} songs each.` });
  }
  const lifts = [];
  for (const [bucket, n] of rec.cats) {
    if (bucket === NOT_CODED || bucket === REST || n < 5) continue;
    const all = agg.overall.get(bucket) || 0;
    if (!all || !agg.placedSongs) continue;
    if (n * agg.placedSongs * 20 >= 27 * rec.songs * all) lifts.push({ bucket, n, lift: (n * agg.placedSongs) / (rec.songs * all) });
  }
  lifts.sort((a, b) => b.lift - a.lift || String(a.bucket).localeCompare(String(b.bucket)));
  for (const l of lifts.slice(0, 2)) {
    const pct = Math.round((l.n / rec.songs) * 100);
    out.push({ kind: 'lift', text: `${catLabel(l.bucket, layer, data)}: ${pct}% of its songs, ${l.lift.toFixed(1)} times the overall share.` });
  }
  let top = null;
  for (const [aid, n] of rec.artistSongs) if (!top || n > top.n || (n === top.n && aid < top.aid)) top = { aid, n };
  if (top && top.n * 5 >= rec.songs * 2) {
    const a = idx.artistById.get(top.aid);
    out.push({ kind: 'concentration', text: `${a ? a.n : 'One artist'} is credited on ${top.n} of its ${rec.songs} songs.` });
  }
  return out;
}

// The hexes' contents of one country: every song (or artist) of the country, those matching the window and solo first,
// then by legend order, then by id. `cat` is the item's main bucket.
export function hexItems(data, idx, countryId, { metric, layer, y0, y1, solo = null, entries = legendEntries(data, idx, layer) }) {
  const rank = new Map(entries.map((e, i) => [e.code, i]));
  const yearRange = data.meta.yearRange;
  const mainBucket = buckets => [...buckets].sort((a, b) => (rank.get(a) ?? 99) - (rank.get(b) ?? 99))[0];
  const items = [];
  if (metric === 'artists') {
    const own = new Map();
    for (const s of data.songs) {
      if (!songInWindow(s, y0, y1, yearRange)) continue;
      const buckets = songBuckets(s, layer, idx, entries);
      for (const aid of s.aids) {
        const a = idx.artistById.get(aid);
        if (!a || a.c !== countryId) continue;
        if (!own.has(aid)) own.set(aid, { counts: new Map(), matched: false });
        const o = own.get(aid);
        for (const b of buckets) o.counts.set(b, (o.counts.get(b) || 0) + 1);
        if (solo == null || buckets.includes(solo)) o.matched = true;
      }
    }
    for (const a of data.artists) {
      if (a.c !== countryId) continue;
      const o = own.get(a.id);
      let cat = NOT_CODED;
      if (o) {
        const ranked = [...o.counts.entries()].sort((x, y) => y[1] - x[1] || (rank.get(x[0]) ?? 99) - (rank.get(y[0]) ?? 99));
        cat = ranked.length ? ranked[0][0] : NOT_CODED;
      } else if (layer === 'stance' && a.st) {
        cat = bucketOf(a.st, entries);
      }
      items.push({ kind: 'artist', id: a.id, cat, active: !!(o && o.matched) });
    }
  } else {
    for (const s of data.songs) {
      if (!s.cs.includes(countryId)) continue;
      const buckets = songBuckets(s, layer, idx, entries);
      const inWin = songInWindow(s, y0, y1, yearRange);
      items.push({ kind: 'song', id: s.id, cat: mainBucket(buckets), active: inWin && (solo == null || buckets.includes(solo)) });
    }
  }
  return items.sort((a, b) =>
    (a.active === b.active ? 0 : a.active ? -1 : 1) || (rank.get(a.cat) ?? 99) - (rank.get(b.cat) ?? 99) || a.id - b.id);
}

// What the hex map cannot draw: countries with items and no hexes in the atlas, and items beyond a country's hexes.
export function notDrawn(data, idx, metric) {
  const placed = (data.meta && data.meta.placedByCountry) || {};
  const active = (data.cartograms && data.cartograms[metric] && data.cartograms[metric].active) || {};
  const noHexes = [];
  let overflow = 0;
  for (const [id, counts] of Object.entries(placed)) {
    const n = counts[metric] || 0;
    if (!n) continue;
    const hexes = active[id] ? active[id].hexes.length : 0;
    if (!hexes) {
      const c = idx.countryById.get(id);
      noHexes.push({ id, name: c ? c.name : id, n });
    } else if (n > hexes) {
      overflow += n - hexes;
    }
  }
  noHexes.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  return { noHexes, overflow };
}

export function tableRows(agg, idx) {
  const rows = [];
  for (const r of agg.countries.values()) {
    if (!r.songs) continue;
    const c = idx.countryById.get(r.id);
    rows.push({ id: r.id, name: c ? c.name : r.id, songs: r.songs, artists: r.artists, ratio: r.ratio });
  }
  return rows.sort((a, b) => b.songs - a.songs || a.name.localeCompare(b.name));
}

const fmt = n => Number(n).toLocaleString('en-US');

export function coverageLine(meta) {
  const songs = `${fmt(meta.mappedSongs)} of ${fmt(meta.totalSongs)} ${meta.totalSongs === 1 ? 'song' : 'songs'} placed on a country`;
  const artists = `${fmt(meta.mappedArtists)} of ${fmt(meta.totalArtists)} ${meta.totalArtists === 1 ? 'artist' : 'artists'}`;
  return `${songs} · ${artists}`;
}

function fold(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// Countries first, then artists, then songs; names that start with the query come before names that contain it.
export function finderHits(query, data, idx) {
  const q = fold(query);
  if (!q) return [];
  const pick = (items, textOf, limit) => items
    .map(it => ({ it, at: fold(textOf(it)).indexOf(q) }))
    .filter(x => x.at >= 0)
    .sort((a, b) => (a.at === 0 ? 0 : 1) - (b.at === 0 ? 0 : 1) || fold(textOf(a.it)).localeCompare(fold(textOf(b.it))))
    .slice(0, limit)
    .map(x => x.it);
  const countries = pick([...idx.placed].map(id => idx.countryById.get(id)).filter(Boolean), c => c.name, 3)
    .map(c => ({ kind: 'country', id: c.id, title: c.name, sub: 'Country' }));
  const artists = pick(data.artists, a => a.n, 3).map(a => {
    const c = a.c ? idx.countryById.get(a.c) : null;
    return { kind: 'artist', id: a.id, title: a.n, sub: c ? c.name : 'No country yet' };
  });
  const songs = pick(data.songs, s => s.t, 8).map(s => ({ kind: 'song', id: s.id, title: s.t, sub: s.a }));
  return [...countries, ...artists, ...songs].slice(0, 8);
}

// Placed songs per year, from the first to the last year of the catalogue.
export function histogram(data, yearRange = data.meta.yearRange) {
  const [lo, hi] = yearRange || [null, null];
  if (lo == null) return [];
  const bins = new Array(hi - lo + 1).fill(0);
  for (const s of data.songs) if (s.cs.length && s.y != null && s.y >= lo && s.y <= hi) bins[s.y - lo] += 1;
  return bins;
}

// The row `step` places after `id` in a ranked list of table rows (wrapping); no id starts at the top (or the bottom
// when stepping back). Null for an empty list. Used by the keyboard path through the countries.
export function rankNeighbour(rows, id, step) {
  if (!rows.length) return null;
  const i = rows.findIndex(r => r.id === id);
  if (i === -1) return step > 0 ? rows[0] : rows[rows.length - 1];
  return rows[(i + step + rows.length) % rows.length];
}
