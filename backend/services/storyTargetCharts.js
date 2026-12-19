// Chart payloads for Data Story 2 ("Who gets named?"), built from the live cohort (services/storyCohort.js) with the
// same share and count functions the story's prose tokens use, so a figure in a picture is the figure in the text.
// Public payloads only: an example carries title, artists, year and genre; labels are codebook labels; a value whose
// basis has under MIN_N songs is null (the panel says "too few songs"). Builders throw an Error with code 'BAD_ARGS'
// for arguments the story file got wrong.
const cohortFns = require('./storyCohort');
const examples = require('./storyExamples');

const round1 = (x) => Math.round(x * 1000) / 10;
const pctOrNull = (x) => (x === null ? null : round1(x));
const titleCase = (s) => String(s).replace(/(^|[ _-])([a-z])/g, (m, sep, c) => (sep === '_' ? ' ' : sep) + c.toUpperCase());

function bad(message) {
  return Object.assign(new Error(message), { code: 'BAD_ARGS' });
}

const labelOf = (cohort, code) => (cohort.labels.targets && cohort.labels.targets[code]) || titleCase(code);
const namedCodes = () => [...cohortFns.targetCodes('animal'), ...cohortFns.targetCodes('industry')];
const names = (song, code) => (song.ani || []).includes(code) || (song.ind || []).includes(code);

// ---------------------------------------------------------------------------------------------------------------
// focus-shift: how the song changes as it moves from naming animals to naming industries
// ---------------------------------------------------------------------------------------------------------------
const FOCUS_LABELS = new Map([
  ['animal_only', 'Animal-focused'],
  ['both', 'Both'],
  ['industry_only', 'Industry-focused'],
]);

const FOCUS_METRICS = [
  { key: 'clean', label: 'Clean singing', cat: 'sound', dir: 'down', dim: 'vocal_style', code: 'CLEAN_MELODIC' },
  { key: 'compassion', label: 'Compassion', cat: 'care', dir: 'down', dim: 'emotions', code: 'COMPASSION' },
  { key: 'storyteller', label: 'Personal storyteller', cat: 'care', dir: 'down', dim: 'perspective', code: 'STORYTELLER' },
  { key: 'care_ethics', label: 'Care ethics', cat: 'care', dir: 'down', dim: 'moral_frames', code: 'care_ethics' },
  { key: 'outrage', label: 'Outrage', cat: 'outrage', dir: 'up', dim: 'emotions', code: 'OUTRAGE' },
  { key: 'harsh', label: 'Growls and screams', cat: 'sound', dir: 'up', dim: 'vocal_style', code: 'HARSH_SCREAMED_GROWL' },
  { key: 'indictment', label: 'Indictment tone', cat: 'outrage', dir: 'up', dim: 'lyrical_tone', code: 'INDICTMENT' },
];

