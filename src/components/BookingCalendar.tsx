// src/components/BookingCalendar.tsx
import React, { useMemo, useState } from "react";
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, isToday, format, addMonths, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Lightbox from "./Lightbox";
import BookingDetails from "./BookingDetails";
import ManualBooking from "./ManualBooking";

interface Booking {
  id: string;
  listing: { id: string; title: string } | null;
  customer_name?: string;
  status?: string;
  total_amount?: number;
  start_date?: string;
  end_date?: string;
  payment_status?: string;
  is_service?: boolean;
  type?: string;
  renter_id?: string;
  owner_id?: string;
}

interface BookingCalendarProps {
  bookings: Booking[];
  currentUserId?: string;
  onViewDetails?: (booking: Booking) => void;
}

export default function BookingCalendar({ bookings, currentUserId, onViewDetails }: BookingCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [lightboxStep, setLightboxStep] = useState<"list" | "details" | null>(null);
  const [manualBookingOpen, setManualBookingOpen] = useState(false);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const calendar = useMemo(() => {
    const rows = [];
    let days: Date[] = [];
    let day = startDate;

    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        days.push(day);
        day = addDays(day, 1);
      }
      rows.push(days);
      days = [];
    }
    return rows;
  }, [startDate, endDate]);

  const bookingsByDate = useMemo(() => {
    const map: Record<string, Booking[]> = {};
    bookings.forEach((b) => {
      if (!b.start_date || !b.end_date) return;
      
      const start = new Date(b.start_date);
      const end = new Date(b.end_date);
      
      // Add booking to all days from start_date to end_date (inclusive)
      let currentDate = new Date(start);
      while (currentDate <= end) {
        const dateKey = format(currentDate, "yyyy-MM-dd");
        if (!map[dateKey]) map[dateKey] = [];
        map[dateKey].push(b);
        // Move to next day
        currentDate = new Date(currentDate);
        currentDate.setDate(currentDate.getDate() + 1);
      }
    });
    return map;
  }, [bookings]);

  // Helper function to check if booking is from vendor/corporate account as renter
  const isVendorCorporateBooking = (booking: Booking): boolean => {
    if (!currentUserId) return false;
    // Check if this booking is where the current user is the renter (not owner)
    return booking.renter_id === currentUserId && booking.owner_id !== currentUserId;
  };

  const openBookingDetails = (booking: Booking) => {
    if (onViewDetails) {
      onViewDetails(booking);
      setLightboxStep(null);
    } else {
      setSelectedBooking(booking);
      setLightboxStep("details");
    }
  };

  const dayClick = (day: Date) => {
    setSelectedDate(day);
    setLightboxStep("list");
    setSelectedBooking(null);
  };

  const goToPreviousMonth = () => {
    setCurrentMonth(subMonths(currentMonth, 1));
  };

  const goToNextMonth = () => {
    setCurrentMonth(addMonths(currentMonth, 1));
  };

  const goToToday = () => {
    setCurrentMonth(new Date());
  };

  return (
    <div>
      {/* Month Navigation */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={goToPreviousMonth}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          aria-label="Previous month"
        >
          <ChevronLeft className="w-5 h-5 text-slate-600" />
        </button>
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            {format(currentMonth, "MMMM yyyy")}
          </h2>
          <button
            onClick={goToToday}
            className="px-3 py-1 text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
          >
            Today
          </button>
        </div>
        <button
          onClick={goToNextMonth}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          aria-label="Next month"
        >
          <ChevronRight className="w-5 h-5 text-slate-600" />
        </button>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 text-center font-medium text-slate-600 mb-2">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mb-3 text-xs">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded bg-blue-500 border border-blue-600"></div>
          <span className="text-slate-600">Regular Booking</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded bg-green-500 border border-green-600"></div>
          <span className="text-slate-600">Hired In</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded bg-amber-500 border border-amber-600"></div>
          <span className="text-slate-600">Maintenance</span>
        </div>
      </div>

      {/* Calendar */}
      <div className="grid grid-cols-7 gap-1">
        {calendar.flat().map((day) => {
          const dayStr = format(day, "yyyy-MM-dd");
          const dayBookings = bookingsByDate[dayStr] || [];
          return (
            <div
              key={dayStr}
              className={`border h-20 p-1 flex flex-col justify-start items-start cursor-pointer relative ${
                isToday(day) 
                  ? "border-purple-500 ring-2 ring-purple-400 rounded-lg shadow-lg shadow-purple-500/50" 
                  : "border-slate-200"
              }`}
              onClick={() => dayClick(day)}
            >
              {isToday(day) && (
                <>
                  <div className="absolute inset-0 rounded-lg bg-purple-500/30 animate-pulse" style={{ animationDuration: '2s', animationIterationCount: 'infinite' }}></div>
                  <div className="absolute -inset-1 rounded-lg bg-purple-400/40 animate-ping" style={{ animationDuration: '2s', animationIterationCount: 'infinite' }}></div>
                </>
              )}
              <div className={`text-sm font-semibold relative z-10 ${isToday(day) ? 'text-purple-900' : ''}`}>{format(day, "d")}</div>
              {dayBookings.length > 0 && (
                <div className="mt-1 space-y-1 w-full relative z-10">
                  {dayBookings.slice(0, 2).map((b) => {
                    const isMaintenance = b.payment_status === 'service' || b.is_service || b.type === 'service';
                    const isVendorCorporate = isVendorCorporateBooking(b);
                    return (
                      <div
                        key={b.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onViewDetails) {
                            onViewDetails(b);
                          } else {
                            openBookingDetails(b);
                          }
                        }}
                        className={`text-xs px-1 py-0.5 rounded truncate w-full font-medium cursor-pointer hover:opacity-80 transition-opacity ${
                          isMaintenance
                            ? 'bg-amber-500 text-white border border-amber-600'
                            : isVendorCorporate
                            ? 'bg-green-500 text-white border border-green-600'
                            : 'bg-blue-500 text-white border border-blue-600'
                        }`}
                      >
                        {b.listing?.title || "No Listing"}
                      </div>
                    );
                  })}
                  {dayBookings.length > 2 && (
                    <div className="text-xs text-slate-400 mt-1">+{dayBookings.length - 2} more</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Lightbox */}
      {lightboxStep && selectedDate && (
        <Lightbox
          open={!!lightboxStep}
          onClose={() => setLightboxStep(null)}
          title={
            lightboxStep === "list"
              ? `Bookings — ${format(selectedDate, "dd MMM yyyy")}`
              : selectedBooking?.listing?.title || "Booking Details"
          }
          headerAction={
            lightboxStep === "list" ? (
              <button
                onClick={() => {
                  setManualBookingOpen(true);
                  setLightboxStep(null);
                }}
                className="px-3 py-1 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
              >
                Manual Booking
              </button>
            ) : undefined
          }
        >
          {lightboxStep === "list" && (
            <div className="space-y-2">
              {bookingsByDate[format(selectedDate, "yyyy-MM-dd")]?.map((b) => (
                <div
                  key={b.id}
                  className="flex justify-between items-center border-b border-slate-200 py-2 cursor-pointer hover:bg-slate-50 px-2 rounded"
                >
                  <div>
                    <div className="font-semibold">{b.listing?.title || "No Listing"}</div>
                    <div className="text-xs text-slate-500">
                      Customer: {b.customer_name || "N/A"} | Status: {b.status || "N/A"}
                    </div>
                  </div>
                  <button
                    onClick={() => openBookingDetails(b)}
                    className="text-indigo-600 text-xs hover:underline"
                  >
                    View Details
                  </button>
                </div>
              ))}
            </div>
          )}
          {lightboxStep === "details" && selectedBooking && (
            <BookingDetails 
              booking={selectedBooking} 
              onClose={() => setLightboxStep(null)}
              noWrapper={true}
              onOpenChat={() => {
                // If onViewDetails is provided, use it to open chat
                if (onViewDetails) {
                  onViewDetails(selectedBooking);
                }
              }}
            />
          )}
        </Lightbox>
      )}
 
      {/* Manual Booking Lightbox */}
      {manualBookingOpen && (
        <ManualBooking
          onSuccess={() => {
            setManualBookingOpen(false);
            window.location.reload();
          }}
          onClose={() => setManualBookingOpen(false)}
        />
      )}
    </div>
  );
}