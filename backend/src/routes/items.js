const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const router = express.Router();
const DATA_PATH = path.join(__dirname, '../../../data/items.json');

// Utility to read data (async, non-blocking)
async function readData() {
  const raw = await fs.readFile(DATA_PATH, 'utf8');
  return JSON.parse(raw);
}

// Utility to write data (async, non-blocking)
async function writeData(data) {
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');
}

// GET /api/items
router.get('/', async (req, res, next) => {
  try {
    const data = await readData();
    const { limit, q, page = 1, pageSize = 10 } = req.query;
    let results = data;
    const total = data.length;

    // Apply search filter
    if (q) {
      // Simple substring search (sub‑optimal)
      results = results.filter(item => item.name.toLowerCase().includes(q.toLowerCase()));
    }

    const filteredTotal = results.length;

    // Handle pagination
    const pageNum = parseInt(page);
    const pageSizeNum = parseInt(pageSize);
    
    // Validate pagination parameters
    if (isNaN(pageNum) || pageNum < 1) {
      const err = new Error('Page must be a positive number');
      err.status = 400;
      throw err;
    }
    
    if (isNaN(pageSizeNum) || pageSizeNum < 1 || pageSizeNum > 100) {
      const err = new Error('Page size must be between 1 and 100');
      err.status = 400;
      throw err;
    }

    // Calculate pagination
    const startIndex = (pageNum - 1) * pageSizeNum;
    const endIndex = startIndex + pageSizeNum;
    const paginatedResults = results.slice(startIndex, endIndex);

    // Handle legacy limit parameter (for backward compatibility)
    if (limit && !req.query.page && !req.query.pageSize) {
      const limitNum = parseInt(limit);
      if (isNaN(limitNum) || limitNum < 0) {
        return res.json([]);
      }
      return res.json(results.slice(0, limitNum));
    }

    // Return paginated response
    const totalPages = Math.ceil(filteredTotal / pageSizeNum);
    const hasNextPage = pageNum < totalPages;
    const hasPrevPage = pageNum > 1;

    res.json({
      data: paginatedResults,
      pagination: {
        page: pageNum,
        pageSize: pageSizeNum,
        total: filteredTotal,
        totalPages,
        hasNextPage,
        hasPrevPage
      },
      search: {
        query: q || '',
        totalItems: total,
        filteredItems: filteredTotal
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/:id
router.get('/:id', async (req, res, next) => {
  try {
    const data = await readData();
    const item = data.find(i => i.id === parseInt(req.params.id));
    if (!item) {
      const err = new Error('Item not found');
      err.status = 404;
      throw err;
    }
    res.json(item);
  } catch (err) {
    next(err);
  }
});

// Validation function for item payload
function validateItem(item) {
  const errors = [];
  
  if (!item || typeof item !== 'object') {
    errors.push('Request body must be a valid object');
    return errors;
  }
  
  if (!item.name || typeof item.name !== 'string' || item.name.trim().length === 0) {
    errors.push('Name is required and must be a non-empty string');
  }
  
  if (!item.category || typeof item.category !== 'string' || item.category.trim().length === 0) {
    errors.push('Category is required and must be a non-empty string');
  }
  
  if (item.price === undefined || item.price === null || typeof item.price !== 'number' || item.price < 0) {
    errors.push('Price is required and must be a non-negative number');
  }
  
  if (item.name && item.name.length > 100) {
    errors.push('Name must be 100 characters or less');
  }
  
  if (item.category && item.category.length > 50) {
    errors.push('Category must be 50 characters or less');
  }
  
  return errors;
}

// POST /api/items
router.post('/', async (req, res, next) => {
  try {
    // Validate payload
    const validationErrors = validateItem(req.body);
    if (validationErrors.length > 0) {
      const err = new Error('Validation failed');
      err.status = 400;
      err.details = validationErrors;
      throw err;
    }
    
    const item = {
      name: req.body.name.trim(),
      category: req.body.category.trim(),
      price: req.body.price
    };
    
    const data = await readData();
    item.id = Date.now();
    data.push(item);
    await writeData(data);
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
});

module.exports = router;