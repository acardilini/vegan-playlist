// "Check songs": does this Bandcamp page have the artist's published songs? Read-only. It reads only an address the
// artist already has saved or suggested (the caller passes the suggested ones), and it saves nothing.
const artists = require('../artists');
const { normalizeBandcampOrigin } = require('./bandcamp');
const { cachedCatalogue } = require('./index');
const { coded, sourceError } = require('./errors');
const { titleKey } = require('../bandcampLyrics/match');

const squash = (s) => titleKey(s).replace(/\s+/g, '');

// The releases that have a track with this title.
function releasesWith(releases, title) {
  const key = titleKey(title);
  return key ? releases.filter((r) => r.tracks.some((t) => titleKey(t.title) === key)) : [];
}

// The song's release name as evidence of its own: nothing when it is only the song's title again (a single), which would
// count one title match twice.
function releaseEvidence(song) {
  const album = song.release ? squash(song.release) : '';
  return album && album !== squash(song.title) ? album : '';
}
function onSameRelease(releases, song) {
  const album = releaseEvidence(song);
  return !!album && releasesWith(releases, song.title).some((r) => squash(r.name) === album);
}

// -> { url, total, songs: [{ id, found, same_release }], label_no_match, partial, unread }
async function checkSongs(db, artistId, url, { suggested = [], adapter } = {}) {
  if (typeof url !== 'string') throw coded('BAD_INPUT', 'url must be text');
  const artist = await artists.get(db, artistId);
  const saved = normalizeBandcampOrigin(artist.bandcamp_url);
  const origin = normalizeBandcampOrigin(url);
  const allowed = new Set([saved, ...suggested.map(normalizeBandcampOrigin)].filter(Boolean));
  if (!origin || !allowed.has(origin)) throw coded('NOT_FOUND', 'That address is not one of this artist’s Bandcamp pages');
  const songs = artist.playlist_songs;
  if (songs.length === 0) throw coded('BAD_INPUT', 'No published songs to check');

  let catalogue = origin === saved ? cachedCatalogue(artist.id, 'bandcamp', artist.bandcamp_url) : null;
  // As strong as an answer can get: every song found, and on its own release where that counts. Reading stops only then,
  // so a live or deluxe edition met first cannot hide the album.
  const settled = (releases) => songs.every((s) => releasesWith(releases, s.title).length > 0 && (!releaseEvidence(s) || onSameRelease(releases, s)));
  if (!catalogue) {
    try {
      catalogue = await adapter.fetchCatalogue(origin, {
        artistName: artist.name,
        first: [...new Set(songs.map((s) => s.release).filter(Boolean))],
        done: settled,
      });
    } catch (e) { throw sourceError(e); }
  }
  const results = songs.map((s) => ({ id: s.id, found: releasesWith(catalogue.releases, s.title).length > 0, same_release: onSameRelease(catalogue.releases, s) }));
  const missing = results.some((r) => !r.found);
  return {
    url: origin,
    total: songs.length,
    songs: results,
    label_no_match: !!(catalogue.label && catalogue.label.noMatch),
    partial: !!catalogue.truncated && missing,
    unread: missing ? catalogue.unread || 0 : 0,
  };
}

module.exports = { checkSongs };
