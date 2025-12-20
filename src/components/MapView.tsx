import { APIProvider, Map, Marker, InfoWindow, useMap } from '@vis.gl/react-google-maps';
import { useState, useEffect, useMemo, useRef } from 'react';
import { Listing } from '../lib/supabase';
import { useLocale } from '../contexts/LocaleContext';
import { MapPin } from 'lucide-react';
import StarRating from './StarRating';

// Custom Marker component with hover support
function HoverableMarker({ 
  position, 
  listingId, 
  onHover, 
  onHoverOut, 
  onClick 
}: { 
  position: { lat: number; lng: number };
  listingId: string;
  onHover: (id: string) => void;
  onHoverOut: () => void;
  onClick: () => void;
}) {
  const markerRef = useRef<google.maps.Marker | null>(null);
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    // Create marker
    const marker = new google.maps.Marker({
      position,
      map,
    });

    markerRef.current = marker;

    // Add hover event listeners
    marker.addListener('mouseover', () => {
      onHover(listingId);
    });

    marker.addListener('mouseout', () => {
      onHoverOut();
    });

    marker.addListener('click', () => {
      onClick();
    });

    // Cleanup
    return () => {
      if (markerRef.current) {
        google.maps.event.clearInstanceListeners(markerRef.current);
        markerRef.current.setMap(null);
      }
    };
  }, [map, position, listingId, onHover, onHoverOut, onClick]);

  return null;
}

type MapViewProps = {
  listings: (Listing & { distance?: number })[];
  center: { lat: number; lng: number };
  onMarkerClick: (listingId: string) => void;
  zoom?: number;
  selectedListingId?: string | null;
  onMapClick?: (lat: number, lng: number) => void;
  deliveryMarker?: { lat: number; lng: number } | null;
};

