import { useEffect, useState } from 'react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { Plus, CreditCard as Edit, Trash2, Eye, ChevronDown, ChevronUp, RotateCcw, ArrowLeft } from 'lucide-react';
import { supabase, Listing } from '../lib/supabase';
import BrandedLoader from './BrandedLoader';
import { useAuth } from '../contexts/AuthContext';

export default function MyListings() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeletedListings, setShowDeletedListings] = useState(false);
  const [listingCount, setListingCount] = useState<number | null>(null);
  const [globalCommissionSettings, setGlobalCommissionSettings] = useState<{
    effective_from: string;
    tiers: Array<{
      price_from?: number | null;
      price_to?: number | null;
      commission_rate?: number | null;
    }>;
  } | null>(null);
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const formatCommissionPct = (rate?: number | null) => {
    const pct = (rate ?? 0.10) * 100;
    const formatted = pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(2);
    return formatted.replace(/\.?0+$/, '');
  };

  const getEffectiveCommissionRate = (listing: Listing): number => {
    const DEFAULT_COMMISSION_RATE = 0.10;
    const today = new Date().toISOString().slice(0, 10);
    if (globalCommissionSettings?.effective_from && globalCommissionSettings.effective_from <= today) {
      const tiers = Array.isArray(globalCommissionSettings.tiers) ? globalCommissionSettings.tiers : [];
      for (const tier of tiers) {
        const from = typeof tier.price_from === 'number' ? tier.price_from : null;
        const to = typeof tier.price_to === 'number' ? tier.price_to : null;
        const rate = typeof tier.commission_rate === 'number' ? tier.commission_rate : null;
        if (rate == null) continue;
        if (from == null && to == null) continue;
        const lowerOk = from == null ? true : listing.daily_rate >= from;
        const upperOk = to == null ? true : listing.daily_rate <= to;
        if (lowerOk && upperOk) return rate;
      }
    }
    return (listing as any).commission_rate ?? DEFAULT_COMMISSION_RATE;
  };

  // Check if user is a vendor account (not corporate/pro/master)
  const isVendorAccount = profile && 
    profile.account_type === 'vendor' && 
    !profile.is_corporate_account && 
    !profile.is_master_admin;
  
  const hasReachedLimit = isVendorAccount && listingCount !== null && listingCount >= 10;

  const getDashboardPath = () => {
    if (!profile) return '/dashboard';
    switch (profile.account_type) {
      case 'vendor': return '/vendor/dashboard';
      case 'client': return '/client/dashboard';
      case 'corporate': return '/corporate/dashboard';
      case 'child': return '/child/dashboard';
      default: return '/dashboard';
    }
  };

  useEffect(() => {
    if (user) {
      fetchListings();
      if (isVendorAccount) {
        fetchListingCount();
      }
    }
  }, [user, isVendorAccount]);

  useEffect(() => {
    const fetchGlobalCommission = async () => {
      try {
        if (!user || !profile?.is_business) return;
        const { data, error } = await supabase
          .from('global_commission_settings')
          .select('effective_from, tiers')
          .eq('id', 1)
          .single();
        if (error) return;
        if (data) {
          setGlobalCommissionSettings({
            effective_from: data.effective_from,
            tiers: (data.tiers || []) as any[],
          });
        }
      } catch {
        // ignore
      }
    };
    fetchGlobalCommission();
  }, [user, profile?.is_business]);

  const fetchListingCount = async () => {
    try {
      const { count, error } = await supabase
        .from('listings')
        .select('*', { count: 'exact', head: true })
        .eq('owner_id', user!.id)
        .eq('is_deleted', false);
      
      if (error) {
        console.error('Error fetching listing count:', error);
      } else {
        setListingCount(count || 0);
      }
    } catch (error) {
      console.error('Error fetching listing count:', error);
    }
  };

  const fetchListings = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('owner_id', user!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setListings(data || []);
      // Update count if vendor account - only count non-deleted listings
      if (isVendorAccount && data) {
        const nonDeletedCount = data.filter(l => !l.is_deleted).length;
        setListingCount(nonDeletedCount);
      }
    } catch (error) {
      console.error('Error fetching listings:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteListing = async (id: string) => {
    if (!confirm('Are you sure you want to delete this listing? It will be moved to Deleted Listings.')) return;
    try {
      const { data: existingBookings, error: bookingError } = await supabase
        .from('bookings')
        .select('id, status')
        .eq('listing_id', id)
        .in('status', ['pending', 'confirmed', 'active']);
      if (bookingError) throw bookingError;
      if (existingBookings && existingBookings.length > 0) {
        alert(
          'Cannot delete this listing. There are active or upcoming bookings associated with it. ' +
          'Please contact support for assistance with canceling bookings before deleting this listing.'
        );
        return;
      }
      const { error } = await supabase
        .from('listings')
        .update({ is_deleted: true, deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      fetchListings();
    } catch (error) {
      console.error('Error deleting listing:', error);
      alert('Failed to delete listing');
    }
  };

  const restoreListing = async (id: string) => {
    try {
      const { error } = await supabase
        .from('listings')
        .update({ is_deleted: false, deleted_at: null })
        .eq('id', id);
      if (error) throw error;
      fetchListings();
    } catch (error) {
      console.error('Error restoring listing:', error);
      alert('Failed to restore listing');
    }
  };

  if (loading) {
    return (
      <>
        <BrandedLoader show={true} message="Loading listings..." />
        <div className="min-h-screen bg-slate-50" />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <div className="mb-6">
          <button
            onClick={() => navigate(getDashboardPath())}
            className="flex items-center space-x-2 text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Back to Dash</span>
          </button>
        </div>

        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">My Listings</h1>
            <p className="text-slate-600 mt-1">Manage your equipment and vehicles</p>
          </div>
          <div className="relative group">
            <button
              onClick={() => {
                if (!hasReachedLimit) {
                  navigate('create');
                }
              }}
              disabled={hasReachedLimit}
              className={`flex items-center space-x-2 px-6 py-3 rounded-lg font-semibold transition-colors ${
                hasReachedLimit
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Plus className="w-5 h-5" />
              <span>New Listing</span>
            </button>
            {hasReachedLimit && (
              <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-4 py-2 bg-slate-900 text-white text-sm rounded-lg shadow-lg whitespace-nowrap z-10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                You've reached your listing limit, to add more, please upgrade. Check out the other features above
                <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                  <div className="border-4 border-transparent border-t-slate-900"></div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* No Listings */}
        {listings.filter(l => !l.is_deleted).length === 0 && listings.filter(l => l.is_deleted).length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl border border-slate-200">
            <div className="text-6xl mb-4">📦</div>
            <h2 className="text-2xl font-semibold text-slate-900 mb-2">No listings yet</h2>
            <p className="text-slate-600 mb-6">Create your first listing to start earning</p>
            <div className="relative group inline-block">
              <button
                onClick={() => {
                  if (!hasReachedLimit) {
                    navigate('create');
                  }
                }}
                disabled={hasReachedLimit}
                className={`inline-flex items-center space-x-2 px-6 py-3 rounded-lg font-semibold transition-colors ${
                  hasReachedLimit
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                <Plus className="w-5 h-5" />
                <span>Create Listing</span>
              </button>
              {hasReachedLimit && (
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-4 py-2 bg-slate-900 text-white text-sm rounded-lg shadow-lg whitespace-nowrap z-10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  You've reached your listing limit, to add more, please upgrade. Check out the other features above
                  <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1">
                    <div className="border-4 border-transparent border-t-slate-900"></div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Active Listings */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {listings.filter(l => !l.is_deleted).map(listing => (
                <div key={listing.id} className="bg-white rounded-xl overflow-hidden shadow-sm border border-slate-200">
                  <div className="relative h-48">
                    <img
                      src={listing.images?.[0] || 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=800&h=600&fit=crop'}
                      alt={listing.title}
                      className="w-full h-full object-cover"
                    />
                    <div
                      className={`absolute top-3 left-3 px-3 py-1 rounded-full text-sm font-medium ${
                        listing.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {listing.status}
                    </div>
                    <div className="absolute top-3 right-3 group">
                      <div
                        className="px-3 py-1 rounded-full text-sm font-semibold bg-white/95 border border-slate-200 text-slate-900 shadow-sm z-10 cursor-help"
                      >
                        {formatCommissionPct(getEffectiveCommissionRate(listing))}%
                      </div>
                      <div className="absolute bottom-full right-0 mb-2 px-4 py-2 bg-slate-900 text-white text-sm rounded-lg shadow-lg whitespace-nowrap z-20 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                        This is the commission paid to Hyro
                        <div className="absolute top-full right-4 -mt-1">
                          <div className="border-4 border-transparent border-t-slate-900"></div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4">
                    <h3 className="text-lg font-semibold text-slate-900 mb-2">
                      {listing.title}
                      {listing.registration_number && (
                        <span className="text-sm text-slate-500 font-normal ml-2">
                          ({listing.registration_number})
                        </span>
                      )}
                    </h3>
                    <p className="text-slate-600 text-sm mb-3 line-clamp-2">{listing.description}</p>
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-2xl font-bold text-slate-900">
                        £{listing.daily_rate}<span className="text-sm text-slate-600 font-normal">/day <span className="text-xs">incl. VAT</span></span>
                      </span>
                      <span className="text-sm text-slate-600">{listing.category}</span>
                    </div>

                    <div className="flex space-x-2">
                      <button
                        onClick={() => navigate(`${listing.id}`)}
                        className="flex items-center justify-center px-4 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors"
                        title="View listing"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {/* ✅ FIXED EDIT BUTTON */}
                      <button
                        onClick={() => navigate(`/listings/${listing.id}/edit`)}
                        className="flex-1 flex items-center justify-center space-x-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
                      >
                        <Edit className="w-4 h-4" />
                        <span>Edit</span>
                      </button>

                      <button
                        onClick={() => deleteListing(listing.id)}
                        className="flex items-center justify-center px-4 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
                        title="Delete listing"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Deleted Listings */}
            {listings.filter(l => l.is_deleted).length > 0 && (
              <div className="mt-8">
                <button
                  onClick={() => setShowDeletedListings(!showDeletedListings)}
                  className="w-full flex items-center justify-between bg-white rounded-xl border border-slate-200 p-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Trash2 className="w-5 h-5 text-slate-600" />
                    <h2 className="text-lg font-semibold text-slate-900">
                      Deleted Listings ({listings.filter(l => l.is_deleted).length})
                    </h2>
                  </div>
                  {showDeletedListings ? (
                    <ChevronUp className="w-5 h-5 text-slate-600" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-600" />
                  )}
                </button>

                {showDeletedListings && (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {listings.filter(l => l.is_deleted).map(listing => (
                      <div key={listing.id} className="bg-white rounded-xl overflow-hidden shadow-sm border border-slate-200 opacity-75">
                        <div className="relative h-48">
                          <img
                            src={listing.images?.[0] || 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=800&h=600&fit=crop'}
                            alt={listing.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-3 left-3 px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-700">
                            Deleted
                          </div>
                          <div className="absolute top-3 right-3 group">
                            <div
                              className="px-3 py-1 rounded-full text-sm font-semibold bg-white/95 border border-slate-200 text-slate-900 shadow-sm z-10 cursor-help"
                            >
                              {formatCommissionPct(getEffectiveCommissionRate(listing))}%
                            </div>
                            <div className="absolute bottom-full right-0 mb-2 px-4 py-2 bg-slate-900 text-white text-sm rounded-lg shadow-lg whitespace-nowrap z-20 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                              This is the commission paid to Hyro
                              <div className="absolute top-full right-4 -mt-1">
                                <div className="border-4 border-transparent border-t-slate-900"></div>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="p-4">
                          <h3 className="text-lg font-semibold text-slate-900 mb-2">
                            {listing.title}
                            {listing.registration_number && (
                              <span className="text-sm text-slate-500 font-normal ml-2">
                                ({listing.registration_number})
                              </span>
                            )}
                          </h3>
                          <p className="text-slate-600 text-sm mb-3 line-clamp-2">{listing.description}</p>
                          <div className="flex items-center justify-between mb-4">
                            <span className="text-2xl font-bold text-slate-900">
                              £{listing.daily_rate}<span className="text-sm text-slate-600 font-normal">/day <span className="text-xs">incl. VAT</span></span>
                            </span>
                            <span className="text-sm text-slate-600">{listing.category}</span>
                          </div>

                          <div className="flex space-x-2">

                            {/* ✅ FIXED EDIT BUTTON (DELETED LISTINGS) */}
                            <button
                              onClick={() => navigate(`/listings/${listing.id}/edit`)}
                              className="flex-1 flex items-center justify-center space-x-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
                            >
                              <Edit className="w-4 h-4" />
                              <span>Edit</span>
                            </button>

                            <button
                              onClick={() => restoreListing(listing.id)}
                              className="flex-1 flex items-center justify-center space-x-2 px-4 py-2 bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors"
                            >
                              <RotateCcw className="w-4 h-4" />
                              <span>Restore</span>
                            </button>

                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Outlet for modal routes */}
        <Outlet />
      </div>
    </div>
  );
}