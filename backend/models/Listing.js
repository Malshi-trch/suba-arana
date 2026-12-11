
const mongoose = require('mongoose');

const VALID_STATUSES = [
  'Pending',
  'Approved',
  'Rejected',
  'Inactive'
];

const listingSchema = new mongoose.Schema(
  {
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Host ID is required.'],
      index: true
    },

    name: {
      type: String,
      required: [true, 'Property name is required.'],
      trim: true,
      minlength: [3, 'Property name must be at least 3 characters long.'],
      maxlength: [100, 'Property name cannot exceed 100 characters.']
    },

    type: {
      type: String,
      required: [true, 'Property type is required.'],
      trim: true,
      minlength: [2, 'Property type must be at least 2 characters long.'],
      maxlength: [50, 'Property type cannot exceed 50 characters.']
    },

    location: {
      type: String,
      required: [true, 'Property location is required.'],
      trim: true,
      minlength: [2, 'Location must be at least 2 characters long.'],
      maxlength: [150, 'Location cannot exceed 150 characters.']
    },

    roomType: {
      type: String,
      required: [true, 'Room type is required.'],
      trim: true,
      minlength: [2, 'Room type must be at least 2 characters long.'],
      maxlength: [50, 'Room type cannot exceed 50 characters.']
    },

    basePrice: {
      type: Number,
      required: [true, 'Base price is required.'],
      min: [1, 'Base price must be greater than 0.'],
      validate: {
        validator: (value) => Number.isFinite(value),
        message: 'Base price must be a valid number.'
      }
    },

    maxGuests: {
      type: Number,
      default: 2,
      min: [1, 'Maximum guests must be at least 1.'],
      max: [50, 'Maximum guests cannot exceed 50.']
    },

    image: {
      type: String,
      trim: true,
      default: ''
    },

    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters.'],
      default: ''
    },

    amenities: {
      type: [{ type: String, trim: true }],
      default: []
    },

    status: {
      type: String,
      enum: {
        values: VALID_STATUSES,
        message: 'Status must be one of: Pending, Approved, Rejected, Inactive.'
      },
      default: 'Pending',
      index: true
    },

    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Rejection reason cannot exceed 500 characters.'],
      default: ''
    },

    statusUpdatedAt: {
      type: Date,
      default: Date.now
    },

    statusUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Available listing statuses
listingSchema.statics.VALID_STATUSES = VALID_STATUSES;

module.exports = mongoose.model('Listing', listingSchema);
