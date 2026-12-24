const { test } = require('node:test');
const assert = require('node:assert');
const b = require('../services/browseFilters');
const genres = require('../services/genres');

// Pure-function tests — no DB, no sentinel.

test('buildWhere with no filters is empty', () => {
  const r = b.buildWhere({});
  assert.deepEqual(r.where, []);
  assert.deepEqual(r.params, []);
  assert.equal(r.nextIndex, 1);
  assert.deepEqual(r.joins, { albums: false, artists: false, effectiveGenre: false, analysis: false, scalarAnalysis: false, audio: false });
});

test('buildWhere text search sets albums+artists joins and one param', () => {
  const r = b.buildWhere({ q: 'vegan' });
  assert.equal(r.params.length, 1);
  assert.equal(r.params[0], '%vegan%');
  assert.ok(r.joins.albums && r.joins.artists);
  assert.ok(r.where[0].includes('a.name') && r.where[0].includes('al.name'));
});

test('buildWhere genre sets effectiveGenre join and uses the shared clause', () => {
  const r = b.buildWhere({ genres: ['metalcore'] });
  assert.ok(r.joins.effectiveGenre);
  assert.ok(r.where.some(c => c.includes(genres.EFFECTIVE_GENRE_EXPR)));
});

test('buildWhere exclude omits that group but keeps others', () => {
  const r = b.buildWhere({ genres: ['metalcore'], lengths: ['short'] }, { exclude: 'genre' });
  assert.ok(!r.joins.effectiveGenre, 'genre group excluded');
  assert.ok(r.where.some(c => c.includes('duration_ms')), 'length kept');
});

test('buildWhere analysis facets set analysis join and AND clauses', () => {
  const r = b.buildWhere({ themes: ['killing'], targets: ['cows'] });
  assert.ok(r.joins.analysis);
  assert.equal(r.where.filter(c => c.includes('@>')).length, 2);
});

test('buildWhere numbers params from startIndex', () => {
  const r = b.buildWhere({ q: 'x', languages: ['English'] }, { startIndex: 2 });
  // q -> $2, language -> $3
  assert.ok(r.where[0].includes('$2'));
  assert.ok(r.where.some(c => c.includes('$3')));
  assert.equal(r.nextIndex, 4);
});

test('language filter uses array overlap so a bilingual song matches either language', () => {
  const r = b.buildWhere({ languages: ['English', 'Portuguese'] });
  const clause = r.where.find(c => c.includes('s.language'));
  assert.ok(clause, 'a language clause is emitted');
  assert.ok(clause.includes('&&'), 'overlap operator, not = ANY');
  assert.ok(clause.includes('::text[]'), 'parameter is cast to text[]');
  assert.deepEqual(r.params[0], ['English', 'Portuguese']);
});

test('joinSql emits only the needed joins', () => {
  assert.equal(b.joinSql({ albums: false, artists: false, effectiveGenre: false, analysis: false }), '');
  assert.ok(b.joinSql({ albums: true }).includes('LEFT JOIN albums'));
  assert.ok(b.joinSql({ effectiveGenre: true }).includes('LATERAL'));
  assert.ok(b.joinSql({ analysis: true }).includes('DISTINCT ON (song_id)') && b.joinSql({ analysis: true }).includes(') sa ON sa.song_id = s.id'));
});

test('buildWhere scalar components set the scalar join and one clause each', () => {
  const r = b.buildWhere({ perspective: ['CRITIC_PHILOSOPHER'], emotions: ['OUTRAGE'] });
  assert.ok(r.joins.scalarAnalysis);
  assert.ok(!r.joins.analysis, 'code-tier join not needed for scalar filters');
  assert.ok(r.where.includes('sca.perspective = ANY($1::text[])'));
  assert.ok(r.where.includes('sca.emotions && $2::text[]'));
  assert.equal(r.nextIndex, 3);
});

test('buildWhere excludes one scalar component but keeps its siblings', () => {
  const r = b.buildWhere(
    { perspective: ['CRITIC_PHILOSOPHER'], clarity: ['CONTEXTUAL'] },
    { exclude: 'scalar:perspective' });
  assert.ok(!r.where.some(c => c.includes('sca.perspective')), 'own group excluded');
  assert.ok(r.where.some(c => c.includes('sca.clarity')), 'sibling kept');
  assert.ok(r.joins.scalarAnalysis);
});

