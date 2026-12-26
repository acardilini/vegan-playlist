// Admin API (password-protected via x-admin-password). Routes are grouped into
// six domains — Songs / curation · Enrichment · Data quality · Sync (import-only) ·
// Artists · Staging / lifecycle (plus Band check, after Sync) — per docs/ADMIN_AUDIT.md (Session 2.2).
const express = require('express');
const pool = require('../database/db');
const { getParentGenres, getAllSubgenres, getParentGenre } = require('../utils/genreMapping');
const { parseId } = require('../utils/params');
const staging = require('../services/staging');
const curation = require('../services/curation');
const spotifyFill = require('../services/spotifyFill');
const inbox = require('../services/inbox');
const suggestionReports = require('../services/suggestionReports');
const junkLyrics = require('../services/junkLyrics');
const youtubeSearch = require('../services/youtubeSearch');
const videos = require('../services/videos');
const videoCheck = require('../services/videoCheck');
const { findDuplicateGroups, loadSongs } = require('../services/duplicates');
const { getDismissedPairKeys, dismissGroup } = require('../services/duplicateDismissals');
const spotifyPush = require('../services/spotifyPush');
const bandCheck = require('../services/bandCheck');
const songCheck = require('../services/bandCheck/songCheck');
const artistsSvc = require('../services/artists');
const artistFacts = require('../services/artistFacts');
const artistEnrichment = require('../services/artistEnrichment');
const contentPages = require('../services/contentPages');
const siteFields = require('../services/siteFields');
const artistMerge = require('../services/artistMerge');
const leadsSvc = require('../services/leads');
const overviewSvc = require('../services/overview');
const playlistCrosscheck = require('../services/playlistCrosscheck');
const bandcampLyrics = require('../services/bandcampLyrics');
const platformLinks = require('../services/platformLinks');
const { defaultAuth: spotifyAuth } = require('../services/spotifyAuth');
const router = express.Router();

// Admin authentication: one shared guard (a signed session cookie from /login, or the X-Admin-Password
// header for curl and scripts). The password is never read from the query string or the body.
const { defaultAdminAuth } = require('../middleware/adminAuth');
const auth = () => defaultAdminAuth();

// These three sit ahead of the guard. app.js puts the failed-login limiter in front of /login.
router.post('/login', (req, res) => auth().login(req, res));
router.post('/logout', (req, res) => auth().logout(req, res));
router.get('/session', (req, res) => auth().session(req, res));

// Apply admin authentication to every other route
router.use((req, res, next) => auth().requireAdmin(req, res, next));

// ==================== Songs / curation ====================

// Get all songs (both Spotify and manual) for management
router.get('/all-songs', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const search = req.query.search || '';
    
    let whereClause = '';
    let havingClause = '';
    let params = [limit, offset];
    
    if (search) {
      whereClause = `WHERE (s.title ILIKE $3 OR EXISTS (
        SELECT 1 FROM song_artists sa2 
        JOIN artists a2 ON sa2.artist_id = a2.id 
        WHERE sa2.song_id = s.id AND a2.name ILIKE $3
      ))`;
      params.push(`%${search}%`);
    }
    
    const result = await pool.query(`
      SELECT 
        s.*,
        string_agg(a.name, ', ' ORDER BY a.name) as artists,
        al.name as album_name,
        ms.id as manual_song_id,
        ms.external_url,
        ms.audio_file_path,
        ms.lyrics,
        ms.notes,
        CASE WHEN s.data_source = 'manual' THEN 'Manual' ELSE 'Spotify' END as source_type,
        yv.youtube_id,
        yv.thumbnail_url as youtube_thumbnail,
        yv.video_type as youtube_video_type,
        yv.video_title as youtube_title
      FROM songs s
      LEFT JOIN song_artists sa ON s.id = sa.song_id
      LEFT JOIN artists a ON sa.artist_id = a.id
      LEFT JOIN albums al ON s.album_id = al.id
      LEFT JOIN manual_songs ms ON s.manual_song_id = ms.id
      LEFT JOIN youtube_videos yv ON s.id = yv.song_id AND yv.is_primary = true
      ${whereClause}
      GROUP BY s.id, al.name, ms.id, ms.external_url, ms.audio_file_path, ms.lyrics, ms.notes, yv.youtube_id, yv.thumbnail_url, yv.video_type, yv.video_title
      ORDER BY s.created_at DESC
      LIMIT $1 OFFSET $2
    `, params);
    
    const countParams = search ? [`%${search}%`] : [];
    const countWhereClause = search ? `WHERE (s.title ILIKE $1 OR EXISTS (SELECT 1 FROM song_artists sa JOIN artists a ON sa.artist_id = a.id WHERE sa.song_id = s.id AND a.name ILIKE $1))` : '';
    
    const countResult = await pool.query(`
      SELECT COUNT(DISTINCT s.id) 
      FROM songs s
      LEFT JOIN song_artists sa ON s.id = sa.song_id
      LEFT JOIN artists a ON sa.artist_id = a.id
      ${countWhereClause}
    `, countParams);
    
    const total = parseInt(countResult.rows[0].count);
    
    res.json({
      songs: result.rows,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching all songs:', error);
    res.status(500).json({ error: 'Failed to fetch songs' });
  }
});

