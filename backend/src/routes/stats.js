const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const { mean } = require('../utils/stats');
const router = express.Router();
const DATA_PATH = path.join(__dirname, '../../../data/items.json');

// Cache for computed stats
let statsCache = null;
let lastModified = null;

// Calculate stats from items array
function calculateStats(items) {
  if (items.length === 0) {
    return { total: 0, averagePrice: 0 };
  }
  
  const prices = items.map(item => item.price);
  return {
    total: items.length,
    averagePrice: mean(prices)
  };
}

// Get stats with caching based on file modification time
async function getCachedStats() {
  try {
    const stats = await fs.stat(DATA_PATH);
    const currentModified = stats.mtime.getTime();
    
    // If cache is invalid or file was modified, recalculate
    if (!statsCache || lastModified !== currentModified) {
      const raw = await fs.readFile(DATA_PATH, 'utf8');
      const items = JSON.parse(raw);
      statsCache = calculateStats(items);
      lastModified = currentModified;
    }
    
    return statsCache;
  } catch (error) {
    throw error;
  }
}

// GET /api/stats
router.get('/', async (req, res, next) => {
  try {
    const stats = await getCachedStats();
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

module.exports = router;