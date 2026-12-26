// Pure model for the artist page's playlist songs and the "Check songs" answer. No DOM here, so node --test covers it.
export const SONGS_SHOWN = 5;
export const visibleSongs = (songs, all) => (all ? songs : songs.slice(0, SONGS_SHOWN));
export const releaseLine = (song) => [song.release, song.year].filter(Boolean).join(', ');
