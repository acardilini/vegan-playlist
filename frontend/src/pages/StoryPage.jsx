import { useEffect, useMemo, useState } from 'react';
import LoadError from '../components/LoadError';
import useDocumentTitle from '../components/useDocumentTitle';
import { titles } from '../utils/siteTitles';
import { Link, useParams } from 'react-router-dom';
import Prose from '../components/explore/data/story/Prose';
import OpeningPanel from '../components/explore/data/story/OpeningPanel';
import DecadeBarsPanel from '../components/explore/data/story/DecadeBarsPanel';
import DecadeLinesPanel from '../components/explore/data/story/DecadeLinesPanel';
import UnitFieldPanel from '../components/explore/data/story/UnitFieldPanel';
import ProfileShiftPanel from '../components/explore/data/story/ProfileShiftPanel';
import ContrastMirrorPanel from '../components/explore/data/story/ContrastMirrorPanel';
import FocusShiftPanel from '../components/explore/data/story/FocusShiftPanel';
import GenreSignaturePanel from '../components/explore/data/story/GenreSignaturePanel';
import BipartiteFlowPanel from '../components/explore/data/story/BipartiteFlowPanel';
import WorldTreemapPanel from '../components/explore/data/story/WorldTreemapPanel';
import SongsPanel from '../components/explore/data/story/SongsPanel';
import ClosingPanel from '../components/explore/data/story/ClosingPanel';
import { colourSlots } from '../components/explore/data/story/storyModel';

function renderBlock(block, i, slots) {
  switch (block.type) {
    case 'prose': return <Prose key={i} markdown={block.markdown} />;
    case 'opening': return <OpeningPanel key={i} block={block} />;
    case 'songs': return <SongsPanel key={i} block={block} />;
    case 'closing': return <ClosingPanel key={i} block={block} />;
    case 'chart':
      switch (block.variant) {
        case 'unit-field': return <UnitFieldPanel key={i} chart={block} />;
        case 'profile-shift': return <ProfileShiftPanel key={i} chart={block} />;
        case 'contrast-mirror': return <ContrastMirrorPanel key={i} chart={block} />;
        case 'focus-shift': return <FocusShiftPanel key={i} chart={block} />;
        case 'genre-signature': return <GenreSignaturePanel key={i} chart={block} />;
        case 'bipartite-flow': return <BipartiteFlowPanel key={i} chart={block} />;
        case 'world-treemap': return <WorldTreemapPanel key={i} chart={block} />;
        case 'decade-lines': return <DecadeLinesPanel key={i} chart={block} slots={slots} />;
        case 'decade-bars': return <DecadeBarsPanel key={i} chart={block} slots={slots} />;
        default: return null; // an unknown chart variant draws nothing rather than crash the page
      }
    default: return null;
  }
}

// One story: narrative passages that emerge as you scroll, between full-width visual panels.
function StoryPage() {
  const { slug } = useParams();
  const [state, setState] = useState({ slug: null, status: 'loading', story: null });

  useEffect(() => {
    let live = true;
    fetch(`/api/stories/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((story) => { if (live) setState({ slug, status: 'ready', story }); })
      .catch((e) => { if (live) setState({ slug, status: e.message === '404' ? 'missing' : 'error', story: null }); });
    return () => { live = false; };
  }, [slug]);

  const story = state.slug === slug ? state.story : null;
  const slots = useMemo(() => colourSlots(story ? story.blocks : []), [story]);
  const status = state.slug === slug ? state.status : 'loading';
  useDocumentTitle(story && story.title ? titles.storyTitle(story.title) : null);

  if (status === 'loading') return <p className="data-status" role="status">Loading the story&hellip;</p>;
  if (status !== 'ready') {
    return (
      status === 'missing'
        ? <p className="data-status" role="alert">There is no story here. <Link to="/explore/stories">All stories</Link></p>
        : <LoadError><p><Link to="/explore/stories">All stories</Link></p></LoadError>
    );
  }
  return (
    <article className="story">
      <Link className="story-back" to="/explore/stories">All stories</Link>
      {story.blocks.map((b, i) => renderBlock(b, i, slots))}
    </article>
  );
}

export default StoryPage;
