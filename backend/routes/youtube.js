const express = require('express');
const pool = require('../database/db');
const { parseId } = require('../utils/params');
const router = express.Router();

// Get YouTube videos for a specific song
router.get('/songs/:songId/videos', async (req, res) => {
  try {
    const songId = parseId(req.params.songId);
    if (songId === null) return res.status(400).json({ success: false, error: 'Invalid song id' });
    
    const result = await pool.query(`
      SELECT 
        id,
        youtube_id,
        video_title,
        video_description,
        thumbnail_url,
        video_type,
        is_primary,
        created_at,
        updated_at
      FROM youtube_videos
      WHERE song_id = $1
        AND EXISTS (SELECT 1 FROM songs WHERE id = $1 AND status = 'included' AND published = true)
      ORDER BY is_primary DESC, created_at DESC
    `, [songId]);
    
    res.json({
      success: true,
      videos: result.rows
    });
  } catch (error) {
    console.error('Error fetching YouTube videos:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch YouTube videos'
    });
  }
});

// Get primary YouTube video for a specific song
router.get('/songs/:songId/video/primary', async (req, res) => {
  try {
    const songId = parseId(req.params.songId);
    if (songId === null) return res.status(400).json({ success: false, error: 'Invalid song id' });
    
    const result = await pool.query(`
      SELECT 
        id,
        youtube_id,
        video_title,
        video_type,
        thumbnail_url
      FROM youtube_videos
      WHERE song_id = $1 AND is_primary = true
        AND EXISTS (SELECT 1 FROM songs WHERE id = $1 AND status = 'included' AND published = true)
      LIMIT 1
    `, [songId]);
    
    if (result.rows.length === 0) {
      return res.json({
        success: true,
        video: null
      });
    }
    
    res.json({
      success: true,
      video: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching primary YouTube video:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch primary YouTube video'
    });
  }
});

module.exports = router;