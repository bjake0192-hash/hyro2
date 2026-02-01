import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Calendar, Star, User, Award, FileText, Building2, SlidersHorizontal, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import ListingCard from './ListingCard';
import StarRating from './StarRating';
import { usePageTitle } from '../hooks/usePageTitle';
import { createSlug } from '../lib/utils';

type VendorProfile = {
  id: string;
  full_name: string;
  company_name?: string;
  business_name?: string;
  logo_url?: string;
  business_description?: string; // Optional - may not exist in all databases
  qualifications?: string;
  location?: string;
  city?: string;
  country?: string;
  created_at: string;
  average_vendor_rating?: number;
  total_vendor_ratings?: number;
  account_type?: string;
  is_corporate_account?: boolean;
};

type Accreditation = {
  id: string;
  name: string;
  description?: string;
  icon_url?: string;
  icon_name?: string;
  accreditation: {
    name: string;
    description?: string;
    icon_url?: string;
    icon_name?: string;
  };
  status: 'pending' | 'approved' | 'denied' | 'expired';
};

type Listing = {
  id: string;
  title: string;
  daily_rate: number;
  city?: string;
  country_code: string;
  images: string[];
  average_item_rating?: number;
  total_item_ratings?: number;
};

type Review = {
  id: string;
  vendor_rating: number;
  vendor_review?: string;
  created_at: string;
  renter?: {
    full_name: string;
  };
};

