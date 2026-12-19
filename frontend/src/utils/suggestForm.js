// Pure model for the public Suggest page: which inputs each kind shows, what is needed before Send is enabled, and the
// exact request body. It mirrors backend/utils/suggestionInput.js (the server re-checks everything; this only keeps a
// person from sending something that will be refused). Maps, not plain objects, so a lookup of 'constructor' finds nothing.
import { isSafeHttpUrl } from './safeUrl.js';

export const KINDS = [
  ['new_song', 'A song to add'],
  ['broken_link', 'A link that does not work'],
  ['song_details', 'Something wrong about this song'],
  ['artist_details', 'Something wrong about this artist'],
  ['vegan_stance', 'Whether the band is vegan'],
];

export const CHOICES = new Map([
  ['broken_link', [['spotify', 'Spotify'], ['video', 'Video'], ['apple_music', 'Apple Music'], ['deezer', 'Deezer'], ['tidal', 'Tidal'], ['other', 'Another link']]],
  ['song_details', [['title', 'Title'], ['artist', 'Artist'], ['album', 'Album'], ['year', 'Year'], ['genre', 'Genre'], ['language', 'Language'], ['other', 'Something else']]],
  ['artist_details', [['country', 'Country'], ['formed_year', 'Year formed'], ['members', 'Members'], ['website', 'Website'], ['other', 'Something else']]],
  ['vegan_stance', [['band_vegan', 'The band is vegan'], ['members_vegan', 'Some members are vegan'], ['not_vegan', 'The band is not vegan'], ['other', 'Something else']]],
]);

const FIELDS = new Map([
  ['new_song', ['title', 'artist_name', 'album', 'release_year', 'link', 'note']],
  ['broken_link', ['field', 'link', 'note']],
  ['song_details', ['field', 'note', 'evidence_url']],
  ['artist_details', ['field', 'note', 'evidence_url']],
  ['vegan_stance', ['field', 'evidence_url', 'note']],
]);
const REQUIRED = new Map([
  ['new_song', ['title', 'artist_name']],
  ['broken_link', ['field']],
  ['song_details', ['field', 'note']],
  ['artist_details', ['field', 'note']],
  ['vegan_stance', ['field', 'evidence_url']],
]);
const TARGET_TYPE = new Map([['broken_link', 'song'], ['song_details', 'song'], ['artist_details', 'artist'], ['vegan_stance', 'artist']]);
const MAX = { title: 200, artist_name: 200, album: 200, note: 500, link: 300, evidence_url: 300 };

// Whether a form input must be filled before Send works (the page marks these with a small asterisk).
export const isRequired = (kind, key) => (REQUIRED.get(kind) || []).includes(key);

export const fieldsFor = (kind) => [...(FIELDS.get(kind) || [])];

// The kinds that make sense for what is being corrected: a song, an artist, or nothing (a new song).
export function kindsForTarget(target) {
  if (!target) return ['new_song'];
  return KINDS.map(([k]) => k).filter((k) => TARGET_TYPE.get(k) === target.type);
}

const toId = (v) => (typeof v === 'string' && /^[0-9]+$/.test(v) && Number.isSafeInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
const DEFAULT = () => ({ kind: 'new_song', target: null });

// ?kind=broken_link&song=12 (the "Suggest a correction" links). Anything that does not fit falls back to a new song.
export function prefillFromSearch(search) {
  if (typeof search !== 'string') return DEFAULT();
  const p = new URLSearchParams(search);
  const kind = p.get('kind');
  if (!kind || !FIELDS.has(kind)) return DEFAULT();
  if (kind === 'new_song') return DEFAULT();
  const song = p.get('song');
  const artist = p.get('artist');
  if ((song !== null && toId(song) === null) || (artist !== null && toId(artist) === null)) return DEFAULT();
  const type = TARGET_TYPE.get(kind);
  const id = type === 'song' ? toId(song) : toId(artist);
  return id === null ? DEFAULT() : { kind, target: { type, id } };
}

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

export function canSend(form) {
  if (!form || !FIELDS.has(form.kind)) return false;
  const kind = form.kind;
  const type = TARGET_TYPE.get(kind);
  if (type && !(form.target && form.target.type === type && Number.isInteger(form.target.id) && form.target.id > 0)) return false;
  for (const key of REQUIRED.get(kind)) if (clean(form[key]) === '') return false;
  const choices = CHOICES.get(kind);
  if (choices && !choices.some(([v]) => v === clean(form.field))) return false;
  for (const key of fieldsFor(kind)) {
    const v = clean(form[key]);
    if (v === '') continue;
    if (key in MAX && v.length > MAX[key]) return false;
    if ((key === 'link' || key === 'evidence_url') && !isSafeHttpUrl(v)) return false;
    if (key === 'release_year' && !(/^[0-9]{4}$/.test(v) && Number(v) >= 1000 && Number(v) <= 2100)) return false;
  }
  return true;
}

// The request body: only this kind's fields (blank ones left out), the target id, the honeypot (always sent, empty for a person)
// and the two bot-check tokens.
export function buildPayload(form, { honeypot = '', turnstileToken, formToken } = {}) {
  const body = { kind: form.kind };
  if (form.target && TARGET_TYPE.get(form.kind) === form.target.type) {
    body[form.target.type === 'song' ? 'song_id' : 'artist_id'] = form.target.id;
  }
  for (const key of fieldsFor(form.kind)) {
    const v = clean(form[key]);
    if (v !== '') body[key] = v;
  }
  body.website = honeypot;
  body.cf_turnstile_response = turnstileToken;
  body.form_token = formToken;
  return body;
}

// True only when the server answered { enabled: true, siteKey } (the public Turnstile key). Anything else means closed.
export function suggestionsEnabled(body) {
  return Boolean(body) && typeof body === 'object' && !Array.isArray(body)
    && body.enabled === true && typeof body.siteKey === 'string' && body.siteKey !== '';
}
