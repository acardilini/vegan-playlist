const express = require('express');
const pool = require('../database/db');
const dataset = require('../services/dataset');
const words = require('../services/words');
const router = express.Router();

// The one public analytics read: every live song with the slim fields the Explore > Data charts use.
// (The five old chart routes were deleted with the Chart.js dashboard.)
router.get('/dataset', async (req, res) => {
  try {
    res.json(await dataset.getDataset(pool));
  } catch (err) {
    console.error('Error building dataset:', err.message);
    res.status(500).json({ error: 'Failed to load the dataset' });
  }
});

// Explore > Words: the curated lyric vocabulary (words, types, and the live songs carrying them) in one payload.
router.get('/words', async (req, res) => {
  try {
    res.json(await words.getWordsPayload(pool));
  } catch (err) {
    console.error('Error building the words payload:', err.message);
    res.status(500).json({ error: 'Failed to load the words' });
  }
});

module.exports = router;
