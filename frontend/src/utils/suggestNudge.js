// The one quiet link to the Suggest page that sits in the footer of every page. On a song or artist page it opens the form
// about that song or artist (those pages also have their own "Tell us" button). One place for the wording so the curator
// can edit it in one file. A Map, so an inherited key such as "constructor" is never a context.
const NUDGES = new Map([
  ['footer', { link: 'Feedback on this page', to: '/suggest' }],
]);

// Anchored at the start so an admin address such as /admin/artist/12 is not taken for the public artist page.
const SONG_OR_ARTIST = /^\/(song|artist)\/([1-9]\d*)\/?$/;

export function nudgeFor(context, pathname = '') {
  const nudge = NUDGES.get(context);
  if (!nudge) return null;
  const page = SONG_OR_ARTIST.exec(pathname);
  return page && Number.isSafeInteger(Number(page[2])) ? { ...nudge, to: `/suggest?${page[1]}=${page[2]}` } : nudge;
}
