// The two read-only public routes behind "My playlist". Each song row is `{id, title, artists: string[], youtube_id}`.
// Nothing about the visitor is sent except the ids or filters they are asking about.

// The live songs among `ids` (at most 300), in the order given. Songs that are no longer public are simply absent.
export async function fetchSongsByIds(ids) {
  const res = await fetch(`/api/spotify/songs/by-ids?ids=${ids.join(',')}`);
  if (!res.ok) throw new Error(`by-ids failed: ${res.status}`);
  const data = await res.json();
  return Array.isArray(data.songs) ? data.songs : [];
}

// Every song a browse search matches. `query` is the search's serialized filters without page or limit.
export async function fetchSearchExport(query) {
  const res = await fetch(`/api/spotify/search/export?${query}`);
  if (!res.ok) throw new Error(`export failed: ${res.status}`);
  const data = await res.json();
  return { total: Number(data.total) || 0, songs: Array.isArray(data.songs) ? data.songs : [] };
}
