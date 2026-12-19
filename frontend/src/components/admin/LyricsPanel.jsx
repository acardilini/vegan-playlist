import { useEffect, useRef, useState } from 'react';
import { adminFetch } from '../../api/adminApi';
import { CLEAR_LYRICS_BODY } from './junkLyricsActions';
import { AutoText, SaveTag } from './SavedField';
import DraftTranscript from './DraftTranscript';
import SummaryEditor from './SummaryEditor';
import { useBandcampLyricsRun } from './useBandcampLyricsRun';
import { FetchedLyricsList, RunProgress } from './BandcampLyricsResults';
import { LYRIC_SITES, anywhereUrl, allSitesUrl, siteUrl, youtubeSearchUrl, sourceNameFromUrl } from '../../utils/lyricsSearchUrls';

// songs.lyrics_source defaults to 'other' in the DB, so that counts as unset.
const sourceIsUnset = (s) => !s || String(s).trim().toLowerCase() === 'other';
const LYRIC_PARKS = ['needs_transcription', 'awaiting_community', 'listened_unclear'];

const LYRICS_STATUSES = ['found', 'not_found', 'not_searched'];
const AVENUES = [['google', 'Google'], ['genius', 'Genius'], ['bandcamp', 'Bandcamp'], ['youtube', 'YouTube'], ['genre_site', 'Genre sites']];

