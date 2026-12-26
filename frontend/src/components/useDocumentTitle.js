import { useEffect } from 'react';

// Sets the browser tab / screen-reader page title. Pass the whole title (see utils/siteTitles.js), or null while a
// page is still loading to leave the current one alone.
export default function useDocumentTitle(title) {
  useEffect(() => {
    if (title === undefined || title === null) return;
    document.title = title;
  }, [title]);
}
