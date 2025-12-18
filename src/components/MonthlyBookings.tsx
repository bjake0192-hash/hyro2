// Filename: src/components/lightboxes/MonthlyBookings.tsx

import React, { useState } from "react";
import { Calendar, DollarSign, Package, ChevronDown, ChevronUp } from "lucide-react";
import BookingDetails from "../BookingDetails";
import Lightbox from "../Lightbox";
import { supabase } from "../../lib/supabase";

type Booking = {
  id?: string | number;
  start_date?: string;
  end_date?: string;
  total_amount?: number;
  status?: string;
  customer_name?: string;
  renter_id?: string;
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
};

export default function MonthlyBookings({ bookings = [] }: MonthlyBookingsProps) {
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  // Calculate stats
  const activeBookings = bookings.filter(
    (b) => b.status !== "completed" && b.status !== "cancelled"
  );
  const completedBookings = bookings.filter((b) => b.status === "completed");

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
    setSelectedBooking(booking);
    setShowDetails(true);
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
        {/* Summary Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-1">
              <Package className="w-5 h-5 text-blue-600" />
              <div className="text-sm text-gray-600">Active / Not Completed</div>
            </div>
            <div className="text-2xl font-bold text-blue-900">{activeBookings.length}</div>
          </div>

          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-1">
              <Package className="w-5 h-5 text-green-600" />
              <div className="text-sm text-gray-600">Completed</div>
            </div>
            <div className="text-2xl font-bold text-green-900">{completedBookings.length}</div>
          </div>
        </div>

        {/* Bookings List */}
        {bookings.length === 0 ? (
          <div className="text-center text-gray-500 py-10">
            <Package className="w-12 h-12 mx-auto mb-2 text-gray-400" />
            <p>No bookings found for this month.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Active/Non-Completed Bookings */}
            {activeBookings.map((booking) => (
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
                          booking.status === "confirmed"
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

            {/* Completed Bookings - Collapsible */}
            {completedBookings.length > 0 && (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <button
                  onClick={() => setShowCompleted(!showCompleted)}
                  className="w-full px-4 py-3 bg-green-50 hover:bg-green-100 transition-colors flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">Completed Bookings</span>
                    <span className="text-sm text-gray-600">({completedBookings.length})</span>
                  </div>
                  {showCompleted ? (
                    <ChevronUp className="w-5 h-5 text-gray-600" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-600" />
                  )}
                </button>
                {showCompleted && (
                  <div className="space-y-2 p-2 bg-white">
                    {completedBookings.map((booking) => (
                      <div
                        key={booking.id}
                        onClick={() => handleBookingClick(booking)}
                        className="p-3 bg-gray-50 border border-gray-200 rounded-lg hover:shadow-sm hover:border-green-300 cursor-pointer transition-all"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="font-medium text-sm text-gray-900 mb-1">
                              {getClientName(booking)}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-gray-600 mb-1">
                              <Package className="w-3 h-3" />
                              <span>{getListingTitle(booking)}</span>
                            </div>
                            <div className="flex items-center gap-4 mt-2">
                              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-100 text-green-700">
                                completed
                              </span>
                              {booking.total_amount !== undefined && (
                                <div className="flex items-center gap-1 text-xs font-semibold text-green-700">
                                  <DollarSign className="w-3 h-3" />
                                  <span>£{Number(booking.total_amount).toFixed(2)}</span>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="text-gray-400 ml-2">
                            <svg
                              className="w-4 h-4"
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
            )}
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
