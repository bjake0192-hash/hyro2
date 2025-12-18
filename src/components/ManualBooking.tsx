import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { X, Calendar, MapPin, Package, Wrench, Save } from 'lucide-react';
import BrandedLoader from './BrandedLoader';
import DateRangeCalendar from './DateRangeCalendar';
import LocationAutocomplete from './LocationAutocomplete';

type ManualBookingProps = {
  onClose: () => void;
  onSuccess: () => void;
};

type Listing = {
  id: string;
  title: string;
  daily_rate: number;
};

export default function ManualBooking({ onClose, onSuccess }: ManualBookingProps) {
  const { user } = useAuth();
  const [bookingType, setBookingType] = useState<'booking' | 'service' | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [listings, setListings] = useState<Listing[]>([]);

  const [bookingData, setBookingData] = useState({
    listing_id: '',
    listing_search: '',
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    start_date: '',
    end_date: '',
    delivery_address: '',
    delivery_lat: null as number | null,
    delivery_lng: null as number | null,
    notes: '',
  });

  const [serviceData, setServiceData] = useState({
    service_type: 'maintenance',
    listing_id: '',
    listing_search: '',
    date: '',
    time: '',
    location: '',
    description: '',
    estimated_duration: '1',
    notes: '',
  });

  const [showListingSuggestions, setShowListingSuggestions] = useState(false);
  const [showBookingListingSuggestions, setShowBookingListingSuggestions] = useState(false);
  const [filteredListings, setFilteredListings] = useState<Listing[]>([]);
  const [filteredBookingListings, setFilteredBookingListings] = useState<Listing[]>([]);
  const [selectedListingBookings, setSelectedListingBookings] = useState<any[]>([]);
  const [selectedListingBlocks, setSelectedListingBlocks] = useState<any[]>([]);

  useEffect(() => {
    if (user) {
      fetchListings();
    }
  }, [user]);

  const fetchListings = async () => {
    try {
      const { data, error } = await supabase
        .from('listings')
        .select('id, title, daily_rate')
        .eq('owner_id', user!.id);

      if (error) throw error;
      setListings(data || []);
    } catch (err: any) {
      console.error('Error fetching listings:', err);
    }
  };

  const handleListingSearch = (searchTerm: string) => {
    setServiceData({ ...serviceData, listing_search: searchTerm, listing_id: '' });

    if (searchTerm.trim() === '') {
      setFilteredListings([]);
      setShowListingSuggestions(false);
      return;
    }

    const filtered = listings.filter(listing =>
      listing.title.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredListings(filtered);
    setShowListingSuggestions(true);
  };

  const handleListingSelect = (listing: Listing) => {
    setServiceData({ ...serviceData, listing_id: listing.id, listing_search: listing.title });
    setShowListingSuggestions(false);
  };

  const handleBookingListingSearch = (searchTerm: string) => {
    setBookingData({ ...bookingData, listing_search: searchTerm, listing_id: '' });
    setSelectedListingBookings([]);
    setSelectedListingBlocks([]);

    if (searchTerm.trim() === '') {
      setFilteredBookingListings([]);
      setShowBookingListingSuggestions(false);
      return;
    }

    const filtered = listings.filter(listing =>
      listing.title.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredBookingListings(filtered);
    setShowBookingListingSuggestions(true);
  };

  const handleBookingListingSelect = async (listing: Listing) => {
    setBookingData({ ...bookingData, listing_id: listing.id, listing_search: listing.title });
    setShowBookingListingSuggestions(false);
    await fetchListingAvailability(listing.id);
  };

  const fetchListingAvailability = async (listingId: string) => {
    try {
      const [bookingsRes, blocksRes] = await Promise.all([
        supabase.from('bookings').select('*').eq('listing_id', listingId),
        supabase.from('availability_blocks').select('*').eq('listing_id', listingId)
      ]);

      setSelectedListingBookings(bookingsRes.data || []);
      setSelectedListingBlocks(blocksRes.data || []);
    } catch (err) {
      console.error('Error fetching availability:', err);
    }
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const selectedListing = listings.find(l => l.id === bookingData.listing_id);
      if (!selectedListing) throw new Error('Please select a listing');

      const start = new Date(bookingData.start_date);
      const end = new Date(bookingData.end_date);
      const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      const totalAmount = days * selectedListing.daily_rate;

      const bookingInsert: any = {
        listing_id: bookingData.listing_id,
        owner_id: user!.id,
        renter_id: user!.id,
        start_date: bookingData.start_date,
        end_date: bookingData.end_date,
        total_amount: totalAmount,
        status: 'confirmed',
        payment_status: 'manual',
        customer_name: bookingData.customer_name,
        customer_email: bookingData.customer_email,
        customer_phone: bookingData.customer_phone,
        delivery_address: bookingData.delivery_address,
      };

      if (bookingData.delivery_lat && bookingData.delivery_lng) {
        bookingInsert.delivery_latitude = bookingData.delivery_lat;
        bookingInsert.delivery_longitude = bookingData.delivery_lng;
      }

      const { data: insertedBooking, error: insertError } = await supabase.from('bookings').insert(bookingInsert).select().single();

      if (insertError) throw insertError;

      const { error: blockError } = await supabase.from('availability_blocks').insert({
        listing_id: bookingData.listing_id,
        start_date: bookingData.start_date,
        end_date: bookingData.end_date,
        reason: 'Manual Booking',
      });

      if (blockError) throw blockError;

      // Send booking confirmation email to customer if email is provided
      if (bookingData.customer_email && insertedBooking) {
        try {
          await supabase.functions.invoke('send-booking-confirmation', {
            body: { bookingId: insertedBooking.id }
          });
        } catch (emailError) {
          // Don't fail the booking creation if email fails
          console.error('Failed to send booking confirmation email:', emailError);
        }
      }

      setSuccess('Manual booking created successfully!');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to create booking');
    } finally {
      setLoading(false);
    }
  };

  const handleServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (!serviceData.listing_id) {
        throw new Error('Please select a listing');
      }

      const { error: insertError } = await supabase.from('bookings').insert({
        listing_id: serviceData.listing_id,
        owner_id: user!.id,
        renter_id: user!.id,
        start_date: serviceData.date,
        end_date: serviceData.date,
        total_amount: 0,
        status: 'confirmed',
        payment_status: 'service',
        customer_name: serviceData.service_type,
        delivery_address: serviceData.location,
        is_service: true,
        type: 'service',
      });

      if (insertError) throw insertError;

      const { error: blockError } = await supabase.from('availability_blocks').insert({
        listing_id: serviceData.listing_id,
        start_date: serviceData.date,
        end_date: serviceData.date,
        reason: `${serviceData.service_type} - ${serviceData.description || 'Service/Maintenance'}`,
      });

      if (insertError) throw insertError;

      setSuccess('Service/maintenance record created successfully!');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to create service record');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-gradient-to-r from-slate-900 to-slate-700 text-white px-6 py-4 rounded-t-xl flex items-center justify-between">
          <h2 className="text-xl font-bold">Manual Booking / Service</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg">
              {success}
            </div>
          )}

          {!bookingType ? (
            <div className="space-y-4">
              <p className="text-slate-600 mb-6">
                Choose what you'd like to record:
              </p>

              <button
                onClick={() => setBookingType('booking')}
                className="w-full p-6 border-2 border-slate-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-all text-left group"
              >
                <div className="flex items-center space-x-4">
                  <div className="p-3 bg-blue-100 rounded-lg group-hover:bg-blue-200 transition-colors">
                    <Package className="w-8 h-8 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 mb-1">Off-Platform Booking</h3>
                    <p className="text-sm text-slate-600">
                      Record a booking made outside the platform (phone, email, in-person, etc.)
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => setBookingType('service')}
                className="w-full p-6 border-2 border-slate-200 rounded-xl hover:border-green-500 hover:bg-green-50 transition-all text-left group"
              >
                <div className="flex items-center space-x-4">
                  <div className="p-3 bg-green-100 rounded-lg group-hover:bg-green-200 transition-colors">
                    <Wrench className="w-8 h-8 text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 mb-1">Service / Maintenance</h3>
                    <p className="text-sm text-slate-600">
                      Mark an item as unavailable for service, maintenance, or repairs
                    </p>
                  </div>
                </div>
              </button>
            </div>
          ) : bookingType === 'booking' ? (
            <form onSubmit={handleBookingSubmit} className="space-y-4">
              <button
                type="button"
                onClick={() => setBookingType(null)}
                className="text-sm text-slate-600 hover:text-slate-900 mb-4"
              >
                ← Back to selection
              </button>

              <div className="relative">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Select Listing *
                </label>
                <input
                  type="text"
                  value={bookingData.listing_search}
                  onChange={(e) => handleBookingListingSearch(e.target.value)}
                  onFocus={() => {
                    if (bookingData.listing_search && filteredBookingListings.length > 0) {
                      setShowBookingListingSuggestions(true);
                    }
                  }}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  placeholder="Start typing to search your listings..."
                  required
                />
                {showBookingListingSuggestions && filteredBookingListings.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {filteredBookingListings.map((listing) => (
                      <button
                        key={listing.id}
                        type="button"
                        onClick={() => handleBookingListingSelect(listing)}
                        className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0"
                      >
                        <div className="font-medium text-slate-900">
                          {listing.title}
                          {listing.registration_number && (
                            <span className="text-slate-500 font-normal ml-2">
                              ({listing.registration_number})
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-slate-600">${listing.daily_rate}/day</div>
                      </button>
                    ))}
                  </div>
                )}
                {bookingData.listing_search && !bookingData.listing_id && !showBookingListingSuggestions && (
                  <p className="text-sm text-red-600 mt-1">Please select a listing from the suggestions</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    value={bookingData.customer_name}
                    onChange={(e) => setBookingData({ ...bookingData, customer_name: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Customer Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={bookingData.customer_email}
                    onChange={(e) => setBookingData({ ...bookingData, customer_email: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    required
                    placeholder="customer@example.com"
                  />
                  <p className="text-xs text-slate-500 mt-1">Customer will receive booking confirmation and after-action report emails</p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Customer Phone
                </label>
                <input
                  type="tel"
                  value={bookingData.customer_phone}
                  onChange={(e) => setBookingData({ ...bookingData, customer_phone: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                />
              </div>

              {bookingData.listing_id && (selectedListingBookings.length > 0 || selectedListingBlocks.length > 0) && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-semibold text-slate-900 mb-2">Current Unavailable Dates:</h4>
                  <div className="space-y-1 text-sm text-slate-700">
                    {selectedListingBookings.map((booking: any) => (
                      <div key={booking.id}>• {booking.start_date} to {booking.end_date} (Booking)</div>
                    ))}
                    {selectedListingBlocks.map((block: any) => (
                      <div key={block.id}>• {block.start_date} to {block.end_date} ({block.reason})</div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={bookingData.start_date}
                    onChange={(e) => setBookingData({ ...bookingData, start_date: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    End Date *
                  </label>
                  <input
                    type="date"
                    value={bookingData.end_date}
                    onChange={(e) => setBookingData({ ...bookingData, end_date: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Delivery/Pickup Address (Optional)
                </label>
                <LocationAutocomplete
                  value={bookingData.delivery_address}
                  onChange={(address, lat, lng) => {
                    setBookingData((prev) => ({
                      ...prev,
                      delivery_address: address,
                      delivery_lat: lat || null,
                      delivery_lng: lng || null
                    }));
                  }}
                  placeholder="Start typing an address..."
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Type to search, then select from the dropdown suggestions
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Notes
                </label>
                <textarea
                  value={bookingData.notes}
                  onChange={(e) => setBookingData({ ...bookingData, notes: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  rows={3}
                  placeholder="Any additional details..."
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-slate-900 text-white py-3 px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {loading ? (
                  <>
                    <BrandedLoader show={true} message="Creating booking..." />
                    Creating Booking...
                  </>
                ) : (
                  <>
                    <Save className="w-5 h-5 mr-2" />
                    Create Manual Booking
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleServiceSubmit} className="space-y-4">
              <button
                type="button"
                onClick={() => setBookingType(null)}
                className="text-sm text-slate-600 hover:text-slate-900 mb-4"
              >
                ← Back to selection
              </button>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Service Type *
                </label>
                <select
                  value={serviceData.service_type}
                  onChange={(e) => setServiceData({ ...serviceData, service_type: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  required
                >
                  <option value="maintenance">Routine Maintenance</option>
                  <option value="repair">Repair</option>
                  <option value="inspection">Inspection</option>
                  <option value="cleaning">Deep Cleaning</option>
                  <option value="upgrade">Upgrade/Modification</option>
                  <option value="storage">Storage/Off-Season</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Description (Optional)
                </label>
                <textarea
                  value={serviceData.description}
                  onChange={(e) => setServiceData({ ...serviceData, description: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  rows={3}
                  placeholder="What needs to be done?"
                />
              </div>

              <div className="relative">
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Related Listing *
                </label>
                <input
                  type="text"
                  value={serviceData.listing_search}
                  onChange={(e) => handleListingSearch(e.target.value)}
                  onFocus={() => {
                    if (serviceData.listing_search && filteredListings.length > 0) {
                      setShowListingSuggestions(true);
                    }
                  }}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  placeholder="Start typing to search your listings..."
                  required
                />
                {showListingSuggestions && filteredListings.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-slate-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {filteredListings.map((listing) => (
                      <button
                        key={listing.id}
                        type="button"
                        onClick={() => handleListingSelect(listing)}
                        className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0"
                      >
                        <div className="font-medium text-slate-900">
                          {listing.title}
                          {listing.registration_number && (
                            <span className="text-slate-500 font-normal ml-2">
                              ({listing.registration_number})
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-slate-600">£{listing.daily_rate}/day <span className="text-xs">incl. VAT</span></div>
                      </button>
                    ))}
                  </div>
                )}
                {serviceData.listing_search && !serviceData.listing_id && !showListingSuggestions && (
                  <p className="text-sm text-red-600 mt-1">Please select a listing from the suggestions</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Date *
                  </label>
                  <input
                    type="date"
                    value={serviceData.date}
                    onChange={(e) => setServiceData({ ...serviceData, date: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Time *
                  </label>
                  <input
                    type="time"
                    value={serviceData.time}
                    onChange={(e) => setServiceData({ ...serviceData, time: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Location *
                </label>
                <LocationAutocomplete
                  value={serviceData.location}
                  onChange={(address, lat, lng) => {
                    setServiceData((prev) => ({ ...prev, location: address }));
                  }}
                  placeholder="Start typing an address..."
                  required
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Type to search, then select from the dropdown suggestions
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Estimated Duration (hours) *
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={serviceData.estimated_duration}
                  onChange={(e) => setServiceData({ ...serviceData, estimated_duration: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Additional Notes
                </label>
                <textarea
                  value={serviceData.notes}
                  onChange={(e) => setServiceData({ ...serviceData, notes: e.target.value })}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  rows={2}
                  placeholder="Parts needed, technician name, etc."
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-slate-900 text-white py-3 px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {loading ? (
                  <>
                    <BrandedLoader show={true} message="Creating service record..." />
                    Creating Service Record...
                  </>
                ) : (
                  <>
                    <Save className="w-5 h-5 mr-2" />
                    Create Service Record
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
