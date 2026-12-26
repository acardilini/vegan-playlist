// What each address is called, for search engines and the browser tab. The wording is data/page_words.json,
// which the app reads too (frontend/src/utils/pageTitles.js); a test there keeps the two rule sets in step.
const words = require('../data/page_words.json');
const PARENT_GENRES = Object.keys(require('../data/genre_hierarchy.json'));

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => String(values[key]));
const withSite = (name) => `${name} - ${words.site}`;

const RECORDS = [
  ['song', 'id', /^\/song\/([^/]+)$/i],
  ['artist', 'id', /^\/artist\/([^/]+)$/i],
  ['story', 'slug', /^\/explore\/stories\/([^/]+)$/i],
];
const OLD_STORY = /^\/explore\/data\/stories\/[^/]+$/;

// The app's router ignores capitals and a trailing slash, so this does too.
function classifyPath(pathname) {
  const given = String(pathname || '/').replace(/\/+$/, '') || '/';
  const lower = given.toLowerCase();
  if (lower === '/') return { type: 'home', path: '/' };
  if (Object.hasOwn(words.pages, lower)) return { type: 'page', path: lower };
  if (words.redirects.includes(lower) || OLD_STORY.test(lower)) return { type: 'redirect', path: lower };
  for (const [type, key, pattern] of RECORDS) {
    const hit = pattern.exec(given);
    if (hit) return { type, path: given.slice(0, given.length - hit[1].length).toLowerCase() + hit[1], [key]: hit[1] };
  }
  return { type: 'unknown', path: given };
}

// A genre or subject page is an address whose query is exactly that one item.
function listPageOf(search) {
  const entries = [...new URLSearchParams(search)];
  if (entries.length !== 1) return null;
  const [key, value] = entries[0];
  if (key === 'parent_genres' && PARENT_GENRES.includes(value) && !words.genresWithoutPage.includes(value)) {
    return { kind: 'genre', value };
  }
  if (key === 'targets' && Object.hasOwn(words.subjects, value)) return { kind: 'subject', value };
  return null;
}

const listTitle = ({ kind, value }) => (kind === 'genre'
  ? fill(words.genre.title, { genre: value })
  : fill(words.subject.title, { subject: words.subjects[value] }));

function songTitle(title, artistNames = []) {
  const artists = artistNames.filter(Boolean).join(', ');
  return artists ? fill(words.song.title, { title, artists }) : withSite(title);
}
const artistTitle = (name) => fill(words.artist.title, { name });
const storyTitle = (title) => withSite(title);

const LOADING = { song: 'Song', artist: 'Artist', story: 'Story' };

function documentTitle(pathname, search) {
  const { type, path } = classifyPath(pathname);
  if (/^\/admin(\/|$)/i.test(path)) return withSite('Admin');
  if (type === 'home') {
    const page = listPageOf(search);
    return page ? listTitle(page) : words.home.title;
  }
  if (type === 'page') return withSite(words.pages[path].name);
  if (Object.hasOwn(LOADING, type)) return withSite(LOADING[type]);
  return type === 'redirect' ? words.site : withSite(words.notFound);
}

module.exports = { words, fill, withSite, classifyPath, listPageOf, listTitle, songTitle, artistTitle, storyTitle, documentTitle };
