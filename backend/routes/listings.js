
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

const Listing = require('../models/Listing');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roles');
const { verifyListingOwnership } = require('../middleware/ownership');

// Escape special characters for safe MongoDB regex search
const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Parse amenities from array, JSON string, or comma-separated string
function parseAmenities(rawAmenities) {
  if (rawAmenities === undefined || rawAmenities === null) return [];

  if (Array.isArray(rawAmenities)) {
    return rawAmenities
      .map((item) => String(item).trim())
      .filter(Boolean);
  }

  if (typeof rawAmenities === 'string') {
    const value = rawAmenities.trim();

    if (!value) return [];

    try {
      const parsed = JSON.parse(value);

      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => String(item).trim())
          .filter(Boolean);
      }
    } catch {
      // Use comma-separated parsing below
    }

    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

// Handle Mongoose errors
function handleMongooseError(err, res, fallbackMessage) {
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      message: 'Validation failed.',
      errors: Object.values(err.errors).map((error) => error.message)
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      message: `Invalid value for field: ${err.path}.`
    });
  }

  console.error(fallbackMessage, err);

  return res.status(500).json({
    message: fallbackMessage
  });
}

// =========================================================
// IMAGE UPLOAD CONFIGURATION
// =========================================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },

  filename: (req, file, cb) => {
    const uniqueName =
      `${Date.now()}-${crypto.randomBytes(6).toString('hex')}` +
      path.extname(file.originalname).toLowerCase();

    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,

  limits: {
    fileSize: 5 * 1024 * 1024
  },

  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    const allowedExtensions = [
      '.jpg',
      '.jpeg',
      '.png',
      '.webp'
    ];

    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    if (
      allowedMimeTypes.includes(file.mimetype) &&
      allowedExtensions.includes(extension)
    ) {
      return cb(null, true);
    }

    return cb(
      new Error(
        'Invalid file format. Only JPG, PNG, and WEBP images are allowed.'
      )
    );
  }
});

// Handle image upload errors
function handleImageUpload(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (
        err instanceof multer.MulterError &&
        err.code === 'LIMIT_FILE_SIZE'
      ) {
        return res.status(400).json({
          message: 'File size too large. Maximum allowed image size is 5MB.'
        });
      }

      return res.status(400).json({
        message: err.message || 'Image upload failed.'
      });
    }

    next();
  });
}

// =========================================================
// PUBLIC ROUTES
// =========================================================

// Get approved properties with search and filters
router.get('/', async (req, res) => {
  try {
    const {
      location,
      search,
      minPrice,
      maxPrice,
      type,
      propertyType,
      roomType,
      rooms,
      amenities
    } = req.query;

    const filter = {
      status: 'Approved'
    };

    // Location filter
    if (location && String(location).trim()) {
      filter.location = {
        $regex: escapeRegex(String(location).trim()),
        $options: 'i'
      };
    }

    // General search
    if (search && String(search).trim()) {
      const searchRegex = new RegExp(
        escapeRegex(String(search).trim()),
        'i'
      );

      filter.$or = [
        { name: searchRegex },
        { location: searchRegex }
      ];
    }

    // Price filter
    const priceFilter = {};

    if (minPrice !== undefined && minPrice !== '') {
      const parsedMin = Number(minPrice);

      if (Number.isFinite(parsedMin) && parsedMin >= 0) {
        priceFilter.$gte = parsedMin;
      }
    }

    if (maxPrice !== undefined && maxPrice !== '') {
      const parsedMax = Number(maxPrice);

      if (Number.isFinite(parsedMax) && parsedMax >= 0) {
        priceFilter.$lte = parsedMax;
      }
    }

    if (Object.keys(priceFilter).length > 0) {
      filter.basePrice = priceFilter;
    }

    // Property type filter
    const selectedType = String(
      type || propertyType || ''
    ).trim();

    if (selectedType && selectedType.toLowerCase() !== 'all') {
      filter.type = {
        $regex: `^${escapeRegex(selectedType)}$`,
        $options: 'i'
      };
    }

    // Room type filter
    const selectedRoom = String(
      roomType || rooms || ''
    ).trim();

    if (selectedRoom && selectedRoom.toLowerCase() !== 'all') {
      filter.roomType = {
        $regex: escapeRegex(selectedRoom),
        $options: 'i'
      };
    }

    // Amenities filter
    if (amenities) {
      const rawAmenities = Array.isArray(amenities)
        ? amenities
        : String(amenities).split(',');

      const amenitiesList = rawAmenities
        .map((item) => String(item).trim())
        .filter(Boolean);

      if (amenitiesList.length > 0) {
        filter.amenities = {
          $all: amenitiesList.map(
            (item) =>
              new RegExp(`^${escapeRegex(item)}$`, 'i')
          )
        };
      }
    }

    const listings = await Listing.find(filter)
      .populate('hostId', 'fullName email')
      .sort({ createdAt: -1 });

    return res.json(listings);

  } catch (err) {
    console.error('Listing search/filter error:', err);

    return res.status(500).json({
      message: 'Server error while searching properties.'
    });
  }
});