// Add a new manual song
router.post('/manual-songs', async (req, res) => {
  try {
    const {
      title,
      artist_names,
      album_name,
      duration_ms,
      release_date,
      external_url,
      audio_file_path,
      lyrics,
      notes,
      popularity,
      explicit,
      track_number,
      disc_number,
      // Genre
      genre,
      parent_genre,
      your_review,
      audio_review_url,
      inclusion_notes,
      rating
    } = req.body;

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // 1. Insert into manual_songs
      const manualSongResult = await client.query(`
        INSERT INTO manual_songs (
          title, artist_names, album_name, duration_ms, release_date,
          external_url, audio_file_path, lyrics, notes, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id
      `, [
        title, artist_names, album_name, duration_ms, release_date,
        external_url, audio_file_path, lyrics, notes, 'admin'
      ]);
      
      const manualSongId = manualSongResult.rows[0].id;
      
      // 2. Create or find artists
      const artistIds = [];
      for (const artistName of artist_names) {
        // Check if artist exists
        let artistResult = await client.query(
          "SELECT id FROM artists WHERE LOWER(name) = LOWER($1) ORDER BY (data_source = 'manual') DESC, id LIMIT 1",
          [artistName]
        );
        
        if (artistResult.rows.length === 0) {
          // Create new manual artist
          artistResult = await client.query(`
            INSERT INTO artists (name, data_source, created_at)
            VALUES ($1, $2, CURRENT_TIMESTAMP)
            RETURNING id
          `, [artistName, 'manual']);
        }
        
        artistIds.push(artistResult.rows[0].id);
      }
      
      // 3. Create or find album
      let albumId = null;
      if (album_name) {
        let albumResult = await client.query(
          'SELECT id FROM albums WHERE LOWER(name) = LOWER($1) AND data_source = $2',
          [album_name, 'manual']
        );
        
        if (albumResult.rows.length === 0) {
          albumResult = await client.query(`
            INSERT INTO albums (name, release_date, data_source, created_at)
            VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
            RETURNING id
          `, [album_name, release_date, 'manual']);
        }
        
        albumId = albumResult.rows[0].id;
      }
      
      // 4. Insert into main songs table
      // Calculate parent_genre if not provided
      const finalParentGenre = parent_genre || (genre ? getParentGenre(genre) : null);
      
      const songResult = await client.query(`
        INSERT INTO songs (
          title, album_id, duration_ms, popularity, explicit, track_number, disc_number,
          genre, parent_genre, data_source, manual_song_id, your_review,
          audio_review_url, inclusion_notes, rating, genre_source, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, CURRENT_TIMESTAMP)
        RETURNING id
      `, [
        title, albumId, duration_ms, popularity, explicit, track_number, disc_number,
        genre, finalParentGenre, 'manual', manualSongId, your_review,
        audio_review_url, inclusion_notes, rating, genre && String(genre).trim() ? 'manual' : null
      ]);

      const songId = songResult.rows[0].id;
      
      // 5. Link artists to song
      for (const artistId of artistIds) {
        await client.query(
          'INSERT INTO song_artists (song_id, artist_id) VALUES ($1, $2)',
          [songId, artistId]
        );
      }
      
      // Audio features are now stored directly in the songs table
      
      await client.query('COMMIT');
      
      res.json({
        success: true,
        manual_song_id: manualSongId,
        song_id: songId,
        message: 'Manual song added successfully'
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    
  } catch (error) {
    console.error('Error adding manual song:', error);
    res.status(500).json({ error: 'Failed to add manual song', details: error.message });
  }
});

// Update an existing manual song
router.put('/manual-songs/:id', async (req, res) => {
  try {
    const manualSongId = req.params.id;
    const updates = req.body;
    
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Update manual_songs table - add any missing fields that should be in manual_songs
      const manualSongFields = [
        'title', 'artist_names', 'album_name', 'duration_ms', 'release_date',
        'external_url', 'audio_file_path', 'lyrics', 'notes'
      ];
      
      const updateParts = [];
      const values = [];
      let paramIndex = 1;
      
      manualSongFields.forEach(field => {
        if (updates[field] !== undefined) {
          updateParts.push(`${field} = $${paramIndex}`);
          values.push(updates[field]);
          paramIndex++;
        }
      });
      
      if (updateParts.length > 0) {
        updateParts.push(`updated_at = CURRENT_TIMESTAMP`);
        values.push(manualSongId);
        
        await client.query(`
          UPDATE manual_songs 
          SET ${updateParts.join(', ')}
          WHERE id = $${paramIndex}
        `, values);
      }
      
      // Update categorizations in songs table if song exists
      const songResult = await client.query(
        'SELECT id FROM songs WHERE manual_song_id = $1',
        [manualSongId]
      );
      
      if (songResult.rows.length > 0) {
        const songId = songResult.rows[0].id;
        
        // Update all song fields
        const categoryFields = [
          'popularity', 'explicit', 'track_number', 'disc_number',
          'genre', 'parent_genre', 'your_review', 'audio_review_url', 'inclusion_notes',
          'rating'
        ];
        
        const categoryUpdates = [];
        const categoryValues = [];
        let categoryParamIndex = 1;
        
        categoryFields.forEach(field => {
          if (updates[field] !== undefined) {
            categoryUpdates.push(`${field} = $${categoryParamIndex}`);
            categoryValues.push(updates[field]);
            categoryParamIndex++;
          }
        });
        
        if (categoryUpdates.length > 0) {
          categoryUpdates.push(`updated_at = CURRENT_TIMESTAMP`);
          categoryValues.push(songId);
          
          await client.query(`
            UPDATE songs 
            SET ${categoryUpdates.join(', ')}
            WHERE id = $${categoryParamIndex}
          `, categoryValues);
        }
        
        // Audio features are now stored directly in the songs table
      }
      
      await client.query('COMMIT');
      
      res.json({
        success: true,
        message: 'Manual song updated successfully'
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    
  } catch (error) {
    console.error('Error updating manual song:', error);
    res.status(500).json({ error: 'Failed to update manual song', details: error.message });
  }
});

// Delete a manual song
router.delete('/manual-songs/:id', async (req, res) => {
  try {
    const manualSongId = req.params.id;
    
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Get the song_id to clean up related records
      const songResult = await client.query(
        'SELECT id FROM songs WHERE manual_song_id = $1',
        [manualSongId]
      );
      
      if (songResult.rows.length > 0) {
        const songId = songResult.rows[0].id;
        
        // Delete from songs table (cascades to song_artists)
        await client.query('DELETE FROM songs WHERE id = $1', [songId]);
      }
      
      // Delete from manual_songs
      await client.query('DELETE FROM manual_songs WHERE id = $1', [manualSongId]);
      
      await client.query('COMMIT');
      
      res.json({
        success: true,
        message: 'Manual song deleted successfully'
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    
  } catch (error) {
    console.error('Error deleting manual song:', error);
    res.status(500).json({ error: 'Failed to delete manual song', details: error.message });
  }
});

// Get categorization options
router.get('/categorization-options', async (req, res) => {
  try {
    const results = {};

    // Add genre options from the hierarchy
    results.parent_genres = getParentGenres();
    results.subgenres = getAllSubgenres();
    
    res.json(results);
  } catch (error) {
    console.error('Error fetching categorization options:', error);
    res.status(500).json({ error: 'Failed to fetch categorization options' });
  }
});

// Update categorizations for any song (Spotify or manual)
router.put('/songs/:id/categorize', async (req, res) => {
  try {
    const songId = req.params.id;
    const {
      // Basic info
      title,
      album_name,
      duration_ms,
      popularity,
      explicit,
      track_number,
      disc_number,
      external_url,
      audio_file_path,
      lyrics,
      notes,
      // Genre
      genre,
      parent_genre,
      your_review,
      audio_review_url,
      inclusion_notes,
      rating
    } = req.body;

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Update the songs table directly
      const updateFields = [];
      const values = [];
      let paramIndex = 1;
      
      // Basic info fields
      if (title !== undefined) {
        updateFields.push(`title = $${paramIndex++}`);
        values.push(title);
      }
      if (duration_ms !== undefined) {
        updateFields.push(`duration_ms = $${paramIndex++}`);
        values.push(duration_ms);
      }
      if (popularity !== undefined) {
        updateFields.push(`popularity = $${paramIndex++}`);
        values.push(popularity);
      }
      if (explicit !== undefined) {
        updateFields.push(`explicit = $${paramIndex++}`);
        values.push(explicit);
      }
      if (track_number !== undefined) {
        updateFields.push(`track_number = $${paramIndex++}`);
        values.push(track_number);
      }
      if (disc_number !== undefined) {
        updateFields.push(`disc_number = $${paramIndex++}`);
        values.push(disc_number);
      }
      if (audio_review_url !== undefined) {
        updateFields.push(`audio_review_url = $${paramIndex++}`);
        values.push(audio_review_url);
      }
      if (inclusion_notes !== undefined) {
        updateFields.push(`inclusion_notes = $${paramIndex++}`);
        values.push(inclusion_notes);
      }
      
      // Genre fields
      if (genre !== undefined) {
        updateFields.push(`genre = $${paramIndex++}`);
        values.push(genre);
        // A curator edit owns the genre (replaces any audio-inferred source); a blank one clears it.
        updateFields.push(`genre_source = $${paramIndex++}`);
        values.push(genre && String(genre).trim() ? 'manual' : null);
      }
      if (parent_genre !== undefined) {
        updateFields.push(`parent_genre = $${paramIndex++}`);
        values.push(parent_genre);
      } else if (genre !== undefined) {
        // Auto-calculate parent_genre if genre is provided but parent_genre is not
        const calculatedParentGenre = getParentGenre(genre);
        updateFields.push(`parent_genre = $${paramIndex++}`);
        values.push(calculatedParentGenre);
      }
      
      if (your_review !== undefined) {
        updateFields.push(`your_review = $${paramIndex++}`);
        values.push(your_review);
      }
      if (rating !== undefined) {
        updateFields.push(`rating = $${paramIndex++}`);
        values.push(rating ? parseInt(rating) : null);
      }
      
      if (updateFields.length > 0) {
        updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
        values.push(songId);
        
        await client.query(`
          UPDATE songs 
          SET ${updateFields.join(', ')}
          WHERE id = $${paramIndex}
        `, values);
      }
      
      await client.query('COMMIT');
      
      res.json({
        success: true,
        message: 'Song categorization updated successfully'
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    
  } catch (error) {
    console.error('Error updating song categorization:', error);
    res.status(500).json({ error: 'Failed to update song categorization' });
  }
});

// Update single song endpoint (for individual edits)
router.put('/update-song/:id', async (req, res) => {
  try {
    const songId = parseInt(req.params.id);
    
    // If only featured is being updated, do a simpler query
    if (typeof req.body.featured === 'boolean' && Object.keys(req.body).length === 1) {
      const featured = req.body.featured;
      console.log('Updating featured status:', { songId, featured });
      
      try {
        // First, let's check what columns exist
        const checkResult = await pool.query(`
          SELECT column_name 
          FROM information_schema.columns 
          WHERE table_name = 'songs' AND column_name = 'featured'
        `);
        console.log('Featured column exists:', checkResult.rows.length > 0);

        // Try a simple select first
        const selectResult = await pool.query(`
          SELECT id, title, featured FROM songs WHERE id = $1
        `, [songId]);
        console.log('Current song data:', selectResult.rows[0]);

        const result = await pool.query(`
          UPDATE songs 
          SET featured = $2, updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          RETURNING id, title, featured
        `, [songId, featured]);

        console.log('Update result:', result.rows[0]);
        console.log('Row count:', result.rowCount);

        if (result.rowCount === 0) {
          return res.status(404).json({ error: 'Song not found' });
        }

        // Since the RETURNING clause isn't working, let's manually construct the response
        // and verify the update worked by querying again
        console.log('FEATURED UPDATE: Querying database after update...');
        const verifyQuery = await pool.query('SELECT id, title, featured FROM songs WHERE id = $1', [songId]);
        console.log('FEATURED UPDATE: Verify query result:', verifyQuery.rows[0]);
        
        const responseData = {
          success: true,
          song: verifyQuery.rows[0] || {
            id: songId,
            title: 'Unknown',
            featured: featured
          }
        };
        console.log('FEATURED UPDATE: Sending response:', responseData);
        
        return res.json(responseData);
      } catch (dbError) {
        console.error('Database error in featured update:', dbError);
        return res.status(500).json({ error: 'Database error: ' + dbError.message });
      }
    }

    // Handle categorization updates
    const {
      featured
    } = req.body;

    // Build dynamic query based on provided fields
    const fields = [];
    const values = [songId];
    let paramCount = 1;

    if (featured !== undefined) {
      paramCount++;
      fields.push(`featured = $${paramCount}`);
      values.push(featured);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');

    const result = await pool.query(`
      UPDATE songs 
      SET ${fields.join(', ')}
      WHERE id = $1
      RETURNING id, title, featured
    `, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Song not found' });
    }

    res.json({
      success: true,
      song: result.rows[0]
    });

  } catch (error) {
    console.error('Error updating song:', error);
    res.status(500).json({
      error: 'Failed to update song',
      details: error.message
    });
  }
});

// Remove a song (mark as deleted or actually delete)
router.delete('/songs/:id', async (req, res) => {
  try {
    const songId = parseInt(req.params.id);
    const { reason = 'duplicate' } = req.body;
    
    console.log(`Removing song ${songId} for reason: ${reason}`);
    
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Get song info before deletion
      const songInfo = await client.query(`
        SELECT s.id, s.title, s.spotify_id, string_agg(a.name, ', ') as artists
        FROM songs s
        LEFT JOIN song_artists sa ON s.id = sa.song_id
        LEFT JOIN artists a ON sa.artist_id = a.id
        WHERE s.id = $1
        GROUP BY s.id, s.title, s.spotify_id
      `, [songId]);
      
      if (songInfo.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Song not found' });
      }
      
      const song = songInfo.rows[0];
      
      // Delete related records (cascading should handle most, but let's be explicit)
      await client.query('DELETE FROM song_artists WHERE song_id = $1', [songId]);
      await client.query('DELETE FROM youtube_videos WHERE song_id = $1', [songId]);
      await client.query('DELETE FROM playlist_songs WHERE song_id = $1', [songId]);
      
      // Delete the song itself
      const deleteResult = await client.query('DELETE FROM songs WHERE id = $1', [songId]);
      
      await client.query('COMMIT');
      
      res.json({
        success: true,
        message: `Song "${song.title}" by ${song.artists} has been removed`,
        deletedSong: song,
        reason
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    
  } catch (error) {
    console.error('Error removing song:', error);
    res.status(500).json({
      error: 'Failed to remove song',
      details: error.message
    });
  }
});

// ==================== Enrichment (YouTube / lyrics links / completion stats) ====================

// Save YouTube video endpoint (admin only)
router.post('/save-youtube-video', async (req, res) => {
  try {
    const { song_id, youtube_url } = req.body;
    
    if (!song_id || !youtube_url) {
      return res.status(400).json({
        success: false,
        error: 'Song ID and YouTube URL are required'
      });
    }
    
    // Utility function to extract YouTube video ID from URL
    const extractYouTubeId = (url) => {
      if (!url) return null;
      
      const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
        /^([a-zA-Z0-9_-]{11})$/ // Direct video ID
      ];
      
      for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
      }
      
      return null;
    };
    
    // Extract YouTube ID from URL
    const youtubeId = extractYouTubeId(youtube_url);
    if (!youtubeId || !/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid YouTube URL or video ID'
      });
    }
    
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Check if video already exists for this song
      const existingVideo = await client.query(
        'SELECT id FROM youtube_videos WHERE song_id = $1 AND youtube_id = $2',
        [song_id, youtubeId]
      );
      
      if (existingVideo.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.json({
          success: true,
          message: 'Video already exists for this song'
        });
      }
      
      // Unset other primary videos for this song
      await client.query(
        'UPDATE youtube_videos SET is_primary = false WHERE song_id = $1',
        [song_id]
      );
      
      // Generate thumbnail URL
      const thumbnailUrl = `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`;
      
      // Insert new video
      const result = await client.query(`
        INSERT INTO youtube_videos (
          song_id, youtube_id, thumbnail_url, video_type, is_primary, created_at
        ) VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
        RETURNING *
      `, [song_id, youtubeId, thumbnailUrl, 'official', true]);
      
      await client.query('COMMIT');
      
      res.json({
        success: true,
        video: result.rows[0],
        message: 'YouTube video saved successfully'
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    
  } catch (error) {
    console.error('Error saving YouTube video:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to save YouTube video',
      details: error.message
    });
  }
});

// Save lyrics link endpoint (admin only)
router.post('/save-lyrics-link', async (req, res) => {
  try {
    const { song_id, lyrics_url, lyrics_source = 'other', lyrics_highlights = '', link_type = 'external' } = req.body;
    
    if (!song_id || !lyrics_url) {
      return res.status(400).json({
        success: false,
        error: 'Song ID and lyrics URL are required'
      });
    }

    // Validate URL format
    try {
      new URL(lyrics_url);
    } catch {
      return res.status(400).json({
        success: false,
        error: 'Invalid URL format'
      });
    }

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Check if song exists
      const songCheck = await client.query('SELECT id, title FROM songs WHERE id = $1', [song_id]);
      if (songCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          error: 'Song not found'
        });
      }

      // Check if lyrics columns exist
      const columnCheck = await client.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = 'songs' 
        AND table_schema = 'public'
        AND column_name IN ('lyrics_url', 'lyrics_source', 'lyrics_highlights')
      `);
      
      const existingColumns = columnCheck.rows.map(row => row.column_name);
      
      if (existingColumns.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          error: 'Lyrics functionality not enabled. Please run the lyrics setup script.',
          setupRequired: true
        });
      }

      // Auto-detect source from URL if not provided
      let detectedSource = lyrics_source;
      if (lyrics_url.includes('genius.com')) {
        detectedSource = 'genius';
      } else if (lyrics_url.includes('bandcamp.com')) {
        detectedSource = 'bandcamp';
      }

      // Build update query based on available columns
      let updateQuery = 'UPDATE songs SET updated_at = CURRENT_TIMESTAMP';
      let params = [];
      let paramIndex = 1;
      
      if (existingColumns.includes('lyrics_url')) {
        updateQuery += `, lyrics_url = $${paramIndex}`;
        params.push(lyrics_url);
        paramIndex++;
      }
      
      if (existingColumns.includes('lyrics_source')) {
        updateQuery += `, lyrics_source = $${paramIndex}`;
        params.push(detectedSource);
        paramIndex++;
      }
      
      if (existingColumns.includes('lyrics_highlights') && lyrics_highlights.trim()) {
        updateQuery += `, lyrics_highlights = $${paramIndex}`;
        params.push(lyrics_highlights.trim());
        paramIndex++;
      }
      
      updateQuery += ` WHERE id = $${paramIndex} RETURNING title`;
      params.push(song_id);

      const updateResult = await client.query(updateQuery, params);
      
      await client.query('COMMIT');
      
      res.json({
        success: true,
        message: 'Lyrics link saved successfully',
        song_title: updateResult.rows[0].title,
        source: detectedSource,
        columnsUpdated: existingColumns
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('Error saving lyrics link:', error);
    
    if (error.message.includes('column') && error.message.includes('does not exist')) {
      res.status(400).json({
        success: false,
        error: 'Lyrics database columns not found. Please run the lyrics setup script.',
        setupRequired: true,
        details: error.message
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to save lyrics link',
        details: error.message
      });
    }
  }
});

// Get songs missing lyrics links (admin endpoint)
router.get('/songs-missing-lyrics', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    // First check if lyrics columns exist
    const columnCheck = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'songs' 
      AND table_schema = 'public'
      AND column_name IN ('lyrics_url', 'lyrics_source')
    `);
    
    const hasLyricsColumns = columnCheck.rows.length > 0;
    
    let songsQuery, countQuery;
    
    if (hasLyricsColumns) {
      // Full query with lyrics support
      songsQuery = `
        SELECT 
          s.id,
          s.title,
          string_agg(a.name, ', ') as artists,
          s.popularity,
          s.lyrics_url,
          s.created_at
        FROM songs s
        LEFT JOIN song_artists sa ON s.id = sa.song_id
        LEFT JOIN artists a ON sa.artist_id = a.id
        WHERE s.lyrics_url IS NULL OR s.lyrics_url = ''
        GROUP BY s.id, s.title, s.popularity, s.lyrics_url, s.created_at
        ORDER BY
          s.popularity DESC NULLS LAST,
          s.title
        LIMIT $1 OFFSET $2
      `;
      
      countQuery = `
        SELECT COUNT(*) as total
        FROM songs s
        WHERE s.lyrics_url IS NULL OR s.lyrics_url = ''
      `;
    } else {
      // Fallback query without lyrics columns - show all songs
      songsQuery = `
        SELECT 
          s.id,
          s.title,
          string_agg(a.name, ', ') as artists,
          s.popularity,
          NULL as lyrics_url,
          s.created_at
        FROM songs s
        LEFT JOIN song_artists sa ON s.id = sa.song_id
        LEFT JOIN artists a ON sa.artist_id = a.id
        GROUP BY s.id, s.title, s.popularity, s.created_at
        ORDER BY
          s.popularity DESC NULLS LAST,
          s.title
        LIMIT $1 OFFSET $2
      `;
      
      countQuery = `SELECT COUNT(*) as total FROM songs`;
    }

    // Get songs
    const songsResult = await pool.query(songsQuery, [limit, offset]);

    // Get total count
    const countResult = await pool.query(countQuery);

    const total = parseInt(countResult.rows[0].total);
    const pages = Math.ceil(total / limit);

    res.json({
      success: true,
      songs: songsResult.rows,
      hasLyricsSupport: hasLyricsColumns,
      pagination: {
        page,
        pages,
        limit,
        total,
        hasNext: page < pages,
        hasPrev: page > 1
      },
      message: hasLyricsColumns ? undefined : 'Lyrics columns not found - run setup script to enable lyrics functionality'
    });

  } catch (error) {
    console.error('Error fetching songs missing lyrics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch songs missing lyrics',
      details: error.message
    });
  }
});

// ==================== Data quality ====================

// Detect potential duplicate songs
router.get('/duplicate-songs', async (req, res) => {
  try {
    console.log('Detecting duplicate songs...');
    
    // Every non-rejected song with its lyrics/analysis/video flags (services/duplicates.js)
    const songs = await loadSongs(pool);

    const dismissed = await getDismissedPairKeys(pool);
    const duplicateGroups = findDuplicateGroups(songs, dismissed);

    console.log(`Found ${duplicateGroups.length} potential duplicate groups`);

    res.json({
      success: true,
      duplicateGroups,
      summary: {
        totalSongs: songs.length,
        duplicateGroups: duplicateGroups.length,
        songsInDuplicates: duplicateGroups.reduce((sum, group) => sum + group.songs.length, 0)
      }
    });

  } catch (error) {
    console.error('Error detecting duplicate songs:', error);
    res.status(500).json({
      error: 'Failed to detect duplicate songs',
      details: error.message
    });
  }
});

// Record a curator "not a duplicate" decision for a whole group (all pairs).
router.post('/duplicate-dismiss', async (req, res) => {
  try {
    const { songIds } = req.body || {};
    if (!Array.isArray(songIds) || songIds.length < 2) {
      return res.status(400).json({ error: 'songIds must be an array of at least two song ids' });
    }
    const n = await dismissGroup(pool, songIds);
    res.json({ success: true, dismissed: n });
  } catch (error) {
    console.error('Error dismissing duplicate group:', error);
    res.status(500).json({ error: 'Failed to dismiss duplicate group', details: error.message });
  }
});

// Check for Spotify songs that may have been removed/unavailable
router.get('/spotify-validation', async (req, res) => {
  try {
    console.log('Validating Spotify songs...');
    
    // Get songs that might have issues (no preview URL, very low popularity, etc.)
    const suspiciousResult = await pool.query(`
      SELECT 
        s.id,
        s.title,
        s.spotify_id,
        s.spotify_url,
        s.preview_url,
        s.popularity,
        s.available_markets,
        s.created_at,
        string_agg(a.name, ', ' ORDER BY a.name) as artists,
        al.name as album_name
      FROM songs s
      LEFT JOIN song_artists sa ON s.id = sa.song_id
      LEFT JOIN artists a ON sa.artist_id = a.id
      LEFT JOIN albums al ON s.album_id = al.id
      WHERE s.data_source = 'spotify' AND (
        s.popularity = 0 OR 
        s.preview_url IS NULL
      )
      GROUP BY s.id, s.title, s.spotify_id, s.spotify_url, s.preview_url, s.popularity, s.available_markets, s.created_at, al.name
      ORDER BY s.popularity ASC, s.created_at DESC
    `);
    
    const suspiciousSongs = suspiciousResult.rows
      .map(song => ({
        ...song,
        marketCount: song.available_markets ? song.available_markets.length : 0,
        issues: [
          ...(song.popularity === 0 ? ['Zero popularity score'] : []),
          ...(!song.preview_url ? ['No preview URL available'] : []),
          ...(!song.available_markets || song.available_markets.length < 10 ? ['Limited market availability'] : [])
        ]
      }))
      .filter(song => song.issues.length > 0); // Only return songs with actual issues
    
    res.json({
      success: true,
      suspiciousSongs,
      summary: {
        totalChecked: suspiciousSongs.length,
        zeroPopularity: suspiciousSongs.filter(s => s.popularity === 0).length,
        noPreview: suspiciousSongs.filter(s => !s.preview_url).length,
        limitedMarkets: suspiciousSongs.filter(s => !s.available_markets || s.available_markets.length < 10).length
      }
    });
    
  } catch (error) {
    console.error('Error validating Spotify songs:', error);
    res.status(500).json({ 
      error: 'Failed to validate Spotify songs', 
      details: error.message 
    });
  }
});

// ==================== Sync (import-only — website is master) ====================

// Sync with Spotify playlist to detect changes
// IMPORT-ONLY sync (Session 1.2 rebuild — docs/TRUTH_SOURCE_DESIGN.md).
// The website is master: playlist tracks missing from the catalogue are added as
// status='pending' for the curator to review; nothing is flagged as removed and no
// existing song is modified. Included songs absent from the playlist are reported
// only — the curator updates Spotify by hand if desired.
router.post('/sync-spotify-playlist', async (req, res) => {
  try {
    const { getSpotifyClient, fetchPlaylistTracks, computeDiff, addTracksAsPending, DEFAULT_PLAYLIST_ID } = require('../utils/playlistSync');
    const { playlistId = DEFAULT_PLAYLIST_ID } = req.body;

    const spotifyApi = await getSpotifyClient();
    const tracks = await fetchPlaylistTracks(spotifyApi, playlistId);
    const diff = await computeDiff(pool, tracks);
    const added = await addTracksAsPending(pool, diff.missingFromCatalogue);

    res.json({
      success: true,
      summary: {
        playlistTracks: diff.playlistTrackCount,
        addedAsPending: added,
        includedNotOnPlaylist: diff.includedNotOnPlaylist.length,
        nonIncludedOnPlaylist: diff.nonIncludedOnPlaylist.length
      },
      addedSongs: diff.missingFromCatalogue.slice(0, 10).map(t => ({
        spotify_id: t.spotify_id, title: t.title,
        artists: t.artists.map(a => a.name).join(', ')
      })),
      includedNotOnPlaylist: diff.includedNotOnPlaylist.slice(0, 10),
      message: `Import-only sync: added ${added} playlist track(s) to the pending queue. ` +
        `${diff.includedNotOnPlaylist.length} included song(s) are not on the Spotify playlist ` +
        `(informational — update Spotify manually if desired). No songs were changed or flagged.`
    });

  } catch (error) {
    console.error('Error syncing Spotify playlist:', error);
    res.status(500).json({
      error: 'Failed to sync Spotify playlist', 
      details: error.message 
    });
  }
});

// Read-only playlist diff (Session 1.2 rebuild): reports differences between the
// catalogue and the Spotify playlist in both directions. Website is master — this
// endpoint never writes anything.
router.get('/spotify-playlist-mismatch', async (req, res) => {
  try {
    const { getSpotifyClient, fetchPlaylistTracks, computeDiff, DEFAULT_PLAYLIST_ID } = require('../utils/playlistSync');
    const { playlistId = DEFAULT_PLAYLIST_ID } = req.query;

    const spotifyApi = await getSpotifyClient();
    const tracks = await fetchPlaylistTracks(spotifyApi, playlistId);
    const diff = await computeDiff(pool, tracks);

    res.json({
      success: true,
      mismatchSongs: diff.includedNotOnPlaylist.map(song => ({
        ...song,
        recommendation: 'Website is master — update the Spotify playlist manually if desired'
      })),
      playlistTracksNotInCatalogue: diff.missingFromCatalogue.map(t => ({
        spotify_id: t.spotify_id, title: t.title,
        artists: t.artists.map(a => a.name).join(', '),
        recommendation: 'Run the import-only sync to add to the pending queue'
      })),
      nonIncludedOnPlaylist: diff.nonIncludedOnPlaylist,
      summary: {
        totalPlaylistTracks: diff.playlistTrackCount,
        includedNotOnPlaylist: diff.includedNotOnPlaylist.length,
        playlistTracksNotInCatalogue: diff.missingFromCatalogue.length,
        nonIncludedOnPlaylist: diff.nonIncludedOnPlaylist.length,
        playlistId: playlistId
      },
      message: `${diff.includedNotOnPlaylist.length} included song(s) not on the playlist; ` +
        `${diff.missingFromCatalogue.length} playlist track(s) not in the catalogue. Read-only report — nothing was changed.`
    });

  } catch (error) {
    console.error('Error detecting Spotify playlist mismatches:', error);
    res.status(500).json({
      error: 'Failed to detect Spotify playlist mismatches',
      details: error.message
    });
  }
});

// Spotify sync (sub-project F): live comparison + add-only push. Pull reuses POST /sync-spotify-playlist.
router.get('/spotify/compare', async (req, res) => {
  try {
    // The playlist read is cached for 60s (the card and the Songs > Spotify lists share it); ?fresh=1 forces a live read.
    const fresh = req.query.fresh === '1';
    res.json({ success: true, connected: spotifyAuth.status().connected, ...(await spotifyPush.compare(pool, { useCache: true, fresh })) });
  } catch (e) {
    console.error('spotify compare error:', e.code || 'error'); // never e.message
    res.status(502).json({ error: 'Failed to read the Spotify playlist' });
  }
});
// Is one song on the live playlist? (workbench Links panel; shares compare's 60s cached read)
router.get('/spotify/on-playlist/:songId', async (req, res) => {
  const songId = parseInt(req.params.songId, 10);
  if (!Number.isSafeInteger(songId) || songId <= 0) return res.status(400).json({ error: 'Bad song id' });
  try {
    res.json({ success: true, ...(await spotifyPush.isOnPlaylist(pool, songId)) });
  } catch (e) {
    console.error('spotify on-playlist error:', e.code || 'error'); // never e.message
    res.status(502).json({ error: 'Failed to read the Spotify playlist' });
  }
});
router.post('/spotify/push', async (req, res) => {
  try {
    const songIds = spotifyPush.parseSongIds((req.body || {}).songIds);
    const accessToken = await spotifyAuth.getAccessToken();
    res.json({ success: true, ...(await spotifyPush.pushSongs(pool, { songIds, allowDuplicates: (req.body || {}).allowDuplicates === true, accessToken })) });
  } catch (e) {
    if (e.code === 'BAD_INPUT') return res.status(400).json({ error: e.message });
    if (e.code === 'NOT_CONNECTED' || e.code === 'REAUTH' || e.code === 'BUSY') return res.status(409).json({ error: e.code, message: e.message });
    if (e.code === 'FORBIDDEN' || e.code === 'UPSTREAM' || e.code === 'RATE_LIMITED') return res.status(502).json({ error: e.code, message: e.message, added: e.added || [] });
    console.error('spotify push error:', e.code || 'error'); // never the token / body / message
    res.status(500).json({ error: 'Failed to push to Spotify' });
  }
});

// ==================== Band check (sub-project H) ====================
// Merge one band's catalogue from Spotify + Bandcamp + MusicBrainz, then add the ticked songs as pending.
// Errors are coded by the service and carry fixed strings; never log e.message (it can hold a URL/token).
const bandAdapters = bandCheck.defaultAdapters(); // one instance: MusicBrainz pacing state is shared across requests

function bandCheckError(res, e, label) {
  const status = { NOT_FOUND: 404, BAD_INPUT: 400, CONFLICT: 409, BUSY: 409, NO_IDENTITY: 409, RATE_LIMITED: 429, UPSTREAM: 502, UNREADABLE: 502 }[e.code];
  if (status) return res.status(status).json({ error: e.code, message: e.message, ...(e.artist ? { artist: e.artist } : {}) });
  console.error(`band check ${label} error:`, e.code || 'error');
  return res.status(500).json({ error: `Failed to ${label}` });
}
const bandId = (req) => { const n = parseInt(req.params.id, 10); return Number.isSafeInteger(n) && n > 0 ? n : -1; };

router.get('/band-check/bands', async (req, res) => {
  try { res.json(await bandCheck.listBands(pool, { q: String(req.query.q || '').slice(0, 100), limit: req.query.limit, offset: req.query.offset })); }
  catch (e) { bandCheckError(res, e, 'list bands'); }
});

router.get('/band-check/bands/:id/candidates', async (req, res) => {
  try {
    const candidates = await bandCheck.identifyCandidates(pool, bandId(req), String(req.query.source || ''), { query: String(req.query.q || '').slice(0, 100), adapters: bandAdapters });
    res.json({ candidates });
  } catch (e) { bandCheckError(res, e, 'find candidates'); }
});

// The label note for the band's saved Bandcamp address: { label: null } or { label: { total, mine, noMatch, others } }
router.get('/band-check/bands/:id/bandcamp-page', async (req, res) => {
  try { res.json(await bandCheck.bandcampPage(pool, bandId(req), { adapters: bandAdapters })); }
  catch (e) { bandCheckError(res, e, 'read the Bandcamp page'); }
});

router.put('/band-check/bands/:id/identity', async (req, res) => {
  try {
    const { source, value } = req.body || {};
    res.json({ identity: await bandCheck.saveIdentity(pool, bandId(req), source, value === undefined ? undefined : value) });
  } catch (e) { bandCheckError(res, e, 'save the identity'); }
});

router.get('/band-check/bands/:id', async (req, res) => {
  try {
    const result = await bandCheck.checkBand(pool, bandId(req), { adapters: bandAdapters, fresh: req.query.fresh === '1' });
    const states = Object.values(result.sources);
    if (states.length && states.every(s => s.status === 'error')) {
      return res.status(502).json({ error: 'UPSTREAM', message: 'No source could be read this time - try again in a minute', sources: result.sources });
    }
    res.json(result);
  } catch (e) { bandCheckError(res, e, 'check the band'); }
});

router.post('/band-check/bands/:id/add', async (req, res) => {
  try {
    const { keys, rejectKeys, lyricsRunId, pastedLyrics } = req.body || {};
    // Optional lyrics for the songs this add creates: pasted text by song key, plus the key's fetched text from a finished lyrics run.
    let lyrics;
    if (pastedLyrics !== undefined || lyricsRunId !== undefined) {
      const okPasted = pastedLyrics === undefined || (pastedLyrics && typeof pastedLyrics === 'object' && !Array.isArray(pastedLyrics) && Object.values(pastedLyrics).every((v) => typeof v === 'string'));
      if (!okPasted || (lyricsRunId !== undefined && typeof lyricsRunId !== 'string')) return res.status(400).json({ error: 'BAD_INPUT', message: 'pastedLyrics must map song keys to text' });
      lyrics = bandcampLyrics.resolveForApply(lyricsRunId, [...(Array.isArray(keys) ? keys : []), ...(Array.isArray(rejectKeys) ? rejectKeys : [])].filter((k) => typeof k === 'string'), pastedLyrics || {}, bandId(req));
    }
    const added = await bandCheck.addSelected(pool, bandId(req), keys, { adapters: bandAdapters, rejectKeys, lyrics });
    // the fetched text the curator saw could not be used (run expired, replaced or for another band): say so rather than silently saving less
    const lyricsRunMissing = lyricsRunId !== undefined && !bandcampLyrics.runAvailable(lyricsRunId, bandId(req));
    res.json({ success: true, ...added, ...(lyricsRunMissing ? { lyricsRunMissing: true } : {}) });
  }
  catch (e) { bandCheckError(res, e, 'add the songs'); }
});

// ==================== Bandcamp lyrics fetch ====================
// Start a run (artist or single song), poll it, then Save one fetched row. Lyrics live only in the in-memory run until
// Save. Errors are coded with fixed strings; never log e.message or the lyrics.
function bandcampLyricsError(res, e, label) {
  const status = { NOT_FOUND: 404, BAD_INPUT: 400, CONFLICT: 409, BUSY: 409, NO_IDENTITY: 409, RATE_LIMITED: 429, UPSTREAM: 502, UNREADABLE: 502 }[e.code];
  if (status) return res.status(status).json({ error: e.code, message: e.message });
  console.error(`bandcamp lyrics ${label} error:`, e.code || 'error');
  return res.status(500).json({ error: `Failed to ${label}` });
}
router.post('/bandcamp-lyrics/artist/:id', async (req, res) => {
  try { res.json(await bandcampLyrics.startArtistRun(pool, bandId(req), { adapter: bandAdapters.bandcamp })); }
  catch (e) { bandcampLyricsError(res, e, 'start the Bandcamp lyrics fetch'); }
});
router.post('/bandcamp-lyrics/song/:id', async (req, res) => {
  try { res.json(await bandcampLyrics.startSongRun(pool, bandId(req), { adapter: bandAdapters.bandcamp })); }
  catch (e) { bandcampLyricsError(res, e, 'start the Bandcamp lyrics fetch'); }
});
router.post('/bandcamp-lyrics/catalogue/:id', async (req, res) => {
  try {
    res.json(await bandcampLyrics.startCatalogueRun(pool, bandId(req), {
      adapter: bandAdapters.bandcamp,
      catalogue: (db, id) => bandCheck.catalogueForLyrics(db, id, { adapters: bandAdapters }),
    }));
  } catch (e) { bandcampLyricsError(res, e, 'start the catalogue lyrics fetch'); }
});
router.post('/bandcamp-lyrics/catalogue/:id/save', async (req, res) => {
  try {
    const { songId, key, runId, text } = req.body || {};
    const sid = Number(songId);
    if (!Number.isSafeInteger(sid) || sid <= 0) return res.status(400).json({ error: 'BAD_INPUT', message: 'songId is required' });
    res.json({ success: true, ...(await bandcampLyrics.saveHeldLyrics(pool, bandId(req), sid, {
      runId: typeof runId === 'string' ? runId : undefined, key: typeof key === 'string' ? key : undefined, text: typeof text === 'string' ? text : undefined })) });
  } catch (e) { bandcampLyricsError(res, e, 'save the lyrics'); }
});
router.get('/bandcamp-lyrics/runs/:runId', (req, res) => {
  try { res.set('Cache-Control', 'no-store').json(bandcampLyrics.getRun(String(req.params.runId))); }
  catch (e) { bandcampLyricsError(res, e, 'read the Bandcamp lyrics run'); }
});
router.post('/bandcamp-lyrics/runs/:runId/save', async (req, res) => {
  try {
    const songId = Number((req.body || {}).songId);
    if (!Number.isSafeInteger(songId) || songId <= 0) return res.status(400).json({ error: 'BAD_INPUT', message: 'songId is required' });
    res.json({ success: true, ...(await bandcampLyrics.saveFetched(pool, String(req.params.runId), songId)) });
  } catch (e) { bandcampLyricsError(res, e, 'save the fetched lyrics'); }
});

// ==================== Playlist cross-check ====================
// Compare someone else's public Spotify playlist with the catalogue, then import / reject the chosen tracks.
// Errors are coded by the service with fixed strings; never log e.message (it can hold a URL/token).
function crosscheckError(res, e, label) {
  const status = { BAD_INPUT: 400, NOT_READABLE: 404, BUSY: 409, RATE_LIMITED: 429, UPSTREAM: 502 }[e.code];
  if (status) return res.status(status).json({ error: e.code, message: e.message });
  console.error(`playlist cross-check ${label} error:`, e.code || 'error');
  return res.status(500).json({ error: `Failed to ${label}` });
}
router.get('/playlist-crosscheck', async (req, res) => {
  try { res.json(await playlistCrosscheck.compare(pool, { input: String(req.query.url || '').slice(0, 300), fresh: req.query.fresh === '1' })); }
  catch (e) { crosscheckError(res, e, 'compare the playlist'); }
});
router.post('/playlist-crosscheck/apply', async (req, res) => {
  try {
    const { url, importIds, rejectIds, lyrics } = req.body || {};
    res.json({ success: true, ...(await playlistCrosscheck.apply(pool, { input: String(url || '').slice(0, 300), importIds, rejectIds, lyrics })) });
  } catch (e) { crosscheckError(res, e, 'apply the choices'); }
});

// ==================== Artists ====================

function artistError(res, e, label) {
  const status = { NOT_FOUND: 404, BAD_INPUT: 400, CONFLICT: 409, NO_IDENTITY: 409, RATE_LIMITED: 429, UPSTREAM: 502, UNREADABLE: 502 }[e.code];
  if (status) return res.status(status).json({ error: e.code, message: e.message });
  console.error(`artists ${label} error:`, e.code || 'error');
  return res.status(500).json({ error: `Failed to ${label}` });
}
const artistId = (req) => { const n = parseInt(req.params.id, 10); return Number.isSafeInteger(n) && n > 0 ? n : -1; };

// Static path first so ':id' never swallows it.
router.get('/artists/queues', async (req, res) => {
  try {
    const c = await artistsSvc.counts(pool);
    res.json({ queues: artistsSvc.QUEUES.map(q => ({ ...q, count: c[q.key] })) });
  } catch (e) { artistError(res, e, 'count artists'); }
});

router.get('/artists', async (req, res) => {
  try {
    res.json(await artistsSvc.list(pool, {
      queue: String(req.query.queue || 'all'), q: String(req.query.q || '').trim().slice(0, 100),
      limit: req.query.limit, offset: req.query.offset,
    }));
  } catch (e) { artistError(res, e, 'list artists'); }
});

router.get('/artists/:id', async (req, res) => {
  try { res.json(await artistsSvc.get(pool, artistId(req))); }
  catch (e) { artistError(res, e, 'read the artist'); }
});

router.put('/artists/:id', async (req, res) => {
  try { res.json(await artistsSvc.update(pool, artistId(req), req.body || {})); }
  catch (e) { artistError(res, e, 'update the artist'); }
});

// --- Artist facts (Facts panel). Proposals are a read of MusicBrainz and never write; saves are the curator's accept/edit. ---
const memberId = (req) => { const n = parseInt(req.params.memberId, 10); return Number.isSafeInteger(n) && n > 0 ? n : -1; };
router.get('/artists/:id/facts', async (req, res) => {
  try { res.json(await artistFacts.getFacts(pool, artistId(req))); }
  catch (e) { artistError(res, e, 'read the facts'); }
});
router.put('/artists/:id/facts', async (req, res) => {
  try { res.json(await artistFacts.saveFacts(pool, artistId(req), req.body || {})); }
  catch (e) { artistError(res, e, 'save the facts'); }
});
router.get('/artists/:id/facts/proposals', async (req, res) => {
  try { res.json(await artistFacts.proposeFromMusicBrainz(pool, artistId(req), { adapters: bandAdapters })); }
  catch (e) { artistError(res, e, 'read MusicBrainz'); }
});
router.post('/artists/:id/facts/members', async (req, res) => {
  try { res.json(await artistFacts.addMember(pool, artistId(req), req.body || {})); }
  catch (e) { artistError(res, e, 'add the member'); }
});
router.put('/artists/:id/facts/members/:memberId', async (req, res) => {
  try { res.json(await artistFacts.updateMember(pool, artistId(req), memberId(req), req.body || {})); }
  catch (e) { artistError(res, e, 'update the member'); }
});
router.delete('/artists/:id/facts/members/:memberId', async (req, res) => {
  try { res.json(await artistFacts.removeMember(pool, artistId(req), memberId(req))); }
  catch (e) { artistError(res, e, 'remove the member'); }
});

// --- Artist enrichment review (the analysis project's staged proposals). Static /enrichment/* paths do not collide with /artists/:id. ---
router.get('/enrichment/queues', async (req, res) => {
  try {
    const c = await artistEnrichment.counts(pool);
    res.json({ queues: artistEnrichment.QUEUES.map(q => ({ ...q, count: c[q.key] })) });
  } catch (e) { artistError(res, e, 'count the enrichment queues'); }
});
router.get('/enrichment/queue', async (req, res) => {
  try {
    res.json(await artistEnrichment.list(pool, {
      queue: String(req.query.queue || ''), q: String(req.query.q || '').trim().slice(0, 100),
      limit: req.query.limit, offset: req.query.offset,
    }));
  } catch (e) { artistError(res, e, 'list the enrichment queue'); }
});
router.get('/artists/:id/enrichment', async (req, res) => {
  try { res.json(await artistEnrichment.getReview(pool, artistId(req))); }
  catch (e) { artistError(res, e, 'read the enrichment review'); }
});
router.put('/artists/:id/enrichment/match', async (req, res) => {
  try { res.json(await artistEnrichment.decideMatch(pool, artistId(req), (req.body || {}).decision)); }
  catch (e) { artistError(res, e, 'save the match decision'); }
});
router.post('/artists/:id/enrichment/accept', async (req, res) => {
  try {
    const { field, member } = req.body || {};
    const hasField = field !== undefined, hasMember = member !== undefined;
    if (hasField === hasMember) return res.status(400).json({ error: 'BAD_INPUT', message: 'Send exactly one of field or member' });
    if (typeof (hasField ? field : member) !== 'string') return res.status(400).json({ error: 'BAD_INPUT', message: 'field and member must be text' });
    res.json(hasField ? await artistEnrichment.acceptField(pool, artistId(req), field) : await artistEnrichment.acceptMember(pool, artistId(req), member));
  } catch (e) { artistError(res, e, 'accept the proposal'); }
});
// Saves one suggested link (Bandcamp or website) on the curator's click; the server writes its own copy of the address.
router.post('/artists/:id/enrichment/accept-link', async (req, res) => {
  try {
    const { row, url } = req.body || {};
    if (typeof row !== 'string' || typeof url !== 'string') return res.status(400).json({ error: 'BAD_INPUT', message: 'row and url must be text' });
    res.json(await artistEnrichment.acceptLink(pool, artistId(req), { row, url }));
  } catch (e) { artistError(res, e, 'accept the link'); }
});
// Does a saved or suggested Bandcamp page have the artist's published songs? Read-only. The suggestions are asked for
// here because only this file may require the enrichment service.
router.post('/artists/:id/check-songs', async (req, res) => {
  try {
    const { url } = req.body || {};
    if (typeof url !== 'string') return res.status(400).json({ error: 'BAD_INPUT', message: 'url must be text' });
    const id = artistId(req);
    const review = await artistEnrichment.getReview(pool, id);
    res.json(await songCheck.checkSongs(pool, id, url, { suggested: review.links.bandcamp.map((s) => s.url), adapter: bandAdapters.bandcamp }));
  } catch (e) { bandCheckError(res, e, 'check the songs'); }
});
// Takes one staged Story value (bio, advocacy notes or stance) on the curator's click; the client names only the field.
router.post('/artists/:id/enrichment/accept-story', async (req, res) => {
  try {
    const { field } = req.body || {};
    if (typeof field !== 'string') return res.status(400).json({ error: 'BAD_INPUT', message: 'field must be text' });
    res.json(await artistEnrichment.acceptStory(pool, artistId(req), field));
  } catch (e) { artistError(res, e, 'accept the story suggestion'); }
});
router.post('/artists/:id/enrichment/accept-all', async (req, res) => {
  try { res.json(await artistEnrichment.acceptAll(pool, artistId(req))); }
  catch (e) { artistError(res, e, 'accept all proposals'); }
});
router.put('/artists/:id/enrichment/finish', async (req, res) => {
  try {
    const { finished } = req.body || {};
    if (typeof finished !== 'boolean') return res.status(400).json({ error: 'BAD_INPUT', message: 'finished must be true or false' });
    res.json(await artistEnrichment.finish(pool, artistId(req), finished));
  } catch (e) { artistError(res, e, 'update the review status'); }
});

// --- Site text (Admin > Site text): static text of a few public pages (services/siteFields.js) and the Markdown pages and
// stories (services/contentPages.js). Keys and ids are only ever looked up in Maps; error text is fixed. ---
function textError(res, e, label) {
  const status = { NOT_FOUND: 404, BAD_INPUT: 400 }[e.code];
  if (status) return res.status(status).json({ error: e.code, message: e.message });
  console.error(`site text ${label} error:`, e.code || 'error');
  return res.status(500).json({ error: `Failed to ${label}` });
}
const textKey = (req) => (/^[a-z0-9.]{1,60}$/.test(req.params.key) ? req.params.key : '');
router.get('/site-text', async (req, res) => {
  try { res.json(await siteFields.list(pool)); } catch (e) { textError(res, e, 'read the site text'); }
});
router.put('/site-text/:key', async (req, res) => {
  try { res.json({ success: true, ...(await siteFields.save(pool, textKey(req), (req.body || {}).text)) }); } catch (e) { textError(res, e, 'save the text'); }
});
router.delete('/site-text/:key', async (req, res) => {
  try { res.json({ success: true, ...(await siteFields.reset(pool, textKey(req))) }); } catch (e) { textError(res, e, 'reset the text'); }
});

// --- Markdown pages (About, How the analysis works, Accessibility) and the Data stories: the curator edits the files behind
// GET /api/content/:slug and /api/stories/:slug. A story is checked by loading it before it is saved. ---
router.get('/pages', (req, res) => res.json(contentPages.list()));
router.get('/pages/:slug', async (req, res) => {
  try { res.json(await contentPages.readPage(contentPages.DATA_DIR, req.params.slug)); } catch (e) { textError(res, e, 'read the page'); }
});
router.put('/pages/:slug', async (req, res) => {
  try { res.json({ success: true, ...(await contentPages.writePage(contentPages.DATA_DIR, req.params.slug, (req.body || {}).markdown, { db: pool })) }); }
  catch (e) { textError(res, e, 'save the page'); }
});

// --- Fill safe facts: bulk fill-only Accept all across the To review queue. Only the two named parameters reach the service
// (dryRun is true unless the body says false; limit is clamped by the service); the error text is fixed. ---
router.post('/enrichment/fill-safe', async (req, res) => {
  try {
    const b = req.body || {};
    res.json(await artistEnrichment.fillSafe(pool, { dryRun: b.dryRun !== false, limit: b.limit }));
  } catch (e) { artistError(res, e, 'fill the safe facts'); }
});

// --- Country review: bulk confirmation of artists' countries from the staged proposals. Static /countries paths. The client
// names an artist and optionally a country; the server derives the source (see artistEnrichment.saveCountries). ---
router.get('/countries/counts', async (req, res) => {
  try { res.json(await artistEnrichment.countryCounts(pool)); }
  catch (e) { artistError(res, e, 'count the countries to review'); }
});
router.get('/countries', async (req, res) => {
  try { res.json(await artistEnrichment.countryQueue(pool, { tier: req.query.tier })); }
  catch (e) { artistError(res, e, 'list the countries to review'); }
});
router.post('/countries/save', async (req, res) => {
  try { res.json(await artistEnrichment.saveCountries(pool, (req.body || {}).items)); }
  catch (e) { artistError(res, e, 'save the countries'); }
});

// --- Language review: bulk confirmation of detected languages for live songs with none. The client names only song ids;
// the server re-reads each suggestion (see curation.saveLanguageChoices). Static paths. ---
router.get('/language-review/counts', async (req, res) => {
  try { res.json(await curation.languageReviewCounts(pool)); }
  catch (e) { artistError(res, e, 'count the languages to review'); }
});
router.get('/language-review', async (req, res) => {
  try {
    const tier = ['english', 'other', 'low'].includes(req.query.tier) ? req.query.tier : 'english';
    res.json({ tier, rows: await curation.languageReviewRows(pool, { tier }) });
  } catch (e) { artistError(res, e, 'list the languages to review'); }
});
router.post('/language-review/save', async (req, res) => {
  try { res.json(await curation.saveLanguageChoices(pool, (req.body || {}).items)); }
  catch (e) { artistError(res, e, 'save the languages'); }
});

// --- Artist merge (piece 3). ':id' is the duplicate that would disappear (the loser); the keeper is named by the client.
// Preview is read-only; merge needs the preview's hash, so it refuses if either artist changed since. ---
const keeperParam = (v) => (typeof v === 'string' && /^\d{1,10}$/.test(v) ? Number(v) : -1);
router.get('/artists/:id/merge-preview', async (req, res) => {
  try { res.json(await artistMerge.preview(pool, keeperParam(req.query.keeper), artistId(req))); }
  catch (e) { artistError(res, e, 'preview the merge'); }
});
router.post('/artists/:id/merge', async (req, res) => {
  try {
    const { keeper, hash } = req.body || {};
    if (!Number.isSafeInteger(keeper) || keeper <= 0) return res.status(400).json({ error: 'BAD_INPUT', message: 'keeper must be an artist id' });
    if (typeof hash !== 'string' || !hash) return res.status(400).json({ error: 'BAD_INPUT', message: 'hash must come from the merge preview' });
    res.json(await artistMerge.merge(pool, keeper, artistId(req), hash));
  } catch (e) { artistError(res, e, 'merge the artists'); }
});

// ==================== Playlists ====================
// The public playlist routes are read-only; deleting a playlist is an admin action (the Manage Playlists tab).
router.delete('/playlists/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid playlist id' });
  try {
    const result = await pool.query('DELETE FROM playlists WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Playlist not found' });
    res.json({ message: 'Playlist deleted successfully' });
  } catch (error) {
    console.error('Error deleting playlist:', error.code || 'error');
    res.status(500).json({ error: 'Failed to delete playlist' });
  }
});