function buildFocusShift(cohort, { exclude = new Set() } = {}) {
  const groups = cohortFns.FOCUS_GROUPS.map((key) => ({
    key,
    label: FOCUS_LABELS.get(key),
    n: cohortFns.focusSongs(cohort, key, 'lyric').length,
    na: cohortFns.focusSongs(cohort, key, 'sound').length,
  }));
  const metrics = FOCUS_METRICS.map((m) => ({
    key: m.key, label: m.label, cat: m.cat, dir: m.dir,
    basis: cohortFns.COHORT_DIMS.get(m.dim).basis,
    values: cohortFns.FOCUS_GROUPS.map((g) => pctOrNull(cohortFns.shareInFocus(cohort, g, m.dim, m.code))),
  }));
  const pick = (group) => examples.pickExamples(cohortFns.focusSongs(cohort, group, 'lyric'), 1, exclude).map(examples.publicExample);
  const lyricN = groups.reduce((a, g) => a + g.n, 0);
  const soundN = groups.reduce((a, g) => a + g.na, 0);
  return {
    type: 'chart', variant: 'focus-shift', groups, metrics,
    examples: { animal_only: pick('animal_only'), industry_only: pick('industry_only') },
    caption: `Lyric measures use the ${lyricN} songs that name an animal, an industry or both; vocal delivery uses the ${soundN} of them with a sound analysis. Songs that name neither are left out.`,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// genre-signature: which animals and industries define each musical scene
// ---------------------------------------------------------------------------------------------------------------
const MIN_LIFT_SONGS = 3; // a lift on fewer songs is noise, so it is not ranked

function buildGenreSignature(cohort, { minGenreN = 30, exclude = new Set() } = {}) {
  if (!Number.isInteger(minGenreN) || minGenreN < 1) throw bad('min_genre_n must be a whole number of 1 or more');
  const lyric = cohortFns.basisSongs(cohort, 'lyric');
  const catalogueN = lyric.length;
  const codes = namedCodes();
  const catalogueCount = new Map(codes.map((c) => [c, lyric.filter((s) => names(s, c)).length]));

  const byGenre = new Map();
  for (const s of lyric) {
    if (!s.genre) continue;
    if (!byGenre.has(s.genre)) byGenre.set(s.genre, []);
    byGenre.get(s.genre).push(s);
  }
  const genres = [...byGenre.entries()]
    .filter(([, songs]) => songs.length >= minGenreN)
    .sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))
    .map(([code, songs]) => {
      const subjects = [];
      for (const c of codes) {
        const naming = songs.filter((s) => names(s, c));
        if (!naming.length) continue;
        const catRate = catalogueCount.get(c) / catalogueN;
        subjects.push({
          code: c, label: labelOf(cohort, c), kind: cohortFns.TARGET_KIND(c),
          count: naming.length, pct: round1(naming.length / songs.length),
          lift: naming.length >= MIN_LIFT_SONGS && catRate > 0 ? Math.round(((naming.length / songs.length) / catRate) * 100) / 100 : null,
          examples: examples.pickExamples(naming, 2, exclude).map(examples.publicExample),
        });
      }
      return { code, label: titleCase(code), n: songs.length, subjects };
    });
  return {
    type: 'chart', variant: 'genre-signature', minGenreN, catalogueN, genres,
    caption: `Genres with at least ${minGenreN} lyric-coded songs, among ${catalogueN} published songs with coded lyrics; smaller genres are left out. A song can name several animals and industries, so a genre's shares add to more than 100%. A lift needs at least ${MIN_LIFT_SONGS} songs.`,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// bipartite-flow: which animals are named alongside which industries
// ---------------------------------------------------------------------------------------------------------------
function topNamed(cohort, kind, topN) {
  const lyric = cohortFns.basisSongs(cohort, 'lyric');
  return cohortFns.targetCodes(kind)
    .map((code) => ({ code, label: labelOf(cohort, code), count: lyric.filter((s) => names(s, code)).length }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count || (a.code < b.code ? -1 : 1))
    .slice(0, topN);
}

function buildBipartiteFlow(cohort, { presets = [], topN = 10, minEdge = 3, exclude = new Set() } = {}) {
  if (!Number.isInteger(topN) || topN < 1) throw bad('top_n must be a whole number of 1 or more');
  const animals = topNamed(cohort, 'animal', topN);
  const industries = topNamed(cohort, 'industry', topN);
  const lyric = cohortFns.basisSongs(cohort, 'lyric');
  const edges = [];
  for (const a of animals) {
    for (const i of industries) {
      const count = cohortFns.pairCount(cohort, a.code, i.code);
      if (count < minEdge) continue;
      const both = lyric.filter((s) => (s.ani || []).includes(a.code) && (s.ind || []).includes(i.code));
      edges.push({ a: a.code, i: i.code, count, examples: examples.pickExamples(both, 2, exclude).map(examples.publicExample) });
    }
  }
  const listed = new Map([...animals, ...industries].map((x) => [x.code, cohortFns.TARGET_KIND(x.code)]));
  const checked = presets.map((code) => {
    if (!listed.has(code)) throw bad(`Preset "${code}" is not one of the animals or industries shown`);
    return { code, kind: listed.get(code) };
  });
  return {
    type: 'chart', variant: 'bipartite-flow', animals, industries, edges, presets: checked,
    caption: `The ${animals.length} most-named animals and the ${industries.length} most-named industries, among ${lyric.length} published songs with coded lyrics. A ribbon joins an animal and an industry named together in at least ${minEdge} songs.`,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// world-treemap: the whole map of who and what gets named, in four worlds of animals and four of industries
// ---------------------------------------------------------------------------------------------------------------
const MIN_GENRE_NAMING = 10; // a code needs this many songs before a scene is named for it

function topGenresOf(naming) {
  if (naming.length < MIN_GENRE_NAMING) return [];
  const counts = new Map();
  for (const s of naming) if (s.genre) counts.set(s.genre, (counts.get(s.genre) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 2).map(([g]) => titleCase(g));
}

function buildWorldTreemap(cohort, { exclude = new Set() } = {}) {
  const lyric = cohortFns.basisSongs(cohort, 'lyric');
  const total = lyric.length;
  const kind = (key, label, worlds) => {
    const codes = cohortFns.targetCodes(key);
    const namingKind = lyric.filter((s) => codes.some((c) => names(s, c)));
    return {
      label, songs: namingKind.length,
      worlds: worlds.map((w) => {
        const worldCodes = codes.filter((c) => cohortFns.WORLD_OF(c) === w.key);
        const naming = lyric.filter((s) => worldCodes.some((c) => names(s, c)));
        const children = worldCodes
          .map((code) => {
            const them = lyric.filter((s) => names(s, code));
            return { code, label: labelOf(cohort, code), count: them.length, topGenres: topGenresOf(them), examples: examples.pickExamples(them, 2, exclude).map(examples.publicExample) };
          })
          .filter((c) => c.count > 0)
          .sort((a, b) => b.count - a.count || (a.code < b.code ? -1 : 1));
        return { key: w.key, title: w.title, songs: naming.length, pct: total >= cohortFns.MIN_N ? round1(naming.length / total) : null, children };
      }),
    };
  };
  return {
    type: 'chart', variant: 'world-treemap', total,
    kinds: { animal: kind('animal', 'Animals', cohortFns.ANIMAL_WORLDS), industry: kind('industry', 'Industries', cohortFns.INDUSTRY_WORLDS) },
    caption: `Among ${total} published songs with coded lyrics. A song can name several animals and industries, so a world's share counts each song once and the worlds overlap.`,
  };
}

module.exports = { buildFocusShift, buildGenreSignature, buildBipartiteFlow, buildWorldTreemap, FOCUS_METRICS };
