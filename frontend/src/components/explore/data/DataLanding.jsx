import { Link, useOutletContext } from 'react-router-dom';
import { DATA_LENSES } from '../../../utils/dataLenses';
import useSiteText from '../../useSiteText';
import OverTimePreview from './OverTimePreview';
import SoundPreview from './SoundPreview';
import PunchcardPreview from './PunchcardPreview';
import AnimalsPreview from './AnimalsPreview';
import MicPreview from './MicPreview';
import ThemesPreview from './ThemesPreview';

// /explore/data (the index route; reads the dataset from DataPage's outlet context): one card per lens. A built lens is a single link with a small picture drawn from the real data; an
// unbuilt one is plain "Coming soon" text, nothing to click or tab to. Same look as the Explore landing's cards.
function DataLanding() {
  const ctx = useOutletContext();
  const text = useSiteText();
  const songs = ctx ? ctx.songs : undefined;
  const labels = ctx ? ctx.labels : undefined;
  const meta = ctx ? ctx.meta : undefined;
  const years = meta && Array.isArray(meta.years) ? meta.years : undefined;
  return (
    <section className="data-landing">
      <p className="data-landing-lead">{text('data.lead', 'Choose a question to explore the catalogue. Marks in each view open the songs behind them.')}</p>
      <ul className="data-landing-grid">
        {DATA_LENSES.map(lens => (
          <li key={lens.id}>
            {lens.built ? (
              <Link to={lens.to} className="data-landing-card">
                <div className="data-landing-art-box">
                  {lens.id === 'time' && <OverTimePreview songs={songs} years={years} />}
                  {lens.id === 'sound' && <SoundPreview songs={songs} />}
                  {lens.id === 'punch' && <PunchcardPreview songs={songs} />}
                  {lens.id === 'animals' && <AnimalsPreview songs={songs} labels={labels} />}
                  {lens.id === 'mic' && <MicPreview songs={songs} />}
                  {lens.id === 'arcs' && <ThemesPreview songs={songs} labels={labels} />}
                </div>
                <div className="data-landing-body">
                  <span className="data-landing-eyebrow">{lens.eyebrow(meta)}</span>
                  <h2 className="data-landing-title">{lens.title}</h2>
                  <p className="data-landing-hint">{text(`data.hint.${lens.id}`, lens.hint)}</p>
                  <span className="data-landing-open">Open view &rarr;</span>
                </div>
              </Link>
            ) : (
              <div className="data-landing-card data-landing-card-soon">
                <div className="data-landing-art-box data-landing-art-box-soon"><span className="explore-card-tag">Coming soon</span></div>
                <div className="data-landing-body">
                  <span className="data-landing-eyebrow">{lens.eyebrow(meta)}</span>
                  <h2 className="data-landing-title">{lens.title}</h2>
                  <p className="data-landing-hint">{text(`data.hint.${lens.id}`, lens.hint)}</p>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default DataLanding;
