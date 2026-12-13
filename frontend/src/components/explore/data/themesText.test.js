import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArcs } from './themesModel.js';
import { browseHref } from '../../../utils/browseUrlState.js';
import {
  EMPTY_MESSAGE, KEY_STANDOUT, KEY_PARTNER, KEY_SIZE, BACKDROP, themesCaption, chanceText, relationText,
  arcTip, nodeTip, ideaCard, resolveNode, themesDrawer, themesTable, dotLabel,
} from './themesText.js';

let nextId = 1;
const song = (over = {}) => ({ id: nextId++, hl: true, thm: [], frm: [], ...over });
const many = (n, over) => Array.from({ length: n }, () => song(over));
function fixtureA(field = 'thm') {
  return [
    ...many(30, { [field]: ['a', 'b'] }),
    ...many(10, { [field]: ['a'] }),
    ...many(20, { [field]: ['b', 'c'] }),
    ...many(40, { [field]: ['c'] }),
    ...many(5, { [field]: [] }),
  ];
}
const labels = {
  thm: { a: 'Alpha', b: 'Bravo', c: 'Charlie' },
  frm: { a: 'Alpha', b: 'Bravo', c: 'Charlie' },
  thm_group: { a: 'g1', b: 'g1', c: 'g2' },
  thm_group_names: { g1: 'Group One', g2: 'Group Two' },
};
const thm = () => buildArcs(fixtureA(), labels, { idea: 'thm' });
const frm = () => buildArcs(fixtureA('frm'), labels, { idea: 'frm' });

test('exact strings', () => {
  assert.equal(EMPTY_MESSAGE, 'Not enough songs carry these ideas yet (an idea needs 15 songs).');
  assert.equal(KEY_STANDOUT, 'Orange arc: stands out (at least 1.35× chance, 5+ shared songs)');
  assert.equal(KEY_PARTNER, 'Dashed blue arc, shown for the selected idea: shares 5+ songs, but under 1.35× chance (not a standout)');
  assert.equal(KEY_SIZE, 'Dot size = number of songs');
  assert.equal(BACKDROP, 'The biggest ideas appear in so many songs that they overlap with everything about as often as chance would; arcs show the pairings that go beyond that.');
});

test('caption for themes', () => {
  assert.equal(
    themesCaption(thm()),
    `Based on 100 lyric-coded songs that carry at least one theme. A song counts once per idea; arcs join ideas that share a song. Charlie stands alone in 67% of its songs. ${BACKDROP}`,
  );
});

test('caption for moral arguments has no backdrop sentence and names the noun', () => {
  const c = themesCaption(frm());
  assert.ok(c.startsWith('Based on 100 lyric-coded songs that carry at least one moral argument.'));
  assert.ok(!c.includes(BACKDROP));
});

test('caption: omitted ideas, singular, and a quiet solo line', () => {
  const withOmitted = buildArcs([...fixtureA(), ...many(12, { thm: ['d'] })], labels, { idea: 'thm' });
  assert.ok(themesCaption(withOmitted).includes(' 1 idea in fewer than 15 songs is not drawn.'));
  const two = { ...withOmitted, omitted: 3 };
  assert.ok(themesCaption(two).includes(' 3 ideas in fewer than 15 songs are not drawn.'));
  const one = { ...thm(), pool: 1 };
  assert.ok(themesCaption(one).startsWith('Based on 1 lyric-coded song that carry') === false);
  assert.ok(themesCaption(one).startsWith('Based on 1 lyric-coded song that carries'));
  const noSolo = { ...thm(), nodes: thm().nodes.map(n => ({ ...n, solo: 0, soloShare: 0 })) };
  assert.ok(!themesCaption(noSolo).includes('stands alone'));
});

test('chance and relation wording', () => {
  assert.equal(chanceText(2.34), '2.3× chance');
  assert.equal(relationText({ stands: true, lift: 1.5 }), 'stands out');
  assert.equal(relationText({ stands: false, lift: 1.2 }), 'a little above chance');
  assert.equal(relationText({ stands: false, lift: 1.0 }), 'about chance');
  assert.equal(relationText({ stands: false, lift: 0.67 }), 'less often than chance');
});