// ==================== Leads ====================
// Bands to look into later: captured by name, promoted into an artist workbench. Admin-only; never read by a public route.
function leadError(res, e, label) {
  const status = { NOT_FOUND: 404, BAD_INPUT: 400 }[e.code];
  if (status) return res.status(status).json({ error: e.code, message: e.message });
  console.error(`leads ${label} error:`, e.code || 'error');
  return res.status(500).json({ error: `Failed to ${label}` });
}
const leadId = (req) => { const n = parseInt(req.params.id, 10); return Number.isSafeInteger(n) && n > 0 ? n : -1; };
router.get('/leads', async (req, res) => {
  try { res.json(await leadsSvc.listLeads(pool, { status: req.query.status || 'new' })); }
  catch (e) { leadError(res, e, 'list the leads'); }
});
router.post('/leads', async (req, res) => {
  try {
    const { name, note, song, url } = req.body || {};
    const r = await leadsSvc.addLead(pool, { name, note, song, url, origin: 'manual' });
    res.status(r.status === 'added' ? 201 : 200).json(r);
  } catch (e) { leadError(res, e, 'add the lead'); }
});
router.put('/leads/:id', async (req, res) => {
  try { res.json(await leadsSvc.updateLead(pool, leadId(req), req.body || {})); }
  catch (e) { leadError(res, e, 'update the lead'); }
});
router.post('/leads/:id/promote', async (req, res) => {
  try { res.json(await leadsSvc.promoteLead(pool, leadId(req))); }
  catch (e) { leadError(res, e, 'promote the lead'); }
});
router.delete('/leads/:id', async (req, res) => {
  try { res.json(await leadsSvc.deleteLead(pool, leadId(req))); }
  catch (e) { leadError(res, e, 'delete the lead'); }
});

