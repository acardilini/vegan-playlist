// The sentence the Dashboard's Platform links card shows about a run. The starting state the card makes up before the
// server answers has no YouTube counts, so they count as nought.
const YOUTUBE_NOTES = new Map([
  ['quota', " YouTube's allowance for today is used up: press Find links again tomorrow."],
  ['not_set', ' YouTube was skipped: no API key is set.'],
  ['error', ' YouTube could not be searched this time.'],
]);

export function runLine(run) {
  if (!run) return '';
  if (run.state !== 'running' && run.state !== 'done') return 'The run failed. Try again.';
  const found = run.found || {};
  const [deezer, apple, tube, tubeToCheck] = ['deezer', 'apple_proposed', 'youtube_confirmed', 'youtube_proposed'].map((k) => found[k] || 0);
  const note = YOUTUBE_NOTES.get(run.youtube) || '';
  if (run.state === 'running' && run.phase === 'youtube') {
    return `Checking YouTube first. Found ${tube} on YouTube Music and ${tubeToCheck} to check so far.`;
  }
  if (run.state === 'running') {
    return `Looked at ${run.done} of ${run.total || '…'} songs. Found ${deezer} on Deezer, ${apple} on Apple Music to check, ${tube} on YouTube Music and ${tubeToCheck} to check.${note}`;
  }
  const skipped = run.skipped ? `, ${run.skipped} songs skipped` : '';
  return `Done. ${deezer} new on Deezer, ${apple} on Apple Music to check, ${tube} new on YouTube Music and ${tubeToCheck} to check${skipped}.${note}`;
}
