import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase, Listing } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useVat } from '../contexts/VatContext';
import { calculatePriceForListing, getVatLabelForListing } from '../utils/vatUtils';
import { getVendorProfileUrl } from '../utils/vendorUrl';
import { MapPin, Tag, Star, Building2, Calendar, ArrowRight, CheckCircle, X, ChevronLeft, ChevronRight } from 'lucide-react';
import DateRangeCalendar from './DateRangeCalendar';
import BrandedLoader from './BrandedLoader';
import StarRating from './StarRating';
import { usePageTitle } from '../hooks/usePageTitle';

import { getIdFromSlug } from '../lib/utils';

type Booking = {
  start_date: string;
  end_date: string;
};

type AvailabilityBlock = {
  start_date: string;
  end_date: string;
};

export default function ListingDetail() {
  const { listingId: paramId, slug } = useParams<{ listingId: string; slug: string }>();
  const listingId = paramId || (slug ? getIdFromSlug(slug) : undefined);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { vatPreference } = useVat();

  const [listing, setListing] = useState<Listing | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [blocks, setBlocks] = useState<AvailabilityBlock[]>([]);
  const [businessHours, setBusinessHours] = useState<Record<string, { open: boolean; start: string; end: string }> | null>(null);
  const [businessClosures, setBusinessClosures] = useState<{ start_date: string; end_date: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    if (listingId) {
      console.log('Fetching listing with ID:', listingId);
      fetchListing();
      fetchBookingsAndBlocks();
    } else {
      console.error('No listingId in URL params');
    }
  }, [listingId]);

  useEffect(() => {
    if (listing?.owner_id) {
      fetchBusinessHoursAndClosures();
    }
  }, [listing?.owner_id]);

  // Set page title based on listing
  usePageTitle(listing?.title, [listing?.title]);

  const fetchListing = async () => {
    try {
      setLoading(true);
      if (!listingId) {
        console.error('No listing ID provided');
        setLoading(false);
        return;
      }

      // First try without filters to see if the listing exists
      let query = supabase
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
          minimum_lead_time_days,
          status,
          is_deleted,
          created_at,
          updated_at,
          average_item_rating,
          total_item_ratings,
          owner:profiles!listings_owner_id_fkey(
            id,
            full_name,
            company_name,
            business_name,
            logo_url,
            average_vendor_rating,
            total_vendor_ratings,
            account_type,
            is_vat_registered,
            is_corporate_account,
            is_test_account
          )
        `)
        .eq('id', listingId);

      const { data, error } = await query.single();

      if (error) {
        console.error('Error fetching listing:', error);
        console.error('Error code:', error.code);
        console.error('Error message:', error.message);
        console.error('Error details:', JSON.stringify(error, null, 2));
        // Don't throw - just set listing to null
        setListing(null);
        return;
      }

      if (!data) {
        console.error('Listing not found for ID:', listingId);
        console.log('Query returned no data');
        setListing(null);
      } else {
        // Check if listing is active and not deleted
        if (data.status !== 'active' || data.is_deleted === true) {
          console.warn('Listing found but not active or deleted:', {
            id: data.id,
            status: data.status,
            is_deleted: data.is_deleted
          });
          setListing(null);
          return;
        }
        console.log('Successfully fetched listing:', data.id, data.title);
        console.log('Owner data:', data.owner);
        // Cast data to Listing type since we know it matches the shape but TS is picky about optional fields vs missing fields in select
        setListing(data as unknown as Listing);
        setCurrentImageIndex(0); // Reset image index when listing changes
      }
    } catch (err) {
      console.error('Error fetching listing:', err);
      console.error('Error stack:', err instanceof Error ? err.stack : 'No stack trace');
      setListing(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchBookingsAndBlocks = async () => {
    try {
      const { data: bookingData } = await supabase
        .from('bookings')
        .select('start_date, end_date')
        .eq('listing_id', listingId)
        .in('status', ['confirmed', 'active']);

      const { data: blockData } = await supabase
        .from('availability_blocks')
        .select('start_date, end_date')
        .eq('listing_id', listingId);

      setBookings(bookingData || []);
      setBlocks(blockData || []);
    } catch (err) {
      console.error('Error fetching bookings/blocks:', err);
    }
  };

  const fetchBusinessHoursAndClosures = async () => {
    if (!listing?.owner_id) return;

    try {
      // Fetch vendor profile with business hours
      const { data: profileData } = await supabase
        .from('profiles')
        .select('business_hours')
        .eq('id', listing.owner_id)
        .single();

      if (profileData?.business_hours) {
        try {
          const hours = typeof profileData.business_hours === 'string' 
            ? JSON.parse(profileData.business_hours) 
            : profileData.business_hours;
          setBusinessHours(hours);
        } catch (e) {
          console.error('Error parsing business hours:', e);
        }
      }

      // Fetch business closures
      const { data: closuresData } = await supabase
        .from('business_closures')
        .select('start_date, end_date')
        .eq('vendor_id', listing.owner_id);

      if (closuresData) {
        setBusinessClosures(closuresData);
      }
    } catch (err) {
      console.error('Error fetching business hours/closures:', err);
    }
  };

  // Generate unavailable dates from business hours (closed days)
  const getClosedDaysFromBusinessHours = (): AvailabilityBlock[] => {
    if (!businessHours) return [];

    const closedDays: AvailabilityBlock[] = [];
    // JavaScript getDay(): 0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday
    // Map to business hours keys: 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'
    const dayNames: Record<number, string> = {
      0: 'sunday',
      1: 'monday',
      2: 'tuesday',
      3: 'wednesday',
      4: 'thursday',
      5: 'friday',
      6: 'saturday',
    };
    
    // Helper to format date as YYYY-MM-DD in local timezone (not UTC)
    const formatLocalDate = (date: Date): string => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    
    // Generate dates for the next 2 years (730 days) to cover most booking scenarios
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    for (let i = 0; i < 730; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      // Ensure we're working with local midnight to avoid timezone issues
      date.setHours(0, 0, 0, 0);
      
      // date.getDay() returns 0-6 where 0=Sunday, 1=Monday, etc.
      const jsDayIndex = date.getDay();
      const dayName = dayNames[jsDayIndex];
      const hours = businessHours[dayName];

      if (!hours || !hours.open) {
        // This day is closed - add it as a single-day block
        // Use local date format to avoid timezone shifts
        const dateStr = formatLocalDate(date);
        closedDays.push({
          start_date: dateStr,
          end_date: dateStr,
        });
      }
    }

    return closedDays;
  };

  const calculateTotal = () => {
    if (!startDate || !endDate || !listing?.daily_rate) return 0;

    const msDiff = endDate.getTime() - startDate.getTime();
    const totalDays = Math.floor(msDiff / (1000 * 60 * 60 * 24)) + 1;

    // Calculate total using VAT-adjusted daily rate based on listing owner's VAT status
    const dailyRateDisplay = calculatePriceForListing(listing.daily_rate, listing.owner as any, vatPreference);
    return totalDays > 0 ? totalDays * dailyRateDisplay : 0;
  };

  const formatPrice = (price: number | string | null | undefined, decimals: number = 0): string => {
    if (price === null || price === undefined) return '0';
    const numPrice = typeof price === 'string' ? parseFloat(price.replace(/,/g, '')) : price;
    if (isNaN(numPrice)) return '0';
    // Format with specified decimal places
    const formatted = numPrice.toFixed(decimals);
    const parts = formatted.split('.');
    const integerPart = parseInt(parts[0], 10).toLocaleString('en-GB');
    return parts.length > 1 && decimals > 0 ? `${integerPart}.${parts[1]}` : integerPart;
  };

  if (loading) {
    return (
      <>
        <BrandedLoader show={true} message="Loading listing details..." />
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100" />
      </>
    );
  }

  if (!listing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Listing not found</h2>
          <p className="text-slate-600 mb-6">The listing you're looking for doesn't exist or has been removed.</p>
          <button
            onClick={() => navigate('/listings')}
            className="px-6 py-3 bg-teal-600 text-white rounded-lg font-semibold hover:bg-teal-700 transition-colors"
          >
            Browse Listings
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
        {/* Title Section with Vendor Box */}
        <div className="mb-6 md:mb-8 grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
          <div className="lg:col-span-2 order-2 lg:order-1">
            <div className="flex flex-row items-start justify-between gap-3 md:gap-4 mb-2 md:mb-4">
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight">{listing.title}</h1>
                <div className="flex flex-col gap-1.5 mt-1 md:mt-2">
                  <div className="flex items-center gap-2 text-slate-600">
                    <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-teal-600 flex-shrink-0" />
                    <span className="font-medium text-sm sm:text-base">{listing.location}</span>
                  </div>
                  {listing.category && (
                    <div className="flex items-center gap-2 text-slate-500" style={{ opacity: 0.8 }}>
                      <Tag className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 flex-shrink-0" />
                      <span className="text-xs sm:text-sm font-medium capitalize">{listing.category}</span>
                    </div>
                  )}
                </div>
              </div>
              {/* Prominent Price Display */}
              <div className="flex flex-col items-end">
                <div className="bg-gradient-to-br from-teal-50 to-cyan-50 border-2 border-teal-200 rounded-xl px-4 sm:px-5 py-3 shadow-md w-auto flex-shrink-0">
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl sm:text-3xl md:text-4xl font-bold text-teal-700">£{formatPrice(calculatePriceForListing(listing.daily_rate, listing.owner as any, vatPreference))}</span>
                    <span className="text-sm sm:text-base md:text-lg text-teal-600 font-medium">/day <span className="text-xs text-teal-500">{getVatLabelForListing(listing.owner as any, vatPreference)}</span></span>
                  </div>
                </div>
                {listing.average_item_rating != null && listing.average_item_rating > 0 && listing.total_item_ratings != null && listing.total_item_ratings > 0 && (
                  <div className="mt-3">
                    <StarRating
                      rating={listing.average_item_rating}
                      totalRatings={listing.total_item_ratings}
                      size="md"
                      subtle={true}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Vendor Details Box - Top Right (Desktop only) */}
          {listing.owner ? (
            <div className="hidden lg:block bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-lg hover:shadow-xl transition-shadow h-fit order-1 lg:order-2">
              <div className="flex items-center gap-3 mb-3">
                {listing.owner.logo_url ? (
                  <img
                    src={listing.owner.logo_url}
                    alt={listing.owner.company_name || listing.owner.business_name || listing.owner.full_name || 'Vendor'}
                    className="w-14 h-14 rounded-full object-cover border-2 border-teal-100 flex-shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-full flex items-center justify-center flex-shrink-0">
                    <Building2 className="w-7 h-7 text-white" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-slate-900 truncate mb-1">
                    {listing.owner.company_name || listing.owner.business_name || listing.owner.full_name || 'Vendor'}
                  </h3>
                  {listing.owner.average_vendor_rating != null && listing.owner.average_vendor_rating > 0 && listing.owner.total_vendor_ratings != null && listing.owner.total_vendor_ratings > 0 && (
                    <div>
                      <StarRating
                        rating={listing.owner.average_vendor_rating}
                        totalRatings={listing.owner.total_vendor_ratings}
                        size="sm"
                        subtle={true}
                        bold={false}
                      />
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={() => navigate(listing.owner?.slug ? `/vendor/${listing.owner.slug}` : (listing.owner ? getVendorProfileUrl({
                  id: listing.owner.id || listing.owner_id,
                  business_name: listing.owner.business_name,
                  company_name: listing.owner.company_name,
                  full_name: listing.owner.full_name,
                  slug: listing.owner.slug
                }) : `/vendor/${listing.owner_id}`))}
                className="w-full px-3 py-2 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-teal-700 hover:to-cyan-700 transition-all shadow-md hover:shadow-lg transform hover:scale-105 flex items-center justify-center gap-2 text-sm"
              >
                View Profile
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : listing.owner_id ? (
            <div className="hidden lg:block bg-white border border-slate-200 rounded-2xl p-4 shadow-lg hover:shadow-xl transition-shadow h-fit">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-14 h-14 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-full flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-7 h-7 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-slate-900">
                    {user ? 'Vendor' : 'Log In To View Vendor'}
                  </h3>
                </div>
              </div>
              {user ? (
                <button
                  onClick={() => navigate(listing.owner?.slug ? `/vendor/${listing.owner.slug}` : `/vendor/${listing.owner_id}`)}
                  className="w-full px-3 py-2 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-teal-700 hover:to-cyan-700 transition-all shadow-md hover:shadow-lg transform hover:scale-105 flex items-center justify-center gap-2 text-sm"
                >
                  View Profile
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => navigate('/signin')}
                  className="w-full px-3 py-2 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-teal-700 hover:to-cyan-700 transition-all shadow-md hover:shadow-lg transform hover:scale-105 flex items-center justify-center gap-2 text-sm"
                >
                  Log In
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : null}
        </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">

        {/* LEFT SIDE */}
        <div className="lg:col-span-2">

          {/* Image Carousel */}
          {listing.images && listing.images.length > 0 ? (
            <div className="rounded-xl md:rounded-2xl overflow-hidden shadow-xl border-2 md:border-4 border-white relative group">
              {/* Test Account Ribbon */}
              {listing.owner?.is_test_account && (
                <div className="absolute top-0 right-0 bg-red-600 text-white px-4 py-2 text-xs font-bold shadow-lg transform rotate-12 origin-top-right z-30">
                  TEST LISTING
                </div>
              )}
              {/* Desktop Navigation Arrows */}
              {listing.images.length > 1 && (
                <>
                  <button
                    onClick={() => setCurrentImageIndex((prev) => (prev === 0 ? listing.images!.length - 1 : prev - 1))}
                    className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 bg-white/90 hover:bg-white text-slate-900 p-2 rounded-full shadow-lg transition-all opacity-0 group-hover:opacity-100"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <button
                    onClick={() => setCurrentImageIndex((prev) => (prev === listing.images!.length - 1 ? 0 : prev + 1))}
                    className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 bg-white/90 hover:bg-white text-slate-900 p-2 rounded-full shadow-lg transition-all opacity-0 group-hover:opacity-100"
                    aria-label="Next image"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </button>
                </>
              )}
              
              {/* Mobile Scrollable Container */}
              <div className="md:hidden overflow-x-auto snap-x snap-mandatory scrollbar-hide flex" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}>
                {listing.images.map((image, index) => (
                  <div key={index} className="relative w-full h-[280px] sm:h-[350px] flex-shrink-0 snap-center">
                    {listing.owner?.is_test_account && (
                      <div className="absolute top-0 right-0 bg-red-600 text-white px-3 py-1 text-xs font-bold shadow-lg transform rotate-12 origin-top-right z-10">
                        TEST LISTING
                      </div>
                    )}
                    <img
                      src={image || '/placeholder.jpg'}
                      alt={`${listing.title} - Image ${index + 1}`}
                      className="w-full h-full object-contain"
                      style={{ imageRendering: 'auto' }}
                    />
                  </div>
                ))}
              </div>
              
              {/* Desktop Single Image Display */}
              <div className="hidden md:flex relative bg-gray-100 items-center justify-center aspect-square w-full max-w-[500px] mx-auto overflow-hidden rounded-xl border-2 border-slate-100">
                <img
                  src={listing.images[currentImageIndex] || '/placeholder.jpg'}
                  alt={listing.title}
                  className="max-w-full max-h-full w-auto h-auto object-contain transition-transform group-hover:scale-105 duration-500"
                  style={{ imageRendering: 'auto' }}
                />
              </div>
              
              {/* Image Indicators */}
              {listing.images.length > 1 && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex gap-2">
                  {listing.images.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => setCurrentImageIndex(index)}
                      className={`hidden md:block w-2 h-2 rounded-full transition-all ${
                        index === currentImageIndex ? 'bg-white w-8' : 'bg-white/50'
                      }`}
                      aria-label={`Go to image ${index + 1}`}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl md:rounded-2xl overflow-hidden shadow-xl border-2 md:border-4 border-white relative group">
              {listing.owner?.is_test_account && (
                <div className="absolute top-0 right-0 bg-red-600 text-white px-4 py-2 text-xs font-bold shadow-lg transform rotate-12 origin-top-right z-30">
                  TEST LISTING
                </div>
              )}
              <img
                src="/placeholder.jpg"
                alt={listing.title}
                className="w-full h-[280px] sm:h-[350px] md:h-[420px] object-contain md:object-cover"
              />
            </div>
          )}

          {/* Vendor Details Box - Mobile (below photos) */}
          {listing.owner ? (
            <div className="lg:hidden bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-lg mb-6 mt-6">
              <div className="flex items-center gap-3 mb-3">
                {listing.owner.logo_url ? (
                  <img
                    src={listing.owner.logo_url}
                    alt={listing.owner.company_name || listing.owner.business_name || listing.owner.full_name || 'Vendor'}
                    className="w-14 h-14 rounded-full object-cover border-2 border-teal-100 flex-shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-full flex items-center justify-center flex-shrink-0">
                    <Building2 className="w-7 h-7 text-white" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-slate-900 truncate mb-1">
                    {listing.owner.company_name || listing.owner.business_name || listing.owner.full_name || 'Vendor'}
                  </h3>
                  {listing.owner.average_vendor_rating != null && listing.owner.average_vendor_rating > 0 && listing.owner.total_vendor_ratings != null && listing.owner.total_vendor_ratings > 0 && (
                    <div>
                      <StarRating
                        rating={listing.owner.average_vendor_rating}
                        totalRatings={listing.owner.total_vendor_ratings}
                        size="sm"
                        subtle={true}
                        bold={false}
                      />
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={() => navigate(listing.owner?.slug ? `/vendor/${listing.owner.slug}` : (listing.owner ? getVendorProfileUrl({
                  id: listing.owner.id || listing.owner_id,
                  business_name: listing.owner.business_name,
                  company_name: listing.owner.company_name,
                  full_name: listing.owner.full_name,
                  slug: listing.owner.slug
                }) : `/vendor/${listing.owner_id}`))}
                className="w-full px-3 py-2 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-teal-700 hover:to-cyan-700 transition-all shadow-md hover:shadow-lg transform hover:scale-105 flex items-center justify-center gap-2 text-sm"
              >
                View Profile
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : listing.owner_id ? (
            <div className="lg:hidden bg-white border border-slate-200 rounded-2xl p-4 shadow-lg mb-6 mt-6">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-14 h-14 bg-gradient-to-br from-teal-500 to-cyan-500 rounded-full flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-7 h-7 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-slate-900">
                    {user ? 'Vendor' : 'Log In To View Vendor'}
                  </h3>
                </div>
              </div>
              {user ? (
                <button
                  onClick={() => navigate(listing.owner?.slug ? `/vendor/${listing.owner.slug}` : `/vendor/${listing.owner_id}`)}
                  className="w-full px-3 py-2 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-teal-700 hover:to-cyan-700 transition-all shadow-md hover:shadow-lg transform hover:scale-105 flex items-center justify-center gap-2 text-sm"
                >
                  View Profile
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => navigate('/signin')}
                  className="w-full px-3 py-2 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-teal-700 hover:to-cyan-700 transition-all shadow-md hover:shadow-lg transform hover:scale-105 flex items-center justify-center gap-2 text-sm"
                >
                  Log In
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : null}

          {/* DESCRIPTION CARD */}
          <div className="mt-6 md:mt-8 bg-white border border-slate-200 rounded-xl md:rounded-2xl p-4 sm:p-6 md:p-8 shadow-lg">
            <div className="flex items-center gap-3 mb-4 md:mb-6">
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-purple-500 to-teal-500 rounded-lg flex items-center justify-center">
                <Tag className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Description</h2>
            </div>
            <p className="text-slate-700 leading-relaxed text-base sm:text-lg mb-6 md:mb-8">{listing.description}</p>

          </div>

          {/* DVLA Vehicle Details Box */}
          {listing.specifications && listing.specifications.dvla && (
            <div className="mt-8 bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-lg">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-500 rounded-lg flex items-center justify-center">
                  <Tag className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900">Vehicle Details</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {listing.specifications.dvla.make && (
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Make</p>
                    <p className="font-semibold text-slate-900">{listing.specifications.dvla.make}</p>
                  </div>
                )}
                {listing.specifications.dvla.model && (
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Model</p>
                    <p className="font-semibold text-slate-900">{listing.specifications.dvla.model}</p>
                  </div>
                )}
                {listing.specifications.dvla.colour && (
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Color</p>
                    <p className="font-semibold text-slate-900">{listing.specifications.dvla.colour}</p>
                  </div>
                )}
                {listing.specifications.dvla.fuelType && (
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Fuel Type</p>
                    <p className="font-semibold text-slate-900">{listing.specifications.dvla.fuelType}</p>
                  </div>
                )}
                {listing.specifications.dvla.yearOfManufacture && (
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Year</p>
                    <p className="font-semibold text-slate-900">{listing.specifications.dvla.yearOfManufacture}</p>
                  </div>
                )}
                {listing.specifications.dvla.engineCapacity && (
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Engine Capacity</p>
                    <p className="font-semibold text-slate-900">{listing.specifications.dvla.engineCapacity}cc</p>
                  </div>
                )}
                {listing.specifications.dvla.co2Emissions && (
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">CO2 Emissions</p>
                    <p className="font-semibold text-slate-900">{listing.specifications.dvla.co2Emissions} g/km</p>
                  </div>
                )}
                {listing.specifications.dvla.vehicleType && (
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Vehicle Type</p>
                    <p className="font-semibold text-slate-900">{listing.specifications.dvla.vehicleType}</p>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>

        {/* RIGHT SIDE — Booking Card */}
        <div className="bg-white border border-slate-200 rounded-xl md:rounded-2xl shadow-xl p-4 sm:p-6 md:p-8 h-fit lg:sticky lg:top-8 order-3">
          <div className="flex items-center gap-3 mb-4 md:mb-6">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-lg flex items-center justify-center">
              <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Book This Item</h2>
          </div>

          <DateRangeCalendar
            bookedDates={[...bookings, ...blocks, ...businessClosures, ...getClosedDaysFromBusinessHours()]}
            minimumLeadTimeDays={listing.minimum_lead_time_days || 0}
            onDateRangeSelect={(start, end) => {
              setStartDate(start);
              setEndDate(end);
            }}
          />

          {startDate && endDate && (
            <div className="mt-6 p-4 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-slate-700">Total Cost</span>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                  <span className="text-xs text-emerald-700 font-medium">Dates Selected</span>
                </div>
              </div>
              <div className="text-3xl font-bold text-slate-900">
                £{formatPrice(calculateTotal(), 2)} ({getVatLabelForListing(listing.owner as any, vatPreference)})
              </div>
              <p className="text-xs text-slate-600 mt-1">
                {Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1} {Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1 === 1 ? 'day' : 'days'} × £{formatPrice(calculatePriceForListing(listing.daily_rate, listing.owner as any, vatPreference))}/day ({getVatLabelForListing(listing.owner as any, vatPreference)})
              </p>
            </div>
          )}

          {!startDate || !endDate ? (
            <div className="mt-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <p className="text-sm text-slate-600 text-center">
                Select dates above to see pricing
              </p>
            </div>
          ) : null}

          <button
            disabled={!startDate || !endDate}
            onClick={() =>
              navigate(
                `/checkout?listingId=${listing.id}&start=${startDate?.toISOString()}&end=${endDate?.toISOString()}`
              )
            }
            className={`w-full mt-6 px-6 py-4 rounded-xl text-lg font-semibold transition-all flex items-center justify-center gap-2 ${
              !startDate || !endDate
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-700 hover:to-teal-700 shadow-lg hover:shadow-xl transform hover:scale-105'
            }`}
          >
            {startDate && endDate ? (
              <>
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-5 h-5" />
              </>
            ) : (
              'Select Dates to Book'
            )}
          </button>
        </div>

      </div>
      </div>
    </div>
  );
}