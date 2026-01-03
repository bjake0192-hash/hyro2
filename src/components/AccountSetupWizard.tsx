import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { X, ChevronRight, ChevronLeft, CheckCircle, Clock, MapPin, CreditCard, Mail, Building } from 'lucide-react';
import LocationAutocomplete from './LocationAutocomplete';
import VendorStripeOnboarding from './VendorStripeOnboarding';

type AccountSetupWizardProps = {
  onComplete: () => void;
  onSkip?: () => void;
};

export default function AccountSetupWizard({ onComplete, onSkip }: AccountSetupWizardProps) {
  const { profile, user, refreshProfile } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Step 1: Business Details
  const [businessName, setBusinessName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [isVatRegistered, setIsVatRegistered] = useState(false);
  const [vatNumber, setVatNumber] = useState('');
  const [companyNumber, setCompanyNumber] = useState('');

  // Step 2: Address
  const [address, setAddress] = useState('');
  const [addressLat, setAddressLat] = useState<number | undefined>();
  const [addressLng, setAddressLng] = useState<number | undefined>();
  const [addressCity, setAddressCity] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('');

  // Step 3: Business Hours
  const [businessHours, setBusinessHours] = useState<Record<string, { open: boolean; start: string; end: string }>>({
    monday: { open: true, start: '09:00', end: '17:00' },
    tuesday: { open: true, start: '09:00', end: '17:00' },
    wednesday: { open: true, start: '09:00', end: '17:00' },
    thursday: { open: true, start: '09:00', end: '17:00' },
    friday: { open: true, start: '09:00', end: '17:00' },
    saturday: { open: false, start: '09:00', end: '17:00' },
    sunday: { open: false, start: '09:00', end: '17:00' },
  });

  // Step 5: Email Preferences
  const [emailPreferences, setEmailPreferences] = useState({
    email_booking_confirmations: true,
    email_booking_updates: true,
    email_after_action_reports: true,
    email_daily_reminders: true,
    email_marketing: false,
  });

  useEffect(() => {
    if (profile) {
      // Populate from profile
      setBusinessName(profile.business_name || '');
      setTaxId(profile.tax_id || '');
      setIsVatRegistered(profile.is_vat_registered || false);
      setVatNumber(profile.vat_registration_number || '');
      setCompanyNumber(profile.company_number || '');
      
      // Address
      const fullAddress = [
        profile.address_line1,
        profile.address_line2,
        profile.city,
        profile.state,
        profile.postal_code,
        profile.country
      ].filter(Boolean).join(', ');
      setAddress(fullAddress || '');
      setAddressLine1(profile.address_line1 || '');
      setAddressLine2(profile.address_line2 || '');
      setCity(profile.city || '');
      setState(profile.state || '');
      setPostalCode(profile.postal_code || '');
      setCountry(profile.country || '');

      // Email preferences
      setEmailPreferences({
        email_booking_confirmations: profile.email_booking_confirmations ?? true,
        email_booking_updates: profile.email_booking_updates ?? true,
        email_after_action_reports: profile.email_after_action_reports ?? true,
        email_daily_reminders: profile.email_daily_reminders ?? true,
        email_marketing: profile.email_marketing ?? false,
      });

      // Load business hours if they exist
      if (profile.business_hours) {
        try {
          const hours = typeof profile.business_hours === 'string' 
            ? JSON.parse(profile.business_hours) 
            : profile.business_hours;
          if (hours) {
            setBusinessHours(hours);
          }
        } catch (e) {
          console.error('Error parsing business hours:', e);
        }
      }
    }
  }, [profile]);

  const handleAddressChange = (addr: string, lat?: number, lng?: number, cityName?: string) => {
    setAddress(addr);
    setAddressLat(lat);
    setAddressLng(lng);
    if (cityName) setAddressCity(cityName);
    
    // Parse address components
    const parts = addr.split(',').map(p => p.trim());
    if (parts.length > 0) setAddressLine1(parts[0]);
    if (parts.length > 1) setAddressLine2(parts[1]);
    if (parts.length > 2) setCity(parts[2] || cityName || '');
    if (parts.length > 3) setState(parts[3]);
    if (parts.length > 4) setPostalCode(parts[4]);
    if (parts.length > 5) setCountry(parts[5]);
  };

  const handleNext = async () => {
    setError('');
    
    // Validate current step
    if (currentStep === 1) {
      if (!businessName.trim()) {
        setError('Business name is required');
        return;
      }
      if (isVatRegistered && !vatNumber.trim()) {
        setError('VAT registration number is required');
        return;
      }
      
      // Save step 1 data
      setLoading(true);
      try {
        const { error: updateError } = await supabase
          .from('profiles')
          .update({
            business_name: businessName,
            tax_id: taxId,
            is_vat_registered: isVatRegistered,
            vat_registration_number: isVatRegistered ? vatNumber : null,
            company_number: companyNumber || null,
          })
          .eq('id', user?.id);
        
        if (updateError) throw updateError;
        if (refreshProfile) await refreshProfile();
        setCurrentStep(2);
      } catch (err: any) {
        setError(err.message || 'Failed to save business details');
      } finally {
        setLoading(false);
      }
    } else if (currentStep === 2) {
      if (!address.trim()) {
        setError('Address is required');
        return;
      }
      
      setLoading(true);
      try {
        const { error: updateError } = await supabase
          .from('profiles')
          .update({
            address_line1: addressLine1,
            address_line2: addressLine2,
            city: city || addressCity,
            state: state,
            postal_code: postalCode,
            country: country,
            business_address: address,
            business_address_lat: addressLat,
            business_address_lng: addressLng,
          })
          .eq('id', user?.id);
        
        if (updateError) throw updateError;
        if (refreshProfile) await refreshProfile();
        setCurrentStep(3);
      } catch (err: any) {
        setError(err.message || 'Failed to save address');
      } finally {
        setLoading(false);
      }
    } else if (currentStep === 3) {
      setLoading(true);
      try {
        const { error: updateError } = await supabase
          .from('profiles')
          .update({
            business_hours: businessHours,
          })
          .eq('id', user?.id);
        
        if (updateError) throw updateError;
        if (refreshProfile) await refreshProfile();
        setCurrentStep(4);
      } catch (err: any) {
        setError(err.message || 'Failed to save business hours');
      } finally {
        setLoading(false);
      }
    } else if (currentStep === 4) {
      // Stripe onboarding - just move to next step
      setCurrentStep(5);
    } else if (currentStep === 5) {
      setLoading(true);
      try {
        const { error: updateError } = await supabase
          .from('profiles')
          .update(emailPreferences)
          .eq('id', user?.id);
        
        if (updateError) throw updateError;
        if (refreshProfile) await refreshProfile();
        setCurrentStep(6);
      } catch (err: any) {
        setError(err.message || 'Failed to save email preferences');
      } finally {
        setLoading(false);
      }
    } else if (currentStep === 6) {
      // Mark wizard as completed
      setLoading(true);
      try {
        const { error: updateError } = await supabase
          .from('profiles')
          .update({ account_setup_completed: true })
          .eq('id', user?.id);
        
        if (updateError) throw updateError;
        if (refreshProfile) await refreshProfile();
        onComplete();
      } catch (err: any) {
        setError(err.message || 'Failed to complete setup');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      setError('');
    }
  };

  const handleSkip = () => {
    if (onSkip) {
      onSkip();
    } else {
      onComplete();
    }
  };

  const updateBusinessHour = (day: string, field: 'open' | 'start' | 'end', value: boolean | string) => {
    setBusinessHours(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value,
      },
    }));
  };

  const days = [
    { key: 'monday', label: 'Monday' },
    { key: 'tuesday', label: 'Tuesday' },
    { key: 'wednesday', label: 'Wednesday' },
    { key: 'thursday', label: 'Thursday' },
    { key: 'friday', label: 'Friday' },
    { key: 'saturday', label: 'Saturday' },
    { key: 'sunday', label: 'Sunday' },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Complete Your Account Setup</h2>
            <p className="text-sm text-slate-600 mt-1">Step {currentStep} of 6</p>
          </div>
          {onSkip && (
            <button
              onClick={handleSkip}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              aria-label="Skip setup"
            >
              <X className="w-5 h-5 text-slate-600" />
            </button>
          )}
        </div>

        {/* Progress Bar */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5, 6].map((step) => (
              <div
                key={step}
                className={`flex-1 h-2 rounded-full ${
                  step <= currentStep ? 'bg-blue-600' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
              {error}
            </div>
          )}

          {/* Step 1: Business Details */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <Building className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-slate-900">Business Details</h3>
                  <p className="text-sm text-slate-600">Tell us about your business</p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Business Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Acme Equipment Rentals"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Tax ID / EIN
                </label>
                <input
                  type="text"
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="12-3456789"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="vat-registered"
                  checked={isVatRegistered}
                  onChange={(e) => setIsVatRegistered(e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="vat-registered" className="text-sm font-medium text-slate-700">
                  Is your business VAT registered?
                </label>
              </div>

              {isVatRegistered && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    VAT Registration Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={vatNumber}
                    onChange={(e) => setVatNumber(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="e.g., GB123456789"
                    required={isVatRegistered}
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    This was provided during signup: {profile?.vat_registration_number || 'Not provided'}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Company Number (if Ltd company)
                </label>
                <input
                  type="text"
                  value={companyNumber}
                  onChange={(e) => setCompanyNumber(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Optional"
                />
                {profile?.company_number && (
                  <p className="text-xs text-slate-500 mt-1">
                    From signup: {profile.company_number}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Address */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <MapPin className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-slate-900">Business Address</h3>
                  <p className="text-sm text-slate-600">Where is your business located?</p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Address <span className="text-red-500">*</span>
                </label>
                <LocationAutocomplete
                  value={address}
                  onChange={handleAddressChange}
                  placeholder="Enter your business address"
                  required
                />
              </div>

              {address && (
                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-sm text-slate-600">
                    <strong>Selected:</strong> {address}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Step 3: Business Hours */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <Clock className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-slate-900">Business Hours</h3>
                  <p className="text-sm text-slate-600">When is your business open?</p>
                </div>
              </div>

              <div className="space-y-3">
                {days.map((day) => {
                  const hours = businessHours[day.key];
                  return (
                    <div key={day.key} className="flex items-center gap-4 p-4 border border-slate-200 rounded-lg">
                      <div className="w-24">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={hours.open}
                            onChange={(e) => updateBusinessHour(day.key, 'open', e.target.checked)}
                            className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                          />
                          <span className="text-sm font-medium text-slate-700">{day.label}</span>
                        </label>
                      </div>
                      {hours.open && (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="time"
                            value={hours.start}
                            onChange={(e) => updateBusinessHour(day.key, 'start', e.target.value)}
                            className="px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                          <span className="text-slate-600">to</span>
                          <input
                            type="time"
                            value={hours.end}
                            onChange={(e) => updateBusinessHour(day.key, 'end', e.target.value)}
                            className="px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>
                      )}
                      {!hours.open && (
                        <span className="text-sm text-slate-500 flex-1">Closed</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 4: Stripe Onboarding */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <CreditCard className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-slate-900">Payment Setup</h3>
                  <p className="text-sm text-slate-600">Connect your Stripe account to receive payments</p>
                </div>
              </div>

              <VendorStripeOnboarding />
              
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-800">
                  You can complete Stripe onboarding later from Account Settings if needed.
                </p>
              </div>
            </div>
          )}

          {/* Step 5: Email Preferences */}
          {currentStep === 5 && (
            <div className="space-y-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <Mail className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-slate-900">Email Preferences</h3>
                  <p className="text-sm text-slate-600">Choose which emails you'd like to receive</p>
                </div>
              </div>

              <div className="space-y-4">
                {[
                  { key: 'email_booking_confirmations', label: 'Booking Confirmations', desc: 'Receive email when a booking is confirmed' },
                  { key: 'email_booking_updates', label: 'Booking Updates', desc: 'Receive email when booking status changes' },
                  { key: 'email_after_action_reports', label: 'After-Action Reports', desc: 'Receive email with after-action reports' },
                  { key: 'email_daily_reminders', label: 'Daily Reminders', desc: 'Receive daily email reminders about upcoming bookings' },
                  { key: 'email_marketing', label: 'Marketing & Promotions', desc: 'Receive occasional emails about new features and promotions' },
                ].map((pref) => (
                  <label key={pref.key} className="flex items-start space-x-3 p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences[pref.key as keyof typeof emailPreferences]}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, [pref.key]: e.target.checked })}
                      className="mt-1 w-5 h-5 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-slate-900">{pref.label}</div>
                      <div className="text-sm text-slate-600">{pref.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Step 6: Congratulations */}
          {currentStep === 6 && (
            <div className="text-center space-y-6 py-8">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle className="w-12 h-12 text-green-600" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900 mb-2">Congratulations!</h3>
                <p className="text-slate-600 mb-4">
                  Your account setup is complete. You can now start using Hyro to manage your listings and bookings.
                </p>
                <p className="text-sm text-slate-500">
                  You can always update these settings later by going to Account Settings from your dashboard.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t border-slate-200 px-6 py-4 flex items-center justify-between">
          <button
            onClick={handleBack}
            disabled={currentStep === 1 || loading}
            className="flex items-center gap-2 px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>
          
          {currentStep < 6 ? (
            <button
              onClick={handleNext}
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : 'Next'}
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleNext}
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Completing...' : 'Complete Setup'}
              <CheckCircle className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

 