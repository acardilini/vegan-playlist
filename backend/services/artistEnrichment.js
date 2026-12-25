// Artist enrichment review (piece 2). The analysis project stages one proposal per artist in
// artist_enrichment_proposals; this service only ever READS that table. The curator's decisions live in the web-owned
// artist_enrichment_review (match decision + finished flag); accepted values are written through the existing single
// writers (see the write side at the bottom).
// The queue predicates live in ONE table below and feed both counts() and list(), so a rail count cannot disagree with its list.
const { coded } = require('./bandCheck/errors');
const { normalizeBandcampOrigin } = require('./bandCheck/bandcamp');
const { linkSuggestions } = require('./artistLinks');
const { getFacts, nameKey, SOURCE_NAMES, saveFacts, addMember, updateMember } = require('./artistFacts');
const { STANCES, update: updateArtist } = require('./artists');
const { COUNTRY_CHOICES, isCountryName, isCountryChoice } = require('../utils/countryNames');

const QUEUES = [
  { key: 'enr-review', label: 'To review' },
  { key: 'enr-match', label: 'Match to approve' },
  { key: 'enr-dupes', label: 'Possible duplicates' },
  { key: 'enr-done', label: 'Done' },
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SOURCES = new Set(SOURCE_NAMES);
const LOCKABLE = new Set(['MusicBrainz', 'Wikidata']);
const mbUrl = (id) => (typeof id === 'string' && UUID.test(id) ? `https://musicbrainz.org/artist/${id.toLowerCase()}` : null);
const lowerId = (id) => (id ? String(id).toLowerCase() : null);

// ---- pure rules ----------------------------------------------------------------------------------------------------

// The state of the proposed MusicBrainz match. It follows the identity stored NOW, not the decision history: only the
// proposed id being the stored one makes it approved, so clearing or replacing the id under Links locks its rows again.
// A decision about a different id than the one now proposed is ignored.
function matchState(proposal, review, storedMbid) {
  const proposed = lowerId(proposal && proposal.proposed_musicbrainz_id);
  if (!proposed) return 'none';
  const stored = lowerId(storedMbid);
  if (stored === proposed) return 'approved';
  const decided = review && review.match_decision && lowerId(review.matched_mbid) === proposed ? review.match_decision : null;
  if (decided === 'rejected') return 'rejected';
  // An earlier approval whose id is no longer stored, a different id stored now, or an EXISTING match (the stored id the
  // analysis started from) that is not the stored one: the curator decides again.
  if (decided === 'approved' || stored || proposal.mbid_match_method === 'EXISTING') return 'needs-approval';
  if (proposal.mbid_confidence === 'EXACT_ID') return 'pretrusted';
  return 'needs-approval'; // HIGH, and an unknown confidence treated as the cautious case
}

// A fact from MusicBrainz or Wikidata rides on the match: it stays locked until the match is trusted.
const isLocked = (source, state) => LOCKABLE.has(source) && state !== 'pretrusted' && state !== 'approved';

// proposal.conflict_fields = the keys of field_conflicts other than the second-pass verdict, read in SQL so no candidate text
// leaves the database.
function buildWarnings({ proposal, stored, catalogue, proposedMembers, sharedWith, wrongId = false }) {
  const w = [];
  // A fact whose sources disagree is never filled in bulk (a warned row is skipped by Accept all); the per-row Accept stays.
  const flagged = new Set(Array.isArray(proposal.conflict_fields) ? proposal.conflict_fields : []);
  for (const { field, prefix } of FIELDS) {
    if (proposal[`proposed_${field}`] == null) continue;
    if (flagged.has(field) || proposal[`${prefix}_confidence`] === 'CONFLICT') {
      w.push({ field, text: 'The analysis found sources that disagree about this fact. Check it before accepting.' });
    }
  }
  const last = proposal.proposed_last_release_year, disb = proposal.proposed_disbanded_year, formed = proposal.proposed_formed_year;
  if (last != null && catalogue.last_year != null && last < catalogue.last_year) {
    w.push({ field: 'last_release_year', text: `Proposed last release ${last} is earlier than the catalogue's latest album (${catalogue.last_year})` });
  }
  const lastRef = last != null ? last : stored.last_release_year;
  if (disb != null && lastRef != null && disb < lastRef) {
    w.push({ field: 'disbanded_year', text: `Proposed disbanded year ${disb} is earlier than the ${last != null ? 'proposed' : 'stored'} last release (${lastRef})` });
  }
  const first = proposal.proposed_first_release_year;
  if (first != null && catalogue.first_year != null && first > catalogue.first_year) {
    w.push({ field: 'first_release_year', text: `Proposed first release ${first} is later than the catalogue's earliest album (${catalogue.first_year})` });
  }
  if (formed != null && catalogue.first_year != null && formed > catalogue.first_year) {
    w.push({ field: 'formed_year', text: `Proposed formed year ${formed} is later than the catalogue's earliest album (${catalogue.first_year})` });
  }
  if (proposal.artist_type === 'Person' && proposedMembers.length) {
    w.push({ field: 'members', text: `MusicBrainz lists this artist as a Person, but ${proposedMembers.length} member${proposedMembers.length === 1 ? ' is' : 's are'} proposed` });
  }
  if (sharedWith.length) {
    w.push({ field: 'match', text: `This MusicBrainz id is also proposed for or stored on: ${sharedWith.map((s) => s.name).join(', ')}` });
  }
  if (wrongId) {
    w.push({ field: 'match', text: 'A later check found this MusicBrainz id belongs to a different act than this artist, so the match and its MusicBrainz facts may describe someone else. Check the match before approving.' });
  }
  return w;
}

// proposed_members entries the analysis wrote; anything without a name, a true/false status and a known source is dropped.
function cleanMembers(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [], seen = new Set();
  for (const m of raw) {
    if (!m || typeof m !== 'object' || typeof m.name !== 'string' || !m.name.trim()) continue;
    if (typeof m.is_current !== 'boolean' || !SOURCES.has(m.source)) continue;
    const k = nameKey(m.name);
    if (seen.has(k)) continue;
    seen.add(k);
    const role = typeof m.role === 'string' && m.role.trim() && m.role.trim().length <= 80 ? m.role.trim() : null; // same limit as artist_members.role
    out.push({ name: m.name.trim(), is_current: m.is_current, source: m.source, role }); // the proposed vegan flag never passes through
  }
  return out;
}

const HINT_CONFIDENCE = new Set(['HIGH', 'MEDIUM', 'LOW']);
const httpUrl = (v) => {
  if (typeof v !== 'string') return null;
  try { const u = new URL(v.trim()); return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null; } catch { return null; }
};
// A staged member the analysis marked vegan with an http(s) evidence link becomes a hint: the curator opens the link and
// decides. Only the link and the confidence leave here; the staged vegan flag itself is never returned, so nothing can tick
// artist_members.vegan for the curator.
function cleanHints(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [], seen = new Set();
  for (const m of raw) {
    if (!m || typeof m !== 'object' || typeof m.name !== 'string' || !m.name.trim() || m.vegan !== true) continue;
    const url = httpUrl(m.vegan_evidence_url);
    const k = nameKey(m.name);
    if (!url || seen.has(k)) continue;
    seen.add(k);
    out.push({ name: m.name.trim(), url, confidence: HINT_CONFIDENCE.has(m.vegan_confidence) ? m.vegan_confidence : null });
  }
  return out;
}

// ---- Story (bio, advocacy notes, stance, evidence): read-only suggestions; the curator's click writes them (acceptStory) ----
const MAX_EVIDENCE = 20, CLAIM_MAX = 400, SNIPPET_MAX = 600;
const clip = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
// The staged evidence as [{url, claim, snippet}]: snippet rows first, then any bare url. Only real http(s) sources (a staged
// link can be a search placeholder), deduplicated, text trimmed, at most MAX_EVIDENCE rows. Never throws on malformed input.
function cleanEvidence(snippets, urls) {
  const out = [], seen = new Set();
  const add = (rawUrl, claim, snippet) => {
    const url = httpUrl(rawUrl);
    if (!url || /placeholder/i.test(url) || seen.has(url) || out.length >= MAX_EVIDENCE) return;
    seen.add(url);
    out.push({ url, claim: clip(claim, CLAIM_MAX), snippet: clip(snippet, SNIPPET_MAX) });
  };
  if (Array.isArray(snippets)) for (const s of snippets) if (s && typeof s === 'object') add(s.url, s.claim, s.snippet);
  if (Array.isArray(urls)) for (const u of urls) add(u, null, null);
  return out;
}

const STANCE_SET = new Set(STANCES);
const trimmed = (v) => (typeof v === 'string' ? v.trim() : '');
// The story block of getReview. A staged text or stance is offered only when it is non-empty and differs from what is
// stored (so the page shows a "Suggested by the analysis" block only when there is something to take); a staged stance
// outside the six (the table also holds UNVERIFIED) or NOT_SEARCHED is no suggestion. Evidence is always returned.
function buildStory(proposal, stored) {
  const offer = (staged, current) => { const s = trimmed(staged); return s && s !== trimmed(current) ? s : null; };
  const staged = proposal.artist_vegan_stance;
  const stance = typeof staged === 'string' && STANCE_SET.has(staged) && staged !== 'NOT_SEARCHED' && staged !== stored.vegan_stance ? staged : null;
  return {
    bio: offer(proposal.proposed_bio, stored.bio),
    advocacy_notes: offer(proposal.proposed_vegan_notes, stored.vegan_advocacy_notes),
    stance,
    stance_confidence: stance && typeof proposal.advocacy_confidence === 'string' ? proposal.advocacy_confidence : null,
    evidence: cleanEvidence(proposal.evidence_snippets, proposal.evidence_urls),
    // The analysis could not tie the offered summary to a source (bio_grounded = false; unknown is not flagged).
    bio_ungrounded: !!offer(proposal.proposed_bio, stored.bio) && proposal.bio_grounded === false,
  };
}

const FIELDS = [
  { field: 'country', label: 'Country', prefix: 'country' },
  { field: 'formed_year', label: 'Formed', prefix: 'formed' },
  { field: 'disbanded_year', label: 'Disbanded', prefix: 'disbanded' },
  { field: 'first_release_year', label: 'First release', prefix: 'first_release' },
  { field: 'last_release_year', label: 'Last release', prefix: 'last_release' },
];

function linkFor(source, proposal) {
  if (source === 'MusicBrainz') return mbUrl(proposal.proposed_musicbrainz_id);
  if (source === 'Bandcamp') return normalizeBandcampOrigin(proposal.proposed_bandcamp_url);
  return null;
}

// `overridable`: a locked COUNTRY the curator may still accept by hand, one row at a time, while the match only waits for
// approval (a shared id included). Accepting it never approves the match or writes an identity. It stays locked when the
// curator rejected the match or the analysis said the id belongs to another act: that country is probably wrong.
function buildFields(proposal, stored, state, wrongId = false) {
  const out = [];
  for (const { field, label, prefix } of FIELDS) {
    let proposed = proposal[`proposed_${field}`];
    const source = proposal[`${prefix}_source`];
    if (proposed === null || proposed === undefined || !SOURCES.has(source)) continue;
    if (typeof proposed === 'string') { proposed = proposed.trim(); if (!proposed) continue; }
    const current = stored[field] === undefined ? null : stored[field];
    if (proposed === current) continue;
    out.push({ field, label, current, proposed, source, confidence: proposal[`${prefix}_confidence`] || null,
      link: linkFor(source, proposal), locked: isLocked(source, state),
      overridable: field === 'country' && isLocked(source, state) && state === 'needs-approval' && !wrongId });
  }
  return out;
}

// Same rule as artistFacts.proposeFromMusicBrainz: new names, status changes and a role for a member with none, never a delete
// and never a replacement of a role that is already stored.
function buildMembers(proposedMembers, storedMembers, state) {
  const byKey = new Map(storedMembers.map((m) => [nameKey(m.name), m]));
  const out = [];
  for (const m of proposedMembers) {
    const have = byKey.get(nameKey(m.name));
    const base = { name: m.name, is_current: m.is_current, source: m.source, role: m.role || null };
    const existing = have ? { id: have.id, is_current: have.is_current, vegan: have.vegan, role: have.role || null } : null;
    if (!have) out.push({ ...base, change: 'new', existing: null, locked: isLocked(m.source, state) });
    else if (have.is_current !== m.is_current) out.push({ ...base, change: 'status', existing, locked: isLocked(m.source, state) });
    else if (m.role && !have.role) out.push({ ...base, change: 'role', existing, locked: isLocked(m.source, state) });
  }
  return out;
}

// ---- queues --------------------------------------------------------------------------------------------------------
// FROM clause shared by every queue query: artists with a proposal, plus their review row if any.
const FROM = `FROM artists a
  JOIN artist_enrichment_proposals p ON p.artist_id = a.id
  LEFT JOIN artist_enrichment_review r ON r.artist_id = a.id`;

const SRC_LIST = SOURCE_NAMES.map((s) => `'${s.replace(/'/g, "''")}'`).join(',');
const okSource = (col) => `p.${col} IN (${SRC_LIST})`;
const bcOrigin = (expr) => `lower(substring(${expr} from '^https?://([^/?#]+)'))`;

// "Has something to review", in SQL. This is an APPROXIMATION of what getReview shows (e.g. it does not trim text,
// it treats any http(s) host as a Bandcamp origin and it counts brand-new member names and roles for stored members with none, not status changes), so
// an artist in the queue can occasionally open to "nothing to review". The queue errs on the side of showing.
const HAS_SOMETHING = `(
  (p.proposed_musicbrainz_id IS NOT NULL AND p.proposed_musicbrainz_id IS DISTINCT FROM a.musicbrainz_id)
  OR (p.proposed_country IS NOT NULL AND ${okSource('country_source')} AND p.proposed_country IS DISTINCT FROM a.country)
  OR (p.proposed_formed_year IS NOT NULL AND ${okSource('formed_source')} AND p.proposed_formed_year IS DISTINCT FROM a.formed_year)
  OR (p.proposed_disbanded_year IS NOT NULL AND ${okSource('disbanded_source')} AND p.proposed_disbanded_year IS DISTINCT FROM a.disbanded_year)
  OR (p.proposed_first_release_year IS NOT NULL AND ${okSource('first_release_source')} AND p.proposed_first_release_year IS DISTINCT FROM a.first_release_year)
  OR (p.proposed_last_release_year IS NOT NULL AND ${okSource('last_release_source')} AND p.proposed_last_release_year IS DISTINCT FROM a.last_release_year)
  OR (${bcOrigin('p.proposed_bandcamp_url')} LIKE '%.bandcamp.com' AND ${bcOrigin('p.proposed_bandcamp_url')} IS DISTINCT FROM ${bcOrigin('a.bandcamp_url')})
  OR EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p.proposed_members) = 'array' THEN p.proposed_members ELSE '[]'::jsonb END) m
             WHERE jsonb_typeof(m) = 'object' AND COALESCE(btrim(m->>'name'), '') <> ''
               AND NOT EXISTS (SELECT 1 FROM artist_members am WHERE am.artist_id = a.id AND lower(am.name) = lower(btrim(m->>'name'))))
  OR EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p.proposed_members) = 'array' THEN p.proposed_members ELSE '[]'::jsonb END) m
             JOIN artist_members am ON am.artist_id = a.id AND lower(am.name) = lower(btrim(m->>'name'))
             WHERE jsonb_typeof(m) = 'object' AND jsonb_typeof(m->'role') = 'string' AND btrim(m->>'role') <> '' AND length(btrim(m->>'role')) <= 80
               AND COALESCE(btrim(am.role), '') = '')
)`;
const BASE = `(r.finished_at IS NULL AND ${HAS_SOMETHING})`;
// The analysis project's second-pass verdict (field_conflicts.l4c2_resolution.status, status only, never its free text)
// that the proposed MusicBrainz id belongs to a different act. Such a match is never pre-trusted, whatever its confidence.
const WRONG_ID_STATUS = 'WRONG_MBID_IDENTITY_CORRECTED';
const WRONG_ID_SQL = `(p.field_conflicts->'l4c2_resolution'->>'status' IS NOT DISTINCT FROM '${WRONG_ID_STATUS}')`;
// A match waiting for the curator's Approve: matchState's 'needs-approval' in SQL (an id is proposed and not stored, it
// was not rejected, and it is not a pre-trusted EXACT_ID: an earlier approval without the id stored, a different stored
// id or an EXISTING method all need approval again). It does not mirror getReview's downgrade of a shared EXACT_ID id;
// those artists are listed under Possible duplicates instead.
const MATCH_PENDING = `(p.proposed_musicbrainz_id IS NOT NULL
  AND p.proposed_musicbrainz_id IS DISTINCT FROM a.musicbrainz_id
  AND NOT COALESCE(r.match_decision = 'rejected' AND r.matched_mbid = p.proposed_musicbrainz_id, false)
  AND (p.mbid_confidence IS DISTINCT FROM 'EXACT_ID' OR ${WRONG_ID_SQL} OR a.musicbrainz_id IS NOT NULL
       OR p.mbid_match_method IS NOT DISTINCT FROM 'EXISTING'
       OR COALESCE(r.match_decision = 'approved' AND r.matched_mbid = p.proposed_musicbrainz_id, false)))`;
// Another artist proposes or stores the same MusicBrainz id.
const SHARED = `(p.proposed_musicbrainz_id IS NOT NULL AND (
  EXISTS (SELECT 1 FROM artist_enrichment_proposals p2 WHERE p2.proposed_musicbrainz_id = p.proposed_musicbrainz_id AND p2.artist_id <> a.id)
  OR EXISTS (SELECT 1 FROM artists a2 WHERE a2.musicbrainz_id = p.proposed_musicbrainz_id AND a2.id <> a.id)))`;

const PREDICATE = new Map([
  ['enr-review', BASE],
  ['enr-match', `(${BASE} AND ${MATCH_PENDING})`],
  ['enr-dupes', `(${BASE} AND ${SHARED})`],
  ['enr-done', `(r.finished_at IS NOT NULL)`],
]);
const ORDER = {
  'enr-review': 'pending DESC, shared DESC, songs DESC, lower(name), id',
  'enr-match': 'pending DESC, shared DESC, songs DESC, lower(name), id',
  'enr-dupes': 'songs DESC, lower(name), id',
  'enr-done': 'songs DESC, lower(name), id',
};

const like = (s) => String(s).replace(/[\\%_]/g, (c) => '\\' + c);

async function counts(db) {
  const cols = [...PREDICATE].map(([k, p]) => `count(*) FILTER (WHERE ${p})::int AS "${k}"`).join(', ');
  return (await db.query(`SELECT ${cols} ${FROM}`)).rows[0];
}

async function list(db, { queue, q = '', limit = 50, offset = 0 } = {}) {
  const pred = PREDICATE.get(queue);
  if (!pred) throw coded('BAD_INPUT', 'Unknown queue');
  const lim = Math.min(Math.max(parseInt(limit) || 50, 1), 200), off = Math.max(parseInt(offset) || 0, 0);
  const pat = q ? `%${like(q)}%` : null;
  // One filter, built once, used by BOTH queries.
  const where = `WHERE ${pred} AND ($1::text IS NULL OR a.name ILIKE $1)`;
  const total = (await db.query(`SELECT count(*)::int AS n ${FROM} ${where}`, [pat])).rows[0].n;
  const rows = (await db.query(`
    SELECT id, name, method, confidence, shared, pending, songs, live_songs FROM (
      SELECT a.id, a.name, p.mbid_match_method AS method, p.mbid_confidence AS confidence,
             ${SHARED} AS shared, ${MATCH_PENDING} AS pending,
             (SELECT COUNT(DISTINCT sa.song_id)::int FROM song_artists sa WHERE sa.artist_id = a.id) AS songs,
             (SELECT COUNT(DISTINCT sa.song_id)::int FROM song_artists sa JOIN songs s ON s.id = sa.song_id
               WHERE sa.artist_id = a.id AND s.status = 'included' AND s.published) AS live_songs
      ${FROM} ${where}) x
    ORDER BY ${ORDER[queue]}
    LIMIT $2 OFFSET $3`, [pat, lim, off])).rows;
  return {
    total,
    rows: rows.map((r) => ({ id: r.id, name: r.name, songs: r.songs, live_songs: r.live_songs,
      enrichment: { method: r.method, confidence: r.confidence, shared: !!r.shared } })),
  };
}

// ---- one artist ----------------------------------------------------------------------------------------------------

async function catalogueOf(db, artistId) {
  const n = (await db.query(`
    SELECT COUNT(DISTINCT sa.song_id)::int AS songs,
           (COUNT(DISTINCT sa.song_id) FILTER (WHERE s.status = 'included' AND s.published))::int AS live_songs
    FROM song_artists sa JOIN songs s ON s.id = sa.song_id WHERE sa.artist_id = $1`, [artistId])).rows[0];
  const albums = (await db.query(`
    SELECT DISTINCT al.id, al.name, EXTRACT(YEAR FROM al.release_date)::int AS year
    FROM song_artists sa JOIN songs s ON s.id = sa.song_id JOIN albums al ON al.id = s.album_id
    WHERE sa.artist_id = $1
    ORDER BY year NULLS LAST, al.name, al.id`, [artistId])).rows;
  const years = albums.map((a) => a.year).filter((y) => y != null);
  return {
    songs: n.songs, live_songs: n.live_songs,
    first_year: years.length ? Math.min(...years) : null,
    last_year: years.length ? Math.max(...years) : null,
    albums: albums.map((a) => ({ name: a.name, year: a.year })),
  };
}

async function sharedWith(db, artistId, mbid) {
  if (!mbid) return [];
  return (await db.query(`
    SELECT a.id, a.name, (SELECT COUNT(DISTINCT sa.song_id)::int FROM song_artists sa WHERE sa.artist_id = a.id) AS songs
    FROM artists a
    WHERE a.id <> $1 AND (a.musicbrainz_id = $2
      OR EXISTS (SELECT 1 FROM artist_enrichment_proposals p WHERE p.artist_id = a.id AND p.proposed_musicbrainz_id = $2))
    ORDER BY songs DESC, lower(a.name), a.id`, [artistId, mbid])).rows;
}

const PROPOSAL_COLS = `proposed_musicbrainz_id, mbid_match_method, mbid_confidence, artist_type,
  proposed_country, country_source, country_confidence, proposed_formed_year, formed_source, formed_confidence,
  proposed_disbanded_year, disbanded_source, disbanded_confidence, proposed_first_release_year, first_release_source,
  first_release_confidence, proposed_last_release_year, last_release_source,
  last_release_confidence, proposed_bandcamp_url, proposed_website_url, wikipedia_url, bandcamp_location_raw, proposed_members,
  proposed_bio, proposed_vegan_notes, artist_vegan_stance, advocacy_confidence, evidence_snippets, evidence_urls,
  bio_grounded, field_conflicts->'l4c2_resolution'->>'status' AS l4c2_status,
  CASE WHEN jsonb_typeof(field_conflicts) = 'object'
       THEN ARRAY(SELECT k FROM jsonb_object_keys(field_conflicts) k WHERE k <> 'l4c2_resolution') ELSE '{}'::text[] END AS conflict_fields`;

// Whether the staged links may be another act's: the curator rejected the match or saved a different id, a later check
// flagged the id, or the match was never exact. An approved match (the id now stored) settles it.
function linksUnsure(proposal, state, storedMbid) {
  if (state === 'approved') return false;
  const proposed = lowerId(proposal.proposed_musicbrainz_id), stored = lowerId(storedMbid);
  if (state === 'rejected' || (proposed && stored && proposed !== stored)) return true;
  return proposal.l4c2_status === WRONG_ID_STATUS || proposal.mbid_confidence !== 'EXACT_ID';
}

// `links` = the pages suggested for the artist (services/artistLinks); the bulk fill skips them.
async function getReview(db, artistId, { links = true } = {}) {
  const artist = (await db.query(`SELECT id, musicbrainz_id, bandcamp_url, website_url, bio, vegan_advocacy_notes, vegan_stance FROM artists WHERE id = $1`, [artistId])).rows[0];
  if (!artist) throw coded('NOT_FOUND', 'Artist not found');
  // Explicit columns only: the Wikidata, Wikipedia-extract and raw Bandcamp bio columns of the proposals table are never read.
  const proposal = (await db.query(`SELECT ${PROPOSAL_COLS} FROM artist_enrichment_proposals WHERE artist_id = $1`, [artistId])).rows[0];
  const review = (await db.query(`SELECT match_decision, matched_mbid, finished_at FROM artist_enrichment_review WHERE artist_id = $1`, [artistId])).rows[0] || null;
  // An artist with no staged proposal can still be marked done, so its finished_at is returned too.
  if (!proposal) {
    return { has_proposal: false, finished_at: review ? review.finished_at : null, ...(links && { links: await linkSuggestions(db, artist, null) }) };
  }
  const facts = await getFacts(db, artistId);
  const proposedMbid = lowerId(proposal.proposed_musicbrainz_id);
  const [catalogue, shared] = [await catalogueOf(db, artistId), await sharedWith(db, artistId, proposedMbid)];
  // An EXACT_ID match is only pre-trusted while no other artist proposes or stores the same id; a shared id needs the
  // curator's approval, so its MusicBrainz/Wikidata rows stay locked (and the 'match' warning says why).
  let state = matchState(proposal, review, artist.musicbrainz_id);
  if (state === 'pretrusted' && shared.length) state = 'needs-approval';
  const wrongId = proposal.l4c2_status === WRONG_ID_STATUS;
  if (state === 'pretrusted' && wrongId) state = 'needs-approval';
  const proposedMembers = cleanMembers(proposal.proposed_members);
  return {
    has_proposal: true,
    artist_type: proposal.artist_type || null,
    finished_at: review ? review.finished_at : null,
    match: {
      state, proposed_mbid: proposedMbid, stored_mbid: lowerId(artist.musicbrainz_id),
      method: proposal.mbid_match_method || null, confidence: proposal.mbid_confidence || null,
      url: mbUrl(proposedMbid), shared_with: shared, wrong_identity: wrongId, catalogue,
    },
    fields: buildFields(proposal, facts, state, wrongId),
    members: buildMembers(proposedMembers, facts.members, state),
    vegan_hints: cleanHints(proposal.proposed_members),
    story: buildStory(proposal, artist),
    warnings: buildWarnings({ proposal, stored: facts, catalogue, proposedMembers, sharedWith: shared, wrongId }),
    ...(links && {
      links: await linkSuggestions(db, artist, {
        bandcamp: proposal.proposed_bandcamp_url, website: proposal.proposed_website_url, wikipedia: proposal.wikipedia_url,
        location: proposal.bandcamp_location_raw, unsure: linksUnsure(proposal, state, artist.musicbrainz_id),
      }),
    }),
  };
}

// ---- write side ----------------------------------------------------------------------------------------------------
// Every write re-reads the proposal and the stored values through getReview; the client names only a decision, a field
// or a member. Writes go through the existing single writers (bandCheck.saveIdentity, artistFacts.saveFacts/addMember/
// updateMember). artist_enrichment_proposals is never written.

const FIELD_KEYS = new Set(FIELDS.map((f) => f.field));
const LINK_ROWS = new Set(['bandcamp', 'website']);
const PREFIX = new Map(FIELDS.map((f) => [f.field, f.prefix]));
const DECISIONS = new Set(['approve', 'reject', 'clear']);
const OUR_CODES = new Set(['NOT_FOUND', 'BAD_INPUT', 'CONFLICT', 'BUSY', 'NO_IDENTITY']);
const memberLabel = (name) => `member:${name}`;

// Lazy: bandCheck/index pulls in staging and curation, which this read-mostly service otherwise never needs.
const saveIdentity = (...args) => require('./bandCheck/index').saveIdentity(...args);

async function reviewWithProposal(db, artistId) {
  const r = await getReview(db, artistId); // NOT_FOUND for an unknown artist
  if (!r.has_proposal) throw coded('NOT_FOUND', 'No proposal for this artist');
  return r;
}

// One upsert per column group: a decision never touches finished_at, and finishing never touches the decision.
async function upsertDecision(q, artistId, decision, mbid) {
  await q.query(`INSERT INTO artist_enrichment_review (artist_id, match_decision, matched_mbid, updated_at)
    VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
    ON CONFLICT (artist_id) DO UPDATE SET match_decision = EXCLUDED.match_decision, matched_mbid = EXCLUDED.matched_mbid,
      updated_at = CURRENT_TIMESTAMP`, [artistId, decision, mbid]);
}
async function upsertFinished(q, artistId, finished) {
  await q.query(`INSERT INTO artist_enrichment_review (artist_id, finished_at, updated_at)
    VALUES ($1, CASE WHEN $2::boolean THEN CURRENT_TIMESTAMP END, CURRENT_TIMESTAMP)
    ON CONFLICT (artist_id) DO UPDATE SET finished_at = EXCLUDED.finished_at, updated_at = CURRENT_TIMESTAMP`, [artistId, finished]);
}

// Identity and decision land together or not at all: a CONFLICT from saveIdentity rolls back and leaves no review row.
async function approveMatch(db, artistId, review) {
  const mbid = review.match.proposed_mbid;
  if (!mbid) throw coded('BAD_INPUT', 'No MusicBrainz id is proposed');
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await saveIdentity(client, artistId, 'musicbrainz', mbid);
    await upsertDecision(client, artistId, 'approved', mbid);
    await client.query('COMMIT');
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch (_) { /* the original error matters */ }
    throw e;
  } finally {
    client.release();
  }
}

