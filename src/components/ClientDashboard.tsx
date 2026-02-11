import { useEffect, useState } from 'react';
import { supabase, Booking } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, TrendingDown, DollarSign, Package, MessageCircle, Eye, ChevronDown, ChevronUp, Search } from 'lucide-react';
import StarRating from './StarRating';
import BrandedLoader from './BrandedLoader';
import ChatBox from './ChatBox';
import BookingDetails from './BookingDetails';
import BookingCalendar from './BookingCalendar';
import MyOrders from './MyOrders';
import MyFiles from './MyFiles';
import { useNavigate, useSearchParams } from 'react-router-dom';

type ClientDashboardStats = {
  totalSpending: number;
  activeBookings: number;
  completedBookings: number;
  monthlySpending: number;
  upcomingBookings: Booking[];
  allBookings: Booking[];
};

type BookingWithDetails = Booking & {
  listing?: { title: string; images: string[]; location?: string };
  owner?: { full_name: string; company_name?: string; business_name?: string; logo_url?: string; average_vendor_rating?: number; total_vendor_ratings?: number };
};

type BookingsByMonth = {
  [key: string]: BookingWithDetails[];
};

export default function ClientDashboard() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, profile } = useAuth();
  const [stats, setStats] = useState<ClientDashboardStats>({
    totalSpending: 0,
    activeBookings: 0,
    completedBookings: 0,
    monthlySpending: 0,
    upcomingBookings: [],
    allBookings: [],
  });
  const [loading, setLoading] = useState(true);
  
  // Get tab from URL or default to 'orders'
  const tabFromUrl = searchParams.get('tab') as 'orders' | 'files' | null;
  const [selectedTab, setSelectedTab] = useState<'orders' | 'files'>(tabFromUrl || 'orders');
  
  // Update tab when URL changes
  useEffect(() => {
    if (tabFromUrl && (tabFromUrl === 'orders' || tabFromUrl === 'files')) {
      setSelectedTab(tabFromUrl);
    }
  }, [tabFromUrl]);
  
  // Update URL when tab changes
  const handleTabChange = (tab: 'orders' | 'files') => {
    setSelectedTab(tab);
    setSearchParams({ tab });
  };
  const [bookingsWithDetails, setBookingsWithDetails] = useState<BookingWithDetails[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<BookingWithDetails | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [bookingForDetails, setBookingForDetails] = useState<BookingWithDetails | null>(null);
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Fetch bookings where user is the renter (client)
      const [bookingsRes, bookingsWithDetailsRes] = await Promise.all([
        supabase
          .from('bookings')
          .select('*')
          .eq('renter_id', user!.id)
          .order('start_date', { ascending: true }),
        supabase
          .from('bookings')
          .select(`
            *,
            listing:listings(title, images, location),
            owner:profiles!bookings_owner_id_fkey(full_name, company_name, business_name, logo_url, average_vendor_rating, total_vendor_ratings)
          `)
          .eq('renter_id', user!.id)
          .order('created_at', { ascending: false }),
      ]);

      const bookings = bookingsRes.data || [];
      const bookingsDetails = bookingsWithDetailsRes.data || [];

      const now = new Date();
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      // Calculate stats for client (spending, not income)
      const totalSpending = bookings.reduce((sum, b) => sum + (Number(b.total_amount) || 0), 0);
      const monthlySpending = bookings
        .filter((b) => new Date(b.created_at) >= thisMonth)
        .reduce((sum, b) => sum + (Number(b.total_amount) || 0), 0);
      const activeBookings = bookings.filter(
        (b) => b.status !== 'completed' && b.status !== 'cancelled'
      ).length;
      const completedBookings = bookings.filter((b) => b.status === 'completed').length;

      // Get upcoming bookings
      const upcomingBookings = bookings
        .filter((b) => {
          const startDate = new Date(b.start_date);
          return startDate >= now && b.status !== 'cancelled' && b.status !== 'completed';
        })
        .slice(0, 10);

      setStats({
        totalSpending,
        activeBookings,
        completedBookings,
        monthlySpending,
        upcomingBookings,
        allBookings: bookings,
      });

      setBookingsWithDetails(bookingsDetails as BookingWithDetails[]);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const bookingsByMonth: BookingsByMonth = {};
  bookingsWithDetails.forEach((booking) => {
    const date = new Date(booking.start_date);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    if (!bookingsByMonth[monthKey]) {
      bookingsByMonth[monthKey] = [];
    }
    bookingsByMonth[monthKey].push(booking);
  });

  const sortedMonths = Object.keys(bookingsByMonth).sort().reverse();

  const toggleMonth = (month: string) => {
    const newExpanded = new Set(expandedMonths);
    if (newExpanded.has(month)) {
      newExpanded.delete(month);
    } else {
      newExpanded.add(month);
    }
    setExpandedMonths(newExpanded);
  };

  const calculateMonthTotal = (monthKey: string) => {
    return bookingsByMonth[monthKey].reduce((sum, booking) => sum + (Number(booking.total_amount) || 0), 0);
  };

  if (loading) {
    return (
      <>
        <BrandedLoader show={true} message="Loading dashboard..." />
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-cyan-50 to-sky-50" />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-cyan-50 to-sky-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Welcome to your dashboard {profile?.full_name?.split(' ')[0] || 'there'}
            </h1>
            <p className="text-slate-600 mt-1 text-sm sm:text-base">Manage your bookings and orders</p>
          </div>
          <button
            onClick={() => navigate('/search')}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-lg hover:from-blue-700 hover:to-cyan-600 transition-all shadow-lg text-sm sm:text-base w-full sm:w-auto justify-center"
          >
            <Search className="w-4 h-4 sm:w-5 sm:h-5" />
            Browse Equipment
          </button>
        </div>

        <div className="mb-6 sm:mb-8 flex flex-wrap gap-2 sm:gap-4 border-b border-slate-200 overflow-x-auto">
          <button
            onClick={() => handleTabChange('orders')}
            className={`px-4 sm:px-6 py-2 sm:py-3 text-sm sm:text-base font-semibold transition-colors border-b-2 whitespace-nowrap ${
              selectedTab === 'orders'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            My Bookings
          </button>
          <button
            onClick={() => handleTabChange('files')}
            className={`px-4 sm:px-6 py-2 sm:py-3 text-sm sm:text-base font-semibold transition-colors border-b-2 whitespace-nowrap ${
              selectedTab === 'files'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            My Files
          </button>
        </div>

        {selectedTab === 'orders' && (
          <>
            {/* Mobile Next Bookings Box - Moved to Top */}
            <div className="lg:hidden mb-6">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h3 className="text-lg font-bold text-slate-900 mb-4">Next Bookings</h3>
                  {(() => {
                    // Get upcoming bookings with full details
                    const now = new Date();
                    const upcomingWithDetails = bookingsWithDetails
                      .filter((b) => {
                        const startDate = new Date(b.start_date);
                        return startDate >= now && b.status !== 'cancelled' && b.status !== 'completed';
                      })
                      .sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime())
                      .slice(0, 3);

                    if (upcomingWithDetails.length === 0) {
                      return (
                        <div className="text-center py-8">
                          <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                          <p className="text-slate-600 text-sm">No upcoming bookings</p>
                          <button
                            onClick={() => navigate('/search')}
                            className="mt-4 px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-lg hover:from-blue-700 hover:to-cyan-600 transition-all text-sm"
                          >
                            Browse Equipment
                          </button>
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-3">
                        {upcomingWithDetails.map((booking) => (
                          <div
                            key={booking.id}
                            onClick={() => {
                              setBookingForDetails(booking);
                              setDetailsOpen(true);
                            }}
                            className="border border-slate-200 rounded-lg p-4 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer"
                          >
                            <div className="flex items-start justify-between mb-2">
                              <h4 className="font-semibold text-slate-900 flex-1 pr-2">
                                {booking.listing?.title || 'Unknown Item'}
                              </h4>
                              <span className="font-bold text-blue-600 whitespace-nowrap">
                                £{Number(booking.total_amount).toFixed(2)}
                              </span>
                            </div>
                            <div className="text-sm text-slate-600">
                              <p className="flex items-center gap-1">
                                <Calendar className="w-4 h-4 flex-shrink-0" />
                                <span>
                                  {new Date(booking.start_date).toLocaleDateString('en-GB', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric'
                                  })} - {new Date(booking.end_date).toLocaleDateString('en-GB', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric'
                                  })}
                                </span>
                              </p>
                              {booking.owner && (
                                <p className="mt-1 text-xs text-slate-500">
                                  Vendor: {booking.owner.business_name || booking.owner.company_name || booking.owner.full_name}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                        {bookingsWithDetails.filter((b) => {
                          const startDate = new Date(b.start_date);
                          return startDate >= now && b.status !== 'cancelled' && b.status !== 'completed';
                        }).length > 3 && (
                          <button
                            onClick={() => {
                              const section = document.getElementById('all-bookings-section');
                              section?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            className="w-full mt-2 px-4 py-2 text-sm text-blue-600 hover:text-blue-700 font-medium border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
                          >
                            View All Bookings ({bookingsWithDetails.filter((b) => {
                              const startDate = new Date(b.start_date);
                              return startDate >= now && b.status !== 'cancelled' && b.status !== 'completed';
                            }).length})
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>

            <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 mb-6 sm:mb-8">
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-3 sm:gap-4 lg:w-64">
                <div className="bg-white rounded-xl p-3 sm:p-4 shadow-sm border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-1.5 sm:p-2 bg-blue-100 rounded-lg">
                      <TrendingDown className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">
                    £{stats.totalSpending.toFixed(2)}
                  </div>
                  <div className="text-xs text-slate-600">Total Spent</div>
                </div>

                <div className="bg-white rounded-xl p-3 sm:p-4 shadow-sm border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-1.5 sm:p-2 bg-purple-100 rounded-lg">
                      <TrendingDown className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">
                    £{stats.monthlySpending.toFixed(2)}
                  </div>
                  <div className="text-xs text-slate-600">This Month</div>
                </div>

                <div className="bg-white rounded-xl p-3 sm:p-4 shadow-sm border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-1.5 sm:p-2 bg-orange-100 rounded-lg">
                      <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">{stats.activeBookings}</div>
                  <div className="text-xs text-slate-600">Active Bookings</div>
                </div>

                <div className="bg-white rounded-xl p-3 sm:p-4 shadow-sm border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-1.5 sm:p-2 bg-green-100 rounded-lg">
                      <Package className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">{stats.completedBookings}</div>
                  <div className="text-xs text-slate-600">Completed</div>
                </div>
              </div>

              {/* Desktop Calendar */}
              <div className="hidden lg:block flex-1">
                <BookingCalendar
                  bookings={stats.upcomingBookings.map(b => ({
                    id: b.id,
                    listing: bookingsWithDetails.find(bd => bd.id === b.id)?.listing ? {
                      id: bookingsWithDetails.find(bd => bd.id === b.id)?.listing?.id || '',
                      title: bookingsWithDetails.find(bd => bd.id === b.id)?.listing?.title || 'Unknown'
                    } : null,
                    customer_name: b.customer_name,
                    status: b.status,
                    total_amount: Number(b.total_amount),
                    start_date: b.start_date,
                    end_date: b.end_date,
                    payment_status: b.payment_status,
                    is_service: b.is_service,
                    type: b.type
                  }))}
                />
              </div>
            </div>

            <div id="all-bookings-section" className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-xl font-bold text-slate-900 mb-6">All Bookings</h2>

              {sortedMonths.length === 0 ? (
                <div className="text-center py-12">
                  <Package className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-600 mb-4">No bookings yet</p>
                  <button
                    onClick={() => navigate('/search')}
                    className="px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-lg hover:from-blue-700 hover:to-cyan-600 transition-all"
                  >
                    Browse Equipment
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {sortedMonths.map((monthKey) => {
                    const [year, month] = monthKey.split('-');
                    const monthName = new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-GB', {
                      month: 'long',
                      year: 'numeric',
                    });
                    const isExpanded = expandedMonths.has(monthKey);
                    const monthTotal = calculateMonthTotal(monthKey);

                    return (
                      <div key={monthKey} className="border border-slate-200 rounded-lg overflow-hidden">
                        <button
                          onClick={() => toggleMonth(monthKey)}
                          className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3">
                            {isExpanded ? (
                              <ChevronUp className="w-5 h-5 text-slate-600" />
                            ) : (
                              <ChevronDown className="w-5 h-5 text-slate-600" />
                            )}
                            <span className="font-semibold text-slate-900">{monthName}</span>
                            <span className="text-sm text-slate-600">
                              ({bookingsByMonth[monthKey].length} booking{bookingsByMonth[monthKey].length !== 1 ? 's' : ''})
                            </span>
                          </div>
                          <span className="font-bold text-slate-900">£{monthTotal.toFixed(2)}</span>
                        </button>

                        {isExpanded && (
                          <div className="p-4 space-y-3">
                            {bookingsByMonth[monthKey].map((booking) => (
                              <div
                                key={booking.id}
                                className="flex items-center justify-between p-4 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                              >
                                <div className="flex-1">
                                  <div className="flex items-center gap-3 mb-2">
                                    <h3 className="font-semibold text-slate-900">
                                      {booking.listing?.title || 'Unknown Listing'}
                                    </h3>
                                    <span
                                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                                        booking.status === 'completed'
                                          ? 'bg-green-100 text-green-800'
                                          : booking.status === 'confirmed'
                                          ? 'bg-blue-100 text-blue-800'
                                          : booking.status === 'active'
                                          ? 'bg-purple-100 text-purple-800'
                                          : booking.status === 'cancelled'
                                          ? 'bg-red-100 text-red-800'
                                          : 'bg-yellow-100 text-yellow-800'
                                      }`}
                                    >
                                      {booking.status}
                                    </span>
                                  </div>
                                  <div className="text-sm text-slate-600 space-y-1">
                                    <p>
                                      {new Date(booking.start_date).toLocaleDateString()} -{' '}
                                      {new Date(booking.end_date).toLocaleDateString()}
                                    </p>
                                    {booking.owner && (
                                      <p className="flex items-center gap-2">
                                        <span>Vendor:</span>
                                        <span className="font-medium">
                                          {booking.owner.business_name || booking.owner.company_name || booking.owner.full_name}
                                        </span>
                                        {booking.owner.average_vendor_rating && booking.owner.average_vendor_rating > 0 && (
                                          <StarRating
                                            rating={booking.owner.average_vendor_rating}
                                            totalRatings={booking.owner.total_vendor_ratings || 0}
                                            size="sm"
                                          />
                                        )}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <div className="text-right">
                                    <div className="font-bold text-slate-900">£{Number(booking.total_amount).toFixed(2)}</div>
                                    <div className="text-xs text-slate-600">Total</div>
                                  </div>
                                  <button
                                    onClick={() => {
                                      setBookingForDetails(booking);
                                      setDetailsOpen(true);
                                    }}
                                    className="p-2 hover:bg-slate-200 rounded-lg transition-colors"
                                    title="View Details"
                                  >
                                    <Eye className="w-5 h-5 text-slate-600" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSelectedBooking(booking);
                                      setChatOpen(true);
                                    }}
                                    className="p-2 hover:bg-blue-100 rounded-lg transition-colors"
                                    title="Message Vendor"
                                  >
                                    <MessageCircle className="w-5 h-5 text-blue-600" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {selectedTab === 'files' && (
          <MyFiles />
        )}

        {chatOpen && selectedBooking && (
          <ChatBox
            bookingId={selectedBooking.id}
            otherUserId={selectedBooking.owner_id}
            otherUserName={selectedBooking.owner?.business_name || selectedBooking.owner?.company_name || selectedBooking.owner?.full_name || 'Vendor'}
            bookingStatus={selectedBooking.status}
            listingTitle={selectedBooking.listing?.title}
            onClose={() => {
              setChatOpen(false);
              setSelectedBooking(null);
            }}
          />
        )}

        {detailsOpen && bookingForDetails && (
          <BookingDetails
            booking={bookingForDetails}
            onClose={() => {
              setDetailsOpen(false);
              setBookingForDetails(null);
            }}
            onOpenChat={() => {
              setDetailsOpen(false);
              setSelectedBooking(bookingForDetails);
              setChatOpen(true);
            }}
          />
        )}
      </div>
    </div>
  );
}

