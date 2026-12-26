// The Country filter's counts for /browse-facets: songs per confirmed artist country, and how many songs have no
// country yet. Only real country names are listed ('International' is not a place). The rows are read over every live
// song (services/facetIndex holds them); counting takes the test of which songs the other filters allow.
const { COUNTRY_NAMES, isCountryName } = require('../utils/countryNames');

const LIVE = `s.status = 'included' AND s.published = true`;

async function countryRows(db) {
  const [perCountry, without] = await Promise.all([
    db.query(`SELECT DISTINCT s.id AS song_id, ca.country AS value FROM songs s
      JOIN song_artists csa ON csa.song_id = s.id JOIN artists ca ON ca.id = csa.artist_id
      WHERE ${LIVE} AND ca.country IS NOT NULL
      ORDER BY value ASC`),
    db.query(`SELECT s.id AS song_id FROM songs s WHERE ${LIVE}
      AND NOT EXISTS (SELECT 1 FROM song_artists csa JOIN artists ca ON ca.id = csa.artist_id
        WHERE csa.song_id = s.id AND ca.country = ANY($1::text[]))`, [COUNTRY_NAMES]),
  ]);
  return { pairs: perCountry.rows, without: without.rows };
}

// Most songs first; equal counts keep the database's alphabetical order (the pairs arrive in it).
function countCountries({ pairs, without }, allows) {
  const counts = new Map();
  for (const { song_id, value } of pairs) if (allows(song_id)) counts.set(value, (counts.get(value) || 0) + 1);
  return {
    countries: [...counts].map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count).filter((r) => isCountryName(r.value)),
    no_country: without.filter((r) => allows(r.song_id)).length,
  };
}

module.exports = { countryRows, countCountries };
