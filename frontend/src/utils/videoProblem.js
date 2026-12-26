// Why visitors cannot watch a video (youtube_videos.watch_problem), in words.
const LABELS = new Map([['age_restricted', 'Age restricted'], ['no_embed', 'Embedding off'], ['gone', 'Removed or private']]);

export const problemLabel = (code) => LABELS.get(code) || '';

// The flag on a Broken video row.
export function rowProblemText(row) {
  const label = problemLabel(row.video_problem);
  if (!label) return '';
  return row.video_works ? `${label} · another video works` : label;
}

export function checkSummary({ checked, blocked }) {
  const asked = `Checked ${checked} ${checked === 1 ? 'video' : 'videos'}.`;
  return blocked ? `${asked} ${blocked} cannot be watched.` : `${asked} All can be watched.`;
}
