// Jest setup file
// Add any global test configurations here

// Set longer timeout for integration tests
jest.setTimeout(10000);

// Mock console.error to avoid cluttering test output
const originalError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});

afterAll(() => {
  console.error = originalError;
});