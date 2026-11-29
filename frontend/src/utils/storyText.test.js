import test from 'node:test';
import assert from 'node:assert/strict';
import { STANCE_OPTIONS, stanceLabel, storyStatus, storyPending, evidenceDomain, visibleEvidence } from './storyText.js';

test('the stance options are the six values in the curator order, each with a label', () => {
  assert.deepEqual(STANCE_OPTIONS.map((o) => o.value), ['EXPLICIT_VEGAN_BAND', 'VEGAN_MEMBERS', 'VEGETARIAN_OR_ANIMAL_RIGHTS', 'THEMATIC_OR_SINGLE_SONG', 'SEARCHED_UNVERIFIED', 'NOT_SEARCHED']);
  assert.ok(STANCE_OPTIONS.every((o) => typeof o.label === 'string' && o.label.length > 0));
});

test('stanceLabel names a value, says Not set for none, and passes an unknown value through without reading inherited names', () => {
  assert.equal(stanceLabel('VEGAN_MEMBERS'), STANCE_OPTIONS.find((o) => o.value === 'VEGAN_MEMBERS').label);
  assert.equal(stanceLabel(null), 'Not set');
  assert.equal(stanceLabel(''), 'Not set');
  assert.equal(stanceLabel(undefined), 'Not set');
  assert.equal(stanceLabel('UNVERIFIED'), 'UNVERIFIED');
  assert.equal(stanceLabel('constructor'), 'constructor');
});

const full = { bio: 'A band', vegan_advocacy_notes: 'Notes', no_advocacy_notes_needed: false, vegan_stance: 'EXPLICIT_VEGAN_BAND' };

test('storyPending counts the suggestions still waiting on a blank field (Accept all does not finish an artist while any remain)', () => {
  assert.equal(storyPending({}, { bio: 'x', advocacy_notes: 'y', stance: 'VEGAN_MEMBERS' }), 3);
  assert.equal(storyPending(full, { bio: 'x', advocacy_notes: 'y', stance: 'VEGAN_MEMBERS' }), 0);
  assert.equal(storyPending({ ...full, bio: '' }, { bio: 'x', advocacy_notes: null, stance: null }), 1);
  assert.equal(storyPending({}, undefined), 0);
  assert.equal(storyPending(undefined, null), 0);
});

test('storyStatus counts only suggestions for fields that are still blank', () => {
  assert.deepEqual(storyStatus({ ...full, bio: null }, { bio: 'x', advocacy_notes: null, stance: 'VEGAN_MEMBERS' }), { label: '1 to review', tone: 'todo' });
  assert.deepEqual(storyStatus({}, { bio: 'x', advocacy_notes: 'y', stance: 'VEGAN_MEMBERS' }), { label: '3 to review', tone: 'todo' });
});

test('storyStatus: a suggestion that differs from a field the curator already filled does not block done', () => {
  assert.deepEqual(storyStatus(full, { bio: 'x', advocacy_notes: 'y', stance: 'VEGAN_MEMBERS' }), { label: 'done', tone: 'ok' });
});

test('storyStatus: done when summary, stance and (notes or none-needed) are set; not started when nothing is; else in progress', () => {
  assert.deepEqual(storyStatus(full, undefined), { label: 'done', tone: 'ok' });
  assert.deepEqual(storyStatus(full, { bio: null, advocacy_notes: null, stance: null }), { label: 'done', tone: 'ok' });
  assert.deepEqual(storyStatus({ ...full, vegan_advocacy_notes: '  ', no_advocacy_notes_needed: true }, null), { label: 'done', tone: 'ok' });
  assert.deepEqual(storyStatus({ bio: ' ', vegan_advocacy_notes: null, vegan_stance: null }, null), { label: 'not started', tone: 'todo' });
  assert.deepEqual(storyStatus({ ...full, vegan_stance: null }, null), { label: 'in progress', tone: 'todo' });
  assert.deepEqual(storyStatus({ ...full, vegan_advocacy_notes: null }, null), { label: 'in progress', tone: 'todo' });
});

test('evidenceDomain shows the host without www and leaves unparsable text alone', () => {
  assert.equal(evidenceDomain('https://www.thegauntlet.com/artist/Sankara'), 'thegauntlet.com');
  assert.equal(evidenceDomain('https://en.wikipedia.org/wiki/X'), 'en.wikipedia.org');
  assert.equal(evidenceDomain('nonsense'), 'nonsense');
});

test('visibleEvidence shows five rows and counts the rest, or everything once expanded', () => {
  const rows = Array.from({ length: 7 }, (_, i) => ({ url: `https://a.example/${i}` }));
  const collapsed = visibleEvidence(rows, false);
  assert.equal(collapsed.shown.length, 5);
  assert.equal(collapsed.hidden, 2);
  const open = visibleEvidence(rows, true);
  assert.equal(open.shown.length, 7);
  assert.equal(open.hidden, 0);
  assert.deepEqual(visibleEvidence(rows.slice(0, 3), false), { shown: rows.slice(0, 3), hidden: 0 });
  assert.deepEqual(visibleEvidence(undefined, false), { shown: [], hidden: 0 });
});
