// Fills the built index.html for one address: the head tags, and a short text version of the page inside
// <div id="root">, which the app replaces when it starts. Pure: strings in, a string out. Every value is escaped,
// and nothing is put into the page through a replacement string (a title may hold "$&").
const { words } = require('../utils/pageWords');

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
const scriptJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

const TITLE = /(<title>)[\s\S]*?(<\/title>)/;
const DESCRIPTION = /(<meta name="description" content=")[^"]*(")/;
const OG_TITLE = /(<meta property="og:title" content=")[^"]*(")/;
const OG_DESCRIPTION = /(<meta property="og:description" content=")[^"]*(")/;
const ROOT = '<div id="root"></div>';

const between = (html, pattern, value) => html.replace(pattern, (all, start, end) => start + esc(value) + end);

function render(indexHtml, { title, description, canonical, noindex, jsonLd, body }) {
  let html = between(between(indexHtml, TITLE, title), OG_TITLE, title);
  if (description) html = between(between(html, DESCRIPTION, description), OG_DESCRIPTION, description);
  const head = [
    canonical && `<link rel="canonical" href="${esc(canonical)}" />`,
    noindex && '<meta name="robots" content="noindex" />',
    jsonLd && `<script type="application/ld+json">${scriptJson(jsonLd)}</script>`,
  ].filter(Boolean).join('');
  if (head) html = html.replace('</head>', () => `${head}</head>`);
  return body ? html.replace(ROOT, () => `<div id="root">${body}</div>`) : html;
}

const link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;
const paragraph = (inner, className) => (inner ? `<p${className ? ` class="${className}"` : ''}>${inner}</p>` : '');
const list = (items) => (items.length ? `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>` : '');
const section = (heading, inner) => (inner ? `<h2>${esc(heading)}</h2>${inner}` : '');
const page = (parts) => `<div class="server-text">${parts.filter(Boolean).join('')}</div>`;

const songLink = (song) => link(`/song/${song.id}`, song.title);
const genreHref = (genre) => `/?parent_genres=${encodeURIComponent(genre)}`;
const subjectHref = (code) => `/?targets=${encodeURIComponent(code)}`;

function songBody({ title, artists = [], year, genre, album, summary, sound, themes = [], subjects = [], genrePage }) {
  const named = (a) => (a.id ? link(`/artist/${a.id}`, a.name) : esc(a.name));
  const about = subjects.map((s) => (s.hasPage ? link(subjectHref(s.code), s.label) : esc(s.label))).join(', ');
  const first = artists[0];
  return page([
    `<h1>${esc(title)}</h1>`,
    paragraph(artists.length ? `by ${artists.map(named).join(', ')}` : ''),
    paragraph([year, genre, album].filter(Boolean).map(esc).join(' · ')),
    paragraph(summary ? esc(summary) : ''),
    paragraph(sound ? `The sound: ${esc(sound)}` : ''),
    paragraph(themes.length ? `Themes: ${themes.map(esc).join(', ')}` : ''),
    paragraph(about ? `About: ${about}` : ''),
    paragraph(first?.id ? link(`/artist/${first.id}`, `More by ${first.name}`) : ''),
    paragraph(genrePage ? link(genreHref(genrePage), `More ${genrePage} songs`) : ''),
  ]);
}

// The headings and their order are the artist page's own.
function artistBody({ name, factsLine, genres = [], bio, notes, songs = [] }) {
  return page([
    `<h1>${esc(name)}</h1>`,
    paragraph(factsLine ? esc(factsLine) : ''),
    paragraph(genres.map(esc).join(', ')),
    section('Vegan advocacy', paragraph(notes ? esc(notes) : '', 'server-pre')),
    section('Songs', list(songs.map((s) => songLink(s) + (s.year ? ` (${esc(s.year)})` : '')
      + paragraph(s.summary ? esc(s.summary) : '')))),
    section('About', paragraph(bio ? esc(bio) : '', 'server-pre')),
  ]);
}

function artistsBody({ heading, intro, artists }) {
  return page([
    `<h1>${esc(heading)}</h1>`,
    paragraph(esc(intro)),
    list(artists.map((a) => link(`/artist/${a.id}`, a.name))),
  ]);
}

function listBody({ heading, intro, songs }) {
  return page([
    `<h1>${esc(heading)}</h1>`,
    paragraph(esc(intro)),
    list(songs.map((s) => songLink(s) + (s.artists ? ` — ${esc(s.artists)}` : ''))),
  ]);
}

function homeBody({ intro, genres, subjects }) {
  return page([
    `<h1>${esc(words.site)}</h1>`,
    paragraph(esc(intro)),
    section('Songs by genre', list(genres.map((g) => link(genreHref(g.value), g.label)))),
    section('Songs by subject', list(subjects.map((s) => link(subjectHref(s.value), s.label)))),
    paragraph([link('/artists', 'Artists'), link('/explore', 'Explore'), link('/about', 'About')].join(' · ')),
  ]);
}

module.exports = { render, songBody, artistBody, artistsBody, listBody, homeBody, esc };
