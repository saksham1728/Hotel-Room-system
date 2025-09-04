# Hotel Booking Platform API Documentation

## Base URL
```
http://localhost:3000/api/v1
```

## Authentication
Currently, no authentication is required for API endpoints.

## Response Format
All API responses follow this standard format:

### Success Response
```json
{
  "success": true,
  "data": {
    // Response data here
  },
  "pagination": {  // Only for paginated endpoints
    "page": 1,
    "limit": 10,
    "total": 100,
    "pages": 10
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "message": "Error description",
    "code": "ERROR_CODE"  // Optional
  }
}
```

## Hotels API

### Get All Hotels
```http
GET /hotels
```

**Query Parameters:**
- `city` (string, optional): Filter by city name
- `name` (string, optional): Filter by hotel name
- `page` (number, optional): Page number (default: 1)
- `limit` (number, optional): Items per page (default: 10)

**Example Request:**
```bash
curl "http://localhost:3000/api/v1/hotels?city=Goa&page=1&limit=5"
```

**Example Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f8a1b2c3d4e5f6a7b8c9d0",
      "name": "Oceanview Resort",
      "city": "Goa",
      "address": "123 Beach Road, Goa",
      "phone": "+91-9876543210",
      "email": "info@oceanview.com",
      "rating": 4.5,
      "amenities": ["WiFi", "Pool", "Spa"],
      "description": "Luxury beachfront resort",
      "isActive": true,
      "roomCount": 25,
      "createdAt": "2024-01-15T10:30:00.000Z",
      "updatedAt": "2024-01-15T10:30:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 5,
    "total": 1,
    "pages": 1
  }
}
```

### Create Hotel
```http
POST /hotels
```

**Request Body:**
```json
{
  "name": "Grand Palace Hotel",
  "city": "Mumbai",
  "address": "456 Marine Drive, Mumbai",
  "phone": "+91-9876543211",
  "email": "info@grandpalace.com",
  "rating": 4.8,
  "amenities": ["WiFi", "Pool", "Spa", "Gym"],
  "description": "Luxury hotel in the heart of Mumbai"
}
```

**Required Fields:**
- `name` (string): Hotel name
- `city` (string): City where hotel is located
- `address` (string): Full address
- `phone` (string): Contact phone number
- `email` (string): Contact email (must be valid email format)

**Optional Fields:**
- `rating` (number): Hotel rating (1-5, default: 3)
- `amenities` (array): List of amenities
- `description` (string): Hotel description

**Example Response:**
```json
{
  "success": true,
  "data": {
    "_id": "64f8a1b2c3d4e5f6a7b8c9d1",
    "name": "Grand Palace Hotel",
    "city": "Mumbai",
    "address": "456 Marine Drive, Mumbai",
    "phone": "+91-9876543211",
    "email": "info@grandpalace.com",
    "rating": 4.8,
    "amenities": ["WiFi", "Pool", "Spa", "Gym"],
    "description": "Luxury hotel in the heart of Mumbai",
    "isActive": true,
    "roomCount": 0,
    "createdAt": "2024-01-15T11:00:00.000Z",
    "updatedAt": "2024-01-15T11:00:00.000Z"
  }
}
```

### Get Hotel by ID
```http
GET /hotels/{id}
```

**Path Parameters:**
- `id` (string): Hotel ID

**Example Request:**
```bash
curl "http://localhost:3000/api/v1/hotels/64f8a1b2c3d4e5f6a7b8c9d0"
```

### Search Hotels
```http
GET /hotels/search
```

**Query Parameters:**
- `city` (string, optional): Search by city name (case-insensitive)
- `name` (string, optional): Search by hotel name (case-insensitive)

**Example Request:**
```bash
curl "http://localhost:3000/api/v1/hotels/search?city=Goa&name=Ocean"
```

## Rooms API

### Get Rooms by Hotel
```http
GET /rooms/hotel/{hotelId}
```

**Path Parameters:**
- `hotelId` (string): Hotel ID

**Query Parameters:**
- `roomType` (string, optional): Filter by room type (Single, Double, Suite)
- `maxPrice` (number, optional): Filter by maximum price

**Example Request:**
```bash
curl "http://localhost:3000/api/v1/rooms/hotel/64f8a1b2c3d4e5f6a7b8c9d0?roomType=Double&maxPrice=2000"
```

**Example Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "64f8a1b2c3d4e5f6a7b8c9d2",
      "hotelId": {
        "_id": "64f8a1b2c3d4e5f6a7b8c9d0",
        "name": "Oceanview Resort",
        "city": "Goa"
      },
      "roomNumber": "201",
      "roomType": "Double",
      "price": 1500,
      "maxOccupancy": 2,
      "amenities": ["WiFi", "AC", "Balcony"],
      "description": "Comfortable double room with sea view",
      "isAvailable": true,
      "createdAt": "2024-01-15T10:45:00.000Z",
      "updatedAt": "2024-01-15T10:45:00.000Z"
    }
  ]
}
```

