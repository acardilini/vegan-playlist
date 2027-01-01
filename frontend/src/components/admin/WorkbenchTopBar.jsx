import { useState } from 'react';
import { SaveTag } from './SavedField';
import { listenUrl } from '../../utils/videoSource';

const PARK_REASONS = [
  ['awaiting_community', 'Awaiting community'],
  ['needs_transcription', 'Needs transcription'],
  ['listened_unclear', 'Listened — unclear'],
];
const COMPLETE_ITEMS = [
  ['lyrics', 'Lyrics'], ['cover', 'Cover'], ['video', 'Video'],
  ['play_link', 'Play link'], ['analysis', 'Analysis'],
];

function StatusBadges({ wb }) {
  const live = wb.status === 'included' && wb.published;
  return (
    <span className="wb-badges">
      <span className={`queue-status ${live ? 'live' : wb.status}`}>{live ? 'live' : wb.status}</span>
      {wb.status === 'included' && !wb.published && <span className="wb-badge-muted">unpublished</span>}
    </span>
  );
}

function PublicLinks({ wb }) {
  const live = wb.status === 'included' && wb.published;
  const cls = `wb-public-link${live ? '' : ' not-live'}`;
  const title = live ? undefined : "Not live yet — the public page won't show it until it's included and published";
  const artists = wb.artists || [];
  const listen = listenUrl(wb.videos);
  return (
    <span className="wb-public-links">
      {listen && (
        <a className="wb-public-link" href={listen} target="_blank" rel="noopener noreferrer"
          title="Play the video the audio analysis uses">&#9654; Listen &#8599;</a>
      )}
      <a className={cls} href={`/song/${wb.id}`} target="_blank" rel="noreferrer" title={title}>See song page &#8599;</a>
      {artists.map((a) => (
        <a key={a.id} className={cls} href={`/artist/${a.id}`} target="_blank" rel="noreferrer" title={title}>
          See {artists.length > 1 ? a.name : 'artist'} page &#8599;
        </a>
      ))}
    </span>
  );
}

function Completeness({ c }) {
  return (
    <span className="wb-complete">
      {COMPLETE_ITEMS.map(([k, label]) => {
        const done = !!(c && c[k]);
        const analysisPending = k === 'analysis' && !done;
        return (
          <span key={k} className={`wb-complete-item ${done ? 'done' : 'todo'}`}>
            {label}{analysisPending ? ' pending' : ''}
          </span>
        );
      })}
    </span>
  );
}

function WorkbenchTopBar({ wb, onAction, onPark, nav }) {
  const isPending = wb.status === 'pending';
  const isIncluded = wb.status === 'included';
  const [parkSave, setParkSave] = useState('idle');

  const park = async (body) => {
    setParkSave('saving');
    const res = await onPark(body);
    setParkSave(res && res.ok ? 'saved' : 'error');
  };

  return (
    <div className="wb-decisions">
      <div className="wb-decisions-row">
        <PublicLinks wb={wb} />
      </div>
      <div className="wb-decisions-row">
        <StatusBadges wb={wb} />
        <Completeness c={wb.completeness} />
        {nav && (
          <span className="wb-nav">
            <button className="btn btn-secondary btn-sm" disabled={!nav.hasPrev} onClick={nav.onPrev}>&lsaquo; Prev</button>
            <button className="btn btn-secondary btn-sm" disabled={!nav.hasNext} onClick={nav.onNext}>Next &rsaquo;</button>
          </span>
        )}
      </div>
      <div className="wb-decisions-row">
        {isPending && <>
          <button className="btn btn-primary btn-sm" onClick={() => onAction('include')}>Include</button>
          <button className="btn btn-primary btn-sm" onClick={() => onAction('include-publish')}>Include &amp; publish</button>
          <button className="btn btn-secondary btn-sm" onClick={() => onAction('reject')}>Reject</button>
          <select className="select" value={wb.processing?.park_reason || ''}
            onChange={(e) => park({ park_reason: e.target.value })}>
            <option value="">Not parked</option>
            {PARK_REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <input className="input" type="date" title="Remind me later"
            value={wb.processing?.snooze_until ? String(wb.processing.snooze_until).slice(0, 10) : ''}
            onChange={(e) => park({ snooze_until: e.target.value })} style={{ width: 175 }} />
          <SaveTag status={parkSave} />
        </>}
        {isIncluded && !wb.published && <button className="btn btn-primary btn-sm" onClick={() => onAction('publish')}>Publish</button>}
        {isIncluded && wb.published && <button className="btn btn-secondary btn-sm" onClick={() => onAction('unpublish')}>Unpublish</button>}
        {isIncluded && (
          <button
            className={`btn btn-sm ${wb.featured ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => onAction(wb.featured ? 'unfeature' : 'feature')}
            title={wb.published ? 'Feature on the homepage' : 'Featured only appears once the song is published'}
          >
            {wb.featured ? 'Featured' : 'Feature'}
          </button>
        )}
        {isIncluded && <button className="btn btn-secondary btn-sm" onClick={() => onAction('reject')}>Reject</button>}
        {wb.status === 'rejected' && <button className="btn btn-primary btn-sm" onClick={() => onAction('include')}>Re-include</button>}
      </div>
    </div>
  );
}
export default WorkbenchTopBar;