async function decideMatch(db, artistId, decision) {
  if (typeof decision !== 'string' || !DECISIONS.has(decision)) throw coded('BAD_INPUT', 'Unknown decision');
  const r = await reviewWithProposal(db, artistId);
  const { proposed_mbid: proposed, stored_mbid: stored } = r.match;
  if (decision === 'approve') await approveMatch(db, artistId, r);
  else if (decision === 'reject') {
    if (!proposed) throw coded('BAD_INPUT', 'No MusicBrainz id is proposed');
    if (stored === proposed) throw coded('BAD_INPUT', 'That id is already saved; clear it under Links first');
    await upsertDecision(db, artistId, 'rejected', proposed);
  } else {
    // Only a rejection can be undone: clearing an approval would make an EXACT_ID match pre-trusted again, and Accept all
    // would re-write an id the curator removed under Links.
    const row = (await db.query(`SELECT match_decision FROM artist_enrichment_review WHERE artist_id = $1`, [artistId])).rows[0];
    if (!row || row.match_decision !== 'rejected') throw coded('BAD_INPUT', 'Only a rejected match can be undone');
    await upsertDecision(db, artistId, null, null);
  }
  return getReview(db, artistId);
}

// The one row-accept path, shared by acceptField and acceptAll.
async function applyField(db, artistId, row) {
  if (row.locked) throw coded('CONFLICT', 'Approve the match first');
  const prefix = PREFIX.get(row.field);
  await saveFacts(db, artistId, { [row.field]: row.proposed, [`${prefix}_source`]: row.source });
}
async function applyMember(db, artistId, row) {
  if (row.locked) throw coded('CONFLICT', 'Approve the match first');
  if (row.change === 'new') await addMember(db, artistId, { name: row.name, role: row.role || null, is_current: row.is_current, vegan: false, source: row.source });
  else if (row.change === 'role') await updateMember(db, artistId, row.existing.id, { role: row.role }); // only ever fills an empty role
  else {
    const patch = { is_current: row.is_current }; // vegan and source untouched
    if (row.role && !row.existing.role) patch.role = row.role;
    await updateMember(db, artistId, row.existing.id, patch);
  }
}

