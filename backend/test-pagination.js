// Simple test script to verify pagination API
const fetch = require('node-fetch');

const BASE_URL = 'http://localhost:3001/api/items';

async function testPaginationAPI() {
  console.log('Testing Pagination API...\n');
  
  try {
    // Test 1: Basic pagination
    console.log('1. Testing basic pagination:');
    const response1 = await fetch(`${BASE_URL}?page=1&pageSize=2`);
    const data1 = await response1.json();
    console.log('Response structure:', Object.keys(data1));
    console.log('Items returned:', data1.data?.length);
    console.log('Pagination:', data1.pagination);
    console.log();

    // Test 2: Search with pagination
    console.log('2. Testing search with pagination:');
    const response2 = await fetch(`${BASE_URL}?q=laptop&page=1&pageSize=5`);
    const data2 = await response2.json();
    console.log('Search query:', data2.search?.query);
    console.log('Filtered items:', data2.search?.filteredItems);
    console.log('Items returned:', data2.data?.length);
    console.log();

    // Test 3: Legacy limit support
    console.log('3. Testing legacy limit parameter:');
    const response3 = await fetch(`${BASE_URL}?limit=3`);
    const data3 = await response3.json();
    console.log('Response is array:', Array.isArray(data3));
    console.log('Items returned:', data3.length);
    console.log();

    // Test 4: Error handling
    console.log('4. Testing error handling:');
    const response4 = await fetch(`${BASE_URL}?page=0`);
    const data4 = await response4.json();
    console.log('Status:', response4.status);
    console.log('Error message:', data4.error);
    console.log();

    console.log('✅ All API tests completed successfully!');
    
  } catch (error) {
    console.error('❌ Error testing API:', error.message);
    console.log('Make sure the backend server is running on http://localhost:3001');
  }
}

// Run the test if this file is executed directly
if (require.main === module) {
  testPaginationAPI();
}

module.exports = { testPaginationAPI };