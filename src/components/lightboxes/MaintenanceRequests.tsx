import React from "react";
import { Calendar, Package, MapPin, CheckCircle, Clock } from "lucide-react";
import BookingDetails from "../BookingDetails";
import Lightbox from "../Lightbox";

type MaintenanceBooking = {
  id?: string | number;
  start_date?: string;
  end_date?: string;
  status?: string;
  customer_name?: string;
  listing?: {
    id?: string;
    title?: string;
  };
  delivery_address?: string;
  payment_status?: string;
  is_service?: boolean;
  type?: string;
};

type MaintenanceRequestsProps = {
  bookings?: MaintenanceBooking[];
  listings?: Array<{
    id?: string;
    title?: string;
    next_service_date?: string;
  }>;
  onViewBooking?: (booking: MaintenanceBooking) => void;
};

export default function MaintenanceRequests({ 
  bookings = [], 
  listings = [],
  onViewBooking 
}: MaintenanceRequestsProps) {
  const [selectedBooking, setSelectedBooking] = React.useState<MaintenanceBooking | null>(null);
  const [showDetails, setShowDetails] = React.useState(false);

  // Filter maintenance bookings
  const maintenanceBookings = bookings.filter((b) => 
    b?.type === "service" || 
    b?.is_service || 
    b?.payment_status === 'service'
  );

  // Filter listings that need service
  const listingsNeedingService = listings.filter(
    (l) => l?.next_service_date && new Date(l.next_service_date) <= new Date()
  );

  const handleViewDetails = (booking: MaintenanceBooking) => {
    setSelectedBooking(booking);
    setShowDetails(true);
    if (onViewBooking) {
      onViewBooking(booking);
    }
  };

  const getDateRange = (booking: MaintenanceBooking): string => {
    if (booking.start_date && booking.end_date) {
      const start = new Date(booking.start_date).toLocaleDateString();
      const end = new Date(booking.end_date).toLocaleDateString();
      return start === end ? start : `${start} - ${end}`;
    }
    if (booking.start_date) {
      return new Date(booking.start_date).toLocaleDateString();
    }
    return "No date provided";
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case "confirmed":
        return "bg-green-100 text-green-700";
      case "pending":
        return "bg-yellow-100 text-yellow-700";
      case "active":
        return "bg-blue-100 text-blue-700";
      case "completed":
        return "bg-purple-100 text-purple-700";
      case "cancelled":
        return "bg-red-100 text-red-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  return (
    <div>
      <h4 className="text-xl font-bold mb-4">Maintenance Requests</h4>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="p-4 bg-green-50 rounded-lg border border-green-200">
          <div className="text-sm text-green-700 font-medium">Maintenance Bookings</div>
          <div className="text-2xl font-semibold text-green-900">{maintenanceBookings.length}</div>
        </div>
        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
          <div className="text-sm text-blue-700 font-medium">Listings Due for Service</div>
          <div className="text-2xl font-semibold text-blue-900">{listingsNeedingService.length}</div>
        </div>
      </div>

      {/* Maintenance Bookings */}
      {maintenanceBookings.length > 0 && (
        <div className="mb-6">
          <h5 className="text-lg font-semibold mb-3 text-slate-900">Scheduled Maintenance</h5>
          <ul className="space-y-4">
            {maintenanceBookings.map((b, i) => (
              <li
                key={b.id ?? i}
                className="p-4 border-2 border-green-200 rounded-lg bg-green-50 shadow-sm hover:shadow-md transition cursor-pointer"
                onClick={() => handleViewDetails(b)}
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <div className="font-semibold text-lg text-green-900">
                      {b.listing?.title || 'Unknown Listing'}
                    </div>
                    {b.delivery_address && (
                      <div className="text-sm text-green-700 mt-1 flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        {b.delivery_address}
                      </div>
                    )}
                  </div>
                  <span className={`text-xs px-3 py-1 rounded-full font-semibold ${getStatusColor(b.status)}`}>
                    {b.status || "N/A"}
                  </span>
                </div>

                <div className="flex items-center justify-between mt-3 text-sm">
                  <div className="flex items-center text-green-700">
                    <Calendar className="w-4 h-4 mr-1 text-green-600" />
                    {getDateRange(b)}
                  </div>
                  <div className="flex items-center text-green-600">
                    <Package className="w-4 h-4 mr-1" />
                    Maintenance
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Listings Needing Service */}
      {listingsNeedingService.length > 0 && (
        <div>
          <h5 className="text-lg font-semibold mb-3 text-slate-900">Listings Due for Service</h5>
          <ul className="space-y-3">
            {listingsNeedingService.map((listing, i) => (
              <li
                key={listing.id ?? i}
                className="p-4 border-2 border-blue-200 rounded-lg bg-blue-50 shadow-sm"
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="font-semibold text-lg text-blue-900">
                      {listing.title || 'Unknown Listing'}
                    </div>
                    <div className="text-sm text-blue-700 mt-1 flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      Due: {listing.next_service_date ? new Date(listing.next_service_date).toLocaleDateString() : 'N/A'}
                    </div>
                  </div>
                  <div className="flex items-center text-blue-600">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Empty State */}
      {maintenanceBookings.length === 0 && listingsNeedingService.length === 0 && (
        <div className="text-gray-500 text-center py-10">
          <Package className="w-12 h-12 mx-auto mb-3 text-gray-400" />
          <p>No maintenance requests at this time.</p>
        </div>
      )}

      {/* Booking Details Lightbox */}
      {selectedBooking && (
        <Lightbox
          open={showDetails}
          onClose={() => setShowDetails(false)}
          title={`Maintenance Details — ${selectedBooking.listing?.title || 'Booking'}`}
        >
          <BookingDetails 
            booking={selectedBooking as any} 
            onClose={() => setShowDetails(false)} 
            noWrapper={true} 
            showCancelButton={false}
          />
        </Lightbox>
      )}
    </div>
  );
}

