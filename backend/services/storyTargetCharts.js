// Chart payloads for Data Story 2 ("Who gets named?"), built from the live cohort (services/storyCohort.js) with the
// same share and count functions the story's prose tokens use, so a figure in a picture is the figure in the text.
// Public payloads only: an example carries title, artists, year and genre; labels are codebook labels; a value whose
// basis has under MIN_N songs is null (the panel says "too few songs"). Builders throw an Error with code 'BAD_ARGS'
// for arguments the story file got wrong.
const cohortFns = require('./storyCohort');
const examples = require('./storyExamples');

const round1 = (x) => Math.round(x * 1000) / 10;
const pctOrNull = (x) => (x === null ? null : round1(x));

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

module.exports = { buildFocusShift, FOCUS_METRICS };
