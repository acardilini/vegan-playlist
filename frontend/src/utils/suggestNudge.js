// The quiet "tell us" lines that point to the Suggest page from pages other than a song or an artist. One place for the
// wording so the curator can edit it in one file. A Map, so an inherited key such as "constructor" is never a context.
const NUDGES = new Map([
  ['footer', { lead: 'Know a song we are missing?', link: 'Suggest it', to: '/suggest?kind=new_song' }],
  ['explore', { lead: 'Spotted something wrong in the data, or a song missing?', link: 'Tell us', to: '/suggest' }],
  ['stories', { lead: 'Think we got something wrong, or have a song for a story?', link: 'Tell us', to: '/suggest' }],
]);

export function nudgeFor(context) {
  return NUDGES.get(context) || null;
}
