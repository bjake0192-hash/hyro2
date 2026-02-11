import { useState, useEffect } from 'react';
import { Search, DollarSign, Save, X, Edit2, Building2, Tag, Hash, Globe } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

type Listing = {
  id: string;
  title: string;
  category: string;
  daily_rate: number;
  commission_rate: number;
  status: string;
  owner_id: string;
  owner: {
    id: string;
    business_name?: string;
    company_name?: string;
    full_name?: string;
    email: string;
  };
};

type SearchType = 'listingId' | 'vendor' | 'category';
type CommissionSubTab = 'global' | 'specific';

type GlobalCommissionTierDraft = {
  priceFrom: string;
  priceTo: string;
  commissionPercent: string;
};

export default function CommissionManagement() {
  const { profile } = useAuth();
  const [subTab, setSubTab] = useState<CommissionSubTab>('global');

  // Global commission settings (singleton row)
  const [globalLoading, setGlobalLoading] = useState(false);
  const [globalSaving, setGlobalSaving] = useState(false);
  const [globalMessage, setGlobalMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [effectiveFrom, setEffectiveFrom] = useState<string>(new Date().toISOString().slice(0, 10));
  const [tiers, setTiers] = useState<GlobalCommissionTierDraft[]>(
    Array.from({ length: 5 }).map(() => ({ priceFrom: '', priceTo: '', commissionPercent: '' }))
  );

  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchType, setSearchType] = useState<SearchType>('listingId');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCommission, setEditCommission] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Check if user is master admin
  useEffect(() => {
    if (profile && !profile.is_master_admin) {
      setMessage({ type: 'error', text: 'Access denied: Master admin privileges required' });
    }
  }, [profile]);

  const loadGlobalCommissionSettings = async () => {
    setGlobalLoading(true);
    setGlobalMessage(null);
    try {
      const { data, error } = await supabase
        .from('global_commission_settings')
        .select('effective_from, tiers, updated_at')
        .eq('id', 1)
        .single();

      if (error) throw error;

      const loadedEffectiveFrom: string = data?.effective_from || new Date().toISOString().slice(0, 10);
      const loadedTiers: any[] = Array.isArray(data?.tiers) ? data.tiers : [];

      setEffectiveFrom(loadedEffectiveFrom);
      setTiers(
        Array.from({ length: 5 }).map((_, idx) => {
          const t = loadedTiers[idx] || {};
          const pct = typeof t.commission_rate === 'number' ? (t.commission_rate * 100) : '';
          return {
            priceFrom: t.price_from != null ? String(t.price_from) : '',
            priceTo: t.price_to != null ? String(t.price_to) : '',
            commissionPercent: pct === '' ? '' : (pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(2)).replace(/\.?0+$/, ''),
          };
        })
      );
    } catch (error: any) {
      console.error('Error loading global commission settings:', error);
      setGlobalMessage({ type: 'error', text: error.message || 'Failed to load global commission settings' });
    } finally {
      setGlobalLoading(false);
    }
  };

  useEffect(() => {
    if (profile?.is_master_admin) {
      loadGlobalCommissionSettings();
    }
  }, [profile?.is_master_admin]);

  const saveGlobalCommissionSettings = async () => {
    setGlobalSaving(true);
    setGlobalMessage(null);
    try {
      if (!effectiveFrom) {
        setGlobalMessage({ type: 'error', text: 'Please select an effective date' });
        return;
      }

      const parsedTiers = tiers.map((row) => {
        const from = row.priceFrom.trim() === '' ? null : Number(row.priceFrom);
        const to = row.priceTo.trim() === '' ? null : Number(row.priceTo);
        const pct = row.commissionPercent.trim() === '' ? null : Number(row.commissionPercent);

        if (from != null && (isNaN(from) || from < 0)) throw new Error('Price From must be a positive number (or blank)');
        if (to != null && (isNaN(to) || to < 0)) throw new Error('Price To must be a positive number (or blank)');
        if (pct != null && (isNaN(pct) || pct < 0 || pct > 100)) throw new Error('Commission % must be between 0 and 100 (or blank)');
        if (from != null && to != null && from > to) throw new Error('Price From cannot be greater than Price To');

        return {
          price_from: from,
          price_to: to,
          commission_rate: pct == null ? null : pct / 100,
        };
      });

      const { error } = await supabase
        .from('global_commission_settings')
        .update({
          effective_from: effectiveFrom,
          tiers: parsedTiers,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);

      if (error) throw error;

      setGlobalMessage({ type: 'success', text: 'Global commission settings saved' });
      await loadGlobalCommissionSettings(); // repopulate fields so they never clear after saving
    } catch (error: any) {
      console.error('Error saving global commission settings:', error);
      setGlobalMessage({ type: 'error', text: error.message || 'Failed to save global commission settings' });
    } finally {
      setGlobalSaving(false);
    }
  };

  const searchListings = async () => {
    if (!searchQuery.trim()) {
      setListings([]);
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      let query = supabase
        .from('listings')
        .select(`
          id,
          title,
          category,
          daily_rate,
          commission_rate,
          status,
          owner_id,
          owner:profiles!listings_owner_id_fkey(
            id,
            business_name,
            company_name,
            full_name,
            email
          )
        `)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(100);

      if (searchType === 'listingId') {
        // Search by exact listing ID
        query = query.eq('id', searchQuery.trim());
      } else if (searchType === 'vendor') {
        // Search by vendor (owner) - search in owner profiles
        const { data: owners } = await supabase
          .from('profiles')
          .select('id')
          .or(`business_name.ilike.%${searchQuery}%,company_name.ilike.%${searchQuery}%,full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`)
          .limit(50);

        if (owners && owners.length > 0) {
          const ownerIds = owners.map(o => o.id);
          query = query.in('owner_id', ownerIds);
        } else {
          setListings([]);
          setMessage({ type: 'error', text: 'No vendors found matching your search' });
          setLoading(false);
          return;
        }
      } else if (searchType === 'category') {
        // Search by category
        query = query.ilike('category', `%${searchQuery}%`);
      }

      const { data, error } = await query;

      if (error) throw error;

      setListings(data || []);
      
      if (data && data.length === 0) {
        setMessage({ type: 'error', text: 'No listings found matching your search criteria' });
      }
    } catch (error: any) {
      console.error('Error searching listings:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to search listings' });
      setListings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (listing: Listing) => {
    setEditingId(listing.id);
    setEditCommission((listing.commission_rate * 100).toFixed(2)); // Convert to percentage
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditCommission('');
  };

  const handleSave = async (listingId: string) => {
    const commissionValue = parseFloat(editCommission);
    
    if (isNaN(commissionValue) || commissionValue < 0 || commissionValue > 100) {
      setMessage({ type: 'error', text: 'Commission rate must be between 0 and 100' });
      return;
    }

    setSaving(true);
    setMessage(null);

    try {
      // Convert percentage to decimal (e.g., 10% -> 0.10)
      const commissionRate = commissionValue / 100;

      const { error } = await supabase
        .from('listings')
        .update({ 
          commission_rate: commissionRate,
          updated_at: new Date().toISOString()
        })
        .eq('id', listingId);

      if (error) throw error;

      // Update local state
      setListings(prev => prev.map(l => 
        l.id === listingId 
          ? { ...l, commission_rate: commissionRate }
          : l
      ));

      setEditingId(null);
      setEditCommission('');
      setMessage({ type: 'success', text: 'Commission rate updated successfully' });
    } catch (error: any) {
      console.error('Error updating commission:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to update commission rate' });
    } finally {
      setSaving(false);
    }
  };

  const handleBulkUpdate = async (newCommission: number) => {
    if (isNaN(newCommission) || newCommission < 0 || newCommission > 100) {
      setMessage({ type: 'error', text: 'Commission rate must be between 0 and 100' });
      return;
    }

    if (!confirm(`Are you sure you want to update commission rate to ${newCommission}% for all ${listings.length} displayed listings?`)) {
      return;
    }

    setSaving(true);
    setMessage(null);

    try {
      const commissionRate = newCommission / 100;
      const listingIds = listings.map(l => l.id);

      const { error } = await supabase
        .from('listings')
        .update({ 
          commission_rate: commissionRate,
          updated_at: new Date().toISOString()
        })
        .in('id', listingIds);

      if (error) throw error;

      // Update local state
      setListings(prev => prev.map(l => ({ ...l, commission_rate: commissionRate })));

      setMessage({ type: 'success', text: `Commission rate updated to ${newCommission}% for ${listings.length} listings` });
    } catch (error: any) {
      console.error('Error bulk updating commission:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to update commission rates' });
    } finally {
      setSaving(false);
    }
  };

  if (profile && !profile.is_master_admin) {
    return (
      <div className="p-6 bg-white rounded-xl shadow-sm border border-slate-200">
        <div className="text-center py-8">
          <p className="text-red-600 font-semibold">Access Denied</p>
          <p className="text-slate-600 mt-2">Master admin privileges required to manage commission rates.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-lg flex items-center justify-center">
            <DollarSign className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Commission Management</h2>
            <p className="text-sm text-slate-600">Manage global and listing-specific commission rates</p>
          </div>
        </div>

        {/* Sub tabs */}
        <div className="flex gap-2 bg-slate-50 p-1 rounded-lg mb-6 w-fit">
          <button
            onClick={() => setSubTab('global')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              subTab === 'global'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Globe className="w-4 h-4" />
            Global Commissions
          </button>
          <button
            onClick={() => setSubTab('specific')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              subTab === 'specific'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            Specific Commissions
          </button>
        </div>

        {subTab === 'global' ? (
          <div className="space-y-4">
            {globalMessage && (
              <div
                className={`p-4 rounded-lg ${
                  globalMessage.type === 'success'
                    ? 'bg-green-50 text-green-800 border border-green-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                {globalMessage.text}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-sm font-semibold text-slate-700 px-1">
              <div className="lg:col-span-3">Price From</div>
              <div className="lg:col-span-3">Price To</div>
              <div className="lg:col-span-3">Commission %</div>
              <div className="lg:col-span-3" />
            </div>

            <div className="space-y-3">
              {tiers.map((row, idx) => (
                <div key={idx} className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                  <div className="lg:col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.priceFrom}
                      onChange={(e) => setTiers(prev => prev.map((r, i) => (i === idx ? { ...r, priceFrom: e.target.value } : r)))}
                      placeholder="Price From"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      disabled={globalLoading || globalSaving}
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.priceTo}
                      onChange={(e) => setTiers(prev => prev.map((r, i) => (i === idx ? { ...r, priceTo: e.target.value } : r)))}
                      placeholder="Price To"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      disabled={globalLoading || globalSaving}
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={row.commissionPercent}
                        onChange={(e) => setTiers(prev => prev.map((r, i) => (i === idx ? { ...r, commissionPercent: e.target.value } : r)))}
                        placeholder="Commission %"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        disabled={globalLoading || globalSaving}
                      />
                      <span className="text-sm text-slate-600">%</span>
                    </div>
                  </div>
                  <div className="lg:col-span-3 text-xs text-slate-500">
                    {idx === 0 ? 'Up to 5 tiers (blank rows ignored)' : null}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-200">
              <label className="block text-sm font-semibold text-slate-700 mb-2">Effective date</label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  disabled={globalLoading || globalSaving}
                />
                <button
                  onClick={saveGlobalCommissionSettings}
                  disabled={globalLoading || globalSaving}
                  className="w-full sm:w-auto px-6 py-3 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {globalSaving ? 'Saving...' : 'Save Global Commissions'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Message Display */}
            {message && (
              <div
                className={`p-4 rounded-lg mb-4 ${
                  message.type === 'success'
                    ? 'bg-green-50 text-green-800 border border-green-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                {message.text}
              </div>
            )}

            {/* Search Controls (Specific Commissions) */}
            <div className="space-y-4 mb-6">
              <div className="flex flex-col sm:flex-row gap-3">
                {/* Search Type Selector */}
                <div className="flex gap-2 bg-slate-50 p-1 rounded-lg">
                  <button
                    onClick={() => setSearchType('listingId')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                      searchType === 'listingId'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Hash className="w-4 h-4" />
                    Listing ID
                  </button>
                  <button
                    onClick={() => setSearchType('vendor')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                      searchType === 'vendor'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building2 className="w-4 h-4" />
                    Vendor
                  </button>
                  <button
                    onClick={() => setSearchType('category')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                      searchType === 'category'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Tag className="w-4 h-4" />
                    Category
                  </button>
                </div>
              </div>

              <div className="flex gap-3">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && searchListings()}
                    placeholder={
                      searchType === 'listingId'
                        ? 'Enter listing ID (e.g., 18820ffd-a49d-4e80-8e28-c9adfd9ae6d3)'
                        : searchType === 'vendor'
                        ? 'Search by vendor name or email'
                        : 'Search by category (e.g., vehicle, construction)'
                    }
                    className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
                <button
                  onClick={searchListings}
                  disabled={loading || !searchQuery.trim()}
                  className="px-6 py-3 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {loading ? 'Searching...' : 'Search'}
                </button>
              </div>
            </div>

        {/* Bulk Update */}
        {listings.length > 0 && (
          <div className="mb-6 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-slate-700">
                Bulk update {listings.length} listing{listings.length !== 1 ? 's' : ''}:
              </span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                placeholder="Commission %"
                className="w-32 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const value = parseFloat((e.target as HTMLInputElement).value);
                    if (!isNaN(value)) {
                      handleBulkUpdate(value);
                    }
                  }
                }}
              />
              <span className="text-sm text-slate-600">%</span>
            </div>
          </div>
        )}

        {/* Results */}
        {listings.length > 0 && (
          <div className="space-y-3">
            <div className="text-sm font-semibold text-slate-700">
              Found {listings.length} listing{listings.length !== 1 ? 's' : ''}
            </div>
            <div className="space-y-2">
              {listings.map((listing) => (
                <div
                  key={listing.id}
                  className="p-4 bg-slate-50 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold text-slate-900">{listing.title}</h3>
                        <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-full">
                          {listing.category}
                        </span>
                      </div>
                      <div className="text-sm text-slate-600 space-y-1">
                        <div>
                          <span className="font-medium">Listing ID:</span>{' '}
                          <span className="font-mono text-xs">{listing.id}</span>
                        </div>
                        <div>
                          <span className="font-medium">Vendor:</span>{' '}
                          {listing.owner?.business_name || listing.owner?.company_name || listing.owner?.full_name || 'Unknown'} ({listing.owner?.email})
                        </div>
                        <div>
                          <span className="font-medium">Daily Rate:</span> £{listing.daily_rate.toFixed(2)} <span className="text-xs text-slate-500">incl. VAT</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      {editingId === listing.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={editCommission}
                            onChange={(e) => setEditCommission(e.target.value)}
                            className="w-24 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                            disabled={saving}
                          />
                          <span className="text-sm text-slate-600">%</span>
                          <button
                            onClick={() => handleSave(listing.id)}
                            disabled={saving}
                            className="p-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                            title="Save"
                          >
                            <Save className="w-4 h-4" />
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            disabled={saving}
                            className="p-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 disabled:opacity-50 transition-colors"
                            title="Cancel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="text-right">
                          <div className="text-sm text-slate-600 mb-1">Commission Rate</div>
                          <div className="text-2xl font-bold text-emerald-600">
                            {(listing.commission_rate * 100).toFixed(2)}%
                          </div>
                          <button
                            onClick={() => handleEdit(listing)}
                            className="mt-2 px-3 py-1 text-xs bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-1"
                          >
                            <Edit2 className="w-3 h-3" />
                            Edit
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && searchQuery && listings.length === 0 && !message && (
          <div className="text-center py-12 text-slate-500">
            <p>No listings found. Try a different search term.</p>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
}

