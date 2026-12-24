import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnimals } from './animalsModel.js';
import {
  layoutAnimals, layoutAnimalsStacked, hitTest, animalsMinWidth, ANIMALS_MIN_WIDTH, BASE_R, MIN_R, GAP_SAME, GAP_OTHER, LABEL_CHAR_PX, LABEL_H,
} from './animalsGeometry.js';

const SUBJECTS = [
  ['cow', 'Cows', 'animal', 'farmed', 120], ['pig', 'Pigs', 'animal', 'farmed', 67], ['hen', 'Chickens', 'animal', 'farmed', 40], ['sheep', 'Sheep', 'animal', 'farmed', 6],
  ['dog', 'Dogs', 'animal', 'companion', 73], ['cat', 'Cats', 'animal', 'companion', 20], ['mice', 'Mice & Rats', 'animal', 'companion', 12], ['ape', 'Primates', 'animal', 'companion', 3],
  ['fox', 'Foxes', 'animal', 'wildlife', 15], ['bird', 'Birds', 'animal', 'wildlife', 25], ['whale', 'Whales & Dolphins', 'animal', 'wildlife', 8], ['bear', 'Bears', 'animal', 'wildlife', 7], ['eleph', 'Elephants', 'animal', 'wildlife', 4],
];

function dataset(subjects = SUBJECTS) {
  let id = 1;
  const songs = [];
  const labels = { tgt: {}, genres: {}, tone: {}, amood: {}, target_groups: {}, target_group_names: { farmed: 'Farmed Animals', companion: 'Companion & Lab', wildlife: 'Wild & Marine' } };
  for (const [code, label, kind, group, n] of subjects) {
    labels.tgt[code] = label;
    labels.target_groups[code] = { kind, group };
    for (let i = 0; i < n; i += 1) {
      songs.push({ id: id, t: 'T', a: 'A', y: 2000, g: 'rock', hl: true, ha: true, tone: 'ANGRY', amood: [], tgt: i % 5 === 0 && code !== 'cow' ? [code, 'cow'] : [code] });
      id += 1;
    }
  }
  return { songs, labels };
}

const build = (over, opts = { mode: 'animals' }) => {
  const { songs, labels } = dataset(over);
  return buildAnimals(songs, labels, opts);
};

const WIDTHS = [760, 1080, 1280];

test('no two rings overlap and none leaves the canvas', () => {
  const built = build();
  for (const w of WIDTHS) {
    const L = layoutAnimals(built, w);
    for (const b of L.bubbles) {
      assert.ok(b.x - b.r >= -0.01 && b.x + b.r <= L.width + 0.01, `x in canvas at ${w}`);
      assert.ok(b.y - b.r >= -0.01 && b.y + b.r <= L.height + 0.01, `y in canvas at ${w}`);
    }
    for (let i = 0; i < L.bubbles.length; i += 1) {
      for (let j = i + 1; j < L.bubbles.length; j += 1) {
        const a = L.bubbles[i];
        const b = L.bubbles[j];
        const gap = (a.group === b.group ? GAP_SAME : GAP_OTHER) * L.scale;
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r + gap - 0.5, `${a.code}/${b.code} at ${w}`);
      }
    }
  }
});

test('deterministic', () => {
  const built = build();
  assert.deepEqual(layoutAnimals(built, 1080), layoutAnimals(built, 1080));
});

test('every dot is inside its ring and dots of a bubble never overlap', () => {
  const built = build();
  const L = layoutAnimals(built, 1080);
  for (const b of L.bubbles) {
    const mine = L.dots.filter((d) => d.laneKey === b.code);
    for (const d of mine) assert.ok(Math.hypot(d.x - b.x, d.y - b.y) + d.r <= b.r + 1e-6, `${b.code} dot inside`);
    for (let i = 0; i < mine.length; i += 1) {
      for (let j = i + 1; j < mine.length; j += 1) {
        assert.ok(Math.hypot(mine[i].x - mine[j].x, mine[i].y - mine[j].y) >= mine[i].r + mine[j].r - 1e-6, `${b.code} dots apart`);
      }
    }
  }
});

test('the first entries sit nearest the centre', () => {
  const built = build();
  const L = layoutAnimals(built, 1080);
  for (const b of L.bubbles) {
    const mine = L.dots.filter((d) => d.laneKey === b.code).map((d) => Math.hypot(d.x - b.x, d.y - b.y));
    for (let i = 1; i < mine.length; i += 1) assert.ok(mine[i] >= mine[i - 1] - 1e-9);
  }
});