// Component to handle map bounds fitting
function MapBoundsFitter({ listings, deliveryMarker }: { listings: (Listing & { distance?: number })[], deliveryMarker?: { lat: number; lng: number } | null }) {
  const map = useMap();
  
  useEffect(() => {
    if (!map) return;
    
    const validListings = listings.filter(l => l.latitude && l.longitude);
    const allPoints: { lat: number; lng: number }[] = [];
    
    // Add all listing coordinates
    validListings.forEach(listing => {
      if (listing.latitude && listing.longitude) {
        allPoints.push({ lat: Number(listing.latitude), lng: Number(listing.longitude) });
      }
    });
    
    // Add delivery marker if present
    if (deliveryMarker) {
      allPoints.push(deliveryMarker);
    }
    
    // If we have points, fit bounds to show them all
    if (allPoints.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      allPoints.forEach(point => {
        bounds.extend(point);
      });
      
      // Fit bounds with padding
      map.fitBounds(bounds, { padding: 50 });
    }
  }, [map, listings, deliveryMarker]);
  
  return null;
}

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
  const [hoveredListing, setHoveredListing] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const { currencySymbol } = useLocale();
  // Use same fallback as LocationAutocomplete for consistency
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyCVjKQXQVHldkVSC5U5pTt7nzUlxGWgSDA';
  const { country } = useLocale();

  // Detect user location on mount
  useEffect(() => {
    const detectUserLocation = () => {
      // Check cache first
      const cached = localStorage.getItem('userLocation');
      const cachedTime = localStorage.getItem('userLocationTimestamp');
      
      if (cached && cachedTime && Date.now() - parseInt(cachedTime) < 24 * 60 * 60 * 1000) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed.coords) {
            setUserLocation(parsed.coords);
            return;
          }
        } catch (e) {
          console.error('Error parsing cached location:', e);
        }
      }

      // Try geolocation API
      if (!navigator.geolocation) {
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = { lat: position.coords.latitude, lng: position.coords.longitude };
          setUserLocation(coords);
          
          // Cache the location
          try {
            localStorage.setItem('userLocation', JSON.stringify({ coords }));
            localStorage.setItem('userLocationTimestamp', Date.now().toString());
          } catch (e) {
            console.error('Error caching location:', e);
          }
        },
        (error) => {
          console.log('Geolocation error:', error);
          setLocationLoading(false);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 } // 5 min cache
      );
    };

    detectUserLocation();
  }, []);

  const validListings = useMemo(() => {
    return listings.filter(l => {
      const hasCoords = l.latitude && l.longitude;
      if (!hasCoords) {
        console.warn(`[MapView] Listing "${l.title}" missing coordinates (lat: ${l.latitude}, lng: ${l.longitude})`);
      }
      return hasCoords;
    });
  }, [listings]);

  useEffect(() => {
    setSelectedListing(selectedListingId);
  }, [selectedListingId]);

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

  // Determine the actual center to use
  // Use provided center, or user location, or fallback to London
  const actualCenter = useMemo(() => {
    // If center is provided and not the default London, use it
    const isLondonDefault = center.lat === 51.5074 && center.lng === -0.1278;
    
    if (!isLondonDefault) {
      return center;
    }
    
    // Otherwise, use user location if available
    if (userLocation) {
      return userLocation;
    }
    
    // Fallback to provided center (London)
    return center;
  }, [center, userLocation]);

  console.log(`[MapView] Rendering map with ${validListings.length} valid listings out of ${listings.length} total, center:`, actualCenter);

  return (
    <div className="w-full h-full">
      <APIProvider apiKey={apiKey} region={country?.google_maps_region || 'US'}>
        <Map
          center={actualCenter}
          zoom={zoom}
          className="w-full h-full rounded-xl"
          style={{ width: '100%', height: '100%' }}
          gestureHandling="greedy"
          disableDefaultUI={false}
          mapTypeControl={true}
          fullscreenControl={true}
          zoomControl={true}
          streetViewControl={false}
          onClick={(e) => {
            if (onMapClick && e.detail.latLng) {
              onMapClick(e.detail.latLng.lat, e.detail.latLng.lng);
            }
          }}
        >
          <MapBoundsFitter listings={listings} deliveryMarker={deliveryMarker} />
          
          {validListings.map((listing) => {
            const lat = Number(listing.latitude);
            const lng = Number(listing.longitude);
            
            console.log(`[MapView] Adding marker for "${listing.title}" at (${lat}, ${lng})`);
            return (
              <HoverableMarker
                key={listing.id}
                position={{ lat, lng }}
                listingId={listing.id}
                onHover={(id) => setHoveredListing(id)}
                onHoverOut={() => setHoveredListing(null)}
                onClick={() => setSelectedListing(listing.id)}
              />
            );
          })}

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

        {/* Hover tooltip - miniature listing card */}
        {hoveredListing && hoveredListing !== selectedListing && (() => {
          const listing = validListings.find(l => l.id === hoveredListing);
          if (!listing) return null;
          
          const imageUrl = listing.images && listing.images.length > 0
            ? listing.images[0]
            : 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=800&h=600&fit=crop';

          return (
            <InfoWindow
              position={{ lat: Number(listing.latitude!), lng: Number(listing.longitude!) }}
              options={{ disableAutoPan: true }}
            >
              <div 
                className="w-64 bg-white rounded-lg overflow-hidden shadow-lg border border-slate-200 cursor-pointer"
                onMouseEnter={() => setHoveredListing(listing.id)}
                onMouseLeave={() => setHoveredListing(null)}
                onClick={() => {
                  setSelectedListing(listing.id);
                  setHoveredListing(null);
                }}
              >
                {/* Image */}
                <div className="relative h-32 overflow-hidden">
                  <img
                    src={imageUrl}
                    alt={listing.title}
                    className="w-full h-full object-cover"
                  />
                  {/* Price badge */}
                  <div className="absolute top-2 right-2 bg-white px-2 py-1 rounded-full shadow-md">
                    <span className="text-xs font-bold text-slate-900">
                      {currencySymbol}{listing.daily_rate.toFixed(2)}
                      <span className="text-slate-600 font-normal text-[10px]">/day</span>
                    </span>
                  </div>
                </div>
                
                {/* Content */}
                <div className="p-3">
                  <h3 className="font-semibold text-slate-900 mb-1 text-sm line-clamp-1">
                    {listing.title}
                  </h3>
                  
                  {/* Location */}
                  <div className="flex items-center text-xs text-slate-600 mb-2">
                    <MapPin className="w-3 h-3 mr-1 flex-shrink-0" />
                    <span className="line-clamp-1">{listing.location}</span>
                  </div>
                  
                  {/* Category and Rating */}
                  <div className="flex items-center justify-between">
                    <span className="inline-block px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-medium rounded-full">
                      {listing.category}
                    </span>
                    {(listing.average_item_rating || 0) > 0 && (
                      <StarRating
                        rating={listing.average_item_rating || 0}
                        totalRatings={listing.total_item_ratings}
                        size="sm"
                      />
                    )}
                  </div>
                  
                  {/* Distance if available */}
                  {listing.distance && (
                    <p className="text-[10px] text-slate-500 mt-1">
                      {listing.distance.toFixed(1)} miles away
                    </p>
                  )}
                </div>
              </div>
            </InfoWindow>
          );
        })()}

        {/* Clicked info window - full details */}
        {selectedListing && (() => {
          const listing = validListings.find(l => l.id === selectedListing);
          if (!listing) return null;

          const imageUrl = listing.images && listing.images.length > 0
            ? listing.images[0]
            : 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=800&h=600&fit=crop';

          return (
            <InfoWindow
              position={{ lat: Number(listing.latitude!), lng: Number(listing.longitude!) }}
              onCloseClick={() => setSelectedListing(null)}
            >
              <div className="w-72 bg-white rounded-lg overflow-hidden shadow-lg border border-slate-200">
                {/* Image */}
                <div className="relative h-40 overflow-hidden">
                  <img
                    src={imageUrl}
                    alt={listing.title}
                    className="w-full h-full object-cover"
                  />
                  {/* Price badge */}
                  <div className="absolute top-2 right-2 bg-white px-3 py-1 rounded-full shadow-md">
                    <span className="text-sm font-bold text-slate-900">
                      {currencySymbol}{listing.daily_rate.toFixed(2)}
                      <span className="text-slate-600 font-normal text-xs">/day <span className="text-[10px]">incl. VAT</span></span>
                    </span>
                  </div>
                </div>
                
                {/* Content */}
                <div className="p-3">
                  <h3 className="font-semibold text-slate-900 mb-1 text-base">{listing.title}</h3>
                  <p className="text-xs text-slate-600 mb-2 line-clamp-2">{listing.description}</p>
                  
                  {/* Location */}
                  <div className="flex items-center text-xs text-slate-600 mb-2">
                    <MapPin className="w-3 h-3 mr-1 flex-shrink-0" />
                    <span className="line-clamp-1">{listing.location}</span>
                  </div>
                  
                  {/* Category and Rating */}
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-block px-2 py-1 bg-slate-100 text-slate-700 text-xs font-medium rounded-full">
                      {listing.category}
                    </span>
                    {(listing.average_item_rating || 0) > 0 && (
                      <StarRating
                        rating={listing.average_item_rating || 0}
                        totalRatings={listing.total_item_ratings}
                        size="sm"
                      />
                    )}
                  </div>
                  
                  {/* Distance if available */}
                  {listing.distance && (
                    <p className="text-xs text-slate-500 mb-2">
                      {listing.distance.toFixed(1)} miles away
                    </p>
                  )}
                  
                  {/* View Details Button */}
                  <button
                    onClick={() => {
                      setSelectedListing(null);
                      onMarkerClick(listing.id);
                    }}
                    className="w-full mt-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors"
                  >
                    View Details
                  </button>
                </div>
              </div>
            </InfoWindow>
          );
        })()}
      </Map>
      </APIProvider>
    </div>
  );
}
