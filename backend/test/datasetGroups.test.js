const { test } = require('node:test');
const assert = require('node:assert');
const analysis = require('../services/analysis');
const groups = require('../services/datasetGroups');

// Pure tests over the taxonomy: no database rows, so no fixture sentinel is needed (ZZZDSG is reserved for this file).
const tax = analysis.taxonomy;
const ANIMAL_SUBS = ['farmed_domesticated', 'wild_marine'];
const INDUSTRY_SUBS = ['exploitative_industries'];

test('every animal and industry target lands in exactly one group, and nothing else does', () => {
  const tg = groups.targetGroups(tax);
  for (const t of tax.targets) {
    const isLens = ANIMAL_SUBS.includes(t.sub_dimension) || INDUSTRY_SUBS.includes(t.sub_dimension);
    if (isLens) {
      assert.ok(tg[t.id], `${t.id} has no lens group`);
      const names = tg[t.id].kind === 'animal' ? groups.ANIMAL_GROUPS : groups.INDUSTRY_GROUPS;
      assert.ok(names[tg[t.id].group], `${t.id} group ${tg[t.id].group} is not a named group`);
    } else {
      assert.equal(t.id in tg, false, `${t.id} must not be grouped`);
    }
  }
});

test('animal rule: farmed mammals and birds, companions, the lab/companion ids, and the rest wild', () => {
  const tg = groups.targetGroups(tax);
  assert.deepEqual(tg.cows, { kind: 'animal', group: 'farmed' });
  assert.deepEqual(tg.chickens, { kind: 'animal', group: 'farmed' });
  assert.deepEqual(tg.dogs, { kind: 'animal', group: 'companion' });
  for (const id of groups.LAB_COMPANION_IDS) assert.deepEqual(tg[id], { kind: 'animal', group: 'companion' }, id);
  assert.deepEqual(tg.whales_dolphins, { kind: 'animal', group: 'wildlife' });
  assert.deepEqual(tg.wolves, { kind: 'animal', group: 'wildlife' });
});

test('industry rule: agriculture, testing, and entertainment plus materials', () => {
  const tg = groups.targetGroups(tax);
  assert.deepEqual(tg.factory_farming, { kind: 'industry', group: 'agri' });
  assert.deepEqual(tg.vivisection, { kind: 'industry', group: 'testing' });
  assert.deepEqual(tg.zoos, { kind: 'industry', group: 'other_ind' });
  assert.deepEqual(tg.fur_trade, { kind: 'industry', group: 'other_ind' });
});

test('LAB_COMPANION_IDS all exist in the taxonomy (a renamed id fails loudly)', () => {
  const ids = new Set(tax.targets.map(t => t.id));
  for (const id of groups.LAB_COMPANION_IDS) assert.ok(ids.has(id), `${id} is not a taxonomy target`);
});

test('an unknown group within a known sub-dimension is placed by its sub-dimension; an unknown sub-dimension is left out', () => {
  const synthetic = { targets: [
    { id: 'zzz_wild', sub_dimension: 'wild_marine', group: 'zzz' },
    { id: 'zzz_industry', sub_dimension: 'exploitative_industries', group: 'zzz' },
    { id: 'zzz_other', sub_dimension: 'zzz', group: 'zzz' },
  ] };
  const tg = groups.targetGroups(synthetic);
  assert.deepEqual(tg.zzz_wild, { kind: 'animal', group: 'wildlife' });
  assert.equal('zzz_industry' in tg, false, 'an unrecognised industry group is not guessed');
  assert.equal('zzz_other' in tg, false);
});

test('themeGroups maps every theme to its sub-dimension and names each one', () => {
  const { groups: tg, names } = groups.themeGroups(tax);
  for (const t of tax.themes) {
    assert.equal(tg[t.id], t.sub_dimension, t.id);
    assert.ok(typeof names[t.sub_dimension] === 'string' && names[t.sub_dimension].length > 0, t.sub_dimension);
  }
});
