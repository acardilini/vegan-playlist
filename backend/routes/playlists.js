const express = require('express');
const pool = require('../database/db');
const genres_svc = require('../services/genres');
const audioAnalysis = require('../services/audioAnalysis');
const { parseId, clampPaging } = require('../utils/params');
const router = express.Router();

// Get all playlists
router.get('/', async (req, res) => {
  try {
    const { page, limit, offset } = clampPaging(req.query);
    
    const result = await pool.query(`
      SELECT
        p.*,
        COUNT(ps.song_id) as song_count,
        (
          SELECT al.images
          FROM playlist_songs ps2
          JOIN songs s2 ON s2.id = ps2.song_id
          JOIN albums al ON al.id = s2.album_id
          WHERE ps2.playlist_id = p.id AND al.images IS NOT NULL
          ORDER BY ps2.position ASC NULLS LAST, ps2.id ASC
          LIMIT 1
        ) AS cover_images
      FROM playlists p
      LEFT JOIN playlist_songs ps ON p.id = ps.playlist_id
      WHERE p.is_public = true
      GROUP BY p.id
      ORDER BY p.created_at DESC
      LIMIT $1 OFFSET $2
    `, [limit, offset]);
    
    // Get total count for pagination
    const countResult = await pool.query(`
      SELECT COUNT(*) 
      FROM playlists 
      WHERE is_public = true
    `);
    const total = parseInt(countResult.rows[0].count);
    
    res.json({
      playlists: result.rows,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching playlists:', error);
    res.status(500).json({ error: 'Failed to fetch playlists' });
  }
});

// Get single playlist with songs
router.get('/:id', async (req, res) => {
  try {
    const playlistId = parseId(req.params.id);
    if (playlistId === null) return res.status(400).json({ error: 'Invalid playlist id' });
    
    // Get playlist info
    const playlistResult = await pool.query(`
      SELECT * FROM playlists WHERE id = $1 AND is_public = true
    `, [playlistId]);
    
    if (playlistResult.rows.length === 0) {
      return res.status(404).json({ error: 'Playlist not found' });
    }
    
    // Get playlist songs with full song details
    const songsResult = await pool.query(`
      SELECT 
        s.id,
        s.spotify_id,
        s.title,
        s.duration_ms,
        s.popularity,
        s.spotify_url,
        ${audioAnalysis.MOOD_SUBQUERY()} AS mood_code,
        ps.position,
        ps.added_at,
        al.name as album_name,
        al.release_date,
        al.images as album_images,
        ARRAY_AGG(DISTINCT a.name) as artists,
        ARRAY_AGG(DISTINCT genre_elem) FILTER (WHERE genre_elem IS NOT NULL) as artist_genres,
        ${genres_svc.EFFECTIVE_GENRE_SUBQUERY} AS genre
      FROM playlist_songs ps
      JOIN songs s ON ps.song_id = s.id
      LEFT JOIN albums al ON s.album_id = al.id
      JOIN song_artists sa ON s.id = sa.song_id
      JOIN artists a ON sa.artist_id = a.id
      LEFT JOIN LATERAL UNNEST(COALESCE(a.genres, ARRAY[]::text[])) AS genre_elem ON true
      WHERE ps.playlist_id = $1 AND s.status = 'included' AND s.published = true
      GROUP BY s.id, ps.position, ps.added_at, al.name, al.release_date, al.images
      ORDER BY ps.position ASC, ps.added_at ASC
    `, [playlistId]);
    
    res.json({
      playlist: playlistResult.rows[0],
      songs: audioAnalysis.attachMood(songsResult.rows)
    });
  } catch (error) {
    console.error('Error fetching playlist:', error);
    res.status(500).json({ error: 'Failed to fetch playlist' });
  }
});

module.exports = router;