// ==================== Staging / lifecycle ====================

// --- Publication staging (Session 1.2b — docs/PUBLICATION_STAGING_DESIGN.md) ---
// status stays the curator's inclusion decision; published is the "ready to show"
// dimension. Publishing is always an explicit curator action.

router.post('/songs/:id/publish', async (req, res) => {
  try {
    const result = await pool.query(`
      UPDATE songs SET published = true, published_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND status = 'included'
      RETURNING id, title, published, published_at`, [req.params.id]);
    if (result.rows.length === 0) {
      const exists = await pool.query(`SELECT status FROM songs WHERE id = $1`, [req.params.id]);
      if (exists.rows.length === 0) return res.status(404).json({ error: 'Song not found' });
      return res.status(409).json({
        error: `Only included songs can be published (song is '${exists.rows[0].status}')`
      });
    }
    res.json({ success: true, song: result.rows[0], message: `Published: ${result.rows[0].title}` });
  } catch (error) {
    console.error('Error publishing song:', error);
    res.status(500).json({ error: 'Failed to publish song', details: error.message });
  }
});

router.post('/songs/:id/unpublish', async (req, res) => {
  try {
    const result = await pool.query(`
      UPDATE songs SET published = false, published_at = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, title, published`, [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Song not found' });
    res.json({ success: true, song: result.rows[0], message: `Unpublished: ${result.rows[0].title}` });
  } catch (error) {
    console.error('Error unpublishing song:', error);
    res.status(500).json({ error: 'Failed to unpublish song', details: error.message });
  }
});

router.post('/songs/:id/feature', async (req, res) => {
  try {
    const song = await curation.setFeatured(pool, parseInt(req.params.id), true);
    res.json({ success: true, song, message: `Featured: ${song.title}` });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    console.error('feature error:', e);
    res.status(500).json({ error: 'Failed to feature song', details: e.message });
  }
});

router.post('/songs/:id/unfeature', async (req, res) => {
  try {
    const song = await curation.setFeatured(pool, parseInt(req.params.id), false);
    res.json({ success: true, song, message: `Unfeatured: ${song.title}` });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    console.error('unfeature error:', e);
    res.status(500).json({ error: 'Failed to unfeature song', details: e.message });
  }
});

// ---- Session 1.4 staging queue ----
router.get('/staging', async (req, res) => {
  try {
    const { queue, q, limit, offset } = req.query;
    const out = await staging.listQueue(pool, {
      queue, q: q || '', limit: limit ? parseInt(limit) : null, offset: offset ? parseInt(offset) : 0,
    });
    res.json(out);
  } catch (e) {
    if (e.code === 'BAD_QUEUE') return res.status(400).json({ error: 'Unknown queue' });
    if (e.code === 'Q_REQUIRED') return res.status(400).json({ error: 'A search term (q) is required for the live queue' });
    console.error('staging list error:', e);
    res.status(500).json({ error: 'Failed to list queue', details: e.message });
  }
});

router.post('/songs/:id/include', async (req, res) => {
  try {
    const song = await staging.includeSong(pool, parseInt(req.params.id), { publish: req.body && req.body.publish === true });
    res.json({ success: true, song, message: `Included${song.published ? ' & published' : ''}: ${song.title}` });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    console.error('include error:', e);
    res.status(500).json({ error: 'Failed to include song', details: e.message });
  }
});

router.post('/songs/:id/reject', async (req, res) => {
  try {
    const song = await staging.rejectSong(pool, parseInt(req.params.id));
    res.json({ success: true, song, message: `Rejected: ${song.title}` });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    console.error('reject error:', e);
    res.status(500).json({ error: 'Failed to reject song', details: e.message });
  }
});

router.post('/songs/:id/play-link', async (req, res) => {
  try {
    const song = await staging.setPlayLink(pool, parseInt(req.params.id), req.body || {});
    res.json({ success: true, song, message: `Play link saved: ${song.title}` });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    if (e.code === 'BAD_INPUT') return res.status(400).json({ error: e.message });
    console.error('play-link error:', e);
    res.status(500).json({ error: 'Failed to save play link', details: e.message });
  }
});

router.post('/songs/:id/attach-spotify', async (req, res) => {
  try {
    const result = await staging.attachSpotifyToSong(pool, parseInt(req.params.id));
    res.json({ success: true, ...result });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    console.error('attach-spotify error:', e);
    res.status(500).json({ error: 'Failed to attach Spotify', details: e.message });
  }
});

router.post('/staging/candidates', async (req, res) => {
  try {
    const urls = (req.body && req.body.urls) || [];
    if (!Array.isArray(urls) || urls.length === 0) return res.status(400).json({ error: 'Provide urls: [] (Spotify track/playlist URLs)' });
    const { tracks, invalid } = await staging.resolveSpotifyUrls(urls);
    const { added, skippedExisting } = await staging.insertCandidates(pool, tracks);
    res.json({ success: true, added, skippedExisting, invalid });
  } catch (e) {
    console.error('candidates error:', e);
    res.status(500).json({ error: 'Failed to import candidates', details: e.message });
  }
});

// ==================== Submissions Inbox (Sub-project C) ====================
// Community suggestions awaiting a decision, oldest first. Accept bridges into the
// pending queue (staging dedupes); dismiss rejects. Both 409 unless still pending.

function inboxError(res, e, label) {
  if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Submission not found' });
  if (e.code === 'NOT_PENDING') return res.status(409).json({ error: e.message });
  console.error(`inbox ${label} error:`, e);
  return res.status(500).json({ error: `Failed to ${label}`, details: e.message });
}

router.get('/curation/inbox', async (req, res) => {
  try {
    res.json({ rows: await inbox.listInbox(pool) });
  } catch (e) { inboxError(res, e, 'load the inbox'); }
});

router.post('/curation/inbox/:id/accept', async (req, res) => {
  try {
    const out = await inbox.acceptSubmission(pool, parseInt(req.params.id));
    res.json({ success: true, ...out });
  } catch (e) { inboxError(res, e, 'accept the submission'); }
});

router.post('/curation/inbox/:id/dismiss', async (req, res) => {
  try {
    await inbox.dismissSubmission(pool, parseInt(req.params.id), (req.body || {}).note);
    res.json({ success: true });
  } catch (e) { inboxError(res, e, 'dismiss the submission'); }
});

// ==================== Visitor reports (public suggestions) ====================
// Corrections, broken links and vegan-stance notes pulled from the host. They are only read and marked here:
// Done and Dismiss change the report's status and nothing else.
router.get('/curation/reports', async (req, res) => {
  try {
    res.json({ rows: await suggestionReports.listReports(pool) });
  } catch (e) { inboxError(res, e, 'load the reports'); }
});

for (const [action, status] of [['done', 'done'], ['dismiss', 'dismissed']]) {
  router.post(`/curation/reports/:id/${action}`, async (req, res) => {
    try {
      await suggestionReports.setReportStatus(pool, req.params.id, status);
      res.json({ success: true });
    } catch (e) { inboxError(res, e, `mark the report ${status}`); }
  });
}

// ==================== Curation workbench (Sub-project A) ====================

router.get('/curation/queue', async (req, res) => {
  try {
    const { queue, q, limit, offset, pair, sort, tier } = req.query;
    const out = await curation.listCurationQueue(pool, {
      queue, q: q || '', limit: limit ? parseInt(limit) : null, offset: offset ? parseInt(offset) : 0,
      pair: pair || null, sort: sort || null, tier: tier || null,
    });
    res.json(out);
  } catch (e) {
    if (e.code === 'BAD_QUEUE') return res.status(400).json({ error: 'Unknown queue' });
    console.error('curation queue error:', e);
    res.status(500).json({ error: 'Failed to list queue', details: e.message });
  }
});

router.get('/curation/genre-conflict-pairs', async (req, res) => {
  try {
    res.json({ pairs: await curation.genreConflictPairs(pool) });
  } catch (e) {
    console.error('genre conflict pairs error:', e);
    res.status(500).json({ error: 'Failed to load genre conflicts', details: e.message });
  }
});

router.get('/curation/counts', async (req, res) => {
  try {
    res.json(await curation.queueCounts(pool));
  } catch (e) {
    console.error('curation counts error:', e);
    res.status(500).json({ error: 'Failed to load queue counts', details: e.message });
  }
});

router.get('/junk-lyrics', async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 100, 1), 500);
    const offset = Math.max(parseInt(req.query.offset) || 0, 0);
    res.json({ rows: await junkLyrics.listJunk(pool, { limit, offset }) });
  } catch (e) {
    console.error('junk lyrics list error:', e);
    res.status(500).json({ error: 'Failed to list junk lyrics', details: e.message });
  }
});

