import test from 'node:test';
import assert from 'node:assert/strict';
import { overTimePreview } from './previewModel.js';

// Two genres across 1985-2024, 6 songs a year each, so every decade and era clears the floor.
function songs() {
  const out = [];
  let id = 1;
  for (let y = 1985; y <= 2024; y += 1) {
    for (let k = 0; k < 6; k += 1) out.push({ id: id++, y, g: k < 4 ? 'rock' : 'folk' });
  }
  return out;
}

test('a dated catalogue gives closed filled paths', () => {
  const { layers } = overTimePreview(songs(), [1985, 2024]);
  assert.ok(layers.length >= 2);
  for (const l of layers) {
    assert.ok(l.key);
    assert.ok(l.d.startsWith('M'), l.d);
    assert.ok(l.d.endsWith('Z'), l.d);
  }
});

test('paths stay inside the box', () => {
  const { layers } = overTimePreview(songs(), [1985, 2024], { w: 320, h: 150 });
  for (const l of layers) {
    for (const n of l.d.match(/-?\d+(\.\d+)?/g).map(Number)) {
      assert.ok(n >= -0.5 && n <= 320.5, `${n} in ${l.d}`);
    }
  }
});

test('no data gives no layers and never throws', () => {
  assert.deepEqual(overTimePreview([], [null, null]), { layers: [] });
  assert.deepEqual(overTimePreview(undefined, undefined), { layers: [] });
  assert.deepEqual(overTimePreview([{ id: 1, y: null, g: 'rock' }], [null, null]), { layers: [] });
});
