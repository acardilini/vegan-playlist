// Decides what one address is sent: its title, description, canonical address and text, or "not found".
// null means "send the plain page": a forwarded old address, or any failure. A slow or broken database must never
// turn a real page into "not found" or "do not list".
const { words, fill, withSite, classifyPath, listPageOf, listTitle, songTitle, artistTitle, storyTitle } = require('../utils/pageWords');
const html = require('./pageHtml');

const HOUR = 3600000;
const RETRY = 10000;
const SCHEMA = 'https://schema.org';

const ok = (meta) => ({ status: 200, meta });
const notFound = () => ({ status: 404, meta: { title: withSite(words.notFound), noindex: true } });
const countOfSongs = (n) => (n === 1 ? '1 song' : `${n} songs`);

// `work`, or an error after `ms`.
function within(work, ms) {
  let timer;
  const tooSlow = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'PAGE_TIMEOUT' })), ms);
  });
  return Promise.race([work, tooSlow]).finally(() => clearTimeout(timer));
}

// Something read from the database and kept for a while. Once there is a copy nobody waits for it again: an old copy
// is handed out while a new one is read behind it, and stays if that read fails or never ends.
function kept(read, what, ttlMs, now) {
  let copy = null; // { until, value }
  let reading = null;
  const refresh = () => {
    reading ??= (async () => read())()
      .then((value) => { copy = { until: now() + ttlMs, value }; return value; })
      .catch((err) => {
        console.error(`${what} not read:`, err.code || 'error');
        if (copy) copy = { until: now() + RETRY, value: copy.value };
        throw err;
      })
      .finally(() => { reading = null; });
    return reading;
  };
  return () => {
    if (!copy) return refresh();
    if (now() >= copy.until) refresh().catch(() => {}); // already logged
    return Promise.resolve(copy.value);
  };
}

function createPageResolver({ db, origin, timeoutMs = 2000, ttlMs = HOUR, now = Date.now, data = require('./pageData') }) {
  const listIndex = kept(() => data.listIndex(db), 'Page list', ttlMs, now);

  // On a song page the list only decides which links to offer, so the song never waits long for it, or goes without
  // its own title and text for lack of it.
  const songLinks = () => within(listIndex(), timeoutMs / 4).catch(() => ({ genres: [], subjects: [] }));

  async function home(search) {
    const found = await listIndex();
    const page = listPageOf(search);
    if (page && (page.kind === 'genre' ? found.genres : found.subjects).some((e) => e.value === page.value)) return list(page);
    const description = fill(words.home.description, { songs: found.songs, artists: found.artists });
    return ok({
      title: words.home.title,
      description,
      canonical: `${origin}/`,
      jsonLd: { '@context': SCHEMA, '@type': 'WebSite', name: words.site, url: `${origin}/` },
      body: html.homeBody({
        intro: description,
        genres: found.genres.map((g) => ({ value: g.value, label: g.value })),
        subjects: found.subjects.map((s) => ({ value: s.value, label: words.subjects[s.value] })),
      }),
    });
  }

  async function list(page) {
    const { total, songs } = await data.listSongs(db, page);
    const [text, key] = page.kind === 'genre' ? [words.genre, 'parent_genres'] : [words.subject, 'targets'];
    const values = { count: total, genre: page.value, subject: words.subjects[page.value] };
    const description = fill(text.description, values);
    return ok({
      title: listTitle(page),
      description,
      canonical: `${origin}/?${key}=${encodeURIComponent(page.value)}`,
      body: html.listBody({ heading: fill(text.heading, values), intro: description, songs }),
    });
  }

  async function song(rawId) {
    const found = await data.songData(db, rawId);
    if (!found) return notFound();
    const pages = await songLinks();
    const names = found.artists.map((a) => a.name);
    const url = `${origin}/song/${found.id}`;
    const template = found.genre ? words.song.description : words.song.noGenre;
    const written = fill(names.length ? template : template.replace(' by {artists}', ''),
      { title: found.title, artists: names.join(', '), genre: found.genre });
    return ok({
      title: songTitle(found.title, names),
      description: found.summary || written,
      canonical: url,
      jsonLd: {
        '@context': SCHEMA,
        '@type': 'MusicRecording',
        name: found.title,
        url,
        byArtist: found.artists.map((a) => ({ '@type': 'MusicGroup', name: a.name, url: `${origin}/artist/${a.id}` })),
        ...(found.album ? { inAlbum: { '@type': 'MusicAlbum', name: found.album } } : {}),
        ...(found.genre ? { genre: found.genre } : {}),
        ...(found.year ? { datePublished: String(found.year) } : {}),
      },
      body: html.songBody({
        ...found,
        genrePage: pages.genres.some((g) => g.value === found.parentGenre) ? found.parentGenre : null,
        subjects: found.subjects.map((s) => ({ ...s, hasPage: pages.subjects.some((p) => p.value === s.code) })),
      }),
    });
  }

  async function artist(rawId) {
    const found = await data.artistData(db, rawId);
    if (!found) return notFound();
    const url = `${origin}/artist/${found.id}`;
    const extra = [found.country, found.genres.slice(0, 3).join(', ')].filter(Boolean).join(', ');
    const lead = fill(words.artist.description, { count: countOfSongs(found.songs.length), name: found.name });
    return ok({
      title: artistTitle(found.name),
      description: extra ? `${lead} ${extra}.` : lead,
      canonical: url,
      jsonLd: {
        '@context': SCHEMA, '@type': 'MusicGroup', name: found.name, url,
        ...(found.genres.length ? { genre: found.genres } : {}),
      },
      body: html.artistBody(found),
    });
  }

  // A page with fixed words. /artists also links every artist, and keeps its words if they cannot be read.
  async function fixed(path) {
    const { name, description, noindex } = words.pages[path];
    const meta = { title: withSite(name), description, canonical: origin + path, noindex };
    if (path !== '/artists') return ok(meta);
    const artists = await within(data.listArtists(db), timeoutMs / 2).catch((err) => {
      console.error('Artist links not read:', err.code || 'error');
      return null;
    });
    return ok(artists ? { ...meta, body: html.artistsBody({ heading: name, intro: description, artists }) } : meta);
  }

  async function story(slug, path) {
    const found = await data.storyData(slug);
    if (!found) return notFound();
    return ok({ title: storyTitle(found.title), description: found.subtitle || words.story.description, canonical: origin + path });
  }

  async function build(pathname, search) {
    const at = classifyPath(pathname);
    switch (at.type) {
      case 'redirect': return null;
      case 'home': return home(search);
      case 'song': return song(at.id);
      case 'artist': return artist(at.id);
      case 'story': return story(at.slug, at.path);
      case 'page': return fixed(at.path);
      default: return notFound();
    }
  }

  async function resolve(pathname, search) {
    try {
      return await within(build(pathname, search), timeoutMs);
    } catch (err) {
      console.error('Page text unavailable:', err.code || 'error');
      return null;
    }
  }

  // Every address worth listing, as XML.
  async function writeSitemap() {
    const urls = (await data.sitemapPaths(db)).map((p) => `<url><loc>${html.esc(origin + p)}</loc></url>`).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  }
  const keptSitemap = kept(writeSitemap, 'Sitemap', ttlMs, now);
  const sitemap = () => keptSitemap().catch(() => null); // null: there has never been a good copy

  const robots = () => `User-agent: *\nDisallow:\n\nSitemap: ${origin}/sitemap.xml\n`;

  return { resolve, sitemap, robots };
}

module.exports = { createPageResolver };