async function acceptField(db, artistId, field) {
  if (typeof field !== 'string' || !FIELD_KEYS.has(field)) throw coded('BAD_INPUT', 'Unknown field');
  const r = await reviewWithProposal(db, artistId);
  const row = r.fields.find((f) => f.field === field);
  if (!row) throw coded('NOT_FOUND', 'Nothing proposed for that field');
  // The curator's explicit click on a country row may pass its lock (see buildFields); Accept all never does.
  await applyField(db, artistId, row.overridable ? { ...row, locked: false } : row);
  return getReview(db, artistId);
}

async function acceptMember(db, artistId, name) {
  if (typeof name !== 'string' || !name.trim()) throw coded('BAD_INPUT', 'Name is required');
  const r = await reviewWithProposal(db, artistId);
  const key = nameKey(name);
  const row = r.members.find((m) => nameKey(m.name) === key);
  if (!row) {
    // No pending change: fine if that member is already stored as proposed, otherwise there is nothing to accept.
    const stored = (await getFacts(db, artistId)).members.some((m) => nameKey(m.name) === key);
    if (!stored) throw coded('NOT_FOUND', 'Nothing proposed for that member');
    return r;
  }
  await applyMember(db, artistId, row);
  return getReview(db, artistId);
}

// Saves ONE suggested link on the curator's click. The client names the row and which suggestion; the server finds it among
// its own suggestions and writes that (Bandcamp through saveIdentity, website through artists.update). A link needs no
// approved match and no staged proposal: the song links can suggest one by themselves.
async function acceptLink(db, artistId, { row, url } = {}) {
  if (!LINK_ROWS.has(row) || typeof url !== 'string') throw coded('BAD_INPUT', 'Unknown link');
  const r = await getReview(db, artistId); // NOT_FOUND for an unknown artist
  const suggestion = r.links[row].find((s) => s.url === url);
  if (!suggestion) throw coded('NOT_FOUND', 'That address is not suggested for this artist');
  if (row === 'bandcamp') await saveIdentity(db, artistId, 'bandcamp', suggestion.url);
  else await updateArtist(db, artistId, { website_url: suggestion.url });
  return getReview(db, artistId);
}