router.post('/junk-lyrics/scan', async (req, res) => {
  try {
    res.json(await junkLyrics.scan(pool));
  } catch (e) {
    console.error('junk lyrics scan error:', e);
    res.status(500).json({ error: 'Scan failed', details: e.message });
  }
});

router.post('/workbench/:id/junk-dismiss', async (req, res) => {
  try {
    await junkLyrics.dismiss(pool, parseInt(req.params.id));
    res.json({ success: true });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'No lyrics for that song' });
    console.error('junk dismiss error:', e);
    res.status(500).json({ error: 'Failed to dismiss', details: e.message });
  }
});

// The dashboard's snapshot of every area, in one request (see services/overview.js).
router.get('/curation/overview', async (req, res) => {
  try {
    res.json(await overviewSvc.overview(pool, { enrichmentCounts: artistEnrichment.counts }));
  } catch (e) {
    console.error('curation overview error:', e.code || 'error');
    res.status(500).json({ error: 'Failed to load the overview' });
  }
});

router.get('/curation/recent', async (req, res) => {
  try {
    res.json(await curation.recentlyEdited(pool, req.query.limit));
  } catch (e) {
    console.error('curation recent error:', e);
    res.status(500).json({ error: 'Failed to load recent activity', details: e.message });
  }
});

