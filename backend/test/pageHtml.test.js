const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const h = require('../services/pageHtml');

const INDEX = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'index.html'), 'utf8');
const NASTY = `A "quoted" $& <b>$1</script>`;

test('the real index.html takes every part', () => {
  const out = h.render(INDEX, { title: 'T1', description: 'D1', canonical: 'https://veganplaylist.org/song/1',
    noindex: true, jsonLd: { name: 'J1' }, body: '<div class="server-text">B1</div>' });
  assert.match(out, /<title>T1<\/title>/);
  assert.match(out, /name="description" content="D1"/);
  assert.match(out, /property="og:title" content="T1"/);
  assert.match(out, /property="og:description" content="D1"/);
  assert.match(out, /rel="canonical" href="https:\/\/veganplaylist\.org\/song\/1"/);
  assert.match(out, /name="robots" content="noindex"/);
  assert.match(out, /application\/ld\+json">\{"name":"J1"\}<\/script>/);
  assert.match(out, /<div id="root"><div class="server-text">B1<\/div><\/div>/);
});

test('only what a page has is changed', () => {
  const out = h.render(INDEX, { title: 'T1', noindex: true });
  assert.match(out, /name="description" content="A searchable database of vegan &amp; animal-liberation songs\. Explore/);
  assert.ok(!out.includes('rel="canonical"') && !out.includes('ld+json'));
  assert.match(out, /<div id="root"><\/div>/);
});

test('hostile text cannot break out of a tag or a script', () => {
  const out = h.render(INDEX, { title: NASTY, description: NASTY, jsonLd: { name: NASTY },
    body: h.songBody({ id: 1, title: NASTY, artists: [{ id: 2, name: NASTY }], summary: NASTY, sound: NASTY,
      themes: [NASTY], subjects: [] })
      + h.artistBody({ name: NASTY, songs: [{ id: 1, title: NASTY, summary: NASTY }] })
      + h.artistsBody({ heading: NASTY, intro: NASTY, artists: [{ id: 2, name: NASTY }] }) });
  assert.ok(!out.includes('<b>'), 'raw tag');
  assert.equal(out.split('</script>').length, INDEX.split('</script>').length + 1); // only the JSON-LD block's own
  assert.ok(out.includes('$&amp;'), 'dollar sequences survive as text');
});

test('a bare record prints no blanks', () => {
  const out = h.songBody({ id: 1, title: 'Only', artists: [], subjects: [] })
    + h.artistBody({ id: 1, name: 'Nobody', factsLine: null, genres: [], bio: null, notes: null, songs: [] });
  assert.ok(!/null|undefined|NaN|<p>\s*<\/p>|· ·|by\s*<\/p>|About:\s*<\/p>|More by|<ul><\/ul>|<h2>/.test(out), out);
});

test('a song links its artists, its subjects with a page, and more like it', () => {
  const out = h.songBody({ id: 5, title: 'S', artists: [{ id: 2, name: 'A' }, { id: 3, name: 'B' }], year: 1996,
    genre: 'grindcore', album: 'Al', summary: 'In short.', genrePage: 'metal',
    subjects: [{ code: 'cows', label: 'Cows', hasPage: true }, { code: 'goats', label: 'Goats', hasPage: false }] });
  assert.ok(out.includes('<h1>S</h1>'));
  assert.ok(out.includes('<p>by <a href="/artist/2">A</a>, <a href="/artist/3">B</a></p>'), out);
  assert.ok(out.includes('<p>1996 · grindcore · Al</p>'), out);
  assert.ok(out.includes('<p>About: <a href="/?targets=cows">Cows</a>, Goats</p>'), out);
  assert.ok(out.includes('<a href="/artist/2">More by A</a>'));
  assert.ok(out.includes('<a href="/?parent_genres=metal">More metal songs</a>'));
});

test('a song says what it sounds like and its themes', () => {
  const out = h.songBody({ id: 5, title: 'S', summary: 'In short.', sound: 'Fast and loud.', themes: ['Grief', 'Hope'] });
  assert.ok(out.includes('<p>In short.</p><p>The sound: Fast and loud.</p>'), out);
  assert.ok(out.includes('<p>Themes: Grief, Hope</p>'), out);
});

test("an artist's songs each say what they are about, and the artist list links everyone", () => {
  const artist = h.artistBody({ name: 'N', songs: [{ id: 9, title: 'T', year: 1999, summary: 'About a pig.' }] });
  assert.ok(artist.includes('<li><a href="/song/9">T</a> (1999)<p>About a pig.</p></li>'), artist);
  const all = h.artistsBody({ heading: 'Artists', intro: 'I', artists: [{ id: 2, name: 'A & B' }, { id: 3, name: 'C' }] });
  assert.ok(all.includes('<h1>Artists</h1><p>I</p><ul><li><a href="/artist/2">A &amp; B</a></li>'
    + '<li><a href="/artist/3">C</a></li></ul>'), all);
});

test('artist, list and home pages link their songs and pages', () => {
  const artist = h.artistBody({ id: 1, name: 'N', factsLine: 'Germany · 1 song', genres: ['punk'], bio: 'Bio.',
    notes: 'Notes.', songs: [{ id: 9, title: 'T', year: 1999 }, { id: 10, title: 'U', year: null }] });
  for (const part of ['<h1>N</h1>', '<p>Germany · 1 song</p>', '<h2>Vegan advocacy</h2>', 'Notes.', '<h2>Songs</h2>',
    '<li><a href="/song/9">T</a> (1999)</li>', '<li><a href="/song/10">U</a></li>', '<h2>About</h2>', 'Bio.']) {
    assert.ok(artist.includes(part), part);
  }
  const list = h.listBody({ heading: 'H', intro: 'I', songs: [{ id: 9, title: 'T', artists: 'A & B' }, { id: 10, title: 'U', artists: '' }] });
  assert.ok(list.includes('<h1>H</h1><p>I</p><ul><li><a href="/song/9">T</a> — A &amp; B</li><li><a href="/song/10">U</a></li></ul>'), list);
  const home = h.homeBody({ intro: 'I', genres: [{ value: 'hip-hop', label: 'hip-hop' }], subjects: [{ value: 'cows', label: 'cows' }] });
  for (const part of ['<h1>The Vegan Playlist</h1>', '<a href="/?parent_genres=hip-hop">hip-hop</a>',
    '<a href="/?targets=cows">cows</a>', 'href="/artists"', 'href="/explore"', 'href="/about"']) {
    assert.ok(home.includes(part), part);
  }
});
