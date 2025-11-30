const request = require('supertest');
const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const itemsRouter = require('../../src/routes/items');

// Create test app
const app = express();
app.use(express.json());
app.use('/api/items', itemsRouter);

// Add basic error handling middleware
app.use((err, req, res, next) => {
  if (err.status === 404) {
    return res.status(404).json({ error: err.message });
  }
  res.status(500).json({ error: 'Internal server error' });
});

const ACTUAL_DATA_PATH = path.join(__dirname, '../../../data/items.json');
const BACKUP_DATA_PATH = path.join(__dirname, '../../../data/items.backup.json');

// Test data
const testItems = [
  { "id": 1, "name": "Test Laptop", "category": "Electronics", "price": 1000 },
  { "id": 2, "name": "Test Mouse", "category": "Electronics", "price": 50 }
];

describe('Items Routes Integration Tests', () => {
  let originalData;

  beforeAll(async () => {
    // Backup original data
    try {
      originalData = await fs.readFile(ACTUAL_DATA_PATH, 'utf8');
      await fs.writeFile(BACKUP_DATA_PATH, originalData);
    } catch (err) {
      // File might not exist, that's ok
      originalData = JSON.stringify([]);
    }
  });

  afterAll(async () => {
    // Restore original data
    try {
      if (originalData) {
        await fs.writeFile(ACTUAL_DATA_PATH, originalData);
      }
      await fs.unlink(BACKUP_DATA_PATH).catch(() => {});
    } catch (err) {
      // Ignore cleanup errors
    }
  });

  beforeEach(async () => {
    // Reset test data before each test
    await fs.writeFile(ACTUAL_DATA_PATH, JSON.stringify(testItems, null, 2));
  });

  describe('Integration: GET /api/items', () => {
    test('should return all items from file', async () => {
      const response = await request(app)
        .get('/api/items')
        .expect(200);

      expect(response.body.data).toEqual(testItems);
      expect(response.body.pagination).toBeDefined();
      expect(response.body.search).toBeDefined();
      expect(response.body.pagination.total).toBe(testItems.length);
    });

    test('should handle file not found gracefully', async () => {
      // Remove data file to simulate file not found
      await fs.unlink(ACTUAL_DATA_PATH).catch(() => {});

      const response = await request(app)
        .get('/api/items')
        .expect(500);

      expect(response.body.error).toBe('Internal server error');
    });
  });

  describe('Integration: POST /api/items', () => {
    test('should persist new item to file', async () => {
      const newItem = {
        name: 'Integration Test Item',
        category: 'Test',
        price: 99
      };

      const response = await request(app)
        .post('/api/items')
        .send(newItem)
        .expect(201);

      expect(response.body).toMatchObject(newItem);
      expect(response.body.id).toBeDefined();

      // Verify item was actually saved
      const fileContents = await fs.readFile(ACTUAL_DATA_PATH, 'utf8');
      const savedItems = JSON.parse(fileContents);
      
      const createdItem = savedItems.find(item => item.id === response.body.id);
      expect(createdItem).toBeDefined();
      expect(createdItem).toMatchObject(newItem);
      
      // Should have original items plus the new one
      expect(savedItems.length).toBe(testItems.length + 1);
    });
  });
});