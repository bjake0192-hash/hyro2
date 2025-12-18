import { APIProvider, Map, Marker, InfoWindow } from '@vis.gl/react-google-maps';
import { useState } from 'react';
import { Listing } from '../lib/supabase';
import { useLocale } from '../contexts/LocaleContext';

type MapViewProps = {
  listings: (Listing & { distance?: number })[];
  center: { lat: number; lng: number };
  onMarkerClick: (listingId: string) => void;
  zoom?: number;
  selectedListingId?: string | null;
  onMapClick?: (lat: number, lng: number) => void;
  deliveryMarker?: { lat: number; lng: number } | null;
};

export default function MapView({
  listings,
  center,
  onMarkerClick,
  zoom = 12,
  selectedListingId = null,
  onMapClick,
  deliveryMarker
}: MapViewProps) {
  const [selectedListing, setSelectedListing] = useState<string | null>(selectedListingId);
  // Use same fallback as LocationAutocomplete for consistency
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyCVjKQXQVHldkVSC5U5pTt7nzUlxGWgSDA';
  const { country } = useLocale();

  if (!apiKey) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-100 rounded-xl">
        <div className="text-center p-8">
          <p className="text-slate-600 mb-2">Google Maps API key not configured</p>
          <p className="text-sm text-slate-500">Add VITE_GOOGLE_MAPS_API_KEY to your .env file</p>
        </div>
      </div>
    );
  }

  const validListings = listings.filter(l => l.latitude && l.longitude);

  return (
    <div className="w-full h-full">
      <APIProvider apiKey={apiKey} region={country?.google_maps_region || 'US'}>
        <Map
          defaultCenter={center}
          defaultZoom={zoom}
          className="w-full h-full rounded-xl"
          style={{ width: '100%', height: '100%' }}
          gestureHandling="greedy"
          disableDefaultUI={false}
        onClick={(e) => {
          if (onMapClick && e.detail.latLng) {
            onMapClick(e.detail.latLng.lat, e.detail.latLng.lng);
          }
        }}
      >
        {validListings.map((listing) => (
          <Marker
            key={listing.id}
            position={{ lat: listing.latitude!, lng: listing.longitude! }}
            onClick={() => setSelectedListing(listing.id)}
          />
        ))}

        {deliveryMarker && (
          <Marker
            position={{ lat: deliveryMarker.lat, lng: deliveryMarker.lng }}
            icon={{
              path: 'M12 0C7.58 0 4 3.58 4 8c0 5.25 8 13 8 13s8-7.75 8-13c0-4.42-3.58-8-8-8zm0 11c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z',
              fillColor: '#3B82F6',
              fillOpacity: 1,
              strokeColor: '#FFFFFF',
              strokeWeight: 2,
              scale: 1.5,
            }}
          />
        )}

        {selectedListing && (() => {
          const listing = validListings.find(l => l.id === selectedListing);
          if (!listing) return null;

          return (
            <InfoWindow
              position={{ lat: listing.latitude!, lng: listing.longitude! }}
              onCloseClick={() => setSelectedListing(null)}
            >
              <div className="p-2 max-w-xs">
                <h3 className="font-semibold text-slate-900 mb-1">{listing.title}</h3>
                <p className="text-sm text-slate-600 mb-2 line-clamp-2">{listing.description}</p>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-slate-900">
                    £{listing.daily_rate}/day <span className="text-xs text-slate-600 font-normal">incl. VAT</span>
                  </span>
                  <button
                    onClick={() => {
                      setSelectedListing(null);
                      onMarkerClick(listing.id);
                    }}
                    className="text-sm text-slate-900 font-medium hover:underline"
                  >
                    View Details
                  </button>
                </div>
                {listing.distance && (
                  <p className="text-xs text-slate-500 mt-1">
                    {listing.distance.toFixed(1)} miles away
                  </p>
                )}
              </div>
            </InfoWindow>
          );
        })()}
      </Map>
      </APIProvider>
    </div>
  );
}
