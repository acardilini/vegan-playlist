const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const router = express.Router();
const pool = require('../database/db');
const { publicTexts } = require('../services/siteText');

// Curator-editable page copy. The curator writes prose in backend/data/*.md and a browser
// refresh picks it up — no rebuild, no deploy.
//
// The slug is looked up in this Map and mapped to a filename; the request string never
// reaches path.join. Traversal is therefore impossible by construction rather than by
// sanitising, and a Map (not a plain object) means an inherited key like `constructor`
// cannot resolve to a truthy value.
const PAGES = new Map([
  ['about', 'about.md'],
  ['analysis', 'analysis.md'],
  ['accessibility', 'accessibility.md'],
]);

// The curator's wording overrides for the few registered strings (services/siteText.js). Registered BEFORE '/:slug' so
// 'text' is never looked up as a page. A failure answers a fixed message and the pages fall back to their own text.
router.get('/text', async (req, res) => {
  try {
    res.json({ texts: await publicTexts(pool) });
  } catch (e) {
    console.error('site text read error:', e.code || 'error');
    res.status(500).json({ error: 'Failed to load text' });
  }
});

router.get('/:slug', async (req, res) => {
  const file = PAGES.get(req.params.slug);
  if (!file) return res.status(404).json({ error: 'Unknown content page' });
  try {
    const markdown = await fs.readFile(path.join(__dirname, '..', 'data', file), 'utf8');
    res.json({ slug: req.params.slug, markdown });
  } catch (e) {
    console.error('content read error:', e);
    res.status(500).json({ error: 'Failed to load content' });
  }
});

module.exports = router;
