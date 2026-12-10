// Pure helpers behind the song drawer: which tags a song row shows, how many rows are drawn, and the artist/year line.
// Everything returned is a plain string; the drawer renders it as React text, never as markup.

export const DRAWER_LIMIT = 120;

const labelOf = (dict, code) => {
  const v = dict && typeof dict === 'object' ? dict[code] : undefined;
  return typeof v === 'string' && v ? v : String(code);
};

export function songTags(song, labels) {
  const tags = [];
  const l = labels || {};
  if (song.g) tags.push(labelOf(l.genres, song.g));
  if (typeof song.bpm === 'number' && Number.isFinite(song.bpm)) tags.push(`${song.bpm} BPM`);
  if (song.tone) tags.push(labelOf(l.tone, song.tone));
  if (Array.isArray(song.amood) && song.amood.length > 0 && song.amood[0]) tags.push(labelOf(l.amood, song.amood[0]));
  return tags;
}

export function capSongs(songs, limit = DRAWER_LIMIT) {
  const list = Array.isArray(songs) ? songs : [];
  return { shown: list.slice(0, limit), hidden: Math.max(0, list.length - limit) };
}

export function songSubline(song) {
  const artist = song.a ? song.a : 'Unknown artist';
  return song.y == null ? artist : `${artist} · ${song.y}`;
}