test('dot count and keys match the model', () => {
  const built = build();
  const L = layoutAnimals(built, 1080);
  assert.equal(L.dots.length, built.dotsTotal);
  assert.deepEqual(L.dots.map((d) => d.key).sort(), built.bubbles.flatMap((b) => b.entries.map((e) => e.key)).sort());
  assert.equal(new Set(L.dots.map((d) => d.key)).size, L.dots.length);
});

test('highlighted songs get the inner dots', () => {
  const { songs, labels } = dataset();
  const built = buildAnimals(songs, labels, { mode: 'animals', highlight: 'none' });
  const withHl = buildAnimals(songs, { ...labels }, { mode: 'animals', highlight: 'g:rock' });
  assert.equal(withHl.highlight, 'g:rock');
  const L = layoutAnimals(withHl, 1080);
  assert.ok(L.dots.every((d) => d.highlighted));
  assert.equal(built.dotsTotal, withHl.dotsTotal);
});

test('labels do not overlap rings, each other or the edge', () => {
  const built = build();
  for (const w of WIDTHS) {
    const L = layoutAnimals(built, w);
    const placed = L.labels.filter((l) => l.placed);
    assert.ok(placed.length > 0);
    for (const l of placed) {
      assert.ok(l.box.x >= 0 && l.box.x + l.box.w <= L.width, `${l.code} inside x at ${w}`);
      assert.ok(l.box.y >= 0 && l.box.y + l.box.h <= L.height, `${l.code} inside y at ${w}`);
      for (const b of L.bubbles) {
        const nx = Math.min(Math.max(b.x, l.box.x), l.box.x + l.box.w);
        const ny = Math.min(Math.max(b.y, l.box.y), l.box.y + l.box.h);
        assert.ok(Math.hypot(b.x - nx, b.y - ny) >= b.r, `${l.code} label clear of ring ${b.code} at ${w}`);
      }
    }
    for (let i = 0; i < placed.length; i += 1) {
      for (let j = i + 1; j < placed.length; j += 1) {
        const a = placed[i].box;
        const b = placed[j].box;
        const apart = a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h;
        assert.ok(apart, `${placed[i].code} / ${placed[j].code} at ${w}`);
      }
    }
  }
});

test('a label has a leader only when it is not beside its ring, and the leader joins them', () => {
  const L = layoutAnimals(build(), 1080);
  for (const l of L.labels.filter((x) => x.placed)) {
    const b = L.bubbles.find((x) => x.code === l.code);
    if (!l.leader) continue;
    assert.ok(Math.abs(Math.hypot(l.leader.x1 - b.x, l.leader.y1 - b.y) - b.r) < 1e-6);
    assert.ok(Math.hypot(l.leader.x2 - b.x, l.leader.y2 - b.y) > b.r);
  }
});

test('crowded and very long labels are placed clear or left unplaced, never overlapping', () => {
  const crowded = [
    ['a', 'A Very Long Subject Name That Does Not Fit Anywhere At All Really', 'animal', 'farmed', 90],
    ['b', 'Another Quite Long Subject Name Here', 'animal', 'farmed', 80],
    ['c', 'Cc', 'animal', 'farmed', 5],
    ['d', 'Dd', 'animal', 'companion', 70], ['e', 'Ee', 'animal', 'wildlife', 60],
  ];
  const L = layoutAnimals(build(crowded), 760);
  const placed = L.labels.filter((l) => l.placed);
  for (const l of L.labels) assert.equal(l.placed, l.box !== null);
  for (let i = 0; i < placed.length; i += 1) {
    for (let j = i + 1; j < placed.length; j += 1) {
      const a = placed[i].box;
      const b = placed[j].box;
      assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h);
    }
  }
  for (const l of placed) assert.equal(l.box.w, l.text.length * LABEL_CHAR_PX);
  assert.equal(LABEL_H, 14);
});

test('radius rule', () => {
  const L = layoutAnimals(build(), 1080);
  const biggest = L.bubbles.reduce((m, b) => (b.n > m.n ? b : m));
  assert.ok(Math.abs(biggest.r - BASE_R * L.scale) < 1e-9);
  const small = L.bubbles.find((b) => b.n === 3);
  assert.ok(small.r >= MIN_R * L.scale - 1e-9);
  const narrow = layoutAnimals(build(), 760);
  assert.ok(Math.abs(narrow.scale - 760 / 1080) < 1e-9);
});

