import { useState, useEffect, useRef } from 'react';
import { MapPin, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLocale } from '../contexts/LocaleContext';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { createSlug } from '../lib/utils';
import { attachListingOwners } from '../lib/profiles';

type Listing = {
  id: string;
  title: string;
  daily_rate: number;
  city: string;
  country_code: string;
  images: string[];
  average_item_rating?: number;
  total_item_ratings?: number;
  owner?: {
    is_test_account?: boolean;
  };
};

export default function NearbyListingsCarousel() {
  const { profile } = useAuth();
  const { country, currencySymbol } = useLocale();
  const navigate = useNavigate();

  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isFallback, setIsFallback] = useState(false);
  const autoScrollRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    detectUserLocation();
    return () => {
      if (autoScrollRef.current) clearInterval(autoScrollRef.current);
    };
  }, []);

  useEffect(() => {
    if (userLocation) fetchNearbyListings();
  }, [userLocation]);

  useEffect(() => {
    if (listings.length > 0) startAutoScroll();
  }, [listings.length]);

  const detectUserLocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
        },
        () => {
          console.log("Location access denied or unavailable, switching to fallback.");
          fetchDefaultListings();
        },
        { timeout: 5000 }
      );
    } else {
      console.log("Geolocation not supported, switching to fallback.");
      fetchDefaultListings();
    }
  };

  const fetchNearbyListings = async () => {
    if (!userLocation) return;
    try {
      setLoading(true);
      const radiusKm = 100;
      const userCountry = profile?.country_code ?? country?.code ?? 'GB';
      
      // Fetch more candidates to ensure we find the nearest ones even without DB-side geospatial sort
      const { data, error } = await supabase
        .from('listings')
        .select('id, owner_id, title, daily_rate, city, country_code, images, average_item_rating, total_item_ratings, latitude, longitude')
        .eq('status', 'active')
        .eq('country_code', userCountry)
        .eq('is_deleted', false)
        .limit(200); 

      if (error) throw error;

      if (data && data.length > 0) {
        const listingsWithDistance = data
          .filter((listing) => listing.latitude && listing.longitude)
          .map((listing) => ({
            ...listing,
            distance: calculateDistance(userLocation.lat, userLocation.lng, listing.latitude!, listing.longitude!)
          }))
          .filter((listing) => listing.distance <= radiusKm)
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 20); // Top 20 nearest

        if (listingsWithDistance.length === 0) {
           // If no listings nearby, fallback
           fetchDefaultListings();
        } else {
           setListings(await attachListingOwners(listingsWithDistance) as Listing[]);
           setIsFallback(false);
        }
      } else {
        fetchDefaultListings();
      }
    } catch (error) {
      console.error('Error fetching nearby listings:', error);
      fetchDefaultListings();
    } finally {
      setLoading(false);
    }
  };

  const fetchDefaultListings = async () => {
    try {
      setLoading(true);
      setIsFallback(true);
      const userCountry = profile?.country_code ?? country?.code ?? 'GB';
      const { data, error } = await supabase
        .from('listings')
        .select('id, owner_id, title, daily_rate, city, country_code, images, average_item_rating, total_item_ratings')
        .eq('status', 'active')
        .eq('country_code', userCountry)
        .eq('is_deleted', false)
        .order('daily_rate', { ascending: false }) // Most expensive first
        .limit(20);

      if (error) throw error;
      setListings(await attachListingOwners(data ?? []) as Listing[]);
    } catch (error) {
      console.error('Error fetching default listings:', error);
      setListings([]);
    } finally {
      setLoading(false);
    }
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2); // ✅ Fixed missing parenthesis
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const startAutoScroll = () => {
    if (autoScrollRef.current) clearInterval(autoScrollRef.current);
    autoScrollRef.current = setInterval(() => {
      setCurrentIndex((prevIndex) => {
        const maxIndex = Math.max(0, listings.length - getVisibleCount());
        return prevIndex >= maxIndex ? 0 : prevIndex + 1;
      });
    }, 3000);
  };

  const getVisibleCount = () => {
    if (typeof window === 'undefined') return 4;
    if (window.innerWidth < 640) return 1;
    if (window.innerWidth < 768) return 2;
    if (window.innerWidth < 1024) return 3;
    return 4;
  };

  const handlePrevious = () => {
    if (autoScrollRef.current) clearInterval(autoScrollRef.current);
    setCurrentIndex((prevIndex) => Math.max(0, prevIndex - 1));
    startAutoScroll();
  };

  const handleNext = () => {
    if (autoScrollRef.current) clearInterval(autoScrollRef.current);
    const maxIndex = Math.max(0, listings.length - getVisibleCount());
    setCurrentIndex((prevIndex) => Math.min(maxIndex, prevIndex + 1));
    startAutoScroll();
  };

  if (loading) {
    return (
      <div className="py-12 bg-gradient-to-br from-blue-50 to-cyan-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-8 bg-slate-300 rounded w-64 mb-2"></div>
            <div className="h-4 bg-slate-300 rounded w-48 mb-8"></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-white h-64 rounded-xl shadow-md"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!listings || listings.length === 0) return null;

  const maxIndex = Math.max(0, listings.length - getVisibleCount());

  return (
    <div className="py-12 bg-gradient-to-br from-blue-50 to-cyan-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              {isFallback ? (
                <>
                  <Star className="w-8 h-8 text-yellow-500" />
                  Premium Listings
                </>
              ) : (
                <>
                  <MapPin className="w-8 h-8 text-blue-600" />
                  Listings Near You
                </>
              )}
            </h2>
            <p className="text-slate-600 mt-2">
              {isFallback
                ? "Top rated premium equipment available for hire"
                : "Available equipment in your area"}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={handlePrevious} disabled={currentIndex === 0} className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-50">
              <ChevronLeft className="w-6 h-6 text-slate-700" />
            </button>
            <button onClick={handleNext} disabled={currentIndex >= maxIndex} className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-50">
              <ChevronRight className="w-6 h-6 text-slate-700" />
            </button>
          </div>
        </div>

        {/* Carousel */}
        <div className="relative overflow-hidden">
          <div className="flex transition-transform duration-500 ease-out gap-6" style={{ transform: `translateX(-${currentIndex * (100 / getVisibleCount())}%)` }}>
            {listings.map((listing) => (
              <div key={listing.id} className="flex-shrink-0 w-full sm:w-1/2 lg:w-1/3 xl:w-1/4">
                <button
                  onClick={() => navigate(`/listing/${createSlug(listing.title, listing.id)}`)}
                  className="group bg-white rounded-xl shadow-md hover:shadow-xl transition-all transform hover:scale-105 overflow-hidden w-full text-left border-2 border-slate-100 hover:border-blue-300"
                >
                  <div className="relative h-48 overflow-hidden bg-slate-200">
                    {listing.images && listing.images.length > 0 ? (
                      <img src={listing.images[0]} alt={listing.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">No image</div>
                    )}
                    <div className="absolute top-3 right-3 bg-blue-600 text-white px-3 py-1 rounded-full text-sm font-semibold shadow-lg z-10">
                      {currencySymbol}{listing.daily_rate}<span className="text-xs font-normal opacity-90">/day incl. VAT</span>
                    </div>
                    {listing.owner?.is_test_account && (
                      <div className="absolute bottom-2 right-2 bg-red-600 text-white px-3 py-1 rounded-full text-xs font-semibold shadow-lg z-10">
                        TEST
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-slate-900 mb-2 line-clamp-2 group-hover:text-blue-600">{listing.title}</h3>
                    <div className="flex items-center text-sm text-slate-600">
                      <MapPin className="w-4 h-4 mr-1" />
                      <span>{listing.city ? `${listing.city}, ${listing.country_code}` : listing.country_code}</span>
                    </div>
                    {listing.average_item_rating && listing.total_item_ratings && listing.total_item_ratings > 0 && (
                      <div className="flex items-center mt-2 text-sm">
                        <span className="text-yellow-500 mr-1">★</span>
                        <span className="font-semibold text-slate-900">{listing.average_item_rating.toFixed(1)}</span>
                        <span className="text-slate-500 ml-1">({listing.total_item_ratings})</span>
                      </div>
                    )}
                  </div>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}