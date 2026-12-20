import MarkdownPage from '../components/MarkdownPage';
// The bundled fallback reads the SAME file the API serves (see pages/about/AboutOverview.jsx).
import fallback from '../../../backend/data/accessibility.md?raw';

// The accessibility statement. The copy lives in backend/data/accessibility.md (the curator edits it, a refresh picks it up);
// the .md starts at ## so this page owns the single <h1>. The document title comes from utils/pageTitles.js.
function AccessibilityPage() {
  return (
    <div className="page-container about-page">
      <div className="about-container">
        <h1>Accessibility</h1>
        <MarkdownPage slug="accessibility" fallback={fallback} />
      </div>
    </div>
  );
}

export default AccessibilityPage;
