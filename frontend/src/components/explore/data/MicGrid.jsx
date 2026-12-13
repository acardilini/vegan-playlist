import { MIC_STACK_W, micDotRadius } from './micModel';
import { cellKey } from './punchcardText';
import { shareLine, soundLines, micTip, traitLabel, unmeasuredNote, voiceLabel, voiceNote } from './micText';
import { pct } from './overTimeText';

// One dot: a circle sized by the share of the voice's songs; orange and ringed when it stands out (never colour only).
function Dot({ cell }) {
  const r = micDotRadius(cell ? cell.pct : 0);
  const standout = Boolean(cell && cell.standout);
  return (
    <svg className="data-mic-dot-svg" viewBox="0 0 38 38" aria-hidden="true" focusable="false">
      <circle className={standout ? 'data-punch-dot is-standout' : cell && cell.n > 0 ? 'data-punch-dot' : 'data-punch-dot is-empty'} cx="19" cy="19" r={r} />
      {standout && <circle className="data-punch-ring" cx="19" cy="19" r={r + 2.5} />}
    </svg>
  );
}

// The Holding the Mic grid: a row per voice (name, one-line note, share bar), its trait dots, and the typical sound.
// Plain HTML so text wraps and reflows; below MIC_STACK_W each voice becomes a card. `onOpen(key)` takes `voice` or
// `voice:trait`; `onTip(tip|null)` shows or clears the hover tooltip (never for touch).
function MicGrid({ width, model, labels, onTip, onOpen }) {
  const stacked = width < MIC_STACK_W;
  return (
    <div className={stacked ? 'data-mic-grid is-stacked' : 'data-mic-grid'} style={{ '--mic-cols': Math.max(1, model.cols.length) }}>
      <div className="data-mic-head" aria-hidden="true">
        <span>Voice</span>
        {model.cols.map(c => <span key={c.key} className="data-mic-head-trait">{traitLabel(model, labels, c.key)}</span>)}
        <span>Typical sound</span>
      </div>
      {model.voices.map((voice) => {
        const note = voiceNote(voice.code);
        const sound = soundLines(voice);
        const unmeasured = unmeasuredNote(model, voice);
        return (
          <div key={voice.code} className="data-mic-row">
            <div className="data-mic-voice">
              <button type="button" className="data-mic-name" onClick={() => onOpen(voice.code)}>{voiceLabel(labels, voice.code)}</button>
              {note && <p className="data-mic-note">{note}</p>}
              <div className="data-mic-share">
                <span className="data-mic-bar" style={{ width: `${Math.max(4, Math.round(voice.share * 100))}%` }} />
                <span className="data-mic-share-text">{shareLine(voice)}</span>
              </div>
            </div>
            {unmeasured && <p className="data-mic-unmeasured">{unmeasured}</p>}
            {!unmeasured && model.cols.map((col, ci) => {
              const cell = voice.cells.find(c => c.c === ci) || null;
              const traitName = traitLabel(model, labels, col.key);
              if (!cell || cell.n === 0) {
                return (
                  <div key={col.key} className="data-mic-cell is-empty">
                    <span className="data-mic-dot"><Dot cell={null} /></span>
                    <span className="data-mic-pct">0%</span>
                    <span className="data-mic-dot-trait">{traitName}</span>
                  </div>
                );
              }
              const tip = micTip(model, cell, labels);
              const label = `${tip.title}: ${cell.n} songs, ${pct(cell.pct)} of the voice${cell.standout ? ', stands out' : ''}`;
              return (
                <div key={col.key} className="data-mic-cell">
                  <button
                    type="button"
                    className="data-mic-dot"
                    aria-label={label}
                    onPointerMove={e => { if (e.pointerType !== 'touch') onTip({ x: e.clientX, y: e.clientY, ...tip }); }}
                    onPointerLeave={() => onTip(null)}
                    onBlur={() => onTip(null)}
                    onClick={() => onOpen(cellKey(voice.code, col.key))}
                  >
                    <Dot cell={cell} />
                  </button>
                  <span className="data-mic-pct" aria-hidden="true">{pct(cell.pct)}</span>
                  <span className="data-mic-dot-trait" aria-hidden="true">{traitName}</span>
                </div>
              );
            })}
            <div className="data-mic-sound">
              <span>{sound.bpm}</span>
              <span>{sound.lufs}</span>
            </div>
          </div>
        );
      })}
      {model.small.length > 0 && (
        <div className="data-mic-small">
          <span className="data-mic-small-label">Smaller voices:</span>
          {model.small.map(v => (
            <button key={v.code} type="button" className="data-mic-chip" onClick={() => onOpen(v.code)}>
              {voiceLabel(labels, v.code)} ({v.n})
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default MicGrid;
