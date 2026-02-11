import { useState, useEffect } from 'react';
import { Tag, Plus, Search, Edit, Trash2, Save, X, Calendar, DollarSign, Users, Percent } from 'lucide-react';
import { supabase } from '../lib/supabase';

type DiscountCode = {
  id: string;
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_value?: number;
  max_uses?: number;
  uses_count: number;
  valid_from: string;
  valid_until?: string;
  vendor_ids?: string[];
  is_active: boolean;
  created_at: string;
};

type Vendor = {
  id: string;
  full_name: string;
  business_name?: string;
  email: string;
};

export default function DiscountCodeManager() {
  const [discountCodes, setDiscountCodes] = useState<DiscountCode[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingCode, setEditingCode] = useState<DiscountCode | null>(null);
  const [vendorSearchQuery, setVendorSearchQuery] = useState('');

  const [formData, setFormData] = useState({
    code: '',
    description: '',
    discount_type: 'percentage' as 'percentage' | 'fixed',
    discount_value: '',
    min_order_value: '',
    max_uses: '',
    valid_from: new Date().toISOString().split('T')[0],
    valid_until: '',
    vendor_ids: [] as string[],
    is_active: true,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [codesRes, vendorsRes] = await Promise.all([
        supabase
          .from('discount_codes')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('id, full_name, business_name, email')
          .eq('account_type', 'vendor')
          .order('full_name'),
      ]);

      if (codesRes.error) throw codesRes.error;
      if (vendorsRes.error) throw vendorsRes.error;

      setDiscountCodes(codesRes.data || []);
      setVendors(vendorsRes.data || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        code: formData.code.toUpperCase(),
        description: formData.description,
        discount_type: formData.discount_type,
        discount_value: parseFloat(formData.discount_value),
        min_order_value: formData.min_order_value ? parseFloat(formData.min_order_value) : null,
        max_uses: formData.max_uses ? parseInt(formData.max_uses) : null,
        valid_from: new Date(formData.valid_from).toISOString(),
        valid_until: formData.valid_until ? new Date(formData.valid_until).toISOString() : null,
        vendor_ids: formData.vendor_ids.length > 0 ? formData.vendor_ids : null,
        is_active: formData.is_active,
      };

      let error;
      if (editingCode) {
        ({ error } = await supabase
          .from('discount_codes')
          .update(payload)
          .eq('id', editingCode.id));
      } else {
        ({ error } = await supabase
          .from('discount_codes')
          .insert(payload));
      }

      if (error) throw error;

      alert(editingCode ? 'Discount code updated successfully' : 'Discount code created successfully');
      setShowCreateModal(false);
      setEditingCode(null);
      resetForm();
      fetchData();
    } catch (error: any) {
      console.error('Error saving discount code:', error);
      alert(`Failed to save discount code: ${error.message}`);
    }
  };

  const handleEdit = (code: DiscountCode) => {
    setEditingCode(code);
    setFormData({
      code: code.code,
      description: code.description,
      discount_type: code.discount_type,
      discount_value: code.discount_value.toString(),
      min_order_value: code.min_order_value?.toString() || '',
      max_uses: code.max_uses?.toString() || '',
      valid_from: new Date(code.valid_from).toISOString().split('T')[0],
      valid_until: code.valid_until ? new Date(code.valid_until).toISOString().split('T')[0] : '',
      vendor_ids: code.vendor_ids || [],
      is_active: code.is_active,
    });
    setShowCreateModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this discount code?')) return;

    try {
      const { error } = await supabase
        .from('discount_codes')
        .delete()
        .eq('id', id);

      if (error) throw error;

      alert('Discount code deleted successfully');
      fetchData();
    } catch (error) {
      console.error('Error deleting discount code:', error);
      alert('Failed to delete discount code');
    }
  };

  const resetForm = () => {
    setFormData({
      code: '',
      description: '',
      discount_type: 'percentage',
      discount_value: '',
      min_order_value: '',
      max_uses: '',
      valid_from: new Date().toISOString().split('T')[0],
      valid_until: '',
      vendor_ids: [],
      is_active: true,
    });
    setVendorSearchQuery('');
  };

  const toggleVendor = (vendorId: string) => {
    setFormData(prev => ({
      ...prev,
      vendor_ids: prev.vendor_ids.includes(vendorId)
        ? prev.vendor_ids.filter(id => id !== vendorId)
        : [...prev.vendor_ids, vendorId],
    }));
  };

  const getFilteredCodes = () => {
    if (!searchQuery) return discountCodes;
    const query = searchQuery.toLowerCase();
    return discountCodes.filter(code =>
      code.code.toLowerCase().includes(query) ||
      code.description.toLowerCase().includes(query)
    );
  };

  const getFilteredVendors = () => {
    if (!vendorSearchQuery) return vendors;
    const query = vendorSearchQuery.toLowerCase();
    return vendors.filter(vendor =>
      vendor.full_name?.toLowerCase().includes(query) ||
      vendor.business_name?.toLowerCase().includes(query) ||
      vendor.email?.toLowerCase().includes(query)
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Discount Codes</h2>
          <p className="text-slate-600">Manage promotional discount codes</p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowCreateModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Create Code
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Search discount codes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <p className="text-slate-600">Loading discount codes...</p>
        </div>
      ) : getFilteredCodes().length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl shadow-sm">
          <Tag className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">No discount codes found</h3>
          <p className="text-slate-600">Create your first discount code to get started</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {getFilteredCodes().map((code) => (
            <div key={code.id} className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <code className="text-xl font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded">
                      {code.code}
                    </code>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      code.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {code.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-slate-700 mb-3">{code.description}</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <span className="text-slate-500">Discount:</span>
                      <p className="font-medium text-slate-900">
                        {code.discount_type === 'percentage'
                          ? `${code.discount_value}%`
                          : `£${code.discount_value}`}
                      </p>
                    </div>
                    {code.min_order_value && (
                      <div>
                        <span className="text-slate-500">Min Order:</span>
                        <p className="font-medium text-slate-900">£{code.min_order_value}</p>
                      </div>
                    )}
                    {code.max_uses && (
                      <div>
                        <span className="text-slate-500">Uses:</span>
                        <p className="font-medium text-slate-900">
                          {code.uses_count} / {code.max_uses}
                        </p>
                      </div>
                    )}
                    <div>
                      <span className="text-slate-500">Valid Until:</span>
                      <p className="font-medium text-slate-900">
                        {code.valid_until
                          ? new Date(code.valid_until).toLocaleDateString()
                          : 'No expiry'}
                      </p>
                    </div>
                  </div>
                  {code.vendor_ids && code.vendor_ids.length > 0 && (
                    <p className="text-xs text-blue-600 mt-2">
                      Restricted to {code.vendor_ids.length} specific vendor(s)
                    </p>
                  )}
                  {!code.vendor_ids && (
                    <p className="text-xs text-green-600 mt-2">
                      Valid for all vendors
                    </p>
                  )}
                </div>
                <div className="flex gap-2 ml-4">
                  <button
                    onClick={() => handleEdit(code)}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    <Edit className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => handleDelete(code.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-slate-900">
                {editingCode ? 'Edit Discount Code' : 'Create Discount Code'}
              </h3>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setEditingCode(null);
                  resetForm();
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Code <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  placeholder="SAVE20"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Save 20% on all bookings"
                  rows={2}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Discount Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.discount_type}
                    onChange={(e) => setFormData({ ...formData, discount_type: e.target.value as 'percentage' | 'fixed' })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (£)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Discount Value <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={formData.discount_value}
                    onChange={(e) => setFormData({ ...formData, discount_value: e.target.value })}
                    placeholder={formData.discount_type === 'percentage' ? '20' : '50'}
                    min="0"
                    step="0.01"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Min Order Value (£)
                  </label>
                  <input
                    type="number"
                    value={formData.min_order_value}
                    onChange={(e) => setFormData({ ...formData, min_order_value: e.target.value })}
                    placeholder="0"
                    min="0"
                    step="0.01"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Max Uses
                  </label>
                  <input
                    type="number"
                    value={formData.max_uses}
                    onChange={(e) => setFormData({ ...formData, max_uses: e.target.value })}
                    placeholder="Unlimited"
                    min="1"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Valid From <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.valid_from}
                    onChange={(e) => setFormData({ ...formData, valid_from: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Valid Until
                  </label>
                  <input
                    type="date"
                    value={formData.valid_until}
                    onChange={(e) => setFormData({ ...formData, valid_until: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Vendor Restrictions
                </label>
                <p className="text-xs text-slate-500 mb-2">
                  Leave empty to apply to all vendors, or select specific vendors
                </p>
                <div className="border border-slate-300 rounded-lg p-4 max-h-48 overflow-y-auto">
                  <div className="mb-3">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search vendors..."
                        value={vendorSearchQuery}
                        onChange={(e) => setVendorSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    {getFilteredVendors().map((vendor) => (
                      <label key={vendor.id} className="flex items-center gap-2 cursor-pointer hover:bg-slate-50 p-2 rounded">
                        <input
                          type="checkbox"
                          checked={formData.vendor_ids.includes(vendor.id)}
                          onChange={() => toggleVendor(vendor.id)}
                          className="rounded border-slate-300"
                        />
                        <span className="text-sm text-slate-900">
                          {vendor.business_name || vendor.full_name} ({vendor.email})
                        </span>
                      </label>
                    ))}
                  </div>
                  {formData.vendor_ids.length > 0 && (
                    <p className="text-xs text-blue-600 mt-3">
                      {formData.vendor_ids.length} vendor(s) selected
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <label htmlFor="is_active" className="text-sm font-medium text-slate-700">
                  Active (code can be used)
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setEditingCode(null);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={!formData.code || !formData.description || !formData.discount_value}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  {editingCode ? 'Update' : 'Create'} Code
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
