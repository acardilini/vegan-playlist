// Pure model for the public Suggest page: which inputs each kind shows, what is needed before Send is enabled, and the
// exact request body. It mirrors backend/utils/suggestionInput.js (the server re-checks everything; this only keeps a
// person from sending something that will be refused). Maps, not plain objects, so a lookup of 'constructor' finds nothing.
import { isSafeHttpUrl } from './safeUrl.js';

// The entries of the "What would you like to tell us?" menu, in page order.
export const KINDS = [
  ['new_song', 'A song to add'],
  ['song_details', 'A detail on this page is wrong'],
  ['broken_link', "A link doesn't work"],
  ['song_fit', "This song doesn't fit the playlist"],
  ['song_info', 'Something interesting about this song'],
  ['artist_details', 'A detail on this page is wrong'],
  ['vegan_stance', 'Whether the band is vegan'],
  ['artist_info', 'Something interesting about this artist'],
];

// Menu entries the server knows as one of its kinds with the field already decided: [server kind, field].
const SENDS = new Map([
  ['song_fit', ['song_details', 'fit']],
  ['song_info', ['song_details', 'info']],
  ['artist_info', ['artist_details', 'info']],
]);

export const CHOICES = new Map([
  ['broken_link', [['spotify', 'Spotify'], ['video', 'Video'], ['apple_music', 'Apple Music'], ['youtube_music', 'YouTube Music'], ['deezer', 'Deezer'], ['tidal', 'Tidal'], ['other', 'Another link']]],
  ['song_details', [['title', 'Title'], ['artist', 'Artist'], ['album', 'Album'], ['year', 'Year'], ['genre', 'Genre'], ['language', 'Language'], ['other', 'Something else']]],
  ['artist_details', [['country', 'Country'], ['formed_year', 'Year formed'], ['members', 'Members'], ['website', 'Website'], ['other', 'Something else']]],
  ['vegan_stance', [['band_vegan', 'The band is vegan'], ['members_vegan', 'Some members are vegan'], ['not_vegan', 'The band is not vegan'], ['other', 'Something else']]],
]);

const FIELDS = new Map([
  ['new_song', ['title', 'artist_name', 'album', 'release_year', 'link', 'note']],
  ['broken_link', ['field', 'note', 'link']],
  ['song_fit', ['note', 'evidence_url']],
  ['song_info', ['note', 'evidence_url']],
  ['artist_info', ['note', 'evidence_url']],
  ['song_details', ['field', 'note', 'evidence_url']],
  ['artist_details', ['field', 'note', 'evidence_url']],
  ['vegan_stance', ['field', 'evidence_url', 'note']],
]);
const REQUIRED = new Map([
  ['new_song', ['title', 'artist_name']],
  ['broken_link', ['field', 'note']],
  ['song_fit', ['note']],
  ['song_info', ['note']],
  ['artist_info', ['note']],
  ['song_details', ['field', 'note']],
  ['artist_details', ['field', 'note']],
  ['vegan_stance', ['field', 'evidence_url']],
]);
const TARGET_TYPE = new Map([
  ['song_details', 'song'], ['broken_link', 'song'], ['song_fit', 'song'], ['song_info', 'song'],
  ['artist_details', 'artist'], ['vegan_stance', 'artist'], ['artist_info', 'artist'],
]);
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

// ?song=12 or ?artist=7 (the "Tell us" link on a song or artist page: the visitor then picks what to say), or with a
// ?kind= already chosen. Anything that does not fit falls back to a new song.
export function prefillFromSearch(search) {
  if (typeof search !== 'string') return DEFAULT();
  const p = new URLSearchParams(search);
  const kind = p.get('kind');
  const song = p.get('song');
  const artist = p.get('artist');
  if ((song !== null && toId(song) === null) || (artist !== null && toId(artist) === null)) return DEFAULT();
  if (!kind) {
    if ((song === null) === (artist === null)) return DEFAULT(); // neither, or both
    return { kind: '', target: song !== null ? { type: 'song', id: toId(song) } : { type: 'artist', id: toId(artist) } };
  }
  if (!FIELDS.has(kind) || kind === 'new_song') return DEFAULT();
  const type = TARGET_TYPE.get(kind);
  const id = type === 'song' ? toId(song) : toId(artist);
  return id === null ? DEFAULT() : { kind, target: { type, id } };
}

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

// What is wrong with the text in a box: '' when it is empty or fine.
function formatProblem(key, v) {
  if (v === '') return '';
  if (key in MAX && v.length > MAX[key]) return 'long';
  if ((key === 'link' || key === 'evidence_url') && !isSafeHttpUrl(v)) return 'link';
  if (key === 'release_year' && !(/^[0-9]{4}$/.test(v) && Number(v) >= 1000 && Number(v) <= 2100)) return 'year';
  return '';
}

const WARNINGS = new Map([
  ['link', 'This needs to be a full web link, starting with https://'],
  ['year', 'Use four numbers, such as 2024.'],
  ['long', 'This is too long.'],
]);

// The small warning shown under a box whose text cannot be sent.
export const fieldWarning = (key, value) => WARNINGS.get(formatProblem(key, clean(value))) || '';

// What stands between the form and Send, in page order: [{ key, problem }], empty when the inputs are fine.
function problems(form) {
  if (form && form.kind === '' && form.target) return [{ key: 'kind', problem: 'choose' }];
  if (!form || !FIELDS.has(form.kind)) return [{ key: 'kind', problem: 'target' }];
  const kind = form.kind;
  const type = TARGET_TYPE.get(kind);
  if (type && !(form.target && form.target.type === type && Number.isInteger(form.target.id) && form.target.id > 0)) return [{ key: 'target', problem: 'target' }];
  const choices = CHOICES.get(kind);
  const found = [];
  for (const key of fieldsFor(kind)) {
    const v = clean(form[key]);
    if (key === 'field' && !choices.some(([c]) => c === v)) found.push({ key, problem: 'empty' });
    else if (v === '') { if (isRequired(kind, key)) found.push({ key, problem: 'empty' }); }
    else if (formatProblem(key, v)) found.push({ key, problem: formatProblem(key, v) });
  }
  return found;
}

export const canSend = (form) => problems(form).length === 0;

// The line shown by a Send button that is off, so it is never off without saying why. '' once Send is on.
// `checked` = the spam check has passed and the form token has arrived; `labelFor` gives a box's visible label.
export function sendHint(form, { checked = false, labelFor = (key) => key } = {}) {
  const found = problems(form);
  if (found.length === 0) return checked ? '' : 'Waiting for the spam check above. If it shows a box to tick, tick it. If it stays like this, reload the page.';
  const has = (name) => found.some((p) => p.problem === name);
  const parts = [];
  const empty = found.filter((p) => p.problem === 'empty').map((p) => labelFor(p.key)).join(', ');
  if (empty) parts.push(`Still needed: ${empty}.`);
  if (has('choose')) parts.push('Please choose what you would like to tell us.');
  if (has('link') || has('year') || has('long')) parts.push('Please fix the warning above.');
  if (has('target')) parts.push('Please open this form again from the song or artist page.');
  return parts.join(' ');
}

// The request body: only this kind's fields (blank ones left out), the target id, the honeypot (always sent, empty for a person)
// and the two bot-check tokens.
export function buildPayload(form, { honeypot = '', turnstileToken, formToken } = {}) {
  const [kind, preset] = SENDS.get(form.kind) || [form.kind, ''];
  const body = { kind };
  if (preset) body.field = preset;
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
