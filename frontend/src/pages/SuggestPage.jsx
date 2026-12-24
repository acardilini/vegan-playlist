import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import useSuggestionsStatus from '../components/useSuggestionsStatus';
import useSiteText from '../components/useSiteText';
import { loadTurnstile } from '../utils/turnstile';
import { KINDS, CHOICES, fieldsFor, isRequired, kindsForTarget, prefillFromSearch, canSend, sendHint, fieldWarning, buildPayload } from '../utils/suggestForm';

const LABELS = {
  title: 'Song title', artist_name: 'Artist', album: 'Album', release_year: 'Year', link: 'A link to the song (optional)',
  note: 'Anything else we should know', evidence_url: 'A link that shows it (optional)', field: 'Which detail',
};
const FIELD_LABEL = { broken_link: 'Which link', vegan_stance: 'Which is it' };
const NOTE_LABEL = {
  song_details: 'What it should say', artist_details: 'What it should say', broken_link: 'What is wrong with it', song_fit: "Why it doesn't fit",
  song_info: "What you'd like to share", artist_info: "What you'd like to share", vegan_stance: 'Anything else we should know (optional)',
};
const LINK_LABEL = { broken_link: 'A working link, if you have one (optional)', new_song: 'A link to the song (optional)' };
const EVIDENCE_LABEL = { vegan_stance: 'A link that shows it' };
const MAXLEN = { title: 200, artist_name: 200, album: 200, note: 500, link: 300, evidence_url: 300 };

const labelOf = (kind, key) => (key === 'note' ? (NOTE_LABEL[kind] || LABELS.note)
  : key === 'field' ? (FIELD_LABEL[kind] || LABELS.field)
    : key === 'link' ? (LINK_LABEL[kind] || LABELS.link)
      : key === 'evidence_url' ? (EVIDENCE_LABEL[kind] || LABELS.evidence_url) : LABELS[key]);

const EMPTY = { field: '', title: '', artist_name: '', album: '', release_year: '', link: '', note: '', evidence_url: '' };