// Distinct languages in the catalogue — suggestion source for the workbench
// language chips. Read-only.
router.get('/languages', async (req, res) => {
  try {
    res.json({ success: true, languages: await curation.listLanguages(pool) });
  } catch (error) {
    console.error('Error fetching languages:', error);
    res.status(500).json({ error: 'Failed to fetch languages', details: error.message });
  }
});

router.post('/curation/quick-capture', async (req, res) => {
  try {
    const { id } = await curation.quickCapture(pool, req.body || {});
    res.json({ success: true, id });
  } catch (e) {
    if (e.code === 'BAD_INPUT') return res.status(400).json({ error: e.message });
    console.error('quick-capture error:', e);
    res.status(500).json({ error: 'Failed to add song', details: e.message });
  }
});

router.get('/workbench/:id', async (req, res) => {
  try {
    res.json(await curation.getWorkbench(pool, parseInt(req.params.id)));
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    console.error('workbench read error:', e);
    res.status(500).json({ error: 'Failed to load workbench', details: e.message });
  }
});

// "Fill from Spotify link": GET previews (read-only), PUT applies the chosen fields. Errors carry fixed
// messages only (services/spotifyFill.js never rethrows a Spotify error's text).
function fillError(res, e, what) {
  if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
  if (e.code === 'BAD_INPUT') return res.status(400).json({ error: e.message });
  if (e.code === 'RATE_LIMITED') return res.status(429).json({ error: e.message });
  if (e.code === 'UPSTREAM') return res.status(502).json({ error: e.message });
  console.error(`spotify fill ${what} error:`, e.code || 'unexpected');
  return res.status(500).json({ error: 'Failed to fill from Spotify' });
}
router.get('/workbench/:id/spotify-fill', async (req, res) => {
  try { res.json(await spotifyFill.preview(pool, parseInt(req.params.id))); }
  catch (e) { fillError(res, e, 'preview'); }
});
router.put('/workbench/:id/spotify-fill', async (req, res) => {
  try {
    const wb = await spotifyFill.apply(pool, parseInt(req.params.id), req.body || {});
    res.json({ success: true, workbench: wb });
  } catch (e) { fillError(res, e, 'apply'); }
});