export default function VendorProfile() {
  const { vendorId } = useParams<{ vendorId: string }>();
  const navigate = useNavigate();
  const [vendor, setVendor] = useState<VendorProfile | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [filteredListings, setFilteredListings] = useState<Listing[]>([]);
  const [showAllListings, setShowAllListings] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [accreditations, setAccreditations] = useState<Accreditation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    category: '',
    minPrice: '',
    maxPrice: '',
    minRating: '',
  });

  useEffect(() => {
    if (vendorId) {
      fetchVendorData();
    }
  }, [vendorId]);

  // Set page title based on vendor name
  const vendorName = vendor?.company_name || vendor?.business_name || vendor?.full_name;
  usePageTitle(vendorName, [vendorName]);

  // Apply filters to listings - MUST be before any early returns
  useEffect(() => {
    let filtered = listings;

    if (filters.category) {
      filtered = filtered.filter(l => l.category === filters.category);
    }
    if (filters.minPrice) {
      filtered = filtered.filter(l => l.daily_rate >= parseFloat(filters.minPrice));
    }
    if (filters.maxPrice) {
      filtered = filtered.filter(l => l.daily_rate <= parseFloat(filters.maxPrice));
    }
    if (filters.minRating) {
      filtered = filtered.filter(l => (l.average_item_rating || 0) >= parseFloat(filters.minRating));
    }

    setFilteredListings(filtered);
  }, [listings, filters]);

  const fetchVendorData = async () => {
    try {
      setLoading(true);
      console.log('Fetching vendor data for ID/slug:', vendorId);

      if (!vendorId) {
        console.error('No vendorId provided');
        setVendor(null);
        setLoading(false);
        return;
      }

      // Helper function to slugify a string (matches vendorUrl.ts)
      const slugify = (text: string): string => {
        return text
          .toLowerCase()
          .trim()
          .replace(/[^\w\s-]/g, '')
          .replace(/[\s_-]+/g, '-')
          .replace(/^-+|-+$/g, '');
      };

      // Helper function to get vendor name
      const getVendorName = (profile: any): string | null => {
        return profile.business_name || profile.company_name || profile.full_name || null;
      };

      // Check if vendorId is a UUID
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const isUuid = uuidRegex.test(vendorId);

      let profileData: any = null;
      let profileError: any = null;

      if (isUuid) {
        // Direct UUID lookup
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, company_name, business_name, logo_url, location, city, country, created_at, average_vendor_rating, total_vendor_ratings, account_type, is_corporate_account, business_description, subdomain')
          .eq('id', vendorId)
          .maybeSingle();
        profileData = data;
        profileError = error;
      } else {
        // Look up by slugified name - fetch vendors and match by slugified name
        // Fetch all vendors (we'll filter client-side by slugified name)
        const { data: allProfiles, error } = await supabase
          .from('profiles')
          .select('id, full_name, company_name, business_name, logo_url, location, city, country, created_at, average_vendor_rating, total_vendor_ratings, account_type, is_corporate_account, business_description, subdomain')
          .in('account_type', ['vendor', 'corporate'])
          .or('is_corporate_account.eq.true');
        
        if (error) {
          profileError = error;
        } else if (allProfiles) {
          // Find the profile that matches the slugified name
          profileData = allProfiles.find((profile: any) => {
            const vendorName = getVendorName(profile);
            if (!vendorName) return false;
            const slugifiedName = slugify(vendorName);
            return slugifiedName === vendorId;
          }) || null;
        }
      }

      if (profileError) {
        console.error('Error fetching vendor profile:', profileError);
        console.error('Error code:', profileError.code);
        console.error('Error message:', profileError.message);
        console.error('Error details:', JSON.stringify(profileError, null, 2));
        
        // Don't throw - just set vendor to null so we can show the error message
        setVendor(null);
        setLoading(false);
        return;
      }
      
      console.log('Vendor profile data:', profileData);
      if (!profileData) {
        console.warn('No vendor profile found for ID:', vendorId);
        console.warn('This could be due to:');
        console.warn('1. Invalid vendor ID');
        console.warn('2. RLS policies blocking access');
        console.warn('3. Profile does not exist');
        setVendor(null);
        setLoading(false);
        return;
      }
      
      setVendor(profileData);

      // Use the actual vendor ID (UUID) for fetching related data
      const actualVendorId = profileData.id;

      // Fetch listings (don't fail if this errors)
      try {
        const { data: listingsData, error: listingsError } = await supabase
          .from('listings')
          .select(`
            id, title, slug, daily_rate, city, country_code, images, average_item_rating, total_item_ratings, category,
            owner:profiles!listings_owner_id_fkey(
              account_type,
              is_vat_registered,
              is_corporate_account,
              is_test_account
            )
          `)
          .eq('owner_id', actualVendorId)
          .eq('status', 'active')
          .eq('is_deleted', false)
          .order('created_at', { ascending: false })
          .limit(20);

        if (listingsError) {
          console.error('Error fetching listings:', listingsError);
        } else {
          const listingsDataArray = listingsData || [];
          console.log('Fetched listings:', listingsDataArray.length);
          setListings(listingsDataArray);
          setFilteredListings(listingsDataArray);
        }
      } catch (listingsErr) {
        console.error('Exception fetching listings:', listingsErr);
        setListings([]);
      }

      // Fetch reviews (don't fail if this errors)
      try {
        const { data: reviewsData, error: reviewsError } = await supabase
          .from('bookings')
          .select(`
            id,
            vendor_rating,
            vendor_review,
            created_at,
            renter:profiles!bookings_renter_id_fkey(full_name)
          `)
          .eq('owner_id', actualVendorId)
          .not('vendor_rating', 'is', null)
          .order('created_at', { ascending: false })
          .limit(20);

        if (reviewsError) {
          console.error('Error fetching reviews:', reviewsError);
        } else {
          setReviews((reviewsData || []) as Review[]);
        }
      } catch (reviewsErr) {
        console.error('Exception fetching reviews:', reviewsErr);
        setReviews([]);
      }

      // Fetch approved accreditations (don't fail if this errors)
      try {
        const { data: accreditationsData, error: accreditationsError } = await supabase
          .from('vendor_accreditations')
          .select(`
            id,
            status,
            accreditation:accreditations(
              id,
              name,
              description,
              icon_url,
              icon_name
            )
          `)
          .eq('vendor_id', actualVendorId)
          .eq('status', 'approved');

        if (accreditationsError) {
          console.error('Error fetching accreditations:', accreditationsError);
          // If table doesn't exist, that's okay - just set empty array
          if (accreditationsError.code === '42P01') {
            console.warn('Accreditations table does not exist yet. Run the migration.');
          }
          setAccreditations([]);
        } else {
          setAccreditations((accreditationsData || []) as Accreditation[]);
        }
      } catch (accErr) {
        console.error('Exception fetching accreditations:', accErr);
        setAccreditations([]);
      }
    } catch (error) {
      console.error('Error fetching vendor data:', error);
      console.error('Error details:', JSON.stringify(error, null, 2));
      setVendor(null);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-cyan-50 to-sky-50 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="animate-pulse">
            <div className="h-8 bg-slate-300 rounded w-32 mb-6"></div>
            <div className="bg-white rounded-xl shadow-lg p-8 mb-6">
              <div className="flex items-start gap-6 mb-6">
                <div className="w-24 h-24 bg-slate-300 rounded-full"></div>
                <div className="flex-1">
                  <div className="h-8 bg-slate-300 rounded w-48 mb-2"></div>
                  <div className="h-4 bg-slate-300 rounded w-32 mb-4"></div>
                  <div className="h-20 bg-slate-300 rounded"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!vendorId) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-600">Invalid vendor ID</p>
          <button
            onClick={() => navigate('/')}
            className="mt-4 px-6 py-3 bg-teal-600 text-white rounded-lg font-semibold hover:bg-teal-700 transition-colors"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <p className="text-slate-600 mb-2 text-lg font-semibold">Vendor not found</p>
          <p className="text-slate-500 mb-4 text-sm">
            The vendor profile you're looking for doesn't exist or is not accessible.
            {vendorId && (
              <span className="block mt-2 text-xs font-mono bg-slate-100 p-2 rounded break-all">
                Vendor ID: {vendorId}
              </span>
            )}
          </p>
          <p className="text-xs text-slate-400 mb-4">
            Possible reasons:
            <br />• Invalid vendor ID format
            <br />• Profile does not exist in database
            <br />• RLS policies blocking access (check console for details)
            <br />• Vendor has no active listings
          </p>
          <p className="text-xs text-slate-400 mb-4 italic">
            Check the browser console (F12) for detailed error messages.
          </p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => navigate('/')}
              className="px-6 py-3 bg-teal-600 text-white rounded-lg font-semibold hover:bg-teal-700 transition-colors"
            >
              Go Home
            </button>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-slate-200 text-slate-700 rounded-lg font-semibold hover:bg-slate-300 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayName = vendor.company_name || vendor.business_name || vendor.full_name;
  const displayPhoto = vendor.logo_url;
  const memberSince = new Date(vendor.created_at).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric'
  });

  const categories = ['Construction', 'Vehicles', 'Tools', 'Gardening', 'Industrial', 'Events', 'Cleaning', 'Electronics'];
  const displayedListings = showAllListings ? filteredListings : filteredListings.slice(0, 3);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-700 hover:text-teal-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="font-medium">Back</span>
        </button>

        {/* Vendor Header - Two Column Layout */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Left: Company Name Box (Half Width) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-lg">
            <div className="flex flex-row items-start gap-4 md:gap-6">
              <div className="flex-shrink-0">
                {displayPhoto ? (
                  <img
                    src={displayPhoto}
                    alt={displayName}
                    className="w-24 h-24 rounded-full object-cover border-4 border-teal-200 shadow-lg"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center border-4 border-teal-200 shadow-lg">
                    <Building2 className="w-12 h-12 text-white" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 break-words mb-2" style={{ fontSize: 'clamp(1.25rem, 4vw, 1.875rem)' }}>{displayName}</h1>

                <div className="flex flex-wrap items-center gap-4 mb-4">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2 text-slate-600">
                      <Calendar className="w-4 h-4" />
                      <span className="text-sm">Member since {memberSince}</span>
                    </div>
                    {vendor.average_vendor_rating != null && vendor.average_vendor_rating > 0 && vendor.total_vendor_ratings != null && vendor.total_vendor_ratings > 0 && (
                      <div>
                        <StarRating
                          rating={vendor.average_vendor_rating}
                          totalRatings={vendor.total_vendor_ratings}
                          size="sm"
                          subtle={true}
                        />
                      </div>
                    )}
                    {/* Accreditations */}
                    {accreditations.length > 0 && (
                      <div className="mt-1">
                        <div className="flex flex-wrap gap-2">
                          {accreditations.map((acc) => {
                            const accData = acc.accreditation || acc;
                            return (
                              <div
                                key={acc.id}
                                className="relative group"
                              >
                                {accData.icon_url ? (
                                  <img
                                    src={accData.icon_url}
                                    alt={accData.name}
                                    className="w-8 h-8 rounded-lg object-contain border border-slate-200 p-1 bg-white hover:border-teal-300 transition-colors cursor-help"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center border border-slate-200 hover:border-teal-300 transition-colors cursor-help">
                                    <Award className="w-4 h-4 text-white" />
                                  </div>
                                )}
                                {/* Tooltip */}
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-10">
                                  <div className="bg-slate-900 text-white text-xs rounded-lg py-2 px-3 whitespace-nowrap shadow-lg">
                                    <div className="font-semibold mb-1">{accData.name}</div>
                                    {accData.description && (
                                      <div className="text-slate-300">{accData.description}</div>
                                    )}
                                    <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1">
                                      <div className="border-4 border-transparent border-t-slate-900"></div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Company Description, Location & Accreditations Box */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-lg">
            <div className="space-y-4">
              {/* Company Description - Only show for corporate accounts */}
              {vendor.business_description && (vendor.account_type === 'corporate' || vendor.is_corporate_account) ? (
                <div>
                  <h3 className="text-sm font-semibold text-slate-700 mb-2">Company Description</h3>
                  <p className="text-slate-600 text-sm leading-relaxed line-clamp-4">
                    {vendor.business_description}
                  </p>
                </div>
              ) : null}

              {/* Location */}
              {(vendor.location || vendor.city || vendor.country) && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    Location
                  </h3>
                  <p className="text-slate-600 text-sm">
                    {[vendor.location, vendor.city, vendor.country].filter(Boolean).join(', ')}
                  </p>
                </div>
              )}

            </div>
          </div>
        </div>


        {/* Qualifications */}
        {vendor.qualifications && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-lg mb-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-500 rounded-lg flex items-center justify-center">
                <Award className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900">Qualifications</h2>
            </div>
            <div className="text-slate-700 leading-relaxed whitespace-pre-line">{vendor.qualifications}</div>
          </div>
        )}

        {/* Listings */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <MapPin className="w-6 h-6 text-teal-600" />
              Listings ({filteredListings.length})
            </h2>
            {filteredListings.length > 3 && (
              <button
                onClick={() => setShowAllListings(!showAllListings)}
                className="px-4 py-2 bg-teal-600 text-white rounded-lg font-semibold hover:bg-teal-700 transition-colors text-sm"
              >
                {showAllListings ? 'Show Less' : 'View All'}
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="mb-4 flex flex-wrap gap-3">
            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Min Price"
              value={filters.minPrice}
              onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-32"
            />
            <input
              type="number"
              placeholder="Max Price"
              value={filters.maxPrice}
              onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-32"
            />
            <input
              type="number"
              placeholder="Min Rating"
              value={filters.minRating}
              onChange={(e) => setFilters({ ...filters, minRating: e.target.value })}
              min="0"
              max="5"
              step="0.1"
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-32"
            />
            {(filters.category || filters.minPrice || filters.maxPrice || filters.minRating) && (
              <button
                onClick={() => setFilters({ category: '', minPrice: '', maxPrice: '', minRating: '' })}
                className="px-3 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors text-sm flex items-center gap-2"
              >
                <X className="w-4 h-4" />
                Clear
              </button>
            )}
          </div>

          {filteredListings.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedListings.map((listing) => (
                <ListingCard
          key={listing.id}
          listing={listing}
          onClick={() => navigate(`/listing/${createSlug(listing.title, listing.id)}`)}
        />
              ))}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl shadow-md p-8 text-center">
              <p className="text-slate-600">No listings match your filters</p>
            </div>
          )}
        </div>

        {/* Ratings & Reviews */}
        {reviews.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Star className="w-6 h-6 text-amber-500" />
              Ratings & Reviews ({reviews.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {reviews.map((review) => (
                <div key={review.id} className="bg-white border border-slate-200 rounded-xl shadow-md p-4">
                  <div className="flex flex-col gap-2 mb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <StarRating rating={review.vendor_rating} />
                        <span className="font-semibold text-slate-900">
                          {review.vendor_rating.toFixed(1)}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">
                        {new Date(review.created_at).toLocaleDateString('en-GB')}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900">
                      {review.renter?.full_name || 'Anonymous'}
                    </p>
                  </div>
                  {review.vendor_review && (
                    <p className="text-slate-700 text-sm italic line-clamp-3">"{review.vendor_review}"</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
