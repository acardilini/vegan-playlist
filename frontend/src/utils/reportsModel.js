// Display decisions for the admin Reports queue (pulled visitor suggestions that are not new songs). Pure, so it is
// tested without a browser. Everything a visitor wrote is plain text; a link is shown only when it is http(s).
import { isSafeHttpUrl } from './safeUrl.js';

// Maps, not plain objects, so a lookup of 'constructor' can never find an inherited property.
export const KIND_LABELS = new Map([
  ['new_song', 'New song'],
  ['broken_link', 'Broken link'],
  ['song_details', 'Song details'],
  ['artist_details', 'Artist details'],
  ['vegan_stance', 'Vegan stance'],
]);

const FIELD_LABELS = new Map([
  ['broken_link:spotify', 'Spotify link'], ['broken_link:video', 'Video link'], ['broken_link:apple_music', 'Apple Music link'],
  ['broken_link:youtube_music', 'YouTube Music link'],
  ['broken_link:deezer', 'Deezer link'], ['broken_link:tidal', 'Tidal link'], ['broken_link:other', 'Another link'],
  ['song_details:title', 'Title'], ['song_details:artist', 'Artist'], ['song_details:album', 'Album'], ['song_details:year', 'Year'],
  ['song_details:genre', 'Genre'], ['song_details:language', 'Language'], ['song_details:other', 'Something else'],
  ['song_details:fit', 'Does not fit the playlist'], ['song_details:info', 'Something interesting'], ['artist_details:info', 'Something interesting'],
  ['artist_details:country', 'Country'], ['artist_details:formed_year', 'Year formed'], ['artist_details:members', 'Members'],
  ['artist_details:website', 'Website'], ['artist_details:other', 'Something else'],
  ['vegan_stance:band_vegan', 'The band is vegan'], ['vegan_stance:members_vegan', 'Members are vegan'],
  ['vegan_stance:not_vegan', 'The band is not vegan'], ['vegan_stance:other', 'Something else'],
]);

export function fieldLabel(kind, field) {
  if (typeof field !== 'string') return '';
  const label = FIELD_LABELS.get(`${kind}:${field}`);
  return label === undefined ? field : label;
}

// The router `to` and `state` for the song or artist a report is about, or null (target gone, or anything odd).
// The state sends Back to the Reports queue.
export function targetLink(report) {
  const t = report && report.target;
  if (!t || !Number.isInteger(t.id) || t.id <= 0) return null;
  const state = { backTo: '/admin/songs?queue=reports', backLabel: 'Back to Reports' };
  if (t.type === 'song') return { to: `/admin/song/${t.id}`, state };
  if (t.type === 'artist') return { to: `/admin/artist/${t.id}`, state };
  return null;
}

// A visitor's link, or null when it is not http(s).
export function safeLink(url) {
  return isSafeHttpUrl(url) ? url : null;
}

// The visitor's own words, introduced the same way as what the site says. Nothing when they wrote no note.
export function suggestionLine(report) {
  if (!report || typeof report.note !== 'string' || report.note.trim() === '') return null;
  return `The suggestion is: ${report.note}`;
}

// What the site holds now for the field a visitor is reporting on. Nothing is said for a field with no stored value
// to compare (Something else, the link fields).
const NO_STORED_VALUE = new Set(['other', 'spotify', 'video', 'apple_music', 'youtube_music', 'deezer', 'tidal', 'fit', 'info']);
export function siteSays(report) {
  if (!report) return null;
  if (typeof report.current === 'string' && report.current !== '') return `The site says: ${report.current}`;
  if (NO_STORED_VALUE.has(report.field)) return null;
  return 'The site has nothing stored for this.';
}