test('hitTest finds a dot, then a ring, else nothing', () => {
  const L = layoutAnimals(build(), 1080);
  const dot = L.dots[0];
  const hit = hitTest(L, dot.x, dot.y);
  assert.equal(hit.kind, 'dot');
  const b = L.bubbles[0];
  const empty = hitTest(L, b.x + b.r - 0.2, b.y);
  assert.ok(empty === null || empty.kind === 'bubble' || empty.kind === 'dot');
  assert.equal(hitTest(L, 1, 1), null);
  assert.equal(hitTest({ dots: [], bubbles: [] }, 5, 5), null);
  assert.equal(hitTest(null, 5, 5), null);
});

test('a ring interior with no dot returns the bubble, the smaller of two overlapping', () => {
  const layout = {
    dots: [],
    bubbles: [{ code: 'big', x: 100, y: 100, r: 80 }, { code: 'small', x: 110, y: 100, r: 20 }],
  };
  assert.equal(hitTest(layout, 112, 100).bubble.code, 'small');
  assert.equal(hitTest(layout, 40, 100).bubble.code, 'big');
});

test('empty built gives empty arrays and a 360 high canvas', () => {
  const empty = buildAnimals([], { target_groups: {} }, {});
  const L = layoutAnimals(empty, 900);
  assert.deepEqual([L.bubbles, L.dots, L.labels, L.groups], [[], [], [], []]);
  assert.equal(L.height, 360);
  assert.equal(layoutAnimals(null, 900).height, 360);
});

test('an unmeasured width lays out at the design width', () => {
  const L = layoutAnimals(build(), 0);
  assert.equal(L.width, 1080);
  assert.equal(L.scale, 1);
});

test('groups carry a heading anchored over their bubbles', () => {
  const L = layoutAnimals(build(), 1080);
  assert.deepEqual(L.groups.map((g) => g.id), ['farmed', 'companion', 'wildlife']);
  assert.ok(L.groups[0].x < L.groups[1].x && L.groups[1].x < L.groups[2].x);
});

test('min width', () => {
  assert.equal(animalsMinWidth(), ANIMALS_MIN_WIDTH);
  assert.equal(ANIMALS_MIN_WIDTH, 760);
});

// A fixture shaped like the live catalogue: 8 + 6 + 11 subjects, from 120 songs down to 3.
const DENSE = [
  ...[['c1', 120], ['c2', 67], ['c3', 40], ['c4', 25], ['c5', 12], ['c6', 8], ['c7', 5], ['c8', 3]].map(([c, n]) => [c, c.toUpperCase() + ' Farm', 'animal', 'farmed', n]),
  ...[['d1', 73], ['d2', 20], ['d3', 12], ['d4', 9], ['d5', 6], ['d6', 3]].map(([c, n]) => [c, c.toUpperCase() + ' Pets', 'animal', 'companion', n]),
  ...[['w1', 25], ['w2', 15], ['w3', 12], ['w4', 9], ['w5', 8], ['w6', 7], ['w7', 6], ['w8', 5], ['w9', 4], ['w10', 3], ['w11', 3]].map(([c, n]) => [c, c.toUpperCase() + ' Wild', 'animal', 'wildlife', n]),
];

