import ChartFrame from '../ChartFrame';
import useSeen from './useSeen';
import { mirrorBars, mirrorTable, valueText } from './storyChartModels';

// A few small groups, each as a card set against the same comparison voice. Each measure is a pair of bars: the group's
// share (ember) above the comparison voice's share (blue). A withheld measure says "too few songs" and draws no bar.
function ContrastMirrorPanel({ chart }) {
  const { ref, seen } = useSeen(0.2);
  const cards = Array.isArray(chart.cards) ? chart.cards : [];
  return (
    <section className="story-panel story1-panel" ref={ref}>
      <ChartFrame title="Small voices, sharp contrasts" caption={chart.caption} table={mirrorTable(chart)}>
        {() => (
          <div className="story1-mirror">
            <ul className="story1-key" aria-label="Key">
              <li><i className="story1-key-bar" /> This voice</li>
              <li><i className="story1-key-bar story1-key-bar-compare" /> {chart.compareLabel}</li>
            </ul>
            <div className="story1-cards">
              {cards.map((card) => (
                <article key={card.code} className="story1-card">
                  {card.kicker && <p className="story1-card-kicker">{card.kicker}</p>}
                  <h3>{card.label} <span>{card.n} songs</span></h3>
                  {card.premise && <p className="story1-card-premise">{card.premise}</p>}
                  <ul className="story1-pairs">
                    {mirrorBars(card).map((b) => (
                      <li key={b.label}>
                        <span className="story1-pair-label">{b.label}</span>
                        <span className="story1-pair-row">
                          <span className="story1-track">{b.valueText !== 'too few songs' && <i className="story1-fill" style={{ width: seen ? `${b.pct}%` : '0%' }} />}</span>
                          <span className="story1-pair-value">{b.valueText}</span>
                        </span>
                        <span className="story1-pair-row">
                          <span className="story1-track">{b.compareText !== 'too few songs' && <i className="story1-fill story1-fill-compare" style={{ width: seen ? `${b.comparePct}%` : '0%' }} />}</span>
                          <span className="story1-pair-value">{b.compareText}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="story1-facts">
                    Median speed: <b>{valueText(card.medianBpm, 'BPM')}</b>.
                    {card.topGenres.length > 0 && <> Most common genres: <b>{card.topGenres.join(', ')}</b>.</>}
                  </p>
                </article>
              ))}
            </div>
          </div>
        )}
      </ChartFrame>
    </section>
  );
}

export default ContrastMirrorPanel;
