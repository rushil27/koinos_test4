const request = require('supertest');
const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const itemsRouter = require('../../src/routes/items');

// Create test app
const app = express();
app.use(express.json());
app.use('/api/items', itemsRouter);

// Add error handling middleware
app.use((err, req, res, next) => {
  if (err.status === 400) {
    return res.status(400).json({ 
      error: err.message,
      details: err.details || []
    });
  }
  if (err.status === 404) {
    return res.status(404).json({ error: err.message });
  }
  res.status(500).json({ error: 'Internal server error' });
});

// Mock data for testing
const mockItems = [
  { "id": 1, "name": "Test Laptop", "category": "Electronics", "price": 1000 },
  { "id": 2, "name": "Test Mouse", "category": "Electronics", "price": 50 },
  { "id": 3, "name": "Test Chair", "category": "Furniture", "price": 200 }
];

const TEST_DATA_PATH = path.join(__dirname, '../../../data/items.json');
const BACKUP_PATH = path.join(__dirname, '../../../data/items.backup.json');

// Mock fs module
jest.mock('fs', () => ({
  promises: {
    readFile: jest.fn(),
    writeFile: jest.fn(),
    copyFile: jest.fn()
  }
}));

describe('Items Routes', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
    
    // Default mock implementation for readFile
    fs.readFile.mockResolvedValue(JSON.stringify(mockItems));
    fs.writeFile.mockResolvedValue();
  });

  describe('GET /api/items', () => {
    test('should return paginated items by default', async () => {
      const response = await request(app)
        .get('/api/items')
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
      expect(response.body).toHaveProperty('search');
      expect(response.body.data).toEqual(mockItems);
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.pageSize).toBe(10);
      expect(fs.readFile).toHaveBeenCalledWith(TEST_DATA_PATH, 'utf8');
    });

    test('should handle pagination parameters', async () => {
      const response = await request(app)
        .get('/api/items?page=2&pageSize=2')
        .expect(200);

      expect(response.body.data).toHaveLength(1); // Only 1 item left on page 2
      expect(response.body.pagination.page).toBe(2);
      expect(response.body.pagination.pageSize).toBe(2);
      expect(response.body.pagination.total).toBe(3);
      expect(response.body.pagination.totalPages).toBe(2);
    });

    test('should return legacy format when using limit parameter', async () => {
      const response = await request(app)
        .get('/api/items?limit=2')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toHaveLength(2);
      expect(response.body).toEqual(mockItems.slice(0, 2));
    });

    test('should filter items by query parameter', async () => {
      const response = await request(app)
        .get('/api/items?q=laptop')
        .expect(200);

      expect(response.body.data).toEqual([mockItems[0]]);
      expect(response.body.search.query).toBe('laptop');
      expect(response.body.search.filteredItems).toBe(1);
      expect(response.body.search.totalItems).toBe(3);
    });

    test('should filter items case-insensitively', async () => {
      const response = await request(app)
        .get('/api/items?q=LAPTOP')
        .expect(200);

      expect(response.body.data).toEqual([mockItems[0]]);
      expect(response.body.search.query).toBe('LAPTOP');
    });

    test('should combine query and pagination', async () => {
      const response = await request(app)
        .get('/api/items?q=test&page=1&pageSize=2')
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.pageSize).toBe(2);
      expect(response.body.search.query).toBe('test');
    });

    test('should return empty data when no items match query', async () => {
      const response = await request(app)
        .get('/api/items?q=nonexistent')
        .expect(200);

      expect(response.body.data).toEqual([]);
      expect(response.body.search.filteredItems).toBe(0);
    });

    test('should validate page parameter', async () => {
      const response = await request(app)
        .get('/api/items?page=0')
        .expect(400);

      expect(response.body.error).toBe('Page must be a positive number');
    });

    test('should validate pageSize parameter', async () => {
      const response = await request(app)
        .get('/api/items?pageSize=101')
        .expect(400);

      expect(response.body.error).toBe('Page size must be between 1 and 100');
    });

    test('should handle invalid page parameter', async () => {
      const response = await request(app)
        .get('/api/items?page=abc')
        .expect(400);

      expect(response.body.error).toBe('Page must be a positive number');
    });

    test('should return empty array for invalid legacy limit', async () => {
      const response = await request(app)
        .get('/api/items?limit=abc')
        .expect(200);

      expect(response.body).toEqual([]);
    });

    test('should handle file read error', async () => {
      fs.readFile.mockRejectedValue(new Error('File not found'));

      const response = await request(app)
        .get('/api/items')
        .expect(500);

      // Note: Actual error handling depends on your error middleware
    });

    test('should handle invalid JSON data', async () => {
      fs.readFile.mockResolvedValue('invalid json');

      const response = await request(app)
        .get('/api/items')
        .expect(500);
    });
  });

  describe('GET /api/items/:id', () => {
    test('should return specific item by id', async () => {
      const response = await request(app)
        .get('/api/items/1')
        .expect(200);

      expect(response.body).toEqual(mockItems[0]);
    });

    test('should return 404 when item not found', async () => {
      const response = await request(app)
        .get('/api/items/999')
        .expect(404);

      expect(response.body.error).toBe('Item not found');
    });

    test('should handle invalid id parameter', async () => {
      const response = await request(app)
        .get('/api/items/invalid')
        .expect(404);

      expect(response.body.error).toBe('Item not found');
    });

    test('should handle file read error', async () => {
      fs.readFile.mockRejectedValue(new Error('File not found'));

      const response = await request(app)
        .get('/api/items/1')
        .expect(500);
    });
  });

  describe('POST /api/items', () => {
    const validItem = {
      name: 'New Test Item',
      category: 'Test Category',
      price: 100
    };

    test('should create new item successfully with valid data', async () => {
      const response = await request(app)
        .post('/api/items')
        .send(validItem)
        .expect(201);

      expect(response.body).toMatchObject({
        name: validItem.name,
        category: validItem.category,
        price: validItem.price
      });
      expect(response.body.id).toBeDefined();
      expect(typeof response.body.id).toBe('number');
      
      expect(fs.readFile).toHaveBeenCalledWith(TEST_DATA_PATH, 'utf8');
      expect(fs.writeFile).toHaveBeenCalledWith(
        TEST_DATA_PATH,
        expect.stringContaining(validItem.name),
        'utf8'
      );
    });

    test('should trim whitespace from string fields', async () => {
      const itemWithSpaces = {
        name: '  Spaced Item  ',
        category: '  Test Category  ',
        price: 150
      };

      const response = await request(app)
        .post('/api/items')
        .send(itemWithSpaces)
        .expect(201);

      expect(response.body.name).toBe('Spaced Item');
      expect(response.body.category).toBe('Test Category');
    });

    test('should assign unique timestamp id to new item', async () => {
      const beforeTime = Date.now();
      
      const response = await request(app)
        .post('/api/items')
        .send(validItem)
        .expect(201);

      const afterTime = Date.now();
      
      expect(response.body.id).toBeGreaterThanOrEqual(beforeTime);
      expect(response.body.id).toBeLessThanOrEqual(afterTime);
    });

    // Validation Error Tests
    test('should return 400 for missing request body', async () => {
      const response = await request(app)
        .post('/api/items')
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details).toContain('Name is required and must be a non-empty string');
      expect(response.body.details).toContain('Category is required and must be a non-empty string');
      expect(response.body.details).toContain('Price is required and must be a non-negative number');
    });

    test('should return 400 for missing name field', async () => {
      const invalidItem = {
        category: 'Test Category',
        price: 100
      };

      const response = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details).toContain('Name is required and must be a non-empty string');
    });

    test('should return 400 for empty name field', async () => {
      const invalidItem = {
        name: '',
        category: 'Test Category',
        price: 100
      };

      const response = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(response.body.details).toContain('Name is required and must be a non-empty string');
    });

    test('should return 400 for whitespace-only name', async () => {
      const invalidItem = {
        name: '   ',
        category: 'Test Category',
        price: 100
      };

      const response = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(response.body.details).toContain('Name is required and must be a non-empty string');
    });

    test('should return 400 for missing category field', async () => {
      const invalidItem = {
        name: 'Test Item',
        price: 100
      };

      const response = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(response.body.details).toContain('Category is required and must be a non-empty string');
    });

    test('should return 400 for missing price field', async () => {
      const invalidItem = {
        name: 'Test Item',
        category: 'Test Category'
      };

      const response = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(response.body.details).toContain('Price is required and must be a non-negative number');
    });

    test('should return 400 for negative price', async () => {
      const invalidItem = {
        name: 'Test Item',
        category: 'Test Category',
        price: -50
      };

      const response = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(response.body.details).toContain('Price is required and must be a non-negative number');
    });

    test('should return 400 for non-numeric price', async () => {
      const invalidItem = {
        name: 'Test Item',
        category: 'Test Category',
        price: 'expensive'
      };

      const response = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(response.body.details).toContain('Price is required and must be a non-negative number');
    });

    test('should return 400 for name exceeding 100 characters', async () => {
      const invalidItem = {
        name: 'a'.repeat(101),
        category: 'Test Category',
        price: 100
      };

      const response = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(response.body.details).toContain('Name must be 100 characters or less');
    });

    test('should return 400 for category exceeding 50 characters', async () => {
      const invalidItem = {
        name: 'Test Item',
        category: 'a'.repeat(51),
        price: 100
      };

      const response = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(response.body.details).toContain('Category must be 50 characters or less');
    });

    test('should return 400 with multiple validation errors', async () => {
      const invalidItem = {
        name: '',
        category: '',
        price: -10
      };

      const response = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(response.body.details).toHaveLength(3);
      expect(response.body.details).toContain('Name is required and must be a non-empty string');
      expect(response.body.details).toContain('Category is required and must be a non-empty string');
      expect(response.body.details).toContain('Price is required and must be a non-negative number');
    });

    test('should accept zero price', async () => {
      const itemWithZeroPrice = {
        name: 'Free Item',
        category: 'Test Category',
        price: 0
      };

      const response = await request(app)
        .post('/api/items')
        .send(itemWithZeroPrice)
        .expect(201);

      expect(response.body.price).toBe(0);
    });

    test('should handle file read error during creation', async () => {
      fs.readFile.mockRejectedValue(new Error('File not found'));

      const response = await request(app)
        .post('/api/items')
        .send(validItem)
        .expect(500);
    });

    test('should handle file write error during creation', async () => {
      fs.writeFile.mockRejectedValue(new Error('Permission denied'));

      const response = await request(app)
        .post('/api/items')
        .send(validItem)
        .expect(500);
    });

    test('should handle invalid JSON in data file during creation', async () => {
      fs.readFile.mockResolvedValue('invalid json');

      const response = await request(app)
        .post('/api/items')
        .send(validItem)
        .expect(500);
    });

    test('should preserve existing items when adding new item', async () => {
      const response = await request(app)
        .post('/api/items')
        .send(validItem)
        .expect(201);

      // Verify writeFile was called with data that includes existing items
      expect(fs.writeFile).toHaveBeenCalledWith(
        TEST_DATA_PATH,
        expect.stringMatching(/Test Laptop.*Test Mouse.*Test Chair.*New Test Item/s),
        'utf8'
      );
    });
  });

  describe('Error Handling', () => {
    test('should handle malformed JSON in data file', async () => {
      fs.readFile.mockResolvedValue('{ invalid json }');

      const response = await request(app)
        .get('/api/items')
        .expect(500);
    });

    test('should handle empty data file', async () => {
      fs.readFile.mockResolvedValue('');

      const response = await request(app)
        .get('/api/items')
        .expect(500);
    });

    test('should handle null data file content', async () => {
      fs.readFile.mockResolvedValue(null);

      const response = await request(app)
        .get('/api/items')
        .expect(500);

      expect(response.body.error).toBe('Internal server error');
    });
  });

  describe('Edge Cases', () => {
    test('should handle empty items array', async () => {
      fs.readFile.mockResolvedValue('[]');

      const response = await request(app)
        .get('/api/items')
        .expect(200);

      expect(response.body.data).toEqual([]);
      expect(response.body.pagination.total).toBe(0);
    });

    test('should handle very large page size (capped at 100)', async () => {
      const response = await request(app)
        .get('/api/items?pageSize=999999')
        .expect(400);

      expect(response.body.error).toBe('Page size must be between 1 and 100');
    });

    test('should handle zero page size', async () => {
      const response = await request(app)
        .get('/api/items?pageSize=0')
        .expect(400);

      expect(response.body.error).toBe('Page size must be between 1 and 100');
    });

    test('should handle page beyond available data', async () => {
      const response = await request(app)
        .get('/api/items?page=999&pageSize=10')
        .expect(200);

      expect(response.body.data).toEqual([]);
      expect(response.body.pagination.page).toBe(999);
      expect(response.body.pagination.hasNextPage).toBe(false);
    });

    test('should handle very large legacy limit parameter', async () => {
      const response = await request(app)
        .get('/api/items?limit=999999')
        .expect(200);

      expect(response.body).toEqual(mockItems);
    });

    test('should handle zero legacy limit parameter', async () => {
      const response = await request(app)
        .get('/api/items?limit=0')
        .expect(200);

      expect(response.body).toEqual([]);
    });

    test('should handle negative legacy limit parameter', async () => {
      const response = await request(app)
        .get('/api/items?limit=-1')
        .expect(200);

      expect(response.body).toEqual([]);
    });
  });
});