// =========================================================
// HOST ROUTES
// =========================================================

// Create new property listing
router.post(
  '/',
  [auth, requireRole(['host']), handleImageUpload],
  async (req, res) => {
    try {
      const {
        name,
        type,
        location,
        roomType,
        basePrice,
        maxGuests,
        description,
        amenities,
        image
      } = req.body;

      const listingData = {
        hostId: req.user.id,
        name,
        type,
        location,
        roomType,

        basePrice:
          basePrice !== undefined && basePrice !== ''
            ? Number(basePrice)
            : undefined,

        description: description ?? '',
        amenities: parseAmenities(amenities),

        image: req.file
          ? `/uploads/${req.file.filename}`
          : (image || ''),

        status: 'Pending',
        statusUpdatedAt: new Date(),
        statusUpdatedBy: req.user.id
      };

      if (maxGuests !== undefined && maxGuests !== '') {
        listingData.maxGuests = Number(maxGuests);
      }

      const savedListing = await new Listing(listingData).save();

      return res.status(201).json(savedListing);

    } catch (err) {
      return handleMongooseError(
        err,
        res,
        'Could not create property.'
      );
    }
  }
);

// Get logged-in host's properties
router.get(
  '/my-listings',
  [auth, requireRole(['host'])],
  async (req, res) => {
    try {
      const listings = await Listing.find({
        hostId: req.user.id
      }).sort({ createdAt: -1 });

      return res.json(listings);

    } catch (err) {
      console.error('Fetch my listings error:', err);

      return res.status(500).json({
        message: 'Unable to fetch your listings.'
      });
    }
  }
);

// Get properties by host ID
router.get(
  '/host/:hostId',
  [auth, requireRole(['host'])],
  async (req, res) => {
    try {
      if (
        String(req.user.id) !==
        String(req.params.hostId)
      ) {
        return res.status(403).json({
          message: "Cannot access another host's listings."
        });
      }

      const listings = await Listing.find({
        hostId: req.params.hostId
      }).sort({ createdAt: -1 });

      return res.json(listings);

    } catch (err) {
      console.error('Fetch host listings error:', err);

      return res.status(500).json({
        message: 'Unable to fetch host listings.'
      });
    }
  }
);