router.put('/workbench/:id/processing', async (req, res) => {
  try {
    const row = await curation.setProcessing(pool, parseInt(req.params.id), req.body || {});
    res.json({ success: true, processing: row });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    if (e.code === 'BAD_INPUT') return res.status(400).json({ error: e.message });
    console.error('processing save error:', e);
    res.status(500).json({ error: 'Failed to save processing state', details: e.message });
  }
});

// Shared handler for the per-panel saves that return the reassembled workbench.
function panelSave(fn) {
  return async (req, res) => {
    try {
      const wb = await fn(pool, parseInt(req.params.id), req.body || {});
      res.json({ success: true, workbench: wb });
    } catch (e) {
      if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
      if (e.code === 'BAD_INPUT') return res.status(400).json({ error: e.message });
      console.error('workbench save error:', e);
      res.status(500).json({ error: 'Failed to save', details: e.message });
    }
  };
}
router.put('/workbench/:id/details',    panelSave(curation.saveDetails));
router.put('/workbench/:id/lyrics',     panelSave(curation.saveLyrics));
router.put('/workbench/:id/highlights', panelSave(curation.saveHighlights));
router.put('/workbench/:id/links',      panelSave(curation.saveLinks));
router.put('/workbench/:id/album',      panelSave(curation.saveAlbum));
router.put('/workbench/:id/genre-choice', panelSave(curation.chooseGenre));
router.put('/workbench/:id/language-choice', panelSave(curation.chooseLanguage));
router.put('/workbench/:id/cover',      panelSave(curation.setCover));
router.put('/workbench/:id/no-video',   panelSave(curation.setNoVideo));
router.put('/workbench/:id/audio-samples', panelSave(curation.setAudioSamples));
router.put('/workbench/:id/draft-rejected', panelSave(curation.setDraftRejected));
router.put('/workbench/:id/sample-source', panelSave(curation.setSampleSource));
router.put('/workbench/:id/summary',       panelSave(curation.setSummary));

