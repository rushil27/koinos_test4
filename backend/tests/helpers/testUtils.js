const fs = require('fs').promises;
const path = require('path');

/**
 * Test utilities for items routes
 */

/**
 * Create a temporary test data file
 * @param {Array} data - Array of items to write
 * @param {string} filename - Name of the test file
 * @returns {string} Path to the created file
 */
async function createTestDataFile(data, filename = 'test-items.json') {
  const testFilePath = path.join(__dirname, '../../data', filename);
  await fs.writeFile(testFilePath, JSON.stringify(data, null, 2));
  return testFilePath;
}

/**
 * Clean up test data file
 * @param {string} filePath - Path to the file to remove
 */
async function cleanupTestDataFile(filePath) {
  try {
    await fs.unlink(filePath);
  } catch (err) {
    // File might not exist, that's ok
  }
}

/**
 * Create a mock item object
 * @param {Object} overrides - Properties to override
 * @returns {Object} Mock item
 */
function createMockItem(overrides = {}) {
  return {
    id: Date.now(),
    name: 'Test Item',
    category: 'Test Category',
    price: 100,
    ...overrides
  };
}

/**
 * Create multiple mock items
 * @param {number} count - Number of items to create
 * @returns {Array} Array of mock items
 */
function createMockItems(count = 3) {
  return Array.from({ length: count }, (_, index) => 
    createMockItem({
      id: index + 1,
      name: `Test Item ${index + 1}`,
      price: (index + 1) * 100
    })
  );
}

/**
 * Assert that response matches expected item structure
 * @param {Object} item - Item to validate
 */
function assertValidItemStructure(item) {
  expect(item).toHaveProperty('id');
  expect(item).toHaveProperty('name');
  expect(item).toHaveProperty('category');
  expect(item).toHaveProperty('price');
  expect(typeof item.id).toBe('number');
  expect(typeof item.name).toBe('string');
  expect(typeof item.category).toBe('string');
  expect(typeof item.price).toBe('number');
}

/**
 * Assert that array contains only valid items
 * @param {Array} items - Array of items to validate
 */
function assertValidItemsArray(items) {
  expect(Array.isArray(items)).toBe(true);
  items.forEach(assertValidItemStructure);
}

module.exports = {
  createTestDataFile,
  cleanupTestDataFile,
  createMockItem,
  createMockItems,
  assertValidItemStructure,
  assertValidItemsArray
};