### Create Room
```http
POST /rooms
```

**Request Body:**
```json
{
  "hotelId": "64f8a1b2c3d4e5f6a7b8c9d0",
  "roomNumber": "301",
  "roomType": "Suite",
  "price": 2500,
  "maxOccupancy": 4,
  "amenities": ["WiFi", "AC", "Kitchenette", "Balcony"],
  "description": "Spacious suite with kitchenette"
}
```

**Required Fields:**
- `hotelId` (string): Hotel ID (must exist)
- `roomNumber` (string): Room number (must be unique per hotel)
- `roomType` (string): Room type (Single, Double, or Suite)
- `price` (number): Price per night (must be positive)
- `maxOccupancy` (number): Maximum number of guests (minimum 1)

**Optional Fields:**
- `amenities` (array): List of room amenities
- `description` (string): Room description

### Check Room Availability
```http
GET /rooms/{id}/availability
```

**Path Parameters:**
- `id` (string): Room ID

**Query Parameters:**
- `checkInDate` (string): Check-in date (YYYY-MM-DD format)
- `checkOutDate` (string): Check-out date (YYYY-MM-DD format)

**Example Request:**
```bash
curl "http://localhost:3000/api/v1/rooms/64f8a1b2c3d4e5f6a7b8c9d2/availability?checkInDate=2024-12-25&checkOutDate=2024-12-28"
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "available": true,
    "room": {
      "_id": "64f8a1b2c3d4e5f6a7b8c9d2",
      "roomNumber": "201",
      "roomType": "Double",
      "price": 1500,
      "maxOccupancy": 2
    },
    "conflictingBookings": []
  }
}
```

## Bookings API

### Create Booking
```http
POST /bookings
```

**Request Body:**
```json
{
  "roomId": "64f8a1b2c3d4e5f6a7b8c9d2",
  "guestName": "John Doe",
  "guestEmail": "john.doe@example.com",
  "guestPhone": "+91-9876543210",
  "checkInDate": "2024-12-25",
  "checkOutDate": "2024-12-28",
  "numberOfGuests": 2,
  "specialRequests": "Late check-in requested"
}
```

**Required Fields:**
- `roomId` (string): Room ID (must exist and be available)
- `guestName` (string): Guest name
- `guestEmail` (string): Guest email (must be valid email format)
- `guestPhone` (string): Guest phone number
- `checkInDate` (string): Check-in date (YYYY-MM-DD, cannot be in past)
- `checkOutDate` (string): Check-out date (YYYY-MM-DD, must be after check-in)
- `numberOfGuests` (number): Number of guests (must not exceed room capacity)

**Optional Fields:**
- `specialRequests` (string): Special requests or notes

**Example Response:**
```json
{
  "success": true,
  "data": {
    "_id": "64f8a1b2c3d4e5f6a7b8c9d3",
    "roomId": "64f8a1b2c3d4e5f6a7b8c9d2",
    "guestName": "John Doe",
    "guestEmail": "john.doe@example.com",
    "guestPhone": "+91-9876543210",
    "checkInDate": "2024-12-25T00:00:00.000Z",
    "checkOutDate": "2024-12-28T00:00:00.000Z",
    "numberOfGuests": 2,
    "totalPrice": 4500,
    "status": "confirmed",
    "bookingReference": "BK1705312345678",
    "specialRequests": "Late check-in requested",
    "createdAt": "2024-01-15T12:00:00.000Z",
    "updatedAt": "2024-01-15T12:00:00.000Z"
  }
}
```

### Get Booking by ID
```http
GET /bookings/{id}
```

**Path Parameters:**
- `id` (string): Booking ID

**Example Response:**
```json
{
  "success": true,
  "data": {
    "_id": "64f8a1b2c3d4e5f6a7b8c9d3",
    "roomId": {
      "_id": "64f8a1b2c3d4e5f6a7b8c9d2",
      "roomNumber": "201",
      "roomType": "Double",
      "price": 1500,
      "hotelId": {
        "_id": "64f8a1b2c3d4e5f6a7b8c9d0",
        "name": "Oceanview Resort",
        "city": "Goa",
        "address": "123 Beach Road, Goa"
      }
    },
    "guestName": "John Doe",
    "guestEmail": "john.doe@example.com",
    "guestPhone": "+91-9876543210",
    "checkInDate": "2024-12-25T00:00:00.000Z",
    "checkOutDate": "2024-12-28T00:00:00.000Z",
    "numberOfGuests": 2,
    "totalPrice": 4500,
    "status": "confirmed",
    "bookingReference": "BK1705312345678",
    "specialRequests": "Late check-in requested",
    "createdAt": "2024-01-15T12:00:00.000Z",
    "updatedAt": "2024-01-15T12:00:00.000Z"
  }
}
```

### Get User Bookings
```http
GET /bookings/user/{email}
```

**Path Parameters:**
- `email` (string): Guest email address

