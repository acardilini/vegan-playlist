import { useEffect } from 'react';
import { fullTitle } from '../utils/pageTitles';

// Sets the browser tab / screen-reader page title to "<name> - The Vegan Playlist". Pass nothing (a page still loading)
// to leave the current title alone.
export default function useDocumentTitle(name) {
  useEffect(() => {
    if (name === undefined || name === null) return;
    document.title = fullTitle(name);
  }, [name]);
}