router.post('/workbench/:id/videos', async (req, res) => {
  try {
    const row = await videos.addVideo(pool, parseInt(req.params.id), req.body || {});
    await videoCheck.checkAdded(pool, [row.youtube_id]);
    res.json({ success: true, video: row });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    if (e.code === 'BAD_INPUT') return res.status(400).json({ error: e.message });
    console.error('add video error:', e);
    res.status(500).json({ error: 'Failed to add video', details: e.message });
  }
});
// YouTube assist (sub-project D): search real candidates, then add several at once.
router.get('/workbench/:id/video-search', async (req, res) => {
  try {
    res.json({ success: true, ...(await youtubeSearch.findCandidatesForSong(pool, parseInt(req.params.id))) });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    if (e.code === 'QUOTA') return res.status(429).json({ error: 'quota', message: "Today's YouTube search quota is used up" });
    if (e.code === 'CONFIG') return res.status(502).json({ error: 'config', message: 'YouTube rejected the API key — check YOUTUBE_API_KEY in backend/.env and that YouTube Data API v3 is enabled for it' });
    if (e.code === 'UPSTREAM') return res.status(502).json({ error: 'upstream', message: 'YouTube search is unavailable right now' });
    console.error('video search error:', e.message); // message only: never the request URL (it holds the key)
    res.status(500).json({ error: 'Failed to search YouTube' });
  }
});
router.post('/workbench/:id/videos/bulk', async (req, res) => {
  try {
    const out = await videos.addVideos(pool, parseInt(req.params.id), (req.body || {}).videos);
    await videoCheck.checkAdded(pool, out.added.map((v) => v.youtube_id));
    res.json({ success: true, ...out });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    if (e.code === 'BAD_INPUT') return res.status(400).json({ error: e.message });
    console.error('bulk add videos error:', e);
    res.status(500).json({ error: 'Failed to add videos', details: e.message });
  }
});
// Ask YouTube which of the included songs' videos visitors can watch; the answers feed the Broken video rail.
router.post('/videos/check', async (req, res) => {
  try {
    res.json(await videoCheck.checkVideos(pool));
  } catch (e) {
    if (e.code === 'QUOTA') return res.status(429).json({ error: 'quota', message: "Today's YouTube allowance is used up. Try again tomorrow." });
    if (e.code === 'CONFIG') return res.status(502).json({ error: 'config', message: 'YouTube rejected the API key. Check YOUTUBE_API_KEY in backend/.env.' });
    if (e.code === 'NOT_SET') return res.status(400).json({ error: 'not_set', message: 'There is no YOUTUBE_API_KEY in backend/.env.' });
    if (e.code === 'UPSTREAM') return res.status(502).json({ error: 'upstream', message: 'YouTube did not answer. Try again in a moment.' });
    console.error('video check error:', e.message); // message only: never the request address (it holds the key)
    res.status(500).json({ error: 'failed', message: 'The check failed' });
  }
});

router.put('/workbench/videos/:videoId', async (req, res) => {
  try {
    res.json({ success: true, video: await videos.updateVideo(pool, parseInt(req.params.videoId), req.body || {}) });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Video not found' });
    if (e.code === 'BAD_INPUT') return res.status(400).json({ error: e.message });
    console.error('update video error:', e);
    res.status(500).json({ error: 'Failed to update video', details: e.message });
  }
});
router.put('/workbench/videos/:videoId/primary', async (req, res) => {
  try {
    res.json({ success: true, video: await videos.setPrimaryVideo(pool, parseInt(req.params.videoId)) });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Video not found' });
    console.error('set primary error:', e);
    res.status(500).json({ error: 'Failed to set primary', details: e.message });
  }
});
// The video the audio analysis hears: body { video_id: <id> | null }; null (or the primary) = the default, the primary.
router.put('/workbench/:id/audio-video', async (req, res) => {
  try {
    const raw = (req.body || {}).video_id;
    const videoId = raw == null ? null : Number(raw);
    if (videoId !== null && !Number.isInteger(videoId)) return res.status(400).json({ error: 'video_id must be a number or null' });
    res.json({ success: true, ...(await videos.setAudioVideo(pool, parseInt(req.params.id), videoId)) });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Song not found' });
    if (e.code === 'BAD_INPUT') return res.status(400).json({ error: e.message });
    console.error('set audio video error:', e);
    res.status(500).json({ error: 'Failed to set the audio video' });
  }
});
router.delete('/workbench/videos/:videoId', async (req, res) => {
  try {
    res.json({ success: true, ...(await videos.deleteVideo(pool, parseInt(req.params.videoId))) });
  } catch (e) {
    if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'Video not found' });
    console.error('delete video error:', e);
    res.status(500).json({ error: 'Failed to delete video', details: e.message });
  }
});

// ---- Platform links (Deezer / Apple Music / Tidal) ----
// The run finds links (Deezer by ISRC is saved confirmed; Apple by search is proposed); the curator confirms or rejects
// each proposed one. Only confirmed links are public (routes/spotify.js).
function platformLinksError(res, e, what) {
  if (e.code === 'BUSY') return res.status(409).json({ error: 'BUSY', message: 'A run is already in progress' });
  if (e.code === 'NOT_FOUND') return res.status(404).json({ error: 'NOT_FOUND', message: 'No such link' });
  if (e.code === 'BAD_INPUT') return res.status(400).json({ error: 'BAD_INPUT', message: e.message });
  console.error(`platform links: could not ${what}:`, e.code || 'error');   // never the message
  return res.status(500).json({ error: 'Failed', message: `Could not ${what}` });
}
router.post('/platform-links/run', async (req, res) => {
  try { res.json({ success: true, ...(await platformLinks.startRun(pool)) }); }
  catch (e) { platformLinksError(res, e, 'start the run'); }
});
router.get('/platform-links/runs/:runId', (req, res) => {
  const run = platformLinks.getRun(String(req.params.runId));
  if (!run) return res.status(404).json({ error: 'NOT_FOUND', message: 'No such run' });
  res.set('Cache-Control', 'no-store').json(run);
});
router.get('/platform-links/counts', async (req, res) => {
  try { res.json(await platformLinks.counts(pool)); } catch (e) { platformLinksError(res, e, 'read the counts'); }
});
router.post('/platform-links/confirm-exact', async (req, res) => {
  try { res.json(await platformLinks.confirmExact(pool)); } catch (e) { platformLinksError(res, e, 'confirm the exact matches'); }
});
router.get('/platform-links/song/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ error: 'BAD_INPUT', message: 'bad song id' });
    res.json({ links: await platformLinks.linksForSong(pool, id) });
  } catch (e) { platformLinksError(res, e, 'read the links'); }
});
router.put('/platform-links/song/:id/:platform', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ error: 'BAD_INPUT', message: 'bad song id' });
    res.json({ success: true, link: await platformLinks.reviewLink(pool, id, String(req.params.platform), req.body || {}) });
  } catch (e) { platformLinksError(res, e, 'review the link'); }
});

module.exports = router;