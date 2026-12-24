// The Country filter's counts for /browse-facets: songs per confirmed artist country under every other filter, and how
// many of those songs have no country yet. Only real country names are listed ('International' is not a place).
const { COUNTRY_NAMES, isCountryName } = require('../utils/countryNames');
const { unpackConstraint } = require('./facetSql');

async function countryFacets(db, constraint) {
  const { joinSql, whereSql, params } = unpackConstraint(constraint);
  const from = `FROM songs s${joinSql}`;
  const where = `WHERE s.status = 'included' AND s.published = true${whereSql}`;
  const [perCountry, without] = await Promise.all([
    db.query(`SELECT ca.country AS value, COUNT(DISTINCT s.id)::int AS count ${from}
      JOIN song_artists csa ON csa.song_id = s.id JOIN artists ca ON ca.id = csa.artist_id
      ${where} AND ca.country IS NOT NULL
      GROUP BY ca.country ORDER BY count DESC, value ASC`, params),
    db.query(`SELECT COUNT(DISTINCT s.id)::int AS n ${from} ${where}
      AND NOT EXISTS (SELECT 1 FROM song_artists csa JOIN artists ca ON ca.id = csa.artist_id
        WHERE csa.song_id = s.id AND ca.country = ANY($${params.length + 1}::text[]))`, [...params, COUNTRY_NAMES]),
  ]);
  return {
    countries: perCountry.rows.filter((r) => isCountryName(r.value)),
    no_country: without.rows[0].n,
  };
}

module.exports = { countryFacets };
