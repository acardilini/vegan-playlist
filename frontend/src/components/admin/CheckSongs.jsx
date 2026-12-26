import { checkSummary } from '../../utils/songCheck';

// "Check songs" for one Bandcamp page, and its answer. `songChecks` is the page's useSongChecks.
function CheckSongs({ url, artist, songChecks }) {
  const check = songChecks.checks.get(url);
  const busy = !!(check && check.busy);
  const summary = !busy && check && check.result ? checkSummary(check.result, artist.playlist_songs, artist.name) : null;
  const failed = !busy && !!(check && check.error);
  return (
    <div className="aw-check">
      <button type="button" className="aw-checkbtn" disabled={busy} onClick={() => songChecks.run(url)}>
        {busy ? 'Checking…' : summary ? 'Check again' : 'Check songs'}
      </button>
      <span role="status" className={`aw-check-answer${failed || summary?.tone === 'warn' ? ' is-warn' : ''}`}>
        {failed ? "Couldn't read this page. Try again." : summary ? summary.text : ''}
      </span>
    </div>
  );
}

export default CheckSongs;
