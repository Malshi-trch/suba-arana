const mongoose = require('mongoose');
const Listing = require('../models/Listing');

// Verify that the property exists and belongs to the logged-in host (admins are allowed for moderation routes)
async function verifyListingOwnership(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid property ID format.' });
    }

    const listing = await Listing.findById(id);

    if (!listing) {
      return res.status(404).json({ message: 'Property not found.' });
    }

    if (req.user.role !== 'admin' && listing.hostId.toString() !== req.user.id) {
      return res.status(403).json({
        message: 'Forbidden. You can only access or modify properties that you own.'
      });
    }

    req.listing = listing;
    next();
  } catch (err) {
    console.error('Ownership verification error:', err.message);
    res.status(500).json({ message: 'Server error while verifying property ownership.' });
  }
}

module.exports = { verifyListingOwnership };