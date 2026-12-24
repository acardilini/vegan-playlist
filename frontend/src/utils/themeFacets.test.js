import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoriesOf, groupsFor, songThemeRows, termTip } from './themeFacets.js';

const group = (id, ...codes) => ({ id, label: id.toUpperCase(), codes: codes.map((code) => ({ code, label: code })) });
const FACETS = {
  moral_frames: { filter_key: 'moral_frames', groups: [group('rights', 'liberation')] },
  industries: { filter_key: 'targets', groups: [group('materials', 'fur_trade')] },
  themes: { filter_key: 'themes', groups: [group('violence', 'slaughter')] },
  species: { filter_key: 'targets', groups: [group('mammals', 'cows'), group('birds', 'chickens')] },
  actions: { filter_key: 'actions', groups: [] },
};

test('categories come in page order, empty ones left out', () => {
  assert.deepEqual(categoriesOf(FACETS).map((c) => c.key), ['themes', 'species', 'industries', 'moral_frames']);
  assert.deepEqual(categoriesOf(FACETS).map((c) => c.filterKey), ['themes', 'targets', 'targets', 'moral_frames']);
  assert.deepEqual(categoriesOf({}), []);
  assert.deepEqual(categoriesOf(undefined), []);
});

test('the two target categories share one filter key', () => {
  assert.deepEqual(groupsFor(FACETS, 'targets').map((g) => g.id), ['mammals', 'birds', 'materials']);
  assert.deepEqual(groupsFor(FACETS, 'themes').map((g) => g.id), ['violence']);
});

test('the song page lists targets as two rows and leaves out empty rows', () => {
  const rows = songThemeRows({
    themes: [{ code: 'slaughter' }],
    targets: [{ code: 'fur_trade', category: 'industries' }, { code: 'cows', category: 'species' }],
    actions: [],
  });
  assert.deepEqual(rows.map(([key, heading, codes]) => [key, heading, codes.map((c) => c.code)]), [
    ['themes', 'Themes', ['slaughter']],
    ['species', 'Species', ['cows']],
    ['industries', 'Industries & ideologies', ['fur_trade']],
  ]);
  assert.deepEqual(songThemeRows({ targets: [{ code: 'cows', category: 'species' }] }).map((r) => r[0]), ['species']);
});

test('a term is explained by its group heading and its definition', () => {
  assert.equal(termTip({ group_label: 'Mammals', definition: 'Cattle.' }), 'Mammals: Cattle.');
  assert.equal(termTip({ group_label: 'Mammals' }), 'Mammals');
  assert.equal(termTip({ definition: 'Only this.' }), 'Only this.');
});