// Update property owned by host
// Supports both existing frontend paths:
// PUT /host/:id and PUT /:id
router.put(
  ['/host/:id', '/:id'],
  [
    auth,
    requireRole(['host']),
    verifyListingOwnership,
    handleImageUpload
  ],
  async (req, res) => {
    try {
      const listing = req.listing;

      const {
        name,
        type,
        location,
        roomType,
        basePrice,
        maxGuests,
        description,
        amenities,
        image
      } = req.body;

      if (name !== undefined) {
        listing.name = name;
      }

      if (type !== undefined) {
        listing.type = type;
      }

      if (location !== undefined) {
        listing.location = location;
      }

      if (roomType !== undefined) {
        listing.roomType = roomType;
      }

      if (basePrice !== undefined && basePrice !== '') {
        listing.basePrice = Number(basePrice);
      }

      if (maxGuests !== undefined && maxGuests !== '') {
        listing.maxGuests = Number(maxGuests);
      }

      if (description !== undefined) {
        listing.description = description;
      }

      if (amenities !== undefined) {
        listing.amenities = parseAmenities(amenities);
      }

      if (req.file) {
        listing.image = `/uploads/${req.file.filename}`;
      } else if (image !== undefined) {
        listing.image = image;
      }

      // Resubmit rejected property for admin review
      if (listing.status === 'Rejected') {
        listing.status = 'Pending';
        listing.rejectionReason = '';
        listing.statusUpdatedAt = new Date();
        listing.statusUpdatedBy = req.user.id;
      }

      const updatedListing = await listing.save();

      return res.json(updatedListing);

    } catch (err) {
      return handleMongooseError(
        err,
        res,
        'Could not update property.'
      );
    }
  }
);

// =========================================================
// ADMIN ROUTES
// =========================================================

// Get pending properties
router.get(
  '/pending',
  [auth, requireRole(['admin'])],
  async (req, res) => {
    try {
      const listings = await Listing.find({
        status: 'Pending'
      })
        .populate('hostId', 'fullName email')
        .sort({ createdAt: -1 });

      return res.json(listings);

    } catch (err) {
      console.error('Fetch pending listings error:', err);

      return res.status(500).json({
        message: 'Unable to fetch pending listings.'
      });
    }
  }
);

// Get all properties for admin
router.get(
  '/admin/all',
  [auth, requireRole(['admin'])],
  async (req, res) => {
    try {
      const filter = {};

      if (req.query.status) {
        if (
          !Array.isArray(Listing.VALID_STATUSES) ||
          !Listing.VALID_STATUSES.includes(req.query.status)
        ) {
          return res.status(400).json({
            message: 'Invalid status filter.'
          });
        }

        filter.status = req.query.status;
      }

      const listings = await Listing.find(filter)
        .populate('hostId', 'fullName email')
        .sort({ createdAt: -1 });

      return res.json(listings);

    } catch (err) {
      console.error('Fetch admin listings error:', err);

      return res.status(500).json({
        message: 'Unable to fetch listings.'
      });
    }
  }
);

// Admin can update any property's status.
// Host can only deactivate or resubmit their own property.
router.patch(
  '/:id/status',
  [
    auth,
    requireRole(['admin', 'host']),
    verifyListingOwnership
  ],
  async (req, res) => {
    try {
      const { status, rejectionReason } = req.body;
      const listing = req.listing;

      const validStatuses = Listing.VALID_STATUSES;

      if (
        !Array.isArray(validStatuses) ||
        !validStatuses.includes(status)
      ) {
        return res.status(400).json({
          message:
            'Invalid status. Allowed values: Pending, Approved, Rejected, Inactive.'
        });
      }

      if (
        req.user.role === 'host' &&
        !['Inactive', 'Pending'].includes(status)
      ) {
        return res.status(403).json({
          message:
            'Hosts can only change property status to Inactive or Pending.'
        });
      }

      listing.status = status;
      listing.statusUpdatedAt = new Date();
      listing.statusUpdatedBy = req.user.id;

      listing.rejectionReason =
        status === 'Rejected'
          ? String(rejectionReason || '').trim()
          : '';

      const updatedListing = await listing.save();

      return res.json({
        message: `Property status updated to ${updatedListing.status}.`,
        listing: updatedListing
      });

    } catch (err) {
      return handleMongooseError(
        err,
        res,
        'Could not update property status.'
      );
    }
  }
);

// =========================================================
// SINGLE PROPERTY DETAILS
// Keep this route after named routes.
// =========================================================

router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid property ID format.'
      });
    }

    const listing = await Listing.findById(req.params.id)
      .populate('hostId', 'fullName email');

    if (!listing) {
      return res.status(404).json({
        message: 'Property not found.'
      });
    }

    return res.json(listing);

  } catch (err) {
    console.error('Fetch single listing error:', err);

    return res.status(500).json({
      message: 'Unable to fetch property details.'
    });
  }
});

module.exports = router;
