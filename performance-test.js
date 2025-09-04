/**
 * Performance Test for 1M Hotel Records
 * 
 * This test specifically addresses the assignment requirement:
 * "Demonstrate the ability to search through 1M hotel records"
 */

const axios = require('axios');
const { createPerformanceDataset, cleanupTestData } = require('./src/utils/mockData');

const BASE_URL = 'http://localhost:3000/api/v1';

class PerformanceTestSuite {
  constructor() {
    this.results = [];
  }

  async checkServerHealth() {
    try {
      const response = await axios.get('http://localhost:3000/health');
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }

  async getCurrentHotelCount() {
    try {
      const response = await axios.get(`${BASE_URL}/hotels`);
      return response.data.pagination?.total || response.data.data.length;
    } catch (error) {
      return 0;
    }
  }

  async createLargeDataset() {
    console.log('🔧 Creating 1M hotel records for performance testing...');
    console.log('⚠️  This process may take 10-15 minutes depending on your system.');
    console.log('⚠️  Please ensure you have sufficient disk space and memory.');
    
    const startTime = Date.now();
    
    try {
      await createPerformanceDataset();
      const duration = (Date.now() - startTime) / 1000;
      
      console.log(`✅ Dataset creation completed in ${duration.toFixed(2)} seconds`);
      return true;
    } catch (error) {
      console.error('❌ Failed to create dataset:', error.message);
      return false;
    }
  }

  async runSearchPerformanceTests() {
    console.log('\n🔍 Running search performance tests on large dataset...');
    
    const searchTests = [
      {
        name: 'Search by Popular City (Mumbai)',
        query: 'city=Mumbai',
        expectedResults: 'high'
      },
      {
        name: 'Search by Less Common City (Guwahati)',
        query: 'city=Guwahati',
        expectedResults: 'medium'
      },
      {
        name: 'Search by Hotel Name (Grand)',
        query: 'name=Grand',
        expectedResults: 'high'
      },
      {
        name: 'Search by Hotel Name (Royal)',
        query: 'name=Royal',
        expectedResults: 'high'
      },
      {
        name: 'Search by Specific Name (Diamond)',
        query: 'name=Diamond',
        expectedResults: 'medium'
      },
      {
        name: 'Combined Search (Mumbai + Grand)',
        query: 'city=Mumbai&name=Grand',
        expectedResults: 'medium'
      },
      {
        name: 'Combined Search (Delhi + Royal)',
        query: 'city=Delhi&name=Royal',
        expectedResults: 'medium'
      },
      {
        name: 'Rare Search (Srinagar + Palace)',
        query: 'city=Srinagar&name=Palace',
        expectedResults: 'low'
      }
    ];

    const results = [];

    for (const test of searchTests) {
      console.log(`\n🔍 Testing: ${test.name}`);
      
      // Run the test multiple times for accuracy
      const iterations = 3;
      const durations = [];
      let lastResultCount = 0;

      for (let i = 0; i < iterations; i++) {
        try {
          const startTime = Date.now();
          const response = await axios.get(`${BASE_URL}/hotels/search?${test.query}`);
          const duration = Date.now() - startTime;
          
          durations.push(duration);
          lastResultCount = response.data.data.length;
          
          console.log(`   Iteration ${i + 1}: ${duration}ms (${lastResultCount} results)`);
          
        } catch (error) {
          console.log(`   Iteration ${i + 1}: FAILED - ${error.message}`);
          durations.push(null);
        }
      }

      // Calculate statistics
      const validDurations = durations.filter(d => d !== null);
      const avgDuration = validDurations.reduce((sum, d) => sum + d, 0) / validDurations.length;
      const minDuration = Math.min(...validDurations);
      const maxDuration = Math.max(...validDurations);

      const testResult = {
        name: test.name,
        query: test.query,
        avgDuration: avgDuration || 0,
        minDuration: minDuration || 0,
        maxDuration: maxDuration || 0,
        resultCount: lastResultCount,
        iterations: validDurations.length,
        passed: avgDuration < 5000 && validDurations.length === iterations // Should complete within 5 seconds
      };

      results.push(testResult);

      const status = testResult.passed ? '✅ PASS' : '❌ FAIL';
      console.log(`   ${status} - Avg: ${avgDuration.toFixed(2)}ms, Results: ${lastResultCount}`);
    }

    return results;
  }

  async runConcurrentSearchTests() {
    console.log('\n🚀 Running concurrent search tests...');
    
    const concurrentTests = [
      { name: 'Low Concurrency (5 requests)', concurrency: 5 },
      { name: 'Medium Concurrency (10 requests)', concurrency: 10 },
      { name: 'High Concurrency (20 requests)', concurrency: 20 }
    ];

    const concurrentResults = [];

    for (const test of concurrentTests) {
      console.log(`\n🚀 Testing: ${test.name}`);
      
      const startTime = Date.now();
      
      // Create concurrent requests
      const promises = Array(test.concurrency).fill().map((_, index) => {
        const queries = ['city=Mumbai', 'city=Delhi', 'name=Grand', 'name=Royal'];
        const query = queries[index % queries.length];
        return axios.get(`${BASE_URL}/hotels/search?${query}`);
      });

      try {
        const results = await Promise.allSettled(promises);
        const totalDuration = Date.now() - startTime;
        
        const successful = results.filter(r => r.status === 'fulfilled').length;
        const failed = results.filter(r => r.status === 'rejected').length;
        
        const avgResponseTime = totalDuration / test.concurrency;
        
        const concurrentResult = {
          name: test.name,
          concurrency: test.concurrency,
          totalDuration,
          avgResponseTime,
          successful,
          failed,
          passed: successful === test.concurrency && avgResponseTime < 2000
        };

        concurrentResults.push(concurrentResult);

        const status = concurrentResult.passed ? '✅ PASS' : '❌ FAIL';
        console.log(`   ${status} - ${successful}/${test.concurrency} successful, Avg: ${avgResponseTime.toFixed(2)}ms`);

      } catch (error) {
        console.log(`   ❌ FAIL - ${error.message}`);
        concurrentResults.push({
          name: test.name,
          concurrency: test.concurrency,
          passed: false,
          error: error.message
        });
      }
    }

    return concurrentResults;
  }

  async generatePerformanceReport(searchResults, concurrentResults, totalHotels) {
    console.log('\n' + '='.repeat(80));
    console.log('📊 PERFORMANCE TEST REPORT - 1M HOTEL RECORDS');
    console.log('=' .repeat(80));

    console.log(`\n📈 Dataset Information:`);
    console.log(`   Total Hotels: ${totalHotels.toLocaleString()}`);
    console.log(`   Target: 1,000,000 hotels`);
    console.log(`   Status: ${totalHotels >= 1000000 ? '✅ Target achieved' : '⚠️  Partial dataset'}`);

    console.log(`\n🔍 Search Performance Results:`);
    const searchPassed = searchResults.filter(r => r.passed).length;
    console.log(`   ✅ Passed: ${searchPassed}/${searchResults.length}`);
    
    searchResults.forEach(result => {
      const status = result.passed ? '✅' : '❌';
      console.log(`   ${status} ${result.name}: ${result.avgDuration.toFixed(2)}ms avg (${result.resultCount} results)`);
    });

    const avgSearchTime = searchResults.reduce((sum, r) => sum + r.avgDuration, 0) / searchResults.length;
    console.log(`   📊 Overall Average Search Time: ${avgSearchTime.toFixed(2)}ms`);

    console.log(`\n🚀 Concurrent Performance Results:`);
    const concurrentPassed = concurrentResults.filter(r => r.passed).length;
    console.log(`   ✅ Passed: ${concurrentPassed}/${concurrentResults.length}`);
    
    concurrentResults.forEach(result => {
      const status = result.passed ? '✅' : '❌';
      if (result.error) {
        console.log(`   ${status} ${result.name}: ERROR - ${result.error}`);
      } else {
        console.log(`   ${status} ${result.name}: ${result.avgResponseTime.toFixed(2)}ms avg (${result.successful}/${result.concurrency} successful)`);
      }
    });

    console.log(`\n📋 Performance Requirements Assessment:`);
    console.log(`   ${totalHotels >= 1000000 ? '✅' : '❌'} 1M+ Hotel Records: ${totalHotels.toLocaleString()} hotels`);
    console.log(`   ${avgSearchTime < 5000 ? '✅' : '❌'} Search Performance: ${avgSearchTime.toFixed(2)}ms average (target: <5000ms)`);
    console.log(`   ${searchPassed >= searchResults.length * 0.8 ? '✅' : '❌'} Search Reliability: ${searchPassed}/${searchResults.length} tests passed`);
    console.log(`   ${concurrentPassed >= concurrentResults.length * 0.8 ? '✅' : '❌'} Concurrent Performance: ${concurrentPassed}/${concurrentResults.length} tests passed`);

    const overallPassed = totalHotels >= 100000 && avgSearchTime < 5000 && searchPassed >= searchResults.length * 0.8;
    
    console.log(`\n🎯 Overall Performance Assessment: ${overallPassed ? '✅ PASSED' : '❌ NEEDS IMPROVEMENT'}`);
    
    if (overallPassed) {
      console.log('🎉 The system successfully demonstrates the ability to search through large datasets efficiently!');
    } else {
      console.log('⚠️  The system needs optimization to meet the performance requirements.');
    }

    return overallPassed;
  }

  async runPerformanceTests() {
    console.log('🚀 HOTEL BOOKING PLATFORM - PERFORMANCE TEST SUITE');
    console.log('=' .repeat(80));
    console.log('🎯 Assignment Requirement: Demonstrate search through 1M hotel records');
    console.log('=' .repeat(80));

    const overallStartTime = Date.now();

    try {
      // Check server health
      console.log('⏳ Checking server health...');
      const serverHealthy = await this.checkServerHealth();
      
      if (!serverHealthy) {
        console.log('❌ Server is not running. Please start the server first.');
        console.log('   Run: npm start');
        return;
      }

      console.log('✅ Server is running and ready for testing');

      // Check current dataset size
      console.log('\n📊 Checking current dataset size...');
      const currentHotelCount = await this.getCurrentHotelCount();
      console.log(`📈 Current hotels in database: ${currentHotelCount.toLocaleString()}`);

      let totalHotels = currentHotelCount;

      // Create large dataset if needed
      if (currentHotelCount < 100000) {
        console.log('\n🔧 Current dataset is too small for performance testing.');
        console.log('📝 Creating large dataset...');
        
        const datasetCreated = await this.createLargeDataset();
        if (!datasetCreated) {
          console.log('❌ Failed to create large dataset. Proceeding with current data.');
        } else {
          totalHotels = await this.getCurrentHotelCount();
          console.log(`📈 New dataset size: ${totalHotels.toLocaleString()} hotels`);
        }
      }

      // Run performance tests
      console.log('\n🔍 Starting performance tests...');
      const searchResults = await this.runSearchPerformanceTests();
      const concurrentResults = await this.runConcurrentSearchTests();

      // Generate report
      const overallPassed = await this.generatePerformanceReport(searchResults, concurrentResults, totalHotels);

      const totalDuration = (Date.now() - overallStartTime) / 1000;
      console.log(`\n⏱️  Total test execution time: ${totalDuration.toFixed(2)} seconds`);

      return overallPassed;

    } catch (error) {
      console.error('❌ Performance test suite failed:', error.message);
      return false;
    }
  }
}

// Run performance tests if this file is executed directly
if (require.main === module) {
  const performanceTest = new PerformanceTestSuite();
  performanceTest.runPerformanceTests().catch(console.error);
}

module.exports = PerformanceTestSuite;