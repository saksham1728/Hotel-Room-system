const mongoose = require('mongoose');

const hotelSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Hotel name is required'],
    trim: true,
    maxlength: [100, 'Hotel name cannot exceed 100 characters'],
    minlength: [2, 'Hotel name must be at least 2 characters']
  },
  city: {
    type: String,
    required: [true, 'City is required'],
    trim: true,
    maxlength: [50, 'City name cannot exceed 50 characters'],
    minlength: [2, 'City name must be at least 2 characters']
  },
  address: {
    type: String,
    required: [true, 'Address is required'],
    trim: true,
    maxlength: [200, 'Address cannot exceed 200 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  amenities: [{
    type: String,
    trim: true
  }],
  rating: {
    type: Number,
    min: [1, 'Rating must be at least 1'],
    max: [5, 'Rating cannot exceed 5'],
    default: 3
  },
  totalRooms: {
    type: Number,
    default: 0,
    min: [0, 'Total rooms cannot be negative']
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for performance optimization
hotelSchema.index({ city: 1 });
hotelSchema.index({ name: 1 });
hotelSchema.index({ city: 1, name: 1 });
hotelSchema.index({ name: 'text', city: 'text' });

// Virtual for getting rooms
hotelSchema.virtual('rooms', {
  ref: 'Room',
  localField: '_id',
  foreignField: 'hotelId'
});

// Instance method to get hotel summary
hotelSchema.methods.getSummary = function() {
  return {
    id: this._id,
    name: this.name,
    city: this.city,
    rating: this.rating,
    totalRooms: this.totalRooms
  };
};

// Static method to search hotels
hotelSchema.statics.searchHotels = function(searchCriteria) {
  const { city, name, limit = 10, skip = 0 } = searchCriteria;
  
  let query = {};
  
  if (city) {
    query.city = new RegExp(city, 'i'); // Case-insensitive search
  }
  
  if (name) {
    query.name = new RegExp(name, 'i'); // Case-insensitive search
  }
  
  return this.find(query)
    .select('name city address rating totalRooms')
    .limit(parseInt(limit))
    .skip(parseInt(skip))
    .sort({ name: 1 });
};

// Pre-save middleware to update totalRooms count
hotelSchema.pre('save', async function(next) {
  if (this.isNew) {
    // For new hotels, totalRooms starts at 0
    this.totalRooms = 0;
  }
  next();
});

// Method to update room count
hotelSchema.methods.updateRoomCount = async function() {
  const Room = mongoose.model('Room');
  const roomCount = await Room.countDocuments({ hotelId: this._id });
  this.totalRooms = roomCount;
  return this.save();
};

const Hotel = mongoose.model('Hotel', hotelSchema);

module.exports = Hotel;