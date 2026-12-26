import test from 'node:test';
import assert from 'node:assert/strict';
import { problemLabel, rowProblemText, checkSummary } from './videoProblem.js';

test('each reason a video cannot be watched has plain words; anything else has none', () => {
  assert.equal(problemLabel('age_restricted'), 'Age restricted');
  assert.equal(problemLabel('no_embed'), 'Embedding off');
  assert.equal(problemLabel('gone'), 'Removed or private');
  for (const other of [null, undefined, '', 'constructor']) assert.equal(problemLabel(other), '');
});

test('a row says why, and whether another of the song\'s videos works', () => {
  assert.equal(rowProblemText({ video_problem: 'age_restricted', video_works: false }), 'Age restricted');
  assert.equal(rowProblemText({ video_problem: 'gone', video_works: true }), 'Removed or private · another video works');
  assert.equal(rowProblemText({}), '');
});

test('the check says how many videos it asked about and how many cannot be watched', () => {
  assert.equal(checkSummary({ checked: 1415, blocked: 18 }), 'Checked 1415 videos. 18 cannot be watched.');
  assert.equal(checkSummary({ checked: 1, blocked: 1 }), 'Checked 1 video. 1 cannot be watched.');
  assert.equal(checkSummary({ checked: 3, blocked: 0 }), 'Checked 3 videos. All can be watched.');
});
