import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { supabase, Booking } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, TrendingUp, DollarSign, Package, MessageCircle, CheckCircle, XCircle, Eye, Plus, Wrench } from 'lucide-react';
import StarRating from './StarRating';
import BrandedLoader from './BrandedLoader';
import ChatBox from './ChatBox';
import BookingDetails from './BookingDetails';
import Lightbox from './Lightbox';
import BookingCalendar from './BookingCalendar';
import MyOrders from './MyOrders';
import ManualBooking from './ManualBooking';
import AfterActionReportModal from './AfterActionReportModal';
import MyFiles from './MyFiles';
import AdditionalServicesModal from './AdditionalServicesModal';
import { getDashboardPath } from '../utils/dashboardUtils';

type OutletContextType = {
  onNavigate: (page: string, data?: string) => void;
  onOpenChat: (bookingId: string, otherUserId: string, otherUserName: string, bookingStatus: string, listingTitle?: string) => void;
};

type DashboardStats = {
  totalIncome: number;
  activeBookings: number;
  totalListings: number;
  completedBookings: number;
  monthlyIncome: number;
  upcomingBookings: Booking[];
  allBookings: Booking[];
};

type BookingWithDetails = Booking & {
  listing?: { title: string };
  renter?: { full_name: string };
};

type BookingsByMonth = {
  [key: string]: BookingWithDetails[];
};

