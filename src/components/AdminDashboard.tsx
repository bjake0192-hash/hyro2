import { useState, useEffect } from 'react';
import { Calendar, MapPin, User, Package, X, MessageSquare, Edit, Trash2, XCircle, CheckCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatLocalDate } from '../utils/dateUtils';

type AdminDashboardProps = {
  onNavigate: (page: string, data?: string) => void;
  onOpenChat: (bookingId: string, otherUserId: string, otherUserName: string, bookingStatus: string, listingTitle?: string) => void;
};

type Booking = {
  id: string;
  listing_id: string;
  renter_id: string;
  owner_id: string;
  start_date: string;
  end_date: string;
  total_price: number;
  status: string;
  created_at: string;
  delivery_address: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  listing: {
    title: string;
    location: string;
    owner: {
      business_name: string;
    };
  };
  renter: {
    business_name: string;
    email: string;
  };
};

type FilterType = 'month' | 'day' | 'location' | 'status' | 'owner';

export default function AdminDashboard({ onNavigate, onOpenChat }: AdminDashboardProps) {
  const { user, profile } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<FilterType>('month');
  const [selectedFilter, setSelectedFilter] = useState<string>('');
  const [filterOptions, setFilterOptions] = useState<string[]>([]);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);

  useEffect(() => {
    console.log('AdminDashboard - user:', user?.email, 'profile:', profile, 'is_admin:', profile?.is_admin);

    if (!user) {
      console.log('No user, navigating to signin');
      onNavigate('signin');
      return;
    }

    if (profile === undefined) {
      console.log('Profile is undefined, waiting...');
      return;
    }

    if (profile === null) {
      console.log('Profile is null');
      return;
    }

    if (!profile.is_admin) {
      console.log('User is not admin, redirecting');
      alert('Access denied: Admin privileges required');
      onNavigate('home');
      return;
    }

    console.log('User is admin, fetching bookings');
    fetchBookings();
  }, [user, profile]);

  useEffect(() => {
    if (profile?.is_admin) {
      updateFilterOptions();
    }
  }, [filterType, bookings, profile]);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          listing:listings(
            title,
            location,
            owner:profiles!listings_owner_id_fkey(business_name)
          ),
          renter:profiles!bookings_renter_id_fkey(business_name, email)
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching bookings:', error);
        if (error.code === '42P01' || error.message?.includes('does not exist')) {
          alert('The bookings table does not exist. Please ensure your database is properly set up.');
        } else {
          alert(`Failed to fetch bookings: ${error.message}`);
        }
        setBookings([]);
        return;
      }
      setBookings(data || []);
    } catch (error: any) {
      console.error('Error fetching bookings:', error);
      alert(`Failed to fetch bookings: ${error?.message || 'Unknown error'}`);
      setBookings([]);
    } finally {
      setLoading(false);
    }
  };

  const updateFilterOptions = () => {
    const options = new Set<string>();

    bookings.forEach(booking => {
      switch (filterType) {
        case 'month':
          const month = new Date(booking.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
          options.add(month);
          break;
        case 'day':
          const day = new Date(booking.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
          options.add(day);
          break;
        case 'location':
          if (booking.listing?.location) options.add(booking.listing.location);
          break;
        case 'status':
          options.add(booking.status);
          break;
        case 'owner':
          if (booking.listing?.owner?.business_name) options.add(booking.listing.owner.business_name);
          break;
      }
    });

    setFilterOptions(Array.from(options).sort());
    setSelectedFilter('');
  };

  const getFilteredBookings = () => {
    if (!selectedFilter) return bookings;

    return bookings.filter(booking => {
      switch (filterType) {
        case 'month':
          const month = new Date(booking.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
          return month === selectedFilter;
        case 'day':
          const day = new Date(booking.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
          return day === selectedFilter;
        case 'location':
          return booking.listing?.location === selectedFilter;
        case 'status':
          return booking.status === selectedFilter;
        case 'owner':
          return booking.listing?.owner?.business_name === selectedFilter;
        default:
          return true;
      }
    });
  };

  const handleCancelBooking = async (bookingId: string) => {
    try {
      const { transitionBookingStatus } = await import('../lib/profiles');
      const { error } = await transitionBookingStatus(bookingId, 'cancelled').then(() => ({ error: null })).catch((err) => ({ error: err }));

      if (error) throw error;

      alert('Booking cancelled successfully');
      fetchBookings();
      setShowCancelModal(false);
      setSelectedBooking(null);
    } catch (error) {
      console.error('Error cancelling booking:', error);
      alert('Failed to cancel booking');
    }
  };

  const handleCompleteBooking = async (bookingId: string) => {
    try {
      const { transitionBookingStatus } = await import('../lib/profiles');
      const { error } = await transitionBookingStatus(bookingId, 'completed').then(() => ({ error: null })).catch((err) => ({ error: err }));

      if (error) throw error;

      // Generate receipt PDF
      try {
        console.log('Generating receipt PDF for booking:', bookingId);
        const { data: receiptData, error: receiptError } = await supabase.functions.invoke('generate-receipt', {
          body: { bookingId },
        });
        if (receiptError) {
          console.error('Error generating receipt PDF:', receiptError);
          // Don't throw - receipt generation failure shouldn't block completion
        } else {
          console.log('Receipt PDF generated successfully');
        }
      } catch (receiptErr: any) {
        console.error('Failed to invoke receipt generation:', receiptErr);
        // Don't throw - allow completion to continue
      }

      alert('Booking marked as completed');
      fetchBookings();
    } catch (error) {
      console.error('Error completing booking:', error);
      alert('Failed to complete booking');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-100 text-green-800';
      case 'completed':
        return 'bg-blue-100 text-blue-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-slate-100 text-slate-800';
    }
  };

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!profile.is_admin) {
    return null;
  }

  const filteredBookings = getFilteredBookings();

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Admin Dashboard</h1>
          <p className="text-slate-600">Manage all bookings, listings, and users</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Filter By
              </label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as FilterType)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="month">Month</option>
                <option value="day">Day</option>
                <option value="location">Location</option>
                <option value="status">Status</option>
                <option value="owner">Owner</option>
              </select>
            </div>

            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Select {filterType.charAt(0).toUpperCase() + filterType.slice(1)}
              </label>
              <select
                value={selectedFilter}
                onChange={(e) => setSelectedFilter(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All {filterType}s</option>
                {filterOptions.map(option => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => onNavigate('admin-listings')}
                className="px-6 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition-colors"
              >
                Manage Listings
              </button>
              <button
                onClick={() => onNavigate('admin-profiles')}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Manage Profiles
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
            <p>
              Showing {filteredBookings.length} of {bookings.length} bookings
            </p>
            <button
              onClick={fetchBookings}
              className="text-blue-600 hover:text-blue-700"
            >
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-slate-600">Loading bookings...</p>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <Package className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-600">No bookings found</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredBookings.map(booking => (
              <div key={booking.id} className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-slate-900 mb-2">
                      {booking.listing?.title || 'Unknown Listing'}
                    </h3>
                    <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4" />
                        <span>Renter: {booking.renter?.business_name || booking.customer_name || 'Unknown'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4" />
                        <span>Owner: {booking.listing?.owner?.business_name || 'Unknown'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4" />
                        <span>{booking.listing?.location || 'Unknown'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        <span>{formatLocalDate(booking.start_date)} - {formatLocalDate(booking.end_date)}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(booking.status)}`}>
                    {booking.status}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                  <div className="text-slate-900">
                    <span className="text-sm text-slate-600">Total: </span>
                    <span className="text-lg font-bold">£{Number(booking.total_amount || 0).toFixed(2)}</span>
                    <span className="text-xs text-slate-500 ml-2">
                      Created: {new Date(booking.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => onOpenChat(booking.id, booking.renter_id, booking.renter?.business_name || 'User', booking.status)}
                      className="px-4 py-2 text-sm bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors flex items-center gap-2"
                    >
                      <MessageSquare className="w-4 h-4" />
                      Message Renter
                    </button>
                    <button
                      onClick={() => onNavigate('listing', booking.listing_id)}
                      className="px-4 py-2 text-sm bg-slate-50 text-slate-600 rounded-lg hover:bg-slate-100 transition-colors flex items-center gap-2"
                    >
                      <Edit className="w-4 h-4" />
                      View Listing
                    </button>
                    {booking.status !== 'completed' && booking.status !== 'cancelled' && (
                      <button
                        onClick={() => handleCompleteBooking(booking.id)}
                        className="px-4 py-2 text-sm bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition-colors flex items-center gap-2"
                      >
                        <CheckCircle className="w-4 h-4" />
                        Complete
                      </button>
                    )}
                    {booking.status !== 'cancelled' && (
                      <button
                        onClick={() => {
                          setSelectedBooking(booking);
                          setShowCancelModal(true);
                        }}
                        className="px-4 py-2 text-sm bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors flex items-center gap-2"
                      >
                        <XCircle className="w-4 h-4" />
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCancelModal && selectedBooking && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-900">Cancel Booking</h3>
              <button
                onClick={() => {
                  setShowCancelModal(false);
                  setSelectedBooking(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <p className="text-slate-600 mb-6">
              Are you sure you want to cancel this booking for <strong>{selectedBooking.listing?.title}</strong>?
              This action cannot be undone.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowCancelModal(false);
                  setSelectedBooking(null);
                }}
                className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Keep Booking
              </button>
              <button
                onClick={() => handleCancelBooking(selectedBooking.id)}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Cancel Booking
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