// Story field -> the artists.update patch column. A Map, so an inherited name like 'constructor' is not a field.
const STORY_COLUMN = new Map([['bio', 'bio'], ['advocacy_notes', 'vegan_advocacy_notes'], ['stance', 'vegan_stance']]);

// Takes ONE staged story value on the curator's click. The client names only the field; the server re-reads the staged
// value and writes that through artists.update (the single writer), replacing a different stored value. Never part of acceptAll.
async function acceptStory(db, artistId, field) {
  if (typeof field !== 'string' || !STORY_COLUMN.has(field)) throw coded('BAD_INPUT', 'Unknown story field');
  const r = await reviewWithProposal(db, artistId);
  const value = r.story[field];
  if (value === null || value === undefined) throw coded('NOT_FOUND', 'Nothing proposed for that field');
  await updateArtist(db, artistId, { [STORY_COLUMN.get(field)]: value });
  return getReview(db, artistId);
}

const failMessage = (e) => (e && OUR_CODES.has(e.code) && typeof e.message === 'string' ? e.message : 'Could not save this change');

async function acceptAll(db, artistId) {
  let r = await reviewWithProposal(db, artistId);
  const applied = [], skipped = [];
  // Warnings are taken from the review as first read, before anything is applied.
  const warned = new Set(r.warnings.map((w) => w.field));
  let approveBlocked = false;
  const undecided = r.match.state === 'pretrusted' || r.match.state === 'needs-approval';
  if (undecided && warned.has('match')) {
    // Never auto-approve a warned (shared-id) match. getReview already downgrades such a match to needs-approval;
    // this guard holds even if that ever changes.
    approveBlocked = true;
    skipped.push({ field: 'match', reason: 'warning' });
  } else if (r.match.state === 'pretrusted') {
    try { await approveMatch(db, artistId, r); applied.push('match'); }
    catch (e) { approveBlocked = true; skipped.push({ field: 'match', reason: 'failed', message: failMessage(e) }); }
    r = await getReview(db, artistId);
  }
  // A pretrusted match that was not approved in this run does not unlock its rows.
  const locked = (row) => row.locked || (approveBlocked && isLocked(row.source, 'needs-approval'));
  // Accept all is FILL-ONLY: it never replaces a stored value (that is a per-row Accept) and never changes a stored member.
  // It never saves a link: each of those is accepted on its own row, where the curator can open it first.
  for (const row of r.fields) {
    if (locked(row)) { skipped.push({ field: row.field, reason: 'locked' }); continue; }
    if (warned.has(row.field)) { skipped.push({ field: row.field, reason: 'warning' }); continue; }
    if (row.current !== null && row.current !== '') { skipped.push({ field: row.field, reason: 'replace' }); continue; }
    try { await applyField(db, artistId, row); applied.push(row.field); }
    catch (e) { skipped.push({ field: row.field, reason: 'failed', message: failMessage(e) }); }
  }
  for (const row of r.members) {
    const label = memberLabel(row.name);
    if (locked(row)) { skipped.push({ field: label, reason: 'locked' }); continue; }
    if (warned.has('members')) { skipped.push({ field: label, reason: 'warning' }); continue; }
    // Fill-only: a new member, or a role for a stored member that has none; never a status change.
    if (row.change !== 'new' && row.change !== 'role') { skipped.push({ field: label, reason: 'replace' }); continue; }
    try { await applyMember(db, artistId, row); applied.push(label); }
    catch (e) { skipped.push({ field: label, reason: 'failed', message: failMessage(e) }); }
  }
  return { applied, skipped, review: await getReview(db, artistId) };
}

