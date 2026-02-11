// Filename: src/components/lightboxes/MonthlyBookings.tsx

import React, { useState, useMemo } from "react";
import { Calendar, DollarSign, Package, ChevronLeft, ChevronRight } from "lucide-react";
import BookingDetails from "../BookingDetails";
import Lightbox from "../Lightbox";
import { supabase } from "../../lib/supabase";

type Booking = {
  id?: string | number;
  start_date?: string;
  end_date?: string;
  date?: string;
  total_amount?: number;
  status?: string;
  customer_name?: string;
  renter_id?: string;
  owner_id?: string;
  payment_status?: string;
  is_service?: boolean;
  type?: string;
  listing?: {
    title?: string;
  };
  renter?: {
    full_name?: string;
    business_name?: string;
    company_name?: string;
  };
};

type MonthlyBookingsProps = {
  bookings?: Booking[];
  onViewBooking?: (booking: Booking) => void; // Callback to open booking in parent's lightbox
  currentUserId?: string;
};

export default function MonthlyBookings({ bookings = [], onViewBooking, currentUserId }: MonthlyBookingsProps) {
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());

  // Filter bookings by selected month
  const monthlyBookings = useMemo(() => {
    const month = selectedMonth.getMonth();
    const year = selectedMonth.getFullYear();
    
    return bookings.filter((b) => {
      // Only show bookings where the listing belongs to the current user (owner_id matches)
      if (currentUserId && b?.owner_id !== currentUserId) return false;
      
      // Exclude maintenance/service bookings
      if (b?.payment_status === 'service' || b?.is_service || b?.type === 'service') return false;
      
      // Filter by selected month
      const d = b?.start_date ? new Date(b.start_date) : b?.date ? new Date(b.date) : null;
      if (!d) return false;
      return d.getMonth() === month && d.getFullYear() === year;
    });
  }, [bookings, selectedMonth, currentUserId]);

  // Calculate stats
  const activeBookings = monthlyBookings.filter(
    (b: Booking) => b.status !== "completed" && b.status !== "cancelled"
  );
  const completedBookings = monthlyBookings.filter((b: Booking) => b.status === "completed");

  // Filter bookings based on active filter
  const filteredBookings = (() => {
    if (filter === 'active') {
      return activeBookings;
    } else if (filter === 'completed') {
      return completedBookings;
    }
    return monthlyBookings;
  })();

  // Month navigation functions
  const goToPreviousMonth = () => {
    setSelectedMonth((prev: Date) => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() - 1);
      return newDate;
    });
  };

  const goToNextMonth = () => {
    setSelectedMonth((prev: Date) => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + 1);
      return newDate;
    });
  };

  // Format month name
  const getMonthName = () => {
    return selectedMonth.toLocaleDateString("en-US", { month: "long" });
  };

  // Handle filter toggle
  const handleFilterClick = (filterType: 'active' | 'completed') => {
    if (filter === filterType) {
      // If clicking the same filter, reset to 'all'
      setFilter('all');
    } else {
      // Otherwise, set the new filter
      setFilter(filterType);
    }
  };

  // Helper to get client name
  const getClientName = (booking: Booking): string => {
    if (booking.customer_name) return booking.customer_name;
    if (booking.renter?.business_name) return booking.renter.business_name;
    if (booking.renter?.company_name) return booking.renter.company_name;
    if (booking.renter?.full_name) return booking.renter.full_name;
    return "Booking";
  };

  // Helper to get listing title
  const getListingTitle = (booking: Booking): string => {
    return booking.listing?.title || "Unknown Listing";
  };

  // Helper to format date range
  const getDateRange = (booking: Booking): string => {
    if (booking.start_date && booking.end_date) {
      const start = new Date(booking.start_date).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      });
      const end = new Date(booking.end_date).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      });
      return start === end ? start : `${start} - ${end}`;
    }
    if (booking.start_date) {
      return new Date(booking.start_date).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      });
    }
    return "No date";
  };

  // Handle booking click
  const handleBookingClick = (booking: Booking) => {
    // If onViewBooking callback is provided, use parent's lightbox
    if (onViewBooking) {
      onViewBooking(booking);
    } else {
      // Otherwise, use local lightbox (fallback)
      setSelectedBooking(booking);
      setShowDetails(true);
    }
  };

  // Handle close details
  const handleCloseDetails = () => {
    setShowDetails(false);
    setSelectedBooking(null);
  };

  // Handle refresh - update the selected booking if it's still open
  const handleRefresh = async () => {
    if (selectedBooking?.id) {
      // Fetch updated booking data
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          listing:listings(title),
          renter:profiles!bookings_renter_id_fkey(full_name, business_name, company_name),
          assigned_user:profiles!bookings_assigned_to_fkey(id, full_name, email, logo_url)
        `)
        .eq('id', selectedBooking.id)
        .single();

      if (!error && data) {
        setSelectedBooking(data as any);
      }
    }
  };

  return (
    <>
      <div className="space-y-4">
        {/* Month Navigation */}
        <div className="flex items-center justify-center gap-4 mb-4">
          <button
            onClick={goToPreviousMonth}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-5 h-5 text-slate-600" />
          </button>
          <div className="px-4 py-2 bg-slate-100 rounded-lg">
            <span className="text-lg font-semibold text-slate-900">
              &lt; {getMonthName()} &gt;
            </span>
          </div>
          <button
            onClick={goToNextMonth}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Next month"
          >
            <ChevronRight className="w-5 h-5 text-slate-600" />
          </button>
        </div>

        {/* Summary Stats - Clickable filters on mobile */}
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => handleFilterClick('active')}
            className={`bg-blue-50 border-2 rounded-lg p-4 transition-all text-left ${
              filter === 'active'
                ? 'border-blue-500 shadow-md ring-2 ring-blue-200'
                : 'border-blue-200 hover:border-blue-300 sm:border-blue-200'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <Package className="w-5 h-5 text-blue-600" />
              <div className="text-sm text-gray-600">Active / Not Completed</div>
            </div>
            <div className="text-2xl font-bold text-blue-900">{activeBookings.length}</div>
            {filter === 'active' && (
              <div className="text-xs text-blue-600 mt-1 font-medium">Filtered</div>
            )}
          </button>

          <button
            onClick={() => handleFilterClick('completed')}
            className={`bg-green-50 border-2 rounded-lg p-4 transition-all text-left ${
              filter === 'completed'
                ? 'border-green-500 shadow-md ring-2 ring-green-200'
                : 'border-green-200 hover:border-green-300 sm:border-green-200'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <Package className="w-5 h-5 text-green-600" />
              <div className="text-sm text-gray-600">Completed</div>
            </div>
            <div className="text-2xl font-bold text-green-900">{completedBookings.length}</div>
            {filter === 'completed' && (
              <div className="text-xs text-green-600 mt-1 font-medium">Filtered</div>
            )}
          </button>
        </div>

        {/* Filter indicator */}
        {filter !== 'all' && (
          <div className="flex items-center justify-between bg-slate-100 rounded-lg p-3 border border-slate-200">
            <span className="text-sm font-medium text-slate-700">
              Showing {filter === 'active' ? 'active' : 'completed'} bookings only
            </span>
            <button
              onClick={() => setFilter('all')}
              className="text-xs text-blue-600 hover:text-blue-700 font-medium underline"
            >
              Show all
            </button>
          </div>
        )}

        {/* Bookings List */}
        {filteredBookings.length === 0 ? (
          <div className="text-center text-gray-500 py-10">
            <Package className="w-12 h-12 mx-auto mb-2 text-gray-400" />
            <p>
              {filter === 'all'
                ? `No bookings found for ${getMonthName()}.`
                : filter === 'active'
                ? 'No active bookings found.'
                : 'No completed bookings found.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredBookings.map((booking) => (
              <div
                key={booking.id}
                onClick={() => handleBookingClick(booking)}
                className="p-4 bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md hover:border-indigo-300 cursor-pointer transition-all"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    {/* Client Name */}
                    <div className="font-semibold text-lg text-gray-900 mb-1">
                      {getClientName(booking)}
                    </div>

                    {/* Listing Title */}
                    <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                      <Package className="w-4 h-4" />
                      <span>{getListingTitle(booking)}</span>
                    </div>

                    {/* Date Range */}
                    <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                      <Calendar className="w-4 h-4" />
                      <span>{getDateRange(booking)}</span>
                    </div>

                    {/* Status and Amount */}
                    <div className="flex items-center gap-4 mt-3">
                      <span
                        className={`text-xs px-2 py-1 rounded-full font-medium ${
                          booking.status === "completed"
                            ? "bg-green-100 text-green-700"
                            : booking.status === "confirmed"
                            ? "bg-blue-100 text-blue-700"
                            : booking.status === "pending"
                            ? "bg-yellow-100 text-yellow-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {booking.status || "pending"}
                      </span>
                      {booking.total_amount !== undefined && (
                        <div className="flex items-center gap-1 text-sm font-semibold text-green-700">
                          <DollarSign className="w-4 h-4" />
                          <span>£{Number(booking.total_amount).toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Arrow indicator */}
                  <div className="text-gray-400 ml-4">
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Booking Details Lightbox */}
      {showDetails && selectedBooking && (
        <Lightbox
          open={showDetails}
          onClose={handleCloseDetails}
          title={`Booking Details — ${getListingTitle(selectedBooking)}`}
        >
          <BookingDetails 
            booking={selectedBooking as any} 
            onClose={handleCloseDetails}
            onRefresh={handleRefresh}
            noWrapper={true}
          />
        </Lightbox>
      )}
    </>
  );
}
