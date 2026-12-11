
const mongoose = require('mongoose');

const listingSchema = new mongoose.Schema({
  hostId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  name: {
    type: String,
    required: true
  },

  type: {
    type: String,
    required: true
  },

  location: {
    type: String,
    required: true
  },

  roomType: {
    type: String,
    required: true
  },

  basePrice: {
    type: Number,
    required: true
  },

  maxGuests: {
    type: Number
  },

  image: {
    type: String
  },

  description: {
    type: String
  },

  amenities: [{
    type: String
  }],

  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected', 'Inactive'],
    default: 'Pending'
  },

  statusUpdatedAt: {
    type: Date,
    default: Date.now
  },

  statusUpdatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  rejectionReason: {
    type: String,
    default: ''
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Available listing statuses
listingSchema.statics.VALID_STATUSES = [
  'Pending',
  'Approved',
  'Rejected',
  'Inactive'
];

module.exports = mongoose.model('Listing', listingSchema);