function LyricsPanel({ wb, savePanel, saveProcessing, reload }) {
  const [statusSave, setStatusSave] = useState('idle');
  const [avenuesSave, setAvenuesSave] = useState('idle');
  const [highlightsSave, setHighlightsSave] = useState('idle');
  const [holdSave, setHoldSave] = useState('idle');
  const [junkBusy, setJunkBusy] = useState(false);
  const [junkMsg, setJunkMsg] = useState('');
  const [moreSites, setMoreSites] = useState(false);
  const bc = useBandcampLyricsRun();
  const tried = Array.isArray(wb.processing?.lyrics_tried) ? wb.processing.lyrics_tried : [];
  // Synchronous mirror of the tried list so quick successive clicks never save from a stale array.
  const triedRef = useRef(tried);
  const triedKey = tried.join(',');
  useEffect(() => { triedRef.current = tried; }, [triedKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const park = wb.processing?.park_reason || null;
  const song = { title: wb.title, artist: (wb.artists || [])[0]?.name || '' };
  // Opening a site marks its avenue tried. Add-only: unticking stays with the Avenues checkboxes.
  const markTried = (avenue) => {
    if (triedRef.current.includes(avenue)) return;
    triedRef.current = [...triedRef.current, avenue];
    saveProcessing({ lyrics_tried: triedRef.current });
  };
  // Backend no-ops translation/source_url updates until a song_lyrics row exists
  // (created only when full lyrics are first saved). Gate the UI so that trap
  // is unreachable: no false "Saved" on a value that was silently dropped.
  const hasLyrics = !!(wb.lyrics && wb.lyrics.trim());
  const hasTranslation = !!(wb.translation && wb.translation.trim());
  const lyricsRef = useRef(null);
  const translationRef = useRef(null);
  // Highlights are separated in storage by a blank line; a single newline is a
  // meaningful line break within one passage (kept). Trim each passage's outer
  // whitespace only.
  const highlights = (wb.lyrics_highlights || '').split(/\n{2,}/).map((h) => h.trim()).filter(Boolean);

  const canShelve = (wb.status === 'pending' || wb.status === 'included') && !hasLyrics;
  const setHold = async (reason) => {
    if (reason && hasLyrics) return; // never mark not_found on a song that has lyrics
    setHoldSave('saving');
    // "not found" is implied by every shelving action; Clear leaves the status alone.
    // Serialised: savePanel replaces the whole workbench, so overlapping calls could clobber each other.
    if (reason) {
      const first = await savePanel('lyrics', { lyrics_status: 'not_found' });
      if (!first.ok) { setHoldSave('error'); return; }
    }
    const res = await saveProcessing({ park_reason: reason || '' });
    setHoldSave(res.ok ? 'saved' : 'error');
  };

  const onStatus = async (e) => {
    setStatusSave('saving');
    const res = await savePanel('lyrics', { lyrics_status: e.target.value });
    setStatusSave(res.ok ? 'saved' : 'error');
  };
  const toggleAvenue = async (key) => {
    const cur = triedRef.current;
    const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key];
    triedRef.current = next;
    setAvenuesSave('saving');
    const res = await saveProcessing({ lyrics_tried: next });
    setAvenuesSave(res.ok ? 'saved' : 'error');
  };
  const addHighlightFrom = async (ref, sourceLabel) => {
    const el = ref.current;
    if (!el) return;
    const raw = el.value.substring(el.selectionStart, el.selectionEnd);
    // Keep the passage's own line breaks (meaningful in lyrics). Normalise CRLF,
    // strip trailing spaces, and collapse any blank line WITHIN the selection to a
    // single break — passages are separated in storage by a blank line, so an
    // internal blank line would otherwise split one passage into two.
    const sel = raw.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n').trim();
    if (!sel) { window.alert(`Select a passage in the ${sourceLabel} box first.`); return; }
    setHighlightsSave('saving');
    const res = await savePanel('highlights', { lyrics_highlights: [...highlights, sel].join('\n\n') });
    setHighlightsSave(res.ok ? 'saved' : 'error');
  };
  const removeHighlight = async (idx) => {
    setHighlightsSave('saving');
    const res = await savePanel('highlights', { lyrics_highlights: highlights.filter((_, i) => i !== idx).join('\n\n') });
    setHighlightsSave(res.ok ? 'saved' : 'error');
  };

  return (
    <section className="wb-panel">
      <h2>Lyrics</h2>

      {wb.junk_kind && wb.lyrics && (
        <div className="wb-junk">
          <span className="miss-chip warn">
            These lyrics look like {wb.junk_kind === 'error' ? 'a scraper error message' : wb.junk_kind === 'placeholder' ? 'placeholder text, not lyrics' : 'a YouTube description'}
            {wb.analysed ? ' — the analysis is hidden on the public site' : ''}.
          </span>
          <button type="button" className="btn btn-secondary btn-sm" disabled={junkBusy} onClick={async () => {
            setJunkBusy(true); setJunkMsg('');
            try {
              const r = await adminFetch(`/api/admin/workbench/${wb.id}/junk-dismiss`, { method: 'POST', body: {} });
              if (r.ok) reload(); else setJunkMsg('Could not mark as not junk.');
            } catch { setJunkMsg('Request failed.'); } finally { setJunkBusy(false); }
          }}>Not junk</button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={junkBusy} onClick={async () => {
            if (!window.confirm('Clear the stored lyrics for this song?')) return;
            setJunkBusy(true); setJunkMsg('');
            const res = await savePanel('lyrics', CLEAR_LYRICS_BODY);
            if (!res.ok) setJunkMsg(res.error || 'Could not clear the lyrics.');
            setJunkBusy(false);
          }}>Clear lyrics</button>
          {junkMsg && <span className="modal-result">{junkMsg}</span>}
        </div>
      )}
      {wb.junk_kind && !wb.lyrics && wb.analysed && (
        <div className="wb-junk"><span className="miss-chip warn">The junk lyrics were cleared. The old analysis stays hidden until real lyrics are added and the song is re-analysed.</span></div>
      )}

      {(!hasLyrics || wb.junk_kind) && ( // a junk-flagged song counts as having no lyrics, so it can be fetched too
        <div className="bcl-song">
          <div className="bcl-actions">
            <button type="button" className="btn btn-primary btn-sm" disabled={bc.state.phase === 'running'}
              onClick={() => bc.start('song', wb.id)}>Fetch from Bandcamp</button>
            <span className="section-note">If Bandcamp has nothing, use the search below.</span>
          </div>
          <RunProgress state={bc.state} />
          {bc.state.phase === 'error' && <div className="admin-message error">{bc.state.message}</div>}
          {bc.state.phase === 'done' && (
            <FetchedLyricsList results={bc.state.results} truncated={bc.state.truncated}
              onSave={async (songId) => { const r = await bc.save(songId); if (r.ok) reload(); return r; }} />
          )}
        </div>
      )}

      <div className="wb-lyric-search">
        <a className={`btn btn-sm ${hasLyrics ? 'btn-primary' : 'btn-secondary'}`} href={anywhereUrl(song)} target="_blank" rel="noreferrer"
          onClick={() => markTried('google')}>Search the web for lyrics <span aria-hidden="true">&#8599;</span></a>
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={moreSites}
          onClick={() => setMoreSites((v) => !v)}>{moreSites ? 'Fewer sites' : 'More sites'}</button>
      </div>
      {moreSites && (
        <div className="wb-lyric-search">
          <a className="btn btn-secondary btn-sm" href={allSitesUrl(song)} target="_blank" rel="noreferrer"
            title="Only the sites named on this row; may find nothing for an obscure song"
            onClick={() => markTried('google')}>Listed lyric sites only</a>
          <span className="wb-field-label">or one site:</span>
          {LYRIC_SITES.map((s) => (
            <a key={s.key} className="btn btn-ghost btn-sm" href={siteUrl(s, song)} target="_blank" rel="noreferrer"
              onClick={() => markTried(s.avenue)}>{s.name}</a>
          ))}
          <a className="btn btn-ghost btn-sm" href={youtubeSearchUrl(song)} target="_blank" rel="noreferrer"
            onClick={() => markTried('youtube')}>YouTube</a>
        </div>
      )}

      {wb.draft_transcript && <DraftTranscript draft={wb.draft_transcript} savePanel={savePanel} />}

      <AutoText label="Full lyrics (local-only)" initial={wb.lyrics} multiline rows={12} monospace
        inputRef={lyricsRef} onSave={(v) => savePanel('lyrics', { lyrics: v })} />
      <AutoText label="Lyrics source URL" initial={wb.lyrics_source_url} placeholder="https://…"
        disabled={!hasLyrics}
        onSave={(v) => {
          const body = { source_url: v };
          const name = sourceNameFromUrl(v);
          if (name && sourceIsUnset(wb.lyrics_source)) body.lyrics_source = name.slice(0, 50); // VARCHAR(50)
          return savePanel('lyrics', body);
        }} />
      {!hasLyrics && <p className="admin-stub">Add full lyrics first</p>}

      <label className="wb-field">
        <span className="wb-field-label">Lyrics status <SaveTag status={statusSave} /></span>
        <select className="select" value={wb.lyrics_status || 'not_searched'} onChange={onStatus}>
          {LYRICS_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
      </label>

      <div className="wb-field">
        <span className="wb-field-label">Avenues tried <SaveTag status={avenuesSave} /></span>
        <div className="wb-avenues">
          {AVENUES.map(([key, label]) => (
            <label key={key} className="wb-check">
              <input type="checkbox" checked={tried.includes(key)} onChange={() => toggleAvenue(key)} /> {label}
            </label>
          ))}
        </div>
      </div>

      {(canShelve || LYRIC_PARKS.includes(park)) && (
        <div className="wb-field">
          <span className="wb-field-label">Can&rsquo;t find them? <SaveTag status={holdSave} /></span>
          <div className="wb-hold-actions">
            {canShelve && (<>
            <button type="button" className={`btn btn-sm ${park === 'needs_transcription' ? 'btn-primary' : 'btn-secondary'}`}
              aria-pressed={park === 'needs_transcription'} onClick={() => setHold('needs_transcription')}>Could transcribe by ear</button>
            <button type="button" className={`btn btn-sm ${park === 'awaiting_community' ? 'btn-primary' : 'btn-secondary'}`}
              aria-pressed={park === 'awaiting_community'} onClick={() => setHold('awaiting_community')}>Put on hold &mdash; crowd-source</button>
            <button type="button" className={`btn btn-sm ${park === 'listened_unclear' ? 'btn-primary' : 'btn-secondary'}`}
              aria-pressed={park === 'listened_unclear'} onClick={() => setHold('listened_unclear')}>Put on hold &mdash; can&rsquo;t make them out</button>
            </>)}
            {LYRIC_PARKS.includes(park) && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHold(null)}>Clear</button>}
          </div>
        </div>
      )}

      <AutoText label="Translation (local-only)" initial={wb.translation} multiline rows={6}
        disabled={!hasLyrics}
        inputRef={translationRef}
        onSave={(v) => savePanel('lyrics', { translation: v })} />
      {!hasLyrics && <p className="admin-stub">Add full lyrics first</p>}

      <div className="wb-field">
        <div className="wb-highlights-head">
          <span className="wb-field-label">Key lyrics (public highlights) <SaveTag status={highlightsSave} /></span>
          <div className="wb-highlights-actions">
            <button type="button" className="btn btn-secondary btn-sm"
              onClick={() => addHighlightFrom(lyricsRef, 'lyrics')}>+ Add from lyrics</button>
            <button type="button" className="btn btn-secondary btn-sm"
              disabled={!hasLyrics || !hasTranslation}
              onClick={() => addHighlightFrom(translationRef, 'translation')}>+ Add from translation</button>
          </div>
        </div>
        {highlights.length === 0
          ? <p className="admin-stub">Select a passage in the lyrics or translation box above, then “Add from lyrics” or “Add from translation”.</p>
          : <ul className="wb-highlights">
              {highlights.map((h, idx) => (
                <li key={idx}><span>{h}</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeHighlight(idx)}>Remove</button>
                </li>
              ))}
            </ul>}
      </div>

      <SummaryEditor wb={wb} sideKey="lyrics" label="In short" savePanel={savePanel} />
    </section>
  );
}
export default LyricsPanel;
