import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Loader, Save, Building, User, CreditCard, MapPin, Upload, X, Mail, Award } from 'lucide-react';
import VendorStripeOnboarding from './VendorStripeOnboarding';

type AccountSettingsProps = {
  onNavigate: (page: string) => void;
};

export default function AccountSettings({ onNavigate }: AccountSettingsProps) {
  const { profile, user } = useAuth();
  const [activeTab, setActiveTab] = useState('personal');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const [personalData, setPersonalData] = useState({
    full_name: '',
    email: '',
    phone: '',
  });

  const [businessData, setBusinessData] = useState({
    business_name: '',
    tax_id: '',
    logo_url: '',
    business_description: '',
    is_vat_registered: false,
    vat_registration_number: '',
    company_number: '',
  });
  
  // Accreditations state
  const [availableAccreditations, setAvailableAccreditations] = useState<any[]>([]);
  const [vendorAccreditations, setVendorAccreditations] = useState<any[]>([]);
  const [selectedAccreditation, setSelectedAccreditation] = useState<string>('');
  const [certificationFile, setCertificationFile] = useState<File | null>(null);
  const [uploadingCertification, setUploadingCertification] = useState(false);

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [addressData, setAddressData] = useState({
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: '',
  });

  const [payoutData, setPayoutData] = useState({
    bank_account_holder: '',
    bank_name: '',
    bank_routing_number: '',
    bank_account_number: '',
  });

  const [emailPreferences, setEmailPreferences] = useState({
    email_booking_confirmations: true,
    email_booking_updates: true,
    email_after_action_reports: true,
    email_daily_reminders: true,
    email_marketing: false,
  });

  useEffect(() => {
    if (profile) {
      setPersonalData({
        full_name: profile.full_name || '',
        email: profile.email || '',
        phone: profile.phone || '',
      });
      setBusinessData({
        business_name: profile.business_name || '',
        tax_id: profile.tax_id || '',
        logo_url: profile.logo_url || '',
        business_description: profile.business_description || '',
        is_vat_registered: profile.is_vat_registered || false,
        vat_registration_number: profile.vat_registration_number || '',
        company_number: profile.company_number || '',
      });
      
      // Fetch accreditations if corporate/pro account
      if (profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) {
        fetchAvailableAccreditations();
        fetchVendorAccreditations();
      }
      setLogoPreview(profile.logo_url || '');
      setAddressData({
        address_line1: profile.address_line1 || '',
        address_line2: profile.address_line2 || '',
        city: profile.city || '',
        state: profile.state || '',
        postal_code: profile.postal_code || '',
        country: profile.country || '',
      });
      setPayoutData({
        bank_account_holder: profile.bank_account_holder || '',
        bank_name: profile.bank_name || '',
        bank_routing_number: profile.bank_routing_number || '',
        bank_account_number: profile.bank_account_number || '',
      });
      setEmailPreferences({
        email_booking_confirmations: profile.email_booking_confirmations ?? true,
        email_booking_updates: profile.email_booking_updates ?? true,
        email_after_action_reports: profile.email_after_action_reports ?? true,
        email_daily_reminders: profile.email_daily_reminders ?? true,
        email_marketing: profile.email_marketing ?? false,
      });
    }
  }, [profile]);

  const handleSavePersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update(personalData)
        .eq('id', user?.id);

      if (updateError) throw updateError;
      setSuccess('Personal details updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update personal details');
    } finally {
      setLoading(false);
    }
  };

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Logo file size must be less than 5MB');
        return;
      }
      if (!file.type.startsWith('image/')) {
        setError('Please select an image file');
        return;
      }
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview('');
    setBusinessData({ ...businessData, logo_url: '' });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const uploadLogo = async (): Promise<string | null> => {
    if (!logoFile || !user) return businessData.logo_url;

    try {
      setUploadingLogo(true);
      const fileExt = logoFile.name.split('.').pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const filePath = `logos/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('business-assets')
        .upload(filePath, logoFile, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('business-assets')
        .getPublicUrl(filePath);

      return urlData.publicUrl;
    } catch (err: any) {
      console.error('Error uploading logo:', err);
      setError(err.message || 'Failed to upload logo');
      return null;
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    // Validate VAT registration number if VAT registered is checked
    if (businessData.is_vat_registered && !businessData.vat_registration_number.trim()) {
      setError('VAT registration number is required when VAT registered is checked');
      return;
    }
    
    setLoading(true);

    try {
      let logoUrl = businessData.logo_url;

      if (logoFile) {
        const uploadedUrl = await uploadLogo();
        if (!uploadedUrl) {
          setLoading(false);
          return;
        }
        logoUrl = uploadedUrl;
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          business_name: businessData.business_name,
          tax_id: businessData.tax_id,
          business_description: businessData.business_description,
          logo_url: logoUrl,
          is_vat_registered: businessData.is_vat_registered,
          vat_registration_number: businessData.is_vat_registered ? businessData.vat_registration_number : null,
          company_number: businessData.company_number || null,
        })
        .eq('id', user?.id);

      if (updateError) throw updateError;
      setSuccess('Business details updated successfully');
      setLogoFile(null);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update business details');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update(addressData)
        .eq('id', user?.id);

      if (updateError) throw updateError;
      setSuccess('Address updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update address');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update(payoutData)
        .eq('id', user?.id);

      if (updateError) throw updateError;
      setSuccess('Payout details updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update payout details');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEmailPreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update(emailPreferences)
        .eq('id', user?.id);

      if (updateError) throw updateError;
      setSuccess('Email preferences updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update email preferences');
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableAccreditations = async () => {
    try {
      const accountType = profile?.account_type || (profile?.is_corporate_account ? 'corporate' : 'vendor');
      const targetType = accountType === 'corporate' ? 'corporate' : 'pro';
      
      const { data, error } = await supabase
        .from('accreditations')
        .select('*')
        .eq('is_active', true);

      if (error) {
        console.error('Error fetching accreditations:', error);
        return;
      }

      // Filter accreditations that are available for this account type
      const filtered = (data || []).filter((acc: any) => 
        acc.available_for && acc.available_for.includes(targetType)
      );

      setAvailableAccreditations(filtered);
    } catch (error) {
      console.error('Error in fetchAvailableAccreditations:', error);
    }
  };

  const fetchVendorAccreditations = async () => {
    if (!user?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('vendor_accreditations')
        .select(`
          *,
          accreditation:accreditations(*)
        `)
        .eq('vendor_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching vendor accreditations:', error);
        return;
      }

      setVendorAccreditations(data || []);
    } catch (error) {
      console.error('Error in fetchVendorAccreditations:', error);
    }
  };

  const handleCertificationUpload = async (accreditationId: string) => {
    if (!certificationFile || !user) return;

    setUploadingCertification(true);
    try {
      // Upload file to storage
      const fileExt = certificationFile.name.split('.').pop();
      const fileName = `certifications/${user.id}/${accreditationId}-${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('business-assets')
        .upload(fileName, certificationFile);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('business-assets')
        .getPublicUrl(fileName);

      // Create or update accreditation request
      const { error: requestError } = await supabase
        .from('vendor_accreditations')
        .upsert({
          vendor_id: user.id,
          accreditation_id: accreditationId,
          certification_file_url: publicUrl,
          status: 'pending',
        }, {
          onConflict: 'vendor_id,accreditation_id'
        });

      if (requestError) throw requestError;

      setCertificationFile(null);
      setSelectedAccreditation('');
      fetchVendorAccreditations();
      alert('Certification uploaded successfully! It will be reviewed by an administrator.');
    } catch (error: any) {
      console.error('Error uploading certification:', error);
      alert(`Failed to upload certification: ${error?.message || 'Unknown error'}`);
    } finally {
      setUploadingCertification(false);
    }
  };

  const tabs = [
    { id: 'personal', label: 'Personal Details', icon: User },
    ...(profile?.is_business ? [
      { id: 'business', label: 'Business Details', icon: Building },
      { id: 'payout', label: 'Payout Details', icon: CreditCard },
    ] : []),
    ...((profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) ? [
      { id: 'accreditations', label: 'Accreditations', icon: Award },
    ] : []),
    { id: 'address', label: 'Saved Addresses', icon: MapPin },
    { id: 'email', label: 'Email Preferences', icon: Mail },
  ];

  return (
    <div className="min-h-screen bg-slate-50 py-12">
      <div className="max-w-5xl mx-auto px-4">
        <div className="mb-8">
          <button
            onClick={() => onNavigate('home')}
            className="text-slate-600 hover:text-slate-900 flex items-center text-sm mb-4"
          >
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
          <h1 className="text-3xl font-bold text-slate-900">Account Settings</h1>
          <p className="text-slate-600 mt-2">Manage your account details and preferences</p>
        </div>

        {success && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg">
            {success}
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
          <div className="flex border-b border-slate-200">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 px-6 py-4 text-sm font-medium transition-colors flex items-center justify-center space-x-2 ${
                    activeTab === tab.id
                      ? 'text-slate-900 border-b-2 border-slate-900 bg-slate-50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-8">
            {activeTab === 'personal' && (
              <form onSubmit={handleSavePersonal} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={personalData.full_name}
                    onChange={(e) => setPersonalData({ ...personalData, full_name: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={personalData.email}
                    onChange={(e) => setPersonalData({ ...personalData, email: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent bg-slate-50"
                    disabled
                  />
                  <p className="text-xs text-slate-500 mt-1">Email cannot be changed</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={personalData.phone}
                    onChange={(e) => setPersonalData({ ...personalData, phone: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="+1 (555) 123-4567"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-3 px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {loading ? (
                    <>
                      <Loader className="w-5 h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5 mr-2" />
                      Save Changes
                    </>
                  )}
                </button>
              </form>
            )}

            {activeTab === 'business' && profile?.is_business && (
              <>
                <form onSubmit={handleSaveBusiness} className="space-y-6">
                {/* Only show logo upload for corporate and pro accounts */}
                {(profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Business Logo
                  </label>
                  <div className="flex items-start space-x-4">
                    {logoPreview ? (
                      <div className="relative">
                        <img
                          src={logoPreview}
                          alt="Business logo"
                          className="w-32 h-32 object-contain border-2 border-slate-200 rounded-lg bg-white p-2"
                        />
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600 transition-colors shadow-md"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="w-32 h-32 border-2 border-dashed border-slate-300 rounded-lg flex items-center justify-center bg-slate-50">
                        <Upload className="w-8 h-8 text-slate-400" />
                      </div>
                    )}
                    <div className="flex-1">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleLogoSelect}
                        className="hidden"
                        id="logo-upload"
                      />
                      <label
                        htmlFor="logo-upload"
                        className="inline-block px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer font-medium"
                      >
                        Choose Logo
                      </label>
                      <p className="text-xs text-slate-500 mt-2">
                        Upload your business logo (PNG, JPG, or SVG). Max 5MB.
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Recommended: Square image, at least 200x200px
                      </p>
                    </div>
                  </div>
                </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Business Name
                  </label>
                  <input
                    type="text"
                    value={businessData.business_name}
                    onChange={(e) => setBusinessData({ ...businessData, business_name: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="Acme Equipment Rentals"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Tax ID / EIN
                  </label>
                  <input
                    type="text"
                    value={businessData.tax_id}
                    onChange={(e) => setBusinessData({ ...businessData, tax_id: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="12-3456789"
                  />
                </div>

                {/* VAT Registration - Show for vendors and corporate accounts */}
                {(profile?.account_type === 'vendor' || profile?.account_type === 'corporate' || profile?.is_corporate_account) && (
                  <>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="vat-registered"
                        checked={businessData.is_vat_registered}
                        onChange={(e) => setBusinessData({ ...businessData, is_vat_registered: e.target.checked })}
                        className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                      />
                      <label htmlFor="vat-registered" className="text-sm font-medium text-slate-700">
                        Is your business VAT registered?
                      </label>
                    </div>

                    {businessData.is_vat_registered && (
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          VAT Registration Number <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={businessData.vat_registration_number}
                          onChange={(e) => setBusinessData({ ...businessData, vat_registration_number: e.target.value })}
                          className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                          placeholder="e.g., GB123456789"
                          required={businessData.is_vat_registered}
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Company Number (if Ltd company)
                      </label>
                      <input
                        type="text"
                        value={businessData.company_number}
                        onChange={(e) => setBusinessData({ ...businessData, company_number: e.target.value })}
                        className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                        placeholder="Optional"
                      />
                    </div>
                  </>
                )}

                {/* Only show business description for corporate and pro accounts */}
                {(profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Company Description
                  </label>
                  <textarea
                    value={businessData.business_description}
                    onChange={(e) => setBusinessData({ ...businessData, business_description: e.target.value })}
                    rows={6}
                    placeholder="Describe your company, services, and expertise..."
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                  />
                  <p className="text-xs text-slate-500 mt-1">This description will appear on your vendor profile</p>
                </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-3 px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {loading ? (
                    <>
                      <Loader className="w-5 h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5 mr-2" />
                      Save Changes
                    </>
                  )}
                </button>
              </form>
              </>
            )}

            {activeTab === 'accreditations' && (profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 mb-4">Manage Accreditations</h2>
                  <p className="text-slate-600 mb-6">
                    Select an accreditation and upload your certification file. Once approved, it will appear on your vendor profile.
                  </p>
                </div>

                {/* Request New Accreditation */}
                <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                  <h3 className="text-lg font-semibold text-slate-900 mb-4">Request New Accreditation</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Select Accreditation
                      </label>
                      <select
                        value={selectedAccreditation}
                        onChange={(e) => setSelectedAccreditation(e.target.value)}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      >
                        <option value="">Choose an accreditation...</option>
                        {availableAccreditations
                          .filter(acc => !vendorAccreditations.some(va => va.accreditation_id === acc.id))
                          .map(acc => (
                            <option key={acc.id} value={acc.id}>
                              {acc.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    
                    {selectedAccreditation && (
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Upload Certification File
                        </label>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => setCertificationFile(e.target.files?.[0] || null)}
                          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                        <p className="text-xs text-slate-500 mt-1">PDF, JPG, or PNG. Max 10MB</p>
                      </div>
                    )}

                    {selectedAccreditation && certificationFile && (
                      <button
                        onClick={() => handleCertificationUpload(selectedAccreditation)}
                        disabled={uploadingCertification}
                        className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {uploadingCertification ? (
                          <>
                            <Loader className="w-4 h-4 animate-spin" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4" />
                            Submit for Approval
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Current Accreditations */}
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-4">Your Accreditations</h3>
                  {vendorAccreditations.length === 0 ? (
                    <div className="bg-slate-50 rounded-xl p-8 text-center border border-slate-200">
                      <Award className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                      <p className="text-slate-600">No accreditations yet</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {vendorAccreditations.map((va) => {
                        const acc = va.accreditation || {};
                        return (
                          <div key={va.id} className="bg-white border border-slate-200 rounded-xl p-4">
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-4">
                                {acc.icon_url ? (
                                  <img src={acc.icon_url} alt={acc.name} className="w-12 h-12 rounded-lg object-contain" />
                                ) : (
                                  <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center">
                                    <Award className="w-6 h-6 text-white" />
                                  </div>
                                )}
                                <div>
                                  <h4 className="font-semibold text-slate-900">{acc.name}</h4>
                                  {acc.description && (
                                    <p className="text-sm text-slate-600 mt-1">{acc.description}</p>
                                  )}
                                  <span className={`inline-block mt-2 px-3 py-1 rounded-full text-xs font-medium ${
                                    va.status === 'approved' ? 'bg-green-100 text-green-800' :
                                    va.status === 'denied' ? 'bg-red-100 text-red-800' :
                                    'bg-yellow-100 text-yellow-800'
                                  }`}>
                                    {va.status === 'approved' ? 'Approved' :
                                     va.status === 'denied' ? 'Denied' :
                                     'Pending Review'}
                                  </span>
                                  {va.denied_reason && (
                                    <p className="text-xs text-red-600 mt-2">Reason: {va.denied_reason}</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'address' && (
              <form onSubmit={handleSaveAddress} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Address Line 1
                  </label>
                  <input
                    type="text"
                    value={addressData.address_line1}
                    onChange={(e) => setAddressData({ ...addressData, address_line1: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="123 Main St"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Address Line 2
                  </label>
                  <input
                    type="text"
                    value={addressData.address_line2}
                    onChange={(e) => setAddressData({ ...addressData, address_line2: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="Apt 4B"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      City
                    </label>
                    <input
                      type="text"
                      value={addressData.city}
                      onChange={(e) => setAddressData({ ...addressData, city: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                      placeholder="New York"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      State
                    </label>
                    <input
                      type="text"
                      value={addressData.state}
                      onChange={(e) => setAddressData({ ...addressData, state: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                      placeholder="NY"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      value={addressData.postal_code}
                      onChange={(e) => setAddressData({ ...addressData, postal_code: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                      placeholder="10001"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Country
                    </label>
                    <input
                      type="text"
                      value={addressData.country}
                      onChange={(e) => setAddressData({ ...addressData, country: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                      placeholder="United States"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-3 px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {loading ? (
                    <>
                      <Loader className="w-5 h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5 mr-2" />
                      Save Changes
                    </>
                  )}
                </button>
              </form>
            )}

            {activeTab === 'payout' && profile?.is_business && (
              <>
                {/* Stripe Connect Onboarding */}
                <div className="mb-8">
                  <VendorStripeOnboarding />
                </div>
                
                <form onSubmit={handleSavePayout} className="space-y-6">
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg mb-6">
                    <p className="text-sm text-amber-800">
                      <strong>Security Note:</strong> Your banking information is stored securely and encrypted.
                    </p>
                  </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Account Holder Name
                  </label>
                  <input
                    type="text"
                    value={payoutData.bank_account_holder}
                    onChange={(e) => setPayoutData({ ...payoutData, bank_account_holder: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="John Doe"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={payoutData.bank_name}
                    onChange={(e) => setPayoutData({ ...payoutData, bank_name: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="Chase Bank"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Routing Number
                  </label>
                  <input
                    type="text"
                    value={payoutData.bank_routing_number}
                    onChange={(e) => setPayoutData({ ...payoutData, bank_routing_number: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="123456789"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Account Number
                  </label>
                  <input
                    type="text"
                    value={payoutData.bank_account_number}
                    onChange={(e) => setPayoutData({ ...payoutData, bank_account_number: e.target.value })}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                    placeholder="1234567890"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-3 px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {loading ? (
                    <>
                      <Loader className="w-5 h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5 mr-2" />
                      Save Changes
                    </>
                  )}
                </button>
              </form>
              </>
            )}

            {activeTab === 'email' && (
              <form onSubmit={handleSaveEmailPreferences} className="space-y-6">
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg mb-6">
                  <p className="text-sm text-blue-800">
                    <strong>Email Preferences:</strong> Control which email notifications you receive. You can always update these settings.
                  </p>
                </div>

                <div className="space-y-4">
                  <label className="flex items-start space-x-3 p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_booking_confirmations}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_booking_confirmations: e.target.checked })}
                      className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-slate-900">Booking Confirmations</div>
                      <div className="text-sm text-slate-600">Receive email when a booking is confirmed</div>
                    </div>
                  </label>

                  <label className="flex items-start space-x-3 p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_booking_updates}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_booking_updates: e.target.checked })}
                      className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-slate-900">Booking Updates</div>
                      <div className="text-sm text-slate-600">Receive email when booking status changes (cancelled, completed, etc.)</div>
                    </div>
                  </label>

                  <label className="flex items-start space-x-3 p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_after_action_reports}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_after_action_reports: e.target.checked })}
                      className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-slate-900">After-Action Reports</div>
                      <div className="text-sm text-slate-600">Receive email with after-action reports and collection documentation</div>
                    </div>
                  </label>

                  <label className="flex items-start space-x-3 p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_daily_reminders}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_daily_reminders: e.target.checked })}
                      className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-slate-900">Daily Reminders</div>
                      <div className="text-sm text-slate-600">Receive daily email reminders about upcoming bookings</div>
                    </div>
                  </label>

                  <label className="flex items-start space-x-3 p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_marketing}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_marketing: e.target.checked })}
                      className="mt-1 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-slate-900">Marketing & Promotions</div>
                      <div className="text-sm text-slate-600">Receive occasional emails about new features and promotions</div>
                    </div>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-3 px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {loading ? (
                    <>
                      <Loader className="w-5 h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5 mr-2" />
                      Save Preferences
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