test('buildWhere scalar params continue the shared index sequence', () => {
  const r = b.buildWhere({ q: 'x', perspective: ['CRITIC_PHILOSOPHER'] });
  assert.ok(r.where[0].includes('$1'), 'q takes $1');
  assert.ok(r.where.some(c => c.includes('sca.perspective = ANY($2::text[])')));
  assert.equal(r.nextIndex, 3);
});

test('joinSql emits the scalar-tier join under a distinct alias', () => {
  const s = b.joinSql({ analysis: true, scalarAnalysis: true });
  assert.ok(s.includes(') sa ON sa.song_id = s.id'), 'code tier keeps alias sa');
  assert.ok(s.includes(') sca ON sca.song_id = s.id'), 'scalar tier uses alias sca');
});

test('buildWhere scalar clauses respect a non-1 startIndex', () => {
  const r = b.buildWhere({ themes: ['killing'], perspective: ['CRITIC_PHILOSOPHER'] },
                         { exclude: 'analysis', startIndex: 2 });
  assert.ok(r.where.some(c => c.includes('sca.perspective = ANY($2::text[])')));
  assert.equal(r.nextIndex, 3);
});

test('buildOrderBy: field defaults', () => {
  assert.equal(b.buildOrderBy('title'), 'ORDER BY s.title ASC');
  assert.equal(b.buildOrderBy('artist'), 'ORDER BY MIN(a.name) ASC, s.title ASC');
  assert.equal(b.buildOrderBy('year'), 'ORDER BY al.release_date DESC NULLS LAST, s.title ASC');
  assert.equal(b.buildOrderBy('date_added'),
    'ORDER BY COALESCE(s.playlist_added_at, s.date_added) DESC NULLS LAST, s.title ASC');
});

test('buildOrderBy: explicit direction flips the primary column', () => {
  assert.equal(b.buildOrderBy('title', 'desc'), 'ORDER BY s.title DESC');
  assert.equal(b.buildOrderBy('year', 'asc'), 'ORDER BY al.release_date ASC NULLS LAST, s.title ASC');
  assert.equal(b.buildOrderBy('date_added', 'asc'),
    'ORDER BY COALESCE(s.playlist_added_at, s.date_added) ASC NULLS LAST, s.title ASC');
});

test('buildOrderBy: unknown field falls back to popularity; bogus dir uses field default', () => {
  assert.equal(b.buildOrderBy('popularity'), 'ORDER BY s.popularity DESC, s.title ASC');
  assert.equal(b.buildOrderBy('nonsense'), 'ORDER BY s.popularity DESC, s.title ASC');
  assert.equal(b.buildOrderBy('title', 'sideways'), 'ORDER BY s.title ASC');
});

test('joinSql routes analysis joins through the latest-pass subquery, not a model constant', () => {
  const sql = b.joinSql({ analysis: true, scalarAnalysis: true });
  assert.ok(sql.includes('DISTINCT ON (song_id)'), 'uses the LATEST_ANALYSIS subquery');
  assert.ok(!/model_used\s*=/.test(sql), 'no hard-coded model filter remains');
});

test('buildWhere audio dimensions use their own join: && for multi-value, = ANY for single-value', () => {
  const r = b.buildWhere({
    musical_mood: ['DARK_OMINOUS', 'URGENT_TENSE'],
    sonic_intensity: 'HEAVY_INTENSE',
  });
  assert.ok(r.joins.audio, 'audio filters add the audio join');
  assert.ok(!r.joins.scalarAnalysis && !r.joins.analysis, 'and no lyric-analysis join');
  assert.ok(r.where.includes('sau.musical_mood && $1::text[]'));
  assert.ok(r.where.includes('sau.sonic_intensity = ANY($2::text[])'));
  assert.deepEqual(r.params[0], ['DARK_OMINOUS', 'URGENT_TENSE']);
  assert.deepEqual(r.params[1], ['HEAVY_INTENSE']);
});