export default function Dashboard() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { onNavigate } = useOutletContext<OutletContextType>();
  
  // Redirect corporate accounts to corporate dashboard
  useEffect(() => {
    if (profile && (profile.account_type === 'corporate' || profile.is_corporate_account)) {
      navigate('/corporate/dashboard', { replace: true });
    }
  }, [profile, navigate]);
  const [stats, setStats] = useState<DashboardStats>({
    totalIncome: 0,
    activeBookings: 0,
    totalListings: 0,
    completedBookings: 0,
    monthlyIncome: 0,
    upcomingBookings: [],
    allBookings: [],
  });
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState<'listings' | 'orders' | 'files'>('orders');
  const [bookingsWithDetails, setBookingsWithDetails] = useState<BookingWithDetails[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<BookingWithDetails | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [bookingForDetails, setBookingForDetails] = useState<BookingWithDetails | null>(null);
  const [manualBookingOpen, setManualBookingOpen] = useState(false);
  const [additionalServicesOpen, setAdditionalServicesOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [bookingForReport, setBookingForReport] = useState<BookingWithDetails | null>(null);
  const [listingCount, setListingCount] = useState<number | null>(null);
  const [bookingFilter, setBookingFilter] = useState<'all' | 'active' | 'completed'>('all');
  const bookingForDetailsRef = useRef<BookingWithDetails | null>(null);
  const fetchDashboardDataRef = useRef<(() => Promise<void>) | null>(null);

  // Check if user is a vendor account (not corporate/pro/master)
  const isVendorAccount = useMemo(() => {
    return profile && 
      profile.account_type === 'vendor' && 
      !profile.is_corporate_account && 
      !profile.is_master_admin;
  }, [profile]);
  
  const hasReachedLimit = isVendorAccount && listingCount !== null && listingCount >= 10;

  // Filter bookings based on selected filter
  const filteredBookings = useMemo(() => {
    if (!bookingsWithDetails || bookingsWithDetails.length === 0) return [];
    if (bookingFilter === 'all') return bookingsWithDetails;
    if (bookingFilter === 'active') {
      return bookingsWithDetails.filter(b => b && b.status !== 'completed' && b.status !== 'cancelled');
    }
    if (bookingFilter === 'completed') {
      return bookingsWithDetails.filter(b => b && b.status === 'completed');
    }
    return bookingsWithDetails;
  }, [bookingsWithDetails, bookingFilter]);

  const fetchListingCount = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { count, error } = await supabase
        .from('listings')
        .select('*', { count: 'exact', head: true })
        .eq('owner_id', user.id)
        .eq('is_deleted', false);
      
      if (error) {
        console.error('Error fetching listing count:', error);
      } else {
        setListingCount(count || 0);
      }
    } catch (error) {
      console.error('Error fetching listing count:', error);
    }
  }, [user?.id]);

  const fetchDashboardData = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      setLoading(true);

      // Check if user is a vendor or corporate account
      const isVendorOrCorporate = profile?.is_business || profile?.account_type === 'vendor' || profile?.account_type === 'corporate';

      // Fetch bookings where user is owner
      const [listingsRes, bookingsRes, bookingsWithDetailsRes] = await Promise.all([
        supabase.from('listings').select('*').eq('owner_id', user.id).eq('is_deleted', false),
        supabase
          .from('bookings')
          .select(`
            *,
            listing:listings(id, title)
          `)
          .eq('owner_id', user.id)
          .order('start_date', { ascending: true }),
        supabase
          .from('bookings')
          .select(`
            *,
            listing:listings(title),
            renter:profiles!bookings_renter_id_fkey(full_name, email, phone, average_client_rating, total_client_ratings, account_type, is_business),
            owner:profiles!bookings_owner_id_fkey(full_name, email, phone, average_vendor_rating, total_vendor_ratings),
            assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
          `)
          .eq('owner_id', user.id)
          .order('created_at', { ascending: false }),
      ]);

      // If user is vendor/corporate, also fetch bookings where they are the renter
      let vendorBookingsRes: any = { data: [] };
      let vendorBookingsDetailsRes: any = { data: [] };
      
      if (isVendorOrCorporate) {
        const [vendorBookings, vendorBookingsDetails] = await Promise.all([
          supabase
            .from('bookings')
            .select(`
              *,
              listing:listings(id, title)
            `)
            .eq('renter_id', user.id)
            .order('start_date', { ascending: true }),
          supabase
            .from('bookings')
            .select(`
              *,
              listing:listings(title),
              renter:profiles!bookings_renter_id_fkey(full_name, email, phone, average_client_rating, total_client_ratings, account_type, is_business),
              owner:profiles!bookings_owner_id_fkey(full_name, email, phone, average_vendor_rating, total_vendor_ratings),
              assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
            `)
            .eq('renter_id', user.id)
            .order('created_at', { ascending: false }),
        ]);
        vendorBookingsRes = vendorBookings;
        vendorBookingsDetailsRes = vendorBookingsDetails;
      }

      const listings = listingsRes.data || [];
      const bookings = bookingsRes.data || [];
      const bookingsDetails = bookingsWithDetailsRes.data || [];
      const vendorBookings = vendorBookingsRes.data || [];
      const vendorBookingsDetails = vendorBookingsDetailsRes.data || [];

      const now = new Date();
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      // Calculate income (exclude maintenance costs)
      const totalIncome = bookings
        .filter((b) => !(b.payment_status === 'service' || (b as any).is_service || (b as any).type === 'service'))
        .reduce((sum, b) => sum + b.total_amount, 0);

      const monthlyIncome = bookings
        .filter((b) => new Date(b.created_at) >= thisMonth)
        .filter((b) => !(b.payment_status === 'service' || (b as any).is_service || (b as any).type === 'service'))
        .reduce((sum, b) => sum + b.total_amount, 0);

      // Combine all bookings (owner bookings + vendor/corporate renter bookings)
      const allBookings = [...bookings, ...vendorBookings];
      const allBookingsDetails = [...bookingsDetails, ...vendorBookingsDetails];

      const activeBookings = allBookings.filter(
        (b) => b.status !== 'completed' && b.status !== 'cancelled'
      ).length;

      const completedBookings = allBookings.filter((b) => b.status === 'completed').length;

      const upcomingBookings = allBookings
        .filter((b) => (b.status === 'confirmed' || b.status === 'pending') && new Date(b.start_date) >= now)
        .slice(0, 5);

      setStats({
        totalIncome,
        activeBookings,
        totalListings: listings.length,
        completedBookings,
        monthlyIncome,
        upcomingBookings,
        allBookings: allBookings,
      });
      // Update listing count for vendor accounts - already filtered by is_deleted = false
      const currentIsVendorAccount = profile?.account_type === 'vendor' && 
        !profile?.is_corporate_account && 
        !profile?.is_master_admin;
      if (currentIsVendorAccount) {
        // listings already filtered by is_deleted = false in query above
        setListingCount(listings.length);
      }

      setBookingsWithDetails(allBookingsDetails as BookingWithDetails[]);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id, profile]);

  // Store fetchDashboardData in a ref so it can be called safely from other callbacks
  useEffect(() => {
    fetchDashboardDataRef.current = fetchDashboardData;
  }, [fetchDashboardData]);

  useEffect(() => {
    if (user) {
      fetchDashboardData();
      if (isVendorAccount) {
        fetchListingCount();
      }
    }
  }, [user, isVendorAccount, fetchDashboardData, fetchListingCount]);

  useEffect(() => {
    if (profile && profile.is_business && selectedTab === 'orders') {
      setSelectedTab('listings');
    }
  }, [profile]);

  // Reset filter when switching tabs
  useEffect(() => {
    if (selectedTab !== 'orders') {
      setBookingFilter('all');
    }
  }, [selectedTab]);

  // Fetch full booking details when details view opens to ensure customer fields are loaded
  useEffect(() => {
    if (detailsOpen && bookingForDetails?.id) {
      const fetchFullBooking = async () => {
        try {
          const { data: fullBooking, error } = await supabase
            .from('bookings')
            .select(`
              *,
              listing:listings(title),
              renter:profiles!bookings_renter_id_fkey(full_name, email, phone, average_client_rating, total_client_ratings),
              owner:profiles!bookings_owner_id_fkey(full_name, business_name, company_name, average_vendor_rating, total_vendor_ratings),
              assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
            `)
            .eq('id', bookingForDetails.id)
            .single();
          
          if (error) throw error;
          
          if (fullBooking) {
            const booking = fullBooking as any;
            setBookingForDetails(booking);
            bookingForDetailsRef.current = booking;
          }
        } catch (error) {
          console.error('Error fetching full booking details:', error);
        }
      };
      
      fetchFullBooking();
    }
  }, [detailsOpen, bookingForDetails?.id]);

  const handleOpenChat = (booking: BookingWithDetails) => {
    setSelectedBooking(booking);
    setChatOpen(true);
  };

  const handleViewDetails = useCallback(async (booking: BookingWithDetails | any) => {
    // Fetch full booking details including customer fields for manual bookings
    if (!booking?.id) {
      console.error('Invalid booking provided to handleViewDetails');
      return;
    }
    
    try {
      const { data: fullBooking, error } = await supabase
        .from('bookings')
        .select(`
          *,
          listing:listings(title),
          renter:profiles!bookings_renter_id_fkey(full_name, email, phone, average_client_rating, total_client_ratings),
          owner:profiles!bookings_owner_id_fkey(full_name, business_name, company_name, average_vendor_rating, total_vendor_ratings),
          assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
        `)
        .eq('id', booking.id)
        .single();
      
      if (error) throw error;
      
      if (fullBooking) {
        const booking = fullBooking as any;
        setBookingForDetails(booking);
        bookingForDetailsRef.current = booking;
        setDetailsOpen(true);
      }
    } catch (error) {
      console.error('Error fetching booking details:', error);
      // Fallback to original booking if fetch fails - ensure it has required fields
      const fallbackBooking = {
        ...booking,
        listing: booking.listing || { title: 'Unknown' },
        renter: booking.renter || { full_name: 'Unknown' },
        owner: booking.owner || { full_name: 'Unknown' },
      };
      const fallbackBookingData = fallbackBooking as any;
      setBookingForDetails(fallbackBookingData);
      bookingForDetailsRef.current = fallbackBookingData;
      setDetailsOpen(true);
    }
  }, []);

  // Create handleRefreshBooking without useCallback to avoid initialization issues
  const handleRefreshBooking = async () => {
    // Use ref to get current booking ID to avoid closure issues
    const currentBookingId = bookingForDetailsRef.current?.id;
    if (!currentBookingId) return;
    
    try {
      // Fetch updated booking directly
      const { data: updatedBooking, error } = await supabase
        .from('bookings')
        .select(`
          *,
          listing:listings(title),
          renter:profiles!bookings_renter_id_fkey(full_name, email, phone, average_client_rating, total_client_ratings),
          owner:profiles!bookings_owner_id_fkey(full_name, business_name, company_name, average_vendor_rating, total_vendor_ratings),
          assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
        `)
        .eq('id', currentBookingId)
        .single();

      if (!error && updatedBooking) {
        const booking = updatedBooking as any;
        setBookingForDetails(booking);
        bookingForDetailsRef.current = booking;
      }
      
      // Refresh dashboard data after updating the booking
      // Use a timeout to ensure fetchDashboardData is available
      setTimeout(() => {
        const fetchFn = fetchDashboardDataRef.current;
        if (fetchFn) {
          fetchFn().catch((err: any) => console.error('Error refreshing dashboard:', err));
        }
      }, 100);
    } catch (error) {
      console.error('Error refreshing booking:', error);
    }
  };


  const handleUpdateBookingStatus = async (bookingId: string, newStatus: string) => {
    if (newStatus === 'completed') {
      const booking = stats.allBookings.find(b => b.id === bookingId);
      if (booking) {
        // Skip AAR for maintenance bookings - mark as complete directly
        const isMaintenance = booking.payment_status === 'service' || (booking as any).is_service || (booking as any).type === 'service';
        if (isMaintenance) {
          // Directly mark maintenance booking as complete without AAR
          try {
            const { error } = await supabase
              .from('bookings')
              .update({ status: 'completed' })
              .eq('id', bookingId);
            if (error) throw error;
            
            // Generate receipt PDF for maintenance bookings
            try {
              console.log('Generating receipt PDF for maintenance booking:', bookingId);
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
            
            await fetchDashboardData();
          } catch (error) {
            console.error('Error completing maintenance booking:', error);
            alert('Failed to complete booking');
          }
          return;
        }
        // For regular bookings, open AAR modal
        setBookingForReport(booking as BookingWithDetails);
        setReportModalOpen(true);
      }
      return;
    }

    try {
      const { error } = await supabase
        .from('bookings')
        .update({ status: newStatus })
        .eq('id', bookingId);

      if (error) throw error;
      await fetchDashboardData();
    } catch (error) {
      console.error('Error updating booking status:', error);
    }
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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-cyan-50 to-sky-50 w-full overflow-x-hidden">
      <div className="w-full max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8">
        <div className="mb-6 sm:mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Dashboard</h1>
            <p className="text-slate-600 mt-1 text-sm sm:text-base">Overview of your business performance</p>
          </div>
          {profile?.logo_url && (
            <div className="text-center">
              <img
                src={profile.logo_url}
                alt={profile.business_name || 'Business logo'}
                className="h-16 w-16 object-contain mx-auto mb-2"
              />
              {profile.average_vendor_rating > 0 && (
                <StarRating
                  rating={profile.average_vendor_rating}
                  totalRatings={profile.total_vendor_ratings}
                  size="sm"
                />
              )}
            </div>
          )}
          {/* UPGRADE BOX - RIGHT */}
          <div className="flex-shrink-0 w-full md:w-[360px]">
            <div
              className="relative rounded-xl sm:rounded-2xl p-3 sm:p-4 w-full h-auto min-h-[100px] sm:h-[120px]
                bg-gradient-to-br from-indigo-600 to-sky-600 text-white shadow-xl 
                overflow-hidden animate-[pulseBorder_3s_ease-in-out_infinite]"
            >
              <div className="absolute top-2 right-2 bg-white/20 backdrop-blur-sm text-[10px] px-2 py-0.5 rounded-full font-semibold tracking-wide">
                UPGRADE
              </div>
              <div className="relative z-10">
                <div className="text-[10px] uppercase tracking-wide text-sky-200">Upgrade</div>
                <h3 className="text-sm sm:text-base font-bold mt-0.5">Corporate or Pro</h3>
                <p className="mt-0.5 text-[10px] text-sky-100 max-w-full sm:max-w-[260px] leading-tight">
                  More listings, team management & advanced analytics.
                </p>
              </div>
              <div className="relative z-10 flex justify-end mt-2">
                <button
                  onClick={() => onNavigate('upgrade')}
                  className="bg-white text-indigo-700 text-xs px-3 py-1.5 sm:py-1 h-auto hover:bg-sky-50 rounded-lg font-semibold transition-colors"
                >
                  Learn More
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-8 flex flex-wrap gap-2 sm:gap-4 border-b border-slate-200 overflow-x-auto">
          {profile?.is_business && (
            <button
              onClick={() => setSelectedTab('listings')}
              className={`px-4 sm:px-6 py-2 sm:py-3 text-sm sm:text-base font-semibold transition-colors border-b-2 whitespace-nowrap ${
                selectedTab === 'listings'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              My Listings
            </button>
          )}
          <button
            onClick={() => setSelectedTab('orders')}
            className={`px-4 sm:px-6 py-2 sm:py-3 text-sm sm:text-base font-semibold transition-colors border-b-2 whitespace-nowrap ${
              selectedTab === 'orders'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            My Orders
          </button>
          <button
            onClick={() => setSelectedTab('files')}
            className={`px-4 sm:px-6 py-2 sm:py-3 text-sm sm:text-base font-semibold transition-colors border-b-2 whitespace-nowrap ${
              selectedTab === 'files'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            My Files
          </button>
        </div>

        {selectedTab === 'listings' && profile?.is_business && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <div className="bg-gradient-to-r from-blue-500 via-cyan-500 to-sky-400 text-white rounded-xl p-6">
                <div className="flex flex-col h-full justify-between">
                  <div className="mb-4">
                    <h2 className="text-xl font-bold mb-2">Create New Listing</h2>
                    <p className="text-blue-50 text-sm">Add more items to your inventory</p>
                  </div>
                  <div className="relative group w-full">
                    <button
                      onClick={() => {
                        if (!hasReachedLimit) {
                          onNavigate('listings/create');
                        }
                      }}
                      disabled={hasReachedLimit}
                      className={`px-6 py-3 rounded-lg font-bold transition-all shadow-lg w-full flex items-center justify-center ${
                        hasReachedLimit
                          ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                          : 'bg-white text-blue-600 hover:bg-blue-50'
                      }`}
                    >
                      <Plus className="w-5 h-5 mr-2" />
                      Create Listing
                    </button>
                    {hasReachedLimit && (
                      <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-4 py-2 bg-slate-900 text-white text-sm rounded-lg shadow-lg whitespace-nowrap z-10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                        You've reached your listing limit, to add more, please upgrade. Check out the other features above
                        <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                          <div className="border-4 border-transparent border-t-slate-900"></div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-slate-700 via-slate-600 to-slate-500 text-white rounded-xl p-6">
                <div className="flex flex-col h-full justify-between">
                  <div className="mb-4">
                    <h2 className="text-xl font-bold mb-2">Manual Booking/Service</h2>
                    <p className="text-slate-100 text-sm">Record off-platform bookings or maintenance</p>
                  </div>
                  <button
                    onClick={() => setManualBookingOpen(true)}
                    className="bg-white text-slate-700 px-6 py-3 rounded-lg font-bold hover:bg-slate-50 transition-all shadow-lg w-full flex items-center justify-center"
                  >
                    <Wrench className="w-5 h-5 mr-2" />
                    Add Record
                  </button>
                </div>
              </div>

              <div className="bg-gradient-to-r from-purple-600 via-pink-600 to-rose-600 text-white rounded-xl p-6">
                <div className="flex flex-col h-full justify-between">
                  <div className="mb-4">
                    <h2 className="text-xl font-bold mb-2">Additional Services</h2>
                    <p className="text-purple-100 text-sm">Get expert support and strategy</p>
                  </div>
                  <button
                    onClick={() => setAdditionalServicesOpen(true)}
                    className="bg-white text-purple-700 px-6 py-3 rounded-lg font-bold hover:bg-purple-50 transition-all shadow-lg w-full flex items-center justify-center"
                  >
                    <Package className="w-5 h-5 mr-2" />
                    View Services
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 mb-8">
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-3 sm:gap-4 lg:w-64">
                <div className="bg-white rounded-xl p-3 sm:p-4 shadow-sm border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-1.5 sm:p-2 bg-green-100 rounded-lg">
                      <DollarSign className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">
                    £{stats.totalIncome.toFixed(2)}
                  </div>
                  <div className="text-xs text-slate-600">Total Income</div>
                </div>

                <div className="bg-white rounded-xl p-3 sm:p-4 shadow-sm border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-1.5 sm:p-2 bg-blue-100 rounded-lg">
                      <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">
                    £{stats.monthlyIncome.toFixed(2)}
                  </div>
                  <div className="text-xs text-slate-600">Monthly Income</div>
                </div>

                <button
                  onClick={() => {
                    setSelectedTab('orders');
                    setBookingFilter('active');
                  }}
                  className={`bg-white rounded-xl p-3 sm:p-4 shadow-sm border-2 transition-all text-left cursor-pointer hover:shadow-md ${
                    bookingFilter === 'active' && selectedTab === 'orders'
                      ? 'border-orange-500 ring-2 ring-orange-200'
                      : 'border-slate-200 hover:border-orange-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-1.5 sm:p-2 bg-orange-100 rounded-lg">
                      <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">{stats.activeBookings}</div>
                  <div className="text-xs text-slate-600">Active Bookings</div>
                  {bookingFilter === 'active' && selectedTab === 'orders' && (
                    <div className="text-xs text-orange-600 mt-1 font-medium">Filtered</div>
                  )}
                </button>

                <button
                  onClick={() => {
                    setSelectedTab('orders');
                    setBookingFilter('completed');
                  }}
                  className={`bg-white rounded-xl p-3 sm:p-4 shadow-sm border-2 transition-all text-left cursor-pointer hover:shadow-md ${
                    bookingFilter === 'completed' && selectedTab === 'orders'
                      ? 'border-green-500 ring-2 ring-green-200'
                      : 'border-slate-200 hover:border-green-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-1.5 sm:p-2 bg-green-100 rounded-lg">
                      <Package className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">{stats.completedBookings}</div>
                  <div className="text-xs text-slate-600">Completed</div>
                  {bookingFilter === 'completed' && selectedTab === 'orders' && (
                    <div className="text-xs text-green-600 mt-1 font-medium">Filtered</div>
                  )}
                </button>

                <button
                  onClick={() => onNavigate('listings')}
                  className="bg-white rounded-xl p-3 sm:p-4 shadow-sm border border-slate-200 hover:shadow-md hover:border-slate-300 transition-all text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-1.5 sm:p-2 bg-slate-100 rounded-lg">
                      <Package className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />
                    </div>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">{stats.totalListings}</div>
                  <div className="text-xs text-slate-600">My Listings</div>
                </button>
              </div>

              <div className="flex-1 min-w-0">
                <div className="hidden lg:block">
                  <BookingCalendar
                    bookings={stats.allBookings}
                    currentUserId={user!.id}
                    onViewDetails={handleViewDetails}
                  />
                </div>
                <div className="lg:hidden text-center py-8 bg-white rounded-xl border border-slate-200">
                  <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-600 text-sm">Calendar view available on larger screens</p>
                </div>
              </div>
            </div>
          </>
        )}

        {selectedTab === 'files' && (
          <MyFiles />
        )}

        {selectedTab === 'orders' && (
          <>
            {bookingFilter !== 'all' && filteredBookings && (
              <div className="mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-blue-50 border border-blue-200 rounded-lg p-3 sm:p-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm sm:text-base text-blue-900 font-medium">
                    Showing {bookingFilter === 'active' ? 'Active' : 'Completed'} Bookings ({filteredBookings.length})
                  </span>
                </div>
                <button
                  onClick={() => setBookingFilter('all')}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium underline whitespace-nowrap"
                >
                  Show All
                </button>
              </div>
            )}
            <MyOrders 
              onNavigate={onNavigate}
              bookings={bookingFilter !== 'all' && filteredBookings ? filteredBookings : undefined}
            />
          </>
        )}
      </div>

      {chatOpen && selectedBooking && (
        <ChatBox
          bookingId={selectedBooking.id}
          otherUserId={selectedBooking.renter_id}
          otherUserName={selectedBooking.renter?.full_name || 'Customer'}
          bookingStatus={selectedBooking.status}
          onClose={() => {
            setChatOpen(false);
            setSelectedBooking(null);
          }}
        />
      )}

      {detailsOpen && bookingForDetails && (
        (() => {
          const isMaintenance = bookingForDetails.payment_status === 'service' || (bookingForDetails as any).is_service || (bookingForDetails as any).type === 'service';
          
          if (isMaintenance) {
            return (
              <Lightbox
                open={detailsOpen}
                onClose={() => {
                  setDetailsOpen(false);
                  setBookingForDetails(null);
                  bookingForDetailsRef.current = null;
                }}
                title={`Maintenance Details — ${bookingForDetails.listing?.title || 'Booking'}`}
              >
                <BookingDetails
                  booking={bookingForDetails}
                  onClose={() => {
                    setDetailsOpen(false);
                    setBookingForDetails(null);
                    bookingForDetailsRef.current = null;
                  }}
                  noWrapper={true}
                  showCancelButton={false}
                  onRefresh={handleRefreshBooking}
                />
              </Lightbox>
            );
          }

          return (
            <BookingDetails
              booking={bookingForDetails}
              onClose={() => {
                setDetailsOpen(false);
                setBookingForDetails(null);
                bookingForDetailsRef.current = null;
              }}
              onOpenChat={() => {
                setSelectedBooking(bookingForDetails);
                setChatOpen(true);
              }}
              onRefresh={handleRefreshBooking}
            />
          );
        })()
      )}

      {manualBookingOpen && (
        <ManualBooking
          onClose={() => setManualBookingOpen(false)}
          onSuccess={() => {
            fetchDashboardData();
          }}
        />
      )}

      {additionalServicesOpen && (
        <AdditionalServicesModal
          onClose={() => setAdditionalServicesOpen(false)}
        />
      )}

      {reportModalOpen && bookingForReport && (
        <AfterActionReportModal
          bookingId={bookingForReport.id}
          listingId={bookingForReport.listing_id}
          vendorId={bookingForReport.owner_id}
          renterId={bookingForReport.renter_id}
          listingTitle={bookingForReport.listing?.title || 'Listing'}
          onClose={() => {
            setReportModalOpen(false);
            setBookingForReport(null);
          }}
          onSubmit={() => {
            fetchDashboardData();
          }}
        />
      )}
    </div>
  );
}