**Example Request:**
```bash
curl "http://localhost:3000/api/v1/bookings/user/john.doe@example.com"
```

### Cancel Booking
```http
PUT /bookings/{id}/cancel
```

**Path Parameters:**
- `id` (string): Booking ID

**Business Rules:**
- Bookings can only be cancelled if check-in is more than 24 hours away
- Already cancelled bookings cannot be cancelled again

**Example Response:**
```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "_id": "64f8a1b2c3d4e5f6a7b8c9d3",
    "status": "cancelled",
    // ... other booking fields
  }
}
```

## System Endpoints

### Health Check
```http
GET /health
```

**Example Response:**
```json
{
  "success": true,
  "message": "Hotel Booking Platform API is running",
  "timestamp": "2024-01-15T12:30:00.000Z"
}
```

## Error Codes

### HTTP Status Codes
- `200` - Success
- `201` - Created
- `400` - Bad Request (validation errors, invalid data)
- `404` - Not Found (resource doesn't exist)
- `409` - Conflict (double booking, duplicate data)
- `500` - Internal Server Error

### Common Error Responses

#### Validation Error (400)
```json
{
  "success": false,
  "error": {
    "message": "Hotel name is required"
  }
}
```

#### Not Found Error (404)
```json
{
  "success": false,
  "error": {
    "message": "Hotel not found"
  }
}
```

#### Conflict Error (409)
```json
{
  "success": false,
  "error": {
    "message": "Room is already booked for the selected dates",
    "code": "ROOM_BOOKED",
    "conflictingBookings": [
      {
        "_id": "64f8a1b2c3d4e5f6a7b8c9d4",
        "checkInDate": "2024-12-24T00:00:00.000Z",
        "checkOutDate": "2024-12-27T00:00:00.000Z"
      }
    ]
  }
}
```

## Data Models

### Hotel Model
```json
{
  "_id": "ObjectId",
  "name": "String (required)",
  "city": "String (required)",
  "address": "String (required)",
  "phone": "String (required)",
  "email": "String (required, valid email)",
  "rating": "Number (1-5, default: 3)",
  "amenities": ["String"],
  "description": "String",
  "isActive": "Boolean (default: true)",
  "roomCount": "Number (default: 0)",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

### Room Model
```json
{
  "_id": "ObjectId",
  "hotelId": "ObjectId (ref: Hotel, required)",
  "roomNumber": "String (required, unique per hotel)",
  "roomType": "String (enum: ['Single', 'Double', 'Suite'], required)",
  "price": "Number (required, min: 0)",
  "maxOccupancy": "Number (required, min: 1)",
  "amenities": ["String"],
  "description": "String",
  "isAvailable": "Boolean (default: true)",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

### Booking Model
```json
{
  "_id": "ObjectId",
  "roomId": "ObjectId (ref: Room, required)",
  "guestName": "String (required)",
  "guestEmail": "String (required, valid email)",
  "guestPhone": "String (required)",
  "checkInDate": "Date (required)",
  "checkOutDate": "Date (required)",
  "numberOfGuests": "Number (required, min: 1)",
  "totalPrice": "Number (required, calculated)",
  "status": "String (enum: ['confirmed', 'cancelled'], default: 'confirmed')",
  "bookingReference": "String (unique, auto-generated)",
  "specialRequests": "String",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

## Business Rules

### Booking Rules
1. **Date Validation**: Check-in date cannot be in the past
2. **Date Logic**: Check-out date must be after check-in date
3. **Capacity**: Number of guests cannot exceed room's max occupancy
4. **Availability**: Room must be available and not have conflicting bookings
5. **Double Booking Prevention**: Overlapping bookings for the same room are not allowed
6. **Adjacent Bookings**: Bookings where one ends when another begins are allowed
7. **Cancellation**: Bookings can only be cancelled 24+ hours before check-in

### Search Rules
1. **Case Insensitive**: All text searches are case-insensitive
2. **Partial Matching**: Search supports partial string matching
3. **Active Only**: Only active hotels are returned in search results
4. **Available Only**: Room searches only return available rooms

### Pricing Rules
1. **Automatic Calculation**: Total price is automatically calculated based on room price and number of nights
2. **Night Calculation**: Number of nights = (check-out date - check-in date)

## Rate Limiting
Currently, no rate limiting is implemented. In production, consider implementing:
- 100 requests per minute per IP for general endpoints
- 10 requests per minute per IP for booking creation
- 1000 requests per hour per IP for search endpoints

## Caching
Currently, no caching is implemented. Consider caching:
- Hotel search results (5 minutes TTL)
- Room availability checks (1 minute TTL)
- Hotel details (10 minutes TTL)

## Testing
Use the provided test files:
- `test_cases.js` - 3 core test cases for assignment requirements
- `test-complete-api.js` - Comprehensive API test suite

```bash
# Run core tests
node test_cases.js

# Run complete test suite
node test-complete-api.js
```