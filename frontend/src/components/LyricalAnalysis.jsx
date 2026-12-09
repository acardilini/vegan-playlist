import { useState } from 'react';
import InfoTip from './InfoTip';
import TheSound from './TheSound';
import AudioTimeline from './AudioTimeline';
import { hasSoundContent } from '../utils/soundLayout';

// Right-hand "What it's about" dimensions: [data key, display heading].
const DIMENSIONS = [
  ['themes', 'Themes'],
  ['targets', 'Subjects'],
  ['actions', 'Actions & advocacy'],
  ['moral_frames', 'Moral frames'],
];

// Helper to determine synthesized "Lvl of Animal Focus"
function getAnimalFocusLevel(focus, clarity) {
  if (!focus && !clarity) return null;
  const f = (focus || '').toUpperCase();
  const c = (clarity || '').toUpperCase();
  if (f === 'PRIMARY' && c === 'EXPLICIT') return { label: 'Central (Explicit)', desc: 'The song is entirely centered on animal liberation / slaughter and names it directly.' };
  if (f === 'PRIMARY' && c === 'ALLEGORICAL') return { label: 'Central (Allegorical)', desc: 'The entire song is about animal liberation, told through metaphor, role reversal, or allegory.' };
  if (f === 'PRIMARY') return { label: 'Central (Narrative)', desc: 'The entire song is about animal suffering or diet, told through descriptive storytelling.' };
  if (f === 'SECONDARY') return { label: 'Major Theme / Co-equal', desc: 'Features a dedicated verse or major theme alongside other social/political issues.' };
  if (f === 'PERIPHERAL') return { label: 'Passing Mention', desc: 'A brief 1–2 line mention or list item in a song primarily about another topic.' };
  if (f === 'MINOR_MENTION' || c === 'ABSENT') return { label: 'Incidental Reference', desc: 'An incidental idiom or background reference without substantive vegan thesis.' };
  return { label: f || 'General Focus', desc: '' };
}

// A term's tooltip: the sub-dimension it sits under (context that used to be a caption above it),
// then the code's definition.
function termTip(c) {
  return [c.sub_dimension_label, c.definition].filter(Boolean).join(': ');
}

// `showTimeline` is off in the admin workbench, whose Audio panel carries the curator's own (ungated) timeline.
function LyricalAnalysis({ analysis, showTimeline = true }) {
  const [showQuotes, setShowQuotes] = useState(false);
  if (!analysis) return null;

  const rawAttributes = analysis.attributes || [];
  // Clarity (how direct) and Focus (how central) feed the animal-focus summary instead of the attribute list.
  // Matched on the component key, so renaming a heading can never bring them back.
  const attributes = rawAttributes.filter(a => a.key !== 'clarity' && a.key !== 'focus_amount');

  const animalFocus = getAnimalFocusLevel(analysis.focus_amount, analysis.clarity);
  const emotions = analysis.emotions || [];
  const summary = (analysis.summary || '').trim();
  const dims = DIMENSIONS
    .map(([key, heading]) => [key, heading, analysis[key] || []])
    .filter(([, , codes]) => codes.length > 0);

  const hasLyricStyle = attributes.length > 0 || emotions.length > 0;
  const hasStyle = hasLyricStyle;
  const hasThemes = dims.length > 0 || !!animalFocus;
  const hasLyrics = hasStyle || hasThemes || !!summary;
  const hasSound = hasSoundContent(analysis.audio);
  const hasTimeline = showTimeline && !!(analysis.audio && analysis.audio.timeline);
  if (!hasLyrics && !hasSound && !hasTimeline) return null;

  const hasQuotes = dims.some(([, , codes]) => codes.some(c => c.evidence));

  return (
    <div className={`lyrical-analysis${hasLyrics && hasSound ? '' : ' la-single'}`}>
      {hasTimeline && (
        <div className="la-timeline">
          <AudioTimeline audio={analysis.audio} heading="Through the song" />
        </div>
      )}
      {hasLyrics && (
        <section className="la-major">
          <h3 className="la-major-title">The Lyrics</h3>
          {summary && (
            <p className="la-summary">
              <span className="la-summary-label">In short</span>
              {summary}
            </p>
          )}
          {hasThemes && (
            <section className="la-section">
              <div className="la-section-head">
                <h4 className="la-section-title">What it&rsquo;s about</h4>
                {hasQuotes && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm la-quotes-toggle"
                    aria-expanded={showQuotes}
                    onClick={() => setShowQuotes(v => !v)}
                  >
                    {showQuotes ? 'Hide quotes' : 'Show quotes'}
                  </button>
                )}
              </div>

              <div className="la-group">
                  <div className="la-rows">
                  {animalFocus && (
                    <div className="la-row">
                      <span className="la-attr-label">Lvl of Animal Focus</span>
                      <span className="la-attr-value">
                        <InfoTip text={animalFocus.desc}>{animalFocus.label}</InfoTip>
                      </span>
                    </div>
                  )}

                  {dims.map(([key, heading, codes]) => {
                    const quoted = codes.filter(c => c.evidence);
                    return (
                      <div key={key} className="la-row">
                        <span className="la-attr-label">{heading}</span>
                        <span className="la-attr-value">
                          {codes.map((c, i) => (
                            <span key={`${c.code}-${i}`}>
                              {i > 0 && '; '}
                              <InfoTip text={termTip(c)}>{c.label}</InfoTip>
                            </span>
                          ))}
                        </span>
                        {showQuotes && quoted.length > 0 && (
                          <ul className="la-quotes">
                            {quoted.map((c, i) => (
                              <li key={`${c.code}-${i}`}>
                                <span className="la-quote-tag">{c.label}</span>
                                <span className="la-quote-text">&ldquo;{c.evidence}&rdquo;</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {hasStyle && (
            <section className="la-section">
              <h4 className="la-section-title">Style &amp; tone</h4>

              {hasLyricStyle && (
                <div className="la-group">
                  <div className="la-attributes">
                    {attributes.map(a => (
                      <div key={a.label} className="la-attr">
                        <span className="la-attr-label">{a.label}</span>
                        <InfoTip text={a.definition}>
                          <span className="la-attr-value">{a.value}</span>
                        </InfoTip>
                      </div>
                    ))}
                    {emotions.length > 0 && (
                      <div className="la-attr la-attr-emotions">
                        <span className="la-attr-label">Emotions</span>
                        <span className="la-attr-value">{emotions.join('; ')}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </section>
      )}

      <TheSound audio={analysis.audio} />
    </div>
  );
}

export default LyricalAnalysis;