// ---- fill safe facts (bulk, fill-only) -----------------------------------------------------------------------------
// What acceptAll WOULD do for one review, without writing: the same decisions in the same order, as a pure function, so the
// bulk preview can tally across many artists. Keep it in step with acceptAll (a test compares a dry run with the real run).
function planFill(r) {
  const applied = [], skipped = [];
  const warned = new Set(r.warnings.map((w) => w.field));
  let approveBlocked = false;
  const undecided = r.match.state === 'pretrusted' || r.match.state === 'needs-approval';
  if (undecided && warned.has('match')) { approveBlocked = true; skipped.push({ field: 'match', reason: 'warning' }); }
  else if (r.match.state === 'pretrusted') applied.push('match');
  const locked = (row) => row.locked || (approveBlocked && isLocked(row.source, 'needs-approval'));
  for (const row of r.fields) {
    if (locked(row)) { skipped.push({ field: row.field, reason: 'locked' }); continue; }
    if (warned.has(row.field)) { skipped.push({ field: row.field, reason: 'warning' }); continue; }
    if (row.current !== null && row.current !== '') { skipped.push({ field: row.field, reason: 'replace' }); continue; }
    applied.push(row.field);
  }
  for (const row of r.members) {
    const label = memberLabel(row.name);
    if (locked(row)) { skipped.push({ field: label, reason: 'locked' }); continue; }
    if (warned.has('members')) { skipped.push({ field: label, reason: 'warning' }); continue; }
    if (row.change !== 'new' && row.change !== 'role') { skipped.push({ field: label, reason: 'replace' }); continue; }
    applied.push(label);
  }
  return { applied, skipped };
}

