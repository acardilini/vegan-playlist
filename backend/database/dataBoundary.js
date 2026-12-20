// The data boundary: which tables the live site may read (and the snapshot copies), and which never leave
// the curator's computer. test/dataBoundary.test.js fails when a table in the database is in neither list, so a
// future migration cannot add an unclassified table. The restricted web role (scripts/webRoleSql.js), the
// snapshot dump command and the snapshot verifier are all generated from these lists.

// Read by the public site. Copied in a snapshot.
const PUBLIC_TABLES = [
  'albums',
  'artist_members',
  'artists',
  'playlist_songs',
  'playlists',
  'site_text',
  'song_artists',
  'song_audio_analysis',
  'song_coordinates',
  'song_embeddings',
  'song_lyric_analysis',
  'song_lyric_flags',
  'song_platform_links',
  'song_sample_sources',
  'song_summaries',
  'song_word_cloud',
  'songs',
  'word_cloud_words',
  'youtube_videos',
];

// Never copied with data (structure only). Lyrics and transcripts, the submissions inbox (submitter emails),
// the curator's working tables, and legacy tables no route reads.
const PRIVATE_TABLES = [
  'artist_enrichment_proposals',
  'artist_enrichment_review',
  'artist_enrichment_runs',
  'artist_enrichment_snapshots',
  'artist_merges',
  'categories',
  'duplicate_dismissals',
  'leads',
  'manual_audio_features',
  'manual_categorizations',
  'manual_songs',
  'protected_fields',
  'song_audio_transcripts',
  'song_categories',
  'song_lyrics',
  'song_processing',
  'song_submissions',
  'spotify_update_log',
  'suggestion_reports',
  'text_review',
  'visitor_suggestions',
];

// Tables the live site may add rows to: only the visitor suggestions box. The live role gets INSERT and SELECT (id)
// (so a count works) and nothing else; it can never read a suggestion back. The table is private (never in a
// snapshot) and is deliberately excluded from the dump's structure too, so a restore cannot wipe waiting rows.
const INSERT_ONLY = ['visitor_suggestions'];

// Columns of public tables the restricted role gets no SELECT on: the curator's private notes.
// (The public smoke, `npm run smoke:public`, proves the public routes never need them.)
const HIDDEN_COLUMNS = {
  songs: ['your_review', 'inclusion_notes', 'status_notes', 'manual_data'],
  artists: ['discography_review_notes', 'vegan_stance', 'no_advocacy_notes_needed'],
};

module.exports = { PUBLIC_TABLES, PRIVATE_TABLES, INSERT_ONLY, HIDDEN_COLUMNS };
