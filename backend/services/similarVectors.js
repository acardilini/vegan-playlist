// The vectors behind "You might also like", held in the web server. The database used to multiply out every vector for
// every song page (15 to 20 s on the hosted database, sometimes past its statement limit); the same sum takes a few
// milliseconds here. Only numbers are held: which songs may be shown is still asked of the database on every request
// (explore.similarByEmbedding). Read-only. Column names come from the SIMILARITY registry, never from a request.
const PAGE = 250; // rows per load statement, so that no statement comes near the web role's time limit

const held = new WeakMap(); // db -> Map(column -> { version, vectors: Promise<Map(songId -> unit vector)> })

// Changes when a row of the table is added, removed or rewritten (xmin is the transaction that wrote a row), so a new
// analysis run or a restored snapshot is picked up by the next request.
async function tableVersion(db) {
  const r = await db.query(
    `SELECT count(*)::text || ':' || COALESCE(sum(xmin::text::bigint), 0)::text AS v FROM song_embeddings`);
  return r.rows[0].v;
}

// Scaled to length 1, so that a dot product is the cosine. null for a vector that cannot be compared.
function unit(values, dims) {
  if (!Array.isArray(values) || values.length !== dims) return null;
  const v = Float32Array.from(values);
  let sum = 0;
  for (const x of v) sum += x * x;
  if (!(sum > 0)) return null;
  const length = Math.sqrt(sum);
  for (let i = 0; i < v.length; i++) v[i] /= length;
  return v;
}

async function load(db, { column, dims }) {
  const vectors = new Map();
  let after = 0;
  for (;;) {
    const r = await db.query(
      `SELECT song_id, ${column}::real[] AS v FROM song_embeddings
        WHERE song_id > $1 AND array_length(${column}, 1) = ${dims}
        ORDER BY song_id LIMIT $2`, [after, PAGE]);
    for (const row of r.rows) {
      const v = unit(row.v, dims);
      if (v) vectors.set(row.song_id, v);
    }
    if (r.rows.length < PAGE) return vectors;
    after = r.rows[r.rows.length - 1].song_id;
  }
}

async function vectorsFor(db, entry) {
  const version = await tableVersion(db);
  let columns = held.get(db);
  if (!columns) held.set(db, (columns = new Map()));
  let current = columns.get(entry.column);
  if (!current || current.version !== version) {
    current = { version, vectors: load(db, entry) }; // requests arriving meanwhile wait on the same load
    columns.set(entry.column, current);
    const mine = current;
    mine.vectors.catch(() => { if (columns.get(entry.column) === mine) columns.delete(entry.column); });
  }
  return current.vectors;
}

// Every other song id, most alike first (cosine; equal scores by id). Empty when the song has no usable vector.
async function rankBySimilarity(db, songId, entry) {
  const vectors = await vectorsFor(db, entry);
  const target = vectors.get(songId);
  if (!target) return [];
  const scored = [];
  for (const [id, v] of vectors) {
    if (id === songId) continue;
    let score = 0;
    for (let i = 0; i < v.length; i++) score += v[i] * target[i];
    scored.push([id, score]);
  }
  return scored.sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([id]) => id);
}

// Loads ahead of the first visitor (server start).
async function warm(db, entries) {
  for (const entry of entries) await vectorsFor(db, entry);
}

module.exports = { rankBySimilarity, warm };
