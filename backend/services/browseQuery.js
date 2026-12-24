// The one place that turns a visitor's browse filters into the live-songs WHERE clause and the extra joins it needs.
// /search (a page of results) and /search/export (every match) both use it, so the two can never disagree about
// which songs match.
const browse = require('./browseFilters');
const genres_svc = require('./genres');
const analysis = require('./analysis');
const audioAnalysis = require('./audioAnalysis');

// `query` is req.query. Returns:
//   whereClause  'WHERE s.status = ... AND ...' (always starts with the live gate)
//   params       the positional parameters for it ($1 ...)
//   nextIndex    the next free $n, for a caller that adds LIMIT / OFFSET
//   extraJoins   the joins the filters need, on top of the fixed `songs s`, `albums al`, `song_artists sart` and
//                `artists a` that both routes always include
//   filtered     true when the search text or any filter narrows the results
function liveSearchParts(query) {
  const bw = browse.buildWhere(query, { startIndex: 1 });
  const where = [`s.status = 'included' AND s.published = true`, ...bw.where];
  const effectiveGenreJoin = bw.joins.effectiveGenre ? genres_svc.EFFECTIVE_GENRE_JOIN : '';
  const facetJoin = [
    bw.joins.analysis ? `JOIN ${analysis.LATEST_ANALYSIS} sa ON sa.song_id = s.id` : '',
    bw.joins.scalarAnalysis ? `JOIN ${analysis.LATEST_ANALYSIS} sca ON sca.song_id = s.id` : '',
    bw.joins.audio ? `JOIN ${audioAnalysis.LATEST_AUDIO} sau ON sau.song_id = s.id` : '',
  ].filter(Boolean).join(' ');
  return {
    whereClause: `WHERE ${where.join(' AND ')}`,
    params: [...bw.params],
    nextIndex: bw.nextIndex,
    extraJoins: `${effectiveGenreJoin} ${facetJoin}`,
    filtered: bw.where.length > 0,
  };
}

module.exports = { liveSearchParts };
