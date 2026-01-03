import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Loader, Save, Building, User, CreditCard, MapPin, Upload, X, Mail, Award, Clock, Calendar, Shield, FileText, CheckCircle, LogOut, ChevronRight } from 'lucide-react';
import VendorStripeOnboarding from './VendorStripeOnboarding';
import LocationAutocomplete from './Locatiimport { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Loader, Save, Building, User, CreditCard, MapPin, Upload, X, Mail, Award, Clock, Calendar, Shield, FileText, CheckCircle, LogOut, ChevronRight } from 'lucide-react';
import VendorStripeOnboarding from './VendorStripeOnboarding';
import LocationAutocomplete from './LocationAutocomplete';

type AccountSettingsProps = {
  onNavigate: (page: string) => void;
};

export default function AccountSettings({ onNavigate }: AccountSettingsProps) {
  const { profile, user, signOut } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const tabParam = searchParams.get('tab');
  const activeTab = tabParam || 'personal';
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
    slug: '',
    subdomain: '',
    is_pro_account: false,
  });
  
  const [slugError, setSlugError] = useState('');
  const [subdomainError, setSubdomainError] = useState('');
  const [generatingSlug, setGeneratingSlug] = useState(false);
  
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
  const [fullAddress, setFullAddress] = useState('');
  const [addressLat, setAddressLat] = useState<number | undefined>();
  const [addressLng, setAddressLng] = useState<number | undefined>();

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

  // Business hours state
  const [businessHours, setBusinessHours] = useState<Record<string, { open: boolean; start: string; end: string }>>({
    monday: { open: true, start: '09:00', end: '17:00' },
    tuesday: { open: true, start: '09:00', end: '17:00' },
    wednesday: { open: true, start: '09:00', end: '17:00' },
    thursday: { open: true, start: '09:00', end: '17:00' },
    friday: { open: true, start: '09:00', end: '17:00' },
    saturday: { open: false, start: '09:00', end: '17:00' },
    sunday: { open: false, start: '09:00', end: '17:00' },
  });

  // Business closures state
  const [businessClosures, setBusinessClosures] = useState<any[]>([]);
  const [showClosuresModal, setShowClosuresModal] = useState(false);
  const [closureStartDate, setClosureStartDate] = useState('');
  const [closureEndDate, setClosureEndDate] = useState('');
  const [closureReason, setClosureReason] = useState('');

  // Insurance certificates state
  const [insuranceCertificates, setInsuranceCertificates] = useState<any[]>([]);
  const [insuranceFile, setInsuranceFile] = useState<File | null>(null);
  const [insuranceName, setInsuranceName] = useState('');
  const [insuranceStartDate, setInsuranceStartDate] = useState('');
  const [insuranceExpiryDate, setInsuranceExpiryDate] = useState('');
  const [uploadingInsurance, setUploadingInsurance] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);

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
        slug: (profile as any).slug || '',
        subdomain: (profile as any).subdomain || '',
        is_pro_account: (profile as any).is_pro_account || false,
      });
      
      // Fetch accreditations if corporate/pro account
      if (profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) {
        fetchAvailableAccreditations();
        fetchVendorAccreditations();
      }
      setLogoPreview(profile.logo_url || '');
      const addr = [
        profile.address_line1,
        profile.address_line2,
        profile.city,
        profile.state,
        profile.postal_code,
        profile.country
      ].filter(Boolean).join(', ');
      setFullAddress(addr || '');
      setAddressLat(profile.business_address_lat);
      setAddressLng(profile.business_address_lng);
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

      // Load business hours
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

      // Load business closures if vendor/corporate
      if (profile?.is_business || profile?.account_type === 'vendor' || profile?.account_type === 'corporate') {
        fetchBusinessClosures();
      }

      // Load insurance certificates
      fetchInsuranceCertificates();
      fetchCategories();
    }
  }, [profile, user?.id]);

  const fetchBusinessClosures = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from('business_closures')
        .select('*')
        .eq('vendor_id', user.id)
        .order('start_date', { ascending: true });

      if (error) throw error;
      setBusinessClosures(data || []);
    } catch (err: any) {
      console.error('Error fetching business closures:', err);
    }
  };

  const handleSaveBusinessHours = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ business_hours: businessHours })
        .eq('id', user?.id);

      if (updateError) throw updateError;
      setSuccess('Business hours updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update business hours');
    } finally {
      setLoading(false);
    }
  };

  const handleAddClosure = async () => {
    if (!closureStartDate || !closureEndDate) {
      setError('Please select both start and end dates');
      return;
    }

    if (new Date(closureEndDate) < new Date(closureStartDate)) {
      setError('End date must be after start date');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { error: insertError } = await supabase
        .from('business_closures')
        .insert({
          vendor_id: user?.id,
          start_date: closureStartDate,
          end_date: closureEndDate,
          reason: closureReason || null,
        });

      if (insertError) throw insertError;
      setSuccess('Business closure added successfully');
      setClosureStartDate('');
      setClosureEndDate('');
      setClosureReason('');
      setShowClosuresModal(false);
      fetchBusinessClosures();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to add business closure');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClosure = async (closureId: string) => {
    if (!confirm('Are you sure you want to delete this closure period?')) return;

    setLoading(true);
    setError('');
    try {
      const { error: deleteError } = await supabase
        .from('business_closures')
        .delete()
        .eq('id', closureId)
        .eq('vendor_id', user?.id);

      if (deleteError) throw deleteError;
      setSuccess('Business closure deleted successfully');
      fetchBusinessClosures();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to delete business closure');
    } finally {
      setLoading(false);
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

      // Validate slug uniqueness if changed
      if (businessData.slug) {
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('id')
          .eq('slug', businessData.slug)
          .neq('id', user?.id)
          .maybeSingle();
        
        if (existingProfile) {
          setSlugError('This slug is already taken. Please choose another.');
          setLoading(false);
          return;
        }
      }

      // Validate subdomain uniqueness if changed
      if (businessData.subdomain) {
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('id')
          .eq('subdomain', businessData.subdomain)
          .neq('id', user?.id)
          .maybeSingle();
        
        if (existingProfile) {
          setSubdomainError('This subdomain is already taken. Please choose another.');
          setLoading(false);
          return;
        }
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
          slug: businessData.slug || null,
          subdomain: businessData.subdomain || null,
          is_pro_account: businessData.is_pro_account,
          // Also save address data
          ...addressData,
          business_address: fullAddress,
          business_address_lat: addressLat,
          business_address_lng: addressLng,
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

  const handleAddressChange = (addr: string, lat?: number, lng?: number, cityName?: string, postalCode?: string) => {
    setFullAddress(addr);
    setAddressLat(lat);
    setAddressLng(lng);
    
    // Parse address components
    const parts = addr.split(',').map(p => p.trim());
    if (parts.length > 0) setAddressData(prev => ({ ...prev, address_line1: parts[0] }));
    if (parts.length > 1) setAddressData(prev => ({ ...prev, address_line2: parts[1] }));
    if (parts.length > 2 || cityName) setAddressData(prev => ({ ...prev, city: parts[2] || cityName || '' }));
    if (parts.length > 3) setAddressData(prev => ({ ...prev, state: parts[3] }));
    // Use postal_code from Google Places API if available, otherwise try to parse from address string
    if (postalCode) {
      setAddressData(prev => ({ ...prev, postal_code: postalCode }));
    } else if (parts.length > 4) {
      setAddressData(prev => ({ ...prev, postal_code: parts[4] }));
    }
    if (parts.length > 5) setAddressData(prev => ({ ...prev, country: parts[5] }));
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          ...addressData,
          business_address: fullAddress,
          business_address_lat: addressLat,
          business_address_lng: addressLng,
        })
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

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('id, name')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (error) throw error;
      setCategories(data || []);
    } catch (err: any) {
      console.error('Error fetching categories:', err);
    }
  };

  const fetchInsuranceCertificates = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from('insurance_certificates')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setInsuranceCertificates(data || []);
    } catch (err: any) {
      console.error('Error fetching insurance certificates:', err);
    }
  };

  const handleInsuranceUpload = async () => {
    if (!insuranceFile || !user || !insuranceName || !insuranceStartDate || !insuranceExpiryDate) {
      setError('Please fill in all fields and select a certificate file');
      return;
    }

    if (new Date(insuranceExpiryDate) < new Date(insuranceStartDate)) {
      setError('Expiry date must be after start date');
      return;
    }

    setUploadingInsurance(true);
    setError('');
    try {
      // Upload file to storage
      const fileExt = insuranceFile.name.split('.').pop();
      const fileName = `insurance/${user.id}/${Date.now()}-${insuranceFile.name}`;
      
      const { error: uploadError } = await supabase.storage
        .from('business-assets')
        .upload(fileName, insuranceFile);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('business-assets')
        .getPublicUrl(fileName);

      // Verify we have a valid user ID
      if (!user?.id) {
        throw new Error('User not authenticated. Please sign in again.');
      }

      // Get current session to verify auth.uid() matches user.id
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) {
        throw new Error('No active session found. Please sign in again.');
      }
      
      if (session.user.id !== user.id) {
        console.warn('User ID mismatch:', { sessionUserId: session.user.id, userObjectId: user.id });
      }

      // Create insurance certificate record using RPC function to bypass RLS
      console.log('Inserting insurance certificate:', {
        user_id: session.user.id,
        auth_uid: session.user.id,
        hasFile: !!publicUrl,
        certificate_name: insuranceName.trim(),
        start_date: insuranceStartDate,
        expiry_date: insuranceExpiryDate,
      });

      // Try RPC function first (bypasses RLS)
      const { data: certificateId, error: rpcError } = await supabase
        .rpc('insert_insurance_certificate', {
          p_user_id: session.user.id,
          p_certificate_file_url: publicUrl,
          p_certificate_name: insuranceName.trim(),
          p_start_date: insuranceStartDate,
          p_expiry_date: insuranceExpiryDate,
        });

      if (rpcError) {
        console.error('RPC function error:', rpcError);
        
        // If function doesn't exist (42883), try direct insert as fallback
        if (rpcError.code === '42883' || rpcError.message?.includes('function') || rpcError.message?.includes('does not exist')) {
          console.warn('RPC function not found, trying direct insert...');
          
          // Fallback to direct insert
          const { data: insertData_result, error: insertError } = await supabase
            .from('insurance_certificates')
            .insert({
              user_id: session.user.id,
              certificate_file_url: publicUrl,
              certificate_name: insuranceName.trim(),
              start_date: insuranceStartDate,
              expiry_date: insuranceExpiryDate,
              status: 'pending',
            })
            .select();

          if (insertError) {
            console.error('Direct insert error:', insertError);
            console.error('Error details:', {
              code: insertError.code,
              message: insertError.message,
              details: insertError.details,
              hint: insertError.hint,
            });
            
            if (insertError.code === '42501' || insertError.message?.includes('row-level security')) {
              throw new Error('Permission denied. Please run the database migration "20250201000008_create_insert_insurance_certificate_function.sql" in your Supabase SQL editor to fix this issue.');
            }
            
            throw insertError;
          }
          
          console.log('Insurance certificate inserted successfully via direct insert:', insertData_result);
        } else {
          // RPC function exists but failed for another reason
          console.error('RPC function error details:', {
            code: rpcError.code,
            message: rpcError.message,
            details: rpcError.details,
            hint: rpcError.hint,
          });
          
          if (rpcError.code === '42501' || rpcError.message?.includes('row-level security')) {
            throw new Error('Permission denied. Please ensure the database migration has been applied correctly.');
          }
          
          throw rpcError;
        }
      } else {
        console.log('Insurance certificate inserted successfully via RPC:', certificateId);
      }

      setInsuranceFile(null);
      setInsuranceName('');
      setInsuranceStartDate('');
      setInsuranceExpiryDate('');
      fetchInsuranceCertificates();
      setSuccess('Insurance certificate uploaded successfully! It will be reviewed by an administrator.');
      setTimeout(() => setSuccess(''), 5000);
    } catch (err: any) {
      console.error('Error uploading insurance certificate:', err);
      setError(err.message || 'Failed to upload insurance certificate');
    } finally {
      setUploadingInsurance(false);
    }
  };

  const tabs = [
    { id: 'personal', label: 'Personal', icon: User },
    ...(profile?.is_business ? [
      { id: 'business', label: 'Business', icon: Building },
      { id: 'payout', label: 'Banking', icon: CreditCard },
    ] : []),
    ...((profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) ? [
      { id: 'accreditations', label: 'Accreditations', icon: Award },
    ] : []),
    ...((profile?.account_type === 'vendor' || profile?.account_type === 'corporate' || profile?.is_corporate_account) ? [
      { id: 'opening-hours', label: 'Opening Hours', icon: Clock },
    ] : []),
    { id: 'insurance', label: 'Insurance', icon: Shield },
    { id: 'email', label: 'Emails', icon: Mail },
  ];

  return (
    <div className="min-h-screen bg-slate-50 py-4 sm:py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="mb-4 sm:mb-8">
          <button
            onClick={() => onNavigate('home')}
            className="hidden md:flex text-slate-600 hover:text-slate-900 items-center text-sm mb-3 sm:mb-4"
          >
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
          <h1 className="hidden md:block text-2xl sm:text-3xl font-bold text-slate-900">Account Settings</h1>
          <p className="hidden md:block text-sm sm:text-base text-slate-600 mt-1 sm:mt-2">Manage your account details and preferences</p>
        </div>

        {success && (
          <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg text-sm sm:text-base">
            {success}
          </div>
        )}

        {error && (
          <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm sm:text-base">
            {error}
          </div>
        )}

        <div className="bg-white rounded-xl sm:rounded-2xl shadow-lg overflow-hidden">
          {/* Mobile: Swipe Navigation */}
          <div className="md:hidden">
            {!tabParam ? (
              // Tab List View - Show when no tab is selected
              <div className="flex flex-col">
                <div className="p-4 border-b border-slate-200 bg-slate-50">
                  <h2 className="text-lg font-bold text-slate-900">Account Settings</h2>
                </div>
                <div className="flex flex-col">
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setSearchParams({ tab: tab.id })}
                        className="w-full flex-shrink-0 px-4 py-4 text-sm font-medium transition-colors flex items-center gap-3 whitespace-nowrap text-slate-700 hover:text-slate-900 hover:bg-slate-50 border-b border-slate-100"
                      >
                        <Icon className="w-5 h-5 flex-shrink-0" />
                        <span>{tab.label}</span>
                        <ChevronRight className="w-4 h-4 ml-auto text-slate-400" />
                      </button>
                    );
                  })}
                  {/* Sign Out Button */}
                  <button
                    onClick={async () => {
                      try {
                        await signOut();
                        const keys = Object.keys(localStorage);
                        keys.forEach(key => {
                          if (key.startsWith('checkout_draft_') || key.startsWith('createListing_draft')) {
                            localStorage.removeItem(key);
                          }
                        });
                        await new Promise(resolve => setTimeout(resolve, 150));
                        window.location.href = "/";
                      } catch (err) {
                        console.error("Error signing out:", err);
                        window.location.href = "/";
                      }
                    }}
                    className="w-full flex-shrink-0 px-4 py-4 text-sm font-medium transition-colors flex items-center gap-3 whitespace-nowrap text-red-600 hover:text-red-700 hover:bg-red-50 border-t border-slate-200 mt-auto"
                  >
                    <LogOut className="w-5 h-5 flex-shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              // Individual Tab Content View with Back Button
              <div className="animate-slide-in-right">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
                  <button
                    onClick={() => {
                      setSearchParams({});
                      setShowMobileList(true);
                    }}
                    className="p-2 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <ChevronRight className="w-5 h-5 text-slate-700 rotate-180" />
                  </button>
                  <h2 className="text-lg font-bold text-slate-900">
                    {tabs.find(t => t.id === activeTab)?.label || 'Settings'}
                  </h2>
                </div>
              </div>
            )}
          </div>

          {/* Desktop: Horizontal Tabs */}
          <div className="hidden md:block">
            <div className="overflow-x-auto">
              <div className="flex border-b border-slate-200 min-w-max sm:min-w-0">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setSearchParams({ tab: tab.id })}
                      className={`flex-shrink-0 px-3 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap ${
                        activeTab === tab.id
                          ? 'text-slate-900 border-b-2 border-slate-900 bg-slate-50'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div className={`p-4 sm:p-6 lg:p-8 ${!tabParam ? 'md:block hidden' : ''}`}>
            {activeTab === 'personal' && (
              <form onSubmit={handleSavePersonal} className="space-y-4 sm:space-y-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={personalData.full_name}
                    onChange={(e) => setPersonalData({ ...personalData, full_name: e.target.value })}
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent bg-slate-50 text-sm sm:text-base"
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                    placeholder="+1 (555) 123-4567"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-sm sm:text-base"
                >
                  {loading ? (
                    <>
                      <Loader className="w-4 h-4 sm:w-5 sm:h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                      Save Changes
                    </>
                  )}
                </button>
              </form>
            )}

            {activeTab === 'business' && profile?.is_business && (
              <>
                <form onSubmit={handleSaveBusiness} className="space-y-4 sm:space-y-6">
                {/* Only show logo upload for corporate and pro accounts */}
                {(profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Business Logo
                  </label>
                  <div className="flex flex-col sm:flex-row items-start gap-4">
                    {logoPreview ? (
                      <div className="relative">
                        <img
                          src={logoPreview}
                          alt="Business logo"
                          className="w-24 h-24 sm:w-32 sm:h-32 object-contain border-2 border-slate-200 rounded-lg bg-white p-2"
                        />
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600 transition-colors shadow-md"
                        >
                          <X className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="w-24 h-24 sm:w-32 sm:h-32 border-2 border-dashed border-slate-300 rounded-lg flex items-center justify-center bg-slate-50">
                        <Upload className="w-6 h-6 sm:w-8 sm:h-8 text-slate-400" />
                      </div>
                    )}
                    <div className="flex-1 w-full sm:w-auto">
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
                        className="inline-block px-3 sm:px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer font-medium text-sm sm:text-base"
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

                {/* Two Column Layout for Business Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Business Name
                    </label>
                    <input
                      type="text"
                      value={businessData.business_name}
                      onChange={(e) => setBusinessData({ ...businessData, business_name: e.target.value })}
                      className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                      className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                      placeholder="12-3456789"
                    />
                  </div>
                </div>

                {/* Profile URL Slug - For vendors and corporate accounts */}
                {(profile?.account_type === 'vendor' || profile?.account_type === 'corporate' || profile?.is_corporate_account) && (
                  <div className="border-t border-slate-200 pt-4 sm:pt-6 mt-4 sm:mt-6">
                    <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Profile URL</h3>
                    
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Profile Slug <span className="text-slate-500 text-xs">(e.g., test-equipment-rentals)</span>
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={businessData.slug}
                            onChange={(e) => {
                              const slug = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
                              setBusinessData({ ...businessData, slug });
                              setSlugError('');
                            }}
                            className="flex-1 px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                            placeholder="test-equipment-rentals"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (!businessData.business_name && !profile?.company_name) {
                                setSlugError('Please enter a business name first');
                                return;
                              }
                              setGeneratingSlug(true);
                              try {
                                const nameToSlug = businessData.business_name || profile?.company_name || profile?.business_name || '';
                                const { data, error } = await supabase.rpc('generate_slug', {
                                  input_text: nameToSlug
                                });
                                if (error) throw error;
                                const { data: uniqueSlug } = await supabase.rpc('ensure_unique_slug', {
                                  base_slug: data,
                                  exclude_id: user?.id || null
                                });
                                setBusinessData({ ...businessData, slug: uniqueSlug || data });
                              } catch (err: any) {
                                setSlugError(err.message || 'Failed to generate slug');
                              } finally {
                                setGeneratingSlug(false);
                              }
                            }}
                            disabled={generatingSlug}
                            className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors text-sm font-medium disabled:opacity-50"
                          >
                            {generatingSlug ? 'Generating...' : 'Generate'}
                          </button>
                        </div>
                        {businessData.slug && (
                          <p className="text-xs text-slate-500 mt-1">
                            Your profile URL: <span className="font-mono text-slate-700">https://usehyro.com/vendor/{businessData.slug}</span>
                          </p>
                        )}
                        {slugError && (
                          <p className="text-xs text-red-600 mt-1">{slugError}</p>
                        )}
                      </div>

                      {/* Subdomain - Only for pro accounts */}
                      {businessData.is_pro_account && (
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            Custom Subdomain <span className="text-slate-500 text-xs">(e.g., testequipmentrentals)</span>
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={businessData.subdomain}
                              onChange={(e) => {
                                const subdomain = e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '');
                                setBusinessData({ ...businessData, subdomain });
                                setSubdomainError('');
                              }}
                              className="flex-1 px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                              placeholder="testequipmentrentals"
                            />
                            <span className="text-slate-600 text-sm">.usehyro.com</span>
                          </div>
                          {businessData.subdomain && (
                            <p className="text-xs text-slate-500 mt-1">
                              Your custom domain: <span className="font-mono text-slate-700">https://{businessData.subdomain}.usehyro.com</span>
                            </p>
                          )}
                          {subdomainError && (
                            <p className="text-xs text-red-600 mt-1">{subdomainError}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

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
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            VAT Registration Number <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={businessData.vat_registration_number}
                            onChange={(e) => setBusinessData({ ...businessData, vat_registration_number: e.target.value })}
                            className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                            placeholder="e.g., GB123456789"
                            required={businessData.is_vat_registered}
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            Company Number (if Ltd company)
                          </label>
                          <input
                            type="text"
                            value={businessData.company_number}
                            onChange={(e) => setBusinessData({ ...businessData, company_number: e.target.value })}
                            className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                            placeholder="Optional"
                          />
                        </div>
                      </div>
                    )}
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base resize-y"
                  />
                  <p className="text-xs text-slate-500 mt-1">This description will appear on your vendor profile</p>
                </div>
                )}

                {/* Business Address Section */}
                <div className="border-t border-slate-200 pt-4 sm:pt-6 mt-4 sm:mt-6">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Business Address</h3>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Address <span className="text-slate-500 text-xs">(Use Google autocomplete)</span>
                    </label>
                    <LocationAutocomplete
                      value={fullAddress}
                      onChange={handleAddressChange}
                      placeholder="Enter your business address"
                    />
                    {fullAddress && (
                      <p className="text-xs text-slate-500 mt-1">
                        Selected: {fullAddress}
                      </p>
                    )}
                  </div>

                  <div className="border-t border-slate-200 pt-4 sm:pt-6 mt-4 sm:mt-6">
                    <h4 className="text-sm font-semibold text-slate-700 mb-3 sm:mb-4">Or enter manually:</h4>
                  </div>

                  <div className="space-y-4 sm:space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Address Line 1
                      </label>
                      <input
                        type="text"
                        value={addressData.address_line1}
                        onChange={(e) => setAddressData({ ...addressData, address_line1: e.target.value })}
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                        placeholder="Apt 4B"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          City
                        </label>
                        <input
                          type="text"
                          value={addressData.city}
                          onChange={(e) => setAddressData({ ...addressData, city: e.target.value })}
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                          placeholder="NY"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Postal Code
                        </label>
                        <input
                          type="text"
                          value={addressData.postal_code}
                          onChange={(e) => setAddressData({ ...addressData, postal_code: e.target.value })}
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                          placeholder="United States"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-sm sm:text-base"
                >
                  {loading ? (
                    <>
                      <Loader className="w-4 h-4 sm:w-5 sm:h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                      Save Changes
                    </>
                  )}
                </button>
              </form>
              </>
            )}

            {activeTab === 'accreditations' && (profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) && (
              <div className="space-y-4 sm:space-y-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-3 sm:mb-4">Manage Accreditations</h2>
                  <p className="text-sm sm:text-base text-slate-600 mb-4 sm:mb-6">
                    Select an accreditation and upload your certification file. Once approved, it will appear on your vendor profile.
                  </p>
                </div>

                {/* Request New Accreditation */}
                <div className="bg-slate-50 rounded-xl p-4 sm:p-6 border border-slate-200">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Request New Accreditation</h3>
                  <div className="space-y-3 sm:space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Select Accreditation
                      </label>
                      <select
                        value={selectedAccreditation}
                        onChange={(e) => setSelectedAccreditation(e.target.value)}
                        className="w-full px-3 sm:px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm sm:text-base"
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
                          className="w-full px-3 sm:px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm sm:text-base"
                        />
                        <p className="text-xs text-slate-500 mt-1">PDF, JPG, or PNG. Max 10MB</p>
                      </div>
                    )}

                    {selectedAccreditation && certificationFile && (
                      <button
                        onClick={() => handleCertificationUpload(selectedAccreditation)}
                        disabled={uploadingCertification}
                        className="w-full px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm sm:text-base"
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
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Your Accreditations</h3>
                  {vendorAccreditations.length === 0 ? (
                    <div className="bg-slate-50 rounded-xl p-6 sm:p-8 text-center border border-slate-200">
                      <Award className="w-10 h-10 sm:w-12 sm:h-12 text-slate-400 mx-auto mb-3 sm:mb-4" />
                      <p className="text-sm sm:text-base text-slate-600">No accreditations yet</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                      {vendorAccreditations.map((va) => {
                        const acc = va.accreditation || {};
                        return (
                          <div 
                            key={va.id} 
                            className="relative group bg-white border border-slate-200 rounded-xl p-3 sm:p-4 hover:border-teal-300 transition-colors cursor-pointer"
                          >
                            <div className="flex flex-col items-center text-center">
                              {acc.icon_url ? (
                                <img 
                                  src={acc.icon_url} 
                                  alt={acc.name} 
                                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg object-contain border border-slate-200 p-1.5 sm:p-2 bg-white mb-2 sm:mb-3" 
                                />
                              ) : (
                                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center mb-2 sm:mb-3 border border-slate-200">
                                  <Award className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                                </div>
                              )}
                              <h4 className="font-semibold text-slate-900 text-xs sm:text-sm mb-1.5 sm:mb-2 line-clamp-2">{acc.name}</h4>
                              <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                                va.status === 'approved' ? 'bg-green-100 text-green-800' :
                                va.status === 'denied' ? 'bg-red-100 text-red-800' :
                                'bg-yellow-100 text-yellow-800'
                              }`}>
                                {va.status === 'approved' ? 'Approved' :
                                 va.status === 'denied' ? 'Denied' :
                                 'Pending'}
                              </span>
                            </div>
                            
                            {/* Tooltip */}
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-10">
                              <div className="bg-slate-900 text-white text-xs rounded-lg py-2 px-3 shadow-lg whitespace-nowrap">
                                <div className="font-semibold mb-1">{acc.name}</div>
                                {acc.description && (
                                  <div className="text-slate-300 text-xs">{acc.description}</div>
                                )}
                                {va.denied_reason && (
                                  <div className="text-red-300 text-xs mt-1">Reason: {va.denied_reason}</div>
                                )}
                                <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900"></div>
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


            {activeTab === 'payout' && profile?.is_business && (
              <>
                {/* Stripe Connect Onboarding */}
                <div className="mb-6 sm:mb-8">
                  <VendorStripeOnboarding />
                </div>
                
                <form onSubmit={handleSavePayout} className="space-y-4 sm:space-y-6">
                  <div className="p-3 sm:p-4 bg-amber-50 border border-amber-200 rounded-lg mb-4 sm:mb-6">
                    <p className="text-xs sm:text-sm text-amber-800">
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                    placeholder="1234567890"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-sm sm:text-base"
                >
                  {loading ? (
                    <>
                      <Loader className="w-4 h-4 sm:w-5 sm:h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                      Save Changes
                    </>
                  )}
                </button>
              </form>
              </>
            )}

            {activeTab === 'opening-hours' && (profile?.account_type === 'vendor' || profile?.account_type === 'corporate' || profile?.is_corporate_account) && (
              <div className="space-y-4 sm:space-y-6">
                <div>
                  <h3 className="text-lg sm:text-xl font-semibold text-slate-900 mb-2">Business Hours</h3>
                  <p className="text-xs sm:text-sm text-slate-600 mb-4 sm:mb-6">
                    Set your business hours. Listings will be unavailable outside these hours.
                  </p>
                </div>

                <form onSubmit={handleSaveBusinessHours} className="space-y-3 sm:space-y-4">
                  {days.map((day) => {
                    const hours = businessHours[day.key];
                    return (
                      <div key={day.key} className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 p-3 sm:p-4 border border-slate-200 rounded-lg">
                        <div className="w-full sm:w-32 flex-shrink-0">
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
                          <div className="flex items-center gap-2 flex-1 w-full sm:w-auto">
                            <input
                              type="time"
                              value={hours.start}
                              onChange={(e) => updateBusinessHour(day.key, 'start', e.target.value)}
                              className="flex-1 sm:flex-none px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                            />
                            <span className="text-sm text-slate-600">to</span>
                            <input
                              type="time"
                              value={hours.end}
                              onChange={(e) => updateBusinessHour(day.key, 'end', e.target.value)}
                              className="flex-1 sm:flex-none px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                            />
                          </div>
                        )}
                        {!hours.open && (
                          <span className="text-sm text-slate-500 flex-1">Closed</span>
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-slate-900 text-white py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-sm sm:text-base"
                  >
                    {loading ? (
                      <>
                        <Loader className="w-5 h-5 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-5 h-5 mr-2" />
                        Save Business Hours
                      </>
                    )}
                  </button>
                </form>

                <div className="border-t border-slate-200 pt-4 sm:pt-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
                    <div>
                      <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-1">Business Closures</h3>
                      <p className="text-xs sm:text-sm text-slate-600">
                        Mark dates when your business will be closed. All listings will be unavailable during these periods.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowClosuresModal(true)}
                      className="px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
                    >
                      <Calendar className="w-4 h-4" />
                      Add Closure
                    </button>
                  </div>

                  {businessClosures.length === 0 ? (
                    <div className="p-6 sm:p-8 bg-slate-50 rounded-lg border border-slate-200 text-center">
                      <Calendar className="w-10 h-10 sm:w-12 sm:h-12 text-slate-400 mx-auto mb-3" />
                      <p className="text-sm sm:text-base text-slate-600">No business closures scheduled</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {businessClosures.map((closure) => (
                        <div key={closure.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 sm:p-4 bg-slate-50 rounded-lg border border-slate-200">
                          <div>
                            <p className="font-medium text-slate-900">
                              {new Date(closure.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                              {closure.start_date !== closure.end_date && (
                                <> - {new Date(closure.end_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</>
                              )}
                            </p>
                            {closure.reason && (
                              <p className="text-sm text-slate-600 mt-1">{closure.reason}</p>
                            )}
                          </div>
                          <button
                            onClick={() => handleDeleteClosure(closure.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete closure"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Business Closures Modal */}
                {showClosuresModal && (
                  <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
                      <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-semibold text-slate-900">Add Business Closure</h3>
                        <button
                          onClick={() => {
                            setShowClosuresModal(false);
                            setClosureStartDate('');
                            setClosureEndDate('');
                            setClosureReason('');
                            setError('');
                          }}
                          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <X className="w-5 h-5 text-slate-600" />
                        </button>
                      </div>

                      {error && (
                        <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
                          {error}
                        </div>
                      )}

                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            Start Date <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="date"
                            value={closureStartDate}
                            onChange={(e) => setClosureStartDate(e.target.value)}
                            min={new Date().toISOString().split('T')[0]}
                            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            End Date <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="date"
                            value={closureEndDate}
                            onChange={(e) => setClosureEndDate(e.target.value)}
                            min={closureStartDate || new Date().toISOString().split('T')[0]}
                            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            Reason (Optional)
                          </label>
                          <input
                            type="text"
                            value={closureReason}
                            onChange={(e) => setClosureReason(e.target.value)}
                            placeholder="e.g., Annual holiday closure"
                            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>

                        <div className="flex gap-3 pt-4">
                          <button
                            type="button"
                            onClick={() => {
                              setShowClosuresModal(false);
                              setClosureStartDate('');
                              setClosureEndDate('');
                              setClosureReason('');
                              setError('');
                            }}
                            className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleAddClosure}
                            disabled={loading || !closureStartDate || !closureEndDate}
                            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {loading ? 'Adding...' : 'Add Closure'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'insurance' && (
              <div className="space-y-4 sm:space-y-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-3 sm:mb-4">Insurance Certificates</h2>
                  <p className="text-sm sm:text-base text-slate-600 mb-4 sm:mb-6">
                    Upload your insurance certificates for approval. Once approved, they will be visible to equipment owners when you make bookings.
                  </p>
                </div>

                {/* Upload New Insurance Certificate */}
                <div className="bg-slate-50 rounded-xl p-4 sm:p-6 border border-slate-200">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Upload New Certificate</h3>
                  <div className="space-y-3 sm:space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Certificate Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={insuranceName}
                        onChange={(e) => setInsuranceName(e.target.value)}
                        placeholder="e.g., Public Liability Insurance"
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Start Date <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={insuranceStartDate}
                          onChange={(e) => setInsuranceStartDate(e.target.value)}
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Expiry Date <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={insuranceExpiryDate}
                          onChange={(e) => setInsuranceExpiryDate(e.target.value)}
                          min={insuranceStartDate || new Date().toISOString().split('T')[0]}
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Certificate File <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => setInsuranceFile(e.target.files?.[0] || null)}
                        className="w-full px-3 sm:px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                      />
                      <p className="text-xs text-slate-500 mt-1">PDF, JPG, or PNG. Max 10MB</p>
                    </div>

                    <button
                      onClick={handleInsuranceUpload}
                      disabled={uploadingInsurance || !insuranceFile || !insuranceName || !insuranceStartDate || !insuranceExpiryDate}
                      className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {uploadingInsurance ? (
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
                  </div>
                </div>

                {/* Current Insurance Certificates */}
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Your Insurance Certificates</h3>
                  {insuranceCertificates.length === 0 ? (
                    <div className="bg-slate-50 rounded-xl p-6 sm:p-8 text-center border border-slate-200">
                      <Shield className="w-10 h-10 sm:w-12 sm:h-12 text-slate-400 mx-auto mb-3 sm:mb-4" />
                      <p className="text-sm sm:text-base text-slate-600">No insurance certificates uploaded yet</p>
                    </div>
                  ) : (
                    <div className="space-y-3 sm:space-y-4">
                      {insuranceCertificates.map((cert) => {
                        const isExpired = new Date(cert.expiry_date) < new Date();
                        const isActive = cert.status === 'approved' && !isExpired;
                        return (
                          <div key={cert.id} className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4">
                            <div className="flex flex-col sm:flex-row items-start sm:items-start justify-between gap-3">
                              <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                                  <FileText className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-2">
                                    <h4 className="font-semibold text-sm sm:text-base text-slate-900 break-words">{cert.certificate_name}</h4>
                                    {isActive && (
                                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-600 flex-shrink-0" />
                                    )}
                                  </div>
                                  <div className="text-xs sm:text-sm text-slate-600 space-y-1">
                                    <p>
                                      <span className="font-medium">Valid:</span> {new Date(cert.start_date).toLocaleDateString()} - {new Date(cert.expiry_date).toLocaleDateString()}
                                    </p>
                                    {cert.category_coverage && cert.category_coverage.length > 0 && (
                                      <p>
                                        <span className="font-medium">Covers:</span> {cert.category_coverage.length} categor{cert.category_coverage.length === 1 ? 'y' : 'ies'}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 mt-2">
                                    <span className={`inline-block px-2 sm:px-3 py-1 rounded-full text-xs font-medium ${
                                      cert.status === 'approved' 
                                        ? (isExpired ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800')
                                        : cert.status === 'denied' 
                                        ? 'bg-red-100 text-red-800'
                                        : 'bg-yellow-100 text-yellow-800'
                                    }`}>
                                      {cert.status === 'approved' 
                                        ? (isExpired ? 'Expired' : 'Approved')
                                        : cert.status === 'denied' 
                                        ? 'Denied'
                                        : 'Pending Review'}
                                    </span>
                                    {isExpired && cert.status === 'approved' && (
                                      <span className="text-xs text-amber-600">Certificate has expired</span>
                                    )}
                                  </div>
                                  {cert.denied_reason && (
                                    <p className="text-xs text-red-600 mt-2 break-words">Reason: {cert.denied_reason}</p>
                                  )}
                                </div>
                              </div>
                              <a
                                href={cert.certificate_file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 sm:px-4 py-2 text-xs sm:text-sm bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors flex items-center gap-2 flex-shrink-0"
                              >
                                <FileText className="w-4 h-4" />
                                View
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'email' && (
              <form onSubmit={handleSaveEmailPreferences} className="space-y-4 sm:space-y-6">
                <div className="p-3 sm:p-4 bg-blue-50 border border-blue-200 rounded-lg mb-4 sm:mb-6">
                  <p className="text-xs sm:text-sm text-blue-800">
                    <strong>Email Preferences:</strong> Control which email notifications you receive. You can always update these settings.
                  </p>
                </div>

                <div className="space-y-3 sm:space-y-4">
                  <label className="flex items-start gap-3 p-3 sm:p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_booking_confirmations}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_booking_confirmations: e.target.checked })}
                      className="mt-0.5 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm sm:text-base text-slate-900">Booking Confirmations</div>
                      <div className="text-xs sm:text-sm text-slate-600">Receive email when a booking is confirmed</div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 sm:p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_booking_updates}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_booking_updates: e.target.checked })}
                      className="mt-0.5 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm sm:text-base text-slate-900">Booking Updates</div>
                      <div className="text-xs sm:text-sm text-slate-600">Receive email when booking status changes (cancelled, completed, etc.)</div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 sm:p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_after_action_reports}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_after_action_reports: e.target.checked })}
                      className="mt-0.5 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm sm:text-base text-slate-900">After-Action Reports</div>
                      <div className="text-xs sm:text-sm text-slate-600">Receive email with after-action reports and collection documentation</div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 sm:p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_daily_reminders}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_daily_reminders: e.target.checked })}
                      className="mt-0.5 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm sm:text-base text-slate-900">Daily Reminders</div>
                      <div className="text-xs sm:text-sm text-slate-600">Receive daily email reminders about upcoming bookings</div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 sm:p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_marketing}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_marketing: e.target.checked })}
                      className="mt-0.5 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm sm:text-base text-slate-900">Marketing & Promotions</div>
                      <div className="text-xs sm:text-sm text-slate-600">Receive occasional emails about new features and promotions</div>
                    </div>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-sm sm:text-base"
                >
                  {loading ? (
                    <>
                      <Loader className="w-4 h-4 sm:w-5 sm:h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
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
onAutocomplete';

type AccountSettingsProps = {
  onNavigate: (page: string) => void;
};

export default function AccountSettings({ onNavigate }: AccountSettingsProps) {
  const { profile, user, signOut } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const tabParam = searchParams.get('tab');
  const activeTab = tabParam || 'personal';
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
    slug: '',
    subdomain: '',
    is_pro_account: false,
  });
  
  const [slugError, setSlugError] = useState('');
  const [subdomainError, setSubdomainError] = useState('');
  const [generatingSlug, setGeneratingSlug] = useState(false);
  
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
  const [fullAddress, setFullAddress] = useState('');
  const [addressLat, setAddressLat] = useState<number | undefined>();
  const [addressLng, setAddressLng] = useState<number | undefined>();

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

  // Business hours state
  const [businessHours, setBusinessHours] = useState<Record<string, { open: boolean; start: string; end: string }>>({
    monday: { open: true, start: '09:00', end: '17:00' },
    tuesday: { open: true, start: '09:00', end: '17:00' },
    wednesday: { open: true, start: '09:00', end: '17:00' },
    thursday: { open: true, start: '09:00', end: '17:00' },
    friday: { open: true, start: '09:00', end: '17:00' },
    saturday: { open: false, start: '09:00', end: '17:00' },
    sunday: { open: false, start: '09:00', end: '17:00' },
  });

  // Business closures state
  const [businessClosures, setBusinessClosures] = useState<any[]>([]);
  const [showClosuresModal, setShowClosuresModal] = useState(false);
  const [closureStartDate, setClosureStartDate] = useState('');
  const [closureEndDate, setClosureEndDate] = useState('');
  const [closureReason, setClosureReason] = useState('');

  // Insurance certificates state
  const [insuranceCertificates, setInsuranceCertificates] = useState<any[]>([]);
  const [insuranceFile, setInsuranceFile] = useState<File | null>(null);
  const [insuranceName, setInsuranceName] = useState('');
  const [insuranceStartDate, setInsuranceStartDate] = useState('');
  const [insuranceExpiryDate, setInsuranceExpiryDate] = useState('');
  const [uploadingInsurance, setUploadingInsurance] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);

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
        slug: (profile as any).slug || '',
        subdomain: (profile as any).subdomain || '',
        is_pro_account: (profile as any).is_pro_account || false,
      });
      
      // Fetch accreditations if corporate/pro account
      if (profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) {
        fetchAvailableAccreditations();
        fetchVendorAccreditations();
      }
      setLogoPreview(profile.logo_url || '');
      const addr = [
        profile.address_line1,
        profile.address_line2,
        profile.city,
        profile.state,
        profile.postal_code,
        profile.country
      ].filter(Boolean).join(', ');
      setFullAddress(addr || '');
      setAddressLat(profile.business_address_lat);
      setAddressLng(profile.business_address_lng);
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

      // Load business hours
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

      // Load business closures if vendor/corporate
      if (profile?.is_business || profile?.account_type === 'vendor' || profile?.account_type === 'corporate') {
        fetchBusinessClosures();
      }

      // Load insurance certificates
      fetchInsuranceCertificates();
      fetchCategories();
    }
  }, [profile, user?.id]);

  const fetchBusinessClosures = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from('business_closures')
        .select('*')
        .eq('vendor_id', user.id)
        .order('start_date', { ascending: true });

      if (error) throw error;
      setBusinessClosures(data || []);
    } catch (err: any) {
      console.error('Error fetching business closures:', err);
    }
  };

  const handleSaveBusinessHours = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ business_hours: businessHours })
        .eq('id', user?.id);

      if (updateError) throw updateError;
      setSuccess('Business hours updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update business hours');
    } finally {
      setLoading(false);
    }
  };

  const handleAddClosure = async () => {
    if (!closureStartDate || !closureEndDate) {
      setError('Please select both start and end dates');
      return;
    }

    if (new Date(closureEndDate) < new Date(closureStartDate)) {
      setError('End date must be after start date');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { error: insertError } = await supabase
        .from('business_closures')
        .insert({
          vendor_id: user?.id,
          start_date: closureStartDate,
          end_date: closureEndDate,
          reason: closureReason || null,
        });

      if (insertError) throw insertError;
      setSuccess('Business closure added successfully');
      setClosureStartDate('');
      setClosureEndDate('');
      setClosureReason('');
      setShowClosuresModal(false);
      fetchBusinessClosures();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to add business closure');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClosure = async (closureId: string) => {
    if (!confirm('Are you sure you want to delete this closure period?')) return;

    setLoading(true);
    setError('');
    try {
      const { error: deleteError } = await supabase
        .from('business_closures')
        .delete()
        .eq('id', closureId)
        .eq('vendor_id', user?.id);

      if (deleteError) throw deleteError;
      setSuccess('Business closure deleted successfully');
      fetchBusinessClosures();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to delete business closure');
    } finally {
      setLoading(false);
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

      // Validate slug uniqueness if changed
      if (businessData.slug) {
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('id')
          .eq('slug', businessData.slug)
          .neq('id', user?.id)
          .maybeSingle();
        
        if (existingProfile) {
          setSlugError('This slug is already taken. Please choose another.');
          setLoading(false);
          return;
        }
      }

      // Validate subdomain uniqueness if changed
      if (businessData.subdomain) {
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('id')
          .eq('subdomain', businessData.subdomain)
          .neq('id', user?.id)
          .maybeSingle();
        
        if (existingProfile) {
          setSubdomainError('This subdomain is already taken. Please choose another.');
          setLoading(false);
          return;
        }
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
          slug: businessData.slug || null,
          subdomain: businessData.subdomain || null,
          is_pro_account: businessData.is_pro_account,
          // Also save address data
          ...addressData,
          business_address: fullAddress,
          business_address_lat: addressLat,
          business_address_lng: addressLng,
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

  const handleAddressChange = (addr: string, lat?: number, lng?: number, cityName?: string, postalCode?: string) => {
    setFullAddress(addr);
    setAddressLat(lat);
    setAddressLng(lng);
    
    // Parse address components
    const parts = addr.split(',').map(p => p.trim());
    if (parts.length > 0) setAddressData(prev => ({ ...prev, address_line1: parts[0] }));
    if (parts.length > 1) setAddressData(prev => ({ ...prev, address_line2: parts[1] }));
    if (parts.length > 2 || cityName) setAddressData(prev => ({ ...prev, city: parts[2] || cityName || '' }));
    if (parts.length > 3) setAddressData(prev => ({ ...prev, state: parts[3] }));
    // Use postal_code from Google Places API if available, otherwise try to parse from address string
    if (postalCode) {
      setAddressData(prev => ({ ...prev, postal_code: postalCode }));
    } else if (parts.length > 4) {
      setAddressData(prev => ({ ...prev, postal_code: parts[4] }));
    }
    if (parts.length > 5) setAddressData(prev => ({ ...prev, country: parts[5] }));
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          ...addressData,
          business_address: fullAddress,
          business_address_lat: addressLat,
          business_address_lng: addressLng,
        })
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

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('id, name')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (error) throw error;
      setCategories(data || []);
    } catch (err: any) {
      console.error('Error fetching categories:', err);
    }
  };

  const fetchInsuranceCertificates = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from('insurance_certificates')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setInsuranceCertificates(data || []);
    } catch (err: any) {
      console.error('Error fetching insurance certificates:', err);
    }
  };

  const handleInsuranceUpload = async () => {
    if (!insuranceFile || !user || !insuranceName || !insuranceStartDate || !insuranceExpiryDate) {
      setError('Please fill in all fields and select a certificate file');
      return;
    }

    if (new Date(insuranceExpiryDate) < new Date(insuranceStartDate)) {
      setError('Expiry date must be after start date');
      return;
    }

    setUploadingInsurance(true);
    setError('');
    try {
      // Upload file to storage
      const fileExt = insuranceFile.name.split('.').pop();
      const fileName = `insurance/${user.id}/${Date.now()}-${insuranceFile.name}`;
      
      const { error: uploadError } = await supabase.storage
        .from('business-assets')
        .upload(fileName, insuranceFile);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('business-assets')
        .getPublicUrl(fileName);

      // Verify we have a valid user ID
      if (!user?.id) {
        throw new Error('User not authenticated. Please sign in again.');
      }

      // Get current session to verify auth.uid() matches user.id
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) {
        throw new Error('No active session found. Please sign in again.');
      }
      
      if (session.user.id !== user.id) {
        console.warn('User ID mismatch:', { sessionUserId: session.user.id, userObjectId: user.id });
      }

      // Create insurance certificate record using RPC function to bypass RLS
      console.log('Inserting insurance certificate:', {
        user_id: session.user.id,
        auth_uid: session.user.id,
        hasFile: !!publicUrl,
        certificate_name: insuranceName.trim(),
        start_date: insuranceStartDate,
        expiry_date: insuranceExpiryDate,
      });

      // Try RPC function first (bypasses RLS)
      const { data: certificateId, error: rpcError } = await supabase
        .rpc('insert_insurance_certificate', {
          p_user_id: session.user.id,
          p_certificate_file_url: publicUrl,
          p_certificate_name: insuranceName.trim(),
          p_start_date: insuranceStartDate,
          p_expiry_date: insuranceExpiryDate,
        });

      if (rpcError) {
        console.error('RPC function error:', rpcError);
        
        // If function doesn't exist (42883), try direct insert as fallback
        if (rpcError.code === '42883' || rpcError.message?.includes('function') || rpcError.message?.includes('does not exist')) {
          console.warn('RPC function not found, trying direct insert...');
          
          // Fallback to direct insert
          const { data: insertData_result, error: insertError } = await supabase
            .from('insurance_certificates')
            .insert({
              user_id: session.user.id,
              certificate_file_url: publicUrl,
              certificate_name: insuranceName.trim(),
              start_date: insuranceStartDate,
              expiry_date: insuranceExpiryDate,
              status: 'pending',
            })
            .select();

          if (insertError) {
            console.error('Direct insert error:', insertError);
            console.error('Error details:', {
              code: insertError.code,
              message: insertError.message,
              details: insertError.details,
              hint: insertError.hint,
            });
            
            if (insertError.code === '42501' || insertError.message?.includes('row-level security')) {
              throw new Error('Permission denied. Please run the database migration "20250201000008_create_insert_insurance_certificate_function.sql" in your Supabase SQL editor to fix this issue.');
            }
            
            throw insertError;
          }
          
          console.log('Insurance certificate inserted successfully via direct insert:', insertData_result);
        } else {
          // RPC function exists but failed for another reason
          console.error('RPC function error details:', {
            code: rpcError.code,
            message: rpcError.message,
            details: rpcError.details,
            hint: rpcError.hint,
          });
          
          if (rpcError.code === '42501' || rpcError.message?.includes('row-level security')) {
            throw new Error('Permission denied. Please ensure the database migration has been applied correctly.');
          }
          
          throw rpcError;
        }
      } else {
        console.log('Insurance certificate inserted successfully via RPC:', certificateId);
      }

      setInsuranceFile(null);
      setInsuranceName('');
      setInsuranceStartDate('');
      setInsuranceExpiryDate('');
      fetchInsuranceCertificates();
      setSuccess('Insurance certificate uploaded successfully! It will be reviewed by an administrator.');
      setTimeout(() => setSuccess(''), 5000);
    } catch (err: any) {
      console.error('Error uploading insurance certificate:', err);
      setError(err.message || 'Failed to upload insurance certificate');
    } finally {
      setUploadingInsurance(false);
    }
  };

  const tabs = [
    { id: 'personal', label: 'Personal', icon: User },
    ...(profile?.is_business ? [
      { id: 'business', label: 'Business', icon: Building },
      { id: 'payout', label: 'Banking', icon: CreditCard },
    ] : []),
    ...((profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) ? [
      { id: 'accreditations', label: 'Accreditations', icon: Award },
    ] : []),
    ...((profile?.account_type === 'vendor' || profile?.account_type === 'corporate' || profile?.is_corporate_account) ? [
      { id: 'opening-hours', label: 'Opening Hours', icon: Clock },
    ] : []),
    { id: 'insurance', label: 'Insurance', icon: Shield },
    { id: 'email', label: 'Emails', icon: Mail },
  ];

  return (
    <div className="min-h-screen bg-slate-50 py-4 sm:py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="mb-4 sm:mb-8">
          <button
            onClick={() => onNavigate('home')}
            className="hidden md:flex text-slate-600 hover:text-slate-900 items-center text-sm mb-3 sm:mb-4"
          >
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
          <h1 className="hidden md:block text-2xl sm:text-3xl font-bold text-slate-900">Account Settings</h1>
          <p className="hidden md:block text-sm sm:text-base text-slate-600 mt-1 sm:mt-2">Manage your account details and preferences</p>
        </div>

        {success && (
          <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg text-sm sm:text-base">
            {success}
          </div>
        )}

        {error && (
          <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm sm:text-base">
            {error}
          </div>
        )}

        <div className="bg-white rounded-xl sm:rounded-2xl shadow-lg overflow-hidden">
          {/* Mobile: Swipe Navigation */}
          <div className="md:hidden">
            {!tabParam ? (
              // Tab List View - Show when no tab is selected
              <div className="flex flex-col">
                <div className="p-4 border-b border-slate-200 bg-slate-50">
                  <h2 className="text-lg font-bold text-slate-900">Account Settings</h2>
                </div>
                <div className="flex flex-col">
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setSearchParams({ tab: tab.id })}
                        className="w-full flex-shrink-0 px-4 py-4 text-sm font-medium transition-colors flex items-center gap-3 whitespace-nowrap text-slate-700 hover:text-slate-900 hover:bg-slate-50 border-b border-slate-100"
                      >
                        <Icon className="w-5 h-5 flex-shrink-0" />
                        <span>{tab.label}</span>
                        <ChevronRight className="w-4 h-4 ml-auto text-slate-400" />
                      </button>
                    );
                  })}
                  {/* Sign Out Button */}
                  <button
                    onClick={async () => {
                      try {
                        await signOut();
                        const keys = Object.keys(localStorage);
                        keys.forEach(key => {
                          if (key.startsWith('checkout_draft_') || key.startsWith('createListing_draft')) {
                            localStorage.removeItem(key);
                          }
                        });
                        await new Promise(resolve => setTimeout(resolve, 150));
                        window.location.href = "/";
                      } catch (err) {
                        console.error("Error signing out:", err);
                        window.location.href = "/";
                      }
                    }}
                    className="w-full flex-shrink-0 px-4 py-4 text-sm font-medium transition-colors flex items-center gap-3 whitespace-nowrap text-red-600 hover:text-red-700 hover:bg-red-50 border-t border-slate-200 mt-auto"
                  >
                    <LogOut className="w-5 h-5 flex-shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              // Individual Tab Content View with Back Button
              <div className="animate-slide-in-right">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
                  <button
                    onClick={() => {
                      setSearchParams({});
                      setShowMobileList(true);
                    }}
                    className="p-2 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <ChevronRight className="w-5 h-5 text-slate-700 rotate-180" />
                  </button>
                  <h2 className="text-lg font-bold text-slate-900">
                    {tabs.find(t => t.id === activeTab)?.label || 'Settings'}
                  </h2>
                </div>
              </div>
            )}
          </div>

          {/* Desktop: Horizontal Tabs */}
          <div className="hidden md:block">
            <div className="overflow-x-auto">
              <div className="flex border-b border-slate-200 min-w-max sm:min-w-0">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setSearchParams({ tab: tab.id })}
                      className={`flex-shrink-0 px-3 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap ${
                        activeTab === tab.id
                          ? 'text-slate-900 border-b-2 border-slate-900 bg-slate-50'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div className={`p-4 sm:p-6 lg:p-8 ${!tabParam ? 'md:block hidden' : ''}`}>
            {activeTab === 'personal' && (
              <form onSubmit={handleSavePersonal} className="space-y-4 sm:space-y-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={personalData.full_name}
                    onChange={(e) => setPersonalData({ ...personalData, full_name: e.target.value })}
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent bg-slate-50 text-sm sm:text-base"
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                    placeholder="+1 (555) 123-4567"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-sm sm:text-base"
                >
                  {loading ? (
                    <>
                      <Loader className="w-4 h-4 sm:w-5 sm:h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                      Save Changes
                    </>
                  )}
                </button>
              </form>
            )}

            {activeTab === 'business' && profile?.is_business && (
              <>
                <form onSubmit={handleSaveBusiness} className="space-y-4 sm:space-y-6">
                {/* Only show logo upload for corporate and pro accounts */}
                {(profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Business Logo
                  </label>
                  <div className="flex flex-col sm:flex-row items-start gap-4">
                    {logoPreview ? (
                      <div className="relative">
                        <img
                          src={logoPreview}
                          alt="Business logo"
                          className="w-24 h-24 sm:w-32 sm:h-32 object-contain border-2 border-slate-200 rounded-lg bg-white p-2"
                        />
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600 transition-colors shadow-md"
                        >
                          <X className="w-3 h-3 sm:w-4 sm:h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="w-24 h-24 sm:w-32 sm:h-32 border-2 border-dashed border-slate-300 rounded-lg flex items-center justify-center bg-slate-50">
                        <Upload className="w-6 h-6 sm:w-8 sm:h-8 text-slate-400" />
                      </div>
                    )}
                    <div className="flex-1 w-full sm:w-auto">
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
                        className="inline-block px-3 sm:px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer font-medium text-sm sm:text-base"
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

                {/* Two Column Layout for Business Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Business Name
                    </label>
                    <input
                      type="text"
                      value={businessData.business_name}
                      onChange={(e) => setBusinessData({ ...businessData, business_name: e.target.value })}
                      className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                      className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                      placeholder="12-3456789"
                    />
                  </div>
                </div>

                {/* Profile URL Slug - For vendors and corporate accounts */}
                {(profile?.account_type === 'vendor' || profile?.account_type === 'corporate' || profile?.is_corporate_account) && (
                  <div className="border-t border-slate-200 pt-4 sm:pt-6 mt-4 sm:mt-6">
                    <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Profile URL</h3>
                    
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Profile Slug <span className="text-slate-500 text-xs">(e.g., test-equipment-rentals)</span>
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={businessData.slug}
                            onChange={(e) => {
                              const slug = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
                              setBusinessData({ ...businessData, slug });
                              setSlugError('');
                            }}
                            className="flex-1 px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                            placeholder="test-equipment-rentals"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (!businessData.business_name && !profile?.company_name) {
                                setSlugError('Please enter a business name first');
                                return;
                              }
                              setGeneratingSlug(true);
                              try {
                                const nameToSlug = businessData.business_name || profile?.company_name || profile?.business_name || '';
                                const { data, error } = await supabase.rpc('generate_slug', {
                                  input_text: nameToSlug
                                });
                                if (error) throw error;
                                const { data: uniqueSlug } = await supabase.rpc('ensure_unique_slug', {
                                  base_slug: data,
                                  exclude_id: user?.id || null
                                });
                                setBusinessData({ ...businessData, slug: uniqueSlug || data });
                              } catch (err: any) {
                                setSlugError(err.message || 'Failed to generate slug');
                              } finally {
                                setGeneratingSlug(false);
                              }
                            }}
                            disabled={generatingSlug}
                            className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors text-sm font-medium disabled:opacity-50"
                          >
                            {generatingSlug ? 'Generating...' : 'Generate'}
                          </button>
                        </div>
                        {businessData.slug && (
                          <p className="text-xs text-slate-500 mt-1">
                            Your profile URL: <span className="font-mono text-slate-700">https://usehyro.com/vendor/{businessData.slug}</span>
                          </p>
                        )}
                        {slugError && (
                          <p className="text-xs text-red-600 mt-1">{slugError}</p>
                        )}
                      </div>

                      {/* Subdomain - Only for pro accounts */}
                      {businessData.is_pro_account && (
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            Custom Subdomain <span className="text-slate-500 text-xs">(e.g., testequipmentrentals)</span>
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={businessData.subdomain}
                              onChange={(e) => {
                                const subdomain = e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '');
                                setBusinessData({ ...businessData, subdomain });
                                setSubdomainError('');
                              }}
                              className="flex-1 px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                              placeholder="testequipmentrentals"
                            />
                            <span className="text-slate-600 text-sm">.usehyro.com</span>
                          </div>
                          {businessData.subdomain && (
                            <p className="text-xs text-slate-500 mt-1">
                              Your custom domain: <span className="font-mono text-slate-700">https://{businessData.subdomain}.usehyro.com</span>
                            </p>
                          )}
                          {subdomainError && (
                            <p className="text-xs text-red-600 mt-1">{subdomainError}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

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
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            VAT Registration Number <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={businessData.vat_registration_number}
                            onChange={(e) => setBusinessData({ ...businessData, vat_registration_number: e.target.value })}
                            className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                            placeholder="e.g., GB123456789"
                            required={businessData.is_vat_registered}
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            Company Number (if Ltd company)
                          </label>
                          <input
                            type="text"
                            value={businessData.company_number}
                            onChange={(e) => setBusinessData({ ...businessData, company_number: e.target.value })}
                            className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                            placeholder="Optional"
                          />
                        </div>
                      </div>
                    )}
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base resize-y"
                  />
                  <p className="text-xs text-slate-500 mt-1">This description will appear on your vendor profile</p>
                </div>
                )}

                {/* Business Address Section */}
                <div className="border-t border-slate-200 pt-4 sm:pt-6 mt-4 sm:mt-6">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Business Address</h3>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Address <span className="text-slate-500 text-xs">(Use Google autocomplete)</span>
                    </label>
                    <LocationAutocomplete
                      value={fullAddress}
                      onChange={handleAddressChange}
                      placeholder="Enter your business address"
                    />
                    {fullAddress && (
                      <p className="text-xs text-slate-500 mt-1">
                        Selected: {fullAddress}
                      </p>
                    )}
                  </div>

                  <div className="border-t border-slate-200 pt-4 sm:pt-6 mt-4 sm:mt-6">
                    <h4 className="text-sm font-semibold text-slate-700 mb-3 sm:mb-4">Or enter manually:</h4>
                  </div>

                  <div className="space-y-4 sm:space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Address Line 1
                      </label>
                      <input
                        type="text"
                        value={addressData.address_line1}
                        onChange={(e) => setAddressData({ ...addressData, address_line1: e.target.value })}
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                        placeholder="Apt 4B"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          City
                        </label>
                        <input
                          type="text"
                          value={addressData.city}
                          onChange={(e) => setAddressData({ ...addressData, city: e.target.value })}
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                          placeholder="NY"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Postal Code
                        </label>
                        <input
                          type="text"
                          value={addressData.postal_code}
                          onChange={(e) => setAddressData({ ...addressData, postal_code: e.target.value })}
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                          placeholder="United States"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-sm sm:text-base"
                >
                  {loading ? (
                    <>
                      <Loader className="w-4 h-4 sm:w-5 sm:h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                      Save Changes
                    </>
                  )}
                </button>
              </form>
              </>
            )}

            {activeTab === 'accreditations' && (profile?.account_type === 'corporate' || profile?.account_type === 'pro' || profile?.is_corporate_account) && (
              <div className="space-y-4 sm:space-y-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-3 sm:mb-4">Manage Accreditations</h2>
                  <p className="text-sm sm:text-base text-slate-600 mb-4 sm:mb-6">
                    Select an accreditation and upload your certification file. Once approved, it will appear on your vendor profile.
                  </p>
                </div>

                {/* Request New Accreditation */}
                <div className="bg-slate-50 rounded-xl p-4 sm:p-6 border border-slate-200">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Request New Accreditation</h3>
                  <div className="space-y-3 sm:space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Select Accreditation
                      </label>
                      <select
                        value={selectedAccreditation}
                        onChange={(e) => setSelectedAccreditation(e.target.value)}
                        className="w-full px-3 sm:px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm sm:text-base"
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
                          className="w-full px-3 sm:px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm sm:text-base"
                        />
                        <p className="text-xs text-slate-500 mt-1">PDF, JPG, or PNG. Max 10MB</p>
                      </div>
                    )}

                    {selectedAccreditation && certificationFile && (
                      <button
                        onClick={() => handleCertificationUpload(selectedAccreditation)}
                        disabled={uploadingCertification}
                        className="w-full px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm sm:text-base"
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
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Your Accreditations</h3>
                  {vendorAccreditations.length === 0 ? (
                    <div className="bg-slate-50 rounded-xl p-6 sm:p-8 text-center border border-slate-200">
                      <Award className="w-10 h-10 sm:w-12 sm:h-12 text-slate-400 mx-auto mb-3 sm:mb-4" />
                      <p className="text-sm sm:text-base text-slate-600">No accreditations yet</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                      {vendorAccreditations.map((va) => {
                        const acc = va.accreditation || {};
                        return (
                          <div 
                            key={va.id} 
                            className="relative group bg-white border border-slate-200 rounded-xl p-3 sm:p-4 hover:border-teal-300 transition-colors cursor-pointer"
                          >
                            <div className="flex flex-col items-center text-center">
                              {acc.icon_url ? (
                                <img 
                                  src={acc.icon_url} 
                                  alt={acc.name} 
                                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg object-contain border border-slate-200 p-1.5 sm:p-2 bg-white mb-2 sm:mb-3" 
                                />
                              ) : (
                                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center mb-2 sm:mb-3 border border-slate-200">
                                  <Award className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                                </div>
                              )}
                              <h4 className="font-semibold text-slate-900 text-xs sm:text-sm mb-1.5 sm:mb-2 line-clamp-2">{acc.name}</h4>
                              <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                                va.status === 'approved' ? 'bg-green-100 text-green-800' :
                                va.status === 'denied' ? 'bg-red-100 text-red-800' :
                                'bg-yellow-100 text-yellow-800'
                              }`}>
                                {va.status === 'approved' ? 'Approved' :
                                 va.status === 'denied' ? 'Denied' :
                                 'Pending'}
                              </span>
                            </div>
                            
                            {/* Tooltip */}
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-10">
                              <div className="bg-slate-900 text-white text-xs rounded-lg py-2 px-3 shadow-lg whitespace-nowrap">
                                <div className="font-semibold mb-1">{acc.name}</div>
                                {acc.description && (
                                  <div className="text-slate-300 text-xs">{acc.description}</div>
                                )}
                                {va.denied_reason && (
                                  <div className="text-red-300 text-xs mt-1">Reason: {va.denied_reason}</div>
                                )}
                                <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900"></div>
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


            {activeTab === 'payout' && profile?.is_business && (
              <>
                {/* Stripe Connect Onboarding */}
                <div className="mb-6 sm:mb-8">
                  <VendorStripeOnboarding />
                </div>
                
                <form onSubmit={handleSavePayout} className="space-y-4 sm:space-y-6">
                  <div className="p-3 sm:p-4 bg-amber-50 border border-amber-200 rounded-lg mb-4 sm:mb-6">
                    <p className="text-xs sm:text-sm text-amber-800">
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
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
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm sm:text-base"
                    placeholder="1234567890"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-sm sm:text-base"
                >
                  {loading ? (
                    <>
                      <Loader className="w-4 h-4 sm:w-5 sm:h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                      Save Changes
                    </>
                  )}
                </button>
              </form>
              </>
            )}

            {activeTab === 'opening-hours' && (profile?.account_type === 'vendor' || profile?.account_type === 'corporate' || profile?.is_corporate_account) && (
              <div className="space-y-4 sm:space-y-6">
                <div>
                  <h3 className="text-lg sm:text-xl font-semibold text-slate-900 mb-2">Business Hours</h3>
                  <p className="text-xs sm:text-sm text-slate-600 mb-4 sm:mb-6">
                    Set your business hours. Listings will be unavailable outside these hours.
                  </p>
                </div>

                <form onSubmit={handleSaveBusinessHours} className="space-y-3 sm:space-y-4">
                  {days.map((day) => {
                    const hours = businessHours[day.key];
                    return (
                      <div key={day.key} className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 p-3 sm:p-4 border border-slate-200 rounded-lg">
                        <div className="w-full sm:w-32 flex-shrink-0">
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
                          <div className="flex items-center gap-2 flex-1 w-full sm:w-auto">
                            <input
                              type="time"
                              value={hours.start}
                              onChange={(e) => updateBusinessHour(day.key, 'start', e.target.value)}
                              className="flex-1 sm:flex-none px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                            />
                            <span className="text-sm text-slate-600">to</span>
                            <input
                              type="time"
                              value={hours.end}
                              onChange={(e) => updateBusinessHour(day.key, 'end', e.target.value)}
                              className="flex-1 sm:flex-none px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                            />
                          </div>
                        )}
                        {!hours.open && (
                          <span className="text-sm text-slate-500 flex-1">Closed</span>
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-slate-900 text-white py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-sm sm:text-base"
                  >
                    {loading ? (
                      <>
                        <Loader className="w-5 h-5 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-5 h-5 mr-2" />
                        Save Business Hours
                      </>
                    )}
                  </button>
                </form>

                <div className="border-t border-slate-200 pt-4 sm:pt-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4">
                    <div>
                      <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-1">Business Closures</h3>
                      <p className="text-xs sm:text-sm text-slate-600">
                        Mark dates when your business will be closed. All listings will be unavailable during these periods.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowClosuresModal(true)}
                      className="px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
                    >
                      <Calendar className="w-4 h-4" />
                      Add Closure
                    </button>
                  </div>

                  {businessClosures.length === 0 ? (
                    <div className="p-6 sm:p-8 bg-slate-50 rounded-lg border border-slate-200 text-center">
                      <Calendar className="w-10 h-10 sm:w-12 sm:h-12 text-slate-400 mx-auto mb-3" />
                      <p className="text-sm sm:text-base text-slate-600">No business closures scheduled</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {businessClosures.map((closure) => (
                        <div key={closure.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 sm:p-4 bg-slate-50 rounded-lg border border-slate-200">
                          <div>
                            <p className="font-medium text-slate-900">
                              {new Date(closure.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                              {closure.start_date !== closure.end_date && (
                                <> - {new Date(closure.end_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</>
                              )}
                            </p>
                            {closure.reason && (
                              <p className="text-sm text-slate-600 mt-1">{closure.reason}</p>
                            )}
                          </div>
                          <button
                            onClick={() => handleDeleteClosure(closure.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete closure"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Business Closures Modal */}
                {showClosuresModal && (
                  <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
                      <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-semibold text-slate-900">Add Business Closure</h3>
                        <button
                          onClick={() => {
                            setShowClosuresModal(false);
                            setClosureStartDate('');
                            setClosureEndDate('');
                            setClosureReason('');
                            setError('');
                          }}
                          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <X className="w-5 h-5 text-slate-600" />
                        </button>
                      </div>

                      {error && (
                        <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
                          {error}
                        </div>
                      )}

                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            Start Date <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="date"
                            value={closureStartDate}
                            onChange={(e) => setClosureStartDate(e.target.value)}
                            min={new Date().toISOString().split('T')[0]}
                            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            End Date <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="date"
                            value={closureEndDate}
                            onChange={(e) => setClosureEndDate(e.target.value)}
                            min={closureStartDate || new Date().toISOString().split('T')[0]}
                            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            Reason (Optional)
                          </label>
                          <input
                            type="text"
                            value={closureReason}
                            onChange={(e) => setClosureReason(e.target.value)}
                            placeholder="e.g., Annual holiday closure"
                            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>

                        <div className="flex gap-3 pt-4">
                          <button
                            type="button"
                            onClick={() => {
                              setShowClosuresModal(false);
                              setClosureStartDate('');
                              setClosureEndDate('');
                              setClosureReason('');
                              setError('');
                            }}
                            className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleAddClosure}
                            disabled={loading || !closureStartDate || !closureEndDate}
                            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {loading ? 'Adding...' : 'Add Closure'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'insurance' && (
              <div className="space-y-4 sm:space-y-6">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-3 sm:mb-4">Insurance Certificates</h2>
                  <p className="text-sm sm:text-base text-slate-600 mb-4 sm:mb-6">
                    Upload your insurance certificates for approval. Once approved, they will be visible to equipment owners when you make bookings.
                  </p>
                </div>

                {/* Upload New Insurance Certificate */}
                <div className="bg-slate-50 rounded-xl p-4 sm:p-6 border border-slate-200">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Upload New Certificate</h3>
                  <div className="space-y-3 sm:space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Certificate Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={insuranceName}
                        onChange={(e) => setInsuranceName(e.target.value)}
                        placeholder="e.g., Public Liability Insurance"
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Start Date <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={insuranceStartDate}
                          onChange={(e) => setInsuranceStartDate(e.target.value)}
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Expiry Date <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="date"
                          value={insuranceExpiryDate}
                          onChange={(e) => setInsuranceExpiryDate(e.target.value)}
                          min={insuranceStartDate || new Date().toISOString().split('T')[0]}
                          className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Certificate File <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => setInsuranceFile(e.target.files?.[0] || null)}
                        className="w-full px-3 sm:px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm sm:text-base"
                      />
                      <p className="text-xs text-slate-500 mt-1">PDF, JPG, or PNG. Max 10MB</p>
                    </div>

                    <button
                      onClick={handleInsuranceUpload}
                      disabled={uploadingInsurance || !insuranceFile || !insuranceName || !insuranceStartDate || !insuranceExpiryDate}
                      className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {uploadingInsurance ? (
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
                  </div>
                </div>

                {/* Current Insurance Certificates */}
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-3 sm:mb-4">Your Insurance Certificates</h3>
                  {insuranceCertificates.length === 0 ? (
                    <div className="bg-slate-50 rounded-xl p-6 sm:p-8 text-center border border-slate-200">
                      <Shield className="w-10 h-10 sm:w-12 sm:h-12 text-slate-400 mx-auto mb-3 sm:mb-4" />
                      <p className="text-sm sm:text-base text-slate-600">No insurance certificates uploaded yet</p>
                    </div>
                  ) : (
                    <div className="space-y-3 sm:space-y-4">
                      {insuranceCertificates.map((cert) => {
                        const isExpired = new Date(cert.expiry_date) < new Date();
                        const isActive = cert.status === 'approved' && !isExpired;
                        return (
                          <div key={cert.id} className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4">
                            <div className="flex flex-col sm:flex-row items-start sm:items-start justify-between gap-3">
                              <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                                  <FileText className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-2">
                                    <h4 className="font-semibold text-sm sm:text-base text-slate-900 break-words">{cert.certificate_name}</h4>
                                    {isActive && (
                                      <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-600 flex-shrink-0" />
                                    )}
                                  </div>
                                  <div className="text-xs sm:text-sm text-slate-600 space-y-1">
                                    <p>
                                      <span className="font-medium">Valid:</span> {new Date(cert.start_date).toLocaleDateString()} - {new Date(cert.expiry_date).toLocaleDateString()}
                                    </p>
                                    {cert.category_coverage && cert.category_coverage.length > 0 && (
                                      <p>
                                        <span className="font-medium">Covers:</span> {cert.category_coverage.length} categor{cert.category_coverage.length === 1 ? 'y' : 'ies'}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 mt-2">
                                    <span className={`inline-block px-2 sm:px-3 py-1 rounded-full text-xs font-medium ${
                                      cert.status === 'approved' 
                                        ? (isExpired ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800')
                                        : cert.status === 'denied' 
                                        ? 'bg-red-100 text-red-800'
                                        : 'bg-yellow-100 text-yellow-800'
                                    }`}>
                                      {cert.status === 'approved' 
                                        ? (isExpired ? 'Expired' : 'Approved')
                                        : cert.status === 'denied' 
                                        ? 'Denied'
                                        : 'Pending Review'}
                                    </span>
                                    {isExpired && cert.status === 'approved' && (
                                      <span className="text-xs text-amber-600">Certificate has expired</span>
                                    )}
                                  </div>
                                  {cert.denied_reason && (
                                    <p className="text-xs text-red-600 mt-2 break-words">Reason: {cert.denied_reason}</p>
                                  )}
                                </div>
                              </div>
                              <a
                                href={cert.certificate_file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 sm:px-4 py-2 text-xs sm:text-sm bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors flex items-center gap-2 flex-shrink-0"
                              >
                                <FileText className="w-4 h-4" />
                                View
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'email' && (
              <form onSubmit={handleSaveEmailPreferences} className="space-y-4 sm:space-y-6">
                <div className="p-3 sm:p-4 bg-blue-50 border border-blue-200 rounded-lg mb-4 sm:mb-6">
                  <p className="text-xs sm:text-sm text-blue-800">
                    <strong>Email Preferences:</strong> Control which email notifications you receive. You can always update these settings.
                  </p>
                </div>

                <div className="space-y-3 sm:space-y-4">
                  <label className="flex items-start gap-3 p-3 sm:p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_booking_confirmations}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_booking_confirmations: e.target.checked })}
                      className="mt-0.5 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm sm:text-base text-slate-900">Booking Confirmations</div>
                      <div className="text-xs sm:text-sm text-slate-600">Receive email when a booking is confirmed</div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 sm:p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_booking_updates}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_booking_updates: e.target.checked })}
                      className="mt-0.5 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm sm:text-base text-slate-900">Booking Updates</div>
                      <div className="text-xs sm:text-sm text-slate-600">Receive email when booking status changes (cancelled, completed, etc.)</div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 sm:p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_after_action_reports}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_after_action_reports: e.target.checked })}
                      className="mt-0.5 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm sm:text-base text-slate-900">After-Action Reports</div>
                      <div className="text-xs sm:text-sm text-slate-600">Receive email with after-action reports and collection documentation</div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 sm:p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_daily_reminders}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_daily_reminders: e.target.checked })}
                      className="mt-0.5 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm sm:text-base text-slate-900">Daily Reminders</div>
                      <div className="text-xs sm:text-sm text-slate-600">Receive daily email reminders about upcoming bookings</div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 sm:p-4 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={emailPreferences.email_marketing}
                      onChange={(e) => setEmailPreferences({ ...emailPreferences, email_marketing: e.target.checked })}
                      className="mt-0.5 w-5 h-5 text-slate-900 border-slate-300 rounded focus:ring-slate-900 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm sm:text-base text-slate-900">Marketing & Promotions</div>
                      <div className="text-xs sm:text-sm text-slate-600">Receive occasional emails about new features and promotions</div>
                    </div>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-slate-900 text-white py-2.5 sm:py-3 px-4 sm:px-6 rounded-lg font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-sm sm:text-base"
                >
                  {loading ? (
                    <>
                      <Loader className="w-4 h-4 sm:w-5 sm:h-5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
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
