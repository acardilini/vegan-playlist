// Pure decisions behind the artist workbench's Catalogue tab: which rows the table shows, which source pills the status
// strip shows, the one-line reviewed message and the label texts. No DOM and no component imports, so node --test covers it.

const NAME = new Map([['spotify', 'Spotify'], ['bandcamp', 'Bandcamp'], ['musicbrainz', 'MusicBrainz']]);
const PARTIAL = new Map([['bandcamp', 'first 40 releases'], ['musicbrainz', 'first 1,000 recordings']]);
const sourceName = (s) => NAME.get(s) || s;
const yearOf = (date) => (typeof date === 'string' && /^\d{4}/.test(date) ? date.slice(0, 4) : '');

// view 'new': only new songs, flat, each with its release name and year. view 'all': every song, with a release row before
// each release that has songs.
export function songRows(releases, view) {
  const rows = [];
  for (const rel of releases || []) {
    const year = yearOf(rel.release_date);
    if (view === 'all') {
      if (!rel.songs.length) continue;
      rows.push({ kind: 'release', name: rel.name, albumType: rel.album_type || '', year, hasNew: rel.songs.some((s) => s.state === 'new'), songs: rel.songs });
      for (const song of rel.songs) rows.push({ kind: 'song', song, releaseName: rel.name, year });
    } else {
      for (const song of rel.songs) if (song.state === 'new') rows.push({ kind: 'song', song, releaseName: rel.name, year });
    }
  }
  return rows;
}

// Every new song, whatever the view: this is what "Select all new" means.
export function newSongs(releases) {
  return (releases || []).flatMap((r) => r.songs).filter((s) => s.state === 'new');
}

// One pill per source that has something to say. A source that could not be read is an error; a partial read is a warning;
// a source that shares no songs with anything else it could be compared with is a clickable warning (wrong band?): the
// catalogue, or ANOTHER source that was read and has songs (never the source itself).
export function sourceHealth(sources, { catalogueSongs }) {
  const pills = [];
  for (const [source, st] of Object.entries(sources || {})) {
    const otherSongs = Object.entries(sources).some(([o, os]) => o !== source && os.status === 'ok' && os.songs > 0);
    const name = sourceName(source);
    if (st.status !== 'ok') {
      pills.push({ key: `${source}:err`, source, tone: 'error', text: `${name}: ${st.message || 'could not be read this time'}`, clickable: false });
      continue;
    }
    if (st.truncated) {
      const limit = PARTIAL.get(source);
      pills.push({ key: `${source}:partial`, source, tone: 'warn', text: `${name}: partial${limit ? ` (${limit})` : ''}`, clickable: false });
    }
    if (st.songs > 0 && st.overlap === 0 && (otherSongs || catalogueSongs > 0)) {
      pills.push({ key: `${source}:suspect`, source, tone: 'warn', text: `${name} shares no songs with the other sources or the catalogue - check it is the right band`, clickable: true });
    }
  }
  return pills;
}

// The one-line reviewed message, only after a complete, error-free read: a prompt to mark (nothing new, not yet reviewed), a
// warning to reopen (new songs since it was reviewed), or a quiet confirmation (reviewed and nothing new).
export function stripMessage({ readOk, reviewed, counts }) {
  if (!readOk || !counts) return null;
  if (!reviewed && counts.new === 0) return { tone: 'info', text: 'Nothing new left.', action: 'mark' };
  if (reviewed && counts.new > 0) return { tone: 'warn', text: `${counts.new} new since you marked this reviewed.`, action: 'unmark' };
  if (reviewed) return { tone: 'ok', text: 'Catalogue reviewed, nothing new.', action: null };
  return null;
}

export function countsLine(counts) {
  if (!counts) return '';
  return `${counts.new} new · ${counts.in_catalogue} held · ${counts.rejected} rejected · ${counts.single_source} on one source only`;
}

export const applyLabel = (p, r) => `Apply: process ${p} · reject ${r}`;

// Where else a song is listed (shown under its title), or ''.
export const alsoOnText = (song) => (song && Array.isArray(song.also_on) && song.also_on.length ? `also on ${song.also_on.join(', ')}` : '');
