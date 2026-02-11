import { useEffect, useState } from 'react';
import { supabase, Booking } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, DollarSign, MessageCircle, Package, MapPin, Eye, Download, ChevronDown, ChevronUp } from 'lucide-react';
import ChatBox from './ChatBox';
import BrandedLoader from './BrandedLoader';
import BookingDetails from './BookingDetails';
import Lightbox from './Lightbox';

type MyOrdersProps = {
  onNavigate: (page: string) => void;
  bookings?: BookingWithDetails[];
};

type BookingWithDetails = Booking & {
  listing?: { title: string; images: string[] };
  owner?: { full_name: string; company_name?: string };
};

type BookingsByMonth = {
  [key: string]: BookingWithDetails[];
};

export default function MyOrders({ onNavigate, bookings: propBookings }: MyOrdersProps) {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<BookingWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<BookingWithDetails | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [bookingForDetails, setBookingForDetails] = useState<BookingWithDetails | null>(null);
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set());
  const [selectedMonth, setSelectedMonth] = useState<string>('');

  useEffect(() => {
    if (propBookings) {
      // Use provided bookings (for vendor dashboard)
      setBookings(propBookings);
      setLoading(false);
    } else if (user) {
      // Fetch bookings (for client dashboard)
      fetchMyOrders();
    }
  }, [user, propBookings]);

  const fetchMyOrders = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          listing:listings(title, images, owner_id),
          owner:profiles!bookings_owner_id_fkey(full_name, company_name),
          assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
        `)
        .eq('renter_id', user!.id)
        .order('start_date', { ascending: false });

      if (error) throw error;

      const filteredBookings = (data as BookingWithDetails[]).filter(
        (booking) => booking.owner_id !== user!.id
      );

      setBookings(filteredBookings);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChat = (booking: BookingWithDetails) => {
    setSelectedBooking(booking);
    setChatOpen(true);
  };

  const handleViewDetails = (booking: BookingWithDetails) => {
    setBookingForDetails(booking);
    setDetailsOpen(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-100 text-green-700';
      case 'pending':
        return 'bg-yellow-100 text-yellow-700';
      case 'completed':
        return 'bg-blue-100 text-blue-700';
      case 'active':
        return 'bg-cyan-100 text-cyan-700';
      default:
        return 'bg-red-100 text-red-700';
    }
  };

  const toggleMonth = (monthKey: string) => {
    const newExpanded = new Set(expandedMonths);
    if (newExpanded.has(monthKey)) {
      newExpanded.delete(monthKey);
    } else {
      newExpanded.add(monthKey);
    }
    setExpandedMonths(newExpanded);
  };

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const nextActiveBooking = bookings.find(
    (b) => (b.status === 'confirmed' || b.status === 'active') && new Date(b.start_date) <= today && new Date(b.end_date) >= today
  );

  const upcomingBookings = bookings.filter(
    (b) => (b.status === 'confirmed' || b.status === 'pending') && new Date(b.start_date) > today
  ).slice(0, 5);

  const pastBookings = bookings.filter(
    (b) => b.status === 'completed' || (b.status !== 'cancelled' && new Date(b.end_date) < today)
  );

  const pastBookingsByMonth: BookingsByMonth = pastBookings.reduce((acc, booking) => {
    const date = new Date(booking.start_date);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const monthLabel = date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

    if (!acc[monthKey]) {
      acc[monthKey] = [];
    }
    acc[monthKey].push(booking);
    return acc;
  }, {} as BookingsByMonth);

  const monthKeys = Object.keys(pastBookingsByMonth).sort().reverse();

  const getMonthLabel = (monthKey: string) => {
    const [year, month] = monthKey.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  };

  const calculateMonthTotal = (monthKey: string) => {
    return pastBookingsByMonth[monthKey].reduce((sum, booking) => sum + booking.total_amount, 0);
  };

  const handleDownloadInvoice = async (monthKey: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        alert('Please sign in to download invoices');
        return;
      }

      const monthBookings = pastBookingsByMonth[monthKey];
      console.log('Frontend - Downloading invoice for month:', monthKey);
      console.log('Frontend - Bookings in this month:', monthBookings?.length);
      console.log('Frontend - Booking details:', monthBookings?.map(b => ({
        id: b.id,
        start_date: b.start_date,
        status: b.status,
        owner_id: b.owner_id
      })));

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-invoice-pdf`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ monthKey }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error('API Error:', errorData);
        if (errorData.debug) {
          console.log('Debug info from backend:', errorData.debug);
        }
        throw new Error(errorData.error || 'Failed to generate invoice');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hyro-invoice-${monthKey}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading invoice:', error);
      alert(`Failed to generate invoice: ${error.message}`);
    }
  };

  if (loading) {
    return (
      <>
        <BrandedLoader show={true} message="Loading orders..." />
        <div className="min-h-screen bg-slate-50" />
      </>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center">
          <Package className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-slate-900 mb-2">No orders yet</h3>
          <p className="text-slate-600 mb-6">Browse equipment and make your first booking</p>
          <button
            onClick={() => onNavigate('home')}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
          >
            Browse Equipment
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl shadow-lg p-6 text-white">
            <h2 className="text-xl font-bold mb-4 flex items-center">
              <Package className="w-6 h-6 mr-2" />
              Next Active Booking
            </h2>
            {nextActiveBooking ? (
              <div
                className="bg-white/10 backdrop-blur-sm rounded-lg p-4 hover:bg-white/20 transition-all cursor-pointer"
                onClick={() => handleViewDetails(nextActiveBooking)}
              >
                <div className="flex items-start gap-4">
                  <img
                    src={nextActiveBooking.listing?.images?.[0] || 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=200'}
                    alt={nextActiveBooking.listing?.title || 'Equipment'}
                    className="w-20 h-20 object-cover rounded-lg"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-lg mb-2">{nextActiveBooking.listing?.title || 'Equipment'}</h3>
                    <div className="space-y-1 text-sm text-white/90">
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 mr-2" />
                        {new Date(nextActiveBooking.start_date).toLocaleDateString('en-GB')} - {new Date(nextActiveBooking.end_date).toLocaleDateString('en-GB')}
                      </div>
                      <div className="flex items-center">
                        <DollarSign className="w-4 h-4 mr-2" />
                        £{Number(nextActiveBooking.total_amount).toFixed(2)}
                      </div>
                    </div>
                    <button className="mt-3 text-sm font-semibold underline hover:no-underline">
                      Click to view details →
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 text-center">
                <p className="text-white/80">No active bookings at the moment</p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-lg border-2 border-slate-200 p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center text-slate-900">
              <Calendar className="w-6 h-6 mr-2 text-blue-600" />
              Upcoming Bookings
            </h2>
            {upcomingBookings.length > 0 ? (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {upcomingBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="border border-slate-200 rounded-lg p-3 hover:bg-slate-50 transition-colors cursor-pointer"
                    onClick={() => handleViewDetails(booking)}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-slate-900 text-sm">{booking.listing?.title || 'Equipment'}</h4>
                      <span className={`text-xs px-2 py-1 rounded-full font-semibold ${getStatusColor(booking.status)}`}>
                        {booking.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 space-y-1">
                      <div className="flex items-center">
                        <Calendar className="w-3 h-3 mr-1" />
                        {new Date(booking.start_date).toLocaleDateString('en-GB')}
                      </div>
                      <div className="flex items-center font-semibold text-slate-900">
                        <DollarSign className="w-3 h-3 mr-1" />
                        £{Number(booking.total_amount).toFixed(2)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-500">
                <Calendar className="w-12 h-12 mx-auto mb-2 text-slate-300" />
                <p>No upcoming bookings</p>
              </div>
            )}
          </div>
        </div>

        {monthKeys.length > 0 && (
          <>
            <div className="bg-white rounded-xl shadow-lg border-2 border-slate-200 p-6">
              <h2 className="text-xl font-bold mb-4 text-slate-900">Past Bookings</h2>
              <div className="space-y-3">
                {monthKeys.map((monthKey) => {
                  const isExpanded = expandedMonths.has(monthKey);
                  const monthBookings = pastBookingsByMonth[monthKey];
                  const monthTotal = calculateMonthTotal(monthKey);

                  return (
                    <div key={monthKey} className="border border-slate-200 rounded-lg overflow-hidden">
                      <button
                        onClick={() => toggleMonth(monthKey)}
                        className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-slate-900">{getMonthLabel(monthKey)}</span>
                          <span className="text-sm text-slate-600">({monthBookings.length} bookings)</span>
                          <span className="text-sm font-semibold text-slate-900">£{monthTotal.toFixed(2)}</span>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5 text-slate-600" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-slate-600" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="p-4 space-y-3 bg-white">
                          {monthBookings.map((booking) => (
                            <div
                              key={booking.id}
                              className="border border-slate-200 rounded-lg p-4 hover:bg-slate-50 transition-colors"
                            >
                              <div className="flex flex-col sm:flex-row gap-4">
                                <img
                                  src={booking.listing?.images?.[0] || 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=200'}
                                  alt={booking.listing?.title || 'Equipment'}
                                  className="w-full sm:w-24 h-24 object-cover rounded-lg"
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-start justify-between mb-2">
                                    <div>
                                      <h4 className="font-semibold text-slate-900">{booking.listing?.title || 'Equipment'}</h4>
                                      <p className="text-sm text-slate-600">
                                        {booking.owner?.company_name || booking.owner?.full_name || 'Unknown'}
                                      </p>
                                    </div>
                                    <span className={`text-xs px-2 py-1 rounded-full font-semibold ${getStatusColor(booking.status)}`}>
                                      {booking.status}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2 text-sm text-slate-600 mb-3">
                                    <div className="flex items-center">
                                      <Calendar className="w-4 h-4 mr-1" />
                                      {new Date(booking.start_date).toLocaleDateString('en-GB')} - {new Date(booking.end_date).toLocaleDateString('en-GB')}
                                    </div>
                                    <div className="flex items-center font-semibold text-slate-900">
                                      <DollarSign className="w-4 h-4 mr-1" />
                                      £{Number(booking.total_amount).toFixed(2)}
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => handleViewDetails(booking)}
                                    className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg font-medium hover:bg-slate-200 transition-colors text-sm"
                                  >
                                    <Eye className="w-4 h-4" />
                                    View Details
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl shadow-lg border-2 border-green-200 p-6">
              <h2 className="text-xl font-bold mb-4 text-slate-900 flex items-center">
                <Download className="w-6 h-6 mr-2 text-green-600" />
                Download Monthly Invoices
              </h2>
              <p className="text-sm text-slate-600 mb-4">
                Download invoices for your bookings to claim VAT and expenses
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {monthKeys.map((monthKey) => (
                  <button
                    key={monthKey}
                    onClick={() => handleDownloadInvoice(monthKey)}
                    className="flex items-center justify-between px-4 py-3 bg-white border-2 border-green-200 rounded-lg hover:bg-green-50 hover:border-green-300 transition-all"
                  >
                    <div className="text-left">
                      <div className="font-semibold text-slate-900">{getMonthLabel(monthKey)}</div>
                      <div className="text-sm text-slate-600">£{calculateMonthTotal(monthKey).toFixed(2)}</div>
                    </div>
                    <Download className="w-5 h-5 text-green-600" />
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {chatOpen && selectedBooking && (
        <ChatBox
          bookingId={selectedBooking.id}
          otherUserId={selectedBooking.owner_id}
          otherUserName={selectedBooking.owner?.full_name || 'Owner'}
          bookingStatus={selectedBooking.status}
          onClose={() => setChatOpen(false)}
        />
      )}

      {detailsOpen && bookingForDetails && (
        (() => {
          const isMaintenance = bookingForDetails.payment_status === 'service' || (bookingForDetails as any).is_service || (bookingForDetails as any).type === 'service';

          if (isMaintenance) {
            return (
              <Lightbox
                open={detailsOpen}
                onClose={() => setDetailsOpen(false)}
                title={`Maintenance Details — ${bookingForDetails.listing?.title || 'Booking'}`}
              >
                <BookingDetails
                  booking={bookingForDetails}
                  onClose={() => setDetailsOpen(false)}
                  noWrapper={true}
                  showCancelButton={false}
                  onRefresh={async () => {
                    await fetchMyOrders();
                  }}
                />
              </Lightbox>
            );
          }

          return (
            <BookingDetails
              booking={bookingForDetails}
              onClose={() => setDetailsOpen(false)}
              onRefresh={async () => {
                await fetchMyOrders();
                const { data: updatedBooking } = await supabase
                  .from('bookings')
                  .select(`
                    *,
                    listing:listings(title, images),
                    owner:profiles!bookings_owner_id_fkey(full_name, business_name, company_name, average_vendor_rating, total_vendor_ratings),
                    assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
                  `)
                  .eq('id', bookingForDetails.id)
                  .single();

                if (updatedBooking) {
                  setBookingForDetails(updatedBooking as any);
                }
              }}
              onOpenChat={() => {
                setDetailsOpen(false);
                handleOpenChat(bookingForDetails);
              }}
              onOpenAssignedChat={(userId: string, userName: string) => {
                setDetailsOpen(false);
                setChatOpen(true);
                setSelectedBooking({
                  ...bookingForDetails,
                  owner_id: userId,
                  owner: { full_name: userName },
                } as BookingWithDetails);
              }}
            />
          );
        })()
      )}
    </>
  );
}
