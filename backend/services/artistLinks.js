// Link suggestions for one artist: pages the curator can open and, with a click, save. The caller passes in whatever the
// analysis project staged; this module adds what the artist's own song links say and reads no staged table itself.
const { normalizeBandcampOrigin } = require('./bandCheck/bandcamp');
const { isSafeHttpUrl } = require('../utils/safeUrl');

const MAX_WEBSITE = 500; // the same limit artists.update enforces
const MAX_LOCATION = 120;

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const hostSql = (col) => `lower(substring(${col} from '^https?://([^/?#]+)'))`;

// The parts of an http(s) address that say which page it is: not the scheme, "www.", host case or a closing slash.
function siteKey(address) {
  const s = text(address);
  if (!isSafeHttpUrl(s)) return null;
  const u = new URL(s);
  return u.hostname.replace(/^www\./, '') + (u.port ? `:${u.port}` : '') + u.pathname.replace(/\/+$/, '') + u.search;
}

function sameSite(a, b) {
  const key = siteKey(a);
  return key !== null && key === siteKey(b);
}

// The Bandcamp pages the artist's own songs link to (rejected songs left out).
async function songPages(db, artistId) {
  const { rows } = await db.query(
    `SELECT s.bandcamp_url FROM songs s JOIN song_artists sa ON sa.song_id = s.id
      WHERE sa.artist_id = $1 AND s.status <> 'rejected' AND COALESCE(s.bandcamp_url, '') <> ''`, [artistId]);
  return [...new Set(rows.map((r) => normalizeBandcampOrigin(r.bandcamp_url)).filter(Boolean))].sort();
}

// How many other artists have this page saved on them or linked from one of their songs.
async function usedByOthers(db, artistId, origin) {
  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS n FROM (
       SELECT id AS artist_id FROM artists WHERE id <> $1 AND ${hostSql('bandcamp_url')} = $2
       UNION
       SELECT sa.artist_id FROM songs s JOIN song_artists sa ON sa.song_id = s.id
        WHERE sa.artist_id <> $1 AND s.status <> 'rejected' AND ${hostSql('s.bandcamp_url')} = $2
     ) x`, [artistId, new URL(origin).hostname]);
  return rows[0].n;
}

// artist = { id, bandcamp_url, website_url }; staged = { bandcamp, website, wikipedia, location, unsure } or null.
async function linkSuggestions(db, artist, staged) {
  const s = staged || {};
  const unsure = !!s.unsure;
  const hasSaved = !!text(artist.bandcamp_url);
  const saved = normalizeBandcampOrigin(artist.bandcamp_url);
  const proposed = normalizeBandcampOrigin(s.bandcamp);
  const fromSongs = hasSaved ? [] : await songPages(db, artist.id); // song links only fill a gap

  const pages = [];
  if (proposed && proposed !== saved) pages.push({ url: proposed, from: fromSongs.includes(proposed) ? ['analysis', 'songs'] : ['analysis'] });
  for (const url of fromSongs) if (url !== proposed) pages.push({ url, from: ['songs'] });
  const bandcamp = [];
  for (const p of pages) {
    bandcamp.push({ ...p, also_used_by: await usedByOthers(db, artist.id, p.url), unsure: p.from.includes('songs') ? false : unsure });
  }

  const site = text(s.website);
  const website = site.length <= MAX_WEBSITE && isSafeHttpUrl(site) && !sameSite(site, artist.website_url)
    ? [{ url: site, from: ['analysis'], unsure }] : [];
  const wiki = text(s.wikipedia);
  // The location was read from the staged Bandcamp page, so it is as sure as that page.
  const confirmed = !!proposed && (proposed === saved || fromSongs.includes(proposed));
  const place = text(s.location).slice(0, MAX_LOCATION);

  return {
    bandcamp,
    website,
    wikipedia: isSafeHttpUrl(wiki) ? { url: wiki, unsure } : null,
    location: place ? { text: place, unsure: confirmed ? false : unsure } : null,
  };
}

module.exports = { sameSite, linkSuggestions };
