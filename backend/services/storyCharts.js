// Chart payloads for Data Story 1 ("Who do we hear from?"), built from the live cohort (services/storyCohort.js) with
// the same share and median functions the story's prose tokens use, so a figure in a picture is the figure in the text.
// Public payloads only: a dot or example carries a title, artist names, year, genre, codes' labels and a tempo, never
// free text. A value whose basis has under MIN_N songs is null (the panel says "too few songs"); nothing is rounded up
// into a claim. Builders throw an Error with code 'BAD_ARGS' for arguments the story file got wrong.
const metadata = require('./metadataCodebook');
const cohortFns = require('./storyCohort');

const { MIN_N } = cohortFns;
const DIMENSION = 'perspective'; // the only dimension Story 1 charts; another story adds its own

function bad(message) {
  return Object.assign(new Error(message), { code: 'BAD_ARGS' });
}

const titleCase = (s) => String(s).replace(/(^|[ _-])([a-z])/g, (m, sep, c) => (sep === '_' ? ' ' : sep) + c.toUpperCase());
const round1 = (x) => Math.round(x * 1000) / 10;

function knownCode(code) {
  return typeof code === 'string' && metadata.cleanSelection(DIMENSION, [code]).length === 1;
}
function checkDimension(dimension) {
  if (dimension !== DIMENSION) throw bad(`Story 1 charts only read "${DIMENSION}"`);
}
function checkCodes(codes, what) {
  if (!Array.isArray(codes) || codes.length === 0) throw bad(`${what} needs at least one code`);
  for (const c of codes) if (!knownCode(c)) throw bad(`Unknown ${DIMENSION} code in ${what}`);
}
function checkCode(code, what) {
  if (!knownCode(code)) throw bad(`Unknown ${DIMENSION} code for ${what}`);
}

const labelOf = (cohort, code) => (cohort.labels.perspective && cohort.labels.perspective[code]) || titleCase(code);

// Profile metrics: where each comes from. `dim` / `code` read the share of the group carrying that code.
const METRICS = [
  { key: 'cleanPct', label: 'Clean singing', unit: '%', note: 'sound', dim: 'vocal_style', code: 'CLEAN_MELODIC' },
  { key: 'harshPct', label: 'Growls and screams', unit: '%', note: 'sound', dim: 'vocal_style', code: 'HARSH_SCREAMED_GROWL' },
  { key: 'outragePct', label: 'Outrage', unit: '%', note: 'lyrics', dim: 'emotions', code: 'OUTRAGE' },
  { key: 'griefPct', label: 'Grief', unit: '%', note: 'lyrics', dim: 'emotions', code: 'GRIEF' },
  { key: 'medianBpm', label: 'Median speed', unit: ' BPM', note: 'sound', dim: null, code: null },
];

function valuesFor(cohort, groupCode) {
  const out = {};
  for (const m of METRICS) {
    if (m.key === 'medianBpm') out[m.key] = cohortFns.medianIn(cohort, DIMENSION, groupCode);
    else {
      const x = cohortFns.shareIn(cohort, DIMENSION, groupCode, m.dim, m.code);
      out[m.key] = x === null ? null : round1(x);
    }
  }
  return out;
}

// The same measures over every lyric-coded song (and over those that also have a sound analysis).
function averageValues(cohort) {
  const lyric = cohort.songs.filter((s) => s.hasLyric);
  const both = lyric.filter((s) => s.hasAudio);
  const pick = (songs, dim, code) => {
    if (songs.length < MIN_N) return null;
    return round1(songs.filter((s) => cohortFns.COHORT_DIMS.get(dim).codes(s).includes(code)).length / songs.length);
  };
  const out = {};
  for (const m of METRICS) {
    if (m.key === 'medianBpm') out[m.key] = cohortFns.medianBpm(both);
    else out[m.key] = pick(m.note === 'sound' ? both : lyric, m.dim, m.code);
  }
  return { n: lyric.length, na: both.length, ...out };
}

// An axis that follows the data: a step of 10 either side of the shown tempos, never a fixed 80-170.
function metricsWithAxis(values) {
  const bpms = values.filter((v) => Number.isFinite(v));
  const lo = bpms.length ? Math.floor(Math.min(...bpms) / 10) * 10 - 10 : 0;
  const hi = bpms.length ? Math.ceil(Math.max(...bpms) / 10) * 10 + 10 : 200;
  return METRICS.map((m) => ({
    key: m.key, label: m.label, unit: m.unit, note: m.note,
    min: m.key === 'medianBpm' ? Math.max(0, lo) : 0,
    max: m.key === 'medianBpm' ? hi : 100,
  }));
}

function groupSongs(cohort, code) {
  return cohortFns.inGroup(cohort, DIMENSION, code);
}

function exampleSongs(songs) {
  return songs
    .filter((s) => s.title && Number.isFinite(s.year))
    .slice(0, 2)
    .map((s) => ({ id: s.id, title: s.title, artists: s.artists, year: s.year, genre: s.genre ? titleCase(s.genre) : null, bpm: s.bpm }));
}

