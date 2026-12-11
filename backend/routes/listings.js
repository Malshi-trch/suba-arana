const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

const Listing = require('../models/Listing');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roles');

// Helper: Escape special characters for safe MongoDB regex search
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Image upload configuration (SUBA-21)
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
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();

    if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file format. Only JPG, PNG, and WEBP images are allowed.'));
    }
  }
});

// Middleware wrapper to return clean 400 JSON errors for invalid files / oversized files
const handleImageUpload = (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            message: 'File size too large. Maximum allowed image size is 5MB.'
          });
        }
        return res.status(400).json({ message: err.message });
      }
      return res.status(400).json({
        message: err.message || 'Invalid image file.'
      });
    }
    next();
  });
};

// PUBLIC: Get active listings with Search & Filters (SUBA-23)
// Supports: location, search, minPrice, maxPrice, type, roomType, amenities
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

    const filter = { status: 'Active' };

    // 1. Search by location (case-insensitive partial match)
    if (location && location.trim() !== '') {
      filter.location = {
        $regex: escapeRegex(location.trim()),
        $options: 'i'
      };
    }

    // Optional general search (matches property name or location)
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: searchRegex }, { location: searchRegex }];
    }

    // 2. Price range filter (basePrice)
    const priceFilter = {};
    if (minPrice !== undefined && minPrice !== '') {
      const parsedMin = Number(minPrice);
      if (!Number.isNaN(parsedMin) && parsedMin >= 0) {
        priceFilter.$gte = parsedMin;
      }
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      const parsedMax = Number(maxPrice);
      if (!Number.isNaN(parsedMax) && parsedMax >= 0) {
        priceFilter.$lte = parsedMax;
      }
    }
    if (Object.keys(priceFilter).length > 0) {
      filter.basePrice = priceFilter;
    }

    // 3. Property type filter
    const selectedType = (type || propertyType || '').trim();
    if (selectedType && selectedType.toLowerCase() !== 'all') {
      filter.type = {
        $regex: `^${escapeRegex(selectedType)}$`,
        $options: 'i'
      };
    }

    // 4. Room type filter (partial case-insensitive match)
    const selectedRoom = (roomType || rooms || '').trim();
    if (selectedRoom && selectedRoom.toLowerCase() !== 'all') {
      filter.roomType = {
        $regex: escapeRegex(selectedRoom),
        $options: 'i'
      };
    }

    // 5. Amenities filter (matches listings containing ALL selected amenities)
    if (amenities) {
      const rawAmenities = Array.isArray(amenities)
        ? amenities
        : String(amenities).split(',');

      const amenitiesList = rawAmenities
        .map((item) => item.trim())
        .filter(Boolean);

      if (amenitiesList.length > 0) {
        filter.amenities = {
          $all: amenitiesList.map((a) => new RegExp(`^${escapeRegex(a)}$`, 'i'))
        };
      }
    }

    const listings = await Listing.find(filter).sort({ createdAt: -1 });
    res.json(listings);
  } catch (err) {
    console.error('Listing search/filter error:', err);
    res.status(500).json({ message: 'Server error while searching properties.' });
  }
});

// PROTECTED (Host): Create a new listing with an image
router.post(
  '/',
  [auth, requireRole(['host'])],
  handleImageUpload,
  async (req, res) => {
    try {
      let parsedAmenities = [];
      if (Array.isArray(req.body.amenities)) {
        parsedAmenities = req.body.amenities;
      } else if (req.body.amenities) {
        try {
          parsedAmenities = JSON.parse(req.body.amenities);
        } catch {
          parsedAmenities = String(req.body.amenities)
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean);
        }
      }

      const listingData = {
        ...req.body,
        hostId: req.user.id,
        basePrice: Number(req.body.basePrice),
        amenities: parsedAmenities,
        image: req.file ? `/uploads/${req.file.filename}` : ''
      };

      const newListing = new Listing(listingData);
      const savedListing = await newListing.save();

      res.status(201).json(savedListing);
    } catch (err) {
      console.error('Listing upload error:', err);
      res.status(500).json({
        message: err.message || 'Could not create property.'
      });
    }
  }
);

// PROTECTED (Host): Get listings owned by a specific host
router.get('/host/:hostId', [auth, requireRole(['host'])], async (req, res) => {
  try {
    if (req.user.id !== req.params.hostId) {
      return res.status(403).json({ message: "Cannot access another host's listings." });
    }
    const listings = await Listing.find({ hostId: req.params.hostId });
    res.json(listings);
  } catch (err) {
    res.status(500).send('Server error');
  }
});

// PROTECTED (Admin): Get all pending listings for the moderation dashboard
router.get('/pending', [auth, requireRole(['admin'])], async (req, res) => {
  try {
    const listings = await Listing.find({ status: 'Pending Approval' }).populate(
      'hostId',
      'fullName email'
    );
    res.json(listings);
  } catch (err) {
    res.status(500).send('Server error');
  }
});


// PROTECTED (Host): Update an existing listing
router.put(
  '/host/:id',
  [auth, requireRole(['host'])],
  upload.single('image'),
  async (req, res) => {
    try {
      const listing = await Listing.findById(req.params.id);

      if (!listing) {
        return res.status(404).json({
          message: 'Property not found.'
        });
      }

      // Ensure the host owns this property
      if (listing.hostId.toString() !== req.user.id) {
        return res.status(403).json({
          message: 'You cannot edit another host\'s property.'
        });
      }

      // Update property details
      listing.name = req.body.name;
      listing.type = req.body.type;
      listing.location = req.body.location;
      listing.roomType = req.body.roomType;
      listing.basePrice = Number(req.body.basePrice);
      listing.description = req.body.description;

      // Parse amenities safely
      if (req.body.amenities !== undefined) {
        listing.amenities = JSON.parse(req.body.amenities);
      }

      // Replace image only when a new image is uploaded
      if (req.file) {
        listing.image = `/uploads/${req.file.filename}`;
      }

      const updatedListing = await listing.save();

      res.json(updatedListing);

    } catch (err) {
      console.error('Listing update error:', err);

      res.status(400).json({
        message: err.message || 'Could not update property.'
      });
    }
  }
);


// PROTECTED (Admin): Update a listing's status (Approve/Reject)
router.put('/:id', [auth, requireRole(['admin'])], async (req, res) => {
  try {
    const updatedListing = await Listing.findByIdAndUpdate(
      req.params.id,
      { $set: { status: req.body.status } },
      { new: true }
    );
    res.json(updatedListing);
  } catch (err) {
    res.status(500).send('Server error');
  }
});

module.exports = router;