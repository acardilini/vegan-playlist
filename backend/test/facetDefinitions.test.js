const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');
const pool = require('../database/db');
const analysis = require('../services/analysis');
const audio = require('../services/audioAnalysis');
const codebook = require('../services/metadataCodebook');
const acoustic = require('../services/acousticCodebook');
const spotifyRouter = require('../routes/spotify');

// Read-only: no fixtures, so no sentinel. Every facet option the sidebar shows carries the codebook's
// own definition, which the sidebar shows on hover.

let server, base;
before(async () => {
  const app = express();
  app.use('/api/spotify', spotifyRouter);
  await new Promise((r) => { server = app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}/api/spotify`;
});
after(async () => { await new Promise((r) => server.close(r)); await pool.end(); });

test('scalar options carry the codebook definition', async () => {
  const f = await analysis.scalarFacets(pool);
  for (const [key, group] of Object.entries(f)) {
    for (const o of group.options) {
      assert.equal(o.definition, codebook.codeDefinition(key, o.code), `${key}/${o.code}`);
    }
  }
  const tone = f.lyrical_tone.options.find((o) => o.code === 'INDICTMENT');
  assert.equal(tone.definition, 'Accusatory, righteous posture framing actions as severe moral crimes.');
});

test('no scalar or audio option is a suppressed or invented code', async () => {
  const f = await analysis.scalarFacets(pool);
  for (const [key, group] of Object.entries(f)) {
    for (const o of group.options) assert.equal(codebook.cleanSelection(key, [o.code]).length, 1, `${key}/${o.code}`);
  }
  const a = await audio.audioFacets(pool, {});
  for (const [key, group] of Object.entries(a)) {
    for (const o of group.options) assert.equal(acoustic.cleanSelection(key, [o.code]).length, 1, `${key}/${o.code}`);
  }
});

test('audio options carry the listener description', async () => {
  const a = await audio.audioFacets(pool, {});
  let nonEmpty = 0;
  for (const [key, group] of Object.entries(a)) {
    for (const o of group.options) {
      assert.equal(o.definition, acoustic.codeDefinition(key, o.code), `${key}/${o.code}`);
      if (o.definition) nonEmpty++;
    }
  }
  assert.ok(nonEmpty > 0, 'at least some audio codes have a listener description');
});

test('theme codes carry a definition string', async () => {
  const tree = await analysis.facetTree(pool);
  let total = 0, nonEmpty = 0;
  for (const dim of Object.values(tree)) {
    for (const sub of dim.sub_dimensions) for (const g of sub.groups) for (const c of g.codes) {
      total++;
      assert.equal(typeof c.definition, 'string', c.code);
      if (c.definition) nonEmpty++;
    }
  }
  assert.ok(total > 0 && nonEmpty > 0);
});

test('browse-facets serves the definitions', async () => {
  const res = await fetch(`${base}/browse-facets`);
  assert.equal(res.status, 200);
  const body = await res.json();
  for (const o of body.scalar_facets.lyrical_tone.options) assert.equal(typeof o.definition, 'string');
  for (const o of body.audio_facets.musical_mood.options) assert.equal(typeof o.definition, 'string');
  const anyTheme = Object.values(body.facets)[0].sub_dimensions[0].groups[0].codes[0];
  assert.equal(typeof anyTheme.definition, 'string');
});
