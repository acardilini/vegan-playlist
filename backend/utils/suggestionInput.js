// The one validator for a visitor's suggestion (POST /api/suggestions). Strict by design: unknown kinds, fields
// and keys are refused or dropped, text is plain text only (markup is kept as literal characters; the pages that
// show it never render it as HTML), links must be http(s). The returned value holds exactly the columns of
// visitor_suggestions a visitor may set, nothing else.
const { isSafeHttpUrl } = require('./safeUrl');
const { parseId } = require('./params');

const KINDS = ['new_song', 'broken_link', 'song_details', 'artist_details', 'vegan_stance'];

// Allowed `field` values per kind (a Map on purpose: a lookup of 'constructor' must not find anything).
const FIELD_CHOICES = new Map([
  ['broken_link', ['spotify', 'video', 'apple_music', 'youtube_music', 'deezer', 'tidal', 'other']],
  // 'fit' (does not fit the playlist) and 'info' (something interesting) are menu entries of their own on the form.
  ['song_details', ['title', 'artist', 'album', 'year', 'genre', 'language', 'other', 'fit', 'info']],
  ['artist_details', ['country', 'formed_year', 'members', 'website', 'other', 'info']],
  ['vegan_stance', ['band_vegan', 'members_vegan', 'not_vegan', 'other']],
]);

const MAX = { title: 200, artist_name: 200, album: 200, note: 500, link: 300, evidence_url: 300 };

// What each kind takes: `need` are required, `may` are optional. Everything else comes back null.
const RULES = new Map([
  ['new_song', { need: ['title', 'artist_name'], may: ['album', 'release_year', 'link', 'note'] }],
  ['broken_link', { need: ['song_id', 'field'], may: ['link', 'note'] }],
  ['song_details', { need: ['song_id', 'field', 'note'], may: ['evidence_url'] }],
  ['artist_details', { need: ['artist_id', 'field', 'note'], may: ['evidence_url'] }],
  ['vegan_stance', { need: ['artist_id', 'field', 'evidence_url'], may: ['note'] }],
]);

// Asked for when a visitor sends, not when the pull re-reads what is already waiting (older rows have none).
const SEND_NEEDS = new Map([['broken_link', ['note']]]);

const COLUMNS = ['kind', 'song_id', 'artist_id', 'title', 'artist_name', 'album', 'release_year', 'field', 'link', 'evidence_url', 'note'];

const BAD = (error) => ({ ok: false, error });

// Plain text: tabs and line breaks become spaces, other control characters are removed, ends trimmed.
function cleanText(v) {
  return v.replace(/[\t\r\n]+/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim();
}

function validateSuggestion(body, { stored = false } = {}) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return BAD('That suggestion could not be read.');
  if (typeof body.kind !== 'string' || !KINDS.includes(body.kind)) return BAD('Please choose what you are suggesting.');
  const kind = body.kind;
  const rule = RULES.get(kind);
  const value = Object.fromEntries(COLUMNS.map((c) => [c, null]));
  value.kind = kind;
  const sendNeeds = stored ? [] : SEND_NEEDS.get(kind) || [];

  for (const key of [...rule.need, ...rule.may]) {
    const required = rule.need.includes(key) || sendNeeds.includes(key);
    const raw = body[key];
    const absent = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');

    if (absent) {
      if (required) return BAD('Please fill in the missing item.');
      continue;
    }

    if (key === 'song_id' || key === 'artist_id') {
      const id = parseId(raw);
      if (id === null) return BAD('That song or artist could not be found.');
      value[key] = id;
    } else if (key === 'release_year') {
      const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^[0-9]{4}$/.test(raw.trim()) ? Number(raw) : NaN);
      if (!Number.isInteger(n) || n < 1000 || n > 2100) return BAD('Please enter a year between 1000 and 2100.');
      value.release_year = n;
    } else if (key === 'field') {
      const text = typeof raw === 'string' ? cleanText(raw) : '';
      if (!(FIELD_CHOICES.get(kind) || []).includes(text)) return BAD('Please choose what the suggestion is about.');
      value.field = text;
    } else {
      if (typeof raw !== 'string') return BAD('Please use plain text.');
      const text = cleanText(raw);
      if (text === '') {
        if (required) return BAD('Please fill in the missing item.');
        continue;
      }
      if (text.length > MAX[key]) return BAD('One of the answers is too long.');
      if ((key === 'link' || key === 'evidence_url') && !isSafeHttpUrl(text)) return BAD('Links must start with http:// or https://.');
      value[key] = text;
    }
  }
  return { ok: true, value };
}

module.exports = { KINDS, FIELD_CHOICES, validateSuggestion };
