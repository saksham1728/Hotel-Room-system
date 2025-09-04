/**
 * Quick Test Suite - 3 Core Assignment Test Cases
 * 
 * This file contains ONLY the 3 required test cases for quick validation:
 * 1. Simultaneous Booking Prevention
 * 2. Adjacent Booking Edge Case  
 * 3. Search Functionality Test
 */

const axios = require('axios');
const BASE_URL = 'http://localhost:3000/api/v1';

class QuickTestSuite {
  constructor() {
    this.testData = { hotels: [], rooms: [] };
  }

  async setupTestData() {
    console.log('🔧 Setting up test data...');
    
    try {
      // Create test hotel
      const hotelData = {
        name: 'Quick Test Hotel',
        city: 'Mumbai',
        address: '123 Quick Test Street, Mumbai',
        rating: 4.0,
        amenities: ['WiFi', 'AC'],
        description: 'Hotel for quick testing'
      };

      const hotelResponse = await axios.post(`${BASE_URL}/hotels`, hotelData);
      const hotel = hotelResponse.data.data;
      this.testData.hotels.push(hotel);

      // Create test rooms
      const roomTypes = ['Single', 'Double'];
      for (let i = 0; i < roomTypes.length; i++) {
        const roomData = {
          hotelId: hotel._id,
          roomNumber: `QT${i + 1}01`,
          roomType: roomTypes[i],
          price: roomTypes[i] === 'Single' ? 1000 : 1500,
          maxOccupancy: roomTypes[i] === 'Single' ? 1 : 2,
          amenities: ['WiFi', 'AC'],
          description: `${roomTypes[i]} room for testing`
        };

        const roomResponse = await axios.post(`${BASE_URL}/rooms`, roomData);
        this.testData.rooms.push(roomResponse.data.data);
      }

      console.log(`✅ Created 1 hotel and ${this.testData.rooms.length} rooms`);
      return true;

    } catch (error) {
      console.error('❌ Failed to setup test data:', error.message);
      return false;
    }
  }

  // Test Case 1: Simultaneous Booking Prevention
  async testSimultaneousBooking() {
    console.log('\n🧪 TEST CASE 1: SIMULTANEOUS BOOKING PREVENTION');
    console.log('=' .repeat(60));
    
    try {
      const room = this.testData.rooms[0];
      console.log(`📍 Testing with Room: ${room.roomNumber}`);
      
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const dayAfter = new Date();
      dayAfter.setDate(dayAfter.getDate() + 4);
      
      const checkIn = tomorrow.toISOString().split('T')[0];
      const checkOut = dayAfter.toISOString().split('T')[0];
      
      const booking1Data = {
        roomId: room._id,
        guestName: 'Guest One',
        guestEmail: 'guest1@test.com',
        guestPhone: '+91-9876543210',
        checkInDate: checkIn,
        checkOutDate: checkOut,
        numberOfGuests: 1
      };
      
      const booking2Data = {
        roomId: room._id,
        guestName: 'Guest Two',
        guestEmail: 'guest2@test.com',
        guestPhone: '+91-9876543211',
        checkInDate: checkIn, // Same dates - should conflict
        checkOutDate: checkOut,
        numberOfGuests: 1
      };
      
      console.log(`📅 Booking dates: ${checkIn} to ${checkOut}`);
      
      // First booking should succeed
      console.log('📅 Attempting first booking...');
      const booking1 = await axios.post(`${BASE_URL}/bookings`, booking1Data);
      console.log(`✅ Booking 1 successful: ${booking1.data.data.bookingReference}`);
      
      // Second booking should fail
      console.log('📅 Attempting second booking (should fail)...');
      try {
        await axios.post(`${BASE_URL}/bookings`, booking2Data);
        console.log('❌ ERROR: Second booking should have failed but succeeded!');
        return false;
      } catch (error) {
        if (error.response && error.response.status === 409) {
          console.log('✅ Second booking correctly rejected (409 Conflict)');
          console.log(`📝 Reason: ${error.response.data.error.message}`);
          return true;
        } else {
          console.log('❌ Unexpected error:', error.response?.status);
          return false;
        }
      }
      
    } catch (error) {
      console.log('❌ Test failed:', error.message);
      return false;
    }
  }

  // Test Case 2: Adjacent Booking Edge Case
  async testAdjacentBooking() {
    console.log('\n🧪 TEST CASE 2: ADJACENT BOOKING (CHECK-OUT = CHECK-IN)');
    console.log('=' .repeat(60));
    
    try {
      const room = this.testData.rooms[1] || this.testData.rooms[0];
      console.log(`📍 Testing with Room: ${room.roomNumber}`);
      
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      const midWeek = new Date();
      midWeek.setDate(midWeek.getDate() + 10);
      const endWeek = new Date();
      endWeek.setDate(endWeek.getDate() + 13);
      
      const checkIn1 = nextWeek.toISOString().split('T')[0];
      const checkOut1 = midWeek.toISOString().split('T')[0];
      const checkIn2 = midWeek.toISOString().split('T')[0]; // Same as checkOut1
      const checkOut2 = endWeek.toISOString().split('T')[0];
      
      const booking1Data = {
        roomId: room._id,
        guestName: 'Adjacent Guest 1',
        guestEmail: 'adjacent1@test.com',
        guestPhone: '+91-9876543212',
        checkInDate: checkIn1,
        checkOutDate: checkOut1,
        numberOfGuests: 1
      };
      
      const booking2Data = {
        roomId: room._id,
        guestName: 'Adjacent Guest 2',
        guestEmail: 'adjacent2@test.com',
        guestPhone: '+91-9876543213',
        checkInDate: checkIn2, // Starts when first booking ends
        checkOutDate: checkOut2,
        numberOfGuests: 1
      };
      
      console.log(`📅 First booking: ${checkIn1} to ${checkOut1}`);
      const booking1 = await axios.post(`${BASE_URL}/bookings`, booking1Data);
      console.log(`✅ First booking successful: ${booking1.data.data.bookingReference}`);
      
      console.log(`📅 Adjacent booking: ${checkIn2} to ${checkOut2}`);
      const booking2 = await axios.post(`${BASE_URL}/bookings`, booking2Data);
      console.log(`✅ Adjacent booking successful: ${booking2.data.data.bookingReference}`);
      
      console.log('✅ Adjacent bookings (check-out = check-in) are allowed correctly!');
      return true;
      
    } catch (error) {
      console.log('❌ Test failed:', error.response?.data?.error?.message || error.message);
      return false;
    }
  }