function segmentTouchesCircle(l, c, pad) {
  const dx = l.x2 - l.x1;
  const dy = l.y2 - l.y1;
  const t = Math.max(0, Math.min(1, ((c.x - l.x1) * dx + (c.y - l.y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(l.x1 + t * dx - c.x, l.y1 + t * dy - c.y) < c.r + pad;
}
function segmentTouchesBox(l, b) {
  for (let t = 0; t <= 1; t += 0.01) {
    const x = l.x1 + t * (l.x2 - l.x1);
    const y = l.y1 + t * (l.y2 - l.y1);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return true;
  }
  return false;
}
function segmentsCross(a, b) {
  const d = (a.x2 - a.x1) * (b.y2 - b.y1) - (a.y2 - a.y1) * (b.x2 - b.x1);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((b.x1 - a.x1) * (b.y2 - b.y1) - (b.y1 - a.y1) * (b.x2 - b.x1)) / d;
  const u = ((b.x1 - a.x1) * (a.y2 - a.y1) - (b.y1 - a.y1) * (a.x2 - a.x1)) / d;
  return t > 0 && t < 1 && u > 0 && u < 1;
}

test('a leader line never crosses another ring, another label or another leader', () => {
  const built = build(DENSE);
  for (const w of [760, 1024, 1080, 1280]) {
    const L = layoutAnimals(built, w);
    const placed = L.labels.filter((l) => l.placed);
    const leaders = placed.filter((l) => l.leader);
    assert.ok(leaders.length > 0, `some leaders at ${w}`);
    for (const l of leaders) {
      for (const b of L.bubbles) {
        if (b.code === l.code) continue;
        assert.ok(!segmentTouchesCircle(l.leader, b, 0), `${l.code} leader crosses ring ${b.code} at ${w}`);
      }
      for (const o of placed) {
        if (o.code === l.code) continue;
        assert.ok(!segmentTouchesBox(l.leader, o.box), `${l.code} leader crosses label ${o.code} at ${w}`);
        if (o.leader) assert.ok(!segmentsCross(l.leader, o.leader), `${l.code} leader crosses leader ${o.code} at ${w}`);
      }
    }
  }
});

test('a label box never sits on another label\'s leader line', () => {
  const L = layoutAnimals(build(DENSE), 760);
  const placed = L.labels.filter((l) => l.placed);
  for (const l of placed) {
    for (const o of placed) {
      if (o.code !== l.code && o.leader) assert.ok(!segmentTouchesBox(o.leader, l.box), `${l.code} label on ${o.code} leader`);
    }
  }
});

test('a label is part of its bubble: hovering or clicking its text hits that bubble', () => {
  const L = layoutAnimals(build(), 1080);
  const placed = L.labels.filter((l) => l.placed);
  assert.ok(placed.length > 0);
  for (const l of placed) {
    const hit = hitTest(L, l.box.x + l.box.w / 2, l.box.y + l.box.h / 2);
    assert.equal(hit.kind, 'bubble', l.code);
    assert.equal(hit.bubble.code, l.code);
  }
  const l = placed[0];
  assert.equal(hitTest({ ...L, labels: [] }, l.box.x + l.box.w / 2, l.box.y + l.box.h / 2), null);
});

const PHONE = [256, 326, 600];

test('stacked: groups run down the screen in order, three bubbles across, with no overlap and nothing off canvas', () => {
  const built = build();
  for (const w of PHONE) {
    const L = layoutAnimalsStacked(built, w);
    assert.deepEqual(L.groups.map(g => g.id), built.groups.map(g => g.id));
    for (let i = 1; i < L.groups.length; i += 1) assert.ok(L.groups[i].y > L.groups[i - 1].y);
    assert.equal(L.bubbles.length, built.bubbles.length);
    for (const b of L.bubbles) {
      assert.ok(b.x - b.r >= 0 && b.x + b.r <= w && b.y + b.r <= L.height, `${b.code} off canvas at ${w}`);
      assert.ok(b.r >= 12, 'big enough to tap');
    }
    for (let i = 0; i < L.bubbles.length; i += 1) {
      for (let j = i + 1; j < L.bubbles.length; j += 1) {
        const a = L.bubbles[i];
        const c = L.bubbles[j];
        assert.ok(Math.hypot(a.x - c.x, a.y - c.y) >= a.r + c.r, `${a.code} overlaps ${c.code} at ${w}`);
      }
    }
    const perRow = new Map();
    for (const b of L.bubbles) perRow.set(Math.round(b.y), (perRow.get(Math.round(b.y)) || 0) + 1);
    assert.ok([...perRow.values()].every(n => n <= 3));
  }
});

test('stacked: one dot per song entry, inside its ring, and every bubble is named with its count below it', () => {
  const built = build();
  const L = layoutAnimalsStacked(built, 326);
  assert.equal(L.dots.length, built.bubbles.reduce((s, b) => s + b.entries.length, 0));
  const ring = new Map(L.bubbles.map(b => [b.code, b]));
  for (const d of L.dots) {
    const b = ring.get(d.laneKey);
    assert.ok(Math.hypot(d.x - b.x, d.y - b.y) + d.r <= b.r + 1e-6);
  }
  assert.equal(L.labels.length, built.bubbles.length);
  for (const l of L.labels) {
    const b = ring.get(l.code);
    assert.ok(l.placed && l.lines.length >= 1 && l.lines.length <= 2);
    assert.equal(l.count, b.n);
    assert.ok(l.y > b.y + b.r, 'label under its ring');
    assert.deepEqual(hitTest(L, l.x, l.y - 4), { kind: 'bubble', bubble: b });
  }
});

test('stacked: an empty model is empty', () => {
  const L = layoutAnimalsStacked({ bubbles: [], groups: [], mode: 'animals' }, 326);
  assert.deepEqual(L.bubbles, []);
  assert.deepEqual(L.dots, []);
});
