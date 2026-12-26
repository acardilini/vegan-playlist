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

function createPageResolver({ db, origin, timeoutMs = 2000, ttlMs = HOUR, now = Date.now, data = require('./pageData') }) {
  let index = null; // { until, value }
  let reading = null;

  // Read once and shared; the last good copy is kept when a refresh fails.
  function listIndex() {
    if (index && now() < index.until) return Promise.resolve(index.value);
    reading ??= data.listIndex(db)
      .then((value) => { index = { until: now() + ttlMs, value }; return value; })
      .catch((err) => {
        if (!index) throw err;
        console.error('Page list not refreshed:', err.code || 'error');
        index = { until: now() + RETRY, value: index.value };
        return index.value;
      })
      .finally(() => { reading = null; });
    return reading;
  }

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
    const pages = await listIndex();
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
      case 'page': {
        const { name, description, noindex } = words.pages[at.path];
        return ok({ title: withSite(name), description, canonical: origin + at.path, noindex });
      }
      default: return notFound();
    }
  }

  async function resolve(pathname, search) {
    let timer;
    const tooSlow = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'PAGE_TIMEOUT' })), timeoutMs);
    });
    try {
      return await Promise.race([build(pathname, search), tooSlow]);
    } catch (err) {
      console.error('Page text unavailable:', err.code || 'error');
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  let map = null; // { until, xml }
  let mapping = null;

  // Every address worth listing, as XML; null when there has never been a good copy.
  function sitemap() {
    if (map && now() < map.until) return Promise.resolve(map.xml);
    mapping ??= data.sitemapPaths(db)
      .then((paths) => {
        const urls = paths.map((p) => `<url><loc>${html.esc(origin + p)}</loc></url>`).join('\n');
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
        map = { until: now() + ttlMs, xml };
        return xml;
      })
      .catch((err) => {
        console.error('Sitemap not built:', err.code || 'error');
        if (!map) return null;
        map = { until: now() + RETRY, xml: map.xml };
        return map.xml;
      })
      .finally(() => { mapping = null; });
    return mapping;
  }

  const robots = () => `User-agent: *\nDisallow:\n\nSitemap: ${origin}/sitemap.xml\n`;

  return { resolve, sitemap, robots };
}

module.exports = { createPageResolver };