const MAX_FILL_BATCH = 100;
const bump = (obj, key) => { obj[key] = (obj[key] || 0) + 1; };

// Fill-only bulk: for artists in the To review queue (id order) that have something fillable, run what Accept all would do.
// It never replaces a stored value, never approves a warned (shared-id or wrong-identity) match and never touches the Story
// fields (bio, advocacy notes, stance) because acceptAll does not. `dryRun` defaults to true: nothing is written unless
// `dryRun === false` is passed. At most `limit` (1..100) artists are processed per call; `remaining` counts the fillable
// artists beyond that. `_deps` is for tests only (the route never passes it).
async function fillSafe(db, { dryRun = true, limit = MAX_FILL_BATCH, _deps = {} } = {}) {
  const lim = Math.min(Math.max(parseInt(limit, 10) || 1, 1), MAX_FILL_BATCH);
  const doAccept = _deps.acceptAll || acceptAll;
  const pat = typeof _deps.nameLike === 'string' ? _deps.nameLike : null;
  const ids = (await db.query(
    `SELECT a.id ${FROM} WHERE ${PREDICATE.get('enr-review')} AND ($1::text IS NULL OR a.name ILIKE $1) ORDER BY a.id`, [pat])).rows.map((x) => x.id);
  const out = { dryRun: dryRun !== false, artists: 0, applied: {}, members: 0, skipped: {}, failed: 0, remaining: 0 };
  const tally = (applied, skipped) => {
    for (const f of applied) {
      if (f.startsWith('member:')) out.members += 1; else bump(out.applied, f);
    }
    for (const s of skipped) bump(out.skipped, s.reason);
  };
  for (const id of ids) {
    let review;
    try { review = await getReview(db, id, { links: false }); } catch { out.failed += 1; continue; }
    if (!review.has_proposal) continue;
    const plan = planFill(review);
    if (!plan.applied.length) continue;
    if (out.artists >= lim) { out.remaining += 1; continue; }
    out.artists += 1;
    if (out.dryRun) { tally(plan.applied, plan.skipped); continue; }
    try {
      const res = await doAccept(db, id);
      tally(res.applied, res.skipped);
    } catch { out.failed += 1; }
  }
  return out;
}