function topGenres(songs) {
  if (songs.length < MIN_N) return [];
  const withGenre = songs.filter((s) => s.genre);
  if (withGenre.length < MIN_N) return [];
  const counts = new Map();
  for (const s of withGenre) counts.set(s.genre, (counts.get(s.genre) || 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, 3)
    .map(([g, n]) => `${titleCase(g)} (${Math.round((n / withGenre.length) * 100)}%)`);
}

function topTone(cohort, songs) {
  if (songs.length < MIN_N) return null;
  const counts = new Map();
  for (const s of songs) if (s.tone) counts.set(s.tone, (counts.get(s.tone) || 0) + 1);
  if (!counts.size) return null;
  const [code] = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  return (cohort.labels.lyrical_tone && cohort.labels.lyrical_tone[code]) || titleCase(code);
}

// ---------------------------------------------------------------------------------------------------------------
function buildUnitField(cohort, { dimension, highlights = [] }) {
  checkDimension(dimension);
  for (const h of highlights) checkCode(h, 'highlights');
  const total = cohortFns.nTotal(cohort, DIMENSION);
  const counts = new Map();
  for (const s of cohortFns.basisSongs(cohort, 'lyric')) if (s.persp) counts.set(s.persp, (counts.get(s.persp) || 0) + 1);
  const order = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([code]) => code);
  const rank = new Map(order.map((c, i) => [c, i]));
  const tones = cohort.labels.lyrical_tone || {};
  const vocal = cohort.labels.vocal_style || {};
  const dots = cohortFns.basisSongs(cohort, 'lyric')
    .filter((s) => s.persp)
    .sort((a, b) => rank.get(a.persp) - rank.get(b.persp) || a.id - b.id)
    .map((s) => ({
      id: s.id, title: s.title, artists: s.artists, year: s.year, genre: s.genre ? titleCase(s.genre) : null,
      code: s.persp, tone: s.tone ? (tones[s.tone] || titleCase(s.tone)) : null,
      vocals: s.vocals.map((v) => vocal[v] || titleCase(v)),
    }));
  return {
    type: 'chart', variant: 'unit-field', dimension, highlights: [...highlights], total,
    groups: order.map((code) => ({ code, label: labelOf(cohort, code), count: counts.get(code), isHighlight: highlights.includes(code) })),
    dots,
    caption: `Based on ${total} published songs with coded lyrics; each song is assigned one primary point of view.`,
  };
}

function buildProfileShift(cohort, { dimension, codes, defaultCode, compareCode }) {
  checkDimension(dimension);
  checkCodes(codes, 'codes');
  checkCode(defaultCode, 'default');
  checkCode(compareCode, 'compare');
  const lyricTotal = cohortFns.nTotal(cohort, DIMENSION);
  const wanted = [...new Set([...codes, compareCode])];
  const profiles = wanted.map((code) => {
    const songs = groupSongs(cohort, code);
    return {
      code, label: labelOf(cohort, code), n: songs.length, na: songs.filter((s) => s.hasAudio).length,
      sharePct: lyricTotal ? round1(songs.length / lyricTotal) : null,
      values: valuesFor(cohort, code),
      topTone: topTone(cohort, songs),
      topGenres: topGenres(songs),
      examples: exampleSongs(songs),
    };
  });
  const average = averageValues(cohort);
  const metrics = metricsWithAxis([average.medianBpm, ...profiles.map((p) => p.values.medianBpm)]);
  return {
    type: 'chart', variant: 'profile-shift', dimension, defaultCode, compareCode, metrics,
    catalogueAverage: average, profiles,
    caption: `Lyric emotions span all ${average.n} lyric-coded songs; vocal delivery and median speed use the ${average.na} songs with both lyric and sound analyses.`,
  };
}

// Short fixed copy for the pocket groups; a group without an entry shows no kicker or premise. No figures in here.
const CARD_COPY = new Map([
  ['CAPTIVE_ANIMAL', { kicker: 'Inside the cage', premise: 'The animal speaks for itself, and the music turns toward sorrow.' }],
  ['ANIMAL_REVOLUTIONARY', { kicker: 'Fighting back', premise: 'The animal speaks in defiance, not only in grief.' }],
  ['OPPRESSOR', { kicker: "Wearing the villain's mask", premise: 'The writer plays the hunter or the butcher, and the irony does the arguing.' }],
]);
const MIRROR_BARS = ['griefPct', 'outragePct', 'cleanPct', 'harshPct'];

function buildContrastMirror(cohort, { dimension, codes, compareCode }) {
  checkDimension(dimension);
  checkCodes(codes, 'codes');
  checkCode(compareCode, 'compare');
  const compareValues = valuesFor(cohort, compareCode);
  const cards = codes.map((code) => {
    const songs = groupSongs(cohort, code);
    const values = valuesFor(cohort, code);
    const copy = CARD_COPY.get(code) || { kicker: '', premise: '' };
    return {
      code, kicker: copy.kicker, label: labelOf(cohort, code), n: songs.length, premise: copy.premise,
      bars: MIRROR_BARS.map((key) => ({ label: METRICS.find((m) => m.key === key).label, value: values[key], compareValue: compareValues[key] })),
      topGenres: topGenres(songs).map((g) => g.replace(/ \(\d+%\)$/, '')).slice(0, 2),
      medianBpm: values.medianBpm,
    };
  });
  const smalls = cards.filter((c) => c.n < 30).map((c) => `${c.label} (${c.n} songs)`);
  const caption = smalls.length
    ? `Caution with small numbers: ${smalls.join(' and ')} ${smalls.length === 1 ? 'is a small pocket' : 'are small pockets'} of the catalogue, so read these cards as portraits of a few songs, not as broad patterns.`
    : 'Each card compares one point of view with the critic voice; the bars are shares of that group\'s songs.';
  return { type: 'chart', variant: 'contrast-mirror', dimension, compareLabel: labelOf(cohort, compareCode), cards, caption };
}

module.exports = { buildUnitField, buildProfileShift, buildContrastMirror };
