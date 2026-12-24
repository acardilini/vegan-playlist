// The Artists list's search, filters, sort and page live in the address, so Back from an artist and a shared link
// both return to the same list. Pure (no React).
import { familiesAfterToggle } from './familyState.js';

export const SORTS = [['song_count', 'Most songs'], ['name', 'A–Z']];
export const PAGE_SIZE = 20;

const LIST_KEYS = ['genres', 'parent_genres', 'countries'];

// Year boxes keep what is being typed (up to four digits); only a whole year is used to filter.
const yearText = (v) => (v && /^[0-9]{1,4}$/.test(v) ? v : '');
const wholeYear = (v) => (/^[0-9]{4}$/.test(v) ? v : '');

export function readArtistState(params) {
  const page = Number(params.get('page'));
  return {
    q: params.get('q') || '',
    genres: params.getAll('genres'),
    parent_genres: params.getAll('parent_genres'),
    countries: params.getAll('countries'),
    year_from: yearText(params.get('year_from')),
    year_to: yearText(params.get('year_to')),
    sort_by: params.get('sort_by') === 'name' ? 'name' : 'song_count',
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function writeArtistState(state) {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  LIST_KEYS.forEach((k) => state[k].forEach((v) => p.append(k, v)));
  if (state.year_from) p.set('year_from', state.year_from);
  if (state.year_to) p.set('year_to', state.year_to);
  if (state.sort_by !== 'song_count') p.set('sort_by', state.sort_by);
  if (state.page > 1) p.set('page', String(state.page));
  return p;
}

// The whole years to filter by, in order: typed the wrong way round they still mean the range between them.
function yearRange(state) {
  const from = wholeYear(state.year_from);
  const to = wholeYear(state.year_to);
  return from && to && from > to ? [to, from] : [from, to];
}

// What the server is asked for. Ticking a family box ticks the genres inside it, and those are what filter; the
// family names go too, because a link can name a family alone and the server reads that as everything inside it.
export function apiParams(state) {
  const p = { sort_by: state.sort_by, page: state.page, limit: PAGE_SIZE };
  if (state.q) p.q = state.q;
  if (state.genres.length) p.genres = state.genres;
  if (state.parent_genres.length) p.parent_genres = state.parent_genres;
  if (state.countries.length) p.countries = state.countries;
  const [from, to] = yearRange(state);
  if (from) p.year_from = from;
  if (to) p.year_to = to;
  return p;
}

export function changeArtistState(state, patch) {
  return { ...state, page: 1, ...patch };
}

export function toggleFamily(state, family, on, subValues) {
  return on
    ? { parent_genres: [...new Set([...state.parent_genres, family])], genres: [...new Set([...state.genres, ...subValues])] }
    : {
      parent_genres: state.parent_genres.filter((v) => v !== family),
      genres: state.genres.filter((v) => !subValues.includes(v)),
    };
}

// Unticking one genre means its family is no longer "everything inside it", so the family box unticks too.
export function toggleGenre(state, value, on, tree) {
  if (on) return { genres: [...state.genres, value], parent_genres: familiesAfterToggle(state.parent_genres, state.genres, value, true, tree) };
  const families = (tree?.parents || []).filter((p) => p.subgenres.some((s) => s.value === value)).map((p) => p.value);
  return {
    genres: state.genres.filter((v) => v !== value),
    parent_genres: state.parent_genres.filter((v) => !families.includes(v)),
  };
}

function yearsLabel(from, to) {
  if (from && to) return `Active ${from}–${to}`;
  if (from) return `Active from ${from}`;
  return to ? `Active up to ${to}` : '';
}

// One chip per filter; `patch` is the change that removes it.
export function artistChips(state, tree) {
  const chips = [];
  if (state.q) chips.push({ key: 'q', label: `"${state.q}"`, patch: { q: '' } });

  const subsOf = (family) => (tree?.parents || []).find((p) => p.value === family)?.subgenres.map((s) => s.value) || [];
  const covered = new Set(state.parent_genres.flatMap(subsOf));
  state.parent_genres.forEach((f) => chips.push({
    key: `parent:${f}`, label: `Genre: ${f}`, patch: toggleFamily(state, f, false, subsOf(f)),
  }));
  state.genres.filter((g) => !covered.has(g)).forEach((g) => chips.push({
    key: `genre:${g}`, label: g, patch: toggleGenre(state, g, false, tree),
  }));

  const years = yearsLabel(...yearRange(state));
  if (years) chips.push({ key: 'years', label: years, patch: { year_from: '', year_to: '' } });

  state.countries.forEach((c) => chips.push({
    key: `country:${c}`, label: c, patch: { countries: state.countries.filter((v) => v !== c) },
  }));
  return chips;
}
