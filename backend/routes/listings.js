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

// Image upload configuration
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
    fileSize: 5 * 1024 * 1024 // Maximum 5MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG and WEBP images are allowed.'));
    }
  }
});

// Wrapper to return clean 400 errors for multer upload issues
function handleImageUpload(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Image upload failed.' });
    }
    next();
  });
}

// Helper to parse amenities from either JSON array or multipart/form-data string
function parseAmenities(rawAmenities) {
  if (rawAmenities === undefined) return undefined;
  if (Array.isArray(rawAmenities)) {
    return rawAmenities.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof rawAmenities === 'string') {
    const trimmed = rawAmenities.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return trimmed.split(',').map((item) => item.trim()).filter(Boolean);
    }
  }
  return [];
}

// Helper to format Mongoose validation errors cleanly
function handleMongooseError(err, res, fallbackMessage) {
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      message: 'Validation failed.',
      errors
    });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid value for field: ${err.path}.` });
  }
  console.error(fallbackMessage, err);
  return res.status(500).json({ message: fallbackMessage });
}

// =========================================================
// PUBLIC ROUTES
// =========================================================

// PUBLIC: Get all Approved listings (Guests searching the homepage)
router.get('/', async (req, res) => {
  try {
    const listings = await Listing.find({ status: 'Approved' })
      .populate('hostId', 'fullName email')
      .sort({ createdAt: -1 });
    res.json(listings);
  } catch (err) {
    console.error('Fetch approved listings error:', err.message);
    res.status(500).json({ message: 'Unable to fetch listings.' });
  }
});

// =========================================================
// HOST ROUTES (SUBA-19)
// =========================================================

// PROTECTED (Host): Create a new property listing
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
          basePrice !== undefined && basePrice !== '' ? Number(basePrice) : undefined,
        description: description ?? '',
        amenities: parseAmenities(amenities) ?? [],
        image: req.file ? `/uploads/${req.file.filename}` : image || '',
        status: 'Pending', // Always starts as Pending for admin review
        statusUpdatedAt: new Date(),
        statusUpdatedBy: req.user.id
      };

      if (maxGuests !== undefined && maxGuests !== '') {
        listingData.maxGuests = Number(maxGuests);
      }

      const newListing = new Listing(listingData);
      const savedListing = await newListing.save();

      res.status(201).json({
        message: 'Property created successfully and submitted for approval.',
        listing: savedListing
      });
    } catch (err) {
      return handleMongooseError(err, res, 'Could not create property.');
    }
  }
);

// PROTECTED (Host): Get all listings owned by the currently logged-in host
router.get('/my-listings', [auth, requireRole(['host'])], async (req, res) => {
  try {
    const listings = await Listing.find({ hostId: req.user.id }).sort({ createdAt: -1 });
    res.json(listings);
  } catch (err) {
    console.error('Fetch my listings error:', err.message);
    res.status(500).json({ message: 'Unable to fetch your listings.' });
  }
});

// PROTECTED (Host): Get listings owned by a specific host (ownership verified)
router.get('/host/:hostId', [auth, requireRole(['host'])], async (req, res) => {
  try {
    if (req.user.id !== req.params.hostId) {
      return res.status(403).json({ message: "Cannot access another host's listings." });
    }
    const listings = await Listing.find({ hostId: req.params.hostId }).sort({ createdAt: -1 });
    res.json(listings);
  } catch (err) {
    console.error('Fetch host listings error:', err.message);
    res.status(500).json({ message: 'Unable to fetch host listings.' });
  }
});

// PROTECTED (Host + Ownership): Edit an existing property listing
router.put(
  '/:id',
  [auth, requireRole(['host']), verifyListingOwnership, handleImageUpload],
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

      if (name !== undefined) listing.name = name;
      if (type !== undefined) listing.type = type;
      if (location !== undefined) listing.location = location;
      if (roomType !== undefined) listing.roomType = roomType;
      if (basePrice !== undefined && basePrice !== '') {
        listing.basePrice = Number(basePrice);
      }
      if (maxGuests !== undefined && maxGuests !== '') {
        listing.maxGuests = Number(maxGuests);
      }
      if (description !== undefined) listing.description = description;
      if (amenities !== undefined) {
        listing.amenities = parseAmenities(amenities);
      }
      if (req.file) {
        listing.image = `/uploads/${req.file.filename}`;
      } else if (image !== undefined) {
        listing.image = image;
      }

      // If a rejected listing is edited by the host, move it back to Pending for re-review
      if (listing.status === 'Rejected') {
        listing.status = 'Pending';
        listing.rejectionReason = '';
        listing.statusUpdatedAt = new Date();
        listing.statusUpdatedBy = req.user.id;
      }

      const updatedListing = await listing.save();

      res.json({
        message: 'Property updated successfully.',
        listing: updatedListing
      });
    } catch (err) {
      return handleMongooseError(err, res, 'Could not update property.');
    }
  }
);

// =========================================================
// ADMIN & STATUS MANAGEMENT ROUTES (SUBA-48)
// =========================================================

// PROTECTED (Admin): Get all Pending listings for moderation
router.get('/pending', [auth, requireRole(['admin'])], async (req, res) => {
  try {
    const listings = await Listing.find({ status: 'Pending' })
      .populate('hostId', 'fullName email')
      .sort({ createdAt: -1 });
    res.json(listings);
  } catch (err) {
    console.error('Fetch pending listings error:', err.message);
    res.status(500).json({ message: 'Unable to fetch pending listings.' });
  }
});

// PROTECTED (Admin): Get all listings (optional query filter: ?status=Pending|Approved|Rejected|Inactive)
router.get('/admin/all', [auth, requireRole(['admin'])], async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) {
      if (!Listing.VALID_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          message: `Invalid status filter. Allowed values: ${Listing.VALID_STATUSES.join(', ')}.`
        });
      }
      filter.status = req.query.status;
    }

    const listings = await Listing.find(filter)
      .populate('hostId', 'fullName email')
      .sort({ createdAt: -1 });
    res.json(listings);
  } catch (err) {
    console.error('Fetch admin listings error:', err.message);
    res.status(500).json({ message: 'Unable to fetch listings.' });
  }
});

// PROTECTED (Admin OR Owning Host): Update property status (Pending, Approved, Rejected, Inactive)
router.patch(
  '/:id/status',
  [auth, requireRole(['admin', 'host']), verifyListingOwnership],
  async (req, res) => {
    try {
      const { status, rejectionReason } = req.body;
      const listing = req.listing;

      if (!status || !Listing.VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          message: `Invalid status. Allowed values: ${Listing.VALID_STATUSES.join(', ')}.`
        });
      }

      // Hosts can only deactivate (Inactive) or re-submit for review (Pending)
      if (req.user.role === 'host') {
        const hostAllowedStatuses = ['Inactive', 'Pending'];
        if (!hostAllowedStatuses.includes(status)) {
          return res.status(403).json({
            message: 'Hosts can only change property status to Inactive or Pending.'
          });
        }
      }

      listing.status = status;
      listing.statusUpdatedAt = new Date();
      listing.statusUpdatedBy = req.user.id;

      if (status === 'Rejected') {
        listing.rejectionReason = rejectionReason ? String(rejectionReason).trim() : '';
      } else {
        listing.rejectionReason = '';
      }

      const updatedListing = await listing.save();

      res.json({
        message: `Property status updated to ${updatedListing.status}.`,
        listing: updatedListing
      });
    } catch (err) {
      return handleMongooseError(err, res, 'Could not update property status.');
    }
  }
);

// =========================================================
// SINGLE PROPERTY DETAILS (Keep this at the bottom so it doesn't override /pending or /my-listings)
// =========================================================

// PUBLIC: Get a single listing by ID
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid property ID format.' });
    }

    const listing = await Listing.findById(req.params.id).populate('hostId', 'fullName email');
    if (!listing) {
      return res.status(404).json({ message: 'Property not found.' });
    }

    res.json(listing);
  } catch (err) {
    console.error('Fetch single listing error:', err.message);
    res.status(500).json({ message: 'Unable to fetch property details.' });
  }
});

module.exports = router;