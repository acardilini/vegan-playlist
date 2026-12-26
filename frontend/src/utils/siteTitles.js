// The app's titles, built from the same wording the server uses.
import words from '../../../backend/data/page_words.json';
import genreHierarchy from '../../../backend/data/genre_hierarchy.json';
import { createTitles } from './pageTitles';

export const titles = createTitles(words, Object.keys(genreHierarchy));
