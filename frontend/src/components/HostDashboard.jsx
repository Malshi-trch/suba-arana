import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Home, Building2, CalendarDays, Clock3, Plus, LogOut, MapPin, Check, X,
  Wallet, TrendingUp, ArrowRight, RefreshCw, ChevronRight, Pencil
} from 'lucide-react';
import api from '../api/axios';
import './dashboards.css';
import { getImageUrl } from '../utils/imageUrl';

const money = (value) => `LKR ${Number(value || 0).toLocaleString('en-LK')}`;
const date = (value) => value ? new Date(value).toLocaleDateString('en-LK', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const fallback = 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80';
const amenityOptions = ['Free Wi-Fi','Air Conditioning','Breakfast Included','Free Parking','Mountain View','Hot Water','Kitchen Access','Airport Shuttle'];
const roomTypeOptions = ['Single Room', 'Double Room', 'Deluxe Room', 'Family Suite', 'Twin Room', 'Private Cabana'];

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

const formatFileSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const initialFormState = {
  name: '',
  type: 'Homestay',
  location: '',
  roomType: '',
  basePrice: '',
  image: '',
  description: '',
  amenities: ['Free Wi-Fi', 'Breakfast Included']
};

export default function HostDashboard({ onLogout, onNavigateHome }) {
  const [tab, setTab] = useState('overview');
  const [listings, setListings] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [imageError, setImageError] = useState('');
  const [formError, setFormError] = useState('');
  const [editingListing, setEditingListing] = useState(null);
  const [busyId, setBusyId] = useState('');

  const [bookingFilter, setBookingFilter] = useState('All');
  const [form, setForm] = useState(initialFormState);
  const fileInputRef = useRef(null);
  const user = useMemo(() => { try { return JSON.parse(localStorage.getItem('user') || 'null'); } catch { return null; } }, []);

  // Clean up object URL when preview changes or component unmounts
  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const clearSelectedImage = () => {
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview('');
    setImageError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const resetForm = () => {
    setForm(initialFormState);
    clearSelectedImage();
    setEditingListing(null);
    setFormError('');
  };

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (listing) => {
    clearSelectedImage();
    setEditingListing(listing);
    setFormError('');

    setForm({
      name: listing.name || '',
      type: listing.type || 'Homestay',
      location: listing.location || '',
      roomType: listing.roomType || '',
      basePrice: listing.basePrice ?? '',
      image: listing.image || '',
      description: listing.description || '',
      amenities: Array.isArray(listing.amenities) ? listing.amenities : []
    });

    setShowForm(true);
  };

  const closeFormModal = () => {
    setShowForm(false);
    resetForm();
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    setFormError('');

    if (!file) {
      clearSelectedImage();
      return;
    }

    // 1. Validate file format (MIME type + extension)
    const isValidMime = ALLOWED_IMAGE_TYPES.includes(file.type);
    const isValidExt = ALLOWED_IMAGE_EXTENSIONS.test(file.name);

    if (!isValidMime || !isValidExt) {
      clearSelectedImage();
      setImageError('Invalid file format. Please select a JPG, PNG, or WEBP image.');
      return;
    }

    // 2. Validate maximum file size (5MB)
    if (file.size > MAX_IMAGE_SIZE) {
      clearSelectedImage();
      setImageError(`Image size (${formatFileSize(file.size)}) exceeds the 5MB limit. Please choose a smaller image.`);
      return;
    }

    // 3. Valid file -> generate preview
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageError('');
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const loadData = async () => {
    if (!user?.id) { setError('Please sign in again to access your host portal.'); setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const [listRes, bookingRes] = await Promise.all([
        api.get(`/listings/host/${user.id}`),
        api.get(`/bookings/host/${user.id}`).catch(() => ({ data: [] }))
      ]);
      setListings(Array.isArray(listRes.data) ? listRes.data : []);
      setBookings(Array.isArray(bookingRes.data) ? bookingRes.data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load host data. Check your connection and account role.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { loadData(); }, []);

  const pending = bookings.filter((b) => (b.bookingStatus || 'Pending') === 'Pending');
  const confirmed = bookings.filter((b) => b.bookingStatus === 'Confirmed');
  const bookingFilters = ['All', 'Pending', 'Confirmed', 'Declined', 'Cancelled'];

  const filteredBookings = bookings
    .filter((booking) => bookingFilter === 'All' || booking.bookingStatus === bookingFilter)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const bookingCounts = {
    All: bookings.length,
    Pending: pending.length,
    Confirmed: confirmed.length,
    Declined: bookings.filter((b) => b.bookingStatus === 'Declined').length,
    Cancelled: bookings.filter((b) => b.bookingStatus === 'Cancelled').length
  };
  const earnings = confirmed.reduce((sum, b) => sum + Number(b.totalPrice || 0), 0);
  const activeListings = listings.filter((l) => l.status === 'Approved' || l.status === 'Active').length;

  const updateBooking = async (id, bookingStatus) => {
    setBusyId(id); setError('');
    try {
      await api.put(`/bookings/${id}`, { bookingStatus });
      setBookings((items) => items.map((item) => item._id === id ? { ...item, bookingStatus } : item));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update this reservation.');
    } finally {
      setBusyId('');
    }
  };

  const toggleAmenity = (value) => setForm((current) => ({
    ...current,
    amenities: current.amenities.includes(value)
      ? current.amenities.filter((item) => item !== value)
      : [...current.amenities, value]
  }));

  const validatePropertyForm = () => {
    if (!form.name.trim()) {
      setFormError('Property name is required.');
      return false;
    }
    if (!form.type) {
      setFormError('Please select a property type.');
      return false;
    }
    if (!form.location.trim()) {
      setFormError('Location is required.');
      return false;
    }
    if (!form.roomType.trim()) {
      setFormError('Please select a room type.');
      return false;
    }
    if (!form.basePrice || Number(form.basePrice) <= 0) {
      setFormError('Price per night must be a positive number.');
      return false;
    }
    if (!form.description.trim()) {
      setFormError('Description is required.');
      return false;
    }
    if (!editingListing && !imageFile) {
      setImageError('Please select a property image (JPG, PNG, or WEBP).');
      return false;
    }
    if (imageError) {
      return false;
    }
    return true;
  };

  const submitListing = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!validatePropertyForm()) {
      return;
    }

    setSaving(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('name', form.name.trim());
      formData.append('type', form.type);
      formData.append('location', form.location.trim());
      formData.append('roomType', form.roomType.trim());
      formData.append('basePrice', Number(form.basePrice));
      formData.append('description', form.description.trim());
      formData.append('amenities', JSON.stringify(form.amenities));

      if (imageFile) {
        formData.append('image', imageFile);
      }

      // IMPORTANT: Set Content-Type to undefined so the browser sets multipart/form-data with the proper boundary
      const config = {
        headers: {
          'Content-Type': undefined
        }
      };

      if (editingListing) {
        const response = await api.put(`/listings/${editingListing._id}`, formData, config);
        setListings((items) =>
          items.map((item) => (item._id === editingListing._id ? response.data : item))
        );
      } else {
        const response = await api.post('/listings', formData, config);
        setListings((items) => [response.data, ...items]);
      }

      closeFormModal();
      setTab('properties');
    } catch (err) {
      console.error('Property save error:', err);
      const backendErrors = err.response?.data?.errors;
      setFormError(
        (Array.isArray(backendErrors) && backendErrors.join(', ')) ||
        err.response?.data?.message ||
        'Could not save property. Please check all fields and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'reservations', label: 'Reservations', icon: CalendarDays, count: pending.length },
    { id: 'properties', label: 'My properties', icon: Building2, count: listings.length },
    { id: 'earnings', label: 'Earnings', icon: Wallet }
  ];

  const activePreviewUrl = imagePreview || (editingListing?.image ? getImageUrl(editingListing.image) : '');

  return (
    <div className="sa-dashboard">
      <header className="sa-dash-nav">
        <button className="sa-brand" onClick={onNavigateHome} aria-label="Suba-Arana home">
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
        <div className="sa-nav-right">
          <span className="sa-host-pill"><span /> HOST PORTAL</span>
          <span className="sa-avatar">{(user?.name || 'H').slice(0, 1).toUpperCase()}</span>
          <span className="sa-nav-user">{user?.name || 'Host'}</span>
          <button className="sa-icon-button" onClick={onLogout} title="Sign out"><LogOut size={18} /></button>
        </div>
      </header>

      <main className="sa-dash-main">
        <div className="sa-dash-welcome sa-host-welcome">
          <div>
            <span className="sa-kicker">AYUBOWAN, {user?.name?.toUpperCase() || 'LOCAL HOST'}</span>
            <h1>Hospitality Dashboard</h1>
            <p>Manage your properties, welcome your guests and grow your local hosting business.</p>
          </div>
          <button className="sa-primary-btn" onClick={openCreateForm}>
            <Plus size={17} /> Add new property
          </button>
        </div>

        <nav className="sa-dash-tabs">
          {tabs.map(({ id, label, icon: Icon, count }) => (
            <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
              <Icon size={17} />
              {label}
              {count > 0 && <span className="sa-tab-count">{count}</span>}
            </button>
          ))}
        </nav>

        {error && (
          <div className="sa-alert">
            <span>{error}</span>
            <button onClick={loadData}><RefreshCw size={15} /> Retry</button>
          </div>
        )}

        {loading ? (
          <div className="sa-empty"><span className="sa-spinner" /><p>Loading your host workspace…</p></div>
        ) : (
          <>
            {tab === 'overview' && (
              <>
                <section className="sa-stat-grid">
                  <article className="sa-stat-card"><span className="sa-stat-icon"><Building2 size={19} /></span><small>TOTAL PROPERTIES</small><strong>{listings.length}</strong><p>{activeListings} approved & visible to guests</p></article>
                  <article className="sa-stat-card"><span className="sa-stat-icon gold"><Clock3 size={19} /></span><small>NEW REQUESTS</small><strong>{pending.length}</strong><p>Reservations awaiting your response</p></article>
                  <article className="sa-stat-card"><span className="sa-stat-icon blue"><CalendarDays size={19} /></span><small>CONFIRMED BOOKINGS</small><strong>{confirmed.length}</strong><p>Accepted guest reservations</p></article>
                  <article className="sa-stat-card"><span className="sa-stat-icon green"><Wallet size={19} /></span><small>BOOKING VALUE</small><strong>{money(earnings)}</strong><p>Total value of confirmed bookings</p></article>
                </section>
                <div className="sa-host-grid">
                  <section className="sa-panel">
                    <div className="sa-panel-heading">
                      <div><span className="sa-kicker">NEEDS YOUR ATTENTION</span><h2>New reservation requests</h2></div>
                      <button className="sa-text-btn" onClick={() => setTab('reservations')}>View all <ArrowRight size={15} /></button>
                    </div>
                    {pending.length ? pending.slice(0, 4).map((booking) => (
                      <HostBooking key={booking._id} booking={booking} onUpdate={updateBooking} busy={busyId === booking._id} />
                    )) : <EmptyHost title="You're all caught up" text="New guest booking requests will appear here." />}
                  </section>
                  <section className="sa-panel sa-host-side">
                    <span className="sa-kicker">YOUR HOSTING SNAPSHOT</span>
                    <h2>Local hospitality, made simple.</h2>
                    <p>Keep your property information up to date and respond to guest requests promptly.</p>
                    <div className="sa-host-side-stat"><span><Building2 size={17} /> Listed properties</span><strong>{listings.length}</strong></div>
                    <div className="sa-host-side-stat"><span><Check size={17} /> Confirmed stays</span><strong>{confirmed.length}</strong></div>
                    <button className="sa-dark-wide" onClick={() => setTab('properties')}>Manage my properties <ChevronRight size={16} /></button>
                  </section>
                </div>
              </>
            )}

            {tab === 'reservations' && (
              <section className="sa-panel">
                <div className="sa-panel-heading">
                  <div>
                    <span className="sa-kicker">GUEST RELATIONSHIPS</span>
                    <h2>Reservations & check-ins</h2>
                  </div>
                  <span className="sa-muted">{bookings.length} total bookings</span>
                </div>

                <div className="sa-booking-filters">
                  {bookingFilters.map((filter) => (
                    <button
                      key={filter}
                      className={bookingFilter === filter ? 'active' : ''}
                      onClick={() => setBookingFilter(filter)}
                    >
                      {filter}
                      <span>{bookingCounts[filter]}</span>
                    </button>
                  ))}
                </div>

                {filteredBookings.length > 0 ? (
                  filteredBookings.map((booking) => (
                    <HostBooking
                      key={booking._id}
                      booking={booking}
                      onUpdate={updateBooking}
                      busy={busyId === booking._id}
                    />
                  ))
                ) : (
                  <EmptyHost
                    title="No reservations found"
                    text={`There are no ${bookingFilter.toLowerCase()} reservations.`}
                  />
                )}
              </section>
            )}

            {tab === 'properties' && (
              <section className="sa-panel">
                <div className="sa-panel-heading">
                  <div><span className="sa-kicker">YOUR PLACES</span><h2>My properties</h2></div>
                  <button className="sa-primary-btn" onClick={openCreateForm}><Plus size={16} /> Add property</button>
                </div>
                {listings.length ? (
                  <div className="sa-property-grid">
                    {listings.map((listing) => (
                      <article className="sa-property-card" key={listing._id}>
                        <img
                          src={getImageUrl(listing.image) || fallback}
                          alt={listing.name}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = fallback;
                          }}
                        />
                        <div className="sa-property-body">
                          <div className="sa-property-top">
                            <span className={`sa-status ${String(listing.status).toLowerCase().replace(/\s/g, '-')}`}>
                              {listing.status || 'Pending'}
                            </span>
                            <small>{listing.type}</small>
                          </div>
                          <h3>{listing.name}</h3>
                          <p><MapPin size={14} />{listing.location}</p>
                          {listing.roomType && (
                            <small style={{ display: 'block', color: '#475569', marginBottom: '6px' }}>
                              {listing.roomType}
                            </small>
                          )}
                          <div className="sa-property-price" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                            <div>
                              <strong>{money(listing.basePrice)}</strong>
                              <small> / night</small>
                            </div>
                            <button
                              type="button"
                              className="sa-outline-btn"
                              style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                              onClick={() => openEditForm(listing)}
                            >
                              <Pencil size={13} /> Edit
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyHost
                    title="Add your first property"
                    text="Share your homestay with travellers looking for authentic local experiences."
                    action={openCreateForm}
                  />
                )}
              </section>
            )}

            {tab === 'earnings' && (
              <section className="sa-panel">
                <div className="sa-panel-heading"><div><span className="sa-kicker">HOST FINANCIALS</span><h2>Booking earnings overview</h2></div></div>
                <div className="sa-earnings-hero"><span><TrendingUp size={20} /></span><div><small>CONFIRMED BOOKING VALUE</small><strong>{money(earnings)}</strong><p>Calculated from confirmed reservations in your account.</p></div></div>
                <div className="sa-earnings-row"><span>Confirmed reservations</span><strong>{confirmed.length}</strong></div>
                <div className="sa-earnings-row"><span>Pending requests</span><strong>{pending.length}</strong></div>
                <div className="sa-earnings-row"><span>All reservations</span><strong>{bookings.length}</strong></div>
                <p className="sa-disclaimer">This is a booking-value summary, not a verified payout statement. Payment settlement is not connected in the current backend.</p>
              </section>
            )}
          </>
        )}
      </main>

      <footer className="sa-dash-footer">
        <span>© {new Date().getFullYear()} Suba-Arana · Host community</span>
        <span>Thoughtful stays. Local connections.</span>
      </footer>

      {showForm && (
        <div
          className="sa-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeFormModal();
          }}
        >
          <section className="sa-modal" role="dialog" aria-modal="true" aria-labelledby="sa-property-modal-title">
            <div className="sa-modal-head">
              <div>
                <span className="sa-kicker">
                  {editingListing ? 'UPDATE YOUR LISTING DETAILS' : 'WELCOME GUESTS TO YOUR HOME'}
                </span>
                <h2 id="sa-property-modal-title">
                  {editingListing ? 'Edit property' : 'Add a property'}
                </h2>
              </div>
              <button type="button" className="sa-icon-button" onClick={closeFormModal}>
                <X size={19} />
              </button>
            </div>

            {formError && (
              <div
                style={{
                  background: '#fef2f2',
                  color: '#b91c1c',
                  border: '1px solid #fecaca',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 600,
                  marginBottom: '14px'
                }}
              >
                {formError}
              </div>
            )}

            <form onSubmit={submitListing} className="sa-form-grid">
              <label>
                PROPERTY NAME
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Green Villa"
                />
              </label>

              <label>
                PROPERTY TYPE
                <select
                  required
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option value="">Select property type</option>
                  <option value="Homestay">Homestay</option>
                  <option value="Guest House">Guest House</option>
                  <option value="Villa">Villa</option>
                  <option value="Bungalow">Bungalow</option>
                  <option value="Eco Lodge">Eco Lodge</option>
                  <option value="Cabana">Cabana</option>
                </select>
              </label>

              <label>
                LOCATION
                <input
                  required
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Ella, Sri Lanka"
                />
              </label>

              <label>
                ROOM TYPE
                <select
                  required
                  value={form.roomType}
                  onChange={(e) => setForm({ ...form, roomType: e.target.value })}
                >
                  <option value="">Select room type</option>
                  {roomTypeOptions.map((room) => (
                    <option key={room} value={room}>{room}</option>
                  ))}
                  {form.roomType && !roomTypeOptions.includes(form.roomType) && (
                    <option value={form.roomType}>{form.roomType}</option>
                  )}
                </select>
              </label>

              <label>
                PRICE PER NIGHT (LKR)
                <input
                  required
                  min="1"
                  type="number"
                  value={form.basePrice}
                  onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
                  placeholder="8500"
                />
              </label>

              <label className="sa-form-full">
                PROPERTY PHOTO {editingListing ? '(Optional — leave empty to keep current photo)' : ''}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required={!editingListing}
                  onChange={handleImageChange}
                />
                <small>Choose JPG, PNG or WEBP. Maximum size: 5MB.</small>

                {imageError && (
                  <span style={{ color: '#dc2626', fontSize: '12px', fontWeight: 600, display: 'block', marginTop: '4px' }}>
                    {imageError}
                  </span>
                )}

                {imageFile && (
                  <span className="sa-image-selected">
                    Selected: {imageFile.name} ({formatFileSize(imageFile.size)})
                  </span>
                )}

                {activePreviewUrl && (
                  <div style={{ marginTop: '10px' }}>
                    <img
                      src={activePreviewUrl}
                      alt="Property preview"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = fallback;
                      }}
                      style={{
                        width: '160px',
                        height: '105px',
                        objectFit: 'cover',
                        borderRadius: '10px',
                        border: '1px solid #cbd5e1'
                      }}
                    />
                  </div>
                )}
              </label>

              <label className="sa-form-full">
                DESCRIPTION
                <textarea
                  required
                  rows="3"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe your property and the experience guests can enjoy."
                />
              </label>

              <div className="sa-form-full">
                <span className="sa-field-label">AMENITIES</span>
                <div className="sa-amenity-picks">
                  {amenityOptions.map((item) => (
                    <label key={item}>
                      <input
                        type="checkbox"
                        checked={form.amenities.includes(item)}
                        onChange={() => toggleAmenity(item)}
                      />
                      {item}
                    </label>
                  ))}
                </div>
              </div>

              <div className="sa-form-actions sa-form-full">
                <button type="button" className="sa-outline-btn" onClick={closeFormModal}>
                  Cancel
                </button>
                <button type="submit" className="sa-primary-btn" disabled={saving}>
                  {saving
                    ? (editingListing ? 'Saving…' : 'Submitting…')
                    : (editingListing ? 'Save changes' : 'Submit for approval')}{' '}
                  <ArrowRight size={15} />
                </button>
              </div>
            </form>

            <p className="sa-form-note">
              Your listing will be reviewed by Suba-Arana administrators before it appears publicly.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}

function HostBooking({ booking, onUpdate, busy }) {
  const listing = booking.listingId || {};
  const guest = booking.guestId || {};
  const status = booking.bookingStatus || 'Pending';

  return (
    <article className="sa-host-booking sa-host-booking-modern">
      <div className="sa-host-property-image">
        <img
          src={getImageUrl(listing.image) || fallback}
          alt={listing.name || 'Property'}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = fallback;
          }}
        />
      </div>

      <div className="sa-host-booking-main">
        <div className="sa-host-booking-title">
          <strong>{guest.fullName || 'Guest reservation'}</strong>
          <span className={`sa-status ${status.toLowerCase()}`}>
            {status}
          </span>
        </div>

        <h3>{listing.name || 'Your property'}</h3>

        <p>
          <MapPin size={14} />
          {listing.location || 'Sri Lanka'}
          <span> · </span>
          {listing.roomType || listing.type || 'Local stay'}
        </p>

        <p>
          <CalendarDays size={14} />
          {date(booking.checkIn)} – {date(booking.checkOut)}
        </p>

        <p>
          <Clock3 size={14} />
          Requested on: {date(booking.createdAt)}
        </p>

        <small>
          {guest.email || 'Guest contact details'}
          {guest.phone ? ` · ${guest.phone}` : ''}
        </small>
      </div>

      <div className="sa-host-booking-end">
        <strong>{money(booking.totalPrice)}</strong>
        <small>{booking.paymentStatus || 'Awaiting Payment'}</small>

        {status === 'Pending' ? (
          <div className="sa-booking-actions">
            <button
              disabled={busy}
              onClick={() => onUpdate(booking._id, 'Confirmed')}
            >
              <Check size={14} /> Accept
            </button>

            <button
              disabled={busy}
              onClick={() => onUpdate(booking._id, 'Declined')}
            >
              <X size={14} /> Decline
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function EmptyHost({ title, text, action }) {
  return (
    <div className="sa-empty-state">
      <span><Building2 size={25} /></span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button className="sa-primary-btn" onClick={action}>
          <Plus size={15} /> Add property
        </button>
      )}
    </div>
  );
}