test('buildWhere drops invented codes, hidden codes and the retired Sound keys', () => {
  const r = b.buildWhere({
    musical_mood: ['NOT_A_REAL_CODE'], audio_samples: ['NONE'],
    sonic_energy: ['EXPLOSIVE'], emotional_mood: ['DARK'], vocal_delivery: ['SPOKEN'],
  });
  assert.deepEqual(r.where, []);
  assert.equal(r.joins.audio, false);
});

test('buildWhere gates the audio_samples filter on the curator approval', () => {
  const r = b.buildWhere({ audio_samples: ['ANIMAL_SLAUGHTER_SFX'] });
  assert.equal(r.where.length, 1);
  assert.match(r.where[0], /sau\.audio_samples && \$1::text\[\]/);
  assert.match(r.where[0], /s\.show_audio_samples IS TRUE/);
  assert.ok(r.joins.audio);
});

test('buildWhere tempo bounds are integers on the audio row and always applied', () => {
  const r = b.buildWhere({ tempo_from: '100', tempo_to: '140' }, { exclude: 'audio:musical_mood' });
  assert.ok(r.joins.audio);
  assert.deepEqual(r.where, ['sau.tempo_bpm >= $1', 'sau.tempo_bpm <= $2']);
  assert.deepEqual(r.params, [100, 140], 'parsed as integers, not strings');
  assert.equal(r.nextIndex, 3);
});

test('buildWhere exclude omits one audio group but keeps its siblings', () => {
  const r = b.buildWhere(
    { musical_mood: ['DARK_OMINOUS'], vocal_style: ['SPOKEN_WORD'] },
    { exclude: 'audio:musical_mood' });
  assert.ok(!r.where.some(c => c.includes('musical_mood')), 'own group excluded');
  assert.ok(r.where.some(c => c.includes('vocal_style')), 'sibling kept');
});

test('buildWhere ignores a non-numeric tempo bound instead of binding NaN', () => {
  const r = b.buildWhere({ tempo_from: 'abc', tempo_to: '' });
  assert.deepEqual(r.where, [], 'no clause emitted');
  assert.deepEqual(r.params, []);
  assert.equal(r.joins.audio, false, 'and no join is forced');
  const mixed = b.buildWhere({ tempo_from: 'abc', tempo_to: '140' });
  assert.deepEqual(mixed.where, ['sau.tempo_bpm <= $1']);
  assert.deepEqual(mixed.params, [140]);
});

test('buildWhere numbers audio params after the scalar ones', () => {
  const r = b.buildWhere({ perspective: ['CRITIC_PHILOSOPHER'], sonic_intensity: ['HEAVY_INTENSE'] });
  assert.ok(r.where.includes('sca.perspective = ANY($1::text[])'));
  assert.ok(r.where.includes('sau.sonic_intensity = ANY($2::text[])'));
  assert.equal(r.nextIndex, 3);
});

test('joinSql emits the audio join under its own alias from the latest-OK-row subquery', () => {
  const s = b.joinSql({ audio: true });
  assert.ok(s.includes(') sau ON sau.song_id = s.id'));
  assert.ok(s.includes("audio_status = 'OK'"), 'only usable rows');
  assert.equal(b.joinSql({ audio: false }), '');
});

test('countries match any credited artist from any of the chosen countries', () => {
  const r = b.buildWhere({ countries: ['Iceland', 'Fiji'] });
  const clause = r.where.find(c => c.includes('.country'));
  assert.ok(clause, 'a country clause is emitted');
  assert.ok(clause.startsWith('EXISTS'), 'a song with several artists is matched once');
  assert.ok(clause.includes('ANY($1::text[])'));
  assert.deepEqual(r.params, [['Iceland', 'Fiji']]);
  assert.equal(r.nextIndex, 2);
});

test('a single country and a non-text value are handled', () => {
  assert.deepEqual(b.buildWhere({ countries: 'Iceland' }).params, [['Iceland']]);
  assert.deepEqual(b.buildWhere({ countries: [{ a: 'b' }] }).where, []);
});

test('the country group can be excluded for its own counts', () => {
  assert.deepEqual(b.buildWhere({ countries: ['Iceland'] }, { exclude: 'country' }).where, []);
});