async function finish(db, artistId, finished) {
  if (typeof finished !== 'boolean') throw coded('BAD_INPUT', 'finished must be true or false');
  await getReview(db, artistId); // NOT_FOUND for an unknown artist; a proposal is not required
  await upsertFinished(db, artistId, finished);
  return getReview(db, artistId);
}

// ---- country review (bulk confirmation of artists' countries) ------------------------------------------------------
// The five trust tiers of a proposed country, in tab order. Pure: the SQL read classifies each row with tierOf.
const TIERS = ['exact', 'likely', 'guess', 'conflict', 'none'];

// proposed: the proposal's country (null = none), source/confidence: the proposal's own, wrongId/shared: the identity is
// doubtful (the analysis said the id is someone else's, or another artist proposes or stores the same id).
function tierOf({ proposed, source, confidence, wrongId, shared }) {
  if (!proposed || !SOURCES.has(source)) return 'none';
  if (confidence === 'CONFLICT') return 'conflict';
  if (source === 'Gemini Web Search') return 'guess';
  if ((source === 'MusicBrainz' || source === 'Wikidata') && confidence === 'EXACT_ID' && !wrongId && !shared) return 'exact';
  return 'likely';
}

// Every artist with at least one live song and no stored country (a blank string counts as none), with the proposal's
// country fields if there is one. LEFT JOIN: an artist with no proposal row is a 'none' row. Classified in JavaScript.
async function countryRows(db) {
  const { rows } = await db.query(`
    SELECT a.id, a.name, p.proposed_country, p.country_source, p.country_confidence,
           COALESCE(${WRONG_ID_SQL}, false) AS wrong_id, COALESCE(${SHARED}, false) AS shared,
           (SELECT COUNT(DISTINCT sa.song_id)::int FROM song_artists sa JOIN songs s ON s.id = sa.song_id
             WHERE sa.artist_id = a.id AND s.status = 'included' AND s.published) AS live_songs
      FROM artists a
      LEFT JOIN artist_enrichment_proposals p ON p.artist_id = a.id
     WHERE COALESCE(btrim(a.country), '') = ''
       AND EXISTS (SELECT 1 FROM song_artists sa JOIN songs s ON s.id = sa.song_id
                    WHERE sa.artist_id = a.id AND s.status = 'included' AND s.published)`);
  return rows.map((r) => {
    const proposed = typeof r.proposed_country === 'string' && r.proposed_country.trim() ? r.proposed_country.trim() : null;
    const tier = tierOf({ proposed, source: r.country_source, confidence: r.country_confidence, wrongId: r.wrong_id, shared: r.shared });
    return {
      tier,
      row: {
        id: r.id, name: r.name, live_songs: r.live_songs,
        proposed: isCountryName(proposed) ? proposed : null,
        source: r.country_source || null, confidence: r.country_confidence || null,
        flagged: tier === 'conflict' || r.wrong_id || r.shared,
      },
    };
  });
}

