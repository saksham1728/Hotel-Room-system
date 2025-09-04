const axios = require('axios');

async function debugTest() {
  try {
    const hotelData = {
      name: 'Debug Hotel',
      city: 'Mumbai',
      address: '123 Debug Street'
    };

    console.log('Sending hotel data:', JSON.stringify(hotelData, null, 2));
    
    const response = await axios.post('http://localhost:3000/api/v1/hotels', hotelData);
    console.log('Success:', response.data);
  } catch (error) {
    console.log('Error status:', error.response?.status);
    console.log('Error data:', error.response?.data);
    console.log('Full error:', error.message);
  }
}

debugTest();