import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_LENGTH, startText, counterText, canSave, tagText, allDecided } from './summariesModel.js';

const side = (o = {}) => ({ available: true, ai: 'AI text.', curator: null, decision: null, ...o });

test('MAX_LENGTH is the 300 characters the server allows', () => {
  assert.equal(MAX_LENGTH, 300);
});

test('startText seeds the editor with the curator text when edited, else the AI text, else nothing', () => {
  assert.equal(startText(side({ decision: 'edited', curator: 'Mine.' })), 'Mine.');
  assert.equal(startText(side()), 'AI text.');
  assert.equal(startText(side({ decision: 'kept' })), 'AI text.');
  assert.equal(startText(side({ ai: null })), '');
  assert.equal(startText(side({ available: false, ai: null })), '');
});

test('counterText counts the characters the server will store (whitespace collapsed, ends trimmed)', () => {
  assert.equal(counterText('abc'), '3 / 300');
  assert.equal(counterText('  a \n\n b  '), '3 / 300');
  assert.equal(counterText(''), '0 / 300');
});

test('canSave needs an available side and 1-300 characters', () => {
  assert.equal(canSave(side(), 'Something new.'), true);
  assert.equal(canSave(side(), '   '), false);
  assert.equal(canSave(side(), ''), false);
  assert.equal(canSave(side(), 'x'.repeat(300)), true);
  assert.equal(canSave(side(), 'x'.repeat(301)), false);
  assert.equal(canSave(side({ available: false, ai: null }), 'Mine.'), false);
});

test('canSave on an edited side needs a change; an undecided or kept side may save the AI text as it stands', () => {
  const edited = side({ decision: 'edited', curator: 'Mine.' });
  assert.equal(canSave(edited, 'Mine.'), false);
  assert.equal(canSave(edited, '  Mine.  '), false);
  assert.equal(canSave(edited, 'Mine, better.'), true);
  assert.equal(canSave(side(), 'AI text.'), true);
  assert.equal(canSave(side({ decision: 'kept' }), 'AI text.'), true);
});

test('tagText names the decision', () => {
  assert.equal(tagText(side({ decision: 'edited', curator: 'x' })), 'Edited');
  assert.equal(tagText(side({ decision: 'kept' })), 'AI text kept');
  assert.equal(tagText(side()), null);
});

test('allDecided is true when every available side has a decision and at least one side is available', () => {
  const done = side({ decision: 'kept' });
  assert.equal(allDecided({ lyrics: done, sound: side({ decision: 'edited', curator: 'x' }) }), true);
  assert.equal(allDecided({ lyrics: done, sound: side() }), false);
  assert.equal(allDecided({ lyrics: done, sound: side({ available: false, ai: null }) }), true, 'an unavailable side is ignored');
  assert.equal(allDecided({ lyrics: side({ available: false, ai: null }), sound: side({ available: false, ai: null }) }), false);
  assert.equal(allDecided(undefined), false);
});
