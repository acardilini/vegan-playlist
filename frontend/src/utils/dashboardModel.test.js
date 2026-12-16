import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ROWS, areaCards, jumpBackIn } from './dashboardModel.js';

const overview = () => ({
  songs: {
    stats: { total: 1330, live: 914, toFinalise: 12, pending: 8, rejected: 3 },
    queues: {
      inbox: 4, 'to-process': 8, 'to-finalise': 12, 'needs-lyrics': 301, 'check-transcripts': 14,
      'needs-language': 0, 'needs-genre': 5, 'needs-cover': 2, 'needs-album': 0, 'needs-released': 0,
      'junk-lyrics': 9, 'broken-video': 4, 'genre-conflicts': 0, 'needs-sample-approval': 0, 'check-links': 0,
      'needs-video': 22, featured: 24,
    },
  },
  artists: { total: 640, queues: { 'needs-identity': 57, 'needs-check': 0, 'enr-review': 134, 'needs-bio': 390, 'needs-notes': 0, all: 640 } },
  leads: { new: 3, checked: 18, dismissed: 0 },
  playlists: { total: 7, empty: 0 },
  platformLinks: { proposed: 14, confirmed: { deezer: 1, apple_music: 2, tidal: 0 } },
});
const card = (o, key) => areaCards(o).find((c) => c.key === key);

test('null and undefined give no cards or tiles', () => {
  assert.deepEqual(areaCards(null), []);
  assert.deepEqual(areaCards(undefined), []);
  assert.deepEqual(jumpBackIn(null), []);
  assert.deepEqual(jumpBackIn(undefined), []);
});

test('the five cards come in order', () => {
  assert.deepEqual(areaCards(overview()).map((c) => c.key), ['songs', 'artists', 'leads', 'playlists', 'quality']);
});

test('the songs card hides zero rows, keeps list order and caps at four', () => {
  const c = card(overview(), 'songs');
  assert.equal(MAX_ROWS, 4);
  // non-zero in list order: inbox, to-process, to-finalise, needs-lyrics, check-transcripts, needs-genre, needs-cover
  assert.deepEqual(c.rows.map((r) => r.key), ['inbox', 'to-process', 'to-finalise', 'needs-lyrics']);
  assert.equal(c.more, 3);
  assert.equal(c.clear, 4); // reports (absent = zero), needs-language, needs-album, needs-released
  assert.deepEqual(c.rows[0], { key: 'inbox', label: 'Inbox', count: 4, to: '/admin/songs?queue=inbox' });
  assert.equal(c.open, '/admin/songs');
});

test('waiting visitor reports show right after the Inbox and link to the Reports queue', () => {
  const o = overview();
  o.songs.queues.reports = 2;
  const c = card(o, 'songs');
  assert.deepEqual(c.rows.map((r) => r.key).slice(0, 2), ['inbox', 'reports']);
  assert.deepEqual(c.rows[1], { key: 'reports', label: 'Reports', count: 2, to: '/admin/songs?queue=reports' });
});

test('headline numbers are formatted and carry their sub text', () => {
  const o = overview();
  assert.deepEqual(card(o, 'songs').headline, { value: '1,330', sub: '914 live', tone: 'plain' });
  assert.equal(card(o, 'artists').headline.value, '640');
  assert.deepEqual(card(o, 'leads').headline, { value: '3', sub: 'to look into', tone: 'plain' });
  assert.deepEqual(card(o, 'playlists').headline, { value: '7', sub: 'playlists', tone: 'plain' });
});

test('artists rows use the artist queue links and the enrichment count', () => {
  const rows = card(overview(), 'artists').rows;
  assert.deepEqual(rows.map((r) => r.key), ['needs-identity', 'enr-review', 'needs-bio']);
  assert.equal(rows[1].count, 134);
  assert.equal(rows[1].to, '/admin/artists?queue=enr-review');
});

test('leads and playlists rows link to their areas and hide zeros', () => {
  const o = overview();
  assert.deepEqual(card(o, 'leads').rows, [{ key: 'checked', label: 'Checked', count: 18, to: '/admin/leads?status=checked' }]);
  assert.equal(card(o, 'leads').clear, 1);
  assert.deepEqual(card(o, 'playlists').rows, [{ key: 'featured', label: 'Featured songs', count: 24, to: '/admin/songs?queue=featured' }]);
});

test('quality is OK only when all five counts are zero, otherwise the sum', () => {
  const bad = card(overview(), 'quality');
  assert.deepEqual(bad.headline, { value: '13', sub: 'to fix', tone: 'work' });
  assert.deepEqual(bad.rows.map((r) => r.key), ['junk-lyrics', 'broken-video']);
  assert.equal(bad.open, '/admin/data-quality');
  const o = overview();
  for (const k of ['junk-lyrics', 'broken-video', 'genre-conflicts', 'needs-sample-approval', 'check-links']) o.songs.queues[k] = 0;
  const ok = card(o, 'quality');
  assert.deepEqual(ok.headline, { value: 'OK', sub: '', tone: 'ok' });
  assert.deepEqual(ok.rows, []);
  assert.equal(ok.clear, 5);
});

test('a payload with missing keys does not throw, reads as zero and never claims OK', () => {
  for (const o of [{ songs: {} }, {}, { songs: { queues: {} }, artists: {}, leads: {}, playlists: {} }]) {
    const cards = areaCards(o);
    assert.equal(cards.length, 5);
    assert.equal(card(o, 'quality').headline.value, '\u00b7');
    assert.equal(card(o, 'songs').headline.value, '0');
    assert.deepEqual(jumpBackIn(o), []);
  }
});

test('jumpBackIn builds the detail string and omits an all-zero tile', () => {
  const tiles = jumpBackIn(overview());
  assert.deepEqual(tiles.map((t) => t.key), ['lyrics', 'enrichment', 'videos']);
  assert.deepEqual(tiles[0], { key: 'lyrics', title: 'Check lyrics', detail: '301 need lyrics · 14 transcripts to check', to: '/admin/songs?queue=needs-lyrics' });
  assert.equal(tiles[1].detail, '134 artists');
  assert.equal(tiles[1].to, '/admin/artists?queue=enr-review');
  assert.equal(tiles[2].detail, '22 missing · 4 broken');
  const o = overview();
  o.songs.queues['needs-video'] = 0; o.songs.queues['broken-video'] = 0; o.songs.queues['check-transcripts'] = 0;
  const keys = jumpBackIn(o).map((t) => t.key);
  assert.deepEqual(keys, ['lyrics', 'enrichment']);
  assert.equal(jumpBackIn(o)[0].detail, '301 need lyrics');
});

test('every row link points at a real admin route prefix', () => {
  const ok = /^\/admin\/(songs\?queue=|artists\?queue=|leads(\?status=(checked|dismissed))?$|playlists$)/;
  for (const c of areaCards(overview())) {
    assert.ok(c.open.startsWith('/admin'));
    for (const r of c.rows) assert.match(r.to, ok, r.to);
  }
});
