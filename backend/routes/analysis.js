const express = require('express');
const router = express.Router();
const pool = require('../database/db');
const analysis = require('../services/analysis');
const explore = require('../services/explore');
const referenceCodebook = require('../services/referenceCodebook');
const { isLive } = require('../services/liveSongs');
const { parseId } = require('../utils/params');

// Public, read-only qualitative analysis surface. Reads song_lyric_analysis only —
// the local-only full-text and its translated copy stay out of this router
// (see test/lyrics_privacy.test.js).

router.get('/facets', async (req, res) => {
  try {
    res.json(await analysis.facetTree(pool));
  } catch (e) {
    console.error('facets error:', e);
    res.status(500).json({ error: 'Failed to load facets' });
  }
});

// The About → Reference page in one response: the complete vocabulary with definitions and
// live counts, plus the coverage block the explainer's honesty section renders. Unlike
// /facets this keeps zero-count terms — a term no song carries is information on a glossary.
router.get('/codebook', async (req, res) => {
  try {
    res.json(await referenceCodebook.payload(pool));
  } catch (e) {
    console.error('codebook error:', e);
    res.status(500).json({ error: 'Failed to load the codebook' });
  }
});

// The whole Explore map in one response: spaces, colour-by legends, coverage and points.
// Publish-filtered — unlike the retired public/vector_space.json, which leaked 24 non-live songs.
router.get('/explore/points', async (req, res) => {
  try {
    res.json(await explore.mapPayload(pool));
  } catch (e) {
    console.error('explore points error:', e);
    res.status(500).json({ error: 'Failed to load explore points' });
  }
});

// Two tabs (message / sound) plus the genre fallback, in one response.
router.get('/songs/:id/similar', async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: 'Bad song id' });
    if (!(await isLive(pool, id))) return res.status(404).json({ error: 'Song not found' });
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 6, 1), 24);
    res.json(await explore.similarFor(pool, id, limit));
  } catch (e) {
    console.error('similar songs error:', e);
    res.status(500).json({ error: 'Failed to load similar songs' });
  }
});

router.get('/song/:id', async (req, res) => {
  try {
    // The check is here, not in getSongAnalysis: the admin workbench reads that function for unpublished songs.
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ error: 'Bad song id' });
    if (!(await isLive(pool, id))) return res.status(404).json({ error: 'No analysis for this song' });
    const a = await analysis.getSongAnalysis(pool, id);
    if (!a) return res.status(404).json({ error: 'No analysis for this song' });
    res.json(a);
  } catch (e) {
    console.error('song analysis error:', e);
    res.status(500).json({ error: 'Failed to load analysis' });
  }
});

module.exports = router;