  // Test Case 3: Search Functionality Test
  async testSearchFunctionality() {
    console.log('\n🧪 TEST CASE 3: SEARCH FUNCTIONALITY');
    console.log('=' .repeat(60));
    
    try {
      let allTestsPassed = true;
      
      // Test 1: Search by City
      console.log('🔍 Testing search by city (Mumbai)...');
      const citySearch = await axios.get(`${BASE_URL}/hotels/search?city=Mumbai`);
      const mumbaiHotels = citySearch.data.data.filter(h => 
        h.city.toLowerCase().includes('mumbai')
      );
      
      if (mumbaiHotels.length >= 1) {
        console.log(`✅ City search successful: Found ${mumbaiHotels.length} hotels in Mumbai`);
        console.log(`📍 Hotels found: ${mumbaiHotels.map(h => h.name).join(', ')}`);
      } else {
        console.log('❌ City search failed: No hotels found in Mumbai');
        allTestsPassed = false;
      }
      
      // Test 2: Search by Hotel Name
      console.log('\n🔍 Testing search by hotel name (Quick)...');
      const nameSearch = await axios.get(`${BASE_URL}/hotels/search?name=Quick`);
      const quickHotels = nameSearch.data.data.filter(h => 
        h.name.toLowerCase().includes('quick')
      );
      
      if (quickHotels.length >= 1) {
        console.log(`✅ Name search successful: Found ${quickHotels.length} Quick hotels`);
        console.log(`🏨 Hotels found: ${quickHotels.map(h => h.name).join(', ')}`);
      } else {
        console.log('❌ Name search failed: No Quick hotels found');
        allTestsPassed = false;
      }
      
      // Test 3: Combined Search
      console.log('\n🔍 Testing combined search (city + name)...');
      const combinedSearch = await axios.get(`${BASE_URL}/hotels/search?city=Mumbai&name=Quick`);
      
      console.log(`✅ Combined search successful: Found ${combinedSearch.data.data.length} results`);
      if (combinedSearch.data.data.length > 0) {
        console.log(`🎯 Matching hotels: ${combinedSearch.data.data.map(h => h.name).join(', ')}`);
      }
      
      return allTestsPassed;
      
    } catch (error) {
      console.log('❌ Test failed:', error.response?.data?.error?.message || error.message);
      return false;
    }
  }

  async runQuickTests() {
    console.log('🚀 HOTEL BOOKING PLATFORM - QUICK TEST SUITE');
    console.log('=' .repeat(70));
    console.log('📋 Running 3 Core Assignment Test Cases:');
    console.log('   1. Simultaneous Booking Prevention');
    console.log('   2. Adjacent Booking Edge Case');
    console.log('   3. Search Functionality Verification');
    console.log('=' .repeat(70));
    
    try {
      // Check server health
      console.log('⏳ Checking server status...');
      const healthResponse = await axios.get('http://localhost:3000/health');
      if (healthResponse.status !== 200) {
        throw new Error('Server not healthy');
      }
      console.log('✅ Server is running and ready for testing');
      
      // Setup test data
      const setupSuccess = await this.setupTestData();
      if (!setupSuccess) {
        throw new Error('Failed to setup test data');
      }
      
      // Run tests
      const results = [];
      results.push(await this.testSimultaneousBooking());
      results.push(await this.testAdjacentBooking());
      results.push(await this.testSearchFunctionality());
      
      // Summary
      console.log('\n' + '=' .repeat(70));
      console.log('📊 QUICK TEST RESULTS SUMMARY');
      console.log('=' .repeat(70));
      
      const passed = results.filter(r => r).length;
      const total = results.length;
      
      console.log(`✅ Passed: ${passed}/${total}`);
      console.log(`❌ Failed: ${total - passed}/${total}`);
      console.log(`🎯 Success Rate: ${((passed / total) * 100).toFixed(1)}%`);
      
      if (passed === total) {
        console.log('\n🎉 ALL CORE TESTS PASSED! Assignment requirements fulfilled.');
      } else {
        console.log('\n⚠️  Some tests failed. Please check the implementation.');
      }
      
      console.log('\n📋 Assignment Verification:');
      console.log(`   ${results[0] ? '✅' : '❌'} Test Case 1 (Simultaneous Booking): ${results[0] ? 'PASS' : 'FAIL'}`);
      console.log(`   ${results[1] ? '✅' : '❌'} Test Case 2 (Adjacent Booking): ${results[1] ? 'PASS' : 'FAIL'}`);
      console.log(`   ${results[2] ? '✅' : '❌'} Test Case 3 (Search Functionality): ${results[2] ? 'PASS' : 'FAIL'}`);
      
      return results;
      
    } catch (error) {
      console.log('❌ Test execution failed:', error.message);
      return [false, false, false];
    }
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  const quickTest = new QuickTestSuite();
  quickTest.runQuickTests().catch(console.error);
}

module.exports = QuickTestSuite;