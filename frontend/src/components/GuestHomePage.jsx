import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  Search,
  MapPin,
  Calendar,
  SlidersHorizontal,
  Heart,
  Star,
  LayoutGrid,
  X,
  BedDouble,
  Navigation,
  User,
  Globe2
} from 'lucide-react';
import api from '../api/axios';
import { getImageUrl } from '../utils/imageUrl';

const PROPERTY_TYPE_OPTIONS = [
  'All',
  'Homestay',
  'Guest House',
  'Villa',
  'Bungalow',
  'Eco Lodge',
  'Cabana'
];

const FACILITY_OPTIONS = [
  'Free Wi-Fi',
  'Air Conditioning',
  'Breakfast Included',
  'Free Parking',
  'Mountain View',
  'Hot Water',
  'Kitchen Access',
  'Airport Shuttle'
];

// Generate stable visual map pin coordinates & review count per property
const getStableVisualMeta = (id = '', index = 0) => {
  let hash = index + 1;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) % 10000;
  }
  return {
    rating: 4.8,
    reviews: (hash % 45) + 12,
    coordinates: {
      top: `${(hash % 50) + 20}%`,
      left: `${((hash * 7) % 60) + 20}%`
    }
  };
};

export default function GuestHomePage({
  onNavigateToLogin,
  onNavigateToRegister,
  onViewProperty
}) {
  // 1. STATE: Dynamic Property Data from MongoDB
  const [properties, setProperties] = useState([]);
  const [isLoadingProperties, setIsLoadingProperties] = useState(true);
  const [fetchError, setFetchError] = useState('');

  // Search & Filter states (SUBA-23)
  const [searchLocation, setSearchLocation] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guestCount, setGuestCount] = useState(2);
  const [selectedPropertyType, setSelectedPropertyType] = useState('All');
  const [selectedRoomType, setSelectedRoomType] = useState('All');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedFacilities, setSelectedFacilities] = useState([]);
  const [showMapView, setShowMapView] = useState(false);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  // Interactive User States
  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('suba-arana-favorites') || '[]');
    } catch {
      return [];
    }
  });
  const [selectedPropertyForBooking, setSelectedPropertyForBooking] = useState(null);

  const isInvalidPriceRange =
    minPrice !== '' &&
    maxPrice !== '' &&
    Number(minPrice) > Number(maxPrice);

   // 2. Fetch filtered properties from Backend Search & Filter API
  useEffect(() => {
    if (isInvalidPriceRange) {
      setProperties([]);
      setIsLoadingProperties(false);
      return undefined;
    }

    let isCancelled = false;

    const timer = setTimeout(async () => {
      setIsLoadingProperties(true);
      setFetchError('');

      try {
        const params = {};
        if (searchLocation.trim()) params.location = searchLocation.trim();
        if (selectedPropertyType !== 'All') params.propertyType = selectedPropertyType;
        if (selectedRoomType !== 'All') params.roomType = selectedRoomType;
        if (minPrice !== '') params.minPrice = minPrice;
        if (maxPrice !== '') params.maxPrice = maxPrice;
        if (selectedFacilities.length > 0) {
          params.amenities = selectedFacilities.join(',');
        }

        const response = await api.get('/listings', { params });
        const list = Array.isArray(response.data) ? response.data : [];

        const enrichedData = list.map((prop, index) => ({
          ...prop,
          ...getStableVisualMeta(prop._id, index)
        }));

        if (!isCancelled) {
          setProperties(enrichedData);
        }
      } catch (err) {
        if (!isCancelled) {
          setFetchError(
            err.response?.data?.message ||
              'Unable to load properties. Ensure the backend server is running.'
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingProperties(false);
        }
      }
    }, 300);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [
    searchLocation,
    selectedPropertyType,
    selectedRoomType,
    minPrice,
    maxPrice,
    selectedFacilities,
    isInvalidPriceRange
  ]);


  useEffect(() => {
    localStorage.setItem('suba-arana-favorites', JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = (id) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleFacility = (facility) => {
    setSelectedFacilities((prev) =>
      prev.includes(facility)
        ? prev.filter((item) => item !== facility)
        : [...prev, facility]
    );
  };

  // Apply client-side Favorites toggle on top of backend-filtered results
  const filteredProperties = useMemo(() => {
    if (!showFavoritesOnly) return properties;
    return properties.filter((property) => favorites.includes(property._id));
  }, [properties, showFavoritesOnly, favorites]);

  const activeFilterCount =
    (searchLocation.trim() ? 1 : 0) +
    (selectedPropertyType !== 'All' ? 1 : 0) +
    (selectedRoomType !== 'All' ? 1 : 0) +
    (minPrice !== '' || maxPrice !== '' ? 1 : 0) +
    selectedFacilities.length +
    (showFavoritesOnly ? 1 : 0);

  const resetFilters = () => {
    setSearchLocation('');
    setSelectedPropertyType('All');
    setSelectedRoomType('All');
    setMinPrice('');
    setMaxPrice('');
    setSelectedFacilities([]);
    setShowFavoritesOnly(false);
  };

  // 3. Handle Direct Booking Request to MongoDB
  const submitBookingRequest = async () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));
    
    if (!token || user?.role !== 'guest') {
      alert('Please log in as a Traveler to book stays.');
      onNavigateToLogin();
      return;
    }

  if (!selectedPropertyForBooking?._id) {
    alert('Property information is unavailable.');
    return;
  }

  if (!checkIn || !checkOut || checkOut <= checkIn) {
    alert('Please select valid check-in and check-out dates.');
    return;
  }

  const today = new Date().toISOString().slice(0, 10);

  if (checkIn < today) {
    alert('Check-in date cannot be in the past.');
    return;
  }

    // Calculate nights and price
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const nights = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
    const calculatedTotal = selectedPropertyForBooking.basePrice * nights;

    try {
      await axios.post('http://localhost:5000/api/bookings', {
        guestId: user.id,
        listingId: selectedPropertyForBooking._id,
        hostId: selectedPropertyForBooking.hostId,
        checkIn: start,
        checkOut: end,
        totalPrice: calculatedTotal
      }, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      alert(`Booking request sent successfully for ${selectedPropertyForBooking.name}!`);
      setSelectedPropertyForBooking(null);
    } catch (err) {
      alert('Failed to submit booking. Please try again later.');
    }
  };
   const fallback =
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80';
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sa-site-header sticky top-0 z-30">
        <div className="sa-nav-inner">
          <button
            type="button"
            className="sa-brand"
            onClick={resetFilters}
            aria-label="Suba-Arana home"
          >
            <img
              src="/suba-arana-emblem.png"
              alt="Suba-Arana Logo"
              className="sa-dashboard-logo"
            />
            <span className="sa-brand-copy">
              <strong>Suba-Arana</strong>
              <small>සුබ අරණ · ශ්‍රී ලාංකීය නවාතැන්</small>
            </span>
          </button>

          <nav className="sa-main-nav" aria-label="Main navigation">
            <button type="button" className="sa-nav-active" onClick={resetFilters}>
              Explore Stays
            </button>
            <button
              type="button"
              onClick={() =>
                document.getElementById('sa-stays')?.scrollIntoView({ behavior: 'smooth' })
              }
            >
              Destinations <span>(Sigiriya, Ella, Galle Fort)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                document.getElementById('sa-stays')?.scrollIntoView({ behavior: 'smooth' })
              }
            >
              Cultural Experiences
            </button>
            <button type="button" onClick={onNavigateToRegister}>
              Local Hosts
            </button>
          </nav>

          <div className="sa-nav-actions">
            <button
              type="button"
              className="sa-icon-action"
              aria-label="Go to search"
              onClick={() => document.getElementById('sa-search-location')?.focus()}
            >
              <Search />
            </button>
            <span className="sa-locale">
              <Globe2 /> LKR / USD · EN / SI
            </span>
            <button type="button" className="sa-host-cta" onClick={onNavigateToRegister}>
              Become a Host
            </button>
            <button
              type="button"
              className="sa-avatar-button"
              onClick={onNavigateToLogin}
              aria-label="Sign in"
            >
              <User />
            </button>
          </div>
          <div className="sa-mobile-actions">
            <button
              type="button"
              onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
              aria-label="Saved stays"
            >
              <Heart />
            </button>
            <button type="button" onClick={onNavigateToLogin}>
              Sign In
            </button>
          </div>
        </div>
      </header>

      <section
        id="sa-stays"
        className="relative bg-emerald-900 text-white py-10 sm:py-14 px-4 sm:px-6 lg:px-8 overflow-hidden"
      >
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1546708973-b339540b5162?auto=format&fit=crop&w=1600&q=80')`
          }}
        />
        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="max-w-2xl mb-6">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 text-xs font-semibold mb-3">
              Zero Middleman Commissions • Verified Local Hosts
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2">
              Find Authentic Homestays & Guest Houses Across Sri Lanka
            </h1>
            <p className="text-emerald-100 text-sm sm:text-base">
              Search by town, compare facilities, chat directly with property owners, and book your stay.
            </p>
          </div>

          <div className="bg-white p-3 sm:p-4 rounded-2xl shadow-xl text-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2 relative">
              <label
                htmlFor="sa-search-location"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1"
              >
                Location / Property Name
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchLocation}
                  onChange={(e) => setSearchLocation(e.target.value)}
                  id="sa-search-location"
                  placeholder="Ella, Galle, Kandy, Mirissa..."
                  className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                {searchLocation && (
                  <button
                    type="button"
                    onClick={() => setSearchLocation('')}
                    aria-label="Clear location search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Check-In
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="w-full pl-9 pr-2 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Check-Out
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full pl-9 pr-2 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Room Type
              </label>
              <div className="relative">
                <BedDouble className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={selectedRoomType}
                  onChange={(e) => setSelectedRoomType(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="All">Any Room</option>
                  <option value="Single">Single Room</option>
                  <option value="Double">Double Room</option>
                  <option value="Deluxe">Deluxe Room</option>
                  <option value="Family">Family Suite</option>
                  <option value="Twin">Twin Room</option>
                  <option value="Cabana">Private Cabana</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
        <div className="flex flex-col lg:flex-row gap-8">
          <aside className="w-full lg:w-72 shrink-0 space-y-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                  <SlidersHorizontal className="w-4 h-4 text-emerald-700" />
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded-full">
                      {activeFilterCount}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  Reset All
                </button>
              </div>

              {/* Property Type Filter */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
                  Property Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PROPERTY_TYPE_OPTIONS.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setSelectedPropertyType(type)}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                        selectedPropertyType === type
                          ? 'bg-emerald-800 text-white border-emerald-800'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range Filter (Min & Max Price) */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
                  Price Range / Night (LKR)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="block text-[11px] text-slate-500 mb-1">Min Price</span>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                      placeholder="e.g. 5000"
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 mb-1">Max Price</span>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      placeholder="e.g. 25000"
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>
                {isInvalidPriceRange && (
                  <p className="text-[11px] text-red-600 font-medium mt-2">
                    Min price cannot be greater than max price.
                  </p>
                )}
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {[
                    { label: 'Under 8k', min: '', max: '8000' },
                    { label: '8k – 15k', min: '8000', max: '15000' },
                    { label: '15k+', min: '15000', max: '' }
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setMinPrice(preset.min);
                        setMaxPrice(preset.max);
                      }}
                      className={`text-[11px] px-2 py-1 rounded-lg border font-medium cursor-pointer ${
                        minPrice === preset.min && maxPrice === preset.max
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amenities Filter */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
                  Amenities & Facilities
                </label>
                <div className="space-y-2">
                  {FACILITY_OPTIONS.map((facility) => (
                    <label
                      key={facility}
                      className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedFacilities.includes(facility)}
                        onChange={() => toggleFacility(facility)}
                        className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                      />
                      <span>{facility}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          <div className="flex-1">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {isLoadingProperties
                    ? 'Searching Stays...'
                    : `${filteredProperties.length} ${
                        filteredProperties.length === 1 ? 'Property' : 'Properties'
                      } Available`}
                </h2>
                <p className="text-xs text-slate-500">
                  Book directly with verified local hosts with instant confirmation
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                    showFavoritesOnly
                      ? 'bg-rose-50 text-rose-700 border-rose-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      showFavoritesOnly ? 'fill-rose-500 text-rose-500' : ''
                    }`}
                  />
                  <span>Saved</span>
                </button>

                <div className="flex items-center bg-white p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowMapView(false)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      !showMapView
                        ? 'bg-emerald-800 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Cards</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMapView(true)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      showMapView
                        ? 'bg-emerald-800 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>Map</span>
                  </button>
                </div>
              </div>
            </div>

            {fetchError && (
              <div className="bg-red-50 text-red-700 p-4 rounded-xl border border-red-200 text-sm font-semibold mb-6">
                {fetchError}
              </div>
            )}

            {showMapView && (
              <div className="mb-6 bg-emerald-950 rounded-2xl p-6 text-white relative overflow-hidden h-80 border border-emerald-800 shadow-lg">
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#fde047_1px,transparent_1px)] [background-size:20px_20px]" />
                <div className="relative z-10">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 bg-emerald-900/90 px-3 py-1 rounded-full border border-emerald-700">
                    <Navigation className="w-3.5 h-3.5" /> Sri Lanka Interactive Radius Discovery
                  </span>
                </div>
                {filteredProperties.map((prop) => (
                  <button
                    key={prop._id}
                    type="button"
                    onClick={() => setSelectedPropertyForBooking(prop)}
                    style={{ top: prop.coordinates.top, left: prop.coordinates.left }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 bg-amber-400 hover:bg-white text-emerald-950 font-bold text-xs px-3 py-1.5 rounded-full shadow-lg cursor-pointer"
                  >
                    {prop.location}: LKR {(prop.basePrice / 1000).toFixed(1)}k
                  </button>
                ))}
              </div>
            )}

            {!isLoadingProperties && filteredProperties.length === 0 && !fetchError ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                <p className="text-base font-bold text-slate-800 mb-1">
                  No matching stays found
                </p>
                <p className="text-xs text-slate-500 mb-4">
                  Try clearing some facility filters or adjusting your price range.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredProperties.map((property) => {
                  const isFav = favorites.includes(property._id);
                  return (
                    <div
                      key={property._id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col"
                    >
                      <div className="relative h-52 w-full bg-slate-200">
                        <img
                          src={getImageUrl(property.image) || fallback}
                          alt={property.name || 'Sri Lankan Homestay'}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = fallback;
                          }}
                        />
                        <span className="absolute top-3 left-3 bg-emerald-950/85 text-amber-300 text-xs font-semibold px-3 py-1 rounded-full">
                          {property.type}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(property._id)}
                          className="absolute top-3 right-3 p-2 rounded-full bg-white/90 shadow-md cursor-pointer"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-600'
                            }`}
                          />
                        </button>
                        <div className="absolute bottom-3 left-3 bg-white/95 px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 shadow-xs">
                          <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                          <span>{property.location}</span>
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-start gap-2 mb-1">
                            <h3 className="font-bold text-base text-slate-900">{property.name}</h3>
                            <div className="flex items-center gap-1 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-lg shrink-0">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              <span className="text-xs font-bold text-slate-800">{property.rating}</span>
                              <span className="text-[11px] text-slate-500">({property.reviews})</span>
                            </div>
                          </div>
                          <p className="text-xs font-medium text-emerald-800 mb-2">
                            {property.roomType}
                          </p>
                          <p className="text-xs text-slate-600 line-clamp-2 mb-3">
                            {property.description}
                          </p>
                          <div className="flex flex-wrap gap-1.5 mb-4">
                            {(property.amenities || []).map((fac) => (
                              <span
                                key={fac}
                                className="text-[11px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-medium"
                              >
                                {fac}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div>
                            <span className="text-lg font-bold text-slate-900">
                            LKR {Number(property.basePrice || 0).toLocaleString()}
                            </span>

                            <span className="text-xs text-slate-500"> / night</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onViewProperty?.(property)}
                              className="px-3 py-2.5 border border-emerald-800 text-emerald-900 text-xs font-semibold rounded-xl cursor-pointer hover:bg-emerald-50"
                            >
                              View details
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedPropertyForBooking(property)}
                              className="px-4 py-2.5 bg-emerald-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
                            >
                              Book Direct
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Booking Modal */}
      {selectedPropertyForBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="text-xs font-bold uppercase text-emerald-700">
                  Direct Booking Request
                </span>
                <img
                  src={getImageUrl(selectedPropertyForBooking.image) || fallback}
                  alt={selectedPropertyForBooking.name}
                  className="w-full h-40 object-cover rounded-xl mb-3 mt-2"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = fallback;
                  }}
                />
                <h3 className="text-lg font-bold text-slate-900">
                  {selectedPropertyForBooking.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedPropertyForBooking.roomType} • LKR{' '}
                  {Number(selectedPropertyForBooking.basePrice || 0).toLocaleString()} / night
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPropertyForBooking(null)}
                className="p-1 cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4">
              <div className="flex justify-between">
                <span className="text-slate-500">Check-In:</span>
                <span className="font-semibold text-slate-800">
                  {checkIn || 'Not Selected'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Check-Out:</span>
                <span className="font-semibold text-slate-800">
                  {checkOut || 'Not Selected'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <label
                  htmlFor="booking-guests"
                  className="text-slate-500"
                >
                  Number of Guests:
                </label>

                <select
                  id="booking-guests"
                  value={guestCount}
                  onChange={(e) => setGuestCount(Number(e.target.value))}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                >
                  {[1, 2, 3, 4, 5].map((count) => (
                    <option key={count} value={count}>
                      {count} {count === 1 ? 'Guest' : 'Guests'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Platform Commission:</span>
                <span className="font-semibold text-emerald-700">
                  LKR 0 (Direct to Host)
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={submitBookingRequest}
              className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm rounded-xl cursor-pointer"
            >
              Confirm Booking Request
            </button>
          </div>
        </div>
      )}
    </div>
  );
}