// Everything typed here is plain text: React shows it as text, the server stores it as text, and nothing is ever
// rendered as markup. Two bot checks sit in front of Send: an invisible field a person never fills, and Cloudflare Turnstile.
function SuggestForm() {
  const status = useSuggestionsStatus();
  const text = useSiteText();
  const { search } = useLocation();
  const initial = useRef(prefillFromSearch(search)).current;
  const [target] = useState(initial.target);
  const [kind, setKind] = useState(initial.kind);
  const [form, setForm] = useState(EMPTY);
  const [honeypot, setHoneypot] = useState('');
  const [about, setAbout] = useState({ name: '', by: '' });
  const [formToken, setFormToken] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [phase, setPhase] = useState('form'); // form | sending | thanks
  const [error, setError] = useState('');
  const widgetBox = useRef(null);
  const widgetId = useRef(null);
  const tsApi = useRef(null);

  // The name of the song or artist this is about (for the line under the heading; a failure just leaves the generic wording).
  useEffect(() => {
    if (!target) return undefined;
    let live = true;
    fetch(`/api/spotify/${target.type === 'song' ? 'songs' : 'artists'}/${target.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!live || !d) return;
        if (target.type === 'song') setAbout({ name: String(d.title || ''), by: (d.artists || []).map((a) => a.name).filter(Boolean).join(', ') });
        else setAbout({ name: String(d.artist?.name || ''), by: '' });
      })
      .catch(() => {});
    return () => { live = false; };
  }, [target]);

  const getFormToken = () => fetch('/api/suggestions/start')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => setFormToken(d && typeof d.token === 'string' ? d.token : ''))
    .catch(() => setFormToken(''));

  const open = status && status.enabled;
  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    getFormToken();
    loadTurnstile().then((ts) => {
      if (!live || !widgetBox.current) return;
      tsApi.current = ts;
      widgetId.current = ts.render(widgetBox.current, {
        sitekey: status.siteKey, theme: 'dark',
        callback: (t) => setTurnstileToken(t),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      });
    }).catch(() => setError('The spam check could not load. Please reload the page.'));
    return () => {
      live = false;
      if (tsApi.current && widgetId.current !== null) { try { tsApi.current.remove(widgetId.current); } catch { /* already gone */ } }
      widgetId.current = null;
    };
  }, [open, status]);

  if (status === null) return <div className="page-container"><p className="form-note">Loading…</p></div>;
  if (!status.enabled) {
    return (
      <div className="page-container">
        <div className="page-header"><h1>Suggest</h1><p>Suggestions are not open yet.</p></div>
      </div>
    );
  }

  const kinds = kindsForTarget(target);
  const star = (k, key) => (isRequired(k, key) ? <span className="sg-req" aria-hidden="true"> *</span> : null);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const current = { ...form, kind, target };
  const checked = formToken !== '' && turnstileToken !== '';
  const ready = canSend(current) && checked && phase === 'form';
  const hint = phase === 'form' ? sendHint(current, { checked, labelFor: (key) => labelOf(kind, key) }) : '';

  const resetChecks = () => {
    setTurnstileToken('');
    if (tsApi.current && widgetId.current !== null) { try { tsApi.current.reset(widgetId.current); } catch { /* ignore */ } }
    getFormToken();
  };

  const send = async (e) => {
    e.preventDefault();
    if (!ready) return;
    setPhase('sending'); setError('');
    try {
      const res = await fetch('/api/suggestions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload(current, { honeypot, turnstileToken, formToken })),
      });
      if (res.ok) { setPhase('thanks'); return; }
      const body = await res.json().catch(() => ({}));
      setError(res.status === 429 ? 'That is a lot of suggestions from one connection. Please try again in a while.'
        : (typeof body.error === 'string' && body.error) || 'Something went wrong. Please try again.');
    } catch {
      setError('Something went wrong. Please try again.');
    }
    setPhase('form');
    resetChecks();
  };

  if (phase === 'thanks') {
    return (
      <div className="page-container">
        <div className="page-header"><h1>Thank you</h1><p role="status">Thanks, we'll take a look.</p></div>
        <p className="suggest-done"><Link to="/">Back to the home page</Link></p>
      </div>
    );
  }

  const shown = fieldsFor(kind);
  const choices = CHOICES.get(kind);
  return (
    <div className="page-container">
      <div className="page-header">
        <h1>{kind === 'new_song' ? 'Suggest a song' : 'Make a suggestion'}</h1>
        {target && (
          <p>
            {!about.name ? `About this ${target.type}`
              : target.type === 'song' ? <>About the song “<strong>{about.name}</strong>”{about.by && ` by ${about.by}`}</>
                : <>About the artist <strong>{about.name}</strong></>}
          </p>
        )}
        <p>{text('suggest.intro', 'Suggestions are read by a person before anything changes. No account is needed.')}</p>
      </div>

      <form className="suggest-form" onSubmit={send} noValidate>
        <div className="form-card">
          {kinds.length > 1 && (
            <div className="field">
              <label htmlFor="sg-kind" className="field-label">What would you like to tell us?<span className="sg-req" aria-hidden="true"> *</span></label>
              <select id="sg-kind" className="input" aria-required="true" value={kind} onChange={(e) => { setKind(e.target.value); setForm(EMPTY); }}>
                {kind === '' && <option value="">Choose…</option>}
                {KINDS.filter(([k]) => kinds.includes(k)).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </div>
          )}

          <p className="sg-legend"><span className="sg-req" aria-hidden="true">*</span> needed before you can send</p>

          {shown.map((key) => {
            const id = `sg-${key}`;
            if (key === 'field') {
              return (
                <div className="field" key={key}>
                  <label htmlFor={id} className="field-label">{labelOf(kind, key)}{star(kind, key)}</label>
                  <select id={id} className="input" required aria-required="true" value={form.field} onChange={set('field')}>
                    <option value="">Choose…</option>
                    {choices.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                  </select>
                </div>
              );
            }
            const label = labelOf(kind, key);
            const warning = fieldWarning(key, form[key]);
            return (
              <div className="field" key={key}>
                <label htmlFor={id} className="field-label">{label}{star(kind, key)}</label>
                {key === 'note'
                  ? <textarea id={id} className="textarea" rows={4} aria-required={isRequired(kind, key) || undefined} maxLength={MAXLEN.note} value={form.note} onChange={set('note')} />
                  : <input id={id} className="input" aria-required={isRequired(kind, key) || undefined} type={key === 'link' || key === 'evidence_url' ? 'url' : 'text'}
                    inputMode={key === 'release_year' ? 'numeric' : undefined} maxLength={MAXLEN[key] || 4}
                    aria-invalid={warning ? true : undefined} aria-describedby={warning ? `${id}-warn` : undefined}
                    value={form[key]} onChange={set(key)} />}
                {warning && <p className="field-error" id={`${id}-warn`}>{warning}</p>}
              </div>
            );
          })}

          {/* The honeypot: invisible to people and to screen readers, tempting to a bot. */}
          <div className="sg-hp" aria-hidden="true">
            <label htmlFor="sg-website">Leave this empty</label>
            <input id="sg-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
          </div>

          <div ref={widgetBox} className="sg-turnstile" />

          {error && <div className="error-message" role="alert"><p>{error}</p></div>}

          {hint && <p className="form-note" id="sg-hint">{hint}</p>}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={!ready} aria-describedby={hint ? 'sg-hint' : undefined}>
              {phase === 'sending' ? 'Sending…' : 'Send'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
// A fresh form for every visit by a link, the menu's "Suggest" included: without this the page kept the song or artist it
// was first opened for. A jump to an anchor on the page (the skip link) is not a visit, so typed words are not lost.
function SuggestPage() {
  const { key, hash } = useLocation();
  const [formKey, setFormKey] = useState(key);
  if (!hash && formKey !== key) setFormKey(key);
  return <SuggestForm key={formKey} />;
}
export default SuggestPage;