test('arc and node tooltips', () => {
  const m = thm();
  assert.deepEqual(arcTip(m, m.arcs[0]), {
    title: 'Bravo + Alpha',
    lines: ['30 songs together', '1.5× chance, stands out', 'Click to list them.'],
  });
  const low = m.arcs.find(x => !x.stands);
  assert.equal(arcTip(m, low).lines[1], '0.7× chance, less often than chance');
  const b = m.nodes.find(n => n.code === 'b');
  assert.deepEqual(nodeTip(m, b), {
    title: 'Bravo',
    lines: ['50 songs', 'Stands alone in 0% of them', 'Top partners: Alpha (30 songs, 1.5×), Charlie (20 songs, 0.7×)'],
  });
  const lonely = buildArcs(many(20, { thm: ['x'] }).concat(many(20, { thm: ['y'] })), undefined, { idea: 'thm' });
  assert.equal(nodeTip(lonely, lonely.nodes[0]).lines[2], 'No pairing shares 5+ songs');
  const tiny = { ...b, n: 9, solo: 3 };
  assert.equal(nodeTip(m, tiny).lines[1], 'Stands alone in 3 of them');
});

test('idea card lists at most six partners, standouts first, and counts the rest', () => {
  const m = thm();
  const card = ideaCard(m, m.nodes.find(n => n.code === 'b'));
  assert.equal(card.title, 'Bravo');
  assert.equal(card.count, 50);
  assert.equal(card.soloLine, 'Stands alone in 0% of its songs');
  assert.deepEqual(card.partners, [
    { code: 'a', label: 'Alpha', text: '30 songs, 1.5× chance, stands out' },
    { code: 'c', label: 'Charlie', text: '20 songs, 0.7× chance' },
  ]);
  assert.equal(card.hidden, 0);
  const wide = { ...m.nodes[0], partners: Array.from({ length: 9 }, (_, i) => ({ code: `p${i}`, count: 5, lift: 1, stands: false })) };
  const c2 = ideaCard(m, wide);
  assert.equal(c2.partners.length, 6);
  assert.equal(c2.hidden, 3);
});

test('resolveNode', () => {
  const m = thm();
  assert.equal(resolveNode(m, 'a').code, 'a');
  for (const v of ['zzz', 'constructor', '__proto__', '', null, undefined, 3]) assert.equal(resolveNode(m, v), null, String(v));
});

test('drawers: an arc, an idea, and nothing for anything forged', () => {
  const m = thm();
  const arc = themesDrawer(m, 'b:a');
  assert.equal(arc.title, 'Bravo + Alpha');
  assert.equal(arc.sub, '30 songs sharing both');
  assert.equal(arc.songs.length, 30);
  assert.equal(arc.browseHref, browseHref({ themes: ['b', 'a'] }));
  assert.equal(arc.note, null);
  const node = themesDrawer(m, 'a');
  assert.equal(node.title, 'Alpha');
  assert.equal(node.sub, '40 songs');
  assert.equal(node.songs.length, 40);
  assert.equal(node.browseHref, browseHref({ themes: ['a'] }));
  for (const bad of ['a:b', 'zzz', 'a:b:c', '', null, undefined, 42, 'constructor', '__proto__', 'b:zzz']) {
    assert.equal(themesDrawer(m, bad), null, String(bad));
  }
  assert.equal(themesDrawer(frm(), 'b:a').browseHref, browseHref({ moral_frames: ['b', 'a'] }));
});

test('table: one row per arc in model order, with the key behind each row', () => {
  const m = thm();
  const t = themesTable(m);
  assert.deepEqual(t.head, ['Pair', 'Songs', 'Times chance', 'Stands out']);
  assert.deepEqual(t.rows, [['Bravo + Alpha', 30, '1.5×', 'Yes'], ['Bravo + Charlie', 20, '0.7×', 'No']]);
  assert.deepEqual(t.arcKeys, ['b:a', 'b:c']);
});

test('dotLabel always keeps the whole song count and shortens only the name', () => {
  assert.equal(dotLabel({ label: 'Animal Suffering', n: 456 }, 20), 'Animal Suffer… (456)');
  const long = dotLabel({ label: 'Commercialization & Environmental Damage', n: 129 }, 20);
  assert.ok(long.endsWith(' (129)'));
  assert.ok(long.length <= 20);
  assert.equal(dotLabel({ label: 'Care', n: 7 }, 20), 'Care (7)');
});
