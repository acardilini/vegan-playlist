// Every page needs its own title (WCAG 2.4.2), and search engines read it: it has to match the one the server
// sends. The wording is backend/data/page_words.json; backend/utils/pageWords.js holds the same rules, and
// pageTitles.test.js keeps the two in step. Kept free of JSON imports so node can test it (see siteTitles.js).
const SITE = 'The Vegan Playlist';

export function fullTitle(name) {
  return name ? `${name} - ${SITE}` : SITE;
}

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => String(values[key]));

const RECORDS = [
  [/^\/song\/[^/]+$/i, 'Song'],
  [/^\/artist\/[^/]+$/i, 'Artist'],
  [/^\/explore\/stories\/[^/]+$/i, 'Story'],
];
const OLD_STORY = /^\/explore\/data\/stories\/[^/]+$/;

const trimmed = (pathname) => String(pathname || '/').replace(/\/+$/, '') || '/';

export function createTitles(words, parentGenres) {
  // A genre or subject page is an address whose query is exactly that one item.
  function listPageOf(search) {
    const entries = [...new URLSearchParams(search)];
    if (entries.length !== 1) return null;
    const [key, value] = entries[0];
    if (key === 'parent_genres' && parentGenres.includes(value) && !words.genresWithoutPage.includes(value)) {
      return { kind: 'genre', value };
    }
    if (key === 'targets' && Object.hasOwn(words.subjects, value)) return { kind: 'subject', value };
    return null;
  }

  const listTitle = ({ kind, value }) => (kind === 'genre'
    ? fill(words.genre.title, { genre: value })
    : fill(words.subject.title, { subject: words.subjects[value] }));

  const recordName = (path) => RECORDS.find(([pattern]) => pattern.test(path))?.[1] ?? null;

  function documentTitle(pathname, search) {
    const path = trimmed(pathname);
    const lower = path.toLowerCase();
    if (/^\/admin(\/|$)/.test(lower)) return fullTitle('Admin');
    if (lower === '/') {
      const page = listPageOf(search);
      return page ? listTitle(page) : words.home.title;
    }
    if (Object.hasOwn(words.pages, lower)) return fullTitle(words.pages[lower].name);
    if (words.redirects.includes(lower) || OLD_STORY.test(lower)) return SITE;
    return fullTitle(recordName(path) ?? words.notFound);
  }

  function songTitle(title, artistNames = []) {
    const artists = artistNames.filter(Boolean).join(', ');
    return artists ? fill(words.song.title, { title, artists }) : fullTitle(title);
  }

  return {
    documentTitle,
    listPageOf,
    songTitle,
    artistTitle: (name) => fill(words.artist.title, { name }),
    storyTitle: (title) => fullTitle(title),
    // The page loads a record and sets its own title once it has it.
    isDynamic: (pathname) => recordName(trimmed(pathname)) !== null,
  };
}