const tallyTiers = (items) => {
  const out = Object.fromEntries(TIERS.map((t) => [t, 0]));
  for (const it of items) out[it.tier] += 1;
  out.total = items.length;
  return out;
};

async function countryCounts(db) { return tallyTiers(await countryRows(db)); }

async function countryQueue(db, { tier } = {}) {
  const items = await countryRows(db);
  const use = TIERS.includes(tier) ? tier : 'exact';
  const rows = items.filter((it) => it.tier === use).map((it) => it.row)
    .sort((x, y) => y.live_songs - x.live_songs || x.name.toLowerCase().localeCompare(y.name.toLowerCase()) || x.id - y.id);
  return { tier: use, counts: tallyTiers(items), rows, countries: COUNTRY_CHOICES };
}

// ---- saving countries in bulk ---------------------------------------------------------------------------------------
const MAX_COUNTRY_SAVES = 300;
const CURATOR_SOURCE = 'Added by curator';

// One item, in its own transaction: lock the artist, re-check it still needs a country, then write through saveFacts (the
// single writer of artists.country). The client names an artist and optionally a country, never a source: the source is the
// proposal's own when the saved country equals the proposal, else the curator's.
async function saveOneCountry(db, item) {
  const id = item && typeof item === 'object' ? item.artistId : undefined;
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) return { reason: 'not_found' };
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const a = (await client.query(`SELECT id, country FROM artists WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!a) { await client.query('ROLLBACK'); return { reason: 'not_found' }; }
    if (typeof a.country === 'string' && a.country.trim()) { await client.query('ROLLBACK'); return { reason: 'has_country' }; }
    const live = (await client.query(
      `SELECT 1 FROM song_artists sa JOIN songs s ON s.id = sa.song_id
        WHERE sa.artist_id = $1 AND s.status = 'included' AND s.published LIMIT 1`, [id])).rows.length > 0;
    if (!live) { await client.query('ROLLBACK'); return { reason: 'not_live' }; }
    const p = (await client.query(
      `SELECT proposed_country, country_source FROM artist_enrichment_proposals WHERE artist_id = $1`, [id])).rows[0];
    const proposed = p && typeof p.proposed_country === 'string' && p.proposed_country.trim() ? p.proposed_country.trim() : null;
    const given = typeof item.country === 'string' ? item.country.trim() : item.country;
    const chosen = given === undefined || given === null || given === '' ? proposed : given;
    if (chosen === null) { await client.query('ROLLBACK'); return { reason: 'no_country' }; }
    if (!isCountryChoice(chosen)) { await client.query('ROLLBACK'); return { reason: 'bad_name' }; }
    const patch = { country: chosen };
    if (chosen === proposed && SOURCES.has(p.country_source)) patch.country_source = p.country_source;
    await saveFacts(client, id, patch);
    await client.query('COMMIT');
    return { saved: true };
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch { /* the original error is the one to report */ }
    throw e;
  } finally {
    client.release();
  }
}

async function saveCountries(db, items) {
  if (!Array.isArray(items)) throw coded('BAD_INPUT', 'items must be a list');
  if (items.length > MAX_COUNTRY_SAVES) throw coded('BAD_INPUT', `Save at most ${MAX_COUNTRY_SAVES} countries at a time`);
  let saved = 0;
  const skipped = [];
  for (const item of items) {
    const r = await saveOneCountry(db, item);
    if (r.saved) saved += 1;
    else skipped.push({ artistId: item && typeof item === 'object' ? item.artistId : null, reason: r.reason });
  }
  return { saved, skipped };
}

module.exports = { QUEUES, counts, list, getReview, cleanEvidence, buildStory, matchState, isLocked, linksUnsure, buildWarnings,
  decideMatch, acceptField, acceptMember, acceptLink, acceptStory, acceptAll, fillSafe, finish, TIERS, tierOf, countryQueue, countryCounts, saveCountries, MAX_COUNTRY_SAVES };
