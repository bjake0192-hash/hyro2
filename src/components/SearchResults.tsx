import { useEffect, useState, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { supabase, Listing } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import ListingCard from './ListingCard';
import MapView from './MapView';
import { Grid2x2 as Grid, Map as MapIcon, SlidersHorizontal, X } from 'lucide-react';
import { useLocale } from '../contexts/LocaleContext';
import BrandedLoader from './BrandedLoader';
import { usePageTitle } from '../hooks/usePageTitle';
import { createSlug } from '../lib/utils';

// Calculate distance between two coordinates in miles (Haversine formula)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

type ListingWithOwner = Listing & {
  distance?: number;
  owner?: {
    average_vendor_rating?: number;
    total_vendor_ratings?: number;
  };
};

export default function SearchResults() {
  const { profile } = useAuth();
  const [searchParams] = useSearchParams();
  const [listings, setListings] = useState<ListingWithOwner[]>([]);
  const [filteredListings, setFilteredListings] = useState<ListingWithOwner[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [searchCenter, setSearchCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const { country } = useLocale();
  
  // Set page title based on search query
  const searchQuery = searchParams.get('q') || searchParams.get('location');
  const pageTitle = searchQuery ? `Search: ${searchQuery}` : 'Search Equipment';
  usePageTitle(pageTitle, [searchQuery]);
  const [filters, setFilters] = useState({
    category: '',
    minPrice: '',
    maxPrice: '',
    minRating: '',
    maxDistance: ''
  });

  const navigate = useNavigate(); // ✅ Correct usage

  // Extract query params
  const query = searchParams.get('query') || '';
  const location = searchParams.get('location') || '';
  const startDate = searchParams.get('start') || '';
  const endDate = searchParams.get('end') || '';
  const coords = searchParams.get('coords') || '';
  const categoryParam = searchParams.get('category') || '';

  // Initialize filters from URL params
  useEffect(() => {
    if (categoryParam) {
      setFilters(prev => ({ ...prev, category: categoryParam }));
    }
  }, [categoryParam]);

  useEffect(() => {
    fetchListings();
  }, [query, location, startDate, endDate, coords, categoryParam]);

  const fetchListings = async () => {
    try {
      setLoading(true);
      let currentSearchCenter: { lat: number; lng: number } | null = null;
      console.log(`[SearchResults fetchListings] Coords from URL: "${coords}", Location: "${location}"`);
      
      if (coords && coords.trim()) {
        const [lat, lng] = coords.split(',').map(Number);
        console.log(`[SearchResults fetchListings] Parsed coords: lat=${lat}, lng=${lng}, isValid=${!isNaN(lat) && !isNaN(lng)}`);
        if (!isNaN(lat) && !isNaN(lng)) {
          currentSearchCenter = { lat, lng };
          // Set searchCenter immediately so useEffect can use it
          setSearchCenter(currentSearchCenter);
          console.log(`[SearchResults fetchListings] ✅ Set searchCenter to:`, currentSearchCenter);
        } else {
          console.warn(`[SearchResults fetchListings] ⚠️ Invalid coords format, setting searchCenter to null`);
          setSearchCenter(null);
        }
      } else {
        console.log(`[SearchResults fetchListings] ⚠️ No coords in URL, setting searchCenter to null`);
        setSearchCenter(null);
      }

      const userCountry = profile?.country_code || country?.code || 'GB';
      let queryBuilder = supabase
        .from('listings')
        .select(`
          id,
          owner_id,
          title,
          description,
          category,
          daily_rate,
          location,
          latitude,
          longitude,
          images,
          specifications,
          delivery_area,
          tags,
          country_code,
          status,
          is_deleted,
          created_at,
          average_item_rating,
          total_item_ratings,
          owner:profiles!listings_owner_id_fkey(
            average_vendor_rating,
            total_vendor_ratings,
            account_type,
            is_vat_registered,
            is_corporate_account,
            is_test_account
          )
        `)
        .eq('status', 'active')
        .eq('country_code', userCountry)
        .eq('is_deleted', false);

      // Filter by category if provided in URL
      if (categoryParam && categoryParam.trim()) {
        queryBuilder = queryBuilder.eq('category', categoryParam.trim());
        console.log(`[SearchResults fetchListings] Filtering by category: "${categoryParam.trim()}"`);
      }

      const { data, error } = await queryBuilder.order('created_at', { ascending: false });
      if (error) throw error;

      let finalListings = data || [];

      // Apply search query filtering with improved accuracy
      if (query && query.trim()) {
        const searchTerm = query.toLowerCase().trim();
        const searchWords = searchTerm.split(/\s+/).filter(w => w.length > 2); // Filter out very short words
        
        if (searchWords.length > 0) {
          finalListings = finalListings.filter((listing) => {
            // Build searchable text from multiple fields
            const title = (listing.title || '').toLowerCase();
            const category = (listing.category || '').toLowerCase();
            const tags = (listing.tags || []).join(' ').toLowerCase();
            
            // Check DVLA data if available (most important for vehicle searches)
            let dvlaMake = '';
            let dvlaModel = '';
            let dvlaText = '';
            if (listing.specifications?.dvla) {
              const dvla = listing.specifications.dvla;
              dvlaMake = (dvla.make || '').toLowerCase();
              dvlaModel = (dvla.model || '').toLowerCase();
              dvlaText = [
                dvla.make,
                dvla.model,
                dvla.colour,
                dvla.fuelType,
                dvla.vehicleType
              ].filter(Boolean).join(' ').toLowerCase();
            }
            
            // For single word searches, prioritize exact matches in key fields
            if (searchWords.length === 1) {
              const word = searchWords[0];
              
              // Check for exact word matches (whole word, not substring)
              const wordRegex = new RegExp(`\\b${word}\\b`, 'i');
              
              // Priority 1: Exact match in title (whole word)
              if (wordRegex.test(title)) return true;
              
              // Priority 2: Exact match in DVLA make or model
              if (dvlaMake && wordRegex.test(dvlaMake)) return true;
              if (dvlaModel && wordRegex.test(dvlaModel)) return true;
              
              // Priority 3: Exact match in tags
              if (tags && wordRegex.test(tags)) return true;
              
              // Priority 4: Exact match in category
              if (category && wordRegex.test(category)) return true;
              
              // Priority 5: Match in DVLA text (broader search)
              if (dvlaText && dvlaText.includes(word)) return true;
              
              // Don't match just in description for single word searches - too broad
              return false;
            }
            
            // For multi-word searches, all words must be present
            // Prioritize matches in title, tags, or DVLA data
            const allWordsMatch = searchWords.every(word => {
              const wordRegex = new RegExp(`\\b${word}\\b`, 'i');
              return wordRegex.test(title) || 
                     wordRegex.test(tags) || 
                     wordRegex.test(dvlaText) ||
                     wordRegex.test(category);
            });
            
            return allWordsMatch;
          });
        }
      }

      // Apply location-based distance filtering if coords provided
      // Use currentSearchCenter (set above) instead of searchCenter state to avoid timing issues
      if (currentSearchCenter && finalListings.length > 0) {
        console.log(`[SearchResults fetchListings] Starting distance filtering with search center:`, currentSearchCenter, `Listings to filter:`, finalListings.length);
        // Calculate distance and filter by serviceable area
        finalListings = finalListings
          .map((listing) => {
            console.log(`[SearchResults fetchListings] Processing listing: "${listing.title}", lat: ${listing.latitude}, lng: ${listing.longitude}, delivery_area: "${listing.delivery_area}"`);
            
            // If listing has no coordinates, exclude it when location search is performed
            if (!listing.latitude || !listing.longitude) {
              console.log(`[SearchResults fetchListings] ❌ EXCLUDING "${listing.title}": No coordinates (lat: ${listing.latitude}, lng: ${listing.longitude})`);
              return null;
            }

            // Calculate distance from user location to listing
            const distance = calculateDistance(
              currentSearchCenter.lat,
              currentSearchCenter.lng,
              Number(listing.latitude),
              Number(listing.longitude)
            );

            // Get listing's serviceable area max distance
            // Normalize delivery_area value (trim whitespace, handle null/undefined)
            const deliveryArea = (listing.delivery_area || 'local_30').toString().trim().toLowerCase();
            let maxServiceableDistance: number;
            
            switch (deliveryArea) {
              case 'local_30':
                maxServiceableDistance = 30;
                break;
              case 'local_50':
                maxServiceableDistance = 50;
                break;
              case 'regional_100':
                maxServiceableDistance = 100;
                break;
              case 'nationwide':
                maxServiceableDistance = Infinity; // Nationwide means no distance limit
                break;
              default:
                // If delivery_area is invalid, default to 30 miles (most restrictive)
                console.warn(`[SearchResults] Unknown delivery_area value: "${listing.delivery_area}", defaulting to 30 miles for listing "${listing.title}"`);
                maxServiceableDistance = 30;
            }

            // Only include listing if distance is within serviceable area
            // Exclude if distance is strictly greater than the serviceable area limit
            if (maxServiceableDistance !== Infinity && distance > maxServiceableDistance) {
              console.log(`[SearchResults fetchListings] ❌ EXCLUDING "${listing.title}": distance ${distance.toFixed(2)} miles > serviceable area ${maxServiceableDistance} miles (delivery_area: "${deliveryArea}", original: "${listing.delivery_area}")`);
              return null; // Exclude listings outside serviceable area
            }

            console.log(`[SearchResults fetchListings] ✅ INCLUDING "${listing.title}": distance ${distance.toFixed(2)} miles <= serviceable area ${maxServiceableDistance === Infinity ? '∞' : maxServiceableDistance} miles (delivery_area: "${deliveryArea}", original: "${listing.delivery_area}")`);
            return { ...listing, distance };
          })
          .filter((listing): listing is ListingWithOwner => listing !== null); // Remove null entries
        
        console.log(`[SearchResults fetchListings] After filtering: ${finalListings.length} listings remain`);
        
        // Sort by distance if available
        finalListings.sort((a, b) => {
          if (a.distance !== undefined && b.distance !== undefined) {
            return a.distance - b.distance;
          }
          if (a.distance !== undefined) return -1;
          if (b.distance !== undefined) return 1;
          return 0;
        });
      } else if (searchCenter && finalListings.length > 0) {
          // Fallback: If currentSearchCenter was null but searchCenter state exists (e.g. from userLocation)
          // we should apply distance filtering here too.
          // This happens when coords param is missing but userLocation is available.
          
          console.log(`[SearchResults fetchListings] Using existing searchCenter for distance filtering:`, searchCenter);
          
          const filtered = finalListings
          .map((listing: any) => {
            if (!listing.latitude || !listing.longitude) return null;

            const distance = calculateDistance(
              searchCenter.lat,
              searchCenter.lng,
              Number(listing.latitude),
              Number(listing.longitude)
            );

            const deliveryArea = (listing.delivery_area || 'local_30').toString().trim().toLowerCase();
            let maxServiceableDistance: number;
            
            switch (deliveryArea) {
              case 'local_30': maxServiceableDistance = 30; break;
              case 'local_50': maxServiceableDistance = 50; break;
              case 'regional_100': maxServiceableDistance = 100; break;
              case 'nationwide': maxServiceableDistance = Infinity; break;
              default: maxServiceableDistance = 30;
            }

            if (maxServiceableDistance !== Infinity && distance > maxServiceableDistance) {
              return null;
            }
            return { ...listing, distance };
          })
          .filter((listing): listing is ListingWithOwner => listing !== null);

          finalListings = filtered;
          finalListings.sort((a, b) => (a.distance || 0) - (b.distance || 0));
      }

      // Apply availability filtering if dates are provided
      if (startDate && endDate && finalListings.length > 0) {
        console.log(`[SearchResults fetchListings] Filtering by availability: ${startDate} to ${endDate}`);
        
        const listingIds = finalListings.map(l => l.id);
        
        // Parallel fetch for efficiency
        const [bookingsResult, blocksResult] = await Promise.all([
          supabase
            .from('bookings')
            .select('listing_id')
            .in('listing_id', listingIds)
            .neq('status', 'cancelled')
            // Check for overlap: (StartA <= EndB) and (EndA >= StartB)
            .lte('start_date', endDate)
            .gte('end_date', startDate),
          supabase
            .from('availability_blocks')
            .select('listing_id')
            .in('listing_id', listingIds)
            .lte('start_date', endDate)
            .gte('end_date', startDate)
        ]);

        const busyListingIds = new Set<string>();
        
        if (bookingsResult.data) {
          bookingsResult.data.forEach(b => busyListingIds.add(b.listing_id));
        }
        
        if (blocksResult.data) {
          blocksResult.data.forEach(b => busyListingIds.add(b.listing_id));
        }
        
        if (busyListingIds.size > 0) {
          console.log(`[SearchResults fetchListings] Excluding ${busyListingIds.size} unavailable listings`);
          finalListings = finalListings.filter(l => !busyListingIds.has(l.id));
        }
      }

      console.log(`[SearchResults fetchListings] Setting ${finalListings.length} listings, searchCenter is:`, currentSearchCenter);
      setListings(finalListings);
      
      // Ensure searchCenter state is set after listings are set
      if (currentSearchCenter) {
        setSearchCenter(currentSearchCenter);
      }
    } catch (error) {
      console.error('Error fetching listings:', error);
    } finally {
      setLoading(false);
    }
  };

  // Apply additional filters (category, price, rating, distance) to search results
  useEffect(() => {
    let filtered = listings;

    // Category filter - check both URL param and filter state
    const categoryFromUrl = searchParams.get('category') || '';
    const activeCategory = categoryFromUrl || filters.category;
    if (activeCategory && activeCategory.trim()) {
      const categoryToMatch = activeCategory.trim();
      filtered = filtered.filter(l => {
        const matches = l.category === categoryToMatch;
        if (!matches && l.category) {
          console.log(`[SearchResults] Category mismatch: listing category="${l.category}" !== filter category="${categoryToMatch}"`);
        }
        return matches;
      });
      console.log(`[SearchResults useEffect] Filtered by category "${categoryToMatch}": ${filtered.length} listings match (from ${listings.length} total)`);
    }

    // Price filters
    if (filters.minPrice) {
      filtered = filtered.filter(l => l.daily_rate >= parseFloat(filters.minPrice));
    }
    if (filters.maxPrice) {
      filtered = filtered.filter(l => l.daily_rate <= parseFloat(filters.maxPrice));
    }

    // Rating filter
    if (filters.minRating) {
      filtered = filtered.filter(l => (l.average_item_rating || 0) >= parseFloat(filters.minRating));
    }

    // Distance filter - check if user location is within listing's serviceable area
    // Use searchCenter (from manual search) OR userLocation (detected)
    const filterCenter = searchCenter || userLocation;

    if (filterCenter) {
      console.log(`[SearchResults useEffect] Starting distance filtering with center:`, filterCenter, `Listings to filter:`, filtered.length);
      filtered = filtered.filter(l => {
        // If listing has no coordinates, exclude it when location search is performed
        if (!l.latitude || !l.longitude) {
          console.log(`[SearchResults useEffect] ❌ EXCLUDING "${l.title}": No coordinates (lat: ${l.latitude}, lng: ${l.longitude})`);
          return false;
        }

        // Calculate distance from center to listing
        // If l.distance is already set (from fetchListings), use it ONLY if we are using the same center
        // But since we might be switching between searchCenter and userLocation, it's safer to recalculate
        // unless we know for sure l.distance is relative to filterCenter.
        // For simplicity and correctness, let's recalculate if using userLocation fallback.
        
        const dist = calculateDistance(
          filterCenter.lat,
          filterCenter.lng,
          Number(l.latitude),
          Number(l.longitude)
        );

        // Update distance property for sorting/display
        l.distance = dist;

        // Get listing's serviceable area max distance
        // Normalize delivery_area value (trim whitespace, handle null/undefined)
        const deliveryArea = (l.delivery_area || 'local_30').toString().trim().toLowerCase();
        let maxServiceableDistance: number;
        
        switch (deliveryArea) {
          case 'local_30':
            maxServiceableDistance = 30;
            break;
          case 'local_50':
            maxServiceableDistance = 50;
            break;
          case 'regional_100':
            maxServiceableDistance = 100;
            break;
          case 'nationwide':
            maxServiceableDistance = Infinity; // Nationwide means no distance limit
            break;
          default:
            // If delivery_area is invalid, default to 30 miles (most restrictive)
            console.warn(`[SearchResults useEffect] Unknown delivery_area value: "${l.delivery_area}", defaulting to 30 miles for listing "${l.title}"`);
            maxServiceableDistance = 30;
        }

        // Check if distance is within serviceable area
        // Include listings that are within or exactly at the serviceable area limit
        const withinServiceableArea = maxServiceableDistance === Infinity || dist <= maxServiceableDistance;

        if (!withinServiceableArea) {
          console.log(`[SearchResults useEffect] ❌ EXCLUDING "${l.title}": distance ${dist.toFixed(2)} miles > serviceable area ${maxServiceableDistance} miles (delivery_area: "${deliveryArea}", original: "${l.delivery_area}")`);
          return false;
        }

        // Also apply custom max distance filter if set by user
        if (filters.maxDistance) {
          const customMaxDist = parseFloat(filters.maxDistance);
          // Must be within both serviceable area AND custom filter
          const result = withinServiceableArea && dist <= customMaxDist;
          if (!result) {
            console.log(`[SearchResults useEffect] ❌ EXCLUDING "${l.title}": distance ${dist.toFixed(2)} miles > custom filter ${customMaxDist} miles (within serviceable area: ${withinServiceableArea})`);
          }
          return result;
        }

        // Must be within serviceable area
        // console.log(`[SearchResults useEffect] ✅ INCLUDING "${l.title}": distance ${dist.toFixed(2)} miles <= serviceable area ${maxServiceableDistance === Infinity ? '∞' : maxServiceableDistance} miles (delivery_area: "${deliveryArea}", original: "${l.delivery_area}")`);
        return withinServiceableArea;
      });
      
      // Sort by distance
      filtered.sort((a, b) => (a.distance || 0) - (b.distance || 0));
      
    } else {
      console.log(`[SearchResults useEffect] No search center or user location - showing all ${filtered.length} listings without distance filtering`);
    }
    // If no search center, don't filter by distance - show all listings

    console.log(`[SearchResults useEffect] Final filtered listings: ${filtered.length} (from ${listings.length} total)`);
    setFilteredListings(filtered);
  }, [listings, filters, searchCenter, location, userLocation]);

  const clearFilters = () =>
    setFilters({ category: '', minPrice: '', maxPrice: '', minRating: '', maxDistance: '' });

  const hasActiveFilters =
    filters.category || filters.minPrice || filters.maxPrice || filters.minRating || filters.maxDistance;

  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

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
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 } // 5 min cache
      );
    };

    detectUserLocation();
  }, []);

  const center = searchCenter || userLocation || { lat: 51.5074, lng: -0.1278 };

  if (loading) {
    return (
      <>
        <BrandedLoader show={true} message="Searching for equipment..." />
        <div className="min-h-screen bg-slate-50" />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Search Results</h1>
          <div className="flex flex-wrap gap-2 text-sm text-slate-600">
            {query && <span className="bg-white px-3 py-1 rounded-full border border-slate-200">Query: {query}</span>}
            {location && <span className="bg-white px-3 py-1 rounded-full border border-slate-200">Location: {location}</span>}
            {startDate && <span className="bg-white px-3 py-1 rounded-full border border-slate-200">From: {startDate}</span>}
            {endDate && <span className="bg-white px-3 py-1 rounded-full border border-slate-200">To: {endDate}</span>}
          </div>
        </div>

        {filteredListings.length === 0 && listings.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">🔍</div>
            <h2 className="text-2xl font-semibold text-slate-900 mb-2">No results found</h2>
            <p className="text-slate-600 mb-6">Try adjusting your search criteria</p>
            <button
              onClick={() => navigate('/')}
              className="px-6 py-3 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition-colors"
            >
              Back to Search
            </button>
          </div>
        ) : (
          <>
            {/* Filters and View Toggle */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <p className="text-slate-600">
                  {filteredListings.length} {filteredListings.length !== listings.length && `of ${listings.length}`} items available
                </p>
                {hasActiveFilters && (
                  <button onClick={clearFilters} className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1">
                    <X className="w-4 h-4" /> Clear filters
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className={`px-4 py-2 rounded-lg border transition-colors flex items-center gap-2 ${
                    showFilters || hasActiveFilters
                      ? 'bg-blue-50 border-blue-500 text-blue-600'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" /> Filters
                </button>
                <div className="flex items-center space-x-2 bg-white rounded-lg p-1 border border-slate-200">
                  <button
                    onClick={() => setViewMode('grid')}
                    className={`px-4 py-2 rounded-md transition-colors ${
                      viewMode === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Grid className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setViewMode('map')}
                    className={`px-4 py-2 rounded-md transition-colors ${
                      viewMode === 'map' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <MapIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Filters Panel */}
            {showFilters && (
              <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6 shadow-lg">
                <h3 className="text-lg font-semibold text-slate-900 mb-4">Filter Results</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                  {/* Category Filter */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Category</label>
                    <select
                      value={filters.category}
                      onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">All Categories</option>
                      <option value="vehicles">Vehicles</option>
                      <option value="tools">Tools</option>
                      <option value="equipment">Equipment</option>
                      <option value="machinery">Machinery</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  {/* Min Price */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Min Price (£/day)</label>
                    <input
                      type="number"
                      value={filters.minPrice}
                      onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
                      placeholder="0"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>

                  {/* Max Price */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Max Price (£/day)</label>
                    <input
                      type="number"
                      value={filters.maxPrice}
                      onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
                      placeholder="No limit"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>

                  {/* Min Rating */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Min Rating</label>
                    <select
                      value={filters.minRating}
                      onChange={(e) => setFilters({ ...filters, minRating: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">Any Rating</option>
                      <option value="4">4+ Stars</option>
                      <option value="3">3+ Stars</option>
                      <option value="2">2+ Stars</option>
                      <option value="1">1+ Stars</option>
                    </select>
                  </div>

                  {/* Max Distance */}
                  {searchCenter && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Max Distance (miles)</label>
                      <input
                        type="number"
                        value={filters.maxDistance}
                        onChange={(e) => setFilters({ ...filters, maxDistance: e.target.value })}
                        placeholder="50"
                        min="1"
                        max="500"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Results */}
            {viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredListings.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    onClick={() => navigate(`/listing/${createSlug(listing.title, listing.id)}`)}
                  />
                ))}
              </div>
            ) : (
              <div className="h-[600px] w-full rounded-xl overflow-hidden border border-slate-200">
                <MapView
                  listings={filteredListings}
                  center={center}
                  onMarkerClick={(listingId) => {
                    const listing = filteredListings.find(l => l.id === listingId);
                    if (listing) {
                      navigate(`/listing/${createSlug(listing.title, listing.id)}`);
                    } else {
                      navigate(`/listings/${listingId}`);
                    }
                  }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}