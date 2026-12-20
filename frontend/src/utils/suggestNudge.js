// The one quiet link to the Suggest page that sits in the footer of every page (a song or artist page also has its own
// "Spotted a mistake?" link). One place for the wording so the curator can edit it in one file. A Map, so an inherited key
// such as "constructor" is never a context.
const NUDGES = new Map([
  ['footer', { link: 'Feedback on this page', to: '/suggest' }],
]);

export function nudgeFor(context) {
  return NUDGES.get(context) || null;
}
